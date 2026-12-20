import type * as THREE from "three";
import type { ModelKit } from "./models.ts";

/** A point in palace space. +Y is up, the floor is y = 0, one unit is roughly 1 metre / 2. */
export type Vec3 = readonly [number, number, number];

/** How high a station sits. Used for the legend and for test checks on the support surface. */
export type StationLevel = "floor" | "table" | "shelf" | "overhead";

export interface StationSpec {
  /** 0..23, the walking order (clockwise). */
  index: number;
  /** A specific spot, for example "Front door mat" or "Bookshelf top". */
  name: string;
  /** 0..3, which of the four zones the station belongs to (index / 6). */
  zone: number;
  level: StationLevel;
  /** Where the base of a placed thing rests: on top of the supporting surface. */
  position: Vec3;
  /**
   * Top of the modelled surface that holds the thing (y). For "overhead" stations that hang
   * from something (lamp, branch, beam) this is the y of that fixture's underside or hook.
   */
  supportY: number;
  /** Optional scale for things left here (default 1). Use 0.7 to 0.85 on narrow shelves. */
  scale?: number;
  /**
   * Floor spot [x, z] where a visitor stands to look at this station. The walking path ribbon
   * runs through these points, so keep them in open floor (not under furniture). Defaults to
   * the station's own x and z.
   */
  approach?: readonly [number, number];
}

export interface ThingSpec {
  /** 0..23 */
  index: number;
  name: string;
  kind: "character" | "object";
  /** Main colour, used for the tray swatch. */
  color: string;
  /**
   * Build the model with its base centred on the origin, resting on y = 0, facing +Z.
   * Target size: about 0.55 to 0.9 units tall and no wider than 0.8 units.
   */
  build(kit: ModelKit): THREE.Object3D;
}

export interface PalaceTheme {
  skyTop: string;
  skyBottom: string;
  fogColor: string;
  /** FogExp2 density. Interiors usually 0.012 to 0.02, exteriors 0.015 to 0.03. */
  fogDensity: number;
  ambientColor: string;
  groundColor: string;
  keyLightColor: string;
  rimLightColor: string;
  /** Path ribbon, chevrons, markers and trail. */
  accentHex: string;
  /** Exposure tweak for the renderer, 0.9 to 1.3 (default 1.1). */
  exposure?: number;
}

export interface PalaceDefinition {
  id: number;
  slug: string;
  title: string;
  /** One short line, for example "Hall, living room, stairs, bedroom". */
  subtitle: string;
  interior: boolean;
  theme: PalaceTheme;
  /** Four zone names in walking order. */
  zones: readonly [string, string, string, string];
  stations: readonly StationSpec[];
  things: readonly ThingSpec[];
  /** Orbit camera target and distance for the default overview. */
  view: { target: Vec3; distance: number };
  /**
   * Build all decor (floors, walls, furniture, fixtures, buildings, trees ...).
   * Walls that should vanish when the camera is outside them carry
   * `userData.cutaway = [nx, nz]` (outward normal on the floor plane).
   */
  buildDecor(kit: ModelKit): THREE.Group;
}
