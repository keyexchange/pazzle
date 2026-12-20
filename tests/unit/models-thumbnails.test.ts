import * as THREE from "three";
import { describe, expect, it, vi } from "vitest";
import { PALACES } from "../../src/scenes/palaces.ts";
import { clearThumbnailCache, createThumbRenderer, renderThingThumbnails, type ThumbRenderer } from "../../src/scenes/thumbnails.ts";

function fakeRenderer(): ThumbRenderer & { renders: number; cameras: THREE.Vector3[] } {
  const r = {
    renders: 0,
    cameras: [] as THREE.Vector3[],
    setSize: vi.fn(),
    setClearColor: vi.fn(),
    render: (_scene: THREE.Scene, camera: THREE.Camera) => {
      r.renders += 1;
      r.cameras.push(camera.position.clone());
    },
    dispose: vi.fn(),
    forceContextLoss: vi.fn(),
    domElement: { toDataURL: () => `data:image/png;base64,${"A".repeat(4 + r.renders)}` },
  };
  return r;
}

describe("thing thumbnails", () => {
  it("paints one portrait per thing, frames each model and caches per palace", () => {
    clearThumbnailCache();
    const made: Array<ReturnType<typeof fakeRenderer>> = [];
    const factory = () => {
      const r = fakeRenderer();
      made.push(r);
      return r;
    };
    const urls = renderThingThumbnails(PALACES[1]!.id, 64, factory);
    expect(urls).toHaveLength(24);
    expect(new Set(urls).size).toBe(24);
    expect(urls.every((u) => u.startsWith("data:image/png;base64,"))).toBe(true);
    expect(made).toHaveLength(1);
    expect(made[0]!.renders).toBe(24);
    expect(made[0]!.setSize).toHaveBeenCalledWith(64, 64, false);
    expect(made[0]!.dispose).toHaveBeenCalledTimes(1);
    expect(made[0]!.forceContextLoss).toHaveBeenCalledTimes(1);
    // Camera distance follows model size, so not every portrait uses the same camera.
    expect(new Set(made[0]!.cameras.map((c) => c.z.toFixed(3))).size).toBeGreaterThan(1);

    expect(renderThingThumbnails(PALACES[1]!.id, 64, factory)).toBe(urls);
    expect(made).toHaveLength(1);
    clearThumbnailCache();
    renderThingThumbnails(PALACES[1]!.id, 64, factory);
    expect(made).toHaveLength(2);
  });

  it("creates a transparent, colour-managed WebGL renderer", () => {
    const seen: THREE.WebGLRendererParameters[] = [];
    class FakeRenderer {
      outputColorSpace = "";
      toneMapping = 0;
      constructor(params: THREE.WebGLRendererParameters) {
        seen.push(params);
      }
    }
    const r = createThumbRenderer(FakeRenderer as unknown as new (p: THREE.WebGLRendererParameters) => THREE.WebGLRenderer);
    expect(seen[0]).toMatchObject({ alpha: true, preserveDrawingBuffer: true, antialias: true });
    expect((r as unknown as FakeRenderer).outputColorSpace).toBe(THREE.SRGBColorSpace);
    expect((r as unknown as FakeRenderer).toneMapping).toBe(THREE.ACESFilmicToneMapping);
  });
});
