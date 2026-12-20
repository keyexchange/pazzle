/**
 * Park Garden — lush lawns, edged gravel walkways, hedges, flower beds, lily pond with wooden bridge,
 * rose arbor, refreshment kiosk, swing set, and open-ribbed octagonal Victorian bandstand.
 * Author: Prof Ash (ash@keyexchange.org)
 */
import * as THREE from "three";
import type { ModelKit } from "../models.ts";
import { onRing } from "../geom.ts";

function buildTree(
  kit: ModelKit,
  parent: THREE.Object3D,
  x: number,
  z: number,
  scale = 1,
  leafCol = "#4f8c44",
  accentCol = "#63a355",
): void {
  const g = kit.group(parent, [x, 0, z]);
  kit.cyl(g, "#6e4b30", [0, 0.9 * scale, 0], 0.14 * scale, 0.22 * scale, 1.8 * scale, { seg: 10 });
  kit.sphere(g, leafCol, [0, 2.25 * scale, 0], 0.98 * scale, { seg: 12 });
  kit.sphere(g, accentCol, [0.42 * scale, 2.55 * scale, 0.25 * scale], 0.7 * scale, { seg: 10 });
  kit.sphere(g, leafCol, [-0.42 * scale, 2.38 * scale, -0.22 * scale], 0.65 * scale, { seg: 10 });
}

function buildShrub(kit: ModelKit, parent: THREE.Object3D, x: number, z: number, bloomCol?: string): void {
  kit.sphere(parent, "#3f7d41", [x, 0.28, z], 0.36, { scale: [1.15, 0.85, 1.1], seg: 10 });
  kit.sphere(parent, "#52944f", [x + 0.22, 0.24, z + 0.14], 0.24, { seg: 8 });
  if (bloomCol) {
    for (const [dx, dy, dz] of [[-0.12, 0.45, 0.14], [0.16, 0.42, -0.06], [0.02, 0.52, 0.02]] as const) {
      kit.sphere(parent, bloomCol, [x + dx, dy, z + dz], 0.075, { seg: 8 });
    }
  }
}

function buildFlowerBed(
  kit: ModelKit,
  parent: THREE.Object3D,
  x: number,
  z: number,
  w: number,
  d: number,
  bloomCols: readonly string[],
): void {
  kit.rbox(parent, "#bfb19c", [x, 0.12, z], [w, 0.2, d], 0.03);
  kit.box(parent, "#593f2a", [x, 0.2, z], [w - 0.16, 0.06, d - 0.16], { shadow: false });
  const cols = Math.max(2, Math.round(w / 0.5));
  const rows = Math.max(2, Math.round(d / 0.55));
  for (let i = 0; i < cols; i += 1) {
    for (let j = 0; j < rows; j += 1) {
      const bx = x - w / 2 + 0.26 + (i / Math.max(1, cols - 1)) * Math.max(0.1, w - 0.52);
      const bz = z - d / 2 + 0.26 + (j / Math.max(1, rows - 1)) * Math.max(0.1, d - 0.52);
      kit.sphere(parent, "#3d7a42", [bx, 0.32, bz], 0.18, { seg: 8 });
      kit.sphere(parent, bloomCols[(i + j) % bloomCols.length]!, [bx, 0.45, bz + 0.03], 0.085, { seg: 8 });
      kit.sphere(parent, bloomCols[(i + j + 1) % bloomCols.length]!, [bx + 0.07, 0.41, bz - 0.04], 0.068, { seg: 8 });
    }
  }
}

function buildHedge(kit: ModelKit, parent: THREE.Object3D, x: number, z: number, w: number, d: number): void {
  kit.rbox(parent, "#3a733b", [x, 0.34, z], [w, 0.62, d], 0.1);
  kit.rbox(parent, "#4b8a47", [x, 0.56, z], [w - 0.08, 0.22, d - 0.08], 0.08, { shadow: false });
}

function buildIronFence(kit: ModelKit, parent: THREE.Object3D, x1: number, z1: number, x2: number, z2: number): void {
  const dx = x2 - x1;
  const dz = z2 - z1;
  const len = Math.hypot(dx, dz);
  const mx = (x1 + x2) / 2;
  const mz = (z1 + z2) / 2;
  const ry = Math.atan2(dx, dz);
  const g = kit.group(parent, [mx, 0, mz], [0, ry, 0]);
  kit.box(g, "#b8ac98", [0, 0.1, 0], [0.16, 0.2, len]);
  kit.box(g, "#2e353b", [0, 0.72, 0], [0.04, 0.04, len]);
  kit.box(g, "#2e353b", [0, 0.3, 0], [0.04, 0.04, len]);
  const posts = Math.max(3, Math.round(len / 0.32));
  for (let i = 0; i <= posts; i += 1) {
    const pz = -len / 2 + (i / posts) * len;
    kit.cyl(g, "#2e353b", [0, 0.52, pz], 0.016, 0.016, 0.66, { seg: 6 });
  }
}

export function buildParkDecor(kit: ModelKit): THREE.Group {
  const root = new THREE.Group();

  // Wide park meadow & layered central lawn with darker mown stripes
  kit.plane(root, "#669c4d", [0, -0.02, 0], 54, 54);
  kit.box(root, "#75ad58", [0, 0, 0], [13.4, 0.08, 11.4], { shadow: false });
  for (const sx of [-4.5, -1.5, 1.5, 4.5]) {
    kit.box(root, "#6ca351", [sx, 0.041, 0], [1.4, 0.006, 10.6], { shadow: false });
  }

  // Stone-edged gravel walkway loop around the park
  const paths: ReadonlyArray<readonly [number, number, number, number]> = [
    [-2.8, 1.3, 1.35, 6.4],   // West walk
    [0.0, -1.4, 6.8, 1.35],   // North pond walk
    [3.0, 0.2, 1.35, 5.8],    // East rose walk
    [0.2, 2.35, 6.8, 1.35],   // South bandstand promenade
  ];
  for (const [px, pz, pw, pd] of paths) {
    kit.box(root, "#c7bba6", [px, 0.044, pz], [pw + 0.16, 0.022, pd + 0.16], { shadow: false });
    kit.box(root, "#e8dec8", [px, 0.048, pz], [pw, 0.024, pd], { shadow: false });
  }
  kit.disc(root, "#e8dec8", [0.8, 0.048, 3.1], 2.25);

  // Perimeter park hedges & wrought-iron fence
  buildHedge(kit, root, -5.6, -2.5, 0.65, 4.2);
  buildHedge(kit, root, 0.5, -5.1, 7.2, 0.65);
  buildHedge(kit, root, 5.7, 2.8, 0.65, 3.6);
  buildHedge(kit, root, -3.5, 5.2, 3.4, 0.65);
  buildIronFence(kit, root, -4.4, 2.0, -4.4, 0.4);
  buildIronFence(kit, root, -4.4, 4.4, -4.4, 5.1);

  // ==================== ZONE 0: GATE AND LAWN (West) ====================
  // Park gate gravel entry (Station 0 floor at [-3.6, 0.05, 4.1])
  kit.rbox(root, "#e8dec8", [-3.6, 0.025, 4.1], [1.45, 0.05, 1.35], 0.02, { shadow: false });

  // Stone gate pillars + wrought-iron entrance arch
  // South gate pillar
  kit.rbox(root, "#cfc4b2", [-4.4, 0.9, 4.2], [0.68, 1.8, 0.68], 0.03);
  kit.rbox(root, "#e0d7c5", [-4.4, 1.84, 4.2], [0.78, 0.1, 0.78], 0.02);
  // North gate pillar cap (Station 2 table at [-4.4, 0.92, 2.3])
  kit.rbox(root, "#cfc4b2", [-4.4, 0.44, 2.3], [0.72, 0.88, 0.72], 0.03);
  kit.rbox(root, "#e0d7c5", [-4.4, 0.89, 2.3], [0.82, 0.06, 0.82], 0.02); // top y=0.92
  // Gate iron arch top (Station 1 overhead at [-4.3, 2.48, 3.35])
  kit.cyl(root, "#2e353b", [-4.4, 1.65, 2.75], 0.04, 0.04, 1.6, { seg: 8 });
  kit.cyl(root, "#2e353b", [-4.4, 2.15, 4.2], 0.04, 0.04, 0.65, { seg: 8 });
  kit.rbox(root, "#2e353b", [-4.3, 2.44, 3.35], [0.64, 0.08, 1.65], 0.02); // top y=2.48
  kit.torus(root, "#d9ad43", [-4.3, 2.22, 3.35], 0.22, 0.025, { rot: [0, Math.PI / 2, 0], arc: Math.PI });

  // Checkered picnic blanket on lawn (Station 3 floor at [-2.1, 0.04, 1.45])
  kit.rbox(root, "#f5f0e6", [-2.1, 0.02, 1.45], [1.35, 0.04, 1.15], 0.01, { shadow: false });
  for (const dx of [-0.4, 0.0, 0.4]) {
    kit.box(root, "#d64550", [-2.1 + dx, 0.042, 1.45], [0.2, 0.008, 1.12], { shadow: false });
  }
  for (const dz of [-0.3, 0.3]) {
    kit.box(root, "#d64550", [-2.1, 0.044, 1.45 + dz], [1.32, 0.008, 0.2], { shadow: false });
  }

  // Real wooden A-frame park picnic table (Station 4 table at [-3.7, 0.76, 0.5])
  kit.rbox(root, "#9c6d42", [-3.7, 0.73, 0.5], [0.9, 0.06, 1.45], 0.02); // table top y=0.76
  // Attached side benches
  for (const dx of [-0.68, 0.68]) {
    kit.rbox(root, "#8c5c34", [-3.7 + dx, 0.42, 0.5], [0.3, 0.05, 1.42], 0.015);
  }
  // A-frame wooden legs
  for (const dz of [-0.52, 0.52]) {
    kit.box(root, "#6e472b", [-3.7, 0.36, 0.5 + dz], [1.45, 0.06, 0.07]);
    kit.box(root, "#6e472b", [-3.95, 0.36, 0.5 + dz], [0.08, 0.72, 0.08], { rot: [0, 0, -0.35] });
    kit.box(root, "#6e472b", [-3.45, 0.36, 0.5 + dz], [0.08, 0.72, 0.08], { rot: [0, 0, 0.35] });
  }

  // Pitched-roof wooden Park Noticeboard with brochure ledge (Station 5 shelf at [-4.4, 1.35, -0.8])
  for (const dz of [-0.62, 0.62]) {
    kit.cyl(root, "#6e472b", [-4.85, 1.05, -0.8 + dz], 0.055, 0.06, 2.1, { seg: 8 });
  }
  kit.rbox(root, "#8c5c34", [-4.85, 1.65, -0.8], [0.14, 0.85, 1.36], 0.02);
  kit.box(root, "#f5ecd6", [-4.76, 1.68, -0.8], [0.04, 0.66, 1.12], { shadow: false });
  // Pitched shingle cap over noticeboard
  kit.extrude(root, "#4f7a5a", [-4.85, 2.08, -0.8], [[-0.24, 0], [0.24, 0], [0, 0.22]], 1.48, { bevel: 0.01 });
  kit.rbox(root, "#754b28", [-4.45, 1.31, -0.8], [0.82, 0.08, 1.32], 0.02); // top y=1.35

  // ==================== ZONE 1: POND AND BRIDGE (North) ====================
  // Oval Lily Pond centred at [-1.0, 0, -2.5]
  kit.cyl(root, "#b8ab96", [-1.0, 0.08, -2.5], 2.08, 2.18, 0.16, { seg: 24, scale: [1.25, 1, 0.85] });
  kit.cyl(root, "#3ba3cc", [-1.0, 0.11, -2.5], 1.9, 1.9, 0.12, {
    seg: 24,
    scale: [1.22, 1, 0.82],
    mat: { rough: 0.12, metal: 0.15, emissive: "#1c6380", emissiveIntensity: 0.18 },
  });
  // Lily pads, lotus blooms & reeds
  for (const [lx, lz, bloom] of [
    [-1.95, -2.9, true],
    [-0.1, -3.1, false],
    [-0.25, -1.9, true],
    [-1.7, -2.0, false],
  ] as const) {
    kit.disc(root, "#459449", [lx, 0.18, lz], 0.24);
    if (bloom) {
      kit.sphere(root, "#f48fb1", [lx, 0.23, lz], 0.075, { seg: 8 });
    }
  }
  for (const [rx, rz] of [[-2.4, -2.8], [-2.5, -2.65], [0.65, -2.9], [0.75, -2.75]] as const) {
    kit.cyl(root, "#4a7d3c", [rx, 0.38, rz], 0.018, 0.022, 0.72, { seg: 6 });
    kit.capsule(root, "#5c3b24", [rx, 0.68, rz], 0.028, 0.09);
  }

  // Pond stepping stone (Station 6 floor at [-2.8, 0.17, -1.7])
  kit.cyl(root, "#d4cab8", [-2.8, 0.085, -1.7], 0.44, 0.48, 0.17, { seg: 10 });

  // Weeping willow on North-West bank with overhead branch perch (Station 7 at [-2.2, 2.45, -3.5])
  kit.cyl(root, "#63452d", [-3.35, 1.55, -3.9], 0.2, 0.3, 3.1, { seg: 10 });
  kit.sphere(root, "#5c994c", [-3.45, 3.65, -4.0], 1.1, { seg: 12 });
  kit.sphere(root, "#70ad5c", [-2.9, 3.9, -3.75], 0.8, { seg: 10 });
  kit.rbox(root, "#63452d", [-2.75, 2.38, -3.65], [1.5, 0.14, 0.48], 0.04); // top y=2.45

  // Arched Wooden Footbridge spanning the pond (Station 8 table at [-1.1, 0.68, -2.5])
  kit.rbox(root, "#9c6d42", [-1.1, 0.64, -2.5], [1.45, 0.08, 1.05], 0.02); // top y=0.68
  kit.rbox(root, "#8c5c34", [-2.02, 0.42, -2.5], [0.85, 0.08, 1.02], 0.02, { rot: [0, 0, 0.48] });
  kit.rbox(root, "#8c5c34", [-0.15, 0.42, -2.5], [0.85, 0.08, 1.02], 0.02, { rot: [0, 0, -0.48] });
  for (const bx of [-1.85, -0.35]) {
    for (const bz of [-2.96, -2.04]) {
      kit.cyl(root, "#6e472b", [bx, 0.84, bz], 0.045, 0.05, 0.96, { seg: 8 });
    }
  }
  kit.rbox(root, "#754b28", [-1.1, 1.24, -2.96], [1.75, 0.06, 0.07], 0.02);
  kit.rbox(root, "#754b28", [-1.1, 1.24, -2.04], [1.75, 0.06, 0.07], 0.02);
  // Bridge east newel post cap (Station 9 shelf at [0.3, 1.24, -2.95])
  kit.rbox(root, "#6e472b", [0.3, 0.62, -2.95], [0.22, 1.24, 0.22], 0.02);
  kit.rbox(root, "#9c6d42", [0.3, 1.21, -2.95], [0.56, 0.06, 0.56], 0.02); // top y=1.24

  // Waterside park bench (Station 10 table at [1.35, 0.48, -3.6])
  kit.rbox(root, "#8c5c34", [1.35, 0.45, -3.6], [1.5, 0.06, 0.64], 0.02);
  kit.rbox(root, "#754b28", [1.35, 0.78, -3.93], [1.5, 0.46, 0.06], 0.02);
  for (const bx of [0.77, 1.93]) {
    kit.box(root, "#2e353b", [bx, 0.22, -3.6], [0.08, 0.44, 0.56]);
  }

  // Wooden Park Trail Signpost with directional arrow blades (Station 11 shelf at [2.4, 1.55, -3.8])
  kit.cyl(root, "#6e472b", [2.4, 0.76, -3.8], 0.08, 0.1, 1.52, { seg: 10 });
  kit.rbox(root, "#d9c29c", [2.72, 1.28, -3.8], [0.58, 0.14, 0.05], 0.015);
  kit.rbox(root, "#d9c29c", [2.4, 1.05, -3.48], [0.05, 0.14, 0.56], 0.015);
  kit.rbox(root, "#9c6d42", [2.4, 1.52, -3.8], [0.58, 0.06, 0.58], 0.02); // top y=1.55

  // ==================== ZONE 2: ROSE GARDEN (East) ====================
  // Wrought-iron Victorian Garden Lamp Post (Station 12 overhead at [4.5, 2.52, -2.5])
  kit.cyl(root, "#2e353b", [4.5, 0.18, -2.5], 0.13, 0.18, 0.36, { seg: 10 });
  kit.cyl(root, "#2e353b", [4.5, 1.38, -2.5], 0.05, 0.075, 2.2, { seg: 10 });
  kit.rbox(root, "#2e353b", [4.5, 2.48, -2.5], [0.7, 0.08, 0.24], 0.02); // top y=2.52
  kit.box(root, "#2e353b", [4.86, 2.58, -2.5], [0.26, 0.04, 0.04]);
  kit.sphere(root, "#fff0b3", [4.95, 2.74, -2.5], 0.15, {
    seg: 12,
    shadow: false,
    mat: { emissive: "#ffd54f", emissiveIntensity: 0.85 },
  });
  kit.cone(root, "#2e353b", [4.95, 2.91, -2.5], 0.19, 0.12, { seg: 8 });

  // Stone Birdbath with water basin (Station 13 table at [2.7, 0.78, -1.4])
  kit.cyl(root, "#cfc4b2", [2.7, 0.36, -1.4], 0.15, 0.24, 0.72, { seg: 12 });
  kit.cyl(root, "#e0d7c8", [2.7, 0.75, -1.4], 0.48, 0.26, 0.06, { seg: 16 }); // top y=0.78
  kit.disc(root, "#4da6cc", [2.7, 0.782, -1.4], 0.34);

  // White Garden Rose Arbor / Pergola (Station 14 overhead at [4.2, 2.42, -0.8])
  for (const [px, pz] of [
    [3.75, -1.2],
    [4.65, -1.2],
    [3.75, -0.4],
    [4.65, -0.4],
  ] as const) {
    kit.box(root, "#f5f2eb", [px, 1.2, pz], [0.12, 2.4, 0.12]);
  }
  kit.rbox(root, "#f5f2eb", [4.2, 2.38, -0.8], [1.18, 0.08, 0.96], 0.02); // top y=2.42
  kit.sphere(root, "#3d7a42", [4.72, 1.75, -0.8], 0.26, { seg: 10 });
  kit.sphere(root, "#e84a7f", [4.76, 1.85, -0.7], 0.1, { seg: 8 });

  // Formal blooming rose & tulip beds
  buildFlowerBed(kit, root, 5.2, -0.5, 1.0, 2.2, ["#e84a7f", "#f7c948", "#d6304c"]);
  buildFlowerBed(kit, root, 3.8, -3.3, 1.7, 0.95, ["#f279a8", "#e84a7f", "#f5f0e6"]);
  buildFlowerBed(kit, root, -4.8, 1.3, 0.85, 1.3, ["#9552cc", "#f2c429", "#e85d99"]);
  buildFlowerBed(kit, root, 2.4, 4.7, 1.6, 0.85, ["#f2741f", "#f7c948", "#e84a7f"]);

  // Rose garden gravel path (Station 15 floor at [3.3, 0.05, 0.35])
  kit.disc(root, "#e8dec8", [3.3, 0.05, 0.35], 0.45);

  // Low dressed-limestone garden border wall (Station 16 table at [4.8, 0.58, 1.35])
  kit.rbox(root, "#c7bba6", [4.8, 0.26, 1.35], [0.64, 0.52, 1.65], 0.03);
  kit.rbox(root, "#dfd5c3", [4.8, 0.55, 1.35], [0.74, 0.06, 1.74], 0.02); // top y=0.58

  // Open-sided Park Refreshment Kiosk with counter shelf (Station 17 shelf at [3.55, 1.32, 2.55])
  kit.rbox(root, "#4f7a5a", [3.62, 0.64, 2.55], [0.74, 1.26, 0.94], 0.03);
  kit.rbox(root, "#9c6d42", [3.62, 1.29, 2.55], [0.84, 0.06, 1.04], 0.02); // serving counter top y=1.32
  // 4 slim corner posts & cheerful pitched canopy well above the counter
  for (const [kx, kz] of [[3.26, 2.1], [3.98, 2.1], [3.26, 3.0], [3.98, 3.0]] as const) {
    kit.cyl(root, "#f5f0e6", [kx, 1.9, kz], 0.035, 0.035, 1.2, { seg: 8 });
  }
  kit.cone(root, "#c75d38", [3.62, 2.75, 2.55], 0.88, 0.55, { seg: 4, rot: [0, Math.PI / 4, 0] });

  // ==================== ZONE 3: BANDSTAND & SOUTH LAWN (South) ====================
  // Open-ribbed Victorian Octagonal Park Bandstand centred at [0.8, 0, 3.1]
  // Raised limestone plinth + timber stage floor (Station 19 table at [0.8, 0.52, 3.1])
  kit.cyl(root, "#cfc4b2", [0.8, 0.26, 3.1], 1.65, 1.75, 0.52, { seg: 8 });
  kit.cyl(root, "#9c6d42", [0.8, 0.51, 3.1], 1.48, 1.48, 0.02, { seg: 8 }); // stage floor y=0.52

  // 6 slender white columns + ornamental balustrade + open-ribbed pavilion dome (NEVER hides stage!)
  for (let i = 0; i < 6; i += 1) {
    const a = (i / 6) * Math.PI * 2 + 0.35;
    const [cx, , cz] = onRing(1.42, a, 0, 0.8, 3.1);
    kit.cyl(root, "#f5f2eb", [cx, 1.56, cz], 0.055, 0.065, 2.08, { seg: 10 });
    // Curved wrought-iron dome rib arching from column top to finial crown
    kit.tube(
      root,
      "#4f7a5a",
      [
        [cx, 2.6, cz],
        onRing(0.9, a, 3.2, 0.8, 3.1),
        [0.8, 3.65, 3.1],
      ],
      0.045,
    );
  }
  // Open octagonal eaves ring + spinning brass weathervane finial
  kit.torus(root, "#f5f2eb", [0.8, 2.6, 3.1], 1.45, 0.08, { rot: [Math.PI / 2, 0, 0] });
  kit.torus(root, "#4f7a5a", [0.8, 2.7, 3.1], 1.45, 0.055, { rot: [Math.PI / 2, 0, 0] });
  const vane = kit.group(root, [0.8, 3.82, 3.1]);
  vane.userData.spin = 0.6;
  kit.cyl(vane, "#d9ad43", [0, -0.08, 0], 0.03, 0.03, 0.36, { seg: 8 });
  kit.box(vane, "#d9ad43", [0, 0.06, 0], [0.52, 0.04, 0.03]);
  kit.cone(vane, "#d9ad43", [0.28, 0.06, 0], 0.06, 0.12, { rot: [0, 0, -Math.PI / 2], seg: 4 });

  // Bandstand East balustrade handrail ledge (Station 18 shelf at [2.05, 1.22, 3.5])
  kit.rbox(root, "#f5f2eb", [2.05, 0.86, 3.5], [0.2, 0.7, 0.72], 0.02);
  kit.rbox(root, "#e8e2d5", [2.05, 1.19, 3.5], [0.56, 0.06, 0.78], 0.02); // top y=1.22

  // Bandstand front stone steps (Station 20 floor at [-0.5, 0.05, 3.9])
  kit.rbox(root, "#ded4c3", [-0.5, 0.025, 3.9], [0.95, 0.05, 0.85], 0.02, { shadow: false });
  kit.rbox(root, "#cfc4b2", [-0.15, 0.16, 3.65], [0.52, 0.24, 0.75], 0.02);

  // Carved stone Park Drinking Fountain (Station 21 table at [-1.55, 0.86, 3.6])
  kit.cyl(root, "#b8aea0", [-1.55, 0.4, 3.6], 0.18, 0.24, 0.8, { seg: 12 });
  kit.cyl(root, "#ded4c3", [-1.55, 0.83, 3.6], 0.4, 0.24, 0.06, { seg: 16 }); // top y=0.86
  kit.disc(root, "#4da6cc", [-1.55, 0.862, 3.6], 0.24);

  // Wooden A-frame Park Swing Set (Station 22 overhead at [-2.4, 2.28, 4.55])
  kit.rbox(root, "#754b28", [-2.4, 2.24, 4.55], [1.45, 0.08, 0.36], 0.02); // top beam y=2.28
  for (const sx of [-3.05, -1.75]) {
    kit.cyl(root, "#6e472b", [sx, 1.12, 4.25], 0.045, 0.055, 2.32, { rot: [0.22, 0, 0], seg: 8 });
    kit.cyl(root, "#6e472b", [sx, 1.12, 4.85], 0.045, 0.055, 2.32, { rot: [-0.22, 0, 0], seg: 8 });
  }
  // Hanging swing ropes & wooden seat
  for (const rx of [-2.6, -2.2]) {
    kit.cyl(root, "#c9b38c", [rx, 1.38, 4.55], 0.012, 0.012, 1.65, { seg: 6 });
  }
  kit.rbox(root, "#9c6d42", [-2.4, 0.56, 4.55], [0.54, 0.05, 0.24], 0.015);

  // Carved natural Oak Tree Stump seat (Station 23 table at [-0.5, 0.45, 0.95])
  kit.cyl(root, "#6e4b30", [-0.5, 0.22, 0.95], 0.36, 0.44, 0.44, { seg: 14 });
  kit.cyl(root, "#d4b483", [-0.5, 0.44, 0.95], 0.33, 0.33, 0.02, { seg: 14 }); // top y=0.45

  // Flowering shrubs & varied perimeter shade trees (no foreground occlusion!)
  buildShrub(kit, root, -1.4, -0.3, "#f7c948");
  buildShrub(kit, root, 1.8, 0.6, "#f48fb1");
  buildShrub(kit, root, 4.9, 3.8, "#e84a7f");
  buildShrub(kit, root, -3.5, 4.8, "#b59be0");
  buildTree(kit, root, -6.5, -4.6, 1.15, "#4c8a44", "#63a355");
  buildTree(kit, root, 6.4, -4.5, 1.1, "#57964d", "#74b566");
  buildTree(kit, root, 7.6, 5.2, 1.0, "#478240", "#5fa354");
  buildTree(kit, root, -6.6, 4.6, 1.05, "#e88da6", "#f5b0c4"); // flowering cherry tree!
  buildTree(kit, root, 0.2, -6.4, 1.05, "#447a3b", "#5c994c");

  // Warm garden PointLights (no shadows)
  const lampLight = new THREE.PointLight("#ffe39e", 1.0, 7.0);
  lampLight.position.set(4.95, 2.8, -2.5);
  root.add(lampLight);

  const gazeboLight = new THREE.PointLight("#fff0c4", 0.9, 6.5);
  gazeboLight.position.set(0.8, 2.3, 3.1);
  root.add(gazeboLight);

  return root;
}
