// Author: Prof Ash (ash@keyexchange.org)
import * as THREE from "three";
import type { ModelKit } from "../models.ts";
import type { ThingSpec } from "../palaceTypes.ts";
import { onRing } from "../geom.ts";

/**
 * 24 handcrafted characters and household objects for Palace 0 (Family Home).
 * Every thing sits on y = 0, faces +Z, 0.45..0.92 tall, <= 0.85 wide,
 * with a distinct silhouette and main colour.
 */
export const HOME_THINGS: readonly ThingSpec[] = [
  // ------------------------------------------------------------------ Characters (8)
  {
    index: 0,
    name: "Grandfather",
    kind: "character",
    color: "#3f5e8a",
    build(kit) {
      const g = new THREE.Group();
      const rig = kit.person(g, {
        skin: "#f0c8a8",
        hair: "#d2d4d8",
        hairStyle: "short",
        top: "#3f5e8a",
        bottom: "#4a433d",
        shoes: "#2b221e",
        beard: "#d2d4d8",
        glasses: true,
        pose: "down",
      });
      // Wooden walking cane in right hand
      kit.cyl(rig.rightHand, "#6e4626", [0.02, -0.16, 0.04], 0.015, 0.013, 0.42, { seg: 8 });
      kit.torus(rig.rightHand, "#6e4626", [0.02, 0.05, 0.01], 0.04, 0.014, { arc: Math.PI, rot: [0, Math.PI / 2, 0] });
      return g;
    },
  },
  {
    index: 1,
    name: "Mother",
    kind: "character",
    color: "#c85a6a",
    build(kit) {
      const g = new THREE.Group();
      const rig = kit.person(g, {
        skin: "#eab996",
        hair: "#4c3224",
        hairStyle: "ponytail",
        top: "#c85a6a",
        bottom: "#35495e",
        dress: true,
        shoes: "#5c342b",
        pose: "forward",
      });
      // Holding a warm cream mug
      kit.cyl(rig.rightHand, "#f7efe1", [0, 0.02, 0.04], 0.045, 0.04, 0.08, { seg: 12 });
      kit.torus(rig.rightHand, "#f7efe1", [0.045, 0.02, 0.04], 0.025, 0.008);
      return g;
    },
  },
  {
    index: 2,
    name: "Child",
    kind: "character",
    color: "#e8a832",
    build(kit) {
      const g = new THREE.Group();
      kit.person(g, {
        skin: "#f1c7a2",
        hair: "#5c3b22",
        hairStyle: "curly",
        top: "#e8a832",
        bottom: "#3d668f",
        shoes: "#d9463e",
        hat: "cap",
        hatColor: "#2d7863",
        pose: "wave",
        build: "child",
      });
      return g;
    },
  },
  {
    index: 3,
    name: "Tabby cat",
    kind: "character",
    color: "#d47a34",
    build(kit) {
      const g = new THREE.Group();
      kit.quadruped(g, {
        body: "#d47a34",
        belly: "#f5e6cc",
        ears: "pointy",
        tail: "long",
        sitting: true,
        size: 1.15,
        snout: 0.25,
        nose: "#e07b82",
        spots: "#9c4d18",
      });
      // Whiskers
      for (const s of [-1, 1]) {
        kit.cyl(g, "#3a2a20", [s * 0.11, 0.41, 0.14], 0.005, 0.005, 0.12, { rot: [0, 0, Math.PI / 2 + s * 0.15], seg: 6, shadow: false });
      }
      return g;
    },
  },
  {
    index: 4,
    name: "Family dog",
    kind: "character",
    color: "#9c6b43",
    build(kit) {
      const g = new THREE.Group();
      kit.quadruped(g, {
        body: "#9c6b43",
        belly: "#d9b68c",
        ears: "floppy",
        tail: "bushy",
        size: 1.2,
        snout: 0.65,
        legs: 1.1,
        nose: "#241d1a",
      });
      // Red collar with gold tag
      kit.torus(g, "#c9382e", [0, 0.39, 0.16], 0.095, 0.022, { rot: [1.1, 0, 0] });
      kit.sphere(g, "#e8be4a", [0, 0.32, 0.25], 0.025, { shadow: false });
      return g;
    },
  },
  {
    index: 5,
    name: "House rabbit",
    kind: "character",
    color: "#e6dfd3",
    build(kit) {
      const g = new THREE.Group();
      kit.quadruped(g, {
        body: "#e6dfd3",
        belly: "#ffffff",
        ears: "long",
        tail: "short",
        sitting: true,
        size: 1.05,
        snout: 0.2,
        nose: "#eb94a0",
      });
      return g;
    },
  },
  {
    index: 6,
    name: "Parrot",
    kind: "character",
    color: "#2c9e5b",
    build(kit) {
      const g = new THREE.Group();
      // Wooden T-perch so the parrot stands at a good height
      kit.cyl(g, "#7d5230", [0, 0.02, 0], 0.14, 0.15, 0.04, { seg: 16 });
      kit.cyl(g, "#7d5230", [0, 0.12, 0], 0.022, 0.025, 0.2, { seg: 10 });
      kit.cyl(g, "#8f613b", [0, 0.21, 0], 0.02, 0.02, 0.26, { rot: [0, 0, Math.PI / 2], seg: 10 });
      const b = kit.bird(g, {
        body: "#2c9e5b",
        wing: "#d93b34",
        beak: "#f0b429",
        size: 1.05,
        longTail: true,
        tuft: true,
        legs: "#5e5a54",
      });
      b.position.y = 0.21;
      return g;
    },
  },
  {
    index: 7,
    name: "Baby",
    kind: "character",
    color: "#7db8e8",
    build(kit) {
      const g = new THREE.Group();
      const rig = kit.person(g, {
        skin: "#f6cfb2",
        hair: "#a87644",
        hairStyle: "short",
        top: "#7db8e8",
        bottom: "#7db8e8",
        shoes: "#ffffff",
        hat: "beanie",
        hatColor: "#f2c14e",
        pose: "up",
        build: "child",
      });
      rig.root.scale.setScalar(0.62);
      // Toy rattle
      kit.cyl(rig.rightHand, "#f2c14e", [0, 0.04, 0], 0.015, 0.015, 0.1, { seg: 8 });
      kit.sphere(rig.rightHand, "#e85d75", [0, 0.1, 0], 0.045, { seg: 12 });
      return g;
    },
  },

  // ------------------------------------------------------------------ Objects (16)
  {
    index: 8,
    name: "Table lamp",
    kind: "object",
    color: "#f2d56b",
    build(kit) {
      const g = new THREE.Group();
      kit.lathe(g, "#3d6b7d", [0, 0, 0], [
        [0.14, 0],
        [0.16, 0.06],
        [0.11, 0.2],
        [0.06, 0.34],
        [0.08, 0.38],
      ]);
      kit.cyl(g, "#d4a442", [0, 0.42, 0], 0.022, 0.022, 0.12, { seg: 10 });
      kit.cyl(g, "#f2d56b", [0, 0.58, 0], 0.15, 0.24, 0.28, {
        seg: 20,
        mat: { emissive: "#ffe494", emissiveIntensity: 0.35 },
      });
      kit.sphere(g, "#d4a442", [0, 0.74, 0], 0.032);
      return g;
    },
  },
  {
    index: 9,
    name: "Cushion",
    kind: "object",
    color: "#a8384b",
    build(kit) {
      const g = new THREE.Group();
      kit.rbox(g, "#a8384b", [0, 0.24, 0], [0.46, 0.44, 0.2], 0.08, { rot: [-0.12, 0, 0] });
      kit.sphere(g, "#e8be4a", [0, 0.24, 0.09], 0.04, { shadow: false });
      for (const sx of [-1, 1]) {
        for (const sy of [-1, 1]) {
          kit.sphere(g, "#e8be4a", [sx * 0.23, 0.24 + sy * 0.21, 0], 0.038);
        }
      }
      return g;
    },
  },
  {
    index: 10,
    name: "Wall clock",
    kind: "object",
    color: "#6b4423",
    build(kit) {
      const g = new THREE.Group();
      // Standing tabletop/wall regulator clock with pendulum
      kit.rbox(g, "#6b4423", [0, 0.04, 0], [0.34, 0.08, 0.2], 0.02);
      kit.rbox(g, "#6b4423", [0, 0.34, 0], [0.24, 0.52, 0.14], 0.02);
      kit.cyl(g, "#6b4423", [0, 0.54, 0], 0.21, 0.21, 0.14, { rot: [Math.PI / 2, 0, 0], seg: 24 });
      kit.cyl(g, "#fbf5e6", [0, 0.54, 0.06], 0.17, 0.17, 0.04, { rot: [Math.PI / 2, 0, 0], seg: 24, shadow: false });
      kit.box(g, "#1d1a22", [0, 0.59, 0.09], [0.02, 0.11, 0.01], { shadow: false });
      kit.box(g, "#1d1a22", [0.04, 0.54, 0.09], [0.09, 0.02, 0.01], { shadow: false });
      kit.cyl(g, "#d4a442", [0, 0.22, 0.075], 0.055, 0.055, 0.02, { rot: [Math.PI / 2, 0, 0], seg: 14 });
      return g;
    },
  },
  {
    index: 11,
    name: "Houseplant",
    kind: "object",
    color: "#3d7a42",
    build(kit) {
      const g = new THREE.Group();
      kit.cyl(g, "#c46b47", [0, 0.14, 0], 0.16, 0.11, 0.28, { seg: 18 });
      kit.cyl(g, "#d67a54", [0, 0.27, 0], 0.175, 0.165, 0.05, { seg: 18 });
      kit.cyl(g, "#4f3a2c", [0, 0.28, 0], 0.145, 0.145, 0.02, { seg: 16 });
      for (let i = 0; i < 7; i += 1) {
        const a = (i / 7) * Math.PI * 2;
        const leaf = kit.group(g, onRing(0.05, a, 0.29, 0, 0), [0, -a, 0]);
        kit.cyl(leaf, "#2d6134", [0.05, 0.14, 0], 0.012, 0.015, 0.28, { rot: [0, 0, -0.35], seg: 6 });
        kit.sphere(leaf, i % 2 === 0 ? "#3d7a42" : "#529955", [0.13, 0.28 + (i % 3) * 0.05, 0], 0.1, {
          scale: [1.3, 0.32, 0.85],
          rot: [0, 0, -0.3],
        });
      }
      return g;
    },
  },
  {
    index: 12,
    name: "Stack of books",
    kind: "object",
    color: "#2e4c7d",
    build(kit) {
      const g = new THREE.Group();
      const books = [
        { y: 0.07, w: 0.44, d: 0.32, h: 0.13, c: "#2e4c7d", ry: 0.04 },
        { y: 0.2, w: 0.4, d: 0.3, h: 0.12, c: "#b5483a", ry: -0.14 },
        { y: 0.32, w: 0.38, d: 0.28, h: 0.11, c: "#3f7a56", ry: 0.18 },
        { y: 0.43, w: 0.34, d: 0.26, h: 0.1, c: "#d99d38", ry: -0.06 },
      ];
      for (const b of books) {
        const bg = kit.group(g, [0, b.y, 0], [0, b.ry, 0]);
        kit.rbox(bg, b.c, [0, 0, 0], [b.w, b.h, b.d], 0.015);
        kit.box(bg, "#f5efe0", [0.02, 0, 0.02], [b.w - 0.04, b.h - 0.025, b.d - 0.04], { shadow: false });
      }
      return g;
    },
  },
  {
    index: 13,
    name: "Teacup",
    kind: "object",
    color: "#d9c7e8",
    build(kit) {
      const g = new THREE.Group();
      kit.cyl(g, "#e8dff0", [0, 0.02, 0], 0.24, 0.17, 0.04, { seg: 24 });
      kit.lathe(g, "#d9c7e8", [0, 0.04, 0], [
        [0.11, 0],
        [0.14, 0.08],
        [0.17, 0.24],
        [0.18, 0.3],
      ]);
      kit.cyl(g, "#8c5230", [0, 0.31, 0], 0.155, 0.155, 0.02, { seg: 20, shadow: false });
      kit.torus(g, "#d9c7e8", [0.18, 0.19, 0], 0.075, 0.022);
      // Little rising steam curl
      kit.tube(g, "#ffffff", [[0, 0.34, 0], [0.04, 0.44, 0.02], [-0.03, 0.54, 0]], 0.016, {
        mat: { opacity: 0.75 },
        shadow: false,
      });
      return g;
    },
  },
  {
    index: 14,
    name: "Slippers",
    kind: "object",
    color: "#7a5496",
    build(kit) {
      const g = new THREE.Group();
      // Pair of cozy plush slippers resting on a low cedar shoe box so height >= 0.45
      kit.rbox(g, "#c79e72", [0, 0.13, 0], [0.54, 0.26, 0.42], 0.02);
      kit.rbox(g, "#b3875b", [0, 0.26, 0], [0.56, 0.04, 0.44], 0.015);
      for (const s of [-1, 1]) {
        const sl = kit.group(g, [s * 0.14, 0.28, 0.02], [0, s * 0.12, 0]);
        kit.rbox(sl, "#5e3d78", [0, 0.025, 0], [0.16, 0.05, 0.34], 0.025);
        kit.sphere(sl, "#7a5496", [0, 0.08, 0.06], 0.095, { scale: [0.95, 0.72, 1.35] });
        kit.torus(sl, "#f5efe6", [0, 0.1, -0.02], 0.072, 0.028, { rot: [0.35, 0, 0] });
      }
      return g;
    },
  },
  {
    index: 15,
    name: "Umbrella",
    kind: "object",
    color: "#1f7a8c",
    build(kit) {
      const g = new THREE.Group();
      // Standing folded/half-open umbrella with curved wooden crook handle
      kit.cyl(g, "#5e3c24", [0, 0.05, 0], 0.02, 0.012, 0.1, { seg: 10 });
      kit.cone(g, "#1f7a8c", [0, 0.34, 0], 0.18, 0.56, { seg: 10, rot: [Math.PI, 0, 0] });
      kit.cyl(g, "#f2c14e", [0, 0.36, 0], 0.105, 0.105, 0.04, { seg: 16 });
      kit.cyl(g, "#5e3c24", [0, 0.68, 0], 0.022, 0.022, 0.24, { seg: 10 });
      kit.torus(g, "#7d4f2c", [0.055, 0.8, 0], 0.055, 0.022, { arc: Math.PI });
      return g;
    },
  },
  {
    index: 16,
    name: "Teddy bear",
    kind: "object",
    color: "#b8834a",
    build(kit) {
      const g = new THREE.Group();
      kit.sphere(g, "#b8834a", [0, 0.22, 0], 0.18, { scale: [1, 1.1, 0.9] });
      kit.sphere(g, "#e0bc8b", [0, 0.21, 0.12], 0.11, { scale: [1, 1.1, 0.5], shadow: false });
      for (const s of [-1, 1]) {
        kit.sphere(g, "#b8834a", [s * 0.14, 0.08, 0.13], 0.085, { scale: [0.85, 0.75, 1.15] });
        kit.sphere(g, "#b8834a", [s * 0.19, 0.29, 0.06], 0.07, { scale: [0.75, 1.1, 0.85], rot: [0, 0, s * 0.4] });
      }
      kit.sphere(g, "#b8834a", [0, 0.48, 0.02], 0.145);
      kit.sphere(g, "#e0bc8b", [0, 0.44, 0.14], 0.062, { scale: [1.1, 0.8, 0.8] });
      kit.sphere(g, "#2a1e17", [0, 0.46, 0.19], 0.024, { shadow: false });
      kit.eyes(g, [0, 0.51, 0.14], 0.052, 0.018);
      for (const s of [-1, 1]) {
        kit.sphere(g, "#b8834a", [s * 0.11, 0.6, 0], 0.055, { scale: [1, 1, 0.6] });
        kit.sphere(g, "#d63b45", [s * 0.055, 0.35, 0.14], 0.04, { scale: [1.2, 0.7, 0.6] });
      }
      return g;
    },
  },
  {
    index: 17,
    name: "Guitar",
    kind: "object",
    color: "#d96b27",
    build(kit) {
      const g = new THREE.Group();
      kit.rbox(g, "#2d2826", [0, 0.03, -0.04], [0.24, 0.06, 0.22], 0.015);
      // Lower and upper bouts
      kit.cyl(g, "#d96b27", [0, 0.22, 0], 0.18, 0.18, 0.09, { rot: [Math.PI / 2, 0, 0], seg: 20 });
      kit.cyl(g, "#d96b27", [0, 0.4, 0], 0.135, 0.135, 0.09, { rot: [Math.PI / 2, 0, 0], seg: 20 });
      // Soundhole and bridge
      kit.cyl(g, "#2a1b12", [0, 0.34, 0.048], 0.052, 0.052, 0.01, { rot: [Math.PI / 2, 0, 0], seg: 16, shadow: false });
      kit.box(g, "#422818", [0, 0.2, 0.05], [0.11, 0.03, 0.02], { shadow: false });
      // Neck and headstock
      kit.box(g, "#5c361e", [0, 0.65, 0], [0.06, 0.34, 0.035]);
      kit.rbox(g, "#422614", [0, 0.84, 0], [0.085, 0.1, 0.038], 0.01);
      return g;
    },
  },
  {
    index: 18,
    name: "Candle",
    kind: "object",
    color: "#f5efe0",
    build(kit) {
      const g = new THREE.Group();
      kit.cyl(g, "#d4a442", [0, 0.025, 0], 0.18, 0.14, 0.05, { seg: 20 });
      kit.torus(g, "#d4a442", [0.18, 0.07, 0], 0.05, 0.014);
      kit.cyl(g, "#f5efe0", [0, 0.26, 0], 0.095, 0.1, 0.42, { seg: 20 });
      kit.cyl(g, "#2a2420", [0, 0.48, 0], 0.008, 0.008, 0.04, { seg: 6 });
      kit.sphere(g, "#ff9d2e", [0, 0.55, 0], 0.048, {
        scale: [0.7, 1.5, 0.7],
        shadow: false,
        mat: { emissive: "#ff881a", emissiveIntensity: 1.4 },
      });
      return g;
    },
  },
  {
    index: 19,
    name: "Alarm clock",
    kind: "object",
    color: "#d93829",
    build(kit) {
      const g = new THREE.Group();
      for (const s of [-1, 1]) {
        kit.cyl(g, "#d4a442", [s * 0.12, 0.05, 0], 0.022, 0.028, 0.1, { rot: [0, 0, s * 0.35], seg: 10 });
      }
      kit.cyl(g, "#d93829", [0, 0.26, 0], 0.2, 0.2, 0.13, { rot: [Math.PI / 2, 0, 0], seg: 24 });
      kit.cyl(g, "#fbf8f0", [0, 0.26, 0.055], 0.16, 0.16, 0.04, { rot: [Math.PI / 2, 0, 0], seg: 24, shadow: false });
      kit.box(g, "#1d1a22", [0, 0.31, 0.08], [0.02, 0.1, 0.01], { shadow: false });
      kit.box(g, "#1d1a22", [0.04, 0.26, 0.08], [0.08, 0.02, 0.01], { shadow: false });
      for (const s of [-1, 1]) {
        kit.dome(g, "#e0b34c", [s * 0.14, 0.44, 0], 0.075, { rot: [0, 0, -s * 0.55] });
      }
      kit.cyl(g, "#d4a442", [0, 0.49, 0], 0.015, 0.015, 0.09, { seg: 8 });
      return g;
    },
  },
  {
    index: 20,
    name: "Photo frame",
    kind: "object",
    color: "#c9a23f",
    build(kit) {
      const g = new THREE.Group();
      const fr = kit.group(g, [0, 0.28, 0], [-0.14, 0, 0]);
      kit.rbox(fr, "#c9a23f", [0, 0, 0], [0.42, 0.52, 0.06], 0.015);
      // Miniature landscape inside
      kit.box(fr, "#8ec5eb", [0, 0.06, 0.032], [0.32, 0.28, 0.01], { shadow: false });
      kit.box(fr, "#5d9956", [0, -0.12, 0.032], [0.32, 0.14, 0.01], { shadow: false });
      kit.sphere(fr, "#f5d358", [0.08, 0.12, 0.035], 0.045, { scale: [1, 1, 0.2], shadow: false });
      // Kickstand leg behind
      kit.box(g, "#7d5b2c", [0, 0.18, -0.12], [0.08, 0.36, 0.03], { rot: [0.45, 0, 0] });
      return g;
    },
  },
  {
    index: 21,
    name: "Wicker basket",
    kind: "object",
    color: "#c49a6c",
    build(kit) {
      const g = new THREE.Group();
      kit.cyl(g, "#c49a6c", [0, 0.22, 0], 0.22, 0.17, 0.44, { seg: 20 });
      for (const y of [0.1, 0.22, 0.34, 0.44]) {
        kit.torus(g, "#9e754a", [0, y, 0], 0.185 + y * 0.08, 0.018, { rot: [Math.PI / 2, 0, 0] });
      }
      // Folded blue blanket tucked inside
      kit.rbox(g, "#4c7ba0", [0, 0.46, 0], [0.28, 0.12, 0.24], 0.04, { rot: [0.1, 0.3, -0.1] });
      return g;
    },
  },
  {
    index: 22,
    name: "Keychain",
    kind: "object",
    color: "#7a8793",
    build(kit) {
      const g = new THREE.Group();
      // Upright decorative key stand / oversized brass key on steel ring
      kit.torus(g, "#7a8793", [0, 0.48, 0], 0.11, 0.022);
      // Oversized brass house key hanging down
      kit.torus(g, "#d6a53e", [0, 0.33, 0.02], 0.065, 0.022);
      kit.cyl(g, "#d6a53e", [0, 0.16, 0.02], 0.02, 0.02, 0.28, { seg: 10 });
      kit.box(g, "#d6a53e", [0.055, 0.07, 0.02], [0.09, 0.035, 0.02]);
      kit.box(g, "#d6a53e", [0.045, 0.13, 0.02], [0.07, 0.03, 0.02]);
      // Leather green tag fob
      kit.rbox(g, "#3d8560", [-0.1, 0.26, -0.02], [0.09, 0.18, 0.025], 0.015, { rot: [0, 0, -0.22] });
      return g;
    },
  },
  {
    index: 23,
    name: "Globe",
    kind: "object",
    color: "#2980b9",
    build(kit) {
      const g = new THREE.Group();
      kit.cyl(g, "#754b2a", [0, 0.03, 0], 0.16, 0.18, 0.06, { seg: 20 });
      kit.cyl(g, "#d4a442", [0, 0.12, 0], 0.025, 0.035, 0.14, { seg: 12 });
      kit.torus(g, "#d4a442", [0, 0.4, 0], 0.22, 0.018, { arc: Math.PI * 1.15, rot: [0, 0, -Math.PI * 0.55] });
      kit.sphere(g, "#2980b9", [0, 0.4, 0], 0.19, { seg: 20 });
      // Green continents
      kit.sphere(g, "#4c9956", [0.06, 0.46, 0.14], 0.065, { scale: [1.3, 0.9, 0.5], shadow: false });
      kit.sphere(g, "#4c9956", [-0.1, 0.36, 0.12], 0.06, { scale: [0.9, 1.2, 0.5], shadow: false });
      kit.sphere(g, "#4c9956", [0.04, 0.42, -0.15], 0.07, { scale: [1.2, 1.0, 0.45], shadow: false });
      return g;
    },
  },
];
