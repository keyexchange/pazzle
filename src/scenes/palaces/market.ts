/**
 * Palace 4: Market Street.
 * Author: Prof Ash (ash@keyexchange.org)
 */
import type { PalaceDefinition, StationSpec } from "../palaceTypes.ts";
import { buildMarketDecor } from "./marketDecor.ts";
import { MARKET_THINGS } from "./marketThings.ts";

const STATIONS: readonly StationSpec[] = [
  // Zone 0: Bakery corner (walking North along West sidewalk)
  { index: 0, name: "Bakery welcome mat", zone: 0, level: "floor", position: [-3.3, 0.04, 3.6], supportY: 0.04, approach: [-2.4, 3.5] },
  { index: 1, name: "Bakery sign beam", zone: 0, level: "overhead", position: [-3.5, 2.55, 2.7], supportY: 2.55, scale: 0.82, approach: [-2.4, 2.7] },
  { index: 2, name: "Bistro cafe table", zone: 0, level: "table", position: [-3.2, 0.76, 1.9], supportY: 0.76, approach: [-2.3, 1.85] },
  { index: 3, name: "Bakery window ledge", zone: 0, level: "shelf", position: [-3.85, 1.35, 0.6], supportY: 1.35, scale: 0.85, approach: [-2.4, 0.6] },
  { index: 4, name: "Flour sack crate", zone: 0, level: "table", position: [-3.6, 0.62, -0.5], supportY: 0.62, approach: [-2.45, -0.5] },
  { index: 5, name: "West awning top", zone: 0, level: "overhead", position: [-3.7, 2.32, -1.6], supportY: 2.32, scale: 0.85, approach: [-2.4, -1.6] },

  // Zone 1: Fruit stalls (walking East along North market lane)
  { index: 6, name: "Apple barrel cobbles", zone: 1, level: "floor", position: [-2.5, 0.05, -2.5], supportY: 0.05, approach: [-2.1, -2.25] },
  { index: 7, name: "Fruit stall counter", zone: 1, level: "table", position: [-1.5, 0.84, -3.5], supportY: 0.84, approach: [-1.5, -2.35] },
  { index: 8, name: "Produce awning ridge", zone: 1, level: "overhead", position: [-0.9, 2.42, -3.4], supportY: 2.42, scale: 0.85, approach: [-0.9, -2.4] },
  { index: 9, name: "Orchard display shelf", zone: 1, level: "shelf", position: [-0.1, 1.42, -3.9], supportY: 1.42, scale: 0.85, approach: [-0.1, -2.4] },
  { index: 10, name: "Cheese stall counter", zone: 1, level: "table", position: [1.7, 0.84, -3.5], supportY: 0.84, approach: [1.6, -2.35] },
  { index: 11, name: "Spice jar rack", zone: 1, level: "shelf", position: [3.0, 1.45, -3.6], supportY: 1.45, scale: 0.85, approach: [2.7, -2.2] },

  // Zone 2: Fountain square (walking South along East side of fountain)
  { index: 12, name: "Clock pillar ledge", zone: 2, level: "overhead", position: [4.5, 2.55, -1.8], supportY: 2.55, scale: 0.85, approach: [3.2, -1.6] },
  { index: 13, name: "Fountain apron stones", zone: 2, level: "floor", position: [2.1, 0.05, -1.2], supportY: 0.05, approach: [2.5, -0.95] },
  { index: 14, name: "Fountain middle basin", zone: 2, level: "shelf", position: [0.3, 1.32, 0.2], supportY: 1.32, scale: 0.85, approach: [2.3, -0.25] },
  { index: 15, name: "Fountain stone rim", zone: 2, level: "table", position: [1.45, 0.58, 0.2], supportY: 0.58, scale: 0.85, approach: [2.45, 0.35] },
  { index: 16, name: "Square wooden bench", zone: 2, level: "table", position: [3.9, 0.48, 0.5], supportY: 0.48, approach: [3.0, 0.85] },
  { index: 17, name: "Square lamp crossbar", zone: 2, level: "overhead", position: [5.2, 2.45, 1.3], supportY: 2.45, scale: 0.82, approach: [3.2, 1.65] },

  // Zone 3: Flower shop (walking West along South promenade back toward bakery)
  { index: 18, name: "Flower cart deck", zone: 3, level: "table", position: [2.6, 0.82, 3.5], supportY: 0.82, approach: [2.5, 2.35] },
  { index: 19, name: "Flower canopy beam", zone: 3, level: "overhead", position: [2.1, 2.36, 3.8], supportY: 2.36, scale: 0.85, approach: [1.9, 2.55] },
  { index: 20, name: "Florist tiered rack", zone: 3, level: "shelf", position: [1.2, 1.42, 4.35], supportY: 1.42, scale: 0.85, approach: [1.1, 2.65] },
  { index: 21, name: "Cobble planter step", zone: 3, level: "floor", position: [-0.1, 0.04, 2.5], supportY: 0.04, approach: [-0.1, 2.55] },
  { index: 22, name: "Wicker display crate", zone: 3, level: "table", position: [-1.2, 0.68, 3.4], supportY: 0.68, approach: [-1.2, 2.5] },
  { index: 23, name: "South lane entry stones", zone: 3, level: "floor", position: [-1.9, 0.04, 1.7], supportY: 0.04, approach: [-1.9, 2.1] },
];

export const marketPalace: PalaceDefinition = {
  id: 4,
  slug: "market",
  title: "Market Street",
  subtitle: "Bakery corner, fruit stalls, fountain square, flower shop",
  interior: false,
  theme: {
    skyTop: "#5b9bd5",
    skyBottom: "#f7e4c6",
    fogColor: "#eedcc2",
    fogDensity: 0.015,
    ambientColor: "#fff5e4",
    groundColor: "#8b7765",
    keyLightColor: "#fff2d6",
    rimLightColor: "#a9d1ff",
    accentHex: "#d93829",
    exposure: 1.12,
  },
  zones: ["Bakery corner", "Fruit stalls", "Fountain square", "Flower shop"],
  stations: STATIONS,
  things: MARKET_THINGS,
  view: { target: [0.2, 1.0, 0.1], distance: 15.6 },
  buildDecor: buildMarketDecor,
};
