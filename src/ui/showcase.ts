import { PalaceEngine, type Placement } from "../scenes/palaceEngine.ts";
import type { RendererFactory } from "../scenes/engine.ts";
import { getPalaceById } from "../scenes/palaces.ts";
import { el } from "./dom.ts";

/** Options read from the URL hash, for example `#palace=3&showcase=1&turn=1&high=1&walk=1`. */
export interface HashOptions {
  palace: number | null;
  showcase: boolean;
  turn: number;
  high: boolean;
  walk: boolean;
  tab: string | null;
  theme: "light" | "dark" | null;
  demo: number;
  /** With `demo`, open the blind practice step (screenshots). */
  practice: boolean;
}

export function parseHash(hash: string): HashOptions {
  const params = new URLSearchParams(hash.replace(/^#/, ""));
  const num = (key: string): number | null => {
    const raw = params.get(key);
    if (raw === null || raw.trim() === "") {
      return null;
    }
    const n = Number(raw);
    return Number.isInteger(n) ? n : null;
  };
  const palace = num("palace");
  const theme = params.get("theme");
  return {
    palace: palace !== null && palace >= 0 && palace <= 9 ? palace : null,
    showcase: params.get("showcase") === "1",
    turn: num("turn") ?? 0,
    high: params.get("high") === "1",
    walk: params.get("walk") === "1",
    tab: params.get("tab"),
    theme: theme === "dark" || theme === "light" ? theme : null,
    demo: Math.max(0, Math.min(16, num("demo") ?? 0)),
    practice: params.get("practice") === "1",
  };
}

/** Every thing placed on the station with the same number: a visual check of scale and fit. */
export function showcasePlacements(): Placement[] {
  return Array.from({ length: 24 }, (_, i) => ({ station: i, thing: i, action: 0, tint: i % 4 }));
}

/**
 * Full-window palace preview with all 24 things on their matching stations. Used for visual
 * checks of decor, station support and model scale. Opened with `#palace=N&showcase=1`.
 */
export function mountShowcase(
  root: HTMLElement,
  opts: HashOptions,
  quantizeView: (az: number, el: number) => number,
  rendererFactory?: RendererFactory,
): PalaceEngine {
  const palace = getPalaceById(opts.palace ?? 0);
  const canvas = el("canvas", { class: "showcase-canvas", "aria-label": `${palace.title} preview` });
  const caption = el("div", { class: "showcase-caption" }, `${palace.id}. ${palace.title} · ${palace.subtitle}`);
  root.replaceChildren(el("div", { class: "showcase" }, canvas, caption));
  const engine = new PalaceEngine({
    canvas,
    palaceId: palace.id,
    quantizeView,
    reducedMotion: true,
    rendererFactory,
  });
  engine.resize(canvas.clientWidth || 1200, canvas.clientHeight || 800);
  engine.setPlacements(showcasePlacements());
  engine.stepOrbitAzimuth(opts.turn);
  if (opts.high) {
    engine.toggleOrbitElevation();
  }
  return engine;
}
