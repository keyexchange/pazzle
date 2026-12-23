// @vitest-environment happy-dom
import fs from "node:fs";
import path from "node:path";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { PazzleApp } from "../../src/main.ts";
import type { RendererFactory } from "../../src/scenes/engine.ts";
import { ApiError, PazzleApiClient } from "../../src/services/apiClient.ts";
import type {
  GeneratorSetupInfo,
  GeneratorStatusInfo,
  LockoutPolicyInfo,
  PublicAccountInfo,
} from "../../src/types.ts";
import { CLIPBOARD_CLEAR_MS } from "../../src/ui/generatorUi.ts";
import { PazzleWasmEngine } from "../../src/wasm/loader.ts";

let wasm: PazzleWasmEngine;

const POLICIES: LockoutPolicyInfo[] = [
  {
    id: "enterprise",
    label: "Enterprise Standard",
    description: "",
    graceAttempts: 3,
    baseDelayMs: 2000,
    multiplier: 2,
    maxDelayMs: 86_400_000,
    autoResetQuietMs: 86_400_000,
    minEffectiveBits: 60,
  },
];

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
  policy: POLICIES[0]!,
  lockout: { isLocked: false, remainingMs: 0, failedAttempts: 0, nextFailureDelayMs: 0, autoResetAtMs: null },
  metadata: {},
  createdAtMs: 1000,
  updatedAtMs: 1000,
};

function stubRenderer(): RendererFactory {
  return () => ({
    setSize: () => {},
    setPixelRatio: () => {},
    render: () => {},
    dispose: () => {},
  });
}

beforeAll(async () => {
  wasm = await PazzleWasmEngine.fromBytes(fs.readFileSync(path.resolve("public/wasm/pazzle_core.wasm")));
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  document.body.replaceChildren();
});

/** Setup needs a journey above the policy minimum, so vary the thing, action and glow. */
function placeStrongJourney(app: PazzleApp): void {
  for (let i = 0; i < 6; i += 1) {
    app.selectThing((i * 7) % 24);
    app.selectAction(i);
    app.selectTint(i % 4);
    app.placeAt((i * 11) % 24);
  }
}

async function flush(): Promise<void> {
  await Promise.resolve();
  await Promise.resolve();
  await Promise.resolve();
}

describe("PazzleApp generator & Vault MFA UI", () => {
  it("walks through Vault setup, QR, recovery save/copy, Generate tab copy/see/save, profiles, errors, reset, disable, and clipboard clear", async () => {
    vi.useFakeTimers();
    const downloads: Array<{ filename: string; url: string }> = [];
    const revoked: string[] = [];
    vi.spyOn(URL, "createObjectURL").mockImplementation(() => "blob:mock-1");
    vi.spyOn(URL, "revokeObjectURL").mockImplementation((u) => {
      revoked.push(u);
    });
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (this: HTMLAnchorElement) {
      downloads.push({ filename: this.download, url: this.href });
    });

    let clipVal = "";
    let clipReadThrows = false;
    let clipWriteThrows = false;
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: {
        writeText: vi.fn(async (v: string) => {
          if (clipWriteThrows) throw new Error("write denied");
          clipVal = v;
        }),
        readText: vi.fn(async () => {
          if (clipReadThrows) throw new Error("denied");
          return clipVal;
        }),
      },
    });

    const userSeed = "44".repeat(32);
    const oprfSeed = "55".repeat(32);
    const marker = wasm.deriveSeedMarker(userSeed);
    let status: GeneratorStatusInfo = {
      configured: false,
      status: "none",
      totpEnabled: false,
      userSeedHex: null,
      seedMarker: null,
      kdf: null,
      recoveryCodesRemaining: 0,
      lockout: null,
      updatedAtMs: null,
    };
    let setupErr: unknown = null;
    let disableErr: unknown = null;
    let exportErr: unknown = null;
    let evalMode: "ok" | "locked" | "locked-empty" | "api-plain" | "net" = "ok";
    let confirmMode: "activate" | "ok" | "mismatch" | "locked" | "net" = "activate";

    const api = {
      listPolicies: vi.fn(async () => ({ policies: POLICIES })),
      getSession: vi.fn(async () => ({ authenticated: true, account: ACCOUNT, auditEvents: [] })),
      generatorStatus: vi.fn(async () => status),
      generatorSetup: vi.fn(async (enableTotp: boolean): Promise<GeneratorSetupInfo> => {
        if (setupErr) throw setupErr;
        status = {
          configured: false,
          status: "pending",
          totpEnabled: enableTotp,
          userSeedHex: userSeed,
          seedMarker: marker,
          kdf: { memoryKiB: 64, passes: 1, parallelism: 1 },
          recoveryCodesRemaining: enableTotp ? 8 : 0,
          lockout: null,
          updatedAtMs: 2000,
        };
        return {
          status: "pending",
          userSeedHex: userSeed,
          seedMarker: marker,
          kdf: { memoryKiB: 64, passes: 1, parallelism: 1 },
          totpEnabled: enableTotp,
          otpauthUri: enableTotp ? "otpauth://totp/Pazzle:alice?secret=JBSWY3DPEHPK3PXP&issuer=Pazzle" : null,
          totpSecretBase32: enableTotp ? "JBSWY3DPEHPK3PXP" : null,
          recoveryCodes: enableTotp ? ["AAAA-BBBB-CCCC", "DDDD-EEEE-FFFF"] : [],
        };
      }),
      generatorEvaluate: vi.fn(async (p: { blindedElementHex: string }) => {
        if (evalMode === "locked") {
          throw new ApiError(429, "GENERATOR_LOCKED", "Locked", { remainingMs: 2000, failedAttempts: 4, nextFailureDelayMs: 4000, autoResetAtMs: 9999 });
        }
        if (evalMode === "locked-empty") {
          throw new ApiError(401, "TOTP_INVALID", "Bad", {});
        }
        if (evalMode === "api-plain") {
          throw new ApiError(401, "TOTP_REQUIRED", "Need code");
        }
        if (evalMode === "net") {
          throw new Error("Offline");
        }
        return {
          attemptId: "aa".repeat(16),
          evaluatedElementHex: wasm.oprfEvaluate(oprfSeed, p.blindedElementHex),
          userSeedHex: userSeed,
          seedMarker: marker,
          kdf: { memoryKiB: 64, passes: 1, parallelism: 1 },
        };
      }),
      generatorConfirm: vi.fn(async () => {
        if (confirmMode === "activate") {
          status = { ...status, configured: true, status: "active" };
          return { confirmed: true as const, activated: true };
        }
        if (confirmMode === "mismatch") {
          throw new ApiError(401, "VERIFIER_MISMATCH", "Wrong journey", {});
        }
        if (confirmMode === "locked") {
          throw new ApiError(429, "GENERATOR_LOCKED", "Locked on confirm", { remainingMs: 4000, failedAttempts: 4, nextFailureDelayMs: 8000, autoResetAtMs: 9999 });
        }
        if (confirmMode === "net") {
          throw new Error("confirm err");
        }
        return { confirmed: true as const, activated: false };
      }),
      generatorDisable: vi.fn(async () => {
        if (disableErr) throw disableErr;
        status = {
          configured: false,
          status: "none",
          totpEnabled: false,
          userSeedHex: null,
          seedMarker: null,
          kdf: null,
          recoveryCodesRemaining: 0,
          lockout: null,
          updatedAtMs: null,
        };
        return { disabled: true as const };
      }),
      generatorExport: vi.fn(async () => {
        if (exportErr) throw exportErr;
        return { schema: "pazzle-generator-export-v1", userSeedHex: userSeed };
      }),
      logout: vi.fn(async () => ({ authenticated: false })),
      deleteAccount: vi.fn(async () => ({ deleted: true })),
    } as unknown as PazzleApiClient;

    const root = document.createElement("div");
    document.body.appendChild(root);
    const app = new PazzleApp({
      root,
      wasm,
      api,
      rendererFactory: stubRenderer(),
      hash: { palace: null, showcase: false, turn: 0, high: false, walk: false, tab: "vault", theme: "light", demo: 0, practice: false },
    });
    await app.init();

    // Setup error paths (API & plain)
    setupErr = new ApiError(500, "ERR", "Setup failed");
    root.querySelector<HTMLButtonElement>("[data-role='gen-setup-start']")!.click();
    await flush();
    expect(root.textContent).toContain("Setup failed");
    setupErr = new Error("boom");
    root.querySelector<HTMLButtonElement>("[data-role='gen-setup-start']")!.click();
    await flush();
    expect(root.textContent).toContain("Could not start setup.");
    setupErr = null;

    // Toggle TOTP off, start setup (non-TOTP), then cancel
    const totpBox = root.querySelector<HTMLInputElement>("#vault-totp-check")!;
    totpBox.checked = false;
    totpBox.dispatchEvent(new Event("change"));
    root.querySelector<HTMLButtonElement>("[data-role='gen-setup-start']")!.click();
    await flush();
    expect(root.textContent).toContain("Open Generate to confirm your journey.");
    root.querySelector<HTMLButtonElement>("[data-role='gen-setup-cancel']")!.click();
    await flush();

    // Setup WITH TOTP -> QR SVG + copy key + copy/save recovery codes
    const totpBox2 = root.querySelector<HTMLInputElement>("#vault-totp-check")!;
    totpBox2.checked = true;
    totpBox2.dispatchEvent(new Event("change"));
    root.querySelector<HTMLButtonElement>("[data-role='gen-setup-start']")!.click();
    await flush();
    expect(root.querySelector("[data-role='totp-qr'] svg")).not.toBeNull();
    root.querySelector<HTMLButtonElement>("[data-role='copy-totp-key']")!.click();
    root.querySelector<HTMLButtonElement>("[data-role='copy-recovery']")!.click();
    root.querySelector<HTMLButtonElement>("[data-role='save-recovery']")!.click();
    expect(downloads.at(-1)?.filename).toBe("pazzle-recovery-codes.txt");
    expect(revoked.length).toBeGreaterThan(0);

    // Open Generate tab via button
    root.querySelector<HTMLButtonElement>("[data-role='open-generate']")!.click();
    expect(root.textContent).toContain("Confirm generator setup");

    // Too few moves -> submitGenerate guard
    await app.submitGenerate();
    expect(root.textContent).toContain("Place 6 to 16 moves");

    // Place 6 moves, undo 1, re-place, start over, place 6 again
    for (let i = 0; i < 6; i += 1) app.placeAt(i * 3);
    root.querySelector<HTMLButtonElement>("[data-role='undo']")!.click();
    app.placeAt(15);
    root.querySelector<HTMLButtonElement>("[data-role='start-over']")!.click();
    placeStrongJourney(app);

    // Edit inputs
    const tenantIn = root.querySelector<HTMLInputElement>("#gen-tenant")!;
    tenantIn.value = "acme";
    tenantIn.dispatchEvent(new Event("input"));
    const userIn = root.querySelector<HTMLInputElement>("#gen-user")!;
    userIn.value = "alice";
    userIn.dispatchEvent(new Event("input"));
    const totpIn = root.querySelector<HTMLInputElement>("#gen-totp")!;
    totpIn.value = "123456";
    totpIn.dispatchEvent(new Event("input"));

    // Confirm setup without site input (uses setup-check)
    await app.submitGenerate();
    expect(root.textContent).toContain("Generator active. Remember your two key-check words");
    expect(root.querySelector("[data-role='seed-marker']")).not.toBeNull();

    // Clear secret -> enter empty site -> submitGenerate warns
    root.querySelector<HTMLButtonElement>("[data-role='gen-clear']")!.click();
    await app.submitGenerate();
    expect(root.textContent).toContain("Enter a site address");

    // Switch to label mode with empty input (renders label hint), then back to host mode
    root.querySelector<HTMLButtonElement>("[data-role='site-mode-label']")!.click();
    expect(root.querySelector("[data-role='site-hint']")?.textContent).toContain("Trimmed Unicode label");
    const siteIn = root.querySelector<HTMLInputElement>("#gen-site")!;
    siteIn.value = "api-token";
    siteIn.dispatchEvent(new Event("input"));
    siteIn.value = "";
    siteIn.dispatchEvent(new Event("input"));
    root.querySelector<HTMLButtonElement>("[data-role='site-mode-host']")!.click();
    const siteIn2 = root.querySelector<HTMLInputElement>("#gen-site")!;
    siteIn2.value = "http://[bad";
    siteIn2.dispatchEvent(new Event("input"));
    app.renderSidePanel();
    expect(root.querySelector("[data-role='site-hint']")?.textContent).toContain("valid website");
    const siteIn2b = root.querySelector<HTMLInputElement>("#gen-site")!;
    siteIn2b.value = "https://www.GitHub.com/login";
    siteIn2b.dispatchEvent(new Event("input"));

    const ctrIn = root.querySelector<HTMLInputElement>("#gen-counter")!;
    ctrIn.value = "bad";
    ctrIn.dispatchEvent(new Event("input"));
    const ctrIn2 = root.querySelector<HTMLInputElement>("#gen-counter")!;
    ctrIn2.value = "2";
    ctrIn2.dispatchEvent(new Event("input"));

    const profSel = root.querySelector<HTMLSelectElement>("#gen-profile")!;
    profSel.value = "alnum20";
    profSel.dispatchEvent(new Event("change"));
    expect(root.querySelector("[data-role='truncated-warning']")).not.toBeNull();

    // Generate active output via button click (both alnum20 and full BLAKE3 hash shown)
    for (let i = 0; i < 6; i += 1) app.placeAt(i * 3);
    confirmMode = "ok";
    root.querySelector<HTMLButtonElement>("[data-role='gen-submit']")!.click();
    await flush();
    expect(root.querySelector("[data-role='profile-value']")?.getAttribute("data-revealed")).toBe("false");
    expect(root.querySelector("[data-role='blake3-value']")?.getAttribute("data-revealed")).toBe("false");

    // See / Hide both
    root.querySelector<HTMLButtonElement>("[data-role='profile-see']")!.click();
    expect(root.querySelector("[data-role='profile-value']")?.textContent).toHaveLength(20);
    root.querySelector<HTMLButtonElement>("[data-role='blake3-see']")!.click();
    const fullHash = root.querySelector("[data-role='blake3-value']")!.textContent!;
    expect(fullHash).toMatch(/^[0-9a-f]{64}$/);
    root.querySelector<HTMLButtonElement>("[data-role='blake3-see']")!.click();
    expect(root.querySelector("[data-role='blake3-value']")?.getAttribute("data-revealed")).toBe("false");

    // Save both
    root.querySelector<HTMLButtonElement>("[data-role='profile-save']")!.click();
    root.querySelector<HTMLButtonElement>("[data-role='blake3-save']")!.click();
    expect(downloads.at(-1)?.filename).toBe("pazzle-github.com-c2-blake3.txt");

    // Copy + 30s auto-clear
    root.querySelector<HTMLButtonElement>("[data-role='profile-copy']")!.click();
    await flush();
    root.querySelector<HTMLButtonElement>("[data-role='blake3-copy']")!.click();
    await flush();
    expect(clipVal).toBe(fullHash);
    await vi.advanceTimersByTimeAsync(CLIPBOARD_CLEAR_MS + 10);
    expect(clipVal).toBe("");

    // Copy when readText throws
    clipReadThrows = true;
    root.querySelector<HTMLButtonElement>("[data-role='blake3-copy']")!.click();
    await flush();
    await vi.advanceTimersByTimeAsync(CLIPBOARD_CLEAR_MS + 10);
    expect(root.textContent).toContain("Clear your clipboard manually");

    // Cached root instant re-derivation on submitGenerate and on counter change
    const prevCalls = (api.generatorEvaluate as ReturnType<typeof vi.fn>).mock.calls.length;
    await app.submitGenerate();
    expect((api.generatorEvaluate as ReturnType<typeof vi.fn>).mock.calls.length).toBe(prevCalls);

    // Valid site with cached root immediately recomputes and updates rendered output
    const siteIn3 = root.querySelector<HTMLInputElement>("#gen-site")!;
    siteIn3.value = "gitlab.com";
    siteIn3.dispatchEvent(new Event("input"));
    expect(root.querySelector("[data-role='gen-output']")?.textContent).toContain("gitlab.com");
    // Invalid site with cached root does not crash recompute
    const siteInEmpty = root.querySelector<HTMLInputElement>("#gen-site")!;
    siteInEmpty.value = "";
    siteInEmpty.dispatchEvent(new Event("input"));

    // Copy when writeText throws
    clipWriteThrows = true;
    root.querySelector<HTMLButtonElement>("[data-role='blake3-copy']")!.click();
    await flush();
    expect(root.textContent).toContain("Could not access clipboard");
    clipWriteThrows = false;

    // Changing tenant/username while output is displayed clears DOM output
    const tClr = root.querySelector<HTMLInputElement>("#gen-tenant")!;
    tClr.value = "other-org";
    tClr.dispatchEvent(new Event("input"));
    expect(root.querySelector("[data-role='gen-output']")).toBeNull();
    // Re-generate once so we also test username change clearing DOM
    const siteRe = root.querySelector<HTMLInputElement>("#gen-site")!;
    siteRe.value = "github.com";
    siteRe.dispatchEvent(new Event("input"));
    for (let i = 0; i < 6; i += 1) app.placeAt(i * 3);
    await app.submitGenerate();
    expect(root.querySelector("[data-role='gen-output']")).not.toBeNull();
    const uClr = root.querySelector<HTMLInputElement>("#gen-user")!;
    uClr.value = "bob";
    uClr.dispatchEvent(new Event("input"));
    expect(root.querySelector("[data-role='gen-output']")).toBeNull();

    // Unavailable clipboard branch
    Object.defineProperty(navigator, "clipboard", { configurable: true, value: undefined });
    await app.copySecretWithAutoClear("abc", "Hash");
    expect(root.textContent).toContain("Clipboard is unavailable");

    // Empty tenant/username fallback + scheduleRootExpiry replacement branch
    const tIn = root.querySelector<HTMLInputElement>("#gen-tenant")!;
    tIn.value = "";
    tIn.dispatchEvent(new Event("input"));
    const uIn = root.querySelector<HTMLInputElement>("#gen-user")!;
    uIn.value = "";
    uIn.dispatchEvent(new Event("input"));
    const siteIn4 = root.querySelector<HTMLInputElement>("#gen-site")!;
    siteIn4.value = "example.com";
    siteIn4.dispatchEvent(new Event("input"));
    placeStrongJourney(app);
    status = { ...status, status: "pending", configured: false };
    await app.refreshGeneratorStatus();
    await app.submitGenerate();
    // Second pending setup run replaces existing genRootTimer
    placeStrongJourney(app);
    status = { ...status, status: "pending", configured: false };
    await app.refreshGeneratorStatus();
    await app.submitGenerate();
    // Expire root timer
    await vi.advanceTimersByTimeAsync(5 * 60 * 1000 + 10);

    // Evaluate errors (locked, locked-empty, api-plain, net) & confirm mismatch / net
    status = { ...status, status: "active", configured: true };
    await app.refreshGeneratorStatus();
    for (const [mode, expectedText] of [
      ["locked", "Locked"],
      ["locked-empty", "Bad"],
      ["api-plain", "Need code"],
      ["net", "Password generation failed."],
    ] as const) {
      for (let i = 0; i < 6; i += 1) app.placeAt(i * 3);
      evalMode = mode;
      await app.submitGenerate();
      expect(root.textContent).toContain(expectedText);
      root.querySelector<HTMLButtonElement>("[data-role='start-over']")!.click();
    }
    evalMode = "ok";
    // M-1 regression: unconfirmed wrong-journey root MUST NOT be cached or reused on retry
    for (const [cm, expectedText] of [
      ["mismatch", "Wrong journey"],
      ["locked", "Locked on confirm"],
      ["net", "Could not confirm journey with server"],
    ] as const) {
      const before = (api.generatorEvaluate as ReturnType<typeof vi.fn>).mock.calls.length;
      for (let i = 0; i < 6; i += 1) app.placeAt(i * 3);
      confirmMode = cm;
      await app.submitGenerate();
      expect(root.textContent).toContain(expectedText);
      expect((api.generatorEvaluate as ReturnType<typeof vi.fn>).mock.calls.length).toBe(before + 1);
      // Retrying without clicking Clear secret must still hit server (not reuse unconfirmed root)
      if (cm === "mismatch") {
        expect(root.querySelector("[data-role='gen-output']")?.textContent).toContain("Did not match");
      }
      app.clearGeneratorSecret();
    }
    // Also exercise pending clipboardTimer cleanup on clearGeneratorSecret
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText: vi.fn(async () => {}) },
    });
    await app.copySecretWithAutoClear("tmp", "Hash");
    app.clearGeneratorSecret();

    // Back to Vault: active state -> export (ok, api err, net err), reset (cancel/confirm), disable (cancel/err/confirm)
    app.setTab("vault");
    expect(root.textContent).toContain("Active");
    root.querySelector<HTMLButtonElement>("[data-role='gen-export']")!.click();
    await flush();
    expect(downloads.at(-1)?.filename).toBe("pazzle-generator-settings.json");
    exportErr = new ApiError(500, "E", "Export err");
    root.querySelector<HTMLButtonElement>("[data-role='gen-export']")!.click();
    await flush();
    expect(root.textContent).toContain("Export err");
    exportErr = new Error("net");
    root.querySelector<HTMLButtonElement>("[data-role='gen-export']")!.click();
    await flush();
    expect(root.textContent).toContain("Could not export settings.");
    exportErr = null;

    root.querySelector<HTMLButtonElement>("[data-role='gen-reset']")!.click();
    root.querySelector<HTMLButtonElement>("[data-role='gen-reset-no']")!.click();
    root.querySelector<HTMLButtonElement>("[data-role='gen-disable']")!.click();
    root.querySelector<HTMLButtonElement>("[data-role='gen-disable-no']")!.click();

    disableErr = new ApiError(500, "E", "Disable err");
    root.querySelector<HTMLButtonElement>("[data-role='gen-disable']")!.click();
    root.querySelector<HTMLButtonElement>("[data-role='gen-disable-yes']")!.click();
    await flush();
    expect(root.textContent).toContain("Disable err");
    disableErr = new Error("net");
    root.querySelector<HTMLButtonElement>("[data-role='gen-reset']")!.click();
    root.querySelector<HTMLButtonElement>("[data-role='gen-reset-yes']")!.click();
    await flush();
    expect(root.textContent).toContain("Could not turn off generator.");
    disableErr = null;
    root.querySelector<HTMLButtonElement>("[data-role='gen-reset']")!.click();
    root.querySelector<HTMLButtonElement>("[data-role='gen-reset-yes']")!.click();
    await flush();
    expect(root.querySelector("[data-role='gen-setup-start']")).not.toBeNull();

    // Non-TOTP active status display (totpEnabled: false)
    status = { ...status, configured: true, status: "active", totpEnabled: false };
    await app.refreshGeneratorStatus();
    app.render();
    expect(root.textContent).toContain("Off");

    // Null output toggle guard
    app.setTab("generate");
    const tabBtn = root.querySelector<HTMLButtonElement>("[data-tab='generate']")!;
    tabBtn.click();

    app.destroy();
  });
});
