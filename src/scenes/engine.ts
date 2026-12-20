import * as THREE from "three";
import { HARMONIC_LABELS } from './catalog.ts';
import { sculpt } from "./figurines.ts";

export type RendererLike = Pick<THREE.WebGLRenderer, "setSize" | "setPixelRatio" | "render" | "dispose">;
export type RendererFactory = (canvas: HTMLCanvasElement) => RendererLike;

export function createDefaultRenderer(canvas: HTMLCanvasElement,
  Renderer: typeof THREE.WebGLRenderer = THREE.WebGLRenderer): RendererLike {
  return new Renderer({canvas, alpha: true, antialias: true, powerPreference: "low-power"});
}

// Orthographic projection keeps all six loci aligned with the native hit targets.
// A change of vantage turns the dioramas in place, never rearranging the room.
function pedestal() {
  const base = new THREE.Group();
  function disk(radius: number, height: number, y: number, color: string) {
    const layer = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, height, 48),
      new THREE.MeshStandardMaterial({color, roughness: .52, metalness: .24}));
    layer.position.y = y;
    base.add(layer);
  }
  disk(1.03, .17, -.17, '#203359');
  disk(1.045, .045, -.215, '#eaa74f');
  disk(1.06, .065, -.06, '#ffcd74');
  disk(1.01, .05, -.025, '#49658d');
  const inlay = new THREE.Mesh(new THREE.RingGeometry(.88, .905, 48),
    new THREE.MeshBasicMaterial({color: '#f5d99a'}));
  inlay.rotation.x = -Math.PI / 2;
  inlay.position.y = .005;
  base.add(inlay);
  for (let i = 0; i < 6; i++) {
    const shadow = new THREE.Mesh(new THREE.CircleGeometry(.76 - i * .085, 32),
      new THREE.MeshBasicMaterial({transparent: true, opacity: .14, color: '#09152b', depthWrite: false}));
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = .01 + i * .001;
    base.add(shadow);
  }
  return {base, inlay};
}

export class PalaceStage {
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.OrthographicCamera(-6, 6, 4, -4, .1, 60);
  private readonly pieces = new THREE.Group();
  private readonly renderer: RendererLike;
  private readonly observer: ResizeObserver;
  private frame = 0;
  private sector = 0;
  private selected = -1;
  private pulse = -1;
  private accent = 0;
  private gesture = 0;
  private stands: ReturnType<typeof pedestal>[] = [];
  private start = 0;

  constructor(privateCanvas: HTMLCanvasElement, factory: RendererFactory, reduced: boolean) {
    this.reduced = reduced;
    this.renderer = factory(privateCanvas);
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    const key = new THREE.DirectionalLight('#fff0d1', 2.25);
    key.position.set(-4, 7, 5);
    const rim = new THREE.DirectionalLight('#b6e5ff', 3.2);
    rim.position.set(2, 3, -4);
    this.scene.add(new THREE.HemisphereLight('#fffaff', '#ffc1aa', 1.68), key, rim, this.pieces);
    this.camera.position.z = 20;
    const fit = () => {
      const width = Math.max(privateCanvas.clientWidth, 1);
      const height = Math.max(privateCanvas.clientHeight, 1);
      this.renderer.setSize(width, height, false);
      this.camera.right = 4 * width / height;
      this.camera.left = -this.camera.right;
      this.camera.updateProjectionMatrix();
      this.draw();
    };
    this.observer = new ResizeObserver(fit);
    this.observer.observe(privateCanvas);
    fit();
  }
  private readonly reduced: boolean;

  show(world: number, room: number) {
    this.clear();
    this.selected = -1;
    for (let place = 0; place < 6; place++) {
      const stand = pedestal();
      this.stands.push(stand);
      const figure = sculpt(room * 6 + place, world);
      stand.base.add(figure);
      this.pieces.add(stand.base);
    }
    this.draw();
  }

  view(sector: number) {
    this.sector = sector;
    this.draw();
  }

  highlight(place: number) {
    this.selected = place;
    this.draw();
  }

  play(place: number, harmonic: number, gesture: number) {
    if (this.reduced) return;
    cancelAnimationFrame(this.frame);
    this.pulse = place;
    this.accent = harmonic;
    this.gesture = gesture;
    this.start = performance.now();
    this.draw();
  }

  private readonly draw = () => {
    cancelAnimationFrame(this.frame);
    const progress = Math.min(1, (performance.now() - this.start) / 340);
    if (progress >= 1) this.pulse = -1;
    const half = this.camera.right;
    this.stands.forEach(({base: stand, inlay}, i) => {
      const front = i >= 3;
      const x = (i % 3 - 1) * (front ? .59 : .52);
      stand.position.set(x * half, front ? -2.93 : -.31, 0);
      stand.rotation.x = this.sector >= 4 ? .39 : .22;
      const playing = this.pulse === i;
      const beat = this.gesture === 1 ? (progress * 2) % 1 : progress;
      const jump = playing ? 4 * beat * (1 - beat) : 0;
      inlay.material.color.set(playing ? HARMONIC_LABELS[this.accent]!.color : '#f5d99a');
      inlay.scale.setScalar(1 + .42 * jump);
      const scale = Math.min(1, half / 4.2) * (front ? 1.04 : .92);
      stand.scale.setScalar(scale * (this.selected === i ? 1.045 : 1));
      const model = stand.children.at(-1)!;
      // Keep the pedestal fixed while the character acts out the chosen verb.
      const spin = this.gesture === 3 ? 1 : this.gesture === 4 ? -1 : 0;
      model.rotation.y = -x * .32 + (this.sector % 4) * Math.PI / 2;
      if (playing) model.rotation.y += spin * progress * 2 * Math.PI;
      model.scale.y = this.gesture === 2 ? 1 - jump * .2 : 1;
      model.rotation.z = this.gesture === 5 ? jump * (.48 - .96 * progress) : 0;
      model.position.y = this.gesture === 2 ? 0 : jump * .18;
    });
    this.renderer.render(this.scene, this.camera);
    if (this.pulse !== -1) this.frame = requestAnimationFrame(this.draw);
  };

  private clear() {
    cancelAnimationFrame(this.frame);
    this.pulse = -1;
    const resources = new Set<THREE.Material | THREE.BufferGeometry>();
    this.pieces.traverse(obj => {
      if (obj instanceof THREE.Mesh) {
        resources.add(obj.geometry);
        resources.add(obj.material);
      }
    });
    resources.forEach(resource => resource.dispose());
    this.pieces.clear();
    this.stands = [];
  }

  dispose() {
    this.observer.disconnect();
    this.clear();
    this.renderer.dispose();
  }
}
