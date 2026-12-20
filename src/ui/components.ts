import {
  CADENCE_LABELS,
  HARMONIC_LABELS,
  SCENE_CATALOG,
  SECTOR_LABELS,
  VERB_LABELS,
  getSceneById,
} from "../scenes/catalog.ts";
import { getPalaceById } from "../scenes/palaces.ts";
import type {
  AuditEventInfo,
  LockoutPolicyInfo,
  LockoutStateInfo,
  PublicAccountInfo,
} from "../types.ts";
import type { MoveTuple, ProtocolVersion, PazzleWasmEngine, WasmEntropyEvaluation } from "../wasm/loader.ts";
import { el, formatDurationMs, formatScientificLog10, svgEl } from "./dom.ts";
import { renderCollisionBoundsCard } from "./generatorUi.ts";

/**
 * The Pazzle prism key mark, drawn inline so the header never waits on (or loses) an image
 * request while the 3D scene is being built.
 */
export function renderLogo(): SVGElement {
  const svg = svgEl("svg", { viewBox: "0 0 64 64", width: "34", height: "34", role: "img", "aria-label": "Pazzle logo", class: "brand-logo" });
  const defs = svgEl("defs");
  const grad = (id: string, a: string, b: string): SVGElement =>
    svgEl(
      "linearGradient",
      { id, x1: "0", y1: "0", x2: "1", y2: "1" },
      svgEl("stop", { offset: "0%", "stop-color": a }),
      svgEl("stop", { offset: "100%", "stop-color": b }),
    );
  defs.append(grad("pz-bg", "#1d4ed8", "#0f2957"), grad("pz-facet", "#fbbf24", "#f59e0b"));
  svg.append(
    defs,
    svgEl("rect", { x: "4", y: "4", width: "56", height: "56", rx: "14", fill: "url(#pz-bg)" }),
    svgEl("polygon", { points: "32,12 50,24 50,42 32,52 14,42 14,24", fill: "none", stroke: "#93c5fd", "stroke-width": "2.5", "stroke-linejoin": "round" }),
    svgEl("polygon", { points: "32,12 50,24 32,33 14,24", fill: "#60a5fa", opacity: "0.55" }),
    svgEl("polygon", { points: "32,33 50,24 50,42 32,52", fill: "#2563eb", opacity: "0.8" }),
    svgEl("polygon", { points: "32,33 14,24 14,42 32,52", fill: "#1e3a8a", opacity: "0.85" }),
    svgEl("circle", { cx: "32", cy: "30", r: "6", fill: "url(#pz-facet)" }),
    svgEl("path", { d: "M32 36 L32 46 M32 42 L37 42", stroke: "#fef3c7", "stroke-width": "2.8", "stroke-linecap": "round" }),
  );
  return svg;
}

export function strengthPolarity(tier: string): "ok" | "warn" | "error" {
  if (tier === "maximum" || tier === "strong") {
    return "ok";
  }
  if (tier === "good" || tier === "fair") {
    return "warn";
  }
  return "error";
}

export function renderEntropyPanel(
  evaluation: WasmEntropyEvaluation | null,
  minRequiredBits: number,
  moveCount: number,
): HTMLElement {
  const wrap = el("div", { class: "entropy-panel" });
  if (!evaluation) {
    wrap.appendChild(
      el(
        "p",
        { class: "card-subtitle" },
        moveCount === 0
          ? "Play at least 6 moves in the 3D scene to see live strength numbers and password equivalents."
          : `Recorded ${moveCount} of 6 minimum moves. Add ${6 - moveCount} more move(s) to evaluate security strength.`,
      ),
    );
    return wrap;
  }

  const polarity =
    evaluation.effectiveMinBits >= minRequiredBits
      ? strengthPolarity(evaluation.strengthTier)
      : "error";

  const grid = el(
    "div",
    { class: "metrics-grid" },
    el(
      "div",
      { class: "metric-box" },
      el("span", { class: "metric-label" }, "Effective min-entropy"),
      el(
        "span",
        { class: "metric-value tabular", "data-polarity": polarity },
        `${evaluation.effectiveMinBits.toFixed(1)} bits (${evaluation.strengthTier})`,
      ),
    ),
    el(
      "div",
      { class: "metric-box" },
      el("span", { class: "metric-label" }, "Combinatorial ceiling"),
      el(
        "span",
        { class: "metric-value tabular" },
        `${evaluation.combinatorialBits.toFixed(1)} bits (${formatScientificLog10(evaluation.spaceLog10)})`,
      ),
    ),
    el(
      "div",
      { class: "metric-box" },
      el("span", { class: "metric-label" }, "Equivalent random ASCII password"),
      el(
        "span",
        { class: "metric-value tabular" },
        `${evaluation.equivAscii95Len.toFixed(1)} chars (95-sym)`,
      ),
    ),
    el(
      "div",
      { class: "metric-box" },
      el("span", { class: "metric-label" }, "100-year online breach risk"),
      el(
        "span",
        {
          class: "metric-value tabular",
          "data-polarity": evaluation.onlineBreachProb100y < 1e-12 ? "ok" : "warn",
        },
        evaluation.onlineBreachProb100y.toExponential(2),
      ),
    ),
  );

  wrap.appendChild(grid);

  const tips: string[] = [];
  if (evaluation.uniqueSectors < 2) {
    tips.push("Orbit the camera to at least 2 vantage sectors.");
  }
  if (evaluation.uniqueVerbs < 2) {
    tips.push("Mix in Hold, Double-Tap, or Orbit verbs.");
  }
  if (evaluation.uniqueHarmonics < 2) {
    tips.push("Switch harmonic tiers (Echo, Prism, or Nova) mid-sequence.");
  }

  if (evaluation.effectiveMinBits < minRequiredBits) {
    const suffix = tips.length > 0 ? ` ${tips.join(" ")}` : " Add more moves to raise effective entropy.";
    wrap.appendChild(
      el(
        "div",
        { class: "banner", "data-kind": "error" },
        `Below ${minRequiredBits}-bit policy minimum (${evaluation.effectiveMinBits.toFixed(1)} effective bits).${suffix}`,
      ),
    );
  } else if (tips.length > 0) {
    wrap.appendChild(el("div", { class: "banner", "data-kind": "warn" }, tips.join(" ")));
  } else {
    wrap.appendChild(
      el(
        "div",
        { class: "banner", "data-kind": "ok" },
        `Meets ${minRequiredBits}-bit policy with ${evaluation.uniqueNodes} unique nodes, ${evaluation.uniqueVerbs} gestures, and ${evaluation.uniqueSectors} vantage sectors.`,
      ),
    );
  }
  return wrap;
}

export function renderMoveList(sceneId: number, moves: readonly MoveTuple[], useCadence: boolean): HTMLElement {
  const scene = getSceneById(sceneId);
  const ul = el("ul", { class: "move-list", "aria-label": "Recorded moves" });
  if (moves.length === 0) {
    ul.appendChild(el("li", { class: "move-item" }, "No moves recorded yet."));
    return ul;
  }
  moves.forEach((m, idx) => {
    const nodeName = scene.nodes[m.node]?.name ?? `Node ${m.node + 1}`;
    const verbName = VERB_LABELS[m.verb]?.name ?? "Tap";
    const sectorName = SECTOR_LABELS[m.sector] ?? "North · Low";
    const harmonicName = HARMONIC_LABELS[m.harmonic]?.name ?? "Pure";
    const cadenceSuffix =
      useCadence && idx > 0 ? ` · ${CADENCE_LABELS[m.cadence] ?? "Steady"}` : "";
    ul.appendChild(
      el(
        "li",
        { class: "move-item tabular" },
        el("strong", undefined, `#${idx + 1} ${nodeName}`),
        el("span", undefined, `${verbName} · ${sectorName} · ${harmonicName}${cadenceSuffix}`),
      ),
    );
  });
  return ul;
}

export function renderLockoutBanner(lockout: LockoutStateInfo | null): HTMLElement | null {
  if (!lockout) {
    return null;
  }
  if (lockout.isLocked) {
    const resetText = lockout.autoResetAtMs
      ? ` Auto-reset after quiet window at ${new Date(lockout.autoResetAtMs).toLocaleTimeString()}.`
      : "";
    return el(
      "div",
      { class: "banner tabular", "data-kind": "error", role: "alert" },
      `Exponential backoff active: ${formatDurationMs(lockout.remainingMs)} remaining after ${lockout.failedAttempts} failed attempt(s).${resetText}`,
    );
  }
  if (lockout.autoResetApplied) {
    return el(
      "div",
      { class: "banner", "data-kind": "ok", role: "status" },
      "Quiet window elapsed: lockout counter auto-reset to 0.",
    );
  }
  if (lockout.failedAttempts > 0) {
    return el(
      "div",
      { class: "banner tabular", "data-kind": "warn", role: "status" },
      `${lockout.failedAttempts} failed attempt(s) recorded. Next failure lockout: ${formatDurationMs(lockout.nextFailureDelayMs)}.`,
    );
  }
  return null;
}

/**
 * Time model from docs/mathematical-proof.md section 5 (a Fitts's law estimate, not a
 * measurement): each pointing step takes 0.45 to 0.85 s for a practiced user. A v1 move is one
 * step plus about 3 camera turns per 8 moves at 0.25 to 0.40 s each; a v2 palace move is two
 * steps (thing, then station) with action, glow and view carried over.
 */
export const POINTING_STEP_S = [0.45, 0.85] as const;
export const CAMERA_TURN_S = [0.25, 0.4] as const;
export const SIGN_IN_LIMIT_S = 10;

export function estimatePlaySeconds(moveCount: number, protocol: ProtocolVersion): { low: number; high: number } {
  const steps = moveCount * (protocol === 2 ? 2 : 1);
  const turns = protocol === 2 ? 0 : Math.round((moveCount * 3) / 8);
  return {
    low: steps * POINTING_STEP_S[0] + turns * CAMERA_TURN_S[0],
    high: steps * POINTING_STEP_S[1] + turns * CAMERA_TURN_S[1],
  };
}

export function renderMathLab(
  wasm: PazzleWasmEngine,
  policies: readonly LockoutPolicyInfo[],
  moveCount: number,
  useCadence: boolean,
  selectedPolicyId: string,
  onParamsChange: (nextMoves: number, nextCadence: boolean, nextPolicyId: string, nextProtocol: ProtocolVersion) => void,
  protocol: ProtocolVersion = 2,
): HTMLElement {
  const card = el("section", { class: "card", "aria-label": "Security mathematics lab" });
  card.appendChild(el("h2", { class: "card-title" }, "Math & Lockout Lab"));
  card.appendChild(
    el(
      "p",
      { class: "card-subtitle" },
      "Every number on this page is computed live in your browser.",
    ),
  );

  const protoRow = el("div", { class: "control-row", role: "group", "aria-label": "Key type" });
  protoRow.appendChild(el("span", { class: "control-label" }, "Key type"));
  for (const opt of [
    { id: 2 as const, label: "Memory palaces (v2)" },
    { id: 1 as const, label: "Shape worlds (v1)" },
  ]) {
    const chip = el("button", { type: "button", class: "chip-btn", "aria-pressed": opt.id === protocol ? "true" : "false" }, opt.label);
    chip.addEventListener("click", () => onParamsChange(moveCount, useCadence, selectedPolicyId, opt.id));
    protoRow.appendChild(chip);
  }
  card.appendChild(protoRow);

  const policy = policies.find((p) => p.id === selectedPolicyId) ?? policies[0]!;
  const combBits = wasm.combinatorialBits(moveCount, useCadence, protocol);
  const spaceLog10 = combBits * Math.log10(2);
  const ascii95 = combBits / Math.log2(95);
  const alnum62 = combBits / Math.log2(62);
  const pin10 = combBits / Math.log2(10);
  const playTime = estimatePlaySeconds(moveCount, protocol);
  const max100y = wasm.maxAttemptsInSeconds(policy, 100 * 31_557_600);
  const breach100y = max100y / Math.pow(2, combBits);

  const controls = el("div", { class: "form-grid" });
  const moveSlider = el("input", {
    id: "lab-moves",
    type: "range",
    min: "6",
    max: "16",
    value: String(moveCount),
  });
  moveSlider.addEventListener("input", () => {
    onParamsChange(Number(moveSlider.value), useCadence, selectedPolicyId, protocol);
  });
  controls.appendChild(
    el(
      "div",
      { class: "field" },
      el(
        "label",
        { for: "lab-moves" },
        `Journey length: ${moveCount} moves (about ${playTime.low.toFixed(1)} to ${playTime.high.toFixed(1)} s for a practiced user)`,
      ),
      moveSlider,
    ),
  );
  if (playTime.high > SIGN_IN_LIMIT_S) {
    controls.appendChild(
      el(
        "div",
        { class: "banner", "data-kind": "warn", "data-role": "time-warning" },
        `Longer journeys may not fit in ${SIGN_IN_LIMIT_S} seconds; practice until you can.`,
      ),
    );
  }

  const cadenceBox = el("input", { id: "lab-cadence", type: "checkbox", checked: useCadence });
  cadenceBox.addEventListener("change", () => {
    onParamsChange(moveCount, cadenceBox.checked, selectedPolicyId, protocol);
  });
  controls.appendChild(
    el(
      "label",
      { class: "checkbox-row", for: "lab-cadence" },
      cadenceBox,
      "Include rhythm between moves (brisk, steady or measured)",
    ),
  );

  const policySelect = el("select", { id: "lab-policy" });
  for (const p of policies) {
    const opt = el("option", { value: p.id, selected: p.id === policy.id }, `${p.label} (${p.minEffectiveBits}-bit min)`);
    policySelect.appendChild(opt);
  }
  policySelect.addEventListener("change", () => {
    onParamsChange(moveCount, useCadence, policySelect.value, protocol);
  });
  controls.appendChild(
    el("div", { class: "field" }, el("label", { for: "lab-policy" }, "Lockout policy"), policySelect),
  );
  card.appendChild(controls);

  card.appendChild(
    el(
      "div",
      { class: "metrics-grid" },
      el(
        "div",
        { class: "metric-box" },
        el("span", { class: "metric-label" }, "Total search space"),
        el("span", { class: "metric-value tabular" }, `${combBits.toFixed(2)} bits (${formatScientificLog10(spaceLog10)})`),
      ),
      el(
        "div",
        { class: "metric-box" },
        el("span", { class: "metric-label" }, "Equivalent random password"),
        el("span", { class: "metric-value tabular" }, `${ascii95.toFixed(1)} keyboard / ${alnum62.toFixed(1)} letters and digits / ${pin10.toFixed(0)} PIN`),
      ),
      el(
        "div",
        { class: "metric-box" },
        el("span", { class: "metric-label" }, "Most online guesses in 100 years"),
        el("span", { class: "metric-value tabular" }, `${max100y.toLocaleString()} max attempts`),
      ),
      el(
        "div",
        { class: "metric-box" },
        el("span", { class: "metric-label" }, "100-year online guess probability (if every choice were random)"),
        el(
          "span",
          {
            class: "metric-value tabular",
            "data-polarity": breach100y < 1e-12 ? "ok" : "warn",
          },
          breach100y.toExponential(2),
        ),
      ),
    ),
  );

  // Live SVG exponential backoff chart (failures 1..12)
  const svg = svgEl("svg", {
    viewBox: "0 0 560 170",
    role: "img",
    "aria-label": "Exponential backoff lockout curve from failure 1 to 12",
    width: "100%",
    height: "170",
  });
  svg.appendChild(svgEl("title", undefined, "Exponential Backoff Delay Schedule (Log Scale)"));

  const maxLog = Math.log10(Math.max(1000, policy.maxDelayMs));
  for (let f = 1; f <= 12; f += 1) {
    const delayMs = wasm.lockoutDelayMs(policy, f);
    const ratio = delayMs <= 0 ? 0.04 : Math.min(1, Math.log10(Math.max(10, delayMs)) / maxLog);
    const barHeight = Math.max(6, Math.round(ratio * 110));
    const x = 18 + (f - 1) * 44;
    const y = 136 - barHeight;
    svg.appendChild(
      svgEl("rect", {
        x: String(x),
        y: String(y),
        width: "30",
        height: String(barHeight),
        rx: "5",
        fill: delayMs === 0 ? "var(--status-ok)" : delayMs >= policy.maxDelayMs ? "var(--status-error)" : "var(--accent)",
      }),
    );
    svg.appendChild(
      svgEl(
        "text",
        { x: String(x + 15), y: "154", "text-anchor": "middle", "font-size": "11", fill: "currentColor" },
        `#${f}`,
      ),
    );
    svg.appendChild(
      svgEl(
        "text",
        { x: String(x + 15), y: String(y - 5), "text-anchor": "middle", "font-size": "9", fill: "currentColor" },
        delayMs === 0 ? "0s" : formatDurationMs(delayMs),
      ),
    );
  }
  card.appendChild(el("div", { class: "card" }, el("h3", { class: "card-title" }, "Lockout backoff curve (failures 1 to 12)"), svg));
  card.appendChild(renderProtocolTable(wasm, useCadence));
  if (wasm.supportsGenerator()) {
    card.appendChild(renderCollisionBoundsCard(wasm));
  }
  return card;
}

/** States per move and search space per move count for both key types, from live WASM calls. */
export function renderProtocolTable(wasm: PazzleWasmEngine, useCadence: boolean): HTMLElement {
  const v1States = wasm.statesPerMove(1);
  const v2States = wasm.statesPerMove(2);
  const wrap = el("div", { class: "card" });
  wrap.appendChild(el("h3", { class: "card-title" }, "Shape worlds (v1) and memory palaces (v2) side by side"));
  wrap.appendChild(
    el(
      "p",
      { class: "card-subtitle tabular" },
      `Choices per move: v1 ${v1States.toLocaleString()} (${Math.log2(v1States).toFixed(2)} bits), v2 ${v2States.toLocaleString()} (${Math.log2(v2States).toFixed(2)} bits)${useCadence ? ", each times 3 with rhythm" : ""}.`,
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
        el("th", { scope: "col" }, "Moves"),
        el("th", { scope: "col" }, "v1 bits"),
        el("th", { scope: "col" }, "v2 bits"),
        el("th", { scope: "col" }, "v2 as keyboard characters"),
        el("th", { scope: "col" }, "v2 as PIN digits"),
      ),
    ),
  );
  const body = el("tbody");
  for (let k = 6; k <= 16; k += 1) {
    const b1 = wasm.combinatorialBits(k, useCadence, 1);
    const b2 = wasm.combinatorialBits(k, useCadence, 2);
    body.appendChild(
      el(
        "tr",
        undefined,
        el("td", { class: "tabular" }, String(k)),
        el("td", { class: "tabular" }, b1.toFixed(1)),
        el("td", { class: "tabular" }, b2.toFixed(1)),
        el("td", { class: "tabular" }, (b2 / Math.log2(95)).toFixed(1)),
        el("td", { class: "tabular" }, (b2 / Math.log2(10)).toFixed(0)),
      ),
    );
  }
  table.appendChild(body);
  wrap.appendChild(el("div", { class: "table-scroll" }, table));
  return wrap;
}

export function renderVaultPanel(
  account: PublicAccountInfo | null,
  auditEvents: readonly AuditEventInfo[],
  policies: readonly LockoutPolicyInfo[],
  handlers: {
    onPolicyChange: (profile: LockoutPolicyInfo["id"]) => void;
    onLogout: () => void;
    onDeleteRequest: () => void;
  },
): HTMLElement {
  const card = el("section", { class: "card", "aria-label": "Account vault" });
  if (!account) {
    card.appendChild(
      el(
        "div",
        { class: "mascot-card" },
        el("img", { src: "./mascot-prism.svg", alt: "Paz the prism guardian mascot" }),
        el(
          "div",
          undefined,
          el("strong", undefined, "No active session"),
          el("p", { class: "card-subtitle" }, "Enroll a new account or sign in with your 3D sequence to view your vault and audit log."),
        ),
      ),
    );
    return card;
  }

  const place = account.protocol === 2 ? `Palace: ${getPalaceById(account.sceneId).title}` : `Shape world: ${getSceneById(account.sceneId).title}`;
  card.appendChild(
    el(
      "div",
      { class: "mascot-card" },
      el("img", { src: "./avatars/sticker-verified.svg", alt: "Verified session badge" }),
      el(
        "div",
        undefined,
        el("strong", undefined, `${account.displayName} (${account.usernameMasked})`),
        el(
          "p",
          { class: "card-subtitle" },
          `Organization: ${account.tenantId} · ${place} · ${account.moveCount} moves (${account.effectiveBits.toFixed(1)} effective bits)`,
        ),
      ),
    ),
  );

  const policySelect = el("select", { id: "vault-policy" });
  for (const p of policies) {
    policySelect.appendChild(el("option", { value: p.id, selected: p.id === account.lockoutProfile }, p.label));
  }
  policySelect.addEventListener("change", () => {
    handlers.onPolicyChange(policySelect.value as LockoutPolicyInfo["id"]);
  });

  card.appendChild(
    el(
      "div",
      { class: "field" },
      el("label", { for: "vault-policy" }, "Active exponential lockout policy"),
      policySelect,
    ),
  );

  const actions = el("div", { class: "control-row" });
  const logoutBtn = el("button", { type: "button", class: "btn" }, "Sign out");
  logoutBtn.addEventListener("click", handlers.onLogout);
  const deleteBtn = el("button", { type: "button", class: "btn btn-danger" }, "Delete account");
  deleteBtn.addEventListener("click", handlers.onDeleteRequest);
  actions.appendChild(logoutBtn);
  actions.appendChild(deleteBtn);
  card.appendChild(actions);

  // Real SQLite audit table
  const table = el("table", { class: "audit-table" });
  table.appendChild(
    el(
      "thead",
      undefined,
      el("tr", undefined, el("th", undefined, "Event"), el("th", undefined, "Details"), el("th", undefined, "Timestamp")),
    ),
  );
  const tbody = el("tbody");
  if (auditEvents.length === 0) {
    tbody.appendChild(el("tr", undefined, el("td", { colspan: "3" }, "No audit events recorded yet.")));
  } else {
    for (const ev of auditEvents) {
      tbody.appendChild(
        el(
          "tr",
          undefined,
          el("td", { class: "mono" }, ev.eventType),
          el("td", { class: "mono" }, ev.detailJson),
          el("td", { class: "tabular" }, new Date(ev.createdAtMs).toLocaleTimeString()),
        ),
      );
    }
  }
  table.appendChild(tbody);
  card.appendChild(el("h3", { class: "card-title" }, "Persisted Audit Log"));
  card.appendChild(table);
  return card;
}

export function renderSceneStrip(
  selectedSceneId: number,
  onSelect: (sceneId: number) => void,
): HTMLElement {
  const strip = el("div", { class: "scene-strip", role: "group", "aria-label": "Choose 3D scene" });
  for (const sc of SCENE_CATALOG) {
    const btn = el(
      "button",
      {
        type: "button",
        class: "scene-pill",
        "aria-pressed": sc.id === selectedSceneId ? "true" : "false",
      },
      el("span", { class: "scene-pill-name" }, sc.title),
      el("span", { class: "scene-pill-desc" }, sc.subtitle),
    );
    btn.addEventListener("click", () => onSelect(sc.id));
    strip.appendChild(btn);
  }
  return strip;
}
