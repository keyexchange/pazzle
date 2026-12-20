/**
 * Palace 8: Museum Hall (slug: museum).
 * Author: Prof Ash (ash@keyexchange.org)
 */

import type { PalaceDefinition, StationSpec } from "../palaceTypes.ts";
import { buildMuseumDecor } from "./museumDecor.ts";
import { MUSEUM_THINGS } from "./museumThings.ts";

const STATIONS: readonly StationSpec[] = [
  // Zone 0: Entrance (South-East -> South-West)
  { index: 0, name: "Welcome mat", zone: 0, level: "floor", position: [3.2, 0.03, 3.8], supportY: 0.03, approach: [2.8, 3.2] },
  { index: 1, name: "Entry column cap", zone: 0, level: "overhead", position: [2.0, 2.45, 2.2], supportY: 2.45, scale: 0.85, approach: [1.8, 2.9] },
  { index: 2, name: "Reception desk", zone: 0, level: "table", position: [0.8, 0.96, 3.8], supportY: 0.96, approach: [0.8, 2.9] },
  { index: 3, name: "Lobby bench", zone: 0, level: "table", position: [-0.8, 0.48, 1.8], supportY: 0.48, approach: [-0.6, 2.8] },
  { index: 4, name: "Brochure table", zone: 0, level: "table", position: [-1.5, 0.85, 3.9], supportY: 0.85, approach: [-1.8, 2.9] },
  { index: 5, name: "Coatroom credenza", zone: 0, level: "shelf", position: [-3.8, 1.32, 3.8], supportY: 1.32, scale: 0.85, approach: [-3.1, 2.9] },

  // Zone 1: Ancient gallery (West, South -> North)
  { index: 6, name: "Mosaic medallion", zone: 1, level: "floor", position: [-4.4, 0.02, 2.0], supportY: 0.02, approach: [-3.6, 1.9] },
  { index: 7, name: "Marble plinth", zone: 1, level: "table", position: [-4.8, 0.95, 0.2], supportY: 0.95, approach: [-3.7, 0.4] },
  { index: 8, name: "Sandstone dais", zone: 1, level: "floor", position: [-2.8, 0.16, -0.4], supportY: 0.16, approach: [-3.5, -0.6] },
  { index: 9, name: "Artifact glass case", zone: 1, level: "shelf", position: [-4.8, 1.38, -1.6], supportY: 1.38, scale: 0.85, approach: [-3.6, -1.6] },
  { index: 10, name: "Relic glass case", zone: 1, level: "shelf", position: [-5.0, 1.65, -3.7], supportY: 1.65, scale: 0.85, approach: [-3.6, -2.8] },
  { index: 11, name: "West column cap", zone: 1, level: "overhead", position: [-2.0, 2.55, -2.5], supportY: 2.55, scale: 0.85, approach: [-2.7, -2.7] },

  // Zone 2: Dinosaur hall (North, West -> East)
  { index: 12, name: "Fossil study table", zone: 2, level: "table", position: [-1.6, 0.82, -0.9], supportY: 0.82, approach: [-2.2, -2.5] },
  { index: 13, name: "Dinosaur stage", zone: 2, level: "floor", position: [-1.1, 0.24, -2.7], supportY: 0.24, approach: [-1.6, -2.9] },
  { index: 14, name: "Tall specimen case", zone: 2, level: "overhead", position: [-0.6, 2.08, -3.9], supportY: 2.08, scale: 0.85, approach: [-0.6, -3.2] },
  { index: 15, name: "Gallery arch ledge", zone: 2, level: "overhead", position: [1.3, 2.15, -4.1], supportY: 2.15, scale: 0.85, approach: [0.9, -3.2] },
  { index: 16, name: "Amber glass case", zone: 2, level: "shelf", position: [1.8, 1.42, -3.2], supportY: 1.42, scale: 0.85, approach: [2.0, -2.7] },
  { index: 17, name: "Skylight column cap", zone: 2, level: "overhead", position: [3.2, 2.52, -2.4], supportY: 2.52, scale: 0.85, approach: [2.6, -2.2] },

  // Zone 3: Art gallery (East, North -> South)
  { index: 18, name: "Sculpture pedestal", zone: 3, level: "table", position: [4.4, 0.92, -3.0], supportY: 0.92, approach: [3.4, -2.0] },
  { index: 19, name: "Slate column base", zone: 3, level: "floor", position: [1.2, 0.14, -0.35], supportY: 0.14, approach: [2.4, -0.9] },
  { index: 20, name: "Gallery partition top", zone: 3, level: "shelf", position: [3.6, 1.78, -0.8], supportY: 1.78, scale: 0.82, approach: [2.7, -0.3] },
  { index: 21, name: "Velvet gallery bench", zone: 3, level: "table", position: [2.4, 0.48, 0.7], supportY: 0.48, approach: [3.0, 0.6] },
  { index: 22, name: "Gallery floor mat", zone: 3, level: "floor", position: [4.5, 0.02, 0.8], supportY: 0.02, approach: [3.5, 1.3] },
  { index: 23, name: "Jewel glass case", zone: 3, level: "shelf", position: [4.6, 1.35, 2.5], supportY: 1.35, scale: 0.85, approach: [3.5, 2.3] },
];

export const museumPalace: PalaceDefinition = {
  id: 8,
  slug: "museum",
  title: "Museum Hall",
  subtitle: "Entrance, ancient gallery, dinosaur hall, art gallery",
  interior: true,
  theme: {
    skyTop: "#c8dff5",
    skyBottom: "#f2e9da",
    fogColor: "#e8dfd0",
    fogDensity: 0.014,
    ambientColor: "#fff7ea",
    groundColor: "#b5a795",
    keyLightColor: "#fff4dc",
    rimLightColor: "#cfe0f7",
    accentHex: "#0f766e",
    exposure: 1.12,
  },
  zones: ["Entrance", "Ancient gallery", "Dinosaur hall", "Art gallery"],
  stations: STATIONS,
  things: MUSEUM_THINGS,
  view: { target: [0, 1.0, 0], distance: 15.8 },
  buildDecor: buildMuseumDecor,
};
