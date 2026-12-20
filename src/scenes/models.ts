import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { onRing } from "./geom.ts";

/**
 * Shared parametric model kit for palace decor and things.
 *
 * Every geometry and material is cached per kit (one kit per loaded palace) and released
 * together by `dispose()` when the palace changes, so a scene stays light: hundreds of meshes
 * share a few dozen buffers and materials.
 */

export type P3 = readonly [number, number, number];
export type P2 = readonly [number, number];

export interface MatOpts {
  rough?: number;
  metal?: number;
  emissive?: string;
  emissiveIntensity?: number;
  opacity?: number;
  flat?: boolean;
  doubleSide?: boolean;
}

export interface PartOpts {
  rot?: P3;
  scale?: P3 | number;
  mat?: MatOpts;
  /** Defaults to true. Set false for tiny or glowing parts. */
  shadow?: boolean;
}

export type HairStyle = "short" | "long" | "bun" | "bald" | "curly" | "ponytail";
export type HatStyle =
  | "none"
  | "chef"
  | "cap"
  | "top"
  | "helmet"
  | "conductor"
  | "sunhat"
  | "beanie"
  | "beret"
  | "ranger";
export type ArmPose = "down" | "wave" | "forward" | "up" | "hips";
export type BodyBuild = "slim" | "round" | "child";

export interface PersonOpts {
  skin: string;
  hair: string;
  hairStyle?: HairStyle;
  top: string;
  bottom: string;
  shoes?: string;
  hat?: HatStyle;
  hatColor?: string;
  apron?: string;
  pose?: ArmPose;
  build?: BodyBuild;
  /** Optional skirt / dress silhouette instead of trousers. */
  dress?: boolean;
  beard?: string;
  glasses?: boolean;
}

export interface PersonRig {
  root: THREE.Group;
  /** Hand anchors in the root's space, useful for props. */
  leftHand: THREE.Group;
  rightHand: THREE.Group;
  /** Top of the head (y) in the root's space. */
  headTop: number;
}

export type EarStyle = "pointy" | "floppy" | "round" | "long";
export type TailStyle = "long" | "short" | "bushy" | "curl" | "none";

export interface QuadrupedOpts {
  body: string;
  belly?: string;
  ears?: EarStyle;
  tail?: TailStyle;
  /** 0.5..1.6, overall size. */
  size?: number;
  /** 0..1, how long the snout is. */
  snout?: number;
  /** 0.6..1.8, leg length multiplier. */
  legs?: number;
  nose?: string;
  sitting?: boolean;
  antlers?: string;
  spots?: string;
}

export interface BirdOpts {
  body: string;
  wing?: string;
  beak?: string;
  size?: number;
  flatBeak?: boolean;
  tuft?: boolean;
  longTail?: boolean;
  legs?: string;
}

const INK = "#1d1a22";
const WHITE = "#fbfaf7";

export class ModelKit {
  private readonly geometries = new Map<string, THREE.BufferGeometry>();
  private readonly materials = new Map<string, THREE.Material>();
  private disposed = false;

  /** Number of cached geometries and materials (for tests and budget checks). */
  stats(): { geometries: number; materials: number } {
    return { geometries: this.geometries.size, materials: this.materials.size };
  }

  isDisposed(): boolean {
    return this.disposed;
  }

  mat(color: string, opts: MatOpts = {}): THREE.MeshStandardMaterial {
    const key = [
      color,
      opts.rough ?? 0.62,
      opts.metal ?? 0,
      opts.emissive ?? "",
      opts.emissiveIntensity ?? 0,
      opts.opacity ?? 1,
      opts.flat ? 1 : 0,
      opts.doubleSide ? 1 : 0,
    ].join("|");
    const hit = this.materials.get(key);
    if (hit) {
      return hit as THREE.MeshStandardMaterial;
    }
    const m = new THREE.MeshStandardMaterial({
      color: new THREE.Color(color),
      roughness: opts.rough ?? 0.62,
      metalness: opts.metal ?? 0,
      flatShading: opts.flat ?? false,
      side: opts.doubleSide ? THREE.DoubleSide : THREE.FrontSide,
    });
    if (opts.emissive) {
      m.emissive = new THREE.Color(opts.emissive);
      m.emissiveIntensity = opts.emissiveIntensity ?? 0.6;
    }
    if (opts.opacity !== undefined && opts.opacity < 1) {
      m.transparent = true;
      m.opacity = opts.opacity;
      m.depthWrite = false;
    }
    this.materials.set(key, m);
    return m;
  }

  /** Register a custom material (for example a basic or shader material) for disposal. */
  ownMaterial<T extends THREE.Material>(key: string, factory: () => T): T {
    const hit = this.materials.get(key);
    if (hit) {
      return hit as T;
    }
    const m = factory();
    this.materials.set(key, m);
    return m;
  }

  geo(key: string, factory: () => THREE.BufferGeometry): THREE.BufferGeometry {
    const hit = this.geometries.get(key);
    if (hit) {
      return hit;
    }
    const g = factory();
    this.geometries.set(key, g);
    return g;
  }

  group(parent: THREE.Object3D, pos: P3 = [0, 0, 0], rot: P3 = [0, 0, 0]): THREE.Group {
    const g = new THREE.Group();
    g.position.set(pos[0], pos[1], pos[2]);
    g.rotation.set(rot[0], rot[1], rot[2]);
    parent.add(g);
    return g;
  }

  mesh(
    parent: THREE.Object3D,
    geometry: THREE.BufferGeometry,
    color: string,
    pos: P3,
    opts: PartOpts = {},
  ): THREE.Mesh {
    const m = new THREE.Mesh(geometry, this.mat(color, opts.mat));
    m.position.set(pos[0], pos[1], pos[2]);
    if (opts.rot) {
      m.rotation.set(opts.rot[0], opts.rot[1], opts.rot[2]);
    }
    if (opts.scale !== undefined) {
      if (typeof opts.scale === "number") {
        m.scale.setScalar(opts.scale);
      } else {
        m.scale.set(opts.scale[0], opts.scale[1], opts.scale[2]);
      }
    }
    const shadow = opts.shadow ?? true;
    m.castShadow = shadow;
    m.receiveShadow = true;
    parent.add(m);
    return m;
  }

  /** Box centred on `pos`. */
  box(parent: THREE.Object3D, color: string, pos: P3, size: P3, opts?: PartOpts): THREE.Mesh {
    const g = this.geo(`box:${size.join(",")}`, () => new THREE.BoxGeometry(size[0], size[1], size[2]));
    return this.mesh(parent, g, color, pos, opts);
  }

  /** Box with rounded edges, centred on `pos`. */
  rbox(parent: THREE.Object3D, color: string, pos: P3, size: P3, radius = 0.04, opts?: PartOpts): THREE.Mesh {
    const r = Math.min(radius, size[0] / 2, size[1] / 2, size[2] / 2);
    const g = this.geo(
      `rbox:${size.join(",")}:${r}`,
      () => new RoundedBoxGeometry(size[0], size[1], size[2], 2, r),
    );
    return this.mesh(parent, g, color, pos, opts);
  }

  cyl(
    parent: THREE.Object3D,
    color: string,
    pos: P3,
    rTop: number,
    rBottom: number,
    height: number,
    opts: PartOpts & { seg?: number; open?: boolean } = {},
  ): THREE.Mesh {
    const seg = opts.seg ?? 20;
    const g = this.geo(
      `cyl:${rTop},${rBottom},${height},${seg},${opts.open ? 1 : 0}`,
      () => new THREE.CylinderGeometry(rTop, rBottom, height, seg, 1, opts.open ?? false),
    );
    return this.mesh(parent, g, color, pos, opts);
  }

  sphere(parent: THREE.Object3D, color: string, pos: P3, r: number, opts: PartOpts & { seg?: number } = {}): THREE.Mesh {
    const seg = opts.seg ?? 18;
    const g = this.geo(`sph:${r},${seg}`, () => new THREE.SphereGeometry(r, seg, Math.max(8, Math.round(seg * 0.7))));
    return this.mesh(parent, g, color, pos, opts);
  }

  /** Half sphere (dome) with the flat side down. */
  dome(parent: THREE.Object3D, color: string, pos: P3, r: number, opts?: PartOpts): THREE.Mesh {
    const g = this.geo(`dome:${r}`, () => new THREE.SphereGeometry(r, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2));
    return this.mesh(parent, g, color, pos, opts);
  }

  cone(parent: THREE.Object3D, color: string, pos: P3, r: number, height: number, opts: PartOpts & { seg?: number } = {}): THREE.Mesh {
    const seg = opts.seg ?? 18;
    const g = this.geo(`cone:${r},${height},${seg}`, () => new THREE.ConeGeometry(r, height, seg));
    return this.mesh(parent, g, color, pos, opts);
  }

  torus(
    parent: THREE.Object3D,
    color: string,
    pos: P3,
    r: number,
    tube: number,
    opts: PartOpts & { arc?: number } = {},
  ): THREE.Mesh {
    const arc = opts.arc ?? Math.PI * 2;
    const g = this.geo(`tor:${r},${tube},${arc}`, () => new THREE.TorusGeometry(r, tube, 10, 28, arc));
    return this.mesh(parent, g, color, pos, opts);
  }

  capsule(parent: THREE.Object3D, color: string, pos: P3, r: number, length: number, opts?: PartOpts): THREE.Mesh {
    const g = this.geo(`cap:${r},${length}`, () => new THREE.CapsuleGeometry(r, length, 6, 14));
    return this.mesh(parent, g, color, pos, opts);
  }

  /** Lathe from [radius, y] points (bottles, vases, lamps, bells). */
  lathe(parent: THREE.Object3D, color: string, pos: P3, points: readonly P2[], opts: PartOpts & { seg?: number } = {}): THREE.Mesh {
    const seg = opts.seg ?? 24;
    const g = this.geo(
      `lathe:${points.map((p) => p.join(",")).join(";")}:${seg}`,
      () => new THREE.LatheGeometry(points.map(([r, y]) => new THREE.Vector2(r, y)), seg),
    );
    return this.mesh(parent, g, color, pos, opts);
  }

  /** Extrude a flat outline of [x, y] points along +Z by `depth`, centred on z. */
  extrude(
    parent: THREE.Object3D,
    color: string,
    pos: P3,
    points: readonly P2[],
    depth: number,
    opts: PartOpts & { bevel?: number } = {},
  ): THREE.Mesh {
    const bevel = opts.bevel ?? 0.015;
    const g = this.geo(`ext:${points.map((p) => p.join(",")).join(";")}:${depth}:${bevel}`, () => {
      const shape = new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)));
      const eg = new THREE.ExtrudeGeometry(shape, {
        depth,
        bevelEnabled: bevel > 0,
        bevelSize: bevel,
        bevelThickness: bevel,
        bevelSegments: 2,
      });
      eg.translate(0, 0, -depth / 2);
      return eg;
    });
    return this.mesh(parent, g, color, pos, opts);
  }

  /** Smooth tube through 3D points (handles, cables, tails, steam, rope). */
  tube(parent: THREE.Object3D, color: string, points: readonly P3[], radius: number, opts?: PartOpts): THREE.Mesh {
    const g = this.geo(`tube:${points.map((p) => p.join(",")).join(";")}:${radius}`, () => {
      const curve = new THREE.CatmullRomCurve3(points.map(([x, y, z]) => new THREE.Vector3(x, y, z)));
      return new THREE.TubeGeometry(curve, Math.max(8, points.length * 6), radius, 8, false);
    });
    return this.mesh(parent, g, color, [0, 0, 0], opts);
  }

  /** Flat disc lying on the floor plane (rugs, puddles, plates). */
  disc(parent: THREE.Object3D, color: string, pos: P3, r: number, opts?: PartOpts): THREE.Mesh {
    const g = this.geo(`disc:${r}`, () => new THREE.CircleGeometry(r, 32).rotateX(-Math.PI / 2));
    return this.mesh(parent, g, color, pos, { shadow: false, ...opts });
  }

  /** Flat rectangle lying on the floor plane (mats, tiles, road markings). */
  plane(parent: THREE.Object3D, color: string, pos: P3, w: number, d: number, opts?: PartOpts): THREE.Mesh {
    const g = this.geo(`plane:${w},${d}`, () => new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2));
    return this.mesh(parent, g, color, pos, { shadow: false, ...opts });
  }

  /** Pair of cartoon eyes with highlights, looking along +Z. */
  eyes(parent: THREE.Object3D, center: P3, spacing: number, r: number): void {
    for (const s of [-1, 1]) {
      const x = center[0] + s * spacing;
      this.sphere(parent, INK, [x, center[1], center[2]], r, { seg: 10, shadow: false, mat: { rough: 0.3 } });
      this.sphere(parent, WHITE, [x - r * 0.3, center[1] + r * 0.35, center[2] + r * 0.75], r * 0.35, {
        seg: 8,
        shadow: false,
        mat: { emissive: WHITE, emissiveIntensity: 0.4 },
      });
    }
  }

  /** A friendly stylised person about 0.85 units tall (0.6 for children). */
  person(parent: THREE.Object3D, o: PersonOpts): PersonRig {
    const build = o.build ?? "slim";
    const scale = build === "child" ? 0.72 : 1;
    const root = this.group(parent);
    root.scale.setScalar(scale);
    const wide = build === "round" ? 1.28 : 1;
    const shoes = o.shoes ?? "#2b2b33";

    // Legs and shoes
    if (o.dress) {
      this.cyl(root, o.bottom, [0, 0.24, 0], 0.11 * wide, 0.19 * wide, 0.3, { seg: 18 });
      for (const s of [-1, 1]) {
        this.cyl(root, o.skin, [s * 0.055, 0.06, 0], 0.028, 0.028, 0.12, { seg: 8 });
        this.rbox(root, shoes, [s * 0.055, 0.015, 0.025], [0.07, 0.03, 0.11], 0.012);
      }
    } else {
      for (const s of [-1, 1]) {
        this.capsule(root, o.bottom, [s * 0.058 * wide, 0.17, 0], 0.045 * wide, 0.2);
        this.rbox(root, shoes, [s * 0.058 * wide, 0.02, 0.03], [0.08, 0.04, 0.13], 0.015);
      }
    }
    // Torso
    const torsoY = 0.46;
    this.capsule(root, o.top, [0, torsoY, 0], 0.115 * wide, 0.16, { scale: [1, 1, 0.82] });
    if (o.apron) {
      this.rbox(root, o.apron, [0, torsoY - 0.05, 0.085 * wide], [0.17 * wide, 0.26, 0.02], 0.01);
    }
    // Arms
    const leftHand = new THREE.Group();
    const rightHand = new THREE.Group();
    const pose = o.pose ?? "down";
    for (const s of [-1, 1]) {
      const shoulder = this.group(root, [s * 0.145 * wide, torsoY + 0.1, 0]);
      let swing = 0.12 * s;
      let lift = 0;
      if (pose === "wave" && s === 1) {
        swing = 2.5;
      } else if (pose === "up") {
        swing = 2.75 * s;
      } else if (pose === "forward") {
        lift = -1.25;
      } else if (pose === "hips") {
        swing = 0.75 * s;
      }
      shoulder.rotation.set(lift, 0, swing);
      this.capsule(shoulder, o.top, [0, -0.1, 0], 0.035, 0.14);
      this.sphere(shoulder, o.skin, [0, -0.215, 0], 0.038, { seg: 10 });
      const hand = s === -1 ? leftHand : rightHand;
      hand.position.set(0, -0.23, 0.0);
      shoulder.add(hand);
    }
    // Head
    const headY = 0.74;
    this.cyl(root, o.skin, [0, 0.635, 0], 0.035, 0.04, 0.05, { seg: 10 });
    this.sphere(root, o.skin, [0, headY, 0], 0.115, { seg: 20 });
    this.eyes(root, [0, headY + 0.01, 0.1], 0.04, 0.016);
    this.sphere(root, "#e98a7c", [0, headY - 0.035, 0.108], 0.014, { seg: 8, shadow: false });
    if (o.glasses) {
      for (const s of [-1, 1]) {
        this.torus(root, INK, [s * 0.04, headY + 0.01, 0.112], 0.026, 0.006, { shadow: false });
      }
    }
    if (o.beard) {
      this.sphere(root, o.beard, [0, headY - 0.06, 0.05], 0.085, { scale: [1, 0.7, 0.8] });
    }
    // Hair
    const style = o.hairStyle ?? "short";
    if (style !== "bald") {
      this.sphere(root, o.hair, [0, headY + 0.03, -0.012], 0.12, { scale: [1.02, 0.86, 1.02], seg: 18 });
    }
    if (style === "long") {
      this.rbox(root, o.hair, [0, headY - 0.07, -0.07], [0.22, 0.24, 0.07], 0.035);
    } else if (style === "bun") {
      this.sphere(root, o.hair, [0, headY + 0.14, -0.05], 0.055, { seg: 12 });
    } else if (style === "curly") {
      for (let i = 0; i < 7; i += 1) {
        const a = (i / 7) * Math.PI * 2;
        this.sphere(root, o.hair, onRing(0.1, a, headY + 0.07, 0, -0.01), 0.045, { seg: 10 });
      }
    } else if (style === "ponytail") {
      this.capsule(root, o.hair, [0, headY - 0.03, -0.13], 0.035, 0.12, { rot: [0.4, 0, 0] });
    }
    // Hat
    const hat = o.hat ?? "none";
    const hc = o.hatColor ?? "#f5f5f0";
    const top = headY + 0.1;
    let headTop = headY + 0.12;
    if (hat === "chef") {
      this.cyl(root, hc, [0, top + 0.04, 0], 0.1, 0.095, 0.1, { seg: 18 });
      this.sphere(root, hc, [0, top + 0.12, 0], 0.12, { scale: [1, 0.7, 1] });
      headTop = top + 0.2;
    } else if (hat === "cap") {
      this.dome(root, hc, [0, top - 0.04, 0], 0.122);
      this.cyl(root, hc, [0, top - 0.035, 0.1], 0.08, 0.08, 0.015, { seg: 16, scale: [1, 1, 0.8] });
      headTop = top + 0.08;
    } else if (hat === "top") {
      this.cyl(root, hc, [0, top - 0.02, 0], 0.17, 0.17, 0.015, { seg: 20 });
      this.cyl(root, hc, [0, top + 0.09, 0], 0.095, 0.1, 0.2, { seg: 18 });
      headTop = top + 0.2;
    } else if (hat === "helmet") {
      this.dome(root, hc, [0, top - 0.06, 0], 0.135, { mat: { rough: 0.35 } });
      this.cyl(root, hc, [0, top - 0.06, 0], 0.16, 0.16, 0.015, { seg: 20 });
      headTop = top + 0.08;
    } else if (hat === "conductor") {
      this.cyl(root, hc, [0, top + 0.01, 0], 0.13, 0.12, 0.07, { seg: 18 });
      this.cyl(root, INK, [0, top - 0.025, 0.08], 0.085, 0.085, 0.012, { seg: 14, scale: [1, 1, 0.7] });
      this.box(root, "#e0b84a", [0, top + 0.01, 0.125], [0.06, 0.02, 0.01], { shadow: false });
      headTop = top + 0.05;
    } else if (hat === "sunhat") {
      this.cyl(root, hc, [0, top - 0.02, 0], 0.24, 0.24, 0.012, { seg: 24 });
      this.dome(root, hc, [0, top - 0.02, 0], 0.11);
      headTop = top + 0.09;
    } else if (hat === "beanie") {
      this.dome(root, hc, [0, top - 0.05, 0], 0.125, { scale: [1, 1.15, 1] });
      this.sphere(root, hc, [0, top + 0.1, 0], 0.035, { seg: 10 });
      headTop = top + 0.13;
    } else if (hat === "beret") {
      this.sphere(root, hc, [0.02, top - 0.0, 0], 0.13, { scale: [1, 0.35, 1] });
      headTop = top + 0.04;
    } else if (hat === "ranger") {
      this.cyl(root, hc, [0, top - 0.02, 0], 0.22, 0.22, 0.015, { seg: 22 });
      this.cyl(root, hc, [0, top + 0.04, 0], 0.09, 0.115, 0.11, { seg: 16 });
      headTop = top + 0.1;
    }
    return { root, leftHand, rightHand, headTop: headTop * scale };
  }

  /** Four-legged animal facing +Z (cat, dog, fox, deer, goat ...). */
  quadruped(parent: THREE.Object3D, o: QuadrupedOpts): THREE.Group {
    const root = this.group(parent);
    const size = o.size ?? 1;
    root.scale.setScalar(size);
    const legs = o.legs ?? 1;
    const legH = 0.16 * legs;
    const belly = o.belly ?? o.body;
    const nose = o.nose ?? INK;
    const bodyY = legH + 0.1;
    if (o.sitting) {
      this.sphere(root, o.body, [0, 0.17, -0.02], 0.15, { scale: [1, 1.15, 1] });
      this.sphere(root, belly, [0, 0.16, 0.08], 0.09, { scale: [1, 1.2, 0.6] });
      for (const s of [-1, 1]) {
        this.capsule(root, o.body, [s * 0.06, 0.07, 0.1], 0.03, 0.1);
        this.sphere(root, o.body, [s * 0.11, 0.08, -0.06], 0.08, { scale: [0.7, 0.9, 1.1] });
      }
    } else {
      this.capsule(root, o.body, [0, bodyY, 0], 0.11, 0.26, { rot: [Math.PI / 2, 0, 0] });
      this.sphere(root, belly, [0, bodyY - 0.05, 0.02], 0.09, { scale: [1, 0.6, 1.8], shadow: false });
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          this.cyl(root, o.body, [sx * 0.065, legH / 2, sz * 0.15], 0.032, 0.028, legH, { seg: 10 });
          this.sphere(root, belly, [sx * 0.065, 0.015, sz * 0.15 + 0.01], 0.033, { scale: [1, 0.6, 1.3], seg: 10 });
        }
      }
    }
    if (o.spots) {
      for (const [x, y, z] of [[0.08, 0.04, -0.05], [-0.07, 0.07, 0.06], [0.05, 0.08, 0.12]] as const) {
        this.sphere(root, o.spots, [x, (o.sitting ? 0.18 : bodyY) + y, z], 0.04, { scale: [0.6, 1, 1], shadow: false });
      }
    }
    // Head
    const headY = o.sitting ? 0.38 : bodyY + 0.13;
    const headZ = o.sitting ? 0.03 : 0.22;
    const head = this.group(root, [0, headY, headZ]);
    this.sphere(head, o.body, [0, 0, 0], 0.1, { scale: [1.05, 0.95, 1] });
    const snout = o.snout ?? 0.4;
    if (snout > 0) {
      this.sphere(head, belly, [0, -0.025, 0.07 + snout * 0.04], 0.045 + snout * 0.02, {
        scale: [1, 0.8, 1 + snout * 0.9],
      });
    }
    this.sphere(head, nose, [0, -0.005, 0.1 + snout * 0.1], 0.02, { seg: 8, shadow: false });
    this.eyes(head, [0, 0.03, 0.085], 0.042, 0.017);
    const ears = o.ears ?? "pointy";
    for (const s of [-1, 1]) {
      if (ears === "pointy") {
        this.cone(head, o.body, [s * 0.06, 0.1, -0.01], 0.035, 0.08, { seg: 4, rot: [0, 0, -s * 0.25] });
      } else if (ears === "floppy") {
        this.capsule(head, belly === o.body ? nose : belly, [s * 0.095, -0.01, -0.01], 0.028, 0.08, { rot: [0, 0, s * 0.3] });
      } else if (ears === "round") {
        this.sphere(head, o.body, [s * 0.07, 0.08, -0.01], 0.035, { scale: [1, 1, 0.5], seg: 10 });
      } else {
        this.capsule(head, o.body, [s * 0.04, 0.16, -0.02], 0.026, 0.14, { rot: [0, 0, -s * 0.15] });
      }
    }
    if (o.antlers) {
      for (const s of [-1, 1]) {
        this.tube(head, o.antlers, [[s * 0.04, 0.07, -0.02], [s * 0.09, 0.17, -0.03], [s * 0.12, 0.26, -0.01]], 0.012);
        this.tube(head, o.antlers, [[s * 0.085, 0.15, -0.03], [s * 0.05, 0.22, 0.02]], 0.01);
      }
    }
    // Tail
    const tail = o.tail ?? "long";
    const tailBase: P3 = o.sitting ? [0, 0.08, -0.16] : [0, bodyY + 0.03, -0.24];
    if (tail === "long") {
      this.tube(root, o.body, [tailBase, [0, tailBase[1] + 0.1, tailBase[2] - 0.08], [0, tailBase[1] + 0.22, tailBase[2] - 0.06]], 0.02);
    } else if (tail === "short") {
      this.sphere(root, belly, tailBase, 0.04, { seg: 10 });
    } else if (tail === "bushy") {
      this.sphere(root, o.body, [0, tailBase[1] + 0.09, tailBase[2] - 0.07], 0.07, { scale: [0.8, 1.5, 0.8] });
      this.sphere(root, belly, [0, tailBase[1] + 0.2, tailBase[2] - 0.06], 0.04, { seg: 10 });
    } else if (tail === "curl") {
      this.torus(root, o.body, [0, tailBase[1] + 0.06, tailBase[2] - 0.02], 0.05, 0.018, { rot: [0, Math.PI / 2, 0] });
    }
    return root;
  }

  /** A bird standing on y = 0, facing +Z (pigeon, gull, duck, owl, parrot, robin). */
  bird(parent: THREE.Object3D, o: BirdOpts): THREE.Group {
    const root = this.group(parent);
    root.scale.setScalar(o.size ?? 1);
    const wing = o.wing ?? o.body;
    const legs = o.legs ?? "#e2a33a";
    const beak = o.beak ?? "#f0a020";
    for (const s of [-1, 1]) {
      this.cyl(root, legs, [s * 0.04, 0.05, 0], 0.012, 0.012, 0.1, { seg: 6 });
      this.box(root, legs, [s * 0.04, 0.006, 0.025], [0.04, 0.012, 0.06], { shadow: false });
    }
    this.sphere(root, o.body, [0, 0.2, 0], 0.13, { scale: [1, 1.05, 1.25] });
    for (const s of [-1, 1]) {
      this.sphere(root, wing, [s * 0.11, 0.21, -0.02], 0.09, { scale: [0.35, 0.8, 1.3] });
    }
    if (o.longTail) {
      this.box(root, wing, [0, 0.18, -0.25], [0.08, 0.02, 0.22], { rot: [0.35, 0, 0] });
    } else {
      this.cone(root, wing, [0, 0.17, -0.17], 0.06, 0.12, { seg: 4, rot: [-1.9, 0, 0] });
    }
    this.sphere(root, o.body, [0, 0.36, 0.08], 0.085);
    this.eyes(root, [0, 0.38, 0.15], 0.038, 0.014);
    if (o.flatBeak) {
      this.sphere(root, beak, [0, 0.34, 0.18], 0.04, { scale: [1, 0.35, 1.3] });
    } else {
      this.cone(root, beak, [0, 0.35, 0.18], 0.025, 0.07, { seg: 8, rot: [Math.PI / 2, 0, 0] });
    }
    if (o.tuft) {
      for (const s of [-1, 1]) {
        this.cone(root, wing, [s * 0.05, 0.45, 0.06], 0.022, 0.07, { seg: 5, rot: [0, 0, -s * 0.3] });
      }
    }
    return root;
  }

  /** Release every cached geometry and material. Safe to call twice. */
  dispose(): void {
    for (const g of this.geometries.values()) {
      g.dispose();
    }
    for (const m of this.materials.values()) {
      m.dispose();
    }
    this.geometries.clear();
    this.materials.clear();
    this.disposed = true;
  }
}

/** Build one thing inside its own group, normalised so its base rests on y = 0. */
export function buildThing(kit: ModelKit, build: (kit: ModelKit) => THREE.Object3D): THREE.Group {
  const holder = new THREE.Group();
  const model = build(kit);
  holder.add(model);
  holder.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(holder);
  if (Number.isFinite(box.min.y) && Math.abs(box.min.y) > 0.001) {
    model.position.y -= box.min.y;
  }
  return holder;
}

/** World-space bounding size of a built object (width, height, depth). */
export function measure(object: THREE.Object3D): { size: THREE.Vector3; box: THREE.Box3 } {
  object.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(object);
  return { size: box.getSize(new THREE.Vector3()), box };
}
