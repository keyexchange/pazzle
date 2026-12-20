import { CADENCE_LABELS } from "../scenes/catalog.ts";
import {
  ACTION_LABELS,
  LEVEL_LABELS,
  PALACES,
  TINT_LABELS,
  VIEW_LABELS,
  getPalaceById,
  zoneOf,
} from "../scenes/palaces.ts";
import type { PalaceMove, WasmEntropyEvaluation } from "../wasm/loader.ts";
import { strengthPolarity } from "./components.ts";
import { el, formatScientificLog10 } from "./dom.ts";

export type FlowStep = "study" | "practice" | "enroll";

/** Ten palace buttons. */
export function renderPalaceStrip(selectedId: number, onSelect: (id: number) => void, disabled = false): HTMLElement {
  const strip = el("div", { class: "scene-strip palace-strip", role: "group", "aria-label": "Choose a memory palace" });
  for (const p of PALACES) {
    const btn = el(
      "button",
      {
        type: "button",
        class: "scene-pill",
        "aria-pressed": p.id === selectedId ? "true" : "false",
        "data-palace": String(p.id),
        disabled,
      },
      el("span", { class: "scene-pill-name" }, p.title),
      el("span", { class: "scene-pill-desc" }, p.subtitle),
    );
    btn.addEventListener("click", () => onSelect(p.id));
    strip.appendChild(btn);
  }
  return strip;
}

/** Scroll a horizontal strip so its pressed button sits in the middle (phones). */
export function centerSelected(strip: HTMLElement | null): void {
  const btn = strip?.querySelector<HTMLElement>("[aria-pressed='true']");
  if (strip && btn) {
    strip.scrollLeft = Math.max(0, btn.offsetLeft - strip.offsetLeft - (strip.clientWidth - btn.offsetWidth) / 2);
  }
}

/**
 * A list of every station that places the held thing with the current action, glow and view.
 * Works without pointing at the 3D scene: keyboard, screen reader and small screens.
 */
export function renderStationPicker(palaceId: number, onPlace: (station: number) => void): HTMLElement {
  const palace = getPalaceById(palaceId);
  const select = el("select", { id: "station-select", "data-role": "station-select" });
  for (const s of palace.stations) {
    select.appendChild(el("option", { value: String(s.index) }, `${s.index + 1}. ${s.name} (${zoneOf(palace, s)}, ${LEVEL_LABELS[s.level].toLowerCase()})`));
  }
  const place = el("button", { type: "button", class: "btn", "data-role": "station-place" }, "Place");
  place.addEventListener("click", () => onPlace(Number(select.value)));
  return el(
    "div",
    { class: "control-row station-picker" },
    el("label", { class: "control-label", for: "station-select" }, "Place at station"),
    select,
    place,
  );
}

/** Study, practice, enroll. */
export function renderStepBar(step: FlowStep, canPractice: boolean, practicePassed: boolean, onStep: (s: FlowStep) => void): HTMLElement {
  const steps: Array<{ id: FlowStep; label: string; hint: string; enabled: boolean }> = [
    { id: "study", label: "1. Study", hint: "Build the journey at your own pace", enabled: true },
    { id: "practice", label: "2. Practice", hint: "Things hidden, 10 seconds", enabled: canPractice },
    { id: "enroll", label: "3. Enroll", hint: "Save it to your account", enabled: practicePassed },
  ];
  const nav = el("ol", { class: "step-bar", "aria-label": "Enrollment steps" });
  for (const s of steps) {
    const btn = el(
      "button",
      {
        type: "button",
        class: "step-btn",
        "aria-current": s.id === step ? "step" : undefined,
        disabled: !s.enabled,
        "data-step": s.id,
      },
      el("span", { class: "step-label" }, s.label),
      el("span", { class: "step-hint" }, s.hint),
    );
    btn.addEventListener("click", () => onStep(s.id));
    nav.appendChild(el("li", undefined, btn));
  }
  return nav;
}

/** The tray of 24 things. Each button can be clicked (select) or dragged onto a station. */
export function renderThingTray(
  palaceId: number,
  selected: number,
  handlers: {
    onSelect: (thing: number) => void;
    onDragStart: (thing: number, e: PointerEvent, button: HTMLButtonElement) => void;
  },
  hidden = false,
  thumbs: readonly string[] = [],
): HTMLElement {
  const palace = getPalaceById(palaceId);
  const wrap = el("div", { class: "tray-wrap" });
  wrap.appendChild(
    el("div", { class: "tray-head" }, el("span", { class: "control-label" }, "Things"), el("span", { class: "tray-hint" }, hidden ? "Your things stay hidden here. Pick them from memory." : "Pick one, then tap a numbered station. Or drag it there.")),
  );
  const tray = el("div", { class: "thing-tray", role: "listbox", "aria-label": `Things in the ${palace.title}`, "data-role": "tray" });
  for (const t of palace.things) {
    const swatch = thingIcon(t.color, t.kind, thumbs[t.index]);
    const btn = el(
      "button",
      {
        type: "button",
        class: "thing-btn",
        role: "option",
        "aria-selected": t.index === selected ? "true" : "false",
        "data-thing": String(t.index),
        title: t.kind === "character" ? `${t.name} (character)` : t.name,
      },
      swatch,
      el("span", { class: "thing-name" }, t.name),
    );
    btn.addEventListener("click", () => handlers.onSelect(t.index));
    btn.addEventListener("pointerdown", (e) => handlers.onDragStart(t.index, e, btn));
    tray.appendChild(btn);
  }
  wrap.appendChild(tray);
  return wrap;
}

/** Small portrait of a thing when available, otherwise a colour swatch. */
export function thingIcon(color: string, kind: string, thumb?: string): HTMLElement {
  if (thumb) {
    const img = el("img", { class: "thing-thumb", src: thumb, alt: "", width: "40", height: "40", "data-kind": kind });
    img.style.borderColor = color;
    return img;
  }
  const swatch = el("span", { class: "thing-swatch", "aria-hidden": "true", "data-kind": kind });
  swatch.style.backgroundColor = color;
  return swatch;
}

/** Swap swatches for portraits once they have been painted. */
export function applyThumbnails(tray: HTMLElement | null, palaceId: number, thumbs: readonly string[]): number {
  if (!tray) {
    return 0;
  }
  const palace = getPalaceById(palaceId);
  let swapped = 0;
  for (const btn of Array.from(tray.querySelectorAll<HTMLElement>("[data-thing]"))) {
    const t = palace.things[Number(btn.getAttribute("data-thing"))]!;
    const url = thumbs[t.index];
    const old = btn.querySelector(".thing-swatch, .thing-thumb");
    if (url && old) {
      old.replaceWith(thingIcon(t.color, t.kind, url));
      swapped += 1;
    }
  }
  return swapped;
}

/** A row of sticky selector chips. */
export function renderChipRow(
  label: string,
  items: ReadonlyArray<{ id: number; name: string; key: string; color?: string; hint?: string }>,
  selected: number,
  onPick: (id: number) => void,
  role: string,
): HTMLElement {
  const row = el("div", { class: "control-row", role: "group", "aria-label": label, "data-role": role });
  row.appendChild(el("span", { class: "control-label" }, label));
  for (const it of items) {
    const chip = el(
      "button",
      { type: "button", class: "chip-btn", "aria-pressed": it.id === selected ? "true" : "false", title: it.hint, "data-id": String(it.id) },
    );
    if (it.color) {
      const dot = el("span", { class: "chip-dot", "aria-hidden": "true" });
      dot.style.backgroundColor = it.color;
      chip.appendChild(dot);
    }
    chip.appendChild(el("span", undefined, it.name));
    chip.appendChild(el("kbd", { class: "chip-key" }, it.key));
    chip.addEventListener("click", () => onPick(it.id));
    row.appendChild(chip);
  }
  return row;
}

export function setPressed(row: HTMLElement | null, selected: number): void {
  if (!row) {
    return;
  }
  for (const btn of Array.from(row.querySelectorAll<HTMLElement>("[data-id]"))) {
    btn.setAttribute("aria-pressed", btn.getAttribute("data-id") === String(selected) ? "true" : "false");
  }
}

export function setTraySelection(tray: HTMLElement | null, selected: number): void {
  if (!tray) {
    return;
  }
  for (const btn of Array.from(tray.querySelectorAll<HTMLElement>("[data-thing]"))) {
    btn.setAttribute("aria-selected", btn.getAttribute("data-thing") === String(selected) ? "true" : "false");
  }
}

export function actionChips(selected: number, onPick: (id: number) => void): HTMLElement {
  return renderChipRow("Action", ACTION_LABELS, selected, onPick, "actions");
}

export function tintChips(selected: number, onPick: (id: number) => void): HTMLElement {
  return renderChipRow("Glow", TINT_LABELS, selected, onPick, "tints");
}

/** One line per move: station, thing, action, view, glow and (optionally) rhythm. */
export function renderPalaceMoveList(palaceId: number, moves: readonly PalaceMove[], useCadence: boolean, blind = false): HTMLElement {
  const palace = getPalaceById(palaceId);
  const ol = el("ol", { class: "move-list", "aria-label": "Journey so far" });
  if (moves.length === 0) {
    ol.appendChild(el("li", { class: "move-item" }, blind ? "Nothing placed yet. Walk the route from memory." : "No moves yet. Pick a thing and tap a station."));
    return ol;
  }
  moves.forEach((m, i) => {
    if (blind) {
      ol.appendChild(el("li", { class: "move-item tabular" }, el("strong", undefined, `Move ${i + 1}`), el("span", undefined, "Placed")));
      return;
    }
    const station = palace.stations[m.locus];
    const thing = palace.things[m.item];
    const rhythm = useCadence && i > 0 ? ` · ${CADENCE_LABELS[m.cadence] ?? CADENCE_LABELS[1]}` : "";
    ol.appendChild(
      el(
        "li",
        { class: "move-item tabular" },
        el("strong", undefined, `${i + 1}. ${thing?.name ?? "Thing"} at ${station ? `${station.index + 1} ${station.name}` : "a station"}`),
        el(
          "span",
          undefined,
          `${ACTION_LABELS[m.action]?.name ?? "Stand"} · ${TINT_LABELS[m.tint]?.name ?? "Gold"} glow · ${VIEW_LABELS[m.view] ?? VIEW_LABELS[0]}${rhythm}`,
        ),
      ),
    );
  });
  return ol;
}

/** Live strength numbers for a palace journey, straight from the WASM evaluation. */
export function renderPalaceEntropy(evaluation: WasmEntropyEvaluation | null, minRequiredBits: number, moveCount: number): HTMLElement {
  const wrap = el("div", { class: "entropy-panel" });
  if (!evaluation) {
    wrap.appendChild(
      el(
        "p",
        { class: "card-subtitle" },
        moveCount === 0
          ? "Place at least 6 things to see live strength numbers."
          : `${moveCount} of 6 moves so far. Add ${6 - moveCount} more to see the numbers.`,
      ),
    );
    return wrap;
  }
  const polarity = evaluation.effectiveMinBits >= minRequiredBits ? strengthPolarity(evaluation.strengthTier) : "error";
  const metric = (label: string, value: string, pol?: string): HTMLElement =>
    el("div", { class: "metric-box" }, el("span", { class: "metric-label" }, label), el("span", { class: "metric-value tabular", "data-polarity": pol }, value));
  wrap.appendChild(
    el(
      "div",
      { class: "metrics-grid" },
      metric("Effective strength", `${evaluation.effectiveMinBits.toFixed(1)} bits (${evaluation.strengthTier})`, polarity),
      metric("Combinatorial ceiling", `${evaluation.combinatorialBits.toFixed(1)} bits (${formatScientificLog10(evaluation.spaceLog10)})`),
      metric("Same as a random password of", `${evaluation.equivAscii95Len.toFixed(1)} keyboard characters`),
      metric("Or a PIN of", `${evaluation.equivPin10Len.toFixed(0)} digits`),
      metric("Online guessing, 100 years", evaluation.onlineBreachProb100y.toExponential(2), evaluation.onlineBreachProb100y < 1e-12 ? "ok" : "warn"),
      metric("Offline cracking", `about 10^${evaluation.offlineCrackYearsLog10.toFixed(0)} years`, evaluation.offlineCrackYearsLog10 >= 6 ? "ok" : "warn"),
    ),
  );
  wrap.appendChild(
    el(
      "p",
      { class: "unique-line tabular" },
      `Different stations ${evaluation.uniqueNodes} · things ${evaluation.uniqueItems} · actions ${evaluation.uniqueVerbs} · views ${evaluation.uniqueSectors} · glows ${evaluation.uniqueHarmonics}`,
    ),
  );
  const tips: string[] = [];
  if (evaluation.uniqueSectors < 2) tips.push("Turn the camera between some moves.");
  if (evaluation.uniqueVerbs < 2) tips.push("Mix in another action.");
  if (evaluation.uniqueHarmonics < 2) tips.push("Switch the glow colour once or twice.");
  if (evaluation.effectiveMinBits < minRequiredBits) {
    wrap.appendChild(
      el(
        "div",
        { class: "banner", "data-kind": "error" },
        `Below the ${minRequiredBits}-bit minimum for this policy (${evaluation.effectiveMinBits.toFixed(1)} bits). ${tips.length > 0 ? tips.join(" ") : "Add more moves."}`,
      ),
    );
  } else if (tips.length > 0) {
    wrap.appendChild(el("div", { class: "banner", "data-kind": "warn" }, tips.join(" ")));
  } else {
    wrap.appendChild(el("div", { class: "banner", "data-kind": "ok" }, `Meets the ${minRequiredBits}-bit minimum for this policy.`));
  }
  return wrap;
}

/** Name, level and zone of a station, for the HUD. */
export function describeStation(palaceId: number, index: number | null): string {
  if (index === null) {
    return "Point at a numbered station";
  }
  const palace = getPalaceById(palaceId);
  const s = palace.stations[index];
  if (!s) {
    return "Point at a numbered station";
  }
  return `${s.index + 1}. ${s.name} · ${zoneOf(palace, s)} · ${LEVEL_LABELS[s.level]}`;
}
