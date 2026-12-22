// @vitest-environment happy-dom
import fs from "node:fs";
import path from "node:path";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { bitsPerMove, journeyStrength, rollRandomJourney, type Uint32Source } from "../../src/core/randomJourney.ts";
import { PazzleApp } from "../../src/main.ts";
import type { RendererFactory } from "../../src/scenes/engine.ts";
import { getPalaceById } from "../../src/scenes/palaces.ts";
import type { PazzleApiClient } from "../../src/services/apiClient.ts";
import type { GeneratorStatusInfo, LockoutPolicyInfo, PublicAccountInfo } from "../../src/types.ts";
import { type RandomJourneyCardHandlers, type RandomJourneyCardState, renderRandomJourneyCard } from "../../src/ui/randomJourneyUi.ts";
import { CLIPBOARD_CLEAR_MS } from "../../src/ui/generatorUi.ts";
import { PazzleWasmEngine } from "../../src/wasm/loader.ts";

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
  id: "acc-1",
  tenantId: "acme-corp",
  usernameMasked: "al***e",
  displayName: "Alice",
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

function status(s: GeneratorStatusInfo["status"]): GeneratorStatusInfo {
  return {
    configured: s === "active",
    status: s,
    totpEnabled: false,
    userSeedHex: s === "none" ? null : "44".repeat(32),
    seedMarker: null,
    kdf: s === "none" ? null : { memoryKiB: 64, passes: 1, parallelism: 1 },
    recoveryCodesRemaining: 0,
    lockout: null,
    updatedAtMs: null,
  };
}

function stubRenderer(): RendererFactory {
  return () => ({ setSize: () => {}, setPixelRatio: () => {}, render: () => {}, dispose: () => {} });
}

/** Seeded 32-bit generator (mulberry32). Test-only. */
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

function hash(tab: string | null) {
  return { palace: null, showcase: false, turn: 0, high: false, walk: false, tab, theme: "light" as const, demo: 0, practice: false };
}

function click(root: HTMLElement, role: string): void {
  const btn = root.querySelector<HTMLButtonElement>(`[data-role='${role}']`);
  if (!btn) throw new Error(`missing ${role}`);
  btn.click();
}

async function flush(): Promise<void> {
  for (let i = 0; i < 4; i += 1) await Promise.resolve();
}

beforeAll(async () => {
  wasm = await PazzleWasmEngine.fromBytes(fs.readFileSync(path.resolve("public/wasm/pazzle_core.wasm")));
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  document.body.replaceChildren();
});

describe("renderRandomJourneyCard", () => {
  function handlers(): RandomJourneyCardHandlers & { calls: string[] } {
    const calls: string[] = [];
    return {
      calls,
      onTargetChange: (b) => calls.push(`target:${b}`),
      onPlaceModeChange: (m) => calls.push(`mode:${m}`),
      onRoll: () => calls.push("roll"),
      onShowWalk: () => calls.push("walk"),
      onUseAndGenerate: () => calls.push("use"),
      onCopy: () => calls.push("copy"),
      onSave: () => calls.push("save"),
      onDiscard: () => calls.push("discard"),
    };
  }

  it("renders empty, rolled, busy and study variants with plain labels", () => {
    const per = bitsPerMove(wasm);
    const journey = rollRandomJourney({ targetBits: 128, perMoveBits: per, placeMode: "random", currentPalaceId: 0, next: seeded(3) });
    const base: RandomJourneyCardState = {
      variant: "generate",
      targetBits: 128,
      placeMode: "random",
      perMoveBits: per,
      currentPalaceTitle: "Home",
      journey: null,
      strength: null,
      estimatorBits: null,
      generatorState: "unavailable",
      loaded: false,
      busy: false,
      notice: null,
    };
    const h = handlers();
    const empty = renderRandomJourneyCard(base, h);
    expect(empty.querySelector("h2")!.textContent).toBe("Random journey");
    expect(empty.querySelector("[data-role='rj-roll']")!.textContent).toBe("Roll a random journey");
    expect(empty.querySelector("[data-role='rj-roll']")!.className).toContain("btn-primary");
    const options = Array.from(empty.querySelectorAll<HTMLOptionElement>("#rj-target option")).map((o) => o.textContent);
    expect(options).toEqual(["64 bits (6 moves)", "80 bits (6 moves)", "100 bits (6 moves)", "128 bits (8 moves)", "160 bits (10 moves)", "192 bits (12 moves)", "256 bits (16 moves)"]);
    expect(empty.querySelector<HTMLSelectElement>("#rj-target")!.value).toBe("128");
    const select = empty.querySelector<HTMLSelectElement>("#rj-target")!;
    select.value = "256";
    select.dispatchEvent(new Event("change"));
    (empty.querySelector("[data-role='rj-place-keep']") as HTMLButtonElement).click();
    (empty.querySelector("[data-role='rj-place-random']") as HTMLButtonElement).click();
    expect(empty.querySelector("[data-role='rj-place-random']")!.getAttribute("aria-pressed")).toBe("true");
    expect(empty.querySelector("[data-role='rj-place-keep']")!.textContent).toBe("Keep Home");
    (empty.querySelector("[data-role='rj-roll']") as HTMLButtonElement).click();
    expect(h.calls).toEqual(["target:256", "mode:keep", "mode:random", "roll"]);
    expect(empty.querySelector("[data-role='rj-journey']")).toBeNull();

    // Rolled, random place, with estimate, generator unavailable.
    const strength = journeyStrength(wasm, journey);
    const rolled = renderRandomJourneyCard({ ...base, journey, strength, estimatorBits: 99.25, notice: { kind: "ok", text: "Hello" } }, h);
    expect(rolled.querySelector("[data-role='rj-roll']")!.textContent).toBe("Roll a new one");
    expect(rolled.querySelector("[data-role='rj-roll']")!.className).not.toContain("btn-primary");
    expect(rolled.querySelector("[data-role='rj-summary']")!.textContent).toBe(`${getPalaceById(journey.palaceId).title} · 8 moves · ${strength.trueBits.toFixed(2)} bits`);
    expect(rolled.querySelector("[data-role='rj-true-bits']")!.textContent).toContain("because the place was picked at random");
    expect(rolled.querySelector("[data-role='rj-estimate']")!.textContent).toContain("99.3 bits");
    expect(rolled.querySelector("[data-role='rj-warning']")!.textContent).toContain("Anyone who sees this card can rebuild your password");
    expect(rolled.querySelectorAll(".random-journey-list li")).toHaveLength(8);
    expect(rolled.querySelector<HTMLButtonElement>("[data-role='rj-use']")!.disabled).toBe(true);
    expect(rolled.querySelector("[data-role='rj-use']")!.textContent).toBe("Use this journey and generate");
    expect(rolled.querySelector("[data-role='rj-gen-note']")!.getAttribute("data-kind")).toBe("info");
    expect(rolled.querySelector("[data-role='rj-notice']")!.textContent).toBe("Hello");
    for (const role of ["rj-walk", "rj-use", "rj-copy", "rj-save", "rj-discard"]) {
      (rolled.querySelector(`[data-role='${role}']`) as HTMLButtonElement).click();
    }
    expect(h.calls.slice(4)).toEqual(["walk", "copy", "save", "discard"]);

    // Kept place, no estimate, pending, busy.
    const kept = { ...journey, palaceRandom: false };
    const pending = renderRandomJourneyCard({ ...base, journey: kept, strength: journeyStrength(wasm, kept), generatorState: "pending", busy: true }, h);
    expect(pending.querySelector("[data-role='rj-true-bits']")!.textContent).toContain("the place was kept, so it adds nothing");
    expect(pending.querySelector("[data-role='rj-estimate']")).toBeNull();
    expect(pending.querySelector("[data-role='rj-use']")!.textContent).toBe("Use this journey to confirm setup");
    expect(pending.querySelector("[data-role='rj-use']")!.className).toContain("btn-primary");
    expect(pending.querySelector<HTMLButtonElement>("[data-role='rj-use']")!.disabled).toBe(true);
    expect(pending.querySelector<HTMLButtonElement>("[data-role='rj-walk']")!.disabled).toBe(true);
    expect(pending.querySelector<HTMLButtonElement>("[data-role='rj-roll']")!.disabled).toBe(true);
    expect(pending.querySelector("[data-role='rj-gen-note']")!.getAttribute("data-kind")).toBe("ok");

    const active = renderRandomJourneyCard({ ...base, journey, strength, generatorState: "active" }, h);
    // An active generator rarely matches a fresh journey, so it is not the main action there.
    expect(active.querySelector("[data-role='rj-use']")!.className).not.toContain("btn-primary");
    expect(active.querySelector("[data-role='rj-gen-note']")!.textContent).toContain("counts as a failed attempt");
    expect(active.querySelector<HTMLButtonElement>("[data-role='rj-use']")!.disabled).toBe(false);
    expect(active.querySelector("[data-role='rj-gen-note']")!.textContent).toContain("reset the generator in Vault");

    // Study variant: smaller heading, no strength controls, no generate button.
    const study = renderRandomJourneyCard({ ...base, variant: "study" }, h);
    expect(study.querySelector("h3")!.textContent).toBe("Random journey");
    expect(study.querySelector("#rj-target")).toBeNull();
    expect(study.querySelector("[data-role='rj-roll']")!.textContent).toBe("Suggest a random journey");
    expect(study.textContent).toContain("128-bit target");
    const studyRolled = renderRandomJourneyCard({ ...base, variant: "study", journey, strength, loaded: true }, h);
    expect(studyRolled.querySelector("[data-role='rj-use']")).toBeNull();
    expect(studyRolled.querySelector("[data-role='rj-study-note']")!.textContent).toContain("within 10 seconds");
    const studyNotLoaded = renderRandomJourneyCard({ ...base, variant: "study", journey, strength }, h);
    expect(studyNotLoaded.querySelector("[data-role='rj-study-note']")!.textContent).toBe("Press Show me the walk to make this your study journey.");
  });
});

describe("PazzleApp random journey", () => {
  function makeApi(opts: { account: PublicAccountInfo | null; gen: GeneratorStatusInfo }) {
    return {
      listPolicies: vi.fn(async () => ({ policies: [POLICY] })),
      getSession: vi.fn(async () => ({ authenticated: opts.account !== null, account: opts.account, auditEvents: [] })),
      generatorStatus: vi.fn(async () => opts.gen),
      generatorEvaluate: vi.fn(async () => {
        throw new Error("should not be called");
      }),
      logout: vi.fn(async () => ({ authenticated: false })),
      updatePolicy: vi.fn(),
      deleteAccount: vi.fn(),
    } as unknown as PazzleApiClient;
  }

  it("rolls, walks, copies, saves and discards on the Generate tab when signed out", async () => {
    vi.useFakeTimers();
    const downloads: Array<{ filename: string; body: Blob }> = [];
    vi.spyOn(URL, "createObjectURL").mockImplementation((b) => {
      downloads.push({ filename: "", body: b as Blob });
      return "blob:rj";
    });
    vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => {});
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (this: HTMLAnchorElement) {
      downloads[downloads.length - 1]!.filename = this.download;
    });
    let clip = "";
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText: vi.fn(async (v: string) => void (clip = v)), readText: vi.fn(async () => clip) },
    });
    const randomSpy = vi.spyOn(Math, "random");

    const root = document.createElement("div");
    document.body.appendChild(root);
    const app = new PazzleApp({ root, wasm, api: makeApi({ account: null, gen: status("none") }), rendererFactory: stubRenderer(), hash: hash("generate"), randomSource: seeded(11) });
    await app.init();
    expect(root.querySelector("[data-role='rj-card-generate']")).not.toBeNull();

    // Nothing to walk or use yet.
    expect(app.showRandomWalk()).toBe(false);
    await app.useRandomJourneyAndGenerate();
    expect(root.querySelector("[data-role='rj-notice']")!.textContent).toContain("set up the generator in Vault");

    // Change target and place mode through the card.
    const select = root.querySelector<HTMLSelectElement>("#rj-target")!;
    select.value = "192";
    select.dispatchEvent(new Event("change"));
    click(root, "rj-place-keep");
    expect(root.querySelector("[data-role='rj-place-keep']")!.getAttribute("aria-pressed")).toBe("true");
    click(root, "rj-roll");
    expect(root.querySelectorAll(".random-journey-list li")).toHaveLength(12);
    expect(root.querySelector("[data-role='rj-summary']")!.textContent).toContain(getPalaceById(0).title);
    expect(root.querySelector("[data-role='rj-use']")!.hasAttribute("disabled")).toBe(true);
    // The generator scene is still empty: rolling alone does not place anything.
    expect(app.getPalaceEngine()!.getPlacedCount()).toBe(0);

    // Random place, 128-bit default again.
    select.value = "128";
    root.querySelector<HTMLSelectElement>("#rj-target")!.value = "128";
    root.querySelector<HTMLSelectElement>("#rj-target")!.dispatchEvent(new Event("change"));
    click(root, "rj-place-random");
    // three.js uses Math.random for object ids, so check only the roll itself.
    const before = randomSpy.mock.calls.length;
    const journey = app.rollRandom();
    expect(randomSpy.mock.calls.length).toBe(before);
    expect(journey.moves).toHaveLength(8);
    expect(journey.palaceRandom).toBe(true);

    // Show me the walk: switches palace if needed, shows things, walks the route.
    // An empty organization field falls back to the preview organization for the meter.
    const tenantIn = root.querySelector<HTMLInputElement>("#gen-tenant")!;
    tenantIn.value = "";
    tenantIn.dispatchEvent(new Event("input"));
    click(root, "rj-walk");
    const eng = app.getPalaceEngine()!;
    expect(eng.getPalace().id).toBe(journey.palaceId);
    expect(eng.isThingsHidden()).toBe(false);
    expect(eng.getPlacedCount()).toBe(8);
    expect(eng.isWalking()).toBe(true);
    for (let i = 0; i < 40 && eng.getWalkStep() === null; i += 1) eng.renderFrame(0.2);
    const hud = root.querySelector("[data-role='hud-hover']")!.textContent!;
    expect(hud).toMatch(/^Move \d+ of 8: /);
    // When the walk finishes, the blind Generate scene hides the things again.
    for (let i = 0; i < 4000 && eng.getWalkStep() !== null; i += 1) eng.renderFrame(0.25);
    expect(eng.getWalkStep()).toBeNull();
    expect(eng.isThingsHidden()).toBe(true);
    // Overview during a walk also ends the preview.
    expect(app.showRandomWalk()).toBe(true);
    expect(eng.isThingsHidden()).toBe(false);
    click(root, "overview-btn");
    expect(eng.isThingsHidden()).toBe(true);
    // Walking again from the same palace (no palace switch).
    expect(app.showRandomWalk()).toBe(true);

    // Undo hides the things again (Generate is a blind scene).
    click(root, "undo");
    expect(app.getPalaceEngine()!.isThingsHidden()).toBe(true);

    // Copy and save the study card.
    click(root, "rj-copy");
    await flush();
    expect(clip).toContain("random journey study card");
    expect(clip).toContain("Warning: anyone who reads this card can rebuild your password.");
    expect(root.querySelector("[data-role='rj-notice']")!.textContent).toContain("Study card copied");
    click(root, "rj-save");
    expect(downloads.at(-1)!.filename).toBe("pazzle-random-journey.txt");
    expect(await downloads.at(-1)!.body.text()).toContain(`Moves: 8`);
    expect(root.querySelector("[data-role='rj-notice']")!.textContent).toContain("as sensitive as your password");

    // Rolling again throws the old journey away, including what was placed in the scene.
    app.showRandomWalk();
    expect(app.getPalaceEngine()!.getPlacedCount()).toBe(8);
    const second = app.rollRandom();
    expect(second).not.toEqual(journey);
    expect(app.getPalaceEngine()!.getPlacedCount()).toBe(0);

    click(root, "rj-discard");
    expect(root.querySelector("[data-role='rj-journey']")).toBeNull();
    expect(root.querySelector("[data-role='rj-notice']")!.textContent).toBe("Random journey discarded.");
    app.destroy();
  });

  it("suggests a random journey on the Enroll study step and loads it as the study journey", async () => {
    const root = document.createElement("div");
    document.body.appendChild(root);
    const app = new PazzleApp({ root, wasm, api: makeApi({ account: null, gen: status("none") }), rendererFactory: stubRenderer(), hash: hash(null), randomSource: seeded(21) });
    await app.init();
    expect(root.querySelector("[data-role='rj-card-study']")).not.toBeNull();
    // Rhythm on: suggesting a journey turns it off so the untimed draw stays exact.
    root.querySelector<HTMLInputElement>("#cadence-check")!.click();
    expect(root.querySelector<HTMLInputElement>("#cadence-check")!.checked).toBe(true);
    click(root, "rj-roll");
    expect(root.querySelector<HTMLInputElement>("#cadence-check")!.checked).toBe(false);
    expect(root.querySelector("[data-role='rj-study-note']")).not.toBeNull();
    expect(root.querySelector<HTMLButtonElement>("[data-role='go-practice']")!.disabled).toBe(false);
    const moveList = root.querySelector("[aria-label='Journey so far']")!;
    expect(moveList.querySelectorAll("li")).toHaveLength(8);
    // Things stay visible on the study step; walking uses the study walk.
    click(root, "rj-walk");
    expect(app.getPalaceEngine()!.isThingsHidden()).toBe(false);
    expect(app.getPalaceEngine()!.isWalking()).toBe(true);

    // Rolling on Generate after rolling on Enroll throws the old study journey away too,
    // even after the journey was also shown on Generate.
    app.setTab("generate");
    expect(app.showRandomWalk()).toBe(true);
    app.rollRandom();
    app.setTab("enroll");
    expect(root.querySelector("[aria-label='Journey so far']")!.textContent).toContain("No moves yet");
    expect(root.querySelector("[data-role='rj-study-note']")!.textContent).toContain("Press Show me the walk");
    click(root, "rj-walk");
    expect(root.querySelectorAll("[aria-label='Journey so far'] li")).toHaveLength(8);
    // Undo, Start over and turning rhythm on all change the study journey, so the note says so.
    click(root, "rj-walk");
    expect(root.querySelector("[data-role='rj-study-note']")!.textContent).toContain("within 10 seconds");
    click(root, "undo");
    expect(root.querySelector("[data-role='rj-study-note']")!.textContent).toContain("Press Show me the walk");
    click(root, "rj-walk");
    click(root, "start-over");
    expect(root.querySelector("[data-role='rj-study-note']")!.textContent).toContain("Press Show me the walk");
    click(root, "rj-walk");
    root.querySelector<HTMLInputElement>("#cadence-check")!.click();
    expect(root.querySelector("[data-role='rj-study-note']")!.textContent).toContain("Press Show me the walk");
    root.querySelector<HTMLInputElement>("#cadence-check")!.click();
    click(root, "rj-walk");
    // A second roll with rhythm already off replaces the study journey.
    click(root, "rj-roll");
    expect(root.querySelectorAll("[aria-label='Journey so far'] li")).toHaveLength(8);
    // Discard on the study step clears the study journey too.
    click(root, "rj-discard");
    expect(root.querySelector("[aria-label='Journey so far']")!.textContent).toContain("No moves yet");
    // Default source is the CSPRNG.
    const root2 = document.createElement("div");
    document.body.appendChild(root2);
    const app2 = new PazzleApp({ root: root2, wasm, api: makeApi({ account: null, gen: status("none") }), rendererFactory: stubRenderer(), hash: hash(null) });
    await app2.init();
    const j = app2.rollRandom();
    expect(j.moves).toHaveLength(8);
    app.destroy();
    app2.destroy();
  });

  it("explains the generator state for signed-in users with no generator, pending or active", async () => {
    for (const [s, expected] of [
      ["none", "info"],
      ["pending", "ok"],
      ["active", "warn"],
    ] as const) {
      const root = document.createElement("div");
      document.body.appendChild(root);
      const app = new PazzleApp({ root, wasm, api: makeApi({ account: ACCOUNT, gen: status(s) }), rendererFactory: stubRenderer(), hash: hash("generate"), randomSource: seeded(31) });
      await app.init();
      app.rollRandom();
      expect(root.querySelector("[data-role='rj-gen-note']")!.getAttribute("data-kind")).toBe(expected);
      app.destroy();
    }
    // Signed in but status not loaded yet.
    const root = document.createElement("div");
    document.body.appendChild(root);
    const api = makeApi({ account: ACCOUNT, gen: status("none") });
    (api.generatorStatus as unknown as ReturnType<typeof vi.fn>).mockResolvedValueOnce(null);
    const app = new PazzleApp({ root, wasm, api, rendererFactory: stubRenderer(), hash: hash("generate"), randomSource: seeded(32) });
    await app.init();
    app.rollRandom();
    expect(root.querySelector("[data-role='rj-gen-note']")!.getAttribute("data-kind")).toBe("info");
    // Switching tabs keeps the journey but clears what was loaded into the scene.
    app.setTab("enroll");
    expect(root.querySelector("[data-role='rj-card-study'] [data-role='rj-journey']")).not.toBeNull();
    expect(root.querySelector("[data-role='rj-study-note']")!.textContent).toContain("Press Show me the walk");
    click(root, "rj-walk");
    expect(root.querySelector("[data-role='rj-study-note']")!.textContent).toContain("within 10 seconds");
    app.destroy();
  });

  it("keeps the 30 s clipboard clear running when a copied card is then used to generate", async () => {
    vi.useFakeTimers();
    let clip = "";
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText: vi.fn(async (v: string) => void (clip = v)), readText: vi.fn(async () => clip) },
    });
    const root = document.createElement("div");
    document.body.appendChild(root);
    const api = makeApi({ account: ACCOUNT, gen: status("active") });
    const app = new PazzleApp({ root, wasm, api, rendererFactory: stubRenderer(), hash: hash("generate"), randomSource: seeded(41) });
    await app.init();
    const site = root.querySelector<HTMLInputElement>("#gen-site")!;
    site.value = "github.com";
    site.dispatchEvent(new Event("input"));
    app.rollRandom();
    await app.copyRandomStudyCard();
    expect(clip).toContain("random journey study card");
    await app.useRandomJourneyAndGenerate();
    expect(api.generatorEvaluate).toHaveBeenCalledTimes(1);
    expect(root.textContent).toContain("Password generation failed.");
    await vi.advanceTimersByTimeAsync(CLIPBOARD_CLEAR_MS);
    await flush();
    expect(clip).toBe("");

    // Editing the organization after a copy does not cancel the clear.
    await app.copyRandomStudyCard();
    const tenantIn = root.querySelector<HTMLInputElement>("#gen-tenant")!;
    tenantIn.value = "other-org";
    tenantIn.dispatchEvent(new Event("input"));
    await vi.advanceTimersByTimeAsync(CLIPBOARD_CLEAR_MS);
    await flush();
    expect(clip).toBe("");

    // Neither does signing out.
    await app.copyRandomStudyCard();
    app.setTab("vault");
    Array.from(root.querySelectorAll<HTMLButtonElement>("button")).find((b) => b.textContent === "Sign out")!.click();
    await flush();
    expect(root.textContent).toContain("Signed out.");
    await vi.advanceTimersByTimeAsync(CLIPBOARD_CLEAR_MS);
    await flush();
    expect(clip).toBe("");
    app.destroy();
  });

  it("wipes a copied card on teardown only if the clipboard still holds it", async () => {
    let clip = "";
    let readable = true;
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: {
        writeText: vi.fn(async (v: string) => void (clip = v)),
        readText: vi.fn(async () => {
          if (!readable) throw new Error("denied");
          return clip;
        }),
      },
    });
    const mountOne = async (seed: number): Promise<PazzleApp> => {
      const root = document.createElement("div");
      document.body.appendChild(root);
      const app = new PazzleApp({ root, wasm, api: makeApi({ account: null, gen: status("none") }), rendererFactory: stubRenderer(), hash: hash("generate"), randomSource: seeded(seed) });
      await app.init();
      app.rollRandom();
      await app.copyRandomStudyCard();
      return app;
    };
    // Still ours: cleared at once.
    const a = await mountOne(51);
    expect(clip).toContain("study card");
    a.destroy();
    await flush();
    expect(clip).toBe("");
    // Changed by the user: left alone.
    const b = await mountOne(52);
    clip = "something else";
    b.destroy();
    await flush();
    expect(clip).toBe("something else");
    // Unreadable clipboard: no error, nothing written.
    const c = await mountOne(53);
    readable = false;
    c.destroy();
    await flush();
    expect(clip).toContain("study card");
    // Nothing copied: teardown has nothing to do.
    const root = document.createElement("div");
    document.body.appendChild(root);
    const d = new PazzleApp({ root, wasm, api: makeApi({ account: null, gen: status("none") }), rendererFactory: stubRenderer(), hash: hash("generate") });
    await d.init();
    d.destroy();
  });
});
