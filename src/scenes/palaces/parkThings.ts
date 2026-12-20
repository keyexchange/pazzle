/**
 * Park Garden — 24 distinct characters and objects.
 * Author: Prof Ash (ash@keyexchange.org)
 */
import * as THREE from "three";
import type { ModelKit } from "../models.ts";
import type { ThingSpec } from "../palaceTypes.ts";
import { onRing, tiltToward } from "../geom.ts";

function buildGardener(kit: ModelKit): THREE.Object3D {
  const g = new THREE.Group();
  const rig = kit.person(g, {
    skin: "#e8ba96",
    hair: "#5e412c",
    hairStyle: "short",
    top: "#3d7a47",
    bottom: "#385678",
    apron: "#385678",
    hat: "sunhat",
    hatColor: "#d9bd78",
    pose: "forward",
    build: "round",
  });
  // Hand trowel in right hand
  kit.cyl(rig.rightHand, "#8c5c34", [0, 0, 0.04], 0.016, 0.018, 0.1, { rot: [Math.PI / 2, 0, 0], seg: 8 });
  kit.cone(rig.rightHand, "#9ba6b0", [0, 0, 0.14], 0.042, 0.12, { rot: [Math.PI / 2, 0, 0], seg: 6 });
  return g;
}

function buildJogger(kit: ModelKit): THREE.Object3D {
  const g = new THREE.Group();
  const rig = kit.person(g, {
    skin: "#c68b63",
    hair: "#241d1a",
    hairStyle: "ponytail",
    top: "#e85d35",
    bottom: "#253447",
    shoes: "#f2f4f7",
    pose: "wave",
  });
  // White athletic headband
  kit.torus(rig.root, "#f5f5f0", [0, 0.78, 0], 0.116, 0.016, { rot: [Math.PI / 2, 0, 0], shadow: false });
  return g;
}

function buildParkRanger(kit: ModelKit): THREE.Object3D {
  const g = new THREE.Group();
  const rig = kit.person(g, {
    skin: "#f0c6a2",
    hair: "#4f3a29",
    hairStyle: "short",
    top: "#8f7b52",
    bottom: "#4f5438",
    shoes: "#3b2c20",
    hat: "ranger",
    hatColor: "#75603d",
    glasses: true,
    pose: "hips",
  });
  // Gold ranger badge on chest
  kit.sphere(rig.root, "#f2c94c", [-0.055, 0.51, 0.1], 0.02, { seg: 8, shadow: false });
  return g;
}

function buildChildWithKite(kit: ModelKit): THREE.Object3D {
  const g = new THREE.Group();
  const rig = kit.person(g, {
    skin: "#f2c9a5",
    hair: "#7a4424",
    hairStyle: "curly",
    top: "#f2c429",
    bottom: "#3c5f8c",
    shoes: "#cc2936",
    build: "child",
    pose: "up",
  });
  // Diamond kite held aloft in right hand
  const kite = kit.group(rig.rightHand, [0.06, 0.08, 0.02], [0, 0, -0.25]);
  kit.extrude(kite, "#e63946", [0, 0.14, 0], [[0, 0.16], [0.12, 0], [0, -0.16], [-0.12, 0]], 0.02, { bevel: 0.005 });
  kit.box(kite, "#f5f5f0", [0, 0.14, 0.014], [0.22, 0.016, 0.01], { shadow: false });
  kit.box(kite, "#f5f5f0", [0, 0.14, 0.014], [0.016, 0.3, 0.01], { shadow: false });
  return g;
}

function buildViolinist(kit: ModelKit): THREE.Object3D {
  const g = new THREE.Group();
  const rig = kit.person(g, {
    skin: "#f0c4a2",
    hair: "#2e2420",
    hairStyle: "bun",
    top: "#6b3575",
    bottom: "#2a2833",
    dress: true,
    pose: "forward",
  });
  // Violin tucked near shoulder + bow
  const v = kit.group(rig.root, [-0.08, 0.57, 0.13], [0.15, 0.3, 0.45]);
  kit.cyl(v, "#a65628", [0, -0.04, 0], 0.065, 0.065, 0.032, { rot: [Math.PI / 2, 0, 0], seg: 14 });
  kit.cyl(v, "#a65628", [0, 0.04, 0], 0.052, 0.052, 0.032, { rot: [Math.PI / 2, 0, 0], seg: 14 });
  kit.box(v, "#3b2314", [0, 0.16, 0], [0.022, 0.18, 0.018]);
  kit.cyl(rig.rightHand, "#d9b37c", [0, 0, 0.06], 0.007, 0.007, 0.32, { rot: [0, 0, 1.3], seg: 6 });
  return g;
}

function buildMallardDuck(kit: ModelKit): THREE.Object3D {
  const g = new THREE.Group();
  const b = kit.bird(g, {
    body: "#7a6a58",
    wing: "#52463a",
    beak: "#f2c12e",
    legs: "#e87e24",
    flatBeak: true,
    size: 1.2,
  });
  // Emerald green drake head overlay + white neck ring
  kit.sphere(b, "#1d7868", [0, 0.36, 0.08], 0.089, { seg: 14 });
  kit.torus(b, "#f5f4ee", [0, 0.28, 0.05], 0.064, 0.015, { rot: [Math.PI / 2, 0, 0], shadow: false });
  return g;
}

function buildRedSquirrel(kit: ModelKit): THREE.Object3D {
  const g = new THREE.Group();
  const q = kit.quadruped(g, {
    body: "#b85028",
    belly: "#f2dec4",
    ears: "pointy",
    tail: "bushy",
    snout: 0.25,
    sitting: true,
    size: 1.15,
  });
  // Little acorn held between front paws
  kit.sphere(q, "#8c5c34", [0, 0.19, 0.17], 0.042, { seg: 10 });
  kit.dome(q, "#54341c", [0, 0.22, 0.17], 0.044);
  return g;
}

function buildWhiteSwan(kit: ModelKit): THREE.Object3D {
  const g = new THREE.Group();
  // Water-lily base disc
  kit.cyl(g, "#4c9658", [0, 0.02, 0], 0.24, 0.24, 0.04, { seg: 18 });
  // Plump white body & folded wings
  kit.sphere(g, "#f5f4ee", [0, 0.18, -0.02], 0.17, { scale: [1, 0.85, 1.45] });
  for (const s of [-1, 1]) {
    kit.sphere(g, "#e8e6dc", [s * 0.14, 0.23, -0.04], 0.11, { scale: [0.45, 0.9, 1.4], rot: [0.15, 0, -s * 0.2] });
  }
  // Graceful S-curved neck + head + orange bill
  kit.tube(g, "#f5f4ee", [[0, 0.24, 0.15], [0, 0.42, 0.22], [0, 0.56, 0.14], [0, 0.62, 0.2]], 0.042);
  kit.sphere(g, "#f5f4ee", [0, 0.62, 0.22], 0.064, { seg: 14 });
  kit.eyes(g, [0, 0.64, 0.27], 0.028, 0.012);
  kit.cone(g, "#eb7a23", [0, 0.6, 0.31], 0.028, 0.08, { rot: [Math.PI / 2, 0, 0], seg: 8 });
  return g;
}

function buildWateringCan(kit: ModelKit): THREE.Object3D {
  const g = new THREE.Group();
  kit.cyl(g, "#4a9fd4", [0, 0.2, 0], 0.15, 0.17, 0.38, { seg: 18, mat: { metal: 0.35, rough: 0.35 } });
  kit.cyl(g, "#347aa6", [0, 0.39, -0.03], 0.13, 0.13, 0.03, { seg: 16 });
  // Long spout + brass rose head
  kit.cyl(g, "#4a9fd4", [0, 0.26, 0.24], 0.022, 0.04, 0.34, { rot: [0.95, 0, 0], seg: 10 });
  kit.cyl(g, "#d9ad43", [0, 0.37, 0.37], 0.068, 0.035, 0.055, { rot: [0.95, 0, 0], seg: 14 });
  // Curved top & rear handle
  kit.tube(g, "#347aa6", [[0, 0.38, 0.08], [0, 0.52, -0.05], [0, 0.42, -0.24], [0, 0.14, -0.18]], 0.022);
  return g;
}

function buildWheelbarrow(kit: ModelKit): THREE.Object3D {
  const g = new THREE.Group();
  // Front rubber wheel
  kit.torus(g, "#26282e", [0, 0.13, 0.28], 0.11, 0.03, { rot: [0, Math.PI / 2, 0] });
  kit.cyl(g, "#d9ad43", [0, 0.13, 0.28], 0.05, 0.05, 0.05, { rot: [0, 0, Math.PI / 2], seg: 12 });
  // Red metal tray
  kit.rbox(g, "#cc2936", [0, 0.32, 0.04], [0.36, 0.22, 0.44], 0.03);
  // Potting soil mound inside tray
  kit.dome(g, "#5e4128", [0, 0.41, 0.04], 0.16, { scale: [1, 0.55, 1.15] });
  // Wooden handles & support legs
  for (const s of [-1, 1]) {
    kit.cyl(g, "#8c5c34", [s * 0.16, 0.28, -0.16], 0.02, 0.02, 0.52, { rot: [Math.PI / 2, 0, 0], seg: 8 });
    kit.box(g, "#363a42", [s * 0.15, 0.12, -0.12], [0.03, 0.24, 0.03]);
  }
  return g;
}

function buildPicnicBasket(kit: ModelKit): THREE.Object3D {
  const g = new THREE.Group();
  kit.rbox(g, "#c48e4c", [0, 0.18, 0], [0.48, 0.32, 0.34], 0.035);
  // Red-and-white cloth peeking under lid
  kit.rbox(g, "#e63946", [0, 0.34, 0], [0.51, 0.04, 0.37], 0.015);
  kit.rbox(g, "#d6a463", [0, 0.39, 0], [0.49, 0.06, 0.35], 0.02);
  // Twin arched wicker handles
  for (const sz of [-0.08, 0.08]) {
    kit.torus(g, "#94642e", [0, 0.41, sz], 0.14, 0.02, { arc: Math.PI });
  }
  return g;
}

function buildGardenGnome(kit: ModelKit): THREE.Object3D {
  const g = new THREE.Group();
  // Boots & stout coat
  for (const s of [-1, 1]) {
    kit.rbox(g, "#2b2622", [s * 0.08, 0.04, 0.04], [0.1, 0.08, 0.16], 0.025);
  }
  kit.cyl(g, "#2653a8", [0, 0.22, 0], 0.14, 0.18, 0.3, { seg: 16 });
  kit.box(g, "#2b2622", [0, 0.2, 0.01], [0.33, 0.045, 0.3], { shadow: false });
  // Head, rosy nose & full white beard
  kit.sphere(g, "#f2c9a5", [0, 0.44, 0], 0.12, { seg: 16 });
  kit.sphere(g, "#f5f4ee", [0, 0.34, 0.07], 0.12, { scale: [1, 1.15, 0.75] });
  kit.sphere(g, "#e88b7d", [0, 0.44, 0.125], 0.034, { seg: 10 });
  kit.eyes(g, [0, 0.47, 0.1], 0.04, 0.015);
  // Tall pointed cobalt hat
  kit.cone(g, "#2653a8", [0, 0.69, -0.01], 0.14, 0.36, { seg: 16, rot: [-0.08, 0, 0.1] });
  g.scale.set(1.06, 0.9, 1.06);
  return g;
}

function buildBirdhouse(kit: ModelKit): THREE.Object3D {
  const g = new THREE.Group();
  // Stand base & timber post
  kit.cyl(g, "#754b28", [0, 0.03, 0], 0.16, 0.18, 0.06, { seg: 14 });
  kit.cyl(g, "#8c5c34", [0, 0.19, 0], 0.035, 0.04, 0.28, { seg: 10 });
  // Mint-green cottage body
  kit.rbox(g, "#62c29d", [0, 0.46, 0], [0.28, 0.3, 0.26], 0.02);
  // Pitched dark-wood roof
  kit.extrude(g, "#5c3b24", [0, 0.62, 0], [[-0.2, 0], [0.2, 0], [0, 0.17]], 0.32, { bevel: 0.01 });
  // Round entrance hole & little perch peg
  kit.cyl(g, "#1d1a22", [0, 0.49, 0.132], 0.046, 0.046, 0.015, { rot: [Math.PI / 2, 0, 0], seg: 14, shadow: false });
  kit.cyl(g, "#d9b37c", [0, 0.41, 0.165], 0.012, 0.012, 0.08, { rot: [Math.PI / 2, 0, 0], seg: 8 });
  return g;
}

function buildRoseBushPot(kit: ModelKit): THREE.Object3D {
  const g = new THREE.Group();
  kit.cyl(g, "#b85a38", [0, 0.14, 0], 0.19, 0.13, 0.28, { seg: 16 });
  kit.torus(g, "#c86944", [0, 0.27, 0], 0.19, 0.022, { rot: [Math.PI / 2, 0, 0] });
  // Foliage bush
  kit.sphere(g, "#3a7a42", [0, 0.42, 0], 0.22, { seg: 14 });
  kit.sphere(g, "#4a8f52", [0.1, 0.48, 0.06], 0.14, { seg: 12 });
  // Bright pink roses
  for (const [x, y, z] of [
    [0, 0.61, 0.02],
    [-0.14, 0.48, 0.13],
    [0.14, 0.52, 0.12],
    [-0.11, 0.52, -0.12],
    [0.12, 0.45, -0.12],
    [0, 0.44, 0.19],
  ] as const) {
    kit.sphere(g, "#e85d99", [x, y, z], 0.056, { seg: 10 });
  }
  return g;
}

function buildKiteReel(kit: ModelKit): THREE.Object3D {
  const g = new THREE.Group();
  // Spool stand + orchid-purple flanges + wound cream twine
  kit.rbox(g, "#6e472b", [0, 0.04, 0], [0.36, 0.08, 0.22], 0.02);
  kit.cyl(g, "#9552cc", [0, 0.28, -0.09], 0.22, 0.22, 0.04, { rot: [Math.PI / 2, 0, 0], seg: 20 });
  kit.cyl(g, "#9552cc", [0, 0.28, 0.09], 0.22, 0.22, 0.04, { rot: [Math.PI / 2, 0, 0], seg: 20 });
  kit.cyl(g, "#f2e8cf", [0, 0.28, 0], 0.15, 0.15, 0.16, { rot: [Math.PI / 2, 0, 0], seg: 18 });
  kit.cyl(g, "#d9ad43", [0.14, 0.36, 0.15], 0.02, 0.02, 0.12, { rot: [Math.PI / 2, 0, 0], seg: 8 });
  return g;
}

function buildParkLantern(kit: ModelKit): THREE.Object3D {
  const g = new THREE.Group();
  kit.cyl(g, "#2d3138", [0, 0.06, 0], 0.14, 0.18, 0.12, { seg: 8 });
  kit.cyl(g, "#2d3138", [0, 0.26, 0], 0.05, 0.07, 0.32, { seg: 8 });
  kit.cyl(g, "#ffdf85", [0, 0.54, 0], 0.14, 0.1, 0.26, {
    seg: 6,
    mat: { emissive: "#ffc947", emissiveIntensity: 0.75, rough: 0.2 },
  });
  kit.cone(g, "#2d3138", [0, 0.75, 0], 0.18, 0.16, { seg: 6 });
  kit.sphere(g, "#2d3138", [0, 0.85, 0], 0.032, { seg: 10 });
  g.scale.setScalar(1.04);
  return g;
}

function buildBeehive(kit: ModelKit): THREE.Object3D {
  const g = new THREE.Group();
  // Stacked Langstroth honey boxes on low wooden legs
  for (const sx of [-0.14, 0.14]) {
    for (const sz of [-0.14, 0.14]) {
      kit.box(g, "#754b28", [sx, 0.05, sz], [0.05, 0.1, 0.05]);
    }
  }
  kit.rbox(g, "#e5c98b", [0, 0.19, 0], [0.38, 0.18, 0.38], 0.02);
  kit.rbox(g, "#f0d9a3", [0, 0.37, 0], [0.38, 0.18, 0.38], 0.02);
  kit.rbox(g, "#d6b56d", [0, 0.51, 0], [0.43, 0.08, 0.43], 0.02);
  // Entrance slot & tiny golden bee hovering in front
  kit.box(g, "#2b2622", [0, 0.13, 0.192], [0.14, 0.03, 0.015], { shadow: false });
  kit.sphere(g, "#f5c429", [0.12, 0.45, 0.25], 0.032, { seg: 10 });
  return g;
}

function buildLawnMower(kit: ModelKit): THREE.Object3D {
  const g = new THREE.Group();
  // Lime-green body deck
  kit.rbox(g, "#78b833", [0, 0.15, 0.05], [0.38, 0.12, 0.36], 0.025);
  kit.cyl(g, "#2f353b", [0, 0.24, 0.08], 0.09, 0.1, 0.1, { seg: 14 });
  // Four wheels
  for (const sx of [-0.21, 0.21]) {
    for (const sz of [-0.08, 0.18]) {
      kit.cyl(g, "#26282e", [sx, 0.08, sz], 0.08, 0.08, 0.04, { rot: [0, 0, Math.PI / 2], seg: 12 });
    }
  }
  // Angled push handle
  for (const s of [-1, 1]) {
    kit.cyl(g, "#cfd8e3", [s * 0.14, 0.42, -0.18], 0.016, 0.016, 0.56, { rot: [-0.45, 0, 0], seg: 8 });
  }
  kit.cyl(g, "#26282e", [0, 0.65, -0.3], 0.022, 0.022, 0.32, { rot: [0, 0, Math.PI / 2], seg: 8 });
  return g;
}

function buildSunUmbrella(kit: ModelKit): THREE.Object3D {
  const g = new THREE.Group();
  kit.cyl(g, "#cfd8e3", [0, 0.04, 0], 0.15, 0.17, 0.08, { seg: 16 });
  kit.cyl(g, "#8c5c34", [0, 0.41, 0], 0.022, 0.022, 0.74, { seg: 10 });
  kit.dome(g, "#23b5b5", [0, 0.56, 0], 0.36, { scale: [1, 0.65, 1] });
  kit.torus(g, "#f5f4ee", [0, 0.56, 0], 0.355, 0.016, { rot: [Math.PI / 2, 0, 0], shadow: false });
  kit.sphere(g, "#f5f4ee", [0, 0.81, 0], 0.03, { seg: 10 });
  return g;
}

function buildBandDrum(kit: ModelKit): THREE.Object3D {
  const g = new THREE.Group();
  // Brass snare drum on short stand
  kit.cyl(g, "#363a42", [0, 0.1, 0], 0.03, 0.16, 0.2, { seg: 10 });
  kit.cyl(g, "#a6264d", [0, 0.34, 0], 0.24, 0.24, 0.28, { seg: 20 });
  kit.cyl(g, "#f5f0e1", [0, 0.485, 0], 0.23, 0.23, 0.02, { seg: 20 });
  for (const dy of [0.21, 0.47]) {
    kit.torus(g, "#d9ad43", [0, dy, 0], 0.245, 0.018, { rot: [Math.PI / 2, 0, 0] });
  }
  // Crossed drumsticks on top
  kit.cyl(g, "#d9b37c", [0, 0.52, 0], 0.014, 0.01, 0.36, { rot: [Math.PI / 2, 0, 0.5], seg: 8 });
  kit.cyl(g, "#d9b37c", [0, 0.54, 0], 0.014, 0.01, 0.36, { rot: [Math.PI / 2, 0, -0.5], seg: 8 });
  return g;
}

function buildCameraTripod(kit: ModelKit): THREE.Object3D {
  const g = new THREE.Group();
  // Three splayed metal legs
  for (let i = 0; i < 3; i += 1) {
    const a = (i / 3) * Math.PI * 2 + 0.5;
    kit.cyl(g, "#4f5963", onRing(0.12, a, 0.22, 0, 0), 0.016, 0.014, 0.48, {
      rot: tiltToward(a, 0.45),
      seg: 8,
    });
  }
  // Vintage silver-and-slate camera body & lens
  kit.rbox(g, "#6d7a89", [0, 0.52, 0], [0.28, 0.18, 0.14], 0.025);
  kit.rbox(g, "#cfd8e3", [0, 0.62, 0], [0.14, 0.06, 0.1], 0.015);
  kit.cyl(g, "#26282e", [0, 0.52, 0.1], 0.072, 0.078, 0.1, { rot: [Math.PI / 2, 0, 0], seg: 16 });
  kit.cyl(g, "#59a9c2", [0, 0.52, 0.152], 0.052, 0.052, 0.012, {
    rot: [Math.PI / 2, 0, 0],
    seg: 16,
    mat: { rough: 0.1, metal: 0.4 },
  });
  return g;
}

function buildThermosFlask(kit: ModelKit): THREE.Object3D {
  const g = new THREE.Group();
  kit.cyl(g, "#e88b25", [0, 0.24, 0], 0.115, 0.115, 0.46, { seg: 18, mat: { rough: 0.3 } });
  kit.cyl(g, "#f5f0e1", [0, 0.26, 0], 0.118, 0.118, 0.08, { seg: 18, shadow: false });
  kit.cyl(g, "#c96d18", [0, 0.5, 0], 0.085, 0.115, 0.08, { seg: 18 });
  // Screw-on steel cup lid + side handle
  kit.cyl(g, "#d6dde3", [0, 0.6, 0], 0.095, 0.09, 0.14, { seg: 18, mat: { metal: 0.6, rough: 0.25 } });
  kit.tube(g, "#2e3338", [[0.11, 0.4, 0], [0.19, 0.36, 0], [0.19, 0.16, 0], [0.11, 0.13, 0]], 0.018);
  return g;
}

function buildStoneSundial(kit: ModelKit): THREE.Object3D {
  const g = new THREE.Group();
  kit.cyl(g, "#cbbba0", [0, 0.05, 0], 0.2, 0.24, 0.1, { seg: 8 });
  kit.cyl(g, "#dfd3be", [0, 0.28, 0], 0.11, 0.14, 0.38, { seg: 8 });
  kit.cyl(g, "#cbbba0", [0, 0.5, 0], 0.24, 0.18, 0.07, { seg: 16 });
  // Bronze dial plate & triangular gnomon
  kit.cyl(g, "#b88a28", [0, 0.545, 0], 0.18, 0.18, 0.02, { seg: 18, mat: { metal: 0.55, rough: 0.3 } });
  kit.extrude(g, "#b88a28", [0, 0.55, 0], [[0, 0], [0.14, 0], [0.02, 0.16]], 0.018, {
    rot: [0, Math.PI / 2, 0],
    bevel: 0.004,
  });
  return g;
}

function buildButterflyNet(kit: ModelKit): THREE.Object3D {
  const g = new THREE.Group();
  // Round base & angled wooden pole
  kit.cyl(g, "#754b28", [0, 0.03, 0], 0.12, 0.14, 0.06, { seg: 14 });
  kit.cyl(g, "#9c6d42", [0, 0.26, 0], 0.022, 0.025, 0.44, { seg: 10 });
  // Wire hoop & soft lavender mesh cone
  kit.torus(g, "#d9ad43", [0, 0.64, 0], 0.18, 0.015);
  kit.cone(g, "#b59be0", [0, 0.64, -0.15], 0.175, 0.3, {
    rot: [-Math.PI / 2, 0, 0],
    seg: 16,
    mat: { rough: 0.85 },
  });
  return g;
}

export const PARK_THINGS: readonly ThingSpec[] = [
  { index: 0, name: "Gardener", kind: "character", color: "#3d7a47", build: buildGardener },
  { index: 1, name: "Jogger", kind: "character", color: "#e85d35", build: buildJogger },
  { index: 2, name: "Park ranger", kind: "character", color: "#8f7b52", build: buildParkRanger },
  { index: 3, name: "Child with kite", kind: "character", color: "#f2c429", build: buildChildWithKite },
  { index: 4, name: "Violinist", kind: "character", color: "#6b3575", build: buildViolinist },
  { index: 5, name: "Mallard duck", kind: "character", color: "#1d7868", build: buildMallardDuck },
  { index: 6, name: "Red squirrel", kind: "character", color: "#b85028", build: buildRedSquirrel },
  { index: 7, name: "White swan", kind: "character", color: "#f5f4ee", build: buildWhiteSwan },
  { index: 8, name: "Watering can", kind: "object", color: "#4a9fd4", build: buildWateringCan },
  { index: 9, name: "Wheelbarrow", kind: "object", color: "#cc2936", build: buildWheelbarrow },
  { index: 10, name: "Picnic basket", kind: "object", color: "#c48e4c", build: buildPicnicBasket },
  { index: 11, name: "Garden gnome", kind: "object", color: "#2653a8", build: buildGardenGnome },
  { index: 12, name: "Birdhouse", kind: "object", color: "#62c29d", build: buildBirdhouse },
  { index: 13, name: "Rose bush pot", kind: "object", color: "#e85d99", build: buildRoseBushPot },
  { index: 14, name: "Kite reel", kind: "object", color: "#9552cc", build: buildKiteReel },
  { index: 15, name: "Park lantern", kind: "object", color: "#2d3138", build: buildParkLantern },
  { index: 16, name: "Beehive", kind: "object", color: "#e5c98b", build: buildBeehive },
  { index: 17, name: "Lawn mower", kind: "object", color: "#78b833", build: buildLawnMower },
  { index: 18, name: "Sun umbrella", kind: "object", color: "#23b5b5", build: buildSunUmbrella },
  { index: 19, name: "Band drum", kind: "object", color: "#a6264d", build: buildBandDrum },
  { index: 20, name: "Camera tripod", kind: "object", color: "#6d7a89", build: buildCameraTripod },
  { index: 21, name: "Thermos flask", kind: "object", color: "#e88b25", build: buildThermosFlask },
  { index: 22, name: "Stone sundial", kind: "object", color: "#cbbba0", build: buildStoneSundial },
  { index: 23, name: "Butterfly net", kind: "object", color: "#b59be0", build: buildButterflyNet },
];
