/**
 * Market Street — sunlit cobblestone market square, bakery corner, striped stalls, fountain, clock pillar and flower cart.
 * Author: Prof Ash (ash@keyexchange.org)
 */
import * as THREE from "three";
import type { ModelKit } from "../models.ts";

function buildStripedAwning(
  kit: ModelKit,
  parent: THREE.Object3D,
  x: number,
  y: number,
  z: number,
  w: number,
  d: number,
  stripeA: string,
  stripeB: string,
  stripes: number,
  rotY = 0,
): void {
  const g = kit.group(parent, [x, y, z], [0, rotY, 0]);
  const sw = w / stripes;
  for (let i = 0; i < stripes; i += 1) {
    const col = i % 2 === 0 ? stripeA : stripeB;
    const sx = -w / 2 + sw * (i + 0.5);
    kit.box(g, col, [sx, 0, 0], [sw, 0.08, d], { rot: [0.18, 0, 0] });
    // Scalloped front valance
    kit.box(g, col, [sx, -0.14, d / 2 - 0.02], [sw, 0.14, 0.04], { shadow: false });
  }
}

function buildStreetLamp(kit: ModelKit, parent: THREE.Object3D, x: number, z: number): void {
  const g = kit.group(parent, [x, 0, z]);
  kit.cyl(g, "#2f353b", [0, 0.18, 0], 0.12, 0.17, 0.36, { seg: 10 });
  kit.cyl(g, "#2f353b", [0, 1.38, 0], 0.05, 0.075, 2.2, { seg: 10 });
  // Crossbar arm at y = 2.45 (flat top for overhead station support)
  kit.rbox(g, "#2f353b", [0, 2.41, 0], [0.76, 0.08, 0.22], 0.02);
  // Side-mounted iron lantern arm & glowing glass globe (clear of center platform)
  kit.box(g, "#2f353b", [0.36, 2.52, 0], [0.28, 0.04, 0.04]);
  kit.sphere(g, "#fff1b8", [0.46, 2.68, 0], 0.16, {
    seg: 14,
    shadow: false,
    mat: { emissive: "#ffd666", emissiveIntensity: 0.9, rough: 0.2 },
  });
  kit.cone(g, "#2f353b", [0.46, 2.86, 0], 0.2, 0.12, { seg: 8 });
}

export function buildMarketDecor(kit: ModelKit): THREE.Group {
  const root = new THREE.Group();

  // Wide surrounding ground & cobblestone market square
  kit.plane(root, "#b8a892", [0, -0.02, 0], 44, 44);
  kit.box(root, "#c7bba8", [0, 0, 0], [13.2, 0.08, 11.2], { shadow: false });

  // Cobblestone plaza rings & warm flagstone accents
  kit.disc(root, "#d6cab8", [0.3, 0.045, 0.2], 3.3);
  kit.disc(root, "#bfb19c", [0.3, 0.048, 0.2], 2.5);
  // Sidewalk curb along West & North edges
  kit.rbox(root, "#d9cfc0", [-4.6, 0.06, 0.6], [2.8, 0.12, 8.8], 0.03);
  kit.rbox(root, "#d9cfc0", [0.4, 0.06, -4.4], [10.4, 0.12, 2.4], 0.03);

  // Scattered cobble stones for texture
  for (const [cx, cz, col] of [
    [-2.4, 2.5, "#b3a590"],
    [-1.1, 1.2, "#b5a894"],
    [1.8, 1.8, "#b0a38e"],
    [3.2, -0.6, "#b8aa95"],
    [-0.8, -1.6, "#b3a590"],
    [2.1, -2.0, "#b5a894"],
    [-2.6, -0.8, "#b0a38e"],
    [0.2, 3.0, "#b8aa95"],
  ] as const) {
    kit.box(root, col, [cx, 0.045, cz], [0.55, 0.015, 0.38], { shadow: false });
  }

  // ==================== ZONE 0: BAKERY CORNER (West) ====================
  // Corner Bakery building (x: -6.1..-4.3, z: -2.2..3.9)
  kit.rbox(root, "#f2e1c4", [-5.2, 1.65, 0.85], [1.8, 3.3, 6.1], 0.04);
  // Warm stone plinth base
  kit.box(root, "#a89882", [-5.2, 0.28, 0.85], [1.88, 0.56, 6.18]);
  // Terracotta pitched roof + chimney
  kit.box(root, "#c75d38", [-5.2, 3.62, 0.85], [2.15, 0.72, 6.4], { rot: [0, 0, -0.18] });
  kit.rbox(root, "#b87456", [-5.5, 4.15, 2.2], [0.46, 0.9, 0.46], 0.03);
  // Bakery arched door & warm glowing interior window
  kit.rbox(root, "#6e472b", [-4.28, 1.08, 3.1], [0.1, 2.0, 0.95], 0.02);
  kit.box(root, "#ffebb5", [-4.22, 1.35, 3.1], [0.04, 0.75, 0.55], {
    shadow: false,
    mat: { emissive: "#ffd480", emissiveIntensity: 0.45 },
  });
  // Display window with timber frame & wide window ledge (Station 2 at [-3.85, 1.35, 0.6])
  kit.rbox(root, "#5c3b24", [-4.26, 1.95, 0.6], [0.1, 1.15, 2.1], 0.02);
  kit.box(root, "#fff0c2", [-4.21, 1.95, 0.6], [0.05, 0.95, 1.85], {
    shadow: false,
    mat: { emissive: "#ffda8a", emissiveIntensity: 0.4 },
  });
  kit.rbox(root, "#8a5a36", [-3.85, 1.31, 0.6], [0.82, 0.08, 2.2], 0.02);
  // Brackets under window ledge
  for (const dz of [-0.8, 0.8]) {
    kit.box(root, "#6e472b", [-4.05, 1.15, 0.6 + dz], [0.42, 0.24, 0.1]);
  }
  // Upper-story shuttered windows (front & back so turn=2 looks detailed)
  for (const wz of [-0.8, 1.9]) {
    kit.rbox(root, "#fff2cc", [-4.27, 2.85, wz], [0.08, 0.65, 0.58], 0.02, { shadow: false });
    kit.box(root, "#547a63", [-4.26, 2.85, wz - 0.36], [0.06, 0.68, 0.2], { shadow: false });
    kit.box(root, "#547a63", [-4.26, 2.85, wz + 0.36], [0.06, 0.68, 0.2], { shadow: false });
    kit.rbox(root, "#fff2cc", [-6.12, 2.45, wz], [0.08, 0.72, 0.62], 0.02, { shadow: false });
    kit.box(root, "#547a63", [-6.13, 2.45, wz - 0.38], [0.06, 0.74, 0.2], { shadow: false });
    kit.box(root, "#547a63", [-6.13, 2.45, wz + 0.38], [0.06, 0.74, 0.2], { shadow: false });
  }
  // Bakery welcome mat (Station 0 at [-3.3, 0.04, 3.6]) — sits flush on cobble floor y=0.04
  kit.rbox(root, "#9e6238", [-3.3, 0.04, 3.6], [0.95, 0.04, 0.72], 0.015, { shadow: false });

  // Bistro cafe table (Station 1 at [-3.2, 0.76, 1.9])
  kit.cyl(root, "#2e3338", [-3.2, 0.04, 1.9], 0.24, 0.28, 0.06, { seg: 14 });
  kit.cyl(root, "#2e3338", [-3.2, 0.38, 1.9], 0.045, 0.055, 0.68, { seg: 10 });
  kit.cyl(root, "#f5eee0", [-3.2, 0.74, 1.9], 0.44, 0.44, 0.05, { seg: 20 });
  // Small bistro chair beside it
  kit.cyl(root, "#7a4e2d", [-2.6, 0.42, 1.45], 0.18, 0.18, 0.04, { seg: 14 });
  kit.box(root, "#2e3338", [-2.6, 0.21, 1.45], [0.05, 0.42, 0.05]);
  kit.rbox(root, "#7a4e2d", [-2.52, 0.65, 1.32], [0.3, 0.36, 0.04], 0.01, { rot: [0, -0.5, 0] });

  // Hanging bakery sign beam (Station 3 at [-3.5, 2.55, 2.7])
  kit.rbox(root, "#3b322c", [-3.75, 2.51, 2.7], [1.1, 0.08, 0.24], 0.02);
  kit.rbox(root, "#d99b43", [-3.48, 2.22, 2.7], [0.46, 0.34, 0.06], 0.02);

  // Flour sack crate (Station 4 at [-3.6, 0.62, -0.5])
  kit.rbox(root, "#9c6d42", [-3.6, 0.31, -0.5], [0.76, 0.62, 0.72], 0.03);
  kit.box(root, "#7d5532", [-3.6, 0.31, -0.13], [0.72, 0.07, 0.02], { shadow: false });

  // West striped awning with flat top shelf platform (Station 5 at [-3.7, 2.32, -1.6])
  buildStripedAwning(kit, root, -3.7, 2.26, -1.6, 2.0, 1.15, "#c94a38", "#f7f0e1", 6, Math.PI / 2);
  kit.rbox(root, "#c94a38", [-3.7, 2.28, -1.6], [0.85, 0.08, 1.2], 0.02);
  // Awning support posts
  for (const pz of [-2.45, -0.75]) {
    kit.cyl(root, "#5c3b24", [-3.22, 1.15, pz], 0.04, 0.04, 2.25, { seg: 8 });
  }

  // ==================== ZONE 1: FRUIT & CHEESE STALLS (North) ====================
  // Background market townhouses behind the stalls (z: -5.8..-4.6)
  kit.rbox(root, "#e8cf9e", [-1.6, 1.7, -5.2], [3.6, 3.4, 1.3], 0.04);
  kit.box(root, "#b85537", [-1.6, 3.7, -5.2], [3.85, 0.7, 1.6], { rot: [0.22, 0, 0] });
  kit.rbox(root, "#c9d9c5", [2.1, 1.85, -5.2], [3.6, 3.7, 1.3], 0.04);
  kit.box(root, "#a64c32", [2.1, 3.95, -5.2], [3.85, 0.7, 1.6], { rot: [0.22, 0, 0] });
  for (const wx of [-2.4, -0.8, 1.3, 2.9]) {
    kit.rbox(root, "#fff0c4", [wx, 2.65, -4.52], [0.58, 0.78, 0.08], 0.02, { shadow: false });
    // Rear windows on back facade for turn=2
    kit.rbox(root, "#fff0c4", [wx, 2.45, -5.88], [0.58, 0.78, 0.08], 0.02, { shadow: false });
    kit.box(root, "#6e472b", [wx, 2.02, -5.9], [0.68, 0.08, 0.1], { shadow: false });
  }

  // Apple barrel cobble pad (Station 6 at [-2.5, 0.05, -2.5])
  kit.disc(root, "#b5a690", [-2.5, 0.05, -2.5], 0.42);
  // Decorative wooden barrel next to it
  kit.cyl(root, "#8a5c34", [-3.1, 0.34, -2.85], 0.24, 0.22, 0.64, { seg: 14 });
  kit.torus(root, "#3a3d42", [-3.1, 0.52, -2.85], 0.24, 0.015, { rot: [Math.PI / 2, 0, 0] });

  // Fruit Stall (West-North, x: -2.4..0.5, z: -3.7..-2.9)
  kit.rbox(root, "#8c5c34", [-1.0, 0.42, -3.5], [2.9, 0.84, 0.92], 0.03);
  // Front wooden slats
  kit.rbox(root, "#a67346", [-1.5, 0.81, -3.5], [1.4, 0.06, 0.96], 0.02); // Station 7 surface y=0.84
  // Raised orchard display shelf at right end of fruit stall (Station 8 at [-0.1, 1.42, -3.9])
  kit.rbox(root, "#754b28", [-0.1, 1.12, -3.9], [1.05, 0.6, 0.58], 0.02);
  kit.rbox(root, "#a67346", [-0.1, 1.39, -3.9], [1.12, 0.06, 0.64], 0.02);
  // Stall posts & green-white striped awning (Station 9 overhead ridge at [-0.9, 2.42, -3.4])
  for (const sx of [-2.35, 0.35]) {
    kit.cyl(root, "#5c3b24", [sx, 1.2, -3.88], 0.045, 0.045, 2.4, { seg: 8 });
    kit.cyl(root, "#5c3b24", [sx, 1.15, -3.08], 0.04, 0.04, 2.3, { seg: 8 });
  }
  buildStripedAwning(kit, root, -1.0, 2.35, -3.45, 3.1, 1.25, "#3a8752", "#f7f3e8", 8);
  kit.rbox(root, "#3a8752", [-0.9, 2.38, -3.4], [1.1, 0.08, 0.85], 0.02);

  // Cheese & Fish Stall (East-North, x: 0.9..3.6, z: -3.7..-2.9)
  kit.rbox(root, "#7d5a3b", [2.25, 0.42, -3.5], [2.7, 0.84, 0.92], 0.03);
  kit.rbox(root, "#e8dfd1", [1.7, 0.81, -3.5], [1.35, 0.06, 0.96], 0.02); // Station 10 surface y=0.84
  // Spice jar rack shelf on East side (Station 11 at [3.0, 1.45, -3.6])
  kit.rbox(root, "#6e4a2c", [3.0, 1.14, -3.6], [0.95, 0.62, 0.66], 0.02);
  kit.rbox(root, "#9c6d42", [3.0, 1.42, -3.6], [1.02, 0.06, 0.72], 0.02);
  // Stall posts & blue-white striped awning
  for (const sx of [0.98, 3.52]) {
    kit.cyl(root, "#5c3b24", [sx, 1.2, -3.88], 0.045, 0.045, 2.4, { seg: 8 });
    kit.cyl(root, "#5c3b24", [sx, 1.15, -3.08], 0.04, 0.04, 2.3, { seg: 8 });
  }
  buildStripedAwning(kit, root, 2.25, 2.36, -3.45, 2.9, 1.25, "#2d6ea3", "#f7f3e8", 8);

  // ==================== ZONE 2: FOUNTAIN SQUARE (Center & East) ====================
  // Limestone octagonal Market Fountain centred at [0.3, 0, 0.2]
  kit.cyl(root, "#d4cab8", [0.3, 0.29, 0.2], 1.45, 1.52, 0.58, { seg: 8 }); // Outer rim top y=0.58 (Station 14)
  // Sparkling turquoise water basin visible on top of fountain rim
  kit.cyl(root, "#3ba3cc", [0.3, 0.56, 0.2], 1.15, 1.15, 0.06, {
    seg: 16,
    mat: { rough: 0.12, metal: 0.15, emissive: "#236c8c", emissiveIntensity: 0.2 },
  });
  kit.torus(root, "#dfd5c3", [0.3, 0.58, 0.2], 1.28, 0.12, { rot: [Math.PI / 2, 0, 0] });
  // Central fountain column & middle basin (Station 15 at [0.3, 1.32, 0.2])
  kit.cyl(root, "#c7bca8", [0.3, 0.88, 0.2], 0.24, 0.34, 0.84, { seg: 12 });
  kit.cyl(root, "#ded4c3", [0.3, 1.28, 0.2], 0.56, 0.32, 0.08, { seg: 12 }); // top y = 1.32

  // Fountain apron stone pad (Station 13 at [2.1, 0.05, -1.2])
  kit.disc(root, "#d9cfc0", [2.1, 0.05, -1.2], 0.44);

  // Market Clock Pillar on East-North-East ([4.5, 0, -1.8], Station 12 overhead at [4.5, 2.55, -1.8])
  kit.rbox(root, "#cfc3ae", [4.5, 0.38, -1.8], [1.1, 0.76, 1.1], 0.04);
  kit.rbox(root, "#dfd5c3", [4.5, 1.62, -1.8], [0.86, 1.78, 0.86], 0.04);
  // Cornice top at y=2.55
  kit.rbox(root, "#c2b49d", [4.5, 2.51, -1.8], [1.05, 0.08, 1.05], 0.03);
  // Clock faces with brass bezels and clock hands on all 4 sides
  for (const [dx, dz, ry] of [
    [0, 0.44, 0],
    [0, -0.44, Math.PI],
    [0.44, 0, Math.PI / 2],
    [-0.44, 0, -Math.PI / 2],
  ] as const) {
    const face = kit.group(root, [4.5 + dx, 1.95, -1.8 + dz], [0, ry, 0]);
    kit.cyl(face, "#fcfaf2", [0, 0, 0], 0.27, 0.27, 0.04, { rot: [Math.PI / 2, 0, 0], seg: 18, shadow: false });
    kit.torus(face, "#b88a28", [0, 0, 0.01], 0.28, 0.022, { shadow: false });
    kit.box(face, "#1d1a22", [0, 0.06, 0.025], [0.024, 0.15, 0.01], { shadow: false });
    kit.box(face, "#c92a2a", [0.05, 0, 0.028], [0.12, 0.02, 0.01], { shadow: false });
  }

  // Wooden Market Bench facing West toward the fountain (Station 16 at [3.9, 0.48, 0.5])
  kit.rbox(root, "#8c5c34", [3.9, 0.45, 0.5], [0.58, 0.06, 1.55], 0.02);
  kit.rbox(root, "#754b28", [4.18, 0.78, 0.5], [0.06, 0.48, 1.55], 0.02);
  for (const bz of [-0.08, 1.08]) {
    kit.box(root, "#2e3338", [3.9, 0.22, bz], [0.5, 0.44, 0.08]);
  }

  // Tall Street Lamp on East-South-East (Station 17 overhead at [5.2, 2.45, 1.3])
  buildStreetLamp(kit, root, 5.2, 1.3);
  // Second decorative street lamp on West-South-West
  buildStreetLamp(kit, root, -4.4, 4.4);

  // ==================== ZONE 3: FLOWER SHOP & CART (South-East & South) ====================
  // Flower Cart centred at [2.6, 0, 3.5] (Station 18 table deck at [2.6, 0.82, 3.5])
  kit.rbox(root, "#527d5a", [2.6, 0.58, 3.5], [1.75, 0.48, 1.05], 0.03); // top y=0.82
  // Cart wooden spoked wheels
  for (const wx of [2.0, 3.2]) {
    kit.torus(root, "#5c3b24", [wx, 0.34, 4.08], 0.31, 0.035);
    kit.torus(root, "#5c3b24", [wx, 0.34, 2.92], 0.31, 0.035);
    kit.cyl(root, "#7d5332", [wx, 0.34, 3.5], 0.04, 0.04, 1.22, { rot: [Math.PI / 2, 0, 0], seg: 8 });
  }
  // Cart corner posts & rose-and-cream striped canopy (Station 20 overhead at [2.1, 2.36, 3.8])
  for (const [px, pz] of [
    [1.82, 3.04],
    [3.38, 3.04],
    [1.82, 3.96],
    [3.38, 3.96],
  ] as const) {
    kit.cyl(root, "#5c3b24", [px, 1.56, pz], 0.035, 0.035, 1.55, { seg: 8 });
  }
  buildStripedAwning(kit, root, 2.6, 2.32, 3.5, 2.05, 1.35, "#d65a7a", "#faf3e8", 6);
  kit.rbox(root, "#d65a7a", [2.1, 2.32, 3.8], [0.95, 0.08, 0.72], 0.02);

  // Florist tiered display rack (Station 19 shelf at [1.2, 1.42, 4.35])
  kit.rbox(root, "#754b28", [1.2, 0.71, 4.35], [0.95, 1.42, 0.68], 0.03);
  kit.rbox(root, "#9c6d42", [1.2, 1.39, 4.35], [1.02, 0.06, 0.74], 0.02);
  // Decorative flower pots on lower step of rack
  for (const fx of [0.88, 1.48]) {
    kit.cyl(root, "#c85a32", [fx, 0.2, 3.87], 0.13, 0.09, 0.24, { seg: 10 });
    kit.sphere(root, "#4c9141", [fx, 0.38, 3.87], 0.16, { seg: 10 });
    kit.sphere(root, "#e85d99", [fx, 0.48, 3.87], 0.08, { seg: 8 });
  }

  // Cobble planter step (Station 21 floor at [-0.1, 0.04, 2.5])
  kit.rbox(root, "#d4c8b4", [-0.1, 0.02, 2.5], [0.92, 0.04, 0.78], 0.015, { shadow: false });
  // Potted olive tree beside south edge
  kit.cyl(root, "#b85a38", [-0.1, 0.24, 4.65], 0.26, 0.19, 0.44, { seg: 12 });
  kit.cyl(root, "#6e472b", [-0.1, 0.72, 4.65], 0.06, 0.08, 0.6, { seg: 8 });
  kit.sphere(root, "#5c8c54", [-0.1, 1.25, 4.65], 0.45, { scale: [1.1, 0.9, 1.1], seg: 12 });

  // Wicker display crate (Station 22 table at [-1.2, 0.68, 3.4])
  kit.rbox(root, "#a67846", [-1.2, 0.34, 3.4], [0.82, 0.68, 0.72], 0.03);
  kit.rbox(root, "#c2925e", [-1.2, 0.65, 3.4], [0.88, 0.06, 0.78], 0.02);

  // South lane entry stones (Station 23 floor at [-1.9, 0.04, 1.7])
  kit.disc(root, "#d6cab8", [-1.9, 0.04, 1.7], 0.44);

  // Subtle background context trees beyond the square
  for (const [tx, tz, sc] of [
    [-7.2, -5.2, 1.15],
    [6.6, -5.0, 1.05],
    [6.8, 3.8, 0.95],
    [-7.0, 4.6, 1.0],
  ] as const) {
    kit.cyl(root, "#6e4b30", [tx, 0.9 * sc, tz], 0.14 * sc, 0.2 * sc, 1.8 * sc, { seg: 8 });
    kit.sphere(root, "#5a8f49", [tx, 2.15 * sc, tz], 0.95 * sc, { seg: 12 });
    kit.sphere(root, "#6da658", [tx + 0.35 * sc, 2.55 * sc, tz - 0.2 * sc], 0.68 * sc, { seg: 10 });
  }

  // Warm ambient PointLights for bakery window & east lamp (no shadows)
  const bakeryGlow = new THREE.PointLight("#ffd68a", 1.1, 6.5);
  bakeryGlow.position.set(-3.6, 2.0, 1.0);
  root.add(bakeryGlow);

  const lampGlow = new THREE.PointLight("#ffe49e", 1.0, 7.0);
  lampGlow.position.set(5.2, 2.7, 1.3);
  root.add(lampGlow);

  return root;
}
