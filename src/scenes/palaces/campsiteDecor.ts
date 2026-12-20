/**
 * Forest Campsite decor (palace 9): tall conifers with natural branches, tents,
 * glowing campfire with log seats, tree stumps, cool box, woodpile, picnic table,
 * strung hammock, washing line, wooden signpost, dock, and pointed cedar canoe
 * floating in the mountain lake.
 * Author: Prof Ash (ash@keyexchange.org)
 */

import * as THREE from "three";
import type { ModelKit } from "../models.ts";
import { onRing } from "../geom.ts";

const GRASS_MAIN = "#5d8c46";
const GRASS_DARK = "#487136";
const DIRT_TRAIL = "#b89668";
const PEBBLE_SHORE = "#c7b698";
const LAKE_WATER = "#2b86a8";
const LAKE_DEEP = "#1f6a8a";
const PINE_TRUNK = "#634028";
const BARK_DARK = "#4d301d";
const WOOD_RING = "#d9b98b";
const PINE_NEEDLE_A = "#2c6134";
const PINE_NEEDLE_B = "#397540";
const PINE_NEEDLE_C = "#23502b";
const TIMBER_LIGHT = "#a87644";
const TIMBER_MID = "#855730";
const TIMBER_DARK = "#5c3b20";
const STONE_LIGHT = "#9c9890";
const STONE_DARK = "#736f68";
const TENT_ORANGE = "#d96528";
const TENT_CREAM = "#f0e2c8";
const TENT_TEAL = "#1f7a8c";
const CANOE_RED = "#b8352a";

function addPineTree(kit: ModelKit, parent: THREE.Object3D, x: number, z: number, scale = 1): void {
  const g = kit.group(parent, [x, 0, z]);
  g.scale.setScalar(scale);
  kit.cyl(g, PINE_TRUNK, [0, 0.7, 0], 0.14, 0.2, 1.4, { seg: 10 });
  kit.cone(g, PINE_NEEDLE_C, [0, 1.45, 0], 0.95, 1.45, { seg: 9, mat: { flat: true } });
  kit.cone(g, PINE_NEEDLE_A, [0, 2.25, 0], 0.78, 1.35, { seg: 9, mat: { flat: true } });
  kit.cone(g, PINE_NEEDLE_B, [0, 2.95, 0], 0.56, 1.15, { seg: 9, mat: { flat: true } });
}

/** Natural pine tree with a sturdy horizontal low branch supporting an overhead station at [bx, by, bz]. */
function addBranchPine(
  kit: ModelKit,
  parent: THREE.Object3D,
  trunkX: number,
  trunkZ: number,
  bx: number,
  by: number,
  bz: number,
): void {
  kit.cyl(parent, PINE_TRUNK, [trunkX, (by + 1.3) / 2, trunkZ], 0.15, 0.22, by + 1.3, { seg: 10 });
  // Canopy sits high above the branch (slim alpine spruce silhouette so it never blocks the clearing)
  kit.cone(parent, PINE_NEEDLE_C, [trunkX, by + 1.25, trunkZ], 0.64, 1.2, { seg: 9, mat: { flat: true } });
  kit.cone(parent, PINE_NEEDLE_A, [trunkX, by + 1.9, trunkZ], 0.48, 1.05, { seg: 9, mat: { flat: true } });
  // Natural curved bough from trunk to branch perch
  kit.tube(
    parent,
    PINE_TRUNK,
    [
      [trunkX, by - 0.35, trunkZ],
      [(trunkX + bx) / 2, by - 0.08, (trunkZ + bz) / 2],
      [bx, by - 0.05, bz],
    ],
    0.095,
  );
  // Mossy broad branch fork pad at exact top = by
  kit.cyl(parent, PINE_TRUNK, [bx, by - 0.05, bz], 0.34, 0.28, 0.1, { seg: 10 });
  kit.disc(parent, "#4f7a38", [bx, by + 0.002, bz], 0.28);
}

/** Realistic cut tree stump with bark ridges, flared roots, and warm wood-ring top at height h. */
function addTreeStump(kit: ModelKit, parent: THREE.Object3D, x: number, z: number, h: number, r = 0.42): void {
  const g = kit.group(parent, [x, 0, z]);
  kit.cyl(g, BARK_DARK, [0, h / 2, 0], r, r * 1.22, h, { seg: 12, mat: { flat: true } });
  kit.disc(g, WOOD_RING, [0, h + 0.003, 0], r * 0.88);
  kit.torus(g, TIMBER_LIGHT, [0, h + 0.004, 0], r * 0.55, 0.015, { rot: [Math.PI / 2, 0, 0], shadow: false });
  for (let i = 0; i < 4; i += 1) {
    const a = (i / 4) * Math.PI * 2 + 0.4;
    kit.sphere(g, BARK_DARK, onRing(r * 1.15, a, 0.08, 0, 0), 0.14, {
      scale: [1.2, 0.65, 1],
      seg: 8,
      mat: { flat: true },
    });
  }
}

/** Pointed red cedar canoe floating in the lake with hollow interior, gunwales, and wooden seats. */
function addFloatingCanoe(kit: ModelKit, parent: THREE.Object3D, x: number, z: number, rotY: number): void {
  const g = kit.group(parent, [x, 0.02, z], [0, rotY, 0]);
  // Pointed hull profile extruded vertically
  const outerHull: ReadonlyArray<readonly [number, number]> = [
    [0, 1.15],
    [0.24, 0.72],
    [0.34, 0.22],
    [0.34, -0.22],
    [0.24, -0.72],
    [0, -1.15],
    [-0.24, -0.72],
    [-0.34, -0.22],
    [-0.34, 0.22],
    [-0.24, 0.72],
  ];
  kit.extrude(g, CANOE_RED, [0, 0.12, 0], outerHull, 0.24, { rot: [Math.PI / 2, 0, 0], bevel: 0.03 });
  // Recessed cedar interior floor
  const innerHull = outerHull.map(([hx, hz]) => [hx * 0.82, hz * 0.84] as const);
  kit.extrude(g, "#7c4a26", [0, 0.18, 0], innerHull, 0.14, { rot: [Math.PI / 2, 0, 0], bevel: 0.01 });
  // Light cedar gunwale trim & pointed bow/stern decks
  kit.cone(g, TIMBER_LIGHT, [0, 0.28, 0.96], 0.16, 0.34, { rot: [Math.PI / 2, 0, 0], seg: 4 });
  kit.cone(g, TIMBER_LIGHT, [0, 0.28, -0.96], 0.16, 0.34, { rot: [-Math.PI / 2, 0, 0], seg: 4 });
  // Two wooden thwart seats across the canoe
  kit.rbox(g, TIMBER_LIGHT, [0, 0.25, 0.36], [0.58, 0.035, 0.16], 0.01);
  kit.rbox(g, TIMBER_LIGHT, [0, 0.25, -0.36], [0.58, 0.035, 0.16], 0.01);
  kit.rbox(g, TIMBER_MID, [0, 0.24, 0], [0.62, 0.03, 0.07], 0.01);
  // Small cedar paddle resting diagonally inside the canoe
  kit.cyl(g, "#b45309", [0.04, 0.29, 0.05], 0.018, 0.018, 1.1, { rot: [Math.PI / 2, 0, 0.14], seg: 8 });
  kit.rbox(g, "#9a3412", [-0.04, 0.29, -0.52], [0.14, 0.025, 0.28], 0.008, { rot: [0, 0.14, 0] });
}

function addBoulder(kit: ModelKit, parent: THREE.Object3D, x: number, z: number, r: number, color = STONE_LIGHT): void {
  kit.sphere(parent, color, [x, r * 0.45, z], r, { scale: [1.15, 0.7, 1.0], seg: 10, mat: { flat: true, rough: 0.88 } });
}

export function buildCampsiteDecor(kit: ModelKit): THREE.Group {
  const root = new THREE.Group();

  // ---- Ground: sunlit meadow grass, outer forest skirt, dirt clearing, and eastern lake ----
  kit.box(root, GRASS_MAIN, [-1.4, -0.15, 0], [11.2, 0.3, 12.2]);
  kit.box(root, GRASS_DARK, [0, -0.32, 0], [20.0, 0.3, 18.0]);

  // Eastern mountain lake
  kit.box(root, LAKE_DEEP, [6.6, -0.2, 0], [6.6, 0.24, 15.0]);
  kit.box(root, LAKE_WATER, [6.5, -0.05, 0], [6.2, 0.1, 14.0], {
    mat: { rough: 0.16, metal: 0.16 },
    shadow: false,
  });
  kit.plane(root, "#5bb4d1", [5.2, 0.008, -1.6], 1.5, 0.14);
  kit.plane(root, "#5bb4d1", [6.1, 0.008, 3.3], 1.6, 0.12);

  // Sandy pebble shoreline
  kit.cyl(root, PEBBLE_SHORE, [3.1, 0.02, 0.6], 1.35, 1.45, 0.04, { seg: 20, scale: [0.85, 1, 2.8] });
  kit.cyl(root, PEBBLE_SHORE, [3.2, 0.02, -2.5], 1.1, 1.2, 0.04, { seg: 16, scale: [0.9, 1, 1.5] });

  // Packed-dirt hiking trail & campfire clearing
  kit.disc(root, DIRT_TRAIL, [0.2, 0.012, -0.4], 2.2);
  kit.plane(root, DIRT_TRAIL, [2.6, 0.011, 3.5], 2.4, 1.2);
  kit.plane(root, DIRT_TRAIL, [-2.2, 0.011, 2.2], 2.6, 1.2);
  kit.plane(root, DIRT_TRAIL, [-3.3, 0.011, -0.4], 1.6, 4.4);
  kit.plane(root, DIRT_TRAIL, [-0.5, 0.011, -2.8], 4.8, 1.4);

  // Perimeter conifer forest framing the campsite
  const trees: ReadonlyArray<readonly [number, number, number]> = [
    [-6.6, -4.8, 1.25],
    [-4.2, -5.8, 1.3],
    [-0.9, -6.4, 1.1],
    [1.6, -5.8, 1.25],
    [4.4, -5.4, 1.1],
    [-6.8, -1.8, 1.2],
    [-6.9, 1.5, 1.15],
    [-6.2, 4.6, 1.22],
    [-4.1, 5.8, 1.05],
  ];
  for (const [tx, tz, ts] of trees) {
    addPineTree(kit, root, tx, tz, ts);
  }
  addBoulder(kit, root, -5.6, -0.8, 0.42);
  addBoulder(kit, root, -5.8, 2.8, 0.38, STONE_DARK);
  addBoulder(kit, root, 2.2, -4.4, 0.46);

  // ---- Zone 0: Trailhead ----
  // Flat stepping stone at start of trail (station 0 at [3.4, 0.06, 3.8])
  kit.cyl(root, STONE_LIGHT, [3.4, 0.03, 3.8], 0.62, 0.68, 0.06, { seg: 10, mat: { flat: true } });

  // Natural mossy alpine spruce with sturdy low branch (station 1 at [2.1, 2.25, 3.1], trunk clear of campfire sightline)
  addBranchPine(kit, root, 1.65, 3.45, 2.1, 2.25, 3.1);

  // Hewn split-log hiker bench (station 2 at [1.2, 0.50, 4.0])
  kit.cyl(root, TIMBER_MID, [1.2, 0.36, 4.0], 0.18, 0.18, 1.48, { rot: [0, 0, Math.PI / 2], seg: 10 });
  kit.rbox(root, TIMBER_LIGHT, [1.2, 0.47, 4.0], [1.46, 0.06, 0.46], 0.02);
  kit.cyl(root, BARK_DARK, [0.68, 0.17, 4.0], 0.14, 0.16, 0.34, { seg: 10 });
  kit.cyl(root, BARK_DARK, [1.72, 0.17, 4.0], 0.14, 0.16, 0.34, { seg: 10 });

  // Rustic wooden trailhead map kiosk with double-sided park map board (station 3 at [-1.0, 1.24, 4.1])
  kit.rbox(root, TIMBER_MID, [-1.0, 0.59, 4.1], [1.24, 1.18, 0.62], 0.03);
  kit.rbox(root, TIMBER_LIGHT, [-1.0, 1.21, 4.1], [1.34, 0.06, 0.7], 0.02);
  // Framed map boards on both north and south faces of the kiosk
  for (const [mz, dz] of [[3.77, -0.02], [4.43, 0.02]] as const) {
    kit.box(root, "#f5ecd4", [-1.0, 0.72, mz], [0.92, 0.62, 0.03], { shadow: false });
    kit.box(root, "#5c8c4a", [-1.14, 0.76, mz + dz], [0.36, 0.28, 0.015], { shadow: false });
    kit.box(root, "#3b8ea5", [-0.74, 0.7, mz + dz], [0.26, 0.44, 0.015], { shadow: false });
  }

  // Classic wooden trail signpost with pointed arrow boards + neighboring cedar branch (station 4 at [-2.1, 2.18, 2.7])
  kit.cyl(root, TIMBER_DARK, [-1.55, 0.92, 2.35], 0.075, 0.09, 1.84, { seg: 10 });
  kit.box(root, "#f0dfc0", [-1.15, 1.55, 2.35], [0.76, 0.18, 0.05]);
  kit.cone(root, "#f0dfc0", [-0.72, 1.55, 2.35], 0.11, 0.16, { rot: [0, 0, -Math.PI / 2], seg: 4 });
  kit.box(root, "#e5cfa6", [-1.92, 1.28, 2.35], [0.72, 0.18, 0.05], { rot: [0, 0.25, 0] });
  addBranchPine(kit, root, -2.85, 2.35, -2.1, 2.18, 2.7);

  // Cut pine tree stump (station 5 at [-3.2, 0.62, 3.6])
  addTreeStump(kit, root, -3.2, 3.6, 0.62, 0.44);

  // ---- Zone 1: Tents ----
  // Woven camp welcome mat (station 6 at [-4.2, 0.04, 1.8])
  kit.rbox(root, "#c98b4e", [-4.2, 0.02, 1.8], [1.1, 0.04, 0.82], 0.015);
  kit.plane(root, "#8c3b2b", [-4.2, 0.042, 1.8], 0.9, 0.62);

  // Orange canvas A-frame tent with ridge pole & guy ropes (station 7 at [-5.2, 2.15, 0.9])
  const tentA = kit.group(root, [-5.3, 0, 1.0]);
  kit.box(tentA, TIMBER_DARK, [0, 0.06, 0], [1.75, 0.12, 1.95]);
  kit.extrude(
    tentA,
    TENT_ORANGE,
    [0, 0.12, 0],
    [
      [-0.82, 0],
      [0.82, 0],
      [0.24, 1.96],
      [-0.24, 1.96],
    ],
    1.85,
    { bevel: 0.03 },
  );
  kit.box(tentA, TENT_CREAM, [0.42, 0.68, 0.94], [0.58, 1.1, 0.04]);
  kit.box(tentA, "#3a2b22", [0.42, 0.6, 0.965], [0.34, 0.92, 0.02], { shadow: false });
  kit.rbox(tentA, TIMBER_MID, [0.1, 2.11, -0.1], [0.64, 0.08, 1.98], 0.02);
  // Guy ropes & stakes
  kit.tube(tentA, "#e6d8bc", [[0.65, 0.9, 0.7], [1.05, 0.04, 0.95]], 0.012);
  kit.tube(tentA, "#e6d8bc", [[0.65, 0.9, -0.7], [1.05, 0.04, -0.95]], 0.012);

  // Blue-and-white insulated camp cool box (station 8 at [-4.4, 0.58, -0.3])
  kit.rbox(root, "#1d6fa5", [-4.4, 0.25, -0.3], [0.84, 0.5, 0.56], 0.04);
  kit.rbox(root, "#f8fafc", [-4.4, 0.54, -0.3], [0.88, 0.08, 0.6], 0.025);
  kit.box(root, "#cbd5e1", [-4.4, 0.48, -0.01], [0.14, 0.08, 0.03]);
  for (const sx of [-0.45, 0.45]) {
    kit.rbox(root, "#f8fafc", [-4.4 + sx, 0.34, -0.3], [0.05, 0.14, 0.22], 0.015);
  }

  // Strung canvas hammock slung between two sturdy timber posts with bark (station 9 at [-2.4, 0.80, -0.2])
  kit.cyl(root, BARK_DARK, [-2.4, 0.64, -1.25], 0.09, 0.12, 1.28, { seg: 10 });
  kit.cyl(root, BARK_DARK, [-2.4, 0.64, 0.85], 0.09, 0.12, 1.28, { seg: 10 });
  kit.tube(root, "#d4c3a3", [[-2.4, 1.12, -1.22], [-2.4, 0.82, -0.8]], 0.022);
  kit.tube(root, "#d4c3a3", [[-2.4, 1.12, 0.82], [-2.4, 0.82, 0.4]], 0.022);
  kit.rbox(root, "#e8d5b5", [-2.4, 0.77, -0.2], [0.78, 0.06, 1.25], 0.025);
  kit.plane(root, "#c95838", [-2.4, 0.802, -0.2], 0.66, 0.22);
  kit.plane(root, "#2a7b88", [-2.4, 0.802, 0.08], 0.66, 0.18);

  // Teal dome tent on timber deck porch (station 10 at [-4.7, 0.14, -2.4])
  kit.rbox(root, TIMBER_LIGHT, [-5.0, 0.07, -2.7], [1.9, 0.14, 1.85], 0.03);
  kit.dome(root, TENT_TEAL, [-5.4, 0.14, -3.0], 0.72);
  kit.torus(root, "#e2e8f0", [-5.4, 0.14, -3.0], 0.73, 0.02, { arc: Math.PI });
  kit.torus(root, "#e2e8f0", [-5.4, 0.14, -3.0], 0.73, 0.02, { rot: [0, Math.PI / 2, 0], arc: Math.PI });

  // Stacked split-log woodpile under a forest-green canvas tarp (station 11 at [-4.6, 1.18, -3.9])
  for (let row = 0; row < 4; row += 1) {
    for (let col = 0; col < 4; col += 1) {
      kit.cyl(root, (row + col) % 2 === 0 ? TIMBER_MID : BARK_DARK, [-4.95 + col * 0.24, 0.14 + row * 0.25, -3.9], 0.11, 0.11, 0.72, {
        rot: [Math.PI / 2, 0, 0],
        seg: 8,
      });
    }
  }
  kit.rbox(root, "#3d6b4c", [-4.6, 1.14, -3.9], [1.06, 0.08, 0.82], 0.03);

  // ---- Zone 2: Campfire circle ----
  // Roofed timber firewood rack (station 12 at [-2.7, 1.28, -4.1])
  kit.box(root, TIMBER_DARK, [-3.22, 0.62, -4.1], [0.1, 1.24, 0.66]);
  kit.box(root, TIMBER_DARK, [-2.18, 0.62, -4.1], [0.1, 1.24, 0.66]);
  for (let row = 0; row < 3; row += 1) {
    for (let col = 0; col < 4; col += 1) {
      kit.cyl(root, row % 2 === 0 ? TIMBER_MID : TIMBER_LIGHT, [-3.02 + col * 0.22, 0.16 + row * 0.2, -4.1], 0.09, 0.09, 0.56, {
        rot: [Math.PI / 2, 0, 0],
        seg: 8,
      });
    }
  }
  kit.rbox(root, TIMBER_LIGHT, [-2.7, 1.25, -4.1], [1.24, 0.06, 0.78], 0.02);

  // Stone-ringed glowing campfire (center at [0.15, 0, -0.5])
  for (let i = 0; i < 10; i += 1) {
    const a = (i / 10) * Math.PI * 2;
    kit.sphere(root, i % 2 === 0 ? STONE_LIGHT : STONE_DARK, onRing(0.52, a, 0.12, 0.15, -0.5), 0.15, {
      scale: [1.1, 0.75, 1],
      seg: 8,
      mat: { flat: true },
    });
  }
  kit.disc(root, "#3b2c24", [0.15, 0.025, -0.5], 0.46);
  kit.cyl(root, TIMBER_DARK, [0.15, 0.14, -0.5], 0.06, 0.07, 0.66, { rot: [0, 0.5, Math.PI / 2 - 0.15], seg: 8 });
  kit.cyl(root, TIMBER_DARK, [0.15, 0.14, -0.5], 0.06, 0.07, 0.66, { rot: [0, -0.8, Math.PI / 2 - 0.15], seg: 8 });
  kit.cone(root, "#ff6a00", [0.15, 0.36, -0.5], 0.22, 0.48, {
    seg: 8,
    shadow: false,
    mat: { emissive: "#ff5500", emissiveIntensity: 0.9, flat: true },
  });
  kit.cone(root, "#ffbe0b", [0.15, 0.34, -0.5], 0.13, 0.36, {
    seg: 8,
    shadow: false,
    mat: { emissive: "#ffd166", emissiveIntensity: 1.0, flat: true },
  });

  // Hewn split-log campfire seat (station 13 at [-0.85, 0.44, -0.55]) + second log bench south of fire
  kit.cyl(root, TIMBER_MID, [-0.85, 0.28, -0.55], 0.2, 0.2, 1.35, { rot: [Math.PI / 2, 0, 0], seg: 10 });
  kit.rbox(root, TIMBER_LIGHT, [-0.85, 0.41, -0.55], [0.44, 0.06, 1.36], 0.02);
  kit.cyl(root, BARK_DARK, [0.15, 0.2, 0.65], 0.18, 0.18, 1.28, { rot: [0, 0, Math.PI / 2], seg: 10 });

  // Natural pine tree with sturdy low lookout bough shading the picnic table (station 14 at [-0.2, 2.38, -3.2])
  addBranchPine(kit, root, -1.05, -3.35, -0.2, 2.38, -3.2);

  // Classic park wooden picnic table (station 15 at [0.0, 0.80, -3.6])
  kit.rbox(root, TIMBER_LIGHT, [0.0, 0.77, -3.6], [1.7, 0.06, 0.88], 0.02);
  kit.rbox(root, TIMBER_MID, [0.0, 0.42, -2.92], [1.65, 0.06, 0.32], 0.02);
  kit.rbox(root, TIMBER_MID, [0.0, 0.42, -4.28], [1.65, 0.06, 0.32], 0.02);
  for (const sx of [-0.62, 0.62]) {
    kit.box(root, TIMBER_DARK, [sx, 0.38, -3.6], [0.09, 0.76, 1.25]);
  }

  // Flat hearthstone apron beside campfire (station 16 at [1.25, 0.06, -0.45])
  kit.cyl(root, STONE_LIGHT, [1.25, 0.03, -0.45], 0.58, 0.64, 0.06, { seg: 10, mat: { flat: true } });

  // Pine tree with strung camp washing line & low branch (station 17 at [1.8, 2.18, -2.2])
  addBranchPine(kit, root, 2.4, -2.65, 1.8, 2.18, -2.2);
  // Washing line strung from this pine to the picnic pine with colorful camp laundry!
  kit.tube(root, "#f0e6d2", [[-1.0, 1.85, -3.3], [0.7, 1.66, -2.95], [2.35, 1.85, -2.65]], 0.014);
  kit.rbox(root, "#e11d48", [0.15, 1.48, -3.05], [0.34, 0.42, 0.04], 0.01);
  kit.rbox(root, "#2563eb", [0.75, 1.46, -2.94], [0.36, 0.36, 0.04], 0.01);
  kit.rbox(root, "#facc15", [1.28, 1.54, -2.84], [0.24, 0.32, 0.04], 0.01);

  // ---- Zone 3: Lakeside ----
  // Flat-topped granite lakefront boulder (station 18 at [3.4, 0.72, -3.2])
  kit.cyl(root, STONE_LIGHT, [3.4, 0.36, -3.2], 0.62, 0.78, 0.72, { seg: 9, mat: { flat: true, rough: 0.88 } });

  // Thick weathered lakeside cedar stump (station 19 at [4.3, 0.64, -1.4])
  addTreeStump(kit, root, 4.3, -1.4, 0.64, 0.46);

  // Stepped natural granite shoreline outcrop (station 20 at [3.6, 1.22, -0.2])
  kit.cyl(root, STONE_DARK, [3.6, 0.34, -0.2], 0.54, 0.62, 0.68, { seg: 8, mat: { flat: true, rough: 0.88 } });
  kit.cyl(root, STONE_LIGHT, [3.6, 0.94, -0.2], 0.44, 0.52, 0.56, { seg: 8, mat: { flat: true, rough: 0.88 } });
  kit.disc(root, "#6e8a52", [3.6, 1.222, -0.2], 0.36);

  // Pebble beach landing (station 21 at [2.9, 0.04, 0.9])
  kit.cyl(root, PEBBLE_SHORE, [2.9, 0.02, 0.9], 0.58, 0.62, 0.04, { seg: 16 });
  addBoulder(kit, root, 2.15, 1.45, 0.22, STONE_DARK);

  // Weathered wooden fishing pier over the turquoise lake (station 22 at [4.6, 0.24, 0.8])
  kit.rbox(root, TIMBER_MID, [4.75, 0.2, 0.8], [2.45, 0.08, 1.48], 0.02);
  for (const px of [3.7, 4.75, 5.8]) {
    for (const pz of [0.22, 1.38]) {
      kit.cyl(root, TIMBER_DARK, [px, -0.02, pz], 0.085, 0.095, 0.5, { seg: 8 });
    }
  }
  // Stout dock mooring piling with coiled hemp rope (station 23 at [4.6, 1.28, 2.8])
  kit.cyl(root, BARK_DARK, [4.6, 0.62, 2.8], 0.22, 0.25, 1.24, { seg: 12 });
  kit.disc(root, WOOD_RING, [4.6, 1.282, 2.8], 0.2);
  kit.rbox(root, TIMBER_LIGHT, [4.6, 1.25, 2.8], [0.46, 0.06, 0.46], 0.02);
  kit.torus(root, "#d4b483", [4.6, 0.82, 2.8], 0.26, 0.045, { rot: [Math.PI / 2, 0, 0] });
  kit.torus(root, "#c4a06d", [4.6, 0.9, 2.8], 0.25, 0.042, { rot: [Math.PI / 2, 0, 0] });

  // Pointed red cedar canoe floating IN THE LAKE right beside the dock & piling, tied with rope!
  addFloatingCanoe(kit, root, 5.7, 2.8, 0.25);
  kit.tube(root, "#d4b483", [[4.6, 0.85, 2.8], [5.1, 0.48, 2.55], [5.45, 0.28, 2.0]], 0.018);

  // Warm campfire & lakeside dusk glow (no shadows)
  const fireLight = new THREE.PointLight("#ff8c3a", 2.0, 9);
  fireLight.position.set(0.15, 0.9, -0.5);
  root.add(fireLight);

  const campGlow = new THREE.PointLight("#ffe39e", 0.75, 8);
  campGlow.position.set(-1.0, 1.8, 3.6);
  root.add(campGlow);

  return root;
}
