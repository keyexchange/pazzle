import * as THREE from "three";

/**
 * Used only for scene geometry and animation (placing parts on circles, orbit cameras, bobbing
 * motion). Never use these helpers to make up data, metrics or numbers shown to people; the
 * developer guide documents this rule.
 *
 * Small geometry helpers for placing things on circles and orbits, built on three.js
 * (Vector3.setFromCylindricalCoords, Vector3.setFromSphericalCoords, Vector2.rotateAround).
 *
 * Angle convention used across Pazzle scenes: an angle `a` on the floor plane points along
 * +X at 0 and turns toward +Z, so a point at radius r is (r cos a, r sin a). three's
 * cylindrical theta is measured from +Z toward +X, hence the quarter-turn offsets below.
 */

const QUARTER = Math.PI / 2;
const ORIGIN_2D = new THREE.Vector2(0, 0);
const scratch = new THREE.Vector3();

/** Point on a floor-plane circle: [cx + r cos a, y, cz + r sin a]. */
export function onRing(r: number, angle: number, y: number, cx: number, cz: number): [number, number, number] {
  scratch.setFromCylindricalCoords(r, QUARTER - angle, y);
  return [cx + scratch.x, scratch.y, cz + scratch.z];
}

/** Point on an upright circle facing +Z: [cx + r cos a, cy + r sin a, z]. */
export function onCircleXY(r: number, angle: number, cx: number, cy: number, z: number): [number, number, number] {
  const p = new THREE.Vector2(cx + r, cy).rotateAround(new THREE.Vector2(cx, cy), angle);
  return [p.x, p.y, z];
}

/**
 * Euler rotation [x, 0, z] that leans an upright part outward by `amount` radians toward the
 * floor angle `angle` (used for splayed legs, stems and tripods).
 */
export function tiltToward(angle: number, amount: number): [number, number, number] {
  const [x, , z] = onRing(amount, angle - QUARTER, 0, 0, 0);
  return [x, 0, z];
}

/** Smooth periodic swing in [-1, 1] with the phase and period of a unit circle walk. */
export function swing(phase: number): number {
  return new THREE.Vector2(1, 0).rotateAround(ORIGIN_2D, phase).y;
}

/**
 * Orbit camera position around `target` for an azimuth (floor angle, from +X toward +Z) and
 * an elevation above the floor plane, at `distance`.
 */
export function orbitPoint(target: THREE.Vector3, azimuth: number, elevation: number, distance: number): THREE.Vector3 {
  return new THREE.Vector3().setFromSphericalCoords(distance, QUARTER - elevation, QUARTER - azimuth).add(target);
}
