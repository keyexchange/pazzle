/**
 * Museum Hall decor (palace 8): marble rotunda, neoclassical colonnade, perimeter
 * skylight, giant dinosaur skeleton centrepiece, classical statue, glass display
 * vitrines, reception desk with sign, velvet benches, and framed paintings.
 * Author: Prof Ash (ash@keyexchange.org)
 */

import * as THREE from "three";
import type { ModelKit } from "../models.ts";
import { onRing } from "../geom.ts";

const MARBLE_LIGHT = "#f2ece1";
const MARBLE_TILE = "#e6ddd0";
const MARBLE_DARK = "#c9bfb0";
const SLATE_TRIM = "#5c5955";
const WALL_CREAM = "#ece2d2";
const WAINSCOT = "#d8cab6";
const GOLD_BRASS = "#c99b3b";
const VELVET_RED = "#8f2431";
const VELVET_TEAL = "#215a63";
const OAK_DARK = "#6b472b";
const OAK_MID = "#8b5e3c";
const GLASS_CASE = "#d4ecf5";
const BONE = "#ebe0c9";
const BONE_SHADE = "#d4c3a3";

function addColumn(kit: ModelKit, parent: THREE.Object3D, x: number, z: number, height: number): void {
  const g = kit.group(parent, [x, 0, z]);
  kit.box(g, SLATE_TRIM, [0, 0.05, 0], [0.72, 0.1, 0.72]);
  kit.box(g, MARBLE_DARK, [0, 0.14, 0], [0.64, 0.1, 0.64]);
  kit.cyl(g, MARBLE_LIGHT, [0, 0.24, 0], 0.27, 0.3, 0.1, { seg: 16 });
  kit.cyl(g, MARBLE_LIGHT, [0, 0.29 + (height - 0.56) / 2, 0], 0.2, 0.23, height - 0.56, { seg: 16 });
  // Fluted vertical ribs around shaft
  for (let i = 0; i < 6; i += 1) {
    const a = (i / 6) * Math.PI * 2;
    kit.cyl(g, MARBLE_TILE, onRing(0.205, a, 0.29 + (height - 0.56) / 2, 0, 0), 0.025, 0.028, height - 0.62, {
      seg: 6,
      shadow: false,
    });
  }
  kit.cyl(g, MARBLE_DARK, [0, height - 0.22, 0], 0.31, 0.21, 0.14, { seg: 16 });
  kit.box(g, MARBLE_LIGHT, [0, height - 0.08, 0], [0.78, 0.16, 0.78]);
}

function addRopeBarrier(kit: ModelKit, parent: THREE.Object3D, x1: number, z1: number, x2: number, z2: number): void {
  for (const [x, z] of [[x1, z1], [x2, z2]] as const) {
    kit.cyl(parent, GOLD_BRASS, [x, 0.03, z], 0.09, 0.11, 0.06, { seg: 12, mat: { metal: 0.65, rough: 0.3 } });
    kit.cyl(parent, GOLD_BRASS, [x, 0.42, z], 0.024, 0.024, 0.74, { seg: 10, mat: { metal: 0.65, rough: 0.3 } });
    kit.sphere(parent, GOLD_BRASS, [x, 0.81, z], 0.042, { seg: 10, mat: { metal: 0.7, rough: 0.28 } });
  }
  kit.tube(
    parent,
    VELVET_RED,
    [
      [x1, 0.74, z1],
      [(x1 + x2) / 2, 0.56, (z1 + z2) / 2],
      [x2, 0.74, z2],
    ],
    0.025,
    { mat: { rough: 0.85 } },
  );
}

function addPainting(
  kit: ModelKit,
  parent: THREE.Object3D,
  pos: readonly [number, number, number],
  rotY: number,
  w: number,
  h: number,
  sky: string,
  land: string,
  accent: string,
): void {
  const g = kit.group(parent, pos, [0, rotY, 0]);
  kit.box(g, GOLD_BRASS, [0, 0, 0], [w + 0.14, h + 0.14, 0.06], { mat: { metal: 0.45, rough: 0.35 } });
  kit.box(g, "#faf6ee", [0, 0, 0.025], [w + 0.04, h + 0.04, 0.03]);
  kit.box(g, sky, [0, h * 0.18, 0.04], [w - 0.04, h * 0.54, 0.015], { shadow: false });
  kit.box(g, land, [0, -h * 0.26, 0.042], [w - 0.04, h * 0.38, 0.015], { shadow: false });
  kit.sphere(g, accent, [w * 0.2, h * 0.22, 0.05], Math.min(w, h) * 0.14, { seg: 10, shadow: false });
  kit.box(g, GOLD_BRASS, [0, h / 2 + 0.14, 0.14], [w * 0.45, 0.04, 0.06], { mat: { metal: 0.6, rough: 0.3 } });
}

function addVitrine(
  kit: ModelKit,
  parent: THREE.Object3D,
  x: number,
  z: number,
  topY: number,
  baseColor: string,
  artifactColor: string,
  w = 0.92,
  d = 0.78,
): void {
  const g = kit.group(parent, [x, 0, z]);
  const glassH = Math.min(0.68, topY * 0.44);
  const baseH = topY - glassH - 0.06;
  kit.box(g, SLATE_TRIM, [0, 0.04, 0], [w + 0.06, 0.08, d + 0.06]);
  kit.box(g, baseColor, [0, 0.08 + (baseH - 0.08) / 2, 0], [w, baseH - 0.08, d]);
  kit.box(g, GOLD_BRASS, [0, baseH + 0.015, 0], [w + 0.04, 0.03, d + 0.04], { mat: { metal: 0.55, rough: 0.3 } });
  // Glass enclosure
  kit.box(g, GLASS_CASE, [0, baseH + 0.03 + glassH / 2, 0], [w - 0.08, glassH, d - 0.08], {
    mat: { opacity: 0.26, rough: 0.08, metal: 0.12 },
    shadow: false,
  });
  for (const sx of [-(w / 2 - 0.04), w / 2 - 0.04]) {
    for (const sz of [-(d / 2 - 0.04), d / 2 - 0.04]) {
      kit.cyl(g, GOLD_BRASS, [sx, baseH + 0.03 + glassH / 2, sz], 0.015, 0.015, glassH + 0.02, {
        seg: 6,
        mat: { metal: 0.65, rough: 0.28 },
      });
    }
  }
  // Velvet cushion & miniature museum artifact inside
  kit.rbox(g, VELVET_RED, [0, baseH + 0.06, 0], [w * 0.45, 0.06, d * 0.45], 0.02);
  kit.lathe(
    g,
    artifactColor,
    [0, baseH + 0.09, 0],
    [
      [0.08, 0],
      [0.14, 0.14],
      [0.11, 0.26],
      [0.06, 0.34],
      [0.09, 0.4],
    ],
    { seg: 14, mat: { rough: 0.35, metal: 0.35 } },
  );
  // Solid framed top cap at exact topY
  kit.box(g, baseColor, [0, topY - 0.03, 0], [w + 0.02, 0.06, d + 0.02]);
  kit.box(g, GOLD_BRASS, [0, topY - 0.06, 0], [w + 0.04, 0.02, d + 0.04], { mat: { metal: 0.55, rough: 0.3 } });
}

function addDinosaurCentrepiece(kit: ModelKit, parent: THREE.Object3D, x: number, z: number): void {
  // Grand tiered oval exhibit stage (base at y=0, top at y=0.24)
  kit.cyl(parent, SLATE_TRIM, [x, 0.06, z], 1.75, 1.85, 0.12, { seg: 28, scale: [1.22, 1, 0.78] });
  kit.cyl(parent, "#d8cbb6", [x, 0.18, z], 1.62, 1.7, 0.12, { seg: 28, scale: [1.22, 1, 0.78] });
  // Brass museum plaque in front of the stage
  kit.cyl(parent, GOLD_BRASS, [x, 0.4, z + 1.48], 0.025, 0.03, 0.62, { seg: 8, mat: { metal: 0.65, rough: 0.3 } });
  kit.rbox(parent, OAK_DARK, [x, 0.72, z + 1.48], [0.48, 0.22, 0.04], 0.01, { rot: [-0.4, 0, 0] });
  kit.box(parent, GOLD_BRASS, [x, 0.725, z + 1.5], [0.4, 0.15, 0.015], { rot: [-0.4, 0, 0], shadow: false });

  // Monumental dinosaur skeleton standing at least 2.65 units tall above floor!
  const g = kit.group(parent, [x, 0.24, z]);
  for (const [lx, lz] of [[-0.6, 0.36], [0.6, 0.36], [-0.52, -0.36], [0.52, -0.36]] as const) {
    kit.cyl(g, BONE, [lx, 0.58, lz], 0.08, 0.1, 1.16, { seg: 10 });
    kit.sphere(g, BONE_SHADE, [lx, 1.16, lz], 0.11, { seg: 10 });
    kit.rbox(g, BONE_SHADE, [lx, 0.05, lz + 0.06], [0.22, 0.1, 0.28], 0.025);
  }
  // Sweeping tail, high arched back, and tall neck rising to y = 2.62 (world y = 2.86!)
  kit.tube(
    g,
    BONE,
    [
      [-1.95, 1.05, -0.15],
      [-1.3, 1.22, -0.08],
      [-0.5, 1.52, 0],
      [0.45, 1.62, 0],
      [1.0, 2.15, 0.12],
      [1.32, 2.58, 0.22],
    ],
    0.09,
  );
  // Pelvis & shoulder girdle
  kit.rbox(g, BONE_SHADE, [-0.55, 1.38, 0], [0.35, 0.26, 0.62], 0.06);
  kit.rbox(g, BONE_SHADE, [0.55, 1.44, 0], [0.32, 0.28, 0.64], 0.06);
  // 7 curved ribcage arches
  for (let i = 0; i < 7; i += 1) {
    const rx = -0.45 + i * 0.16;
    kit.torus(g, BONE, [rx, 1.32, 0], 0.42, 0.038, { rot: [0, Math.PI / 2, 0] });
  }
  // Sculpted dinosaur skull high at top of neck (world y ~ 2.75..2.92)
  kit.rbox(g, BONE, [1.46, 2.56, 0.26], [0.5, 0.26, 0.28], 0.05, { rot: [0, 0.25, -0.14] });
  kit.rbox(g, BONE_SHADE, [1.54, 2.4, 0.28], [0.4, 0.09, 0.22], 0.025, { rot: [0, 0.25, -0.24] });
  kit.sphere(g, "#3d362d", [1.58, 2.6, 0.38], 0.052, { seg: 8, shadow: false });
}

function addClassicalStatue(kit: ModelKit, parent: THREE.Object3D, x: number, z: number): void {
  const g = kit.group(parent, [x, 0, z]);
  kit.box(g, SLATE_TRIM, [0, 0.08, 0], [0.84, 0.16, 0.84]);
  kit.box(g, MARBLE_LIGHT, [0, 0.56, 0], [0.68, 0.8, 0.68]);
  kit.box(g, MARBLE_DARK, [0, 0.99, 0], [0.76, 0.06, 0.76]);
  // Draped classical marble figure
  kit.cyl(g, "#f7f5f0", [0, 1.38, 0], 0.18, 0.25, 0.72, { seg: 16 });
  kit.capsule(g, "#f7f5f0", [0, 1.88, 0], 0.15, 0.24, { scale: [1.05, 1, 0.75] });
  kit.sphere(g, "#f7f5f0", [0, 2.2, 0], 0.13, { seg: 14 });
  kit.tube(g, "#f7f5f0", [[0.14, 1.98, 0], [0.28, 2.22, 0.08]], 0.045);
  kit.torus(g, GOLD_BRASS, [0.3, 2.3, 0.1], 0.08, 0.016, { mat: { metal: 0.7, rough: 0.25 } });
}

export function buildMuseumDecor(kit: ModelKit): THREE.Group {
  const root = new THREE.Group();

  // ---- Floor: cream travertine marble with inlaid slate borders and tile pattern ----
  kit.box(root, MARBLE_LIGHT, [0, -0.15, 0], [12.4, 0.3, 10.4]);
  kit.box(root, "#c7bfb4", [0, -0.28, 0], [15.4, 0.24, 13.4]);

  for (let ix = -5; ix <= 5; ix += 2) {
    for (let iz = -4; iz <= 4; iz += 2) {
      kit.plane(root, MARBLE_TILE, [ix, 0.004, iz], 0.96, 0.96);
    }
  }
  kit.plane(root, SLATE_TRIM, [0, 0.007, -4.6], 11.2, 0.22);
  kit.plane(root, SLATE_TRIM, [0, 0.007, 4.6], 11.2, 0.22);
  kit.plane(root, SLATE_TRIM, [-5.6, 0.007, 0], 0.22, 9.4);
  kit.plane(root, SLATE_TRIM, [5.6, 0.007, 0], 0.22, 9.4);

  // Burgundy entrance runner carpet (station 0 at [3.2, 0.03, 3.8])
  kit.box(root, VELVET_RED, [3.2, 0.015, 3.8], [1.45, 0.03, 1.15], { mat: { rough: 0.9 } });
  kit.plane(root, GOLD_BRASS, [3.2, 0.032, 3.8], 1.32, 1.02);
  kit.plane(root, VELVET_RED, [3.2, 0.034, 3.8], 1.2, 0.9);

  // Roman mosaic floor medallion (station 6 at [-4.4, 0.02, 2.0])
  kit.cyl(root, "#b86b3a", [-4.4, 0.01, 2.0], 0.78, 0.78, 0.02, { seg: 24 });
  kit.disc(root, "#f4e7cf", [-4.4, 0.021, 2.0], 0.62);
  kit.disc(root, "#3b6b7a", [-4.4, 0.022, 2.0], 0.42);
  kit.disc(root, "#e2b253", [-4.4, 0.023, 2.0], 0.2);

  // Gallery viewing floor mat (station 22 at [4.5, 0.02, 0.8])
  kit.box(root, "#d6c5ae", [4.5, 0.01, 0.8], [1.3, 0.02, 1.3]);
  kit.plane(root, "#8d6b4e", [4.5, 0.022, 0.8], 1.14, 1.14);
  kit.plane(root, "#ebe1d3", [4.5, 0.024, 0.8], 0.98, 0.98);

  // ---- Outer Walls with Perimeter Skylight Eaves (NO beams crossing the room) ----
  const wallH = 3.2;

  // North wall (-Z) with arched clerestory windows, pilasters & angled skylight frame
  const northWall = kit.group(root, [0, 0, -5.2]);
  northWall.userData.cutaway = [0, -1];
  kit.box(northWall, WALL_CREAM, [0, wallH / 2, 0], [12.4, wallH, 0.28]);
  kit.box(northWall, WAINSCOT, [0, 0.48, 0.16], [12.1, 0.96, 0.06]);
  kit.box(northWall, MARBLE_DARK, [0, wallH - 0.1, 0.17], [12.4, 0.2, 0.12]);
  for (const wx of [-3.4, 0, 3.4]) {
    kit.box(northWall, "#cfe6f7", [wx, 2.0, 0.15], [1.5, 1.45, 0.04], {
      mat: { emissive: "#dcefff", emissiveIntensity: 0.45, rough: 0.2 },
      shadow: false,
    });
    kit.box(northWall, MARBLE_LIGHT, [wx, 2.0, 0.18], [0.08, 1.45, 0.04]);
    kit.box(northWall, MARBLE_LIGHT, [wx, 2.0, 0.18], [1.5, 0.08, 0.04]);
  }
  // Angled skylight glass eave along north wall edge
  kit.box(northWall, "#d6ecfa", [0, wallH + 0.14, 0.48], [11.8, 0.04, 0.86], {
    rot: [-0.32, 0, 0],
    mat: { opacity: 0.35, rough: 0.1, metal: 0.15 },
    shadow: false,
  });
  for (let sx = -5.5; sx <= 5.5; sx += 2.2) {
    kit.box(northWall, "#8a7a66", [sx, wallH + 0.14, 0.48], [0.07, 0.07, 0.9], { rot: [-0.32, 0, 0], shadow: false });
  }
  kit.box(northWall, "#8a7a66", [0, wallH + 0.28, 0.88], [12.0, 0.07, 0.07], { shadow: false });

  // West wall (-X) with framed paintings & matching perimeter skylight eave
  const westWall = kit.group(root, [-6.2, 0, 0]);
  westWall.userData.cutaway = [-1, 0];
  kit.box(westWall, WALL_CREAM, [0, wallH / 2, 0], [0.28, wallH, 10.4]);
  kit.box(westWall, WAINSCOT, [0.16, 0.48, 0], [0.06, 0.96, 10.1]);
  kit.box(westWall, MARBLE_DARK, [0.17, wallH - 0.1, 0], [0.12, 0.2, 10.4]);
  addPainting(kit, westWall, [0.18, 2.05, 1.8], Math.PI / 2, 1.4, 0.95, "#74a9d8", "#c29252", "#f2cf66");
  addPainting(kit, westWall, [0.18, 2.05, -0.7], Math.PI / 2, 1.25, 0.95, "#e0b07a", "#8d5836", "#d94e4e");
  kit.box(westWall, "#d6ecfa", [0.48, wallH + 0.14, 0], [0.86, 0.04, 9.8], {
    rot: [0, 0, 0.32],
    mat: { opacity: 0.35, rough: 0.1, metal: 0.15 },
    shadow: false,
  });
  for (let sz = -4.2; sz <= 4.2; sz += 2.1) {
    kit.box(westWall, "#8a7a66", [0.48, wallH + 0.14, sz], [0.9, 0.07, 0.07], { rot: [0, 0, 0.32], shadow: false });
  }
  kit.box(westWall, "#8a7a66", [0.88, wallH + 0.28, 0], [0.07, 0.07, 10.0], { shadow: false });

  // East wall (+X)
  const eastWall = kit.group(root, [6.2, 0, 0]);
  eastWall.userData.cutaway = [1, 0];
  kit.box(eastWall, WALL_CREAM, [0, wallH / 2, 0], [0.28, wallH, 10.4]);
  kit.box(eastWall, WAINSCOT, [-0.16, 0.48, 0], [0.06, 0.96, 10.1]);
  addPainting(kit, eastWall, [-0.18, 1.9, -1.6], -Math.PI / 2, 1.4, 1.0, "#4e80a8", "#3f7a53", "#f4b942");
  addPainting(kit, eastWall, [-0.18, 1.9, 1.0], -Math.PI / 2, 1.5, 1.0, "#d88c6a", "#526b4e", "#f7e08a");

  // South wall (+Z) — Double oak entrance doors
  const southWall = kit.group(root, [0, 0, 5.2]);
  southWall.userData.cutaway = [0, 1];
  kit.box(southWall, WALL_CREAM, [-2.05, wallH / 2, 0], [8.3, wallH, 0.28]);
  kit.box(southWall, WALL_CREAM, [5.2, wallH / 2, 0], [2.0, wallH, 0.28]);
  kit.box(southWall, WALL_CREAM, [3.2, 2.72, 0], [2.2, 0.96, 0.28]);
  kit.box(southWall, OAK_DARK, [2.65, 1.13, -0.05], [0.95, 2.26, 0.1]);
  kit.box(southWall, OAK_DARK, [3.75, 1.13, -0.05], [0.95, 2.26, 0.1]);
  kit.cyl(southWall, GOLD_BRASS, [3.0, 1.1, -0.14], 0.025, 0.025, 0.3, { seg: 8 });
  kit.cyl(southWall, GOLD_BRASS, [3.4, 1.1, -0.14], 0.025, 0.025, 0.3, { seg: 8 });

  // ---- Neoclassical Colonnade (row of fluted columns) ----
  addColumn(kit, root, 2.0, 2.2, 2.45); // Station 1
  addColumn(kit, root, -2.0, -2.5, 2.55); // Station 11
  addColumn(kit, root, 3.2, -2.4, 2.52); // Station 17
  // Matching colonnade columns framing the west & north perimeter
  addColumn(kit, root, -5.65, 0.9, 3.1);
  addColumn(kit, root, -5.65, -2.6, 3.1);
  addColumn(kit, root, -2.2, -4.7, 3.1);
  addColumn(kit, root, 2.2, -4.7, 3.1);

  // ---- Zone 0: Entrance ----
  // Reception desk with brass museum sign (station 2 at [0.8, 0.96, 3.8])
  kit.rbox(root, OAK_DARK, [0.8, 0.45, 3.8], [1.95, 0.9, 0.82], 0.04);
  kit.rbox(root, MARBLE_LIGHT, [0.8, 0.93, 3.8], [2.06, 0.06, 0.92], 0.02);
  kit.box(root, GOLD_BRASS, [0.8, 0.14, 3.37], [1.8, 0.05, 0.04], { mat: { metal: 0.65, rough: 0.3 } });
  // Brass "Tickets / Info" reception sign on right side of desk & green banker's lamp on left
  kit.cyl(root, GOLD_BRASS, [0.02, 1.08, 3.8], 0.03, 0.06, 0.24, { seg: 10 });
  kit.dome(root, "#2d6a4f", [0.02, 1.18, 3.8], 0.12);
  kit.box(root, GOLD_BRASS, [1.52, 1.16, 3.82], [0.46, 0.32, 0.04], { mat: { metal: 0.6, rough: 0.3 } });
  kit.box(root, "#1f3a3d", [1.52, 1.16, 3.845], [0.38, 0.24, 0.015], { shadow: false });
  kit.box(root, "#f5e6c4", [1.52, 1.18, 3.86], [0.26, 0.04, 0.01], { shadow: false });
  kit.box(root, "#f5e6c4", [1.52, 1.11, 3.86], [0.18, 0.03, 0.01], { shadow: false });

  // Lobby tufted leather bench (station 3 at [-0.8, 0.48, 1.8])
  kit.rbox(root, "#6e3828", [-0.8, 0.42, 1.8], [1.45, 0.12, 0.62], 0.04, { mat: { rough: 0.55 } });
  for (const sx of [-0.58, 0.58]) {
    for (const sz of [-0.22, 0.22]) {
      kit.cyl(root, GOLD_BRASS, [-0.8 + sx, 0.18, 1.8 + sz], 0.032, 0.026, 0.36, { seg: 8, mat: { metal: 0.6, rough: 0.3 } });
    }
  }

  // Brochure console table (station 4 at [-1.5, 0.85, 3.9])
  kit.rbox(root, OAK_MID, [-1.5, 0.82, 3.9], [1.15, 0.06, 0.66], 0.02);
  for (const sx of [-0.46, 0.46]) {
    for (const sz of [-0.24, 0.24]) {
      kit.cyl(root, OAK_DARK, [-1.5 + sx, 0.4, 3.9 + sz], 0.035, 0.028, 0.8, { seg: 8 });
    }
  }
  kit.box(root, OAK_DARK, [-1.5, 0.26, 3.9], [0.96, 0.04, 0.5]);

  // Oak & marble coatroom credenza with brass rail (station 5 at [-3.8, 1.32, 3.8])
  kit.rbox(root, OAK_DARK, [-3.8, 0.63, 3.8], [1.16, 1.26, 0.72], 0.03);
  kit.rbox(root, MARBLE_LIGHT, [-3.8, 1.29, 3.8], [1.24, 0.06, 0.8], 0.02);
  kit.box(root, GOLD_BRASS, [-3.8, 0.92, 3.42], [0.88, 0.04, 0.04], { mat: { metal: 0.65, rough: 0.3 } });
  kit.cyl(root, GOLD_BRASS, [-3.12, 0.28, 3.8], 0.13, 0.11, 0.56, { seg: 12, mat: { metal: 0.6, rough: 0.3 } });
  addRopeBarrier(kit, root, 2.35, 3.05, 3.9, 3.05);

  // ---- Zone 1: Ancient gallery ----
  // Fluted marble plinth (station 7 at [-4.8, 0.95, 0.2])
  kit.box(root, SLATE_TRIM, [-4.8, 0.06, 0.2], [0.86, 0.12, 0.86]);
  kit.box(root, MARBLE_LIGHT, [-4.8, 0.52, 0.2], [0.68, 0.8, 0.68]);
  kit.box(root, MARBLE_DARK, [-4.8, 0.93, 0.2], [0.84, 0.04, 0.84]);

  // Stepped sandstone dais (station 8 at [-2.8, 0.16, -0.4])
  kit.box(root, "#d8c4a0", [-2.8, 0.08, -0.4], [1.35, 0.16, 1.15]);
  kit.box(root, "#bfa57a", [-2.8, 0.15, -0.4], [1.22, 0.02, 1.02]);
  addRopeBarrier(kit, root, -3.45, 0.3, -2.15, 0.3);

  // Brass & glass artifact vitrine (station 9 at [-4.8, 1.38, -1.6])
  addVitrine(kit, root, -4.8, -1.6, 1.38, OAK_DARK, "#c46d3b");

  // Tall marble & glass relic vitrine (station 10 at [-5.0, 1.65, -3.7])
  addVitrine(kit, root, -5.0, -3.7, 1.65, MARBLE_DARK, "#d4a234", 0.94, 0.8);

  // ---- Zone 2: Dinosaur hall (Giant Centrepiece!) ----
  // Fossil study table (station 12 at [-1.6, 0.82, -0.9])
  kit.rbox(root, OAK_MID, [-1.6, 0.79, -0.9], [1.22, 0.06, 0.76], 0.02);
  for (const sx of [-0.5, 0.5]) {
    for (const sz of [-0.28, 0.28]) {
      kit.cyl(root, OAK_DARK, [-1.6 + sx, 0.38, -0.9 + sz], 0.036, 0.03, 0.76, { seg: 8 });
    }
  }

  // Giant dinosaur skeleton centrepiece on tiered oval stage (station 13 at [-1.1, 0.24, -2.7])
  addDinosaurCentrepiece(kit, root, 0.0, -2.1);

  // Tall mahogany & glass specimen cabinet (station 14 at [-0.6, 2.08, -3.9] — real overhead fixture!)
  addVitrine(kit, root, -0.6, -3.9, 2.08, OAK_DARK, "#e2c48c", 0.96, 0.8);

  // Marble gallery arch / balcony ledge (station 15 at [1.3, 2.15, -4.1] — real overhead fixture!)
  kit.cyl(root, MARBLE_LIGHT, [0.75, 1.04, -4.1], 0.12, 0.14, 2.08, { seg: 12 });
  kit.cyl(root, MARBLE_LIGHT, [1.85, 1.04, -4.1], 0.12, 0.14, 2.08, { seg: 12 });
  kit.rbox(root, MARBLE_DARK, [1.3, 2.09, -4.1], [1.46, 0.12, 0.68], 0.02);
  kit.box(root, GOLD_BRASS, [1.3, 1.98, -3.75], [1.18, 0.05, 0.04], { mat: { metal: 0.6, rough: 0.3 } });

  // Tall glass amber & mineral vitrine (station 16 at [1.8, 1.42, -3.2])
  addVitrine(kit, root, 1.8, -3.2, 1.42, OAK_DARK, "#d9881b", 0.86, 0.74);

  // ---- Zone 3: Art gallery ----
  // Classical marble statue in NE corner
  addClassicalStatue(kit, root, 5.2, -4.1);

  // White sculpture pedestal (station 18 at [4.4, 0.92, -3.0])
  kit.box(root, SLATE_TRIM, [4.4, 0.06, -3.0], [0.9, 0.12, 0.9]);
  kit.box(root, "#f5f1ea", [4.4, 0.52, -3.0], [0.8, 0.8, 0.8]);

  // Low dark-slate column base / viewing curb (station 19 at [1.2, 0.14, -0.35])
  kit.rbox(root, SLATE_TRIM, [1.2, 0.07, -0.35], [1.08, 0.14, 0.88], 0.03);
  kit.plane(root, MARBLE_DARK, [1.2, 0.142, -0.35], 0.94, 0.74);

  // Freestanding museum art partition wall with paintings on both sides (station 20 at [3.6, 1.78, -0.8])
  kit.box(root, "#efe7da", [3.6, 0.87, -0.8], [0.68, 1.74, 1.8]);
  kit.box(root, OAK_DARK, [3.6, 1.76, -0.8], [0.76, 0.04, 1.88]);
  addPainting(kit, root, [3.23, 1.05, -0.8], -Math.PI / 2, 1.05, 0.74, "#679ed4", "#3d6b4d", "#f0c14b");
  addPainting(kit, root, [3.97, 1.05, -0.8], Math.PI / 2, 1.05, 0.74, "#e39b78", "#5b486b", "#f7e08a");

  // Deep teal velvet gallery viewing bench (station 21 at [2.4, 0.48, 0.7])
  kit.rbox(root, VELVET_TEAL, [2.4, 0.42, 0.7], [0.68, 0.12, 1.42], 0.04, { mat: { rough: 0.75 } });
  for (const sx of [-0.24, 0.24]) {
    for (const sz of [-0.56, 0.56]) {
      kit.cyl(root, GOLD_BRASS, [2.4 + sx, 0.18, 0.7 + sz], 0.03, 0.025, 0.36, { seg: 8, mat: { metal: 0.6, rough: 0.3 } });
    }
  }

  // Brass & glass jewel display vitrine (station 23 at [4.6, 1.35, 2.5])
  addVitrine(kit, root, 4.6, 2.5, 1.35, OAK_DARK, "#be123c", 0.92, 0.78);

  // Warm interior gallery fill lights (no shadows)
  const warmA = new THREE.PointLight("#ffefd4", 1.1, 14);
  warmA.position.set(0.0, 2.9, 0.2);
  root.add(warmA);
  const warmB = new THREE.PointLight("#fff2de", 0.85, 12);
  warmB.position.set(-2.6, 2.7, -2.4);
  root.add(warmB);

  return root;
}
