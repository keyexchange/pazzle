// @vitest-environment happy-dom
import fs from "node:fs";
import path from "node:path";
import * as THREE from "three";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { PazzleApp, autoMount } from "../../src/main.ts";
import { PalaceStage, createDefaultRenderer, type RendererFactory } from "../../src/scenes/engine.ts";
import { ApiError, PazzleApiClient } from "../../src/services/apiClient.ts";
import {
  renderLockoutBanner,
  renderMathLab,
  renderMoveList,
  renderVaultPanel,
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
  vi.unstubAllGlobals();
  vi.useRealTimers();
  document.body.replaceChildren();
});

describe("DOM helpers, UI components, and ApiClient", () => {
  it("renders safe DOM/SVG nodes and all component states", () => {
    const node = el("div", { id: "box", hidden: false, disabled: true, title: undefined }, "hello", null, el("span", undefined, "world"));
    expect(node.getAttribute("disabled")).toBe("");
    expect(node.textContent).toBe("helloworld");

    const svg = svgEl("svg", { viewBox: "0 0 10 10" }, svgEl("title", undefined, "icon"));
    expect(svg.namespaceURI).toBe("http://www.w3.org/2000/svg");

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
        return new Response(JSON.stringify({ status: "ok", version: "1.1.0", wasmCoreVersion: "1.1.0", statesPerMove: 4608, accountsEnrolled: 0 }), { status: 200 });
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
  it("keeps the secret across room changes but never shows it during recall or sign-in", async () => {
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
    vi.stubGlobal('localStorage', {getItem:()=>null,setItem:vi.fn()});
    const {factory} = createStubRendererFactory();
    const app = new PazzleApp({root,api,wasm,rendererFactory:factory});
    await app.init();
    const pick = (selector:string,i=0) => document.querySelectorAll<HTMLButtonElement>(selector)[i]!;
    const press = (selector:string,i=0) => pick(selector,i).click();
    const key = (key:string)=>document.dispatchEvent(new KeyboardEvent('keydown',{key}));
    const close = ()=>press('dialog[open] .tool');
    const play = () => {
      for (let i=0;i<8;i++) {
        key('ASDF'[i%4]!); key(String(i%6+1)); key('ZXCV'[i%4]!); key('E');
        press('.figure',i%6);
      }
    };
    const send = async () => {
      const form = document.querySelector('dialog[open] form')!;
      form.dispatchEvent(new Event('submit',{cancelable:true}));
      await vi.advanceTimersByTimeAsync(10);
    };
    press('.utility .tool'); press('.utility .tool');
    const fox = pick('.figure');
    fox.dispatchEvent(new PointerEvent('pointerdown'));
    vi.advanceTimersByTime(500);
    fox.dispatchEvent(new MouseEvent('click',{detail:1}));
    fox.dispatchEvent(new PointerEvent('pointercancel'));
    fox.dispatchEvent(new MouseEvent('contextmenu',{button:2}));
    fox.dispatchEvent(new MouseEvent('click',{altKey:true}));
    fox.dispatchEvent(new MouseEvent('click',{shiftKey:true}));
    press('[aria-label="Review route"]');
    const lines = Array.from(document.querySelectorAll('dialog[open] .move-item span'),e=>e.textContent?.split(' · ')[0]);
    expect(lines).toEqual(['Hold','Spin right','Spin left','Chord']);
    close();press('[aria-label="Start over"]');
    press('.utility .help'); key('A');
    expect(document.querySelector('dialog')?.textContent).toContain('Solstice Core → Courtyard · Pip the Fox');
    close();
    press('.picker'); press('dialog[open] .worlds button',1);
    expect(pick('.picker').textContent).toContain('Kyoto');
    press('.picker'); press('dialog[open] .worlds button',1);
    press('.room',1); press('.tile',2); press('.tone',2);
    press('.camera button'); press('.camera button',1); press('.camera button',2);
    key('Q'); key('W'); key('ArrowRight'); key('ArrowLeft'); key('ArrowDown'); key('ArrowRight'); key('Escape');
    expect(document.activeElement?.textContent).toBe('Fairy Mushroom');
    press('.figure'); press('[aria-label="Undo last move"]'); press('.panel .primary');
    expect(root.textContent).toContain('at least six');
    press('#rhythm');press('#rhythm');press('[aria-label="Start over"]');
    play();press('[aria-label="Review route"]');
    expect(document.querySelector('dialog[open]')?.textContent).toContain('Library · back center · Dawn Sword');
    close();press('.panel .primary');
    expect(pick('[aria-label="Review route"]').hidden).toBe(true);
    press('.figure');press('.panel .primary');
    expect(root.textContent).toContain('Not quite');
    expect(api.enroll).not.toHaveBeenCalled();
    press('.edit');close();play();press('.panel .primary');
    expect(pick('dialog[open] .primary').disabled).toBe(false);
    vi.mocked(api.enroll).mockRejectedValueOnce(new ApiError(409,'ACCOUNT_EXISTS','Taken'));
    const pending = send();
    const cancel = new Event('cancel',{cancelable:true});
    document.querySelector('dialog[open]')!.dispatchEvent(cancel);
    expect(cancel.defaultPrevented).toBe(true);
    await pending; expect(document.body.textContent).toContain('Taken');
    await send(); expect(api.enroll).toHaveBeenLastCalledWith(expect.objectContaining({sequence:expect.objectContaining({sceneId:1,moves:expect.arrayContaining([expect.objectContaining({node:7,verb:1,harmonic:1,sector:2})])})}));
    expect(root.textContent).toContain('Persisted Audit Log');
    pick('#vault-policy').dispatchEvent(new Event('change'));await vi.advanceTimersByTimeAsync(1);
    press('.btn-danger');close();press('.control-row button');await vi.advanceTimersByTimeAsync(1);
    expect(api.logout).toHaveBeenCalled();
    press('.panel .primary');expect(root.textContent).toContain('six moves');
    press('.figure');vi.advanceTimersByTime(10200);expect(root.textContent).toContain('Time’s up');press('[aria-label="Start over"]');
    for(const mode of ['locked','fail-api','fail-net','ok'] as const) {
      challengeMode = mode;
      play();press('.panel .primary');await send();
      if(mode==='locked'||mode==='fail-api') {
        expect(pick('.panel .primary').disabled).toBe(true);
        await vi.advanceTimersByTimeAsync(4500);
        expect(pick('.panel .primary').disabled).toBe(false);
      }
    }
    expect(root.textContent).toContain('Sign out');
    press('.btn-danger');press('dialog[open] .btn-danger');await vi.advanceTimersByTimeAsync(2);
    press('nav button',3);expect(root.textContent).toContain('No active session');
    press('footer button');pick('#lab-moves').dispatchEvent(new Event('input'));press('#lab-cadence');pick('#lab-policy').dispatchEvent(new Event('change'));
    press('nav button',2);
    press('#rhythm');
    for(let i=0;i<9;i++) { press('.figure'); vi.advanceTimersByTime(1500); }
    press('.panel .primary');
    expect(root.textContent).toContain('These pauses need more than ten seconds');
    press('#rhythm');press('[aria-label="Start over"]');
    for(let i=0;i<17;i++) press('.figure');
    expect(root.textContent).toContain('Maximum');
    press('.panel .primary');press('.edit');press('dialog[open] .btn');
    play();vi.advanceTimersByTime(12000);press('.panel .primary');
    press('.figure');vi.advanceTimersByTime(10100);expect(root.textContent).toContain('Start over');
    press('[aria-label="Start over"]');play();vi.advanceTimersByTime(10100);
    expect(root.textContent).toContain('Submit these moves');press('.panel .primary');
    expect(root.textContent).toContain('You remembered');expect(api.enroll).toHaveBeenCalledTimes(2);
    app.setTab('enroll');
    const six = ()=>{for(let i=0;i<6;i++) press('.figure');};
    six();expect(root.textContent).toContain('vary the gesture');press('.panel .primary');six();press('.panel .primary');
    expect(pick('dialog[open] .primary').disabled).toBe(true);await send();expect(api.enroll).toHaveBeenCalledTimes(2);close();
    app.destroy();
  });

  it('offers text targets and local practice without WebGL or a service',async()=>{
    const root = el('div',{id:'pazzle-root'});document.body.append(root);
    vi.spyOn(globalThis,'fetch').mockResolvedValueOnce(new Response(fs.readFileSync('public/wasm/pazzle_core.wasm'))).mockRejectedValue(new Error('offline'));
    const app = await autoMount(()=>{throw new Error('WebGL unavailable');});
    expect(root.textContent).toContain('Server unavailable');
    root.querySelector<HTMLButtonElement>('[aria-label="Switch theme"]')!.click();
    expect(document.documentElement.dataset.theme).toBe('light');
    expect(root.querySelector('.figure img')?.getAttribute('src')).toBe('/palace/portraits/0.webp');
    expect(root.querySelectorAll('.figure')).toHaveLength(6);
    for(let i=0;i<6;i++) root.querySelector<HTMLButtonElement>('.figure')!.click();
    expect(root.querySelector<HTMLButtonElement>('.panel .primary')!.disabled).toBe(true);
    app!.setTab('practice');expect(root.textContent).toContain('Portrait view');
    app!.destroy();
  });
});

describe('3D room renderer',()=>{
  it('keeps coordinates stable, animates choices on demand and releases old meshes',()=>{
    const canvas = el('canvas');
    class Renderer { toneMapping=0; }
    expect(createDefaultRenderer(canvas,Renderer as unknown as typeof THREE.WebGLRenderer)).toBeInstanceOf(Renderer);
    const stub = createStubRendererFactory();
    let time = 0;
    vi.spyOn(performance,'now').mockImplementation(()=>time);
    let draw:FrameRequestCallback;
    vi.spyOn(globalThis,'requestAnimationFrame').mockImplementation(cb=>{draw=cb;return 1;});
    const dispose = vi.spyOn(THREE.BufferGeometry.prototype,'dispose');
    const stage = new PalaceStage(canvas,stub.factory,false);
    stage.show(0,0);stage.highlight(1);stage.view(5);
    for (const gesture of [0,1,2,3,4,5]) {
      stage.play(0,1,gesture);
      const before = stub.renders;
      time += 100; draw!(time);
      time += 250; draw!(time);
      expect(stub.renders - before).toBe(2);
    }
    stage.show(5,3);expect(dispose).toHaveBeenCalled();expect(stub.renders).toBeGreaterThan(4);
    stage.dispose();expect(stub.disposed).toBe(true);
    const quiet = new PalaceStage(canvas,stub.factory,true);
    quiet.show(2,2);const renders = stub.renders;quiet.play(2,0,1);expect(stub.renders).toBe(renders);quiet.dispose();
  });
});
