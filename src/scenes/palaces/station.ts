// Author: Prof Ash (ash@keyexchange.org)
import type { PalaceDefinition, StationSpec } from "../palaceTypes.ts";
import { buildStationDecor } from "./stationDecor.ts";
import { STATION_THINGS } from "./stationThings.ts";

const STATIONS: readonly StationSpec[] = [
  // Zone 0: Ticket hall (North, West -> East)
  { index: 0, name: "Ticket hall mat", zone: 0, level: "floor", position: [-5.6, 0.02, -2.35], supportY: 0.02, approach: [-4.8, -2.2] },
  { index: 1, name: "Newsstand shelf", zone: 0, level: "shelf", position: [-5.1, 1.42, -3.2], supportY: 1.42, scale: 0.85, approach: [-4.1, -2.5] },
  { index: 2, name: "Ticket booth counter", zone: 0, level: "table", position: [-3.2, 0.92, -3.2], supportY: 0.92, approach: [-3.0, -2.3] },
  { index: 3, name: "Station clock ledge", zone: 0, level: "overhead", position: [-1.2, 2.85, -3.7], supportY: 2.85, scale: 0.9, approach: [-1.2, -2.4] },
  { index: 4, name: "Parcel scale tray", zone: 0, level: "table", position: [0.6, 0.72, -3.3], supportY: 0.72, approach: [0.6, -2.3] },
  { index: 5, name: "Departure board top", zone: 0, level: "overhead", position: [2.6, 2.55, -3.5], supportY: 2.55, scale: 0.9, approach: [2.6, -2.3] },

  // Zone 1: Platform one (East side, North -> South)
  { index: 6, name: "Platform one entrance", zone: 1, level: "floor", position: [4.2, 0.22, -2.85], supportY: 0.22, approach: [4.1, -2.1] },
  { index: 7, name: "Canopy beam east", zone: 1, level: "overhead", position: [3.5, 2.68, -1.5], supportY: 2.68, scale: 0.9, approach: [4.3, -1.4] },
  { index: 8, name: "Coffee cart counter", zone: 1, level: "table", position: [5.4, 0.88, -0.7], supportY: 0.88, approach: [4.6, -0.6] },
  { index: 9, name: "Locomotive cab roof", zone: 1, level: "shelf", position: [2.6, 1.72, 0.95], supportY: 1.72, scale: 0.9, approach: [4.6, 0.9] },
  { index: 10, name: "Signal post pad", zone: 1, level: "floor", position: [5.1, 0.22, 3.0], supportY: 0.22, approach: [4.5, 2.6] },
  { index: 11, name: "Mail crate stack", zone: 1, level: "table", position: [3.5, 0.78, 3.4], supportY: 0.78, approach: [3.4, 2.8] },

  // Zone 2: Platform two (South side, East -> West)
  { index: 12, name: "Shelter roof ledge", zone: 2, level: "shelf", position: [1.8, 1.98, 4.1], supportY: 1.98, scale: 0.9, approach: [1.8, 3.0] },
  { index: 13, name: "Waiting shelter bench", zone: 2, level: "table", position: [0.0, 0.68, 3.8], supportY: 0.68, approach: [0.0, 2.9] },
  { index: 14, name: "Platform two curb", zone: 2, level: "floor", position: [-2.2, 0.22, 3.8], supportY: 0.22, approach: [-2.2, 3.1] },
  { index: 15, name: "Locker bank top", zone: 2, level: "shelf", position: [-4.8, 1.58, 3.8], supportY: 1.58, scale: 0.9, approach: [-4.1, 3.1] },
  { index: 16, name: "South stair landing", zone: 2, level: "shelf", position: [-3.0, 1.25, 2.8], supportY: 1.25, scale: 0.9, approach: [-4.4, 2.5] },
  { index: 17, name: "Trackside buffer stop", zone: 2, level: "floor", position: [-5.75, 0.22, 0.95], supportY: 0.22, approach: [-4.9, 1.7] },

  // Zone 3: Footbridge (West -> Center, South -> North)
  { index: 18, name: "Footbridge arch", zone: 3, level: "overhead", position: [-4.4, 2.92, 1.5], supportY: 2.92, scale: 0.9, approach: [-4.6, 1.1] },
  { index: 19, name: "Footbridge deck", zone: 3, level: "overhead", position: [-4.4, 2.25, 0.2], supportY: 2.25, scale: 0.9, approach: [-4.3, 0.1] },
  { index: 20, name: "North stair landing", zone: 3, level: "shelf", position: [-3.2, 1.25, -1.3], supportY: 1.25, scale: 0.9, approach: [-3.1, -0.8] },
  { index: 21, name: "Carriage roof rack", zone: 3, level: "overhead", position: [-0.7, 2.26, 0.95], supportY: 2.26, scale: 0.9, approach: [-1.4, -0.6] },
  { index: 22, name: "Luggage trolley deck", zone: 3, level: "table", position: [0.2, 0.56, -0.6], supportY: 0.56, approach: [0.2, -0.9] },
  { index: 23, name: "Platform one bench", zone: 3, level: "table", position: [1.8, 0.68, -1.4], supportY: 0.68, approach: [1.8, -0.9] },
];

export const stationPalace: PalaceDefinition = {
  id: 6,
  slug: "station",
  title: "Train Station",
  subtitle: "Ticket hall, platform one, platform two, footbridge",
  interior: false,
  theme: {
    skyTop: "#4f8fd6",
    skyBottom: "#f5d7b0",
    fogColor: "#eddcc8",
    fogDensity: 0.012,
    ambientColor: "#fff4e2",
    groundColor: "#8c7a66",
    keyLightColor: "#fff2d6",
    rimLightColor: "#9cc4f0",
    accentHex: "#d94a38",
    exposure: 1.12,
  },
  zones: ["Ticket hall", "Platform one", "Platform two", "Footbridge"],
  stations: STATIONS,
  things: STATION_THINGS,
  view: { target: [0, 0.8, 0.1], distance: 15.2 },
  buildDecor: buildStationDecor,
};
