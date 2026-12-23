// @vitest-environment happy-dom
import fs from "node:fs";
import path from "node:path";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { PazzleApp } from "../../src/main.ts";
import type { RendererFactory } from "../../src/scenes/engine.ts";
import { ApiError, type PazzleApiClient } from "../../src/services/apiClient.ts";
import type { GeneratorStatusInfo, LockoutPolicyInfo, PublicAccountInfo } from "../../src/types.ts";
import { PazzleWasmEngine } from "../../src/wasm/loader.ts";

/** Vault actions the server refuses until the journey is replayed: ask for it, then carry on. */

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

const UNLOCKED = { isLocked: false, remainingMs: 0, failedAttempts: 0, nextFailureDelayMs: 0, autoResetAtMs: null };

function account(id: string): PublicAccountInfo {
  return {
    id,
    tenantId: "north-office",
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
    lockout: UNLOCKED,
    metadata: {},
    createdAtMs: 1000,
    updatedAtMs: 1000,
  };
}

const HASH = { palace: null, showcase: false, turn: 0, high: false, walk: false, tab: "vault", theme: "light" as const, demo: 0, practice: false };

function stubRenderer(): RendererFactory {
  return () => ({ setSize: () => {}, setPixelRatio: () => {}, render: () => {}, dispose: () => {} });
}

beforeAll(async () => {
  wasm = await PazzleWasmEngine.fromBytes(fs.readFileSync(path.resolve("public/wasm/pazzle_core.wasm")));
  HTMLDialogElement.prototype.showModal ??= function showModal() {};
});

afterEach(() => {
  document.body.replaceChildren();
});

async function setup(signsInAs = "acc-1") {
  let recent = false;
  let active = true;
  const gate = () => {
    if (!recent) throw new ApiError(403, "REAUTH_REQUIRED", "Replay your sign-in journey to confirm this change.");
  };
  const status = (): GeneratorStatusInfo => ({
    configured: active,
    status: active ? "active" : "none",
    totpEnabled: false,
    userSeedHex: null,
    seedMarker: null,
    kdf: null,
    recoveryCodesRemaining: 0,
    lockout: null,
    updatedAtMs: null,
  });
  const api = {
    listPolicies: vi.fn(async () => ({ policies: [POLICY] })),
    getSession: vi.fn(async () => ({ authenticated: true, account: account("acc-1"), auditEvents: [] })),
    generatorStatus: vi.fn(async () => status()),
    challenge: vi.fn(async () => ({ challengeNonce: "ab".repeat(32), expiresAtMs: 1, lockout: UNLOCKED })),
    verify: vi.fn(async () => {
      recent = true;
      return { authenticated: true, account: account(signsInAs), csrfToken: "x" };
    }),
    generatorDisable: vi.fn(async () => {
      gate();
      active = false;
      return { disabled: true as const };
    }),
    deleteAccount: vi.fn(async () => {
      gate();
      return { deleted: true };
    }),
  };
  const root = document.createElement("div");
  document.body.appendChild(root);
  const app = new PazzleApp({ root, wasm, api: api as unknown as PazzleApiClient, rendererFactory: stubRenderer(), hash: HASH });
  await app.init();
  const click = (role: string) => root.querySelector<HTMLButtonElement>(`[data-role='${role}']`)!.click();
  const banner = () => root.querySelector("[data-role='reauth-banner']");
  const selectedTab = () => root.querySelector("[role='tab'][aria-selected='true']")!.getAttribute("data-tab");
  return { api, root, app, click, banner, selectedTab };
}

type Page = Awaited<ReturnType<typeof setup>>;

async function askToTurnOff(page: Page): Promise<void> {
  page.click("gen-disable");
  page.click("gen-disable-yes");
  await vi.waitFor(() => expect(page.banner()).not.toBeNull());
}

function askToDelete(page: Page): void {
  const press = (text: string) => Array.from(page.root.querySelectorAll("button")).find((b) => b.textContent === text)!.click();
  press("Delete account");
  press("Delete permanently");
}

async function replayJourney(page: Page): Promise<void> {
  for (let i = 0; i < 6; i += 1) page.app.placeAt(i * 3);
  await page.app.submitSignIn();
}

describe("Replaying the journey before a destructive Vault action", () => {
  it("asks for the journey, then turns the generator off without asking again", async () => {
    const page = await setup();
    await askToTurnOff(page);
    expect(page.selectedTab()).toBe("signin");
    expect(page.banner()!.textContent).toContain("turn off the generator");
    expect(page.root.querySelector<HTMLInputElement>("#tenant-input")!.value).toBe("north-office");

    // Accounts with an old shape-world key see it too.
    page.app.setLegacyMode(true);
    expect(page.banner()).not.toBeNull();
    page.app.setLegacyMode(false);

    // The request stays visible while the journey is being placed.
    page.app.placeAt(2);
    expect(page.banner()).not.toBeNull();
    page.app.startOver();
    await replayJourney(page);

    expect(page.api.verify).toHaveBeenCalledWith(expect.objectContaining({ tenantId: "north-office" }));
    expect(page.api.generatorDisable).toHaveBeenCalledTimes(2);
    expect(page.selectedTab()).toBe("vault");
    expect(page.root.textContent).toContain("Password generator turned off.");
    page.app.destroy();
  });

  it("deletes the account after the journey is replayed", async () => {
    const page = await setup();
    askToDelete(page);
    await vi.waitFor(() => expect(page.banner()).not.toBeNull());
    expect(page.banner()!.textContent).toContain("delete your account");
    await replayJourney(page);
    expect(page.api.deleteAccount).toHaveBeenCalledTimes(2);
    expect(page.root.textContent).toContain("Account deleted and all sessions signed out.");
    page.app.destroy();
  });

  it("does nothing after Cancel or after leaving the tab", async () => {
    const page = await setup();
    await askToTurnOff(page);
    page.click("reauth-cancel");
    expect(page.selectedTab()).toBe("vault");
    page.app.setTab("signin");
    expect(page.banner()).toBeNull();
    await replayJourney(page);
    expect(page.api.generatorDisable).toHaveBeenCalledTimes(1);
    page.app.destroy();
  });

  it("never applies the action to a different account", async () => {
    const page = await setup("acc-2");
    await askToTurnOff(page);
    await replayJourney(page);
    expect(page.api.generatorDisable).toHaveBeenCalledTimes(1);
    expect(page.root.textContent).toContain("different account");
    page.app.destroy();
  });

  it("shows other delete errors instead of failing silently", async () => {
    const page = await setup();
    page.api.deleteAccount.mockRejectedValueOnce(new ApiError(429, "RATE_LIMITED", "Too many requests."));
    askToDelete(page);
    await vi.waitFor(() => expect(page.root.textContent).toContain("Too many requests."));
    page.api.deleteAccount.mockRejectedValueOnce(new Error("offline"));
    askToDelete(page);
    await vi.waitFor(() => expect(page.root.textContent).toContain("Could not delete the account."));
    expect(page.selectedTab()).toBe("vault");
    page.app.destroy();
  });
});
