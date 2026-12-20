import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { FIGURES, sculpt } from "../../src/scenes/figurines.ts";

function parts(group: THREE.Group) {
  const meshes: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>[] = [];
  group.traverse(part => {
    if (part instanceof THREE.Mesh) meshes.push(part);
  });
  return meshes;
}

describe("Castle figurines", () => {
  it("keeps the first shelf in order and gives each landmark a distinct name", () => {
    expect(FIGURES.length).toBe(24);
    expect(new Set(FIGURES).size).toBe(24);
    expect(FIGURES.slice(0, 6)).toEqual([
      "Pip the Fox", "Star Lantern", "Bramble Bear", "Royal Crown", "Luna Owl", "Ruby Potion",
    ]);
  });

  it.each(FIGURES.map((name, id) => ({ name, id })))("fits $name on every shelf", ({ id, name }) => {
    const palettes = new Set<string>();
    const silhouettes = new Set<string>();
    for (let world = 0; world < 6; world++) {
      const toy = sculpt(id, world);
      expect(toy.name).toBe(name);
      const box = new THREE.Box3().setFromObject(toy, true);
      const size = box.getSize(new THREE.Vector3());
      const center = box.getCenter(new THREE.Vector3());
      expect(box.min.y).toBeCloseTo(0, 5);
      expect(center.x).toBeCloseTo(0, 5);
      expect(center.z).toBeCloseTo(0, 5);
      expect(size.y).toBeCloseTo(1.8, 5);
      expect(size.x).toBeGreaterThan(.6);
      expect(size.x).toBeLessThanOrEqual(2.1);
      expect(size.z).toBeGreaterThan(.16);
      expect(size.z).toBeLessThanOrEqual(2.1);
      const pieces = parts(toy);
      expect(pieces.length).toBeLessThanOrEqual(50);
      const paints = pieces.map(piece => piece.material.color.getHex());
      expect(new Set(paints).size).toBeGreaterThanOrEqual(4);
      palettes.add(paints.join());
      silhouettes.add(size.toArray().join());
      // A pick from the front should find a solid surface, not a hollow marker.
      const picker = new THREE.Raycaster(new THREE.Vector3(0, .9, 4), new THREE.Vector3(0, 0, -1));
      expect(picker.intersectObject(toy).length).toBeGreaterThan(0);
    }
    expect(palettes.size).toBe(6);
    expect(silhouettes.size).toBe(1);
  });

  it("lets one room dispose of its toys without changing another room", () => {
    const original = parts(sculpt(0, 0));
    const other = parts(sculpt(0, 0));
    const geometries = new Set(original.map(mesh => mesh.geometry));
    const paints = new Set(original.map(mesh => mesh.material));
    expect(other.some(mesh => geometries.has(mesh.geometry))).toBe(false);
    expect(other.some(mesh => paints.has(mesh.material))).toBe(false);
  });

  it.each([[-1, 0], [24, 0], [0, -1], [0, 6], [0.5, 0], [0, NaN]])(
    "rejects invalid figure %s or room %s before allocating meshes", (id, world) => {
      expect(() => sculpt(id, world)).toThrow(RangeError);
    },
  );
});
