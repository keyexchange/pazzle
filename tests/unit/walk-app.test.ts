// @vitest-environment happy-dom
import fs from "node:fs";
import path from "node:path";
import * as THREE from "three";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { PazzleApp, autoMount, mountBrowserApp } from "../../src/main.ts";
import type { RendererFactory } from "../../src/scenes/engine.ts";
import { clearThumbnailCache, type ThumbRendererFactory } from "../../src/scenes/thumbnails.ts";
import { ApiError, PazzleApiClient } from "../../src/services/apiClient.ts";
import type { LockoutPolicyInfo, PublicAccountInfo } from "../../src/types.ts";
import {
  applyThumbnails,
  centerSelected,
  describeStation,
  renderPalaceEntropy,
  renderPalaceMoveList,
  renderStationPicker,
  renderThingTray,
  setPressed,
  setTraySelection,
  thingIcon,
} from "../../src/ui/palaceUi.ts";
import { parseHash } from "../../src/ui/showcase.ts";
import { PazzleWasmEngine, type WasmEntropyEvaluation } from "../../src/wasm/loader.ts";

let wasm: PazzleWasmEngine;

function createStubRendererFactory(): { factory: RendererFactory; renders: number; disposed: boolean } {
  const tracker = {
    renders: 0,
    disposed: false,
    factory: () => ({
      setSize: () => {},
      setPixelRatio: () => {},
      render: () => {
        tracker.renders += 1;
      },
      dispose: () => {
        tracker.disposed = true;
      },
    }),
  };
  return tracker;
}

function createFakeThumbFactory(): ThumbRendererFactory {
  return () => ({
    domElement: { toDataURL: () => "data:image/png;base64,AAAA" } as unknown as HTMLCanvasElement,
    setSize: () => {},
    setClearColor: () => {},
    render: () => {},
    dispose: () => {},
    forceContextLoss: () => {},
  });
}

const POLICIES: LockoutPolicyInfo[] = [
  {
    id: "enterprise",
    label: "Enterprise Standard",
    description: "Standard",
    graceAttempts: 3,
    baseDelayMs: 2000,
    multiplier: 2,
    maxDelayMs: 86_400_000,
    autoResetQuietMs: 86_400_000,
    minEffectiveBits: 60,
  },
  {
    id: "interactive",
    label: "Interactive Demo",
    description: "Demo",
    graceAttempts: 2,
    baseDelayMs: 2000,
    multiplier: 2,
    maxDelayMs: 32_000,
    autoResetQuietMs: 20_000,
    minEffectiveBits: 50,
  },
];

function makeSampleAccount(protocol: 1 | 2 = 2): PublicAccountInfo {
  return {
    id: "acc-1",
    tenantId: "acme-corp",
    usernameMasked: "al***e",
    displayName: "Alice",
    role: "user",
    protocol,
    sceneId: 0,
    useCadence: false,
    moveCount: 6,
    effectiveBits: 96,
    strengthTier: "strong",
    lockoutProfile: "enterprise",
    policy: POLICIES[0]!,
    lockout: { isLocked: false, remainingMs: 0, failedAttempts: 0, nextFailureDelayMs: 0, autoResetAtMs: null },
    metadata: {},
    createdAtMs: 1000,
    updatedAtMs: 1000,
  };
}

beforeAll(async () => {
  wasm = await PazzleWasmEngine.fromBytes(fs.readFileSync(path.resolve("public/wasm/pazzle_core.wasm")));
});

beforeEach(() => {
  clearThumbnailCache();
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  document.body.replaceChildren();
  globalThis.location.hash = "";
});

describe("palaceUi helpers and thumbnails", () => {
  it("handles thingIcon, applyThumbnails, setPressed/setTraySelection nulls, describeStation, move list, and entropy banners", () => {
    const swatch = thingIcon("#cc4422", "object");
    expect(swatch.tagName).toBe("SPAN");
    expect(swatch.className).toBe("thing-swatch");

    const img = thingIcon("#cc4422", "character", "data:image/png;base64,AAAA");
    expect(img.tagName).toBe("IMG");
    expect(img.getAttribute("src")).toBe("data:image/png;base64,AAAA");

    // applyThumbnails on null tray returns 0; on real tray swaps matching items
    expect(applyThumbnails(null, 0, [])).toBe(0);
    const trayWrap = renderThingTray(0, 0, { onSelect: () => {}, onDragStart: () => {} }, false, []);
    const tray = trayWrap.querySelector<HTMLElement>("[data-role='tray']")!;
    expect(applyThumbnails(tray, 0, Array.from({ length: 24 }, () => "data:image/png;base64,BBBB"))).toBe(24);
    expect(tray.querySelectorAll("img.thing-thumb")).toHaveLength(24);
    // Partial thumbs only swaps available entries
    expect(applyThumbnails(tray, 0, ["data:image/png;base64,CCCC"])).toBe(1);

    setPressed(null, 0);
    setTraySelection(null, 0);

    // centerSelected: null, strip without pressed button, strip with pressed button
    centerSelected(null);
    const emptyStrip = document.createElement("div");
    centerSelected(emptyStrip);
    expect(emptyStrip.scrollLeft).toBe(0);

    const strip = document.createElement("div");
    Object.defineProperty(strip, "offsetLeft", { value: 0, configurable: true });
    Object.defineProperty(strip, "clientWidth", { value: 200, configurable: true });
    const pressedBtn = document.createElement("button");
    pressedBtn.setAttribute("aria-pressed", "true");
    Object.defineProperty(pressedBtn, "offsetLeft", { value: 300, configurable: true });
    Object.defineProperty(pressedBtn, "offsetWidth", { value: 80, configurable: true });
    strip.appendChild(pressedBtn);
    centerSelected(strip);
    expect(strip.scrollLeft).toBe(240); // 300 - 0 - (200 - 80) / 2

    // Never negative when button is near start
    Object.defineProperty(pressedBtn, "offsetLeft", { value: 10, configurable: true });
    centerSelected(strip);
    expect(strip.scrollLeft).toBe(0);

    // renderStationPicker labels and click handler
    const placedStations: number[] = [];
    const picker = renderStationPicker(0, (idx) => placedStations.push(idx));
    const sel = picker.querySelector<HTMLSelectElement>("#station-select")!;
    expect(sel.options).toHaveLength(24);
    expect(sel.options[0]!.textContent).toMatch(/^1\. .+ \(.+, (floor|table height|shelf height|overhead)\)$/);
    sel.value = "5";
    picker.querySelector<HTMLButtonElement>("[data-role='station-place']")!.click();
    expect(placedStations).toEqual([5]);

    expect(describeStation(0, null)).toBe("Point at a numbered station");
    expect(describeStation(0, 99)).toBe("Point at a numbered station");
    expect(describeStation(0, 0)).toContain("1.");

    // Move list: empty (visible & blind), blind non-empty, fallback names & rhythm
    expect(renderPalaceMoveList(0, [], false, false).textContent).toContain("No moves yet");
    expect(renderPalaceMoveList(0, [], false, true).textContent).toContain("Nothing placed yet");
    expect(
      renderPalaceMoveList(0, [{ locus: 0, item: 0, action: 0, view: 0, tint: 0, cadence: 0 }], false, true).textContent,
    ).toContain("Move 1");
    const fallbackMoves = renderPalaceMoveList(
      0,
      [
        { locus: 0, item: 0, action: 0, view: 0, tint: 0, cadence: 0 },
        { locus: 99, item: 99, action: 99, view: 99, tint: 99, cadence: 99 },
      ],
      true,
      false,
    );
    expect(fallbackMoves.textContent).toContain("Thing at a station");

    // Entropy panel states
    expect(renderPalaceEntropy(null, 60, 0).textContent).toContain("Place at least 6 things");
    expect(renderPalaceEntropy(null, 60, 4).textContent).toContain("Add 2 more");

    const baseEval: WasmEntropyEvaluation = {
      ok: true,
      commitmentHex: "0".repeat(64),
      canonicalHex: "02",
      moveCount: 6,
      statesPerMove: 110592,
      combinatorialBits: 100.5,
      effectiveMinBits: 45,
      spaceLog10: 30.2,
      effectiveSpaceLog10: 13.5,
      equivAscii95Len: 6.8,
      equivAlnum62Len: 7.5,
      equivLower36Len: 8.7,
      equivPin10Len: 13.5,
      uniqueNodes: 3,
      uniqueVerbs: 1,
      uniqueSectors: 1,
      uniqueHarmonics: 1,
      uniqueItems: 3,
      protocol: 2,
      onlineBreachProb100y: 1e-5,
      offlineCrackYearsLog10: 2,
      strengthTier: "weak",
    };
    expect(renderPalaceEntropy(baseEval, 60, 6).querySelector("[data-kind='error']")?.textContent).toContain("Turn the camera");
    expect(
      renderPalaceEntropy(
        { ...baseEval, uniqueSectors: 2, uniqueVerbs: 2, uniqueHarmonics: 2 },
        60,
        6,
      ).querySelector("[data-kind='error']")?.textContent,
    ).toContain("Add more moves.");
    expect(
      renderPalaceEntropy(
        { ...baseEval, effectiveMinBits: 80, strengthTier: "strong", onlineBreachProb100y: 1e-20, offlineCrackYearsLog10: 10 },
        60,
        6,
      ).querySelector("[data-kind='warn']")?.textContent,
    ).toContain("Turn the camera");
    expect(
      renderPalaceEntropy(
        {
          ...baseEval,
          effectiveMinBits: 96,
          uniqueSectors: 3,
          uniqueVerbs: 3,
          uniqueHarmonics: 3,
          strengthTier: "strong",
          onlineBreachProb100y: 1e-22,
          offlineCrackYearsLog10: 12,
        },
        60,
        6,
      ).querySelector("[data-kind='ok']")?.textContent,
    ).toContain("Meets the 60-bit minimum");
  });
});

describe("PazzleApp (protocol 2 memory palaces + legacy v1)", () => {
  function makeMockApi() {
    let signedIn = false;
    let challengeMode: "ok" | "locked" | "fail-api-details" | "fail-api-plain" | "fail-net" = "ok";
    let enrollMode: "ok" | "api-err" | "net-err" = "ok";
    const account = makeSampleAccount(2);

    const api = {
      listPolicies: vi.fn(async () => ({ policies: POLICIES })),
      getSession: vi.fn(async () => ({
        authenticated: signedIn,
        account: signedIn ? account : null,
        auditEvents: signedIn
          ? [{ id: 1, accountId: "acc-1", tenantId: "acme-corp", username: "alice", eventType: "ENROLL", detailJson: "{}", createdAtMs: 1000 }]
          : [],
      })),
      enroll: vi.fn(async () => {
        if (enrollMode === "api-err") {
          throw new ApiError(422, "WEAK", "Sequence too weak");
        }
        if (enrollMode === "net-err") {
          throw new Error("Network failure");
        }
        signedIn = true;
        return {
          account,
          evaluation: { effectiveMinBits: 96, equivAscii95Len: 14.6 } as WasmEntropyEvaluation,
          csrfToken: "a".repeat(64),
        };
      }),
      challenge: vi.fn(async () => {
        if (challengeMode === "locked") {
          return {
            challengeNonce: "b".repeat(64),
            expiresAtMs: Date.now() + 60_000,
            lockout: { isLocked: true, remainingMs: 4000, failedAttempts: 4, nextFailureDelayMs: 8000, autoResetAtMs: Date.now() + 20_000 },
          };
        }
        return {
          challengeNonce: "b".repeat(64),
          expiresAtMs: Date.now() + 60_000,
          lockout: { isLocked: false, remainingMs: 0, failedAttempts: 0, nextFailureDelayMs: 0, autoResetAtMs: null },
        };
      }),
      verify: vi.fn(async () => {
        if (challengeMode === "fail-api-details") {
          throw new ApiError(429, "ACCOUNT_LOCKED", "Locked for 1s", {
            remainingMs: 1000,
            failedAttempts: 4,
            nextFailureDelayMs: 2000,
            autoResetAtMs: Date.now() + 10_000,
          });
        }
        if (challengeMode === "fail-api-plain") {
          throw new ApiError(401, "AUTH_FAILED", "Wrong journey");
        }
        if (challengeMode === "fail-net") {
          throw new Error("Offline");
        }
        signedIn = true;
        return { authenticated: true, account, csrfToken: "c".repeat(64) };
      }),
      updatePolicy: vi.fn(async () => ({ account: { ...account, lockoutProfile: "interactive" as const } })),
      logout: vi.fn(async () => {
        signedIn = false;
        return { authenticated: false };
      }),
      deleteAccount: vi.fn(async () => {
        signedIn = false;
        return { deleted: true };
      }),
      generatorStatus: vi.fn(async () => ({
        configured: false,
        status: "none" as const,
        totpEnabled: false,
        userSeedHex: null,
        seedMarker: null,
        kdf: null,
        recoveryCodesRemaining: 0,
        lockout: null,
        updatedAtMs: null,
      })),
    };
    return {
      api: api as unknown as PazzleApiClient,
      mocks: api,
      setChallengeMode: (m: typeof challengeMode) => {
        challengeMode = m;
      },
      setEnrollMode: (m: typeof enrollMode) => {
        enrollMode = m;
      },
    };
  }

  it("drives study, drag-and-drop, keyboard, walk, practise, enroll, sign-in, legacy v1, lab, vault, and thumbnails", async () => {
    vi.useFakeTimers();
    const resizeHolder: { cb: ResizeObserverCallback | null } = { cb: null };
    class FakeResizeObserver {
      constructor(cb: ResizeObserverCallback) {
        resizeHolder.cb = cb;
      }
      observe = vi.fn();
      disconnect = vi.fn();
    }
    vi.stubGlobal("ResizeObserver", FakeResizeObserver);

    const { api, setChallengeMode, setEnrollMode } = makeMockApi();
    const stub = createStubRendererFactory();
    const root = document.createElement("div");
    document.body.appendChild(root);

    const app = new PazzleApp({
      root,
      wasm,
      api,
      rendererFactory: stub.factory,
      reducedMotion: true,
      thumbFactory: createFakeThumbFactory(),
    });
    await app.init();

    // Trigger scheduled thumbnail painting (700ms timeout) and verify portraits replaced swatches
    vi.advanceTimersByTime(720);
    expect(root.querySelectorAll("img.thing-thumb")).toHaveLength(24);
    // Already-painted palace returns false
    expect(app.paintThumbnails(0)).toBe(false);
    // Painting a different palace caches without touching current tray
    expect(app.paintThumbnails(2)).toBe(true);

    // ResizeObserver callback exercises resize on active engine
    resizeHolder.cb?.([], {} as ResizeObserver);

    // Theme toggle via button and method
    root.querySelector<HTMLButtonElement>("[data-role='theme']")!.click();
    expect(document.documentElement.getAttribute("data-theme")).toBe("dark");
    app.toggleTheme();
    expect(document.documentElement.getAttribute("data-theme")).toBe("light");

    // Palace selection via strip button
    root.querySelector<HTMLButtonElement>("[data-palace='1']")!.click();
    expect(app.getPalaceEngine()!.getPalace().id).toBe(1);
    vi.advanceTimersByTime(720);

    // walkRoute with 0 moves returns false
    expect(app.walkRoute()).toBe(false);

    // Select thing via tray click, action & tint via chips
    root.querySelector<HTMLButtonElement>("[data-thing='3']")!.click();
    root.querySelector<HTMLButtonElement>("[data-role='actions'] [data-id='2']")!.click();
    root.querySelector<HTMLButtonElement>("[data-role='tints'] [data-id='1']")!.click();

    // Keyboard navigation on palace canvas (including +, =, - zoom keys)
    const canvas = root.querySelector<HTMLCanvasElement>("canvas")!;
    for (const key of ["ArrowRight", "ArrowLeft", "ArrowDown", "ArrowUp", "PageDown", "PageUp", "q", "e", "w", "+", "=", "-", "2", "x", "o", "Escape", "a"]) {
      canvas.dispatchEvent(new KeyboardEvent("keydown", { key, cancelable: true }));
    }
    // Place via Enter, Space, Place here button, and station picker
    canvas.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", cancelable: true }));
    canvas.dispatchEvent(new KeyboardEvent("keydown", { key: " ", cancelable: true }));
    root.querySelector<HTMLButtonElement>("[data-role='place-btn']")!.click();

    // Camera buttons: Turn left, Turn right, Low / high, Zoom in, Zoom out, Walk the route, Overview
    const camBtns = Array.from(root.querySelectorAll<HTMLButtonElement>("[aria-label='Camera'] .chip-btn"));
    camBtns[0]!.click(); // Turn left
    camBtns[1]!.click(); // Turn right
    camBtns[2]!.click(); // Low / high
    const zoomBefore = app.getPalaceEngine()!.getZoom();
    root.querySelector<HTMLButtonElement>("[data-role='zoom-in']")!.click();
    expect(app.getPalaceEngine()!.getZoom()).toBeLessThan(zoomBefore);
    root.querySelector<HTMLButtonElement>("[data-role='zoom-out']")!.click();
    expect(app.getPalaceEngine()!.getZoom()).toBeCloseTo(zoomBefore, 4);

    // Station picker places the held thing at the chosen station with current action/glow/view
    app.startOver();
    app.selectThing(7);
    app.selectAction(3);
    app.selectTint(2);
    const viewBefore = app.getPalaceEngine()!.getView();
    const stSel = root.querySelector<HTMLSelectElement>("#station-select")!;
    stSel.value = "11";
    root.querySelector<HTMLButtonElement>("[data-role='station-place']")!.click();
    const palace1 = app.getPalaceEngine()!.getPalace();
    const moveText = root.querySelector(".move-list")?.textContent ?? "";
    expect(moveText).toContain(palace1.things[7]!.name);
    expect(moveText).toContain(`12 ${palace1.stations[11]!.name}`);
    expect(moveText).toContain("Topple");
    expect(moveText).toContain("Sea glow");
    expect(viewBefore).toBeGreaterThanOrEqual(0);
    root.querySelector<HTMLButtonElement>("[data-role='walk-btn']")!.click();
    expect(app.getPalaceEngine()!.isWalking()).toBe(true);
    // placeAt ignored while walking
    app.placeAt(10);
    // Start drag ignored while walking
    const trayBtn = root.querySelector<HTMLButtonElement>("[data-thing='4']")!;
    trayBtn.dispatchEvent(new PointerEvent("pointerdown", { button: 0, pointerId: 1, clientX: 50, clientY: 50 }));
    root.querySelector<HTMLButtonElement>("[data-role='overview-btn']")!.click();
    expect(app.getPalaceEngine()!.isWalking()).toBe(false);

    // Keyboard Backspace undoes, 'r' walks
    canvas.dispatchEvent(new KeyboardEvent("keydown", { key: "Backspace", cancelable: true }));
    canvas.dispatchEvent(new KeyboardEvent("keydown", { key: "r", cancelable: true }));
    app.overview();

    // Drag from tray onto canvas station
    // 1) Non-left button ignored
    trayBtn.dispatchEvent(new PointerEvent("pointerdown", { button: 2, pointerId: 2, clientX: 50, clientY: 50 }));
    // 2) Sideways drag does not create ghost
    trayBtn.dispatchEvent(new PointerEvent("pointerdown", { button: 0, pointerId: 3, clientX: 50, clientY: 50 }));
    window.dispatchEvent(new PointerEvent("pointermove", { pointerId: 99, clientX: 50, clientY: 100 })); // wrong pointerId ignored
    window.dispatchEvent(new PointerEvent("pointermove", { pointerId: 3, clientX: 90, clientY: 52 })); // sideways -> no ghost
    window.dispatchEvent(new PointerEvent("pointerup", { pointerId: 99, clientX: 90, clientY: 52 })); // wrong pointerId ignored
    window.dispatchEvent(new PointerEvent("pointerup", { pointerId: 3, clientX: 90, clientY: 52 })); // no ghost -> no place

    // 3) Vertical drag onto a valid station places the thing
    const stationSpy = vi.spyOn(app.getPalaceEngine()!, "stationAtClient").mockReturnValue(7);
    trayBtn.dispatchEvent(new PointerEvent("pointerdown", { button: 0, pointerId: 4, clientX: 50, clientY: 50 }));
    window.dispatchEvent(new PointerEvent("pointermove", { pointerId: 4, clientX: 52, clientY: 90 }));
    window.dispatchEvent(new PointerEvent("pointermove", { pointerId: 4, clientX: 60, clientY: 110 }));
    window.dispatchEvent(new PointerEvent("pointerup", { pointerId: 4, clientX: 60, clientY: 110 }));

    // 4) Vertical drag onto miss (null) cleans up ghost without placing
    stationSpy.mockReturnValue(null);
    trayBtn.dispatchEvent(new PointerEvent("pointerdown", { button: 0, pointerId: 5, clientX: 50, clientY: 50 }));
    window.dispatchEvent(new PointerEvent("pointermove", { pointerId: 5, clientX: 50, clientY: 90 }));
    window.dispatchEvent(new PointerEvent("pointerup", { pointerId: 5, clientX: 50, clientY: 90 }));
    stationSpy.mockRestore();

    // Pointer hover/activate callbacks through engine
    const hitMesh = new THREE.Mesh();
    hitMesh.userData.station = 9;
    const hitSpy = vi.spyOn(THREE.Raycaster.prototype, "intersectObjects").mockReturnValue([{ object: hitMesh } as unknown as THREE.Intersection]);
    canvas.getBoundingClientRect = () =>
      ({ left: 0, top: 0, width: 640, height: 400, right: 640, bottom: 400, x: 0, y: 0, toJSON: () => ({}) }) as DOMRect;
    canvas.dispatchEvent(new PointerEvent("pointermove", { clientX: 200, clientY: 200 }));
    canvas.dispatchEvent(new PointerEvent("pointerdown", { clientX: 200, clientY: 200 }));
    canvas.dispatchEvent(new PointerEvent("pointerup", { clientX: 200, clientY: 200 }));
    hitSpy.mockRestore();

    // Rhythm toggle resets study
    const cadCheck = root.querySelector<HTMLInputElement>("#cadence-check")!;
    cadCheck.checked = true;
    cadCheck.dispatchEvent(new Event("change"));
    cadCheck.checked = false;
    cadCheck.dispatchEvent(new Event("change"));

    // Undo and Start over buttons in study
    app.placeAt(0);
    root.querySelector<HTMLButtonElement>("[data-role='undo']")!.click();
    app.placeAt(0);
    root.querySelector<HTMLButtonElement>("[data-role='start-over']")!.click();

    // Build a clean 6-move study journey (and check >16 rejection on a throwaway run later)
    const journey = [
      { station: 0, thing: 0, action: 0, tint: 0 },
      { station: 4, thing: 5, action: 1, tint: 1 },
      { station: 8, thing: 10, action: 2, tint: 2 },
      { station: 12, thing: 15, action: 3, tint: 3 },
      { station: 16, thing: 20, action: 4, tint: 0 },
      { station: 20, thing: 23, action: 5, tint: 1 },
    ];
    for (const m of journey) {
      app.selectThing(m.thing);
      app.selectAction(m.action);
      app.selectTint(m.tint);
      app.placeAt(m.station);
    }

    // Enter Practise step -> things hidden, blind list
    root.querySelector<HTMLButtonElement>("[data-role='go-practice']")!.click();
    expect(app.getPalaceEngine()!.isThingsHidden()).toBe(true);
    expect(root.textContent).toContain("Nothing placed yet");

    // Wrong move triggers auto-check failure on 6th move
    for (let i = 0; i < 6; i += 1) {
      app.selectThing(0);
      app.selectAction(0);
      app.selectTint(0);
      app.placeAt(i);
    }
    expect(root.textContent).toContain("Move 2 differs");

    // Start over in practise, test Back to study from practise, then return to practise and let 10s expire
    root.querySelector<HTMLButtonElement>("[data-role='back-study']")!.click();
    root.querySelector<HTMLButtonElement>("[data-role='go-practice']")!.click();
    root.querySelector<HTMLButtonElement>("[data-role='start-over']")!.click();
    app.selectThing(0);
    app.selectAction(0);
    app.selectTint(0);
    app.placeAt(0);
    vi.advanceTimersByTime(8000); // >= 75% warn state
    expect(root.querySelector("[data-role='timer-fill']")?.getAttribute("data-state")).toBe("warn");
    vi.advanceTimersByTime(3000); // > 10s expired
    expect(root.querySelector("[data-role='timer-fill']")?.getAttribute("data-state")).toBe("error");
    root.querySelector<HTMLButtonElement>("[data-role='check']")!.click();
    expect(root.textContent).toContain("Out of time");

    // Start over and replay all 6 moves accurately within 10s -> auto-check passes
    root.querySelector<HTMLButtonElement>("[data-role='start-over']")!.click();
    for (const m of journey) {
      app.selectThing(m.thing);
      app.selectAction(m.action);
      app.selectTint(m.tint);
      app.placeAt(m.station);
      vi.advanceTimersByTime(300);
    }
    expect(root.textContent).toContain("Well done");

    // Click "Go to enroll", then test "Back to study" and step bar click back to "enroll"
    root.querySelector<HTMLButtonElement>("[data-role='go-enroll']")!.click();
    // placeAt ignored in enroll step
    app.placeAt(2);
    root.querySelector<HTMLButtonElement>("[data-role='back-study']")!.click();
    root.querySelector<HTMLButtonElement>("[data-step='enroll']")!.click();

    // Fill account fields
    const setInput = (sel: string, val: string) => {
      const inp = root.querySelector<HTMLInputElement>(sel)!;
      inp.value = val;
      inp.dispatchEvent(new Event("input"));
    };
    setInput("#tenant-input", "acme-corp");
    setInput("#username-input", "alice");
    setInput("#display-input", ""); // empty displayName falls back to username
    const polSel = root.querySelector<HTMLSelectElement>("#policy-select")!;
    polSel.value = "interactive";
    polSel.dispatchEvent(new Event("change"));

    // Enroll ApiError (with empty displayName fallback), then set displayName and test generic error and success
    setEnrollMode("api-err");
    root.querySelector<HTMLButtonElement>("[data-role='enroll']")!.click();
    await Promise.resolve();
    expect(root.textContent).toContain("Sequence too weak");

    setInput("#display-input", "Alice");
    setEnrollMode("net-err");
    await app.submitEnroll();
    expect(root.textContent).toContain("Enrollment failed.");

    setEnrollMode("ok");
    await app.submitEnroll();
    expect(root.textContent).toContain("Persisted Audit Log");

    // Vault: policy change, delete modal cancel & confirm
    const vaultPol = root.querySelector<HTMLSelectElement>("#vault-policy")!;
    vaultPol.value = "interactive";
    vaultPol.dispatchEvent(new Event("change"));
    await Promise.resolve();
    await Promise.resolve();

    const delBtn = Array.from(root.querySelectorAll<HTMLButtonElement>("button")).find((b) => b.textContent === "Delete account")!;
    delBtn.click();
    Array.from(root.querySelectorAll<HTMLButtonElement>("button")).find((b) => b.textContent === "Cancel")!.click();
    delBtn.click();
    Array.from(root.querySelectorAll<HTMLButtonElement>("button")).find((b) => b.textContent === "Delete permanently")!.click();
    await Promise.resolve();
    await Promise.resolve();

    // submitEnroll with no passedPayload is a safe no-op
    await app.submitEnroll();

    // Math Lab tab: protocol chips, slider, cadence, policy select + guard checks when stage/side are absent
    root.querySelector<HTMLButtonElement>("[data-tab='lab']")!.click();
    app.placeDemoJourney(2); // palaceEngine is null -> no-op
    app.selectLegacyScene(1); // scene-strip-slot absent
    app.tickTimer(); // timer-fill absent
    app.renderSidePanel(); // side-column absent
    const labChips = Array.from(root.querySelectorAll<HTMLButtonElement>(".chip-btn"));
    labChips[1]!.click();
    const labSlider = root.querySelector<HTMLInputElement>("#lab-moves")!;
    labSlider.value = "12";
    labSlider.dispatchEvent(new Event("input"));
    const labCad = root.querySelector<HTMLInputElement>("#lab-cadence")!;
    labCad.checked = true;
    labCad.dispatchEvent(new Event("change"));
    const labPol = root.querySelector<HTMLSelectElement>("#lab-policy")!;
    labPol.value = "interactive";
    labPol.dispatchEvent(new Event("change"));

    // Sign-in tab: timer, undo button, start over button, locked, ApiError with details/empty details/plain, network error, success + logout
    root.querySelector<HTMLButtonElement>("[data-tab='signin']")!.click();
    app.placeAt(1);
    root.querySelector<HTMLButtonElement>("[data-role='undo']")!.click();
    app.placeAt(1);
    root.querySelector<HTMLButtonElement>("[data-role='start-over']")!.click();
    for (let i = 0; i < 6; i += 1) {
      app.placeAt(i);
    }
    setChallengeMode("locked");
    root.querySelector<HTMLButtonElement>("[data-role='signin']")!.click();
    await Promise.resolve();
    expect(root.textContent).toContain("Account locked");

    setChallengeMode("fail-api-details");
    for (let i = 0; i < 6; i += 1) app.placeAt(i);
    await app.submitSignIn();
    expect(root.textContent).toContain("Locked for 1s");
    vi.advanceTimersByTime(1500); // ticks lockout countdown down to 0

    // ApiError with empty details object exercises ?? 0 and non-number autoResetAtMs fallbacks
    const origVerify = api.verify;
    (api as unknown as { verify: ReturnType<typeof vi.fn> }).verify = vi.fn(async () => {
      throw new ApiError(401, "AUTH_FAILED", "Empty details", {});
    });
    for (let i = 0; i < 6; i += 1) app.placeAt(i);
    await app.submitSignIn();
    expect(root.textContent).toContain("Empty details");
    (api as unknown as { verify: typeof origVerify }).verify = origVerify;

    setChallengeMode("fail-api-plain");
    for (let i = 0; i < 6; i += 1) app.placeAt(i);
    await app.submitSignIn();
    expect(root.textContent).toContain("Wrong journey");

    setChallengeMode("fail-net");
    for (let i = 0; i < 6; i += 1) app.placeAt(i);
    await app.submitSignIn();
    expect(root.textContent).toContain("Sign-in request failed.");

    setChallengeMode("ok");
    for (let i = 0; i < 6; i += 1) app.placeAt(i);
    await app.submitSignIn();
    expect(root.textContent).toContain("Signed in as Alice");

    // Sign out from vault
    Array.from(root.querySelectorAll<HTMLButtonElement>("button")).find((b) => b.textContent === "Sign out")!.click();
    await Promise.resolve();
    await Promise.resolve();

    // Legacy v1 key path from Sign-in tab
    root.querySelector<HTMLButtonElement>("[data-role='legacy-toggle']")!.click();
    expect(app.getLegacyEngine()).not.toBeNull();
    resizeHolder.cb?.([], {} as ResizeObserver);

    // Legacy scene strip (click twice to exercise replaced strip callback), gesture chips, harmonic chips, camera buttons, keyboard
    root.querySelectorAll<HTMLButtonElement>(".scene-pill")[2]!.click();
    root.querySelectorAll<HTMLButtonElement>(".scene-pill")[1]!.click();
    root.querySelector<HTMLButtonElement>("[data-role='verbs'] [data-id='2']")!.click();
    root.querySelector<HTMLButtonElement>("[data-role='harmonics'] [data-id='1']")!.click();
    const legacyCamBtns = Array.from(root.querySelectorAll<HTMLButtonElement>(".stage-card .control-row:last-of-type .chip-btn"));
    legacyCamBtns.forEach((b) => b.click());

    const legacyCanvas = root.querySelector<HTMLCanvasElement>("canvas")!;
    for (const key of ["ArrowRight", "ArrowLeft", "Enter", " ", "q", "e", "w"]) {
      legacyCanvas.dispatchEvent(new KeyboardEvent("keydown", { key, cancelable: true }));
    }

    // Legacy hover & activate via engine
    const legMesh = new THREE.Mesh();
    legMesh.userData.nodeIndex = 5;
    const legHitSpy = vi.spyOn(THREE.Raycaster.prototype, "intersectObjects").mockReturnValue([{ object: legMesh } as unknown as THREE.Intersection]);
    legacyCanvas.getBoundingClientRect = () =>
      ({ left: 0, top: 0, width: 640, height: 400, right: 640, bottom: 400, x: 0, y: 0, toJSON: () => ({}) }) as DOMRect;
    legacyCanvas.dispatchEvent(new PointerEvent("pointermove", { clientX: 200, clientY: 200 }));
    legacyCanvas.dispatchEvent(new PointerEvent("pointerdown", { clientX: 200, clientY: 200 }));
    legacyCanvas.dispatchEvent(new PointerEvent("pointerup", { clientX: 200, clientY: 200 }));
    legHitSpy.mockReturnValue([]);
    legacyCanvas.dispatchEvent(new PointerEvent("pointermove", { clientX: 5, clientY: 5 }));
    legHitSpy.mockRestore();

    // Legacy undo with empty tenant/username fallbacks, start over, >16 move rejection, then valid legacy sign-in
    setInput("#tenant-input", "");
    setInput("#username-input", "");
    app.handleLegacyActivation(0, 0);
    root.querySelector<HTMLButtonElement>("[data-role='undo']")!.click();
    setInput("#tenant-input", "acme-corp");
    setInput("#username-input", "alice");
    root.querySelector<HTMLButtonElement>("[data-role='start-over']")!.click();
    for (let i = 0; i < 17; i += 1) {
      app.handleLegacyActivation(i % 24, 0);
    }
    expect(root.textContent).toContain("Maximum");
    root.querySelector<HTMLButtonElement>("[data-role='start-over']")!.click();
    for (let i = 0; i < 6; i += 1) {
      app.handleLegacyActivation(i, 0);
    }
    root.querySelector<HTMLButtonElement>("[data-role='signin']")!.click();
    await vi.waitFor(() => {
      expect(root.textContent).toContain("Persisted Audit Log");
    });

    // Toggle back from legacy to memory palaces
    app.setTab("signin");
    root.querySelector<HTMLButtonElement>("[data-role='legacy-toggle']")!.click();
    root.querySelector<HTMLButtonElement>("[data-role='legacy-toggle']")!.click();
    expect(app.getPalaceEngine()).not.toBeNull();

    // Empty tenant/username fallbacks on placeAt and undo + >16 palace moves rejected
    app.setTab("enroll");
    setInput("#tenant-input", "");
    setInput("#username-input", "");
    app.placeAt(0);
    app.undo();
    for (let i = 0; i < 17; i += 1) {
      app.placeAt(i % 24);
    }
    expect(root.textContent).toContain("at most 16 moves");

    app.destroy();
    vi.unstubAllGlobals();
  });

  it("handles init failure, hash options (demo/walk/tab/theme), throwing/null thumbFactory, and mountBrowserApp/autoMount", async () => {
    vi.useFakeTimers();
    const stub = createStubRendererFactory();
    const failApi = {
      listPolicies: vi.fn(async () => {
        throw new Error("offline");
      }),
      getSession: vi.fn(async () => {
        throw new Error("offline");
      }),
    } as unknown as PazzleApiClient;

    // Null thumbFactory returns false on paintThumbnails; init failure shows error banner
    vi.spyOn(window, "matchMedia").mockImplementation(
      (q: string) => ({ matches: q.includes("dark") || q.includes("reduce") }) as MediaQueryList,
    );
    // Default thumbFactory branch when rendererFactory is omitted (lab tab avoids WebGL) + absent ResizeObserver
    vi.stubGlobal("ResizeObserver", undefined);
    const labOnlyRoot = document.createElement("div");
    const labOnlyApp = new PazzleApp({
      root: labOnlyRoot,
      wasm,
      api: failApi,
      hash: parseHash("#tab=lab"),
    });
    await labOnlyApp.init();
    expect(labOnlyRoot.textContent).toContain("Math & Lockout Lab");
    labOnlyApp.destroy();

    const root1 = document.createElement("div");
    const app1 = new PazzleApp({
      root: root1,
      wasm,
      api: failApi,
      rendererFactory: stub.factory,
      thumbFactory: null,
      hash: parseHash("#palace=2&demo=6&walk=1"),
    });
    await app1.init();
    expect(app1.paintThumbnails(2)).toBe(false);
    expect(app1.getPalaceEngine()!.isWalking()).toBe(true);
    // Lab tab with empty policies uses FALLBACK_POLICY
    app1.setTab("lab");
    expect(root1.textContent).toContain("Math & Lockout Lab");
    app1.destroy();

    // Demo + practice hash opens blind practice step directly
    const pracRoot = document.createElement("div");
    const pracApp = new PazzleApp({
      root: pracRoot,
      wasm,
      api: failApi,
      rendererFactory: stub.factory,
      thumbFactory: null,
      hash: parseHash("#palace=0&demo=6&practice=1"),
    });
    await pracApp.init();
    expect(pracApp.getPalaceEngine()!.isThingsHidden()).toBe(true);
    pracApp.destroy();

    // Throwing thumbFactory keeps colour swatches and returns false; init failure banner is shown
    const root2 = document.createElement("div");
    const app2 = new PazzleApp({
      root: root2,
      wasm,
      api: failApi,
      rendererFactory: stub.factory,
      thumbFactory: () => {
        throw new Error("WebGL unavailable");
      },
      hash: parseHash("#theme=light&tab=vault"),
    });
    await app2.init();
    expect(root2.textContent).toContain("Could not reach the Pazzle server");
    expect(root2.textContent).toContain("No active session");
    app2.setTab("enroll");
    expect(app2.paintThumbnails(0)).toBe(false);
    expect(root2.querySelectorAll(".thing-swatch")).toHaveLength(24);
    app2.destroy();

    // mountBrowserApp and autoMount with real WASM bytes (normal + showcase hash)
    const wasmBytes = fs.readFileSync(path.resolve("public/wasm/pazzle_core.wasm"));
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = String(input);
      if (url.includes("pazzle_core.wasm")) {
        return new Response(wasmBytes, { status: 200 });
      }
      if (url.includes("/api/policies")) {
        return new Response(JSON.stringify({ policies: POLICIES }), { status: 200 });
      }
      return new Response(JSON.stringify({ authenticated: false, account: null, auditEvents: [] }), { status: 200 });
    });

    const mountRoot = document.createElement("div");
    mountRoot.id = "pazzle-root";
    document.body.appendChild(mountRoot);
    globalThis.location.hash = "#palace=1&tab=signin";
    const mounted = await autoMount({ rendererFactory: stub.factory });
    expect(mounted).not.toBeNull();
    mounted!.destroy();
    mountRoot.remove();
    expect(autoMount({ rendererFactory: stub.factory })).toBeNull();

    // Showcase hash path
    globalThis.location.hash = "#palace=0&showcase=1&turn=1";
    const showcaseRoot = document.createElement("div");
    const showcaseApp = await mountBrowserApp(showcaseRoot, { rendererFactory: stub.factory });
    expect(showcaseRoot.querySelector(".showcase-canvas")).not.toBeNull();
    showcaseApp.destroy();
  });
});
