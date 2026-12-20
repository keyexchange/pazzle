import * as THREE from "three";
import { describe, expect, it, vi } from "vitest";
import {
  ModelKit,
  buildThing,
  measure,
  type ArmPose,
  type BodyBuild,
  type EarStyle,
  type HairStyle,
  type HatStyle,
  type TailStyle,
} from "../../src/scenes/models.ts";

describe("ModelKit primitives, caching, and disposal", () => {
  it("creates and caches materials, custom materials, geometries, and every primitive", () => {
    const kit = new ModelKit();
    const root = new THREE.Group();

    expect(kit.isDisposed()).toBe(false);
    expect(kit.stats()).toEqual({ geometries: 0, materials: 0 });

    // Material options and cache hits
    const mDefault = kit.mat("#cc5533");
    const mDefaultHit = kit.mat("#cc5533");
    expect(mDefaultHit).toBe(mDefault);
    expect(mDefault.side).toBe(THREE.FrontSide);
    expect(mDefault.transparent).toBe(false);

    const mFull = kit.mat("#3366cc", {
      rough: 0.25,
      metal: 0.5,
      emissive: "#112244",
      emissiveIntensity: 0.9,
      opacity: 0.6,
      flat: true,
      doubleSide: true,
    });
    expect(mFull.roughness).toBe(0.25);
    expect(mFull.metalness).toBe(0.5);
    expect(mFull.emissiveIntensity).toBe(0.9);
    expect(mFull.transparent).toBe(true);
    expect(mFull.opacity).toBe(0.6);
    expect(mFull.depthWrite).toBe(false);
    expect(mFull.flatShading).toBe(true);
    expect(mFull.side).toBe(THREE.DoubleSide);

    // Emissive with default emissiveIntensity
    const mEmissiveDef = kit.mat("#ffeeaa", { emissive: "#ffaa00" });
    expect(mEmissiveDef.emissiveIntensity).toBe(0.6);

    // ownMaterial cache
    const matFactory = vi.fn(() => new THREE.MeshBasicMaterial({ color: "#ffffff" }));
    const own1 = kit.ownMaterial("custom-basic", matFactory);
    const own2 = kit.ownMaterial("custom-basic", matFactory);
    expect(own2).toBe(own1);
    expect(matFactory).toHaveBeenCalledTimes(1);

    // geo cache
    const geoFactory = vi.fn(() => new THREE.BoxGeometry(1, 1, 1));
    const g1 = kit.geo("custom-box", geoFactory);
    const g2 = kit.geo("custom-box", geoFactory);
    expect(g2).toBe(g1);
    expect(geoFactory).toHaveBeenCalledTimes(1);

    // group with default and custom pos/rot
    const gDef = kit.group(root);
    expect(gDef.position.toArray()).toEqual([0, 0, 0]);
    const gPos = kit.group(root, [1, 2, 3], [0.1, 0.2, 0.3]);
    expect(gPos.position.toArray()).toEqual([1, 2, 3]);

    // mesh options: rot, scalar scale, tuple scale, shadow false
    const box1 = kit.box(root, "#aa4444", [0, 0.5, 0], [0.4, 0.4, 0.4], {
      rot: [0.1, 0.2, 0.3],
      scale: 1.5,
      shadow: false,
    });
    expect(box1.castShadow).toBe(false);
    expect(box1.scale.x).toBe(1.5);

    const box2 = kit.box(root, "#aa4444", [1, 0.5, 0], [0.4, 0.4, 0.4], { scale: [1, 2, 3] });
    expect(box2.castShadow).toBe(true);
    expect(box2.scale.toArray()).toEqual([1, 2, 3]);

    // rbox default radius and clamped radius (> half size)
    kit.rbox(root, "#44aa44", [0, 0, 0], [0.4, 0.2, 0.4]);
    kit.rbox(root, "#44aa44", [0, 0, 0], [0.2, 0.1, 0.2], 5);

    // cyl default, custom seg, open true
    kit.cyl(root, "#4444aa", [0, 0, 0], 0.2, 0.2, 0.5);
    kit.cyl(root, "#4444aa", [0, 0, 0], 0.2, 0.15, 0.5, { seg: 12, open: true });

    // sphere, dome, cone, torus, capsule
    kit.sphere(root, "#888888", [0, 0, 0], 0.2);
    kit.sphere(root, "#888888", [0, 0, 0], 0.2, { seg: 10 });
    kit.dome(root, "#888888", [0, 0, 0], 0.2);
    kit.cone(root, "#888888", [0, 0, 0], 0.2, 0.5);
    kit.cone(root, "#888888", [0, 0, 0], 0.2, 0.5, { seg: 8 });
    kit.torus(root, "#888888", [0, 0, 0], 0.2, 0.05);
    kit.torus(root, "#888888", [0, 0, 0], 0.2, 0.05, { arc: Math.PI });
    kit.capsule(root, "#888888", [0, 0, 0], 0.1, 0.2);

    // lathe default and custom seg
    kit.lathe(root, "#aaaaaa", [0, 0, 0], [[0.1, 0], [0.2, 0.2], [0.1, 0.4]]);
    kit.lathe(root, "#aaaaaa", [0, 0, 0], [[0.1, 0], [0.15, 0.3]], { seg: 12 });

    // extrude with default bevel and bevel: 0
    const tri = [[0, 0], [0.3, 0], [0.15, 0.3]] as const;
    kit.extrude(root, "#bbbbbb", [0, 0, 0], tri, 0.1);
    kit.extrude(root, "#bbbbbb", [0, 0, 0], tri, 0.1, { bevel: 0 });

    // tube, disc, plane, eyes
    kit.tube(root, "#cccccc", [[0, 0, 0], [0.1, 0.2, 0.1], [0.2, 0.3, 0]], 0.02);
    kit.disc(root, "#dddddd", [0, 0, 0], 0.3);
    kit.plane(root, "#eeeeee", [0, 0, 0], 0.5, 0.5);
    kit.eyes(root, [0, 0.5, 0.1], 0.04, 0.015);

    const beforeDispose = kit.stats();
    expect(beforeDispose.geometries).toBeGreaterThan(15);
    expect(beforeDispose.materials).toBeGreaterThan(5);

    kit.dispose();
    expect(kit.isDisposed()).toBe(true);
    expect(kit.stats()).toEqual({ geometries: 0, materials: 0 });
    // Safe to call twice
    kit.dispose();
    expect(kit.stats()).toEqual({ geometries: 0, materials: 0 });
  });

  it("builds people across every hair style, hat, pose, build, dress, apron, beard, and glasses", () => {
    const kit = new ModelKit();
    const root = new THREE.Group();

    const hairs: HairStyle[] = ["short", "long", "bun", "bald", "curly", "ponytail"];
    const hats: HatStyle[] = ["none", "chef", "cap", "top", "helmet", "conductor", "sunhat", "beanie", "beret", "ranger"];
    const poses: ArmPose[] = ["down", "wave", "forward", "up", "hips"];
    const builds: BodyBuild[] = ["slim", "round", "child"];

    for (let i = 0; i < hats.length; i += 1) {
      const rig = kit.person(root, {
        skin: "#f1c29b",
        hair: "#3b2a1e",
        hairStyle: hairs[i % hairs.length],
        top: "#3b6ea5",
        bottom: "#2e3440",
        shoes: i % 2 === 0 ? "#1f1f24" : undefined,
        hat: hats[i],
        hatColor: i % 2 === 0 ? "#d97706" : undefined,
        apron: i % 3 === 0 ? "#f8fafc" : undefined,
        pose: poses[i % poses.length],
        build: builds[i % builds.length],
        dress: i % 2 === 1,
        beard: i % 4 === 0 ? "#4a3728" : undefined,
        glasses: i % 3 === 1,
      });
      expect(rig.headTop).toBeGreaterThan(0.5);
      expect(rig.leftHand.parent).not.toBeNull();
      expect(rig.rightHand.parent).not.toBeNull();
    }

    // Minimal person with all optional fields omitted
    const minimal = kit.person(root, {
      skin: "#f1c29b",
      hair: "#222222",
      top: "#aa4444",
      bottom: "#333333",
    });
    expect(minimal.headTop).toBeGreaterThan(0.8);
    kit.dispose();
  });

  it("builds quadrupeds across every ear, tail, sitting, antlers, spots, and snout option", () => {
    const kit = new ModelKit();
    const root = new THREE.Group();

    const ears: EarStyle[] = ["pointy", "floppy", "round", "long"];
    const tails: TailStyle[] = ["long", "short", "bushy", "curl", "none"];

    // Default quadruped (standing, pointy ears, long tail, default snout)
    const qDef = kit.quadruped(root, { body: "#c67c4e" });
    expect(qDef.children.length).toBeGreaterThan(0);

    for (let i = 0; i < tails.length; i += 1) {
      const q = kit.quadruped(root, {
        body: "#8d5524",
        belly: i % 2 === 0 ? "#f3e5d0" : undefined,
        ears: ears[i % ears.length],
        tail: tails[i],
        size: 0.8 + i * 0.1,
        snout: i === 0 ? 0 : 0.6,
        legs: 1.1,
        nose: "#111111",
        sitting: i % 2 === 1,
        antlers: i === 1 ? "#6b4f35" : undefined,
        spots: i === 1 || i === 2 ? "#3b2a1e" : undefined,
      });
      expect(q.children.length).toBeGreaterThan(0);
    }

    // Floppy ears with belly === body (uses nose colour)
    kit.quadruped(root, { body: "#8d5524", ears: "floppy", tail: "none", snout: 0 });
    kit.dispose();
  });

  it("builds birds with flatBeak, tuft, longTail, and defaults", () => {
    const kit = new ModelKit();
    const root = new THREE.Group();

    const b1 = kit.bird(root, { body: "#6b7280" });
    const b2 = kit.bird(root, {
      body: "#f59e0b",
      wing: "#b45309",
      beak: "#ea580c",
      legs: "#d97706",
      size: 1.2,
      flatBeak: true,
      tuft: true,
      longTail: true,
    });
    expect(b1.children.length).toBeGreaterThan(0);
    expect(b2.children.length).toBeGreaterThan(b1.children.length);
    kit.dispose();
  });

  it("normalises offset models to y=0 in buildThing, leaves grounded models alone, and measures bounds", () => {
    const kit = new ModelKit();

    const lifted = buildThing(kit, (k) => {
      const g = new THREE.Group();
      k.box(g, "#ff5500", [0, 1.0, 0], [0.4, 0.6, 0.4]); // min.y = 0.7
      return g;
    });
    const liftedMetrics = measure(lifted);
    expect(liftedMetrics.box.min.y).toBeCloseTo(0, 4);
    expect(liftedMetrics.size.y).toBeCloseTo(0.6, 4);

    const grounded = buildThing(kit, (k) => {
      const g = new THREE.Group();
      k.box(g, "#00aa88", [0, 0.3, 0], [0.5, 0.6, 0.5]); // min.y = 0
      return g;
    });
    expect(grounded.children[0]!.position.y).toBe(0);
    const groundedMetrics = measure(grounded);
    expect(groundedMetrics.box.min.y).toBeCloseTo(0, 4);
    expect(groundedMetrics.size.x).toBeCloseTo(0.5, 4);
    kit.dispose();
  });
});
