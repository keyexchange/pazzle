// Author: Prof Ash (ash@keyexchange.org)
import * as THREE from "three";
import type { ModelKit } from "../models.ts";

/** Builds the 3D miniature Harbor Beach (boardwalk, beach huts, pier shelter, boats, lighthouse point). */
export function buildHarborDecor(kit: ModelKit): THREE.Group {
  const root = new THREE.Group();

  // Palette
  const SEA = "#2c99b8";
  const SEA_DEEP = "#1e7998";
  const FOAM = "#e7f7fb";
  const SAND = "#ebd3a3";
  const SAND_WET = "#d9bc86";
  const TIMBER = "#9c7248";
  const TIMBER_DARK = "#6b4a2d";
  const TIMBER_LIGHT = "#ba9062";
  const WHITE = "#f7f4ec";
  const RED_STRIPE = "#d94336";
  const MINT_HUT = "#6fc4a7";
  const CORAL_HUT = "#ec7d6e";
  const SKY_HUT = "#6fb3e0";
  const ROCK = "#7d848a";
  const ROCK_DARK = "#5c636a";
  const DUNE_GRASS = "#7aa45b";
  const ROPE = "#d8c08c";
  const IRON = "#2d353e";
  const BRASS = "#d8ab3e";
  const NAVY = "#234a78";

  // ------------------------------------------------------------------ Sea, Sand & Coastal Ground
  // Wide turquoise harbor ocean running out to the horizon fog
  kit.plane(root, SEA_DEEP, [0, -0.02, 2.0], 150, 150, { mat: { rough: 0.22, metal: 0.1 } });
  kit.plane(root, SEA, [0, 0.0, 3.0], 46, 32, { mat: { rough: 0.18, metal: 0.12 } });

  // Warm sandy beach coastline (north & west, y = 0.08) with rounded coastal shape
  kit.rbox(root, SAND, [0, 0.04, -3.4], [19.5, 0.08, 6.6], 0.03, { mat: { rough: 0.92 } });
  kit.cyl(root, SAND, [-2.4, 0.04, -0.5], 3.8, 4.0, 0.08, { seg: 24, mat: { rough: 0.92 } });
  kit.cyl(root, SAND, [3.6, 0.04, -0.8], 3.4, 3.6, 0.08, { seg: 24, mat: { rough: 0.92 } });
  kit.cyl(root, SAND_WET, [-2.4, 0.02, -0.25], 4.2, 4.3, 0.04, { seg: 24, mat: { rough: 0.6 } });
  kit.cyl(root, SAND_WET, [3.6, 0.02, -0.55], 3.8, 3.9, 0.04, { seg: 24, mat: { rough: 0.6 } });
  kit.torus(root, FOAM, [-2.4, 0.02, -0.25], 4.28, 0.08, { rot: [Math.PI / 2, 0, 0], mat: { rough: 0.5 }, shadow: false });
  kit.torus(root, FOAM, [3.6, 0.02, -0.55], 3.88, 0.08, { rot: [Math.PI / 2, 0, 0], mat: { rough: 0.5 }, shadow: false });

  // Coastal granite boulders framing the east & west beach edges
  for (const [rx, rz, rr] of [
    [-7.8, -1.6, 0.72],
    [-8.4, -0.7, 0.52],
    [7.4, -1.4, 0.68],
    [8.0, -0.5, 0.48],
  ] as const) {
    kit.sphere(root, ROCK, [rx, rr * 0.45, rz], rr, { scale: [1.3, 0.75, 1.0], seg: 10, mat: { rough: 0.92 } });
  }

  // Background coastal dunes & pines behind boardwalk
  kit.rbox(root, "#dfc28c", [0, 0.24, -7.1], [23, 0.48, 3.2], 0.22, { mat: { rough: 0.95 } });
  for (const [dx, dz] of [
    [-6.2, -5.8],
    [-3.5, -6.1],
    [0.5, -6.0],
    [4.4, -5.9],
    [6.6, -5.6],
  ] as const) {
    kit.sphere(root, DUNE_GRASS, [dx, 0.46, dz], 0.55, { scale: [1.5, 0.55, 1.1], seg: 12 });
  }
  for (const [tx, tz] of [
    [-6.8, -5.6],
    [6.9, -5.4],
  ] as const) {
    kit.cyl(root, TIMBER_DARK, [tx, 0.85, tz], 0.1, 0.14, 1.4, { seg: 10 });
    kit.sphere(root, "#4c7d48", [tx, 1.8, tz], 0.65, { scale: [1.2, 0.72, 1.1], seg: 12 });
  }

  // ------------------------------------------------------------------ Beach Life: Towels, Umbrellas, Buoy Line, Outer Boat
  // Striped beach towels flat on open sand (well clear of all stations)
  for (const [tx, tz, rotY, c1, c2] of [
    [-1.1, -0.85, 0.18, "#f06852", WHITE],
    [2.85, -1.05, -0.22, "#2bb6a8", "#f4d056"],
    [6.1, -0.75, 0.35, "#4f94d4", WHITE],
  ] as const) {
    const towel = kit.group(root, [tx, 0.09, tz], [0, rotY, 0]);
    kit.box(towel, c1, [0, 0, 0], [0.74, 0.015, 1.24], { shadow: false });
    kit.box(towel, c2, [0, 0.008, -0.32], [0.72, 0.008, 0.18], { shadow: false });
    kit.box(towel, c2, [0, 0.008, 0.32], [0.72, 0.008, 0.18], { shadow: false });
  }

  // Tilted decorative beach umbrellas shading the towels (clear of stations)
  for (const [ux, uz, tiltX, tiltZ, col] of [
    [-0.55, -1.25, 0.1, -0.14, "#f06852"],
    [3.05, -1.45, 0.08, 0.12, "#2a9d8f"],
    [6.35, -1.15, -0.1, 0.12, "#e9b42c"],
  ] as const) {
    const umb = kit.group(root, [ux, 0.08, uz], [tiltX, 0, tiltZ]);
    kit.cyl(umb, TIMBER_LIGHT, [0, 0.78, 0], 0.032, 0.036, 1.56, { seg: 8 });
    kit.cone(umb, col, [0, 1.5, 0], 0.78, 0.34, { seg: 10 });
    kit.sphere(umb, WHITE, [0, 1.68, 0], 0.05, { seg: 8 });
  }

  // Driftwood log on western sand
  kit.cyl(root, TIMBER_DARK, [-5.6, 0.14, -0.75], 0.09, 0.12, 1.35, { rot: [0, 0.45, Math.PI / 2], seg: 10 });

  // Swim-zone floating buoy line arcing across the outer bay
  const buoyPts: Array<readonly [number, number, number]> = [
    [-4.4, 0.09, 5.5],
    [-3.1, 0.09, 6.0],
    [-1.7, 0.09, 6.25],
    [-0.2, 0.09, 6.2],
    [1.3, 0.09, 5.9],
    [2.6, 0.09, 5.45],
  ];
  kit.tube(root, WHITE, buoyPts, 0.02, { shadow: false });
  buoyPts.forEach(([bx, by, bz], idx) => {
    kit.sphere(root, idx % 2 === 0 ? RED_STRIPE : "#f2c14e", [bx, by, bz], 0.11, { seg: 10 });
  });

  // Extra moored harbor sailboat bobbing in the east bay (context life on the water)
  const eastBoat = kit.group(root, [7.3, 0.14, 2.7], [0, -0.75, 0]);
  kit.rbox(eastBoat, "#e9b42c", [0, 0.14, 0], [0.96, 0.28, 1.9], 0.1);
  kit.rbox(eastBoat, WHITE, [0, 0.3, 0], [0.88, 0.06, 1.8], 0.04);
  kit.cyl(eastBoat, TIMBER_LIGHT, [0, 1.15, 0.1], 0.035, 0.04, 1.7, { seg: 8 });
  kit.extrude(
    eastBoat,
    WHITE,
    [0, 0.42, 0.1],
    [
      [0, 0],
      [0, 1.45],
      [0.02, 1.45],
      [0.75, 0.15],
    ],
    0.03,
    { rot: [0, Math.PI / 2, 0], bevel: 0.008 },
  );

  // Outer channel buoys & timber mooring pilings
  for (const [bx, bz, bc] of [
    [-6.6, 5.2, RED_STRIPE],
    [6.8, 5.5, "#3a9d68"],
  ] as const) {
    kit.cyl(root, bc, [bx, 0.16, bz], 0.16, 0.24, 0.34, { seg: 12 });
    kit.cyl(root, WHITE, [bx, 0.42, bz], 0.04, 0.04, 0.24, { seg: 8 });
  }
  for (const [px, pz] of [
    [-6.8, 2.9],
    [-6.5, 3.1],
    [-6.7, 3.3],
  ] as const) {
    kit.cyl(root, TIMBER_DARK, [px, 0.42, pz], 0.09, 0.1, 0.95, { seg: 10 });
  }

  // ------------------------------------------------------------------ Zone 0: Boardwalk (North-West)
  // Raised weathered timber boardwalk (y = 0.24 supports Station 0 at [-5.2, 0.24, -2.2])
  kit.rbox(root, TIMBER, [-2.4, 0.12, -3.15], [7.8, 0.24, 2.5], 0.025, { mat: { rough: 0.85 } });
  for (let x = -6.0; x <= 1.2; x += 0.45) {
    kit.box(root, TIMBER_DARK, [x, 0.243, -3.15], [0.03, 0.008, 2.46], { shadow: false });
  }
  for (const px of [-6.0, -4.1, -2.2, -0.3, 1.3]) {
    kit.cyl(root, TIMBER_DARK, [px, 0.46, -1.96], 0.055, 0.06, 0.48, { seg: 10 });
  }
  kit.tube(
    root,
    ROPE,
    [
      [-6.0, 0.62, -1.96],
      [-5.05, 0.54, -1.96],
      [-4.1, 0.62, -1.96],
      [-3.15, 0.54, -1.96],
      [-2.2, 0.62, -1.96],
      [-1.25, 0.54, -1.96],
      [-0.3, 0.62, -1.96],
      [0.5, 0.54, -1.96],
      [1.3, 0.62, -1.96],
    ],
    0.022,
  );

  // Ice Cream Cart / Kiosk (Station 1 counter at [-4.5, 0.96, -3.5], Station 2 awning roof at [-3.3, 2.42, -3.9])
  kit.rbox(root, WHITE, [-4.0, 0.58, -4.0], [2.4, 0.68, 1.15], 0.03);
  kit.rbox(root, "#f4a4b8", [-4.0, 0.94, -3.88], [2.56, 0.05, 1.34], 0.02);
  kit.box(root, WHITE, [-4.0, 1.56, -4.48], [2.35, 1.24, 0.14]);
  for (const px of [-5.1, -2.9]) {
    kit.cyl(root, WHITE, [px, 1.62, -3.88], 0.05, 0.05, 1.32, { seg: 10 });
  }
  for (let i = 0; i < 6; i += 1) {
    const sx = -5.0 + i * 0.4;
    kit.box(root, i % 2 === 0 ? "#e85c78" : WHITE, [sx, 2.28, -3.95], [0.4, 0.1, 1.26], { rot: [0.12, 0, 0] });
  }
  kit.rbox(root, WHITE, [-3.4, 2.38, -3.9], [1.4, 0.08, 0.72], 0.02);

  // Boardwalk Timber Bench (Station 3 at [-1.8, 0.68, -3.2])
  kit.rbox(root, TIMBER_LIGHT, [-1.8, 0.65, -3.2], [1.35, 0.06, 0.54], 0.02);
  kit.rbox(root, TIMBER_LIGHT, [-1.8, 0.96, -3.48], [1.35, 0.34, 0.06], 0.02, { rot: [-0.14, 0, 0] });
  for (const bx of [-2.32, -1.28]) {
    kit.box(root, TIMBER_DARK, [bx, 0.44, -3.2], [0.07, 0.4, 0.46]);
  }

  // Boardwalk Surfboard Shack / Rack (Station 4 shelf at [-0.3, 1.56, -3.7])
  kit.rbox(root, TIMBER_DARK, [-0.3, 0.32, -3.75], [1.36, 0.16, 0.58], 0.02);
  for (const rx of [-0.9, 0.3]) {
    kit.box(root, TIMBER_DARK, [rx, 0.88, -3.75], [0.1, 1.26, 0.42]);
  }
  kit.box(root, "#2a5d82", [-0.3, 0.88, -3.98], [1.32, 1.22, 0.08]);
  kit.rbox(root, TIMBER_LIGHT, [-0.3, 1.52, -3.7], [1.42, 0.08, 0.62], 0.02);
  for (const [sx, sc] of [
    [-0.64, "#30b5a8"],
    [-0.3, "#f2c14e"],
    [0.04, "#eb6354"],
  ] as const) {
    kit.capsule(root, sc, [sx, 0.86, -3.72], 0.11, 0.82, { scale: [1, 1, 0.24], rot: [0.08, 0, 0] });
  }

  // Harbor Welcome Signpost Arch with Gable Cap (Station 5 at [1.0, 2.62, -3.4])
  for (const sx of [0.35, 1.65]) {
    kit.cyl(root, TIMBER_DARK, [sx, 1.32, -3.4], 0.075, 0.085, 2.48, { seg: 10 });
  }
  kit.rbox(root, NAVY, [1.0, 2.26, -3.4], [1.55, 0.46, 0.14], 0.02);
  kit.rbox(root, WHITE, [1.0, 2.26, -3.32], [1.28, 0.22, 0.03], 0.01, { shadow: false });
  kit.rbox(root, TIMBER_LIGHT, [1.0, 2.57, -3.4], [1.76, 0.1, 0.54], 0.02);
  kit.torus(root, RED_STRIPE, [0.35, 1.45, -3.28], 0.15, 0.04, { shadow: false });

  // ------------------------------------------------------------------ Zone 1: Sand and Huts (North-East)
  // Striped Beach Deck Chair (Station 6 at [1.4, 0.48, -0.8])
  kit.rbox(root, TIMBER_LIGHT, [1.4, 0.45, -0.8], [0.76, 0.06, 1.42], 0.02);
  kit.rbox(root, "#3b8ec4", [1.4, 0.47, -0.8], [0.66, 0.04, 1.28], 0.015);
  kit.rbox(root, WHITE, [1.4, 0.64, -1.42], [0.66, 0.34, 0.06], 0.015, { rot: [-0.55, 0, 0] });
  for (const lx of [1.08, 1.72]) {
    for (const lz of [-1.25, -0.35]) {
      kit.cyl(root, TIMBER_DARK, [lx, 0.24, lz], 0.03, 0.03, 0.38, { seg: 8 });
    }
  }

  // Mint Beach Hut with Porch & Rail (Station 7 porch step at [1.95, 0.22, -2.55])
  kit.rbox(root, TIMBER_LIGHT, [1.95, 0.15, -2.95], [1.48, 0.14, 1.38], 0.02);
  kit.rbox(root, MINT_HUT, [1.95, 0.98, -3.65], [1.36, 1.52, 1.15], 0.03);
  kit.box(root, WHITE, [1.95, 0.88, -3.06], [0.52, 1.05, 0.05]);
  kit.box(root, "#2c7a6b", [1.95, 0.88, -3.03], [0.42, 0.95, 0.03], { shadow: false });
  // Porch side rails
  for (const rx of [1.26, 2.64]) {
    kit.cyl(root, WHITE, [rx, 0.48, -2.35], 0.035, 0.035, 0.56, { seg: 8 });
    kit.box(root, WHITE, [rx, 0.66, -2.72], [0.05, 0.05, 0.72]);
  }
  kit.cone(root, WHITE, [1.95, 2.08, -3.65], 1.05, 0.72, { seg: 4, rot: [0, Math.PI / 4, 0] });

  // Coral Beach Hut (Station 8 roof at [3.8, 2.38, -3.5])
  kit.rbox(root, TIMBER_LIGHT, [3.8, 0.15, -3.5], [1.45, 0.14, 1.45], 0.02);
  kit.rbox(root, CORAL_HUT, [3.8, 1.04, -3.5], [1.38, 1.66, 1.28], 0.03);
  kit.box(root, WHITE, [3.8, 0.92, -2.85], [0.52, 1.08, 0.05]);
  kit.box(root, "#c04b3e", [3.8, 0.92, -2.82], [0.42, 0.98, 0.03], { shadow: false });
  kit.cyl(root, WHITE, [3.8, 2.1, -3.5], 0.62, 1.08, 0.48, { seg: 4, rot: [0, Math.PI / 4, 0] });
  kit.rbox(root, WHITE, [3.8, 2.35, -3.5], [0.95, 0.06, 0.95], 0.02);

  // Sky-Blue Beach Hut (backdrop on far east)
  kit.rbox(root, SKY_HUT, [5.65, 0.96, -3.85], [1.28, 1.5, 1.15], 0.03);
  kit.cone(root, WHITE, [5.65, 2.04, -3.85], 0.98, 0.68, { seg: 4, rot: [0, Math.PI / 4, 0] });

  // Proper Lifeguard Watchtower (Station 9 deck at [5.05, 1.52, -1.8], Station 10 roof at [5.45, 2.62, -2.85])
  // Sturdy timber stilts with X-bracing
  for (const sx of [4.45, 5.95]) {
    for (const sz of [-3.25, -1.45]) {
      kit.cyl(root, TIMBER_DARK, [sx, 0.78, sz], 0.065, 0.08, 1.48, { seg: 10 });
    }
  }
  kit.box(root, TIMBER_DARK, [5.2, 0.78, -1.45], [1.55, 0.06, 0.06], { rot: [0, 0, 0.55] });
  kit.box(root, TIMBER_DARK, [5.2, 0.78, -1.45], [1.55, 0.06, 0.06], { rot: [0, 0, -0.55] });
  kit.box(root, TIMBER_DARK, [4.45, 0.78, -2.35], [0.06, 0.06, 1.85], { rot: [0.55, 0, 0] });
  // Elevated wooden deck platform (y = 1.52 supports Station 9 at [5.05, 1.52, -1.8])
  kit.rbox(root, TIMBER_LIGHT, [5.2, 1.47, -2.35], [1.72, 0.1, 2.02], 0.02);
  // Slatted white safety railing along front & west deck edge (kept > 0.35m from Station 9)
  kit.box(root, WHITE, [5.2, 1.84, -1.38], [1.66, 0.06, 0.06]);
  kit.box(root, WHITE, [4.38, 1.84, -1.85], [0.06, 0.06, 0.98]);
  for (const px of [4.42, 5.2, 5.98]) {
    kit.box(root, WHITE, [px, 1.68, -1.38], [0.05, 0.34, 0.05]);
  }
  // Wooden access ladder leaning up the south-east side
  for (const lx of [5.85, 6.18]) {
    kit.cyl(root, TIMBER_LIGHT, [lx, 0.76, -1.2], 0.028, 0.028, 1.58, { rot: [-0.32, 0, 0], seg: 8 });
  }
  for (let r = 0; r < 5; r += 1) {
    kit.box(root, TIMBER_LIGHT, [6.02, 0.28 + r * 0.26, -0.98 - r * 0.08], [0.34, 0.03, 0.04]);
  }
  // Lifeguard cabin at rear of deck (z = -2.85, flat lookout roof at y = 2.62 supports Station 10!)
  kit.rbox(root, WHITE, [5.35, 2.04, -2.85], [1.28, 1.04, 0.96], 0.03);
  kit.box(root, NAVY, [5.35, 2.1, -2.36], [0.76, 0.44, 0.03], { shadow: false });
  kit.rbox(root, RED_STRIPE, [5.35, 2.58, -2.85], [1.44, 0.08, 1.12], 0.02);
  // Mounted red rescue buoy on tower side
  kit.torus(root, RED_STRIPE, [4.42, 1.56, -2.65], 0.19, 0.05, { rot: [0, Math.PI / 2, 0] });

  // ------------------------------------------------------------------ Zone 2: Wooden Pier, Pier Shelter & Harbor Boats (South-East)
  // Timber Pier Deck (y = 0.52) extending into turquoise water
  kit.rbox(root, TIMBER, [3.8, 0.46, 2.35], [2.65, 0.12, 4.15], 0.025, { mat: { rough: 0.85 } });
  // Connecting ramp from sand to pier
  kit.box(root, TIMBER, [4.4, 0.26, 0.15], [1.4, 0.1, 1.0], { rot: [-0.36, 0, 0] });
  // Submerged timber pilings
  for (const px of [2.62, 4.98]) {
    for (const pz of [0.6, 1.8, 3.0, 4.2]) {
      kit.cyl(root, TIMBER_DARK, [px, 0.28, pz], 0.11, 0.12, 0.9, { seg: 12 });
    }
  }

  // Proper Coastal Pier Shelter / Boathouse Pavilion (Station 12 roof at [4.2, 2.55, 1.0])
  for (const px of [3.15, 5.15]) {
    for (const pz of [0.58, 1.42]) {
      kit.cyl(root, WHITE, [px, 1.32, pz], 0.075, 0.085, 1.62, { seg: 10 });
    }
    // Side clapboard half-walls & knee braces so it clearly reads as a pier shelter
    kit.rbox(root, "#4f86b0", [px, 0.88, 1.0], [0.1, 0.7, 0.88], 0.015);
    kit.box(root, WHITE, [px, 1.24, 1.0], [0.14, 0.06, 0.94]);
  }
  // Pier shelter eaves & pitched coastal shingled roof with flat lookout ridge (y = 2.55)
  kit.rbox(root, WHITE, [4.15, 2.16, 1.0], [2.32, 0.12, 1.18], 0.02);
  kit.box(root, NAVY, [4.15, 2.16, 1.6], [1.45, 0.22, 0.04]);
  kit.cyl(root, "#455a6e", [4.15, 2.36, 1.0], 0.9, 1.44, 0.34, { seg: 4, rot: [0, Math.PI / 4, 0] });
  kit.rbox(root, "#455a6e", [4.15, 2.52, 1.0], [1.38, 0.06, 0.84], 0.02);
  // Hanging life ring on shelter post
  kit.torus(root, RED_STRIPE, [5.15, 1.52, 1.49], 0.14, 0.038, { shadow: false });

  // Insulated Beach Cool Box on Pier (Station 13 at [4.65, 0.92, 2.1])
  kit.rbox(root, "#3b8ec4", [4.65, 0.7, 2.1], [0.82, 0.36, 0.62], 0.03);
  kit.rbox(root, WHITE, [4.65, 0.9, 2.1], [0.86, 0.05, 0.66], 0.02);
  kit.box(root, IRON, [4.65, 0.84, 2.42], [0.12, 0.07, 0.02], { shadow: false });

  // Heavy Mooring Bollard at Pier End (Station 14 at [4.65, 1.02, 3.7])
  kit.cyl(root, IRON, [4.65, 0.74, 3.7], 0.22, 0.26, 0.48, { seg: 16, mat: { metal: 0.45, rough: 0.45 } });
  kit.cyl(root, IRON, [4.65, 0.99, 3.7], 0.28, 0.24, 0.06, { seg: 16, mat: { metal: 0.45, rough: 0.45 } });
  kit.torus(root, ROPE, [4.65, 0.68, 3.7], 0.26, 0.045, { rot: [Math.PI / 2, 0, 0] });

  // Moored Harbor Trawler / Cabin Boat off Pier End (Station 15 cabin roof at [2.25, 1.38, 4.1])
  const trawler = kit.group(root, [2.25, 0.12, 4.1], [0, -0.18, 0]);
  kit.rbox(trawler, NAVY, [0, 0.18, 0], [1.26, 0.38, 2.15], 0.12);
  kit.box(trawler, RED_STRIPE, [0, 0.04, 0], [1.22, 0.12, 2.08]);
  kit.rbox(trawler, WHITE, [0, 0.4, 0], [1.16, 0.08, 2.02], 0.04);
  // Wheelhouse cabin with porthole windows and flat roof at y = 1.38 (0.12 + 1.26)
  kit.rbox(trawler, WHITE, [0, 0.82, 0.02], [0.92, 0.78, 1.02], 0.04);
  kit.rbox(trawler, "#3b8ec4", [0, 1.23, 0.02], [1.02, 0.06, 1.12], 0.02);
  for (const sx of [-0.47, 0.47]) {
    kit.box(trawler, "#243b55", [sx, 0.88, 0.02], [0.03, 0.26, 0.62], { shadow: false });
  }
  kit.box(trawler, "#243b55", [0, 0.88, 0.54], [0.62, 0.26, 0.03], { shadow: false });
  // Small funnel behind cabin
  kit.cyl(trawler, RED_STRIPE, [0, 0.92, -0.68], 0.1, 0.12, 0.42, { seg: 12 });

  // Moored Red-and-White Rowboat beside Pier (Station 16 bench at [1.15, 0.48, 2.05])
  const skiff = kit.group(root, [1.15, 0.14, 2.05], [0, 0.22, 0]);
  kit.rbox(skiff, WHITE, [0, 0.14, 0], [0.98, 0.28, 1.95], 0.09);
  kit.box(skiff, RED_STRIPE, [0, 0.24, 0], [1.02, 0.08, 1.98]);
  kit.rbox(skiff, TIMBER_LIGHT, [0, 0.31, 0], [0.84, 0.06, 0.72], 0.02);
  kit.cyl(skiff, TIMBER_DARK, [0.46, 0.32, 0], 0.025, 0.025, 1.45, { rot: [Math.PI / 2, 0, 0], seg: 8 });

  // Flat Coastal Tide Pool Rock (Station 17 at [0.2, 0.16, 0.8])
  kit.cyl(root, ROCK, [0.2, 0.08, 0.8], 0.56, 0.72, 0.16, { seg: 9, mat: { rough: 0.9 } });
  kit.sphere(root, ROCK_DARK, [-0.38, 0.12, 1.05], 0.28, { scale: [1.1, 0.6, 0.9], seg: 8 });

  // ------------------------------------------------------------------ Zone 3: Lighthouse Point & Sailboat (South-West)
  // Moored Sailboat in foreground cove (Station 18 foredeck at [-0.8, 0.56, 3.4])
  const boat = kit.group(root, [-0.8, 0.16, 3.4], [0, -0.35, 0]);
  kit.rbox(boat, NAVY, [0, 0.16, 0], [1.15, 0.34, 2.25], 0.12);
  kit.rbox(boat, WHITE, [0, 0.36, 0], [1.06, 0.08, 2.15], 0.04);
  kit.cyl(boat, TIMBER_LIGHT, [0, 1.38, -0.58], 0.04, 0.05, 2.05, { seg: 10 });
  kit.extrude(
    boat,
    WHITE,
    [0, 0.55, -0.58],
    [
      [0, 0],
      [0, 1.7],
      [0.02, 1.7],
      [0.85, 0.18],
    ],
    0.04,
    { rot: [0, Math.PI / 2, 0], bevel: 0.008, mat: { rough: 0.7 } },
  );

  // Granite Breakwater & Headland (South-West, y = 0.28 supports Station 20 at [-4.4, 0.28, 3.8])
  kit.rbox(root, ROCK, [-4.3, 0.14, 2.45], [3.5, 0.28, 3.65], 0.1, { mat: { rough: 0.92 } });
  kit.cyl(root, ROCK_DARK, [-5.7, 0.18, 3.8], 0.52, 0.7, 0.36, { seg: 8 });
  kit.cyl(root, ROCK_DARK, [-2.7, 0.16, 2.0], 0.45, 0.62, 0.32, { seg: 8 });

  // Stacked Wooden Lobster Traps (Station 19 at [-2.6, 0.84, 3.6])
  kit.rbox(root, TIMBER_DARK, [-2.6, 0.54, 3.6], [0.9, 0.6, 0.78], 0.03);
  for (const tx of [-2.9, -2.6, -2.3]) {
    kit.box(root, TIMBER_LIGHT, [tx, 0.54, 3.2], [0.06, 0.54, 0.03], { shadow: false });
  }
  kit.rbox(root, TIMBER_LIGHT, [-2.6, 0.81, 3.6], [0.92, 0.06, 0.8], 0.02);

  // Keeper's Shed (Station 21 flat roof at [-5.5, 1.68, 2.2])
  kit.rbox(root, WHITE, [-5.5, 0.94, 2.2], [1.22, 1.38, 1.28], 0.03);
  kit.box(root, "#2a5d82", [-4.88, 0.82, 2.2], [0.04, 0.88, 0.46]);
  kit.rbox(root, RED_STRIPE, [-5.5, 1.65, 2.2], [1.34, 0.06, 1.4], 0.02);

  // Classic Red-and-White Striped Lighthouse (Station 22 gallery deck at [-4.2, 2.75, 1.25])
  const lhX = -4.2;
  const lhZ = 1.95;
  kit.cyl(root, WHITE, [lhX, 0.68, lhZ], 0.58, 0.68, 0.8, { seg: 20 });
  kit.cyl(root, RED_STRIPE, [lhX, 1.42, lhZ], 0.5, 0.58, 0.7, { seg: 20 });
  kit.cyl(root, WHITE, [lhX, 2.08, lhZ], 0.44, 0.5, 0.66, { seg: 20 });
  kit.cyl(root, RED_STRIPE, [lhX, 2.55, lhZ], 0.42, 0.44, 0.32, { seg: 20 });
  kit.cyl(root, IRON, [lhX, 2.71, lhZ], 0.72, 0.68, 0.08, { seg: 20 });
  kit.rbox(root, IRON, [lhX, 2.71, 1.25], [0.78, 0.08, 0.85], 0.02);
  kit.cyl(root, "#fff6cc", [lhX, 3.06, lhZ], 0.3, 0.3, 0.58, {
    seg: 16,
    mat: { emissive: "#ffe484", emissiveIntensity: 0.85, rough: 0.15 },
    shadow: false,
  });
  kit.cone(root, RED_STRIPE, [lhX, 3.55, lhZ], 0.42, 0.42, { seg: 18 });
  kit.sphere(root, BRASS, [lhX, 3.78, lhZ], 0.06, { seg: 10, mat: { metal: 0.75, rough: 0.25 } });

  // Rotating lighthouse beacon beams
  const beacon = kit.group(root, [lhX, 3.08, lhZ]);
  beacon.userData.spin = 1.4;
  kit.cone(beacon, "#fff3b0", [0, 0, 0.75], 0.28, 1.25, {
    rot: [-Math.PI / 2, 0, 0],
    seg: 12,
    mat: { emissive: "#ffe57a", emissiveIntensity: 0.9, opacity: 0.32 },
    shadow: false,
  });
  kit.cone(beacon, "#fff3b0", [0, 0, -0.75], 0.28, 1.25, {
    rot: [Math.PI / 2, 0, 0],
    seg: 12,
    mat: { emissive: "#ffe57a", emissiveIntensity: 0.9, opacity: 0.32 },
    shadow: false,
  });

  const lhLight = new THREE.PointLight("#ffe599", 1.2, 11);
  lhLight.position.set(lhX, 3.2, lhZ);
  root.add(lhLight);

  return root;
}
