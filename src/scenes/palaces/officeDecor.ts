// Author: Prof Ash (ash@keyexchange.org)
import * as THREE from "three";
import type { ModelKit } from "../models.ts";
import { onRing, tiltToward } from "../geom.ts";

const OAK_FLOOR = "#d9c2a3";
const OAK_STRIP = "#cbb18e";
const CARPET_SLATE = "#52606d";
const CARPET_SEAM = "#46535f";
const TERRAZZO = "#e6e0d4";
const TERRAZZO_GROUT = "#d4cdc0";
const WALL_WHITE = "#f4f1ea";
const ACCENT_TEAL = "#2d6a6d";
const WALNUT = "#6b4a33";
const LIGHT_OAK = "#c79e6b";
const STEEL_DARK = "#363d47";
const GLASS_TINT = "#cde4f0";
const WHITEBOARD = "#fcfcfc";

function addOfficeChair(kit: ModelKit, parent: THREE.Object3D, x: number, z: number, rotY: number, fabric: string): void {
  const ch = kit.group(parent, [x, 0, z], [0, rotY, 0]);
  kit.cyl(ch, STEEL_DARK, [0, 0.04, 0], 0.24, 0.26, 0.04, { seg: 12 });
  kit.cyl(ch, STEEL_DARK, [0, 0.22, 0], 0.032, 0.032, 0.34, { seg: 10 });
  kit.rbox(ch, fabric, [0, 0.43, 0], [0.46, 0.07, 0.46], 0.025);
  kit.rbox(ch, fabric, [0, 0.72, -0.2], [0.44, 0.42, 0.06], 0.025);
  for (const s of [-0.24, 0.24]) {
    kit.box(ch, STEEL_DARK, [s, 0.56, -0.02], [0.04, 0.03, 0.28]);
    kit.box(ch, STEEL_DARK, [s, 0.49, -0.02], [0.03, 0.14, 0.04]);
  }
}

function addWorkstation(
  kit: ModelKit,
  parent: THREE.Object3D,
  x: number,
  z: number,
  opts: { withDivider?: boolean; chairColor: string; dualMonitor?: boolean },
): void {
  const g = kit.group(parent, [x, 0, z]);
  // Oak desk surface top at y = 0.76 (thickness 0.05 -> center 0.735)
  kit.rbox(g, LIGHT_OAK, [0, 0.735, 0], [1.95, 0.05, 0.96], 0.015);
  // Steel A-frame legs
  for (const sx of [-0.88, 0.88]) {
    kit.box(g, STEEL_DARK, [sx, 0.36, -0.38], [0.05, 0.72, 0.05]);
    kit.box(g, STEEL_DARK, [sx, 0.36, 0.38], [0.05, 0.72, 0.05]);
    kit.box(g, STEEL_DARK, [sx, 0.04, 0], [0.05, 0.05, 0.8]);
  }
  // Optional acoustic felt privacy screen on back edge (clear of center station)
  if (opts.withDivider) {
    kit.rbox(g, "#4c7c82", [0, 0.95, -0.46], [1.86, 0.38, 0.04], 0.015, { mat: { rough: 0.92 } });
  }
  // Under-desk rolling drawer pedestal on right
  kit.rbox(g, "#eceae4", [0.64, 0.34, 0], [0.44, 0.62, 0.68], 0.02);
  for (const dy of [0.2, 0.4, 0.54]) {
    kit.box(g, "#94a3b8", [0.64, dy, 0.345], [0.18, 0.02, 0.02], { shadow: false });
  }
  // Primary monitor on far-left corner (clear of center station)
  kit.cyl(g, STEEL_DARK, [-0.64, 0.78, -0.26], 0.08, 0.1, 0.04, { seg: 14 });
  kit.box(g, STEEL_DARK, [-0.64, 0.9, -0.28], [0.04, 0.22, 0.04]);
  kit.rbox(g, "#262b33", [-0.64, 1.04, -0.26], [0.54, 0.33, 0.03], 0.01);
  kit.box(g, "#d8f0ff", [-0.64, 1.04, -0.242], [0.48, 0.27, 0.008], {
    shadow: false,
    mat: { emissive: "#b4e0ff", emissiveIntensity: 0.35 },
  });
  // Keyboard & mousepad on left work area
  kit.box(g, "#343b46", [-0.64, 0.768, 0.06], [0.34, 0.014, 0.13], { shadow: false });
  if (opts.dualMonitor) {
    kit.cyl(g, STEEL_DARK, [0.58, 0.78, -0.26], 0.07, 0.09, 0.04, { seg: 12 });
    kit.box(g, STEEL_DARK, [0.58, 0.9, -0.28], [0.04, 0.22, 0.04]);
    kit.rbox(g, "#262b33", [0.58, 1.04, -0.26], [0.52, 0.32, 0.03], 0.01);
    kit.box(g, "#e6f7f2", [0.58, 1.04, -0.242], [0.46, 0.26, 0.008], {
      shadow: false,
      mat: { emissive: "#b8eedc", emissiveIntensity: 0.35 },
    });
  }
  addOfficeChair(kit, g, -0.28, 0.72, Math.PI, opts.chairColor);
}

function addPottedFicus(kit: ModelKit, parent: THREE.Object3D, x: number, z: number, scale = 1): void {
  const p = kit.group(parent, [x, 0, z]);
  p.scale.setScalar(scale);
  kit.cyl(p, "#d4cdc2", [0, 0.22, 0], 0.24, 0.18, 0.44, { seg: 16 });
  kit.cyl(p, "#59412e", [0, 0.43, 0], 0.21, 0.21, 0.04, { seg: 14, shadow: false });
  kit.cyl(p, "#6e4e35", [0, 0.72, 0], 0.035, 0.045, 0.62, { seg: 8 });
  kit.sphere(p, "#3c8551", [0, 1.12, 0], 0.36, { seg: 14 });
  kit.sphere(p, "#52a366", [0.16, 1.28, 0.12], 0.24, { seg: 12 });
  kit.sphere(p, "#2f6e42", [-0.15, 1.04, -0.1], 0.25, { seg: 12 });
}

function addSnakePlant(kit: ModelKit, parent: THREE.Object3D, x: number, z: number): void {
  const p = kit.group(parent, [x, 0, z]);
  kit.cyl(p, "#c47148", [0, 0.16, 0], 0.19, 0.15, 0.32, { seg: 16 });
  kit.cyl(p, "#4f3726", [0, 0.31, 0], 0.17, 0.17, 0.03, { seg: 12, shadow: false });
  for (let i = 0; i < 6; i += 1) {
    const a = (i / 6) * Math.PI * 2;
    const h = 0.42 + (i % 2) * 0.14;
    kit.cone(p, i % 2 === 0 ? "#2e7d47" : "#4da863", onRing(0.07, a, 0.32 + h / 2, 0, 0), 0.045, h, {
      rot: tiltToward(a, 0.14),
      seg: 5,
    });
  }
}

function addBreakSofa(kit: ModelKit, parent: THREE.Object3D, x: number, z: number, rotY: number): void {
  const s = kit.group(parent, [x, 0, z], [0, rotY, 0]);
  // Oak legs
  for (const sx of [-0.68, 0.68]) {
    for (const sz of [-0.26, 0.26]) {
      kit.cyl(s, WALNUT, [sx, 0.09, sz], 0.028, 0.022, 0.18, { seg: 8 });
    }
  }
  // Base deck & two seat cushions
  kit.rbox(s, "#c86d48", [0, 0.25, 0], [1.56, 0.16, 0.72], 0.03);
  kit.rbox(s, "#de845d", [-0.36, 0.37, 0.03], [0.68, 0.13, 0.62], 0.035);
  kit.rbox(s, "#de845d", [0.36, 0.37, 0.03], [0.68, 0.13, 0.62], 0.035);
  // Backrest & arms
  kit.rbox(s, "#c86d48", [0, 0.56, -0.28], [1.56, 0.52, 0.16], 0.035);
  kit.rbox(s, "#b85f3c", [-0.72, 0.44, 0], [0.14, 0.36, 0.72], 0.03);
  kit.rbox(s, "#b85f3c", [0.72, 0.44, 0], [0.14, 0.36, 0.72], 0.03);
  // Accent throw pillow
  kit.rbox(s, "#f2c85b", [-0.46, 0.52, -0.1], [0.28, 0.26, 0.12], 0.04, { rot: [0.15, 0.25, 0.12] });
  kit.rbox(s, "#3d7a7d", [0.46, 0.52, -0.1], [0.26, 0.24, 0.11], 0.04, { rot: [0.12, -0.22, -0.1] });
}

function addKitchenette(kit: ModelKit, parent: THREE.Object3D, x: number, z: number): void {
  const k = kit.group(parent, [x, 0, z]);
  // Base cabinets + dark stone countertop
  kit.rbox(k, "#f5f2ea", [0, 0.43, 0], [1.9, 0.86, 0.62], 0.02);
  kit.rbox(k, "#47515e", [0, 0.88, 0], [1.96, 0.05, 0.68], 0.012);
  // Cabinet door seams & brass pulls
  for (const dx of [-0.58, 0.0, 0.58]) {
    kit.box(k, "#ded8cc", [dx, 0.43, -0.312], [0.52, 0.72, 0.015]);
    kit.box(k, "#d4a438", [dx, 0.66, -0.325], [0.12, 0.02, 0.02], { shadow: false });
  }
  // Undermount stainless sink & arched faucet on left
  kit.box(k, "#94a3b8", [-0.5, 0.908, 0.02], [0.44, 0.012, 0.34], { mat: { metal: 0.6, rough: 0.25 } });
  kit.cyl(k, "#cbd5e1", [-0.5, 1.02, 0.22], 0.018, 0.02, 0.22, { seg: 8, mat: { metal: 0.6 } });
  kit.torus(k, "#cbd5e1", [-0.5, 1.13, 0.14], 0.08, 0.016, { arc: Math.PI, rot: [0, Math.PI / 2, 0], mat: { metal: 0.6 } });
  // Compact chrome-and-red espresso machine on right
  kit.rbox(k, "#c93b3b", [0.46, 1.07, 0.06], [0.32, 0.34, 0.28], 0.02);
  kit.box(k, "#cbd5e1", [0.46, 0.94, -0.04], [0.26, 0.04, 0.16], { mat: { metal: 0.5 } });
  // Stacked white mugs beside espresso machine
  kit.cyl(k, "#ffffff", [0.06, 0.96, 0], 0.055, 0.05, 0.11, { seg: 12 });
  kit.cyl(k, "#f2c230", [0.18, 0.96, 0.06], 0.055, 0.05, 0.11, { seg: 12 });
}

function addGlassPartition(kit: ModelKit, parent: THREE.Object3D): void {
  // Architectural glass-and-black-aluminum meeting room wall at x = -0.6, z = -4.9..0.55
  // Open doorway gap at z = -0.35..0.55 with ajar glass door leaf & chrome pull handle
  const p = kit.group(parent, [-0.6, 0, 0]);
  // Floor track & top header beam
  kit.box(p, STEEL_DARK, [0, 0.03, -2.65], [0.07, 0.06, 4.55]);
  kit.box(p, STEEL_DARK, [0, 2.74, -2.18], [0.07, 0.08, 5.52]);
  // Vertical aluminum mullions dividing three full-height glass panels
  for (const mz of [-4.9, -3.4, -1.9, -0.4, 0.55]) {
    kit.box(p, STEEL_DARK, [0, 1.38, mz], [0.06, 2.72, 0.06]);
  }
  // Three translucent glass panes with subtle frosted privacy stripe
  for (const gz of [-4.15, -2.65, -1.15]) {
    kit.box(p, GLASS_TINT, [0, 1.38, gz], [0.02, 2.62, 1.44], {
      shadow: false,
      mat: { opacity: 0.22, rough: 0.08, metal: 0.1 },
    });
    // Frosted horizontal privacy band at eye level
    kit.box(p, "#ffffff", [0, 1.25, gz], [0.026, 0.26, 1.42], {
      shadow: false,
      mat: { opacity: 0.34, rough: 0.6 },
    });
  }
  // Glass door leaf slightly ajar into the hallway (clear of all stations)
  const door = kit.group(p, [0, 0, 0.52], [0, -0.42, 0]);
  kit.box(door, GLASS_TINT, [0, 1.28, -0.44], [0.025, 2.46, 0.84], {
    shadow: false,
    mat: { opacity: 0.28, rough: 0.1 },
  });
  kit.box(door, STEEL_DARK, [0, 2.52, -0.44], [0.05, 0.05, 0.88]);
  kit.box(door, STEEL_DARK, [0, 0.04, -0.44], [0.05, 0.06, 0.88]);
  kit.cyl(door, "#cbd5e1", [0.045, 1.05, -0.76], 0.015, 0.015, 0.38, { seg: 8, mat: { metal: 0.6 } });
}

export function buildOfficeDecor(kit: ModelKit): THREE.Group {
  const root = new THREE.Group();

  // ---------------- Floor & Urban Skyline Context ----------------
  kit.box(root, "#c9c4ba", [0, -0.18, 0], [22, 0.16, 18], { mat: { rough: 0.9 } });
  // Architectural plinth (top at y = -0.04, strictly below floor y = 0)
  kit.box(root, "#6e7682", [0, -0.16, 0], [12.4, 0.24, 10.4], { mat: { rough: 0.85 } });
  // Main Scandinavian oak floor (top at y = 0)
  kit.box(root, OAK_FLOOR, [0, -0.05, 0], [12.0, 0.1, 10.0], { mat: { rough: 0.65 } });
  for (let x = -4.5; x <= 4.5; x += 1.5) {
    kit.plane(root, OAK_STRIP, [x, 0.003, 0], 0.05, 9.8, { mat: { rough: 0.7 } });
  }
  // Open-desk zone slate carpet tile island (top y = 0.02) with modular tile grid seams
  kit.rbox(root, CARPET_SLATE, [2.9, 0.01, -1.6], [5.4, 0.02, 5.8], 0.01, { mat: { rough: 0.95 } });
  for (let cx = 0.9; cx <= 4.9; cx += 1.0) {
    kit.plane(root, CARPET_SEAM, [cx, 0.022, -1.6], 0.03, 5.7, { mat: { rough: 0.96 } });
  }
  for (let cz = -3.8; cz <= 0.6; cz += 1.1) {
    kit.plane(root, CARPET_SEAM, [2.9, 0.022, cz], 5.3, 0.03, { mat: { rough: 0.96 } });
  }
  // Break corner terrazzo tile zone (top y = 0.02) with clean tile seams
  kit.rbox(root, TERRAZZO, [3.0, 0.01, 3.1], [5.4, 0.02, 3.4], 0.01, { mat: { rough: 0.55 } });
  for (let tx = 1.0; tx <= 5.0; tx += 1.0) {
    kit.plane(root, TERRAZZO_GROUT, [tx, 0.022, 3.1], 0.025, 3.3, { mat: { rough: 0.6 } });
  }
  for (let tz = 2.0; tz <= 4.2; tz += 1.1) {
    kit.plane(root, TERRAZZO_GROUT, [3.0, 0.022, tz], 5.3, 0.025, { mat: { rough: 0.6 } });
  }

  // Distant pastel city towers beyond the west & north windows
  for (const [bx, bz, w, h, d, col] of [
    [-8.8, -3.5, 1.8, 4.6, 2.2, "#b5c8db"],
    [-9.2, 0.8, 1.6, 3.8, 2.4, "#d9ccb8"],
    [-8.6, 3.8, 1.5, 3.2, 1.8, "#c2d4d9"],
    [-3.4, -7.8, 2.2, 4.2, 1.6, "#c9d4e3"],
    [2.6, -7.6, 2.0, 3.6, 1.8, "#dfd3c1"],
  ] as const) {
    kit.box(root, col, [bx, h / 2 - 0.1, bz], [w, h, d], { mat: { rough: 0.8 } });
  }

  // ---------------- North Wall (-Z = -5.0) ----------------
  const northWall = kit.group(root, [0, 0, -5.0]);
  northWall.userData.cutaway = [0, -1];
  kit.box(northWall, WALL_WHITE, [0, 1.6, 0], [12.2, 3.2, 0.18], { mat: { rough: 0.84 } });
  kit.box(northWall, STEEL_DARK, [0, 3.14, 0.1], [12.0, 0.12, 0.06]);
  // Framed geometric wall art in meeting room
  kit.box(northWall, WALNUT, [-3.6, 1.95, 0.11], [1.28, 0.92, 0.04]);
  kit.box(northWall, "#faf7f0", [-3.6, 1.95, 0.135], [1.14, 0.78, 0.015], { shadow: false });
  kit.cyl(northWall, "#e07a52", [-3.82, 1.98, 0.15], 0.22, 0.22, 0.01, { rot: [Math.PI / 2, 0, 0], shadow: false });
  kit.box(northWall, "#2d6a6d", [-3.32, 1.86, 0.15], [0.36, 0.42, 0.01], { shadow: false });
  // Framed studio print above the filing cabinet on north-east wall
  kit.box(northWall, WALNUT, [4.6, 2.25, 0.11], [1.05, 0.78, 0.04]);
  kit.box(northWall, "#f6f0e4", [4.6, 2.25, 0.135], [0.92, 0.66, 0.015], { shadow: false });
  kit.box(northWall, "#3b7ca5", [4.42, 2.22, 0.15], [0.34, 0.44, 0.01], { shadow: false });
  kit.cyl(northWall, "#e6b445", [4.82, 2.34, 0.15], 0.14, 0.14, 0.01, { rot: [Math.PI / 2, 0, 0], shadow: false });

  // Magnetic whiteboard + project board mounted along North Wall (kept in root for station support)
  const wboard = kit.group(root, [1.2, 0, -4.84]);
  kit.box(wboard, WHITEBOARD, [0, 1.68, 0], [3.6, 1.28, 0.05], { mat: { rough: 0.25 } });
  kit.box(wboard, STEEL_DARK, [0, 2.36, 0.22], [3.72, 0.08, 0.56]); // crown top y = 2.40 (Station 13)
  kit.box(wboard, STEEL_DARK, [0, 0.97, 0.26], [3.72, 0.06, 0.62]); // marker tray top y = 1.00 (Station 12)
  kit.box(wboard, STEEL_DARK, [-1.83, 1.68, 0.03], [0.06, 1.38, 0.06]);
  kit.box(wboard, STEEL_DARK, [1.83, 1.68, 0.03], [0.06, 1.38, 0.06]);
  const stickyColors = ["#ffe066", "#ff99b8", "#8ce99a", "#74c0fc", "#ffd8a8"];
  for (let i = 0; i < 5; i += 1) {
    kit.box(wboard, stickyColors[i]!, [-1.2 + i * 0.45, 1.88 - (i % 2) * 0.28, 0.04], [0.22, 0.22, 0.01], { shadow: false });
  }

  // ---------------- West Wall (-X = -6.0, panoramic windows + teal accent) ----------------
  const westWall = kit.group(root, [-6.0, 0, 0]);
  westWall.userData.cutaway = [-1, 0];
  kit.box(westWall, ACCENT_TEAL, [0, 1.6, 2.8], [0.18, 3.2, 4.4], { mat: { rough: 0.8 } });
  kit.box(westWall, WALL_WHITE, [0, 0.42, -2.2], [0.18, 0.84, 5.6], { mat: { rough: 0.84 } });
  kit.box(westWall, WALL_WHITE, [0, 2.95, -2.2], [0.18, 0.5, 5.6], { mat: { rough: 0.84 } });
  kit.box(westWall, WALL_WHITE, [0, 1.85, -4.55], [0.18, 1.9, 0.9], { mat: { rough: 0.84 } });
  kit.box(westWall, STEEL_DARK, [0.06, 1.8, -1.9], [0.08, 1.95, 0.08]);
  kit.box(westWall, GLASS_TINT, [-0.01, 1.8, -1.9], [0.03, 1.85, 4.3], {
    shadow: false,
    mat: { rough: 0.12, emissive: "#b8dcf2", emissiveIntensity: 0.35 },
  });

  // ---------------- Cutaway South Wall (+Z = 5.0) & East Wall (+X = 6.0) ----------------
  const southWall = kit.group(root, [0, 0, 5.0]);
  southWall.userData.cutaway = [0, 1];
  kit.box(southWall, WALL_WHITE, [1.2, 1.6, 0], [9.8, 3.2, 0.18], { mat: { rough: 0.84 } });
  kit.box(southWall, WALL_WHITE, [-5.3, 1.6, 0], [1.6, 3.2, 0.18], { mat: { rough: 0.84 } });
  kit.box(southWall, GLASS_TINT, [-4.1, 1.25, 0], [1.4, 2.4, 0.08], { shadow: false, mat: { opacity: 0.45, rough: 0.15 } });
  kit.box(southWall, STEEL_DARK, [-4.1, 2.48, 0], [1.5, 0.08, 0.14]);
  kit.box(root, STEEL_DARK, [0, 0.08, 4.96], [12.0, 0.16, 0.08]);
  kit.box(root, STEEL_DARK, [5.96, 0.08, 0], [0.08, 0.16, 10.0]);

  const eastWall = kit.group(root, [6.0, 0, 0]);
  eastWall.userData.cutaway = [1, 0];
  kit.box(eastWall, WALL_WHITE, [0, 1.6, 0], [0.18, 3.2, 10.0], { mat: { rough: 0.84 } });
  // Cork pinboard on east wall (visible from turn=2)
  kit.box(eastWall, "#c9925c", [-0.12, 1.75, -0.5], [0.05, 1.05, 2.2]);
  kit.box(eastWall, STEEL_DARK, [-0.12, 2.29, -0.5], [0.08, 0.05, 2.28]);
  kit.box(eastWall, STEEL_DARK, [-0.12, 1.21, -0.5], [0.08, 0.05, 2.28]);

  // ---------------- Zone 0: Reception ----------------
  // Welcome floor mat (Station 2 at [-4.4, 0.03, 3.8])
  kit.rbox(root, "#3b4754", [-4.4, 0.015, 3.8], [1.35, 0.03, 0.92], 0.01, { mat: { rough: 0.95 } });
  kit.plane(root, "#2d6a6d", [-4.4, 0.031, 3.8], 1.1, 0.68, { mat: { rough: 0.95 } });

  // Reception desk counter (Station 1 at [-2.6, 0.95, 3.3])
  const rDesk = kit.group(root, [-2.6, 0, 3.3]);
  kit.rbox(rDesk, "#faf7f0", [0, 0.46, 0], [1.85, 0.92, 0.78], 0.02);
  kit.rbox(rDesk, LIGHT_OAK, [0, 0.925, 0], [1.94, 0.05, 0.86], 0.015);
  for (let sx = -0.78; sx <= 0.78; sx += 0.16) {
    kit.box(rDesk, LIGHT_OAK, [sx, 0.45, 0.4], [0.05, 0.82, 0.03]);
  }

  // Visitor coffee table (Station 0 at [-0.8, 0.45, 3.7])
  const vTable = kit.group(root, [-0.8, 0, 3.7]);
  kit.rbox(vTable, WALNUT, [0, 0.425, 0], [1.15, 0.05, 0.75], 0.02);
  for (const sx of [-0.46, 0.46]) {
    for (const sz of [-0.28, 0.28]) {
      kit.cyl(vTable, STEEL_DARK, [sx, 0.2, sz], 0.02, 0.02, 0.4, { seg: 8 });
    }
  }

  // Tall reception display & leaflet shelving unit (Station 4 at [-5.15, 1.35, 2.2], Station 3 at [-5.15, 2.35, 3.5])
  const rShelf = kit.group(root, [-5.28, 0, 2.85]);
  kit.box(rShelf, WALNUT, [0, 1.175, -1.25], [0.95, 2.35, 0.07]);
  kit.box(rShelf, WALNUT, [0, 1.175, 1.25], [0.95, 2.35, 0.07]);
  kit.box(rShelf, WALNUT, [-0.44, 1.175, 0], [0.06, 2.35, 2.5]);
  kit.box(rShelf, LIGHT_OAK, [0, 2.315, 0], [1.02, 0.07, 2.58]);
  kit.box(rShelf, LIGHT_OAK, [0, 1.32, 0], [0.96, 0.06, 2.46]);
  kit.box(rShelf, LIGHT_OAK, [0, 0.52, 0], [0.96, 0.06, 2.46]);

  // Waiting lounge rug (Station 5 at [-2.8, 0.03, 1.5])
  kit.rbox(root, "#d49b6a", [-2.8, 0.015, 1.5], [2.2, 0.03, 1.4], 0.015, { mat: { rough: 0.94 } });
  kit.plane(root, "#e8c49e", [-2.8, 0.031, 1.5], 1.85, 1.08, { mat: { rough: 0.94 } });

  // ---------------- Zone 1: Meeting Room ----------------
  addGlassPartition(kit, root);

  // Meeting room credenza along west wall (Station 6 at [-5.15, 0.85, -0.4])
  const credenza = kit.group(root, [-5.25, 0, -0.4]);
  kit.rbox(credenza, WALNUT, [0, 0.41, 0], [0.92, 0.82, 1.45], 0.02);
  kit.rbox(credenza, LIGHT_OAK, [0, 0.83, 0], [0.98, 0.04, 1.5], 0.015);

  // Tall boardroom shelf & cabinet (Station 7 at [-5.15, 1.5, -2.2], Station 8 at [-5.15, 2.35, -3.7])
  const bCab = kit.group(root, [-5.28, 0, -2.95]);
  kit.box(bCab, WALNUT, [0, 1.175, -1.35], [0.95, 2.35, 0.07]);
  kit.box(bCab, WALNUT, [0, 1.175, 1.35], [0.95, 2.35, 0.07]);
  kit.box(bCab, WALNUT, [-0.44, 1.175, 0], [0.06, 2.35, 2.7]);
  kit.box(bCab, LIGHT_OAK, [0, 2.315, 0], [1.02, 0.07, 2.78]);
  kit.box(bCab, LIGHT_OAK, [0, 1.47, 0], [0.96, 0.06, 2.66]);
  kit.box(bCab, LIGHT_OAK, [0, 0.72, 0], [0.96, 0.06, 2.66]);

  // Walnut conference table (Station 10 at [-2.6, 0.76, -2.5])
  const conf = kit.group(root, [-2.6, 0, -2.5]);
  kit.rbox(conf, WALNUT, [0, 0.73, 0], [1.45, 0.06, 2.4], 0.025);
  kit.box(conf, STEEL_DARK, [0, 0.36, -0.78], [0.9, 0.72, 0.08]);
  kit.box(conf, STEEL_DARK, [0, 0.36, 0.78], [0.9, 0.72, 0.08]);
  kit.box(conf, STEEL_DARK, [0, 0.36, 0], [0.1, 0.08, 1.56]);
  addOfficeChair(kit, conf, -1.02, -0.55, Math.PI / 2, "#d97a54");
  addOfficeChair(kit, conf, -1.02, 0.55, Math.PI / 2, "#d97a54");
  addOfficeChair(kit, conf, 1.02, -0.55, -Math.PI / 2, "#d97a54");
  addOfficeChair(kit, conf, 1.02, 0.55, -Math.PI / 2, "#d97a54");

  // Meeting room floor mat (Station 11 at [-1.1, 0.02, -3.6])
  kit.rbox(root, "#80949c", [-1.1, 0.01, -3.6], [1.05, 0.02, 0.95], 0.01, { mat: { rough: 0.92 } });

  // Linear suspended meeting pendant light bar (Station 9 at [-2.6, 2.5, -3.8])
  const mLamp = kit.group(root, [-2.6, 0, -3.5]);
  kit.cyl(mLamp, STEEL_DARK, [0, 2.85, -0.6], 0.016, 0.016, 0.7, { seg: 8 });
  kit.cyl(mLamp, STEEL_DARK, [0, 2.85, 0.6], 0.016, 0.016, 0.7, { seg: 8 });
  kit.rbox(mLamp, STEEL_DARK, [0, 2.45, 0], [0.56, 0.1, 1.75], 0.02);
  kit.box(mLamp, "#fff7df", [0, 2.39, 0], [0.42, 0.02, 1.62], {
    shadow: false,
    mat: { emissive: "#ffe9b8", emissiveIntensity: 0.85 },
  });

  // ---------------- Zone 2: Open Desks (3 lived-in desk pods) ----------------
  addWorkstation(kit, root, 2.2, -2.2, { withDivider: true, chairColor: "#3d6a7a" }); // Station 14
  addWorkstation(kit, root, 3.6, 0.4, { withDivider: true, chairColor: "#4b7a5e" }); // Station 18
  // Third desk pod on west side of slate carpet so open-desk area feels bustling & full
  addWorkstation(kit, root, 1.25, -0.25, { withDivider: false, chairColor: "#c9744d", dualMonitor: true });

  // Tall filing bookcase along north-east wall (Station 15 at [4.6, 1.35, -4.35])
  const fCab = kit.group(root, [4.6, 0, -4.4]);
  kit.box(fCab, "#4b5563", [-0.72, 0.675, 0], [0.06, 1.35, 0.84]);
  kit.box(fCab, "#4b5563", [0.72, 0.675, 0], [0.06, 1.35, 0.84]);
  kit.box(fCab, "#3e4754", [0, 0.675, -0.39], [1.44, 1.35, 0.06]);
  kit.box(fCab, LIGHT_OAK, [0, 1.32, 0], [1.54, 0.06, 0.92]);
  kit.box(fCab, "#d4cdc2", [0, 0.68, 0], [1.4, 0.05, 0.78]);
  kit.box(fCab, "#d4cdc2", [0, 0.06, 0], [1.4, 0.12, 0.78]);
  const binderColors = ["#2d6a6d", "#d97a54", "#3b6ea5", "#e0a938", "#6d597a"];
  for (let i = 0; i < binderColors.length; i += 1) {
    kit.box(fCab, binderColors[i]!, [-0.5 + i * 0.16, 0.88, 0], [0.1, 0.34, 0.34]);
  }

  // Printer stand cabinet with paper reams on shelf (Station 16 at [4.7, 0.82, -1.5])
  const pStand = kit.group(root, [4.7, 0, -1.5]);
  kit.rbox(pStand, "#e8e4dc", [0, 0.39, 0], [0.96, 0.78, 0.86], 0.02);
  kit.rbox(pStand, LIGHT_OAK, [0, 0.8, 0], [1.04, 0.04, 0.92], 0.015);
  kit.box(pStand, "#c9c4ba", [0, 0.4, 0.435], [0.76, 0.56, 0.02]);

  // Overhead acoustic timber baffle beam with integrated LED diffuser (Station 17 at [2.6, 2.6, -0.5])
  kit.rbox(root, LIGHT_OAK, [2.6, 2.52, -0.5], [3.6, 0.16, 0.62], 0.02);
  kit.box(root, "#fff7df", [2.6, 2.435, -0.5], [3.3, 0.016, 0.24], {
    shadow: false,
    mat: { emissive: "#ffe9b8", emissiveIntensity: 0.8 },
  });
  kit.cyl(root, STEEL_DARK, [1.2, 2.86, -0.5], 0.016, 0.016, 0.55, { seg: 8 });
  kit.cyl(root, STEEL_DARK, [4.0, 2.86, -0.5], 0.016, 0.016, 0.55, { seg: 8 });

  // Spinning ceiling air circulator over open desks
  const circ = kit.group(root, [0.4, 2.75, -0.6]);
  kit.cyl(root, STEEL_DARK, [0.4, 2.95, -0.6], 0.025, 0.025, 0.35, { seg: 8 });
  kit.cyl(circ, STEEL_DARK, [0, 0, 0], 0.12, 0.12, 0.07, { seg: 14 });
  circ.userData.spin = 2.0;
  for (let i = 0; i < 3; i += 1) {
    const a = (i / 3) * Math.PI * 2;
    const bl = kit.group(circ, [0, 0, 0], [0, a, 0]);
    kit.rbox(bl, "#cbd5e1", [0.42, 0, 0], [0.68, 0.018, 0.14], 0.008, { shadow: false });
  }

  // ---------------- Zone 3: Break Corner (lounge sofa, kitchenette, café, water cooler) ----------------
  // Warm terracotta 2-seater breakroom sofa facing the café table
  addBreakSofa(kit, root, 1.3, 1.75, -0.55);
  // Compact kitchenette counter with sink, faucet, espresso machine along south break edge
  addKitchenette(kit, root, 2.75, 4.52);

  // Freestanding coffee-bar shelving unit on east side (Station 19 at [5.15, 1.4, 2.2])
  const cShelf = kit.group(root, [5.15, 0, 2.2]);
  for (const sz of [-0.62, 0.62]) {
    kit.box(cShelf, STEEL_DARK, [0, 0.72, sz], [0.76, 1.44, 0.06]);
  }
  kit.box(cShelf, LIGHT_OAK, [0, 1.37, 0], [0.84, 0.06, 1.36]);
  kit.box(cShelf, LIGHT_OAK, [0, 0.78, 0], [0.78, 0.05, 1.24]);
  kit.box(cShelf, LIGHT_OAK, [0, 0.22, 0], [0.78, 0.05, 1.24]);
  kit.cyl(cShelf, "#d97a54", [0, 0.92, -0.28], 0.11, 0.11, 0.22, { seg: 14 });
  kit.cyl(cShelf, "#2d6a6d", [0, 0.9, 0.22], 0.1, 0.1, 0.18, { seg: 14 });

  // Round breakroom café table (Station 21 at [2.8, 0.75, 3.0])
  const cafe = kit.group(root, [2.8, 0, 3.0]);
  kit.cyl(cafe, "#faf7f0", [0, 0.725, 0], 0.68, 0.68, 0.05, { seg: 28 });
  kit.cyl(cafe, STEEL_DARK, [0, 0.36, 0], 0.045, 0.045, 0.7, { seg: 12 });
  kit.cyl(cafe, STEEL_DARK, [0, 0.025, 0], 0.32, 0.32, 0.05, { seg: 20 });
  for (const [sx, sz] of [[-0.85, 0.2], [0.85, -0.25]] as const) {
    kit.cyl(cafe, LIGHT_OAK, [sx, 0.46, sz], 0.2, 0.2, 0.04, { seg: 16 });
    kit.cyl(cafe, STEEL_DARK, [sx, 0.23, sz], 0.025, 0.025, 0.44, { seg: 10 });
    kit.cyl(cafe, STEEL_DARK, [sx, 0.02, sz], 0.16, 0.16, 0.03, { seg: 14 });
  }

  // Woven striped breakroom mat with fringe in front of water cooler (Station 20 / badge 21 at [4.4, 0.03, 3.8])
  const wMat = kit.group(root, [4.4, 0, 3.8]);
  kit.rbox(wMat, "#2f6b70", [0, 0.015, 0], [1.18, 0.03, 0.96], 0.012, { mat: { rough: 0.96 } });
  kit.plane(wMat, "#e8dec8", [0, 0.031, 0], 0.96, 0.74, { mat: { rough: 0.96 } });
  kit.plane(wMat, "#d97a54", [-0.36, 0.032, 0], 0.1, 0.72, { mat: { rough: 0.96 } });
  kit.plane(wMat, "#d97a54", [0.36, 0.032, 0], 0.1, 0.72, { mat: { rough: 0.96 } });
  for (let fz = -0.36; fz <= 0.36; fz += 0.12) {
    kit.box(wMat, "#ebe3d3", [-0.62, 0.01, fz], [0.08, 0.012, 0.04], { shadow: false });
    kit.box(wMat, "#ebe3d3", [0.62, 0.01, fz], [0.08, 0.012, 0.04], { shadow: false });
  }
  // Water cooler dispenser tower right behind the woven mat (clear of station by > 0.65m)
  const cooler = kit.group(root, [5.38, 0, 3.8]);
  kit.rbox(cooler, "#f5f5f2", [0, 0.5, 0], [0.42, 1.0, 0.42], 0.03);
  kit.box(cooler, "#343b46", [-0.215, 0.64, 0], [0.02, 0.22, 0.28]);
  kit.cyl(cooler, "#3b82f6", [-0.23, 0.72, -0.06], 0.016, 0.016, 0.04, { rot: [0, 0, Math.PI / 2], seg: 8 });
  kit.cyl(cooler, "#ef4444", [-0.23, 0.72, 0.06], 0.016, 0.016, 0.04, { rot: [0, 0, Math.PI / 2], seg: 8 });
  kit.cyl(cooler, "#7dd3fc", [0, 1.24, 0], 0.15, 0.15, 0.46, { seg: 18, mat: { rough: 0.18, opacity: 0.85 } });

  // Round woven accent rug under central aisle station (Station 23 at [0.1, 0.02, 2.2])
  kit.cyl(root, "#c99b6d", [0.1, 0.01, 2.2], 0.62, 0.62, 0.02, { seg: 28, mat: { rough: 0.95 } });
  kit.cyl(root, "#e8d6be", [0.1, 0.016, 2.2], 0.42, 0.42, 0.012, { seg: 24, mat: { rough: 0.95 } });

  // Varied indoor greenery across the studio
  addPottedFicus(kit, root, -5.25, 0.7, 1.08);
  addPottedFicus(kit, root, 0.3, 4.15, 0.85);
  addSnakePlant(kit, root, 5.45, -2.65);
  addSnakePlant(kit, root, -0.05, -0.2);

  // Warm studio interior point lights (no shadows)
  const lightA = new THREE.PointLight("#fff0d6", 1.15, 13, 1.5);
  lightA.position.set(-2.5, 2.3, -2.5);
  root.add(lightA);
  const lightB = new THREE.PointLight("#ffe8c8", 1.05, 12, 1.5);
  lightB.position.set(2.8, 2.5, 2.4);
  root.add(lightB);

  return root;
}
