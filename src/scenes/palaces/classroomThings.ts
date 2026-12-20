// Author: Prof Ash (ash@keyexchange.org)
import * as THREE from "three";
import type { ModelKit } from "../models.ts";
import type { ThingSpec } from "../palaceTypes.ts";
import { onRing, tiltToward } from "../geom.ts";

export const CLASSROOM_THINGS: readonly ThingSpec[] = [
  // ---------------- 7 Characters ----------------
  {
    index: 0,
    name: "Teacher",
    kind: "character",
    color: "#2f5d8a",
    build(kit: ModelKit) {
      const g = new THREE.Group();
      const rig = kit.person(g, {
        skin: "#f2c6a0",
        hair: "#5c3b28",
        hairStyle: "bun",
        top: "#2f5d8a",
        bottom: "#3b4252",
        dress: true,
        glasses: true,
        pose: "forward",
      });
      // Wooden pointer stick in right hand
      kit.cyl(rig.rightHand, "#d4a259", [0, -0.14, 0.05], 0.012, 0.016, 0.42, { rot: [0.4, 0, 0], seg: 8 });
      // White collar accent
      kit.torus(rig.root, "#faf8f4", [0, 0.59, 0.02], 0.06, 0.015, { rot: [Math.PI / 2, 0, 0] });
      return g;
    },
  },
  {
    index: 1,
    name: "Pupil",
    kind: "character",
    color: "#d9483b",
    build(kit: ModelKit) {
      const g = new THREE.Group();
      const rig = kit.person(g, {
        skin: "#e5ae84",
        hair: "#2d2420",
        hairStyle: "curly",
        top: "#d9483b",
        bottom: "#3e5f8a",
        build: "child",
        pose: "wave",
      });
      // Small yellow backpack on back
      kit.rbox(rig.root, "#f0b830", [0, 0.47, -0.13], [0.22, 0.26, 0.11], 0.03);
      kit.rbox(rig.root, "#d99a1e", [0, 0.42, -0.18], [0.16, 0.1, 0.04], 0.015);
      return g;
    },
  },
  {
    index: 2,
    name: "Art teacher",
    kind: "character",
    color: "#8b3d88",
    build(kit: ModelKit) {
      const g = new THREE.Group();
      const rig = kit.person(g, {
        skin: "#c98b63",
        hair: "#231c1a",
        hairStyle: "ponytail",
        top: "#8b3d88",
        bottom: "#4a3f54",
        apron: "#f5efe2",
        hat: "beret",
        hatColor: "#b54896",
        pose: "hips",
      });
      // Paint dots on apron
      kit.sphere(rig.root, "#e84a3c", [-0.04, 0.46, 0.105], 0.018, { seg: 8, shadow: false });
      kit.sphere(rig.root, "#3b8fd9", [0.04, 0.41, 0.105], 0.02, { seg: 8, shadow: false });
      kit.sphere(rig.root, "#f0c230", [-0.01, 0.36, 0.105], 0.016, { seg: 8, shadow: false });
      // Wooden palette in left hand
      kit.cyl(rig.leftHand, "#c9965b", [0, -0.02, 0.04], 0.1, 0.1, 0.018, { seg: 16 });
      return g;
    },
  },
  {
    index: 3,
    name: "Librarian",
    kind: "character",
    color: "#2f7d5b",
    build(kit: ModelKit) {
      const g = new THREE.Group();
      const rig = kit.person(g, {
        skin: "#f6d4b8",
        hair: "#a65932",
        hairStyle: "long",
        top: "#2f7d5b",
        bottom: "#5c4c3e",
        glasses: true,
        pose: "forward",
      });
      // Open red storybook held in front
      kit.rbox(rig.leftHand, "#c93b42", [0.09, 0.02, 0.04], [0.22, 0.04, 0.16], 0.01);
      kit.box(rig.leftHand, "#fbf8ee", [0.09, 0.042, 0.04], [0.19, 0.018, 0.14], { shadow: false });
      return g;
    },
  },
  {
    index: 4,
    name: "School janitor",
    kind: "character",
    color: "#5a6e7f",
    build(kit: ModelKit) {
      const g = new THREE.Group();
      const rig = kit.person(g, {
        skin: "#d89c72",
        hair: "#7a7d84",
        top: "#5a6e7f",
        bottom: "#3d4d5c",
        hat: "cap",
        hatColor: "#425669",
        beard: "#7a7d84",
        build: "round",
        pose: "down",
      });
      // Push broom held at side
      kit.cyl(rig.rightHand, "#c49354", [0.04, 0.12, 0.02], 0.016, 0.016, 0.62, { seg: 8 });
      kit.rbox(rig.rightHand, "#a66d32", [0.04, -0.18, 0.02], [0.2, 0.05, 0.07], 0.01);
      kit.box(rig.rightHand, "#d9c282", [0.04, -0.23, 0.02], [0.19, 0.07, 0.06]);
      return g;
    },
  },
  {
    index: 5,
    name: "Class hamster",
    kind: "character",
    color: "#d9924c",
    build(kit: ModelKit) {
      const g = new THREE.Group();
      const q = kit.quadruped(g, {
        body: "#d9924c",
        belly: "#f7e6cf",
        ears: "round",
        tail: "short",
        snout: 0.2,
        nose: "#e88a96",
        sitting: true,
        size: 1.05,
      });
      // Chubby pink cheek puffs and a sunflower seed
      for (const s of [-1, 1]) {
        kit.sphere(q, "#f2b885", [s * 0.085, 0.36, 0.09], 0.042, { seg: 10 });
      }
      kit.sphere(q, "#3c3735", [0, 0.24, 0.16], 0.032, { scale: [0.7, 1.2, 0.5], seg: 10 });
      return g;
    },
  },
  {
    index: 6,
    name: "Classroom owl",
    kind: "character",
    color: "#7d563c",
    build(kit: ModelKit) {
      const g = new THREE.Group();
      const b = kit.bird(g, {
        body: "#7d563c",
        wing: "#5c3c28",
        beak: "#e8a528",
        tuft: true,
        size: 1.2,
      });
      // Tiny mortarboard cap on owl's head
      kit.box(b, "#262833", [0, 0.455, 0.08], [0.16, 0.018, 0.16], { rot: [0, Math.PI / 4, 0] });
      kit.cyl(b, "#e8b838", [0.07, 0.42, 0.08], 0.008, 0.012, 0.07, { seg: 6 });
      return g;
    },
  },

  // ---------------- 17 Objects ----------------
  {
    index: 7,
    name: "World globe",
    kind: "object",
    color: "#2b9fd9",
    build(kit: ModelKit) {
      const g = new THREE.Group();
      // Turned dark-wood pedestal
      kit.lathe(g, "#6e472b", [0, 0, 0], [[0.18, 0], [0.17, 0.04], [0.08, 0.07], [0.04, 0.16], [0.06, 0.2]]);
      // Brass meridian arc
      kit.torus(g, "#d4a438", [0, 0.44, 0], 0.26, 0.018, { arc: Math.PI, rot: [0, 0, -Math.PI / 2 - 0.32], mat: { metal: 0.4, rough: 0.35 } });
      // Globe sphere with continents
      const ball = kit.group(g, [0, 0.44, 0], [0, 0, -0.32]);
      kit.sphere(ball, "#2b9fd9", [0, 0, 0], 0.23, { seg: 22, mat: { rough: 0.4 } });
      kit.sphere(ball, "#57a855", [0.09, 0.08, 0.16], 0.085, { scale: [1.1, 0.85, 0.5], seg: 12 });
      kit.sphere(ball, "#57a855", [-0.11, -0.04, 0.15], 0.075, { scale: [0.8, 1.2, 0.5], seg: 12 });
      kit.sphere(ball, "#57a855", [0.02, 0.04, -0.18], 0.09, { scale: [1.2, 0.9, 0.4], seg: 12 });
      return g;
    },
  },
  {
    index: 8,
    name: "Red apple",
    kind: "object",
    color: "#e02430",
    build(kit: ModelKit) {
      const g = new THREE.Group();
      // Plump double-lobed apple silhouette
      kit.sphere(g, "#e02430", [0, 0.24, 0], 0.25, { scale: [1.06, 0.96, 1.04], seg: 24, mat: { rough: 0.28 } });
      kit.sphere(g, "#f2575f", [-0.09, 0.3, 0.16], 0.055, { scale: [0.7, 1.1, 0.4], seg: 10, shadow: false, mat: { rough: 0.2 } });
      // Stem
      kit.tube(g, "#6b4226", [[0, 0.44, 0], [0.02, 0.53, 0], [0.06, 0.59, 0.02]], 0.022);
      // Bright green leaf
      kit.sphere(g, "#48a842", [0.12, 0.53, 0.02], 0.085, { scale: [1.4, 0.35, 0.75], rot: [0, 0, 0.35], seg: 12 });
      return g;
    },
  },
  {
    index: 9,
    name: "Chalk box",
    kind: "object",
    color: "#f2e5b8",
    build(kit: ModelKit) {
      const g = new THREE.Group();
      // Main cardboard box
      kit.rbox(g, "#f2e5b8", [0, 0.18, 0], [0.46, 0.36, 0.3], 0.02);
      kit.box(g, "#346fa8", [0, 0.18, 0.152], [0.36, 0.18, 0.01], { shadow: false });
      kit.box(g, "#d95645", [0, 0.18, 0.158], [0.24, 0.06, 0.008], { shadow: false });
      // Open folded lid flap
      kit.rbox(g, "#e6d49c", [0, 0.41, -0.15], [0.46, 0.16, 0.03], 0.01, { rot: [-0.45, 0, 0] });
      // Pastel chalk sticks sticking up
      const chalks = [
        [-0.14, "#ffffff", 0.06],
        [-0.05, "#ffe066", -0.05],
        [0.04, "#ff99b8", 0.04],
        [0.13, "#7cd4f5", -0.08],
      ] as const;
      for (const [cx, col, tilt] of chalks) {
        kit.cyl(g, col, [cx, 0.42, 0.02], 0.028, 0.028, 0.24, { rot: [0, 0, tilt], seg: 10 });
      }
      return g;
    },
  },
  {
    index: 10,
    name: "School bag",
    kind: "object",
    color: "#e67a22",
    build(kit: ModelKit) {
      const g = new THREE.Group();
      // Main rounded backpack body
      kit.rbox(g, "#e67a22", [0, 0.31, 0], [0.46, 0.56, 0.28], 0.08);
      // Top flap & leather straps
      kit.rbox(g, "#cc6414", [0, 0.48, 0.02], [0.48, 0.2, 0.3], 0.05);
      kit.rbox(g, "#f29d38", [0, 0.18, 0.16], [0.32, 0.22, 0.08], 0.03);
      for (const s of [-0.12, 0.12]) {
        kit.box(g, "#6b4226", [s, 0.34, 0.15], [0.045, 0.32, 0.02]);
        kit.box(g, "#e6c24c", [s, 0.26, 0.165], [0.06, 0.05, 0.02], { shadow: false });
      }
      // Top carry handle
      kit.torus(g, "#6b4226", [0, 0.61, 0], 0.075, 0.02, { arc: Math.PI });
      return g;
    },
  },
  {
    index: 11,
    name: "Wooden ruler",
    kind: "object",
    color: "#d4a24c",
    build(kit: ModelKit) {
      const g = new THREE.Group();
      // Weighted brass desk stand
      kit.rbox(g, "#5e4328", [0, 0.04, 0], [0.46, 0.08, 0.22], 0.02);
      // Upright angled yellow-oak ruler
      const r = kit.group(g, [0, 0.42, 0], [0, 0, -0.22]);
      kit.rbox(r, "#d4a24c", [0, 0, 0], [0.15, 0.72, 0.035], 0.01);
      // Dark inch/cm hash marks along edge
      for (let i = -3; i <= 3; i += 1) {
        kit.box(r, "#2a2018", [-0.045, i * 0.09, 0.02], [0.05, 0.012, 0.008], { shadow: false });
      }
      // Brass protractor semicircle tucked beside it
      kit.torus(g, "#c99a32", [0.12, 0.14, 0.05], 0.14, 0.018, { arc: Math.PI, mat: { metal: 0.4, rough: 0.35 } });
      return g;
    },
  },
  {
    index: 12,
    name: "Bead abacus",
    kind: "object",
    color: "#b84b2a",
    build(kit: ModelKit) {
      const g = new THREE.Group();
      // Mahogany frame with feet
      kit.rbox(g, "#b84b2a", [0, 0.03, 0], [0.58, 0.06, 0.22], 0.015);
      kit.rbox(g, "#b84b2a", [0, 0.58, 0], [0.54, 0.05, 0.1], 0.015);
      for (const sx of [-0.25, 0.25]) {
        kit.rbox(g, "#b84b2a", [sx, 0.31, 0], [0.055, 0.56, 0.1], 0.015);
      }
      // 4 horizontal steel rods with colorful sliding beads
      const rowColors = ["#e84a3c", "#f2b82e", "#3da35d", "#3a7ec9"];
      for (let r = 0; r < 4; r += 1) {
        const y = 0.15 + r * 0.115;
        kit.cyl(g, "#9aa3ad", [0, y, 0], 0.01, 0.01, 0.46, { rot: [0, 0, Math.PI / 2], seg: 8 });
        for (let b = 0; b < 4; b += 1) {
          const bx = -0.16 + b * 0.085 + (b >= 2 ? 0.06 : 0);
          kit.sphere(g, rowColors[r]!, [bx, y, 0], 0.038, { scale: [0.75, 1, 1], seg: 12 });
        }
      }
      return g;
    },
  },
  {
    index: 13,
    name: "Microscope",
    kind: "object",
    color: "#c9d4de",
    build(kit: ModelKit) {
      const g = new THREE.Group();
      // Horseshoe base
      kit.rbox(g, "#343b46", [0, 0.04, 0], [0.34, 0.08, 0.42], 0.025);
      // Curved C-arm
      kit.tube(g, "#c9d4de", [[0, 0.08, -0.12], [0, 0.34, -0.18], [0, 0.56, -0.08], [0, 0.62, 0.04]], 0.042);
      // Black specimen stage
      kit.box(g, "#262b33", [0, 0.26, 0.04], [0.24, 0.03, 0.24]);
      kit.box(g, "#9cd4f5", [0, 0.28, 0.04], [0.16, 0.012, 0.06], { shadow: false });
      // Brass optical tube & eyepiece
      kit.cyl(g, "#d4a838", [0, 0.56, 0.06], 0.042, 0.048, 0.26, { rot: [0.22, 0, 0], seg: 14, mat: { metal: 0.45, rough: 0.3 } });
      kit.cyl(g, "#262b33", [0, 0.72, 0.095], 0.032, 0.032, 0.1, { rot: [0.22, 0, 0], seg: 12 });
      // Focus knobs
      kit.cyl(g, "#262b33", [0, 0.42, -0.12], 0.045, 0.045, 0.16, { rot: [0, 0, Math.PI / 2], seg: 12 });
      return g;
    },
  },
  {
    index: 14,
    name: "Paint pot",
    kind: "object",
    color: "#f0c419",
    build(kit: ModelKit) {
      const g = new THREE.Group();
      // Wide paint jar with bright yellow paint
      kit.cyl(g, "#f0c419", [0, 0.2, 0], 0.19, 0.21, 0.4, { seg: 20, mat: { rough: 0.3 } });
      kit.torus(g, "#f5d442", [0, 0.4, 0], 0.185, 0.03, { rot: [Math.PI / 2, 0, 0] });
      kit.box(g, "#fbf8ee", [0, 0.18, 0.2], [0.2, 0.16, 0.015], { shadow: false });
      // Two wooden paintbrushes sticking out
      kit.cyl(g, "#b86b35", [-0.05, 0.48, 0], 0.018, 0.014, 0.42, { rot: [0, 0, 0.22], seg: 10 });
      kit.cone(g, "#e03a4b", [-0.1, 0.69, 0], 0.04, 0.1, { rot: [0, 0, 0.22], seg: 10 });
      kit.cyl(g, "#3b7ec9", [0.06, 0.46, 0.02], 0.016, 0.012, 0.36, { rot: [0.1, 0, -0.25], seg: 10 });
      kit.cone(g, "#2da866", [0.11, 0.63, 0.04], 0.035, 0.09, { rot: [0.1, 0, -0.25], seg: 10 });
      return g;
    },
  },
  {
    index: 15,
    name: "Gold trophy",
    kind: "object",
    color: "#f5b82e",
    build(kit: ModelKit) {
      const g = new THREE.Group();
      // Stepped walnut plinth with brass plaque
      kit.rbox(g, "#593822", [0, 0.07, 0], [0.3, 0.14, 0.3], 0.02);
      kit.box(g, "#f5b82e", [0, 0.07, 0.155], [0.18, 0.07, 0.01], { shadow: false });
      // Lathed golden chalice cup
      kit.lathe(
        g,
        "#f5b82e",
        [0, 0.14, 0],
        [[0.11, 0], [0.05, 0.08], [0.04, 0.2], [0.16, 0.34], [0.21, 0.56], [0.19, 0.58]],
        { mat: { metal: 0.55, rough: 0.25 } },
      );
      // Twin curved trophy handles
      for (const s of [-1, 1]) {
        kit.torus(g, "#f5b82e", [s * 0.21, 0.54, 0], 0.09, 0.02, {
          arc: Math.PI,
          rot: [0, 0, -s * Math.PI / 2],
          mat: { metal: 0.55, rough: 0.25 },
        });
      }
      return g;
    },
  },
  {
    index: 16,
    name: "Alarm clock",
    kind: "object",
    color: "#24a89c",
    build(kit: ModelKit) {
      const g = new THREE.Group();
      // Brass feet
      for (const s of [-0.14, 0.14]) {
        kit.sphere(g, "#e0b23c", [s, 0.04, 0], 0.045, { seg: 10 });
      }
      // Round teal clock drum
      kit.cyl(g, "#24a89c", [0, 0.27, 0], 0.23, 0.23, 0.16, { rot: [Math.PI / 2, 0, 0], seg: 24 });
      kit.cyl(g, "#fffdf5", [0, 0.27, 0.082], 0.19, 0.19, 0.015, { rot: [Math.PI / 2, 0, 0], seg: 24 });
      // Clock hands
      kit.box(g, "#23262e", [0, 0.33, 0.098], [0.02, 0.13, 0.01], { shadow: false });
      kit.box(g, "#d93b3b", [0.05, 0.27, 0.102], [0.1, 0.016, 0.01], { shadow: false });
      // Twin brass bells & striker
      for (const s of [-1, 1]) {
        kit.dome(g, "#e0b23c", [s * 0.17, 0.47, 0], 0.085, { rot: [0, 0, -s * 0.45], mat: { metal: 0.45, rough: 0.3 } });
      }
      kit.cyl(g, "#e0b23c", [0, 0.53, 0], 0.015, 0.015, 0.08, { seg: 8 });
      return g;
    },
  },
  {
    index: 17,
    name: "Book stack",
    kind: "object",
    color: "#4a5ec4",
    build(kit: ModelKit) {
      const g = new THREE.Group();
      const books = [
        { y: 0.08, rot: 0.05, col: "#4a5ec4", w: 0.5, d: 0.36 },
        { y: 0.24, rot: -0.12, col: "#c43e52", w: 0.46, d: 0.34 },
        { y: 0.39, rot: 0.08, col: "#3d8f62", w: 0.42, d: 0.31 },
      ];
      for (const b of books) {
        const bg = kit.group(g, [0, b.y, 0], [0, b.rot, 0]);
        kit.rbox(bg, b.col, [0, 0, 0], [b.w, 0.15, b.d], 0.02);
        kit.box(bg, "#faf6ea", [0.02, 0, 0], [b.w - 0.04, 0.11, b.d - 0.04]);
        kit.box(bg, "#e6be4c", [-b.w / 2 - 0.004, 0, 0], [0.01, 0.03, b.d - 0.06], { shadow: false });
      }
      return g;
    },
  },
  {
    index: 18,
    name: "Pencil cup",
    kind: "object",
    color: "#e86ca3",
    build(kit: ModelKit) {
      const g = new THREE.Group();
      // Ceramic pink mug
      kit.cyl(g, "#e86ca3", [0, 0.18, 0], 0.15, 0.13, 0.36, { seg: 20 });
      kit.cyl(g, "#382b33", [0, 0.35, 0], 0.13, 0.13, 0.02, { seg: 16, shadow: false });
      // Pencils sticking out at varied angles
      const pencils = [
        [-0.05, 0.02, 0.16, "#f2c830"],
        [0.05, -0.02, -0.18, "#388ee0"],
        [0.0, 0.04, 0.06, "#48b062"],
        [-0.02, -0.05, -0.08, "#e8543c"],
      ] as const;
      for (const [px, pz, tilt, col] of pencils) {
        const p = kit.group(g, [px, 0.44, pz], [tilt * 0.5, 0, tilt]);
        kit.cyl(p, col, [0, 0, 0], 0.018, 0.018, 0.28, { seg: 8 });
        kit.cone(p, "#f2d2a2", [0, 0.175, 0], 0.018, 0.07, { seg: 8 });
      }
      return g;
    },
  },
  {
    index: 19,
    name: "Lunchbox",
    kind: "object",
    color: "#59b347",
    build(kit: ModelKit) {
      const g = new THREE.Group();
      // Retro green tin lunchbox
      kit.rbox(g, "#59b347", [0, 0.2, 0], [0.48, 0.38, 0.26], 0.04);
      kit.box(g, "#f5f2e6", [0, 0.2, 0.135], [0.34, 0.2, 0.01], { shadow: false });
      kit.box(g, "#d94c3d", [0, 0.2, 0.142], [0.22, 0.07, 0.008], { shadow: false });
      // Top handle & clasp
      kit.torus(g, "#f2e8cf", [0, 0.41, 0], 0.08, 0.022, { arc: Math.PI });
      kit.box(g, "#c9d4de", [0, 0.39, 0.135], [0.06, 0.05, 0.02], { mat: { metal: 0.5 } });
      return g;
    },
  },
  {
    index: 20,
    name: "Science flask",
    kind: "object",
    color: "#7a4ce0",
    build(kit: ModelKit) {
      const g = new THREE.Group();
      // Conical Erlenmeyer flask with glowing violet liquid
      kit.lathe(
        g,
        "#7a4ce0",
        [0, 0, 0],
        [[0.22, 0], [0.24, 0.05], [0.14, 0.3], [0.06, 0.42], [0.06, 0.56], [0.085, 0.58]],
        { mat: { rough: 0.22, emissive: "#5b2bc4", emissiveIntensity: 0.25 } },
      );
      // Rubber stopper & curved glass tube
      kit.cyl(g, "#38343c", [0, 0.61, 0], 0.058, 0.048, 0.08, { seg: 14 });
      kit.tube(g, "#d4eefc", [[0, 0.64, 0], [0, 0.74, 0], [0.1, 0.72, 0], [0.14, 0.58, 0]], 0.016);
      // Bubbles rising at neck
      kit.sphere(g, "#c7a8ff", [0.04, 0.36, 0.09], 0.032, { seg: 10, shadow: false });
      return g;
    },
  },
  {
    index: 21,
    name: "Magnifying glass",
    kind: "object",
    color: "#5c3822",
    build(kit: ModelKit) {
      const g = new THREE.Group();
      // Display base
      kit.cyl(g, "#8c613b", [0, 0.03, 0], 0.14, 0.16, 0.06, { seg: 18 });
      // Angled dark-walnut handle
      const mg = kit.group(g, [0, 0.06, 0], [0, 0, -0.18]);
      kit.cyl(mg, "#5c3822", [0, 0.16, 0], 0.035, 0.042, 0.32, { seg: 14 });
      kit.cyl(mg, "#e0b43c", [0, 0.33, 0], 0.042, 0.042, 0.05, { seg: 14, mat: { metal: 0.5 } });
      // Brass lens rim & cyan glass disc
      kit.torus(mg, "#e0b43c", [0, 0.52, 0], 0.17, 0.024, { mat: { metal: 0.5, rough: 0.3 } });
      kit.cyl(mg, "#9ce2f7", [0, 0.52, 0], 0.155, 0.155, 0.025, {
        rot: [Math.PI / 2, 0, 0],
        seg: 20,
        mat: { rough: 0.15, opacity: 0.75 },
      });
      return g;
    },
  },
  {
    index: 22,
    name: "Paper plane",
    kind: "object",
    color: "#90d4f7",
    build(kit: ModelKit) {
      const g = new THREE.Group();
      // Small wooden stand & wire arc
      kit.cyl(g, "#a67542", [0, 0.025, 0], 0.14, 0.16, 0.05, { seg: 16 });
      kit.tube(g, "#708090", [[0, 0.05, -0.08], [0, 0.24, -0.04], [0, 0.36, 0.04]], 0.012);
      // Crisp folded sky-blue glider wings & keel
      const p = kit.group(g, [0, 0.42, 0.02], [-0.28, 0, 0]);
      kit.extrude(p, "#90d4f7", [0, 0, 0], [[0, 0.26], [-0.24, -0.2], [-0.03, -0.14]], 0.02, {
        rot: [Math.PI / 2, 0, 0],
        bevel: 0.005,
      });
      kit.extrude(p, "#7cc4eb", [0, 0, 0], [[0, 0.26], [0.03, -0.14], [0.24, -0.2]], 0.02, {
        rot: [Math.PI / 2, 0, 0],
        bevel: 0.005,
      });
      kit.extrude(p, "#5aaad6", [0, -0.04, 0], [[0, 0.24], [0, -0.16], [-0.09, -0.16]], 0.015, {
        rot: [0, Math.PI / 2, 0],
        bevel: 0.004,
      });
      return g;
    },
  },
  {
    index: 23,
    name: "Telescope",
    kind: "object",
    color: "#1f4b6e",
    build(kit: ModelKit) {
      const g = new THREE.Group();
      // Wooden tripod legs
      for (let i = 0; i < 3; i += 1) {
        const a = (i / 3) * Math.PI * 2 + 0.5;
        kit.cyl(g, "#8c5b32", onRing(0.12, a, 0.22, 0, 0), 0.018, 0.018, 0.48, {
          rot: tiltToward(a, 0.38),
          seg: 8,
        });
      }
      // Brass mount yoke
      kit.cyl(g, "#d9a938", [0, 0.45, 0], 0.045, 0.045, 0.09, { seg: 12, mat: { metal: 0.5 } });
      // Deep Prussian blue refractor tube tilted skyward
      const tube = kit.group(g, [0, 0.54, 0], [-0.45, 0, 0]);
      kit.cyl(tube, "#1f4b6e", [0, 0, 0.05], 0.068, 0.052, 0.52, { rot: [Math.PI / 2, 0, 0], seg: 18 });
      kit.cyl(tube, "#d9a938", [0, 0, 0.31], 0.075, 0.072, 0.06, { rot: [Math.PI / 2, 0, 0], seg: 18, mat: { metal: 0.5 } });
      kit.cyl(tube, "#232830", [0, 0, -0.24], 0.032, 0.036, 0.1, { rot: [Math.PI / 2, 0, 0], seg: 12 });
      return g;
    },
  },
];
