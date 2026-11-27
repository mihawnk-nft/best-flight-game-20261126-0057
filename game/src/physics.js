// physics.js — the flight model: throttle, lift, drag, coordinated turns,
// stall, fuel and touchdown. Pure math: no canvas, no DOM, testable in Node.
import { CONFIG } from './config.js';
import { terrainHeight, isLandingZone, RUNWAY } from './world.js';

const DEG = Math.PI / 180;

export function createPlane(stats = null) {
  // `stats` comes from the garage's selected plane (planeStats()). With no
  // stats the plane is the stock Cendrawasih-1 — exactly the old numbers, so
  // Courier mode flies identically to before the garage existed.
  const s = stats || {};
  const topSpeed = s.topSpeed ?? CONFIG.maxSpeed;
  const thrust = s.thrust ?? CONFIG.maxThrustAccel;
  return {
    // Position (m) and attitude (deg). Heading 0 = north (-Z), 90 = east (+X).
    x: 0, y: RUNWAY.elevation + CONFIG.gearHeight, z: RUNWAY.length / 2 - 40,
    heading: 0, pitch: 0, roll: 0,
    speed: 0, // m/s along the nose
    verticalSpeed: 0,
    throttle: 0,
    fuel: s.fuelCapacity ?? CONFIG.fuelCapacity,
    fuelCapacity: s.fuelCapacity ?? CONFIG.fuelCapacity,
    topSpeed,
    thrust,
    // drag is tuned so level-flight terminal speed is ~topSpeed.
    drag: s.drag ?? (thrust / (topSpeed * topSpeed)),
    hp: s.maxHp ?? 100,
    maxHp: s.maxHp ?? 100,
    gearDown: true,
    onGround: true,
    engineOut: false,
    damage: 0,
    crashed: false,
    landed: false,
    stalled: false,
    touchdown: null, // filled on landing: {vs, speed, bank, centerOffset}
  };
}

export function forwardVector(plane) {
  const h = plane.heading * DEG;
  const p = plane.pitch * DEG;
  return {
    x: Math.sin(h) * Math.cos(p),
    y: Math.sin(p),
    z: -Math.cos(h) * Math.cos(p),
  };
}

// One fixed step. `input` = {pitch: -1..1, roll: -1..1, throttle: -1..1 delta,
// throttleSet: 0..1 | null, brake: bool}. Returns events: [] of strings.
export function stepPlane(plane, input, dt) {
  const events = [];
  if (plane.crashed || plane.landed) return events;

  // Throttle: W/S nudge it, Shift/Ctrl slam it.
  if (typeof input.throttleSet === 'number') {
    plane.throttle = Math.max(0, Math.min(1, input.throttleSet));
  } else if (input.throttle) {
    plane.throttle = Math.max(0, Math.min(1, plane.throttle + input.throttle * dt * 0.7));
  }
  if (plane.fuel <= 0) {
    if (!plane.engineOut) { plane.engineOut = true; events.push('engine-out'); }
    plane.throttle = 0;
  }

  // Target attitude from stick; the wing answers slower when slow.
  const authority = Math.min(1, Math.max(0.25, plane.speed / 45));
  const targetPitch = input.pitch * CONFIG.maxPitchDeg * authority;
  const targetRoll = input.roll * CONFIG.maxBankDeg * authority;
  const pitchRate = CONFIG.pitchRate * dt;
  const rollRate = CONFIG.rollRate * dt;
  plane.pitch += Math.max(-pitchRate, Math.min(pitchRate, targetPitch - plane.pitch));
  plane.roll += Math.max(-rollRate, Math.min(rollRate, targetRoll - plane.roll));
  plane.pitch = Math.max(-CONFIG.maxPitchDeg, Math.min(CONFIG.maxPitchDeg, plane.pitch));
  plane.roll = Math.max(-CONFIG.maxBankDeg, Math.min(CONFIG.maxBankDeg, plane.roll));

  // Coordinated turn: bank turns the nose. Positive roll = bank right = heading
  // increases (north 0 -> east 90).
  const turnRate = (CONFIG.gravity * Math.tan(plane.roll * DEG)) / Math.max(plane.speed, 12);
  plane.heading = (plane.heading + turnRate * dt / DEG + 360) % 360;

  // Speed: thrust minus drag, plus a gravity component on the flight path.
  const thrust = plane.throttle * plane.thrust * (plane.onGround ? 1.15 : 1);
  const drag = plane.drag * plane.speed * plane.speed;
  const slope = CONFIG.gravity * Math.sin(plane.pitch * DEG);
  let accel = thrust - drag - slope;
  if (plane.onGround && input.brake) accel -= 14;
  plane.speed = Math.max(0, plane.speed + accel * dt);
  // Level-flight speed cap at the plane's top speed (diving can exceed it).
  // Stock plane: terminal speed ~93.5 < 96, so this never binds in Courier.
  if (plane.speed > plane.topSpeed && plane.pitch < 5 && !plane.onGround) {
    plane.speed = plane.topSpeed;
  }

  // Lift: enough to fly above stall speed; below it the wing gives up.
  plane.stalled = plane.speed < CONFIG.stallSpeed && !plane.onGround;
  const liftFactor = Math.min(1, plane.speed / CONFIG.stallSpeed);
  const climb = plane.speed * Math.sin(plane.pitch * DEG) * (plane.onGround ? 0 : liftFactor);
  const sink = plane.stalled ? (CONFIG.stallSpeed - plane.speed) * 0.55 : 0.4;
  plane.verticalSpeed = climb - sink * (plane.onGround ? 0 : 1);
  if (plane.onGround && plane.speed > 34 && plane.pitch > 4) {
    plane.onGround = false;
    events.push('takeoff');
  }

  // Move.
  const fwd = forwardVector(plane);
  plane.x += fwd.x * plane.speed * dt;
  plane.z += fwd.z * plane.speed * dt;
  plane.y += plane.verticalSpeed * dt;

  // Fuel burn.
  plane.fuel = Math.max(0, plane.fuel - (CONFIG.fuelDrainIdle + plane.throttle * CONFIG.fuelDrainFull) * dt);

  // Ground / sea contact.
  const ground = terrainHeight(plane.x, plane.z);
  const clearance = plane.y - ground;
  if (clearance <= CONFIG.gearHeight) {
    plane.y = ground + CONFIG.gearHeight;
    const vs = Math.abs(plane.verticalSpeed);
    const onRunway = isLandingZone(plane.x, plane.z);
    const gentle = vs <= CONFIG.maxLandingVs
      && plane.speed <= CONFIG.maxLandingSpeed
      && Math.abs(plane.roll) <= CONFIG.maxLandingBankDeg
      && plane.speed > 12;
    if (onRunway && gentle && !plane.onGround) {
      plane.onGround = true;
      plane.landed = true;
      plane.touchdown = {
        vs: plane.verticalSpeed,
        speed: plane.speed,
        bank: plane.roll,
        centerOffset: Math.abs(plane.x - RUNWAY.centerX),
      };
      events.push('landed');
    } else if (!plane.onGround) {
      plane.crashed = true;
      events.push(ground < 0.5 ? 'ditched' : 'crashed');
    } else {
      plane.onGround = true;
      plane.verticalSpeed = 0;
    }
  }
  return events;
}

// Landing quality 0..1: soft, slow, centred, wings level.
export function landingQuality(touchdown) {
  if (!touchdown) return 0;
  const vsScore = Math.max(0, 1 - Math.abs(touchdown.vs) / CONFIG.maxLandingVs);
  const speedScore = Math.max(0, 1 - Math.max(0, touchdown.speed - 45) / 30);
  const centerScore = Math.max(0, 1 - touchdown.centerOffset / (RUNWAY.width / 2));
  const bankScore = Math.max(0, 1 - Math.abs(touchdown.bank) / CONFIG.maxLandingBankDeg);
  return (vsScore * 0.4 + speedScore * 0.2 + centerScore * 0.25 + bankScore * 0.15);
}
