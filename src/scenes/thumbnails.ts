import * as THREE from "three";
import { ModelKit, buildThing, measure } from "./models.ts";
import { getPalaceById } from "./palaces.ts";

/** The small slice of WebGLRenderer the thumbnail painter needs. */
export interface ThumbRenderer {
  setSize(width: number, height: number, updateStyle?: boolean): void;
  setClearColor(color: THREE.ColorRepresentation, alpha?: number): void;
  render(scene: THREE.Scene, camera: THREE.Camera): void;
  dispose(): void;
  forceContextLoss(): void;
  domElement: { toDataURL(type?: string): string };
}

export type ThumbRendererFactory = () => ThumbRenderer;

export function createThumbRenderer(
  RendererCtor: new (params: THREE.WebGLRendererParameters) => THREE.WebGLRenderer = THREE.WebGLRenderer,
): ThumbRenderer {
  const r = new RendererCtor({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  r.outputColorSpace = THREE.SRGBColorSpace;
  r.toneMapping = THREE.ACESFilmicToneMapping;
  return r;
}

const cache = new Map<number, string[]>();

/** Clears cached thumbnails (tests and theme changes). */
export function clearThumbnailCache(): void {
  cache.clear();
}

/**
 * Paints a small three-quarter portrait of every thing in a palace and returns PNG data URLs
 * in thing order. Uses one short-lived offscreen renderer and caches results per palace.
 */
export function renderThingThumbnails(palaceId: number, size = 96, factory: ThumbRendererFactory = createThumbRenderer): string[] {
  const hit = cache.get(palaceId);
  if (hit) {
    return hit;
  }
  const palace = getPalaceById(palaceId);
  const renderer = factory();
  renderer.setSize(size, size, false);
  renderer.setClearColor(0x000000, 0);
  const kit = new ModelKit();
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight("#ffffff", "#8a8170", 1.6));
  const key = new THREE.DirectionalLight("#fff4e0", 2.2);
  key.position.set(2, 4, 3);
  scene.add(key);
  const camera = new THREE.PerspectiveCamera(30, 1, 0.05, 20);
  const urls: string[] = [];
  for (const thing of palace.things) {
    const model = buildThing(kit, thing.build);
    model.rotation.y = -0.45;
    scene.add(model);
    const { size: dims, box } = measure(model);
    const center = box.getCenter(new THREE.Vector3());
    const radius = Math.max(dims.x, dims.y, dims.z) * 0.62;
    const dist = radius / Math.tan(THREE.MathUtils.degToRad(15)) * 1.05;
    camera.position.set(center.x, center.y + radius * 0.35, center.z + dist);
    camera.lookAt(center);
    renderer.render(scene, camera);
    urls.push(renderer.domElement.toDataURL("image/png"));
    scene.remove(model);
  }
  kit.dispose();
  renderer.dispose();
  renderer.forceContextLoss();
  cache.set(palaceId, urls);
  return urls;
}
