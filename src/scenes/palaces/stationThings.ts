// Author: Prof Ash (ash@keyexchange.org)
import * as THREE from "three";
import type { ModelKit } from "../models.ts";
import type { ThingSpec } from "../palaceTypes.ts";
import { onRing } from "../geom.ts";

/** 24 characters and objects that belong in a Train Station. */
export const STATION_THINGS: readonly ThingSpec[] = [
  // ------------------------------------------------------------------ 8 Characters
  {
    index: 0,
    name: "Conductor",
    kind: "character",
    color: "#1e3a5f",
    build(kit: ModelKit) {
      const g = new THREE.Group();
      const p = kit.person(g, {
        skin: "#f1c7a5",
        hair: "#3c2e28",
        top: "#1e3a5f",
        bottom: "#172b47",
        hat: "conductor",
        hatColor: "#1e3a5f",
        pose: "wave",
        beard: "#3c2e28",
      });
      // Brass ticket punch in left hand
      kit.box(p.leftHand, "#d4a63c", [0, -0.02, 0.04], [0.05, 0.04, 0.1], { mat: { metal: 0.7, rough: 0.3 } });
      return g;
    },
  },
  {
    index: 1,
    name: "Traveller",
    kind: "character",
    color: "#c85a32",
    build(kit: ModelKit) {
      const g = new THREE.Group();
      const p = kit.person(g, {
        skin: "#d99b72",
        hair: "#241d1c",
        hairStyle: "long",
        top: "#c85a32",
        bottom: "#4a443f",
        hat: "beret",
        hatColor: "#8f3224",
        pose: "hips",
        dress: true,
      });
      kit.rbox(p.rightHand, "#6e4427", [0.02, -0.06, 0.03], [0.09, 0.12, 0.14], 0.02);
      return g;
    },
  },
  {
    index: 2,
    name: "Station porter",
    kind: "character",
    color: "#8b2635",
    build(kit: ModelKit) {
      const g = new THREE.Group();
      const p = kit.person(g, {
        skin: "#8d583b",
        hair: "#1d1a20",
        top: "#8b2635",
        bottom: "#2a2d36",
        hat: "cap",
        hatColor: "#8b2635",
        pose: "forward",
        build: "round",
      });
      kit.rbox(p.rightHand, "#c49a6c", [-0.14, -0.02, 0.08], [0.24, 0.16, 0.16], 0.02);
      return g;
    },
  },
  {
    index: 3,
    name: "Train driver",
    kind: "character",
    color: "#2d5a4c",
    build(kit: ModelKit) {
      const g = new THREE.Group();
      const p = kit.person(g, {
        skin: "#ecc1a0",
        hair: "#7a7d82",
        top: "#2d5a4c",
        bottom: "#23463b",
        hat: "cap",
        hatColor: "#2e353d",
        apron: "#1d3830",
        pose: "down",
      });
      // Long-spout brass oil can
      kit.cyl(p.rightHand, "#d4a63c", [0, -0.04, 0.05], 0.04, 0.05, 0.1, { seg: 12, mat: { metal: 0.7, rough: 0.3 } });
      kit.cone(p.rightHand, "#d4a63c", [0, 0.05, 0.09], 0.02, 0.12, { rot: [0.6, 0, 0], seg: 8 });
      return g;
    },
  },
  {
    index: 4,
    name: "Ticket clerk",
    kind: "character",
    color: "#6a4c93",
    build(kit: ModelKit) {
      const g = new THREE.Group();
      const p = kit.person(g, {
        skin: "#f3cdb0",
        hair: "#5a3825",
        hairStyle: "bun",
        top: "#6a4c93",
        bottom: "#303442",
        glasses: true,
        pose: "up",
      });
      kit.cyl(p.leftHand, "#f2d16b", [0, -0.03, 0.03], 0.04, 0.04, 0.07, { rot: [0, 0, Math.PI / 2], seg: 12 });
      return g;
    },
  },
  {
    index: 5,
    name: "City pigeon",
    kind: "character",
    color: "#7c8798",
    build(kit: ModelKit) {
      const g = new THREE.Group();
      kit.bird(g, {
        body: "#7c8798",
        wing: "#4f5969",
        beak: "#3a3d45",
        legs: "#d45d68",
        size: 1.18,
      });
      // Iridescent green neck collar
      kit.torus(g, "#348a72", [0, 0.35, 0.06], 0.085, 0.022, { rot: [Math.PI / 2, 0, 0] });
      return g;
    },
  },
  {
    index: 6,
    name: "Station cat",
    kind: "character",
    color: "#e69138",
    build(kit: ModelKit) {
      const g = new THREE.Group();
      kit.quadruped(g, {
        body: "#e69138",
        belly: "#fff2dc",
        ears: "pointy",
        tail: "long",
        sitting: true,
        snout: 0.18,
        nose: "#e57d7d",
        size: 1.15,
      });
      kit.torus(g, "#b8322a", [0, 0.34, 0.02], 0.095, 0.018, { rot: [Math.PI / 2, 0, 0] });
      kit.sphere(g, "#e3c16f", [0, 0.32, 0.12], 0.026, { seg: 10, mat: { metal: 0.7, rough: 0.25 } });
      return g;
    },
  },
  {
    index: 7,
    name: "Commuter dog",
    kind: "character",
    color: "#a6754b",
    build(kit: ModelKit) {
      const g = new THREE.Group();
      kit.quadruped(g, {
        body: "#a6754b",
        belly: "#e8cfa9",
        ears: "floppy",
        tail: "curl",
        snout: 0.6,
        legs: 1.05,
        size: 1.12,
      });
      kit.cone(g, "#d62828", [0, 0.31, 0.18], 0.085, 0.11, { rot: [Math.PI, 0, 0], seg: 6 });
      return g;
    },
  },

  // ------------------------------------------------------------------ 16 Objects
  {
    index: 8,
    name: "Leather suitcase",
    kind: "object",
    color: "#7a4424",
    build(kit: ModelKit) {
      const g = new THREE.Group();
      kit.rbox(g, "#7a4424", [0, 0.28, 0], [0.62, 0.44, 0.22], 0.04);
      // Leather straps
      for (const sx of [-0.18, 0.18]) {
        kit.box(g, "#4c2814", [sx, 0.28, 0], [0.055, 0.45, 0.235]);
        kit.box(g, "#d4a63c", [sx, 0.34, 0.12], [0.07, 0.06, 0.02], { mat: { metal: 0.7, rough: 0.3 } });
      }
      // Handle
      kit.torus(g, "#4c2814", [0, 0.51, 0], 0.09, 0.024, { arc: Math.PI });
      // Travel stickers
      kit.disc(g, "#3a86a8", [-0.04, 0.34, 0.115], 0.065, { rot: [Math.PI / 2, 0, 0] });
      kit.box(g, "#ecc03a", [0.07, 0.21, 0.115], [0.11, 0.07, 0.01], { rot: [0, 0, 0.2] });
      return g;
    },
  },
  {
    index: 9,
    name: "Brass lantern",
    kind: "object",
    color: "#d4a024",
    build(kit: ModelKit) {
      const g = new THREE.Group();
      kit.cyl(g, "#d4a024", [0, 0.07, 0], 0.18, 0.2, 0.14, { seg: 18, mat: { metal: 0.7, rough: 0.3 } });
      kit.cyl(g, "#fff0b5", [0, 0.28, 0], 0.13, 0.14, 0.28, {
        seg: 16,
        mat: { emissive: "#ffd566", emissiveIntensity: 0.75, rough: 0.2 },
      });
      for (let i = 0; i < 4; i += 1) {
        const a = (i * Math.PI) / 2;
        kit.cyl(g, "#b0821c", onRing(0.16, a, 0.28, 0, 0), 0.015, 0.015, 0.3, { seg: 8 });
      }
      kit.cone(g, "#d4a024", [0, 0.5, 0], 0.2, 0.16, { seg: 18, mat: { metal: 0.7, rough: 0.3 } });
      kit.torus(g, "#b0821c", [0, 0.62, 0], 0.09, 0.018, { arc: Math.PI });
      return g;
    },
  },
  {
    index: 10,
    name: "Signal whistle",
    kind: "object",
    color: "#c0c6cc",
    build(kit: ModelKit) {
      const g = new THREE.Group();
      // Coiled red lanyard base + curved hanging loop
      kit.torus(g, "#c83232", [0, 0.04, 0], 0.2, 0.028, { rot: [Math.PI / 2, 0, 0] });
      kit.cyl(g, "#c83232", [-0.04, 0.11, 0], 0.05, 0.07, 0.12, { seg: 14 });
      // Whistle drum + mouthpiece
      kit.cyl(g, "#c0c6cc", [-0.04, 0.31, 0], 0.16, 0.16, 0.17, {
        rot: [Math.PI / 2, 0, 0],
        seg: 20,
        mat: { metal: 0.85, rough: 0.22 },
      });
      kit.rbox(g, "#c0c6cc", [0.16, 0.38, 0], [0.24, 0.1, 0.14], 0.02, {
        rot: [0, 0, 0.18],
        mat: { metal: 0.85, rough: 0.22 },
      });
      kit.box(g, "#23262b", [0.06, 0.45, 0], [0.08, 0.03, 0.1], { shadow: false });
      kit.torus(g, "#d4a63c", [-0.22, 0.31, 0], 0.06, 0.016, { mat: { metal: 0.7, rough: 0.3 } });
      return g;
    },
  },
  {
    index: 11,
    name: "Folded newspaper",
    kind: "object",
    color: "#e8e2d2",
    build(kit: ModelKit) {
      const g = new THREE.Group();
      // Folded tent-standing broadsheet
      kit.rbox(g, "#e8e2d2", [0, 0.28, -0.07], [0.46, 0.56, 0.05], 0.015, { rot: [0.22, 0, 0] });
      kit.rbox(g, "#dcd5c4", [0, 0.28, 0.07], [0.46, 0.56, 0.05], 0.015, { rot: [-0.22, 0, 0] });
      // Bold masthead & printed columns
      kit.box(g, "#24272c", [0, 0.46, 0.055], [0.38, 0.06, 0.01], { rot: [-0.22, 0, 0], shadow: false });
      kit.box(g, "#4c5664", [-0.1, 0.33, 0.085], [0.16, 0.12, 0.01], { rot: [-0.22, 0, 0], shadow: false });
      for (const cy of [0.36, 0.3, 0.24, 0.18]) {
        kit.box(g, "#7d7a72", [0.1, cy, 0.115 - cy * 0.22], [0.15, 0.025, 0.01], { rot: [-0.22, 0, 0], shadow: false });
      }
      return g;
    },
  },
  {
    index: 12,
    name: "Coffee cup",
    kind: "object",
    color: "#f26444",
    build(kit: ModelKit) {
      const g = new THREE.Group();
      kit.cyl(g, "#f26444", [0, 0.24, 0], 0.17, 0.12, 0.44, { seg: 20 });
      kit.cyl(g, "#c49a6c", [0, 0.24, 0], 0.16, 0.145, 0.16, { seg: 20 });
      kit.cyl(g, "#faf7f0", [0, 0.48, 0], 0.185, 0.185, 0.05, { seg: 20 });
      kit.cyl(g, "#faf7f0", [0, 0.52, 0], 0.15, 0.16, 0.04, { seg: 20 });
      // Gentle steam curl
      kit.tube(g, "#ffffff", [[0, 0.55, 0], [0.04, 0.62, 0.02], [-0.03, 0.7, -0.01]], 0.018, {
        mat: { opacity: 0.7 },
        shadow: false,
      });
      return g;
    },
  },
  {
    index: 13,
    name: "Route map",
    kind: "object",
    color: "#3a86a8",
    build(kit: ModelKit) {
      const g = new THREE.Group();
      // Accordion-folded map panels
      kit.box(g, "#f5efe0", [-0.21, 0.3, 0.02], [0.22, 0.56, 0.03], { rot: [0, 0.38, 0] });
      kit.box(g, "#ebe3d0", [0, 0.3, -0.02], [0.22, 0.56, 0.03], { rot: [0, -0.38, 0] });
      kit.box(g, "#f5efe0", [0.21, 0.3, 0.02], [0.22, 0.56, 0.03], { rot: [0, 0.38, 0] });
      // Colored transit lines
      kit.tube(g, "#3a86a8", [[-0.28, 0.16, 0.08], [0, 0.34, 0.02], [0.28, 0.44, 0.08]], 0.018);
      kit.tube(g, "#d94a38", [[-0.25, 0.44, 0.08], [0, 0.28, 0.02], [0.25, 0.18, 0.08]], 0.016);
      kit.sphere(g, "#ecc03a", [0, 0.31, 0.03], 0.032, { seg: 10 });
      return g;
    },
  },
  {
    index: 14,
    name: "Pocket watch",
    kind: "object",
    color: "#e3c16f",
    build(kit: ModelKit) {
      const g = new THREE.Group();
      kit.cyl(g, "#5c3b23", [0, 0.04, 0], 0.18, 0.21, 0.08, { seg: 18 });
      kit.cyl(g, "#e3c16f", [0, 0.31, 0], 0.22, 0.22, 0.09, {
        rot: [Math.PI / 2, 0, 0],
        seg: 24,
        mat: { metal: 0.78, rough: 0.25 },
      });
      kit.cyl(g, "#fffdf5", [0, 0.31, 0.035], 0.18, 0.18, 0.03, { rot: [Math.PI / 2, 0, 0], seg: 20 });
      kit.box(g, "#1d1a22", [0, 0.36, 0.06], [0.025, 0.11, 0.015], { shadow: false });
      kit.box(g, "#1d1a22", [0.05, 0.31, 0.06], [0.1, 0.022, 0.015], { shadow: false });
      kit.torus(g, "#e3c16f", [0, 0.58, 0], 0.065, 0.016, { mat: { metal: 0.78, rough: 0.25 } });
      return g;
    },
  },
  {
    index: 15,
    name: "Train ticket",
    kind: "object",
    color: "#f0c45c",
    build(kit: ModelKit) {
      const g = new THREE.Group();
      kit.box(g, "#4c3c2e", [0, 0.03, 0], [0.56, 0.06, 0.18]);
      kit.rbox(g, "#f0c45c", [0, 0.26, 0], [0.64, 0.4, 0.06], 0.018);
      kit.box(g, "#c83232", [0, 0.35, 0.032], [0.58, 0.06, 0.01], { shadow: false });
      kit.box(g, "#23262b", [-0.08, 0.22, 0.032], [0.32, 0.045, 0.01], { shadow: false });
      kit.box(g, "#23262b", [0.18, 0.18, 0.032], [0.12, 0.12, 0.01], { shadow: false });
      return g;
    },
  },
  {
    index: 16,
    name: "Red signal flag",
    kind: "object",
    color: "#d62828",
    build(kit: ModelKit) {
      const g = new THREE.Group();
      kit.cyl(g, "#6e472b", [-0.12, 0.42, 0], 0.026, 0.03, 0.84, { seg: 12 });
      kit.sphere(g, "#d4a63c", [-0.12, 0.86, 0], 0.042, { seg: 12, mat: { metal: 0.7, rough: 0.3 } });
      kit.cyl(g, "#3b424c", [-0.12, 0.03, 0], 0.16, 0.18, 0.06, { seg: 16 });
      kit.rbox(g, "#d62828", [0.12, 0.62, 0], [0.44, 0.32, 0.035], 0.012, { rot: [0, 0.14, -0.06] });
      kit.box(g, "#ffffff", [0.12, 0.62, 0.02], [0.12, 0.32, 0.01], { rot: [0, 0.14, -0.06], shadow: false });
      return g;
    },
  },
  {
    index: 17,
    name: "Steam kettle",
    kind: "object",
    color: "#3f7d58",
    build(kit: ModelKit) {
      const g = new THREE.Group();
      kit.lathe(
        g,
        "#3f7d58",
        [0, 0, 0],
        [
          [0.0, 0.0],
          [0.24, 0.01],
          [0.26, 0.14],
          [0.21, 0.32],
          [0.14, 0.38],
        ],
        { mat: { rough: 0.3, metal: 0.25 } },
      );
      kit.dome(g, "#2a573c", [0, 0.37, 0], 0.13);
      kit.sphere(g, "#d4a63c", [0, 0.51, 0], 0.038, { seg: 10, mat: { metal: 0.7, rough: 0.3 } });
      kit.tube(g, "#3f7d58", [[0.18, 0.2, 0], [0.3, 0.32, 0], [0.36, 0.44, 0]], 0.038);
      kit.torus(g, "#23262b", [0, 0.45, 0], 0.19, 0.025, { arc: Math.PI });
      return g;
    },
  },
  {
    index: 18,
    name: "Brass bell",
    kind: "object",
    color: "#b87333",
    build(kit: ModelKit) {
      const g = new THREE.Group();
      kit.lathe(
        g,
        "#b87333",
        [0, 0, 0],
        [
          [0.22, 0.0],
          [0.19, 0.08],
          [0.14, 0.22],
          [0.11, 0.34],
          [0.04, 0.38],
        ],
        { mat: { metal: 0.8, rough: 0.26 } },
      );
      kit.sphere(g, "#8c521e", [0, 0.06, 0], 0.045, { seg: 10 });
      kit.cyl(g, "#4c2c18", [0, 0.52, 0], 0.038, 0.03, 0.28, { seg: 12 });
      kit.sphere(g, "#4c2c18", [0, 0.67, 0], 0.048, { seg: 12 });
      return g;
    },
  },
  {
    index: 19,
    name: "Travel backpack",
    kind: "object",
    color: "#4b6b3c",
    build(kit: ModelKit) {
      const g = new THREE.Group();
      kit.rbox(g, "#4b6b3c", [0, 0.3, 0], [0.42, 0.56, 0.24], 0.06);
      kit.rbox(g, "#3b562e", [0, 0.2, 0.13], [0.28, 0.22, 0.08], 0.03);
      kit.rbox(g, "#5d7d4b", [0, 0.52, 0.04], [0.4, 0.14, 0.22], 0.04);
      // Rolled blanket on top
      kit.cyl(g, "#d67a48", [0, 0.64, -0.02], 0.085, 0.085, 0.42, { rot: [0, 0, Math.PI / 2], seg: 14 });
      for (const sx of [-0.12, 0.12]) {
        kit.box(g, "#6e4427", [sx, 0.36, 0.13], [0.04, 0.42, 0.02]);
      }
      return g;
    },
  },
  {
    index: 20,
    name: "Umbrella",
    kind: "object",
    color: "#2b4c7e",
    build(kit: ModelKit) {
      const g = new THREE.Group();
      kit.cyl(g, "#3c424c", [0, 0.03, 0], 0.14, 0.16, 0.06, { seg: 14 });
      kit.cone(g, "#2b4c7e", [0, 0.38, 0], 0.11, 0.62, { rot: [Math.PI, 0, 0], seg: 12 });
      kit.cyl(g, "#d4a63c", [0, 0.38, 0], 0.075, 0.075, 0.04, { seg: 14, mat: { metal: 0.7, rough: 0.3 } });
      kit.cyl(g, "#6e4427", [0, 0.72, 0], 0.022, 0.022, 0.14, { seg: 10 });
      kit.torus(g, "#6e4427", [0.055, 0.79, 0], 0.055, 0.022, { arc: Math.PI });
      return g;
    },
  },
  {
    index: 21,
    name: "Parcel box",
    kind: "object",
    color: "#c49a6c",
    build(kit: ModelKit) {
      const g = new THREE.Group();
      kit.rbox(g, "#c49a6c", [0, 0.24, 0], [0.5, 0.48, 0.42], 0.025);
      kit.box(g, "#d63b3b", [0, 0.24, 0], [0.515, 0.05, 0.05]);
      kit.box(g, "#d63b3b", [0, 0.24, 0], [0.05, 0.495, 0.435]);
      kit.box(g, "#d63b3b", [0, 0.24, 0], [0.515, 0.495, 0.05]);
      kit.cyl(g, "#b82828", [0, 0.49, 0], 0.075, 0.075, 0.025, { seg: 14 });
      return g;
    },
  },
  {
    index: 22,
    name: "Camera",
    kind: "object",
    color: "#2e2e36",
    build(kit: ModelKit) {
      const g = new THREE.Group();
      kit.rbox(g, "#2e2e36", [0, 0.22, 0], [0.54, 0.34, 0.22], 0.03);
      kit.rbox(g, "#c8ced4", [0, 0.36, 0], [0.52, 0.09, 0.2], 0.02, { mat: { metal: 0.75, rough: 0.28 } });
      kit.cyl(g, "#adb5bd", [0, 0.21, 0.14], 0.12, 0.13, 0.14, {
        rot: [Math.PI / 2, 0, 0],
        seg: 20,
        mat: { metal: 0.75, rough: 0.25 },
      });
      kit.cyl(g, "#1d2d44", [0, 0.21, 0.21], 0.085, 0.085, 0.03, {
        rot: [Math.PI / 2, 0, 0],
        seg: 16,
        mat: { rough: 0.15, metal: 0.5 },
      });
      kit.rbox(g, "#2e2e36", [0, 0.44, 0], [0.16, 0.08, 0.14], 0.015);
      return g;
    },
  },
  {
    index: 23,
    name: "Thermos flask",
    kind: "object",
    color: "#d96b96",
    build(kit: ModelKit) {
      const g = new THREE.Group();
      kit.cyl(g, "#d96b96", [0, 0.32, 0], 0.11, 0.115, 0.6, { seg: 20 });
      kit.cyl(g, "#f5efe0", [0, 0.32, 0], 0.118, 0.118, 0.14, { seg: 20 });
      kit.cyl(g, "#adb5bd", [0, 0.65, 0], 0.1, 0.11, 0.09, { seg: 20, mat: { metal: 0.75, rough: 0.25 } });
      kit.dome(g, "#adb5bd", [0, 0.695, 0], 0.1, { mat: { metal: 0.75, rough: 0.25 } });
      kit.torus(g, "#2e353d", [0.12, 0.34, 0], 0.1, 0.018, { arc: Math.PI, rot: [0, 0, -Math.PI / 2] });
      return g;
    },
  },
];
