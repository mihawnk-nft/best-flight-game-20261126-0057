// world.js — the archipelago: island shapes, terrain height, the runway strip,
// ring courses and clouds. Everything here is pure data + math, no canvas.
import { fbm, mulberry32 } from './random.js';
import { SORTIES } from './config.js';

export const WORLD_SEED = 20261126;

// Islands: [centerX, centerZ, radius, peakHeight, snowLine]
export const ISLANDS = [
  [0, 0, 950, 130, 9999], // Pulau Elang — home island, holds the runway
  [1250, -750, 520, 210, 170], // Pulau Kabut
  [-1400, -550, 680, 280, 210], // Gunung Kabut — tallest, snowy top
  [650, 1450, 420, 95, 9999], // Pulau Awan
  [-950, 1250, 380, 160, 9999], // Pulau Senja
  [1900, 900, 260, 70, 9999], // islet
  [-1900, 900, 300, 80, 9999], // islet
  [300, -1900, 300, 110, 9999], // islet
];

// Runway: flat strip on Pulau Elang, along the Z axis (heading 0 = north).
export const RUNWAY = {
  centerX: 0,
  centerZ: 0,
  headingDeg: 0,
  length: 620,
  width: 34,
  elevation: 6,
};

function islandInfluence(x, z) {
  let best = 0;
  let bestPeak = 0;
  let bestSnow = 9999;
  for (const [cx, cz, r, peak, snow] of ISLANDS) {
    const dx = (x - cx) / r;
    const dz = (z - cz) / r;
    const d2 = dx * dx + dz * dz;
    if (d2 >= 1) continue;
    // Smooth dome: 1 at centre, 0 at the shore, with a beach shelf near the edge.
    const dome = Math.pow(1 - d2, 1.4);
    const shelf = d2 > 0.82 ? (1 - d2) / 0.18 : 1;
    const influence = dome * (0.35 + 0.65 * shelf);
    if (influence > best) {
      best = influence;
      bestPeak = peak;
      bestSnow = snow;
    }
  }
  return { influence: best, peak: bestPeak, snow: bestSnow };
}

// Terrain height in metres. Sea floor is -14; beaches rise to 0..6.
export function terrainHeight(x, z) {
  const { influence, peak } = islandInfluence(x, z);
  if (influence <= 0) return -14;
  const n = fbm(x * 0.004 + 7.3, z * 0.004 + 2.9, WORLD_SEED);
  const hills = fbm(x * 0.016 + 1.7, z * 0.016 + 8.4, WORLD_SEED + 55);
  let h = peak * influence + n * 26 * influence + hills * 9 * influence;
  // Beach shelf: flatten the shoreline band.
  if (h < 7 && h > -2) h = 2 + (h + 2) * 0.55;
  // Runway plateau + approach corridors: flatten the strip and a valley along
  // its centreline beyond both ends, so a low final approach is fair.
  const rx = Math.abs(x - RUNWAY.centerX);
  const rzBeyond = Math.max(0, Math.abs(z - RUNWAY.centerZ) - RUNWAY.length / 2);
  if (rx < 130 && rzBeyond < 500) {
    const edge = Math.max(rx / 130, rzBeyond / 500);
    const blend = edge < 0.4 ? 1 : Math.max(0, 1 - (edge - 0.4) / 0.6);
    h = h * (1 - blend) + RUNWAY.elevation * blend;
  }
  return h;
}

export function isRunwayPoint(x, z) {
  const rx = Math.abs(x - RUNWAY.centerX);
  const rz = Math.abs(z - RUNWAY.centerZ);
  return rx <= RUNWAY.width / 2 && rz <= RUNWAY.length / 2;
}

// The flat overrun past each runway end still counts as a landing (just a
// worse one): a touchdown 150 m past the threshold on the flat corridor is a
// landing, not a crash.
export function isLandingZone(x, z) {
  const rx = Math.abs(x - RUNWAY.centerX);
  const rz = Math.abs(z - RUNWAY.centerZ);
  return rx <= RUNWAY.width / 2 + 3 && rz <= RUNWAY.length / 2 + 150;
}

export function terrainColor(h, x, z) {
  const { snow } = islandInfluence(x, z);
  if (h < 1.5) return '#d9c48f'; // sand
  if (h < 35) return '#5d8a48'; // grass
  if (h < 90) return '#3f6b34'; // forest
  if (h < 160) return '#6d6a63'; // rock
  if (h >= snow) return '#eef2f5'; // snow
  return '#7d7a72';
}

// Ring course for a sortie: positions plus the direction each ring faces
// (the direction of travel into it, so the ring stands square to the pilot).
export function buildRings(sortie) {
  const rings = [];
  for (let i = 0; i < sortie.rings.length; i++) {
    const [x, y, z] = sortie.rings[i];
    const next = sortie.rings[Math.min(i + 1, sortie.rings.length - 1)];
    const dx = next[0] - x, dz = next[2] - z;
    const len = Math.hypot(dx, dz) || 1;
    rings.push({ x, y, z, nx: dx / len, nz: dz / len, index: i, passed: false });
  }
  return rings;
}

export function sortieById(id) {
  return SORTIES.find((s) => s.id === id) || SORTIES[0];
}

// Clouds: seeded puffs drifting slowly over the sea.
export function buildClouds(count = 46) {
  const rng = mulberry32(WORLD_SEED ^ 0x5f3a);
  const clouds = [];
  for (let i = 0; i < count; i++) {
    clouds.push({
      x: (rng() - 0.5) * 5200,
      y: 260 + rng() * 260,
      z: (rng() - 0.5) * 5200,
      r: 60 + rng() * 130,
      drift: 2 + rng() * 3,
    });
  }
  return clouds;
}

// Sun direction (unit vector): low afternoon sun from the west.
export const SUN = { x: -0.55, y: 0.42, z: -0.35 };
