// Author: Prof Ash (ash@keyexchange.org)
import * as THREE from "three";
import type { ModelKit } from "../models.ts";

/** Builds the 3D miniature Train Station (ticket hall, platforms, express train, footbridge, canopy). */
export function buildStationDecor(kit: ModelKit): THREE.Group {
  const root = new THREE.Group();

  // Palette
  const STONE_FLOOR = "#d7cbb8";
  const STONE_TRIM = "#efe7d8";
  const CREAM_WALL = "#eadcc4";
  const TERRACOTTA = "#b95c42";
  const SLATE_ROOF = "#455568";
  const IRON_GREEN = "#2d5a4c";
  const DARK_IRON = "#2e353d";
  const OAK = "#8d5d38";
  const DARK_WOOD = "#5c3b23";
  const BRASS = "#d4a63c";
  const YELLOW_LINE = "#ecc03a";
  const BALLAST = "#756e67";
  const RAIL_STEEL = "#adb5bd";
  const TRAIN_GREEN = "#265c42";
  const TRAIN_CREAM = "#f0e5c9";
  const TRAIN_RED = "#b8322a";
  const GLASS_WARM = "#ffe9b5";
  const GLASS_COOL = "#bfe0f0";
  const GRASS = "#739857";
  const LOCKER_BLUE = "#3f6a8c";

  // ------------------------------------------------------------------ Ground & Surroundings
  // Wide meadow ground plane running out into the horizon fog
  kit.plane(root, "#7b9c5c", [0, -0.01, 0], 140, 140, { mat: { rough: 0.95 } });
  // Gravel station yard apron around the concourse & platforms
  kit.box(root, "#9e9486", [0, 0.005, -0.2], [14.6, 0.01, 10.6], { mat: { rough: 0.92 } });
  // Low stone perimeter curb framing the station yard
  kit.box(root, STONE_TRIM, [0, 0.09, 4.72], [12.6, 0.18, 0.2], { mat: { rough: 0.8 } });
  kit.box(root, STONE_TRIM, [-6.35, 0.09, 3.3], [0.2, 0.18, 2.9], { mat: { rough: 0.8 } });
  kit.box(root, STONE_TRIM, [6.35, 0.09, 3.3], [0.2, 0.18, 2.9], { mat: { rough: 0.8 } });

  // Stylized poplar/cypress trees in background context
  for (const [tx, tz, h] of [
    [-7.6, -5.8, 2.9],
    [-6.8, -6.5, 2.3],
    [7.2, -5.8, 2.8],
    [7.9, -4.8, 2.2],
    [-7.6, 4.6, 2.5],
    [8.2, 4.2, 2.4],
  ] as const) {
    kit.cyl(root, DARK_WOOD, [tx, 0.5, tz], 0.12, 0.16, 1.0, { seg: 10 });
    kit.cone(root, "#4f7a44", [tx, 0.9 + h * 0.45, tz], 0.58, h, { seg: 12 });
    kit.cone(root, "#628e52", [tx, 1.3 + h * 0.48, tz], 0.44, h * 0.72, { seg: 12 });
  }

  // ------------------------------------------------------------------ Concourse & Platforms
  // Ticket hall concourse floor (z = -4.6 to -1.6)
  kit.box(root, STONE_FLOOR, [0, 0.01, -3.1], [12.4, 0.02, 3.0], { mat: { rough: 0.85 } });
  // Subtle checkerboard paving tiles in concourse
  for (let i = -5; i <= 5; i += 2) {
    kit.plane(root, STONE_TRIM, [i, 0.022, -2.5], 0.9, 0.9);
    kit.plane(root, STONE_TRIM, [i + 1, 0.022, -3.5], 0.9, 0.9);
  }
  // Entrance mat for Station 0 (Ticket hall mat)
  kit.rbox(root, "#6e3c2c", [-5.6, 0.01, -2.35], [1.1, 0.02, 0.8], 0.008);

  // Platform 1 (north of tracks: z = -1.8 to 0.0, y = 0.22)
  kit.box(root, STONE_FLOOR, [0, 0.11, -0.9], [12.2, 0.22, 1.8], { mat: { rough: 0.82 } });
  kit.box(root, STONE_TRIM, [0, 0.215, -0.06], [12.2, 0.02, 0.16], { mat: { rough: 0.7 } });
  kit.box(root, YELLOW_LINE, [0, 0.222, -0.22], [12.0, 0.008, 0.09], { shadow: false });
  // Platform 1 east apron extending toward ticket hall (for Station 6)
  kit.box(root, STONE_FLOOR, [4.6, 0.11, -2.5], [2.6, 0.22, 1.6], { mat: { rough: 0.82 } });

  // Platform 2 (south of tracks: z = 1.95 to 4.55, y = 0.22)
  kit.box(root, STONE_FLOOR, [0, 0.11, 3.25], [12.2, 0.22, 2.6], { mat: { rough: 0.82 } });
  kit.box(root, STONE_TRIM, [0, 0.215, 2.02], [12.2, 0.02, 0.16], { mat: { rough: 0.7 } });
  kit.box(root, YELLOW_LINE, [0, 0.222, 2.18], [12.0, 0.008, 0.09], { shadow: false });

  // ------------------------------------------------------------------ Track Bed & Rails
  // Extend ballast & rails east toward the horizon for natural continuity
  kit.box(root, BALLAST, [4.5, 0.04, 0.97], [23.8, 0.08, 1.95], { mat: { rough: 0.95 } });
  // Wooden sleepers
  for (let x = -6.8; x <= 14.5; x += 0.54) {
    kit.box(root, DARK_WOOD, [x, 0.09, 0.97], [0.14, 0.04, 1.35], { mat: { rough: 0.9 }, shadow: false });
  }
  // Steel rails
  for (const rz of [0.55, 1.39]) {
    kit.box(root, RAIL_STEEL, [4.5, 0.13, rz], [23.8, 0.05, 0.055], { mat: { rough: 0.3, metal: 0.75 } });
  }

  // Trackside buffer stop at west end (Station 17 at [-5.75, 0.22, 0.95])
  kit.box(root, STONE_FLOOR, [-5.75, 0.11, 0.95], [1.1, 0.22, 1.3], { mat: { rough: 0.85 } });
  kit.box(root, TRAIN_RED, [-6.4, 0.52, 0.95], [0.16, 0.28, 1.28], { mat: { rough: 0.5 } });
  for (const bz of [0.58, 1.32]) {
    kit.cyl(root, DARK_IRON, [-6.25, 0.52, bz], 0.11, 0.11, 0.14, { rot: [0, 0, Math.PI / 2], seg: 12 });
    kit.box(root, DARK_IRON, [-6.6, 0.3, bz], [0.55, 0.08, 0.08], { rot: [0, 0, 0.6] });
  }

  // ------------------------------------------------------------------ Zone 0: Ticket Hall Building (Back Hall)
  // Full solid station building volume behind the concourse so it looks complete from turn=2 too
  kit.box(root, CREAM_WALL, [0, 1.55, -5.35], [12.4, 3.1, 1.74], { mat: { rough: 0.78 } });
  kit.box(root, TERRACOTTA, [0, 0.32, -4.46], [12.4, 0.64, 0.08], { mat: { rough: 0.75 } });
  kit.box(root, TERRACOTTA, [0, 0.32, -6.24], [12.4, 0.64, 0.08], { mat: { rough: 0.75 } });
  kit.box(root, STONE_TRIM, [0, 3.12, -5.35], [12.68, 0.16, 1.96], { mat: { rough: 0.7 } });
  // Pitched dual-slope slate roof with ridge cap
  kit.box(root, SLATE_ROOF, [0, 3.56, -4.9], [12.8, 0.16, 1.35], { rot: [0.46, 0, 0], mat: { rough: 0.65 } });
  kit.box(root, SLATE_ROOF, [0, 3.56, -5.8], [12.8, 0.16, 1.35], { rot: [-0.46, 0, 0], mat: { rough: 0.65 } });
  kit.box(root, TERRACOTTA, [0, 3.88, -5.35], [12.85, 0.12, 0.18], { mat: { rough: 0.6 } });

  // Arched glowing station windows along the rear wall
  for (const wx of [-4.4, -2.4, 0.5, 3.8]) {
    kit.box(root, DARK_WOOD, [wx, 1.85, -4.46], [1.1, 1.3, 0.08]);
    kit.box(root, GLASS_WARM, [wx, 1.85, -4.44], [0.94, 1.14, 0.04], {
      mat: { emissive: "#ffd580", emissiveIntensity: 0.45, rough: 0.25 },
      shadow: false,
    });
    kit.box(root, DARK_WOOD, [wx, 1.85, -4.41], [0.05, 1.14, 0.04], { shadow: false });
    kit.box(root, DARK_WOOD, [wx, 1.85, -4.41], [0.94, 0.05, 0.04], { shadow: false });
  }

  // Grand Station Clock Tower / Dormer (Station 3 at [-1.2, 2.85, -3.7])
  kit.box(root, CREAM_WALL, [-1.2, 2.25, -4.35], [1.7, 2.8, 0.55], { mat: { rough: 0.75 } });
  kit.box(root, TERRACOTTA, [-1.2, 3.68, -4.35], [1.85, 0.14, 0.65]);
  // Clock face
  kit.cyl(root, BRASS, [-1.2, 3.65, -4.02], 0.48, 0.48, 0.08, { rot: [Math.PI / 2, 0, 0], seg: 24, mat: { metal: 0.6, rough: 0.3 } });
  kit.cyl(root, "#fffdf5", [-1.2, 3.65, -3.99], 0.41, 0.41, 0.04, {
    rot: [Math.PI / 2, 0, 0],
    seg: 24,
    mat: { emissive: "#fff3cc", emissiveIntensity: 0.3 },
    shadow: false,
  });
  kit.box(root, DARK_IRON, [-1.2, 3.74, -3.96], [0.04, 0.24, 0.02], { shadow: false });
  kit.box(root, DARK_IRON, [-1.09, 3.65, -3.96], [0.22, 0.035, 0.02], { shadow: false });
  // Stone balcony ledge in front of clock dormer supporting Station 3 (y = 2.85, z = -3.7)
  kit.rbox(root, STONE_TRIM, [-1.2, 2.79, -3.78], [1.45, 0.12, 0.75], 0.02);
  for (const sx of [-1.75, -0.65]) {
    kit.box(root, STONE_TRIM, [sx, 2.55, -3.95], [0.14, 0.38, 0.35]);
  }

  // Newsstand on west side of Ticket Hall (Station 1 at [-5.1, 1.42, -3.2])
  kit.rbox(root, OAK, [-5.1, 0.45, -3.35], [1.25, 0.9, 0.72], 0.03);
  kit.rbox(root, DARK_WOOD, [-5.1, 1.38, -3.28], [1.28, 0.08, 0.78], 0.02);
  for (const sx of [-5.66, -4.54]) {
    kit.box(root, DARK_WOOD, [sx, 1.14, -3.56], [0.08, 0.52, 0.08]);
  }
  // Colorful magazines on lower rack
  for (const [mx, mc] of [
    [-5.42, "#d94a38"],
    [-5.1, "#3b82c4"],
    [-4.78, "#e6b83a"],
  ] as const) {
    kit.box(root, mc, [mx, 0.98, -3.05], [0.24, 0.28, 0.05], { rot: [-0.25, 0, 0] });
  }

  // Ticket Booth (Station 2 at [-3.2, 0.92, -3.2])
  kit.rbox(root, OAK, [-3.2, 0.44, -3.55], [1.65, 0.88, 0.95], 0.03);
  kit.rbox(root, STONE_TRIM, [-3.2, 0.89, -3.38], [1.78, 0.06, 1.1], 0.02);
  // Rear upper booth frame with brass grille (kept behind z = -3.7 so Station 2 at z = -3.2 is clear)
  kit.box(root, DARK_WOOD, [-3.2, 1.48, -3.95], [1.65, 1.15, 0.16]);
  kit.box(root, GLASS_WARM, [-3.2, 1.45, -3.86], [1.1, 0.72, 0.04], {
    mat: { emissive: "#ffe3a3", emissiveIntensity: 0.35 },
    shadow: false,
  });
  for (let gx = -3.6; gx <= -2.8; gx += 0.2) {
    kit.cyl(root, BRASS, [gx, 1.45, -3.82], 0.015, 0.015, 0.72, { seg: 8, mat: { metal: 0.7, rough: 0.3 }, shadow: false });
  }
  kit.box(root, TERRACOTTA, [-3.2, 2.12, -3.95], [1.8, 0.14, 0.32]);

  // Vintage Parcel Weighing Table (Station 4 at [0.6, 0.72, -3.3])
  kit.rbox(root, DARK_WOOD, [0.6, 0.68, -3.3], [1.15, 0.08, 0.82], 0.02);
  for (const sx of [-0.46, 0.46]) {
    for (const sz of [-0.32, 0.32]) {
      kit.cyl(root, DARK_IRON, [0.6 + sx, 0.34, -3.3 + sz], 0.035, 0.04, 0.66, { seg: 10 });
    }
  }
  kit.box(root, BRASS, [0.6, 0.22, -3.3], [0.85, 0.05, 0.5], { mat: { metal: 0.6, rough: 0.35 } });

  // Split-Flap Departure Board (Station 5 at [2.6, 2.55, -3.5])
  for (const sx of [1.75, 3.45]) {
    kit.cyl(root, DARK_IRON, [sx, 1.25, -3.55], 0.06, 0.07, 2.5, { seg: 10 });
  }
  kit.rbox(root, "#1f242c", [2.6, 1.88, -3.55], [1.95, 1.15, 0.34], 0.03);
  // Top flat cornice supporting Station 5 at y = 2.55
  kit.rbox(root, BRASS, [2.6, 2.51, -3.52], [2.05, 0.08, 0.56], 0.02, { mat: { metal: 0.55, rough: 0.35 } });
  // Illuminated departure rows
  for (let r = 0; r < 4; r += 1) {
    const ry = 2.22 - r * 0.22;
    kit.box(root, "#f5d76e", [2.15, ry, -3.37], [0.62, 0.09, 0.02], {
      mat: { emissive: "#f5d76e", emissiveIntensity: 0.5 },
      shadow: false,
    });
    kit.box(root, "#f4f6f8", [3.02, ry, -3.37], [0.68, 0.09, 0.02], {
      mat: { emissive: "#ffffff", emissiveIntensity: 0.35 },
      shadow: false,
    });
  }

  // ------------------------------------------------------------------ Zone 1: Platform One Canopy & Fixtures
  // Wrought-iron canopy columns along Platform 1 (z = -1.55)
  for (const cx of [-1.4, 1.1, 3.5, 5.6]) {
    kit.cyl(root, IRON_GREEN, [cx, 1.44, -1.55], 0.065, 0.085, 2.44, { seg: 12, mat: { metal: 0.35, rough: 0.45 } });
    kit.cyl(root, DARK_IRON, [cx, 0.3, -1.55], 0.13, 0.15, 0.16, { seg: 12 });
    // Decorative brackets
    kit.box(root, IRON_GREEN, [cx, 2.42, -1.2], [0.06, 0.08, 0.65], { rot: [0.45, 0, 0] });
  }
  // Canopy main girder beam (supports Station 8 at [3.5, 2.68, -1.5])
  kit.box(root, IRON_GREEN, [2.1, 2.62, -1.5], [7.6, 0.12, 0.55], { mat: { metal: 0.35, rough: 0.45 } });
  // Translucent glazed canopy skylight wings (behind beam so Station 8 stays clear)
  kit.box(root, GLASS_COOL, [2.1, 2.86, -2.02], [7.4, 0.05, 0.72], {
    rot: [0.22, 0, 0],
    mat: { opacity: 0.42, rough: 0.2 },
    shadow: false,
  });
  kit.box(root, IRON_GREEN, [2.1, 2.94, -2.35], [7.6, 0.08, 0.12]);

  // Coffee Cart on Platform 1 East (Station 7 at [5.4, 0.88, -0.7])
  kit.rbox(root, "#a83c32", [5.4, 0.53, -0.7], [1.05, 0.62, 0.78], 0.03);
  kit.rbox(root, STONE_TRIM, [5.4, 0.86, -0.7], [1.14, 0.04, 0.86], 0.015);
  for (const wx of [5.02, 5.78]) {
    kit.cyl(root, DARK_IRON, [wx, 0.34, -0.28], 0.14, 0.14, 0.05, { rot: [Math.PI / 2, 0, 0], seg: 14 });
    kit.cyl(root, DARK_IRON, [wx, 0.34, -1.12], 0.14, 0.14, 0.05, { rot: [Math.PI / 2, 0, 0], seg: 14 });
  }

  // Platform 1 Wooden Bench (Station 9 at [1.8, 0.68, -1.4])
  kit.rbox(root, OAK, [1.8, 0.65, -1.4], [1.5, 0.06, 0.56], 0.02);
  kit.rbox(root, OAK, [1.8, 0.96, -1.68], [1.5, 0.36, 0.06], 0.02, { rot: [-0.15, 0, 0] });
  for (const bx of [1.18, 2.42]) {
    kit.box(root, DARK_IRON, [bx, 0.44, -1.4], [0.06, 0.42, 0.48]);
  }

  // Vintage Brass Luggage Trolley (Station 10 at [0.2, 0.56, -0.6])
  kit.rbox(root, DARK_WOOD, [0.2, 0.52, -0.6], [1.15, 0.08, 0.72], 0.02);
  kit.box(root, BRASS, [-0.36, 0.88, -0.6], [0.05, 0.72, 0.66], { mat: { metal: 0.7, rough: 0.3 } });
  for (const sx of [-0.42, 0.42]) {
    for (const sz of [-0.28, 0.28]) {
      kit.cyl(root, DARK_IRON, [0.2 + sx, 0.34, -0.6 + sz], 0.12, 0.12, 0.05, { rot: [Math.PI / 2, 0, 0], seg: 12 });
    }
  }

  // ------------------------------------------------------------------ Express Steam Train (on track z = 0.97)
  // Locomotive (facing east, x = 1.4 to 4.9)
  // Chassis & cowcatcher
  kit.rbox(root, DARK_IRON, [3.1, 0.46, 0.97], [3.3, 0.24, 1.18], 0.03);
  kit.cone(root, TRAIN_RED, [4.88, 0.42, 0.97], 0.42, 0.5, { rot: [0, 0, -Math.PI / 2], seg: 4 });
  // Boiler drum
  kit.cyl(root, TRAIN_GREEN, [3.55, 1.02, 0.97], 0.46, 0.46, 2.05, { rot: [0, 0, Math.PI / 2], seg: 20 });
  // Brass boiler bands
  for (const bx of [2.9, 3.55, 4.18]) {
    kit.cyl(root, BRASS, [bx, 1.02, 0.97], 0.475, 0.475, 0.07, {
      rot: [0, 0, Math.PI / 2],
      seg: 20,
      mat: { metal: 0.75, rough: 0.28 },
    });
  }
  // Smokestack & steam dome
  kit.cyl(root, DARK_IRON, [4.32, 1.62, 0.97], 0.16, 0.12, 0.52, { seg: 14 });
  kit.dome(root, BRASS, [3.65, 1.44, 0.97], 0.2, { mat: { metal: 0.7, rough: 0.3 } });
  // Glowing headlamp
  kit.cyl(root, BRASS, [4.62, 1.06, 0.97], 0.15, 0.15, 0.12, { rot: [0, 0, Math.PI / 2], seg: 14 });
  kit.cyl(root, "#fff6cc", [4.68, 1.06, 0.97], 0.12, 0.12, 0.04, {
    rot: [0, 0, Math.PI / 2],
    seg: 14,
    mat: { emissive: "#ffe484", emissiveIntensity: 0.9 },
    shadow: false,
  });
  // Locomotive cab (flat roof at y = 1.72 supports Station 11 at [2.8, 1.72, 0.9])
  kit.rbox(root, TRAIN_GREEN, [2.35, 1.1, 0.97], [1.22, 1.16, 1.22], 0.03);
  kit.rbox(root, DARK_IRON, [2.5, 1.69, 0.97], [1.5, 0.06, 1.32], 0.02);
  for (const sz of [0.35, 1.59]) {
    kit.box(root, GLASS_WARM, [2.35, 1.24, sz], [0.65, 0.42, 0.03], {
      mat: { emissive: "#ffdb8c", emissiveIntensity: 0.4 },
      shadow: false,
    });
  }
  // Red spoked driving wheels
  for (const wx of [1.95, 2.75, 3.55, 4.3]) {
    for (const wz of [0.42, 1.52]) {
      kit.cyl(root, TRAIN_RED, [wx, 0.36, wz], 0.22, 0.22, 0.07, { rot: [Math.PI / 2, 0, 0], seg: 16 });
      kit.cyl(root, BRASS, [wx, 0.36, wz], 0.07, 0.07, 0.09, { rot: [Math.PI / 2, 0, 0], seg: 10 });
    }
  }
  // Coupling bar
  kit.box(root, DARK_IRON, [1.25, 0.46, 0.97], [0.45, 0.08, 0.16]);

  // Passenger Carriage (x = -2.4 to +1.05, roof at y = 2.26 supports Station 12 at [-0.8, 2.26, 0.9])
  kit.rbox(root, DARK_IRON, [-0.68, 0.44, 0.97], [3.35, 0.22, 1.22], 0.03);
  kit.rbox(root, TRAIN_GREEN, [-0.68, 0.84, 0.97], [3.3, 0.62, 1.2], 0.03);
  kit.rbox(root, TRAIN_CREAM, [-0.68, 1.44, 0.97], [3.3, 0.62, 1.18], 0.03);
  // Flat clerestory roof deck at y = 2.26 (with lower eaves at 1.82)
  kit.rbox(root, SLATE_ROOF, [-0.68, 1.88, 0.97], [3.4, 0.24, 1.26], 0.04);
  kit.rbox(root, SLATE_ROOF, [-0.68, 2.13, 0.97], [2.75, 0.26, 0.88], 0.03);
  // Warm lit carriage windows
  for (const wx of [-1.8, -1.05, -0.3, 0.45]) {
    for (const wz of [0.37, 1.57]) {
      kit.box(root, GLASS_WARM, [wx, 1.44, wz], [0.52, 0.4, 0.03], {
        mat: { emissive: "#ffe099", emissiveIntensity: 0.48 },
        shadow: false,
      });
    }
  }
  for (const wx of [-1.85, -1.25, -0.1, 0.5]) {
    for (const wz of [0.42, 1.52]) {
      kit.cyl(root, DARK_IRON, [wx, 0.34, wz], 0.18, 0.18, 0.06, { rot: [Math.PI / 2, 0, 0], seg: 14 });
    }
  }

  // ------------------------------------------------------------------ Zone 2: Iron Footbridge (West side)
  // Support pillars
  for (const px of [-4.95, -3.85]) {
    for (const pz of [-0.55, 2.35]) {
      kit.box(root, IRON_GREEN, [px, 1.18, pz], [0.14, 2.15, 0.14], { mat: { metal: 0.35, rough: 0.45 } });
    }
  }
  // Main elevated bridge deck (y = 2.25 supports Station 14 at [-4.4, 2.25, 0.2])
  kit.box(root, DARK_WOOD, [-4.4, 2.18, 0.9], [1.26, 0.14, 3.3], { mat: { rough: 0.8 } });
  // Side iron railings (outside x = -4.95 and -3.85 so Station 14 at -4.4 has >0.5m clearance)
  for (const rx of [-5.0, -3.8]) {
    kit.box(root, IRON_GREEN, [rx, 2.62, 0.9], [0.06, 0.06, 3.2]);
    for (let rz = -0.5; rz <= 2.3; rz += 0.56) {
      kit.box(root, IRON_GREEN, [rx, 2.42, rz], [0.05, 0.42, 0.05]);
    }
  }
  // Overhead footbridge cross-arch at z = 1.5 (y = 2.92 supports Station 15 at [-4.4, 2.92, 1.5])
  for (const rx of [-5.0, -3.8]) {
    kit.box(root, IRON_GREEN, [rx, 2.58, 1.5], [0.1, 0.72, 0.12]);
  }
  kit.rbox(root, IRON_GREEN, [-4.4, 2.86, 1.5], [1.4, 0.12, 0.54], 0.02, { mat: { metal: 0.4, rough: 0.4 } });

  // North stair flight + mid-landing (Station 13 at [-3.2, 1.25, -1.3])
  kit.box(root, DARK_WOOD, [-3.2, 1.19, -1.3], [1.05, 0.12, 0.95]);
  for (const lx of [-3.68, -2.72]) {
    kit.box(root, IRON_GREEN, [lx, 0.68, -1.3], [0.08, 1.05, 0.08]);
  }
  // Steps + stringers up from Platform 1 (-2.2 -> -3.2) and up to Bridge (-3.7 -> -4.4)
  kit.box(root, IRON_GREEN, [-2.65, 0.68, -1.3], [1.15, 0.1, 0.9], { rot: [0, 0, -0.78] });
  kit.box(root, IRON_GREEN, [-4.0, 1.72, -0.65], [1.15, 0.1, 0.9], { rot: [0, 0, -0.78] });
  for (let s = 0; s < 4; s += 1) {
    kit.box(root, DARK_WOOD, [-2.4 - s * 0.18, 0.36 + s * 0.22, -1.3], [0.22, 0.08, 0.84]);
    kit.box(root, DARK_WOOD, [-3.75 - s * 0.16, 1.42 + s * 0.22, -0.75 + s * 0.1], [0.22, 0.08, 0.84]);
  }

  // South stair flight + mid-landing (Station 16 at [-3.0, 1.25, 2.8])
  kit.box(root, DARK_WOOD, [-3.0, 1.19, 2.8], [1.05, 0.12, 0.95]);
  for (const lx of [-3.48, -2.52]) {
    kit.box(root, IRON_GREEN, [lx, 0.68, 2.8], [0.08, 1.05, 0.08]);
  }
  kit.box(root, IRON_GREEN, [-2.45, 0.68, 2.8], [1.15, 0.1, 0.9], { rot: [0, 0, -0.78] });
  kit.box(root, IRON_GREEN, [-3.92, 1.72, 2.38], [1.15, 0.1, 0.9], { rot: [0, 0, -0.78] });
  for (let s = 0; s < 4; s += 1) {
    kit.box(root, DARK_WOOD, [-2.2 - s * 0.18, 0.36 + s * 0.22, 2.8], [0.22, 0.08, 0.84]);
    kit.box(root, DARK_WOOD, [-3.65 - s * 0.18, 1.42 + s * 0.22, 2.5 - s * 0.08], [0.22, 0.08, 0.84]);
  }

  // ------------------------------------------------------------------ Zone 3: Platform Two Fixtures
  // Luggage Locker Bank (Station 18 at [-4.8, 1.58, 3.8])
  kit.rbox(root, LOCKER_BLUE, [-4.8, 0.9, 3.8], [1.45, 1.36, 0.72], 0.03, { mat: { metal: 0.35, rough: 0.45 } });
  for (const lx of [-5.25, -4.8, -4.35]) {
    kit.box(root, "#2e4e68", [lx, 0.9, 3.43], [0.36, 1.15, 0.03], { shadow: false });
    kit.box(root, BRASS, [lx + 0.1, 0.92, 3.41], [0.04, 0.12, 0.03], { shadow: false });
  }

  // Platform 2 Waiting Bench (Station 20 at [0.0, 0.68, 3.8])
  kit.rbox(root, OAK, [0.0, 0.65, 3.8], [1.55, 0.06, 0.56], 0.02);
  kit.rbox(root, OAK, [0.0, 0.96, 4.08], [1.55, 0.36, 0.06], 0.02, { rot: [0.15, 0, 0] });
  for (const bx of [-0.62, 0.62]) {
    kit.box(root, DARK_IRON, [bx, 0.44, 3.8], [0.06, 0.42, 0.48]);
  }

  // Platform 2 Waiting Shelter (Station 21 at [1.8, 1.98, 4.1])
  for (const sx of [1.15, 2.45]) {
    kit.cyl(root, IRON_GREEN, [sx, 1.08, 4.1], 0.055, 0.065, 1.72, { seg: 10 });
  }
  kit.box(root, GLASS_COOL, [1.8, 1.12, 4.35], [1.26, 1.48, 0.05], { mat: { opacity: 0.4, rough: 0.2 }, shadow: false });
  // Flat shelter roof ledge at y = 1.98
  kit.rbox(root, IRON_GREEN, [1.8, 1.93, 4.1], [1.62, 0.1, 0.78], 0.02, { mat: { metal: 0.35, rough: 0.45 } });

  // Railway Mail Crate Stack (Station 22 at [3.5, 0.78, 3.4])
  kit.rbox(root, OAK, [3.5, 0.5, 3.4], [0.88, 0.56, 0.76], 0.025);
  kit.box(root, DARK_WOOD, [3.5, 0.5, 3.01], [0.84, 0.08, 0.03], { shadow: false });
  kit.box(root, DARK_WOOD, [3.5, 0.5, 3.79], [0.84, 0.08, 0.03], { shadow: false });

  // Semaphore Signal Post at Platform 2 East (near Station 23 at [5.2, 0.22, 3.0])
  kit.cyl(root, "#ebe6da", [5.75, 1.65, 2.55], 0.06, 0.08, 2.85, { seg: 12 });
  kit.box(root, TRAIN_RED, [5.42, 2.82, 2.55], [0.72, 0.16, 0.05], { rot: [0, 0, 0.28] });
  kit.box(root, "#ffffff", [5.26, 2.77, 2.58], [0.12, 0.14, 0.02], { rot: [0, 0, 0.28], shadow: false });
  kit.sphere(root, "#4cd964", [5.75, 2.95, 2.62], 0.07, {
    seg: 10,
    mat: { emissive: "#4cd964", emissiveIntensity: 0.85 },
    shadow: false,
  });

  // Vintage Platform Lamp Posts (decorative warm glow)
  for (const [lx, lz] of [
    [-5.8, -0.5],
    [5.8, -0.5],
    [-2.8, 4.2],
  ] as const) {
    kit.cyl(root, DARK_IRON, [lx, 1.15, lz], 0.04, 0.06, 1.85, { seg: 10 });
    kit.sphere(root, "#fff4cc", [lx, 2.15, lz], 0.14, {
      seg: 12,
      mat: { emissive: "#ffda80", emissiveIntensity: 0.7 },
      shadow: false,
    });
    kit.cone(root, DARK_IRON, [lx, 2.31, lz], 0.19, 0.12, { seg: 12 });
  }

  // Warm local point lights (no shadows)
  const hallLight = new THREE.PointLight("#ffe4b5", 1.1, 10);
  hallLight.position.set(-1.5, 2.6, -2.8);
  const canopyLight = new THREE.PointLight("#ffdca0", 0.9, 9);
  canopyLight.position.set(2.5, 2.4, -0.9);
  root.add(hallLight, canopyLight);

  return root;
}
