// shots.js — deterministic poses for the entry's screenshots. Each pose sets the
// plane and mission to a photogenic moment; the game then renders frozen, so
// every screenshot is a real render of the game's own code, not a mockup.
import { CONFIG } from './config.js';
import { createMission, missionStart } from './missions.js';
import { createPlane } from './physics.js';
import { createArcade, spawnExplosion } from './arcade.js';
import { paintById } from './garage.js';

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
    game.mode = 'courier';
    game.coins = 350;
    plane.x = 0;
    plane.y = 6 + CONFIG.gearHeight;
    plane.z = 230;
    plane.heading = 0;
    plane.speed = 0;
    plane.throttle = 0;
    plane.onGround = true;
    return;
  }

  if (name === 'arcade') {
    // Arcade combat: wave 1 in progress, three enemies ahead, the middle one
    // locked, tracers in the air, HP bar showing a hit taken.
    game.state = 'flying';
    game.mode = 'arcade';
    game.coins = 350;
    posePlane(plane, 0, 140, 100, 0, 62, 0.8, 1, -4);
    plane.hp = 82;
    const arcade = createArcade();
    arcade.waveState = 'fighting';
    arcade.wave = 0;
    arcade.score = 150;
    arcade.coins = 50;
    arcade.kills = 1;
    arcade.message = 'Drone jatuh! +100  •  +25 koin';
    arcade.messageUntil = 103;
    const mk = (type, x, y, z, heading) => ({
      type, x, y, z, heading,
      speed: type === 'fighter' ? 52 : 38,
      hp: type === 'fighter' ? 4 : 2, maxHp: type === 'fighter' ? 4 : 2,
      weavePhase: 0, weaveAmp: 12, fireTimer: 3, alive: true, hitFlash: 0,
    });
    arcade.enemies = [
      mk('drone', -130, 150, -40, 180),
      mk('fighter', 90, 150, -120, 175),
      mk('drone', 200, 170, -220, 185),
    ];
    arcade.enemies[1].hp = 2; // fighter already hit once — HP ticks show
    arcade.lock = arcade.enemies[1];
    arcade.bullets = [
      { x: 0, y: 141, z: -40, vx: 0, vy: 0, vz: -220, life: 2, damage: 1, kind: 'bullet', target: null },
      { x: 6, y: 140, z: -110, vx: 0, vy: 0, vz: -220, life: 2, damage: 1, kind: 'bullet', target: null },
    ];
    arcade.ebullets = [
      { x: -40, y: 148, z: -120, vx: 4, vy: -1, vz: 45, life: 5 },
    ];
    game.arcade = arcade;
    return;
  }

  if (name === 'arcade-kill') {
    // The kill moment: the locked fighter is mid-explosion (fireball +
    // smoke + debris), player tracers still streaming toward it, one more
    // fighter locked behind it and a drone on the flank. Wave 2/3, so
    // fighters exist here; score/coins match the real kill values
    // (drone 100/+25, fighter 200/+50).
    game.state = 'flying';
    game.mode = 'arcade';
    game.coins = 350;
    posePlane(plane, 0, 140, 100, 0, 62, 0.8, 1, -4);
    plane.hp = 82;
    const arcade = createArcade();
    arcade.waveState = 'fighting';
    arcade.wave = 1;
    arcade.score = 300;
    arcade.coins = 75;
    arcade.kills = 2;
    arcade.message = 'Fighter jatuh! +200  •  +50 koin';
    arcade.messageUntil = 103;
    const mk = (type, x, y, z, heading) => ({
      type, x, y, z, heading,
      speed: type === 'fighter' ? 52 : 38,
      hp: type === 'fighter' ? 4 : 2, maxHp: type === 'fighter' ? 4 : 2,
      weavePhase: 0, weaveAmp: 12, fireTimer: 3, alive: true, hitFlash: 0,
    });
    const dead = mk('fighter', 70, 155, -80, 175);
    dead.alive = false;
    dead.hp = 0;
    arcade.enemies = [
      dead,
      mk('fighter', -70, 165, -200, 185),
      mk('drone', 180, 145, -220, 190),
    ];
    arcade.lock = arcade.enemies[1];
    const ex = spawnExplosion(arcade, 70, 155, -80);
    ex.age = 0.35; // mid-burst: fireball big, smoke forming, debris out
    arcade.explosions = [ex];
    arcade.bullets = [
      { x: 12, y: 143, z: 40, vx: 0, vy: 0, vz: -220, life: 2, damage: 1, kind: 'bullet', target: null },
      { x: 30, y: 147, z: -10, vx: 0, vy: 0, vz: -220, life: 2, damage: 1, kind: 'bullet', target: null },
      { x: 52, y: 151, z: -50, vx: 0, vy: 0, vz: -220, life: 2, damage: 5, kind: 'missile', target: null },
    ];
    arcade.ebullets = [
      { x: -40, y: 148, z: -120, vx: 4, vy: -1, vz: 45, life: 5 },
    ];
    game.arcade = arcade;
    return;
  }

  if (name === 'garage') {
    // Garage with a mid-progress save: two planes, two weapons, three paints
    // owned; Elang Laut + Senapan Mesin + Emas selected; 1.250 coins.
    game.state = 'garage';
    game.coins = 1250;
    game.garage = {
      planesOwned: ['cendrawasih', 'elang-laut'],
      weaponsOwned: ['meriam', 'senapan'],
      paintsOwned: ['merah-putih', 'biru-langit', 'emas'],
      plane: 'elang-laut',
      weapon: 'senapan',
      paint: 'emas',
    };
    game.paint = paintById('emas');
    game.garageSel = { section: 0, index: 1 };
    game.garageMsg = '';
    return;
  }

  if (name === 'paint') {
    // Gold-painted plane mid-flight (Courier, ring 2 ahead) — the paint is
    // visible on the wings, fin and cheatline.
    game.state = 'flying';
    game.mode = 'courier';
    game.coins = 1250;
    game.garage.paint = 'emas';
    game.paint = paintById('emas');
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
