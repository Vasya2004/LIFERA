import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { rpc } = vi.hoisted(() => ({ rpc: vi.fn() }));
vi.mock("@supabase/supabase-js", () => ({ createClient: () => ({ rpc }) }));
import { POST } from "./route";

const token = "lifera_syntropy_" + "a".repeat(64);
const payload = { metrics: { steps: [{ day: "2026-10-10", value: 8000, unit: "count" }] } };

function request(body: unknown, suppliedToken = token) {
  return new Request("https://lifera.app/api/health/syntropy", {
    method: "POST",
    headers: { authorization: `Bearer ${suppliedToken}`, "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("Syntropy webhook", () => {
  beforeEach(() => {
    rpc.mockReset();
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://example.supabase.co");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "test-key");
  });
  afterEach(() => vi.unstubAllEnvs());

  it("rejects missing and revoked credentials before writing", async () => {
    expect((await POST(request(payload, "bad"))).status).toBe(401);
    expect(rpc).not.toHaveBeenCalled();
    rpc.mockResolvedValueOnce({ data: null, error: null });
    expect((await POST(request(payload))).status).toBe(401);
    expect(rpc).toHaveBeenCalledTimes(1);
  });

  it("normalizes the batch and leaves ownership and source to the database", async () => {
    rpc.mockResolvedValueOnce({ data: "Europe/Kyiv", error: null });
    rpc.mockResolvedValueOnce({ data: { metrics: 1, workouts: 0 }, error: null });
    const response = await POST(request({ ...payload, user_id: "attacker-controlled" }));
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ metrics: 1, workouts: 0 });
    expect(rpc).toHaveBeenLastCalledWith("lifera_ingest_syntropy", {
      p_token: token,
      p_metrics: [{ day: "2026-10-10", metric: "steps", value: 8000, unit: "шт" }],
      p_workouts: [],
    });
  });

  it("rejects an unsupported export without silently importing any data", async () => {
    rpc.mockResolvedValueOnce({ data: "Europe/Kyiv", error: null });
    expect((await POST(request({ invalid: true }))).status).toBe(422);
    expect(rpc).toHaveBeenCalledTimes(1);
  });

  it("returns a retryable failure after a storage error", async () => {
    rpc.mockResolvedValueOnce({ data: "Europe/Kyiv", error: null });
    rpc.mockResolvedValueOnce({ data: null, error: { code: "XX000" } });
    expect((await POST(request(payload))).status).toBe(503);
  });
});
