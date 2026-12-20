import * as THREE from "three";
import { HARMONIC_LABELS, type SceneDefinition, type SceneNodeSpec, getSceneById } from "./catalog.ts";

export interface RendererLike {
  setSize(width: number, height: number, updateStyle?: boolean): void;
  setPixelRatio(ratio: number): void;
  render(scene: THREE.Scene, camera: THREE.Camera): void;
  dispose(): void;
}

export type RendererFactory = (canvas: HTMLCanvasElement) => RendererLike;

export interface EngineCallbacks {
  onNodeHover?: (node: SceneNodeSpec | null) => void;
  onNodeActivate?: (node: SceneNodeSpec, verbOverride?: number) => void;
  onSectorChange?: (sector: number, azimuth: number, elevation: number) => void;
}

export interface EngineOptions {
  canvas: HTMLCanvasElement;
  sceneId: number;
  quantizeSector: (azimuthRad: number, elevationRad: number) => number;
  callbacks?: EngineCallbacks;
  reducedMotion?: boolean;
  rendererFactory?: RendererFactory;
}

export function createDefaultRenderer(
  canvas: HTMLCanvasElement,
  RendererCtor: new (params: THREE.WebGLRendererParameters) => THREE.WebGLRenderer = THREE.WebGLRenderer,
): RendererLike {
  const renderer = new RendererCtor({
    canvas,
    antialias: true,
    alpha: false,
    powerPreference: "high-performance",
  });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  return renderer;
}

function createGeometryForShape(shape: SceneNodeSpec["shape"]): THREE.BufferGeometry {
  switch (shape) {
    case "octahedron":
      return new THREE.OctahedronGeometry(0.42, 0);
    case "icosahedron":
      return new THREE.IcosahedronGeometry(0.4, 0);
    case "dodecahedron":
      return new THREE.DodecahedronGeometry(0.39, 0);
    case "torus":
      return new THREE.TorusGeometry(0.34, 0.13, 12, 24);
    case "cylinder":
      return new THREE.CylinderGeometry(0.28, 0.34, 0.62, 8);
    case "cone":
      return new THREE.ConeGeometry(0.36, 0.72, 7);
  }
}

function buildSkyDome(topHex: string, bottomHex: string): THREE.Mesh {
  const geo = new THREE.SphereGeometry(48, 24, 16);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      topColor: { value: new THREE.Color(topHex) },
      bottomColor: { value: new THREE.Color(bottomHex) },
    },
    vertexShader: `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 topColor;
      uniform vec3 bottomColor;
      varying vec3 vWorldPos;
      void main() {
        float h = normalize(vWorldPos).y * 0.5 + 0.5;
        vec3 col = mix(bottomColor, topColor, smoothstep(0.15, 0.9, h));
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  return new THREE.Mesh(geo, mat);
}

function buildParticleField(colorHex: string, count: number, spread: number, seed: number): THREE.Points {
  const positions = new Float32Array(count * 3);
  let state = (seed + 1) * 2654435761;
  const nextRand = (): number => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
  for (let i = 0; i < count; i += 1) {
    const r = 4.5 + nextRand() * spread;
    const theta = nextRand() * Math.PI * 2;
    const y = 0.5 + nextRand() * 11.0;
    positions[i * 3] = Math.cos(theta) * r;
    positions[i * 3 + 1] = y;
    positions[i * 3 + 2] = Math.sin(theta) * r;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  const mat = new THREE.PointsMaterial({
    color: new THREE.Color(colorHex),
    size: 0.14,
    transparent: true,
    opacity: 0.78,
  });
  return new THREE.Points(geo, mat);
}

function buildSceneDecor(def: SceneDefinition): THREE.Group {
  const group = new THREE.Group();

  // Base reflective floor medallion
  const floorGeo = new THREE.CylinderGeometry(8.5, 9.2, 0.4, 48);
  const floorMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(def.groundColor),
    roughness: 0.45,
    metalness: 0.35,
  });
  const floor = new THREE.Mesh(floorGeo, floorMat);
  floor.position.y = -0.35;
  group.add(floor);

  // Concentric engraved floor compass rings
  for (const radius of [2.6, 4.5, 6.2]) {
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(radius - 0.04, radius + 0.04, 64),
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(def.accentHex),
        transparent: true,
        opacity: 0.32,
        side: THREE.DoubleSide,
      }),
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = -0.14;
    group.add(ring);
  }

  // Unique procedural centerpiece per 3D world
  if (def.themeKind === "orrery") {
    const sun = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.95, 2),
      new THREE.MeshStandardMaterial({
        color: "#fbbf24",
        emissive: "#d97706",
        emissiveIntensity: 0.75,
        roughness: 0.2,
        metalness: 0.6,
      }),
    );
    sun.position.y = 2.1;
    group.add(sun);
    for (let i = 0; i < 3; i += 1) {
      const orbit = new THREE.Mesh(
        new THREE.TorusGeometry(1.7 + i * 0.9, 0.045, 10, 64),
        new THREE.MeshStandardMaterial({ color: "#eab308", metalness: 0.85, roughness: 0.2 }),
      );
      orbit.position.y = 2.1;
      orbit.rotation.x = Math.PI / 3 + i * 0.45;
      orbit.rotation.y = i * 0.7;
      orbit.userData.spinSpeed = 0.25 + i * 0.12;
      group.add(orbit);
    }
  } else if (def.themeKind === "sanctuary") {
    // Torii centerpiece arch over reflective jade pond
    const pillarMat = new THREE.MeshStandardMaterial({ color: "#dc2626", roughness: 0.55 });
    const leftPillar = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 3.4, 12), pillarMat);
    leftPillar.position.set(-1.3, 1.5, 0);
    const rightPillar = leftPillar.clone();
    rightPillar.position.x = 1.3;
    const beamTop = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.24, 0.34), pillarMat);
    beamTop.position.set(0, 3.25, 0);
    const beamSub = new THREE.Mesh(new THREE.BoxGeometry(3.1, 0.16, 0.22), pillarMat);
    beamSub.position.set(0, 2.7, 0);
    group.add(leftPillar, rightPillar, beamTop, beamSub);
  } else if (def.themeKind === "vault") {
    const core = new THREE.Mesh(
      new THREE.OctahedronGeometry(1.05, 0),
      new THREE.MeshStandardMaterial({
        color: "#38bdf8",
        emissive: "#0284c7",
        emissiveIntensity: 0.65,
        metalness: 0.7,
        roughness: 0.15,
      }),
    );
    core.position.y = 2.2;
    core.userData.spinSpeed = 0.4;
    group.add(core);
    for (let i = 0; i < 2; i += 1) {
      const gyro = new THREE.Mesh(
        new THREE.TorusGeometry(1.8 + i * 0.55, 0.08, 12, 48),
        new THREE.MeshStandardMaterial({ color: "#f59e0b", metalness: 0.9, roughness: 0.22 }),
      );
      gyro.position.y = 2.2;
      gyro.rotation.x = i === 0 ? Math.PI / 2 : 0.4;
      gyro.userData.spinSpeed = i === 0 ? 0.35 : -0.28;
      group.add(gyro);
    }
  } else if (def.themeKind === "reef") {
    for (let i = 0; i < 5; i += 1) {
      const angle = (i / 5) * Math.PI * 2;
      const spire = new THREE.Mesh(
        new THREE.ConeGeometry(0.45, 2.2 + (i % 3) * 0.6, 7),
        new THREE.MeshStandardMaterial({
          color: i % 2 === 0 ? "#06b6d4" : "#fb7185",
          emissive: i % 2 === 0 ? "#0e7490" : "#9f1239",
          emissiveIntensity: 0.35,
          roughness: 0.4,
        }),
      );
      spire.position.set(Math.cos(angle) * 1.1, 0.95, Math.sin(angle) * 1.1);
      group.add(spire);
    }
  } else if (def.themeKind === "ridge") {
    // Glacial peaks + luminous Aurora curtain ribbon overhead
    for (let i = 0; i < 8; i += 1) {
      const angle = (i / 8) * Math.PI * 2;
      const peak = new THREE.Mesh(
        new THREE.ConeGeometry(1.8, 3.8 + (i % 3) * 1.1, 5),
        new THREE.MeshStandardMaterial({ color: "#334155", roughness: 0.7, flatShading: true }),
      );
      peak.position.set(Math.cos(angle) * 9.5, 1.6, Math.sin(angle) * 9.5);
      group.add(peak);
    }
    const aurora = new THREE.Mesh(
      new THREE.TorusGeometry(6.8, 0.45, 8, 64, Math.PI * 1.3),
      new THREE.MeshBasicMaterial({
        color: "#34d399",
        transparent: true,
        opacity: 0.42,
        side: THREE.DoubleSide,
      }),
    );
    aurora.position.y = 6.2;
    aurora.rotation.x = Math.PI / 2.6;
    aurora.userData.spinSpeed = 0.12;
    group.add(aurora);
  } else {
    // Botanical Glasshouse Victorian dome ribs
    const ribMat = new THREE.MeshStandardMaterial({ color: "#cbd5e1", metalness: 0.75, roughness: 0.3 });
    for (let i = 0; i < 6; i += 1) {
      const arch = new THREE.Mesh(new THREE.TorusGeometry(7.6, 0.06, 8, 48, Math.PI), ribMat);
      arch.rotation.y = (i / 6) * Math.PI;
      arch.position.y = -0.1;
      group.add(arch);
    }
    const orchid = new THREE.Mesh(
      new THREE.DodecahedronGeometry(0.85, 0),
      new THREE.MeshStandardMaterial({
        color: "#4ade80",
        emissive: "#15803d",
        emissiveIntensity: 0.55,
        roughness: 0.25,
      }),
    );
    orchid.position.y = 1.9;
    orchid.userData.spinSpeed = 0.22;
    group.add(orchid);
  }

  return group;
}

export class Pazzle3DEngine {
  private readonly canvas: HTMLCanvasElement;
  private readonly renderer: RendererLike;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly quantizeSector: (az: number, el: number) => number;
  private readonly callbacks: EngineCallbacks;
  private readonly raycaster = new THREE.Raycaster();
  private readonly pointer = new THREE.Vector2();

  private scene: THREE.Scene;
  private sceneDef: SceneDefinition;
  private nodeMeshes: THREE.Mesh[] = [];
  private nodeBaseY: number[] = [];
  private decorGroup: THREE.Group | null = null;
  private particles: THREE.Points | null = null;
  private trailLine: THREE.Line | null = null;
  private pulseRings: Array<{ mesh: THREE.Mesh; age: number }> = [];

  private azimuth = 0.65;
  private elevation = 0.34;
  private distance = 12.2;
  private currentSector = 0;
  private focusedNodeIndex = 0;
  private hoveredNodeIndex: number | null = null;
  private reducedMotion: boolean;
  private disposed = false;
  private rafId: number | null = null;
  private elapsed = 0;

  private isDragging = false;
  private dragMoved = false;
  private lastPointerX = 0;
  private lastPointerY = 0;
  private pointerDownAt = 0;
  private pointerDownNode: number | null = null;

  constructor(options: EngineOptions) {
    this.canvas = options.canvas;
    this.quantizeSector = options.quantizeSector;
    this.callbacks = options.callbacks ?? {};
    this.reducedMotion = options.reducedMotion ?? false;
    this.sceneDef = getSceneById(options.sceneId);
    this.scene = new THREE.Scene();

    const width = Math.max(300, this.canvas.clientWidth || 720);
    const height = Math.max(240, this.canvas.clientHeight || 440);
    this.camera = new THREE.PerspectiveCamera(46, width / height, 0.1, 120);

    const factory = options.rendererFactory ?? createDefaultRenderer;
    this.renderer = factory(this.canvas);
    this.renderer.setPixelRatio(Math.min(globalThis.devicePixelRatio || 1, 2));
    this.renderer.setSize(width, height, false);

    this.buildWorld(this.sceneDef);
    this.updateCameraTransform();
    this.bindEvents();
    this.renderFrame(0.016);
  }

  getSceneDefinition(): SceneDefinition {
    return this.sceneDef;
  }

  getCurrentSector(): number {
    return this.currentSector;
  }

  getFocusedNodeIndex(): number {
    return this.focusedNodeIndex;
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

  loadScene(sceneId: number): void {
    this.sceneDef = getSceneById(sceneId);
    this.clearTrail();
    this.buildWorld(this.sceneDef);
    this.focusedNodeIndex = 0;
    this.hoveredNodeIndex = null;
    this.updateCameraTransform();
    this.renderFrame(0);
  }

  setOrbitAngles(azimuth: number, elevation: number): number {
    this.azimuth = azimuth;
    this.elevation = Math.max(0.14, Math.min(1.18, elevation));
    this.updateCameraTransform();
    this.renderFrame(0);
    return this.currentSector;
  }

  stepOrbitAzimuth(quadrantDelta: number): number {
    const twoPi = Math.PI * 2;
    const nextAz = (((this.azimuth + quadrantDelta * (Math.PI / 2)) % twoPi) + twoPi) % twoPi;
    return this.setOrbitAngles(nextAz, this.elevation);
  }

  toggleOrbitElevation(): number {
    const nextEl = this.elevation >= 0.42 ? 0.26 : 0.74;
    return this.setOrbitAngles(this.azimuth, nextEl);
  }

  focusNode(index: number): SceneNodeSpec {
    const wrapped = ((index % 24) + 24) % 24;
    this.focusedNodeIndex = wrapped;
    this.highlightNodes();
    this.renderFrame(0);
    const spec = this.sceneDef.nodes[wrapped]!;
    this.callbacks.onNodeHover?.(spec);
    return spec;
  }

  triggerActivationEffect(nodeIndex: number, harmonicIndex: number): void {
    const mesh = this.nodeMeshes[nodeIndex];
    if (!mesh) {
      return;
    }
    const colorHex = HARMONIC_LABELS[harmonicIndex]?.color ?? "#38bdf8";
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.42, 0.54, 32),
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(colorHex),
        transparent: true,
        opacity: 0.95,
        side: THREE.DoubleSide,
      }),
    );
    ring.position.copy(mesh.position);
    ring.rotation.x = -Math.PI / 2;
    this.scene.add(ring);
    this.pulseRings.push({ mesh: ring, age: 0 });
    this.renderFrame(0);
  }

  updateSequenceTrail(nodeIndices: readonly number[]): void {
    this.clearTrail();
    if (nodeIndices.length < 2) {
      this.renderFrame(0);
      return;
    }
    const pts: THREE.Vector3[] = [];
    for (const idx of nodeIndices) {
      const m = this.nodeMeshes[idx];
      if (m) {
        pts.push(m.position.clone());
      }
    }
    const geo = new THREE.BufferGeometry().setFromPoints(pts);
    const mat = new THREE.LineBasicMaterial({
      color: new THREE.Color(this.sceneDef.accentHex),
      transparent: true,
      opacity: 0.9,
    });
    this.trailLine = new THREE.Line(geo, mat);
    this.scene.add(this.trailLine);
    this.renderFrame(0);
  }

  clearTrail(): void {
    if (this.trailLine) {
      this.scene.remove(this.trailLine);
      this.trailLine.geometry.dispose();
      (this.trailLine.material as THREE.Material).dispose();
      this.trailLine = null;
    }
  }

  resize(width: number, height: number): void {
    const w = Math.max(240, width);
    const h = Math.max(200, height);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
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
    if (!this.reducedMotion && dt > 0) {
      for (let i = 0; i < this.nodeMeshes.length; i += 1) {
        const mesh = this.nodeMeshes[i]!;
        mesh.rotation.y += dt * (0.45 + (i % 4) * 0.12);
        mesh.position.y = this.nodeBaseY[i]! + Math.sin(this.elapsed * 1.4 + i * 0.6) * 0.11;
      }
      if (this.decorGroup) {
        for (const child of this.decorGroup.children) {
          const spin = child.userData.spinSpeed as number | undefined;
          if (spin) {
            child.rotation.z += dt * spin;
            child.rotation.y += dt * spin * 0.6;
          }
        }
      }
      if (this.particles) {
        this.particles.rotation.y += dt * 0.04;
      }
    }

    // Advance expanding activation pulse rings
    for (let i = this.pulseRings.length - 1; i >= 0; i -= 1) {
      const entry = this.pulseRings[i]!;
      entry.age += Math.max(dt, 0.016);
      const scale = 1 + entry.age * 2.8;
      entry.mesh.scale.set(scale, scale, 1);
      const mat = entry.mesh.material as THREE.MeshBasicMaterial;
      mat.opacity = Math.max(0, 0.95 - entry.age * 1.35);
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
    this.unbindEvents();
    this.clearTrail();
    this.renderer.dispose();
  }

  private buildWorld(def: SceneDefinition): void {
    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2(def.fogColor, 0.022);
    this.nodeMeshes = [];
    this.nodeBaseY = [];
    this.pulseRings = [];

    this.scene.add(buildSkyDome(def.skyTop, def.skyBottom));

    const hemi = new THREE.HemisphereLight(def.ambientColor, def.groundColor, 1.05);
    this.scene.add(hemi);

    const key = new THREE.DirectionalLight(def.keyLightColor, 1.65);
    key.position.set(8, 13, 9);
    this.scene.add(key);

    const rim = new THREE.DirectionalLight(def.rimLightColor, 0.95);
    rim.position.set(-9, 6, -8);
    this.scene.add(rim);

    this.decorGroup = buildSceneDecor(def);
    this.scene.add(this.decorGroup);

    this.particles = buildParticleField(def.accentHex, 260, 14, def.id);
    this.scene.add(this.particles);

    for (const nodeSpec of def.nodes) {
      const geo = createGeometryForShape(nodeSpec.shape);
      const mat = new THREE.MeshStandardMaterial({
        color: new THREE.Color(nodeSpec.color),
        emissive: new THREE.Color(nodeSpec.color),
        emissiveIntensity: 0.24,
        metalness: 0.45,
        roughness: 0.28,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(nodeSpec.position[0], nodeSpec.position[1], nodeSpec.position[2]);
      mesh.userData.nodeIndex = nodeSpec.index;

      // Subtle glowing base halo ring
      const halo = new THREE.Mesh(
        new THREE.RingGeometry(0.46, 0.56, 24),
        new THREE.MeshBasicMaterial({
          color: new THREE.Color(nodeSpec.accent),
          transparent: true,
          opacity: 0.32,
          side: THREE.DoubleSide,
        }),
      );
      halo.rotation.x = -Math.PI / 2;
      halo.position.y = -0.34;
      mesh.add(halo);

      this.scene.add(mesh);
      this.nodeMeshes.push(mesh);
      this.nodeBaseY.push(nodeSpec.position[1]);
    }
    this.highlightNodes();
  }

  private highlightNodes(): void {
    for (let i = 0; i < this.nodeMeshes.length; i += 1) {
      const mesh = this.nodeMeshes[i]!;
      const mat = mesh.material as THREE.MeshStandardMaterial;
      const isActive = i === this.hoveredNodeIndex || i === this.focusedNodeIndex;
      mesh.scale.setScalar(isActive ? 1.24 : 1.0);
      mat.emissiveIntensity = isActive ? 0.72 : 0.24;
    }
  }

  private updateCameraTransform(): void {
    const x = Math.cos(this.azimuth) * Math.cos(this.elevation) * this.distance;
    const y = Math.sin(this.elevation) * this.distance + 1.4;
    const z = Math.sin(this.azimuth) * Math.cos(this.elevation) * this.distance;
    this.camera.position.set(x, y, z);
    this.camera.lookAt(0, 1.5, 0);

    const nextSector = this.quantizeSector(this.azimuth, this.elevation);
    this.currentSector = nextSector;
    this.callbacks.onSectorChange?.(nextSector, this.azimuth, this.elevation);
  }

  private pickNodeAtClient(clientX: number, clientY: number): number | null {
    const rect = this.canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) {
      return null;
    }
    this.pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const hits = this.raycaster.intersectObjects(this.nodeMeshes, false);
    if (hits.length === 0) {
      return null;
    }
    const idx = hits[0]!.object.userData.nodeIndex as number | undefined;
    return typeof idx === "number" ? idx : null;
  }

  private readonly onPointerDown = (e: PointerEvent): void => {
    this.isDragging = true;
    this.dragMoved = false;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
    this.pointerDownAt = performance.now();
    this.pointerDownNode = this.pickNodeAtClient(e.clientX, e.clientY);
  };

  private readonly onPointerMove = (e: PointerEvent): void => {
    if (this.isDragging) {
      const dx = e.clientX - this.lastPointerX;
      const dy = e.clientY - this.lastPointerY;
      if (Math.hypot(dx, dy) > 4) {
        this.dragMoved = true;
      }
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
      if (this.dragMoved) {
        this.setOrbitAngles(this.azimuth - dx * 0.0085, this.elevation + dy * 0.006);
      }
      return;
    }
    const hit = this.pickNodeAtClient(e.clientX, e.clientY);
    if (hit !== this.hoveredNodeIndex) {
      this.hoveredNodeIndex = hit;
      this.highlightNodes();
      this.renderFrame(0);
      this.callbacks.onNodeHover?.(hit !== null ? this.sceneDef.nodes[hit]! : null);
    }
  };

  private readonly onPointerUp = (e: PointerEvent): void => {
    if (!this.isDragging) {
      return;
    }
    this.isDragging = false;
    if (this.dragMoved) {
      return;
    }
    const hit = this.pointerDownNode ?? this.pickNodeAtClient(e.clientX, e.clientY);
    if (hit === null) {
      return;
    }
    this.focusedNodeIndex = hit;
    this.highlightNodes();
    const holdDuration = performance.now() - this.pointerDownAt;
    let verbOverride: number | undefined;
    if (e.button === 2) {
      verbOverride = 3; // Orbit-CW
    } else if (e.shiftKey) {
      verbOverride = 5; // Chord
    } else if (e.altKey) {
      verbOverride = 4; // Orbit-CCW
    } else if (holdDuration >= 320) {
      verbOverride = 2; // Hold
    }
    this.callbacks.onNodeActivate?.(this.sceneDef.nodes[hit]!, verbOverride);
  };

  private readonly onDoubleClick = (e: MouseEvent): void => {
    const hit = this.pickNodeAtClient(e.clientX, e.clientY);
    if (hit !== null) {
      this.focusedNodeIndex = hit;
      this.callbacks.onNodeActivate?.(this.sceneDef.nodes[hit]!, 1);
    }
  };

  private readonly onContextMenu = (e: MouseEvent): void => {
    e.preventDefault();
  };

  private bindEvents(): void {
    this.canvas.addEventListener("pointerdown", this.onPointerDown);
    this.canvas.addEventListener("pointermove", this.onPointerMove);
    this.canvas.addEventListener("pointerup", this.onPointerUp);
    this.canvas.addEventListener("dblclick", this.onDoubleClick);
    this.canvas.addEventListener("contextmenu", this.onContextMenu);
  }

  private unbindEvents(): void {
    this.canvas.removeEventListener("pointerdown", this.onPointerDown);
    this.canvas.removeEventListener("pointermove", this.onPointerMove);
    this.canvas.removeEventListener("pointerup", this.onPointerUp);
    this.canvas.removeEventListener("dblclick", this.onDoubleClick);
    this.canvas.removeEventListener("contextmenu", this.onContextMenu);
  }
}
