// missions.js — sortie flow: which ring is next, pass detection, scoring and
// the end-of-flight breakdown. No rendering here, only rules.
import { CONFIG, SCORE, ARCADE } from './config.js';
import { buildRings, RUNWAY } from './world.js';
import { landingQuality } from './physics.js';

export function createMission(sortie) {
  return {
    sortie,
    rings: buildRings(sortie),
    ringIndex: 0,
    score: 0,
    ringsPassed: 0,
    centerPasses: 0,
    time: 0,
    started: false,
    finished: false,
    message: '',
    messageUntil: 0,
    flightLog: [],
  };
}

export function missionStart(mission, now) {
  mission.started = true;
  mission.time = 0;
  mission.message = 'Terbang! Lewati cincin 1 dari ' + mission.rings.length;
  mission.messageUntil = now + 3;
}

export function nextRing(mission) {
  return mission.rings[mission.ringIndex] || null;
}

export function missionUpdate(mission, plane, dt, now) {
  if (!mission.started || mission.finished) return [];
  const events = [];
  mission.time += dt;
  const ring = nextRing(mission);
  if (ring) {
    const dx = plane.x - ring.x;
    const dy = plane.y - ring.y;
    const dz = plane.z - ring.z;
    const dist = Math.sqrt(dx * dx + dy * dy + dz * dz);
    if (dist < CONFIG.ringPassRadius) {
      ring.passed = true;
      mission.ringIndex += 1;
      mission.ringsPassed += 1;
      const center = dist < CONFIG.ringPassRadius * 0.45;
      if (center) mission.centerPasses += 1;
      const gained = SCORE.ring + (center ? SCORE.ringCenterBonus : 0);
      mission.score += gained;
      plane.fuel = Math.min(plane.fuelCapacity, plane.fuel + CONFIG.fuelPerRing);
      mission.message = center
        ? `Cincin ${ring.index + 1} — TENGAH SEMPURNA! +${gained}`
        : `Cincin ${ring.index + 1} lewat! +${gained}  •  Bahan bakar +${CONFIG.fuelPerRing}`;
      mission.messageUntil = now + 2.5;
      mission.flightLog.push({ type: 'ring', index: ring.index, center, at: mission.time });
      events.push('ring');
      if (mission.ringIndex >= mission.rings.length) {
        mission.message = 'Semua cincin lewat! Sekarang mendarat di Landasan Elang.';
        mission.messageUntil = now + 4;
        events.push('rings-done');
      }
    }
  }
  return events;
}

// Called once when the plane touches down or crashes.
// Also computes the coins this sortie earned (rings + landing).
export function missionFinish(mission, plane) {
  mission.finished = true;
  mission.coinsEarned = mission.ringsPassed * ARCADE.courierCoinPerRing
    + mission.centerPasses * ARCADE.courierCoinPerCenter
    + (plane.landed ? ARCADE.courierCoinLanding : 0);
  const breakdown = [];
  breakdown.push({ label: 'Cincin', value: mission.ringsPassed + ' / ' + mission.rings.length, points: mission.ringsPassed * SCORE.ring });
  breakdown.push({ label: 'Tengah sempurna', value: String(mission.centerPasses), points: mission.centerPasses * SCORE.ringCenterBonus });
  let total = mission.score;
  if (plane.landed) {
    const quality = landingQuality(plane.touchdown);
    const landingPoints = Math.round(SCORE.landingBase * quality);
    breakdown.push({ label: 'Pendaratan', value: Math.round(quality * 100) + '%', points: landingPoints });
    total += landingPoints;
    const timeBonus = Math.max(0, Math.round((420 - mission.time) * SCORE.timeBonusPerSecond));
    breakdown.push({ label: 'Bonus waktu', value: Math.round(mission.time) + ' dtk', points: timeBonus });
    total += timeBonus;
    const fuelBonus = Math.round(plane.fuel * SCORE.fuelBonusPerUnit);
    breakdown.push({ label: 'Sisa bahan bakar', value: Math.round(plane.fuel) + '%', points: fuelBonus });
    total += fuelBonus;
  } else {
    breakdown.push({ label: 'Pendaratan', value: '—', points: 0 });
  }
  breakdown.push({ label: 'Koin didapat', value: `+${mission.coinsEarned}`, points: 0 });
  mission.score = total;
  mission.breakdown = breakdown;
  return breakdown;
}

export function missionHint(mission, plane) {
  const ring = nextRing(mission);
  if (!ring) return { text: 'Mendarat: roda turun (G), < 130 knot', dist: 0 };
  const dx = ring.x - plane.x, dz = ring.z - plane.z;
  const dist = Math.hypot(dx, dz);
  return { text: `Cincin ${ring.index + 1}/${mission.rings.length}`, dist: Math.round(dist) };
}
