import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { ModelKit, buildThing, measure } from "../../src/scenes/models.ts";
import {
  ACTION_LABELS,
  LEVEL_LABELS,
  PALACES,
  STATIONS_PER_PALACE,
  THINGS_PER_PALACE,
  TINT_LABELS,
  VIEW_LABELS,
  getPalaceById,
  stationLabel,
  thingLabel,
  thingsByKind,
  zoneOf,
} from "../../src/scenes/palaces.ts";
import type { PalaceDefinition, StationSpec } from "../../src/scenes/palaceTypes.ts";
import { deltaE, iou, silhouette } from "./palaces-silhouette.ts";

const HYPE = /\b(seamless|comprehensive|robust|leverage|elevate|delve|unlock|cutting-edge|empower|holistic)\b/i;

function decorMeshes(palace: PalaceDefinition): { kit: ModelKit; meshes: THREE.Mesh[]; group: THREE.Group } {
  const kit = new ModelKit();
  const group = palace.buildDecor(kit);
  group.updateMatrixWorld(true);
  const meshes: THREE.Mesh[] = [];
  group.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh) {
      meshes.push(m);
    }
  });
  return { kit, meshes, group };
}

function defaultCamera(palace: PalaceDefinition, width = 960, height = 600): THREE.PerspectiveCamera {
  const cam = new THREE.PerspectiveCamera(44, width / height, 0.1, 140);
  const [tx, ty, tz] = palace.view.target;
  const az = 0.9;
  const el = 0.62;
  const d = palace.view.distance;
  cam.position.set(tx + Math.cos(az) * Math.cos(el) * d, ty + Math.sin(el) * d, tz + Math.sin(az) * Math.cos(el) * d);
  cam.lookAt(tx, ty, tz);
  cam.updateMatrixWorld(true);
  return cam;
}

function project(cam: THREE.Camera, s: StationSpec, width = 960, height = 600): THREE.Vector2 {
  const p = new THREE.Vector3(s.position[0], s.position[1] + 0.25, s.position[2]).project(cam);
  return new THREE.Vector2(((p.x + 1) / 2) * width, ((1 - p.y) / 2) * height);
}

/** At least this share of the outline area must differ, in the front or the side view. */
const MIN_SILHOUETTE_DIFFERENCE = 0.12;
/** CIE76 colour difference between main colours (2.3 is just noticeable). */
const MIN_DELTA_E = 5;

describe("palace registry", () => {
  it("has ten palaces with ids 0..9 and the agreed names", () => {
    expect(PALACES.map((p) => p.id)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
    expect(PALACES.map((p) => p.title)).toEqual([
      "Family Home",
      "Kitchen",
      "Classroom",
      "Office",
      "Market Street",
      "Park Garden",
      "Train Station",
      "Harbor Beach",
      "Museum Hall",
      "Forest Campsite",
    ]);
    expect(new Set(PALACES.map((p) => p.slug)).size).toBe(10);
    expect(getPalaceById(4).title).toBe("Market Street");
    expect(getPalaceById(99).id).toBe(0);
  });

  it("labels moves the way the protocol counts them", () => {
    expect(ACTION_LABELS.map((a) => a.name)).toEqual(["Stand", "Spin", "Hop", "Topple", "Grow", "Float"]);
    expect(TINT_LABELS.map((t) => t.name)).toEqual(["Gold", "Rose", "Sea", "Leaf"]);
    expect(VIEW_LABELS).toHaveLength(8);
    expect(LEVEL_LABELS.overhead).toBe("Overhead");
    const p = getPalaceById(1);
    expect(stationLabel(p, 0)).toBe(`1. ${p.stations[0]!.name}`);
    expect(stationLabel(p, 40)).toBe("Station 41");
    expect(thingLabel(p, 2)).toBe(p.things[2]!.name);
    expect(thingLabel(p, 40)).toBe("Thing 41");
    expect(zoneOf(p, p.stations[7]!)).toBe(p.zones[1]);
    expect(zoneOf(p, { ...p.stations[0]!, zone: 9 })).toBe("");
    expect(thingsByKind(p, "character").length + thingsByKind(p, "object").length).toBe(24);
  });
});

describe.each(PALACES.map((p) => [p.id, p.title, p] as const))("palace %i %s", (_id, _title, palace) => {
  it("has 24 uniquely named stations in walking order with zones of six", () => {
    expect(palace.stations).toHaveLength(STATIONS_PER_PALACE);
    expect(palace.zones).toHaveLength(4);
    expect(new Set(palace.zones).size).toBe(4);
    expect(new Set(palace.stations.map((s) => s.name.toLowerCase())).size).toBe(24);
    palace.stations.forEach((s, i) => {
      expect(s.index).toBe(i);
      expect(s.zone).toBe(Math.floor(i / 6));
      expect(s.name.length).toBeGreaterThan(3);
      expect(s.name).not.toMatch(HYPE);
      expect(Math.abs(s.supportY - s.position[1])).toBeLessThan(0.001);
    });
    const counts = { floor: 0, table: 0, shelf: 0, overhead: 0 };
    for (const s of palace.stations) {
      counts[s.level] += 1;
    }
    expect(counts.floor).toBeGreaterThanOrEqual(5);
    expect(counts.table).toBeGreaterThanOrEqual(5);
    expect(counts.shelf).toBeGreaterThanOrEqual(4);
    expect(counts.overhead).toBeGreaterThanOrEqual(4);
    // Heights must match the level names.
    for (const s of palace.stations) {
      const y = s.position[1];
      if (s.level === "floor") expect(y).toBeLessThan(0.35);
      if (s.level === "table") expect(y).toBeGreaterThanOrEqual(0.35);
      if (s.level === "table") expect(y).toBeLessThan(1.25);
      if (s.level === "shelf") expect(y).toBeGreaterThanOrEqual(1.1);
      if (s.level === "shelf") expect(y).toBeLessThan(2.3);
      if (s.level === "overhead") expect(y).toBeGreaterThanOrEqual(2.0);
    }
  });

  it("keeps stations at least 1.0 apart in 3D and 34 px apart on screen", () => {
    const cam = defaultCamera(palace);
    const pts = palace.stations.map((s) => project(cam, s));
    let minPx = Infinity;
    let min3d = Infinity;
    for (let i = 0; i < 24; i += 1) {
      for (let j = i + 1; j < 24; j += 1) {
        const a = palace.stations[i]!.position;
        const b = palace.stations[j]!.position;
        min3d = Math.min(min3d, Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]));
        minPx = Math.min(minPx, pts[i]!.distanceTo(pts[j]!));
      }
    }
    expect(min3d).toBeGreaterThanOrEqual(1.0);
    expect(minPx).toBeGreaterThanOrEqual(34);
    for (const p of pts) {
      expect(p.x).toBeGreaterThan(20);
      expect(p.x).toBeLessThan(940);
      expect(p.y).toBeGreaterThan(20);
      expect(p.y).toBeLessThan(580);
    }
  });

  it("supports every station with modelled geometry and keeps it clear", () => {
    const { kit, meshes } = decorMeshes(palace);
    const ray = new THREE.Raycaster();
    for (const s of palace.stations) {
      const [x, y, z] = s.position;
      ray.set(new THREE.Vector3(x, y + 0.3, z), new THREE.Vector3(0, -1, 0));
      ray.far = 10;
      const down = ray.intersectObjects(meshes, false)[0];
      if (s.level === "overhead") {
        ray.set(new THREE.Vector3(x, y + 0.05, z), new THREE.Vector3(0, 1, 0));
        ray.far = 1.2;
        const up = ray.intersectObjects(meshes, false)[0];
        const restsOnSurface = down !== undefined && Math.abs(down.point.y - y) < 0.08;
        expect(restsOnSurface || up !== undefined, `${s.name} has no fixture`).toBe(true);
      } else {
        expect(down, `${s.name} has nothing below`).toBeDefined();
        expect(Math.abs(down!.point.y - y), `${s.name} surface at ${down!.point.y}`).toBeLessThan(0.08);
      }
      // Clear space where the thing stands.
      const c = new THREE.Vector3(x, y + 0.35, z);
      for (const dir of [[1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1]] as const) {
        ray.set(c, new THREE.Vector3(dir[0], dir[1], dir[2]));
        ray.far = 0.25;
        const hit = ray.intersectObjects(meshes, false)[0];
        expect(hit, `${s.name} is boxed in`).toBeUndefined();
      }
    }
    expect(meshes.length).toBeLessThanOrEqual(900);
    kit.dispose();
  });

  it("has 24 distinct things that belong there", () => {
    expect(palace.things).toHaveLength(THINGS_PER_PALACE);
    expect(new Set(palace.things.map((t) => t.name.toLowerCase())).size).toBe(24);
    const characters = palace.things.filter((t) => t.kind === "character").length;
    expect(characters).toBeGreaterThanOrEqual(5);
    expect(characters).toBeLessThanOrEqual(10);
    const kit = new ModelKit();
    const outlines = palace.things.map((t, i) => {
      expect(t.index).toBe(i);
      expect(t.name).not.toMatch(HYPE);
      const holder = buildThing(kit, t.build);
      const { size, box } = measure(holder);
      let meshCount = 0;
      holder.traverse((o) => {
        if ((o as THREE.Mesh).isMesh) meshCount += 1;
      });
      expect(meshCount, `${t.name} meshes`).toBeGreaterThanOrEqual(4);
      expect(meshCount, `${t.name} meshes`).toBeLessThanOrEqual(60);
      expect(Math.abs(box.min.y)).toBeLessThan(0.002);
      expect(size.y, `${t.name} height`).toBeGreaterThanOrEqual(0.4);
      expect(size.y, `${t.name} height`).toBeLessThanOrEqual(1.0);
      expect(Math.max(size.x, size.z), `${t.name} width`).toBeLessThanOrEqual(0.95);
      return { front: silhouette(holder, "front"), side: silhouette(holder, "side") };
    });
    for (let i = 0; i < 24; i += 1) {
      for (let j = i + 1; j < 24; j += 1) {
        const a = outlines[i]!;
        const b = outlines[j]!;
        const diff = Math.max(1 - iou(a.front, b.front), 1 - iou(a.side, b.side));
        const names = `${palace.things[i]!.name} vs ${palace.things[j]!.name}`;
        expect(diff, `${names} silhouette`).toBeGreaterThanOrEqual(MIN_SILHOUETTE_DIFFERENCE);
        expect(deltaE(palace.things[i]!.color, palace.things[j]!.color), `${names} colour`).toBeGreaterThanOrEqual(MIN_DELTA_E);
      }
    }
    expect(kit.stats().materials).toBeGreaterThan(0);
    kit.dispose();
    expect(kit.stats()).toEqual({ geometries: 0, materials: 0 });
  });

  it("has a readable theme and camera", () => {
    const t = palace.theme;
    for (const c of [t.skyTop, t.skyBottom, t.fogColor, t.ambientColor, t.groundColor, t.keyLightColor, t.rimLightColor, t.accentHex]) {
      expect(c).toMatch(/^#[0-9a-f]{6}$/i);
    }
    expect(t.fogDensity).toBeGreaterThan(0);
    expect(t.fogDensity).toBeLessThan(0.05);
    expect(palace.view.distance).toBeGreaterThanOrEqual(10);
    expect(palace.view.distance).toBeLessThanOrEqual(20);
    expect(palace.subtitle.length).toBeGreaterThan(5);
    expect(palace.title).not.toMatch(HYPE);
  });
});

describe("silhouette and colour helpers", () => {
  it("tells identical, different and empty outlines apart", () => {
    const kit = new ModelKit();
    const box = new THREE.Group();
    kit.box(box, "#ff0000", [0, 0.25, 0], [0.4, 0.5, 0.2]);
    const tall = new THREE.Group();
    kit.box(tall, "#ff0000", [0, 0.45, 0], [0.2, 0.9, 0.4]);
    const a = silhouette(box, "front");
    expect(iou(a, silhouette(box, "front"))).toBe(1);
    expect(iou(a, silhouette(tall, "front"))).toBeLessThan(0.6);
    expect(iou(new Uint8Array(4), new Uint8Array(4))).toBe(1);
    // Side view sees depth, not width.
    expect(silhouette(box, "side").reduce((n, v) => n + v, 0)).toBeLessThan(a.reduce((n, v) => n + v, 0));
    expect(deltaE("#ff0000", "#ff0000")).toBe(0);
    expect(deltaE("#000000", "#ffffff")).toBeGreaterThan(99);
    kit.dispose();
  });
});
