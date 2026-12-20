// Author: Prof Ash (ash@keyexchange.org)
import * as THREE from "three";
import type { ModelKit } from "../models.ts";
import type { ThingSpec } from "../palaceTypes.ts";

/**
 * 24 handcrafted characters and kitchen objects for Palace 1 (Kitchen).
 * Every thing sits on y = 0, faces +Z, 0.45..0.92 tall, <= 0.85 wide,
 * with a distinct silhouette and main colour.
 */
export const KITCHEN_THINGS: readonly ThingSpec[] = [
  // ------------------------------------------------------------------ Characters (7)
  {
    index: 0,
    name: "Chef",
    kind: "character",
    color: "#f2f0e8",
    build(kit) {
      const g = new THREE.Group();
      const rig = kit.person(g, {
        skin: "#f0c7a5",
        hair: "#3c2b22",
        hairStyle: "short",
        top: "#f2f0e8",
        bottom: "#323740",
        apron: "#ffffff",
        hat: "chef",
        hatColor: "#ffffff",
        pose: "forward",
      });
      rig.root.scale.setScalar(0.88);
      // Red neckerchief
      kit.torus(rig.root, "#c9382e", [0, 0.61, 0], 0.068, 0.022, { rot: [Math.PI / 2, 0, 0] });
      // Wooden soup ladle in right hand
      kit.cyl(rig.rightHand, "#8f5f35", [0, 0.08, 0.04], 0.014, 0.014, 0.28, { seg: 8 });
      kit.dome(rig.rightHand, "#8f5f35", [0, 0.24, 0.04], 0.055, { rot: [Math.PI, 0, 0] });
      return g;
    },
  },
  {
    index: 1,
    name: "Baker",
    kind: "character",
    color: "#d49b6a",
    build(kit) {
      const g = new THREE.Group();
      const rig = kit.person(g, {
        skin: "#e8b692",
        hair: "#7a4e2e",
        hairStyle: "curly",
        top: "#4a739c",
        bottom: "#4a3f38",
        apron: "#d49b6a",
        hat: "beret",
        hatColor: "#f7f3ea",
        build: "round",
        pose: "forward",
      });
      // Warm crusty baguette held in left hand
      kit.capsule(rig.leftHand, "#cf8f46", [0, 0.05, 0.06], 0.042, 0.24, { rot: [0.2, 0.2, 1.1] });
      return g;
    },
  },
  {
    index: 2,
    name: "Grandma",
    kind: "character",
    color: "#8b5e9c",
    build(kit) {
      const g = new THREE.Group();
      const rig = kit.person(g, {
        skin: "#f2cab0",
        hair: "#d6d8de",
        hairStyle: "bun",
        top: "#8b5e9c",
        bottom: "#5e4a6b",
        dress: true,
        apron: "#f5e4d2",
        glasses: true,
        pose: "forward",
      });
      // Lattice apple pie held in both hands
      kit.cyl(rig.rightHand, "#c46c44", [-0.08, 0.02, 0.06], 0.11, 0.08, 0.05, { seg: 16 });
      kit.dome(rig.rightHand, "#d99b4a", [-0.08, 0.045, 0.06], 0.1, { scale: [1, 0.45, 1] });
      return g;
    },
  },
  {
    index: 3,
    name: "Ginger cat",
    kind: "character",
    color: "#e07b2a",
    build(kit) {
      const g = new THREE.Group();
      kit.quadruped(g, {
        body: "#e07b2a",
        belly: "#fbf2df",
        ears: "pointy",
        tail: "long",
        sitting: true,
        size: 1.15,
        snout: 0.25,
        nose: "#e88a92",
      });
      for (const s of [-1, 1]) {
        kit.cyl(g, "#3a2a20", [s * 0.11, 0.41, 0.14], 0.005, 0.005, 0.12, { rot: [0, 0, Math.PI / 2 + s * 0.15], seg: 6, shadow: false });
      }
      return g;
    },
  },
  {
    index: 4,
    name: "Kitchen mouse",
    kind: "character",
    color: "#8f9399",
    build(kit) {
      const g = new THREE.Group();
      kit.quadruped(g, {
        body: "#8f9399",
        belly: "#d4d7dc",
        ears: "round",
        tail: "curl",
        sitting: true,
        size: 0.95,
        snout: 0.55,
        nose: "#eb94a8",
      });
      // Pink inner ear discs
      for (const s of [-1, 1]) {
        kit.sphere(g, "#f2a5b8", [s * 0.07, 0.44, 0.04], 0.025, { scale: [1, 1, 0.3], shadow: false });
      }
      // Yellow cheese wedge held in paws
      kit.extrude(g, "#f5c438", [0, 0.18, 0.18], [[-0.08, -0.05], [0.08, -0.05], [0.02, 0.07]], 0.07);
      return g;
    },
  },
  {
    index: 5,
    name: "Grocery courier",
    kind: "character",
    color: "#2d7a4f",
    build(kit) {
      const g = new THREE.Group();
      const rig = kit.person(g, {
        skin: "#d9a27e",
        hair: "#241d1a",
        hairStyle: "short",
        top: "#2d7a4f",
        bottom: "#4a433d",
        hat: "cap",
        hatColor: "#2d7a4f",
        pose: "forward",
      });
      // Brown paper grocery bag with celery sticking out
      kit.rbox(rig.leftHand, "#b88a5a", [0, 0.02, 0.06], [0.14, 0.2, 0.1], 0.01);
      kit.cyl(rig.leftHand, "#5ca34e", [0.02, 0.15, 0.06], 0.022, 0.018, 0.12, { seg: 8 });
      return g;
    },
  },
  {
    index: 6,
    name: "Rooster",
    kind: "character",
    color: "#c93b2b",
    build(kit) {
      const g = new THREE.Group();
      kit.bird(g, {
        body: "#c93b2b",
        wing: "#d99834",
        beak: "#f2b824",
        size: 1.15,
        longTail: true,
        legs: "#e09f2d",
      });
      // Prominent red comb & wattle
      for (let i = 0; i < 3; i += 1) {
        kit.sphere(g, "#e02b24", [0, 0.51 + (i === 1 ? 0.025 : 0), 0.04 + i * 0.035], 0.032, { seg: 10 });
      }
      kit.sphere(g, "#e02b24", [0, 0.36, 0.17], 0.026, { seg: 10 });
      return g;
    },
  },

  // ------------------------------------------------------------------ Objects (17)
  {
    index: 7,
    name: "Teapot",
    kind: "object",
    color: "#2b7ea1",
    build(kit) {
      const g = new THREE.Group();
      kit.lathe(g, "#2b7ea1", [0, 0, 0], [
        [0.14, 0],
        [0.22, 0.12],
        [0.23, 0.24],
        [0.16, 0.36],
        [0.14, 0.4],
      ]);
      // Lid and gold knob
      kit.dome(g, "#236987", [0, 0.4, 0], 0.14, { scale: [1, 0.45, 1] });
      kit.sphere(g, "#e0b34c", [0, 0.48, 0], 0.04);
      // Curved spout and handle
      kit.tube(g, "#2b7ea1", [[0.18, 0.16, 0], [0.29, 0.26, 0], [0.32, 0.38, 0]], 0.032);
      kit.torus(g, "#2b7ea1", [-0.22, 0.24, 0], 0.11, 0.026);
      return g;
    },
  },
  {
    index: 8,
    name: "Frying pan",
    kind: "object",
    color: "#333842",
    build(kit) {
      const g = new THREE.Group();
      // Cast-iron skillet resting upright on a small wooden display stand with a sunny-side-up egg
      kit.rbox(g, "#9c6b3f", [0, 0.03, -0.04], [0.28, 0.06, 0.24], 0.015);
      const pan = kit.group(g, [0, 0.28, 0.02], [-0.28, 0, 0]);
      kit.cyl(pan, "#333842", [0, 0, 0], 0.22, 0.19, 0.07, { rot: [Math.PI / 2, 0, 0], seg: 24, mat: { rough: 0.45, metal: 0.35 } });
      kit.cyl(pan, "#1f2228", [0, 0, 0.02], 0.185, 0.185, 0.04, { rot: [Math.PI / 2, 0, 0], seg: 24, shadow: false });
      // Handle pointing up-right
      kit.rbox(pan, "#333842", [0, 0.34, 0], [0.055, 0.28, 0.03], 0.01);
      // Sunny-side-up egg inside pan
      kit.sphere(pan, "#ffffff", [0.01, -0.02, 0.045], 0.11, { scale: [1.1, 0.95, 0.18], shadow: false });
      kit.sphere(pan, "#f7b524", [0.02, -0.01, 0.06], 0.052, { scale: [1, 1, 0.45], shadow: false });
      return g;
    },
  },
  {
    index: 9,
    name: "Whisk",
    kind: "object",
    color: "#b8c2cc",
    build(kit) {
      const g = new THREE.Group();
      // Ceramic utensil crock holding a shiny wire balloon whisk
      kit.cyl(g, "#d9cfc0", [0, 0.12, 0], 0.12, 0.11, 0.24, { seg: 18 });
      kit.cyl(g, "#c9382e", [0, 0.28, 0], 0.032, 0.028, 0.26, { seg: 12 });
      // Wire loops fanning upward
      for (let i = 0; i < 4; i += 1) {
        kit.torus(g, "#b8c2cc", [0, 0.56, 0], 0.12, 0.012, {
          rot: [0, (i / 4) * Math.PI, 0],
          scale: [0.75, 1.35, 0.75],
          mat: { metal: 0.7, rough: 0.25 },
        });
      }
      return g;
    },
  },
  {
    index: 10,
    name: "Toaster",
    kind: "object",
    color: "#e8c448",
    build(kit) {
      const g = new THREE.Group();
      kit.rbox(g, "#e8c448", [0, 0.18, 0], [0.46, 0.34, 0.28], 0.06, { mat: { rough: 0.35 } });
      kit.box(g, "#2a2826", [0, 0.355, -0.055], [0.36, 0.02, 0.05], { shadow: false });
      kit.box(g, "#2a2826", [0, 0.355, 0.055], [0.36, 0.02, 0.05], { shadow: false });
      // Two golden toast slices popping up
      for (const dz of [-0.055, 0.055]) {
        kit.rbox(g, "#c48440", [0, 0.43, dz], [0.28, 0.22, 0.036], 0.015);
        kit.rbox(g, "#f0d399", [0, 0.43, dz], [0.24, 0.18, 0.04], 0.01, { shadow: false });
      }
      // Chrome lever on the side
      kit.sphere(g, "#34373e", [0.25, 0.22, 0], 0.035);
      return g;
    },
  },
  {
    index: 11,
    name: "Kettle",
    kind: "object",
    color: "#c96c38",
    build(kit) {
      const g = new THREE.Group();
      kit.lathe(g, "#c96c38", [0, 0, 0], [
        [0.2, 0],
        [0.22, 0.06],
        [0.19, 0.24],
        [0.13, 0.34],
      ], { mat: { metal: 0.55, rough: 0.28 } });
      kit.dome(g, "#b35b2b", [0, 0.34, 0], 0.125, { scale: [1, 0.4, 1], mat: { metal: 0.55, rough: 0.28 } });
      kit.sphere(g, "#242226", [0, 0.41, 0], 0.035);
      // Tall arched black handle
      kit.torus(g, "#242226", [0, 0.42, 0], 0.21, 0.024, { arc: Math.PI });
      // Whistling spout
      kit.tube(g, "#c96c38", [[0.18, 0.16, 0], [0.29, 0.28, 0], [0.33, 0.38, 0]], 0.03, { mat: { metal: 0.55, rough: 0.28 } });
      return g;
    },
  },
  {
    index: 12,
    name: "Rolling pin",
    kind: "object",
    color: "#c89d6c",
    build(kit) {
      const g = new THREE.Group();
      // Dough board base with a turned rolling pin propped diagonally on a pastry mound
      kit.rbox(g, "#e0c39a", [0, 0.03, 0], [0.58, 0.06, 0.4], 0.02);
      kit.cyl(g, "#f7eedc", [0, 0.075, 0], 0.18, 0.19, 0.03, { seg: 20, shadow: false });
      const pin = kit.group(g, [0, 0.28, 0], [0, 0.25, 0.62]);
      kit.cyl(pin, "#c89d6c", [0, 0, 0], 0.065, 0.065, 0.38, { rot: [0, 0, Math.PI / 2], seg: 18 });
      for (const s of [-1, 1]) {
        kit.cyl(pin, "#3e7a52", [s * 0.26, 0, 0], 0.032, 0.028, 0.14, { rot: [0, 0, Math.PI / 2], seg: 12 });
      }
      return g;
    },
  },
  {
    index: 13,
    name: "Layer cake",
    kind: "object",
    color: "#f08ca8",
    build(kit) {
      const g = new THREE.Group();
      // Pedestal cake stand
      kit.cyl(g, "#f5f2eb", [0, 0.025, 0], 0.14, 0.16, 0.05, { seg: 20 });
      kit.cyl(g, "#f5f2eb", [0, 0.1, 0], 0.05, 0.07, 0.12, { seg: 16 });
      kit.cyl(g, "#f5f2eb", [0, 0.17, 0], 0.26, 0.24, 0.04, { seg: 24 });
      // Two frosted tiers
      kit.cyl(g, "#f08ca8", [0, 0.28, 0], 0.21, 0.21, 0.18, { seg: 24 });
      kit.cyl(g, "#fff7f9", [0, 0.43, 0], 0.15, 0.15, 0.14, { seg: 24 });
      // Three birthday candles
      for (const [cx, cz] of [[-0.05, 0.03], [0.05, 0.03], [0, -0.05]] as const) {
        kit.cyl(g, "#4fa8d6", [cx, 0.56, cz], 0.012, 0.012, 0.12, { seg: 8 });
        kit.sphere(g, "#ffaa2b", [cx, 0.64, cz], 0.022, {
          scale: [0.7, 1.5, 0.7],
          shadow: false,
          mat: { emissive: "#ff991a", emissiveIntensity: 1.4 },
        });
      }
      return g;
    },
  },
  {
    index: 14,
    name: "Saucepan",
    kind: "object",
    color: "#6d8a63",
    build(kit) {
      const g = new THREE.Group();
      kit.cyl(g, "#6d8a63", [0, 0.18, 0], 0.22, 0.2, 0.34, { seg: 24 });
      kit.dome(g, "#5b7552", [0, 0.35, 0], 0.22, { scale: [1, 0.36, 1] });
      kit.sphere(g, "#d4a644", [0, 0.46, 0], 0.042);
      for (const s of [-1, 1]) {
        kit.torus(g, "#5b7552", [s * 0.24, 0.28, 0], 0.055, 0.022, { rot: [Math.PI / 2, 0, 0] });
      }
      return g;
    },
  },
  {
    index: 15,
    name: "Stand mixer",
    kind: "object",
    color: "#3b5ba5",
    build(kit) {
      const g = new THREE.Group();
      kit.rbox(g, "#3b5ba5", [0, 0.04, 0], [0.28, 0.08, 0.44], 0.03);
      kit.rbox(g, "#3b5ba5", [0, 0.26, -0.14], [0.16, 0.38, 0.16], 0.04);
      kit.rbox(g, "#3b5ba5", [0, 0.46, 0.02], [0.18, 0.16, 0.42], 0.06);
      // Chrome mixing bowl
      kit.lathe(g, "#cfd6de", [0, 0.08, 0.08], [
        [0.09, 0],
        [0.14, 0.12],
        [0.15, 0.24],
      ], { mat: { metal: 0.75, rough: 0.2 } });
      // Beater shaft
      kit.cyl(g, "#aeb6bf", [0, 0.34, 0.08], 0.015, 0.015, 0.16, { seg: 8 });
      return g;
    },
  },
  {
    index: 16,
    name: "Apple basket",
    kind: "object",
    color: "#a62c2b",
    build(kit) {
      const g = new THREE.Group();
      kit.cyl(g, "#b88a56", [0, 0.15, 0], 0.24, 0.17, 0.3, { seg: 20 });
      kit.torus(g, "#946c3d", [0, 0.3, 0], 0.24, 0.024, { rot: [Math.PI / 2, 0, 0] });
      // Pile of glossy red and green apples
      const apples: readonly [number, number, number, string][] = [
        [-0.09, 0.34, 0.06, "#a62c2b"],
        [0.09, 0.34, 0.07, "#c93832"],
        [0, 0.35, -0.08, "#6fa344"],
        [-0.07, 0.44, -0.02, "#b5302e"],
        [0.08, 0.43, -0.02, "#a62c2b"],
        [0, 0.5, 0.03, "#d63e38"],
      ];
      for (const [ax, ay, az, ac] of apples) {
        kit.sphere(g, ac, [ax, ay, az], 0.082, { mat: { rough: 0.28 } });
      }
      return g;
    },
  },
  {
    index: 17,
    name: "Milk bottle",
    kind: "object",
    color: "#d8ecf5",
    build(kit) {
      const g = new THREE.Group();
      kit.lathe(g, "#d8ecf5", [0, 0, 0], [
        [0.14, 0],
        [0.15, 0.36],
        [0.075, 0.52],
        [0.075, 0.64],
        [0.09, 0.67],
      ], { mat: { rough: 0.18 } });
      // Cream paper cap, red foil collar & blue dairy label band
      kit.cyl(g, "#e6c365", [0, 0.69, 0], 0.085, 0.09, 0.04, { seg: 18 });
      kit.torus(g, "#c9382e", [0, 0.65, 0], 0.086, 0.012, { rot: [Math.PI / 2, 0, 0] });
      kit.cyl(g, "#3a86b8", [0, 0.26, 0], 0.153, 0.153, 0.12, { seg: 20, shadow: false });
      kit.cyl(g, "#ffffff", [0, 0.26, 0], 0.155, 0.155, 0.04, { seg: 20, shadow: false });
      return g;
    },
  },
  {
    index: 18,
    name: "Cookie jar",
    kind: "object",
    color: "#7d4e2d",
    build(kit) {
      const g = new THREE.Group();
      kit.lathe(g, "#7d4e2d", [0, 0, 0], [
        [0.16, 0],
        [0.22, 0.16],
        [0.21, 0.34],
        [0.16, 0.42],
      ], { mat: { rough: 0.3 } });
      kit.cyl(g, "#f2e5d0", [0, 0.24, 0], 0.215, 0.215, 0.09, { seg: 20, shadow: false });
      kit.dome(g, "#633c20", [0, 0.42, 0], 0.165, { scale: [1, 0.5, 1] });
      kit.sphere(g, "#d4a644", [0, 0.53, 0], 0.045);
      // Cookie leaning beside jar
      kit.cyl(g, "#c98f4d", [0.22, 0.1, 0.12], 0.085, 0.085, 0.03, { rot: [1.3, 0.4, 0], seg: 16 });
      return g;
    },
  },
  {
    index: 19,
    name: "Egg carton",
    kind: "object",
    color: "#d6c5a3",
    build(kit) {
      const g = new THREE.Group();
      // Open carton resting on a small folded kitchen towel
      kit.rbox(g, "#5d8aa8", [0, 0.03, 0], [0.54, 0.06, 0.42], 0.02);
      kit.rbox(g, "#d6c5a3", [0, 0.12, 0.04], [0.46, 0.12, 0.28], 0.02);
      // Open hinged lid angled back
      kit.rbox(g, "#c7b591", [0, 0.34, -0.14], [0.46, 0.28, 0.08], 0.02, { rot: [-0.25, 0, 0] });
      // Six eggs inside
      for (let ix = 0; ix < 3; ix += 1) {
        for (let iz = 0; iz < 2; iz += 1) {
          kit.sphere(g, (ix + iz) % 2 === 0 ? "#fbf8f0" : "#cfa278", [-0.14 + ix * 0.14, 0.21, -0.02 + iz * 0.12], 0.055, {
            scale: [0.85, 1.2, 0.85],
          });
        }
      }
      return g;
    },
  },
  {
    index: 20,
    name: "Pepper mill",
    kind: "object",
    color: "#4e2a1e",
    build(kit) {
      const g = new THREE.Group();
      kit.lathe(g, "#4e2a1e", [0, 0, 0], [
        [0.12, 0],
        [0.13, 0.08],
        [0.09, 0.24],
        [0.075, 0.44],
        [0.11, 0.56],
        [0.09, 0.64],
      ], { mat: { rough: 0.35 } });
      kit.cyl(g, "#d4a644", [0, 0.03, 0], 0.125, 0.125, 0.04, { seg: 18 });
      kit.cyl(g, "#d4a644", [0, 0.5, 0], 0.098, 0.098, 0.03, { seg: 18 });
      kit.sphere(g, "#d4a644", [0, 0.68, 0], 0.04);
      return g;
    },
  },
  {
    index: 21,
    name: "Oven mitt",
    kind: "object",
    color: "#e65c3a",
    build(kit) {
      const g = new THREE.Group();
      kit.rbox(g, "#f5e8d6", [0, 0.05, 0], [0.24, 0.1, 0.14], 0.02);
      kit.capsule(g, "#e65c3a", [0, 0.28, 0], 0.12, 0.24, { scale: [1, 1, 0.58] });
      kit.capsule(g, "#e65c3a", [0.14, 0.24, 0], 0.055, 0.12, { rot: [0, 0, -0.55], scale: [1, 1, 0.7] });
      kit.torus(g, "#f5e8d6", [-0.12, 0.07, 0], 0.045, 0.014);
      return g;
    },
  },
  {
    index: 22,
    name: "Cheese wheel",
    kind: "object",
    color: "#f2b824",
    build(kit) {
      const g = new THREE.Group();
      // Round wooden cheese board with a thick golden cheddar wheel and wedge on top
      kit.cyl(g, "#8f5f35", [0, 0.025, 0], 0.28, 0.28, 0.05, { seg: 24 });
      kit.cyl(g, "#f2b824", [0, 0.18, 0], 0.23, 0.23, 0.26, { seg: 24 });
      kit.cyl(g, "#d9981e", [0, 0.315, 0], 0.235, 0.235, 0.02, { seg: 24, shadow: false });
      // Cut wedge stacked jauntily on top
      kit.extrude(g, "#ffd147", [0.02, 0.42, 0], [[-0.14, -0.09], [0.16, -0.09], [0.04, 0.1]], 0.14, { rot: [0, 0.4, 0] });
      return g;
    },
  },
  {
    index: 23,
    name: "Espresso pot",
    kind: "object",
    color: "#52657a",
    build(kit) {
      const g = new THREE.Group();
      // Octagonal moka pot (seg: 8)
      kit.cyl(g, "#52657a", [0, 0.12, 0], 0.12, 0.16, 0.24, { seg: 8, mat: { metal: 0.65, rough: 0.28 } });
      kit.cyl(g, "#394757", [0, 0.26, 0], 0.11, 0.11, 0.05, { seg: 8, mat: { metal: 0.65, rough: 0.28 } });
      kit.cyl(g, "#647a91", [0, 0.41, 0], 0.15, 0.11, 0.26, { seg: 8, mat: { metal: 0.65, rough: 0.28 } });
      kit.cone(g, "#52657a", [0, 0.58, 0], 0.145, 0.09, { seg: 8, mat: { metal: 0.65, rough: 0.28 } });
      kit.sphere(g, "#1e1f24", [0, 0.64, 0], 0.036);
      // Black angled handle
      kit.tube(g, "#1e1f24", [[-0.12, 0.48, 0], [-0.24, 0.46, 0], [-0.21, 0.26, 0], [-0.12, 0.24, 0]], 0.024);
      return g;
    },
  },
];
