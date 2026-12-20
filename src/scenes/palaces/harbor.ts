// Author: Prof Ash (ash@keyexchange.org)
import type { PalaceDefinition, StationSpec } from "../palaceTypes.ts";
import { buildHarborDecor } from "./harborDecor.ts";
import { HARBOR_THINGS } from "./harborThings.ts";

const STATIONS: readonly StationSpec[] = [
  // Zone 0: Boardwalk (North-West -> North-Center)
  { index: 0, name: "Boardwalk step", zone: 0, level: "floor", position: [-5.2, 0.24, -2.2], supportY: 0.24, approach: [-4.8, -2.2] },
  { index: 1, name: "Ice cream cart counter", zone: 0, level: "table", position: [-4.5, 0.96, -3.5], supportY: 0.96, approach: [-4.3, -2.5] },
  { index: 2, name: "Ice cream awning roof", zone: 0, level: "overhead", position: [-3.3, 2.42, -3.9], supportY: 2.42, scale: 0.9, approach: [-3.2, -2.5] },
  { index: 3, name: "Boardwalk bench", zone: 0, level: "table", position: [-1.8, 0.68, -3.2], supportY: 0.68, approach: [-1.8, -2.3] },
  { index: 4, name: "Surfboard rack shelf", zone: 0, level: "shelf", position: [-0.3, 1.56, -3.7], supportY: 1.56, scale: 0.9, approach: [-0.3, -2.4] },
  { index: 5, name: "Harbor welcome arch", zone: 0, level: "overhead", position: [1.0, 2.62, -3.4], supportY: 2.62, scale: 0.9, approach: [1.0, -2.2] },

  // Zone 1: Sand and huts (North-East arc, West -> East -> South)
  { index: 6, name: "Deck chair", zone: 1, level: "table", position: [1.4, 0.48, -0.8], supportY: 0.48, approach: [1.6, -1.7] },
  { index: 7, name: "Mint hut porch step", zone: 1, level: "floor", position: [1.95, 0.22, -2.55], supportY: 0.22, approach: [2.3, -1.9] },
  { index: 8, name: "Coral hut roof", zone: 1, level: "overhead", position: [3.8, 2.38, -3.5], supportY: 2.38, scale: 0.9, approach: [3.5, -1.8] },
  { index: 9, name: "Lifeguard tower roof", zone: 1, level: "overhead", position: [5.45, 2.62, -2.85], supportY: 2.62, scale: 0.9, approach: [4.2, -1.7] },
  { index: 10, name: "Lifeguard tower deck", zone: 1, level: "shelf", position: [5.05, 1.52, -1.8], supportY: 1.52, scale: 0.9, approach: [4.3, -1.1] },
  { index: 11, name: "Dune sand patch", zone: 1, level: "floor", position: [5.0, 0.08, -0.4], supportY: 0.08, approach: [4.4, -0.3] },

  // Zone 2: Pier (South-East, North -> South -> West)
  { index: 12, name: "Pier shelter roof", zone: 2, level: "overhead", position: [4.2, 2.55, 1.0], supportY: 2.55, scale: 0.9, approach: [4.0, 0.8] },
  { index: 13, name: "Pier cool box", zone: 2, level: "table", position: [4.65, 0.92, 2.1], supportY: 0.92, approach: [3.9, 2.0] },
  { index: 14, name: "Pier end bollard", zone: 2, level: "table", position: [4.65, 1.02, 3.7], supportY: 1.02, approach: [3.8, 3.3] },
  { index: 15, name: "Trawler cabin roof", zone: 2, level: "shelf", position: [2.25, 1.38, 4.1], supportY: 1.38, scale: 0.9, approach: [2.8, 3.3] },
  { index: 16, name: "Rowboat bench", zone: 2, level: "table", position: [1.15, 0.48, 2.05], supportY: 0.48, approach: [1.9, 2.4] },
  { index: 17, name: "Tide pool rock", zone: 2, level: "floor", position: [0.2, 0.16, 0.8], supportY: 0.16, approach: [0.7, 1.6] },

  // Zone 3: Lighthouse point (South-West -> North-West closing the loop)
  { index: 18, name: "Sailboat deck", zone: 3, level: "table", position: [-0.8, 0.56, 3.4], supportY: 0.56, approach: [-0.6, 2.3] },
  { index: 19, name: "Lobster trap stack", zone: 3, level: "table", position: [-2.6, 0.84, 3.6], supportY: 0.84, approach: [-2.2, 2.7] },
  { index: 20, name: "Breakwater rock top", zone: 3, level: "floor", position: [-4.4, 0.28, 3.8], supportY: 0.28, approach: [-3.7, 3.0] },
  { index: 21, name: "Keeper shed roof", zone: 3, level: "shelf", position: [-5.5, 1.68, 2.2], supportY: 1.68, scale: 0.9, approach: [-4.3, 1.7] },
  { index: 22, name: "Lighthouse gallery", zone: 3, level: "overhead", position: [-4.2, 2.75, 1.25], supportY: 2.75, scale: 0.9, approach: [-3.6, 0.7] },
  { index: 23, name: "Shoreline sandbar", zone: 3, level: "floor", position: [-2.6, 0.08, -0.2], supportY: 0.08, approach: [-3.2, -0.6] },
];

export const harborPalace: PalaceDefinition = {
  id: 7,
  slug: "harbor",
  title: "Harbor Beach",
  subtitle: "Boardwalk, sand and huts, pier, lighthouse point",
  interior: false,
  theme: {
    skyTop: "#2f82d8",
    skyBottom: "#c9ecff",
    fogColor: "#d9effa",
    fogDensity: 0.011,
    ambientColor: "#eef8ff",
    groundColor: "#d6b888",
    keyLightColor: "#fff8e4",
    rimLightColor: "#78c8e8",
    accentHex: "#e85d2a",
    exposure: 1.12,
  },
  zones: ["Boardwalk", "Sand and huts", "Pier", "Lighthouse point"],
  stations: STATIONS,
  things: HARBOR_THINGS,
  view: { target: [0, 0.65, 0.1], distance: 15.6 },
  buildDecor: buildHarborDecor,
};
