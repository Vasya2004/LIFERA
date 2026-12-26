import { createCipheriv, createDecipheriv, createHmac, randomBytes, timingSafeEqual } from "node:crypto";

export const AUTH = "https://api.prod.whoop.com/oauth/oauth2/auth";
const TOKEN = "https://api.prod.whoop.com/oauth/oauth2/token";
const API = "https://api.prod.whoop.com/developer/v2";
export const SCOPES = "offline read:profile read:body_measurement read:cycles read:recovery read:sleep read:workout";
export const COLLECTIONS = { cycle: "/cycle", recovery: "/recovery", sleep: "/activity/sleep", workout: "/activity/workout" } as const;
export type CollectionKind = keyof typeof COLLECTIONS;
export type Kind = CollectionKind | "body" | "profile";
export type Payload = Record<string, unknown>;
export type Tokens = { access_token: string; refresh_token: string; expires_in: number };

export function configuration() {
  const { WHOOP_CLIENT_ID: id, WHOOP_CLIENT_SECRET: secret, WHOOP_REDIRECT_URI: redirect, WHOOP_TOKEN_ENCRYPTION_KEY: encryption, SUPABASE_SERVICE_ROLE_KEY: service } = process.env;
  if (!id || !secret || !redirect || !encryption || !service || Buffer.from(encryption, "base64").length !== 32) throw new Error("WHOOP configuration unavailable");
  return { id, secret, redirect, encryption: Buffer.from(encryption, "base64"), service };
}

export function configured() {
  try { configuration(); return true; } catch { return false; }
}

export function constantEqual(a: string, b: string) {
  const left = Buffer.from(a), right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
}

export function encryptToken(value: string, key: Buffer, owner: string) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  cipher.setAAD(Buffer.from(owner));
  const encrypted = Buffer.concat([cipher.update(value, "utf8"), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), encrypted]).toString("base64");
}

export function decryptToken(value: string, key: Buffer, owner: string) {
  const packed = Buffer.from(value, "base64");
  const decipher = createDecipheriv("aes-256-gcm", key, packed.subarray(0, 12));
  decipher.setAAD(Buffer.from(owner));
  decipher.setAuthTag(packed.subarray(12, 28));
  return Buffer.concat([decipher.update(packed.subarray(28)), decipher.final()]).toString("utf8");
}

export function verifyWebhook(body: string, timestamp: string, signature: string, secret: string, now = Date.now()) {
  if (!/^\d{13}$/.test(timestamp) || Math.abs(now - Number(timestamp)) > 5 * 60_000) return false;
  const expected = createHmac("sha256", secret).update(timestamp).update(body).digest("base64");
  return constantEqual(expected, signature);
}

export class WhoopError extends Error { constructor(public status: number) { super(`WHOOP HTTP ${status}`); } }

export async function exchangeToken(parameters: Record<string, string>): Promise<Tokens> {
  const config = configuration();
  const response = await fetch(TOKEN, {
    method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id: config.id, client_secret: config.secret, ...parameters }),
    cache: "no-store", signal: AbortSignal.timeout(12_000),
  });
  if (!response.ok) throw new WhoopError(response.status);
  const result = await response.json();
  if (typeof result.access_token !== "string" || typeof result.refresh_token !== "string" || !Number.isFinite(result.expires_in) || result.expires_in <= 0) throw new Error("Invalid token response");
  return result;
}

export async function requestWhoop(path: string, token: string, method = "GET") {
  const response = await fetch(`${API}${path}`, { method, headers: { Authorization: `Bearer ${token}` }, cache: "no-store", signal: AbortSignal.timeout(10_000) });
  if (!response.ok) throw new WhoopError(response.status);
  return response.status === 204 ? null : response.json();
}

export function recordRow(userId: string, kind: Kind, payload: Payload, now = new Date().toISOString()) {
  const id = kind === "recovery" ? payload.cycle_id : kind === "body" || kind === "profile" ? kind : payload.id;
  if (typeof id !== "string" && typeof id !== "number") throw new Error("Missing WHOOP record ID");
  const time = kind === "sleep" ? payload.end ?? payload.start : payload.start ?? payload.created_at ?? now;
  if (typeof time !== "string" || !Number.isFinite(Date.parse(time))) throw new Error("Invalid WHOOP record date");
  return { user_id: userId, kind, provider_id: String(id), occurred_at: new Date(time).toISOString(), payload };
}
