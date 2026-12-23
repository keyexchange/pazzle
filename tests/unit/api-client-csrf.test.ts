import { describe, expect, it, vi } from "vitest";
import { PazzleApiClient } from "../../src/services/apiClient.ts";

const json = (status: number, body: unknown): Response => new Response(JSON.stringify(body), { status });

/** A server that accepts only the newest CSRF token, as the double-submit cookie does. */
function server(options: { alwaysReject?: boolean } = {}) {
  const state = { issued: 0, challenges: 0 };
  const fetchImpl = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    if (String(input).endsWith("/api/csrf")) {
      state.issued += 1;
      return json(200, { csrfToken: `token-${state.issued}` });
    }
    state.challenges += 1;
    const sent = (init?.headers as Record<string, string>)["X-CSRF-Token"];
    if (options.alwaysReject || sent !== `token-${state.issued}`) {
      return json(403, { error: "CSRF_INVALID", message: "Missing or invalid CSRF protection token." });
    }
    return json(200, { challengeNonce: "n", expiresAtMs: 1, lockout: {} });
  });
  return { state, client: new PazzleApiClient({ fetchImpl: fetchImpl as unknown as typeof fetch }) };
}

describe("PazzleApiClient with a replaced CSRF cookie", () => {
  it("fetches a fresh token and retries once", async () => {
    const { state, client } = server();
    await client.challenge({ tenantId: "a", username: "b" });
    state.issued += 1; // Another tab asked for a token, which replaced the shared cookie.
    await expect(client.challenge({ tenantId: "a", username: "b" })).resolves.toMatchObject({ challengeNonce: "n" });
    expect(state.challenges).toBe(3);
  });

  it("gives up after one retry", async () => {
    const { state, client } = server({ alwaysReject: true });
    await expect(client.challenge({ tenantId: "a", username: "b" })).rejects.toMatchObject({ code: "CSRF_INVALID", status: 403 });
    expect(state.challenges).toBe(2);
  });
});
