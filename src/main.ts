import "./ui/styles.css";
import { MAX_SEQUENCE_DURATION_MS, SequenceRecorder } from "./core/sequenceRecorder.ts";
import {
  HARMONIC_LABELS,
  SECTOR_LABELS,
  VERB_LABELS,
  getSceneById,
} from "./scenes/catalog.ts";
import { Pazzle3DEngine, type RendererFactory } from "./scenes/engine.ts";
import { ApiError, PazzleApiClient } from "./services/apiClient.ts";
import type {
  AppTab,
  AuditEventInfo,
  LockoutPolicyInfo,
  LockoutProfileId,
  LockoutStateInfo,
  PublicAccountInfo,
} from "./types.ts";
import {
  renderEntropyPanel,
  renderLockoutBanner,
  renderMathLab,
  renderMoveList,
  renderSceneStrip,
  renderVaultPanel,
} from "./ui/components.ts";
import { clearChildren, el, formatDurationMs } from "./ui/dom.ts";
import { PazzleWasmEngine, type WasmEntropyEvaluation } from "./wasm/loader.ts";

export interface BootstrapOptions {
  root: HTMLElement;
  wasm: PazzleWasmEngine;
  api: PazzleApiClient;
  rendererFactory?: RendererFactory;
  reducedMotion?: boolean;
}

export class PazzleApp {
  private readonly root: HTMLElement;
  private readonly wasm: PazzleWasmEngine;
  private readonly api: PazzleApiClient;
  private readonly rendererFactory?: RendererFactory;
  private readonly recorder: SequenceRecorder;

  private engine: Pazzle3DEngine | null = null;
  private activeTab: AppTab = "enroll";
  private selectedSceneId = 0;
  private selectedVerb = 0;
  private selectedHarmonic = 0;
  private currentSector = 0;
  private hoveredNodeName = "Hover or Tab to select a 3D landmark";

  private tenantId = "acme-corp";
  private username = "";
  private displayName = "";
  private lockoutProfile: LockoutProfileId = "enterprise";
  private useCadence = false;

  private policies: LockoutPolicyInfo[] = [];
  private account: PublicAccountInfo | null = null;
  private auditEvents: AuditEventInfo[] = [];
  private lockoutInfo: LockoutStateInfo | null = null;
  private lastEvaluation: WasmEntropyEvaluation | null = null;
  private statusMessage: { kind: "info" | "ok" | "warn" | "error"; text: string } | null = null;
  private theme: "light" | "dark" = "light";
  private reducedMotion: boolean;

  private labMoves = 8;
  private labCadence = false;
  private labPolicyId = "enterprise";

  private timerIntervalId: ReturnType<typeof setInterval> | null = null;
  private lockoutIntervalId: ReturnType<typeof setInterval> | null = null;

  constructor(options: BootstrapOptions) {
    this.root = options.root;
    this.wasm = options.wasm;
    this.api = options.api;
    this.rendererFactory = options.rendererFactory;
    this.reducedMotion = options.reducedMotion ?? this.detectReducedMotion();
    this.recorder = new SequenceRecorder(this.wasm, this.selectedSceneId, this.useCadence);
    this.theme = this.detectInitialTheme();
    document.documentElement.setAttribute("data-theme", this.theme);
  }

  private detectReducedMotion(): boolean {
    return (
      typeof window !== "undefined" &&
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    );
  }

  private detectInitialTheme(): "light" | "dark" {
    return typeof window !== "undefined" &&
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-color-scheme: dark)").matches
      ? "dark"
      : "light";
  }

  async init(): Promise<void> {
    try {
      const [polRes, sessRes] = await Promise.all([
        this.api.listPolicies(),
        this.api.getSession(),
      ]);
      this.policies = polRes.policies;
      this.account = sessRes.account;
      this.auditEvents = sessRes.auditEvents;
      if (this.policies.length > 0) {
        this.labPolicyId = this.policies[0]!.id;
      }
    } catch {
      this.statusMessage = {
        kind: "error",
        text: "Could not reach the Pazzle verification server. Start the server and reload.",
      };
    }
    this.render();
    this.startTimers();
  }

  destroy(): void {
    if (this.timerIntervalId !== null) {
      clearInterval(this.timerIntervalId);
      this.timerIntervalId = null;
    }
    if (this.lockoutIntervalId !== null) {
      clearInterval(this.lockoutIntervalId);
      this.lockoutIntervalId = null;
    }
    if (this.engine) {
      this.engine.dispose();
      this.engine = null;
    }
  }

  toggleTheme(): void {
    this.theme = this.theme === "dark" ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", this.theme);
    this.render();
  }

  setTab(tab: AppTab): void {
    this.activeTab = tab;
    this.statusMessage = null;
    this.render();
  }

  selectScene(sceneId: number): void {
    this.selectedSceneId = sceneId;
    this.recorder.setScene(sceneId);
    this.lastEvaluation = null;
    this.engine?.loadScene(sceneId);
    this.renderSidePanelsOnly();
  }

  handleNodeActivation(nodeIndex: number, verbOverride?: number): void {
    const verb = verbOverride ?? this.selectedVerb;
    const res = this.recorder.recordMove({
      node: nodeIndex,
      verb,
      sector: this.currentSector,
      harmonic: this.selectedHarmonic,
      tenantId: this.tenantId || "acme-corp",
      username: this.username || "preview-user",
    });
    if (!res.accepted) {
      this.statusMessage = { kind: "warn", text: res.reason! };
    } else {
      this.lastEvaluation = res.evaluation;
      this.engine?.triggerActivationEffect(nodeIndex, this.selectedHarmonic);
      this.engine?.updateSequenceTrail(res.state.moves.map((m) => m.node));
      this.statusMessage = null;
    }
    this.renderSidePanelsOnly();
  }

  async submitEnroll(): Promise<void> {
    const payload = this.recorder.toPayload();
    try {
      const res = await this.api.enroll({
        tenantId: this.tenantId,
        username: this.username,
        displayName: this.displayName || this.username,
        lockoutProfile: this.lockoutProfile,
        sequence: payload,
      });
      this.account = res.account;
      const sess = await this.api.getSession();
      this.auditEvents = sess.auditEvents;
      this.recorder.reset();
      this.engine?.clearTrail();
      this.lastEvaluation = null;
      this.statusMessage = {
        kind: "ok",
        text: `Enrolled ${res.account.displayName} with ${res.evaluation.effectiveMinBits.toFixed(1)} effective bits (${res.evaluation.equivAscii95Len.toFixed(1)}-char ASCII equivalent).`,
      };
      this.activeTab = "vault";
      this.render();
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : "Enrollment failed.";
      this.statusMessage = { kind: "error", text: msg };
      this.renderSidePanelsOnly();
    }
  }

  async submitSignIn(): Promise<void> {
    const payload = this.recorder.toPayload();
    try {
      const chal = await this.api.challenge({
        tenantId: this.tenantId,
        username: this.username,
      });
      this.lockoutInfo = chal.lockout;
      if (chal.lockout.isLocked) {
        this.statusMessage = {
          kind: "error",
          text: `Account locked for ${formatDurationMs(chal.lockout.remainingMs)}. Wait for the countdown.`,
        };
        this.renderSidePanelsOnly();
        return;
      }
      const verified = await this.api.verify({
        tenantId: this.tenantId,
        username: this.username,
        challengeNonce: chal.challengeNonce,
        sequence: payload,
      });
      this.account = verified.account;
      this.lockoutInfo = null;
      const sess = await this.api.getSession();
      this.auditEvents = sess.auditEvents;
      this.recorder.reset();
      this.engine?.clearTrail();
      this.lastEvaluation = null;
      this.statusMessage = {
        kind: "ok",
        text: `Authenticated ${verified.account.displayName} in ${(payload.durationMs / 1000).toFixed(1)}s.`,
      };
      this.activeTab = "vault";
      this.render();
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.details) {
          this.lockoutInfo = {
            isLocked: err.code === "ACCOUNT_LOCKED",
            remainingMs: Number(err.details.remainingMs ?? 0),
            failedAttempts: Number(err.details.failedAttempts ?? 0),
            nextFailureDelayMs: Number(err.details.nextFailureDelayMs ?? 0),
            autoResetAtMs:
              typeof err.details.autoResetAtMs === "number" ? err.details.autoResetAtMs : null,
          };
        }
        this.statusMessage = { kind: "error", text: err.message };
      } else {
        this.statusMessage = { kind: "error", text: "Sign-in request failed." };
      }
      this.recorder.reset();
      this.engine?.clearTrail();
      this.renderSidePanelsOnly();
    }
  }

  private startTimers(): void {
    this.timerIntervalId = setInterval(() => {
      const snap = this.recorder.snapshot();
      const fill = this.root.querySelector<HTMLElement>("[data-role='timer-fill']");
      const label = this.root.querySelector<HTMLElement>("[data-role='timer-label']");
      if (fill && label) {
        const pct = Math.min(100, (snap.elapsedMs / MAX_SEQUENCE_DURATION_MS) * 100);
        fill.style.width = `${pct.toFixed(1)}%`;
        fill.setAttribute(
          "data-state",
          snap.expired ? "error" : pct >= 75 ? "warn" : "ok",
        );
        const remain = Math.max(0, MAX_SEQUENCE_DURATION_MS - snap.elapsedMs);
        label.textContent = snap.startedAtMs === null
          ? "10.0s window ready"
          : snap.expired
            ? "Window expired — click Reset"
            : `${(remain / 1000).toFixed(1)}s remaining`;
      }
    }, 100);

    this.lockoutIntervalId = setInterval(() => {
      if (this.lockoutInfo && this.lockoutInfo.isLocked) {
        const nextRemaining = Math.max(0, this.lockoutInfo.remainingMs - 500);
        this.lockoutInfo = {
          ...this.lockoutInfo,
          remainingMs: nextRemaining,
          isLocked: nextRemaining > 0,
        };
        const slot = this.root.querySelector<HTMLElement>("[data-role='lockout-slot']");
        if (slot) {
          clearChildren(slot);
          const banner = renderLockoutBanner(this.lockoutInfo);
          if (banner) {
            slot.appendChild(banner);
          }
        }
      }
    }, 500);
  }

  private renderSidePanelsOnly(): void {
    const slot = this.root.querySelector<HTMLElement>("[data-role='side-column']");
    if (!slot) {
      this.render();
      return;
    }
    clearChildren(slot);
    slot.appendChild(this.buildSidePanel());
    const hudSector = this.root.querySelector<HTMLElement>("[data-role='hud-sector']");
    if (hudSector) {
      hudSector.textContent = `Vantage: ${SECTOR_LABELS[this.currentSector]!}`;
    }
    const hudHover = this.root.querySelector<HTMLElement>("[data-role='hud-hover']");
    if (hudHover) {
      hudHover.textContent = this.hoveredNodeName;
    }
    const stripSlot = this.root.querySelector<HTMLElement>("[data-role='scene-strip-slot']");
    if (stripSlot) {
      clearChildren(stripSlot);
      stripSlot.appendChild(renderSceneStrip(this.selectedSceneId, (id) => this.selectScene(id)));
    }
  }

  private buildSidePanel(): HTMLElement {
    const container = el("div");
    const snap = this.recorder.snapshot();
    const policy =
      this.policies.find((p) => p.id === this.lockoutProfile) ??
      this.policies[0] ?? {
        id: "enterprise" as const,
        label: "Enterprise Standard",
        description: "",
        graceAttempts: 3,
        baseDelayMs: 2000,
        multiplier: 2,
        maxDelayMs: 86_400_000,
        autoResetQuietMs: 86_400_000,
        minEffectiveBits: 60,
      };

    const formCard = el("section", { class: "card" });
    formCard.appendChild(
      el(
        "h2",
        { class: "card-title" },
        this.activeTab === "enroll" ? "Enroll 3D Sequence" : "Sign In with 3D Sequence",
      ),
    );
    formCard.appendChild(
      el(
        "p",
        { class: "card-subtitle" },
        this.activeTab === "enroll"
          ? "Pick your secret world and play 6 to 16 moves within 10 seconds."
          : "Select your secret world and replay your sequence within 10 seconds.",
      ),
    );

    const grid = el("div", { class: "form-grid" });
    const tenantInput = el("input", {
      id: "tenant-input",
      type: "text",
      value: this.tenantId,
      placeholder: "acme-corp",
      autocomplete: "organization",
    });
    tenantInput.addEventListener("input", () => {
      this.tenantId = tenantInput.value;
    });
    grid.appendChild(
      el("div", { class: "field" }, el("label", { for: "tenant-input" }, "Organization ID"), tenantInput),
    );

    const userInput = el("input", {
      id: "username-input",
      type: "text",
      value: this.username,
      placeholder: "alice.chen",
      autocomplete: "username",
    });
    userInput.addEventListener("input", () => {
      this.username = userInput.value;
    });
    grid.appendChild(
      el("div", { class: "field" }, el("label", { for: "username-input" }, "Username"), userInput),
    );

    if (this.activeTab === "enroll") {
      const displayInput = el("input", {
        id: "display-input",
        type: "text",
        value: this.displayName,
        placeholder: "Alice Chen",
      });
      displayInput.addEventListener("input", () => {
        this.displayName = displayInput.value;
      });
      grid.appendChild(
        el("div", { class: "field" }, el("label", { for: "display-input" }, "Display name"), displayInput),
      );

      const polSelect = el("select", { id: "policy-select" });
      for (const p of this.policies) {
        polSelect.appendChild(
          el("option", { value: p.id, selected: p.id === this.lockoutProfile }, `${p.label} (${p.minEffectiveBits}-bit min)`),
        );
      }
      polSelect.addEventListener("change", () => {
        this.lockoutProfile = polSelect.value as LockoutProfileId;
        this.renderSidePanelsOnly();
      });
      grid.appendChild(
        el("div", { class: "field" }, el("label", { for: "policy-select" }, "Lockout & strength policy"), polSelect),
      );
    }

    const cadenceCheck = el("input", {
      id: "cadence-check",
      type: "checkbox",
      checked: this.useCadence,
    });
    cadenceCheck.addEventListener("change", () => {
      this.useCadence = cadenceCheck.checked;
      this.recorder.setUseCadence(this.useCadence);
      this.lastEvaluation = this.recorder.evaluateCurrent(
        this.tenantId || "acme-corp",
        this.username || "preview-user",
      );
      this.renderSidePanelsOnly();
    });
    grid.appendChild(
      el(
        "label",
        { class: "checkbox-row", for: "cadence-check" },
        cadenceCheck,
        "Require inter-move cadence rhythm",
      ),
    );
    formCard.appendChild(grid);

    // 10-second progress bar
    const remain = Math.max(0, MAX_SEQUENCE_DURATION_MS - snap.elapsedMs);
    formCard.appendChild(
      el(
        "div",
        { class: "hud-badge tabular", "data-role": "timer-label" },
        snap.startedAtMs === null
          ? "10.0s window ready"
          : snap.expired
            ? "Window expired — click Reset"
            : `${(remain / 1000).toFixed(1)}s remaining`,
      ),
    );
    const fill = el("div", { class: "timer-bar-fill", "data-role": "timer-fill" });
    fill.style.width = `${Math.min(100, (snap.elapsedMs / MAX_SEQUENCE_DURATION_MS) * 100).toFixed(1)}%`;
    formCard.appendChild(el("div", { class: "timer-bar-track" }, fill));

    const btnRow = el("div", { class: "control-row" });
    const submitBtn = el(
      "button",
      {
        type: "button",
        class: "btn btn-primary",
        disabled: snap.moves.length < 6 || snap.expired,
      },
      this.activeTab === "enroll" ? "Save & Enroll Sequence" : "Verify & Sign In",
    );
    submitBtn.addEventListener("click", () => {
      if (this.activeTab === "enroll") {
        void this.submitEnroll();
      } else {
        void this.submitSignIn();
      }
    });
    const undoBtn = el(
      "button",
      { type: "button", class: "btn", disabled: snap.moves.length === 0 },
      "Undo",
    );
    undoBtn.addEventListener("click", () => {
      const next = this.recorder.undoLast();
      this.lastEvaluation = this.recorder.evaluateCurrent(
        this.tenantId || "acme-corp",
        this.username || "preview-user",
      );
      this.engine?.updateSequenceTrail(next.moves.map((m) => m.node));
      this.renderSidePanelsOnly();
    });
    const resetBtn = el("button", { type: "button", class: "btn" }, "Reset");
    resetBtn.addEventListener("click", () => {
      this.recorder.reset();
      this.lastEvaluation = null;
      this.statusMessage = null;
      this.engine?.clearTrail();
      this.renderSidePanelsOnly();
    });
    btnRow.appendChild(submitBtn);
    btnRow.appendChild(undoBtn);
    btnRow.appendChild(resetBtn);
    formCard.appendChild(btnRow);

    const lockoutSlot = el("div", { "data-role": "lockout-slot" });
    const lockBanner = renderLockoutBanner(this.lockoutInfo);
    if (lockBanner) {
      lockoutSlot.appendChild(lockBanner);
    }
    formCard.appendChild(lockoutSlot);

    if (this.statusMessage) {
      formCard.appendChild(
        el(
          "div",
          { class: "banner", "data-kind": this.statusMessage.kind, role: "status", "aria-live": "polite" },
          this.statusMessage.text,
        ),
      );
    }
    container.appendChild(formCard);

    // Live Rust/WASM entropy card
    const meterCard = el("section", { class: "card" });
    meterCard.appendChild(el("h3", { class: "card-title" }, "Live Security Telemetry (Rust/WASM)"));
    meterCard.appendChild(
      renderEntropyPanel(this.lastEvaluation, policy.minEffectiveBits, snap.moves.length),
    );
    meterCard.appendChild(renderMoveList(this.selectedSceneId, snap.moves, this.useCadence));
    container.appendChild(meterCard);
    return container;
  }

  private showDeleteDialog(): void {
    const dialog = el(
      "dialog",
      { class: "modal-dialog", "aria-labelledby": "del-title" },
      el("h3", { id: "del-title", class: "card-title" }, "Delete Pazzle account?"),
      el(
        "p",
        { class: "card-subtitle" },
        "This revokes all active sessions and removes your encrypted Argon2id verifier from the database.",
      ),
    );
    const cancelBtn = el("button", { type: "button", class: "btn" }, "Cancel");
    const confirmBtn = el("button", { type: "button", class: "btn btn-danger" }, "Delete permanently");
    cancelBtn.addEventListener("click", () => {
      dialog.close();
      dialog.remove();
    });
    confirmBtn.addEventListener("click", async () => {
      dialog.close();
      dialog.remove();
      await this.api.deleteAccount();
      this.account = null;
      this.auditEvents = [];
      this.statusMessage = { kind: "info", text: "Account deleted and all sessions revoked." };
      this.activeTab = "enroll";
      this.render();
    });
    dialog.appendChild(el("div", { class: "modal-actions" }, cancelBtn, confirmBtn));
    this.root.appendChild(dialog);
    dialog.showModal();
  }

  render(): void {
    if (this.engine) {
      this.engine.dispose();
      this.engine = null;
    }
    clearChildren(this.root);

    const shell = el("div", { class: "app-shell" });
    shell.appendChild(el("a", { href: "#main-content", class: "skip-link" }, "Skip to main content"));

    // Header
    const header = el("header", { class: "topbar" });
    header.appendChild(
      el(
        "div",
        { class: "brand" },
        el("img", { src: "/logo.svg", alt: "Pazzle geometric key logo" }),
        el("span", { class: "brand-title" }, "Pazzle"),
        el("span", { class: "brand-version mono" }, `v${this.wasm.versionString()}`),
      ),
    );

    const nav = el("nav", { class: "nav-tabs", role: "tablist", "aria-label": "Application views" });
    const tabs: Array<{ id: AppTab; label: string }> = [
      { id: "enroll", label: "Enroll" },
      { id: "signin", label: "Sign In" },
      { id: "lab", label: "Math & Lockout Lab" },
      { id: "vault", label: this.account ? "Vault (Signed In)" : "Vault" },
    ];
    for (const t of tabs) {
      const btn = el(
        "button",
        {
          type: "button",
          class: "tab-btn",
          role: "tab",
          "aria-selected": t.id === this.activeTab ? "true" : "false",
        },
        t.label,
      );
      btn.addEventListener("click", () => this.setTab(t.id));
      nav.appendChild(btn);
    }
    header.appendChild(nav);

    const actions = el("div", { class: "topbar-actions" });
    actions.appendChild(el("a", { class: "docs-link", href: "/docs/", target: "_blank", rel: "noopener" }, "Docs & Proofs"));
    const themeBtn = el(
      "button",
      { type: "button", class: "btn", "aria-label": "Toggle light and dark theme" },
      this.theme === "dark" ? "Light mode" : "Dark mode",
    );
    themeBtn.addEventListener("click", () => this.toggleTheme());
    actions.appendChild(themeBtn);
    header.appendChild(actions);
    shell.appendChild(header);

    const main = el("main", { id: "main-content" });

    if (this.activeTab === "lab") {
      const fallbackPolicies =
        this.policies.length > 0
          ? this.policies
          : [
              {
                id: "enterprise" as const,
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
      main.appendChild(
        renderMathLab(
          this.wasm,
          fallbackPolicies,
          this.labMoves,
          this.labCadence,
          this.labPolicyId,
          (nextMoves, nextCadence, nextPolicy) => {
            this.labMoves = nextMoves;
            this.labCadence = nextCadence;
            this.labPolicyId = nextPolicy;
            this.render();
          },
        ),
      );
    } else if (this.activeTab === "vault") {
      main.appendChild(
        renderVaultPanel(this.account, this.auditEvents, this.policies, {
          onPolicyChange: async (profile) => {
            const res = await this.api.updatePolicy(profile);
            this.account = res.account;
            const sess = await this.api.getSession();
            this.auditEvents = sess.auditEvents;
            this.render();
          },
          onLogout: async () => {
            await this.api.logout();
            this.account = null;
            this.auditEvents = [];
            this.activeTab = "signin";
            this.statusMessage = { kind: "info", text: "Signed out and revoked active sessions." };
            this.render();
          },
          onDeleteRequest: () => this.showDeleteDialog(),
        }),
      );
    } else {
      const grid = el("div", { class: "workspace-grid" });

      // Left column: 3D World Stage + Controls
      const stageCard = el("section", { class: "card", "aria-label": "Interactive 3D authentication scene" });
      const stripSlot = el("div", { "data-role": "scene-strip-slot" });
      stripSlot.appendChild(renderSceneStrip(this.selectedSceneId, (id) => this.selectScene(id)));
      stageCard.appendChild(stripSlot);

      const canvas = el("canvas", {
        class: "stage-canvas",
        tabindex: "0",
        role: "application",
        "aria-label": `3D scene ${getSceneById(this.selectedSceneId).title}. Drag to orbit camera, click landmarks or press arrow keys and Enter to record moves.`,
      });
      const stageWrap = el("div", { class: "stage-wrap" }, canvas);

      const hud = el(
        "div",
        { class: "stage-hud" },
        el("span", { class: "hud-badge", "data-role": "hud-hover" }, this.hoveredNodeName),
        el(
          "span",
          { class: "hud-badge tabular", "data-role": "hud-sector" },
          `Vantage: ${SECTOR_LABELS[this.currentSector]!}`,
        ),
      );
      stageWrap.appendChild(hud);
      stageCard.appendChild(stageWrap);

      // Gesture Verb Selector Row
      const verbRow = el("div", { class: "control-row" }, el("span", { class: "control-label" }, "Gesture"));
      for (const v of VERB_LABELS) {
        const chip = el(
          "button",
          {
            type: "button",
            class: "chip-btn",
            "aria-pressed": v.id === this.selectedVerb ? "true" : "false",
            title: v.hint,
          },
          `${v.key}: ${v.name}`,
        );
        chip.addEventListener("click", () => {
          this.selectedVerb = v.id;
          this.render();
        });
        verbRow.appendChild(chip);
      }
      stageCard.appendChild(verbRow);

      // Harmonic Modifier Selector Row
      const harmRow = el("div", { class: "control-row" }, el("span", { class: "control-label" }, "Harmonic"));
      for (const h of HARMONIC_LABELS) {
        const chip = el(
          "button",
          {
            type: "button",
            class: "chip-btn",
            "aria-pressed": h.id === this.selectedHarmonic ? "true" : "false",
          },
          `${h.key}: ${h.name}`,
        );
        chip.addEventListener("click", () => {
          this.selectedHarmonic = h.id;
          this.render();
        });
        harmRow.appendChild(chip);
      }
      stageCard.appendChild(harmRow);

      // Accessible Camera Vantage Controls (Keyboard & Mouse friendly)
      const camRow = el("div", { class: "control-row" }, el("span", { class: "control-label" }, "Camera"));
      const leftBtn = el("button", { type: "button", class: "chip-btn" }, "Orbit Left (Q)");
      leftBtn.addEventListener("click", () => {
        this.engine?.stepOrbitAzimuth(-1);
      });
      const rightBtn = el("button", { type: "button", class: "chip-btn" }, "Orbit Right (E)");
      rightBtn.addEventListener("click", () => {
        this.engine?.stepOrbitAzimuth(1);
      });
      const pitchBtn = el("button", { type: "button", class: "chip-btn" }, "Toggle Low/High (W)");
      pitchBtn.addEventListener("click", () => {
        this.engine?.toggleOrbitElevation();
      });
      const nextNodeBtn = el("button", { type: "button", class: "chip-btn" }, "Focus Next Node");
      nextNodeBtn.addEventListener("click", () => {
        if (this.engine) {
          this.engine.focusNode(this.engine.getFocusedNodeIndex() + 1);
        }
      });
      const playFocusedBtn = el("button", { type: "button", class: "chip-btn" }, "Play Focused (Enter)");
      playFocusedBtn.addEventListener("click", () => {
        if (this.engine) {
          this.handleNodeActivation(this.engine.getFocusedNodeIndex());
        }
      });
      camRow.appendChild(leftBtn);
      camRow.appendChild(rightBtn);
      camRow.appendChild(pitchBtn);
      camRow.appendChild(nextNodeBtn);
      camRow.appendChild(playFocusedBtn);
      stageCard.appendChild(camRow);

      // Keyboard navigation on the 3D canvas
      canvas.addEventListener("keydown", (e: KeyboardEvent) => {
        const eng = this.engine!;
        if (e.key === "ArrowRight") {
          e.preventDefault();
          eng.focusNode(eng.getFocusedNodeIndex() + 1);
        } else if (e.key === "ArrowLeft") {
          e.preventDefault();
          eng.focusNode(eng.getFocusedNodeIndex() - 1);
        } else if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          this.handleNodeActivation(eng.getFocusedNodeIndex());
        } else if (e.key.toLowerCase() === "q") {
          eng.stepOrbitAzimuth(-1);
        } else if (e.key.toLowerCase() === "e") {
          eng.stepOrbitAzimuth(1);
        } else if (e.key.toLowerCase() === "w") {
          eng.toggleOrbitElevation();
        }
      });

      const sideSlot = el("div", { "data-role": "side-column" }, this.buildSidePanel());
      grid.appendChild(stageCard);
      grid.appendChild(sideSlot);
      main.appendChild(grid);

      shell.appendChild(main);
      this.root.appendChild(shell);

      // Mount real 3D WebGL engine onto canvas
      this.engine = new Pazzle3DEngine({
        canvas,
        sceneId: this.selectedSceneId,
        quantizeSector: (az, elRad) => this.wasm.quantizeCameraSector(az, elRad),
        reducedMotion: this.reducedMotion,
        rendererFactory: this.rendererFactory,
        callbacks: {
          onNodeHover: (spec) => {
            this.hoveredNodeName = spec
              ? `Landmark #${spec.index + 1}: ${spec.name}`
              : "Hover or Tab to select a 3D landmark";
            const hudHover = this.root.querySelector<HTMLElement>("[data-role='hud-hover']");
            if (hudHover) {
              hudHover.textContent = this.hoveredNodeName;
            }
          },
          onNodeActivate: (spec, verbOverride) => {
            this.handleNodeActivation(spec.index, verbOverride);
          },
          onSectorChange: (sector) => {
            this.currentSector = sector;
            const hudSector = this.root.querySelector<HTMLElement>("[data-role='hud-sector']");
            if (hudSector) {
              hudSector.textContent = `Vantage: ${SECTOR_LABELS[sector]!}`;
            }
          },
        },
      });
      this.engine.startLoop();
      return;
    }

    shell.appendChild(main);
    this.root.appendChild(shell);
  }
}

export async function mountBrowserApp(
  root: HTMLElement,
  opts: { rendererFactory?: RendererFactory } = {},
): Promise<PazzleApp> {
  const resp = await fetch("/wasm/pazzle_core.wasm");
  const bytes = await resp.arrayBuffer();
  const wasm = await PazzleWasmEngine.fromBytes(bytes);
  const api = new PazzleApiClient();
  const app = new PazzleApp({ root, wasm, api, rendererFactory: opts.rendererFactory });
  await app.init();
  return app;
}

export function autoMount(opts: { rendererFactory?: RendererFactory } = {}): Promise<PazzleApp> | null {
  const appRoot = document.getElementById("pazzle-root");
  if (appRoot) {
    return mountBrowserApp(appRoot, opts);
  }
  return null;
}

void autoMount();
