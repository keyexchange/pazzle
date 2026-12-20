// Author: Prof Ash (ash@keyexchange.org)
import * as THREE from "three";
import type { ModelKit, P3 } from "../models.ts";

/**
 * Architectural cutaway of the Family Home (Palace 0).
 * Footprint: interior X in [-5.4, 5.4], Z in [-4.4, 4.4], wall height 3.0.
 * Outer walls carry `userData.cutaway` so they hide cleanly when the camera is outside them,
 * while all furniture and station supports stay visible from every orbit angle.
 */
export function buildHomeDecor(kit: ModelKit): THREE.Group {
  const root = new THREE.Group();

  // Palette
  const lawn = "#82a86b";
  const soil = "#6e533e";
  const stone = "#c8c0b2";
  const woodFloor = "#c69663";
  const woodDark = "#784d2c";
  const woodMid = "#9b693f";
  const woodLight = "#ddb483";
  const wallCream = "#f3eadb";
  const wallWarm = "#ede0cc";
  const trimWhite = "#fbf8f2";
  const brick = "#a64c3b";
  const brickDark = "#7d3528";
  const sofaGreen = "#497462";
  const rugCream = "#e9dec9";
  const rugRose = "#b85c54";
  const rugBlue = "#56748f";
  const quiltBlue = "#4d7899";
  const quiltCoral = "#cf6a5a";
  const brass = "#d2a246";
  const glass = "#b8dff2";

  // ------------------------------------------------------------------ Garden plinth & context
  kit.rbox(root, soil, [0, -0.34, 0], [15.4, 0.48, 13.4], 0.12);
  kit.rbox(root, lawn, [0, -0.09, 0], [15.6, 0.14, 13.6], 0.08);

  // Flagstone walkway leading to the front door (Z = +4.4, X = +3.0)
  for (let i = 0; i < 3; i += 1) {
    kit.rbox(root, stone, [3.0 + (i % 2 === 0 ? -0.06 : 0.08), -0.01, 5.05 + i * 0.62], [1.15, 0.04, 0.48], 0.02);
  }
  // Garden bushes & small flowerbeds outside the back-left and front-right corners
  for (const [bx, bz, r] of [
    [-6.6, -5.2, 0.62],
    [-7.0, -4.1, 0.48],
    [6.5, -5.1, 0.58],
    [6.7, 4.9, 0.45],
    [-6.6, 4.8, 0.52],
  ] as const) {
    kit.sphere(root, "#4f7d44", [bx, r * 0.72, bz], r, { scale: [1.1, 0.85, 1.1] });
    kit.sphere(root, "#669653", [bx + r * 0.35, r * 0.55, bz + r * 0.25], r * 0.65);
  }
  // Small courtyard tree on the far back-left for silhouette depth
  kit.cyl(root, "#6b4a33", [-6.7, 1.15, -5.4], 0.14, 0.2, 2.3, { seg: 10 });
  kit.sphere(root, "#528246", [-6.7, 2.75, -5.4], 1.05, { scale: [1.1, 0.9, 1.1] });
  kit.sphere(root, "#6fa159", [-6.1, 2.55, -5.0], 0.65);
  // Exterior wooden step at front door
  kit.rbox(root, stone, [3.0, 0.02, 4.68], [1.5, 0.08, 0.45], 0.02);

  // ------------------------------------------------------------------ Main house floor & foundation
  kit.box(root, "#dcd3c4", [0, -0.08, 0], [11.2, 0.12, 9.2]);
  // Main oak plank floor (surface cleanly at y = 0.0, no z-fighting)
  kit.box(root, woodFloor, [0, -0.01, 0], [10.8, 0.02, 8.8], { shadow: false });
  // Subtle plank groove lines
  for (let z = -3.8; z <= 3.8; z += 0.95) {
    kit.box(root, "#b48350", [0, 0.002, z], [10.6, 0.004, 0.025], { shadow: false });
  }
  // Hallway checkered tile inlay (X in [0.6, 5.2], Z in [1.2, 4.2])
  for (let ix = 0; ix < 6; ix += 1) {
    for (let iz = 0; iz < 4; iz += 1) {
      const c = (ix + iz) % 2 === 0 ? "#ebe3d5" : "#c5b6a0";
      kit.box(root, c, [0.98 + ix * 0.74, 0.006, 1.56 + iz * 0.74], [0.72, 0.012, 0.72], { shadow: false });
    }
  }

  // ------------------------------------------------------------------ Outer cutaway walls (height 3.0)
  const wallH = 3.0;
  const wallT = 0.22;

  // North wall (Z = -4.5, outward normal [0, -1]) with landing window & bedroom window
  const northWall = kit.group(root, [0, 0, -4.5]);
  northWall.userData.cutaway = [0, -1] as const;
  // Left section (X: -5.5 to -3.6)
  kit.box(northWall, wallCream, [-4.55, wallH / 2, 0], [1.9, wallH, wallT]);
  // Under landing window (X: -3.6 to -1.6, Y: 0..1.75)
  kit.box(northWall, wallCream, [-2.6, 0.875, 0], [2.0, 1.75, wallT]);
  // Above landing window (Y: 2.7..3.0)
  kit.box(northWall, wallCream, [-2.6, 2.85, 0], [2.0, 0.3, wallT]);
  // Window frame & glass (landing)
  kit.box(northWall, glass, [-2.6, 2.22, 0], [1.85, 0.92, 0.05], { mat: { opacity: 0.45, rough: 0.1 }, shadow: false });
  kit.box(northWall, trimWhite, [-2.6, 2.22, 0], [0.07, 0.94, 0.09], { shadow: false });
  kit.box(northWall, trimWhite, [-2.6, 2.22, 0], [1.9, 0.07, 0.09], { shadow: false });
  // Center pier (X: -1.6 to 1.6)
  kit.box(northWall, wallCream, [0, wallH / 2, 0], [3.2, wallH, wallT]);
  // Under bedroom window (X: 1.6 to 3.8, Y: 0..1.1)
  kit.box(northWall, wallCream, [2.7, 0.55, 0], [2.2, 1.1, wallT]);
  // Above bedroom window (Y: 2.55..3.0)
  kit.box(northWall, wallCream, [2.7, 2.775, 0], [2.2, 0.45, wallT]);
  kit.box(northWall, glass, [2.7, 1.82, 0], [2.05, 1.4, 0.05], { mat: { opacity: 0.45, rough: 0.1 }, shadow: false });
  kit.box(northWall, trimWhite, [2.7, 1.82, 0], [0.07, 1.42, 0.09], { shadow: false });
  kit.box(northWall, trimWhite, [2.7, 1.82, 0], [2.1, 0.07, 0.09], { shadow: false });
  kit.rbox(northWall, trimWhite, [2.7, 1.12, 0.14], [2.26, 0.08, 0.18], 0.02);
  // Right section (X: 3.8 to 5.5)
  kit.box(northWall, wallCream, [4.65, wallH / 2, 0], [1.7, wallH, wallT]);
  // Baseboard
  kit.box(northWall, trimWhite, [0, 0.08, 0.12], [10.8, 0.16, 0.04], { shadow: false });

  // West wall (X = -5.5, outward normal [-1, 0]) with living-room picture window
  const westWall = kit.group(root, [-5.5, 0, 0]);
  westWall.userData.cutaway = [-1, 0] as const;
  // Back half (Z: -4.5 to 0.5)
  kit.box(westWall, wallWarm, [0, wallH / 2, -2.0], [wallT, wallH, 5.0]);
  // Under living window (Z: 0.5 to 2.9, Y: 0..0.95)
  kit.box(westWall, wallWarm, [0, 0.475, 1.7], [wallT, 0.95, 2.4]);
  // Above living window (Y: 2.45..3.0)
  kit.box(westWall, wallWarm, [0, 2.725, 1.7], [wallT, 0.55, 2.4]);
  kit.box(westWall, glass, [0, 1.7, 1.7], [0.05, 1.46, 2.26], { mat: { opacity: 0.45, rough: 0.1 }, shadow: false });
  kit.box(westWall, trimWhite, [0, 1.7, 1.7], [0.09, 1.48, 0.07], { shadow: false });
  kit.box(westWall, trimWhite, [0, 1.7, 1.7], [0.09, 0.07, 2.3], { shadow: false });
  kit.rbox(westWall, trimWhite, [0.14, 0.98, 1.7], [0.18, 0.08, 2.46], 0.02);
  // Front corner (Z: 2.9 to 4.5)
  kit.box(westWall, wallWarm, [0, wallH / 2, 3.7], [wallT, wallH, 1.6]);
  kit.box(westWall, trimWhite, [0.12, 0.08, 0], [0.04, 0.16, 8.8], { shadow: false });

  // South wall (Z = +4.5, outward normal [0, 1]) — cuts away in default view
  const southWall = kit.group(root, [0, 0, 4.5]);
  southWall.userData.cutaway = [0, 1] as const;
  kit.box(southWall, wallCream, [-1.6, wallH / 2, 0], [7.8, wallH, wallT]);
  kit.box(southWall, wallCream, [4.65, wallH / 2, 0], [1.7, wallH, wallT]);
  // Transom above front door (X: 2.3..3.8)
  kit.box(southWall, wallCream, [3.05, 2.65, 0], [1.5, 0.7, wallT]);
  kit.rbox(southWall, woodDark, [2.32, 1.15, 0], [0.1, 2.3, 0.26], 0.02);
  kit.rbox(southWall, woodDark, [3.78, 1.15, 0], [0.1, 2.3, 0.26], 0.02);
  kit.rbox(southWall, woodDark, [3.05, 2.32, 0], [1.58, 0.1, 0.26], 0.02);
  // Open front door swung slightly outward-right
  const door = kit.group(southWall, [3.74, 0, 0.12], [0, 0.9, 0]);
  kit.rbox(door, "#8a382c", [-0.62, 1.12, 0], [1.24, 2.22, 0.08], 0.02);
  kit.sphere(door, brass, [-1.1, 1.05, 0.07], 0.05);

  // East wall (X = +5.5, outward normal [1, 0]) — cuts away in default view
  const eastWall = kit.group(root, [5.5, 0, 0]);
  eastWall.userData.cutaway = [1, 0] as const;
  kit.box(eastWall, wallWarm, [0, wallH / 2, 0], [wallT, wallH, 9.0]);
  kit.box(eastWall, trimWhite, [-0.12, 0.08, 0], [0.04, 0.16, 8.8], { shadow: false });

  // Low permanent plinth kerb around south/east so the cutaway floor edges look finished
  kit.box(root, trimWhite, [-1.6, 0.06, 4.45], [7.7, 0.12, 0.12]);
  kit.box(root, trimWhite, [4.65, 0.06, 4.45], [1.7, 0.12, 0.12]);
  kit.box(root, trimWhite, [5.45, 0.06, 0], [0.12, 0.12, 8.9]);

  // ------------------------------------------------------------------ Interior half-wall divider
  // Short, clean wainscot half-wall between Hall and Bedroom (height 1.04) so the bedroom stays open and airy
  kit.box(root, wallCream, [3.85, 0.5, 1.1], [2.9, 1.0, 0.18]);
  kit.rbox(root, woodMid, [3.85, 1.02, 1.1], [2.98, 0.05, 0.22], 0.015);
  kit.box(root, trimWhite, [3.85, 0.08, 1.2], [2.9, 0.16, 0.03], { shadow: false });
  kit.box(root, trimWhite, [3.85, 0.08, 1.0], [2.9, 0.16, 0.03], { shadow: false });

  // ------------------------------------------------------------------ ZONE 0: HALL (X: 0.6..5.2, Z: 1.2..4.2)
  // 0. Freestanding wooden hall tree with hat shelf (center [2.65, 1.62, 1.56], top at y = 1.62)
  for (const dx of [-0.42, 0.42]) {
    kit.cyl(root, woodDark, [2.65 + dx, 0.8, 1.28], 0.032, 0.035, 1.6, { seg: 10 });
  }
  kit.rbox(root, woodDark, [2.65, 1.58, 1.52], [1.05, 0.08, 0.66], 0.02);
  kit.box(root, woodMid, [2.65, 1.32, 1.28], [0.92, 0.1, 0.06]);
  for (const dx of [-0.32, -0.11, 0.11, 0.32]) {
    kit.cyl(root, brass, [2.65 + dx, 1.32, 1.34], 0.018, 0.018, 0.1, { rot: [Math.PI / 2, 0, 0], seg: 8 });
  }

  // 1. Hall mirror stand & ledge (center [4.55, 1.36, 1.58], top at y = 1.36)
  for (const dx of [-0.38, 0.38]) {
    kit.cyl(root, woodDark, [4.55 + dx, 0.96, 1.28], 0.028, 0.028, 0.8, { seg: 8 });
  }
  kit.rbox(root, woodDark, [4.55, 1.32, 1.54], [0.95, 0.08, 0.64], 0.02);
  kit.rbox(root, brass, [4.55, 1.98, 1.26], [0.76, 0.96, 0.06], 0.02);
  kit.box(root, "#d8ebf5", [4.55, 1.98, 1.29], [0.64, 0.84, 0.02], { mat: { rough: 0.1, metal: 0.4 }, shadow: false });

  // 2. Console table along east hall wall (center [4.65, 0.82, 2.58], top at y = 0.82)
  kit.rbox(root, woodMid, [4.65, 0.78, 2.58], [0.66, 0.08, 1.24], 0.02);
  kit.rbox(root, woodLight, [4.65, 0.67, 2.58], [0.58, 0.14, 1.12], 0.015);
  for (const dz of [-0.28, 0.28]) {
    kit.sphere(root, brass, [4.35, 0.67, 2.58 + dz], 0.024, { shadow: false });
  }
  for (const dx of [-0.24, 0.24]) {
    for (const dz of [-0.52, 0.52]) {
      kit.cyl(root, woodDark, [4.65 + dx, 0.38, 2.58 + dz], 0.032, 0.025, 0.76, { seg: 10 });
    }
  }

  // 3. Tall hall linen cabinet in SE corner (center [4.72, 2.36, 3.92], top at y = 2.36)
  kit.rbox(root, woodMid, [4.72, 1.16, 3.92], [0.74, 2.32, 0.78], 0.02);
  kit.rbox(root, woodDark, [4.72, 2.33, 3.92], [0.82, 0.06, 0.84], 0.02);
  for (const dy of [0.62, 1.68]) {
    kit.rbox(root, woodLight, [4.34, dy, 3.92], [0.04, 0.88, 0.62], 0.015, { shadow: false });
    kit.sphere(root, brass, [4.3, dy, 3.74], 0.024, { shadow: false });
  }

  // 4. Front door mat (center [3.0, 0.04, 3.85])
  kit.rbox(root, "#a57948", [3.0, 0.02, 3.85], [1.22, 0.04, 0.72], 0.015);
  kit.rbox(root, "#875f36", [3.0, 0.023, 3.85], [1.02, 0.036, 0.54], 0.01, { shadow: false });

  // 5. Hall shoe bench left of front door (center [1.25, 0.48, 3.85], top at y = 0.48)
  kit.rbox(root, woodMid, [1.25, 0.44, 3.85], [1.35, 0.08, 0.68], 0.02);
  kit.rbox(root, rugBlue, [1.25, 0.46, 3.85], [1.22, 0.04, 0.58], 0.015, { shadow: false });
  for (const dx of [-0.56, 0.56]) {
    for (const dz of [-0.24, 0.24]) {
      kit.cyl(root, woodDark, [1.25 + dx, 0.21, 3.85 + dz], 0.035, 0.03, 0.42, { seg: 10 });
    }
  }
  kit.box(root, woodLight, [1.25, 0.16, 3.85], [1.14, 0.04, 0.52]);

  // ------------------------------------------------------------------ ZONE 1: LIVING ROOM (X: -5.2..-0.4, Z: 0.4..4.2)
  // 6. Woven living room rug (center [-1.7, 0.03, 2.75])
  kit.rbox(root, rugCream, [-2.25, 0.015, 2.35], [3.7, 0.03, 2.85], 0.015, { shadow: false });
  kit.rbox(root, rugRose, [-2.25, 0.018, 2.35], [3.2, 0.026, 2.35], 0.012, { shadow: false });
  kit.rbox(root, rugCream, [-2.25, 0.021, 2.35], [2.45, 0.022, 1.65], 0.01, { shadow: false });

  // 7. Coffee table (center [-2.45, 0.48, 2.35], top at y = 0.48)
  kit.rbox(root, woodMid, [-2.45, 0.44, 2.35], [1.5, 0.08, 0.95], 0.025);
  kit.rbox(root, woodLight, [-2.45, 0.18, 2.35], [1.3, 0.05, 0.78], 0.015);
  for (const dx of [-0.62, 0.62]) {
    for (const dz of [-0.36, 0.36]) {
      kit.cyl(root, woodDark, [-2.45 + dx, 0.22, 2.35 + dz], 0.035, 0.028, 0.44, { seg: 10 });
    }
  }

  // 8. Green family sofa (facing +Z, back along Z = 0.85, seat at Z = 1.25, wide right/left arms at y = 0.72)
  const sofa = kit.group(root, [-2.45, 0, 1.05]);
  // Base & legs
  kit.rbox(sofa, woodDark, [0, 0.14, 0], [2.45, 0.1, 0.95], 0.02);
  for (const dx of [-1.1, 1.1]) {
    for (const dz of [-0.38, 0.38]) {
      kit.cyl(sofa, woodDark, [dx, 0.06, dz], 0.035, 0.025, 0.12, { seg: 8 });
    }
  }
  // Seat cushions
  for (const dx of [-0.68, 0, 0.68]) {
    kit.rbox(sofa, sofaGreen, [dx, 0.34, 0.04], [0.66, 0.26, 0.82], 0.06);
  }
  // Backrest
  kit.rbox(sofa, sofaGreen, [0, 0.68, -0.34], [2.35, 0.68, 0.26], 0.07);
  // Wide flat arms (top at y = 0.72; left arm at world [-3.65, 0.72, 1.12], right arm at [-1.25, 0.72, 1.12])
  kit.rbox(sofa, sofaGreen, [-1.18, 0.46, 0.04], [0.34, 0.52, 0.92], 0.05);
  kit.rbox(sofa, sofaGreen, [1.18, 0.46, 0.04], [0.34, 0.52, 0.92], 0.05);
  // Decorative throw pillow
  kit.rbox(sofa, "#e0a943", [-0.75, 0.62, -0.1], [0.36, 0.34, 0.14], 0.05, { rot: [0.2, 0.3, 0.15] });

  // 9 & 10. Brick fireplace on west wall (X = -4.95, Z = 3.55)
  // Hearth stone (surface at y = 0.08, center [-4.35, 0.08, 3.55])
  kit.rbox(root, stone, [-4.55, 0.04, 3.55], [1.4, 0.08, 1.65], 0.02);
  // Brick chimney breast (X in [-5.35, -4.65], Z in [2.85, 4.25])
  kit.box(root, brick, [-5.0, 0.7, 3.55], [0.7, 1.4, 1.42]);
  kit.box(root, brick, [-5.1, 2.2, 3.55], [0.5, 1.6, 1.05]);
  // Dark firebox recess + glowing logs
  kit.box(root, "#2a2220", [-4.68, 0.48, 3.55], [0.16, 0.72, 0.78]);
  kit.cyl(root, "#4f3422", [-4.65, 0.2, 3.55], 0.06, 0.06, 0.48, { rot: [Math.PI / 2, 0, 0.25], seg: 8 });
  kit.sphere(root, "#ff7b24", [-4.64, 0.3, 3.55], 0.14, {
    scale: [0.7, 1.2, 1.1],
    shadow: false,
    mat: { emissive: "#ff6614", emissiveIntensity: 1.4 },
  });
  kit.sphere(root, "#ffd452", [-4.62, 0.36, 3.55], 0.08, {
    scale: [0.7, 1.3, 0.8],
    shadow: false,
    mat: { emissive: "#ffcc33", emissiveIntensity: 1.6 },
  });
  // Oak fireplace mantel shelf (top at y = 1.36, extends to X = -4.35 so station at X = -4.55 is clear of chimney at X = -4.85)
  kit.rbox(root, woodDark, [-4.72, 1.31, 3.55], [0.96, 0.1, 1.62], 0.02);

  // 11. Tall oak bookcase on west wall (X = -4.95, Z = -0.05, top at y = 2.15)
  const bk = kit.group(root, [-4.92, 0, -0.05]);
  kit.rbox(bk, woodMid, [0, 1.075, 0], [0.68, 2.15, 1.28], 0.02);
  kit.box(bk, woodDark, [0.06, 1.05, 0], [0.58, 1.94, 1.12]);
  const bookColors = ["#b8433e", "#3d6b8e", "#d49c3d", "#4d7d52", "#7d5488", "#c96e3b"];
  for (let row = 0; row < 4; row += 1) {
    const sy = 0.24 + row * 0.46;
    kit.box(bk, woodLight, [0.04, sy, 0], [0.62, 0.05, 1.16]);
    for (let b = 0; b < 6; b += 1) {
      const bh = 0.26 + ((row + b) % 3) * 0.05;
      kit.box(bk, bookColors[(row * 5 + b) % bookColors.length]!, [0.12, sy + 0.025 + bh / 2, -0.44 + b * 0.17], [0.28, bh, 0.12]);
    }
  }
  // Crown molding top at y = 2.15
  kit.rbox(bk, woodDark, [0.04, 2.11, 0], [0.78, 0.08, 1.36], 0.02);

  // ------------------------------------------------------------------ ZONE 2: STAIRS AND LANDING (X: -5.2..-0.2, Z: -4.2..-0.8)
  // Staircase running along -Z / -X: 6 solid wooden steps climbing from X = -0.95 to X = -3.65 along Z = -2.05
  // Step 0 (bottom stair, station 12): X = -0.95, top at y = 0.20
  // Step 1: X = -1.45, top at y = 0.40
  // Step 2: X = -1.95, top at y = 0.60
  // Step 3 (mid-stair tread, station 13): X = -2.45, top at y = 0.78
  // Step 4: X = -2.95, top at y = 0.98
  // Step 5: X = -3.45, top at y = 1.15
  const stepYs = [0.2, 0.4, 0.6, 0.78, 0.98, 1.15];
  stepYs.forEach((topY, idx) => {
    const sx = -0.95 - idx * 0.5;
    kit.rbox(root, woodMid, [sx, topY / 2, -2.05], [0.52, topY, 1.32], 0.015);
    kit.rbox(root, woodLight, [sx + 0.02, topY - 0.02, -2.05], [0.54, 0.04, 1.36], 0.01);
  });

  // Stair landing platform (X in [-5.3, -3.7], Z in [-4.3, -1.35], top at y = 1.30)
  kit.rbox(root, woodMid, [-4.5, 0.65, -2.82], [1.62, 1.3, 2.94], 0.02);
  kit.rbox(root, woodLight, [-4.5, 1.28, -2.82], [1.66, 0.04, 2.98], 0.015);
  // Cozy landing runner rug
  kit.rbox(root, rugBlue, [-4.45, 1.305, -2.55], [1.1, 0.02, 1.65], 0.01, { shadow: false });
  // 13. Cozy landing cabinet in NW corner on top of the landing (y = 1.30..2.42, top at y = 2.42)
  kit.rbox(root, woodMid, [-4.72, 1.84, -3.78], [0.82, 1.08, 0.78], 0.02);
  kit.rbox(root, woodDark, [-4.72, 2.39, -3.78], [0.88, 0.06, 0.84], 0.02);
  kit.rbox(root, woodLight, [-4.72, 1.84, -3.38], [0.66, 0.86, 0.04], 0.015, { shadow: false });
  kit.sphere(root, brass, [-4.48, 1.84, -3.35], 0.024, { shadow: false });

  // Stair balustrade & newel posts (along Z = -1.38 front edge of stairs)
  kit.rbox(root, woodDark, [-0.68, 0.56, -1.42], [0.1, 1.12, 0.1], 0.015);
  kit.sphere(root, brass, [-0.68, 1.15, -1.42], 0.065);
  kit.rbox(root, woodDark, [-3.72, 1.68, -1.42], [0.1, 1.1, 0.1], 0.015);
  kit.sphere(root, brass, [-3.72, 2.26, -1.42], 0.065);
  // Sloped handrail
  kit.tube(
    root,
    woodDark,
    [
      [-0.68, 1.05, -1.42],
      [-2.2, 1.62, -1.42],
      [-3.72, 2.18, -1.42],
    ],
    0.04,
  );
  // Balusters
  for (let i = 0; i < 6; i += 1) {
    const bx = -1.05 - i * 0.45;
    const by = 0.2 + i * 0.19;
    kit.cyl(root, trimWhite, [bx, by + 0.44, -1.42], 0.02, 0.02, 0.88, { seg: 8 });
  }

  // 15. Landing window sill shelf (permanent shelf extending into room at Z = -3.95, X = -2.6, top at y = 1.82)
  kit.rbox(root, trimWhite, [-2.6, 1.78, -3.98], [1.95, 0.08, 0.68], 0.02);
  for (const dx of [-0.75, 0.75]) {
    kit.box(root, woodMid, [-2.6 + dx, 1.62, -4.2], [0.06, 0.24, 0.24]);
  }

  // 16. Grandfather clock beside the north-center wall (center [-0.65, 2.20, -3.95], top at y = 2.20)
  const clk = kit.group(root, [-0.65, 0, -3.92]);
  kit.rbox(clk, woodDark, [0, 0.22, 0], [0.74, 0.44, 0.56], 0.02);
  kit.rbox(clk, woodMid, [0, 1.12, 0], [0.58, 1.38, 0.46], 0.02);
  kit.rbox(clk, woodDark, [0, 1.98, 0], [0.76, 0.44, 0.58], 0.02);
  // Brass pendulum behind glass
  kit.box(clk, "#2d241e", [0, 1.12, 0.22], [0.34, 0.95, 0.04], { shadow: false });
  kit.cyl(clk, brass, [0, 1.16, 0.25], 0.015, 0.015, 0.58, { seg: 8, shadow: false });
  kit.cyl(clk, brass, [0, 0.84, 0.25], 0.09, 0.09, 0.03, { rot: [Math.PI / 2, 0, 0], seg: 14, shadow: false });
  // Clock face
  kit.cyl(clk, "#fbf6e9", [0, 1.96, 0.29], 0.2, 0.2, 0.03, { rot: [Math.PI / 2, 0, 0], seg: 20, shadow: false });
  kit.box(clk, "#1d1a22", [0, 2.02, 0.31], [0.025, 0.13, 0.01], { shadow: false });
  kit.box(clk, "#1d1a22", [0.05, 1.96, 0.31], [0.1, 0.022, 0.01], { shadow: false });

  // ------------------------------------------------------------------ ZONE 3: BEDROOM (X: 0.6..5.2, Z: -4.2..0.8)
  // 18. Bedside oval rug (center [1.05, 0.03, -1.25])
  kit.cyl(root, rugRose, [1.05, 0.015, -1.25], 1.1, 1.1, 0.03, { scale: [1.15, 1, 0.82], seg: 28, shadow: false });
  kit.cyl(root, rugCream, [1.05, 0.018, -1.25], 0.82, 0.82, 0.028, { scale: [1.15, 1, 0.82], seg: 28, shadow: false });

  // 19. Cozy double bed (headboard along north wall at Z = -3.95, bed body X = 2.75, Z = -2.85, quilt top at y = 0.58)
  const bed = kit.group(root, [2.75, 0, -2.85]);
  // Headboard & footboard
  kit.rbox(bed, woodDark, [0, 0.68, -1.08], [1.95, 1.36, 0.12], 0.03);
  kit.rbox(bed, woodMid, [0, 0.34, 1.05], [1.95, 0.68, 0.1], 0.025);
  // Frame & mattress
  kit.rbox(bed, woodMid, [0, 0.26, 0], [1.9, 0.24, 2.1], 0.02);
  kit.rbox(bed, "#f7f3ea", [0, 0.46, -0.04], [1.78, 0.22, 1.98], 0.05);
  // Patchwork quilt (top at y = 0.58)
  kit.rbox(bed, quiltBlue, [0, 0.49, 0.25], [1.82, 0.18, 1.38], 0.05);
  kit.rbox(bed, quiltCoral, [0, 0.585, 0.52], [1.74, 0.02, 0.62], 0.01, { shadow: false });
  // Pillows
  for (const px of [-0.46, 0.46]) {
    kit.rbox(bed, "#ffffff", [px, 0.64, -0.74], [0.74, 0.18, 0.44], 0.07, { rot: [0.18, 0, 0] });
  }

  // 20. Bedside nightstand (left of bed: center [1.22, 0.68, -3.55], top at y = 0.68)
  kit.rbox(root, woodMid, [1.22, 0.34, -3.55], [0.76, 0.64, 0.66], 0.02);
  kit.rbox(root, woodDark, [1.22, 0.66, -3.55], [0.82, 0.04, 0.72], 0.015);
  kit.rbox(root, woodLight, [1.22, 0.48, -3.22], [0.62, 0.18, 0.04], 0.01, { shadow: false });
  kit.rbox(root, woodLight, [1.22, 0.22, -3.22], [0.62, 0.22, 0.04], 0.01, { shadow: false });
  kit.sphere(root, brass, [1.22, 0.48, -3.18], 0.024, { shadow: false });
  kit.sphere(root, brass, [1.22, 0.22, -3.18], 0.024, { shadow: false });

  // 21. Bedroom dresser along east side (center [4.72, 0.94, -0.35], facing -X into bedroom, top at y = 0.94)
  kit.rbox(root, woodMid, [4.72, 0.45, -0.35], [0.68, 0.9, 1.52], 0.02);
  kit.rbox(root, woodDark, [4.72, 0.92, -0.35], [0.74, 0.04, 1.58], 0.015);
  for (let r = 0; r < 3; r += 1) {
    const dy = 0.2 + r * 0.26;
    kit.rbox(root, woodLight, [4.37, dy, -0.35], [0.04, 0.2, 1.34], 0.01, { shadow: false });
    kit.sphere(root, brass, [4.34, dy, -0.68], 0.022, { shadow: false });
    kit.sphere(root, brass, [4.34, dy, -0.02], 0.022, { shadow: false });
  }

  // 22. Bedroom display shelf on freestanding uprights above dresser (center [4.72, 1.82, -0.85], top at y = 1.82)
  for (const dz of [-0.46, 0.46]) {
    kit.cyl(root, woodDark, [5.02, 1.36, -0.85 + dz], 0.028, 0.028, 0.92, { seg: 8 });
  }
  kit.rbox(root, woodDark, [4.72, 1.78, -0.85], [0.66, 0.08, 1.12], 0.02);

  // 23. Tall paneled wooden wardrobe (north-east corner: center [4.75, 2.22, -2.55], top at y = 2.22)
  const ward = kit.group(root, [4.72, 0, -2.55]);
  kit.rbox(ward, woodMid, [0, 1.08, 0], [0.84, 2.16, 1.48], 0.02);
  kit.rbox(ward, woodDark, [0, 2.18, 0], [0.92, 0.08, 1.56], 0.02);
  // Doors facing -X into the bedroom
  for (const dz of [-0.35, 0.35]) {
    kit.rbox(ward, woodLight, [-0.42, 1.1, dz], [0.04, 1.85, 0.62], 0.015, { shadow: false });
    kit.sphere(ward, brass, [-0.46, 1.08, dz > 0 ? 0.08 : -0.08], 0.028, { shadow: false });
  }

  // ------------------------------------------------------------------ Warm interior point lights (no shadows)
  const addWarmLight = (pos: P3, color: string, intensity: number, distance: number) => {
    const light = new THREE.PointLight(color, intensity, distance, 1.6);
    light.position.set(pos[0], pos[1], pos[2]);
    root.add(light);
  };
  addWarmLight([-4.1, 0.65, 3.4], "#ff9d47", 2.2, 6.5); // Fireplace glow
  addWarmLight([2.9, 1.8, 2.4], "#ffe4ad", 1.8, 7.0); // Hall lantern
  addWarmLight([2.2, 2.1, -2.2], "#ffebc2", 1.6, 7.0); // Bedroom glow

  return root;
}
