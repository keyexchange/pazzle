/**
 * 24 distinct characters and objects for Museum Hall (palace 8).
 * Author: Prof Ash (ash@keyexchange.org)
 */

import * as THREE from "three";
import type { ModelKit } from "../models.ts";
import type { ThingSpec } from "../palaceTypes.ts";
import { onCircleXY, onRing } from "../geom.ts";

export const MUSEUM_THINGS: readonly ThingSpec[] = [
  // ---- Characters (7) ----
  {
    index: 0,
    name: "Tour guide",
    kind: "character",
    color: "#1d4ed8",
    build(kit: ModelKit): THREE.Object3D {
      const g = new THREE.Group();
      const rig = kit.person(g, {
        skin: "#f1c29b",
        hair: "#4a3022",
        hairStyle: "ponytail",
        top: "#1d4ed8",
        bottom: "#334155",
        pose: "wave",
        glasses: true,
      });
      // Lanyard & small yellow tour flag in raised right hand
      kit.box(rig.root, "#facc15", [0, 0.5, 0.1], [0.07, 0.09, 0.015], { shadow: false });
      kit.cyl(rig.rightHand, "#cbd5e1", [0, -0.02, 0], 0.012, 0.012, 0.24, { seg: 8 });
      kit.box(rig.rightHand, "#facc15", [0.06, -0.1, 0], [0.13, 0.09, 0.014]);
      return g;
    },
  },
  {
    index: 1,
    name: "Museum guard",
    kind: "character",
    color: "#1e293b",
    build(kit: ModelKit): THREE.Object3D {
      const g = new THREE.Group();
      const rig = kit.person(g, {
        skin: "#c68652",
        hair: "#1a1a1f",
        hairStyle: "short",
        top: "#1e293b",
        bottom: "#0f172a",
        hat: "conductor",
        hatColor: "#1e293b",
        pose: "hips",
        build: "round",
      });
      // Silver badge and flashlight
      kit.sphere(rig.root, "#e2e8f0", [0.06, 0.52, 0.12], 0.025, { seg: 8, mat: { metal: 0.7, rough: 0.2 } });
      kit.cyl(rig.leftHand, "#475569", [0, -0.02, 0.05], 0.022, 0.028, 0.14, { rot: [Math.PI / 2, 0, 0], seg: 10 });
      kit.sphere(rig.leftHand, "#fef08a", [0, -0.02, 0.12], 0.024, {
        seg: 8,
        shadow: false,
        mat: { emissive: "#fde047", emissiveIntensity: 0.7 },
      });
      return g;
    },
  },
  {
    index: 2,
    name: "Painter",
    kind: "character",
    color: "#ec4899",
    build(kit: ModelKit): THREE.Object3D {
      const g = new THREE.Group();
      const rig = kit.person(g, {
        skin: "#f6d0b1",
        hair: "#7c2d12",
        hairStyle: "curly",
        top: "#f5efe6",
        bottom: "#475569",
        apron: "#ec4899",
        hat: "beret",
        hatColor: "#ec4899",
        pose: "forward",
      });
      // Wooden palette in left hand, brush in right
      kit.cyl(rig.leftHand, "#b8824a", [0, -0.02, 0.02], 0.11, 0.11, 0.018, { seg: 14, scale: [1.1, 1, 0.85] });
      kit.sphere(rig.leftHand, "#ef4444", [-0.04, 0, 0.03], 0.022, { seg: 8, shadow: false });
      kit.sphere(rig.leftHand, "#3b82f6", [0.03, 0, 0.04], 0.022, { seg: 8, shadow: false });
      kit.sphere(rig.leftHand, "#facc15", [0.05, 0, -0.02], 0.022, { seg: 8, shadow: false });
      kit.cyl(rig.rightHand, "#92400e", [0, -0.06, 0.04], 0.01, 0.012, 0.2, { rot: [0.6, 0, 0], seg: 8 });
      return g;
    },
  },
  {
    index: 3,
    name: "Curator",
    kind: "character",
    color: "#6d28d9",
    build(kit: ModelKit): THREE.Object3D {
      const g = new THREE.Group();
      const rig = kit.person(g, {
        skin: "#e8b490",
        hair: "#52525b",
        hairStyle: "bun",
        top: "#6d28d9",
        bottom: "#3b1d6e",
        dress: true,
        glasses: true,
        pose: "forward",
      });
      // Magnifying glass in right hand
      kit.cyl(rig.rightHand, "#78350f", [0, -0.04, 0.04], 0.012, 0.012, 0.11, { rot: [0.9, 0, 0], seg: 8 });
      kit.torus(rig.rightHand, "#d4a234", [0, -0.01, 0.13], 0.052, 0.01, { mat: { metal: 0.6, rough: 0.3 } });
      kit.disc(rig.rightHand, "#bae6fd", [0, -0.01, 0.13], 0.045, {
        rot: [Math.PI / 2, 0, 0],
        mat: { opacity: 0.5, rough: 0.1 },
      });
      return g;
    },
  },
  {
    index: 4,
    name: "Knight armour",
    kind: "character",
    color: "#94a3b8",
    build(kit: ModelKit): THREE.Object3D {
      const g = new THREE.Group();
      const steel = "#94a3b8";
      const darkSteel = "#64748b";
      const plume = "#dc2626";
      // Pedestal base
      kit.cyl(g, "#3f3832", [0, 0.025, 0], 0.2, 0.22, 0.05, { seg: 16 });
      // Greaves & breastplate
      for (const s of [-1, 1]) {
        kit.capsule(g, steel, [s * 0.068, 0.22, 0], 0.046, 0.22, { mat: { metal: 0.65, rough: 0.28 } });
        kit.rbox(g, darkSteel, [s * 0.068, 0.075, 0.03], [0.085, 0.045, 0.14], 0.015, { mat: { metal: 0.65, rough: 0.3 } });
        kit.sphere(g, steel, [s * 0.155, 0.56, 0], 0.065, { seg: 12, mat: { metal: 0.7, rough: 0.25 } });
        kit.capsule(g, darkSteel, [s * 0.17, 0.43, 0.02], 0.036, 0.16, { rot: [0.15, 0, s * 0.1], mat: { metal: 0.6, rough: 0.3 } });
      }
      kit.capsule(g, steel, [0, 0.48, 0], 0.13, 0.17, { scale: [1, 1, 0.8], mat: { metal: 0.7, rough: 0.25 } });
      // Visored helmet & crimson plume
      kit.sphere(g, steel, [0, 0.74, 0], 0.115, { seg: 16, mat: { metal: 0.75, rough: 0.22 } });
      kit.box(g, "#1e293b", [0, 0.74, 0.1], [0.12, 0.025, 0.03], { shadow: false });
      kit.tube(g, plume, [[0, 0.85, 0.02], [0, 0.93, -0.06], [0, 0.86, -0.16]], 0.035);
      // Heater shield on left arm
      kit.rbox(g, "#e2e8f0", [-0.21, 0.42, 0.09], [0.16, 0.24, 0.03], 0.02, { rot: [0, -0.3, 0], mat: { metal: 0.5, rough: 0.3 } });
      kit.box(g, "#dc2626", [-0.21, 0.42, 0.105], [0.04, 0.18, 0.01], { rot: [0, -0.3, 0], shadow: false });
      return g;
    },
  },
  {
    index: 5,
    name: "Mummy",
    kind: "character",
    color: "#d6ccb8",
    build(kit: ModelKit): THREE.Object3D {
      const g = new THREE.Group();
      const wrap = "#e2dac8";
      const band = "#c2b59b";
      // Wrapped legs and torso
      for (const s of [-1, 1]) {
        kit.capsule(g, wrap, [s * 0.055, 0.18, 0], 0.048, 0.22);
      }
      kit.capsule(g, wrap, [0, 0.47, 0], 0.12, 0.18, { scale: [1, 1, 0.85] });
      // Bandage rings
      for (const y of [0.14, 0.24, 0.38, 0.47, 0.56]) {
        kit.torus(g, band, [0, y, 0], y > 0.3 ? 0.115 : 0.09, 0.016, { rot: [Math.PI / 2, 0, 0] });
      }
      // Outstretched wrapped arms
      for (const s of [-1, 1]) {
        kit.capsule(g, wrap, [s * 0.14, 0.52, 0.12], 0.036, 0.18, { rot: [Math.PI / 2, 0, 0] });
      }
      // Golden scarab collar
      kit.torus(g, "#eab308", [0, 0.61, 0], 0.09, 0.018, { rot: [Math.PI / 2, 0, 0], mat: { metal: 0.6, rough: 0.3 } });
      // Wrapped head with glowing amber eyes peering through
      kit.sphere(g, wrap, [0, 0.74, 0], 0.115, { seg: 16 });
      kit.box(g, "#26201c", [0, 0.75, 0.095], [0.13, 0.045, 0.03], { shadow: false });
      for (const s of [-1, 1]) {
        kit.sphere(g, "#fbbf24", [s * 0.036, 0.75, 0.112], 0.015, {
          seg: 8,
          shadow: false,
          mat: { emissive: "#f59e0b", emissiveIntensity: 0.8 },
        });
      }
      return g;
    },
  },
  {
    index: 6,
    name: "Schoolchild",
    kind: "character",
    color: "#ea580c",
    build(kit: ModelKit): THREE.Object3D {
      const g = new THREE.Group();
      const rig = kit.person(g, {
        skin: "#f3c6a5",
        hair: "#292524",
        hairStyle: "short",
        top: "#ea580c",
        bottom: "#2563eb",
        hat: "cap",
        hatColor: "#facc15",
        pose: "wave",
        build: "child",
      });
      // Little yellow school backpack
      kit.rbox(rig.root, "#16a34a", [0, 0.45, -0.12], [0.18, 0.22, 0.09], 0.03);
      return g;
    },
  },

  // ---- Objects (17) ----
  {
    index: 7,
    name: "Greek vase",
    kind: "object",
    color: "#c2410c",
    build(kit: ModelKit): THREE.Object3D {
      const g = new THREE.Group();
      kit.lathe(
        g,
        "#c2410c",
        [0, 0, 0],
        [
          [0.11, 0],
          [0.07, 0.08],
          [0.2, 0.26],
          [0.21, 0.4],
          [0.1, 0.54],
          [0.085, 0.64],
          [0.13, 0.7],
        ],
        { seg: 22, mat: { rough: 0.42 } },
      );
      kit.torus(g, "#1c1917", [0, 0.34, 0], 0.21, 0.016, { rot: [Math.PI / 2, 0, 0] });
      kit.torus(g, "#1c1917", [0, 0.44, 0], 0.185, 0.014, { rot: [Math.PI / 2, 0, 0] });
      for (const s of [-1, 1]) {
        kit.tube(
          g,
          "#9a3412",
          [
            [s * 0.18, 0.42, 0],
            [s * 0.27, 0.54, 0],
            [s * 0.11, 0.64, 0],
          ],
          0.02,
        );
      }
      return g;
    },
  },
  {
    index: 8,
    name: "Golden mask",
    kind: "object",
    color: "#eab308",
    build(kit: ModelKit): THREE.Object3D {
      const g = new THREE.Group();
      kit.box(g, "#292524", [0, 0.03, 0], [0.3, 0.06, 0.24]);
      kit.cyl(g, "#44403c", [0, 0.13, 0], 0.03, 0.035, 0.16, { seg: 10 });
      // Nemes headdress
      kit.rbox(g, "#eab308", [0, 0.42, -0.02], [0.44, 0.46, 0.14], 0.05, { mat: { metal: 0.7, rough: 0.24 } });
      for (const y of [0.26, 0.36, 0.46, 0.56]) {
        kit.box(g, "#1d4ed8", [0, y, 0.04], [0.43, 0.032, 0.05], { shadow: false });
      }
      // Sculpted gold face & ceremonial beard
      kit.sphere(g, "#facc15", [0, 0.43, 0.07], 0.14, { scale: [0.95, 1.15, 0.75], mat: { metal: 0.72, rough: 0.22 } });
      kit.eyes(g, [0, 0.45, 0.16], 0.048, 0.016);
      kit.cyl(g, "#1d4ed8", [0, 0.22, 0.12], 0.025, 0.035, 0.12, { seg: 10 });
      kit.sphere(g, "#eab308", [0, 0.63, 0.1], 0.035, { seg: 10, mat: { metal: 0.75, rough: 0.2 } });
      return g;
    },
  },
  {
    index: 9,
    name: "Royal crown",
    kind: "object",
    color: "#be123c",
    build(kit: ModelKit): THREE.Object3D {
      const g = new THREE.Group();
      // Velvet cushion base
      kit.rbox(g, "#4c1d95", [0, 0.07, 0], [0.46, 0.14, 0.46], 0.06, { mat: { rough: 0.85 } });
      // Gold circlet & crimson velvet dome
      kit.cyl(g, "#eab308", [0, 0.22, 0], 0.18, 0.16, 0.14, { seg: 20, mat: { metal: 0.75, rough: 0.22 } });
      kit.dome(g, "#be123c", [0, 0.26, 0], 0.165, { mat: { rough: 0.8 } });
      // Crossed gold arches & orb
      kit.torus(g, "#eab308", [0, 0.28, 0], 0.175, 0.018, { arc: Math.PI, mat: { metal: 0.75, rough: 0.22 } });
      kit.torus(g, "#eab308", [0, 0.28, 0], 0.175, 0.018, { rot: [0, Math.PI / 2, 0], arc: Math.PI, mat: { metal: 0.75, rough: 0.22 } });
      kit.sphere(g, "#eab308", [0, 0.49, 0], 0.04, { seg: 10, mat: { metal: 0.8, rough: 0.2 } });
      // Jewels around the band
      const gems = ["#ef4444", "#22c55e", "#3b82f6", "#f43f5e", "#10b981", "#60a5fa"];
      for (let i = 0; i < 6; i += 1) {
        const a = (i / 6) * Math.PI * 2;
        kit.sphere(g, gems[i]!, onRing(0.18, a, 0.22, 0, 0), 0.025, { seg: 8, shadow: false });
      }
      return g;
    },
  },
  {
    index: 10,
    name: "Brass telescope",
    kind: "object",
    color: "#b45309",
    build(kit: ModelKit): THREE.Object3D {
      const g = new THREE.Group();
      // Wooden tripod legs
      for (let i = 0; i < 3; i += 1) {
        const a = (i / 3) * Math.PI * 2 + 0.5;
        kit.tube(g, "#6b4226", [onRing(0.22, a, 0.02, 0, 0), [0, 0.54, 0]], 0.02);
      }
      kit.cyl(g, "#b45309", [0, 0.56, 0], 0.045, 0.045, 0.08, { seg: 12, mat: { metal: 0.7, rough: 0.28 } });
      // Angled brass barrel
      const tubeG = kit.group(g, [0, 0.62, 0], [-0.42, 0, 0]);
      kit.cyl(tubeG, "#d97706", [0, 0, 0.04], 0.068, 0.048, 0.58, { rot: [Math.PI / 2, 0, 0], seg: 16, mat: { metal: 0.72, rough: 0.25 } });
      kit.cyl(tubeG, "#92400e", [0, 0, -0.26], 0.032, 0.036, 0.14, { rot: [Math.PI / 2, 0, 0], seg: 12, mat: { metal: 0.65, rough: 0.3 } });
      kit.disc(tubeG, "#bae6fd", [0, 0, 0.335], 0.06, { rot: [Math.PI / 2, 0, 0], mat: { rough: 0.1, metal: 0.2 } });
      return g;
    },
  },
  {
    index: 11,
    name: "Stone sundial",
    kind: "object",
    color: "#78716c",
    build(kit: ModelKit): THREE.Object3D {
      const g = new THREE.Group();
      kit.box(g, "#78716c", [0, 0.04, 0], [0.36, 0.08, 0.36]);
      kit.cyl(g, "#a8a29e", [0, 0.28, 0], 0.1, 0.13, 0.42, { seg: 14 });
      kit.cyl(g, "#78716c", [0, 0.52, 0], 0.22, 0.18, 0.07, { seg: 20 });
      kit.cyl(g, "#ca8a04", [0, 0.565, 0], 0.18, 0.18, 0.02, { seg: 20, mat: { metal: 0.55, rough: 0.35 } });
      // Triangular bronze gnomon
      kit.extrude(
        g,
        "#92400e",
        [0, 0.57, 0],
        [
          [-0.01, 0],
          [0.12, 0],
          [0.12, 0.17],
        ],
        0.02,
        { rot: [0, Math.PI / 2, 0], bevel: 0.005, mat: { metal: 0.6, rough: 0.3 } },
      );
      return g;
    },
  },
  {
    index: 12,
    name: "Ammonite fossil",
    kind: "object",
    color: "#d97706",
    build(kit: ModelKit): THREE.Object3D {
      const g = new THREE.Group();
      kit.rbox(g, "#44403c", [0, 0.04, 0], [0.34, 0.08, 0.22], 0.02);
      kit.cyl(g, "#78716c", [0, 0.15, 0], 0.02, 0.025, 0.16, { seg: 8 });
      // Spiral ammonite shell built from stepped torus & beads
      kit.torus(g, "#d97706", [0, 0.42, 0], 0.18, 0.068, { mat: { rough: 0.55 } });
      kit.torus(g, "#b45309", [0.02, 0.42, 0], 0.1, 0.048, { mat: { rough: 0.6 } });
      kit.sphere(g, "#f59e0b", [0.02, 0.42, 0], 0.062, { seg: 12 });
      for (let i = 0; i < 8; i += 1) {
        const a = (i / 8) * Math.PI * 2;
        kit.sphere(g, "#92400e", onCircleXY(0.18, a, 0, 0.42, 0.055), 0.024, { seg: 8, shadow: false });
      }
      return g;
    },
  },
  {
    index: 13,
    name: "Marble bust",
    kind: "object",
    color: "#f5f5f4",
    build(kit: ModelKit): THREE.Object3D {
      const g = new THREE.Group();
      kit.cyl(g, "#44403c", [0, 0.05, 0], 0.15, 0.17, 0.1, { seg: 16 });
      kit.cyl(g, "#e7e5e4", [0, 0.17, 0], 0.08, 0.12, 0.14, { seg: 14 });
      // Draped shoulders
      kit.sphere(g, "#f5f5f4", [0, 0.34, 0], 0.2, { scale: [1.15, 0.72, 0.65], mat: { rough: 0.35 } });
      kit.cyl(g, "#f5f5f4", [0, 0.48, 0], 0.055, 0.065, 0.12, { seg: 12 });
      // Classical head & laurel hair curls
      kit.sphere(g, "#f5f5f4", [0, 0.62, 0.01], 0.12, { scale: [0.92, 1.12, 0.98], mat: { rough: 0.32 } });
      kit.sphere(g, "#e7e5e4", [0, 0.68, -0.02], 0.12, { scale: [1.02, 0.75, 1.02] });
      kit.box(g, "#e7e5e4", [0, 0.61, 0.125], [0.025, 0.055, 0.03], { shadow: false });
      return g;
    },
  },
  {
    index: 14,
    name: "Framed painting",
    kind: "object",
    color: "#047857",
    build(kit: ModelKit): THREE.Object3D {
      const g = new THREE.Group();
      // Small wooden easel
      kit.tube(g, "#78350f", [[-0.2, 0.01, 0.1], [0, 0.74, -0.06]], 0.018);
      kit.tube(g, "#78350f", [[0.2, 0.01, 0.1], [0, 0.74, -0.06]], 0.018);
      kit.tube(g, "#78350f", [[0, 0.01, -0.22], [0, 0.72, -0.06]], 0.018);
      kit.box(g, "#78350f", [0, 0.24, 0.07], [0.46, 0.03, 0.06]);
      // Ornate gold frame & emerald landscape canvas
      const frame = kit.group(g, [0, 0.48, 0.03], [-0.18, 0, 0]);
      kit.rbox(frame, "#d4a234", [0, 0, 0], [0.48, 0.4, 0.04], 0.015, { mat: { metal: 0.55, rough: 0.3 } });
      kit.box(frame, "#38bdf8", [0, 0.07, 0.02], [0.38, 0.18, 0.015], { shadow: false });
      kit.box(frame, "#047857", [0, -0.08, 0.022], [0.38, 0.14, 0.015], { shadow: false });
      kit.sphere(frame, "#fde047", [0.1, 0.09, 0.028], 0.04, { seg: 10, shadow: false });
      return g;
    },
  },
  {
    index: 15,
    name: "Treasure chest",
    kind: "object",
    color: "#7c2d12",
    build(kit: ModelKit): THREE.Object3D {
      const g = new THREE.Group();
      kit.rbox(g, "#7c2d12", [0, 0.16, 0], [0.48, 0.32, 0.32], 0.03);
      // Curved domed lid slightly ajar
      kit.cyl(g, "#9a3412", [0, 0.32, -0.02], 0.16, 0.16, 0.48, { rot: [0, 0, Math.PI / 2], seg: 16 });
      // Brass straps & lock plate
      for (const sx of [-0.16, 0.16]) {
        kit.box(g, "#eab308", [sx, 0.22, 0], [0.045, 0.36, 0.35], { mat: { metal: 0.65, rough: 0.3 } });
      }
      kit.rbox(g, "#facc15", [0, 0.28, 0.17], [0.09, 0.1, 0.03], 0.015, { mat: { metal: 0.7, rough: 0.25 } });
      kit.sphere(g, "#22c55e", [0, 0.34, 0.12], 0.032, { seg: 8, shadow: false });
      return g;
    },
  },
  {
    index: 16,
    name: "Antique globe",
    kind: "object",
    color: "#0284c7",
    build(kit: ModelKit): THREE.Object3D {
      const g = new THREE.Group();
      kit.cyl(g, "#6b4226", [0, 0.035, 0], 0.16, 0.19, 0.07, { seg: 18 });
      kit.cyl(g, "#6b4226", [0, 0.13, 0], 0.035, 0.045, 0.14, { seg: 12 });
      kit.torus(g, "#ca8a04", [0, 0.42, 0], 0.23, 0.018, { rot: [0, 0, 0.25], mat: { metal: 0.65, rough: 0.3 } });
      kit.sphere(g, "#0284c7", [0, 0.42, 0], 0.19, { seg: 20, mat: { rough: 0.4 } });
      // Green landmass patches
      kit.sphere(g, "#22c55e", [0.06, 0.47, 0.14], 0.075, { scale: [1.2, 0.9, 0.5], seg: 10, shadow: false });
      kit.sphere(g, "#16a34a", [-0.1, 0.38, 0.13], 0.065, { scale: [0.9, 1.2, 0.5], seg: 10, shadow: false });
      kit.sphere(g, "#22c55e", [0.12, 0.39, -0.11], 0.07, { scale: [1, 1, 0.5], seg: 10, shadow: false });
      return g;
    },
  },
  {
    index: 17,
    name: "Jade dragon",
    kind: "object",
    color: "#10b981",
    build(kit: ModelKit): THREE.Object3D {
      const g = new THREE.Group();
      kit.rbox(g, "#451a03", [0, 0.04, 0], [0.42, 0.08, 0.26], 0.02);
      // Coiled jade dragon body
      kit.tube(
        g,
        "#10b981",
        [
          [-0.14, 0.14, -0.04],
          [0.12, 0.22, 0.05],
          [-0.1, 0.38, -0.02],
          [0.08, 0.5, 0.04],
          [0.02, 0.58, 0.12],
        ],
        0.055,
        { mat: { rough: 0.25, metal: 0.1 } },
      );
      kit.sphere(g, "#059669", [0.02, 0.59, 0.15], 0.07, { scale: [0.9, 0.85, 1.25], mat: { rough: 0.25 } });
      kit.eyes(g, [0.02, 0.61, 0.21], 0.03, 0.012);
      // Crest horns
      for (const s of [-1, 1]) {
        kit.cone(g, "#34d399", [0.02 + s * 0.04, 0.67, 0.11], 0.016, 0.07, { seg: 6, rot: [-0.4, 0, -s * 0.25] });
      }
      return g;
    },
  },
  {
    index: 18,
    name: "Dinosaur skull",
    kind: "object",
    color: "#c8a878",
    build(kit: ModelKit): THREE.Object3D {
      const g = new THREE.Group();
      kit.box(g, "#1e293b", [0, 0.035, 0], [0.34, 0.07, 0.26]);
      kit.cyl(g, "#334155", [0, 0.19, -0.04], 0.02, 0.025, 0.28, { seg: 10 });
      // Upper cranium & snout
      kit.rbox(g, "#d6b889", [0, 0.44, 0.03], [0.22, 0.19, 0.38], 0.04);
      // Lower jaw hinged open
      kit.rbox(g, "#c4a26f", [0, 0.29, 0.06], [0.18, 0.07, 0.32], 0.025, { rot: [0.28, 0, 0] });
      // Eye sockets & teeth
      for (const s of [-1, 1]) {
        kit.sphere(g, "#292524", [s * 0.1, 0.47, -0.02], 0.045, { seg: 10, shadow: false });
        for (const tz of [0.05, 0.12, 0.18]) {
          kit.cone(g, "#fafaf9", [s * 0.075, 0.33, tz], 0.014, 0.045, { seg: 5, rot: [Math.PI, 0, 0] });
        }
      }
      return g;
    },
  },
  {
    index: 19,
    name: "Hourglass",
    kind: "object",
    color: "#0ea5e9",
    build(kit: ModelKit): THREE.Object3D {
      const g = new THREE.Group();
      const brass = "#ca8a04";
      kit.cyl(g, brass, [0, 0.03, 0], 0.18, 0.19, 0.06, { seg: 18, mat: { metal: 0.65, rough: 0.28 } });
      kit.cyl(g, brass, [0, 0.62, 0], 0.19, 0.18, 0.06, { seg: 18, mat: { metal: 0.65, rough: 0.28 } });
      for (let i = 0; i < 3; i += 1) {
        const a = (i / 3) * Math.PI * 2;
        kit.cyl(g, brass, onRing(0.15, a, 0.325, 0, 0), 0.014, 0.014, 0.56, { seg: 8, mat: { metal: 0.65, rough: 0.3 } });
      }
      // Twin glass cones & glowing aqua sand
      kit.cone(g, "#bae6fd", [0, 0.46, 0], 0.13, 0.24, { rot: [Math.PI, 0, 0], mat: { opacity: 0.4, rough: 0.1 }, shadow: false });
      kit.cone(g, "#bae6fd", [0, 0.19, 0], 0.13, 0.24, { mat: { opacity: 0.4, rough: 0.1 }, shadow: false });
      kit.cone(g, "#0ea5e9", [0, 0.13, 0], 0.105, 0.14, { seg: 16 });
      kit.cyl(g, "#38bdf8", [0, 0.32, 0], 0.012, 0.012, 0.16, { seg: 8, shadow: false });
      return g;
    },
  },
  {
    index: 20,
    name: "Porcelain teapot",
    kind: "object",
    color: "#38bdf8",
    build(kit: ModelKit): THREE.Object3D {
      const g = new THREE.Group();
      kit.lathe(
        g,
        "#f8fafc",
        [0, 0, 0],
        [
          [0.12, 0],
          [0.2, 0.14],
          [0.21, 0.26],
          [0.14, 0.38],
          [0.11, 0.42],
        ],
        { seg: 20, mat: { rough: 0.22 } },
      );
      kit.torus(g, "#0284c7", [0, 0.22, 0], 0.208, 0.018, { rot: [Math.PI / 2, 0, 0] });
      kit.dome(g, "#38bdf8", [0, 0.41, 0], 0.115, { mat: { rough: 0.22 } });
      kit.sphere(g, "#0284c7", [0, 0.55, 0], 0.032, { seg: 10 });
      // Spout and curved handle
      kit.tube(g, "#38bdf8", [[0.17, 0.18, 0], [0.28, 0.28, 0], [0.32, 0.39, 0]], 0.026);
      kit.tube(g, "#38bdf8", [[-0.17, 0.34, 0], [-0.3, 0.26, 0], [-0.18, 0.12, 0]], 0.022);
      return g;
    },
  },
  {
    index: 21,
    name: "Wax scroll",
    kind: "object",
    color: "#fde047",
    build(kit: ModelKit): THREE.Object3D {
      const g = new THREE.Group();
      kit.rbox(g, "#5c3a21", [0, 0.035, 0], [0.46, 0.07, 0.24], 0.02);
      // Unrolled parchment sheet standing at slight lean
      const sc = kit.group(g, [0, 0.31, 0], [-0.15, 0, 0]);
      kit.rbox(sc, "#fef3c7", [0, 0, 0], [0.38, 0.42, 0.03], 0.01);
      // Top and bottom rolled wooden rods
      kit.cyl(sc, "#b45309", [0, 0.22, 0.02], 0.032, 0.032, 0.48, { rot: [0, 0, Math.PI / 2], seg: 12 });
      kit.cyl(sc, "#b45309", [0, -0.21, 0.02], 0.032, 0.032, 0.48, { rot: [0, 0, Math.PI / 2], seg: 12 });
      // Crimson wax seal & ribbon
      kit.cyl(sc, "#dc2626", [0.08, -0.09, 0.025], 0.055, 0.055, 0.02, { rot: [Math.PI / 2, 0, 0], seg: 14 });
      kit.box(sc, "#78350f", [-0.04, 0.08, 0.02], [0.22, 0.018, 0.01], { shadow: false });
      kit.box(sc, "#78350f", [-0.04, 0.01, 0.02], [0.22, 0.018, 0.01], { shadow: false });
      return g;
    },
  },
  {
    index: 22,
    name: "Bronze bell",
    kind: "object",
    color: "#a16207",
    build(kit: ModelKit): THREE.Object3D {
      const g = new THREE.Group();
      // Timber bell frame
      kit.box(g, "#451a03", [0, 0.03, 0], [0.48, 0.06, 0.26]);
      for (const s of [-1, 1]) {
        kit.box(g, "#5c2d16", [s * 0.2, 0.36, 0], [0.055, 0.62, 0.07]);
      }
      kit.box(g, "#5c2d16", [0, 0.66, 0], [0.54, 0.07, 0.1]);
      // Flared bronze temple bell suspended from crossbeam
      kit.lathe(
        g,
        "#a16207",
        [0, 0.14, 0],
        [
          [0.16, 0],
          [0.13, 0.08],
          [0.11, 0.24],
          [0.09, 0.36],
          [0.03, 0.44],
        ],
        { seg: 20, mat: { metal: 0.65, rough: 0.32 } },
      );
      kit.sphere(g, "#713f12", [0, 0.13, 0], 0.038, { seg: 10 });
      return g;
    },
  },
  {
    index: 23,
    name: "Crystal geode",
    kind: "object",
    color: "#9333ea",
    build(kit: ModelKit): THREE.Object3D {
      const g = new THREE.Group();
      // Basalt outer shell
      kit.sphere(g, "#52525b", [0, 0.28, -0.03], 0.24, { scale: [1.05, 1.15, 0.85], seg: 14, mat: { flat: true, rough: 0.85 } });
      // White quartz rim
      kit.torus(g, "#e2e8f0", [0, 0.28, 0.12], 0.17, 0.035, { scale: [0.95, 1.1, 0.6] });
      // Deep amethyst crystal cluster inside
      const spikes: ReadonlyArray<readonly [number, number, number, number, number]> = [
        [0, 0.28, 0.14, 0.06, 0.18],
        [-0.08, 0.34, 0.12, 0.048, 0.15],
        [0.08, 0.33, 0.12, 0.048, 0.15],
        [-0.06, 0.2, 0.13, 0.044, 0.14],
        [0.07, 0.21, 0.13, 0.046, 0.15],
      ];
      for (const [x, y, z, r, h] of spikes) {
        kit.cone(g, "#9333ea", [x, y, z], r, h, {
          seg: 6,
          rot: [Math.PI / 2 + (y - 0.28) * 1.4, 0, -(x * 2)],
          mat: { rough: 0.18, metal: 0.15, emissive: "#a855f7", emissiveIntensity: 0.25 },
        });
      }
      return g;
    },
  },
];
