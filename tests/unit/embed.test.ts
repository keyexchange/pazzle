// @vitest-environment happy-dom
import fs from "node:fs";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PalaceRecorder } from "../../src/core/sequenceRecorder.ts";
import { type EmbedOptions, mountPazzle } from "../../src/embed/mount.ts";
import type { PalaceEngine, PalaceEngineOptions } from "../../src/scenes/palaceEngine.ts";

const seen = vi.hoisted(() => ({
  engines: [] as Array<{ engine: PalaceEngine; options: PalaceEngineOptions; released: number }>,
}));

// happy-dom has no WebGL: run the real engine on a stub renderer and keep a handle on its callbacks.
vi.mock("../../src/scenes/palaceEngine.ts", async (importOriginal) => {
  const real = await importOriginal<typeof import("../../src/scenes/palaceEngine.ts")>();
  return {
    ...real,
    PalaceEngine: class extends real.PalaceEngine {
      constructor(options: PalaceEngineOptions) {
        const entry = { engine: null as unknown as PalaceEngine, options, released: 0 };
        super({
          ...options,
          rendererFactory: () => ({
            setSize: () => {},
            setPixelRatio: () => {},
            render: () => {},
            dispose: () => {},
            forceContextLoss: () => {
              entry.released += 1;
            },
          }),
        });
        entry.engine = this;
        seen.engines.push(entry);
      }
    },
  };
});

vi.mock("../../src/scenes/thumbnails.ts", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../../src/scenes/thumbnails.ts")>()),
  createThumbRenderer: () => ({
    domElement: { toDataURL: () => "data:image/png;base64,AAAA" },
    setSize: () => {},
    setClearColor: () => {},
    render: () => {},
    dispose: () => {},
    forceContextLoss: () => {},
  }),
}));

const wasmBytes = fs.readFileSync(path.resolve("public/wasm/pazzle_core.wasm"));
const json = (status: number, body: unknown): Response => new Response(JSON.stringify(body), { status });
const JOURNEY = [0, 1, 2, 3, 4, 5, 6];

type Handler = (body: Record<string, any>) => Response | Promise<Response>;
let routes: Record<string, Handler>;
let posts: Array<{ route: string; body: Record<string, any> }>;
let observers: Array<{ fire(): void; disconnected: boolean }>;
let host: HTMLElement;
let remove: (() => void) | null;
let signedIn: ReturnType<typeof vi.fn<EmbedOptions["onSignedIn"]>>;

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date", "setTimeout", "clearTimeout", "setInterval", "clearInterval"] });
  seen.engines.length = 0;
  posts = [];
  observers = [];
  remove = null;
  signedIn = vi.fn<EmbedOptions["onSignedIn"]>();
  routes = {
    enroll: () => json(201, { account: { id: "acc-1" }, csrfToken: "t2" }),
    challenge: () => json(200, { challengeNonce: "nonce", lockout: { isLocked: false, remainingMs: 0 } }),
    verify: () => json(200, { authenticated: true, account: { id: "acc-1" }, csrfToken: "t2" }),
  };
  vi.stubGlobal("fetch", async (input: string, init?: RequestInit) => {
    if (input === "/pazzle/wasm/pazzle_core.wasm") {
      return new Response(new Uint8Array(wasmBytes));
    }
    const route = input.replace("/pazzle/api/", "");
    if (route === "csrf") {
      return json(200, { csrfToken: "t1" });
    }
    const body = JSON.parse(String(init?.body)) as Record<string, any>;
    posts.push({ route, body });
    return routes[route]!(body);
  });
  vi.stubGlobal(
    "ResizeObserver",
    class {
      private readonly entry: { fire(): void; disconnected: boolean };
      constructor(callback: () => void) {
        this.entry = { fire: callback, disconnected: false };
        observers.push(this.entry);
      }
      observe(): void {}
      disconnect(): void {
        this.entry.disconnected = true;
      }
    },
  );
  host = document.createElement("div");
  document.body.appendChild(host);
});

afterEach(() => {
  remove?.();
  document.body.replaceChildren();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

async function mount(mode: EmbedOptions["mode"], extra: Partial<EmbedOptions> = {}): Promise<void> {
  remove = await mountPazzle(host, {
    baseUrl: "/pazzle",
    tenantId: "default-org",
    username: "guest-one",
    palaceId: 0,
    mode,
    onSignedIn: signedIn,
    ...extra,
  });
}

const all = <T extends HTMLElement>(selector: string): T[] => Array.from(host.shadowRoot!.querySelectorAll<T>(selector));
const text = (selector: string): string => all(selector)[0]!.textContent!;
const message = (): string => text(".message");
const button = (label: string): HTMLButtonElement => all<HTMLButtonElement>(".foot button").find((b) => b.textContent === label)!;
const engine = () => seen.engines.at(-1)!;

/** Pick thing, action and glow in the UI, then tap a station. */
function put(i: number, thing = i * 3): void {
  all(`[data-thing="${thing}"]`)[0]!.click();
  all(`[data-role="actions"] [data-id="${i % 6}"]`)[0]!.click();
  all(`[data-role="tints"] [data-id="${i % 4}"]`)[0]!.click();
  engine().options.callbacks!.onStationActivate!(i * 2);
}

async function settled(expected: string): Promise<void> {
  await vi.waitFor(() => expect(message()).toBe(expected));
}

async function signInAttempt(): Promise<void> {
  JOURNEY.forEach((i) => put(i));
  button("Done").click();
}

describe("mountPazzle", () => {
  it("rejects an unknown palace and a missing core before touching the host", async () => {
    await expect(mount("signin", { palaceId: 99 })).rejects.toThrow("Unknown palace id: 99.");
    vi.stubGlobal("fetch", async () => new Response("", { status: 404 }));
    await expect(mount("signin")).rejects.toThrow("Pazzle is not available.");
    expect(host.shadowRoot).toBeNull();
  });

  it("enrolls: study, show again, wrong practice, then the same journey from memory", async () => {
    await mount("enroll");
    expect(message()).toBe("Pick a thing, then a numbered spot. At least 6 times.");
    expect(button("Done").disabled).toBe(true);
    expect(button("Undo").disabled).toBe(true);
    expect(button("Show it again").hidden).toBe(true);

    JOURNEY.forEach((i) => put(i));
    put(7);
    expect(text(".clock")).toBe("8 placed");
    button("Undo").click();
    expect(text(".clock")).toBe("7 placed");
    expect(all('[data-thing="21"]')[0]!.getAttribute("aria-selected")).toBe("true");
    expect(engine().engine.isThingsHidden()).toBe(false);

    button("Done").click();
    expect(message()).toBe("Now the same from memory, in 10 seconds.");
    expect(engine().engine.isThingsHidden()).toBe(true);
    expect(button("Done").hidden).toBe(true);

    button("Show it again").click();
    expect(text(".clock")).toBe("7 placed");
    button("Done").click();

    JOURNEY.forEach((i) => put(i, i * 3 + 1));
    expect(message()).toBe("Move 1 differs: check the thing.");
    expect(text(".clock")).toBe("0 placed, 10.0 s");
    expect(posts).toHaveLength(0);

    vi.advanceTimersByTime(500);
    JOURNEY.forEach((i) => put(i));
    expect(message()).toBe("One moment.");
    put(7); // Ignored while the request runs.
    await vi.waitFor(() => expect(signedIn).toHaveBeenCalledWith({ accountId: "acc-1", durationMs: 0 }));
    expect(posts.map((p) => p.route)).toEqual(["enroll"]);
    expect(posts[0]!.body).toMatchObject({ tenantId: "default-org", username: "guest-one", sequence: { protocol: 2, sceneId: 0, useCadence: false } });
    expect(posts[0]!.body.sequence.moves.map((m: { locus: number }) => m.locus)).toEqual(JOURNEY.map((i) => i * 2));
  });

  it("asks for more variety when a journey is easy to guess, and caps its length", async () => {
    await mount("enroll");
    for (let i = 0; i < 6; i += 1) {
      put(0);
    }
    button("Done").click();
    expect(message()).toBe("Too easy to guess. Vary the spots, actions or colours, or add more.");
    for (let i = 0; i < 11; i += 1) {
      put(0);
    }
    expect(message()).toBe("A journey has at most 16 moves.");
    button("Start over").click();
    expect(text(".clock")).toBe("0 placed");
  });

  it("does not move on when the core cannot score the journey", async () => {
    await mount("enroll");
    JOURNEY.forEach((i) => put(i));
    const spy = vi.spyOn(PalaceRecorder.prototype, "evaluateCurrent").mockReturnValue(null);
    button("Done").click();
    spy.mockRestore();
    expect(message()).toBe("Too easy to guess. Vary the spots, actions or colours, or add more.");
  });

  it("signs in with the challenge nonce and the camera view of each move", async () => {
    await mount("signin");
    expect(message()).toBe("Replay your journey.");
    put(0);
    engine().engine.stepOrbitAzimuth(1);
    for (const i of JOURNEY.slice(1)) {
      put(i);
    }
    button("Done").click();
    await vi.waitFor(() => expect(signedIn).toHaveBeenCalledTimes(1));
    expect(posts.map((p) => p.route)).toEqual(["challenge", "verify"]);
    expect(posts[1]!.body.challengeNonce).toBe("nonce");
    const views = posts[1]!.body.sequence.moves.map((m: { view: number }) => m.view);
    expect(views[1]).not.toBe(views[0]);
  });

  it("stops a replay after 10 seconds", async () => {
    await mount("signin");
    JOURNEY.forEach((i) => put(i));
    vi.advanceTimersByTime(10_200);
    expect(message()).toBe("The 10 seconds ran out. Start over to try again.");
    expect(button("Done").disabled).toBe(true);
    button("Start over").click();
    expect(message()).toBe("Replay your journey.");
    expect(text(".clock")).toBe("0 placed, 10.0 s");
  });

  it("explains each failure in plain words and lets the person try again", async () => {
    await mount("signin");
    const failures: Array<[Handler, string]> = [
      [() => json(401, { error: "AUTH_FAILED", message: "x", details: { remainingMs: 0 } }), "Not right. Try again."],
      [() => json(401, { error: "AUTH_FAILED", message: "x", details: { remainingMs: 2000 } }), "Not right. Wait 2.0s, then try again."],
      [() => json(500, { error: "INTERNAL_ERROR", message: "Unexpected server error." }), "Unexpected server error."],
      [() => Promise.reject("offline"), "That did not work. Try again."],
    ];
    for (const [verify, expected] of failures) {
      routes.verify = verify;
      await signInAttempt();
      await settled(expected);
      expect(text(".clock")).toBe("0 placed, 10.0 s");
    }
    routes.challenge = () => json(200, { challengeNonce: "nonce", lockout: { isLocked: true, remainingMs: 4000 } });
    await signInAttempt();
    await settled("Too many tries. Wait 4.0s.");
    expect(signedIn).not.toHaveBeenCalled();
  });

  it("says when the account name is taken", async () => {
    routes.enroll = () => json(409, { error: "ACCOUNT_EXISTS", message: "x" });
    await mount("enroll");
    JOURNEY.forEach((i) => put(i));
    button("Done").click();
    JOURNEY.forEach((i) => put(i));
    await settled("That word is taken. Close and choose another.");
  });

  it("paints thumbnails, ignores drags and follows the canvas size", async () => {
    await mount("signin");
    expect(all("img.thing-thumb")).toHaveLength(0);
    vi.advanceTimersByTime(300);
    expect(all("img.thing-thumb")).toHaveLength(24);
    all('[data-thing="3"]')[0]!.dispatchEvent(new Event("pointerdown"));
    expect(all('[data-thing="0"]')[0]!.getAttribute("aria-selected")).toBe("true");
    const resize = vi.spyOn(engine().engine, "resize");
    observers[0]!.fire();
    expect(resize).toHaveBeenCalledTimes(1);
  });

  it("releases everything on removal, and a stale remover leaves a newer palace alone", async () => {
    await mount("signin");
    const first = remove!;
    first();
    expect(engine().released).toBe(1);
    expect(observers[0]!.disconnected).toBe(true);
    expect(host.shadowRoot!.childElementCount).toBe(0);
    expect(vi.getTimerCount()).toBe(0);

    await mount("signin", { palaceId: 1 });
    first();
    expect(seen.engines[0]!.released).toBe(1);
    expect(all("canvas")).toHaveLength(1);
  });

  it("stays silent when removed while a request is running", async () => {
    for (const outcome of [json(200, { account: { id: "acc-1" }, csrfToken: "t2" }), json(401, { error: "AUTH_FAILED", message: "x" })]) {
      let answer!: (r: Response) => void;
      const asked = new Promise<void>((resolveAsked) => {
        routes.verify = () => {
          resolveAsked();
          return new Promise<Response>((r) => {
            answer = r;
          });
        };
      });
      await mount("signin");
      await signInAttempt();
      await asked;
      remove!();
      answer(outcome);
      await new Promise((r) => setImmediate(r));
      expect(signedIn).not.toHaveBeenCalled();
      expect(host.shadowRoot!.childElementCount).toBe(0);
    }
  });
});
