import * as THREE from "three";

/** Grid size for silhouette masks (cells per side). */
export const MASK_N = 32;

/**
 * Orthographic silhouette of an object on a fixed frame (x or z in [-0.5, 0.5], y in [0, 1]),
 * rasterised from its triangles. `view` "front" looks along -Z (x, y); "side" along -X (z, y).
 */
export function silhouette(object: THREE.Object3D, view: "front" | "side"): Uint8Array {
  const mask = new Uint8Array(MASK_N * MASK_N);
  object.updateMatrixWorld(true);
  const v = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  const toCell = (p: THREE.Vector3): [number, number] => [
    ((view === "front" ? p.x : p.z) + 0.5) * MASK_N,
    (1 - p.y) * MASK_N,
  ];
  object.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) {
      return;
    }
    const pos = mesh.geometry.getAttribute("position");
    const index = mesh.geometry.getIndex();
    const count = index ? index.count : pos.count;
    for (let t = 0; t < count; t += 3) {
      const pts = [0, 1, 2].map((k) => {
        const i = index ? index.getX(t + k) : t + k;
        return toCell(v[k]!.fromBufferAttribute(pos, i).applyMatrix4(mesh.matrixWorld));
      });
      fillTriangle(mask, pts as [[number, number], [number, number], [number, number]]);
    }
  });
  return mask;
}

function fillTriangle(mask: Uint8Array, [a, b, c]: [[number, number], [number, number], [number, number]]): void {
  const minX = Math.max(0, Math.floor(Math.min(a[0], b[0], c[0])));
  const maxX = Math.min(MASK_N - 1, Math.ceil(Math.max(a[0], b[0], c[0])));
  const minY = Math.max(0, Math.floor(Math.min(a[1], b[1], c[1])));
  const maxY = Math.min(MASK_N - 1, Math.ceil(Math.max(a[1], b[1], c[1])));
  const area = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  if (Math.abs(area) < 1e-9) {
    return;
  }
  for (let y = minY; y <= maxY; y += 1) {
    for (let x = minX; x <= maxX; x += 1) {
      const px = x + 0.5;
      const py = y + 0.5;
      const w0 = (b[0] - a[0]) * (py - a[1]) - (b[1] - a[1]) * (px - a[0]);
      const w1 = (c[0] - b[0]) * (py - b[1]) - (c[1] - b[1]) * (px - b[0]);
      const w2 = (a[0] - c[0]) * (py - c[1]) - (a[1] - c[1]) * (px - c[0]);
      if ((w0 >= 0 && w1 >= 0 && w2 >= 0) || (w0 <= 0 && w1 <= 0 && w2 <= 0)) {
        mask[y * MASK_N + x] = 1;
      }
    }
  }
}

/** Intersection over union of two masks (1 = identical outline). */
export function iou(a: Uint8Array, b: Uint8Array): number {
  let inter = 0;
  let union = 0;
  for (let i = 0; i < a.length; i += 1) {
    inter += a[i]! & b[i]!;
    union += a[i]! | b[i]!;
  }
  return union === 0 ? 1 : inter / union;
}

/** CIE76 colour difference in CIELAB (about 2.3 is just noticeable; 10+ is clearly different). */
export function deltaE(hexA: string, hexB: string): number {
  const lab = (hex: string): [number, number, number] => {
    const c = new THREE.Color(hex); // linear sRGB components
    const x = (c.r * 0.4124 + c.g * 0.3576 + c.b * 0.1805) / 0.95047;
    const y = c.r * 0.2126 + c.g * 0.7152 + c.b * 0.0722;
    const z = (c.r * 0.0193 + c.g * 0.1192 + c.b * 0.9505) / 1.08883;
    const f = (t: number): number => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
    return [116 * f(y) - 16, 500 * (f(x) - f(y)), 200 * (f(y) - f(z))];
  };
  const [l1, a1, b1] = lab(hexA);
  const [l2, a2, b2] = lab(hexB);
  return Math.hypot(l1 - l2, a1 - a2, b1 - b2);
}
