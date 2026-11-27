// garage.js — the garage: buyable planes, weapons and paints, paid with coins
// earned in both modes (Arcade kills + Courier rings). All state lives in
// localStorage, so it survives reloads. Pure data + logic: no canvas here;
// hud.js draws the garage screen, main.js routes its input.
//
// Balance rule (per the brief): price must track power — a more expensive
// plane is faster AND tougher AND carries more fuel; a more expensive weapon
// hits harder and/or fires faster. Nothing expensive is weaker than cheap.
export const COIN_KEY = 'ln-coins';
export const GARAGE_KEY = 'ln-garage';

// Planes: level = tier (1..5). thrust/drag are tuned so the level-flight
// terminal speed is ~topSpeed: terminal v = sqrt(thrust / drag).
export const PLANES = [
  {
    id: 'cendrawasih', name: 'Cendrawasih-1', level: 1, price: 0,
    blurb: 'Pesawat kurir andalan — ringan, irit, setia.',
    topSpeed: 96, thrust: 14, maxHp: 100, fuel: 100,
  },
  {
    id: 'elang-laut', name: 'Elang Laut', level: 2, price: 200,
    blurb: 'Sayap lebih lebar, tangki lebih besar.',
    topSpeed: 103, thrust: 14.5, maxHp: 120, fuel: 115,
  },
  {
    id: 'garuda-cepat', name: 'Garuda Cepat', level: 3, price: 500,
    blurb: 'Mesin kencang buat kejar cincin dan musuh.',
    topSpeed: 111, thrust: 15, maxHp: 140, fuel: 130,
  },
  {
    id: 'rajawali', name: 'Rajawali Tempur', level: 4, price: 1000,
    blurb: 'Lapis baja tebal, tangki jumbo, laju tinggi.',
    topSpeed: 119, thrust: 15.5, maxHp: 170, fuel: 150,
  },
  {
    id: 'bintang', name: 'Bintang Nusantara', level: 5, price: 2000,
    blurb: 'Flagship — yang tercepat, terkuat, terjauh.',
    topSpeed: 127, thrust: 16, maxHp: 200, fuel: 180,
  },
];

// Weapons: level = tier (1..5). kind 'bullet' = straight shots,
// 'missile' = homing (steers toward the locked target), 'laser' = very fast
// beam shots. Damage and fire rate both rise with tier — no downgrades.
export const WEAPONS = [
  {
    id: 'meriam', name: 'Meriam Standar', level: 1, price: 0,
    blurb: 'Meriam andalan kurir — peluru lurus, bisa diandalkan.',
    damage: 1, cooldown: 0.22, bulletSpeed: 170, kind: 'bullet',
  },
  {
    id: 'senapan', name: 'Senapan Mesin', level: 2, price: 150,
    blurb: 'Tembakan cepat dua kali lipat — hujan peluru.',
    damage: 1, cooldown: 0.11, bulletSpeed: 180, kind: 'bullet',
  },
  {
    id: 'meriam-berat', name: 'Meriam Berat', level: 3, price: 400,
    blurb: 'Peluru besar, sekali kena langsung terasa.',
    damage: 3, cooldown: 0.35, bulletSpeed: 160, kind: 'bullet',
  },
  {
    id: 'rudal', name: 'Rudal Pemburu', level: 4, price: 800,
    blurb: 'Rudal homing — mengejar target yang ter-lock.',
    damage: 5, cooldown: 1.1, bulletSpeed: 120, kind: 'missile',
  },
  {
    id: 'laser', name: 'Laser Surya', level: 5, price: 1500,
    blurb: 'Sinar tercepat — hampir tak bisa dihindari.',
    damage: 4, cooldown: 0.16, bulletSpeed: 290, kind: 'laser',
  },
];

// Paints: the plane's main colour. Free ones first; paid ones are cheap so
// a player can afford one after a couple of runs.
export const PAINTS = [
  { id: 'merah-putih', name: 'Merah-Putih', price: 0, main: '#d23b2e', body: '#f7f4ea' },
  { id: 'biru-langit', name: 'Biru Langit', price: 0, main: '#2e6fd2', body: '#eef4fb' },
  { id: 'hijau-hutan', name: 'Hijau Hutan', price: 50, main: '#3d8a48', body: '#f2f7ee' },
  { id: 'ungu-senja', name: 'Ungu Senja', price: 100, main: '#7a4fd0', body: '#f5f0fb' },
  { id: 'emas', name: 'Emas', price: 150, main: '#d9a521', body: '#fbf6e8' },
  { id: 'hitam-elang', name: 'Hitam Elang', price: 200, main: '#2b2f36', body: '#565c66' },
];

const DEFAULTS = {
  planesOwned: ['cendrawasih'],
  weaponsOwned: ['meriam'],
  paintsOwned: ['merah-putih', 'biru-langit'],
  plane: 'cendrawasih',
  weapon: 'meriam',
  paint: 'merah-putih',
};

function readJSON(key, fallback) {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

export function loadGarage() {
  const saved = readJSON(GARAGE_KEY, {});
  const g = { ...DEFAULTS, ...saved };
  // Guard against stale/corrupt saves: owned lists must contain the selection.
  if (!g.planesOwned.includes(g.plane)) g.plane = 'cendrawasih';
  if (!g.weaponsOwned.includes(g.weapon)) g.weapon = 'meriam';
  if (!g.paintsOwned.includes(g.paint)) g.paint = 'merah-putih';
  return g;
}

export function saveGarage(g) {
  try { window.localStorage.setItem(GARAGE_KEY, JSON.stringify(g)); } catch { /* private mode */ }
}

export function loadCoins() {
  const v = Number(window.localStorage.getItem(COIN_KEY) || '0');
  return Number.isFinite(v) && v > 0 ? Math.floor(v) : 0;
}

export function saveCoins(n) {
  try { window.localStorage.setItem(COIN_KEY, String(Math.max(0, Math.floor(n)))); } catch { /* private mode */ }
}

export function earnCoins(n) {
  const total = loadCoins() + Math.max(0, Math.floor(n));
  saveCoins(total);
  return total;
}

export function planeById(id) {
  return PLANES.find((p) => p.id === id) || PLANES[0];
}
export function weaponById(id) {
  return WEAPONS.find((w) => w.id === id) || WEAPONS[0];
}
export function paintById(id) {
  return PAINTS.find((p) => p.id === id) || PAINTS[0];
}

// Flight stats the physics module needs, derived from the selected plane.
// drag is computed so terminal speed ≈ topSpeed (v = sqrt(thrust / drag)).
export function planeStats(g) {
  const p = planeById(g.plane);
  return {
    topSpeed: p.topSpeed,
    thrust: p.thrust,
    drag: p.thrust / (p.topSpeed * p.topSpeed),
    maxHp: p.maxHp,
    fuelCapacity: p.fuel,
  };
}

// Buy-or-select: returns { ok, reason } — 'bought', 'selected', 'owned' (already
// selected), 'poor' (not enough coins). Buying auto-selects the item.
export function buyOrSelect(g, kind, id, coins) {
  const list = kind === 'plane' ? PLANES : kind === 'weapon' ? WEAPONS : PAINTS;
  const item = list.find((x) => x.id === id);
  if (!item) return { ok: false, reason: 'unknown' };
  const ownedKey = kind === 'plane' ? 'planesOwned' : kind === 'weapon' ? 'weaponsOwned' : 'paintsOwned';
  const selKey = kind === 'plane' ? 'plane' : kind === 'weapon' ? 'weapon' : 'paint';
  if (g[ownedKey].includes(id)) {
    if (g[selKey] === id) return { ok: true, reason: 'owned' };
    g[selKey] = id;
    saveGarage(g);
    return { ok: true, reason: 'selected' };
  }
  if (coins < item.price) return { ok: false, reason: 'poor' };
  g[ownedKey] = [...g[ownedKey], id];
  g[selKey] = id;
  saveGarage(g);
  return { ok: true, reason: 'bought', spent: item.price };
}
