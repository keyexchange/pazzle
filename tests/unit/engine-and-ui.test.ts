// @vitest-environment happy-dom
import fs from "node:fs";
import path from "node:path";
import * as THREE from "three";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { Pazzle3DEngine, createDefaultRenderer, type RendererFactory } from "../../src/scenes/engine.ts";
import { ApiError, PazzleApiClient } from "../../src/services/apiClient.ts";
import type { LockoutPolicyInfo, PublicAccountInfo } from "../../src/types.ts";
import {
  CAMERA_TURN_S,
  POINTING_STEP_S,
  SIGN_IN_LIMIT_S,
  estimatePlaySeconds,
  renderEntropyPanel,
  renderLockoutBanner,
  renderMathLab,
  renderMoveList,
  renderProtocolTable,
  renderSceneStrip,
  renderVaultPanel,
  strengthPolarity,
} from "../../src/ui/components.ts";
import { clearChildren, el, svgEl } from "../../src/ui/dom.ts";
import { PazzleWasmEngine, type ProtocolVersion, type WasmEntropyEvaluation } from "../../src/wasm/loader.ts";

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

beforeAll(async () => {
  wasm = await PazzleWasmEngine.fromBytes(fs.readFileSync(path.resolve("public/wasm/pazzle_core.wasm")));
});

afterEach(() => {
  vi.restoreAllMocks();
  document.body.replaceChildren();
});

describe("Pazzle3DEngine across all 6 procedural worlds", () => {
  it("builds all 6 worlds, orbits, raycasts, animates pulses/trails, handles reduced motion, and disposes", () => {
    const canvas = document.createElement("canvas");
    Object.defineProperty(canvas, "clientWidth", { value: 640, configurable: true });
    Object.defineProperty(canvas, "clientHeight", { value: 400, configurable: true });
    canvas.getBoundingClientRect = () =>
      ({ left: 0, top: 0, width: 640, height: 400, right: 640, bottom: 400, x: 0, y: 0, toJSON: () => ({}) }) as DOMRect;

    const hovered: Array<number | null> = [];
    const activated: Array<{ idx: number; verb?: number }> = [];
    const sectors: number[] = [];
    const stub = createStubRendererFactory();

    const engine = new Pazzle3DEngine({
      canvas,
      sceneId: 0,
      quantizeSector: (az, elRad) => wasm.quantizeCameraSector(az, elRad),
      rendererFactory: stub.factory,
      reducedMotion: false,
      callbacks: {
        onNodeHover: (n) => hovered.push(n ? n.index : null),
        onNodeActivate: (n, verb) => activated.push({ idx: n.index, verb }),
        onSectorChange: (s) => sectors.push(s),
      },
    });

    // Exercise all 6 scene builders
    for (let id = 0; id < 6; id += 1) {
      engine.loadScene(id);
      expect(engine.getSceneDefinition().id).toBe(id);
    }

    // Camera stepping & elevation toggle
    engine.stepOrbitAzimuth(1);
    engine.toggleOrbitElevation();
    engine.toggleOrbitElevation();
    expect(sectors.length).toBeGreaterThan(2);

    // Focus, pulse rings (including out-of-range guard), trails, resize
    expect(engine.focusNode(5).index).toBe(5);
    expect(engine.getFocusedNodeIndex()).toBe(5);
    engine.triggerActivationEffect(5, 2);
    engine.triggerActivationEffect(99, 0);
    engine.triggerActivationEffect(5, 9);
    engine.updateSequenceTrail([1]);
    engine.updateSequenceTrail([1, 5, 99, 12]);
    engine.resize(800, 500);

    // Advance frames so pulse ring fades and is cleaned up
    for (let i = 0; i < 60; i += 1) {
      engine.renderFrame(0.02);
    }

    // Exercise requestAnimationFrame loop + reduced motion toggle
    const rafCallbacks: FrameRequestCallback[] = [];
    vi.spyOn(globalThis, "requestAnimationFrame").mockImplementation((cb) => {
      rafCallbacks.push(cb);
      return rafCallbacks.length;
    });
    vi.spyOn(globalThis, "cancelAnimationFrame").mockImplementation(() => {});
    engine.startLoop();
    engine.startLoop(); // idempotent while running
    rafCallbacks[0]?.(performance.now() + 16);
    engine.setReducedMotion(true);
    engine.startLoop(); // no-op under reduced motion
    engine.setReducedMotion(false);

    // Mock raycaster hits to test pointer hover, drag, hold, shift/alt/right-click, dblclick
    const hitMesh = new THREE.Mesh();
    hitMesh.userData.nodeIndex = 3;
    const intersectSpy = vi.spyOn(THREE.Raycaster.prototype, "intersectObjects");
    intersectSpy.mockReturnValue([{ object: hitMesh } as unknown as THREE.Intersection]);

    canvas.dispatchEvent(new PointerEvent("pointermove", { clientX: 320, clientY: 200 }));
    expect(hovered).toContain(3);

    // Drag gesture does not activate
    canvas.dispatchEvent(new PointerEvent("pointerdown", { clientX: 100, clientY: 100 }));
    canvas.dispatchEvent(new PointerEvent("pointermove", { clientX: 140, clientY: 120 }));
    canvas.dispatchEvent(new PointerEvent("pointerup", { clientX: 140, clientY: 120 }));
    expect(activated).toHaveLength(0);

    // Pointerup without pointerdown is ignored
    canvas.dispatchEvent(new PointerEvent("pointerup", { clientX: 140, clientY: 120 }));

    // Right-click (button 2), Shift-click, Alt-click, and Hold
    canvas.dispatchEvent(new PointerEvent("pointerdown", { clientX: 200, clientY: 200, button: 2 }));
    canvas.dispatchEvent(new PointerEvent("pointerup", { clientX: 200, clientY: 200, button: 2 }));
    canvas.dispatchEvent(new PointerEvent("pointerdown", { clientX: 200, clientY: 200 }));
    canvas.dispatchEvent(new PointerEvent("pointerup", { clientX: 200, clientY: 200, shiftKey: true }));
    canvas.dispatchEvent(new PointerEvent("pointerdown", { clientX: 200, clientY: 200 }));
    canvas.dispatchEvent(new PointerEvent("pointerup", { clientX: 200, clientY: 200, altKey: true }));

    let nowVal = 1000;
    vi.spyOn(performance, "now").mockImplementation(() => nowVal);
    canvas.dispatchEvent(new PointerEvent("pointerdown", { clientX: 200, clientY: 200 }));
    nowVal = 1500;
    canvas.dispatchEvent(new PointerEvent("pointerup", { clientX: 200, clientY: 200 }));

    canvas.dispatchEvent(new MouseEvent("dblclick", { clientX: 200, clientY: 200 }));
    const ctxEv = new MouseEvent("contextmenu", { cancelable: true });
    canvas.dispatchEvent(ctxEv);
    expect(ctxEv.defaultPrevented).toBe(true);
    expect(activated.map((a) => a.verb)).toEqual([3, 5, 4, 2, 1]);

    // Miss raycast clears hover and ignores click/dblclick
    intersectSpy.mockReturnValue([]);
    canvas.dispatchEvent(new PointerEvent("pointermove", { clientX: 10, clientY: 10 }));
    expect(hovered[hovered.length - 1]).toBeNull();
    canvas.dispatchEvent(new PointerEvent("pointerdown", { clientX: 10, clientY: 10 }));
    canvas.dispatchEvent(new PointerEvent("pointerup", { clientX: 10, clientY: 10 }));
    canvas.dispatchEvent(new MouseEvent("dblclick", { clientX: 10, clientY: 10 }));

    // Zero-size canvas rect returns null safely
    canvas.getBoundingClientRect = () =>
      ({ left: 0, top: 0, width: 0, height: 0, right: 0, bottom: 0, x: 0, y: 0, toJSON: () => ({}) }) as DOMRect;
    canvas.dispatchEvent(new PointerEvent("pointermove", { clientX: 10, clientY: 10 }));

    // Non-numeric userData returns null safely
    canvas.getBoundingClientRect = () =>
      ({ left: 0, top: 0, width: 640, height: 400, right: 640, bottom: 400, x: 0, y: 0, toJSON: () => ({}) }) as DOMRect;
    const badMesh = new THREE.Mesh();
    intersectSpy.mockReturnValue([{ object: badMesh } as unknown as THREE.Intersection]);
    canvas.dispatchEvent(new PointerEvent("pointermove", { clientX: 10, clientY: 10 }));

    // PointerDown miss followed by PointerUp hit exercises fallback pickNodeAtClient (before dispose!)
    intersectSpy.mockReturnValueOnce([]).mockReturnValueOnce([{ object: hitMesh } as unknown as THREE.Intersection]);
    canvas.dispatchEvent(new PointerEvent("pointerdown", { clientX: 200, clientY: 200 }));
    canvas.dispatchEvent(new PointerEvent("pointerup", { clientX: 200, clientY: 200 }));

    // Exercise createDefaultRenderer directly with a stub WebGLRenderer constructor
    class FakeWebGLRenderer {
      toneMapping = 0;
      toneMappingExposure = 0;
      setSize = () => {};
      setPixelRatio = () => {};
      render = () => {};
      dispose = () => {};
    }
    const defRenderer = createDefaultRenderer(
      canvas,
      FakeWebGLRenderer as unknown as typeof THREE.WebGLRenderer,
    );
    expect((defRenderer as unknown as FakeWebGLRenderer).toneMappingExposure).toBe(1.15);

    // Canvas with zero clientWidth/Height and zero devicePixelRatio uses default dimensions
    const prevDpr = globalThis.devicePixelRatio;
    Object.defineProperty(globalThis, "devicePixelRatio", { value: 0, configurable: true });
    const zeroCanvas = document.createElement("canvas");
    const zeroEngine = new Pazzle3DEngine({
      canvas: zeroCanvas,
      sceneId: 0,
      quantizeSector: (az, elRad) => wasm.quantizeCameraSector(az, elRad),
      rendererFactory: stub.factory,
    });
    expect(zeroEngine.getCurrentSector()).toBe(0);
    zeroEngine.dispose();
    Object.defineProperty(globalThis, "devicePixelRatio", { value: prevDpr, configurable: true });

    // Default rendererFactory branch throws cleanly in headless DOM without WebGL context
    expect(
      () =>
        new Pazzle3DEngine({
          canvas: zeroCanvas,
          sceneId: 0,
          quantizeSector: (az, elRad) => wasm.quantizeCameraSector(az, elRad),
        }),
    ).toThrow();

    // Advance rAF callback after dispose to cover exit guard
    const rafCb = rafCallbacks[rafCallbacks.length - 1];
    engine.dispose();
    rafCb?.(performance.now() + 32);
    engine.renderFrame(0.016); // no-op after dispose
    expect(stub.disposed).toBe(true);
    expect(stub.contextsReleased).toBe(2); // engine and zeroEngine
  });
});

describe("DOM helpers, UI components, and ApiClient", () => {
  const samplePolicy: LockoutPolicyInfo = {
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

  function makeAccount(protocol: ProtocolVersion, sceneId = 0): PublicAccountInfo {
    return {
      id: "acc-1",
      tenantId: "acme-corp",
      usernameMasked: "al***e",
      displayName: "Alice",
      role: "user",
      protocol,
      sceneId,
      useCadence: false,
      moveCount: 6,
      effectiveBits: 74,
      strengthTier: "good",
      lockoutProfile: "enterprise",
      policy: samplePolicy,
      lockout: { isLocked: false, remainingMs: 0, failedAttempts: 0, nextFailureDelayMs: 0, autoResetAtMs: null },
      metadata: {},
      createdAtMs: 1000,
      updatedAtMs: 1000,
    };
  }

  it("renders safe DOM/SVG nodes and all component states", () => {
    const node = el("div", { id: "box", hidden: false, disabled: true, title: undefined }, "hello", null, el("span", undefined, "world"));
    expect(node.getAttribute("disabled")).toBe("");
    expect(node.textContent).toBe("helloworld");
    clearChildren(node);
    expect(node.childNodes).toHaveLength(0);

    const svg = svgEl("svg", { viewBox: "0 0 10 10" }, svgEl("title", undefined, "icon"));
    expect(svg.namespaceURI).toBe("http://www.w3.org/2000/svg");

    expect(strengthPolarity("maximum")).toBe("ok");
    expect(strengthPolarity("strong")).toBe("ok");
    expect(strengthPolarity("good")).toBe("warn");
    expect(strengthPolarity("fair")).toBe("warn");
    expect(strengthPolarity("weak")).toBe("error");

    expect(renderEntropyPanel(null, 60, 0).textContent).toContain("Play at least 6 moves");
    expect(renderEntropyPanel(null, 60, 3).textContent).toContain("Add 3 more");

    const weakEval: WasmEntropyEvaluation = {
      ok: true,
      commitmentHex: "0".repeat(64),
      canonicalHex: "00",
      moveCount: 6,
      statesPerMove: 4608,
      combinatorialBits: 75.6,
      effectiveMinBits: 35,
      spaceLog10: 22.76,
      effectiveSpaceLog10: 10.5,
      equivAscii95Len: 5.3,
      equivAlnum62Len: 5.8,
      equivLower36Len: 6.7,
      equivPin10Len: 10.5,
      uniqueNodes: 3,
      uniqueVerbs: 1,
      uniqueSectors: 1,
      uniqueHarmonics: 1,
      uniqueItems: 0,
      protocol: 1,
      onlineBreachProb100y: 0.001,
      offlineCrackYearsLog10: 1,
      strengthTier: "weak",
    };
    expect(renderEntropyPanel(weakEval, 60, 6).textContent).toContain("Orbit the camera");

    const strongEval: WasmEntropyEvaluation = {
      ...weakEval,
      effectiveMinBits: 92,
      uniqueNodes: 6,
      uniqueVerbs: 4,
      uniqueSectors: 3,
      uniqueHarmonics: 2,
      onlineBreachProb100y: 1e-22,
      strengthTier: "strong",
    };
    // Regression: diverse 6-move sequence (75.6 bits) below 78-bit High Assurance floor MUST show error banner
    const subFloorDiverse: WasmEntropyEvaluation = {
      ...strongEval,
      effectiveMinBits: 75.6,
      strengthTier: "good",
    };
    const subFloorDom = renderEntropyPanel(subFloorDiverse, 78, 6);
    expect(subFloorDom.querySelector("[data-kind='error']")?.textContent).toContain("Below 78-bit policy minimum");
    expect(subFloorDom.textContent).not.toContain("Meets 78-bit policy");

    // Above floor with tips still shows warn banner
    const aboveWithTips: WasmEntropyEvaluation = {
      ...strongEval,
      effectiveMinBits: 65,
      uniqueSectors: 1,
      strengthTier: "good",
    };
    expect(renderEntropyPanel(aboveWithTips, 60, 6).querySelector("[data-kind='warn']")?.textContent).toContain("Orbit the camera");
    expect(renderEntropyPanel(strongEval, 60, 6).textContent).toContain("Meets 60-bit policy");

    expect(renderMoveList(0, [], false).textContent).toContain("No moves recorded yet");
    expect(
      renderMoveList(0, [{ node: 0, verb: 0, sector: 0, harmonic: 0, cadence: 0 }, { node: 99, verb: 9, sector: 9, harmonic: 9, cadence: 9 }], true).textContent,
    ).toContain("Node 100");

    expect(renderLockoutBanner(null)).toBeNull();
    expect(
      renderLockoutBanner({ isLocked: true, remainingMs: 4000, failedAttempts: 4, nextFailureDelayMs: 8000, autoResetAtMs: Date.now() + 10000 })?.textContent,
    ).toContain("Exponential backoff active");
    expect(
      renderLockoutBanner({ isLocked: true, remainingMs: 4000, failedAttempts: 4, nextFailureDelayMs: 8000, autoResetAtMs: null })?.textContent,
    ).toContain("4.0s remaining");
    expect(
      renderLockoutBanner({ isLocked: false, remainingMs: 0, failedAttempts: 0, nextFailureDelayMs: 0, autoResetAtMs: null, autoResetApplied: true })?.textContent,
    ).toContain("auto-reset");
    expect(
      renderLockoutBanner({ isLocked: false, remainingMs: 0, failedAttempts: 2, nextFailureDelayMs: 2000, autoResetAtMs: null })?.textContent,
    ).toContain("2 failed attempt");
    expect(
      renderLockoutBanner({ isLocked: false, remainingMs: 0, failedAttempts: 0, nextFailureDelayMs: 0, autoResetAtMs: null }),
    ).toBeNull();

    // Scene strip click callback
    const picked: number[] = [];
    const strip = renderSceneStrip(0, (id) => picked.push(id));
    strip.querySelectorAll<HTMLButtonElement>(".scene-pill")[3]!.click();
    expect(picked).toEqual([3]);
  });

  it("renders Math & Lockout Lab, play-time estimates, key type chips, protocol table, and Vault for protocol 1 and 2 accounts", () => {
    // Play-time model matches docs/mathematical-proof.md section 5
    expect(POINTING_STEP_S).toEqual([0.45, 0.85]);
    expect(CAMERA_TURN_S).toEqual([0.25, 0.4]);
    expect(SIGN_IN_LIMIT_S).toBe(10);

    const v2Six = estimatePlaySeconds(6, 2);
    expect(v2Six.low).toBeCloseTo(5.4, 5);
    expect(v2Six.high).toBeCloseTo(10.2, 5);
    const v2Eight = estimatePlaySeconds(8, 2);
    expect(v2Eight.low).toBeCloseTo(7.2, 5);
    expect(v2Eight.high).toBeCloseTo(13.6, 5);
    const v1Six = estimatePlaySeconds(6, 1);
    expect(v1Six.low).toBeCloseTo(6 * 0.45 + 2 * 0.25, 5);
    expect(v1Six.high).toBeCloseTo(6 * 0.85 + 2 * 0.4, 5);

    const changes: Array<{ moves: number; cadence: boolean; policy: string; protocol: ProtocolVersion }> = [];
    const lab = renderMathLab(
      wasm,
      [
        samplePolicy,
        {
          id: "interactive",
          label: "Interactive Demo",
          description: "",
          graceAttempts: 2,
          baseDelayMs: 2000,
          multiplier: 2,
          maxDelayMs: 32_000,
          autoResetQuietMs: 20_000,
          minEffectiveBits: 50,
        },
      ],
      8,
      false,
      "nonexistent",
      (moves, cadence, policy, protocol) => changes.push({ moves, cadence, policy, protocol }),
    );
    expect(lab.querySelector("h2")?.textContent).toBe("Math & Lockout Lab");
    expect(lab.textContent).toContain("Journey length: 8 moves (about 7.2 to 13.6 s for a practiced user)");
    expect(lab.querySelector("[data-role='time-warning']")?.textContent).toBe(
      "Longer journeys may not fit in 10 seconds; practice until you can.",
    );
    expect(lab.textContent).toContain("100-year online guess probability (if every choice were random)");
    expect(lab.textContent).toContain("Total search space");
    expect(lab.textContent).toContain("Shape worlds (v1) and memory palaces (v2) side by side");

    // Protocol 1 with 6 moves fits in 10 s -> no time-warning banner
    const labShortV1 = renderMathLab(wasm, [samplePolicy], 6, false, "enterprise", () => {}, 1);
    expect(labShortV1.querySelector("[data-role='time-warning']")).toBeNull();

    // Click both key type chips (v2 and v1)
    const chips = Array.from(lab.querySelectorAll<HTMLButtonElement>(".chip-btn"));
    expect(chips.map((c) => c.textContent)).toEqual(["Memory palaces (v2)", "Shape worlds (v1)"]);
    chips[1]!.click();
    chips[0]!.click();

    // Exercise slider, cadence checkbox, and policy select
    const slider = lab.querySelector<HTMLInputElement>("#lab-moves")!;
    slider.value = "10";
    slider.dispatchEvent(new Event("input"));
    const cadBox = lab.querySelector<HTMLInputElement>("#lab-cadence")!;
    cadBox.checked = true;
    cadBox.dispatchEvent(new Event("change"));
    const polSel = lab.querySelector<HTMLSelectElement>("#lab-policy")!;
    polSel.value = "interactive";
    polSel.dispatchEvent(new Event("change"));

    expect(changes).toEqual([
      { moves: 8, cadence: false, policy: "nonexistent", protocol: 1 },
      { moves: 8, cadence: false, policy: "nonexistent", protocol: 2 },
      { moves: 10, cadence: false, policy: "nonexistent", protocol: 2 },
      { moves: 8, cadence: true, policy: "nonexistent", protocol: 2 },
      { moves: 8, cadence: false, policy: "interactive", protocol: 2 },
    ]);

    // Protocol table with rhythm on
    const tableWithCadence = renderProtocolTable(wasm, true);
    expect(tableWithCadence.textContent).toContain("each times 3 with rhythm");
    expect(tableWithCadence.querySelectorAll("tbody tr")).toHaveLength(11); // moves 6..16

    // High-risk policy exercises warn polarity on breach probability
    const labHighRisk = renderMathLab(
      wasm,
      [{ id: "interactive", label: "Fast", description: "", graceAttempts: 3, baseDelayMs: 10, multiplier: 1, maxDelayMs: 10, autoResetQuietMs: 10, minEffectiveBits: 10 }],
      1,
      false,
      "interactive",
      () => {},
      1,
    );
    expect(labHighRisk.querySelector("[data-polarity='warn']")).not.toBeNull();

    // Vault: signed out
    const emptyVault = renderVaultPanel(null, [], [samplePolicy], {
      onPolicyChange: () => {},
      onLogout: () => {},
      onDeleteRequest: () => {},
    });
    expect(emptyVault.textContent).toContain("No active session");

    // Vault: protocol 1 account with empty audit log
    const vaultV1 = renderVaultPanel(makeAccount(1, 2), [], [samplePolicy], {
      onPolicyChange: () => {},
      onLogout: () => {},
      onDeleteRequest: () => {},
    });
    expect(vaultV1.textContent).toContain("Shape world:");
    expect(vaultV1.textContent).toContain("No audit events recorded yet");

    // Vault: protocol 2 account with audit events and interactive handlers
    const onPolicyChange = vi.fn();
    const onLogout = vi.fn();
    const onDeleteRequest = vi.fn();
    const vaultV2 = renderVaultPanel(
      makeAccount(2, 3),
      [{ id: 1, accountId: "acc-1", tenantId: "acme-corp", username: "alice", eventType: "ENROLL", detailJson: "{}", createdAtMs: 1000 }],
      [
        samplePolicy,
        { ...samplePolicy, id: "strict", label: "High Assurance" },
      ],
      { onPolicyChange, onLogout, onDeleteRequest },
    );
    expect(vaultV2.textContent).toContain("Palace:");
    expect(vaultV2.textContent).toContain("ENROLL");
    const vSel = vaultV2.querySelector<HTMLSelectElement>("#vault-policy")!;
    vSel.value = "strict";
    vSel.dispatchEvent(new Event("change"));
    Array.from(vaultV2.querySelectorAll<HTMLButtonElement>("button")).find((b) => b.textContent === "Sign out")!.click();
    Array.from(vaultV2.querySelectorAll<HTMLButtonElement>("button")).find((b) => b.textContent === "Delete account")!.click();
    expect(onPolicyChange).toHaveBeenCalledWith("strict");
    expect(onLogout).toHaveBeenCalledTimes(1);
    expect(onDeleteRequest).toHaveBeenCalledTimes(1);
  });

  it("handles PazzleApiClient CSRF caching, all endpoints, and errors", async () => {
    const calls: string[] = [];
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      calls.push(`${init?.method ?? "GET"} ${url}`);
      if (url.endsWith("/api/csrf")) {
        return new Response(JSON.stringify({ csrfToken: "c".repeat(64) }), { status: 200 });
      }
      if (url.endsWith("/api/health")) {
        return new Response(JSON.stringify({ status: "ok", version: "2.2.0", wasmCoreVersion: "2.2.0", statesPerMove: 4608, accountsEnrolled: 0 }), { status: 200 });
      }
      if (url.endsWith("/api/analyze")) {
        return new Response(JSON.stringify({ error: "WEAK", message: "Too weak", details: { min: 60 } }), { status: 422 });
      }
      if (url.endsWith("/api/account/rotate")) {
        return new Response(JSON.stringify({}), { status: 500 });
      }
      return new Response(JSON.stringify({ ok: true, csrfToken: "d".repeat(64) }), { status: 200 });
    });

    const client = new PazzleApiClient({ fetchImpl: fetchMock as unknown as typeof fetch });
    expect((await client.health()).status).toBe("ok");
    await client.listPolicies();
    await client.getSession();
    expect(await client.ensureCsrf()).toBe("c".repeat(64));
    expect(await client.ensureCsrf()).toBe("c".repeat(64)); // cached
    client.clearCsrf();

    const dummySeq = { protocol: 2 as const, sceneId: 0, useCadence: false, durationMs: 4000, moves: [] };
    await client.enroll({ tenantId: "a", username: "b", displayName: "B", lockoutProfile: "enterprise", sequence: dummySeq });
    await client.challenge({ tenantId: "a", username: "b" });
    await client.verify({ tenantId: "a", username: "b", challengeNonce: "0".repeat(64), sequence: dummySeq });
    await client.updatePolicy("strict");
    await expect(
      client.analyze({ tenantId: "a", username: "b", lockoutProfile: "enterprise", sequence: dummySeq }),
    ).rejects.toBeInstanceOf(ApiError);
    await expect(
      client.rotateSequence({ currentSequence: dummySeq, newSequence: dummySeq }),
    ).rejects.toThrow("Request failed.");
    await client.logout();
    await client.deleteAccount();
    expect(calls.length).toBeGreaterThan(8);
  });
});
