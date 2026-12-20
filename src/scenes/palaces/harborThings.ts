// Author: Prof Ash (ash@keyexchange.org)
import * as THREE from "three";
import type { ModelKit } from "../models.ts";
import type { ThingSpec } from "../palaceTypes.ts";
import { onCircleXY, onRing, tiltToward } from "../geom.ts";

/** 24 characters and objects that belong on a Harbor Beach. */
export const HARBOR_THINGS: readonly ThingSpec[] = [
  // ------------------------------------------------------------------ 8 Characters
  {
    index: 0,
    name: "Lifeguard",
    kind: "character",
    color: "#e63946",
    build(kit: ModelKit) {
      const g = new THREE.Group();
      const p = kit.person(g, {
        skin: "#dfa57c",
        hair: "#d4a644",
        hairStyle: "ponytail",
        top: "#e63946",
        bottom: "#c92a35",
        hat: "cap",
        hatColor: "#f7f4ec",
        pose: "wave",
      });
      // Red rescue torpedo float
      kit.capsule(p.leftHand, "#ff4d4d", [0, -0.05, 0.06], 0.045, 0.2, { rot: [0.4, 0, 0] });
      return g;
    },
  },
  {
    index: 1,
    name: "Fisherman",
    kind: "character",
    color: "#e9b42c",
    build(kit: ModelKit) {
      const g = new THREE.Group();
      const p = kit.person(g, {
        skin: "#e8bc9a",
        hair: "#6e5a4a",
        top: "#e9b42c",
        bottom: "#2a4a6b",
        hat: "sunhat",
        hatColor: "#e9b42c",
        beard: "#6e5a4a",
        build: "round",
        pose: "forward",
      });
      // Fishing rod in right hand
      kit.cyl(p.rightHand, "#6b4a2d", [0, 0.08, 0.14], 0.012, 0.018, 0.42, { rot: [0.8, 0, 0], seg: 8 });
      return g;
    },
  },
  {
    index: 2,
    name: "Surfer",
    kind: "character",
    color: "#1fa6a0",
    build(kit: ModelKit) {
      const g = new THREE.Group();
      kit.person(g, {
        skin: "#c98b5e",
        hair: "#3c2a1e",
        hairStyle: "curly",
        top: "#1fa6a0",
        bottom: "#f28c38",
        shoes: "#f2c14e",
        pose: "up",
      });
      return g;
    },
  },
  {
    index: 3,
    name: "Ice cream vendor",
    kind: "character",
    color: "#f497b6",
    build(kit: ModelKit) {
      const g = new THREE.Group();
      const p = kit.person(g, {
        skin: "#f2cab0",
        hair: "#4a2e20",
        hairStyle: "bun",
        top: "#f7f4ec",
        bottom: "#3c6896",
        apron: "#f497b6",
        hat: "cap",
        hatColor: "#f497b6",
        pose: "hips",
        dress: true,
      });
      kit.cone(p.rightHand, "#d9a05b", [0, 0.02, 0.04], 0.032, 0.09, { rot: [Math.PI, 0, 0], seg: 10 });
      kit.sphere(p.rightHand, "#f497b6", [0, 0.08, 0.04], 0.036, { seg: 10 });
      return g;
    },
  },
  {
    index: 4,
    name: "Harbor seagull",
    kind: "character",
    color: "#f0f2f5",
    build(kit: ModelKit) {
      const g = new THREE.Group();
      kit.bird(g, {
        body: "#f0f2f5",
        wing: "#8d99a8",
        beak: "#f5b027",
        legs: "#f5b027",
        size: 1.24,
      });
      return g;
    },
  },
  {
    index: 5,
    name: "Red crab",
    kind: "character",
    color: "#d64026",
    build(kit: ModelKit) {
      const g = new THREE.Group();
      // Broad domed shell
      kit.sphere(g, "#d64026", [0, 0.18, 0], 0.24, { scale: [1.35, 0.65, 1.0] });
      // Eye stalks
      for (const s of [-1, 1]) {
        kit.cyl(g, "#d64026", [s * 0.1, 0.34, 0.14], 0.02, 0.022, 0.12, { seg: 8 });
        kit.sphere(g, "#1d1a22", [s * 0.1, 0.42, 0.15], 0.032, { seg: 10 });
        kit.sphere(g, "#ffffff", [s * 0.09, 0.435, 0.175], 0.012, { seg: 8, shadow: false });
      }
      // Raised curved claws
      for (const s of [-1, 1]) {
        kit.capsule(g, "#e0523c", [s * 0.26, 0.3, 0.16], 0.045, 0.14, { rot: [0.3, 0, -s * 0.45] });
        kit.sphere(g, "#d64026", [s * 0.3, 0.44, 0.22], 0.085, { scale: [0.85, 1.15, 0.7] });
        // Three walking legs per side
        for (const lz of [-0.1, 0, 0.1]) {
          kit.capsule(g, "#b8301c", [s * 0.31, 0.09, lz], 0.025, 0.14, { rot: [0, 0, s * 0.85] });
        }
      }
      return g;
    },
  },
  {
    index: 6,
    name: "Sea lion",
    kind: "character",
    color: "#5c4a3e",
    build(kit: ModelKit) {
      const g = new THREE.Group();
      // Sleek curved body resting on flippers
      kit.sphere(g, "#5c4a3e", [0, 0.16, -0.04], 0.18, { scale: [1.0, 0.9, 1.3] });
      kit.capsule(g, "#5c4a3e", [0, 0.36, 0.04], 0.11, 0.24, { rot: [0.22, 0, 0] });
      kit.sphere(g, "#5c4a3e", [0, 0.56, 0.11], 0.1);
      kit.sphere(g, "#7a6558", [0, 0.55, 0.2], 0.045, { scale: [1.0, 0.8, 1.2] });
      kit.sphere(g, "#1d1a22", [0, 0.57, 0.25], 0.022, { seg: 8 });
      kit.eyes(g, [0, 0.59, 0.19], 0.042, 0.017);
      // Side flippers
      for (const s of [-1, 1]) {
        kit.capsule(g, "#4a3b31", [s * 0.21, 0.08, 0.06], 0.042, 0.18, { rot: [0, 0, s * 1.1] });
      }
      // Balancing ball on nose
      kit.sphere(g, "#f2c14e", [0, 0.69, 0.24], 0.085, { seg: 14 });
      return g;
    },
  },
  {
    index: 7,
    name: "Pelican",
    kind: "character",
    color: "#d8c8a8",
    build(kit: ModelKit) {
      const g = new THREE.Group();
      kit.bird(g, {
        body: "#d8c8a8",
        wing: "#a8987c",
        beak: "#f09c38",
        legs: "#e09234",
        flatBeak: true,
        size: 1.32,
      });
      // Deep orange throat pouch
      kit.sphere(g, "#f29b38", [0, 0.39, 0.25], 0.075, { scale: [0.75, 1.15, 1.3] });
      return g;
    },
  },

  // ------------------------------------------------------------------ 16 Objects
  {
    index: 8,
    name: "Beach ball",
    kind: "object",
    color: "#ff7b29",
    build(kit: ModelKit) {
      const g = new THREE.Group();
      kit.sphere(g, "#ff7b29", [0, 0.26, 0], 0.26, { seg: 20, mat: { rough: 0.3 } });
      kit.torus(g, "#2d7dd2", [0, 0.26, 0], 0.255, 0.025, { rot: [0, 0, 0] });
      kit.torus(g, "#f7f4ec", [0, 0.26, 0], 0.255, 0.025, { rot: [0, Math.PI / 3, 0] });
      kit.torus(g, "#f2d04e", [0, 0.26, 0], 0.255, 0.025, { rot: [0, (Math.PI * 2) / 3, 0] });
      kit.cyl(g, "#ffffff", [0, 0.51, 0], 0.07, 0.07, 0.025, { seg: 14 });
      return g;
    },
  },
  {
    index: 9,
    name: "Bucket and spade",
    kind: "object",
    color: "#2d7dd2",
    build(kit: ModelKit) {
      const g = new THREE.Group();
      kit.cyl(g, "#2d7dd2", [0, 0.22, 0], 0.22, 0.16, 0.42, { seg: 20 });
      kit.torus(g, "#1d5fa3", [0, 0.42, 0], 0.22, 0.022, { rot: [Math.PI / 2, 0, 0] });
      kit.torus(g, "#f7f4ec", [0, 0.43, 0], 0.21, 0.014, { arc: Math.PI, rot: [0.35, 0, 0] });
      // Yellow spade sticking out at an angle
      kit.cyl(g, "#f2c94c", [0.1, 0.48, 0.02], 0.022, 0.022, 0.38, { rot: [0, 0, -0.35], seg: 10 });
      kit.torus(g, "#f2c94c", [0.17, 0.68, 0.02], 0.055, 0.018, { rot: [0, 0, -0.35] });
      return g;
    },
  },
  {
    index: 10,
    name: "Lifebuoy",
    kind: "object",
    color: "#e0523c",
    build(kit: ModelKit) {
      const g = new THREE.Group();
      kit.rbox(g, "#6b4a2d", [0, 0.03, 0], [0.36, 0.06, 0.22], 0.015);
      kit.torus(g, "#f7f4ec", [0, 0.34, 0], 0.24, 0.08, { mat: { rough: 0.45 } });
      for (let i = 0; i < 4; i += 1) {
        const a = (i * Math.PI) / 2 + Math.PI / 4;
        kit.rbox(g, "#e0523c", onCircleXY(0.24, a, 0, 0.34, 0), [0.11, 0.16, 0.175], 0.02, {
          rot: [0, 0, a],
        });
      }
      kit.torus(g, "#d8c08c", [0, 0.34, 0], 0.33, 0.016);
      return g;
    },
  },
  {
    index: 11,
    name: "Iron anchor",
    kind: "object",
    color: "#6d7a8c",
    build(kit: ModelKit) {
      const g = new THREE.Group();
      kit.cyl(g, "#6d7a8c", [0, 0.38, 0], 0.045, 0.055, 0.64, { seg: 12, mat: { metal: 0.65, rough: 0.38 } });
      // Crossbar stock
      kit.cyl(g, "#6d7a8c", [0, 0.58, 0], 0.032, 0.032, 0.46, { rot: [0, 0, Math.PI / 2], seg: 10, mat: { metal: 0.65, rough: 0.38 } });
      // Curved arms + flukes
      kit.torus(g, "#6d7a8c", [0, 0.24, 0], 0.24, 0.042, { arc: Math.PI, rot: [0, 0, Math.PI], mat: { metal: 0.65, rough: 0.38 } });
      for (const s of [-1, 1]) {
        kit.cone(g, "#6d7a8c", [s * 0.26, 0.26, 0], 0.075, 0.14, { rot: [0, 0, -s * 0.35], seg: 4 });
      }
      kit.torus(g, "#6d7a8c", [0, 0.74, 0], 0.075, 0.02, { mat: { metal: 0.65, rough: 0.38 } });
      return g;
    },
  },
  {
    index: 12,
    name: "Sandcastle",
    kind: "object",
    color: "#d9b372",
    build(kit: ModelKit) {
      const g = new THREE.Group();
      kit.rbox(g, "#d9b372", [0, 0.14, 0], [0.56, 0.28, 0.56], 0.04, { mat: { rough: 0.95 } });
      kit.cyl(g, "#e2bf82", [0, 0.32, 0], 0.14, 0.16, 0.36, { seg: 14, mat: { rough: 0.95 } });
      for (const sx of [-0.22, 0.22]) {
        for (const sz of [-0.22, 0.22]) {
          kit.cyl(g, "#d9b372", [sx, 0.24, sz], 0.085, 0.095, 0.34, { seg: 12, mat: { rough: 0.95 } });
          kit.cone(g, "#c8a15f", [sx, 0.46, sz], 0.095, 0.11, { seg: 12 });
        }
      }
      // Arched doorway & tiny red pennant flag
      kit.rbox(g, "#8c6d3f", [0, 0.11, 0.28], [0.14, 0.18, 0.04], 0.04);
      kit.cyl(g, "#5c3b23", [0, 0.58, 0], 0.012, 0.012, 0.22, { seg: 8 });
      kit.box(g, "#d94336", [0.06, 0.64, 0], [0.12, 0.07, 0.015]);
      return g;
    },
  },
  {
    index: 13,
    name: "Ice cream cone",
    kind: "object",
    color: "#a864b8",
    build(kit: ModelKit) {
      const g = new THREE.Group();
      kit.cyl(g, "#f7f4ec", [0, 0.03, 0], 0.15, 0.17, 0.06, { seg: 16 });
      kit.cone(g, "#d9a05b", [0, 0.24, 0], 0.15, 0.38, { rot: [Math.PI, 0, 0], seg: 16 });
      kit.sphere(g, "#a864b8", [0, 0.46, 0], 0.155, { seg: 16 });
      kit.sphere(g, "#72d4b0", [0, 0.62, 0], 0.125, { seg: 16 });
      kit.sphere(g, "#d62828", [0, 0.75, 0], 0.042, { seg: 12, mat: { rough: 0.2 } });
      return g;
    },
  },
  {
    index: 14,
    name: "Surfboard",
    kind: "object",
    color: "#2bb673",
    build(kit: ModelKit) {
      const g = new THREE.Group();
      kit.rbox(g, "#d9bc86", [0, 0.04, 0], [0.34, 0.08, 0.24], 0.03);
      kit.capsule(g, "#2bb673", [0, 0.45, 0], 0.16, 0.56, { scale: [1.0, 1.0, 0.25], mat: { rough: 0.28 } });
      kit.box(g, "#f7f4ec", [0, 0.45, 0.042], [0.07, 0.76, 0.01], { shadow: false });
      kit.box(g, "#f2c14e", [0, 0.58, 0.044], [0.28, 0.06, 0.01], { shadow: false });
      kit.cone(g, "#1d5fa3", [0, 0.2, -0.08], 0.055, 0.14, { rot: [-1.1, 0, 0], seg: 4 });
      return g;
    },
  },
  {
    index: 15,
    name: "Flip-flops",
    kind: "object",
    color: "#f2d04e",
    build(kit: ModelKit) {
      const g = new THREE.Group();
      for (const s of [-1, 1]) {
        // Upright leaning pair of bright sandals
        kit.rbox(g, "#f2d04e", [s * 0.15, 0.26, 0], [0.2, 0.48, 0.055], 0.025, { rot: [-0.25, s * 0.12, 0] });
        kit.tube(
          g,
          "#e85c78",
          [
            [s * 0.15 - 0.08, 0.22, 0.02],
            [s * 0.15, 0.36, 0.08],
            [s * 0.15 + 0.08, 0.22, 0.02],
          ],
          0.02,
        );
      }
      kit.box(g, "#d9bc86", [0, 0.02, 0], [0.54, 0.04, 0.22]);
      return g;
    },
  },
  {
    index: 16,
    name: "Message bottle",
    kind: "object",
    color: "#3e8e68",
    build(kit: ModelKit) {
      const g = new THREE.Group();
      kit.lathe(
        g,
        "#3e8e68",
        [0, 0, 0],
        [
          [0.0, 0.0],
          [0.16, 0.0],
          [0.16, 0.36],
          [0.075, 0.48],
          [0.075, 0.64],
          [0.09, 0.67],
        ],
        { mat: { rough: 0.18, opacity: 0.72 } },
      );
      // Rolled parchment inside
      kit.cyl(g, "#f5e8c8", [0, 0.24, 0], 0.055, 0.055, 0.28, { rot: [0, 0, 0.22], seg: 12 });
      kit.cyl(g, "#b8322a", [0, 0.24, 0], 0.06, 0.06, 0.03, { rot: [0, 0, 0.22], seg: 12 });
      // Cork stopper
      kit.cyl(g, "#b8864b", [0, 0.71, 0], 0.062, 0.052, 0.1, { seg: 12 });
      return g;
    },
  },
  {
    index: 17,
    name: "Conch shell",
    kind: "object",
    color: "#e8a898",
    build(kit: ModelKit) {
      const g = new THREE.Group();
      kit.sphere(g, "#f2d8cc", [0, 0.24, 0], 0.22, { scale: [1.2, 1.0, 0.9] });
      kit.cone(g, "#e8a898", [0.22, 0.28, 0], 0.15, 0.34, { rot: [0, 0, -Math.PI / 2], seg: 12 });
      kit.sphere(g, "#e67e7e", [-0.14, 0.22, 0.08], 0.16, { scale: [0.8, 1.1, 0.5] });
      for (const rx of [-0.05, 0.08, 0.2]) {
        kit.torus(g, "#f7e8e0", [rx, 0.26, 0], 0.14 - rx * 0.25, 0.022, { rot: [0, Math.PI / 2, 0] });
      }
      return g;
    },
  },
  {
    index: 18,
    name: "Compass",
    kind: "object",
    color: "#c99a32",
    build(kit: ModelKit) {
      const g = new THREE.Group();
      kit.cyl(g, "#c99a32", [0, 0.07, 0], 0.24, 0.24, 0.12, { seg: 22, mat: { metal: 0.78, rough: 0.26 } });
      kit.cyl(g, "#faf6ea", [0, 0.14, 0], 0.2, 0.2, 0.02, { seg: 20 });
      // Compass needle (red north / dark south)
      kit.cone(g, "#d62828", [0, 0.17, 0.07], 0.032, 0.14, { rot: [Math.PI / 2, 0, 0], seg: 4 });
      kit.cone(g, "#23262b", [0, 0.17, -0.07], 0.032, 0.14, { rot: [-Math.PI / 2, 0, 0], seg: 4 });
      // Open hinged brass lid standing up at back
      kit.cyl(g, "#c99a32", [0, 0.36, -0.22], 0.23, 0.23, 0.04, {
        rot: [Math.PI / 2 - 0.18, 0, 0],
        seg: 22,
        mat: { metal: 0.78, rough: 0.26 },
      });
      return g;
    },
  },
  {
    index: 19,
    name: "Telescope",
    kind: "object",
    color: "#8c5830",
    build(kit: ModelKit) {
      const g = new THREE.Group();
      // Folding brass tripod legs
      for (let i = 0; i < 3; i += 1) {
        const a = (i * Math.PI * 2) / 3;
        kit.cyl(g, "#5c3b23", onRing(0.12, a, 0.22, 0, 0), 0.02, 0.024, 0.48, {
          rot: tiltToward(a, 0.42),
          seg: 8,
        });
      }
      // Spyglass barrel tilted skyward
      kit.cyl(g, "#8c5830", [0, 0.48, 0], 0.075, 0.06, 0.38, { rot: [1.18, 0, 0], seg: 16 });
      kit.cyl(g, "#d8ab3e", [0, 0.56, 0.22], 0.088, 0.08, 0.16, {
        rot: [1.18, 0, 0],
        seg: 16,
        mat: { metal: 0.78, rough: 0.26 },
      });
      kit.cyl(g, "#d8ab3e", [0, 0.4, -0.22], 0.045, 0.052, 0.14, {
        rot: [1.18, 0, 0],
        seg: 14,
        mat: { metal: 0.78, rough: 0.26 },
      });
      return g;
    },
  },
  {
    index: 20,
    name: "Picnic basket",
    kind: "object",
    color: "#b87c44",
    build(kit: ModelKit) {
      const g = new THREE.Group();
      kit.rbox(g, "#b87c44", [0, 0.2, 0], [0.54, 0.36, 0.38], 0.04);
      kit.rbox(g, "#d94336", [0, 0.38, 0], [0.56, 0.05, 0.4], 0.015);
      kit.rbox(g, "#c88d55", [0, 0.43, 0], [0.55, 0.06, 0.39], 0.02);
      kit.torus(g, "#8c5828", [0, 0.46, 0], 0.2, 0.026, { arc: Math.PI });
      return g;
    },
  },
  {
    index: 21,
    name: "Cooler box",
    kind: "object",
    color: "#4798d6",
    build(kit: ModelKit) {
      const g = new THREE.Group();
      kit.rbox(g, "#4798d6", [0, 0.22, 0], [0.58, 0.4, 0.38], 0.035);
      kit.rbox(g, "#f7f4ec", [0, 0.44, 0], [0.6, 0.08, 0.4], 0.025);
      kit.box(g, "#23262b", [0, 0.38, 0.2], [0.1, 0.07, 0.02]);
      kit.torus(g, "#f7f4ec", [0, 0.46, 0], 0.22, 0.022, { arc: Math.PI, rot: [0.45, 0, 0] });
      return g;
    },
  },
  {
    index: 22,
    name: "Sailor cap",
    kind: "object",
    color: "#1e2f4f",
    build(kit: ModelKit) {
      const g = new THREE.Group();
      kit.cyl(g, "#1e2f4f", [0, 0.14, 0], 0.22, 0.2, 0.2, { seg: 20 });
      kit.cyl(g, "#f7f4ec", [0, 0.32, 0], 0.28, 0.23, 0.18, { seg: 20 });
      kit.dome(g, "#f7f4ec", [0, 0.4, 0], 0.28, { scale: [1, 0.3, 1] });
      // Shiny black visor peak
      kit.cyl(g, "#181a20", [0, 0.07, 0.17], 0.19, 0.19, 0.03, {
        seg: 18,
        scale: [1, 1, 0.75],
        mat: { rough: 0.2 },
      });
      // Gold braid & anchor crest
      kit.torus(g, "#d8ab3e", [0, 0.2, 0], 0.22, 0.016, { rot: [Math.PI / 2, 0, 0], mat: { metal: 0.75, rough: 0.28 } });
      kit.sphere(g, "#d8ab3e", [0, 0.26, 0.23], 0.045, { seg: 10, mat: { metal: 0.75, rough: 0.28 } });
      return g;
    },
  },
  {
    index: 23,
    name: "Starfish",
    kind: "object",
    color: "#c73e68",
    build(kit: ModelKit) {
      const g = new THREE.Group();
      kit.cyl(g, "#8d949b", [0, 0.04, 0], 0.2, 0.24, 0.08, { seg: 12 });
      kit.sphere(g, "#c73e68", [0, 0.34, 0], 0.11, { scale: [1, 1, 0.55] });
      for (let i = 0; i < 5; i += 1) {
        const a = (i * Math.PI * 2) / 5 + Math.PI / 2;
        kit.cone(g, "#c73e68", onCircleXY(0.17, a, 0, 0.34, 0), 0.075, 0.26, {
          rot: [0, 0, a - Math.PI / 2],
          seg: 8,
        });
      }
      return g;
    },
  },
];
