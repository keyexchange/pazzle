// Author: Prof Ash (ash@keyexchange.org)
import * as THREE from "three";
import type { ModelKit } from "../models.ts";
import type { ThingSpec } from "../palaceTypes.ts";
import { onCircleXY } from "../geom.ts";

export const OFFICE_THINGS: readonly ThingSpec[] = [
  // ---------------- 7 Characters ----------------
  {
    index: 0,
    name: "Receptionist",
    kind: "character",
    color: "#267a78",
    build(kit: ModelKit) {
      const g = new THREE.Group();
      const rig = kit.person(g, {
        skin: "#f2c6a0",
        hair: "#362720",
        hairStyle: "bun",
        top: "#267a78",
        bottom: "#2c3440",
        dress: true,
        pose: "wave",
      });
      // Slim headset arc + mic boom
      kit.torus(rig.root, "#23262e", [0, 0.76, 0], 0.125, 0.012, { arc: Math.PI });
      kit.sphere(rig.root, "#23262e", [0.12, 0.74, 0.02], 0.028, { seg: 10 });
      kit.tube(rig.root, "#23262e", [[0.12, 0.73, 0.03], [0.09, 0.7, 0.11], [0.03, 0.69, 0.13]], 0.008);
      return g;
    },
  },
  {
    index: 1,
    name: "Office manager",
    kind: "character",
    color: "#384b7a",
    build(kit: ModelKit) {
      const g = new THREE.Group();
      const rig = kit.person(g, {
        skin: "#d89c72",
        hair: "#5c4a3e",
        hairStyle: "short",
        top: "#384b7a",
        bottom: "#2b3242",
        glasses: true,
        pose: "forward",
      });
      // White shirt V & red tie
      kit.box(rig.root, "#fbfaf7", [0, 0.52, 0.092], [0.07, 0.12, 0.015], { shadow: false });
      kit.box(rig.root, "#c93838", [0, 0.46, 0.1], [0.032, 0.16, 0.012], { shadow: false });
      // Wooden clipboard in right hand
      kit.rbox(rig.rightHand, "#a6713c", [0, 0.02, 0.04], [0.16, 0.22, 0.02], 0.008);
      kit.box(rig.rightHand, "#fffef8", [0, 0.01, 0.055], [0.13, 0.17, 0.008], { shadow: false });
      return g;
    },
  },
  {
    index: 2,
    name: "Bike courier",
    kind: "character",
    color: "#e05a2b",
    build(kit: ModelKit) {
      const g = new THREE.Group();
      const rig = kit.person(g, {
        skin: "#e8b48c",
        hair: "#241e1b",
        top: "#e05a2b",
        bottom: "#353b45",
        hat: "helmet",
        hatColor: "#f2c230",
        pose: "forward",
      });
      // Cardboard parcel held in front
      kit.rbox(rig.leftHand, "#c4945e", [0.11, 0.02, 0.06], [0.24, 0.18, 0.18], 0.015);
      kit.box(rig.leftHand, "#946b3e", [0.11, 0.112, 0.06], [0.24, 0.012, 0.04], { shadow: false });
      return g;
    },
  },
  {
    index: 3,
    name: "Designer",
    kind: "character",
    color: "#9e3b76",
    build(kit: ModelKit) {
      const g = new THREE.Group();
      const rig = kit.person(g, {
        skin: "#f4cfb4",
        hair: "#2b2024",
        hairStyle: "ponytail",
        top: "#9e3b76",
        bottom: "#384152",
        pose: "hips",
      });
      // Rolled cyan blueprint tube tucked in right hand
      kit.cyl(rig.rightHand, "#64b5e8", [0.02, 0.02, 0.03], 0.036, 0.036, 0.34, { rot: [0.3, 0, 0.25], seg: 12 });
      kit.cyl(rig.rightHand, "#faf8f4", [0.02, 0.02, 0.03], 0.026, 0.026, 0.35, { rot: [0.3, 0, 0.25], seg: 10 });
      return g;
    },
  },
  {
    index: 4,
    name: "Engineer",
    kind: "character",
    color: "#4a7c3a",
    build(kit: ModelKit) {
      const g = new THREE.Group();
      const rig = kit.person(g, {
        skin: "#c48a62",
        hair: "#1f1b19",
        top: "#4a7c3a",
        bottom: "#394454",
        hat: "beanie",
        hatColor: "#d9923b",
        beard: "#1f1b19",
        build: "round",
        pose: "down",
      });
      // Silver tablet in left hand
      kit.rbox(rig.leftHand, "#cbd5e1", [0, 0, 0.04], [0.18, 0.14, 0.02], 0.008);
      kit.box(rig.leftHand, "#46a8e0", [0, 0, 0.052], [0.15, 0.11, 0.008], { shadow: false });
      return g;
    },
  },
  {
    index: 5,
    name: "Office dog",
    kind: "character",
    color: "#c98842",
    build(kit: ModelKit) {
      const g = new THREE.Group();
      const dog = kit.quadruped(g, {
        body: "#c98842",
        belly: "#f7ead5",
        ears: "floppy",
        tail: "curl",
        snout: 0.45,
        size: 1.05,
        legs: 0.9,
      });
      // Bright red collar with gold tag
      kit.torus(dog, "#d93232", [0, 0.34, 0.14], 0.095, 0.018, { rot: [Math.PI / 2 - 0.35, 0, 0] });
      kit.sphere(dog, "#f5c238", [0, 0.26, 0.22], 0.024, { seg: 10 });
      return g;
    },
  },
  {
    index: 6,
    name: "Window pigeon",
    kind: "character",
    color: "#7d8ea3",
    build(kit: ModelKit) {
      const g = new THREE.Group();
      // Small stone windowsill plinth
      kit.rbox(g, "#b8b3a8", [0, 0.04, 0], [0.34, 0.08, 0.28], 0.015);
      const b = kit.bird(g, {
        body: "#7d8ea3",
        wing: "#58687a",
        beak: "#d99d4a",
        legs: "#d4736c",
        size: 1.15,
      });
      b.position.y = 0.08;
      // Iridescent teal neckband
      kit.torus(b, "#2ca88d", [0, 0.3, 0.06], 0.068, 0.018, { rot: [Math.PI / 2, 0, 0] });
      return g;
    },
  },

  // ---------------- 17 Objects ----------------
  {
    index: 7,
    name: "Laptop",
    kind: "object",
    color: "#b8c4d0",
    build(kit: ModelKit) {
      const g = new THREE.Group();
      // Angled desk riser so laptop is tall & readable
      kit.rbox(g, "#4b5563", [0, 0.06, -0.04], [0.44, 0.12, 0.32], 0.02);
      // Aluminum base deck
      kit.rbox(g, "#b8c4d0", [0, 0.14, 0.02], [0.54, 0.035, 0.38], 0.01, { mat: { metal: 0.4, rough: 0.35 } });
      kit.box(g, "#343b46", [0, 0.16, 0.0], [0.44, 0.01, 0.2], { shadow: false });
      kit.box(g, "#8c99a6", [0, 0.16, 0.14], [0.14, 0.008, 0.08], { shadow: false });
      // Open screen lid
      const lid = kit.group(g, [0, 0.16, -0.15], [-0.26, 0, 0]);
      kit.rbox(lid, "#b8c4d0", [0, 0.19, 0], [0.54, 0.38, 0.028], 0.01, { mat: { metal: 0.4, rough: 0.35 } });
      kit.box(lid, "#232830", [0, 0.19, 0.016], [0.49, 0.33, 0.008], { shadow: false });
      kit.box(lid, "#58c4eb", [0, 0.19, 0.022], [0.45, 0.29, 0.006], {
        shadow: false,
        mat: { emissive: "#40b4de", emissiveIntensity: 0.45 },
      });
      return g;
    },
  },
  {
    index: 8,
    name: "Red stapler",
    kind: "object",
    color: "#d92332",
    build(kit: ModelKit) {
      const g = new THREE.Group();
      // Weighted black rubber base
      kit.rbox(g, "#2a2d35", [0, 0.04, 0], [0.22, 0.08, 0.56], 0.02);
      // Chrome anvil plate & hinge block
      kit.box(g, "#cbd5e1", [0, 0.09, 0.16], [0.12, 0.025, 0.14], { mat: { metal: 0.6, rough: 0.25 } });
      kit.rbox(g, "#3c424f", [0, 0.16, -0.2], [0.16, 0.2, 0.12], 0.02);
      // Iconic crimson top arm angled upward slightly
      const arm = kit.group(g, [0, 0.24, -0.18], [-0.22, 0, 0]);
      kit.rbox(arm, "#d92332", [0, 0.08, 0.24], [0.18, 0.14, 0.54], 0.03, { mat: { rough: 0.32 } });
      kit.box(arm, "#cbd5e1", [0, 0.0, 0.22], [0.13, 0.06, 0.46], { mat: { metal: 0.5, rough: 0.3 } });
      // Standing staple strip accent on front
      kit.rbox(g, "#e63946", [0, 0.36, 0.06], [0.16, 0.06, 0.2], 0.02);
      return g;
    },
  },
  {
    index: 9,
    name: "Coffee mug",
    kind: "object",
    color: "#f2c230",
    build(kit: ModelKit) {
      const g = new THREE.Group();
      // Warm ceramic mug body
      kit.cyl(g, "#f2c230", [0, 0.17, 0], 0.17, 0.16, 0.34, { seg: 24, mat: { rough: 0.32 } });
      // Dark espresso surface inside
      kit.cyl(g, "#422718", [0, 0.33, 0], 0.145, 0.145, 0.02, { seg: 20, shadow: false });
      // D-handle
      kit.torus(g, "#f2c230", [0.18, 0.18, 0], 0.1, 0.028, { arc: Math.PI, rot: [0, 0, -Math.PI / 2] });
      // White curling steam wisps
      kit.tube(g, "#f5f5f5", [[-0.04, 0.36, 0], [-0.07, 0.44, 0.02], [-0.02, 0.51, 0]], 0.016, { shadow: false });
      kit.tube(g, "#f5f5f5", [[0.05, 0.36, -0.02], [0.08, 0.42, 0], [0.04, 0.48, 0.02]], 0.014, { shadow: false });
      return g;
    },
  },
  {
    index: 10,
    name: "Potted fern",
    kind: "object",
    color: "#2f9e53",
    build(kit: ModelKit) {
      const g = new THREE.Group();
      // Terracotta pot & rim
      kit.cyl(g, "#c96a42", [0, 0.14, 0], 0.19, 0.14, 0.28, { seg: 20 });
      kit.cyl(g, "#b85c35", [0, 0.27, 0], 0.21, 0.2, 0.05, { seg: 20 });
      kit.cyl(g, "#4f3726", [0, 0.285, 0], 0.18, 0.18, 0.02, { seg: 16, shadow: false });
      // Arching emerald fern fronds
      for (let i = 0; i < 7; i += 1) {
        const a = (i / 7) * Math.PI * 2;
        const frond = kit.group(g, [0, 0.3, 0], [0, a, 0]);
        kit.sphere(frond, i % 2 === 0 ? "#2f9e53" : "#44b868", [0.16, 0.18, 0], 0.12, {
          scale: [1.5, 0.45, 0.75],
          rot: [0, 0, 0.5],
          seg: 12,
        });
      }
      kit.sphere(g, "#4dc472", [0, 0.48, 0], 0.13, { scale: [1, 1.3, 1], seg: 12 });
      return g;
    },
  },
  {
    index: 11,
    name: "Desk lamp",
    kind: "object",
    color: "#2b6de0",
    build(kit: ModelKit) {
      const g = new THREE.Group();
      // Weighted circular base
      kit.cyl(g, "#2b6de0", [0, 0.035, 0], 0.17, 0.19, 0.07, { seg: 20 });
      // Articulated twin arms
      kit.cyl(g, "#cbd5e1", [-0.04, 0.21, -0.04], 0.018, 0.018, 0.32, { rot: [0.25, 0, 0.2], seg: 10, mat: { metal: 0.5 } });
      kit.sphere(g, "#343b46", [-0.08, 0.36, -0.08], 0.036, { seg: 10 });
      kit.cyl(g, "#cbd5e1", [0.02, 0.5, -0.01], 0.018, 0.018, 0.3, { rot: [-0.45, 0, -0.45], seg: 10, mat: { metal: 0.5 } });
      // Cone shade & glowing warm bulb
      const head = kit.group(g, [0.14, 0.58, 0.08], [0.55, 0, -0.35]);
      kit.cone(head, "#2b6de0", [0, 0, 0], 0.17, 0.2, { seg: 20 });
      kit.sphere(head, "#fff2b8", [0, -0.08, 0], 0.065, {
        seg: 12,
        shadow: false,
        mat: { emissive: "#ffe082", emissiveIntensity: 0.9 },
      });
      return g;
    },
  },
  {
    index: 12,
    name: "Filing box",
    kind: "object",
    color: "#d4a86a",
    build(kit: ModelKit) {
      const g = new THREE.Group();
      // Kraft banker's archive box
      kit.rbox(g, "#d4a86a", [0, 0.21, 0], [0.46, 0.42, 0.36], 0.02);
      kit.box(g, "#3b4252", [0, 0.24, 0.182], [0.16, 0.05, 0.01], { shadow: false });
      kit.box(g, "#faf6ee", [0, 0.14, 0.182], [0.24, 0.1, 0.008], { shadow: false });
      // Colored manila folder tabs sticking out the open top
      kit.box(g, "#f2c230", [-0.08, 0.46, -0.08], [0.36, 0.12, 0.03]);
      kit.box(g, "#4da86b", [0.04, 0.48, 0.0], [0.36, 0.14, 0.03]);
      kit.box(g, "#e86a58", [-0.04, 0.45, 0.08], [0.36, 0.1, 0.03]);
      return g;
    },
  },
  {
    index: 13,
    name: "Water cooler bottle",
    kind: "object",
    color: "#4fc3f7",
    build(kit: ModelKit) {
      const g = new THREE.Group();
      // White dispenser collar base
      kit.cyl(g, "#f2f4f7", [0, 0.06, 0], 0.21, 0.22, 0.12, { seg: 20 });
      // Translucent-look sky-blue 5-gallon jug
      kit.lathe(
        g,
        "#4fc3f7",
        [0, 0.12, 0],
        [[0.2, 0], [0.22, 0.06], [0.22, 0.44], [0.16, 0.56], [0.07, 0.62], [0.07, 0.68]],
        { mat: { rough: 0.18, emissive: "#2998cc", emissiveIntensity: 0.2 } },
      );
      // Ribbed jug rings & white cap
      for (const ry of [0.26, 0.42]) {
        kit.torus(g, "#81d4fa", [0, ry, 0], 0.222, 0.015, { rot: [Math.PI / 2, 0, 0] });
      }
      kit.cyl(g, "#ffffff", [0, 0.82, 0], 0.08, 0.08, 0.05, { seg: 16 });
      return g;
    },
  },
  {
    index: 14,
    name: "Office printer",
    kind: "object",
    color: "#e6e2d8",
    build(kit: ModelKit) {
      const g = new THREE.Group();
      // Main ivory body
      kit.rbox(g, "#e6e2d8", [0, 0.19, 0], [0.56, 0.36, 0.44], 0.03);
      // Dark scanner lid & control panel
      kit.rbox(g, "#424a57", [0, 0.38, -0.02], [0.54, 0.05, 0.4], 0.015);
      kit.box(g, "#34d399", [0.18, 0.32, 0.225], [0.04, 0.04, 0.01], { shadow: false, mat: { emissive: "#34d399", emissiveIntensity: 0.7 } });
      // Paper tray & printed sheet poking out
      kit.box(g, "#2a303a", [0, 0.16, 0.22], [0.34, 0.12, 0.04]);
      kit.box(g, "#ffffff", [0, 0.18, 0.29], [0.28, 0.015, 0.22], { rot: [0.15, 0, 0] });
      // Upright paper feeder sheet in back
      kit.box(g, "#ffffff", [0, 0.46, -0.14], [0.3, 0.18, 0.018], { rot: [-0.25, 0, 0] });
      return g;
    },
  },
  {
    index: 15,
    name: "Headset",
    kind: "object",
    color: "#32303b",
    build(kit: ModelKit) {
      const g = new THREE.Group();
      // Wooden headphone stand
      kit.cyl(g, "#b07d4b", [0, 0.025, 0], 0.15, 0.16, 0.05, { seg: 18 });
      kit.cyl(g, "#b07d4b", [0, 0.31, 0], 0.024, 0.028, 0.54, { seg: 10 });
      kit.rbox(g, "#b07d4b", [0, 0.58, 0], [0.1, 0.035, 0.08], 0.01);
      // Over-ear headband & plush earcups
      kit.torus(g, "#32303b", [0, 0.4, 0], 0.2, 0.028, { arc: Math.PI });
      for (const s of [-1, 1]) {
        kit.cyl(g, "#32303b", [s * 0.2, 0.34, 0], 0.095, 0.095, 0.075, { rot: [0, 0, Math.PI / 2], seg: 18 });
        kit.torus(g, "#64748b", [s * 0.165, 0.34, 0], 0.078, 0.022, { rot: [0, Math.PI / 2, 0] });
      }
      // Boom mic
      kit.tube(g, "#94a3b8", [[0.2, 0.29, 0.04], [0.16, 0.24, 0.14], [0.06, 0.23, 0.18]], 0.012);
      return g;
    },
  },
  {
    index: 16,
    name: "Briefcase",
    kind: "object",
    color: "#6e3c22",
    build(kit: ModelKit) {
      const g = new THREE.Group();
      // Chestnut leather case body
      kit.rbox(g, "#6e3c22", [0, 0.23, 0], [0.56, 0.42, 0.2], 0.035);
      // Brass clasps & corner trim
      for (const s of [-0.15, 0.15]) {
        kit.box(g, "#e0b43c", [s, 0.34, 0.105], [0.06, 0.07, 0.02], { mat: { metal: 0.5 } });
      }
      kit.box(g, "#4f2a17", [0, 0.34, 0], [0.57, 0.025, 0.21]);
      // Top carry handle
      kit.torus(g, "#4f2a17", [0, 0.46, 0], 0.085, 0.024, { arc: Math.PI });
      return g;
    },
  },
  {
    index: 17,
    name: "Desk calendar",
    kind: "object",
    color: "#e85d8a",
    build(kit: ModelKit) {
      const g = new THREE.Group();
      // Coral A-frame stand
      kit.rbox(g, "#e85d8a", [0, 0.24, 0.07], [0.42, 0.48, 0.04], 0.015, { rot: [-0.24, 0, 0] });
      kit.rbox(g, "#c74872", [0, 0.24, -0.07], [0.42, 0.48, 0.04], 0.015, { rot: [0.24, 0, 0] });
      // White calendar page & red circled date
      kit.box(g, "#fffdf8", [0, 0.22, 0.1], [0.34, 0.32, 0.015], { rot: [-0.24, 0, 0], shadow: false });
      kit.torus(g, "#d93232", [0.05, 0.2, 0.115], 0.045, 0.01, { rot: [-0.24, 0, 0], shadow: false });
      // Spiral binding rings along top
      for (let i = -2; i <= 2; i += 1) {
        kit.torus(g, "#cbd5e1", [i * 0.075, 0.48, 0], 0.028, 0.008, { rot: [0, Math.PI / 2, 0] });
      }
      return g;
    },
  },
  {
    index: 18,
    name: "Tape dispenser",
    kind: "object",
    color: "#7e4bd9",
    build(kit: ModelKit) {
      const g = new THREE.Group();
      // Weighted violet snail-shaped dispenser body
      kit.rbox(g, "#7e4bd9", [0, 0.12, 0], [0.22, 0.22, 0.46], 0.04);
      kit.cyl(g, "#7e4bd9", [0, 0.26, -0.06], 0.16, 0.16, 0.22, { rot: [0, 0, Math.PI / 2], seg: 20 });
      // Translucent-look tape roll & hub
      kit.torus(g, "#f2e5b8", [0, 0.26, -0.06], 0.12, 0.045, { rot: [0, Math.PI / 2, 0] });
      kit.cyl(g, "#343b46", [0, 0.26, -0.06], 0.07, 0.07, 0.24, { rot: [0, 0, Math.PI / 2], seg: 14 });
      // Serrated chrome cutter blade at front
      kit.box(g, "#cbd5e1", [0, 0.23, 0.21], [0.16, 0.05, 0.02], { mat: { metal: 0.6, rough: 0.25 } });
      return g;
    },
  },
  {
    index: 19,
    name: "Espresso pot",
    kind: "object",
    color: "#c95d38",
    build(kit: ModelKit) {
      const g = new THREE.Group();
      // Faceted copper-terracotta moka pot body
      kit.cyl(g, "#c95d38", [0, 0.14, 0], 0.12, 0.18, 0.28, { seg: 8, mat: { metal: 0.45, rough: 0.3 } });
      kit.cyl(g, "#b34d2b", [0, 0.29, 0], 0.13, 0.13, 0.04, { seg: 8, mat: { metal: 0.45 } });
      kit.cyl(g, "#c95d38", [0, 0.44, 0], 0.16, 0.11, 0.28, { seg: 8, mat: { metal: 0.45, rough: 0.3 } });
      // Lid & black knob
      kit.cone(g, "#d9724e", [0, 0.62, 0], 0.15, 0.1, { seg: 8, mat: { metal: 0.45 } });
      kit.sphere(g, "#23262e", [0, 0.69, 0], 0.038, { seg: 10 });
      // Black curved handle & pouring spout
      kit.torus(g, "#23262e", [0.17, 0.42, 0], 0.11, 0.022, { arc: Math.PI, rot: [0, 0, -Math.PI / 2] });
      kit.cone(g, "#c95d38", [-0.17, 0.52, 0], 0.04, 0.12, { rot: [0, 0, 0.9], seg: 8 });
      return g;
    },
  },
  {
    index: 20,
    name: "Wall clock",
    kind: "object",
    color: "#f5f0e1",
    build(kit: ModelKit) {
      const g = new THREE.Group();
      // Small brass easel feet
      for (const s of [-0.14, 0.14]) {
        kit.cyl(g, "#d4a438", [s, 0.05, 0], 0.025, 0.03, 0.1, { seg: 10 });
      }
      // Cream & brass studio clock face
      kit.cyl(g, "#d4a438", [0, 0.32, 0], 0.28, 0.28, 0.1, { rot: [Math.PI / 2, 0, 0], seg: 28, mat: { metal: 0.45 } });
      kit.cyl(g, "#f5f0e1", [0, 0.32, 0.052], 0.24, 0.24, 0.015, { rot: [Math.PI / 2, 0, 0], seg: 28 });
      // Hands & 12-hour tick
      kit.box(g, "#23262e", [0, 0.4, 0.068], [0.024, 0.16, 0.01], { shadow: false });
      kit.box(g, "#23262e", [0.07, 0.32, 0.068], [0.14, 0.02, 0.01], { shadow: false });
      kit.box(g, "#d93232", [-0.06, 0.27, 0.072], [0.14, 0.012, 0.008], { rot: [0, 0, 0.5], shadow: false });
      return g;
    },
  },
  {
    index: 21,
    name: "Umbrella stand",
    kind: "object",
    color: "#1f594c",
    build(kit: ModelKit) {
      const g = new THREE.Group();
      // Deep forest-green ceramic cylinder
      kit.cyl(g, "#1f594c", [0, 0.22, 0], 0.16, 0.15, 0.44, { seg: 20, mat: { rough: 0.35 } });
      kit.torus(g, "#d4a438", [0, 0.44, 0], 0.16, 0.016, { rot: [Math.PI / 2, 0, 0] });
      // Folded sunny-yellow umbrella with curved wood crook handle
      kit.cone(g, "#f2c230", [-0.03, 0.42, 0.02], 0.075, 0.48, { rot: [Math.PI, 0, 0.12], seg: 12 });
      kit.cyl(g, "#8c5b32", [-0.05, 0.62, 0.02], 0.016, 0.016, 0.24, { rot: [0, 0, 0.12], seg: 8 });
      kit.torus(g, "#8c5b32", [-0.02, 0.74, 0.02], 0.055, 0.018, { arc: Math.PI });
      return g;
    },
  },
  {
    index: 22,
    name: "Keycard lanyard",
    kind: "object",
    color: "#eb8c24",
    build(kit: ModelKit) {
      const g = new THREE.Group();
      // Badge stand base & upright post
      kit.rbox(g, "#343b46", [0, 0.03, 0], [0.3, 0.06, 0.2], 0.015);
      kit.cyl(g, "#94a3b8", [0, 0.32, -0.03], 0.016, 0.016, 0.56, { seg: 8 });
      // Orange lanyard strap loop
      kit.torus(g, "#eb8c24", [0, 0.47, 0.02], 0.12, 0.022, { scale: [0.85, 1.3, 0.5] });
      // White corporate ID badge hanging from clip
      kit.rbox(g, "#ffffff", [0, 0.22, 0.04], [0.22, 0.28, 0.025], 0.015);
      kit.box(g, "#eb8c24", [0, 0.32, 0.056], [0.2, 0.05, 0.008], { shadow: false });
      kit.box(g, "#3b82f6", [-0.04, 0.21, 0.056], [0.08, 0.09, 0.008], { shadow: false });
      return g;
    },
  },
  {
    index: 23,
    name: "Desk fan",
    kind: "object",
    color: "#8c9c4a",
    build(kit: ModelKit) {
      const g = new THREE.Group();
      // Retro olive-green metal base & neck
      kit.cyl(g, "#8c9c4a", [0, 0.04, 0], 0.16, 0.19, 0.08, { seg: 20 });
      kit.cyl(g, "#8c9c4a", [0, 0.19, -0.02], 0.038, 0.045, 0.24, { seg: 12 });
      // Motor housing & wire guard ring
      kit.cyl(g, "#6e7d38", [0, 0.4, -0.05], 0.08, 0.09, 0.16, { rot: [Math.PI / 2, 0, 0], seg: 16 });
      kit.torus(g, "#cbd5e1", [0, 0.4, 0.05], 0.22, 0.016, { mat: { metal: 0.5 } });
      // Four copper fan blades
      for (let i = 0; i < 4; i += 1) {
        const a = (i / 4) * Math.PI * 2 + 0.4;
        kit.sphere(g, "#d48c42", onCircleXY(0.1, a, 0, 0.4, 0.05), 0.075, {
          scale: [1.1, 0.55, 0.2],
          rot: [0, 0, a],
          seg: 10,
        });
      }
      kit.sphere(g, "#d48c42", [0, 0.4, 0.07], 0.042, { seg: 12 });
      return g;
    },
  },
];
