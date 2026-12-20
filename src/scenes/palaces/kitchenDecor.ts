// Author: Prof Ash (ash@keyexchange.org)
import * as THREE from "three";
import type { ModelKit, P3 } from "../models.ts";

/**
 * Architectural cutaway of the Farmhouse Kitchen (Palace 1).
 * Footprint: interior X in [-5.3, 5.3], Z in [-4.4, 4.4], wall height 3.0.
 * Outer walls carry `userData.cutaway`; all counters, cabinets, shelves, and beams
 * remain visible from every orbit angle.
 */
export function buildKitchenDecor(kit: ModelKit): THREE.Group {
  const root = new THREE.Group();

  // Palette
  const patioStone = "#cfc5b4";
  const gardenGrass = "#87ad6d";
  const soil = "#6e533e";
  const tileCream = "#efe6d5";
  const tileTerra = "#d49272";
  const wallWarm = "#f7f0e2";
  const wallTile = "#e6ece8";
  const trimWhite = "#fbf8f2";
  const sage = "#6b8f7a";
  const sageDark = "#4e6e5c";
  const butcher = "#cfa06a";
  const oak = "#9c6b3f";
  const oakDark = "#6e4626";
  const copper = "#c96e3d";
  const castIron = "#34373e";
  const mintFridge = "#b8ddd0";
  const brass = "#d4a644";
  const glass = "#b8dff2";

  // ------------------------------------------------------------------ Garden patio plinth & context
  kit.rbox(root, soil, [0, -0.34, 0], [15.0, 0.48, 13.0], 0.12);
  kit.rbox(root, gardenGrass, [0, -0.09, 0], [15.2, 0.14, 13.2], 0.08);
  kit.rbox(root, patioStone, [0, -0.07, 0], [12.4, 0.08, 10.4], 0.04);

  // Sunlit backyard tree on the back-left corner for depth without blocking turn=2 sink view
  kit.cyl(root, "#6b4a33", [-6.4, 1.25, -5.45], 0.14, 0.2, 2.5, { seg: 10 });
  kit.sphere(root, "#5c8f4c", [-6.4, 2.8, -5.45], 1.05, { scale: [1.15, 0.85, 1.0] });
  kit.sphere(root, "#7ab062", [-5.75, 2.55, -5.1], 0.65);
  // Herb planters on patio corners
  for (const [px, pz] of [[-6.1, -4.8], [6.1, -4.8], [-6.1, 4.7], [6.1, 4.7]] as const) {
    kit.rbox(root, "#b86446", [px, 0.2, pz], [0.7, 0.4, 0.7], 0.03);
    kit.sphere(root, "#558c4d", [px, 0.5, pz], 0.34, { scale: [1.1, 0.75, 1.1] });
  }

  // ------------------------------------------------------------------ Checkered kitchen floor (y = 0.0, zero z-fighting)
  kit.box(root, "#d8cebe", [0, -0.06, 0], [10.8, 0.08, 9.0]);
  const tileW = 1.06;
  const tileD = 1.1;
  for (let ix = 0; ix < 10; ix += 1) {
    for (let iz = 0; iz < 8; iz += 1) {
      const c = (ix + iz) % 2 === 0 ? tileCream : tileTerra;
      kit.box(root, c, [-4.77 + ix * tileW, -0.01, -3.85 + iz * tileD], [tileW - 0.02, 0.02, tileD - 0.02], {
        shadow: false,
      });
    }
  }

  // ------------------------------------------------------------------ Outer cutaway walls (height 3.0)
  const wallH = 3.0;
  const wallT = 0.22;

  // North wall (Z = -4.5, outward normal [0, -1]) with wide garden window behind sink
  const northWall = kit.group(root, [0, 0, -4.5]);
  northWall.userData.cutaway = [0, -1] as const;
  kit.box(northWall, wallWarm, [-4.45, wallH / 2, 0], [1.9, wallH, wallT]);
  // Under sink window (X: -3.5 to -1.2, Y: 0..1.22)
  kit.box(northWall, wallWarm, [-2.35, 0.61, 0], [2.3, 1.22, wallT]);
  kit.box(northWall, wallWarm, [-2.35, 2.75, 0], [2.3, 0.5, wallT]);
  kit.box(northWall, glass, [-2.35, 1.86, 0], [2.15, 1.24, 0.05], { mat: { opacity: 0.42, rough: 0.1 }, shadow: false });
  kit.box(northWall, trimWhite, [-2.35, 1.86, 0], [0.07, 1.26, 0.09], { shadow: false });
  kit.box(northWall, trimWhite, [-2.35, 1.86, 0], [2.2, 0.07, 0.09], { shadow: false });
  // East half of north wall (X: -1.2 to 5.4)
  kit.box(northWall, wallWarm, [2.1, wallH / 2, 0], [6.6, wallH, wallT]);
  // Subway tile backsplash strip
  kit.box(northWall, wallTile, [-3.0, 1.1, 0.12], [4.6, 0.5, 0.02], { shadow: false });

  // West wall (X = -5.4, outward normal [-1, 0])
  const westWall = kit.group(root, [-5.4, 0, 0]);
  westWall.userData.cutaway = [-1, 0] as const;
  kit.box(westWall, wallWarm, [0, wallH / 2, 0], [wallT, wallH, 9.0]);
  kit.box(westWall, wallTile, [0.12, 1.15, 0.8], [0.02, 0.58, 5.2], { shadow: false });

  // South wall (Z = +4.5, outward normal [0, 1]) — cuts away in default view
  const southWall = kit.group(root, [0, 0, 4.5]);
  southWall.userData.cutaway = [0, 1] as const;
  kit.box(southWall, wallWarm, [-1.75, wallH / 2, 0], [7.3, wallH, wallT]);
  kit.box(southWall, wallWarm, [4.35, wallH / 2, 0], [2.1, wallH, wallT]);
  kit.box(southWall, wallWarm, [2.6, 2.65, 0], [1.4, 0.7, wallT]);
  kit.rbox(southWall, oakDark, [1.92, 1.15, 0], [0.1, 2.3, 0.26], 0.02);
  kit.rbox(southWall, oakDark, [3.28, 1.15, 0], [0.1, 2.3, 0.26], 0.02);
  kit.rbox(southWall, oakDark, [2.6, 2.32, 0], [1.48, 0.1, 0.26], 0.02);

  // East wall (X = +5.4, outward normal [1, 0]) — cuts away in default view
  const eastWall = kit.group(root, [5.4, 0, 0]);
  eastWall.userData.cutaway = [1, 0] as const;
  kit.box(eastWall, wallWarm, [0, wallH / 2, 0], [wallT, wallH, 9.0]);

  // Permanent low kerb on south/east floor edges
  kit.box(root, trimWhite, [-1.75, 0.05, 4.45], [7.2, 0.1, 0.1]);
  kit.box(root, trimWhite, [4.35, 0.05, 4.45], [2.1, 0.1, 0.1]);
  kit.box(root, trimWhite, [5.35, 0.05, 0], [0.1, 0.1, 8.9]);

  // ------------------------------------------------------------------ ZONE 0: ENTRY & PANTRY (X: 0.8..5.1, Z: 0.2..4.2)
  // 0. Kitchen door mat (center [2.55, 0.04, 3.75])
  kit.rbox(root, "#b87a4b", [2.55, 0.02, 3.75], [1.2, 0.04, 0.7], 0.015);
  kit.rbox(root, "#8f5a34", [2.55, 0.023, 3.75], [0.96, 0.036, 0.5], 0.01, { shadow: false });

  // 1. Slatted wooden produce crate (center [1.15, 0.28, 3.55], top at y = 0.28)
  kit.rbox(root, oak, [1.15, 0.13, 3.55], [0.76, 0.26, 0.62], 0.02);
  kit.rbox(root, butcher, [1.15, 0.265, 3.55], [0.8, 0.03, 0.66], 0.012);
  for (const dy of [0.06, 0.16]) {
    kit.box(root, oakDark, [1.15, dy, 3.865], [0.72, 0.04, 0.02], { shadow: false });
  }

  // 2 & 4. Pantry counter & staggered upper pantry shelf along east side
  kit.rbox(root, sage, [4.62, 0.43, 3.05], [0.82, 0.86, 1.52], 0.02);
  kit.rbox(root, butcher, [4.62, 0.88, 3.05], [0.88, 0.04, 1.58], 0.015);
  // Cabinet doors facing -X
  for (const dz of [-0.36, 0.36]) {
    kit.rbox(root, sageDark, [4.2, 0.44, 3.05 + dz], [0.04, 0.66, 0.62], 0.015, { shadow: false });
    kit.sphere(root, brass, [4.16, 0.48, 3.05 + (dz > 0 ? 0.08 : -0.08)], 0.024, { shadow: false });
  }
  // Upper pantry open shelf staggered at Z = 2.72, top at y = 2.02
  for (const dz of [-0.46, 0.46]) {
    kit.cyl(root, oakDark, [4.95, 1.44, 2.72 + dz], 0.028, 0.028, 1.12, { seg: 8 });
  }
  kit.rbox(root, oak, [4.62, 1.98, 2.72], [0.74, 0.08, 1.02], 0.02);

  // 3. Spice rack shelf (X = 4.65, Z = 1.48, top at y = 1.46) on freestanding frame
  for (const dz of [-0.46, 0.46]) {
    kit.cyl(root, oakDark, [4.98, 0.73, 1.48 + dz], 0.028, 0.028, 1.46, { seg: 8 });
  }
  kit.rbox(root, sage, [4.65, 0.43, 1.48], [0.78, 0.86, 1.02], 0.02);
  kit.rbox(root, butcher, [4.65, 0.88, 1.48], [0.84, 0.04, 1.08], 0.015);
  kit.rbox(root, oak, [4.65, 1.42, 1.48], [0.7, 0.08, 1.02], 0.02);

  // 5. Tall sage pantry larder cabinet (X = 4.58, Z = 0.45, top at y = 2.38)
  kit.rbox(root, sage, [4.58, 1.17, 0.45], [0.86, 2.34, 1.12], 0.02);
  kit.rbox(root, oakDark, [4.58, 2.35, 0.45], [0.94, 0.06, 1.2], 0.02);
  for (const dy of [0.62, 1.68]) {
    kit.rbox(root, sageDark, [4.14, dy, 0.45], [0.04, 0.88, 0.94], 0.015, { shadow: false });
    kit.sphere(root, brass, [4.1, dy, 0.14], 0.025, { shadow: false });
  }

  // ------------------------------------------------------------------ ZONE 1: STOVE & COUNTER (X: -5.1..-0.6, Z: -0.4..4.0)
  // 6. Cushioned chef mat (center [-3.25, 0.04, 3.35])
  kit.rbox(root, "#45687a", [-3.25, 0.02, 3.35], [1.28, 0.04, 0.72], 0.02);
  kit.rbox(root, "#648a9e", [-3.25, 0.024, 3.35], [1.06, 0.036, 0.54], 0.015, { shadow: false });

  // 7. Central butcher-block prep island (center [-1.25, 0.90, 2.15], top at y = 0.90)
  const isl = kit.group(root, [-1.25, 0, 2.15]);
  kit.rbox(isl, sage, [0, 0.42, 0], [1.55, 0.84, 1.05], 0.02);
  kit.rbox(isl, butcher, [0, 0.87, 0], [1.72, 0.06, 1.18], 0.02);
  // Towel bar on island end
  kit.cyl(isl, brass, [0.86, 0.72, 0], 0.016, 0.016, 0.65, { rot: [Math.PI / 2, 0, 0], seg: 8 });
  kit.rbox(isl, "#d95b4b", [0.87, 0.56, 0.06], [0.03, 0.34, 0.28], 0.01, { shadow: false });
  // Drawers on +Z front
  for (const dx of [-0.38, 0.38]) {
    kit.rbox(isl, sageDark, [dx, 0.66, 0.53], [0.64, 0.2, 0.03], 0.01, { shadow: false });
    kit.box(isl, brass, [dx, 0.66, 0.56], [0.16, 0.025, 0.025], { shadow: false });
  }

  // 11. Hanging oak-and-iron pot rack suspended over prep island (top at y = 2.52)
  kit.rbox(root, oakDark, [-1.25, 2.46, 2.15], [1.62, 0.12, 0.72], 0.02);
  kit.rbox(root, castIron, [-1.25, 2.38, 2.15], [1.68, 0.05, 0.78], 0.015);
  for (const dx of [-0.68, 0.68]) {
    for (const dz of [-0.26, 0.26]) {
      kit.cyl(root, castIron, [-1.25 + dx, 2.75, 2.15 + dz], 0.014, 0.014, 0.52, { seg: 8 });
    }
  }
  // Decorative hanging copper skillets dangling cleanly below pot rack
  for (const dx of [-0.48, 0.48]) {
    kit.cyl(root, copper, [-1.25 + dx, 2.1, 2.46], 0.13, 0.13, 0.04, { rot: [Math.PI / 2, 0, 0], seg: 16 });
    kit.cyl(root, castIron, [-1.25 + dx, 2.26, 2.46], 0.014, 0.014, 0.2, { seg: 8 });
  }

  // 8. Farmhouse stove/range on west wall (center [-4.65, 0.92, 2.25], top at y = 0.92)
  const stove = kit.group(root, [-4.65, 0, 2.25]);
  kit.rbox(stove, "#3d424a", [0, 0.44, 0], [0.92, 0.88, 1.24], 0.02);
  kit.rbox(stove, castIron, [0, 0.9, 0], [0.96, 0.04, 1.28], 0.015);
  // Four burner grates
  for (const dx of [-0.2, 0.2]) {
    for (const dz of [-0.32, 0.32]) {
      kit.torus(stove, "#1e2026", [dx, 0.922, dz], 0.13, 0.016, { rot: [Math.PI / 2, 0, 0], shadow: false });
    }
  }
  // Oven window + brass handle facing +X
  kit.rbox(stove, "#25282e", [0.46, 0.42, 0], [0.04, 0.48, 0.84], 0.015, { shadow: false });
  kit.cyl(stove, brass, [0.51, 0.72, 0], 0.018, 0.018, 0.86, { rot: [Math.PI / 2, 0, 0], seg: 8 });
  for (let k = 0; k < 4; k += 1) {
    kit.cyl(stove, brass, [0.48, 0.82, -0.36 + k * 0.24], 0.026, 0.026, 0.03, { rot: [0, 0, Math.PI / 2], seg: 10, shadow: false });
  }

  // 10. Copper-trimmed range hood directly above the stove (flat top at y = 2.26)
  kit.rbox(root, "#454a52", [-4.65, 2.02, 2.25], [0.88, 0.42, 1.26], 0.02);
  kit.rbox(root, copper, [-4.65, 2.23, 2.25], [0.94, 0.06, 1.32], 0.02);
  kit.rbox(root, copper, [-4.65, 1.82, 2.25], [0.94, 0.06, 1.32], 0.02);

  // West counter beside stove (X = -4.68, Z = 0.55, top at y = 0.90) + 9. Cookbook shelf above (top at y = 1.62)
  kit.rbox(root, sage, [-4.68, 0.43, 0.55], [0.84, 0.86, 1.82], 0.02);
  kit.rbox(root, butcher, [-4.68, 0.88, 0.55], [0.9, 0.04, 1.88], 0.015);
  // Open oak cookbook shelf on west wall (station at [-4.72, 1.62, 0.55], clear of wall X=-5.29 by 0.57!)
  kit.rbox(root, oak, [-4.76, 1.58, 0.55], [0.76, 0.08, 1.48], 0.02);
  for (const dz of [-0.56, 0.56]) {
    kit.box(root, castIron, [-5.0, 1.44, 0.55 + dz], [0.28, 0.22, 0.04]);
  }

  // ------------------------------------------------------------------ ZONE 2: SINK & WINDOW (X: -5.0..-0.2, Z: -4.2..-1.2)
  // 12. Striped cotton sink mat (center [-2.35, 0.04, -2.55])
  kit.rbox(root, "#d9cfc0", [-2.35, 0.02, -2.55], [1.32, 0.04, 0.68], 0.015);
  kit.rbox(root, "#4d788c", [-2.35, 0.023, -2.55], [1.14, 0.036, 0.24], 0.01, { shadow: false });

  // North counter run (X in [-5.1, -0.1], Z = -3.72, top at y = 0.90)
  // Left dish counter (station 13 at [-4.25, 0.90, -3.55])
  kit.rbox(root, sage, [-4.15, 0.43, -3.72], [1.95, 0.86, 0.94], 0.02);
  kit.rbox(root, butcher, [-4.15, 0.88, -3.72], [2.02, 0.04, 1.0], 0.015);
  // Apron-front farmhouse sink (center X = -2.35, Z = -3.72)
  kit.rbox(root, sage, [-2.35, 0.3, -3.72], [1.45, 0.6, 0.92], 0.02);
  kit.rbox(root, "#fbfaf7", [-2.35, 0.74, -3.68], [1.28, 0.32, 0.88], 0.03);
  kit.box(root, "#d9e3e8", [-2.35, 0.78, -3.7], [1.08, 0.22, 0.66], { shadow: false });
  // Gooseneck brass faucet
  kit.tube(
    root,
    brass,
    [
      [-2.35, 0.88, -4.08],
      [-2.35, 1.2, -4.06],
      [-2.35, 1.24, -3.88],
      [-2.35, 1.12, -3.84],
    ],
    0.022,
  );
  // Right counter next to sink (X = -0.85)
  kit.rbox(root, sage, [-0.85, 0.43, -3.72], [1.45, 0.86, 0.94], 0.02);
  kit.rbox(root, butcher, [-0.85, 0.88, -3.72], [1.5, 0.04, 1.0], 0.015);

  // 14. Wide herb window sill behind sink (center [-2.35, 1.28, -3.92], top at y = 1.28)
  kit.rbox(root, trimWhite, [-2.35, 1.24, -3.98], [2.25, 0.08, 0.64], 0.02);
  // Two tiny terracotta herb pots at the outer ends of the sill (away from station center)
  for (const hx of [-3.2, -1.5]) {
    kit.cyl(root, "#c46b47", [hx, 1.36, -4.0], 0.08, 0.06, 0.14, { seg: 12 });
    kit.sphere(root, "#4f8a48", [hx, 1.48, -4.0], 0.11);
  }

  // 15. Open plate rack shelf (center [-0.55, 1.72, -3.88], top at y = 1.72)
  kit.rbox(root, oak, [-0.55, 1.68, -3.92], [1.18, 0.08, 0.68], 0.02);
  for (const dx of [-0.46, 0.46]) {
    kit.box(root, oakDark, [-0.55 + dx, 1.54, -4.16], [0.05, 0.22, 0.26]);
  }

  // 16. Upper sage wall cupboard (center [-4.45, 2.32, -3.75], top at y = 2.32)
  kit.rbox(root, sage, [-4.45, 1.92, -3.78], [1.26, 0.76, 0.72], 0.02);
  kit.rbox(root, oakDark, [-4.45, 2.29, -3.78], [1.34, 0.06, 0.78], 0.02);
  for (const dx of [-0.3, 0.3]) {
    kit.rbox(root, sageDark, [-4.45 + dx, 1.92, -3.41], [0.54, 0.62, 0.03], 0.015, { shadow: false });
    kit.sphere(root, brass, [-4.45 + (dx > 0 ? 0.08 : -0.08), 1.88, -3.38], 0.022, { shadow: false });
  }

  // 17. Sleek exposed timber window beam (X in [-5.3, 0.2], Z = -3.15, top at y = 2.62)
  kit.rbox(root, "#825430", [-2.55, 2.55, -3.15], [5.5, 0.14, 0.22], 0.02);

  // ------------------------------------------------------------------ ZONE 3: DINING TABLE (X: 0.6..5.0, Z: -4.2..0.4)
  // 18. Braided oval dining rug (center [1.25, 0.03, -0.35])
  kit.cyl(root, "#c96e52", [1.85, 0.015, -1.35], 1.65, 1.65, 0.03, { scale: [1.15, 1, 0.92], seg: 32, shadow: false });
  kit.cyl(root, "#ede2cf", [1.85, 0.018, -1.35], 1.32, 1.32, 0.028, { scale: [1.15, 1, 0.92], seg: 32, shadow: false });

  // 19. Oak dining bench along front of table (center [1.95, 0.46, -1.15], top at y = 0.46)
  kit.rbox(root, oak, [1.95, 0.42, -1.15], [1.75, 0.08, 0.48], 0.02);
  for (const dx of [-0.72, 0.72]) {
    kit.rbox(root, oakDark, [1.95 + dx, 0.2, -1.15], [0.08, 0.4, 0.4], 0.015);
  }

  // 20. Farmhouse oak dining table (center [2.35, 0.78, -2.05], top at y = 0.78)
  kit.rbox(root, butcher, [2.35, 0.74, -2.05], [2.05, 0.08, 1.15], 0.025);
  kit.rbox(root, oak, [2.35, 0.66, -2.05], [1.85, 0.08, 0.96], 0.015);
  for (const dx of [-0.88, 0.88]) {
    for (const dz of [-0.44, 0.44]) {
      kit.cyl(root, oakDark, [2.35 + dx, 0.35, -2.05 + dz], 0.042, 0.032, 0.7, { seg: 10 });
    }
  }
  // Two wooden dining chairs tucked at the short ends of the table (keeping north walkway clear)
  for (const [cx, bx] of [[1.15, 0.95], [3.55, 3.75]] as const) {
    kit.rbox(root, oak, [cx, 0.44, -2.05], [0.46, 0.06, 0.46], 0.015);
    kit.rbox(root, oakDark, [bx, 0.72, -2.05], [0.06, 0.56, 0.46], 0.015);
    for (const dx of [-0.18, 0.18]) {
      for (const dz of [-0.18, 0.18]) {
        kit.cyl(root, oakDark, [cx + dx, 0.22, -2.05 + dz], 0.024, 0.02, 0.44, { seg: 8 });
      }
    }
  }

  // 21. Wooden sideboard against north-east wall (center [1.25, 0.92, -3.82], top at y = 0.92)
  kit.rbox(root, oak, [1.25, 0.44, -3.82], [1.32, 0.88, 0.7], 0.02);
  kit.rbox(root, oakDark, [1.25, 0.9, -3.82], [1.4, 0.04, 0.76], 0.015);
  for (const dx of [-0.32, 0.32]) {
    kit.rbox(root, butcher, [1.25 + dx, 0.44, -3.46], [0.54, 0.66, 0.03], 0.015, { shadow: false });
    kit.sphere(root, brass, [1.25 + (dx > 0 ? 0.08 : -0.08), 0.48, -3.43], 0.024, { shadow: false });
  }

  // 22. China hutch (center [3.15, 1.56, -3.88], open middle display shelf top at y = 1.56)
  kit.rbox(root, sage, [3.15, 0.44, -3.88], [1.28, 0.88, 0.68], 0.02);
  kit.rbox(root, butcher, [3.15, 0.9, -3.88], [1.34, 0.04, 0.74], 0.015);
  // Open upper hutch frame with middle shelf at y = 1.56
  kit.box(root, sage, [3.15, 1.52, -4.18], [1.24, 1.24, 0.08]);
  for (const dx of [-0.6, 0.6]) {
    kit.box(root, sage, [3.15 + dx, 1.52, -3.88], [0.08, 1.24, 0.64]);
  }
  kit.rbox(root, butcher, [3.15, 1.52, -3.86], [1.2, 0.08, 0.64], 0.015);
  kit.rbox(root, oakDark, [3.15, 2.16, -3.88], [1.36, 0.08, 0.72], 0.02);

  // 23. Retro mint-cream refrigerator in the east corner (center [4.55, 2.22, -2.55], top at y = 2.22)
  const fr = kit.group(root, [4.55, 0, -2.55]);
  kit.rbox(fr, mintFridge, [0, 1.11, 0], [0.96, 2.22, 1.04], 0.08);
  // Door seam and chrome handles facing -X
  kit.box(fr, "#8cb5a7", [-0.48, 1.48, 0], [0.02, 0.025, 0.96], { shadow: false });
  kit.cyl(fr, "#dce3e8", [-0.52, 1.72, 0.3], 0.02, 0.02, 0.34, { seg: 10, mat: { metal: 0.7, rough: 0.2 } });
  kit.cyl(fr, "#dce3e8", [-0.52, 1.12, 0.3], 0.02, 0.02, 0.42, { seg: 10, mat: { metal: 0.7, rough: 0.2 } });

  // ------------------------------------------------------------------ Warm kitchen point lights (no shadows)
  const addLight = (pos: P3, color: string, intensity: number, distance: number) => {
    const l = new THREE.PointLight(color, intensity, distance, 1.5);
    l.position.set(pos[0], pos[1], pos[2]);
    root.add(l);
  };
  addLight([2.45, 1.85, -2.15], "#ffe6b3", 2.0, 7.5); // Dining pendant
  addLight([-1.8, 2.1, 2.1], "#fff0cc", 1.8, 7.0); // Island work light
  addLight([-2.35, 1.9, -3.1], "#fff7e0", 1.6, 6.5); // Sunny sink window bounce

  return root;
}
