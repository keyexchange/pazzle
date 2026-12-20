/**
 * Palace 5: Park Garden.
 * Author: Prof Ash (ash@keyexchange.org)
 */
import type { PalaceDefinition, StationSpec } from "../palaceTypes.ts";
import { buildParkDecor } from "./parkDecor.ts";
import { PARK_THINGS } from "./parkThings.ts";

const STATIONS: readonly StationSpec[] = [
  // Zone 0: Gate and lawn (walking North along West gravel walk)
  { index: 0, name: "Park gate gravel", zone: 0, level: "floor", position: [-3.6, 0.05, 4.1], supportY: 0.05, approach: [-2.8, 3.9] },
  { index: 1, name: "Gate iron arch", zone: 0, level: "overhead", position: [-4.3, 2.48, 3.35], supportY: 2.48, scale: 0.82, approach: [-2.8, 3.2] },
  { index: 2, name: "North gate pillar cap", zone: 0, level: "table", position: [-4.4, 0.92, 2.3], supportY: 0.92, scale: 0.85, approach: [-2.8, 2.3] },
  { index: 3, name: "Picnic blanket", zone: 0, level: "floor", position: [-2.1, 0.04, 1.45], supportY: 0.04, approach: [-2.5, 1.45] },
  { index: 4, name: "Wooden picnic table", zone: 0, level: "table", position: [-3.7, 0.76, 0.5], supportY: 0.76, approach: [-2.7, 0.5] },
  { index: 5, name: "Park noticeboard ledge", zone: 0, level: "shelf", position: [-4.4, 1.35, -0.8], supportY: 1.35, scale: 0.85, approach: [-2.8, -0.7] },

  // Zone 1: Pond and bridge (walking East along North pond walk)
  { index: 6, name: "Pond stepping stone", zone: 1, level: "floor", position: [-2.8, 0.17, -1.7], supportY: 0.17, approach: [-2.5, -1.35] },
  { index: 7, name: "Willow branch perch", zone: 1, level: "overhead", position: [-2.2, 2.45, -3.5], supportY: 2.45, scale: 0.82, approach: [-1.9, -1.4] },
  { index: 8, name: "Bridge center deck", zone: 1, level: "table", position: [-1.1, 0.68, -2.5], supportY: 0.68, approach: [-1.1, -1.4] },
  { index: 9, name: "Bridge rail post", zone: 1, level: "shelf", position: [0.3, 1.24, -2.95], supportY: 1.24, scale: 0.82, approach: [0.2, -1.4] },
  { index: 10, name: "Waterside park bench", zone: 1, level: "table", position: [1.35, 0.48, -3.6], supportY: 0.48, approach: [1.3, -1.9] },
  { index: 11, name: "Park signpost arm", zone: 1, level: "shelf", position: [2.4, 1.55, -3.8], supportY: 1.55, scale: 0.82, approach: [2.3, -2.1] },

  // Zone 2: Rose garden (walking South along East rose walk)
  { index: 12, name: "Garden lamp bracket", zone: 2, level: "overhead", position: [4.5, 2.52, -2.5], supportY: 2.52, scale: 0.82, approach: [3.1, -1.9] },
  { index: 13, name: "Stone birdbath rim", zone: 2, level: "table", position: [2.7, 0.78, -1.4], supportY: 0.78, scale: 0.85, approach: [2.95, -1.25] },
  { index: 14, name: "Rose arbor beam", zone: 2, level: "overhead", position: [4.2, 2.42, -0.8], supportY: 2.42, scale: 0.82, approach: [3.1, -0.55] },
  { index: 15, name: "Rose garden path", zone: 2, level: "floor", position: [3.3, 0.05, 0.35], supportY: 0.05, approach: [3.1, 0.35] },
  { index: 16, name: "Low stone garden wall", zone: 2, level: "table", position: [4.8, 0.58, 1.35], supportY: 0.58, approach: [3.1, 1.2] },
  { index: 17, name: "Park kiosk counter shelf", zone: 2, level: "shelf", position: [3.55, 1.32, 2.55], supportY: 1.32, scale: 0.82, approach: [2.9, 2.0] },

  // Zone 3: Bandstand (walking West along South bandstand promenade)
  { index: 18, name: "Bandstand East rail", zone: 3, level: "shelf", position: [2.05, 1.22, 3.5], supportY: 1.22, scale: 0.82, approach: [2.2, 2.3] },
  { index: 19, name: "Bandstand stage deck", zone: 3, level: "table", position: [0.8, 0.52, 3.1], supportY: 0.52, approach: [1.1, 2.35] },
  { index: 20, name: "Bandstand front steps", zone: 3, level: "floor", position: [-0.5, 0.05, 3.9], supportY: 0.05, approach: [0.0, 2.35] },
  { index: 21, name: "Park drinking fountain", zone: 3, level: "table", position: [-1.55, 0.86, 3.6], supportY: 0.86, scale: 0.85, approach: [-1.0, 2.35] },
  { index: 22, name: "Park swing frame beam", zone: 3, level: "overhead", position: [-2.4, 2.28, 4.55], supportY: 2.28, scale: 0.82, approach: [-1.8, 2.45] },
  { index: 23, name: "Carved tree stump", zone: 3, level: "table", position: [-0.5, 0.45, 0.95], supportY: 0.45, approach: [-2.1, 2.1] },
];

export const parkPalace: PalaceDefinition = {
  id: 5,
  slug: "park",
  title: "Park Garden",
  subtitle: "Gate and lawn, pond and bridge, rose garden, bandstand",
  interior: false,
  theme: {
    skyTop: "#4e94d4",
    skyBottom: "#dff0d8",
    fogColor: "#d8ead6",
    fogDensity: 0.014,
    ambientColor: "#f3f9ee",
    groundColor: "#5b8447",
    keyLightColor: "#fff7de",
    rimLightColor: "#b5e3ff",
    accentHex: "#c93b6b",
    exposure: 1.12,
  },
  zones: ["Gate and lawn", "Pond and bridge", "Rose garden", "Bandstand"],
  stations: STATIONS,
  things: PARK_THINGS,
  view: { target: [0.2, 1.0, 0.1], distance: 15.8 },
  buildDecor: buildParkDecor,
};
