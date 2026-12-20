// Author: Prof Ash (ash@keyexchange.org)
import type { PalaceDefinition } from "../palaceTypes.ts";
import { buildClassroomDecor } from "./classroomDecor.ts";
import { CLASSROOM_THINGS } from "./classroomThings.ts";

export const classroomPalace: PalaceDefinition = {
  id: 2,
  slug: "classroom",
  title: "Classroom",
  subtitle: "Door and coat hooks, reading corner, teacher desk and board, desk rows",
  interior: true,
  theme: {
    skyTop: "#7bb8eb",
    skyBottom: "#f5ebd6",
    fogColor: "#efe7d8",
    fogDensity: 0.011,
    ambientColor: "#fff8eb",
    groundColor: "#b89c78",
    keyLightColor: "#fff1d6",
    rimLightColor: "#c4dcff",
    accentHex: "#d94f30",
    exposure: 1.12,
  },
  zones: [
    "Door and coat hooks",
    "Reading corner",
    "Teacher desk and board",
    "Desk rows",
  ],
  stations: [
    // Zone 0: Door and coat hooks (SW -> W, clean clockwise loop)
    { index: 0, name: "Classroom door mat", zone: 0, level: "floor", position: [-4.2, 0.03, 3.9], supportY: 0.03, approach: [-3.9, 3.2] },
    { index: 1, name: "Coat rack top shelf", zone: 0, level: "overhead", position: [-5.1, 2.25, 3.6], supportY: 2.25, scale: 0.85, approach: [-4.0, 2.8] },
    { index: 2, name: "Cubby middle shelf", zone: 0, level: "shelf", position: [-5.1, 1.35, 2.3], supportY: 1.35, scale: 0.85, approach: [-4.0, 2.2] },
    { index: 3, name: "Reading rug edge", zone: 0, level: "floor", position: [-3.5, 0.03, 1.7], supportY: 0.03, approach: [-3.6, 1.4] },
    { index: 4, name: "Storytime stool", zone: 0, level: "table", position: [-4.6, 0.42, 0.6], supportY: 0.42, approach: [-3.8, 0.5] },
    { index: 5, name: "Reading lamp shade", zone: 0, level: "overhead", position: [-2.0, 2.45, 0.5], supportY: 2.45, scale: 0.85, approach: [-3.7, -0.2] },

    // Zone 1: Reading corner (W -> NW -> N)
    { index: 6, name: "Sunlit window sill", zone: 1, level: "table", position: [-5.35, 0.95, -0.8], supportY: 0.95, scale: 0.85, approach: [-4.0, -0.9] },
    { index: 7, name: "Reading cushion mat", zone: 1, level: "floor", position: [-3.4, 0.03, -2.1], supportY: 0.03, approach: [-3.7, -1.9] },
    { index: 8, name: "Picture book shelf", zone: 1, level: "shelf", position: [-5.15, 1.45, -2.5], supportY: 1.45, scale: 0.85, approach: [-3.9, -2.6] },
    { index: 9, name: "Bookcase crown", zone: 1, level: "overhead", position: [-5.15, 2.35, -3.7], supportY: 2.35, scale: 0.85, approach: [-3.7, -3.4] },
    { index: 10, name: "Chalkboard ledge", zone: 1, level: "table", position: [-1.4, 1.05, -4.45], supportY: 1.05, scale: 0.85, approach: [-1.8, -3.65] },
    { index: 11, name: "Teacher desk blotter", zone: 1, level: "table", position: [-0.8, 0.78, -2.1], supportY: 0.78, approach: [-0.8, -3.65] },

    // Zone 2: Teacher desk and board (N -> NE -> E)
    { index: 12, name: "Alphabet rail above board", zone: 2, level: "overhead", position: [0.4, 2.45, -4.45], supportY: 2.45, scale: 0.85, approach: [0.4, -3.65] },
    { index: 13, name: "Teacher floor mat", zone: 2, level: "floor", position: [1.6, 0.02, -3.4], supportY: 0.02, approach: [1.6, -3.55] },
    { index: 14, name: "Science cabinet shelf", zone: 2, level: "shelf", position: [3.2, 1.4, -4.35], supportY: 1.4, scale: 0.85, approach: [3.1, -3.45] },
    { index: 15, name: "Supply cupboard top", zone: 2, level: "overhead", position: [4.8, 2.25, -4.35], supportY: 2.25, scale: 0.85, approach: [4.2, -3.0] },
    { index: 16, name: "Front right student desk", zone: 2, level: "table", position: [4.2, 0.72, -1.0], supportY: 0.72, approach: [4.1, -1.9] },
    { index: 17, name: "Front left student desk", zone: 2, level: "table", position: [1.8, 0.72, -1.0], supportY: 0.72, approach: [3.6, -0.4] },

    // Zone 3: Desk rows (E -> SE -> S)
    { index: 18, name: "Art supply shelf", zone: 3, level: "shelf", position: [5.15, 1.35, 0.8], supportY: 1.35, scale: 0.85, approach: [4.1, 0.8] },
    { index: 19, name: "Back right student desk", zone: 3, level: "table", position: [3.9, 0.72, 2.2], supportY: 0.72, approach: [3.5, 2.0] },
    { index: 20, name: "Classroom pendant lamp", zone: 3, level: "overhead", position: [2.4, 2.45, 2.8], supportY: 2.45, scale: 0.85, approach: [2.5, 3.0] },
    { index: 21, name: "Center aisle floor", zone: 3, level: "floor", position: [1.4, 0.0, 2.2], supportY: 0.0, approach: [1.4, 3.1] },
    { index: 22, name: "Boot tray corner", zone: 3, level: "floor", position: [-0.2, 0.04, 4.1], supportY: 0.04, approach: [-0.2, 3.3] },
    { index: 23, name: "Coat bench seat", zone: 3, level: "table", position: [-2.2, 0.45, 4.1], supportY: 0.45, approach: [-2.2, 3.3] },
  ],
  things: CLASSROOM_THINGS,
  view: { target: [0, 1.15, 0], distance: 15.2 },
  buildDecor: buildClassroomDecor,
};
