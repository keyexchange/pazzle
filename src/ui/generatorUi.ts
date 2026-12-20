import {
  OUTPUT_PROFILES,
  type OutputProfileId,
  type SiteInputMode,
  getProfileSpec,
  normalizeSiteInput,
} from "../core/siteNormalize.ts";
import { TINT_LABELS, getPalaceById } from "../scenes/palaces.ts";
import type {
  GeneratorSetupInfo,
  GeneratorStatusInfo,
  SeedMarkerInfo,
} from "../types.ts";
import type { PazzleWasmEngine, WasmDerivedOutput, WasmQrMatrix } from "../wasm/loader.ts";
import { el, formatScientificLog10, svgEl } from "./dom.ts";

export const CLIPBOARD_CLEAR_MS = 30_000;

/** Trigger a user-initiated plain-text file download via Blob + object URL, revoking immediately. */
export function downloadTextFile(filename: string, content: string): void {
  const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const anchor = el("a", { href: url, download: filename, style: "display:none" });
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

/** Build a safe filename slug from a normalized site or label. */
export function safeFilenameSlug(site: string): string {
  const slug = site
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
  return slug || "site";
}

/** Render a QR module matrix as an inline SVG with a 4-module quiet zone (no external QR service). */
export function renderQrSvg(matrix: WasmQrMatrix, label: string): SVGElement {
  const quiet = 4;
  const size = matrix.width + quiet * 2;
  const svg = svgEl("svg", {
    viewBox: `0 0 ${size} ${size}`,
    width: "196",
    height: "196",
    role: "img",
    "aria-label": label,
    class: "qr-svg",
  });
  svg.appendChild(svgEl("rect", { x: "0", y: "0", width: String(size), height: String(size), fill: "#ffffff" }));
  for (let y = 0; y < matrix.width; y += 1) {
    for (let x = 0; x < matrix.width; x += 1) {
      if (matrix.modules.charCodeAt(y * matrix.width + x) === 49) {
        svg.appendChild(
          svgEl("rect", {
            x: String(x + quiet),
            y: String(y + quiet),
            width: "1",
            height: "1",
            fill: "#0f172a",
          }),
        );
      }
    }
  }
  return svg;
}

/** Render the deterministic personal visual marker derived from the user's 256-bit seed. */
export function renderSeedMarkerCard(marker: SeedMarkerInfo): HTMLElement {
  const palace = getPalaceById(marker.palaceId);
  const thing = palace.things[marker.itemId]!;
  const tint = TINT_LABELS[marker.tintId]!;
  const swatch = el("span", { class: "marker-swatch", "aria-hidden": "true" });
  swatch.style.backgroundColor = tint.color;
  return el(
    "div",
    { class: "marker-card", "data-role": "seed-marker" },
    el(
      "div",
      { class: "marker-header" },
      swatch,
      el("strong", undefined, `Personal marker: ${thing.name} in ${palace.title}`),
      el("span", { class: "mono marker-tag" }, marker.tagHex),
    ),
    el(
      "p",
      { class: "card-subtitle marker-detail" },
      `Path cue: station ${marker.startStation + 1} to ${marker.endStation + 1} · ${tint.name} glow. Visual recognition cue from your unique per-account 256-bit seed (defeats rainbow tables alongside the server's encrypted OPRF key).`,
    ),
  );
}

export interface GeneratorVaultState {
  status: GeneratorStatusInfo | null;
  setup: GeneratorSetupInfo | null;
  enableTotpDraft: boolean;
  confirmDisable: boolean;
  confirmReset: boolean;
  busy: boolean;
  message: { kind: "info" | "ok" | "warn" | "error"; text: string } | null;
}

export interface GeneratorVaultHandlers {
  onToggleEnableTotp(checked: boolean): void;
  onStartSetup(): void;
  onOpenGenerate(): void;
  onCancelSetup(): void;
  onCopyText(value: string, label: string): void;
  onSaveRecoveryCodes(codes: readonly string[]): void;
  onExportSettings(): void;
  onRequestDisable(): void;
  onConfirmDisable(): void;
  onCancelDisable(): void;
  onRequestReset(): void;
  onConfirmReset(): void;
  onCancelReset(): void;
}

export function renderGeneratorVaultCard(
  wasm: PazzleWasmEngine,
  state: GeneratorVaultState,
  handlers: GeneratorVaultHandlers,
): HTMLElement {
  const card = el("section", { class: "card generator-vault-card", "aria-label": "Password generator setup" });
  card.appendChild(el("h3", { class: "card-title" }, "Password generator"));
  card.appendChild(
    el(
      "p",
      { class: "card-subtitle" },
      "Turn a memorized palace journey into a unique 256-bit BLAKE3 password or token for each site. Optional Google Authenticator verification runs on the server before derivation.",
    ),
  );

  if (state.message) {
    card.appendChild(
      el("div", { class: "banner", "data-kind": state.message.kind, role: "status" }, state.message.text),
    );
  }

  const st = state.status;
  if (!st || st.status === "none") {
    const totpBox = el("input", {
      id: "vault-totp-check",
      type: "checkbox",
      checked: state.enableTotpDraft,
    });
    totpBox.addEventListener("change", () => handlers.onToggleEnableTotp(totpBox.checked));
    card.appendChild(
      el(
        "label",
        { class: "checkbox-row", for: "vault-totp-check" },
        totpBox,
        "Require Google Authenticator (6-digit code) before generating",
      ),
    );
    const startBtn = el(
      "button",
      { type: "button", class: "btn btn-primary", disabled: state.busy, "data-role": "gen-setup-start" },
      state.busy ? "Creating setup..." : "Set up generator",
    );
    startBtn.addEventListener("click", handlers.onStartSetup);
    card.appendChild(el("div", { class: "control-row" }, startBtn));
    return card;
  }

  if (st.status === "pending") {
    card.appendChild(
      el(
        "div",
        { class: "banner", "data-kind": "warn" },
        "Setup is waiting for confirmation. Open the Generate tab, play your chosen generator journey (6 to 16 moves), and click Confirm setup.",
      ),
    );
    if (st.seedMarker) {
      card.appendChild(renderSeedMarkerCard(st.seedMarker));
    }
    const setup = state.setup;
    if (setup && setup.totpEnabled && setup.otpauthUri && setup.totpSecretBase32) {
      const qrMatrix = wasm.encodeQrMatrix(setup.otpauthUri);
      const qrWrap = el(
        "div",
        { class: "qr-box", "data-role": "totp-qr" },
        renderQrSvg(qrMatrix, "Google Authenticator setup QR code"),
        el(
          "div",
          { class: "qr-meta" },
          el("strong", undefined, "Scan with Google Authenticator"),
          el("p", { class: "card-subtitle" }, "This QR code is drawn locally in your browser and never sent to a third party."),
          el("div", { class: "mono secret-inline" }, `Key: ${setup.totpSecretBase32}`),
        ),
      );
      const copyKeyBtn = el("button", { type: "button", class: "btn", "data-role": "copy-totp-key" }, "Copy setup key");
      copyKeyBtn.addEventListener("click", () => handlers.onCopyText(setup.totpSecretBase32!, "Setup key"));
      qrWrap.querySelector(".qr-meta")!.appendChild(el("div", { class: "control-row" }, copyKeyBtn));
      card.appendChild(qrWrap);

      if (setup.recoveryCodes.length > 0) {
        const grid = el("div", { class: "recovery-grid", "data-role": "recovery-codes" });
        for (const code of setup.recoveryCodes) {
          grid.appendChild(el("code", { class: "recovery-code mono" }, code));
        }
        const copyRec = el("button", { type: "button", class: "btn", "data-role": "copy-recovery" }, "Copy recovery codes");
        copyRec.addEventListener("click", () => handlers.onCopyText(setup.recoveryCodes.join("\n"), "Recovery codes"));
        const saveRec = el("button", { type: "button", class: "btn", "data-role": "save-recovery" }, "Save recovery codes (.txt)");
        saveRec.addEventListener("click", () => handlers.onSaveRecoveryCodes(setup.recoveryCodes));
        card.appendChild(
          el(
            "div",
            { class: "recovery-panel" },
            el("strong", undefined, "One-time recovery codes (shown once)"),
            el("p", { class: "card-subtitle" }, "Save these in a safe place. Each code can replace one authenticator code if you lose your phone."),
            grid,
            el("div", { class: "control-row" }, copyRec, saveRec),
          ),
        );
      }
    }
    const openBtn = el("button", { type: "button", class: "btn btn-primary", "data-role": "open-generate" }, "Open Generate to confirm");
    openBtn.addEventListener("click", handlers.onOpenGenerate);
    const cancelBtn = el("button", { type: "button", class: "btn", "data-role": "gen-setup-cancel" }, "Cancel setup");
    cancelBtn.addEventListener("click", handlers.onCancelSetup);
    card.appendChild(el("div", { class: "control-row" }, openBtn, cancelBtn));
    return card;
  }

  // Active generator
  const summary = el(
    "div",
    { class: "metrics-grid" },
    el(
      "div",
      { class: "metric-box" },
      el("span", { class: "metric-label" }, "Status"),
      el("span", { class: "metric-value", "data-polarity": "ok" }, "Active"),
    ),
    el(
      "div",
      { class: "metric-box" },
      el("span", { class: "metric-label" }, "Google Authenticator"),
      el(
        "span",
        { class: "metric-value" },
        st.totpEnabled ? `On (${st.recoveryCodesRemaining} recovery left)` : "Off",
      ),
    ),
  );
  card.appendChild(summary);
  if (st.seedMarker) {
    card.appendChild(renderSeedMarkerCard(st.seedMarker));
  }

  const row = el("div", { class: "control-row" });
  const exportBtn = el("button", { type: "button", class: "btn", "data-role": "gen-export" }, "Export settings (.json)");
  exportBtn.addEventListener("click", handlers.onExportSettings);
  row.appendChild(exportBtn);

  if (state.confirmReset) {
    const yes = el("button", { type: "button", class: "btn btn-danger", "data-role": "gen-reset-yes" }, "Confirm new seed (changes all passwords)");
    yes.addEventListener("click", handlers.onConfirmReset);
    const no = el("button", { type: "button", class: "btn", "data-role": "gen-reset-no" }, "Keep current");
    no.addEventListener("click", handlers.onCancelReset);
    row.append(yes, no);
  } else {
    const resetBtn = el("button", { type: "button", class: "btn", "data-role": "gen-reset" }, "Replace seed / MFA");
    resetBtn.addEventListener("click", handlers.onRequestReset);
    row.appendChild(resetBtn);
  }

  if (state.confirmDisable) {
    const yes = el("button", { type: "button", class: "btn btn-danger", "data-role": "gen-disable-yes" }, "Confirm turn off");
    yes.addEventListener("click", handlers.onConfirmDisable);
    const no = el("button", { type: "button", class: "btn", "data-role": "gen-disable-no" }, "Cancel");
    no.addEventListener("click", handlers.onCancelDisable);
    row.append(yes, no);
  } else {
    const disBtn = el("button", { type: "button", class: "btn btn-danger", "data-role": "gen-disable" }, "Turn off generator");
    disBtn.addEventListener("click", handlers.onRequestDisable);
    row.appendChild(disBtn);
  }
  card.appendChild(row);
  card.appendChild(
    el(
      "p",
      { class: "card-subtitle" },
      "Exported settings include your public salt and visual marker only. Derived passwords also depend on the server key, so turning off or deleting your account cannot be undone.",
    ),
  );
  return card;
}

export interface GeneratorOutputState {
  site: string;
  counter: number;
  derived: WasmDerivedOutput;
  confirmed: boolean;
  revealProfile: boolean;
  revealFullHash: boolean;
}

export interface GeneratorSideState {
  palaceTitle: string;
  tenantId: string;
  username: string;
  totpCode: string;
  siteInput: string;
  siteMode: SiteInputMode;
  counter: number;
  profile: OutputProfileId;
  moveCount: number;
  minMoves: number;
  setupPending: boolean;
  busy: boolean;
  hasCachedRoot: boolean;
  seedMarker: SeedMarkerInfo | null;
  statusMessage: { kind: "info" | "ok" | "warn" | "error"; text: string } | null;
  clipboardNotice: string | null;
  output: GeneratorOutputState | null;
}

export interface GeneratorSideHandlers {
  onTenantChange(value: string): void;
  onUsernameChange(value: string): void;
  onTotpChange(value: string): void;
  onSiteChange(value: string): void;
  onSiteModeChange(mode: SiteInputMode): void;
  onCounterChange(counter: number): void;
  onProfileChange(profile: OutputProfileId): void;
  onGenerate(): void;
  onUndo(): void;
  onStartOver(): void;
  onClearOutput(): void;
  onToggleRevealProfile(): void;
  onToggleRevealFullHash(): void;
  onCopy(value: string, label: string): void;
  onSave(value: string, label: string, site: string, counter: number, suffix: string): void;
}

function buildSecretRow(params: {
  title: string;
  meta: string;
  value: string;
  revealed: boolean;
  rolePrefix: string;
  onToggleReveal(): void;
  onCopy(): void;
  onSave(): void;
}): HTMLElement {
  const masked = "•".repeat(Math.min(32, params.value.length));
  const valueEl = el(
    "code",
    {
      class: "secret-value mono",
      "data-role": `${params.rolePrefix}-value`,
      "data-revealed": params.revealed ? "true" : "false",
    },
    params.revealed ? params.value : masked,
  );
  const seeBtn = el(
    "button",
    { type: "button", class: "btn", "data-role": `${params.rolePrefix}-see`, "aria-pressed": params.revealed ? "true" : "false" },
    params.revealed ? "Hide" : "See",
  );
  seeBtn.addEventListener("click", params.onToggleReveal);
  const copyBtn = el(
    "button",
    { type: "button", class: "btn btn-primary", "data-role": `${params.rolePrefix}-copy` },
    "Copy",
  );
  copyBtn.addEventListener("click", params.onCopy);
  const saveBtn = el(
    "button",
    { type: "button", class: "btn", "data-role": `${params.rolePrefix}-save` },
    "Save .txt",
  );
  saveBtn.addEventListener("click", params.onSave);

  return el(
    "div",
    { class: "secret-row", "data-role": `${params.rolePrefix}-row` },
    el(
      "div",
      { class: "secret-head" },
      el("strong", undefined, params.title),
      el("span", { class: "card-subtitle tabular" }, params.meta),
    ),
    valueEl,
    el("div", { class: "control-row" }, copyBtn, seeBtn, saveBtn),
  );
}

export function renderGeneratorSidePanel(
  state: GeneratorSideState,
  handlers: GeneratorSideHandlers,
): HTMLElement {
  const card = el("section", { class: "card", "aria-label": "Password generator controls" });
  card.appendChild(
    el("h2", { class: "card-title" }, state.setupPending ? "Confirm generator setup" : "Generate password or token"),
  );
  card.appendChild(
    el(
      "p",
      { class: "card-subtitle" },
      `Play your journey in ${state.palaceTitle} to derive a site-specific BLAKE3 hash. Rhythm is off here so timing never changes a password.`,
    ),
  );

  if (state.setupPending) {
    card.appendChild(
      el(
        "div",
        { class: "banner", "data-kind": "warn" },
        "Your generator is pending. Place 6 to 16 moves, enter your authenticator code if enabled, and click Confirm setup.",
      ),
    );
  }

  const grid = el("div", { class: "form-grid" });
  const textField = (
    id: string,
    label: string,
    value: string,
    placeholder: string,
    auto: string | undefined,
    onChange: (v: string) => void,
  ): void => {
    const input = el("input", { id, type: "text", value, placeholder, autocomplete: auto });
    input.addEventListener("input", () => onChange(input.value));
    grid.appendChild(el("div", { class: "field" }, el("label", { for: id }, label), input));
  };

  textField("gen-tenant", "Organization ID", state.tenantId, "acme-corp", "organization", handlers.onTenantChange);
  textField("gen-user", "Username", state.username, "alice.chen", "username", handlers.onUsernameChange);
  textField(
    "gen-totp",
    "Authenticator code (if turned on)",
    state.totpCode,
    "6-digit code or recovery code",
    "one-time-code",
    handlers.onTotpChange,
  );

  const modeRow = el("div", { class: "control-row", role: "group", "aria-label": "Site input mode" });
  for (const mode of [
    { id: "host" as const, label: "Website address" },
    { id: "label" as const, label: "Free label" },
  ]) {
    const chip = el(
      "button",
      {
        type: "button",
        class: "chip-btn",
        "aria-pressed": state.siteMode === mode.id ? "true" : "false",
        "data-role": `site-mode-${mode.id}`,
      },
      mode.label,
    );
    chip.addEventListener("click", () => handlers.onSiteModeChange(mode.id));
    modeRow.appendChild(chip);
  }
  grid.appendChild(modeRow);

  const siteInput = el("input", {
    id: "gen-site",
    type: "text",
    value: state.siteInput,
    placeholder: state.siteMode === "host" ? "github.com" : "prod-api-token",
    autocomplete: "off",
  });
  siteInput.addEventListener("input", () => handlers.onSiteChange(siteInput.value));
  const norm = normalizeSiteInput(state.siteInput, state.siteMode);
  const siteHint = el(
    "span",
    { class: "field-hint", "data-role": "site-hint" },
    state.siteInput.trim() === ""
      ? state.siteMode === "host"
        ? "Scheme, port, path, and leading www. are stripped."
        : "Trimmed Unicode label for API tokens or notes."
      : norm.ok
        ? `Derived for: ${norm.normalized}`
        : norm.message,
  );
  grid.appendChild(
    el("div", { class: "field" }, el("label", { for: "gen-site" }, state.siteMode === "host" ? "Website" : "Token label"), siteInput, siteHint),
  );

  const counterInput = el("input", {
    id: "gen-counter",
    type: "number",
    min: "1",
    max: "9999",
    value: String(state.counter),
  });
  counterInput.addEventListener("input", () => {
    const n = Number.parseInt(counterInput.value, 10);
    handlers.onCounterChange(Number.isFinite(n) && n >= 1 ? Math.min(9999, n) : 1);
  });
  grid.appendChild(el("div", { class: "field" }, el("label", { for: "gen-counter" }, "Rotation counter"), counterInput));

  const profSelect = el("select", { id: "gen-profile" });
  for (const p of OUTPUT_PROFILES) {
    profSelect.appendChild(el("option", { value: p.id, selected: p.id === state.profile }, p.label));
  }
  profSelect.addEventListener("change", () => handlers.onProfileChange(profSelect.value as OutputProfileId));
  const selectedSpec = getProfileSpec(state.profile);
  grid.appendChild(
    el(
      "div",
      { class: "field" },
      el("label", { for: "gen-profile" }, "Output format"),
      profSelect,
      el("span", { class: "field-hint" }, selectedSpec.description),
    ),
  );
  card.appendChild(grid);

  if (selectedSpec.truncated) {
    card.appendChild(
      el(
        "div",
        { class: "banner", "data-kind": "warn", "data-role": "truncated-warning" },
        "Below 128 bits. Use a longer format when the site accepts it. The full 256-bit BLAKE3 hash is still shown below.",
      ),
    );
  }

  const canRun = !state.busy && (state.hasCachedRoot || state.moveCount >= state.minMoves) && (state.setupPending || norm.ok);
  const runBtn = el(
    "button",
    { type: "button", class: "btn btn-primary", disabled: !canRun, "data-role": "gen-submit" },
    state.busy ? "Deriving..." : state.setupPending ? "Confirm setup" : "Generate",
  );
  runBtn.addEventListener("click", handlers.onGenerate);
  const undoBtn = el("button", { type: "button", class: "btn", disabled: state.moveCount === 0, "data-role": "undo" }, "Undo");
  undoBtn.addEventListener("click", handlers.onUndo);
  const resetBtn = el("button", { type: "button", class: "btn", "data-role": "start-over" }, "Start over");
  resetBtn.addEventListener("click", handlers.onStartOver);
  const row = el("div", { class: "control-row" }, runBtn, undoBtn, resetBtn);
  if (state.output || state.hasCachedRoot) {
    const clearBtn = el("button", { type: "button", class: "btn", "data-role": "gen-clear" }, "Clear secret");
    clearBtn.addEventListener("click", handlers.onClearOutput);
    row.appendChild(clearBtn);
  }
  card.appendChild(row);

  if (state.statusMessage) {
    card.appendChild(
      el("div", { class: "banner", "data-kind": state.statusMessage.kind, role: "status", "aria-live": "polite" }, state.statusMessage.text),
    );
  }
  if (state.clipboardNotice) {
    card.appendChild(el("div", { class: "banner", "data-kind": "info", role: "status", "data-role": "clipboard-notice" }, state.clipboardNotice));
  }
  if (state.seedMarker) {
    card.appendChild(renderSeedMarkerCard(state.seedMarker));
  }

  if (state.output) {
    const out = state.output;
    const outBox = el("div", { class: "gen-output", "data-role": "gen-output" });
    outBox.appendChild(
      el(
        "div",
        { class: "banner", "data-kind": out.confirmed ? "ok" : "warn", "data-role": "key-check" },
        `Key check: ${out.derived.keyCheckWords[0]} · ${out.derived.keyCheckWords[1]} (${out.derived.keyCheckHex}) — ${
          out.confirmed
            ? "Matches your saved generator setup."
            : "Did not match a saved generator. Do not paste this into a site."
        }`,
      ),
    );

    if (out.derived.profile !== "hex64") {
      outBox.appendChild(
        buildSecretRow({
          title: `Selected format (${out.derived.profile})`,
          meta: `${out.derived.output.length} chars · ${out.derived.profileBits.toFixed(0)} bits · ${out.site} #${out.counter}`,
          value: out.derived.output,
          revealed: out.revealProfile,
          rolePrefix: "profile",
          onToggleReveal: handlers.onToggleRevealProfile,
          onCopy: () => handlers.onCopy(out.derived.output, "Derived password"),
          onSave: () => handlers.onSave(out.derived.output, `Derived password (${out.derived.profile})`, out.site, out.counter, out.derived.profile),
        }),
      );
    }

    outBox.appendChild(
      buildSecretRow({
        title: "Full BLAKE3 hash (256-bit)",
        meta: `64 hex chars · 256 bits · ${out.site} #${out.counter}`,
        value: out.derived.fullBlake3Hex,
        revealed: out.revealFullHash,
        rolePrefix: "blake3",
        onToggleReveal: handlers.onToggleRevealFullHash,
        onCopy: () => handlers.onCopy(out.derived.fullBlake3Hex, "Full BLAKE3 hash"),
        onSave: () => handlers.onSave(out.derived.fullBlake3Hex, "Full BLAKE3 hash (256-bit)", out.site, out.counter, "blake3"),
      }),
    );

    outBox.appendChild(
      el(
        "p",
        { class: "card-subtitle" },
        "Save writes a plain text file to your device; store it safely and delete it when done. Check the site address before pasting — a pasted password is not bound to the origin automatically.",
      ),
    );
    card.appendChild(outBox);
  }

  return card;
}

/** Live-computed birthday collision bounds table for the Math & Lockout Lab. */
export function renderCollisionBoundsCard(wasm: PazzleWasmEngine): HTMLElement {
  const wrap = el("div", { class: "card", "data-role": "collision-bounds" });
  wrap.appendChild(el("h3", { class: "card-title" }, "Password generator collision bounds (birthday bound)"));
  wrap.appendChild(
    el(
      "p",
      { class: "card-subtitle" },
      "Upper bound on two outputs colliding across n derived passwords: P <= n^2 / 2^(b + 1). Collisions are negligible even at a quintillion outputs; guessing a weak journey is the real threat, bounded by server rate limits, Google Authenticator, and client Argon2id (64 MiB, 3 passes).",
    ),
  );
  const table = el("table", { class: "audit-table lab-table" });
  table.appendChild(
    el(
      "thead",
      undefined,
      el(
        "tr",
        undefined,
        el("th", { scope: "col" }, "Format"),
        el("th", { scope: "col" }, "Bits (b)"),
        el("th", { scope: "col" }, "n = 10^9"),
        el("th", { scope: "col" }, "n = 10^12"),
        el("th", { scope: "col" }, "n = 10^15"),
        el("th", { scope: "col" }, "n = 10^18"),
      ),
    ),
  );
  const body = el("tbody");
  const rows = [
    { label: "Full BLAKE3 (64 hex / 43 b64url)", bits: 256 },
    { label: "Strong mixed (32 chars)", bits: 32 * Math.log2(94) },
    { label: "Letters and digits (20 chars)", bits: 20 * Math.log2(62) },
  ];
  for (const r of rows) {
    const tr = el("tr", undefined, el("td", undefined, r.label), el("td", { class: "tabular" }, r.bits.toFixed(1)));
    for (const exp of [9, 12, 15, 18]) {
      const logp = wasm.birthdayBoundLog10(exp, r.bits);
      tr.appendChild(el("td", { class: "tabular" }, formatScientificLog10(logp)));
    }
    body.appendChild(tr);
  }
  table.appendChild(body);
  wrap.appendChild(el("div", { class: "table-scroll" }, table));
  return wrap;
}
