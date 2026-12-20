// Author: Prof Ash (ash@keyexchange.org)
import * as THREE from "three";
import type { ModelKit } from "../models.ts";
import { onRing } from "../geom.ts";

const FLOOR_WOOD = "#d7b07c";
const FLOOR_PLANK = "#c99e68";
const WALL_CREAM = "#f6efe1";
const WAINSCOT = "#c4945e";
const TRIM_OAK = "#a67542";
const DARK_WOOD = "#7a522d";
const BOARD_GREEN = "#2d5a43";
const RUG_TEAL = "#3c8589";
const RUG_GOLD = "#e6b85c";
const METAL_DARK = "#454c56";
const WINDOW_GLASS = "#cde8ff";
const SKY_OUTSIDE = "#a8d6f5";
const GRASS_OUTSIDE = "#7eb560";
const LEAF_GREEN = "#4c8f47";
const LEAF_LIGHT = "#6ab05a";

function addStudentDesk(kit: ModelKit, parent: THREE.Object3D, x: number, z: number): void {
  const g = kit.group(parent, [x, 0, z]);
  // Tabletop at y = 0.72 (top face = 0.72, thickness 0.05 -> center y = 0.695)
  kit.rbox(g, "#d8a86a", [0, 0.695, 0], [1.22, 0.05, 0.72], 0.015);
  // Book cubby box underneath
  kit.box(g, "#b9874e", [0, 0.59, 0], [1.06, 0.14, 0.58]);
  // Pencil groove strip
  kit.box(g, TRIM_OAK, [0, 0.722, -0.28], [0.55, 0.008, 0.03], { shadow: false });
  // Four tubular legs
  for (const sx of [-0.52, 0.52]) {
    for (const sz of [-0.28, 0.28]) {
      kit.cyl(g, METAL_DARK, [sx, 0.34, sz], 0.022, 0.022, 0.68, { seg: 10 });
    }
  }
  // Chair tucked slightly behind (+Z side, facing -Z chalkboard)
  const ch = kit.group(g, [0, 0, 0.56]);
  kit.rbox(ch, "#c48d52", [0, 0.42, 0], [0.46, 0.04, 0.44], 0.015);
  kit.rbox(ch, "#c48d52", [0, 0.68, 0.2], [0.44, 0.26, 0.04], 0.015);
  for (const sx of [-0.19, 0.19]) {
    kit.cyl(ch, METAL_DARK, [sx, 0.21, -0.17], 0.016, 0.016, 0.42, { seg: 8 });
    kit.cyl(ch, METAL_DARK, [sx, 0.41, 0.19], 0.016, 0.016, 0.82, { seg: 8 });
  }
}

function addWallWindow(kit: ModelKit, parent: THREE.Object3D, z: number): void {
  const wg = kit.group(parent, [-5.92, 1.85, z]);
  // Outer frame
  kit.box(wg, "#f9f6ee", [0.06, 0.88, 0], [0.16, 0.08, 1.56]);
  kit.box(wg, "#f9f6ee", [0.06, -0.88, 0], [0.16, 0.08, 1.56]);
  kit.box(wg, "#f9f6ee", [0.06, 0, -0.74], [0.16, 1.76, 0.08]);
  kit.box(wg, "#f9f6ee", [0.06, 0, 0.74], [0.16, 1.76, 0.08]);
  // Mullions
  kit.box(wg, "#f9f6ee", [0.06, 0, 0], [0.08, 1.7, 0.05]);
  kit.box(wg, "#f9f6ee", [0.06, 0.08, 0], [0.08, 0.05, 1.46]);
  // Sunlit sky glass pane
  kit.box(wg, WINDOW_GLASS, [-0.01, 0, 0], [0.03, 1.66, 1.42], {
    shadow: false,
    mat: { rough: 0.15, emissive: SKY_OUTSIDE, emissiveIntensity: 0.35 },
  });
}

function addBookRow(
  kit: ModelKit,
  parent: THREE.Object3D,
  x: number,
  y: number,
  zStart: number,
  colors: readonly string[],
): void {
  let z = zStart;
  for (let i = 0; i < colors.length; i += 1) {
    const h = 0.24 + (i % 3) * 0.04;
    const thick = 0.07;
    kit.box(parent, colors[i]!, [x, y + h / 2, z], [0.24, h, thick]);
    z += thick + 0.018;
  }
}

export function buildClassroomDecor(kit: ModelKit): THREE.Group {
  const root = new THREE.Group();

  // ---------------- Floor & Outdoor Schoolyard Context ----------------
  // Base outside lawn apron
  kit.box(root, GRASS_OUTSIDE, [0, -0.18, 0], [22, 0.16, 18], { mat: { rough: 0.92 } });
  // Brick schoolhouse foundation skirt (top at y = -0.04, strictly below floor y = 0)
  kit.box(root, "#a45842", [0, -0.16, 0], [12.4, 0.24, 10.4], { mat: { rough: 0.88 } });
  // Main classroom maple wood floor (top at y = 0)
  kit.box(root, FLOOR_WOOD, [0, -0.05, 0], [12.0, 0.1, 10.0], { mat: { rough: 0.68 } });
  // Subtle plank accent strips
  for (let z = -4.2; z <= 4.2; z += 1.4) {
    kit.plane(root, FLOOR_PLANK, [0, 0.003, z], 11.8, 0.06, { mat: { rough: 0.72 } });
  }

  // Outdoor trees beyond the west windows for sunlit context
  for (const [tx, tz, s] of [
    [-8.4, -2.6, 1.15],
    [-8.2, 1.8, 0.95],
    [-2.5, -7.4, 1.1],
    [3.8, -7.2, 1.0],
  ] as const) {
    const tr = kit.group(root, [tx, -0.1, tz]);
    kit.cyl(tr, "#7c5538", [0, 1.2 * s, 0], 0.18 * s, 0.24 * s, 2.4 * s, { seg: 10 });
    kit.sphere(tr, LEAF_GREEN, [0, 2.7 * s, 0], 1.05 * s, { seg: 14 });
    kit.sphere(tr, LEAF_LIGHT, [0.45 * s, 3.1 * s, 0.35 * s], 0.72 * s, { seg: 12 });
  }

  // ---------------- North Wall (-Z = -5.0, always visible in default view) ----------------
  const northWall = kit.group(root, [0, 0, -5.0]);
  northWall.userData.cutaway = [0, -1];
  kit.box(northWall, WALL_CREAM, [0, 1.6, 0], [12.2, 3.2, 0.18], { mat: { rough: 0.85 } });
  kit.box(northWall, WAINSCOT, [0, 0.45, 0.1], [12.0, 0.9, 0.04], { mat: { rough: 0.72 } });
  kit.box(northWall, TRIM_OAK, [0, 0.92, 0.12], [12.0, 0.06, 0.06]);
  kit.box(northWall, TRIM_OAK, [0, 3.14, 0.11], [12.0, 0.12, 0.08]);

  // Chalkboard mounted on North Wall (kept in root so stations 12 & 13 always have support)
  const board = kit.group(root, [-0.5, 0, -4.84]);
  kit.box(board, BOARD_GREEN, [0, 1.72, 0], [4.4, 1.32, 0.06], { mat: { rough: 0.88 } });
  // Oak frame around chalkboard
  kit.box(board, TRIM_OAK, [0, 2.41, 0.22], [4.56, 0.08, 0.56]); // top ledge y = 2.45 (Station 13)
  kit.box(board, TRIM_OAK, [0, 1.02, 0.28], [4.56, 0.06, 0.68]); // chalk ledge top y = 1.05 (Station 12)
  kit.box(board, TRIM_OAK, [-2.24, 1.72, 0.04], [0.08, 1.44, 0.08]);
  kit.box(board, TRIM_OAK, [2.24, 1.72, 0.04], [0.08, 1.44, 0.08]);
  // Chalk & felt eraser on board ledge
  kit.rbox(board, "#3d4048", [-2.0, 1.08, 0.18], [0.18, 0.05, 0.08], 0.01);
  kit.cyl(board, "#faf8f0", [-1.75, 1.065, 0.22], 0.012, 0.012, 0.1, { rot: [0, 0, Math.PI / 2], seg: 8 });
  // Colorful alphabet cards above the chalkboard
  const cardColors = ["#e85d5d", "#f0a830", "#4da86b", "#4689c8", "#9d63c4", "#e85d5d", "#f0a830", "#4da86b"];
  for (let i = 0; i < cardColors.length; i += 1) {
    kit.box(northWall, cardColors[i]!, [-2.25 + i * 0.52, 2.75, 0.12], [0.38, 0.34, 0.03]);
  }
  // School wall clock to the left of the chalkboard
  const clock = kit.group(northWall, [-3.6, 2.35, 0.14]);
  kit.cyl(clock, DARK_WOOD, [0, 0, 0], 0.34, 0.34, 0.06, { rot: [Math.PI / 2, 0, 0], seg: 24 });
  kit.cyl(clock, "#fffdf6", [0, 0, 0.032], 0.28, 0.28, 0.02, { rot: [Math.PI / 2, 0, 0], seg: 24 });
  kit.box(clock, "#1f242c", [0, 0.07, 0.05], [0.02, 0.16, 0.01], { shadow: false });
  kit.box(clock, "#1f242c", [0.06, 0, 0.05], [0.14, 0.02, 0.01], { shadow: false });

  // ---------------- West Wall (-X = -6.0, sunlit windows) ----------------
  const westWall = kit.group(root, [-6.0, 0, 0]);
  westWall.userData.cutaway = [-1, 0];
  // Solid wall piers around two tall windows (windows at z = -0.8 and z = 1.6)
  kit.box(westWall, WALL_CREAM, [0, 0.46, 0], [0.18, 0.92, 10.0], { mat: { rough: 0.85 } });
  kit.box(westWall, WALL_CREAM, [0, 2.95, 0], [0.18, 0.5, 10.0], { mat: { rough: 0.85 } });
  kit.box(westWall, WALL_CREAM, [0, 1.85, -3.5], [0.18, 1.9, 3.0], { mat: { rough: 0.85 } });
  kit.box(westWall, WALL_CREAM, [0, 1.85, 0.4], [0.18, 1.9, 0.8], { mat: { rough: 0.85 } });
  kit.box(westWall, WALL_CREAM, [0, 1.85, 3.7], [0.18, 1.9, 2.6], { mat: { rough: 0.85 } });
  kit.box(westWall, WAINSCOT, [0.1, 0.45, 0], [0.04, 0.9, 10.0], { mat: { rough: 0.72 } });
  kit.box(westWall, TRIM_OAK, [0.11, 3.14, 0], [0.08, 0.12, 10.0]);
  addWallWindow(kit, root, -0.8);
  addWallWindow(kit, root, 1.6);

  // Wide wooden window sill at z = -0.8 (Station 7 at [-5.35, 0.95, -0.8])
  kit.rbox(root, TRIM_OAK, [-5.45, 0.92, -0.8], [0.85, 0.06, 1.68], 0.015);
  kit.box(root, DARK_WOOD, [-5.65, 0.74, -1.45], [0.42, 0.32, 0.08]);
  kit.box(root, DARK_WOOD, [-5.65, 0.74, -0.15], [0.42, 0.32, 0.08]);

  // ---------------- Cutaway South Wall (+Z = 5.0) & East Wall (+X = 6.0) ----------------
  const southWall = kit.group(root, [0, 0, 5.0]);
  southWall.userData.cutaway = [0, 1];
  kit.box(southWall, WALL_CREAM, [1.5, 1.6, 0], [9.2, 3.2, 0.18], { mat: { rough: 0.85 } });
  kit.box(southWall, WALL_CREAM, [-5.3, 1.6, 0], [1.6, 3.2, 0.18], { mat: { rough: 0.85 } });
  kit.box(southWall, WALL_CREAM, [-3.8, 2.75, 0], [1.6, 0.9, 0.18], { mat: { rough: 0.85 } });
  // Classroom door leaf slightly ajar
  kit.rbox(southWall, "#9b6438", [-3.8, 1.15, -0.02], [1.28, 2.26, 0.08], 0.02);
  kit.box(southWall, WINDOW_GLASS, [-3.8, 1.65, -0.02], [0.68, 0.72, 0.1], { shadow: false });
  kit.sphere(southWall, "#e6b84c", [-3.3, 1.05, -0.09], 0.045, { seg: 10 });
  // Permanent low threshold baseboard on south & east edges
  kit.box(root, TRIM_OAK, [0, 0.1, 4.96], [12.0, 0.2, 0.1]);
  kit.box(root, TRIM_OAK, [5.96, 0.1, 0], [0.1, 0.2, 10.0]);

  const eastWall = kit.group(root, [6.0, 0, 0]);
  eastWall.userData.cutaway = [1, 0];
  kit.box(eastWall, WALL_CREAM, [0, 1.6, 0], [0.18, 3.2, 10.0], { mat: { rough: 0.85 } });
  kit.box(eastWall, WAINSCOT, [-0.1, 0.45, 0], [0.04, 0.9, 10.0], { mat: { rough: 0.72 } });
  // Cork bulletin board on east wall (visible on turn=2)
  kit.box(eastWall, "#c68b52", [-0.12, 1.75, -1.0], [0.05, 1.2, 2.6]);
  kit.box(eastWall, TRIM_OAK, [-0.12, 2.37, -1.0], [0.08, 0.06, 2.68]);
  kit.box(eastWall, TRIM_OAK, [-0.12, 1.13, -1.0], [0.08, 0.06, 2.68]);

  // ---------------- Zone 0: Door & Coat Hooks ----------------
  // Woven welcome mat (Station 0 at [-4.2, 0.03, 3.9])
  kit.rbox(root, "#b87a4b", [-4.2, 0.015, 3.9], [1.4, 0.03, 0.95], 0.01, { mat: { rough: 0.95 } });
  kit.plane(root, "#8d5832", [-4.2, 0.031, 3.9], 1.18, 0.72, { mat: { rough: 0.95 } });

  // Coat bench along south edge (Station 1 at [-2.2, 0.45, 4.1])
  const bench = kit.group(root, [-2.2, 0, 4.1]);
  kit.rbox(bench, "#c99254", [0, 0.425, 0], [1.75, 0.05, 0.62], 0.015);
  for (const sx of [-0.74, 0.74]) {
    kit.box(bench, DARK_WOOD, [sx, 0.2, 0], [0.07, 0.4, 0.54]);
  }
  kit.box(bench, "#b68046", [0, 0.14, 0], [1.46, 0.04, 0.46]);

  // Boot tray (Station 2 at [-0.2, 0.04, 4.1])
  kit.rbox(root, "#4b5563", [-0.2, 0.02, 4.1], [1.15, 0.04, 0.72], 0.015, { mat: { rough: 0.85 } });

  // Tall cubby & coat-hook unit on south-west wall (Station 3 at [-5.1, 1.35, 2.3], Station 4 at [-5.1, 2.25, 3.6])
  const cubby = kit.group(root, [-5.25, 0, 2.95]);
  kit.box(cubby, "#b88248", [0, 1.125, -1.25], [0.95, 2.25, 0.07]); // north side
  kit.box(cubby, "#b88248", [0, 1.125, 1.25], [0.95, 2.25, 0.07]); // south side
  kit.box(cubby, "#b88248", [-0.44, 1.125, 0], [0.07, 2.25, 2.5]); // back
  kit.box(cubby, "#cc965a", [0, 2.215, 0], [1.0, 0.07, 2.58]); // top shelf y = 2.25 (Station 4)
  kit.box(cubby, "#cc965a", [0, 1.32, 0], [0.96, 0.06, 2.46]); // middle shelf y = 1.35 (Station 3)
  kit.box(cubby, "#cc965a", [0, 0.42, 0], [0.96, 0.06, 2.46]); // lower cubby seat
  // Coat hooks along back panel
  for (let hz = -0.9; hz <= 0.9; hz += 0.45) {
    kit.cyl(cubby, "#d8b454", [-0.36, 1.05, hz], 0.018, 0.018, 0.1, { rot: [0, 0, Math.PI / 2], seg: 8 });
  }

  // ---------------- Zone 1: Reading Corner ----------------
  // Round teal & gold reading rug (Station 5 at [-3.5, 0.03, 1.7])
  kit.cyl(root, RUG_TEAL, [-3.6, 0.015, 0.9], 1.75, 1.75, 0.03, { seg: 36, mat: { rough: 0.94 } });
  kit.cyl(root, RUG_GOLD, [-3.6, 0.022, 0.9], 1.28, 1.28, 0.02, { seg: 32, mat: { rough: 0.94 } });
  kit.cyl(root, RUG_TEAL, [-3.6, 0.026, 0.9], 0.72, 0.72, 0.016, { seg: 28, mat: { rough: 0.94 } });

  // Storytime wooden stool (Station 6 at [-4.6, 0.42, 0.6])
  const stool = kit.group(root, [-4.6, 0, 0.6]);
  kit.cyl(stool, "#d49b5c", [0, 0.395, 0], 0.34, 0.34, 0.05, { seg: 20 });
  for (let i = 0; i < 4; i += 1) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    kit.cyl(stool, DARK_WOOD, onRing(0.2, a, 0.19, 0, 0), 0.024, 0.02, 0.38, { seg: 8 });
  }

  // Reading corner floor cushion mat (Station 11 at [-3.4, 0.03, -2.1])
  kit.rbox(root, "#d97a54", [-3.4, 0.015, -2.1], [1.2, 0.03, 1.05], 0.012, { mat: { rough: 0.92 } });

  // Tall corner bookcase along north-west wall (Station 8 at [-5.15, 1.45, -2.5], Station 9 at [-5.15, 2.35, -3.7])
  const bookcase = kit.group(root, [-5.28, 0, -3.15]);
  kit.box(bookcase, "#9c6b3b", [0, 1.175, -1.25], [0.95, 2.35, 0.07]);
  kit.box(bookcase, "#9c6b3b", [0, 1.175, 1.25], [0.95, 2.35, 0.07]);
  kit.box(bookcase, "#8a5c30", [-0.44, 1.175, 0], [0.06, 2.35, 2.5]);
  kit.box(bookcase, "#b47f49", [0, 2.315, 0], [1.0, 0.07, 2.58]); // crown top y = 2.35 (Station 9)
  kit.box(bookcase, "#b47f49", [0, 1.42, 0], [0.96, 0.06, 2.46]); // shelf top y = 1.45 (Station 8)
  kit.box(bookcase, "#b47f49", [0, 0.75, 0], [0.96, 0.06, 2.46]);
  kit.box(bookcase, "#b47f49", [0, 0.06, 0], [0.96, 0.12, 2.46]);
  // Decorative books on lower shelf and far end of middle shelf
  addBookRow(kit, bookcase, -0.05, 0.78, -1.05, ["#d44a42", "#3a78b5", "#e8b43c", "#479663", "#8854a8", "#d97236"]);
  addBookRow(kit, bookcase, -0.05, 0.78, 0.15, ["#4a8c8f", "#c94c6b", "#5c7bc9", "#d49a3a", "#659e4b"]);
  addBookRow(kit, bookcase, -0.05, 1.45, -1.05, ["#3d6ba8", "#d65a47", "#4ba368", "#e0a938", "#7a52a3"]);

  // Hanging schoolhouse pendant lamp over reading corner (Station 5 at [-2.0, 2.45, 0.5])
  const lamp1 = kit.group(root, [-2.0, 0, 0.5]);
  kit.cyl(lamp1, METAL_DARK, [0, 2.9, 0], 0.02, 0.02, 0.8, { seg: 8 });
  kit.cyl(lamp1, "#e8b84b", [0, 2.42, 0], 0.44, 0.52, 0.06, { seg: 24 }); // top face y = 2.45
  kit.dome(lamp1, "#fff3cc", [0, 2.39, 0], 0.24, {
    rot: [Math.PI, 0, 0],
    shadow: false,
    mat: { emissive: "#ffe49e", emissiveIntensity: 0.75, rough: 0.25 },
  });

  // ---------------- Zone 2: Teacher Desk & Science Corner ----------------
  // Teacher's desk (Station 11 at [-0.8, 0.78, -2.1])
  const tDesk = kit.group(root, [-0.8, 0, -2.1]);
  kit.rbox(tDesk, "#b87e45", [0, 0.75, 0], [2.1, 0.06, 1.05], 0.02); // top y = 0.78
  // Green desk blotter
  kit.box(tDesk, "#2f6b55", [0, 0.783, 0.04], [0.88, 0.008, 0.56], { shadow: false });
  // Left & right drawer pedestals
  kit.box(tDesk, "#9c6634", [-0.74, 0.36, 0], [0.52, 0.72, 0.92]);
  kit.box(tDesk, "#9c6634", [0.74, 0.36, 0], [0.52, 0.72, 0.92]);
  kit.box(tDesk, "#a8723d", [0, 0.42, 0.42], [1.0, 0.6, 0.05]); // modesty panel
  for (const sx of [-0.74, 0.74]) {
    for (const dy of [0.2, 0.42, 0.6]) {
      kit.box(tDesk, "#d9b35c", [sx, dy, -0.47], [0.16, 0.025, 0.03], { shadow: false });
    }
  }
  // Teacher's chair behind desk
  const tChair = kit.group(root, [-0.8, 0, -2.95]);
  kit.rbox(tChair, "#375673", [0, 0.45, 0], [0.52, 0.07, 0.5], 0.02);
  kit.rbox(tChair, "#375673", [0, 0.76, -0.22], [0.48, 0.42, 0.07], 0.02);
  kit.cyl(tChair, METAL_DARK, [0, 0.24, 0], 0.035, 0.035, 0.38, { seg: 10 });
  kit.cyl(tChair, METAL_DARK, [0, 0.04, 0], 0.28, 0.28, 0.04, { seg: 14 });

  // Teacher floor mat (Station 13 at [1.6, 0.02, -3.4])
  kit.rbox(root, "#c79e69", [1.6, 0.01, -3.4], [1.1, 0.02, 0.9], 0.01, { mat: { rough: 0.9 } });

  // Science shelf cabinet along north-east wall (Station 16 at [3.2, 1.4, -4.35])
  const sciCab = kit.group(root, [3.2, 0, -4.4]);
  kit.box(sciCab, "#a87542", [-0.76, 0.7, 0], [0.07, 1.4, 0.82]);
  kit.box(sciCab, "#a87542", [0.76, 0.7, 0], [0.07, 1.4, 0.82]);
  kit.box(sciCab, "#946436", [0, 0.7, -0.38], [1.52, 1.4, 0.06]);
  kit.box(sciCab, "#c28c53", [0, 1.37, 0], [1.62, 0.06, 0.9]); // top y = 1.40 (Station 16)
  kit.box(sciCab, "#c28c53", [0, 0.72, 0], [1.48, 0.05, 0.78]);
  kit.box(sciCab, "#c28c53", [0, 0.06, 0], [1.48, 0.12, 0.78]);
  // Colored lab bins on lower shelf
  kit.rbox(sciCab, "#4585b8", [-0.38, 0.9, 0.04], [0.45, 0.28, 0.48], 0.02);
  kit.rbox(sciCab, "#e09a38", [0.32, 0.9, 0.04], [0.45, 0.28, 0.48], 0.02);

  // Tall supply cupboard at north-east corner (Station 17 at [4.8, 2.25, -4.35])
  const cupboard = kit.group(root, [4.8, 0, -4.4]);
  kit.rbox(cupboard, "#5c7e6f", [0, 1.11, 0], [1.3, 2.22, 0.92], 0.02);
  kit.box(cupboard, TRIM_OAK, [0, 2.225, 0], [1.38, 0.05, 0.98]); // top y = 2.25 (Station 17)
  // Cupboard double doors detail
  kit.box(cupboard, "#4b6b5d", [-0.31, 1.1, 0.465], [0.56, 1.96, 0.02]);
  kit.box(cupboard, "#4b6b5d", [0.31, 1.1, 0.465], [0.56, 1.96, 0.02]);
  kit.cyl(cupboard, "#e6b84c", [-0.07, 1.15, 0.49], 0.015, 0.015, 0.16, { seg: 8 });
  kit.cyl(cupboard, "#e6b84c", [0.07, 1.15, 0.49], 0.015, 0.015, 0.16, { seg: 8 });

  // ---------------- Zone 3: Desk Rows & Art Corner ----------------
  // Four student desks in 2x2 layout
  addStudentDesk(kit, root, 1.8, -1.0); // Station 18
  addStudentDesk(kit, root, 4.2, -1.0); // Station 19
  addStudentDesk(kit, root, 3.9, 2.2); // Station 21
  addStudentDesk(kit, root, 1.6, 0.65); // Extra desk to make rows feel full

  // Freestanding art & paint shelving rack on east side (Station 20 at [5.15, 1.35, 0.8])
  const artRack = kit.group(root, [5.15, 0, 0.8]);
  for (const sz of [-0.62, 0.62]) {
    kit.box(artRack, DARK_WOOD, [0, 0.72, sz], [0.76, 1.44, 0.07]);
  }
  kit.box(artRack, "#d6a468", [0, 1.32, 0], [0.84, 0.06, 1.38]); // top y = 1.35 (Station 20)
  kit.box(artRack, "#d6a468", [0, 0.76, 0], [0.78, 0.05, 1.24]);
  kit.box(artRack, "#d6a468", [0, 0.22, 0], [0.78, 0.05, 1.24]);
  // Stacked art paper pads on lower shelves
  kit.box(artRack, "#f5f2e8", [0, 0.82, -0.25], [0.5, 0.07, 0.42]);
  kit.box(artRack, "#f2b8c6", [0, 0.88, -0.25], [0.46, 0.05, 0.38]);
  kit.box(artRack, "#9bd4e0", [0, 0.3, 0.15], [0.52, 0.1, 0.44]);

  // Matching brass schoolhouse pendant lamp over desk rows (Station 20 at [2.4, 2.45, 2.8])
  const lamp2 = kit.group(root, [2.4, 0, 2.8]);
  kit.cyl(lamp2, METAL_DARK, [0, 2.9, 0], 0.02, 0.02, 0.8, { seg: 8 });
  kit.cyl(lamp2, "#e8b84b", [0, 2.42, 0], 0.44, 0.52, 0.06, { seg: 24 }); // top face y = 2.45
  kit.dome(lamp2, "#fff3cc", [0, 2.39, 0], 0.24, {
    rot: [Math.PI, 0, 0],
    shadow: false,
    mat: { emissive: "#ffe49e", emissiveIntensity: 0.75, rough: 0.25 },
  });

  // Spinning ceiling fan suspended near center-north (clear of board view)
  const fanHub = kit.group(root, [0.4, 2.82, -0.4]);
  kit.cyl(root, METAL_DARK, [0.4, 3.0, -0.4], 0.03, 0.03, 0.32, { seg: 10 });
  kit.cyl(fanHub, "#d8b454", [0, 0, 0], 0.14, 0.12, 0.08, { seg: 16 });
  fanHub.userData.spin = 1.6;
  for (let i = 0; i < 4; i += 1) {
    const a = (i / 4) * Math.PI * 2;
    const blade = kit.group(fanHub, [0, 0, 0], [0, a, 0]);
    kit.rbox(blade, "#b07d47", [0.44, 0, 0], [0.72, 0.02, 0.15], 0.008, { shadow: false });
  }

  // Warm interior point lights (no shadows)
  const lightA = new THREE.PointLight("#ffeed2", 1.15, 13, 1.5);
  lightA.position.set(-0.5, 2.6, -2.6);
  root.add(lightA);
  const lightB = new THREE.PointLight("#ffe6bf", 0.95, 12, 1.5);
  lightB.position.set(-3.2, 2.2, 0.4);
  root.add(lightB);

  return root;
}
