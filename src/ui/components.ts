import {
  CADENCE_LABELS,
  HARMONIC_LABELS,
  ROOMS, PLACES,
  SECTOR_LABELS,
  VERB_LABELS,
  getSceneById,
} from "../scenes/catalog.ts";
import type {
  AuditEventInfo,
  LockoutPolicyInfo,
  LockoutStateInfo,
  PublicAccountInfo,
} from "../types.ts";
import type { MoveTuple, PazzleWasmEngine } from "../wasm/loader.ts";
import { el, formatDurationMs, formatScientificLog10, svgEl } from "./dom.ts";

export function renderMoveList(sceneId: number, moves: readonly MoveTuple[], useCadence: boolean): HTMLElement {
  const scene = getSceneById(sceneId);
  const ul = el("ul", { class: "move-list", "aria-label": "Recorded moves" });
  if (moves.length === 0) {
    ul.appendChild(el("li", { class: "move-item" }, "No moves recorded yet."));
    return ul;
  }
  // Pair neighboring loci into short scenes. Never use this during verification.
  const images = ['taps', 'knocks twice on', 'hugs', 'spins right around', 'spins left around', 'sings to'];
  const lights = ['blue', 'violet', 'amber', 'green'];
  moves.forEach((m, idx) => {
    const nodeName = scene.nodes[m.node]?.name ?? `Node ${m.node + 1}`;
    if (idx % 2 === 0 && idx + 1 < moves.length) {
      const next = moves[idx + 1]!;
      const partner = scene.nodes[next.node]?.name ?? 'the next figure';
      ul.append(el('li', {class:'pair'}, `Picture ${nodeName} in ${lights[m.harmonic]} light. It ${images[next.verb] ?? 'visits'} ${partner}.`));
    }
    const verbName = VERB_LABELS[m.verb]?.name ?? "Tap";
    const sectorName = SECTOR_LABELS[m.sector] ?? "North · Low";
    const harmonicName = HARMONIC_LABELS[m.harmonic]?.name ?? "Pure";
    const cadenceSuffix =
      useCadence && idx > 0 ? ` · ${CADENCE_LABELS[m.cadence] ?? "Steady"}` : "";
    ul.appendChild(
      el(
        "li",
        { class: "move-item tabular" },
        el('img',{src:`/palace/portraits/${m.node}.webp`,alt:''}),
        el("strong", undefined, `${idx + 1}. ${ROOMS[Math.floor(m.node / 6)]} · ${PLACES[m.node % 6]} · ${nodeName}`),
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

export function renderMathLab(
  wasm: PazzleWasmEngine,
  policies: readonly LockoutPolicyInfo[],
  moveCount: number,
  useCadence: boolean,
  selectedPolicyId: string,
  onParamsChange: (nextMoves: number, nextCadence: boolean, nextPolicyId: string) => void,
): HTMLElement {
  const card = el("section", { class: "card", "aria-label": "Security mathematics lab" });
  card.appendChild(el("h2", { class: "card-title" }, "Combinatorial model and retry delays"));
  card.appendChild(
    el(
      "p",
      { class: "card-subtitle" },
      "These are theoretical counts assuming independent choices. Human recall, timing limits and repeated patterns can reduce the possibilities. The retry simulation is illustrative, not a security guarantee.",
    ),
  );

  const policy = policies.find((p) => p.id === selectedPolicyId) ?? policies[0]!;
  const combBits = wasm.combinatorialBits(moveCount, useCadence);
  const spaceLog10 = combBits * Math.log10(2);
  const ascii95 = combBits / Math.log2(95);
  const alnum62 = combBits / Math.log2(62);
  const pin10 = combBits / Math.log2(10);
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
    onParamsChange(Number(moveSlider.value), useCadence, selectedPolicyId);
  });
  controls.appendChild(
    el(
      "div",
      { class: "field" },
      el("label", { for: "lab-moves" }, `Sequence length: ${moveCount} moves`),
      moveSlider,
    ),
  );

  const cadenceBox = el("input", { id: "lab-cadence", type: "checkbox", checked: useCadence });
  cadenceBox.addEventListener("change", () => {
    onParamsChange(moveCount, cadenceBox.checked, selectedPolicyId);
  });
  controls.appendChild(
    el(
      "label",
      { class: "checkbox-row", for: "lab-cadence" },
      cadenceBox,
      "Include 3-tier inter-move cadence timing (+1.585 bits per transition)",
    ),
  );

  const policySelect = el("select", { id: "lab-policy" });
  for (const p of policies) {
    const opt = el("option", { value: p.id, selected: p.id === policy.id }, `${p.label} (${p.minEffectiveBits}-bit min)`);
    policySelect.appendChild(opt);
  }
  policySelect.addEventListener("change", () => {
    onParamsChange(moveCount, useCadence, policySelect.value);
  });
  controls.appendChild(
    el("div", { class: "field" }, el("label", { for: "lab-policy" }, "Exponential lockout policy"), policySelect),
  );
  card.appendChild(controls);

  card.appendChild(
    el(
      "div",
      { class: "metrics-grid" },
      el(
        "div",
        { class: "metric-box" },
        el("span", { class: "metric-label" }, "Unrestricted combinations"),
        el("span", { class: "metric-value tabular" }, `${combBits.toFixed(2)} bits (${formatScientificLog10(spaceLog10)})`),
      ),
      el(
        "div",
        { class: "metric-box" },
        el("span", { class: "metric-label" }, "Same size of alphabet space"),
        el("span", { class: "metric-value tabular" }, `${ascii95.toFixed(1)} ASCII / ${alnum62.toFixed(1)} Alnum / ${pin10.toFixed(0)} PIN`),
      ),
      el(
        "div",
        { class: "metric-box" },
        el("span", { class: "metric-label" }, "100-year retry simulation"),
        el("span", { class: "metric-value tabular" }, `${max100y.toLocaleString()} simulated attempts`),
      ),
      el(
        "div",
        { class: "metric-box" },
        el("span", { class: "metric-label" }, "Uniform model only: attempts / space"),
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
  return card;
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
        el("img", { src: "/mascot-prism.svg", alt: "Paz the prism guardian mascot" }),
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

  const scene = getSceneById(account.sceneId);
  card.appendChild(
    el(
      "div",
      { class: "mascot-card" },
      el("img", { src: "/avatars/sticker-verified.svg", alt: "Verified session badge" }),
      el(
        "div",
        undefined,
        el("strong", undefined, `${account.displayName} (${account.usernameMasked})`),
        el(
          "p",
          { class: "card-subtitle" },
          `Organization: ${account.tenantId} · Enrolled world: ${scene.title} · ${account.moveCount} moves · ${account.effectiveBits.toFixed(1)} policy points`,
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

