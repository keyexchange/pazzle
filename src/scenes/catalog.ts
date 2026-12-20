import { FIGURES } from "./figurines.ts";

export const ROOMS = ["Courtyard", "Library", "Workshop", "Tower"] as const;
export const PLACES = ["back left", "back center", "back right", "front left", "front center", "front right"] as const;

export interface SceneNodeSpec {
  index: number;
  name: string;
  formerName: string;
  cluster: number;
}

export interface SceneDefinition {
  id: number;
  slug: string;
  title: string;
  nodes: SceneNodeSpec[];
}

// The room and position are a view of the original protocol index, never new secret fields.
function world(id: number, slug: string, title: string, oldNames: string[]): SceneDefinition {
  const nodes = oldNames.map((formerName, index) => ({
    index, name: FIGURES[index]!, formerName, cluster: Math.floor(index / 6),
  }));
  return { id, slug, title, nodes };
}

export const VERB_LABELS = [
  { id: 0, name: "Tap", key: "1", hint: "Single click or Enter" },
  { id: 1, name: "Double", key: "2", hint: "Select double, then choose once" },
  { id: 2, name: "Hold", key: "3", hint: "Press and hold or key 3" },
  { id: 3, name: "Spin right", key: "4", hint: "Right click or key 4" },
  { id: 4, name: "Spin left", key: "5", hint: "Alt+click or key 5" },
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

export const SCENE_CATALOG: readonly SceneDefinition[] = [
  world(0, "astral-orrery", "Celestial Orrery", [
        "Solstice Core", "Equinox Ring", "Meridian Star", "Zenith Spire", "Nadir Pearl", "Ecliptic Gate",
        "Luna Prime", "Crescent Arc", "Umbra Stone", "Corona Bell", "Tidal Glass", "Perigee Node",
        "Brass Sextant", "Copper Dial", "Gilded Astrolabe", "Chrono Gear", "Vernier Arm", "Compass Rose",
        "Vega Beacon", "Lyra Shard", "Orion Prism", "Draco Lantern", "Cygnus Lens", "Polaris Crown",
  ]),
  world(1, "jade-sanctuary", "Kyoto Lantern Courtyard", [
        "Pond Lotus", "Koi Ripple", "Moss Bridge", "Reed Lantern", "Moon Mirror", "Jade Step",
        "East Torii", "South Torii", "West Torii", "North Torii", "Cedar Bell", "Incense Bowl",
        "Amber Paper", "Saffron Glow", "Vermilion Lamp", "Ivory Shade", "Dusk Candle", "Hearth Wick",
        "Sakura Crown", "Blossom Drift", "Pine Bough", "Maple Leaf", "Bamboo Flute", "Wind Chime",
  ]),
  world(2, "obsidian-vault", "Clockwork Prism Vault", [
        "Quartz Anchor", "Facet One", "Obsidian Key", "Basalt Pillar", "Slate Tumbler", "Granite Seal",
        "Gyro North", "Gyro East", "Gyro South", "Gyro West", "Balance Wheel", "Escapement Pin",
        "Azure Relay", "Cobalt Beam", "Indigo Lens", "Cyan Mirror", "Sapphire Gate", "Teal Coupler",
        "Crown Jewel", "Vault Apex", "Amber Fuse", "Copper Coil", "Brass Lock", "Cipher Core",
  ]),
  world(3, "coral-atoll", "Bioluminescent Reef Trench", [
        "Pearl Shell", "Trench Stone", "Kelp Anchor", "Sponge Spire", "Sand Dollar", "Conch Horn",
        "Coral Fan", "Anemone Crown", "Sea Whip", "Staghorn Tip", "Brain Reef", "Crimson Polyp",
        "Moon Jelly", "Lantern Bell", "Drift Ribbon", "Plankton Orb", "Nautilus Coil", "Tide Glass",
        "Sunbeam Crest", "Surface Bubble", "Azure Current", "Atoll Arch", "Lagoon Star", "Pelagic Beacon",
  ]),
  world(4, "alpine-beacon", "Northern Lights Ridge", [
        "Hearth Brazier", "Ember Cairn", "Timber Torch", "Copper Kettle", "Summit Lantern", "Lodge Lamp",
        "Glacier Tooth", "Frost Pillar", "Icicle Arch", "Crystal Drift", "Rime Spire", "Snow Cornice",
        "Aurora Green", "Aurora Teal", "Aurora Violet", "Polar Arc", "Solar Curtain", "Zenith Ribbon",
        "North Cairn", "East Ridge", "South Pass", "West Summit", "Tundra Rune", "Fjord Mirror",
  ]),
  world(5, "clockwork-conservatory", "Botanical Glasshouse", [
        "Fern Pedestal", "Marble Basin", "Moss Terrarium", "Herb Urn", "Slate Planter", "Clover Ring",
        "Gold Orchid", "Amber Lily", "Velvet Iris", "Dewdrop Bud", "Sun Petal", "Nectar Cup",
        "Iron Rib East", "Iron Rib West", "Glass Louver", "Brass Finial", "Crystal Chime", "Dew Prism",
        "Canopy Crown", "Pollen Lantern", "Vine Trellis", "Seed Pod", "Solar Dome", "Botanic Star",
  ]),
];

export function getSceneById(sceneId: number): SceneDefinition {
  return SCENE_CATALOG[sceneId] ?? SCENE_CATALOG[0]!;
}
