/**
 * Market Street — 24 distinct characters and objects.
 * Author: Prof Ash (ash@keyexchange.org)
 */
import * as THREE from "three";
import type { ModelKit } from "../models.ts";
import type { ThingSpec } from "../palaceTypes.ts";
import { onRing } from "../geom.ts";

function buildBaker(kit: ModelKit): THREE.Object3D {
  const g = new THREE.Group();
  const rig = kit.person(g, {
    skin: "#f2c9a5",
    hair: "#5a3a22",
    hairStyle: "short",
    top: "#f6f2e8",
    bottom: "#4a4e5a",
    shoes: "#2b2622",
    apron: "#ffffff",
    hat: "chef",
    hatColor: "#fdfcf8",
    pose: "forward",
    build: "round",
  });
  // Baguette held in right hand
  kit.capsule(rig.rightHand, "#d49442", [0, -0.02, 0.08], 0.036, 0.24, { rot: [0.3, 0, 0.5] });
  kit.box(rig.rightHand, "#a66824", [0, -0.01, 0.12], [0.05, 0.012, 0.02], { rot: [0.3, 0, 0.5], shadow: false });
  rig.root.scale.setScalar(0.9);
  return g;
}

function buildFishmonger(kit: ModelKit): THREE.Object3D {
  const g = new THREE.Group();
  const rig = kit.person(g, {
    skin: "#e3b38c",
    hair: "#3c322c",
    hairStyle: "short",
    top: "#dce6f2",
    bottom: "#23395d",
    shoes: "#1d2229",
    apron: "#1f4e8c",
    hat: "cap",
    hatColor: "#1f4e8c",
    beard: "#4b3e35",
    pose: "forward",
  });
  // Silver market fish held horizontally
  kit.sphere(rig.rightHand, "#9eb7cc", [0, 0, 0.08], 0.055, { scale: [0.55, 0.75, 2.2] });
  kit.cone(rig.rightHand, "#7c9ab5", [0, 0, -0.05], 0.045, 0.08, { rot: [Math.PI / 2, 0, 0], seg: 6 });
  return g;
}

function buildFlorist(kit: ModelKit): THREE.Object3D {
  const g = new THREE.Group();
  const rig = kit.person(g, {
    skin: "#f0c2a0",
    hair: "#7a4424",
    hairStyle: "bun",
    top: "#f4ede1",
    bottom: "#3c6e4b",
    dress: true,
    apron: "#4a8b5c",
    hat: "sunhat",
    hatColor: "#e6ca8a",
    pose: "forward",
  });
  // Flower bouquet in left hand
  kit.cone(rig.leftHand, "#d9c29c", [0, 0.02, 0.06], 0.065, 0.14, { rot: [Math.PI, 0, 0], seg: 10 });
  kit.sphere(rig.leftHand, "#e84a7f", [-0.03, 0.1, 0.06], 0.036, { seg: 10 });
  kit.sphere(rig.leftHand, "#f7c948", [0.03, 0.11, 0.05], 0.034, { seg: 10 });
  kit.sphere(rig.leftHand, "#a663cc", [0, 0.12, 0.09], 0.032, { seg: 10 });
  return g;
}

function buildBusker(kit: ModelKit): THREE.Object3D {
  const g = new THREE.Group();
  const rig = kit.person(g, {
    skin: "#c68b63",
    hair: "#241d1a",
    hairStyle: "curly",
    top: "#9e2a3b",
    bottom: "#35333a",
    hat: "beret",
    hatColor: "#9e2a3b",
    pose: "hips",
  });
  // Acoustic guitar slung across front
  const gtr = kit.group(rig.root, [0.02, 0.42, 0.13], [0, 0, -0.45]);
  kit.cyl(gtr, "#c97d3c", [0, -0.06, 0], 0.1, 0.1, 0.045, { rot: [Math.PI / 2, 0, 0], seg: 16 });
  kit.cyl(gtr, "#c97d3c", [0, 0.05, 0], 0.075, 0.075, 0.045, { rot: [Math.PI / 2, 0, 0], seg: 16 });
  kit.disc(gtr, "#2a1a12", [0, 0.01, 0.024], 0.03, { rot: [Math.PI / 2, 0, 0] });
  kit.box(gtr, "#5e361c", [0, 0.22, 0], [0.03, 0.26, 0.02]);
  return g;
}

function buildShopper(kit: ModelKit): THREE.Object3D {
  const g = new THREE.Group();
  const rig = kit.person(g, {
    skin: "#e8ba96",
    hair: "#3b2820",
    hairStyle: "long",
    top: "#1c8b94",
    bottom: "#2f3d4c",
    glasses: true,
    pose: "wave",
  });
  // Coral scarf + canvas tote bag
  kit.torus(rig.root, "#eb6b56", [0, 0.61, 0.01], 0.075, 0.022, { rot: [Math.PI / 2, 0, 0] });
  kit.rbox(rig.leftHand, "#e8dcc4", [0, -0.06, 0.02], [0.14, 0.16, 0.07], 0.02);
  kit.torus(rig.leftHand, "#b39972", [0, 0.03, 0.02], 0.04, 0.008, { arc: Math.PI });
  return g;
}

function buildPigeon(kit: ModelKit): THREE.Object3D {
  const g = new THREE.Group();
  const b = kit.bird(g, {
    body: "#7b8ea3",
    wing: "#5a6b7d",
    beak: "#3a3840",
    legs: "#c96a6b",
    size: 1.15,
  });
  // Iridescent green neck ring
  kit.torus(b, "#3d9970", [0, 0.3, 0.06], 0.062, 0.016, { rot: [Math.PI / 2, 0, 0], shadow: false });
  return g;
}

function buildMarketDog(kit: ModelKit): THREE.Object3D {
  const g = new THREE.Group();
  const q = kit.quadruped(g, {
    body: "#d9913b",
    belly: "#f5dfb8",
    ears: "floppy",
    tail: "curl",
    snout: 0.55,
    sitting: true,
    size: 1.15,
  });
  // Red collar with gold tag
  kit.torus(q, "#c92a2a", [0, 0.29, 0.02], 0.088, 0.016, { rot: [Math.PI / 2.2, 0, 0] });
  kit.sphere(q, "#f2c94c", [0, 0.26, 0.11], 0.02, { seg: 10, mat: { metal: 0.4, rough: 0.3 } });
  return g;
}

function buildTabbyCat(kit: ModelKit): THREE.Object3D {
  const g = new THREE.Group();
  kit.quadruped(g, {
    body: "#4b454c",
    belly: "#ded6cc",
    ears: "pointy",
    tail: "long",
    snout: 0.2,
    spots: "#28242a",
    sitting: false,
    size: 1.05,
    legs: 0.9,
  });
  return g;
}

function buildWatermelon(kit: ModelKit): THREE.Object3D {
  const g = new THREE.Group();
  // Whole melon on a short wooden display pad
  kit.cyl(g, "#8c6239", [0, 0.03, 0], 0.26, 0.28, 0.06, { seg: 16 });
  kit.sphere(g, "#246e38", [-0.04, 0.26, -0.02], 0.22, { scale: [1.18, 0.95, 0.95] });
  // Stripes
  for (let i = -2; i <= 2; i += 1) {
    kit.torus(g, "#4fb065", [-0.04, 0.26, -0.02], 0.215, 0.012, {
      rot: [0, i * 0.45, Math.PI / 2],
      scale: [0.96, 1.18, 0.96],
      shadow: false,
    });
  }
  // Pink cut wedge resting in front
  kit.extrude(g, "#e84855", [0.18, 0.14, 0.16], [[-0.14, 0], [0.14, 0], [0, 0.2]], 0.06, { rot: [0, -0.4, 0] });
  kit.box(g, "#246e38", [0.18, 0.11, 0.16], [0.3, 0.03, 0.075], { rot: [0, -0.4, 0] });
  return g;
}

function buildBreadLoaf(kit: ModelKit): THREE.Object3D {
  const g = new THREE.Group();
  // Wooden baker board with handle
  kit.rbox(g, "#9c6b3e", [0, 0.03, 0], [0.54, 0.06, 0.36], 0.02);
  kit.rbox(g, "#9c6b3e", [0.34, 0.03, 0], [0.16, 0.05, 0.1], 0.015);
  // Domed sourdough boule + tall braided loaf
  kit.dome(g, "#c98332", [-0.08, 0.06, 0], 0.21, { scale: [1.05, 1.45, 0.85] });
  kit.sphere(g, "#e6b468", [0.14, 0.24, 0.04], 0.13, { scale: [0.7, 1.35, 0.7] });
  // Crust slash marks
  for (const dz of [-0.05, 0.03, 0.1]) {
    kit.box(g, "#f2d8a7", [-0.08, 0.34, dz], [0.14, 0.018, 0.022], { rot: [0, 0.25, 0.12], shadow: false });
  }
  return g;
}

function buildCheeseWheel(kit: ModelKit): THREE.Object3D {
  const g = new THREE.Group();
  // Pedestal platter
  kit.cyl(g, "#7a5330", [0, 0.08, 0], 0.24, 0.18, 0.16, { seg: 18 });
  // Big Gouda wheel
  kit.cyl(g, "#c9382b", [0, 0.28, 0], 0.26, 0.26, 0.24, { seg: 24 });
  kit.cyl(g, "#f2c938", [0, 0.285, 0], 0.24, 0.24, 0.242, { seg: 24 });
  // Cut wedge perched on top
  kit.extrude(g, "#f7d959", [0.06, 0.42, 0.04], [[-0.12, 0], [0.12, 0], [0.02, 0.14]], 0.12, { rot: [0, 0.3, 0] });
  kit.sphere(g, "#d6a422", [0.08, 0.48, 0.11], 0.024, { seg: 8, shadow: false });
  return g;
}

function buildFlowerBucket(kit: ModelKit): THREE.Object3D {
  const g = new THREE.Group();
  // Galvanized pail
  kit.cyl(g, "#8f9aa6", [0, 0.2, 0], 0.17, 0.12, 0.38, { seg: 18, mat: { metal: 0.45, rough: 0.35 } });
  kit.torus(g, "#727d8a", [0, 0.39, 0], 0.17, 0.012, { rot: [Math.PI / 2, 0, 0] });
  // Stems & foliage
  kit.sphere(g, "#3d7a47", [0, 0.44, 0], 0.18, { scale: [1, 0.75, 1] });
  // Vivid magenta blooms
  const blooms: ReadonlyArray<readonly [number, number, number, string]> = [
    [0, 0.58, 0, "#d6387c"],
    [-0.11, 0.52, 0.08, "#e85d99"],
    [0.11, 0.54, 0.06, "#c42467"],
    [-0.08, 0.54, -0.09, "#f279a8"],
    [0.09, 0.52, -0.08, "#d6387c"],
    [0, 0.51, 0.13, "#f7c948"],
  ];
  for (const [x, y, z, col] of blooms) {
    kit.sphere(g, col, [x, y, z], 0.062, { seg: 12 });
  }
  return g;
}

function buildBrassScales(kit: ModelKit): THREE.Object3D {
  const g = new THREE.Group();
  // Stepped base & central column
  kit.cyl(g, "#9e7220", [0, 0.04, 0], 0.16, 0.2, 0.08, { seg: 18, mat: { metal: 0.6, rough: 0.3 } });
  kit.cyl(g, "#b88a28", [0, 0.34, 0], 0.025, 0.035, 0.56, { seg: 14, mat: { metal: 0.6, rough: 0.3 } });
  kit.sphere(g, "#d9ad43", [0, 0.64, 0], 0.042, { seg: 12, mat: { metal: 0.6, rough: 0.25 } });
  // Balance beam
  kit.rbox(g, "#b88a28", [0, 0.56, 0], [0.54, 0.032, 0.032], 0.01, { rot: [0, 0, 0.08], mat: { metal: 0.6, rough: 0.3 } });
  // Hanging pans
  for (const s of [-1, 1]) {
    const px = s * 0.24;
    const py = s === 1 ? 0.36 : 0.32;
    kit.cyl(g, "#8c6318", [px, py + 0.1, 0], 0.008, 0.008, 0.2, { seg: 6 });
    kit.cyl(g, "#d9ad43", [px, py, 0], 0.11, 0.07, 0.035, { seg: 16, mat: { metal: 0.6, rough: 0.28 } });
  }
  return g;
}

function buildMarketUmbrella(kit: ModelKit): THREE.Object3D {
  const g = new THREE.Group();
  // Stand base & wooden pole
  kit.cyl(g, "#444852", [0, 0.04, 0], 0.14, 0.16, 0.08, { seg: 16 });
  kit.cyl(g, "#7d5332", [0, 0.38, 0], 0.022, 0.022, 0.68, { seg: 10 });
  // Canopy dome with alternating red and cream panels
  kit.cone(g, "#d62828", [0, 0.62, 0], 0.36, 0.22, { seg: 8 });
  for (let i = 0; i < 4; i += 1) {
    const a = (i / 4) * Math.PI * 2;
    kit.box(g, "#f7f3e8", onRing(0.15, a, 0.61, 0, 0), [0.06, 0.22, 0.02], {
      rot: [0, -a, -0.95],
      shadow: false,
    });
  }
  kit.sphere(g, "#d9ad43", [0, 0.74, 0], 0.028, { seg: 10 });
  return g;
}

function buildBicycle(kit: ModelKit): THREE.Object3D {
  const g = new THREE.Group();
  // Two wheels
  for (const sz of [-0.24, 0.24]) {
    kit.torus(g, "#26282e", [0, 0.17, sz], 0.155, 0.022, { rot: [0, Math.PI / 2, 0] });
    kit.torus(g, "#cfd8e3", [0, 0.17, sz], 0.13, 0.008, { rot: [0, Math.PI / 2, 0], shadow: false });
    kit.cyl(g, "#8c96a3", [0, 0.17, sz], 0.02, 0.02, 0.06, { rot: [0, 0, Math.PI / 2], seg: 8 });
  }
  // Sky-blue diamond frame
  kit.tube(g, "#3da5d9", [[0, 0.17, -0.24], [0, 0.38, -0.06], [0, 0.4, 0.18], [0, 0.17, 0.24]], 0.018);
  kit.tube(g, "#3da5d9", [[0, 0.17, -0.24], [0, 0.2, 0], [0, 0.4, 0.18]], 0.018);
  kit.cyl(g, "#3da5d9", [0, 0.44, 0.18], 0.016, 0.016, 0.2, { seg: 8 });
  // Handlebars & brown leather seat
  kit.cyl(g, "#cfd8e3", [0, 0.53, 0.18], 0.014, 0.014, 0.32, { rot: [0, 0, Math.PI / 2], seg: 8 });
  kit.rbox(g, "#6b4226", [0, 0.44, -0.08], [0.09, 0.04, 0.15], 0.015);
  // Front wicker basket
  kit.rbox(g, "#c79458", [0, 0.43, 0.28], [0.16, 0.12, 0.11], 0.02);
  return g;
}

function buildShoppingBasket(kit: ModelKit): THREE.Object3D {
  const g = new THREE.Group();
  // Woven basket body
  kit.rbox(g, "#b07840", [0, 0.15, 0], [0.42, 0.26, 0.3], 0.035);
  kit.rbox(g, "#94612e", [0, 0.27, 0], [0.45, 0.04, 0.33], 0.015);
  // Arched handle
  kit.torus(g, "#8c5928", [0, 0.28, 0], 0.19, 0.022, { arc: Math.PI });
  // Peeking groceries: greens & bread
  kit.sphere(g, "#4f9a44", [-0.1, 0.31, 0.03], 0.085, { seg: 12 });
  kit.capsule(g, "#e0a458", [0.1, 0.34, -0.02], 0.04, 0.16, { rot: [0.2, 0, -0.45] });
  kit.sphere(g, "#e03e3e", [0.01, 0.3, 0.08], 0.052, { seg: 10 });
  return g;
}

function buildOliveOilJug(kit: ModelKit): THREE.Object3D {
  const g = new THREE.Group();
  kit.lathe(
    g,
    "#c85a32",
    [0, 0, 0],
    [
      [0.01, 0],
      [0.14, 0.01],
      [0.19, 0.16],
      [0.18, 0.32],
      [0.08, 0.46],
      [0.075, 0.56],
      [0.11, 0.61],
      [0.08, 0.62],
    ],
    { mat: { rough: 0.42 } },
  );
  // Decorative cream glaze band & curved handle
  kit.torus(g, "#f2e6cf", [0, 0.3, 0], 0.185, 0.015, { rot: [Math.PI / 2, 0, 0], shadow: false });
  kit.tube(g, "#b34b25", [[0.08, 0.54, 0], [0.22, 0.48, 0], [0.23, 0.34, 0], [0.17, 0.26, 0]], 0.022);
  kit.cyl(g, "#8f6239", [0, 0.63, 0], 0.055, 0.045, 0.07, { seg: 12 });
  return g;
}

function buildEspressoPot(kit: ModelKit): THREE.Object3D {
  const g = new THREE.Group();
  // Mint-enamel stovetop moka pot with brass knob
  kit.cyl(g, "#42b89e", [0, 0.12, 0], 0.12, 0.16, 0.24, { seg: 8, mat: { metal: 0.35, rough: 0.28 } });
  kit.cyl(g, "#42b89e", [0, 0.36, 0], 0.15, 0.11, 0.24, { seg: 8, mat: { metal: 0.35, rough: 0.28 } });
  kit.cone(g, "#42b89e", [0, 0.53, 0], 0.15, 0.1, { seg: 8, mat: { metal: 0.35, rough: 0.28 } });
  kit.sphere(g, "#e0b34a", [0, 0.6, 0], 0.032, { seg: 10 });
  // Spout & side handle
  kit.cone(g, "#42b89e", [0.15, 0.42, 0], 0.04, 0.12, { rot: [0, 0, -1.1], seg: 6 });
  kit.tube(g, "#1a1c20", [[-0.12, 0.46, 0], [-0.25, 0.42, 0], [-0.25, 0.24, 0], [-0.14, 0.22, 0]], 0.024);
  return g;
}

function buildOrangeCrate(kit: ModelKit): THREE.Object3D {
  const g = new THREE.Group();
  // Slatted timber crate
  kit.rbox(g, "#a67c52", [0, 0.16, 0], [0.46, 0.3, 0.34], 0.02);
  kit.box(g, "#7d5a38", [0, 0.16, 0.172], [0.44, 0.04, 0.015], { shadow: false });
  kit.box(g, "#7d5a38", [0, 0.16, -0.172], [0.44, 0.04, 0.015], { shadow: false });
  // Pyramid of bright oranges
  const pts: ReadonlyArray<readonly [number, number, number]> = [
    [-0.12, 0.35, -0.06],
    [0, 0.35, -0.06],
    [0.12, 0.35, -0.06],
    [-0.12, 0.35, 0.06],
    [0, 0.35, 0.06],
    [0.12, 0.35, 0.06],
    [-0.06, 0.44, 0],
    [0.06, 0.44, 0],
  ];
  for (const [x, y, z] of pts) {
    kit.sphere(g, "#f2741f", [x, y, z], 0.066, { seg: 12 });
  }
  return g;
}

function buildStreetLantern(kit: ModelKit): THREE.Object3D {
  const g = new THREE.Group();
  kit.cyl(g, "#2e3338", [0, 0.05, 0], 0.14, 0.17, 0.1, { seg: 6 });
  kit.cyl(g, "#f7e279", [0, 0.28, 0], 0.14, 0.11, 0.34, {
    seg: 6,
    mat: { emissive: "#ffd54f", emissiveIntensity: 0.75, rough: 0.2 },
  });
  // Corner iron bars
  for (let i = 0; i < 4; i += 1) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    kit.cyl(g, "#2e3338", onRing(0.13, a, 0.28, 0, 0), 0.012, 0.012, 0.36, { seg: 6 });
  }
  kit.cone(g, "#2e3338", [0, 0.54, 0], 0.2, 0.18, { seg: 6 });
  kit.torus(g, "#d9ad43", [0, 0.67, 0], 0.05, 0.014);
  return g;
}

function buildMarketClock(kit: ModelKit): THREE.Object3D {
  const g = new THREE.Group();
  // Tabletop brass-ringed station/market clock on feet
  for (const s of [-1, 1]) {
    kit.sphere(g, "#b88a28", [s * 0.14, 0.04, 0], 0.042, { seg: 10 });
  }
  kit.cyl(g, "#546e85", [0, 0.3, 0], 0.24, 0.24, 0.12, { rot: [Math.PI / 2, 0, 0], seg: 24 });
  kit.cyl(g, "#edf4fa", [0, 0.3, 0.008], 0.2, 0.2, 0.115, { rot: [Math.PI / 2, 0, 0], seg: 24 });
  // Clock hands
  kit.box(g, "#1d1a22", [0, 0.36, 0.072], [0.022, 0.14, 0.015], { shadow: false });
  kit.box(g, "#c92a2a", [0.06, 0.3, 0.075], [0.12, 0.018, 0.015], { shadow: false });
  // Top twin bells
  for (const s of [-1, 1]) {
    kit.dome(g, "#d9ad43", [s * 0.15, 0.5, 0], 0.075, { rot: [0, 0, -s * 0.45], mat: { metal: 0.5, rough: 0.3 } });
  }
  return g;
}

function buildGrapeCluster(kit: ModelKit): THREE.Object3D {
  const g = new THREE.Group();
  // Shallow dish
  kit.cyl(g, "#e8dfd1", [0, 0.03, 0], 0.24, 0.18, 0.06, { seg: 18 });
  // Stacked purple grapes
  const rows: ReadonlyArray<readonly [number, number, number]> = [
    [-0.1, 0.12, -0.06],
    [0.02, 0.12, -0.07],
    [0.12, 0.12, 0],
    [-0.08, 0.12, 0.07],
    [0.05, 0.12, 0.08],
    [-0.05, 0.22, -0.02],
    [0.06, 0.22, 0.02],
    [0, 0.22, 0.08],
    [0, 0.32, 0.01],
    [-0.04, 0.4, -0.01],
  ];
  for (const [x, y, z] of rows) {
    kit.sphere(g, "#6b3fa0", [x, y, z], 0.068, { seg: 12, mat: { rough: 0.35 } });
  }
  // Vine stem and green leaf
  kit.cyl(g, "#5e4128", [0, 0.48, 0], 0.015, 0.018, 0.12, { seg: 8 });
  kit.sphere(g, "#4c9141", [0.08, 0.46, 0.04], 0.075, { scale: [1.3, 0.25, 0.9], rot: [0.2, 0, -0.3] });
  return g;
}

function buildPastryBox(kit: ModelKit): THREE.Object3D {
  const g = new THREE.Group();
  kit.rbox(g, "#f497b6", [0, 0.17, 0], [0.42, 0.3, 0.34], 0.025);
  kit.rbox(g, "#fad0de", [0, 0.33, 0], [0.45, 0.07, 0.37], 0.02);
  // Satin ribbon cross & bow
  kit.box(g, "#c92a54", [0, 0.19, 0], [0.46, 0.35, 0.045], { shadow: false });
  kit.box(g, "#c92a54", [0, 0.19, 0], [0.045, 0.35, 0.38], { shadow: false });
  for (const s of [-1, 1]) {
    kit.torus(g, "#c92a54", [s * 0.06, 0.41, 0], 0.048, 0.016, { rot: [0.3, 0, -s * 0.35] });
  }
  kit.sphere(g, "#f2c94c", [0, 0.4, 0], 0.028, { seg: 10 });
  return g;
}

function buildMilkChurn(kit: ModelKit): THREE.Object3D {
  const g = new THREE.Group();
  kit.lathe(
    g,
    "#b8c2cc",
    [0, 0, 0],
    [
      [0.01, 0],
      [0.17, 0.01],
      [0.17, 0.44],
      [0.11, 0.56],
      [0.11, 0.68],
      [0.135, 0.72],
      [0.11, 0.74],
      [0.01, 0.75],
    ],
    { mat: { metal: 0.65, rough: 0.28 } },
  );
  // Side loop handles + lid ring + brass dairy badge
  for (const s of [-1, 1]) {
    kit.torus(g, "#8c96a3", [s * 0.15, 0.52, 0], 0.05, 0.014, { rot: [0, 0, Math.PI / 2] });
  }
  kit.torus(g, "#727d8a", [0, 0.77, 0], 0.04, 0.012);
  kit.cyl(g, "#d9ad43", [0, 0.28, 0.168], 0.06, 0.06, 0.012, { rot: [Math.PI / 2, 0, 0], seg: 14, shadow: false });
  return g;
}

export const MARKET_THINGS: readonly ThingSpec[] = [
  { index: 0, name: "Baker", kind: "character", color: "#f5efe0", build: buildBaker },
  { index: 1, name: "Fishmonger", kind: "character", color: "#1f4e8c", build: buildFishmonger },
  { index: 2, name: "Florist", kind: "character", color: "#4a8b5c", build: buildFlorist },
  { index: 3, name: "Busker", kind: "character", color: "#9e2a3b", build: buildBusker },
  { index: 4, name: "Shopper", kind: "character", color: "#1c8b94", build: buildShopper },
  { index: 5, name: "Pigeon", kind: "character", color: "#7b8ea3", build: buildPigeon },
  { index: 6, name: "Market dog", kind: "character", color: "#d9913b", build: buildMarketDog },
  { index: 7, name: "Tabby cat", kind: "character", color: "#4b454c", build: buildTabbyCat },
  { index: 8, name: "Watermelon", kind: "object", color: "#246e38", build: buildWatermelon },
  { index: 9, name: "Bread loaf", kind: "object", color: "#c98332", build: buildBreadLoaf },
  { index: 10, name: "Cheese wheel", kind: "object", color: "#f2c938", build: buildCheeseWheel },
  { index: 11, name: "Flower bucket", kind: "object", color: "#d6387c", build: buildFlowerBucket },
  { index: 12, name: "Brass scales", kind: "object", color: "#b88a28", build: buildBrassScales },
  { index: 13, name: "Market umbrella", kind: "object", color: "#d62828", build: buildMarketUmbrella },
  { index: 14, name: "Bicycle", kind: "object", color: "#3da5d9", build: buildBicycle },
  { index: 15, name: "Shopping basket", kind: "object", color: "#b07840", build: buildShoppingBasket },
  { index: 16, name: "Olive oil jug", kind: "object", color: "#c85a32", build: buildOliveOilJug },
  { index: 17, name: "Espresso pot", kind: "object", color: "#42b89e", build: buildEspressoPot },
  { index: 18, name: "Orange crate", kind: "object", color: "#f2741f", build: buildOrangeCrate },
  { index: 19, name: "Street lantern", kind: "object", color: "#f7e279", build: buildStreetLantern },
  { index: 20, name: "Market clock", kind: "object", color: "#dce8f2", build: buildMarketClock },
  { index: 21, name: "Grape cluster", kind: "object", color: "#6b3fa0", build: buildGrapeCluster },
  { index: 22, name: "Pastry box", kind: "object", color: "#f497b6", build: buildPastryBox },
  { index: 23, name: "Milk churn", kind: "object", color: "#b8c2cc", build: buildMilkChurn },
];
