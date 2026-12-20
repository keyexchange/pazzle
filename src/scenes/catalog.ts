import { onRing, swing } from "./geom.ts";

export interface SceneNodeSpec {
  index: number;
  name: string;
  cluster: number;
  position: [number, number, number];
  shape: "octahedron" | "icosahedron" | "dodecahedron" | "torus" | "cylinder" | "cone";
  color: string;
  accent: string;
}

export interface SceneDefinition {
  id: number;
  slug: string;
  title: string;
  subtitle: string;
  themeKind: "orrery" | "sanctuary" | "vault" | "reef" | "ridge" | "conservatory";
  skyTop: string;
  skyBottom: string;
  fogColor: string;
  ambientColor: string;
  keyLightColor: string;
  rimLightColor: string;
  groundColor: string;
  accentHex: string;
  nodes: SceneNodeSpec[];
}

export const VERB_LABELS = [
  { id: 0, name: "Tap", key: "1", hint: "Single click or Enter" },
  { id: 1, name: "Double-Tap", key: "2", hint: "Double click or key 2" },
  { id: 2, name: "Hold", key: "3", hint: "Press and hold or key 3" },
  { id: 3, name: "Orbit-CW", key: "4", hint: "Right click or key 4" },
  { id: 4, name: "Orbit-CCW", key: "5", hint: "Alt+click or key 5" },
  { id: 5, name: "Chord", key: "6", hint: "Shift+click or key 6" },
] as const;

export const HARMONIC_LABELS = [
  { id: 0, name: "Pure", key: "Z", color: "#38bdf8" },
  { id: 1, name: "Echo", key: "X", color: "#a78bfa" },
  { id: 2, name: "Prism", key: "C", color: "#f59e0b" },
  { id: 3, name: "Nova", key: "V", color: "#34d399" },
] as const;

export const SECTOR_LABELS = [
  "North · Low",
  "East · Low",
  "South · Low",
  "West · Low",
  "North · High",
  "East · High",
  "South · High",
  "West · High",
] as const;

export const CADENCE_LABELS = ["Brisk (<0.6s)", "Steady (0.6-1.4s)", "Measured (>=1.4s)"] as const;

function buildClusterNodes(
  names: readonly string[],
  palette: readonly [string, string, string, string],
  accents: readonly [string, string, string, string],
  shapes: readonly SceneNodeSpec["shape"][],
  radii: readonly [number, number, number, number],
  heights: readonly [number, number, number, number],
): SceneNodeSpec[] {
  const nodes: SceneNodeSpec[] = [];
  for (let i = 0; i < 24; i += 1) {
    const cluster = Math.floor(i / 6);
    const localIdx = i % 6;
    const angle = (localIdx / 6) * Math.PI * 2 + cluster * (Math.PI / 6);
    const r = radii[cluster]!;
    const y = heights[cluster]! + swing(localIdx * 1.3 + cluster) * 0.45;
    const [px, , pz] = onRing(r, angle, 0, 0, 0);
    nodes.push({
      index: i,
      name: names[i]!,
      cluster,
      position: [
        Number(px.toFixed(3)),
        Number(y.toFixed(3)),
        Number(pz.toFixed(3)),
      ],
      shape: shapes[cluster % shapes.length]!,
      color: palette[cluster]!,
      accent: accents[cluster]!,
    });
  }
  return nodes;
}

export const SCENE_CATALOG: readonly SceneDefinition[] = [
  {
    id: 0,
    slug: "astral-orrery",
    title: "Celestial Orrery",
    subtitle: "Brass astrolabe rings, lunar prisms, and twilight star beacons",
    themeKind: "orrery",
    skyTop: "#0a1128",
    skyBottom: "#1d2d50",
    fogColor: "#13203d",
    ambientColor: "#8da9c4",
    keyLightColor: "#ffd166",
    rimLightColor: "#60a5fa",
    groundColor: "#16213e",
    accentHex: "#f59e0b",
    nodes: buildClusterNodes(
      [
        "Solstice Core", "Equinox Ring", "Meridian Star", "Zenith Spire", "Nadir Pearl", "Ecliptic Gate",
        "Luna Prime", "Crescent Arc", "Umbra Stone", "Corona Bell", "Tidal Glass", "Perigee Node",
        "Brass Sextant", "Copper Dial", "Gilded Astrolabe", "Chrono Gear", "Vernier Arm", "Compass Rose",
        "Vega Beacon", "Lyra Shard", "Orion Prism", "Draco Lantern", "Cygnus Lens", "Polaris Crown",
      ],
      ["#f59e0b", "#60a5fa", "#fbbf24", "#c084fc"],
      ["#fef3c7", "#dbeafe", "#fde68a", "#f3e8ff"],
      ["icosahedron", "octahedron", "torus", "dodecahedron"],
      [2.6, 4.4, 6.2, 4.9],
      [1.1, 2.5, 0.9, 4.0],
    ),
  },
  {
    id: 1,
    slug: "jade-sanctuary",
    title: "Kyoto Lantern Courtyard",
    subtitle: "Moonlit koi pond, basalt stepping stones, and paper lanterns",
    themeKind: "sanctuary",
    skyTop: "#0f172a",
    skyBottom: "#1e3a3a",
    fogColor: "#152a2e",
    ambientColor: "#94a3b8",
    keyLightColor: "#fbbf24",
    rimLightColor: "#f472b6",
    groundColor: "#0f2426",
    accentHex: "#f59e0b",
    nodes: buildClusterNodes(
      [
        "Pond Lotus", "Koi Ripple", "Moss Bridge", "Reed Lantern", "Moon Mirror", "Jade Step",
        "East Torii", "South Torii", "West Torii", "North Torii", "Cedar Bell", "Incense Bowl",
        "Amber Paper", "Saffron Glow", "Vermilion Lamp", "Ivory Shade", "Dusk Candle", "Hearth Wick",
        "Sakura Crown", "Blossom Drift", "Pine Bough", "Maple Leaf", "Bamboo Flute", "Wind Chime",
      ],
      ["#2dd4bf", "#f97316", "#fbbf24", "#f472b6"],
      ["#ccfbf1", "#ffedd5", "#fef3c7", "#fce7f3"],
      ["cylinder", "dodecahedron", "octahedron", "icosahedron"],
      [2.5, 4.5, 6.1, 4.6],
      [0.7, 2.0, 1.3, 3.8],
    ),
  },
  {
    id: 2,
    slug: "obsidian-vault",
    title: "Clockwork Prism Vault",
    subtitle: "Suspended crystal monoliths, brass gyroscopes, and relay prisms",
    themeKind: "vault",
    skyTop: "#11131a",
    skyBottom: "#252a38",
    fogColor: "#1a1f2b",
    ambientColor: "#9ca3af",
    keyLightColor: "#38bdf8",
    rimLightColor: "#f59e0b",
    groundColor: "#171a24",
    accentHex: "#38bdf8",
    nodes: buildClusterNodes(
      [
        "Quartz Anchor", "Facet One", "Obsidian Key", "Basalt Pillar", "Slate Tumbler", "Granite Seal",
        "Gyro North", "Gyro East", "Gyro South", "Gyro West", "Balance Wheel", "Escapement Pin",
        "Azure Relay", "Cobalt Beam", "Indigo Lens", "Cyan Mirror", "Sapphire Gate", "Teal Coupler",
        "Crown Jewel", "Vault Apex", "Amber Fuse", "Copper Coil", "Brass Lock", "Cipher Core",
      ],
      ["#38bdf8", "#eab308", "#818cf8", "#fb923c"],
      ["#e0f2fe", "#fef9c3", "#e0e7ff", "#ffedd5"],
      ["octahedron", "torus", "dodecahedron", "cone"],
      [2.4, 4.3, 6.0, 4.8],
      [1.2, 2.6, 1.0, 4.1],
    ),
  },
  {
    id: 3,
    slug: "coral-atoll",
    title: "Bioluminescent Reef Trench",
    subtitle: "Pelagic light shafts, glowing coral spires, and drifting pearls",
    themeKind: "reef",
    skyTop: "#041c2c",
    skyBottom: "#0a4158",
    fogColor: "#062c3e",
    ambientColor: "#67e8f9",
    keyLightColor: "#22d3ee",
    rimLightColor: "#fb7185",
    groundColor: "#052230",
    accentHex: "#06b6d4",
    nodes: buildClusterNodes(
      [
        "Pearl Shell", "Trench Stone", "Kelp Anchor", "Sponge Spire", "Sand Dollar", "Conch Horn",
        "Coral Fan", "Anemone Crown", "Sea Whip", "Staghorn Tip", "Brain Reef", "Crimson Polyp",
        "Moon Jelly", "Lantern Bell", "Drift Ribbon", "Plankton Orb", "Nautilus Coil", "Tide Glass",
        "Sunbeam Crest", "Surface Bubble", "Azure Current", "Atoll Arch", "Lagoon Star", "Pelagic Beacon",
      ],
      ["#06b6d4", "#fb7185", "#a78bfa", "#34d399"],
      ["#cffafe", "#ffe4e6", "#ede9fe", "#d1fae5"],
      ["icosahedron", "cone", "dodecahedron", "torus"],
      [2.7, 4.5, 6.2, 4.7],
      [0.8, 2.2, 1.4, 3.9],
    ),
  },
  {
    id: 4,
    slug: "alpine-beacon",
    title: "Northern Lights Ridge",
    subtitle: "Glacial peaks, aurora ribbons, carved cairns, and hearth embers",
    themeKind: "ridge",
    skyTop: "#071426",
    skyBottom: "#133b4d",
    fogColor: "#0c2438",
    ambientColor: "#bae6fd",
    keyLightColor: "#34d399",
    rimLightColor: "#fb923c",
    groundColor: "#14293d",
    accentHex: "#10b981",
    nodes: buildClusterNodes(
      [
        "Hearth Brazier", "Ember Cairn", "Timber Torch", "Copper Kettle", "Summit Lantern", "Lodge Lamp",
        "Glacier Tooth", "Frost Pillar", "Icicle Arch", "Crystal Drift", "Rime Spire", "Snow Cornice",
        "Aurora Green", "Aurora Teal", "Aurora Violet", "Polar Arc", "Solar Curtain", "Zenith Ribbon",
        "North Cairn", "East Ridge", "South Pass", "West Summit", "Tundra Rune", "Fjord Mirror",
      ],
      ["#fb923c", "#7dd3fc", "#34d399", "#a78bfa"],
      ["#ffedd5", "#e0f2fe", "#d1fae5", "#ede9fe"],
      ["cone", "octahedron", "icosahedron", "dodecahedron"],
      [2.5, 4.6, 6.1, 4.8],
      [0.9, 2.3, 1.2, 4.1],
    ),
  },
  {
    id: 5,
    slug: "clockwork-conservatory",
    title: "Botanical Glasshouse",
    subtitle: "Victorian ironwork dome, luminous orchids, and crystal chimes",
    themeKind: "conservatory",
    skyTop: "#13221c",
    skyBottom: "#26463a",
    fogColor: "#1b3329",
    ambientColor: "#a7f3d0",
    keyLightColor: "#fde047",
    rimLightColor: "#4ade80",
    groundColor: "#172b22",
    accentHex: "#22c55e",
    nodes: buildClusterNodes(
      [
        "Fern Pedestal", "Marble Basin", "Moss Terrarium", "Herb Urn", "Slate Planter", "Clover Ring",
        "Gold Orchid", "Amber Lily", "Velvet Iris", "Dewdrop Bud", "Sun Petal", "Nectar Cup",
        "Iron Rib East", "Iron Rib West", "Glass Louver", "Brass Finial", "Crystal Chime", "Dew Prism",
        "Canopy Crown", "Pollen Lantern", "Vine Trellis", "Seed Pod", "Solar Dome", "Botanic Star",
      ],
      ["#4ade80", "#facc15", "#f472b6", "#38bdf8"],
      ["#dcfce7", "#fef9c3", "#fce7f3", "#e0f2fe"],
      ["cylinder", "icosahedron", "torus", "dodecahedron"],
      [2.6, 4.4, 6.0, 4.7],
      [0.8, 2.1, 1.3, 3.9],
    ),
  },
];

export function getSceneById(sceneId: number): SceneDefinition {
  return SCENE_CATALOG[sceneId] ?? SCENE_CATALOG[0]!;
}
