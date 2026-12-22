// @vitest-environment happy-dom
import fs from "node:fs";
import path from "node:path";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import type { RandomJourney, Uint32Source } from "../../src/core/randomJourney.ts";
import { PazzleApp } from "../../src/main.ts";
import type { RendererFactory } from "../../src/scenes/engine.ts";
import { ApiError, type PazzleApiClient } from "../../src/services/apiClient.ts";
import type { GeneratorStatusInfo, LockoutPolicyInfo, PublicAccountInfo } from "../../src/types.ts";
import { PazzleWasmEngine } from "../../src/wasm/loader.ts";

/**
 * Functional proof that "random journey -> generate" and "the same journey placed by hand ->
 * generate" give the same BLAKE3 output through the real client pipeline: canonical bytes in
 * WASM, RFC 9497 OPRF blind/finalize, Argon2id and BLAKE3 derive. The server side of the OPRF
 * runs the real WASM evaluate with a fixed test key; the verifier check mirrors the server rule
 * (first confirm while pending stores the verifier, later confirms must match it).
 */

let wasm: PazzleWasmEngine;

const POLICY: LockoutPolicyInfo = {
  id: "enterprise",
  label: "Enterprise Standard",
  description: "",
  graceAttempts: 3,
  baseDelayMs: 2000,
  multiplier: 2,
  maxDelayMs: 86_400_000,
  autoResetQuietMs: 86_400_000,
  minEffectiveBits: 60,
};

const ACCOUNT: PublicAccountInfo = {
  id: "acc-rj",
  tenantId: "acme-corp",
  usernameMasked: "ra***m",
  displayName: "Random",
  role: "user",
  protocol: 2,
  sceneId: 0,
  useCadence: false,
  moveCount: 6,
  effectiveBits: 96,
  strengthTier: "strong",
  lockoutProfile: "enterprise",
  policy: POLICY,
  lockout: { isLocked: false, remainingMs: 0, failedAttempts: 0, nextFailureDelayMs: 0, autoResetAtMs: null },
  metadata: {},
  createdAtMs: 1000,
  updatedAtMs: 1000,
};

function stubRenderer(): RendererFactory {
  return () => ({ setSize: () => {}, setPixelRatio: () => {}, render: () => {}, dispose: () => {} });
}

function seeded(seed: number): Uint32Source {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return (t ^ (t >>> 14)) >>> 0;
  };
}

const HASH = { palace: null, showcase: false, turn: 0, high: false, walk: false, tab: "generate", theme: "light" as const, demo: 0, practice: false };

beforeAll(async () => {
  wasm = await PazzleWasmEngine.fromBytes(fs.readFileSync(path.resolve("public/wasm/pazzle_core.wasm")));
});

afterEach(() => {
  document.body.replaceChildren();
});

function makeServer() {
  const userSeed = "6a".repeat(32);
  const oprfSeed = "3c".repeat(32);
  const marker = wasm.deriveSeedMarker(userSeed);
  const kdf = { memoryKiB: 64, passes: 1, parallelism: 1 };
  const state: { status: GeneratorStatusInfo; verifier: string | null; confirms: string[] } = {
    status: {
      configured: false,
      status: "pending",
      totpEnabled: false,
      userSeedHex: userSeed,
      seedMarker: marker,
      kdf,
      recoveryCodesRemaining: 0,
      lockout: null,
      updatedAtMs: 1,
    },
    verifier: null,
    confirms: [],
  };
  const api = {
    listPolicies: vi.fn(async () => ({ policies: [POLICY] })),
    getSession: vi.fn(async () => ({ authenticated: true, account: ACCOUNT, auditEvents: [] })),
    generatorStatus: vi.fn(async () => state.status),
    generatorEvaluate: vi.fn(async (p: { blindedElementHex: string }) => ({
      attemptId: "ab".repeat(16),
      evaluatedElementHex: wasm.oprfEvaluate(oprfSeed, p.blindedElementHex),
      userSeedHex: userSeed,
      seedMarker: marker,
      kdf,
    })),
    generatorConfirm: vi.fn(async (p: { verifierHex: string }) => {
      state.confirms.push(p.verifierHex);
      if (state.status.status === "pending") {
        state.verifier = p.verifierHex;
        state.status = { ...state.status, configured: true, status: "active" };
        return { confirmed: true as const, activated: true };
      }
      if (p.verifierHex === state.verifier) {
        return { confirmed: true as const, activated: false };
      }
      throw new ApiError(401, "VERIFIER_MISMATCH", "That journey does not match your generator.", {});
    }),
  } as unknown as PazzleApiClient;
  return { api, state };
}

async function mount(api: PazzleApiClient, seed: number): Promise<{ app: PazzleApp; root: HTMLElement }> {
  const root = document.createElement("div");
  document.body.appendChild(root);
  const app = new PazzleApp({ root, wasm, api, rendererFactory: stubRenderer(), hash: HASH, randomSource: seeded(seed) });
  await app.init();
  const site = root.querySelector<HTMLInputElement>("#gen-site")!;
  site.value = "https://www.github.com/login";
  site.dispatchEvent(new Event("input"));
  return { app, root };
}

function readOutput(root: HTMLElement): { hash: string; keyCheck: string; kind: string } {
  root.querySelector<HTMLButtonElement>("[data-role='blake3-see']")!.click();
  const keyCheck = root.querySelector("[data-role='key-check']")!;
  return {
    hash: root.querySelector("[data-role='blake3-value']")!.textContent!,
    keyCheck: keyCheck.textContent!,
    kind: keyCheck.getAttribute("data-kind")!,
  };
}

/** Replay a journey the way a person would: pick the palace, turn the camera, choose, place. */
function placeByHand(app: PazzleApp, journey: RandomJourney, tweak?: (i: number, view: number) => number): void {
  if (app.getPalaceEngine()!.getPalace().id !== journey.palaceId) {
    app.selectPalace(journey.palaceId);
  }
  journey.moves.forEach((m, i) => {
    const eng = app.getPalaceEngine()!;
    const view = tweak ? tweak(i, m.view) : m.view;
    eng.setOrbitAngles(((view % 4) + 0.5) * (Math.PI / 2), view >= 4 ? 0.8 : 0.3);
    expect(eng.getView()).toBe(view);
    app.selectThing(m.item);
    app.selectAction(m.action);
    app.selectTint(m.tint);
    app.placeAt(m.locus);
  });
}

describe("Random journey generator flow", () => {
  it("random journey -> generate equals the same journey placed by hand -> generate", async () => {
    const { api, state } = makeServer();

    // 1. Pending generator: roll at the default 128-bit target and confirm setup with it.
    const first = await mount(api, 0xc0ffee);
    first.root.querySelector<HTMLButtonElement>("[data-role='rj-roll']")!.click();
    expect(first.root.querySelector("[data-role='rj-use']")!.textContent).toBe("Use this journey to confirm setup");
    const journey = first.app.rollRandom();
    expect(journey.moves).toHaveLength(8);
    first.root.querySelector<HTMLButtonElement>("[data-role='rj-use']")!.click();
    await vi.waitFor(() => expect(first.root.querySelector("[data-role='key-check']")).not.toBeNull());
    expect(state.status.status).toBe("active");
    const setupOut = readOutput(first.root);
    expect(setupOut.kind).toBe("ok");
    expect(setupOut.hash).toMatch(/^[0-9a-f]{64}$/);
    expect(first.root.textContent).toContain("Generator active.");

    expect(api.generatorEvaluate).toHaveBeenCalledTimes(1);
    // 2. Active generator, same session: the random journey derives again and matches. The
    // cached root from step 1 is dropped first, so the server step really runs again.
    await first.app.useRandomJourneyAndGenerate();
    expect(api.generatorEvaluate).toHaveBeenCalledTimes(2);
    const again = readOutput(first.root);
    expect(again.kind).toBe("ok");
    expect(again.hash).toBe(setupOut.hash);

    // 3. A fresh page, the journey replayed by hand from the study card.
    const second = await mount(api, 1);
    // A suggested study journey on Enroll stays loaded while Generate is used.
    second.app.selectPalace(journey.palaceId);
    second.app.setTab("enroll");
    second.app.setRandomPlaceMode("keep");
    second.app.rollRandom();
    second.app.setTab("generate");
    placeByHand(second.app, journey);
    second.root.querySelector<HTMLButtonElement>("[data-role='gen-submit']")!.click();
    await vi.waitFor(() => expect(second.root.querySelector("[data-role='key-check']")).not.toBeNull());
    const byHand = readOutput(second.root);
    expect(byHand.kind).toBe("ok");
    expect(byHand.hash).toBe(setupOut.hash);
    expect(byHand.keyCheck).toBe(setupOut.keyCheck);
    expect(new Set(state.confirms).size).toBe(1);
    second.app.setTab("enroll");
    expect(second.root.querySelector("[data-role='rj-study-note']")!.textContent).toContain("within 10 seconds");

    // 4. Control: one camera view off by one gives a different hash and a failed key check.
    const third = await mount(api, 2);
    placeByHand(third.app, journey, (i, view) => (i === 3 ? (view + 1) % 8 : view));
    third.root.querySelector<HTMLButtonElement>("[data-role='gen-submit']")!.click();
    await vi.waitFor(() => expect(third.root.querySelector("[data-role='key-check']")).not.toBeNull());
    const wrong = readOutput(third.root);
    expect(wrong.kind).toBe("warn");
    expect(wrong.hash).not.toBe(setupOut.hash);
    expect(third.root.textContent).toContain("That journey does not match your generator.");

    for (const m of [first, second, third]) m.app.destroy();
  });
});
