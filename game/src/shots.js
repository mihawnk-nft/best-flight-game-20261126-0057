// shots.js — deterministic poses for the entry's screenshots. Each pose sets the
// plane and mission to a photogenic moment; the game then renders frozen, so
// every screenshot is a real render of the game's own code, not a mockup.
import { CONFIG } from './config.js';
import { createMission, missionStart } from './missions.js';
import { createPlane } from './physics.js';

function posePlane(plane, x, y, z, heading, speed, throttle, pitch, roll) {
  plane.x = x; plane.y = y; plane.z = z;
  plane.heading = heading;
  plane.speed = speed;
  plane.throttle = throttle;
  plane.pitch = pitch;
  plane.roll = roll;
  plane.onGround = false;
  plane.verticalSpeed = 0;
  plane.gearDown = true;
  plane.fuel = 78;
}

export function applyShot(game, name) {
  const plane = game.plane;
  const sortie = game.sorties[0];
  const mission = createMission(sortie);
  game.mission = mission;
  game.frozen = true;
  const now = 100; // fixed clock so banners and blink are stable

  if (name === 'start') {
    // Parked on the runway, title screen over the world.
    game.state = 'title';
    game.selected = 0;
    plane.x = 0;
    plane.y = 6 + CONFIG.gearHeight;
    plane.z = 230;
    plane.heading = 0;
    plane.speed = 0;
    plane.throttle = 0;
    plane.onGround = true;
    return;
  }

  if (name === 'play') {
    // Mid-flight, chasing ring 2 with the runway island behind.
    // Heading is offset from the ring bearing so the ring sits beside the
    // plane in frame instead of dead-centre behind the fuselage.
    game.state = 'flying';
    posePlane(plane, 250, 112, -600, -5, 58, 0.75, 2, -8);
    mission.started = true;
    mission.ringIndex = 1;
    mission.ringsPassed = 1;
    mission.rings[0].passed = true;
    mission.score = 100;
    mission.time = 42;
    mission.message = 'Cincin 1 lewat! +100  •  Bahan bakar +6';
    mission.messageUntil = 103;
    return;
  }

  if (name === 'ring') {
    // About to thread ring 4, gold ring big in frame.
    game.state = 'flying';
    posePlane(plane, 879, 190, -331, 158, 60, 0.8, 1, -6);
    mission.started = true;
    mission.ringIndex = 3;
    mission.ringsPassed = 3;
    mission.rings[0].passed = true;
    mission.rings[1].passed = true;
    mission.rings[2].passed = true;
    mission.score = 350;
    mission.time = 96;
    mission.message = 'Cincin 3 lewat! +100  •  Bahan bakar +6';
    mission.messageUntil = 103;
    return;
  }

  if (name === 'land') {
    // Final approach: runway dead ahead, gear down, low and slow.
    // Posed further back than a real touchdown so the runway threshold
    // clears the horizon gauge at the bottom of the frame.
    game.state = 'flying';
    posePlane(plane, 8, 72, 520, 0, 48, 0.35, -3, 0);
    plane.verticalSpeed = -2.5;
    plane.gearDown = true;
    mission.started = true;
    mission.ringIndex = 8;
    mission.ringsPassed = 8;
    for (const r of mission.rings) r.passed = true;
    mission.score = 850;
    mission.time = 210;
    mission.message = 'Semua cincin lewat! Sekarang mendarat di Landasan Elang.';
    mission.messageUntil = 104;
    return;
  }

  // Unknown shot name: fall back to the title.
  game.state = 'title';
}
