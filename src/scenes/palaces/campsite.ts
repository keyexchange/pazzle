/**
 * Palace 9: Forest Campsite (slug: campsite).
 * Author: Prof Ash (ash@keyexchange.org)
 */

import type { PalaceDefinition, StationSpec } from "../palaceTypes.ts";
import { buildCampsiteDecor } from "./campsiteDecor.ts";
import { CAMPSITE_THINGS } from "./campsiteThings.ts";

const STATIONS: readonly StationSpec[] = [
  // Zone 0: Trailhead (South-East -> South-West)
  { index: 0, name: "Trailhead stone", zone: 0, level: "floor", position: [3.4, 0.06, 3.8], supportY: 0.06, approach: [2.9, 3.4] },
  { index: 1, name: "Trailhead pine bough", zone: 0, level: "overhead", position: [2.1, 2.25, 3.1], supportY: 2.25, scale: 0.85, approach: [2.1, 3.2] },
  { index: 2, name: "Split-log bench", zone: 0, level: "table", position: [1.2, 0.5, 4.0], supportY: 0.5, approach: [1.1, 3.1] },
  { index: 3, name: "Trail map board", zone: 0, level: "shelf", position: [-1.0, 1.24, 4.1], supportY: 1.24, scale: 0.85, approach: [-0.8, 3.1] },
  { index: 4, name: "Cedar tree branch", zone: 0, level: "overhead", position: [-2.1, 2.18, 2.7], supportY: 2.18, scale: 0.85, approach: [-1.9, 2.9] },
  { index: 5, name: "Trailhead tree stump", zone: 0, level: "table", position: [-3.2, 0.62, 3.6], supportY: 0.62, approach: [-2.8, 2.7] },

  // Zone 1: Tents (West, South -> North)
  { index: 6, name: "Tent welcome mat", zone: 1, level: "floor", position: [-4.2, 0.04, 1.8], supportY: 0.04, approach: [-3.4, 1.8] },
  { index: 7, name: "A-frame tent ridge", zone: 1, level: "overhead", position: [-5.2, 2.15, 0.9], supportY: 2.15, scale: 0.85, approach: [-3.6, 0.9] },
  { index: 8, name: "Camp cool box", zone: 1, level: "table", position: [-4.4, 0.58, -0.3], supportY: 0.58, approach: [-3.5, -0.2] },
  { index: 9, name: "Hammock sling", zone: 1, level: "table", position: [-2.4, 0.8, -0.2], supportY: 0.8, approach: [-3.2, -1.0] },
  { index: 10, name: "Dome tent porch", zone: 1, level: "floor", position: [-4.7, 0.14, -2.4], supportY: 0.14, approach: [-3.5, -2.1] },
  { index: 11, name: "Stacked woodpile", zone: 1, level: "shelf", position: [-4.6, 1.18, -3.9], supportY: 1.18, scale: 0.85, approach: [-3.5, -3.1] },

  // Zone 2: Campfire circle (North, West -> East)
  { index: 12, name: "Firewood shed top", zone: 2, level: "shelf", position: [-2.7, 1.28, -4.1], supportY: 1.28, scale: 0.85, approach: [-2.4, -3.1] },
  { index: 13, name: "Campfire log seat", zone: 2, level: "table", position: [-0.85, 0.44, -0.55], supportY: 0.44, approach: [-1.2, -2.2] },
  { index: 14, name: "Pine lookout bough", zone: 2, level: "overhead", position: [-0.2, 2.38, -3.2], supportY: 2.38, scale: 0.85, approach: [-0.4, -2.4] },
  { index: 15, name: "Picnic table", zone: 2, level: "table", position: [0.0, 0.8, -3.6], supportY: 0.8, approach: [0.5, -2.5] },
  { index: 16, name: "Campfire hearth", zone: 2, level: "floor", position: [1.25, 0.06, -0.45], supportY: 0.06, approach: [1.3, -1.8] },
  { index: 17, name: "Washing line branch", zone: 2, level: "overhead", position: [1.8, 2.18, -2.2], supportY: 2.18, scale: 0.85, approach: [2.0, -2.1] },

  // Zone 3: Lakeside (East, North -> South)
  { index: 18, name: "Lakefront boulder", zone: 3, level: "table", position: [3.4, 0.72, -3.2], supportY: 0.72, approach: [2.8, -2.2] },
  { index: 19, name: "Shore tree stump", zone: 3, level: "table", position: [4.3, 0.64, -1.4], supportY: 0.64, approach: [3.3, -1.3] },
  { index: 20, name: "Lakeside rock shelf", zone: 3, level: "shelf", position: [3.6, 1.22, -0.2], supportY: 1.22, scale: 0.85, approach: [3.0, -0.3] },
  { index: 21, name: "Pebble shore", zone: 3, level: "floor", position: [2.9, 0.04, 0.9], supportY: 0.04, approach: [2.8, 0.7] },
  { index: 22, name: "Wooden pier deck", zone: 3, level: "floor", position: [4.6, 0.24, 0.8], supportY: 0.24, approach: [3.6, 1.2] },
  { index: 23, name: "Pier piling cap", zone: 3, level: "shelf", position: [4.6, 1.28, 2.8], supportY: 1.28, scale: 0.85, approach: [3.5, 2.1] },
];

export const campsitePalace: PalaceDefinition = {
  id: 9,
  slug: "campsite",
  title: "Forest Campsite",
  subtitle: "Trailhead, tents, campfire circle, lakeside",
  interior: false,
  theme: {
    skyTop: "#4e8fd1",
    skyBottom: "#f5d9a8",
    fogColor: "#d9e6d8",
    fogDensity: 0.016,
    ambientColor: "#eef6ff",
    groundColor: "#4a6b3a",
    keyLightColor: "#ffecd0",
    rimLightColor: "#a8d4f0",
    accentHex: "#e85d04",
    exposure: 1.12,
  },
  zones: ["Trailhead", "Tents", "Campfire circle", "Lakeside"],
  stations: STATIONS,
  things: CAMPSITE_THINGS,
  view: { target: [0, 0.9, 0], distance: 16.0 },
  buildDecor: buildCampsiteDecor,
};
