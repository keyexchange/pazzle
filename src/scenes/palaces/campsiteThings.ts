/**
 * 24 distinct characters and objects for Forest Campsite (palace 9).
 * Author: Prof Ash (ash@keyexchange.org)
 */

import * as THREE from "three";
import type { ModelKit } from "../models.ts";
import type { ThingSpec } from "../palaceTypes.ts";

export const CAMPSITE_THINGS: readonly ThingSpec[] = [
  // ---- Characters (8: 3 people + 5 forest animals) ----
  {
    index: 0,
    name: "Park ranger",
    kind: "character",
    color: "#2f6b3b",
    build(kit: ModelKit): THREE.Object3D {
      const g = new THREE.Group();
      const rig = kit.person(g, {
        skin: "#e8b48c",
        hair: "#4a3020",
        hairStyle: "short",
        top: "#2f6b3b",
        bottom: "#4a3b2c",
        hat: "ranger",
        hatColor: "#8c6239",
        pose: "hips",
      });
      // Gold ranger badge & rolled trail map
      kit.sphere(rig.root, "#eab308", [0.06, 0.52, 0.1], 0.024, { seg: 8, mat: { metal: 0.7, rough: 0.25 } });
      kit.cyl(rig.rightHand, "#fef3c7", [0, -0.02, 0.03], 0.025, 0.025, 0.22, { rot: [0.3, 0, 0.4], seg: 10 });
      return g;
    },
  },
  {
    index: 1,
    name: "Hiker",
    kind: "character",
    color: "#d97706",
    build(kit: ModelKit): THREE.Object3D {
      const g = new THREE.Group();
      const rig = kit.person(g, {
        skin: "#f2c6a0",
        hair: "#3b2314",
        hairStyle: "ponytail",
        top: "#d97706",
        bottom: "#3f5363",
        hat: "beanie",
        hatColor: "#b91c1c",
        pose: "forward",
      });
      // Daypack & wooden walking stick
      kit.rbox(rig.root, "#3b82f6", [0, 0.46, -0.13], [0.22, 0.28, 0.11], 0.035);
      kit.cyl(rig.rightHand, "#78350f", [0.02, -0.1, 0.04], 0.015, 0.018, 0.62, { rot: [1.1, 0, 0], seg: 8 });
      return g;
    },
  },
  {
    index: 2,
    name: "Camp scout",
    kind: "character",
    color: "#2563eb",
    build(kit: ModelKit): THREE.Object3D {
      const g = new THREE.Group();
      const rig = kit.person(g, {
        skin: "#c98b5b",
        hair: "#1c1917",
        hairStyle: "curly",
        top: "#2563eb",
        bottom: "#78716c",
        hat: "cap",
        hatColor: "#2563eb",
        pose: "wave",
        build: "child",
      });
      // Bright yellow scout neckerchief
      kit.cone(rig.root, "#facc15", [0, 0.56, 0.09], 0.08, 0.12, { rot: [Math.PI, 0, 0], seg: 4 });
      return g;
    },
  },
  {
    index: 3,
    name: "Brown bear",
    kind: "character",
    color: "#6b4226",
    build(kit: ModelKit): THREE.Object3D {
      const g = new THREE.Group();
      kit.quadruped(g, {
        body: "#6b4226",
        belly: "#b0825a",
        ears: "round",
        tail: "short",
        size: 1.25,
        snout: 0.45,
        sitting: true,
        nose: "#1c1917",
      });
      return g;
    },
  },
  {
    index: 4,
    name: "Barn owl",
    kind: "character",
    color: "#d6c7a9",
    build(kit: ModelKit): THREE.Object3D {
      const g = new THREE.Group();
      // Perch stump under owl
      kit.cyl(g, "#6b4226", [0, 0.06, 0], 0.13, 0.15, 0.12, { seg: 12 });
      const owl = kit.bird(g, {
        body: "#e6dcc8",
        wing: "#8c6b4a",
        beak: "#d97706",
        size: 1.15,
        tuft: true,
        legs: "#a16207",
      });
      owl.position.y = 0.11;
      return g;
    },
  },
  {
    index: 5,
    name: "Red fox",
    kind: "character",
    color: "#ea580c",
    build(kit: ModelKit): THREE.Object3D {
      const g = new THREE.Group();
      kit.quadruped(g, {
        body: "#ea580c",
        belly: "#fef3c7",
        ears: "pointy",
        tail: "bushy",
        size: 1.05,
        snout: 0.7,
        sitting: true,
      });
      return g;
    },
  },
  {
    index: 6,
    name: "Forest deer",
    kind: "character",
    color: "#a16207",
    build(kit: ModelKit): THREE.Object3D {
      const g = new THREE.Group();
      kit.quadruped(g, {
        body: "#a16207",
        belly: "#f5ebd6",
        ears: "pointy",
        tail: "short",
        size: 1.02,
        legs: 1.45,
        snout: 0.55,
        antlers: "#e7d7bd",
      });
      return g;
    },
  },
  {
    index: 7,
    name: "Woodpecker",
    kind: "character",
    color: "#dc2626",
    build(kit: ModelKit): THREE.Object3D {
      const g = new THREE.Group();
      kit.cyl(g, "#5c3b20", [0, 0.07, 0], 0.12, 0.14, 0.14, { seg: 10 });
      const b = kit.bird(g, {
        body: "#f8fafc",
        wing: "#1e293b",
        beak: "#64748b",
        size: 1.05,
        longTail: true,
        legs: "#475569",
      });
      b.position.y = 0.13;
      // Bright crimson woodpecker crest
      kit.cone(b, "#dc2626", [0, 0.46, 0.05], 0.045, 0.1, { seg: 8, rot: [-0.35, 0, 0] });
      return g;
    },
  },

  // ---- Objects (16: no weapons) ----
  {
    index: 8,
    name: "Brass lantern",
    kind: "object",
    color: "#eab308",
    build(kit: ModelKit): THREE.Object3D {
      const g = new THREE.Group();
      kit.cyl(g, "#ca8a04", [0, 0.06, 0], 0.16, 0.18, 0.12, { seg: 16, mat: { metal: 0.65, rough: 0.28 } });
      kit.cyl(g, "#fef08a", [0, 0.28, 0], 0.125, 0.125, 0.32, {
        seg: 16,
        shadow: false,
        mat: { emissive: "#fde047", emissiveIntensity: 0.9, rough: 0.15 },
      });
      for (const s of [-1, 1]) {
        kit.cyl(g, "#a16207", [s * 0.14, 0.28, 0], 0.015, 0.015, 0.34, { seg: 8, mat: { metal: 0.6, rough: 0.3 } });
      }
      kit.cone(g, "#ca8a04", [0, 0.5, 0], 0.19, 0.14, { seg: 16, mat: { metal: 0.65, rough: 0.28 } });
      kit.torus(g, "#a16207", [0, 0.61, 0], 0.09, 0.015, { mat: { metal: 0.6, rough: 0.3 } });
      return g;
    },
  },
  {
    index: 9,
    name: "Camp kettle",
    kind: "object",
    color: "#64748b",
    build(kit: ModelKit): THREE.Object3D {
      const g = new THREE.Group();
      kit.lathe(
        g,
        "#64748b",
        [0, 0, 0],
        [
          [0.19, 0],
          [0.21, 0.12],
          [0.18, 0.28],
          [0.13, 0.34],
        ],
        { seg: 20, mat: { metal: 0.7, rough: 0.3 } },
      );
      kit.dome(g, "#94a3b8", [0, 0.33, 0], 0.13, { mat: { metal: 0.7, rough: 0.28 } });
      kit.sphere(g, "#1e293b", [0, 0.48, 0], 0.032, { seg: 10 });
      // Spout and arched overhead bail handle
      kit.tube(g, "#64748b", [[0.16, 0.14, 0], [0.27, 0.24, 0], [0.31, 0.34, 0]], 0.026, { mat: { metal: 0.65, rough: 0.3 } });
      kit.torus(g, "#334155", [0, 0.33, 0], 0.22, 0.018, { arc: Math.PI });
      return g;
    },
  },
  {
    index: 10,
    name: "Marshmallow stick",
    kind: "object",
    color: "#f5f5f4",
    build(kit: ModelKit): THREE.Object3D {
      const g = new THREE.Group();
      // Small camp log base holding the roasting twig upright
      kit.cyl(g, "#6b4226", [0, 0.05, 0], 0.18, 0.19, 0.1, { seg: 12 });
      kit.tube(g, "#8c5a32", [[0, 0.08, 0], [0.02, 0.38, 0], [-0.08, 0.62, 0]], 0.02);
      kit.tube(g, "#8c5a32", [[0.02, 0.38, 0], [0.11, 0.6, 0]], 0.018);
      // Two plump toasted white marshmallows
      kit.cyl(g, "#fafaf9", [-0.08, 0.62, 0], 0.068, 0.068, 0.11, { rot: [0, 0, 0.35], seg: 14 });
      kit.cyl(g, "#f5deb3", [-0.08, 0.64, 0.02], 0.069, 0.069, 0.04, { rot: [0, 0, 0.35], seg: 14 });
      kit.cyl(g, "#fafaf9", [0.11, 0.6, 0], 0.065, 0.065, 0.11, { rot: [0, 0, -0.35], seg: 14 });
      return g;
    },
  },
  {
    index: 11,
    name: "Hiking backpack",
    kind: "object",
    color: "#7c3aed",
    build(kit: ModelKit): THREE.Object3D {
      const g = new THREE.Group();
      kit.rbox(g, "#7c3aed", [0, 0.31, 0], [0.38, 0.56, 0.24], 0.06);
      kit.rbox(g, "#5b21b6", [0, 0.18, 0.12], [0.28, 0.22, 0.08], 0.03);
      // Top flap & buckles
      kit.rbox(g, "#6d28d9", [0, 0.54, 0.02], [0.39, 0.14, 0.26], 0.04);
      for (const s of [-0.1, 0.1]) {
        kit.box(g, "#facc15", [s, 0.44, 0.14], [0.045, 0.055, 0.03]);
      }
      // Rolled foam mat strapped underneath
      kit.cyl(g, "#f97316", [0, 0.06, 0.02], 0.065, 0.065, 0.44, { rot: [0, 0, Math.PI / 2], seg: 14 });
      return g;
    },
  },
  {
    index: 12,
    name: "Pocket compass",
    kind: "object",
    color: "#b45309",
    build(kit: ModelKit): THREE.Object3D {
      const g = new THREE.Group();
      kit.cyl(g, "#b45309", [0, 0.05, 0], 0.24, 0.25, 0.1, { seg: 22, mat: { metal: 0.7, rough: 0.28 } });
      kit.disc(g, "#faf6ee", [0, 0.105, 0], 0.2);
      // Red & dark north/south needle
      kit.cone(g, "#dc2626", [0, 0.125, 0.075], 0.035, 0.14, { rot: [Math.PI / 2, 0, 0], seg: 4 });
      kit.cone(g, "#1e293b", [0, 0.125, -0.075], 0.035, 0.14, { rot: [-Math.PI / 2, 0, 0], seg: 4 });
      // Hinged open brass lid standing behind
      kit.cyl(g, "#ca8a04", [0, 0.31, -0.21], 0.22, 0.22, 0.035, {
        rot: [Math.PI / 2 - 0.2, 0, 0],
        seg: 22,
        mat: { metal: 0.7, rough: 0.28 },
      });
      kit.torus(g, "#b45309", [0, 0.06, 0.26], 0.055, 0.015, { rot: [Math.PI / 2, 0, 0] });
      return g;
    },
  },
  {
    index: 13,
    name: "Canoe paddle",
    kind: "object",
    color: "#9a3412",
    build(kit: ModelKit): THREE.Object3D {
      const g = new THREE.Group();
      // Small wooden stand holding upright paddle
      kit.cyl(g, "#5c3b20", [0, 0.035, 0], 0.16, 0.18, 0.07, { seg: 14 });
      // Carved cedar blade
      kit.rbox(g, "#9a3412", [0, 0.24, 0], [0.22, 0.36, 0.032], 0.015);
      kit.box(g, "#f59e0b", [0, 0.24, 0], [0.225, 0.045, 0.036], { shadow: false });
      // Shaft & T-grip handle
      kit.cyl(g, "#b45309", [0, 0.58, 0], 0.022, 0.024, 0.46, { seg: 10 });
      kit.cyl(g, "#7c2d12", [0, 0.82, 0], 0.024, 0.024, 0.18, { rot: [0, 0, Math.PI / 2], seg: 10 });
      return g;
    },
  },
  {
    index: 14,
    name: "Sleeping bag",
    kind: "object",
    color: "#0891b2",
    build(kit: ModelKit): THREE.Object3D {
      const g = new THREE.Group();
      // Rolled turquoise quilted sleeping bag standing upright
      kit.cyl(g, "#0891b2", [0, 0.28, 0], 0.19, 0.19, 0.56, { seg: 20 });
      kit.cyl(g, "#f97316", [0, 0.565, 0], 0.15, 0.15, 0.015, { seg: 18 });
      kit.cyl(g, "#0e7490", [0, 0.575, 0], 0.09, 0.09, 0.015, { seg: 14 });
      // Two tan leather cinch straps
      kit.torus(g, "#92400e", [0, 0.16, 0], 0.195, 0.02, { rot: [Math.PI / 2, 0, 0] });
      kit.torus(g, "#92400e", [0, 0.4, 0], 0.195, 0.02, { rot: [Math.PI / 2, 0, 0] });
      kit.box(g, "#eab308", [0, 0.16, 0.2], [0.055, 0.045, 0.02]);
      kit.box(g, "#eab308", [0, 0.4, 0.2], [0.055, 0.045, 0.02]);
      return g;
    },
  },
  {
    index: 15,
    name: "Binoculars",
    kind: "object",
    color: "#1e293b",
    build(kit: ModelKit): THREE.Object3D {
      const g = new THREE.Group();
      // Twin field barrels angled slightly up
      for (const s of [-1, 1]) {
        kit.cyl(g, "#1e293b", [s * 0.13, 0.24, 0], 0.08, 0.11, 0.46, { seg: 16, mat: { rough: 0.45 } });
        kit.cyl(g, "#38bdf8", [s * 0.13, 0.01, 0], 0.095, 0.095, 0.02, { seg: 14, mat: { rough: 0.1, metal: 0.3 } });
        kit.cyl(g, "#334155", [s * 0.13, 0.49, 0], 0.06, 0.068, 0.07, { seg: 14 });
      }
      // Center bridge & focus wheel
      kit.box(g, "#334155", [0, 0.26, 0], [0.16, 0.16, 0.08]);
      kit.cyl(g, "#94a3b8", [0, 0.36, 0], 0.035, 0.035, 0.09, { seg: 12, mat: { metal: 0.6, rough: 0.3 } });
      return g;
    },
  },
  {
    index: 16,
    name: "Water canteen",
    kind: "object",
    color: "#0284c7",
    build(kit: ModelKit): THREE.Object3D {
      const g = new THREE.Group();
      kit.sphere(g, "#0284c7", [0, 0.24, 0], 0.23, { scale: [1, 1.05, 0.58], seg: 20, mat: { rough: 0.35 } });
      kit.torus(g, "#78350f", [0, 0.24, 0], 0.235, 0.022, { scale: [1, 1.05, 0.7] });
      kit.cyl(g, "#0369a1", [0, 0.48, 0], 0.048, 0.055, 0.08, { seg: 12 });
      kit.cyl(g, "#b45309", [0, 0.54, 0], 0.042, 0.038, 0.06, { seg: 12 });
      return g;
    },
  },
  {
    index: 17,
    name: "Acoustic guitar",
    kind: "object",
    color: "#ca8a04",
    build(kit: ModelKit): THREE.Object3D {
      const g = new THREE.Group();
      kit.box(g, "#451a03", [0, 0.025, 0], [0.3, 0.05, 0.22]);
      // Figure-eight spruce guitar body
      kit.cyl(g, "#ca8a04", [0, 0.2, 0], 0.18, 0.18, 0.1, { rot: [Math.PI / 2, 0, 0], seg: 18 });
      kit.cyl(g, "#ca8a04", [0, 0.38, 0], 0.135, 0.135, 0.1, { rot: [Math.PI / 2, 0, 0], seg: 18 });
      kit.cyl(g, "#292524", [0, 0.33, 0.052], 0.055, 0.055, 0.01, { rot: [Math.PI / 2, 0, 0], seg: 14, shadow: false });
      kit.box(g, "#451a03", [0, 0.18, 0.055], [0.12, 0.03, 0.015], { shadow: false });
      // Neck & headstock
      kit.box(g, "#78350f", [0, 0.62, 0], [0.055, 0.34, 0.04]);
      kit.rbox(g, "#5c2d16", [0, 0.82, 0], [0.085, 0.11, 0.042], 0.012);
      return g;
    },
  },
  {
    index: 18,
    name: "Thermos flask",
    kind: "object",
    color: "#fb7185",
    build(kit: ModelKit): THREE.Object3D {
      const g = new THREE.Group();
      kit.cyl(g, "#fb7185", [0, 0.24, 0], 0.115, 0.12, 0.48, { seg: 18, mat: { rough: 0.3, metal: 0.25 } });
      kit.cyl(g, "#cbd5e1", [0, 0.54, 0], 0.112, 0.116, 0.13, { seg: 18, mat: { metal: 0.75, rough: 0.22 } });
      kit.box(g, "#1e293b", [0.135, 0.28, 0], [0.04, 0.26, 0.04]);
      kit.torus(g, "#ffe4e6", [0, 0.36, 0], 0.118, 0.014, { rot: [Math.PI / 2, 0, 0] });
      return g;
    },
  },
  {
    index: 19,
    name: "Camp stove",
    kind: "object",
    color: "#0d9488",
    build(kit: ModelKit): THREE.Object3D {
      const g = new THREE.Group();
      // Teal fuel canister base
      kit.cyl(g, "#0d9488", [0, 0.16, 0], 0.16, 0.17, 0.32, { seg: 18, mat: { rough: 0.35, metal: 0.2 } });
      kit.dome(g, "#14b8a6", [0, 0.32, 0], 0.16, { scale: [1, 0.5, 1] });
      // Burner stem, pot supports & bright blue ring flame
      kit.cyl(g, "#94a3b8", [0, 0.43, 0], 0.045, 0.055, 0.12, { seg: 12, mat: { metal: 0.7, rough: 0.3 } });
      kit.box(g, "#475569", [0, 0.5, 0], [0.32, 0.025, 0.035]);
      kit.box(g, "#475569", [0, 0.5, 0], [0.035, 0.025, 0.32]);
      kit.torus(g, "#38bdf8", [0, 0.48, 0], 0.07, 0.022, {
        rot: [Math.PI / 2, 0, 0],
        shadow: false,
        mat: { emissive: "#0ea5e9", emissiveIntensity: 0.9 },
      });
      return g;
    },
  },
  {
    index: 20,
    name: "Berry basket",
    kind: "object",
    color: "#db2777",
    build(kit: ModelKit): THREE.Object3D {
      const g = new THREE.Group();
      kit.cyl(g, "#b8864b", [0, 0.14, 0], 0.22, 0.16, 0.28, { seg: 16 });
      kit.torus(g, "#8c5a32", [0, 0.28, 0], 0.22, 0.022, { rot: [Math.PI / 2, 0, 0] });
      kit.torus(g, "#8c5a32", [0, 0.28, 0], 0.22, 0.018, { arc: Math.PI });
      // Mound of ripe pink & magenta wild berries
      const berries: ReadonlyArray<readonly [number, number, number, string]> = [
        [0, 0.31, 0, "#db2777"],
        [-0.08, 0.29, 0.06, "#be185d"],
        [0.08, 0.29, 0.05, "#ec4899"],
        [-0.06, 0.29, -0.07, "#db2777"],
        [0.07, 0.29, -0.06, "#be185d"],
        [0, 0.36, 0.02, "#f472b6"],
      ];
      for (const [bx, by, bz, bc] of berries) {
        kit.sphere(g, bc, [bx, by, bz], 0.065, { seg: 10 });
      }
      return g;
    },
  },
  {
    index: 21,
    name: "Trail map",
    kind: "object",
    color: "#fef08a",
    build(kit: ModelKit): THREE.Object3D {
      const g = new THREE.Group();
      kit.rbox(g, "#6b4226", [0, 0.03, 0], [0.46, 0.06, 0.22], 0.02);
      // Accordion-folded standing map panels
      kit.box(g, "#fef08a", [-0.15, 0.28, 0.02], [0.16, 0.44, 0.025], { rot: [0, 0.35, 0] });
      kit.box(g, "#fde047", [0, 0.28, -0.02], [0.16, 0.44, 0.025], { rot: [0, -0.35, 0] });
      kit.box(g, "#fef08a", [0.15, 0.28, 0.02], [0.16, 0.44, 0.025], { rot: [0, 0.35, 0] });
      // Green forest contour & red route marker
      kit.sphere(g, "#16a34a", [-0.14, 0.32, 0.04], 0.055, { scale: [1, 1.3, 0.3], seg: 8, shadow: false });
      kit.sphere(g, "#ef4444", [0.02, 0.36, 0.005], 0.032, { seg: 8, shadow: false });
      return g;
    },
  },
  {
    index: 22,
    name: "First aid kit",
    kind: "object",
    color: "#15803d",
    build(kit: ModelKit): THREE.Object3D {
      const g = new THREE.Group();
      kit.rbox(g, "#15803d", [0, 0.2, 0], [0.44, 0.36, 0.2], 0.035);
      // White cross on green, the standard first aid sign, front and back
      for (const sz of [-0.105, 0.105]) {
        kit.box(g, "#f8fafc", [0, 0.2, sz], [0.16, 0.055, 0.012], { shadow: false });
        kit.box(g, "#f8fafc", [0, 0.2, sz], [0.055, 0.16, 0.012], { shadow: false });
      }
      // Top carry handle & latches
      kit.torus(g, "#14532d", [0, 0.39, 0], 0.07, 0.016, { arc: Math.PI });
      kit.box(g, "#94a3b8", [-0.13, 0.39, 0], [0.05, 0.03, 0.12]);
      kit.box(g, "#94a3b8", [0.13, 0.39, 0], [0.05, 0.03, 0.12]);
      return g;
    },
  },
  {
    index: 23,
    name: "Birdhouse",
    kind: "object",
    color: "#84cc16",
    build(kit: ModelKit): THREE.Object3D {
      const g = new THREE.Group();
      kit.cyl(g, "#78350f", [0, 0.09, 0], 0.04, 0.05, 0.18, { seg: 10 });
      kit.rbox(g, "#84cc16", [0, 0.32, 0], [0.3, 0.32, 0.28], 0.02);
      // Pitched cedar roof
      kit.cone(g, "#92400e", [0, 0.58, 0], 0.26, 0.22, { seg: 4, rot: [0, Math.PI / 4, 0] });
      // Round entry hole & wooden perch peg
      kit.cyl(g, "#1c1917", [0, 0.35, 0.142], 0.055, 0.055, 0.02, { rot: [Math.PI / 2, 0, 0], seg: 14, shadow: false });
      kit.cyl(g, "#d97706", [0, 0.24, 0.18], 0.016, 0.016, 0.1, { rot: [Math.PI / 2, 0, 0], seg: 8 });
      return g;
    },
  },
];
