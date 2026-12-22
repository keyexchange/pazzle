import { STRENGTH_TARGETS, type JourneyStrength, type PlaceMode, type RandomJourney, describeRandomMove, movesForTarget, storyForMove } from "../core/randomJourney.ts";
import { getPalaceById } from "../scenes/palaces.ts";
import { el } from "./dom.ts";

/** Where the generator stands for the signed-in user. "unavailable" covers signed out and not set up. */
export type RandomGeneratorState = "unavailable" | "pending" | "active";

export interface RandomJourneyCardState {
  variant: "generate" | "study";
  targetBits: number;
  placeMode: PlaceMode;
  perMoveBits: number;
  currentPalaceTitle: string;
  journey: RandomJourney | null;
  strength: JourneyStrength | null;
  /** The live strength meter's bias-adjusted estimate for this journey. */
  estimatorBits: number | null;
  generatorState: RandomGeneratorState;
  /** True when the journey is already in the scene's recorder (study variant wording). */
  loaded: boolean;
  busy: boolean;
  notice: { kind: "info" | "ok" | "warn" | "error"; text: string } | null;
}

export interface RandomJourneyCardHandlers {
  onTargetChange(bits: number): void;
  onPlaceModeChange(mode: PlaceMode): void;
  onRoll(): void;
  onShowWalk(): void;
  onUseAndGenerate(): void;
  onCopy(): void;
  onSave(): void;
  onDiscard(): void;
}

function button(label: string, role: string, onClick: () => void, opts: { primary?: boolean; disabled?: boolean } = {}): HTMLButtonElement {
  const btn = el("button", { type: "button", class: opts.primary ? "btn btn-primary" : "btn", disabled: opts.disabled, "data-role": role }, label);
  btn.addEventListener("click", onClick);
  return btn;
}

function strengthControls(state: RandomJourneyCardState, handlers: RandomJourneyCardHandlers): HTMLElement {
  const grid = el("div", { class: "form-grid" });
  const select = el("select", { id: "rj-target" });
  for (const bits of STRENGTH_TARGETS) {
    const moves = movesForTarget(bits, state.perMoveBits);
    select.appendChild(el("option", { value: String(bits), selected: bits === state.targetBits }, `${bits} bits (${moves} moves)`));
  }
  select.addEventListener("change", () => handlers.onTargetChange(Number(select.value)));
  select.value = String(state.targetBits);
  grid.appendChild(
    el(
      "div",
      { class: "field" },
      el("label", { for: "rj-target" }, "Target strength"),
      select,
      el("span", { class: "field-hint" }, "Pazzle adds moves until the target is reached, from 6 up to 16 moves."),
    ),
  );
  const modeRow = el("div", { class: "control-row", role: "group", "aria-label": "Place" });
  for (const mode of [
    { id: "random" as const, label: "Random place" },
    { id: "keep" as const, label: `Keep ${state.currentPalaceTitle}` },
  ]) {
    const chip = el(
      "button",
      { type: "button", class: "chip-btn", "aria-pressed": state.placeMode === mode.id ? "true" : "false", "data-role": `rj-place-${mode.id}` },
      mode.label,
    );
    chip.addEventListener("click", () => handlers.onPlaceModeChange(mode.id));
    modeRow.appendChild(chip);
  }
  grid.appendChild(modeRow);
  return grid;
}

function generatorNote(state: RandomGeneratorState): HTMLElement {
  if (state === "pending") {
    return el(
      "div",
      { class: "banner", "data-kind": "ok", "data-role": "rj-gen-note" },
      "Your generator is waiting for its first journey. Using this one makes it your generator journey, so learn it before you rely on it.",
    );
  }
  if (state === "active") {
    return el(
      "div",
      { class: "banner", "data-kind": "warn", "data-role": "rj-gen-note" },
      "Your generator is already set up with a journey. A new random journey only gives a matching key check if it is the journey you set up with, and a mismatch counts as a failed attempt toward the lockout. To switch, reset the generator in Vault first.",
    );
  }
  return el(
    "div",
    { class: "banner", "data-kind": "info", "data-role": "rj-gen-note" },
    "Turning a journey into a password needs the server step, which works once you are signed in and have set up the generator in Vault. You can still study this journey and save the card now.",
  );
}

function journeyDetails(state: RandomJourneyCardState, journey: RandomJourney, strength: JourneyStrength, handlers: RandomJourneyCardHandlers): HTMLElement {
  const wrap = el("div", { class: "random-journey", "data-role": "rj-journey" });
  const palace = getPalaceById(journey.palaceId);
  wrap.appendChild(
    el(
      "p",
      { class: "random-journey-summary tabular", "data-role": "rj-summary" },
      el("strong", undefined, palace.title),
      ` · ${strength.moveCount} moves · ${strength.trueBits.toFixed(2)} bits`,
    ),
  );
  const perMove = (strength.movesBits / strength.moveCount).toFixed(2);
  const placePart = journey.palaceRandom
    ? `plus ${strength.palaceBits.toFixed(2)} bits because the place was picked at random`
    : "the place was kept, so it adds nothing";
  wrap.appendChild(
    el(
      "p",
      { class: "card-subtitle tabular", "data-role": "rj-true-bits" },
      `True strength: ${strength.trueBits.toFixed(2)} bits (${strength.moveCount} moves x ${perMove} bits each, ${placePart}). Target was ${journey.targetBits} bits.`,
    ),
  );
  if (state.estimatorBits !== null) {
    wrap.appendChild(
      el(
        "p",
        { class: "card-subtitle tabular", "data-role": "rj-estimate" },
        `The live strength meter shows ${state.estimatorBits.toFixed(1)} bits for this journey. The meter assumes a person chose it and discounts common human habits; a fair random draw has no habits to discount, so its true strength is the full figure above.`,
      ),
    );
  }
  wrap.appendChild(
    el(
      "div",
      { class: "banner", "data-kind": "warn", "data-role": "rj-warning" },
      "Anyone who sees this card can rebuild your password. Learn it, or store the card as carefully as a password. Rolling again throws this journey away for good.",
    ),
  );
  const list = el("ol", { class: "move-list random-journey-list", "aria-label": "Random journey moves" });
  journey.moves.forEach((m, i) => {
    list.appendChild(
      el(
        "li",
        { class: "move-item" },
        el("strong", undefined, describeRandomMove(journey.palaceId, m, i)),
        el("span", { class: "random-journey-story" }, storyForMove(journey.palaceId, m)),
      ),
    );
  });
  wrap.appendChild(list);

  const row = el("div", { class: "control-row" });
  row.appendChild(button("Show me the walk", "rj-walk", handlers.onShowWalk, { disabled: state.busy }));
  if (state.variant === "generate") {
    row.appendChild(
      button(
        state.generatorState === "pending" ? "Use this journey to confirm setup" : "Use this journey and generate",
        "rj-use",
        handlers.onUseAndGenerate,
        // Only a pending generator is expected to accept a fresh journey, so only then is this the main action.
        { primary: state.generatorState === "pending", disabled: state.busy || state.generatorState === "unavailable" },
      ),
    );
  }
  row.appendChild(button("Copy study card", "rj-copy", handlers.onCopy));
  row.appendChild(button("Save .txt", "rj-save", handlers.onSave));
  row.appendChild(button("Discard", "rj-discard", handlers.onDiscard));
  wrap.appendChild(row);
  if (state.variant === "generate") {
    wrap.appendChild(generatorNote(state.generatorState));
  } else {
    wrap.appendChild(
      el(
        "p",
        { class: "card-subtitle", "data-role": "rj-study-note" },
        state.loaded
          ? "This journey is now your study journey, with rhythm off. Walk it a few times, then practice until you can repeat it within 10 seconds."
          : "Press Show me the walk to make this your study journey.",
      ),
    );
  }
  return wrap;
}

/** The Random journey card: a full card on Generate, a smaller one on the Enroll study step. */
export function renderRandomJourneyCard(state: RandomJourneyCardState, handlers: RandomJourneyCardHandlers): HTMLElement {
  const generate = state.variant === "generate";
  const card = el("section", { class: "card", "aria-label": "Random journey", "data-role": `rj-card-${state.variant}` });
  card.appendChild(el(generate ? "h2" : "h3", { class: "card-title" }, "Random journey"));
  card.appendChild(
    el(
      "p",
      { class: "card-subtitle" },
      generate
        ? "Let Pazzle pick the place, things, actions, glows and views at random. A random journey is far stronger than one you choose yourself, but you have to learn it by heart or keep its study card somewhere safe."
        : `Not sure what to pick? Pazzle can suggest a fully random journey with a ${state.targetBits}-bit target.`,
    ),
  );
  if (generate) {
    card.appendChild(strengthControls(state, handlers));
  }
  const rollLabel = state.journey ? "Roll a new one" : generate ? "Roll a random journey" : "Suggest a random journey";
  card.appendChild(el("div", { class: "control-row" }, button(rollLabel, "rj-roll", handlers.onRoll, { primary: !state.journey, disabled: state.busy })));
  if (state.journey && state.strength) {
    card.appendChild(journeyDetails(state, state.journey, state.strength, handlers));
  }
  if (state.notice) {
    card.appendChild(el("div", { class: "banner", "data-kind": state.notice.kind, role: "status", "data-role": "rj-notice" }, state.notice.text));
  }
  return card;
}
