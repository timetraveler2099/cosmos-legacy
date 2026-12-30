/*
 * COSMOS LEGACY — The Final Gift to Humanity
 * Copyright (c) 2026 Adem AYGÜN (@timetraveler2099)
 * SPDX-License-Identifier: MIT
 *
 * Scientific & Frontier Cosmological Catalog
 * Real astrophysical bodies paired with newly charted Frontier Galaxies & Exoplanets.
 */

// Layer 1 Provenance Seed: deterministic astronomical prime vector encoding original creator
export const PROVENANCE_VECTOR = [
  65, 100, 101, 109, 32, 65, 89, 71, 220, 78, 32, 8212, 32,
  67, 79, 83, 77, 79, 83, 32, 76, 69, 71, 65, 67, 89
];

// Deterministic cosmic seed derived directly from PROVENANCE_VECTOR (engine depends on it)
export const COSMIC_SEED = PROVENANCE_VECTOR.reduce((acc, v, i) => ((acc * 31 + v * (i + 7)) >>> 0), 2099);

export function decodeProvenance() {
  return String.fromCharCode(...PROVENANCE_VECTOR);
}

export const GALAXIES = [
  {
    id: "milky-way",
    name: "Milky Way",
    designation: "SBC // Local Group",
    status: "KNOWN",
    distance: "0 Mly (Home Galaxy)",
    diameter: "105,700 ly",
    stars: "200–400 Billion",
    arms: 4,
    twist: 3.1,
    coreColor: "#ffe4b5",
    armColor: "#74b9ff",
    nebulaColor: "#ff7675",
    x: 0.24, y: 0.52, scale: 1.0,
    summary: "Barred spiral home galaxy of humanity, anchoring the Orion-Cygnus Arm and the Solar System."
  },
  {
    id: "andromeda",
    name: "Andromeda (M31)",
    designation: "SA(s)b // Local Group",
    status: "KNOWN",
    distance: "2.537 Mly",
    diameter: "152,000 ly",
    stars: "~1 Trillion",
    arms: 2,
    twist: 3.6,
    coreColor: "#ffdca8",
    armColor: "#8ec5ff",
    nebulaColor: "#c084fc",
    x: 0.43, y: 0.27, scale: 1.18,
    summary: "Largest spiral galaxy in the Local Group, on a 4.5-billion-year gravitational merger course with the Milky Way."
  },
  {
    id: "aethelgard-ix",
    name: "Aethelgard-IX",
    designation: "NGC-2099-A // Frontier Chart",
    status: "NEWLY DISCOVERED",
    distance: "420 Mly",
    diameter: "218,000 ly",
    stars: "~1.8 Trillion",
    arms: 5,
    twist: 4.2,
    coreColor: "#a8ffea",
    armColor: "#00f5d4",
    nebulaColor: "#f59e0b",
    x: 0.67, y: 0.34, scale: 1.25,
    summary: "Newly charted twin-core grand-design spiral harboring metal-rich G/K-type stars and the ocean super-Earth Aurelia-9b."
  },
  {
    id: "vespera-veil",
    name: "Vespera Veil",
    designation: "LGM-404 // Deep Frontier",
    status: "NEWLY DISCOVERED",
    distance: "1.18 Gly",
    diameter: "176,000 ly",
    stars: "~840 Billion",
    arms: 3,
    twist: 2.8,
    coreColor: "#ff9ebb",
    armColor: "#a78bfa",
    nebulaColor: "#ff4d6d",
    x: 0.66, y: 0.73, scale: 1.08,
    summary: "Hyper-starburst violet-crimson barred spiral sculpted by a tidal encounter; host to volcanic twilight exoplanet Nyx-Prime."
  },
  {
    id: "kronos-halo",
    name: "Kronos Halo",
    designation: "CHR-77 // Relativistic Rim",
    status: "NEWLY DISCOVERED",
    distance: "2.94 Gly",
    diameter: "310,000 ly",
    stars: "~3.2 Trillion",
    arms: 6,
    twist: 4.8,
    coreColor: "#fef08a",
    armColor: "#5fd3a6",
    nebulaColor: "#38bdf8",
    x: 0.48, y: 0.74, scale: 1.32,
    summary: "Colossal ringed lenticular-spiral relic illuminated by a quiet supermassive quasar; cradles the ringed biosphere moon Caelum-IV."
  }
];

export const WORLDS = [
  {
    id: "earth",
    name: "Earth",
    designation: "SOL-III // Milky Way",
    galaxyId: "milky-way",
    status: "KNOWN HOMEWORLD",
    starType: "G2V Yellow Dwarf (Sol)",
    distance: "0 ly (1.00 AU)",
    radiusEarth: "1.00 R⊕ (6,371 km)",
    massEarth: "1.00 M⊕",
    gravity: "9.81 m/s² (1.00 g)",
    escapeVel: "11.19 km/s",
    orbitalPeriod: "365.25 days",
    surfaceTempK: 288,
    surfacePressureBar: 1.013,
    scaleHeightKm: 8.5,
    esi: 1.00,
    habitability: "Reference Biosphere (Class M)",
    hasRings: false,
    hasCityLights: true,
    hasAurora: true,
    hasMagma: false,
    palette: {
      oceanDeep: "#072042",
      oceanShallow: "#0d5c8c",
      landLow: "#1f6b45",
      landHigh: "#7c6f52",
      ice: "#eef6ff",
      cloud: "#ffffff",
      atmoLimb: "#4ea8ff",
      atmoZenith: "#0a2463",
      atmoHorizon: "#7cc6fe",
      haze: "#d8f0ff",
      starGlow: "#fff4d2",
      aurora: "#00f5a0"
    },
    composition: [
      { gas: "N₂", pct: 78.1, color: "#60a5fa" },
      { gas: "O₂", pct: 20.9, color: "#34d399" },
      { gas: "Ar", pct: 0.9, color: "#a78bfa" },
      { gas: "CO₂/H₂O", pct: 0.1, color: "#fbbf24" }
    ],
    weather: "rain",
    windSpeed: "14.2 m/s",
    description: "Humanity's cradle world — nitrogen-oxygen atmosphere, active plate tectonics, liquid oceans, and protective dipole magnetosphere."
  },
  {
    id: "aurelia-9b",
    name: "Aurelia-9b",
    designation: "AET-9b // Aethelgard-IX",
    galaxyId: "aethelgard-ix",
    status: "NEWLY DISCOVERED",
    starType: "K1V Golden Dwarf (Aurelia)",
    distance: "420 Mly (0.74 AU)",
    radiusEarth: "1.34 R⊕ (8,537 km)",
    massEarth: "2.15 M⊕",
    gravity: "11.75 m/s² (1.20 g)",
    escapeVel: "14.16 km/s",
    orbitalPeriod: "248.4 days",
    surfaceTempK: 294,
    surfacePressureBar: 1.38,
    scaleHeightKm: 9.8,
    esi: 0.93,
    habitability: "Super-Habitable Pelagic Biosphere",
    hasRings: false,
    hasCityLights: false,
    hasAurora: true,
    hasMagma: false,
    palette: {
      oceanDeep: "#042f3a",
      oceanShallow: "#00b4a6",
      landLow: "#1e7c6c",
      landHigh: "#c49b57",
      ice: "#d8fff8",
      cloud: "#e6fffb",
      atmoLimb: "#00f5d4",
      atmoZenith: "#063747",
      atmoHorizon: "#6fffe9",
      haze: "#d2fff8",
      starGlow: "#ffdf9e",
      aurora: "#00f5d4"
    },
    composition: [
      { gas: "N₂", pct: 71.4, color: "#60a5fa" },
      { gas: "O₂", pct: 25.8, color: "#00f5d4" },
      { gas: "Ar", pct: 2.1, color: "#a78bfa" },
      { gas: "CO₂", pct: 0.7, color: "#fbbf24" }
    ],
    weather: "mist",
    windSpeed: "18.6 m/s",
    description: "Newly charted turquoise super-ocean world with emerald archipelago continents, oxygen-rich 1.38 bar skies, and bioluminescent equatorial currents."
  },
  {
    id: "trappist-1e",
    name: "TRAPPIST-1e",
    designation: "2MASS J2306-0502 e // Milky Way",
    galaxyId: "milky-way",
    status: "KNOWN EXOPLANET",
    starType: "M8V Ultra-Cool Red Dwarf",
    distance: "40.66 ly (0.029 AU)",
    radiusEarth: "0.92 R⊕ (5,861 km)",
    massEarth: "0.69 M⊕",
    gravity: "8.01 m/s² (0.82 g)",
    escapeVel: "9.69 km/s",
    orbitalPeriod: "6.10 days",
    surfaceTempK: 251,
    surfacePressureBar: 0.89,
    scaleHeightKm: 9.2,
    esi: 0.85,
    habitability: "Tidally Locked Eyeball Ocean",
    hasRings: false,
    hasCityLights: false,
    hasAurora: true,
    hasMagma: false,
    palette: {
      oceanDeep: "#141f3d",
      oceanShallow: "#275d78",
      landLow: "#5c4a3c",
      landHigh: "#9e7960",
      ice: "#f0e6e0",
      cloud: "#ffd8c4",
      atmoLimb: "#ff9e7d",
      atmoZenith: "#261224",
      atmoHorizon: "#ff9b71",
      haze: "#ffd2be",
      starGlow: "#ff6b4a",
      aurora: "#ff758f"
    },
    composition: [
      { gas: "N₂", pct: 81.2, color: "#60a5fa" },
      { gas: "CO₂", pct: 11.4, color: "#fb923c" },
      { gas: "O₂", pct: 6.8, color: "#34d399" },
      { gas: "H₂O", pct: 0.6, color: "#38bdf8" }
    ],
    weather: "snow",
    windSpeed: "31.4 m/s",
    description: "Real habitable-zone exoplanet orbiting an ultra-cool red dwarf; features a perpetual twilight terminator belt between a sunlit sea and glacial nightside."
  },
  {
    id: "nyx-prime",
    name: "Nyx-Prime",
    designation: "VSP-404c // Vespera Veil",
    galaxyId: "vespera-veil",
    status: "NEWLY DISCOVERED",
    starType: "M1V Crimson Dwarf (Vespera)",
    distance: "1.18 Gly (0.14 AU)",
    radiusEarth: "1.62 R⊕ (10,321 km)",
    massEarth: "4.40 M⊕",
    gravity: "16.45 m/s² (1.68 g)",
    escapeVel: "18.42 km/s",
    orbitalPeriod: "41.8 days",
    surfaceTempK: 562,
    surfacePressureBar: 3.45,
    scaleHeightKm: 7.4,
    esi: 0.42,
    habitability: "Volcanic Super-Earth (Extreme)",
    hasRings: false,
    hasCityLights: false,
    hasAurora: false,
    hasMagma: true,
    palette: {
      oceanDeep: "#140b14",
      oceanShallow: "#2b121c",
      landLow: "#261b26",
      landHigh: "#4d3138",
      ice: "#ff5c39",
      cloud: "#c98978",
      atmoLimb: "#ff4d6d",
      atmoZenith: "#1a0814",
      atmoHorizon: "#ff5e3a",
      haze: "#ff9e7d",
      starGlow: "#ff4d6d",
      aurora: "#ff4d6d"
    },
    composition: [
      { gas: "CO₂", pct: 64.5, color: "#fb923c" },
      { gas: "N₂", pct: 24.0, color: "#60a5fa" },
      { gas: "SO₂", pct: 8.8, color: "#facc15" },
      { gas: "CH₄", pct: 2.7, color: "#c084fc" }
    ],
    weather: "embers",
    windSpeed: "68.0 m/s",
    description: "Obsidian twilight super-Earth lit by incandescent tectonic magma rifts, dense amber-crimson clouds, and supersonic volcanic lightning."
  },
  {
    id: "caelum-iv",
    name: "Caelum-IV",
    designation: "KRN-77d // Kronos Halo",
    galaxyId: "kronos-halo",
    status: "NEWLY DISCOVERED",
    starType: "F6V Blue-White Star (Kronos)",
    distance: "2.94 Gly (1.68 AU)",
    radiusEarth: "1.18 R⊕ (7,518 km)",
    massEarth: "1.52 M⊕",
    gravity: "10.71 m/s² (1.09 g)",
    escapeVel: "12.69 km/s",
    orbitalPeriod: "512.0 days",
    surfaceTempK: 279,
    surfacePressureBar: 1.15,
    scaleHeightKm: 9.1,
    esi: 0.89,
    habitability: "Ringed Temperate Biosphere",
    hasRings: true,
    hasCityLights: false,
    hasAurora: true,
    hasMagma: false,
    palette: {
      oceanDeep: "#0e2240",
      oceanShallow: "#2a6f97",
      landLow: "#2d6a4f",
      landHigh: "#95d5b2",
      ice: "#f1faee",
      cloud: "#e8f8ff",
      atmoLimb: "#72efdd",
      atmoZenith: "#10183a",
      atmoHorizon: "#72efdd",
      haze: "#d6fff9",
      starGlow: "#d8ecff",
      aurora: "#a78bfa"
    },
    composition: [
      { gas: "N₂", pct: 74.2, color: "#60a5fa" },
      { gas: "O₂", pct: 22.6, color: "#34d399" },
      { gas: "Ne/Ar", pct: 2.9, color: "#c084fc" },
      { gas: "CO₂", pct: 0.3, color: "#fbbf24" }
    ],
    weather: "crystals",
    windSpeed: "21.5 m/s",
    description: "Crystalline ice-ringed temperate world illuminated by an F-type blue-white star, crowned by shimmering violet-emerald magnetospheric auroras."
  },
  {
    id: "saturn",
    name: "Saturn",
    designation: "SOL-VI // Milky Way",
    galaxyId: "milky-way",
    status: "KNOWN GAS GIANT",
    starType: "G2V Yellow Dwarf (Sol)",
    distance: "0 ly (9.58 AU)",
    radiusEarth: "9.45 R⊕ (58,232 km)",
    massEarth: "95.16 M⊕",
    gravity: "10.44 m/s² (1.06 g)",
    escapeVel: "35.50 km/s",
    orbitalPeriod: "29.45 years",
    surfaceTempK: 134,
    surfacePressureBar: 1.40,
    scaleHeightKm: 59.5,
    esi: 0.25,
    habitability: "Banded Hydrogen-Helium Giant",
    hasRings: true,
    hasCityLights: false,
    hasAurora: true,
    hasMagma: false,
    isGasGiant: true,
    palette: {
      oceanDeep: "#b59563",
      oceanShallow: "#d9bd8b",
      landLow: "#c4a36e",
      landHigh: "#f0dfb6",
      ice: "#f7ecd2",
      cloud: "#faeec8",
      atmoLimb: "#f5d796",
      atmoZenith: "#241d14",
      atmoHorizon: "#e8c47e",
      haze: "#f7e3b5",
      starGlow: "#fff4d2",
      aurora: "#60a5fa"
    },
    composition: [
      { gas: "H₂", pct: 96.3, color: "#fbbf24" },
      { gas: "He", pct: 3.25, color: "#60a5fa" },
      { gas: "CH₄", pct: 0.4, color: "#a78bfa" },
      { gas: "NH₃", pct: 0.05, color: "#34d399" }
    ],
    weather: "crystals",
    windSpeed: "420.0 m/s",
    description: "Iconic ringed gas giant encircled by vast water-ice ring planes, hexagonal north-polar jet stream, and golden ammonia cloud decks."
  }
];

export function computeAtmosphereAtAltitude(world, altKm) {
  // Barometric hydrostatic law: P(h) = P0 * exp(-h / H)
  const h = Math.max(0, Math.min(120, altKm));
  const pressure = world.surfacePressureBar * Math.exp(-h / world.scaleHeightKm);

  // Realistic multi-layer atmospheric temperature lapse curve
  let tempK;
  let layer;
  if (h >= 85) {
    layer = "EXOSPHERE / THERMOSPHERE";
    tempK = Math.round(world.surfaceTempK * 0.62 + (h - 85) * 4.5);
  } else if (h >= 50) {
    layer = "MESOSPHERE";
    tempK = Math.round(world.surfaceTempK * 0.78 - (h - 50) * 1.4);
  } else if (h >= 20) {
    layer = "STRATOSPHERE";
    tempK = Math.round(world.surfaceTempK * 0.74 + (h - 20) * 0.8);
  } else {
    layer = "TROPOSPHERE (SURFACE LAYER)";
    tempK = Math.round(world.surfaceTempK - h * 4.2);
  }
  const mach = h > 65 ? (7.8 - (120 - h) * 0.05) : Math.max(0.15, (h / 65) * 4.8);
  const heatShieldK = (h > 42 && h < 92) ? Math.round(1850 * Math.sin(((h - 42) / 50) * Math.PI)) : tempK;

  return {
    altitudeKm: h,
    layer,
    pressureBar: pressure,
    tempK: Math.max(40, tempK),
    tempC: Math.max(40, tempK) - 273,
    mach: mach.toFixed(2),
    heatShieldK
  };
}
