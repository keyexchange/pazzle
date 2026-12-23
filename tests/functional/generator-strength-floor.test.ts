// @vitest-environment happy-dom
import fs from "node:fs";
import path from "node:path";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import {
  type RandomJourney,
  type Uint32Source,
  bitsPerMove,
  meterEstimateBits,
  rollRandomJourney,
} from "../../src/core/randomJourney.ts";
import { PazzleApp } from "../../src/main.ts";
import type { RendererFactory } from "../../src/scenes/engine.ts";
import { ApiError, type PazzleApiClient } from "../../src/services/apiClient.ts";
import type { GeneratorStatusInfo, LockoutPolicyInfo, PublicAccountInfo } from "../../src/types.ts";
import { type PalaceMove, PazzleWasmEngine } from "../../src/wasm/loader.ts";

/**
 * The server only ever sees a blinded journey, so the browser is the only place that can refuse
 * a generator journey that is too easy to guess. These tests cover that check: it applies when a
 * journey would activate a generator, and never locks anyone out of one that is already active.
 */

let wasm: PazzleWasmEngine;

const ENTERPRISE: LockoutPolicyInfo = {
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
const STRICT: LockoutPolicyInfo = { ...ENTERPRISE, id: "strict", label: "High Assurance", minEffectiveBits: 78 };

const HASH = { palace: null, showcase: false, turn: 0, high: false, walk: false, tab: "generate", theme: "light" as const, demo: 0, practice: false };

/** Six identical moves: the journey from the security review, about 19 bits. */
const SAME_MOVE_SIX_TIMES: PalaceMove[] = Array.from({ length: 6 }, () => ({ locus: 0, item: 0, action: 0, view: 0, tint: 0, cadence: 0 }));

const VARIED: PalaceMove[] = [
  { locus: 17, item: 3, action: 1, view: 5, tint: 2, cadence: 0 },
  { locus: 4, item: 19, action: 4, view: 2, tint: 0, cadence: 0 },
  { locus: 22, item: 8, action: 0, view: 7, tint: 3, cadence: 0 },
  { locus: 9, item: 14, action: 5, view: 1, tint: 1, cadence: 0 },
  { locus: 1, item: 23, action: 2, view: 4, tint: 2, cadence: 0 },
  { locus: 13, item: 6, action: 3, view: 6, tint: 0, cadence: 0 },
];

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

function account(policy: LockoutPolicyInfo): PublicAccountInfo {
  return {
    id: "acc-floor",
    tenantId: "acme-corp",
    usernameMasked: "fl***r",
    displayName: "Floor",
    role: "user",
    protocol: 2,
    sceneId: 0,
    useCadence: false,
    moveCount: 6,
    effectiveBits: 96,
    strengthTier: "strong",
    lockoutProfile: policy.id,
    policy,
    lockout: { isLocked: false, remainingMs: 0, failedAttempts: 0, nextFailureDelayMs: 0, autoResetAtMs: null },
    metadata: {},
    createdAtMs: 1000,
    updatedAtMs: 1000,
  };
}

beforeAll(async () => {
  wasm = await PazzleWasmEngine.fromBytes(fs.readFileSync(path.resolve("public/wasm/pazzle_core.wasm")));
});

afterEach(() => {
  document.body.replaceChildren();
});

function makeServer(opts: { status: "pending" | "active"; signedIn?: PublicAccountInfo | null }) {
  const userSeed = "6a".repeat(32);
  const oprfSeed = "3c".repeat(32);
  const marker = wasm.deriveSeedMarker(userSeed);
  const kdf = { memoryKiB: 64, passes: 1, parallelism: 1 };
  const signedIn = opts.signedIn === undefined ? account(ENTERPRISE) : opts.signedIn;
  const state = { status: opts.status as "pending" | "active", statusError: null as Error | null };
  const statusInfo = (): GeneratorStatusInfo => ({
    configured: state.status === "active",
    status: state.status,
    totpEnabled: false,
    userSeedHex: userSeed,
    seedMarker: marker,
    kdf,
    recoveryCodesRemaining: 0,
    lockout: null,
    updatedAtMs: 1,
  });
  const api = {
    listPolicies: vi.fn(async () => ({ policies: [ENTERPRISE, STRICT] })),
    getSession: vi.fn(async () => ({ authenticated: signedIn !== null, account: signedIn, auditEvents: [] })),
    generatorStatus: vi.fn(async () => {
      if (state.statusError) throw state.statusError;
      return statusInfo();
    }),
    generatorEvaluate: vi.fn(async (p: { blindedElementHex: string }) => ({
      attemptId: "ab".repeat(16),
      evaluatedElementHex: wasm.oprfEvaluate(oprfSeed, p.blindedElementHex),
      userSeedHex: userSeed,
      seedMarker: marker,
      kdf,
    })),
    generatorConfirm: vi.fn(async () => {
      const activated = state.status === "pending";
      state.status = "active";
      return { confirmed: true as const, activated };
    }),
  } as unknown as PazzleApiClient;
  return { api, state };
}

async function mount(api: PazzleApiClient, randomSource: Uint32Source = seeded(1)): Promise<{ app: PazzleApp; root: HTMLElement }> {
  const root = document.createElement("div");
  document.body.appendChild(root);
  const app = new PazzleApp({ root, wasm, api, rendererFactory: stubRenderer(), hash: HASH, randomSource });
  await app.init();
  const site = root.querySelector<HTMLInputElement>("#gen-site")!;
  site.value = "github.com";
  site.dispatchEvent(new Event("input"));
  return { app, root };
}

function placeMoves(app: PazzleApp, moves: readonly PalaceMove[]): void {
  for (const m of moves) {
    app.getPalaceEngine()!.setOrbitAngles(((m.view % 4) + 0.5) * (Math.PI / 2), m.view >= 4 ? 0.8 : 0.3);
    app.selectThing(m.item);
    app.selectAction(m.action);
    app.selectTint(m.tint);
    app.placeAt(m.locus);
  }
}

function meter(palaceId: number, moves: PalaceMove[]): number {
  return meterEstimateBits(wasm, { palaceId, palaceRandom: false, targetBits: 0, moves }, "acme-corp", "preview-user");
}

/** A seed whose first 6-move draw the meter scores under 78 bits (about 1 draw in 250). */
function seedWithLowMeter(): { seed: number; journey: RandomJourney } {
  for (let seed = 1; seed < 20_000; seed += 1) {
    const journey = rollRandomJourney({
      targetBits: 64,
      perMoveBits: bitsPerMove(wasm),
      placeMode: "keep",
      currentPalaceId: 0,
      next: seeded(seed),
    });
    if (meter(0, journey.moves) < 78) return { seed, journey };
  }
  throw new Error("No low-meter draw found.");
}

describe("Generator setup strength floor", () => {
  it("refuses to activate with a journey below the policy minimum and keeps the moves for editing", async () => {
    const { api, state } = makeServer({ status: "pending" });
    const { app, root } = await mount(api);
    placeMoves(app, SAME_MOVE_SIX_TIMES);
    await app.submitGenerate();

    expect(state.status).toBe("pending");
    expect(api.generatorEvaluate).not.toHaveBeenCalled();
    expect(root.textContent).toContain("This journey is too easy to guess");
    expect(root.textContent).toContain("needs at least 60");
    expect(root.querySelector("[data-role='gen-output']")).toBeNull();
    const submit = root.querySelector<HTMLButtonElement>("[data-role='gen-submit']")!;
    expect(submit.textContent).toBe("Confirm setup");
    expect(submit.disabled).toBe(false);
    app.destroy();
  });

  it("activates with a varied journey placed by hand", async () => {
    const { api, state } = makeServer({ status: "pending" });
    const { app, root } = await mount(api);
    placeMoves(app, VARIED);
    await app.submitGenerate();

    expect(state.status).toBe("active");
    expect(root.textContent).toContain("Generator active.");
    app.destroy();
  });

  it("still derives passwords from a weak journey when the generator is already active", async () => {
    const { api } = makeServer({ status: "active" });
    const { app, root } = await mount(api);
    placeMoves(app, SAME_MOVE_SIX_TIMES);
    await app.submitGenerate();

    expect(api.generatorConfirm).toHaveBeenCalledTimes(1);
    expect(root.querySelector("[data-role='gen-output']")).not.toBeNull();
    app.destroy();
  });

  it("uses the minimum of the signed-in account's own policy, in the check and in the meter", async () => {
    // One action, view and glow: between the 60-bit and 78-bit minimums.
    const middling = VARIED.map((m) => ({ ...m, action: 0, view: 0, tint: 0 }));
    expect(meter(0, middling)).toBeGreaterThan(60);
    expect(meter(0, middling)).toBeLessThan(78);

    const strict = makeServer({ status: "pending", signedIn: account(STRICT) });
    const a = await mount(strict.api);
    placeMoves(a.app, middling);
    expect(a.root.textContent).toContain("Below the 78-bit minimum");
    await a.app.submitGenerate();
    expect(strict.state.status).toBe("pending");
    expect(a.root.textContent).toContain("needs at least 78");
    a.app.destroy();

    const normal = makeServer({ status: "pending" });
    const b = await mount(normal.api);
    placeMoves(b.app, middling);
    await b.app.submitGenerate();
    expect(normal.state.status).toBe("active");
    b.app.destroy();
  });

  it("accepts an untouched random journey on its true strength, but not once it has been edited", async () => {
    const { seed, journey } = seedWithLowMeter();
    const roll = async () => {
      const server = makeServer({ status: "pending", signedIn: account(STRICT) });
      const m = await mount(server.api, seeded(seed));
      m.app.setRandomTarget(64);
      m.app.setRandomPlaceMode("keep");
      expect(m.app.rollRandom().moves).toEqual(journey.moves);
      return { ...server, ...m };
    };

    const untouched = await roll();
    await untouched.app.useRandomJourneyAndGenerate();
    expect(untouched.state.status).toBe("active");
    untouched.app.destroy();

    // Repeating the first move at the end is a human choice, so the meter's estimate counts again.
    const edited = [...journey.moves.slice(0, 5), journey.moves[0]!];
    expect(meter(0, edited)).toBeLessThan(78);
    const touched = await roll();
    placeMoves(touched.app, edited);
    await touched.app.submitGenerate();
    expect(touched.state.status).toBe("pending");
    expect(touched.api.generatorEvaluate).not.toHaveBeenCalled();
    touched.app.destroy();

    // The same moves in another palace are not the journey that was drawn.
    const moved = await roll();
    moved.app.selectPalace(3);
    placeMoves(moved.app, journey.moves);
    await moved.app.submitGenerate();
    expect(moved.state.status).toBe("pending");
    moved.app.destroy();
  });

  it("refuses a weak journey in a tab that was open before the generator was reset", async () => {
    const { api, state } = makeServer({ status: "active" });
    const { app, root } = await mount(api);
    state.status = "pending";
    placeMoves(app, SAME_MOVE_SIX_TIMES);
    await app.submitGenerate();

    expect(state.status).toBe("pending");
    expect(api.generatorEvaluate).not.toHaveBeenCalled();
    expect(root.textContent).toContain("This journey is too easy to guess");
    app.destroy();
  });

  it("never activates from a signed-out tab when another tab has signed in, since the policy is unknown there", async () => {
    const { api, state } = makeServer({ status: "pending", signedIn: null });
    const { app, root } = await mount(api);
    placeMoves(app, VARIED);
    await app.submitGenerate();
    expect(state.status).toBe("pending");
    expect(api.generatorEvaluate).not.toHaveBeenCalled();
    expect(root.textContent).toContain("Reload this page to confirm setup");
    app.destroy();
  });

  it("works signed out, and stops when the generator status cannot be read", async () => {
    const { api, state } = makeServer({ status: "active", signedIn: null });
    state.statusError = new ApiError(401, "UNAUTHENTICATED", "Sign in to view generator status.");
    const { app, root } = await mount(api);
    placeMoves(app, SAME_MOVE_SIX_TIMES);
    await app.submitGenerate();
    expect(root.querySelector("[data-role='gen-output']")).not.toBeNull();
    app.destroy();

    const broken = makeServer({ status: "pending", signedIn: null });
    broken.state.statusError = new ApiError(500, "INTERNAL_ERROR", "Unexpected server error.");
    const b = await mount(broken.api);
    placeMoves(b.app, VARIED);
    await b.app.submitGenerate();
    expect(broken.api.generatorEvaluate).not.toHaveBeenCalled();
    expect(b.root.textContent).toContain("Unexpected server error.");
    b.app.destroy();
  });

  it("asks for the status on every journey, so the request does not reveal a weak one", async () => {
    const { api } = makeServer({ status: "active" });
    const { app } = await mount(api);
    const before = vi.mocked(api.generatorStatus).mock.calls.length;
    placeMoves(app, VARIED);
    await app.submitGenerate();
    expect(vi.mocked(api.generatorStatus).mock.calls.length).toBe(before + 1);
    app.destroy();
  });
});
