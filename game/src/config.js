// config.js — every tunable number of Langit Nusantara lives here, in one place,
// so balancing the flight model never means hunting through the renderer.
export const CONFIG = {
  // World
  seaLevel: 0,
  gravity: 9.81,
  // Flight model
  maxSpeed: 96, // m/s at full throttle, level flight
  cruiseSpeed: 62,
  stallSpeed: 27, // below this the wing stops flying
  maxThrustAccel: 14, // m/s^2 at full throttle
  dragCoefficient: 0.0016,
  maxPitchDeg: 32,
  maxBankDeg: 70,
  pitchRate: 55, // deg/s toward target
  rollRate: 120, // deg/s toward target
  // Fuel: seconds of flight at full throttle, roughly
  fuelCapacity: 100,
  fuelDrainFull: 0.55, // per second at full throttle
  fuelDrainIdle: 0.08,
  fuelPerRing: 6,
  // Rings
  ringRadius: 18,
  ringPassRadius: 15,
  // Landing
  gearHeight: 1.4,
  maxLandingVs: 6.5, // m/s sink allowed on touchdown
  maxLandingSpeed: 72,
  maxLandingBankDeg: 18,
  // Camera
  cameraDistance: 15,
  cameraHeight: 4.5,
  fovDeg: 68,
  // Rendering
  terrainNear: 18,
  terrainFar: 1100,
  terrainRows: 30,
  terrainCols: 44,
  fogStart: 420,
  fogEnd: 1050,
};

export const SORTIES = [
  {
    id: 'ring-run',
    name: 'Sortie 1 — Ring Run',
    blurb: 'Terbang melewati 8 cincin di atas Pulau Elang, lalu mendarat di landasan.',
    rings: [
      [0, 120, -650], [320, 120, -950], [720, 160, -720], [900, 190, -280],
      [620, 150, 120], [220, 150, 420], [-220, 150, 220], [0, 70, -140],
    ],
    wind: 0,
  },
  {
    id: 'island-hop',
    name: 'Sortie 2 — Island Hop',
    blurb: 'Tur keliling kepulauan: 12 cincin dari Pulau Elang sampai Pulau Awan.',
    rings: [
      [0, 120, -650], [500, 130, -1100], [1100, 230, -900], [1350, 210, -350],
      [900, 180, 250], [500, 150, 900], [150, 140, 1300], [-500, 160, 1250],
      [-1000, 190, 800], [-1250, 200, 200], [-700, 150, -300], [0, 70, -140],
    ],
    wind: 3,
  },
  {
    id: 'storm-ridge',
    name: 'Sortie 3 — Storm Ridge',
    blurb: '10 cincin di sekitar Gunung Kabut, angin samping kencang, lalu mendarat.',
    rings: [
      [0, 120, -650], [-500, 160, -900], [-1100, 230, -800], [-1450, 320, -350],
      [-1300, 300, 150], [-800, 240, 500], [-300, 170, 350], [100, 130, -50],
      [350, 110, -450], [0, 70, -140],
    ],
    wind: 8,
  },
];

export const SCORE = {
  ring: 100,
  ringCenterBonus: 50,
  landingBase: 500,
  timeBonusPerSecond: 2,
  fuelBonusPerUnit: 3,
};

// Arcade combat tuning: waves, enemies, coins. Enemy RNG is seeded per wave
// (ARCADE_SEED + wave * 7919) so every Arcade run plays the same — the
// courier mode stays deterministic, and so does Arcade.
export const ARCADE = {
  seedBase: 20261127,
  // Waves: { drones, fighters } — fighters shoot back, drones don't.
  waves: [
    { drones: 4, fighters: 0 },
    { drones: 3, fighters: 2 },
    { drones: 4, fighters: 3 },
  ],
  waveIntroSeconds: 2.5,
  waveClearPause: 2.5,
  enemy: {
    drone: { hp: 2, speed: 38, score: 100, coins: 25 },
    fighter: { hp: 4, speed: 52, score: 200, coins: 50 },
  },
  waveClearCoins: [50, 75, 100],
  waveClearScore: [150, 250, 400],
  winBonusScore: 500,
  winBonusCoins: 100,
  lockConeDeg: 40, // auto-lock: nearest enemy ahead inside this half-angle
  lockMaxDist: 1000,
  bulletLife: 3, // seconds
  bulletHitRadius: 16,
  enemyBulletSpeed: 45,
  enemyBulletDamage: 12,
  enemyBulletRadius: 11,
  collisionDamage: 25, // ramming an enemy
  collisionRadius: 16,
  fighterFireRange: 700,
  fighterFireConeDeg: 30,
  fighterFireInterval: [3.2, 4.7], // seconds between shots (seeded jitter)
  // Coins from Courier mode (awarded at the end of a sortie).
  courierCoinPerRing: 10,
  courierCoinPerCenter: 5,
  courierCoinLanding: 50,
};
