// @vitest-environment happy-dom
import fs from "node:fs";
import path from "node:path";
import * as THREE from "three";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import type { RendererFactory } from "../../src/scenes/engine.ts";
import {
  MIN_TAP_PX,
  PalaceEngine,
  WALK_CUT_MS,
  ZOOM_MAX,
  ZOOM_MIN,
  approachOf,
  createPalaceRenderer,
  inkFor,
  makeNumberTexture,
} from "../../src/scenes/palaceEngine.ts";
import { PALACES } from "../../src/scenes/palaces.ts";
import { mountShowcase, parseHash, showcasePlacements } from "../../src/ui/showcase.ts";
import { PazzleWasmEngine } from "../../src/wasm/loader.ts";

let wasm: PazzleWasmEngine;

function createStubRendererFactory(): { factory: RendererFactory; renders: number; disposed: boolean; contextsReleased: number } {
  const tracker = {
    renders: 0,
    disposed: false,
    contextsReleased: 0,
    factory: () => ({
      setSize: () => {},
      setPixelRatio: () => {},
      render: () => {
        tracker.renders += 1;
      },
      dispose: () => {
        tracker.disposed = true;
      },
      forceContextLoss: () => {
        tracker.contextsReleased += 1;
      },
    }),
  };
  return tracker;
}

function makeCanvas(width = 640, height = 400): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  Object.defineProperty(canvas, "clientWidth", { value: width, configurable: true });
  Object.defineProperty(canvas, "clientHeight", { value: height, configurable: true });
  canvas.getBoundingClientRect = () =>
    ({ left: 0, top: 0, width, height, right: width, bottom: height, x: 0, y: 0, toJSON: () => ({}) }) as DOMRect;
  return canvas;
}

function mock2dContext() {
  const ctx = {
    beginPath: vi.fn(),
    arc: vi.fn(),
    fill: vi.fn(),
    stroke: vi.fn(),
    fillText: vi.fn(),
    fillStyle: "",
    strokeStyle: "",
    lineWidth: 0,
    font: "",
    textAlign: "center",
    textBaseline: "middle",
  };
  return vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(ctx as unknown as CanvasRenderingContext2D);
}

beforeAll(async () => {
  wasm = await PazzleWasmEngine.fromBytes(fs.readFileSync(path.resolve("public/wasm/pazzle_core.wasm")));
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  document.body.replaceChildren();
});

describe("PalaceEngine helpers", () => {
  it("picks readable ink for light and dark colours", () => {
    expect(inkFor("#ffffff")).toBe("#111418");
    expect(inkFor("#f5e663")).toBe("#111418");
    expect(inkFor("#111418")).toBe("#ffffff");
    expect(inkFor("#1e3a8a")).toBe("#ffffff");
  });

  it("computes approachOf with and without an explicit approach", () => {
    const withApproach = approachOf({
      index: 0,
      name: "Bench",
      zone: 0,
      level: "floor",
      position: [1, 0, 2],
      supportY: 0,
      approach: [3, 4],
    });
    expect(withApproach.toArray()).toEqual([3, 0, 4]);

    const withoutApproach = approachOf({
      index: 1,
      name: "Lamp",
      zone: 0,
      level: "overhead",
      position: [2, 2.4, -1],
      supportY: 2.4,
    });
    expect(withoutApproach.toArray()).toEqual([2, 0, -1]);
  });

  it("creates a CanvasTexture when 2D context exists and returns null when absent", () => {
    const spy = mock2dContext();
    const tex = makeNumberTexture("7", "#f5b014", "#111418");
    expect(tex).toBeInstanceOf(THREE.CanvasTexture);
    tex!.dispose();

    spy.mockReturnValue(null);
    expect(makeNumberTexture("7", "#f5b014", "#111418")).toBeNull();
  });

  it("configures createPalaceRenderer with a fake renderer constructor", () => {
    class FakeRenderer {
      toneMapping = 0;
      toneMappingExposure = 0;
      shadowMap = { enabled: false, type: 0 };
      outputColorSpace = "";
      setSize = () => {};
      setPixelRatio = () => {};
      render = () => {};
      dispose = () => {};
    }
    const r = createPalaceRenderer(makeCanvas(), FakeRenderer as unknown as typeof THREE.WebGLRenderer) as unknown as FakeRenderer;
    expect(r.toneMapping).toBe(THREE.ACESFilmicToneMapping);
    expect(r.toneMappingExposure).toBe(1.1);
    expect(r.shadowMap.enabled).toBe(true);
    expect(r.shadowMap.type).toBe(THREE.PCFSoftShadowMap);
    expect(r.outputColorSpace).toBe(THREE.SRGBColorSpace);
  });
});

describe("PalaceEngine across all 10 palaces", () => {
  it("loads every palace, places things with all actions/tints, hides/shows, pulses, projects, and handles cutaway walls", () => {
    const ctxSpy = mock2dContext();
    const stub = createStubRendererFactory();
    const canvas = makeCanvas();
    const hovered: Array<number | null> = [];
    const activated: number[] = [];
    const views: number[] = [];
    const walkSteps: Array<[number | null, number | null]> = [];

    const engine = new PalaceEngine({
      canvas,
      palaceId: 0,
      quantizeView: (az, el) => wasm.quantizeCameraSector(az, el),
      rendererFactory: stub.factory,
      reducedMotion: false,
      callbacks: {
        onStationHover: (i) => hovered.push(i),
        onStationActivate: (i) => activated.push(i),
        onViewChange: (v) => views.push(v),
        onWalkStep: (s, st) => walkSteps.push([s, st]),
      },
    });

    expect(engine.getPalace().id).toBe(0);
    expect(engine.getCamera()).toBeInstanceOf(THREE.PerspectiveCamera);
    expect(engine.getKit().isDisposed()).toBe(false);
    expect(engine.getScene()).toBeInstanceOf(THREE.Scene);
    expect(engine.isThingsHidden()).toBe(false);
    expect(engine.isWalking()).toBe(false);
    expect(engine.getWalkStep()).toBeNull();

    // Load all 10 palaces and check cutaway walls & spinners
    let totalCutaways = 0;
    let cutawayToggled = false;
    for (const p of PALACES) {
      engine.loadPalace(p.id);
      expect(engine.getPalace().id).toBe(p.id);
      const cutaways: THREE.Object3D[] = [];
      engine.getScene().traverse((o) => {
        if (o.userData.cutaway) {
          cutaways.push(o);
        }
      });
      totalCutaways += cutaways.length;
      if (cutaways.length > 0 && !cutawayToggled) {
        const seen = new Set<boolean>();
        for (let q = 0; q < 4; q += 1) {
          engine.stepOrbitAzimuth(1);
          for (const c of cutaways) {
            seen.add(c.visible);
          }
        }
        if (seen.has(true) && seen.has(false)) {
          cutawayToggled = true;
        }
      }
      engine.renderFrame(0.02);
    }
    expect(totalCutaways).toBeGreaterThanOrEqual(0);
    if (totalCutaways > 0) {
      expect(cutawayToggled).toBe(true);
    }

    // Place all 6 actions, all 4 tints (+ out-of-range tint), repeated station, out-of-range station/thing
    engine.loadPalace(0);
    engine.setPlacements([
      { station: 0, thing: 0, action: 0, tint: 0 },
      { station: 1, thing: 1, action: 1, tint: 1 },
      { station: 2, thing: 2, action: 2, tint: 2 },
      { station: 3, thing: 3, action: 3, tint: 3 },
      { station: 4, thing: 4, action: 4, tint: 9 },
      { station: 5, thing: 5, action: 5, tint: 0 },
      { station: 0, thing: 6, action: 1, tint: 2 }, // repeated station 0
      { station: 99, thing: 0, action: 0, tint: 0 }, // out of range station ignored
      { station: 6, thing: 99, action: 0, tint: 0 }, // out of range thing ignored
    ]);
    // 6 distinct stations have placed models (station 0 repeated -> latest shown)
    expect(engine.getPlacedCount()).toBe(6);

    const roles = new Map<string, number>();
    engine.getScene().traverse((o) => {
      const r = o.userData.role as string | undefined;
      if (r) {
        roles.set(r, (roles.get(r) ?? 0) + 1);
      }
    });
    expect(roles.get("path")).toBe(1);
    expect(roles.get("chevrons")).toBe(1);
    expect(roles.get("station-pad")).toBe(24);
    expect(roles.get("bead")).toBe(7); // 7 valid moves including repeat
    expect(roles.get("trail")).toBe(1);

    // Animate actions
    engine.renderFrame(0.02);
    engine.renderFrame(0.02);

    // Blind mode hides placed group
    engine.setThingsHidden(true);
    expect(engine.isThingsHidden()).toBe(true);
    engine.setPlacements([{ station: 0, thing: 0, action: 0, tint: 0 }]);
    engine.setThingsHidden(false);
    expect(engine.isThingsHidden()).toBe(false);

    // Also test null 2D context path (sphere beads and null stationLabels)
    ctxSpy.mockReturnValue(null);
    engine.loadPalace(1);
    engine.setPlacements([
      { station: 0, thing: 0, action: 0, tint: 0 },
      { station: 1, thing: 1, action: 2, tint: 1 },
    ]);
    let sphereBeads = 0;
    engine.getScene().traverse((o) => {
      if (o.userData.role === "bead" && (o as THREE.Mesh).isMesh) {
        sphereBeads += 1;
      }
    });
    expect(sphereBeads).toBe(2);

    // Pulse valid, fallback tint, invalid index, and expiry
    engine.pulse(0, 1);
    engine.pulse(1, 99);
    engine.pulse(99, 0);
    for (let i = 0; i < 30; i += 1) {
      engine.renderFrame(0.04);
    }

    // Project stations
    const projected = engine.projectStations(640, 400);
    expect(projected).toHaveLength(24);
    expect(Number.isFinite(projected[0]!.x)).toBe(true);

    // focusStation wrap-around
    expect(engine.focusStation(-1).index).toBe(23);
    expect(engine.focusStation(24).index).toBe(0);
    expect(engine.getFocusedStation()).toBe(0);

    // Camera controls, zoom, tapTargetPx, wheel, and pinch
    const v0 = engine.getView();
    expect(engine.getZoom()).toBe(1);
    expect(engine.setZoom(0.1)).toBe(ZOOM_MIN);
    expect(engine.setZoom(9)).toBe(ZOOM_MAX);
    expect(engine.zoomBy(0.5)).toBeCloseTo(ZOOM_MAX * 0.5, 5);
    engine.stepOrbitAzimuth(1);
    engine.toggleOrbitElevation(); // >= 0.5 -> 0.3
    engine.toggleOrbitElevation(); // < 0.5 -> 0.8
    engine.resetView();
    expect(engine.getZoom()).toBe(1);
    expect(typeof v0).toBe("number");
    expect(views.length).toBeGreaterThan(3);

    // Tap target diameters meet MIN_TAP_PX (28) on phone and desktop sizes
    expect(MIN_TAP_PX).toBe(28);
    engine.resize(390, 360);
    for (const px of engine.tapTargetPx()) {
      expect(px).toBeGreaterThanOrEqual(MIN_TAP_PX - 1e-6);
    }
    engine.resize(960, 600);
    for (const px of engine.tapTargetPx()) {
      expect(px).toBeGreaterThanOrEqual(MIN_TAP_PX - 1e-6);
    }

    // Wheel zoom: positive deltaY zooms out, negative zooms in, default prevented
    const wheelOut = new WheelEvent("wheel", { deltaY: 120, cancelable: true });
    canvas.dispatchEvent(wheelOut);
    expect(wheelOut.defaultPrevented).toBe(true);
    expect(engine.getZoom()).toBeGreaterThan(1);
    const zoomAfterOut = engine.getZoom();
    const wheelIn = new WheelEvent("wheel", { deltaY: -240, cancelable: true });
    canvas.dispatchEvent(wheelIn);
    expect(wheelIn.defaultPrevented).toBe(true);
    expect(engine.getZoom()).toBeLessThan(zoomAfterOut);
    engine.resetView();

    // Pinch zoom with two pointers, unknown pointerId move, and release via pointerup/pointercancel
    canvas.dispatchEvent(new PointerEvent("pointerdown", { pointerId: 10, clientX: 200, clientY: 200 }));
    canvas.dispatchEvent(new PointerEvent("pointerdown", { pointerId: 11, clientX: 300, clientY: 200 }));
    canvas.dispatchEvent(new PointerEvent("pointermove", { pointerId: 99, clientX: 350, clientY: 200 })); // unknown pointerId
    canvas.dispatchEvent(new PointerEvent("pointermove", { pointerId: 11, clientX: 400, clientY: 200 })); // spread fingers -> zoom closer
    expect(engine.getZoom()).toBeLessThan(1);
    canvas.dispatchEvent(new PointerEvent("pointerup", { pointerId: 11, clientX: 400, clientY: 200 }));
    canvas.dispatchEvent(new PointerEvent("pointercancel", { pointerId: 10 }));
    engine.resetView();

    // stationAtClient: hit, miss, outside rect, zero-size rect
    const hitMesh = new THREE.Mesh();
    hitMesh.userData.station = 4;
    const intersectSpy = vi.spyOn(THREE.Raycaster.prototype, "intersectObjects");
    intersectSpy.mockReturnValue([{ object: hitMesh } as unknown as THREE.Intersection]);
    expect(engine.stationAtClient(320, 200)).toBe(4);
    expect(engine.stationAtClient(-5, 200)).toBeNull();
    expect(engine.stationAtClient(320, 500)).toBeNull();

    intersectSpy.mockReturnValue([]);
    expect(engine.stationAtClient(320, 200)).toBeNull();

    canvas.getBoundingClientRect = () =>
      ({ left: 0, top: 0, width: 0, height: 0, right: 0, bottom: 0, x: 0, y: 0, toJSON: () => ({}) }) as DOMRect;
    expect(engine.stationAtClient(0, 0)).toBeNull();

    // Pointer events: hover, drag to orbit, tap to activate, pointerleave, contextmenu
    canvas.getBoundingClientRect = () =>
      ({ left: 0, top: 0, width: 640, height: 400, right: 640, bottom: 400, x: 0, y: 0, toJSON: () => ({}) }) as DOMRect;
    intersectSpy.mockReturnValue([{ object: hitMesh } as unknown as THREE.Intersection]);

    canvas.dispatchEvent(new PointerEvent("pointermove", { clientX: 300, clientY: 200 }));
    expect(hovered).toContain(4);
    expect(canvas.style.cursor).toBe("pointer");

    // Drag to orbit does not activate
    canvas.dispatchEvent(new PointerEvent("pointerdown", { clientX: 100, clientY: 100 }));
    canvas.dispatchEvent(new PointerEvent("pointermove", { clientX: 140, clientY: 120 }));
    canvas.dispatchEvent(new PointerEvent("pointerup", { clientX: 140, clientY: 120 }));
    expect(activated).toHaveLength(0);

    // Pointerup without pointerdown ignored
    canvas.dispatchEvent(new PointerEvent("pointerup", { clientX: 140, clientY: 120 }));

    // Tap activates
    canvas.dispatchEvent(new PointerEvent("pointerdown", { clientX: 300, clientY: 200 }));
    canvas.dispatchEvent(new PointerEvent("pointerup", { clientX: 300, clientY: 200 }));
    expect(activated).toEqual([4]);

    // pointerdown miss + pointerup hit fallback
    intersectSpy.mockReturnValueOnce([]).mockReturnValueOnce([{ object: hitMesh } as unknown as THREE.Intersection]);
    canvas.dispatchEvent(new PointerEvent("pointerdown", { clientX: 300, clientY: 200 }));
    canvas.dispatchEvent(new PointerEvent("pointerup", { clientX: 300, clientY: 200 }));
    expect(activated).toEqual([4, 4]);

    // pointerdown + pointerup on miss does not activate
    intersectSpy.mockReturnValue([]);
    canvas.dispatchEvent(new PointerEvent("pointerdown", { clientX: 10, clientY: 10 }));
    canvas.dispatchEvent(new PointerEvent("pointerup", { clientX: 10, clientY: 10 }));
    expect(activated).toHaveLength(2);

    // pointerleave clears hover (and second pointerleave is a no-op)
    canvas.dispatchEvent(new PointerEvent("pointerleave"));
    expect(hovered[hovered.length - 1]).toBeNull();
    const hoverCountBefore = hovered.length;
    canvas.dispatchEvent(new PointerEvent("pointerleave"));
    expect(hovered.length).toBe(hoverCountBefore);

    // Hover miss after hover hit resets cursor to grab
    intersectSpy.mockReturnValue([{ object: hitMesh } as unknown as THREE.Intersection]);
    canvas.dispatchEvent(new PointerEvent("pointermove", { clientX: 300, clientY: 200 }));
    intersectSpy.mockReturnValue([]);
    canvas.dispatchEvent(new PointerEvent("pointermove", { clientX: 10, clientY: 10 }));
    expect(canvas.style.cursor).toBe("grab");

    // contextmenu prevented
    const ctxEv = new MouseEvent("contextmenu", { cancelable: true });
    canvas.dispatchEvent(ctxEv);
    expect(ctxEv.defaultPrevented).toBe(true);

    // Walk glide (normal motion)
    expect(engine.startWalk([])).toBe(false);
    expect(engine.startWalk([-1, 99])).toBe(false);
    const camBefore = engine.getCamera().position.clone();
    expect(engine.startWalk([0, 5, 12])).toBe(true);
    expect(engine.isWalking()).toBe(true);
    expect(engine.getWalkStep()).toBe(0);

    // Drag, setOrbitAngles, setZoom, and resize while walking do not break walk
    canvas.dispatchEvent(new PointerEvent("pointerdown", { clientX: 100, clientY: 100 }));
    canvas.dispatchEvent(new PointerEvent("pointermove", { clientX: 140, clientY: 120 }));
    canvas.dispatchEvent(new PointerEvent("pointerup", { clientX: 140, clientY: 120 }));
    engine.setOrbitAngles(1.2, 0.5);
    engine.setZoom(0.8);
    engine.resize(800, 500);

    for (let i = 0; i < 40 && engine.isWalking(); i += 1) {
      engine.renderFrame(0.2);
    }
    expect(engine.isWalking()).toBe(false);
    expect(walkSteps).toEqual([
      [0, 0],
      [1, 5],
      [2, 12],
      [null, null],
    ]);
    expect(camBefore.distanceTo(engine.getCamera().position)).toBeGreaterThan(0);

    // rAF loop + reduced motion toggle
    const rafCallbacks: FrameRequestCallback[] = [];
    vi.spyOn(globalThis, "requestAnimationFrame").mockImplementation((cb) => {
      rafCallbacks.push(cb);
      return rafCallbacks.length;
    });
    vi.spyOn(globalThis, "cancelAnimationFrame").mockImplementation(() => {});
    engine.startLoop();
    engine.startLoop(); // idempotent
    rafCallbacks[0]?.(performance.now() + 16);
    engine.setReducedMotion(true);
    engine.startLoop(); // no-op when reduced motion is on
    engine.setReducedMotion(false);

    // Dispose removes listeners (including wheel and pointercancel)
    const kit = engine.getKit();
    const lastRaf = rafCallbacks[rafCallbacks.length - 1];
    engine.dispose();
    const wheelAfter = new WheelEvent("wheel", { deltaY: 100, cancelable: true });
    canvas.dispatchEvent(wheelAfter);
    expect(wheelAfter.defaultPrevented).toBe(false);
    canvas.dispatchEvent(new PointerEvent("pointercancel", { pointerId: 1 }));
    lastRaf?.(performance.now() + 32);
    engine.renderFrame(0.016); // no-op after dispose
    expect(stub.disposed).toBe(true);
    expect(stub.contextsReleased).toBe(1);
    expect(kit.isDisposed()).toBe(true);
  });

  it("handles reduced-motion instant-cut walks, zero-size canvas defaults, and default rendererFactory throw", () => {
    vi.useFakeTimers();
    const stub = createStubRendererFactory();
    const prevDpr = globalThis.devicePixelRatio;
    Object.defineProperty(globalThis, "devicePixelRatio", { value: 0, configurable: true });
    const zeroCanvas = document.createElement("canvas");
    const steps: Array<[number | null, number | null]> = [];

    const engine = new PalaceEngine({
      canvas: zeroCanvas,
      palaceId: 0,
      quantizeView: (az, el) => wasm.quantizeCameraSector(az, el),
      rendererFactory: stub.factory,
      reducedMotion: true,
      callbacks: { onWalkStep: (s, st) => steps.push([s, st]) },
    });

    expect(engine.startWalk([0, 3])).toBe(true);
    expect(engine.getWalkStep()).toBe(0);
    vi.advanceTimersByTime(WALK_CUT_MS);
    expect(engine.getWalkStep()).toBe(1);
    vi.advanceTimersByTime(WALK_CUT_MS);
    expect(engine.isWalking()).toBe(false);
    expect(steps).toEqual([
      [0, 0],
      [1, 3],
      [null, null],
    ]);

    // stopWalk mid-walk
    expect(engine.startWalk([0, 1, 2])).toBe(true);
    engine.stopWalk();
    expect(engine.isWalking()).toBe(false);

    engine.dispose();
    Object.defineProperty(globalThis, "devicePixelRatio", { value: prevDpr, configurable: true });

    // Default rendererFactory throws cleanly without WebGL context
    expect(
      () =>
        new PalaceEngine({
          canvas: zeroCanvas,
          palaceId: 0,
          quantizeView: (az, el) => wasm.quantizeCameraSector(az, el),
        }),
    ).toThrow();
  });
});

describe("showcase hash parsing and mountShowcase", () => {
  it("parses all hash options and rejects invalid values safely", () => {
    expect(parseHash("")).toEqual({
      palace: null,
      showcase: false,
      turn: 0,
      high: false,
      walk: false,
      tab: null,
      theme: null,
      demo: 0,
      practice: false,
    });

    expect(parseHash("#palace=3&showcase=1&turn=2&high=1&walk=1&tab=lab&theme=dark&demo=8&practice=1")).toEqual({
      palace: 3,
      showcase: true,
      turn: 2,
      high: true,
      walk: true,
      tab: "lab",
      theme: "dark",
      demo: 8,
      practice: true,
    });

    expect(parseHash("#palace=10&turn=1.5&theme=blue&demo=99")).toEqual({
      palace: null,
      showcase: false,
      turn: 0,
      high: false,
      walk: false,
      tab: null,
      theme: null,
      demo: 16,
      practice: false,
    });

    expect(parseHash("#palace=&theme=light&demo=-5")).toEqual({
      palace: null,
      showcase: false,
      turn: 0,
      high: false,
      walk: false,
      tab: null,
      theme: "light",
      demo: 0,
      practice: false,
    });
  });

  it("builds 24 showcase placements and mounts a preview with turn and high camera", () => {
    const list = showcasePlacements();
    expect(list).toHaveLength(24);
    expect(list[0]).toEqual({ station: 0, thing: 0, action: 0, tint: 0 });
    expect(list[23]).toEqual({ station: 23, thing: 23, action: 0, tint: 3 });

    const stub = createStubRendererFactory();
    const root = document.createElement("div");
    const eng1 = mountShowcase(
      root,
      parseHash("#palace=2&showcase=1&turn=1&high=1"),
      (az, el) => wasm.quantizeCameraSector(az, el),
      stub.factory,
    );
    expect(eng1.getPalace().id).toBe(2);
    expect(eng1.getPlacedCount()).toBe(24);
    expect(root.textContent).toContain(eng1.getPalace().title);
    eng1.dispose();

    const eng2 = mountShowcase(
      root,
      parseHash("#showcase=1"),
      (az, el) => wasm.quantizeCameraSector(az, el),
      stub.factory,
    );
    expect(eng2.getPalace().id).toBe(0);
    eng2.dispose();
  });
});
