import { createHmac, randomBytes } from "node:crypto";
import { describe, expect, it } from "vitest";
import { decryptToken, encryptToken, recordRow, verifyWebhook } from "./api";

describe("WHOOP integration", () => {
  it("encrypts tokens with random nonces and binds them to the account", () => {
    const key = randomBytes(32);
    const first = encryptToken("refresh-token", key, "owner-a");
    expect(first).not.toContain("refresh-token");
    expect(first).not.toBe(encryptToken("refresh-token", key, "owner-a"));
    expect(decryptToken(first, key, "owner-a")).toBe("refresh-token");
    expect(() => decryptToken(first, key, "owner-b")).toThrow();
  });
  it("rejects modified or stale webhook bodies", () => {
    const timestamp = "1798282800000", body = '{"type":"sleep.updated"}', secret = "test-secret";
    const signature = createHmac("sha256", secret).update(timestamp + body).digest("base64");
    expect(verifyWebhook(body, timestamp, signature, secret, Number(timestamp))).toBe(true);
    expect(verifyWebhook(body + " ", timestamp, signature, secret, Number(timestamp))).toBe(false);
    expect(verifyWebhook(body, timestamp, signature, secret, Number(timestamp) + 360000)).toBe(false);
  });
  it("preserves independent WHOOP records and uses the recovery cycle identity", () => {
    const payload = { cycle_id: 123, sleep_id: "sleep-uuid", created_at: "2026-12-24T05:30:00Z", score: { recovery_score: 72 } };
    expect(recordRow("owner", "recovery", payload)).toEqual({ user_id: "owner", kind: "recovery", provider_id: "123", occurred_at: "2026-12-24T05:30:00.000Z", payload });
    expect(recordRow("owner", "sleep", { id: "sleep-uuid", start: "2026-12-23T23:00:00Z", end: "2026-12-24T06:00:00Z" }).occurred_at).toBe("2026-12-24T06:00:00.000Z");
  });
});
