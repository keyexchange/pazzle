import type { PalaceDefinition, StationSpec, ThingSpec } from "./palaceTypes.ts";
import { campsitePalace } from "./palaces/campsite.ts";
import { classroomPalace } from "./palaces/classroom.ts";
import { harborPalace } from "./palaces/harbor.ts";
import { homePalace } from "./palaces/home.ts";
import { kitchenPalace } from "./palaces/kitchen.ts";
import { marketPalace } from "./palaces/market.ts";
import { museumPalace } from "./palaces/museum.ts";
import { officePalace } from "./palaces/office.ts";
import { parkPalace } from "./palaces/park.ts";
import { stationPalace } from "./palaces/station.ts";

export type { PalaceDefinition, StationSpec, ThingSpec } from "./palaceTypes.ts";

/** The ten memory palaces, ids 0..9 in protocol order (ADR-0004). */
export const PALACES: readonly PalaceDefinition[] = [
  homePalace,
  kitchenPalace,
  classroomPalace,
  officePalace,
  marketPalace,
  parkPalace,
  stationPalace,
  harborPalace,
  museumPalace,
  campsitePalace,
];

export const STATIONS_PER_PALACE = 24;
export const THINGS_PER_PALACE = 24;

/** What a placed thing does. Index = `action` in a palace move. */
export const ACTION_LABELS = [
  { id: 0, name: "Stand", key: "1", hint: "Stays upright" },
  { id: 1, name: "Spin", key: "2", hint: "Turns on the spot" },
  { id: 2, name: "Hop", key: "3", hint: "Bounces up and down" },
  { id: 3, name: "Topple", key: "4", hint: "Falls over on its side" },
  { id: 4, name: "Grow", key: "5", hint: "Swells to a bigger size" },
  { id: 5, name: "Float", key: "6", hint: "Hovers in the air" },
] as const;

/** Glow colour. Index = `tint` in a palace move. */
export const TINT_LABELS = [
  { id: 0, name: "Gold", key: "Z", color: "#f5b014" },
  { id: 1, name: "Rose", key: "X", color: "#f0507a" },
  { id: 2, name: "Sea", key: "C", color: "#1fb5d6" },
  { id: 3, name: "Leaf", key: "V", color: "#4cc35a" },
] as const;

/** Camera vantage names. Index = `view` (same quantizer as the v1 sector). */
export const VIEW_LABELS = [
  "North, low",
  "East, low",
  "South, low",
  "West, low",
  "North, high",
  "East, high",
  "South, high",
  "West, high",
] as const;

export const LEVEL_LABELS = {
  floor: "Floor",
  table: "Table height",
  shelf: "Shelf height",
  overhead: "Overhead",
} as const;

export function getPalaceById(id: number): PalaceDefinition {
  return PALACES.find((p) => p.id === id) ?? PALACES[0]!;
}

export function stationLabel(palace: PalaceDefinition, index: number): string {
  const s = palace.stations[index];
  return s ? `${s.index + 1}. ${s.name}` : `Station ${index + 1}`;
}

export function thingLabel(palace: PalaceDefinition, index: number): string {
  return palace.things[index]?.name ?? `Thing ${index + 1}`;
}

export function zoneOf(palace: PalaceDefinition, station: StationSpec): string {
  return palace.zones[station.zone] ?? "";
}

export function thingsByKind(palace: PalaceDefinition, kind: ThingSpec["kind"]): ThingSpec[] {
  return palace.things.filter((t) => t.kind === kind);
}
