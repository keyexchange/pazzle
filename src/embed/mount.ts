import { MIN_SEQUENCE_MOVES, PalaceRecorder } from "../core/sequenceRecorder.ts";
import { checkPalacePractice } from "../core/rehearsal.ts";
import { PalaceEngine } from "../scenes/palaceEngine.ts";
import { PALACES } from "../scenes/palaces.ts";
import { createThumbRenderer, renderThingThumbnails } from "../scenes/thumbnails.ts";
import { ApiError, PazzleApiClient } from "../services/apiClient.ts";
import type { PalaceSequencePayload } from "../types.ts";
import { el, formatDurationMs } from "../ui/dom.ts";
import { actionChips, applyThumbnails, renderThingTray, setPressed, setTraySelection, tintChips } from "../ui/palaceUi.ts";
import { PazzleWasmEngine } from "../wasm/loader.ts";
import css from "./embed.css?inline";

export interface EmbedOptions {
  /** Where pazzle is mounted on this origin, for example "/pazzle". */
  baseUrl: string;
  tenantId: string;
  /** An opaque account id chosen by the site. Must be a valid pazzle username. */
  username: string;
  palaceId: number;
  /** "enroll" makes a new journey, "signin" replays an existing one. */
  mode: "enroll" | "signin";
  onSignedIn(result: { accountId: string; durationMs: number }): void;
}

type Step = "study" | "practice" | "signin";

const MIN_BITS = 60;

/** Two short lines at most: a taller message would move the palace under the next tap. */
function reason(err: unknown): string {
  if (err instanceof ApiError) {
    const wait = Number(err.details?.remainingMs ?? 0);
    if (wait > 0) return `Not right. Wait ${formatDurationMs(wait)}, then try again.`;
    if (err.code === "AUTH_FAILED") return "Not right. Try again.";
    if (err.code === "ACCOUNT_EXISTS") return "That word is taken. Close and choose another.";
  }
  return err instanceof Error ? err.message : "That did not work. Try again.";
}

/** Pazzle's palace and replay alone, inside a host element of another page. Returns a function that removes it. */
export async function mountPazzle(host: HTMLElement, options: EmbedOptions): Promise<() => void> {
  const { tenantId, username, palaceId } = options;
  const palace = PALACES.find((p) => p.id === palaceId);
  if (!palace) {
    throw new Error(`Unknown palace id: ${palaceId}.`);
  }
  const wasmBytes = await fetch(`${options.baseUrl}/wasm/pazzle_core.wasm`).then((r) => {
    if (!r.ok) {
      throw new Error("Pazzle is not available.");
    }
    return r.arrayBuffer();
  });
  const wasm = await PazzleWasmEngine.fromBytes(wasmBytes);
  const api = new PazzleApiClient({ baseUrl: options.baseUrl });

  const study = new PalaceRecorder(wasm, palaceId, false, false);
  const run = new PalaceRecorder(wasm, palaceId, false, true);
  let step: Step = options.mode === "enroll" ? "study" : "signin";
  let thing = 0;
  let action = 0;
  let tint = 0;
  let view = 0;
  let busy = false;
  let disposed = false;

  const root = host.shadowRoot ?? host.attachShadow({ mode: "open" });
  const sheet = new CSSStyleSheet();
  sheet.replaceSync(css);
  root.adoptedStyleSheets = [sheet];

  const canvas = el("canvas", { "aria-label": palace.title });
  const message = el("p", { class: "message", role: "status" });
  const clock = el("span", { class: "clock" });
  const undo = el("button", { type: "button" }, "Undo");
  const again = el("button", { type: "button" }, "Start over");
  const back = el("button", { type: "button" }, "Show it again");
  const done = el("button", { type: "button", class: "done" }, "Done");
  const actions = actionChips(action, (id) => {
    action = id;
    setPressed(actions, id);
  });
  const tints = tintChips(tint, (id) => {
    tint = id;
    setPressed(tints, id);
  });
  const tray = renderThingTray(palaceId, thing, {
    onSelect: (i) => {
      thing = i;
      setTraySelection(tray, i);
    },
    onDragStart: () => {},
  });
  root.replaceChildren(
    el("div", { class: "head" }, message, clock),
    el("div", { class: "stage" }, canvas),
    tray,
    el("div", { class: "chips" }, actions, tints),
    el("div", { class: "foot" }, undo, again, back, done),
  );

  const recorder = (): PalaceRecorder => (step === "study" ? study : run);
  const say = (text: string): void => {
    message.textContent = text;
  };

  const engine = new PalaceEngine({
    canvas,
    palaceId,
    quantizeView: (az, elv) => wasm.quantizeCameraSector(az, elv),
    reducedMotion: matchMedia("(prefers-reduced-motion: reduce)").matches,
    callbacks: {
      onStationActivate: place,
      onViewChange: (v) => {
        view = v;
      },
    },
  });
  const resized = new ResizeObserver(() => engine.resize(canvas.clientWidth, canvas.clientHeight));
  resized.observe(canvas);
  engine.startLoop();
  const paint = setTimeout(() => {
    applyThumbnails(tray, palaceId, renderThingThumbnails(palaceId, 96, createThumbRenderer));
  }, 300);

  function show(): void {
    const state = recorder().snapshot();
    const blind = step !== "study";
    engine.setPlacements(state.moves.map((m) => ({ station: m.locus, thing: m.item, action: m.action, tint: m.tint })));
    engine.setThingsHidden(blind);
    back.hidden = step !== "practice";
    // A practice run checks itself at the last move.
    done.hidden = step === "practice";
    undo.disabled = again.disabled = busy || state.moves.length === 0;
    done.disabled = busy || state.expired || state.moves.length < MIN_SEQUENCE_MOVES;
    tick();
  }

  function tick(): void {
    const state = recorder().snapshot();
    const left = Math.max(0, 10 - state.elapsedMs / 1000);
    clock.textContent = step === "study" ? `${state.moves.length} placed` : `${state.moves.length} placed, ${left.toFixed(1)} s`;
    if (step !== "study" && state.expired && !busy) {
      done.disabled = true;
      say("The 10 seconds ran out. Start over to try again.");
    }
  }
  const timer = setInterval(tick, 100);

  function begin(next: Step): void {
    step = next;
    if (next === "study") {
      say("Pick a thing, then a numbered spot. At least 6 times.");
    } else {
      run.reset();
      say(next === "practice" ? "Now the same from memory, in 10 seconds." : "Replay your journey.");
    }
    engine.resetView();
    show();
  }

  function place(station: number): void {
    if (busy) {
      return;
    }
    const res = recorder().recordMove({ locus: station, item: thing, action, view, tint, tenantId, username });
    if (!res.accepted) {
      say(res.reason as string);
      return;
    }
    engine.pulse(station, tint);
    show();
    if (step === "practice" && res.state.moves.length === study.snapshot().moves.length) {
      const result = checkPalacePractice(study.toPayload(), run.toPayload());
      if (result.ok) {
        void send(run.toPayload());
      } else {
        run.reset();
        show();
        say(result.message);
      }
    }
  }

  async function send(sequence: PalaceSequencePayload): Promise<void> {
    busy = true;
    show();
    say("One moment.");
    try {
      let account;
      if (options.mode === "enroll") {
        ({ account } = await api.enroll({ tenantId, username, displayName: "guest", lockoutProfile: "enterprise", sequence }));
      } else {
        const { challengeNonce, lockout } = await api.challenge({ tenantId, username });
        if (lockout.isLocked) {
          throw new Error(`Too many tries. Wait ${formatDurationMs(lockout.remainingMs)}.`);
        }
        ({ account } = await api.verify({ tenantId, username, challengeNonce, sequence }));
      }
      if (!disposed) {
        options.onSignedIn({ accountId: account.id, durationMs: sequence.durationMs });
      }
    } catch (err) {
      if (disposed) {
        return;
      }
      busy = false;
      run.reset();
      show();
      say(reason(err));
    }
  }

  undo.onclick = () => {
    recorder().undoLast();
    show();
  };
  again.onclick = () => {
    recorder().reset();
    begin(step);
  };
  back.onclick = () => begin("study");
  done.onclick = () => {
    if (step === "signin") {
      void send(run.toPayload());
      return;
    }
    const bits = study.evaluateCurrent(tenantId, username)?.effectiveMinBits ?? 0;
    if (bits < MIN_BITS) {
      say("Too easy to guess. Vary the spots, actions or colours, or add more.");
    } else {
      begin("practice");
    }
  };

  begin(step);

  return () => {
    // A second call must not clear a newer palace in the same host.
    if (disposed) {
      return;
    }
    disposed = true;
    clearInterval(timer);
    clearTimeout(paint);
    resized.disconnect();
    engine.dispose();
    root.replaceChildren();
  };
}
