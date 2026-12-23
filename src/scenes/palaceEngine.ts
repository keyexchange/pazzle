import * as THREE from "three";
import { type RendererFactory, type RendererLike, buildParticleField, buildSkyDome } from "./engine.ts";
import { ModelKit, buildThing, measure } from "./models.ts";
import { TINT_LABELS, getPalaceById } from "./palaces.ts";
import type { PalaceDefinition, StationSpec, Vec3 } from "./palaceTypes.ts";
import { orbitPoint, swing } from "./geom.ts";

export interface PalaceEngineCallbacks {
  onStationHover?: (index: number | null) => void;
  onStationActivate?: (index: number) => void;
  onViewChange?: (view: number, azimuth: number, elevation: number) => void;
  onWalkStep?: (step: number | null, station: number | null) => void;
}

export interface PalaceEngineOptions {
  canvas: HTMLCanvasElement;
  palaceId: number;
  quantizeView: (azimuthRad: number, elevationRad: number) => number;
  callbacks?: PalaceEngineCallbacks;
  reducedMotion?: boolean;
  rendererFactory?: RendererFactory;
}

/** One thing left at one station (a recorded move, as drawn in the scene). */
export interface Placement {
  station: number;
  thing: number;
  action: number;
  tint: number;
}

interface PlacedModel {
  holder: THREE.Group;
  inner: THREE.Group;
  action: number;
  height: number;
  phase: number;
  glow: THREE.Mesh;
}

interface WalkState {
  stations: number[];
  step: number;
  /** Seconds spent on the current step. */
  t: number;
  from: { pos: THREE.Vector3; look: THREE.Vector3 };
}

/** Seconds to glide between stations and to pause at each one. */
export const WALK_GLIDE_S = 0.85;
export const WALK_HOLD_S = 0.65;
/** Instant-cut interval when reduced motion is on. */
export const WALK_CUT_MS = 1100;

const MIN_ELEVATION = 0.14;
/** Zoom range as a multiple of the palace's default viewing distance. */
export const ZOOM_MIN = 0.55;
export const ZOOM_MAX = 1.6;
/** Smallest tap target for a station, in CSS pixels (WCAG 2.2 target size minimum is 24). */
export const MIN_TAP_PX = 28;
const HIT_RADIUS = 0.36;
const MAX_ELEVATION = 1.18;

export function createPalaceRenderer(
  canvas: HTMLCanvasElement,
  RendererCtor: new (params: THREE.WebGLRendererParameters) => THREE.WebGLRenderer = THREE.WebGLRenderer,
): RendererLike {
  const renderer = new RendererCtor({ canvas, antialias: true, alpha: false, powerPreference: "high-performance" });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  return renderer;
}

/** Draws a round numbered badge to a canvas texture. Returns null when 2D canvas is unavailable. */
export function makeNumberTexture(text: string, fill: string, ink: string): THREE.CanvasTexture | null {
  const canvas = document.createElement("canvas");
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    return null;
  }
  ctx.beginPath();
  ctx.arc(32, 32, 29, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = "rgba(255,255,255,0.95)";
  ctx.stroke();
  ctx.fillStyle = ink;
  ctx.font = "bold 30px -apple-system, Segoe UI, Roboto, Arial, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(text, 32, 34);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Relative luminance check so badge text stays readable on any accent colour. */
export function inkFor(hex: string): string {
  const c = new THREE.Color(hex);
  const lum = 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;
  return lum > 0.45 ? "#111418" : "#ffffff";
}

function v3(p: Vec3): THREE.Vector3 {
  return new THREE.Vector3(p[0], p[1], p[2]);
}

export function approachOf(s: StationSpec): THREE.Vector3 {
  const a = s.approach ?? [s.position[0], s.position[2]];
  return new THREE.Vector3(a[0], 0, a[1]);
}

export class PalaceEngine {
  private readonly canvas: HTMLCanvasElement;
  private readonly renderer: RendererLike;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly quantizeView: (az: number, el: number) => number;
  private readonly callbacks: PalaceEngineCallbacks;
  private readonly raycaster = new THREE.Raycaster();
  private readonly pointer = new THREE.Vector2();

  private scene = new THREE.Scene();
  private palace: PalaceDefinition;
  private kit = new ModelKit();
  private ownTextures: THREE.Texture[] = [];
  private stationHits: THREE.Mesh[] = [];
  private stationPads: THREE.Mesh[] = [];
  private stationLabels: Array<THREE.Sprite | null> = [];
  private focusRing: THREE.Mesh | null = null;
  private cutaways: Array<{ obj: THREE.Object3D; normal: THREE.Vector2; at: THREE.Vector3 }> = [];
  private spinners: THREE.Object3D[] = [];
  private particles: THREE.Points | null = null;
  private placedGroup = new THREE.Group();
  private placed: PlacedModel[] = [];
  private placements: Placement[] = [];
  private pulseRings: Array<{ mesh: THREE.Mesh; age: number }> = [];
  private thingsHidden = false;
  private keyLight: THREE.DirectionalLight | null = null;

  private azimuth = 0.9;
  private elevation = 0.62;
  private distance = 13;
  private zoom = 1;
  private viewHeight = 440;
  private readonly pointers = new Map<number, { x: number; y: number }>();
  private pinchStartGap = 0;
  private pinchStartZoom = 1;
  private target = new THREE.Vector3();
  private currentView = 0;
  private focusedStation = 0;
  private hoveredStation: number | null = null;
  private reducedMotion: boolean;
  private disposed = false;
  private rafId: number | null = null;
  private elapsed = 0;
  private walk: WalkState | null = null;
  private walkTimer: ReturnType<typeof setInterval> | null = null;

  private isDragging = false;
  private dragMoved = false;
  private lastPointerX = 0;
  private lastPointerY = 0;
  private pointerDownStation: number | null = null;

  constructor(options: PalaceEngineOptions) {
    this.canvas = options.canvas;
    this.quantizeView = options.quantizeView;
    this.callbacks = options.callbacks ?? {};
    this.reducedMotion = options.reducedMotion ?? false;
    this.palace = getPalaceById(options.palaceId);

    const width = Math.max(300, this.canvas.clientWidth || 720);
    const height = Math.max(240, this.canvas.clientHeight || 440);
    this.camera = new THREE.PerspectiveCamera(44, width / height, 0.1, 140);

    const factory = options.rendererFactory ?? createPalaceRenderer;
    this.renderer = factory(this.canvas);
    this.renderer.setPixelRatio(Math.min(globalThis.devicePixelRatio || 1, 2));
    this.renderer.setSize(width, height, false);
    this.viewHeight = height;

    this.buildWorld();
    this.updateCamera();
    this.bindEvents();
    this.renderFrame(0);
  }

  getPalace(): PalaceDefinition {
    return this.palace;
  }

  getView(): number {
    return this.currentView;
  }

  getFocusedStation(): number {
    return this.focusedStation;
  }

  getCamera(): THREE.PerspectiveCamera {
    return this.camera;
  }

  getPlacedCount(): number {
    return this.placed.length;
  }

  isThingsHidden(): boolean {
    return this.thingsHidden;
  }

  isWalking(): boolean {
    return this.walk !== null;
  }

  getWalkStep(): number | null {
    return this.walk ? this.walk.step : null;
  }

  getKit(): ModelKit {
    return this.kit;
  }

  getScene(): THREE.Scene {
    return this.scene;
  }

  setReducedMotion(enabled: boolean): void {
    this.reducedMotion = enabled;
    if (enabled && this.rafId !== null) {
      globalThis.cancelAnimationFrame(this.rafId);
      this.rafId = null;
      this.renderFrame(0);
    } else if (!enabled && !this.disposed && this.rafId === null) {
      this.startLoop();
    }
  }

  loadPalace(id: number): void {
    this.stopWalk();
    this.palace = getPalaceById(id);
    this.placements = [];
    this.buildWorld();
    this.focusedStation = 0;
    this.hoveredStation = null;
    this.resetView();
  }

  /** Back to the default overview orbit. */
  resetView(): number {
    this.stopWalk();
    this.azimuth = 0.9;
    this.elevation = 0.62;
    this.zoom = 1;
    return this.setOrbitAngles(this.azimuth, this.elevation);
  }

  getZoom(): number {
    return this.zoom;
  }

  /** Set the zoom (1 = default distance; smaller is closer). Returns the clamped value. */
  setZoom(zoom: number): number {
    this.zoom = Math.max(ZOOM_MIN, Math.min(ZOOM_MAX, zoom));
    if (!this.walk) {
      this.updateCamera();
    }
    this.renderFrame(0);
    return this.zoom;
  }

  zoomBy(factor: number): number {
    return this.setZoom(this.zoom * factor);
  }

  /** On-screen diameter of every station's tap target, in CSS pixels. */
  tapTargetPx(): number[] {
    const k = this.viewHeight / 2 / Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2));
    return this.stationHits.map((hit) => (2 * HIT_RADIUS * hit.scale.x * k) / this.camera.position.distanceTo(hit.position));
  }

  setOrbitAngles(azimuth: number, elevation: number): number {
    const twoPi = Math.PI * 2;
    this.azimuth = ((azimuth % twoPi) + twoPi) % twoPi;
    this.elevation = Math.max(MIN_ELEVATION, Math.min(MAX_ELEVATION, elevation));
    if (!this.walk) {
      this.updateCamera();
    }
    this.renderFrame(0);
    return this.currentView;
  }

  stepOrbitAzimuth(quadrantDelta: number): number {
    return this.setOrbitAngles(this.azimuth + quadrantDelta * (Math.PI / 2), this.elevation);
  }

  toggleOrbitElevation(): number {
    return this.setOrbitAngles(this.azimuth, this.elevation >= 0.5 ? 0.3 : 0.8);
  }

  focusStation(index: number): StationSpec {
    const n = this.palace.stations.length;
    const wrapped = ((index % n) + n) % n;
    this.focusedStation = wrapped;
    this.highlight();
    this.renderFrame(0);
    this.callbacks.onStationHover?.(wrapped);
    return this.palace.stations[wrapped]!;
  }

  /** Station under a client-space point, or null. Used for taps and tray drops. */
  stationAtClient(clientX: number, clientY: number): number | null {
    const rect = this.canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) {
      return null;
    }
    if (clientX < rect.left || clientX > rect.right || clientY < rect.top || clientY > rect.bottom) {
      return null;
    }
    this.pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const hits = this.raycaster.intersectObjects(this.stationHits, false);
    if (hits.length === 0) {
      return null;
    }
    return hits[0]!.object.userData.station as number;
  }

  /** Screen positions of every station marker for a canvas of the given size. */
  projectStations(width: number, height: number): Array<{ x: number; y: number; depth: number }> {
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.camera.updateMatrixWorld(true);
    return this.palace.stations.map((s) => {
      const p = v3(s.position).add(new THREE.Vector3(0, 0.25, 0)).project(this.camera);
      return { x: ((p.x + 1) / 2) * width, y: ((1 - p.y) / 2) * height, depth: p.z };
    });
  }

  /** Draw the recorded journey: things at their stations, glows, trail and numbered beads. */
  setPlacements(list: readonly Placement[]): void {
    this.placements = list.map((p) => ({ ...p }));
    this.rebuildPlacements();
    this.renderFrame(0);
  }

  /** Blind practice: hide things, glows and trail, keep stations. */
  setThingsHidden(hidden: boolean): void {
    this.thingsHidden = hidden;
    this.placedGroup.visible = !hidden;
    this.renderFrame(0);
  }

  pulse(station: number, tint: number): void {
    const s = this.palace.stations[station];
    if (!s) {
      return;
    }
    const color = TINT_LABELS[tint]?.color ?? this.palace.theme.accentHex;
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.3, 0.4, 32),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(color), transparent: true, opacity: 0.95, side: THREE.DoubleSide }),
    );
    ring.position.set(s.position[0], s.position[1] + 0.03, s.position[2]);
    ring.rotation.x = -Math.PI / 2;
    this.scene.add(ring);
    this.pulseRings.push({ mesh: ring, age: 0 });
    this.renderFrame(0);
  }

  /** Glide the camera from station to station in move order. */
  startWalk(stations: readonly number[]): boolean {
    this.stopWalk();
    const valid = stations.filter((i) => i >= 0 && i < this.palace.stations.length);
    if (valid.length === 0) {
      return false;
    }
    this.walk = {
      stations: valid,
      step: 0,
      t: 0,
      from: { pos: this.camera.position.clone(), look: this.target.clone() },
    };
    this.callbacks.onWalkStep?.(0, valid[0]!);
    if (this.reducedMotion) {
      this.applyWalkPose(1);
      this.walkTimer = setInterval(() => this.advanceWalkCut(), WALK_CUT_MS);
    }
    this.renderFrame(0);
    return true;
  }

  stopWalk(): void {
    if (this.walkTimer !== null) {
      clearInterval(this.walkTimer);
      this.walkTimer = null;
    }
    if (this.walk) {
      this.walk = null;
      this.updateCamera();
      this.callbacks.onWalkStep?.(null, null);
    }
  }

  resize(width: number, height: number): void {
    const w = Math.max(240, width);
    const h = Math.max(200, height);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
    this.viewHeight = h;
    if (!this.walk) {
      this.updateCamera();
    }
    this.renderFrame(0);
  }

  startLoop(): void {
    if (this.reducedMotion || this.disposed || typeof globalThis.requestAnimationFrame !== "function") {
      return;
    }
    if (this.rafId !== null) {
      return;
    }
    let lastTs = performance.now();
    const tick = (nowTs: number): void => {
      if (this.disposed || this.reducedMotion) {
        this.rafId = null;
        return;
      }
      const dt = Math.min(0.05, Math.max(0.001, (nowTs - lastTs) / 1000));
      lastTs = nowTs;
      this.renderFrame(dt);
      this.rafId = globalThis.requestAnimationFrame(tick);
    };
    this.rafId = globalThis.requestAnimationFrame(tick);
  }

  renderFrame(dt: number): void {
    if (this.disposed) {
      return;
    }
    this.elapsed += dt;
    const animate = !this.reducedMotion && dt > 0;
    if (animate) {
      for (const sp of this.spinners) {
        sp.rotation.y += dt * (sp.userData.spin as number);
      }
      if (this.particles) {
        this.particles.rotation.y += dt * 0.02;
      }
      if (this.focusRing) {
        const s = 1 + swing(this.elapsed * 4) * 0.08;
        this.focusRing.scale.set(s, s, 1);
      }
      if (this.walk) {
        this.advanceWalk(dt);
      }
    }
    for (const p of this.placed) {
      this.poseAction(p, animate ? this.elapsed : 0);
    }
    for (let i = this.pulseRings.length - 1; i >= 0; i -= 1) {
      const entry = this.pulseRings[i]!;
      entry.age += Math.max(dt, 0.016);
      const scale = 1 + entry.age * 2.6;
      entry.mesh.scale.set(scale, scale, 1);
      const mat = entry.mesh.material as THREE.MeshBasicMaterial;
      mat.opacity = Math.max(0, 0.95 - entry.age * 1.3);
      if (entry.age >= 0.72) {
        this.scene.remove(entry.mesh);
        entry.mesh.geometry.dispose();
        mat.dispose();
        this.pulseRings.splice(i, 1);
      }
    }
    this.renderer.render(this.scene, this.camera);
  }

  dispose(): void {
    this.disposed = true;
    if (this.rafId !== null && typeof globalThis.cancelAnimationFrame === "function") {
      globalThis.cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.stopWalk();
    this.unbindEvents();
    this.clearWorld();
    this.renderer.dispose();
    this.renderer.forceContextLoss?.();
  }

  // ---------------------------------------------------------------- world

  private clearWorld(): void {
    // Kit-built meshes share the kit's cached buffers; the kit releases those in one go.
    this.scene.traverse((obj) => {
      const m = obj as THREE.Mesh;
      if (obj.userData.kit === true || !(m.isMesh || (obj as THREE.Points).isPoints || (obj as THREE.Sprite).isSprite || (obj as THREE.Line).isLine)) {
        return;
      }
      m.geometry.dispose();
      (m.material as THREE.Material).dispose();
    });
    for (const t of this.ownTextures) {
      t.dispose();
    }
    this.ownTextures = [];
    this.kit.dispose();
    this.pulseRings = [];
  }

  private buildWorld(): void {
    this.clearWorld();
    const def = this.palace;
    const theme = def.theme;
    this.kit = new ModelKit();
    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2(theme.fogColor, theme.fogDensity);
    this.cutaways = [];
    this.spinners = [];
    this.stationHits = [];
    this.stationPads = [];
    this.stationLabels = [];
    this.placed = [];
    this.target = v3(def.view.target);
    this.distance = def.view.distance;

    this.scene.add(buildSkyDome(theme.skyTop, theme.skyBottom));
    this.scene.add(new THREE.HemisphereLight(theme.ambientColor, theme.groundColor, 1.15));

    const key = new THREE.DirectionalLight(theme.keyLightColor, 1.9);
    key.position.set(this.target.x + 7, 14, this.target.z + 9);
    key.target.position.copy(this.target);
    key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048);
    const sc = key.shadow.camera;
    const extent = Math.max(9, def.view.distance * 0.85);
    sc.left = -extent;
    sc.right = extent;
    sc.top = extent;
    sc.bottom = -extent;
    sc.near = 1;
    sc.far = 45;
    key.shadow.bias = -0.0006;
    key.shadow.normalBias = 0.02;
    this.scene.add(key, key.target);
    this.keyLight = key;

    const rim = new THREE.DirectionalLight(theme.rimLightColor, 0.75);
    rim.position.set(this.target.x - 9, 7, this.target.z - 8);
    this.scene.add(rim);

    const decor = def.buildDecor(this.kit);
    this.scene.add(decor);
    decor.updateMatrixWorld(true);
    decor.traverse((obj) => {
      const cut = obj.userData.cutaway as readonly [number, number] | undefined;
      if (cut) {
        const at = new THREE.Vector3();
        obj.getWorldPosition(at);
        this.cutaways.push({ obj, normal: new THREE.Vector2(cut[0], cut[1]).normalize(), at });
      }
      if (typeof obj.userData.spin === "number") {
        this.spinners.push(obj);
      }
      if ((obj as THREE.Mesh).isMesh) {
        obj.userData.kit = true;
      }
    });

    this.particles = buildParticleField(def.interior ? "#fff6dc" : theme.accentHex, def.interior ? 70 : 120, 10, def.id);
    (this.particles.material as THREE.PointsMaterial).size = 0.06;
    (this.particles.material as THREE.PointsMaterial).opacity = 0.45;
    this.scene.add(this.particles);

    this.buildPath(decor);
    this.buildStations();

    this.placedGroup = new THREE.Group();
    this.placedGroup.visible = !this.thingsHidden;
    this.scene.add(this.placedGroup);
    this.rebuildPlacements();
    this.highlight();
  }

  /** Height of the walkable surface (floor, rug, path, deck) under a point, ignoring tables. */
  private groundFinder(decor: THREE.Object3D): (x: number, z: number) => number {
    const meshes: THREE.Object3D[] = [];
    decor.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) {
        meshes.push(o);
      }
    });
    const ray = new THREE.Raycaster();
    const down = new THREE.Vector3(0, -1, 0);
    ray.far = 1.5;
    return (x, z) => {
      ray.set(new THREE.Vector3(x, 0.9, z), down);
      return Math.max(0, ...ray.intersectObjects(meshes, false).slice(0, 1).map((h) => h.point.y));
    };
  }

  private buildPath(decor: THREE.Object3D): void {
    const groundAt = this.groundFinder(decor);
    const def = this.palace;
    const accent = new THREE.Color(def.theme.accentHex);
    const pts = def.stations.map((s) => approachOf(s).setY(0.025));
    const curve = new THREE.CatmullRomCurve3(pts, false, "centripetal");
    const samples = Math.max(64, pts.length * 14);
    const half = 0.1;
    const positions: number[] = [];
    const indices: number[] = [];
    const frames = curve.getSpacedPoints(samples);
    for (let i = 0; i < frames.length; i += 1) {
      const p = frames[i]!;
      const q = frames[Math.min(frames.length - 1, i + 1)]!;
      const r = frames[Math.max(0, i - 1)]!;
      const tan = q.clone().sub(r).setY(0).normalize();
      const side = new THREE.Vector3(-tan.z, 0, tan.x).multiplyScalar(half);
      const y = groundAt(p.x, p.z) + 0.025;
      positions.push(p.x + side.x, y, p.z + side.z, p.x - side.x, y, p.z - side.z);
      if (i < frames.length - 1) {
        const a = i * 2;
        indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    const ribbon = new THREE.Mesh(
      geo,
      new THREE.MeshBasicMaterial({
        color: accent,
        transparent: true,
        opacity: 0.5,
        depthWrite: false,
        side: THREE.DoubleSide,
        polygonOffset: true,
        polygonOffsetFactor: -2,
      }),
    );
    ribbon.renderOrder = 1;
    ribbon.userData.role = "path";
    this.scene.add(ribbon);

    // Direction chevrons every ~1.1 units.
    const chevronShape = new THREE.Shape([
      new THREE.Vector2(-0.13, -0.07),
      new THREE.Vector2(0, 0.08),
      new THREE.Vector2(0.13, -0.07),
      new THREE.Vector2(0.13, -0.0),
      new THREE.Vector2(0, 0.15),
      new THREE.Vector2(-0.13, -0.0),
    ]);
    const chevronGeo = new THREE.ShapeGeometry(chevronShape).rotateX(-Math.PI / 2);
    const chevronMat = new THREE.MeshBasicMaterial({
      color: accent.clone().lerp(new THREE.Color("#ffffff"), 0.35),
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const count = Math.max(8, Math.floor(curve.getLength() / 1.1));
    const chevrons = new THREE.InstancedMesh(chevronGeo, chevronMat, count);
    const m = new THREE.Matrix4();
    const quat = new THREE.Quaternion();
    for (let i = 0; i < count; i += 1) {
      const t = (i + 0.5) / count;
      const p = curve.getPointAt(t);
      const tan = curve.getTangentAt(t).setY(0).normalize();
      const angle = Math.atan2(tan.x, tan.z);
      quat.setFromAxisAngle(new THREE.Vector3(0, 1, 0), angle + Math.PI);
      m.compose(new THREE.Vector3(p.x, groundAt(p.x, p.z) + 0.035, p.z), quat, new THREE.Vector3(1, 1, 1));
      chevrons.setMatrixAt(i, m);
    }
    chevrons.renderOrder = 2;
    chevrons.userData.role = "chevrons";
    this.scene.add(chevrons);
  }

  private buildStations(): void {
    const def = this.palace;
    const accent = def.theme.accentHex;
    const padGeo = new THREE.RingGeometry(0.17, 0.25, 28).rotateX(-Math.PI / 2);
    const hitGeo = new THREE.SphereGeometry(HIT_RADIUS, 10, 8);
    const hitMat = new THREE.MeshBasicMaterial({ visible: false });
    const tetherMat = new THREE.LineDashedMaterial({
      color: new THREE.Color(accent),
      dashSize: 0.08,
      gapSize: 0.08,
      transparent: true,
      opacity: 0.55,
    });
    const ink = inkFor(accent);
    for (const s of def.stations) {
      const pos = v3(s.position);
      const pad = new THREE.Mesh(
        padGeo,
        new THREE.MeshBasicMaterial({ color: new THREE.Color(accent), transparent: true, opacity: 0.85, depthWrite: false, side: THREE.DoubleSide }),
      );
      pad.position.set(pos.x, pos.y + 0.02, pos.z);
      pad.renderOrder = 3;
      pad.userData.role = "station-pad";
      this.scene.add(pad);
      this.stationPads.push(pad);

      const hit = new THREE.Mesh(hitGeo, hitMat);
      hit.position.set(pos.x, pos.y + 0.3, pos.z);
      hit.userData.station = s.index;
      this.scene.add(hit);
      this.stationHits.push(hit);

      if (s.level === "shelf" || s.level === "overhead") {
        const a = approachOf(s);
        const tether = new THREE.Line(
          new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(pos.x, pos.y, pos.z), new THREE.Vector3(a.x, 0.03, a.z)]),
          tetherMat,
        );
        tether.computeLineDistances();
        tether.userData.role = "tether";
        this.scene.add(tether);
      }

      const tex = makeNumberTexture(String(s.index + 1), accent, ink);
      if (tex) {
        this.ownTextures.push(tex);
        const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true }));
        sprite.scale.set(0.32, 0.32, 1);
        sprite.position.set(pos.x, pos.y + 0.26, pos.z);
        sprite.renderOrder = 10;
        this.scene.add(sprite);
        this.stationLabels.push(sprite);
      } else {
        this.stationLabels.push(null);
      }
    }
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.28, 0.34, 32).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: new THREE.Color("#ffffff"), transparent: true, opacity: 0.95, depthWrite: false, side: THREE.DoubleSide }),
    );
    ring.renderOrder = 4;
    this.focusRing = ring;
    this.scene.add(ring);
  }

  private rebuildPlacements(): void {
    for (const child of [...this.placedGroup.children]) {
      this.placedGroup.remove(child);
      child.traverse((obj) => {
        const m = obj as THREE.Mesh;
        if ((m.isMesh || (obj as THREE.Line).isLine || (obj as THREE.Sprite).isSprite) && obj.userData.kit !== true) {
          m.geometry.dispose();
          (m.material as THREE.Material).dispose();
        }
      });
    }
    this.placed = [];
    const def = this.palace;
    // Latest thing at each station is the one shown; earlier ones stay in the trail.
    const latestAt = new Map<number, number>();
    this.placements.forEach((p, i) => latestAt.set(p.station, i));
    const trailPoints: THREE.Vector3[] = [];
    const repeats = new Map<number, number>();

    this.placements.forEach((p, order) => {
      const s = def.stations[p.station];
      const spec = def.things[p.thing];
      if (!s || !spec) {
        return;
      }
      const base = v3(s.position);
      const scale = s.scale ?? 1;
      let height = 0.75 * scale;
      if (latestAt.get(p.station) === order) {
        const holder = new THREE.Group();
        holder.position.copy(base);
        holder.scale.setScalar(scale);
        const inner = buildThing(this.kit, spec.build);
        inner.traverse((o) => {
          if ((o as THREE.Mesh).isMesh) {
            o.userData.kit = true;
          }
        });
        holder.add(inner);
        height = measure(inner).size.y * scale;
        const tintColor = TINT_LABELS[p.tint]?.color ?? def.theme.accentHex;
        const glow = new THREE.Mesh(
          new THREE.RingGeometry(0.2, 0.42, 36).rotateX(-Math.PI / 2),
          new THREE.MeshBasicMaterial({
            color: new THREE.Color(tintColor),
            transparent: true,
            opacity: 0.75,
            depthWrite: false,
            side: THREE.DoubleSide,
            blending: THREE.AdditiveBlending,
          }),
        );
        glow.position.y = 0.03;
        glow.renderOrder = 5;
        holder.add(glow);
        this.placedGroup.add(holder);
        this.placed.push({ holder, inner, action: p.action, height: height / scale, phase: order * 0.7, glow });
        this.poseAction(this.placed[this.placed.length - 1]!, 0);
      }
      const rep = repeats.get(p.station) ?? 0;
      repeats.set(p.station, rep + 1);
      const beadPos = base.clone().add(new THREE.Vector3(0, height + 0.22 + rep * 0.3, 0));
      trailPoints.push(beadPos);
      const tex = makeNumberTexture(String(order + 1), "#111418", "#ffffff");
      if (tex) {
        this.ownTextures.push(tex);
        const bead = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true }));
        bead.scale.set(0.3, 0.3, 1);
        bead.position.copy(beadPos);
        bead.renderOrder = 11;
        bead.userData.role = "bead";
        this.placedGroup.add(bead);
      } else {
        const bead = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8), new THREE.MeshBasicMaterial({ color: "#111418" }));
        bead.position.copy(beadPos);
        bead.userData.role = "bead";
        this.placedGroup.add(bead);
      }
    });

    if (trailPoints.length >= 2) {
      const curve = new THREE.CatmullRomCurve3(trailPoints, false, "centripetal");
      const tube = new THREE.Mesh(
        new THREE.TubeGeometry(curve, trailPoints.length * 16, 0.022, 6, false),
        new THREE.MeshBasicMaterial({ color: new THREE.Color(def.theme.accentHex), transparent: true, opacity: 0.85 }),
      );
      tube.userData.role = "trail";
      this.placedGroup.add(tube);
    }
    for (let i = 0; i < this.stationLabels.length; i += 1) {
      const label = this.stationLabels[i];
      if (label) {
        label.visible = this.thingsHidden || !latestAt.has(i);
      }
    }
  }

  private poseAction(p: PlacedModel, t: number): void {
    const inner = p.inner;
    inner.position.set(0, 0, 0);
    inner.rotation.set(0, 0, 0);
    inner.scale.setScalar(1);
    const ph = t * 2.2 + p.phase;
    switch (p.action) {
      case 1: // Spin
        inner.rotation.y = t * 2.4 + p.phase;
        break;
      case 2: // Hop
        inner.position.y = Math.abs(swing(ph * 1.4)) * 0.28 + (t === 0 ? 0.12 : 0);
        break;
      case 3: // Topple: lying on its side, rocking slightly
        inner.rotation.z = Math.PI / 2 - 0.12 + swing(ph) * 0.06;
        inner.position.set(p.height * 0.45, 0.08, 0);
        break;
      case 4: // Grow
        inner.scale.setScalar(1.35 + swing(ph) * 0.06);
        break;
      case 5: // Float
        inner.position.y = 0.32 + swing(ph) * 0.07;
        inner.rotation.y = swing(ph * 0.5) * 0.3;
        break;
      default: // Stand: tiny breathing sway
        inner.rotation.y = swing(ph * 0.6) * 0.12;
        break;
    }
    const gm = p.glow.material as THREE.MeshBasicMaterial;
    gm.opacity = 0.6 + swing(ph * 1.3) * 0.15;
  }

  private highlight(): void {
    const active = this.hoveredStation ?? this.focusedStation;
    for (let i = 0; i < this.stationPads.length; i += 1) {
      const pad = this.stationPads[i]!;
      const on = i === this.focusedStation || i === this.hoveredStation;
      pad.scale.setScalar(on ? 1.3 : 1);
      (pad.material as THREE.MeshBasicMaterial).opacity = on ? 1 : 0.85;
    }
    const s = this.palace.stations[active];
    if (this.focusRing && s) {
      this.focusRing.position.set(s.position[0], s.position[1] + 0.025, s.position[2]);
    }
  }

  // ---------------------------------------------------------------- camera

  private updateCamera(): void {
    const t = this.target;
    // Narrow (portrait) canvases pull the camera back so the whole palace stays in view.
    const d = this.distance * this.zoom * Math.pow(Math.max(1, 1.45 / this.camera.aspect), 0.75);
    this.camera.position.copy(orbitPoint(t, this.azimuth, this.elevation, d));
    this.camera.lookAt(t);
    this.applyCutaway();
    this.sizeTapTargets();
    const next = this.quantizeView(this.azimuth, this.elevation);
    this.currentView = next;
    this.callbacks.onViewChange?.(next, this.azimuth, this.elevation);
  }

  private applyCutaway(): void {
    const cam = this.camera.position;
    for (const c of this.cutaways) {
      const dx = cam.x - c.at.x;
      const dz = cam.z - c.at.z;
      c.obj.visible = dx * c.normal.x + dz * c.normal.y <= 0.5;
    }
  }

  /** Grow the invisible tap spheres so each covers at least MIN_TAP_PX on screen. */
  private sizeTapTargets(): void {
    const k = this.viewHeight / 2 / Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2));
    for (const hit of this.stationHits) {
      const dist = this.camera.position.distanceTo(hit.position);
      hit.scale.setScalar(Math.max(1, (MIN_TAP_PX / 2) * dist / k / HIT_RADIUS));
    }
  }

  private walkPose(index: number): { pos: THREE.Vector3; look: THREE.Vector3 } {
    const s = this.palace.stations[index]!;
    const look = v3(s.position).add(new THREE.Vector3(0, 0.35, 0));
    const a = approachOf(s);
    // Stand at the approach spot and look at the station (straight down if they coincide).
    const dir = new THREE.Vector3(look.x - a.x, 0, look.z - a.z).normalize();
    const pos = look.clone().sub(dir.multiplyScalar(2.6)).add(new THREE.Vector3(0, 1.1, 0));
    pos.y = Math.max(0.8, pos.y);
    return { pos, look };
  }

  private applyWalkPose(blend: number): void {
    const w = this.walk!;
    const goal = this.walkPose(w.stations[w.step]!);
    const k = blend * blend * (3 - 2 * blend);
    this.camera.position.copy(w.from.pos).lerp(goal.pos, k);
    const look = w.from.look.clone().lerp(goal.look, k);
    this.camera.lookAt(look);
    this.applyCutaway();
  }

  private nextWalkStep(): void {
    const w = this.walk!;
    const goal = this.walkPose(w.stations[w.step]!);
    if (w.step + 1 >= w.stations.length) {
      this.stopWalk();
      return;
    }
    w.from = goal;
    w.step += 1;
    w.t = 0;
    this.callbacks.onWalkStep?.(w.step, w.stations[w.step]!);
  }

  private advanceWalk(dt: number): void {
    const w = this.walk!;
    w.t += dt;
    this.applyWalkPose(Math.min(1, w.t / WALK_GLIDE_S));
    if (w.t >= WALK_GLIDE_S + WALK_HOLD_S) {
      this.nextWalkStep();
    }
  }

  private advanceWalkCut(): void {
    this.nextWalkStep();
    if (this.walk) {
      this.applyWalkPose(1);
    }
    this.renderFrame(0);
  }

  // ---------------------------------------------------------------- input

  private readonly onPointerDown = (e: PointerEvent): void => {
    this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (this.pointers.size === 2) {
      // Second finger down: start a pinch, cancel any tap or orbit drag.
      const [a, b] = [...this.pointers.values()];
      this.pinchStartGap = Math.hypot(a!.x - b!.x, a!.y - b!.y);
      this.pinchStartZoom = this.zoom;
      this.isDragging = false;
      return;
    }
    this.isDragging = true;
    this.dragMoved = false;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
    this.pointerDownStation = this.stationAtClient(e.clientX, e.clientY);
  };

  private readonly onPointerMove = (e: PointerEvent): void => {
    if (this.pointers.has(e.pointerId)) {
      this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    }
    if (this.pointers.size >= 2 && this.pinchStartGap > 0) {
      const [a, b] = [...this.pointers.values()];
      const gap = Math.max(1, Math.hypot(a!.x - b!.x, a!.y - b!.y));
      this.setZoom((this.pinchStartZoom * this.pinchStartGap) / gap);
      return;
    }
    if (this.isDragging) {
      const dx = e.clientX - this.lastPointerX;
      const dy = e.clientY - this.lastPointerY;
      if (Math.hypot(dx, dy) > 4) {
        this.dragMoved = true;
      }
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
      if (this.dragMoved && !this.walk) {
        this.setOrbitAngles(this.azimuth - dx * 0.0085, this.elevation + dy * 0.006);
      }
      return;
    }
    const hit = this.stationAtClient(e.clientX, e.clientY);
    if (hit !== this.hoveredStation) {
      this.hoveredStation = hit;
      this.highlight();
      this.canvas.style.cursor = hit === null ? "grab" : "pointer";
      this.renderFrame(0);
      this.callbacks.onStationHover?.(hit);
    }
  };

  private readonly onPointerUp = (e: PointerEvent): void => {
    this.releasePointer(e.pointerId);
    if (!this.isDragging) {
      return;
    }
    this.isDragging = false;
    if (this.dragMoved) {
      return;
    }
    const hit = this.pointerDownStation ?? this.stationAtClient(e.clientX, e.clientY);
    if (hit === null) {
      return;
    }
    this.focusedStation = hit;
    this.highlight();
    this.callbacks.onStationActivate?.(hit);
  };

  private releasePointer(id: number): void {
    this.pointers.delete(id);
    if (this.pointers.size < 2) {
      this.pinchStartGap = 0;
    }
  }

  private readonly onPointerCancel = (e: PointerEvent): void => {
    this.releasePointer(e.pointerId);
    this.isDragging = false;
  };

  /** Wheel or trackpad zoom; each notch moves about 14%. */
  private readonly onWheel = (e: WheelEvent): void => {
    e.preventDefault();
    this.zoomBy(Math.exp(e.deltaY * 0.0015));
  };

  private readonly onPointerLeave = (): void => {
    this.isDragging = false;
    if (this.hoveredStation !== null) {
      this.hoveredStation = null;
      this.highlight();
      this.renderFrame(0);
      this.callbacks.onStationHover?.(null);
    }
  };

  private readonly onContextMenu = (e: MouseEvent): void => {
    e.preventDefault();
  };

  private bindEvents(): void {
    this.canvas.addEventListener("pointerdown", this.onPointerDown);
    this.canvas.addEventListener("pointermove", this.onPointerMove);
    this.canvas.addEventListener("pointerup", this.onPointerUp);
    this.canvas.addEventListener("pointerleave", this.onPointerLeave);
    this.canvas.addEventListener("contextmenu", this.onContextMenu);
    this.canvas.addEventListener("pointercancel", this.onPointerCancel);
    this.canvas.addEventListener("wheel", this.onWheel, { passive: false });
  }

  private unbindEvents(): void {
    this.canvas.removeEventListener("pointerdown", this.onPointerDown);
    this.canvas.removeEventListener("pointermove", this.onPointerMove);
    this.canvas.removeEventListener("pointerup", this.onPointerUp);
    this.canvas.removeEventListener("pointerleave", this.onPointerLeave);
    this.canvas.removeEventListener("contextmenu", this.onContextMenu);
    this.canvas.removeEventListener("pointercancel", this.onPointerCancel);
    this.canvas.removeEventListener("wheel", this.onWheel);
  }
}
