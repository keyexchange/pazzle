// @vitest-environment happy-dom
import fs from "node:fs";
import path from "node:path";
import * as THREE from "three";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { PazzleApp, autoMount, mountBrowserApp } from "../../src/main.ts";
import { Pazzle3DEngine, createDefaultRenderer, type RendererFactory } from "../../src/scenes/engine.ts";
import { ApiError, PazzleApiClient } from "../../src/services/apiClient.ts";
import {
  renderEntropyPanel,
  renderLockoutBanner,
  renderMathLab,
  renderMoveList,
  renderVaultPanel,
  strengthPolarity,
} from "../../src/ui/components.ts";
import { el, svgEl } from "../../src/ui/dom.ts";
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
  });
});

describe("DOM helpers, UI components, and ApiClient", () => {
  it("renders safe DOM/SVG nodes and all component states", () => {
    const node = el("div", { id: "box", hidden: false, disabled: true, title: undefined }, "hello", null, el("span", undefined, "world"));
    expect(node.getAttribute("disabled")).toBe("");
    expect(node.textContent).toBe("helloworld");

    const svg = svgEl("svg", { viewBox: "0 0 10 10" }, svgEl("title", undefined, "icon"));
    expect(svg.namespaceURI).toBe("http://www.w3.org/2000/svg");

    expect(strengthPolarity("maximum")).toBe("ok");
    expect(strengthPolarity("good")).toBe("warn");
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
    // Regression: diverse 6-move sequence (75.6 bits) below 78-bit High Assurance floor MUST show error banner, never green ok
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
        return new Response(JSON.stringify({ status: "ok", version: "1.0.0", wasmCoreVersion: "1.0.0", statesPerMove: 4608, accountsEnrolled: 0 }), { status: 200 });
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

    const dummySeq = { sceneId: 0, useCadence: false, durationMs: 4000, moves: [] };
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

    // Empty audit events in Vault + fallback policy in MathLab
    const vaultEmptyAudit = renderVaultPanel(
      {
        id: "1",
        tenantId: "t",
        usernameMasked: "u**",
        displayName: "U",
        role: "user",
        sceneId: 0,
        useCadence: false,
        moveCount: 6,
        effectiveBits: 70,
        strengthTier: "good",
        lockoutProfile: "enterprise",
        policy: {
          id: "enterprise",
          label: "Ent",
          description: "",
          graceAttempts: 3,
          baseDelayMs: 2000,
          multiplier: 2,
          maxDelayMs: 86_400_000,
          autoResetQuietMs: 86_400_000,
          minEffectiveBits: 60,
        },
        lockout: { isLocked: false, remainingMs: 0, failedAttempts: 0, nextFailureDelayMs: 0, autoResetAtMs: null },
        metadata: {},
        createdAtMs: 0,
        updatedAtMs: 0,
      },
      [],
      [],
      { onPolicyChange: () => {}, onLogout: () => {}, onDeleteRequest: () => {} },
    );
    expect(vaultEmptyAudit.textContent).toContain("No audit events recorded yet");
    const labFallback = renderMathLab(
      wasm,
      [{ id: "enterprise", label: "Ent", description: "", graceAttempts: 3, baseDelayMs: 2000, multiplier: 2, maxDelayMs: 86_400_000, autoResetQuietMs: 86_400_000, minEffectiveBits: 60 }],
      8,
      false,
      "nonexistent",
      () => {},
    );
    expect(labFallback.textContent).toContain("Combinatorial");
    // Exercise dynamic warn polarity when online guess probability >= 1e-12
    const labHighRisk = renderMathLab(
      wasm,
      [{ id: "interactive", label: "Fast", description: "", graceAttempts: 3, baseDelayMs: 10, multiplier: 1, maxDelayMs: 10, autoResetQuietMs: 10, minEffectiveBits: 10 }],
      1,
      false,
      "interactive",
      () => {},
    );
    expect(labHighRisk.querySelector("[data-polarity='warn']")).not.toBeNull();
  });
});

describe("PazzleApp full SPA integration", () => {
  it("drives Enroll, Sign In, Lockout countdown, Math Lab, Vault, keyboard nav, theme, and delete modal", async () => {
    const policies = [
      {
        id: "enterprise" as const,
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
        id: "interactive" as const,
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
    const sampleAccount = {
      id: "acc-1",
      tenantId: "acme-corp",
      usernameMasked: "al***e",
      displayName: "Alice",
      role: "user" as const,
      sceneId: 0,
      useCadence: false,
      moveCount: 6,
      effectiveBits: 74,
      strengthTier: "good",
      lockoutProfile: "enterprise" as const,
      policy: policies[0]!,
      lockout: { isLocked: false, remainingMs: 0, failedAttempts: 0, nextFailureDelayMs: 0, autoResetAtMs: null },
      metadata: {},
      createdAtMs: 1000,
      updatedAtMs: 1000,
    };

    let signedIn = false;
    let challengeMode: "ok" | "locked" | "fail-api" | "fail-net" = "ok";

    const api = {
      listPolicies: vi.fn(async () => ({ policies })),
      getSession: vi.fn(async () => ({
        authenticated: signedIn,
        account: signedIn ? sampleAccount : null,
        auditEvents: signedIn
          ? [{ id: 1, accountId: "acc-1", tenantId: "acme-corp", username: "alice", eventType: "ENROLL", detailJson: "{}", createdAtMs: 1000 }]
          : [],
      })),
      enroll: vi.fn(async () => {
        signedIn = true;
        return {
          account: sampleAccount,
          evaluation: { effectiveMinBits: 74, equivAscii95Len: 11.2 } as WasmEntropyEvaluation,
          csrfToken: "a".repeat(64),
        };
      }),
      challenge: vi.fn(async () => {
        if (challengeMode === "locked") {
          return {
            challengeNonce: "b".repeat(64),
            expiresAtMs: Date.now() + 60000,
            lockout: { isLocked: true, remainingMs: 4000, failedAttempts: 4, nextFailureDelayMs: 8000, autoResetAtMs: Date.now() + 20000 },
          };
        }
        return {
          challengeNonce: "b".repeat(64),
          expiresAtMs: Date.now() + 60000,
          lockout: { isLocked: false, remainingMs: 0, failedAttempts: 0, nextFailureDelayMs: 0, autoResetAtMs: null },
        };
      }),
      verify: vi.fn(async () => {
        if (challengeMode === "fail-api") {
          throw new ApiError(429, "ACCOUNT_LOCKED", "Locked for 2s", {
            remainingMs: 2000,
            failedAttempts: 4,
            nextFailureDelayMs: 4000,
            autoResetAtMs: Date.now() + 20000,
          });
        }
        if (challengeMode === "fail-net") {
          throw new Error("Network down");
        }
        signedIn = true;
        return { authenticated: true, account: sampleAccount, csrfToken: "c".repeat(64) };
      }),
      updatePolicy: vi.fn(async () => ({ account: { ...sampleAccount, lockoutProfile: "interactive" as const } })),
      logout: vi.fn(async () => {
        signedIn = false;
        return { authenticated: false };
      }),
      deleteAccount: vi.fn(async () => {
        signedIn = false;
        return { deleted: true };
      }),
    } as unknown as PazzleApiClient;

    vi.useFakeTimers();
    const root = document.createElement("div");
    document.body.appendChild(root);
    const stub = createStubRendererFactory();

    const app = new PazzleApp({ root, wasm, api, rendererFactory: stub.factory, reducedMotion: true });
    await app.init();

    // Theme toggle
    app.toggleTheme();
    expect(document.documentElement.getAttribute("data-theme")).toBe("dark");
    app.toggleTheme();

    // Form inputs & cadence checkbox
    const tenantIn = root.querySelector<HTMLInputElement>("#tenant-input")!;
    tenantIn.value = "acme-corp";
    tenantIn.dispatchEvent(new Event("input"));
    const userIn = root.querySelector<HTMLInputElement>("#username-input")!;
    userIn.value = "alice";
    userIn.dispatchEvent(new Event("input"));
    const dispIn = root.querySelector<HTMLInputElement>("#display-input")!;
    dispIn.value = "Alice";
    dispIn.dispatchEvent(new Event("input"));
    const polSel = root.querySelector<HTMLSelectElement>("#policy-select")!;
    polSel.value = "interactive";
    polSel.dispatchEvent(new Event("change"));
    const cadBox = root.querySelector<HTMLInputElement>("#cadence-check")!;
    cadBox.checked = true;
    cadBox.dispatchEvent(new Event("change"));

    // Keyboard & camera controls + scene selection
    const canvas = root.querySelector<HTMLCanvasElement>("canvas")!;
    canvas.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight" }));
    canvas.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowLeft" }));
    canvas.dispatchEvent(new KeyboardEvent("keydown", { key: "q" }));
    canvas.dispatchEvent(new KeyboardEvent("keydown", { key: "e" }));
    canvas.dispatchEvent(new KeyboardEvent("keydown", { key: "w" }));
    canvas.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter" }));

    // Record 6 diverse moves and enroll
    app.selectScene(1);
    for (let i = 0; i < 6; i += 1) {
      app.handleNodeActivation((i * 4) % 24, i % 6);
    }
    vi.advanceTimersByTime(600);
    await app.submitEnroll();
    expect(root.textContent).toContain("Persisted Audit Log");

    // Change vault policy
    const vaultPol = root.querySelector<HTMLSelectElement>("#vault-policy")!;
    vaultPol.value = "interactive";
    vaultPol.dispatchEvent(new Event("change"));
    await Promise.resolve();

    // Open delete modal and cancel, then confirm
    const delBtn = Array.from(root.querySelectorAll("button")).find((b) => b.textContent === "Delete account")!;
    delBtn.click();
    const cancelBtn = Array.from(root.querySelectorAll("button")).find((b) => b.textContent === "Cancel")!;
    cancelBtn.click();
    delBtn.click();
    const confirmBtn = Array.from(root.querySelectorAll("button")).find((b) => b.textContent === "Delete permanently")!;
    confirmBtn.click();
    await Promise.resolve();
    await Promise.resolve();

    // Math Lab tab + sliders
    app.setTab("lab");
    const slider = root.querySelector<HTMLInputElement>("#lab-moves")!;
    slider.value = "10";
    slider.dispatchEvent(new Event("input"));
    const labCad = root.querySelector<HTMLInputElement>("#lab-cadence")!;
    labCad.checked = true;
    labCad.dispatchEvent(new Event("change"));
    const labPol = root.querySelector<HTMLSelectElement>("#lab-policy")!;
    labPol.value = "interactive";
    labPol.dispatchEvent(new Event("change"));

    // Sign-in tab: locked challenge, failed API lockout + countdown tick, network failure, then valid sign-in + logout
    app.setTab("signin");
    for (let i = 0; i < 6; i += 1) {
      app.handleNodeActivation(i, 0);
    }
    challengeMode = "locked";
    await app.submitSignIn();
    vi.advanceTimersByTime(1000);

    challengeMode = "fail-api";
    for (let i = 0; i < 6; i += 1) {
      app.handleNodeActivation(i, 0);
    }
    await app.submitSignIn();
    vi.advanceTimersByTime(2500);

    challengeMode = "fail-net";
    for (let i = 0; i < 6; i += 1) {
      app.handleNodeActivation(i, 0);
    }
    await app.submitSignIn();

    challengeMode = "ok";
    for (let i = 0; i < 6; i += 1) {
      app.handleNodeActivation(i, 0);
    }
    await app.submitSignIn();

    const signOutBtn = Array.from(root.querySelectorAll("button")).find((b) => b.textContent === "Sign out")!;
    signOutBtn.click();
    await Promise.resolve();
    await Promise.resolve();

    // Empty vault state
    app.setTab("vault");
    expect(root.textContent).toContain("No active session");

    // Switch back to enroll, clear tenant/username to exercise default fallbacks, record 1 move, advance past 10s, and re-render expired panel
    app.setTab("enroll");
    const tIn = root.querySelector<HTMLInputElement>("#tenant-input")!;
    tIn.value = "";
    tIn.dispatchEvent(new Event("input"));
    const uIn = root.querySelector<HTMLInputElement>("#username-input")!;
    uIn.value = "";
    uIn.dispatchEvent(new Event("input"));
    app.handleNodeActivation(0, 0);
    const cadToggle = root.querySelector<HTMLInputElement>("#cadence-check")!;
    cadToggle.checked = false;
    cadToggle.dispatchEvent(new Event("change"));
    const undoEmpty = Array.from(root.querySelectorAll<HTMLButtonElement>("button")).find((b) => b.textContent === "Undo")!;
    undoEmpty.click();
    app.handleNodeActivation(0, 0);
    const submitEnrollBtn = Array.from(root.querySelectorAll<HTMLButtonElement>("button")).find((b) => b.textContent === "Save & Enroll Sequence")!;
    expect(submitEnrollBtn).toBeTruthy();

    vi.advanceTimersByTime(7600);
    vi.advanceTimersByTime(3200);
    // Re-render side panel while expired -> covers expired branch in buildSidePanel()
    app.handleNodeActivation(1, 0);
    expect(root.textContent).toContain("Window expired");
    app.setTab("lab");
    app.selectScene(2); // side-column absent -> falls back to render()

    // Trigger canvas pointer click -> exercises engine onNodeActivate callback in PazzleApp
    app.setTab("enroll");
    const hitMesh = new THREE.Mesh();
    hitMesh.userData.nodeIndex = 2;
    vi.spyOn(THREE.Raycaster.prototype, "intersectObjects").mockReturnValue([
      { object: hitMesh } as unknown as THREE.Intersection,
    ]);
    const liveCanvas = root.querySelector<HTMLCanvasElement>("canvas")!;
    liveCanvas.getBoundingClientRect = () =>
      ({ left: 0, top: 0, width: 640, height: 400, right: 640, bottom: 400, x: 0, y: 0, toJSON: () => ({}) }) as DOMRect;
    liveCanvas.dispatchEvent(new PointerEvent("pointermove", { clientX: 200, clientY: 200 }));
    liveCanvas.dispatchEvent(new PointerEvent("pointerdown", { clientX: 200, clientY: 200 }));
    liveCanvas.dispatchEvent(new PointerEvent("pointerup", { clientX: 200, clientY: 200 }));
    // Also exercise miss hover -> default hint text
    vi.spyOn(THREE.Raycaster.prototype, "intersectObjects").mockReturnValue([]);
    liveCanvas.dispatchEvent(new PointerEvent("pointermove", { clientX: 5, clientY: 5 }));

    // Exercise click on Submit in Enroll and Sign In, plus non-ApiError enroll failure and ApiError without details
    const errApi = {
      ...api,
      enroll: vi.fn(async () => {
        throw new Error("boom");
      }),
      verify: vi.fn(async () => {
        throw new ApiError(401, "AUTH_FAILED", "Mismatch with empty details", {});
      }),
    } as unknown as PazzleApiClient;
    vi.spyOn(window, "matchMedia").mockImplementation(
      (query: string) => ({ matches: query.includes("dark") || query.includes("reduce") }) as MediaQueryList,
    );
    const darkRoot = document.createElement("div");
    const darkApp = new PazzleApp({ root: darkRoot, wasm, api: errApi, rendererFactory: stub.factory });
    await darkApp.init();
    for (let i = 0; i < 6; i += 1) darkApp.handleNodeActivation(i, 0);
    Array.from(darkRoot.querySelectorAll<HTMLButtonElement>("button")).find((b) => b.textContent === "Save & Enroll Sequence")!.click();
    await Promise.resolve();
    darkApp.setTab("signin");
    for (let i = 0; i < 6; i += 1) darkApp.handleNodeActivation(i, 0);
    Array.from(darkRoot.querySelectorAll<HTMLButtonElement>("button")).find((b) => b.textContent === "Verify & Sign In")!.click();
    await Promise.resolve();
    await Promise.resolve();
    darkApp.destroy();

    // Click scene strip button, tab button, and theme button via DOM
    const tabBtns = Array.from(root.querySelectorAll<HTMLButtonElement>(".tab-btn"));
    tabBtns[0]?.click();
    const scenePills = Array.from(root.querySelectorAll<HTMLButtonElement>(".scene-pill"));
    scenePills[2]?.click();
    const themeToggle = root.querySelector<HTMLButtonElement>("[aria-label='Toggle light and dark theme']");
    themeToggle?.click();

    app.destroy();
    vi.useRealTimers();
  });

  it("handles server unreachable on init, enroll failure, undo/reset, and mountBrowserApp", async () => {
    const failApi = {
      listPolicies: vi.fn(async () => {
        throw new Error("offline");
      }),
      getSession: vi.fn(async () => {
        throw new Error("offline");
      }),
      enroll: vi.fn(async () => {
        throw new ApiError(422, "WEAK_SEQUENCE", "Too weak");
      }),
    } as unknown as PazzleApiClient;

    const root = document.createElement("div");
    const stub = createStubRendererFactory();
    const app = new PazzleApp({ root, wasm, api: failApi, rendererFactory: stub.factory });
    await app.init();
    expect(root.textContent).toContain("Could not reach the Pazzle verification server");

    // Click gesture chip, harmonic chip, camera buttons, undo, reset
    const chips = Array.from(root.querySelectorAll<HTMLButtonElement>(".chip-btn"));
    chips.forEach((c) => c.click());
    const undoBtn = Array.from(root.querySelectorAll<HTMLButtonElement>("button")).find((b) => b.textContent === "Undo")!;
    undoBtn.click();
    const resetBtn = Array.from(root.querySelectorAll<HTMLButtonElement>("button")).find((b) => b.textContent === "Reset")!;
    resetBtn.click();

    // Record >16 moves to exercise rejected move toast
    for (let i = 0; i < 17; i += 1) {
      app.handleNodeActivation(i % 24, 0);
    }
    await app.submitEnroll();
    expect(root.textContent).toContain("Too weak");

    // Lab tab with empty policies fallback
    app.setTab("lab");
    expect(root.textContent).toContain("Combinatorial");
    app.destroy();

    // Verify mountBrowserApp fetches wasm and mounts cleanly
    const wasmBytes = fs.readFileSync(path.resolve("public/wasm/pazzle_core.wasm"));
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = String(input);
      if (url.includes("pazzle_core.wasm")) {
        return new Response(wasmBytes, { status: 200 });
      }
      if (url.includes("/api/policies")) {
        return new Response(JSON.stringify({ policies: [] }), { status: 200 });
      }
      return new Response(JSON.stringify({ authenticated: false, account: null, auditEvents: [] }), { status: 200 });
    });
    const mountRoot = document.createElement("div");
    mountRoot.id = "pazzle-root";
    document.body.appendChild(mountRoot);
    const mounted = await autoMount({ rendererFactory: stub.factory });
    expect(mounted).not.toBeNull();
    mounted!.destroy();
    mountRoot.remove();
    expect(autoMount({ rendererFactory: stub.factory })).toBeNull();
    const mountedDirect = await mountBrowserApp(document.createElement("div"), { rendererFactory: stub.factory });
    mountedDirect.destroy();
  });
});
