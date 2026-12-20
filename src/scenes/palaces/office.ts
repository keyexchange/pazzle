// Author: Prof Ash (ash@keyexchange.org)
import type { PalaceDefinition } from "../palaceTypes.ts";
import { buildOfficeDecor } from "./officeDecor.ts";
import { OFFICE_THINGS } from "./officeThings.ts";

export const officePalace: PalaceDefinition = {
  id: 3,
  slug: "office",
  title: "Office",
  subtitle: "Reception, meeting room, open desks, break corner",
  interior: true,
  theme: {
    skyTop: "#7eaed9",
    skyBottom: "#f0ece4",
    fogColor: "#ebe8e1",
    fogDensity: 0.011,
    ambientColor: "#f7f9fc",
    groundColor: "#b4b0a8",
    keyLightColor: "#fff4e2",
    rimLightColor: "#b8d6f5",
    accentHex: "#0d9488",
    exposure: 1.12,
  },
  zones: [
    "Reception",
    "Meeting room",
    "Open desks",
    "Break corner",
  ],
  stations: [
    // Zone 0: Reception (S -> SW -> W, clean clockwise loop)
    { index: 0, name: "Visitor coffee table", zone: 0, level: "table", position: [-0.8, 0.45, 3.7], supportY: 0.45, approach: [-1.0, 2.9] },
    { index: 1, name: "Reception desk counter", zone: 0, level: "table", position: [-2.6, 0.95, 3.3], supportY: 0.95, approach: [-2.6, 2.6] },
    { index: 2, name: "Lobby welcome mat", zone: 0, level: "floor", position: [-4.4, 0.03, 3.8], supportY: 0.03, approach: [-3.9, 2.8] },
    { index: 3, name: "Lobby logo ledge", zone: 0, level: "overhead", position: [-5.15, 2.35, 3.5], supportY: 2.35, scale: 0.85, approach: [-4.1, 2.3] },
    { index: 4, name: "Reception leaflet shelf", zone: 0, level: "shelf", position: [-5.15, 1.35, 2.2], supportY: 1.35, scale: 0.85, approach: [-4.0, 1.7] },
    { index: 5, name: "Waiting lounge rug", zone: 0, level: "floor", position: [-2.8, 0.03, 1.5], supportY: 0.03, approach: [-3.6, 0.9] },

    // Zone 1: Meeting room (W -> NW -> N)
    { index: 6, name: "Meeting credenza top", zone: 1, level: "table", position: [-5.15, 0.85, -0.4], supportY: 0.85, scale: 0.85, approach: [-4.0, -0.4] },
    { index: 7, name: "Boardroom window shelf", zone: 1, level: "shelf", position: [-5.15, 1.5, -2.2], supportY: 1.5, scale: 0.85, approach: [-4.0, -1.9] },
    { index: 8, name: "Boardroom tall cabinet", zone: 1, level: "overhead", position: [-5.15, 2.35, -3.7], supportY: 2.35, scale: 0.85, approach: [-3.8, -3.3] },
    { index: 9, name: "Meeting pendant bar", zone: 1, level: "overhead", position: [-2.6, 2.5, -3.8], supportY: 2.5, scale: 0.85, approach: [-2.6, -3.6] },
    { index: 10, name: "Conference table head", zone: 1, level: "table", position: [-2.6, 0.76, -2.5], supportY: 0.76, approach: [-1.7, -3.55] },
    { index: 11, name: "Meeting room floor", zone: 1, level: "floor", position: [-1.1, 0.02, -3.6], supportY: 0.02, approach: [-1.0, -3.5] },

    // Zone 2: Open desks (N -> NE -> E)
    { index: 12, name: "Whiteboard marker tray", zone: 2, level: "table", position: [0.3, 1.0, -4.45], supportY: 1.0, scale: 0.85, approach: [0.3, -3.5] },
    { index: 13, name: "Project board crown", zone: 2, level: "overhead", position: [2.2, 2.4, -4.45], supportY: 2.4, scale: 0.85, approach: [2.0, -3.5] },
    { index: 14, name: "North workstation desk", zone: 2, level: "table", position: [2.2, 0.76, -2.2], supportY: 0.76, approach: [3.2, -3.4] },
    { index: 15, name: "Filing cabinet shelf", zone: 2, level: "shelf", position: [4.6, 1.35, -4.35], supportY: 1.35, scale: 0.85, approach: [4.1, -3.1] },
    { index: 16, name: "Printer stand top", zone: 2, level: "table", position: [4.7, 0.82, -1.5], supportY: 0.82, approach: [3.8, -1.5] },
    { index: 17, name: "Overhead acoustic beam", zone: 2, level: "overhead", position: [2.6, 2.6, -0.5], supportY: 2.6, scale: 0.85, approach: [3.4, -0.5] },

    // Zone 3: Break corner (E -> SE -> S)
    { index: 18, name: "South workstation desk", zone: 3, level: "table", position: [3.6, 0.76, 0.4], supportY: 0.76, approach: [3.5, 1.1] },
    { index: 19, name: "Coffee bar shelf", zone: 3, level: "shelf", position: [5.15, 1.4, 2.2], supportY: 1.4, scale: 0.85, approach: [4.1, 2.2] },
    { index: 20, name: "Water cooler floor mat", zone: 3, level: "floor", position: [4.4, 0.03, 3.8], supportY: 0.03, approach: [3.8, 3.2] },
    { index: 21, name: "Breakroom cafe table", zone: 3, level: "table", position: [2.8, 0.75, 3.0], supportY: 0.75, approach: [2.2, 3.4] },
    { index: 22, name: "Breakroom terrazzo floor", zone: 3, level: "floor", position: [1.3, 0.02, 3.6], supportY: 0.02, approach: [1.3, 3.3] },
    { index: 23, name: "Office central aisle", zone: 3, level: "floor", position: [0.1, 0.02, 2.2], supportY: 0.02, approach: [0.1, 3.0] },
  ],
  things: OFFICE_THINGS,
  view: { target: [0, 1.15, 0], distance: 15.2 },
  buildDecor: buildOfficeDecor,
};
