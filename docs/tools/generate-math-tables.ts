// Prints every number table in docs/mathematical-proof.md from the built WASM core.
//
// Author: Prof Ash (ash@keyexchange.org) · Pazzle 2.2.0
//
// Usage: `make math-tables` prints all tables as Markdown; `make math-tables-write` also
// refreshes the generated blocks inside docs/mathematical-proof.md (Node 24 or later runs
// this TypeScript file directly).
//
// Every value comes from public/wasm/pazzle_core.wasm through src/wasm/loader.ts:
// statesPerMove, combinatorialBits, lockoutDelayMs, maxAttemptsInSeconds and evaluateSequence.
// The only arithmetic done here is formatting, unit conversion (bits to password length,
// attempts to probability, hashes to years) and summary statistics over WASM results. The script
// cross-checks its own probability and crack-time arithmetic against the values the WASM reports
// and exits non-zero if they disagree.

import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  PazzleWasmEngine,
  type MoveTuple,
  type PalaceMove,
  type WasmEntropyEvaluation,
  type WasmLockoutPolicy,
} from "../../src/wasm/loader.ts";
import {
  STRENGTH_TARGETS,
  bitsPerMove,
  journeyStrength,
  meterEstimateBits,
  movesForTarget,
  rollRandomJourney,
} from "../../src/core/randomJourney.ts";

const here = path.dirname(fileURLToPath(import.meta.url));
const repo = path.resolve(here, "..", "..");
const wasmRel = "public/wasm/pazzle_core.wasm";
const wasmBytes = fs.readFileSync(path.join(repo, wasmRel));
const wasmSha256 = crypto.createHash("sha256").update(wasmBytes).digest("hex");
const wasm = await PazzleWasmEngine.fromBytes(wasmBytes);

// ---------------------------------------------------------------------------
// Constants that describe the model (not results)
// ---------------------------------------------------------------------------
const SECONDS_PER_DAY = 86_400;
const SECONDS_PER_YEAR = 31_557_600; // Julian year, same constant as crates/pazzle-core/src/entropy.rs
const OFFLINE_RATE = 1_000_000; // Argon2id guesses per second assumed by the core
const UNIVERSE_AGE_YEARS = 1.38e10;
const SEED = 20_261_220;
const TRIALS = 10_000;
const TENANT = "acme";
const USER = "mc.user";

const ALPHABETS = [
  { label: "ASCII-95 chars", size: 95 },
  { label: "Alnum-62 chars", size: 62 },
  { label: "Lower+digit-36 chars", size: 36 },
  { label: "PIN digits", size: 10 },
] as const;

const POLICIES: Array<{ name: string; spec: string; minBits: number; policy: WasmLockoutPolicy }> = [
  {
    name: "Enterprise Standard",
    spec: "g=3, b=2 s, r=2, cap=24 h, reset=24 h",
    minBits: 60,
    policy: { graceAttempts: 3, baseDelayMs: 2_000, multiplier: 2, maxDelayMs: 86_400_000, autoResetQuietMs: 86_400_000 },
  },
  {
    name: "High Assurance",
    spec: "g=2, b=5 s, r=3, cap=24 h, reset=48 h",
    minBits: 78,
    policy: { graceAttempts: 2, baseDelayMs: 5_000, multiplier: 3, maxDelayMs: 86_400_000, autoResetQuietMs: 172_800_000 },
  },
  {
    name: "Interactive Demo Window",
    spec: "g=2, b=2 s, r=2, cap=32 s, reset=20 s",
    minBits: 50,
    policy: { graceAttempts: 2, baseDelayMs: 2_000, multiplier: 2, maxDelayMs: 32_000, autoResetQuietMs: 20_000 },
  },
];

// ---------------------------------------------------------------------------
// Formatting helpers
// ---------------------------------------------------------------------------
const int = (n: number): string => Math.round(n).toLocaleString("en-US");
const fx = (n: number, d: number): string => n.toFixed(d);
const pct = (num: number, den: number): string => `${((100 * num) / den).toFixed(2)}%`;
function sci(n: number, d = 3): string {
  if (n === 0) return "0";
  const exp = Math.floor(Math.log10(Math.abs(n)));
  const mant = n / 10 ** exp;
  // Guard against 9.9995 rounding to 10.000.
  if (Number(mant.toFixed(d)) >= 10) return `${(mant / 10).toFixed(d)} × 10^${exp + 1}`;
  return `${mant.toFixed(d)} × 10^${exp}`;
}
function sciFromLog10(l: number, d = 2): string {
  const exp = Math.floor(l);
  let mant = 10 ** (l - exp);
  let e = exp;
  if (Number(mant.toFixed(d)) >= 10) {
    mant /= 10;
    e += 1;
  }
  return `${mant.toFixed(d)} × 10^${e}`;
}
function duration(ms: number): string {
  if (ms === 0) return "0 (grace)";
  if (ms < 60_000) return `${int(ms / 1000)} s`;
  if (ms < 3_600_000) return `${fx(ms / 60_000, 1)} min`;
  return `${fx(ms / 3_600_000, 2)} h`;
}
function table(header: string[], align: Array<"l" | "r">, rows: string[][]): string {
  const sep = align.map((a) => (a === "r" ? "---:" : "---"));
  return [header, sep, ...rows].map((r) => `| ${r.join(" | ")} |`).join("\n");
}
const log10OfBits = (bits: number): number => bits * Math.log10(2);
/** log2 of sum_k 2^bits_k without overflow. */
function log2Sum(bitsList: number[]): number {
  const max = Math.max(...bitsList);
  return max + Math.log2(bitsList.reduce((acc, b) => acc + 2 ** (b - max), 0));
}

// ---------------------------------------------------------------------------
// Seeded PRNG (mulberry32) so the Monte Carlo is reproducible
// ---------------------------------------------------------------------------
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
  };
}
const rand = mulberry32(SEED);
const ri = (n: number): number => Math.floor(rand() * n);

// ---------------------------------------------------------------------------
// WASM evaluation wrappers
// ---------------------------------------------------------------------------
function evalV1(sceneId: number, useCadence: boolean, moves: MoveTuple[]): WasmEntropyEvaluation {
  const res = wasm.evaluateSequence({ sceneId, useCadence, durationMs: 7_000, tenantId: TENANT, username: USER, moves });
  if (!res.ok) throw new Error(`WASM rejected a protocol 1 sequence (code ${res.errorCode})`);
  return res;
}
function evalV2(sceneId: number, useCadence: boolean, moves: PalaceMove[]): WasmEntropyEvaluation {
  const res = wasm.evaluateSequence({ protocol: 2, sceneId, useCadence, durationMs: 7_000, tenantId: TENANT, username: USER, moves });
  if (!res.ok) throw new Error(`WASM rejected a protocol 2 journey (code ${res.errorCode})`);
  return res;
}

// Cross-check bookkeeping: our unit conversions must match what the WASM reports.
const enterpriseAttempts100y = wasm.maxAttemptsInSeconds(POLICIES[0]!.policy, 100 * SECONDS_PER_YEAR);
let maxOfflineDiff = 0;
let maxOnlineRelDiff = 0;
function crossCheck(e: WasmEntropyEvaluation): void {
  const offline = (e.effectiveMinBits - 1) * Math.log10(2) - Math.log10(OFFLINE_RATE * SECONDS_PER_YEAR);
  maxOfflineDiff = Math.max(maxOfflineDiff, Math.abs(offline - e.offlineCrackYearsLog10));
  const online = Math.min(1, enterpriseAttempts100y / 2 ** e.effectiveMinBits);
  if (online > 0) maxOnlineRelDiff = Math.max(maxOnlineRelDiff, Math.abs(online - e.onlineBreachProb100y) / online);
}

// ---------------------------------------------------------------------------
// Section: header and states per move
// ---------------------------------------------------------------------------
const spm1 = wasm.statesPerMove(1);
const spm2 = wasm.statesPerMove(2);
const sections: Record<string, string> = {};

sections["provenance"] = [
  `- Command: \`make math-tables\` (or \`make math-tables-write\` to refresh this document)`,
  `- WASM file: \`${wasmRel}\` (${int(wasmBytes.length)} bytes), core version \`${wasm.versionString()}\``,
  `- WASM SHA-256: \`${wasmSha256}\``,
  `- Monte Carlo seed: \`${SEED}\` (mulberry32), ${int(TRIALS)} trials per cohort, tenant \`${TENANT}\`, user \`${USER}\``,
].join("\n");

sections["states"] = table(
  ["Protocol", "Fields per move", "States per move (WASM)", "Bits per move", "Scene choices", "Scene bits"],
  ["l", "l", "r", "r", "r", "r"],
  [
    ["1 (shape worlds)", "24 landmarks × 6 gestures × 8 views × 4 harmonics", int(spm1), fx(Math.log2(spm1), 6), "6", fx(Math.log2(6), 4)],
    ["2 (memory palaces)", "24 stations × 24 things × 6 actions × 8 views × 4 tints", int(spm2), fx(Math.log2(spm2), 6), "10", fx(Math.log2(10), 4)],
  ],
);

// ---------------------------------------------------------------------------
// Section: combinatorics k = 6..16, with and without rhythm, both protocols
// ---------------------------------------------------------------------------
const KS = [6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16];
let maxClosedFormDiff = 0;
function combTable(protocol: 1 | 2, rhythm: boolean): string {
  const scenes = protocol === 1 ? 6 : 10;
  const spm = protocol === 1 ? spm1 : spm2;
  const rows = KS.map((k) => {
    const bits = wasm.combinatorialBits(k, rhythm, protocol);
    const closed = Math.log2(scenes) + k * Math.log2(spm) + (rhythm ? (k - 1) * Math.log2(3) : 0);
    maxClosedFormDiff = Math.max(maxClosedFormDiff, Math.abs(bits - closed));
    return [
      String(k),
      fx(bits, 4),
      fx(log10OfBits(bits), 2),
      ...ALPHABETS.map((a) => fx(bits / Math.log2(a.size), 2)),
    ];
  });
  return table(
    ["Moves k", "Bits (WASM)", "log10 of space", ...ALPHABETS.map((a) => a.label)],
    ["r", "r", "r", "r", "r", "r", "r"],
    rows,
  );
}
sections["comb-v1"] = combTable(1, false);
sections["comb-v1-rhythm"] = combTable(1, true);
sections["comb-v2"] = combTable(2, false);
sections["comb-v2-rhythm"] = combTable(2, true);

sections["comb-compare"] = table(
  ["Moves k", "v1 bits", "v2 bits", "v2 minus v1", "v1 + rhythm", "v2 + rhythm", "v2 minus v1 (rhythm)"],
  ["r", "r", "r", "r", "r", "r", "r"],
  KS.map((k) => {
    const a = wasm.combinatorialBits(k, false, 1);
    const b = wasm.combinatorialBits(k, false, 2);
    const c = wasm.combinatorialBits(k, true, 1);
    const d = wasm.combinatorialBits(k, true, 2);
    return [String(k), fx(a, 2), fx(b, 2), `+${fx(b - a, 2)}`, fx(c, 2), fx(d, 2), `+${fx(d - c, 2)}`];
  }),
);

const unionRows = ([1, 2] as const).flatMap((p) =>
  [false, true].map((rhythm) => {
    const bits = log2Sum(KS.map((k) => wasm.combinatorialBits(k, rhythm, p)));
    return [`${p}`, rhythm ? "on" : "off", fx(bits, 4), sciFromLog10(log10OfBits(bits))];
  }),
);
sections["union"] = table(
  ["Protocol", "Rhythm", "Bits over all lengths 6..16", "Number of sequences"],
  ["l", "l", "r", "r"],
  unionRows,
);

// ---------------------------------------------------------------------------
// Section: lockout schedule and online bound
// ---------------------------------------------------------------------------
const FAILS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 12, 16, 20];
sections["lockout-schedule"] = table(
  ["Failure number", ...POLICIES.map((p) => p.name)],
  ["r", "r", "r", "r"],
  FAILS.map((f) => [String(f), ...POLICIES.map((p) => duration(wasm.lockoutDelayMs(p.policy, f)))]),
);

const ONLINE_BITS = [50, 60, 78, 100, 120];
sections["online"] = table(
  ["Policy", "Settings", "Max attempts / day", "Max attempts / year", "Max attempts / 100 years", ...ONLINE_BITS.map((b) => `P(breach, 100 y) at ${b} bits`)],
  ["l", "l", "r", "r", "r", "r", "r", "r", "r", "r"],
  POLICIES.map((p) => {
    const day = wasm.maxAttemptsInSeconds(p.policy, SECONDS_PER_DAY);
    const year = wasm.maxAttemptsInSeconds(p.policy, SECONDS_PER_YEAR);
    const century = wasm.maxAttemptsInSeconds(p.policy, 100 * SECONDS_PER_YEAR);
    return [p.name, `\`${p.spec}\``, int(day), int(year), int(century), ...ONLINE_BITS.map((b) => `\`${sci(Math.min(1, century / 2 ** b))}\``)];
  }),
);

// ---------------------------------------------------------------------------
// Section: worked examples (explain the walk-order and repeated-thing discounts)
// ---------------------------------------------------------------------------
const pm = (locus: number, item: number, action: number, view: number, tint: number, cadence = 0): PalaceMove => ({ locus, item, action, view, tint, cadence });
const examples: Array<{ name: string; moves: PalaceMove[]; rhythm: boolean }> = [
  { name: "Walk order 0-7, new thing each step, one action, view and tint", moves: [0, 1, 2, 3, 4, 5, 6, 7].map((l, i) => pm(l, i, 0, 0, 0)), rhythm: false },
  { name: "Same as above, but actions, views and tints vary", moves: [0, 1, 2, 3, 4, 5, 6, 7].map((l, i) => pm(l, i, i % 6, (i * 3) % 8, i % 4)), rhythm: false },
  { name: "Walk order 0-7 with varied fields, but only two things", moves: [0, 1, 2, 3, 4, 5, 6, 7].map((l, i) => pm(l, i % 2 === 0 ? 3 : 9, i % 6, (i * 3) % 8, i % 4)), rhythm: false },
  { name: "Stations jump between zones, new things, varied fields", moves: [3, 10, 17, 0, 13, 20, 7, 22].map((l, i) => pm(l, (i * 5 + 1) % 24, i % 6, (i * 3) % 8, i % 4)), rhythm: false },
  { name: "Every station in the first zone (0-5), new things, varied fields", moves: [0, 2, 4, 1, 3, 5, 0, 2].map((l, i) => pm(l, (i * 5 + 1) % 24, i % 6, (i * 3) % 8, i % 4)), rhythm: false },
  { name: "Zone-jumping journey above with rhythm on", moves: [3, 10, 17, 0, 13, 20, 7, 22].map((l, i) => pm(l, (i * 5 + 1) % 24, i % 6, (i * 3) % 8, i % 4, i === 0 ? 0 : i % 3)), rhythm: true },
  { name: "16 moves, no repeated station or thing, rhythm on", moves: Array.from({ length: 16 }, (_, i) => pm((i * 7 + 3) % 24, (i * 5 + 1) % 24, i % 6, (i * 3) % 8, i % 4, i === 0 ? 0 : i % 3)), rhythm: true },
];
sections["examples"] = table(
  ["Journey (8 moves unless noted)", "Ceiling bits", "Effective bits", "Tier", "Stations", "Things", "Actions", "Views", "Tints"],
  ["l", "r", "r", "l", "r", "r", "r", "r", "r"],
  examples.map((ex) => {
    const e = evalV2(0, ex.rhythm, ex.moves);
    crossCheck(e);
    return [ex.name, fx(e.combinatorialBits, 2), fx(e.effectiveMinBits, 2), e.strengthTier, String(e.uniqueNodes), String(e.uniqueItems), String(e.uniqueVerbs), String(e.uniqueSectors), String(e.uniqueHarmonics)];
  }),
);

// ---------------------------------------------------------------------------
// Section: Monte Carlo through evaluateSequence
// ---------------------------------------------------------------------------
interface Cohort {
  name: string;
  protocol: 1 | 2;
  k: number;
  rhythm: boolean;
  make: (k: number) => { sceneId: number; moves: MoveTuple[] | PalaceMove[] };
}
const cadenceFor = (i: number, rhythm: boolean): number => (rhythm && i > 0 ? ri(3) : 0);
const uniformV1 = (rhythm: boolean) => (k: number) => ({
  sceneId: ri(6),
  moves: Array.from({ length: k }, (_, i) => ({ node: ri(24), verb: ri(6), sector: ri(8), harmonic: ri(4), cadence: cadenceFor(i, rhythm) })),
});
const biasedV1 = (k: number) => {
  const cluster = ri(4) * 6;
  const sector = ri(8);
  const harmonic = ri(4);
  return {
    sceneId: ri(6),
    moves: Array.from({ length: k }, () => ({ node: cluster + ri(6), verb: rand() < 0.85 ? 0 : 1, sector, harmonic, cadence: 0 })),
  };
};
const uniformV2 = (rhythm: boolean) => (k: number) => ({
  sceneId: ri(10),
  moves: Array.from({ length: k }, (_, i) => pm(ri(24), ri(24), ri(6), ri(8), ri(4), cadenceFor(i, rhythm))),
});
/** Stations in walk order from a random start, a new thing each step, one action, view and tint. */
const walkCareless = (k: number) => {
  const start = ri(24 - k + 1);
  const action = ri(6);
  const view = ri(8);
  const tint = ri(4);
  const things = shuffled(24).slice(0, k);
  return { sceneId: ri(10), moves: Array.from({ length: k }, (_, i) => pm(start + i, things[i]!, action, view, tint)) };
};
/** Stations in walk order, but every other field random. */
const walkVaried = (k: number) => {
  const start = ri(24 - k + 1);
  return { sceneId: ri(10), moves: Array.from({ length: k }, (_, i) => pm(start + i, ri(24), ri(6), ri(8), ri(4))) };
};
/** Random stations and fields, but only two different things. */
const twoThings = (k: number) => {
  const a = ri(24);
  const b = (a + 1 + ri(23)) % 24;
  return { sceneId: ri(10), moves: Array.from({ length: k }, () => pm(ri(24), rand() < 0.5 ? a : b, ri(6), ri(8), ri(4))) };
};
/** All stations inside one zone, random other fields. */
const oneZone = (k: number) => {
  const zone = ri(4) * 6;
  return { sceneId: ri(10), moves: Array.from({ length: k }, () => pm(zone + ri(6), ri(24), ri(6), ri(8), ri(4))) };
};
function shuffled(n: number): number[] {
  const a = Array.from({ length: n }, (_, i) => i);
  for (let i = n - 1; i > 0; i -= 1) {
    const j = ri(i + 1);
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
}

const cohorts: Cohort[] = [
  { name: "v1 uniform", protocol: 1, k: 8, rhythm: false, make: uniformV1(false) },
  { name: "v1 uniform, rhythm on", protocol: 1, k: 8, rhythm: true, make: uniformV1(true) },
  { name: "v1 biased: one cluster, fixed view, 85% Tap, one harmonic", protocol: 1, k: 8, rhythm: false, make: biasedV1 },
  { name: "v2 uniform", protocol: 2, k: 6, rhythm: false, make: uniformV2(false) },
  { name: "v2 uniform", protocol: 2, k: 8, rhythm: false, make: uniformV2(false) },
  { name: "v2 uniform, rhythm on", protocol: 2, k: 8, rhythm: true, make: uniformV2(true) },
  { name: "v2 uniform", protocol: 2, k: 10, rhythm: false, make: uniformV2(false) },
  { name: "v2 uniform", protocol: 2, k: 16, rhythm: false, make: uniformV2(false) },
  { name: "v2 walk order, new things, one action, view and tint", protocol: 2, k: 8, rhythm: false, make: walkCareless },
  { name: "v2 walk order, other fields random", protocol: 2, k: 8, rhythm: false, make: walkVaried },
  { name: "v2 random stations, only two things", protocol: 2, k: 8, rhythm: false, make: twoThings },
  { name: "v2 all stations in one zone", protocol: 2, k: 8, rhythm: false, make: oneZone },
];

const mcMeans: Record<string, number> = {};
const mcRows = cohorts.map((c) => {
  const commits = new Set<string>();
  const eff: number[] = [];
  let ceilingSum = 0;
  for (let t = 0; t < TRIALS; t += 1) {
    const { sceneId, moves } = c.make(c.k);
    const e = c.protocol === 1 ? evalV1(sceneId, c.rhythm, moves as MoveTuple[]) : evalV2(sceneId, c.rhythm, moves as PalaceMove[]);
    crossCheck(e);
    commits.add(e.commitmentHex);
    eff.push(e.effectiveMinBits);
    ceilingSum += e.combinatorialBits;
  }
  eff.sort((a, b) => a - b);
  const mean = eff.reduce((a, b) => a + b, 0) / eff.length;
  mcMeans[`${c.name} k=${c.k}`] = mean;
  const pass = (min: number) => pct(eff.filter((x) => x >= min).length, eff.length);
  return [
    c.name,
    String(c.k),
    int(commits.size),
    int(TRIALS - commits.size),
    fx(ceilingSum / TRIALS, 2),
    fx(mean, 2),
    fx(eff[0]!, 2),
    fx(eff[Math.floor(0.05 * eff.length)]!, 2),
    fx(eff[Math.floor(0.5 * eff.length)]!, 2),
    pass(50),
    pass(60),
    pass(78),
  ];
});
sections["monte-carlo"] = table(
  ["Cohort", "k", "Unique commitments", "Collisions", "Mean ceiling bits", "Mean effective bits", "Min", "5th pct", "Median", ">= 50 bits", ">= 60 bits", ">= 78 bits"],
  ["l", "r", "r", "r", "r", "r", "r", "r", "r", "r", "r", "r"],
  mcRows,
);

// ---------------------------------------------------------------------------
// Section: offline Argon2id table
// ---------------------------------------------------------------------------
const v1Mean = mcMeans["v1 uniform k=8"]!;
const v2Mean = mcMeans["v2 uniform k=8"]!;
const OFFLINE_ROWS: Array<[string, number]> = [
  ["50 bits (demo floor)", 50],
  ["60 bits (Enterprise floor)", 60],
  ["78 bits (High Assurance floor)", 78],
  [`${fx(v1Mean, 2)} bits (mean uniform 8-move v1 sequence, above)`, v1Mean],
  ["100 bits", 100],
  [`${fx(v2Mean, 2)} bits (mean uniform 8-move v2 journey, above)`, v2Mean],
  ["124 bits", 124],
];
sections["offline"] = table(
  ["Effective bits H", "Expected guesses 2^(H-1)", "Expected time at 10^6 Argon2id guesses/s", "Multiple of universe age (1.38 × 10^10 y)"],
  ["l", "r", "r", "r"],
  OFFLINE_ROWS.map(([label, h]) => {
    const guessesLog10 = (h - 1) * Math.log10(2);
    const yearsLog10 = guessesLog10 - Math.log10(OFFLINE_RATE * SECONDS_PER_YEAR);
    const years = 10 ** yearsLog10;
    const yearsText = yearsLog10 < 6 ? `${int(years)} years` : `${sciFromLog10(yearsLog10)} years`;
    return [label, sciFromLog10(guessesLog10), yearsText, sciFromLog10(yearsLog10 - Math.log10(UNIVERSE_AGE_YEARS))];
  }),
);

// ---------------------------------------------------------------------------
// Section: headline online odds at the Monte Carlo means (Enterprise Standard policy)
// ---------------------------------------------------------------------------
const walkMean = mcMeans["v2 walk order, new things, one action, view and tint k=8"]!;
const HEADLINE: Array<[string, number]> = [
  ["Enterprise floor", 60],
  ["v2 walk order, new things, one action, view and tint (mean)", walkMean],
  ["v1 uniform 8 moves (mean)", v1Mean],
  ["v2 uniform 8 moves (mean)", v2Mean],
];
sections["headline"] = table(
  ["Journey", "Effective bits", "Max online attempts in 100 years", "P(breach, 100 y)", "About 1 in"],
  ["l", "r", "r", "r", "r"],
  HEADLINE.map(([label, h]) => {
    const p = Math.min(1, enterpriseAttempts100y / 2 ** h);
    return [label, fx(h, 2), int(enterpriseAttempts100y), `\`${sci(p)}\``, sci(1 / p, 2)];
  }),
);

// ---------------------------------------------------------------------------
// Cross-check results
// ---------------------------------------------------------------------------
// The core reports bits and log10 years with 4 decimals and probabilities with 7 significant digits,
// so its rounding alone can move the recomputed values by up to about 6.5e-5 (offline, absolute) and
// 3.5e-5 (online, relative). Anything above 1e-4 means the formulas disagree.
const ROUNDING_TOL = 1e-4;
const checksOk = maxClosedFormDiff < 1e-9 && maxOfflineDiff < ROUNDING_TOL && maxOnlineRelDiff < ROUNDING_TOL;
sections["checks"] = table(
  ["Check", "Largest difference", "Result"],
  ["l", "r", "l"],
  [
    ["WASM combinatorial bits vs closed form log2(S) + k·log2(M) + (k-1)·log2(3), k = 6..16", maxClosedFormDiff.toExponential(2), maxClosedFormDiff < 1e-9 ? "exact match" : "MISMATCH"],
    ["WASM offline crack time vs (H-1)·log10(2) - log10(R·year), every evaluated journey", maxOfflineDiff.toExponential(2), maxOfflineDiff < ROUNDING_TOL ? "match within output rounding (< 1e-4)" : "MISMATCH"],
    ["WASM online breach probability vs attempts(100 y) / 2^H, relative, every evaluated journey", maxOnlineRelDiff.toExponential(2), maxOnlineRelDiff < ROUNDING_TOL ? "match within output rounding (< 1e-4)" : "MISMATCH"],
  ],
);

// ---------------------------------------------------------------------------
// Section: random journey strength targets (v2.2.0)
// ---------------------------------------------------------------------------
// Uses the app's own generator (src/core/randomJourney.ts) with a seeded stream so the table is
// reproducible; the app itself draws from crypto.getRandomValues.
const RJ_DRAWS = 1000;
const rjRand = mulberry32(SEED + 1);
const rjNext = (): number => Math.floor(rjRand() * 4_294_967_296);
const rjPerMove = bitsPerMove(wasm);
sections["random-journey"] = table(
  ["Target bits", "Moves k", "True bits, place kept", "True bits, random place", "Meets target", "Meter estimate, mean", "Meter estimate, lowest"],
  ["r", "r", "r", "r", "l", "r", "r"],
  STRENGTH_TARGETS.map((target) => {
    const k = movesForTarget(target, rjPerMove);
    let sum = 0;
    let low = Number.POSITIVE_INFINITY;
    let kept = 0;
    let random = 0;
    for (let i = 0; i < RJ_DRAWS; i += 1) {
      const j = rollRandomJourney({ targetBits: target, perMoveBits: rjPerMove, placeMode: "random", currentPalaceId: 0, next: rjNext });
      const est = meterEstimateBits(wasm, j, TENANT, USER);
      sum += est;
      low = Math.min(low, est);
      const s = journeyStrength(wasm, j);
      random = s.trueBits;
      kept = s.movesBits;
    }
    return [String(target), String(k), fx(kept, 2), fx(random, 2), kept >= target ? "yes" : "no (16-move cap)", fx(sum / RJ_DRAWS, 2), fx(low, 2)];
  }),
);

// ---------------------------------------------------------------------------
// Output
// ---------------------------------------------------------------------------
const ORDER = [
  "provenance",
  "states",
  "comb-v1",
  "comb-v1-rhythm",
  "comb-v2",
  "comb-v2-rhythm",
  "comb-compare",
  "union",
  "examples",
  "monte-carlo",
  "lockout-schedule",
  "online",
  "headline",
  "offline",
  "checks",
  "random-journey",
];
for (const name of ORDER) {
  process.stdout.write(`<!-- gen:${name} -->\n${sections[name]}\n\n`);
}

if (process.argv.includes("--write-doc")) {
  const docPath = path.join(repo, "docs", "mathematical-proof.md");
  let doc = fs.readFileSync(docPath, "utf8");
  for (const name of ORDER) {
    const re = new RegExp(`(<!-- gen:${name}:start -->\\n)[\\s\\S]*?(<!-- gen:${name}:end -->)`);
    if (!re.test(doc)) throw new Error(`Marker gen:${name} missing in docs/mathematical-proof.md`);
    doc = doc.replace(re, (_m, a: string, b: string) => `${a}${sections[name]}\n${b}`);
  }
  fs.writeFileSync(docPath, doc);
  process.stderr.write(`updated ${path.relative(repo, docPath)}\n`);
}

if (!checksOk) {
  process.stderr.write("cross-check failed: see the checks table\n");
  process.exit(1);
}
