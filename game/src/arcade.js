// arcade.js — Arcade combat mode: waves of enemy planes, shooting, auto-lock,
// homing missiles, HP, score and coins. Pure rules + math, no canvas: the
// renderer draws enemies/bullets, hud.js draws the Arcade panel.
// Enemy spawns and behaviour use a seeded RNG (mulberry32, seed per wave),
// so a run is reproducible from the same inputs.
import { ARCADE } from './config.js';
import { mulberry32 } from './random.js';
import { forwardVector } from './physics.js';

const DEG = Math.PI / 180;

function dist3(a, b) {
  const dx = a.x - b.x, dy = a.y - b.y, dz = a.z - b.z;
  return Math.sqrt(dx * dx + dy * dy + dz * dz);
}

function headingToward(from, to) {
  const dx = to.x - from.x, dz = to.z - from.z;
  return (Math.atan2(dx, -dz) / DEG + 360) % 360;
}

function angleDiff(a, b) {
  let d = (a - b + 540) % 360 - 180;
  return d;
}

export function createArcade() {
  return {
    wave: 0, // 0-based; waveState 'intro' counts down, then 'fighting'
    waveState: 'intro',
    waveTimer: ARCADE.waveIntroSeconds,
    enemies: [],
    bullets: [], // player shots {x,y,z,vx,vy,vz,life,damage,kind,target}
    ebullets: [], // enemy shots {x,y,z,vx,vy,vz,life}
    explosions: [], // kill fireballs {x,y,z,age,life,parts[]}; drawn by render.js
    lock: null, // the auto-locked enemy (or null)
    score: 0,
    killScore: 0,
    bonusScore: 0,
    coins: 0,
    kills: 0,
    shotsFired: 0,
    fireCooldown: 0,
    rng: mulberry32(ARCADE.seedBase),
    message: 'MODE ARCADE — hancurkan semua musuh!',
    messageUntil: 0,
    finished: false,
    won: false,
    breakdown: null,
    time: 0,
  };
}

function spawnWave(arcade, plane) {
  const waveDef = ARCADE.waves[arcade.wave];
  const rng = mulberry32(ARCADE.seedBase + arcade.wave * 7919);
  arcade.rng = rng;
  const list = [];
  const mk = (type, i) => {
    const spec = ARCADE.enemy[type];
    // Ahead of the runway, spread across the sky so the player must hunt.
    const x = (rng() - 0.5) * 900;
    const z = -500 - rng() * 500;
    const y = 110 + rng() * 120;
    const e = {
      type, x, y, z,
      heading: headingToward({ x, y, z }, { x: plane.x, y: plane.y, z: plane.z }),
      speed: spec.speed * (0.9 + rng() * 0.2),
      hp: spec.hp, maxHp: spec.hp,
      weavePhase: rng() * Math.PI * 2,
      weaveAmp: 12 + rng() * 14, // deg of heading weave
      fireTimer: 2 + rng() * 2,
      alive: true,
      hitFlash: 0,
    };
    list.push(e);
  };
  for (let i = 0; i < waveDef.drones; i++) mk('drone', i);
  for (let i = 0; i < waveDef.fighters; i++) mk('fighter', i);
  arcade.enemies = list;
}

export function arcadeStart(arcade, now) {
  arcade.message = 'MODE ARCADE — hancurkan semua musuh!';
  arcade.messageUntil = now + 3;
}

// Explosion on a kill: fireball + smoke + debris, built from the arcade's
// seeded RNG so the same kill always bursts the same way. Parts carry their
// own velocity; arcadeUpdate moves them, render.js draws them.
export function spawnExplosion(arcade, x, y, z) {
  const rng = arcade.rng;
  const parts = [];
  const mk = (kind, n, rMin, rMax, sMin, sMax, vMin, vMax) => {
    for (let i = 0; i < n; i++) {
      const th = rng() * Math.PI * 2;
      const ph = Math.acos(rng() * 2 - 1);
      const r = rMin + rng() * (rMax - rMin);
      const ox = Math.sin(ph) * Math.cos(th) * r;
      const oy = Math.cos(ph) * r * 0.7;
      const oz = Math.sin(ph) * Math.sin(th) * r;
      const v = vMin + rng() * (vMax - vMin);
      const inv = r || 1;
      parts.push({
        x: x + ox, y: y + oy, z: z + oz,
        vx: (ox / inv) * v, vy: (oy / inv) * v + (kind === 'smoke' ? 6 : 0), vz: (oz / inv) * v,
        size: sMin + rng() * (sMax - sMin),
        kind, tone: Math.floor(rng() * 3),
      });
    }
  };
  mk('fire', 12, 2, 12, 5, 10, 8, 22);
  mk('smoke', 8, 6, 18, 9, 15, 3, 9);
  mk('debris', 8, 2, 8, 2, 4, 22, 42);
  return { x, y, z, age: 0, life: 1.1, parts };
}

function updateLock(arcade, plane) {
  const fwd = forwardVector(plane);
  let best = null, bestDist = Infinity;
  for (const e of arcade.enemies) {
    if (!e.alive) continue;
    const dx = e.x - plane.x, dy = e.y - plane.y, dz = e.z - plane.z;
    const d = Math.sqrt(dx * dx + dy * dy + dz * dz);
    if (d > ARCADE.lockMaxDist) continue;
    const dot = (dx * fwd.x + dy * fwd.y + dz * fwd.z) / (d || 1);
    const ang = Math.acos(Math.max(-1, Math.min(1, dot))) / DEG;
    if (ang < ARCADE.lockConeDeg && d < bestDist) { best = e; bestDist = d; }
  }
  arcade.lock = best;
}

function fireWeapon(arcade, plane, weapon) {
  const fwd = forwardVector(plane);
  const speed = plane.speed + weapon.bulletSpeed;
  const b = {
    x: plane.x + fwd.x * 10, y: plane.y + fwd.y * 10, z: plane.z + fwd.z * 10,
    vx: fwd.x * speed, vy: fwd.y * speed, vz: fwd.z * speed,
    life: ARCADE.bulletLife, damage: weapon.damage, kind: weapon.kind,
    target: weapon.kind === 'missile' ? arcade.lock : null,
  };
  arcade.bullets.push(b);
  arcade.shotsFired += 1;
  arcade.fireCooldown = weapon.cooldown;
  return weapon.kind === 'missile' ? 'missile' : 'shoot';
}

// One step. `fireHeld` = Space (or mouse) held this frame. Returns events:
// 'shoot' | 'missile' | 'hit' | 'kill' | 'player-hit' | 'wave-clear' |
// 'won' | 'shot-down'.
export function arcadeUpdate(arcade, plane, weapon, dt, now, fireHeld, audio) {
  if (arcade.finished) return [];
  const events = [];
  arcade.time += dt;
  // Explosions age in every wave state, so a last kill's fireball finishes
  // during the 'clear'/'intro' pause instead of freezing mid-air.
  for (const ex of arcade.explosions) {
    ex.age += dt;
    for (const p of ex.parts) { p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; }
  }
  arcade.explosions = arcade.explosions.filter((ex) => ex.age <= ex.life);
  arcade.fireCooldown = Math.max(0, arcade.fireCooldown - dt);

  if (arcade.waveState === 'intro') {
    arcade.waveTimer -= dt;
    if (arcade.waveTimer <= 0) {
      spawnWave(arcade, plane);
      const n = arcade.enemies.length;
      arcade.message = `WAVE ${arcade.wave + 1} — ${n} musuh!`;
      arcade.messageUntil = now + 2.5;
      arcade.waveState = 'fighting';
    }
    return events;
  }
  if (arcade.waveState === 'clear') {
    arcade.waveTimer -= dt;
    if (arcade.waveTimer <= 0) {
      arcade.wave += 1;
      if (arcade.wave >= ARCADE.waves.length) {
        arcade.finished = true;
        arcade.won = true;
        arcade.score += ARCADE.winBonusScore;
        arcade.bonusScore += ARCADE.winBonusScore;
        arcade.coins += ARCADE.winBonusCoins;
        events.push('won');
        return events;
      }
      arcade.waveState = 'intro';
      arcade.waveTimer = ARCADE.waveIntroSeconds;
      arcade.message = `WAVE ${arcade.wave + 1} siap...`;
      arcade.messageUntil = now + 2;
    }
    return events;
  }

  // Fighting.
  updateLock(arcade, plane);

  if (fireHeld && arcade.fireCooldown <= 0) {
    events.push(fireWeapon(arcade, plane, weapon));
  }

  // Player bullets / missiles.
  for (const b of arcade.bullets) {
    if (b.kind === 'missile' && b.target && b.target.alive) {
      // Homing: steer velocity toward the locked target.
      const dx = b.target.x - b.x, dy = b.target.y - b.y, dz = b.target.z - b.z;
      const d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1;
      const sp = Math.sqrt(b.vx * b.vx + b.vy * b.vy + b.vz * b.vz);
      const steer = Math.min(1, 2.6 * dt); // turn rate
      b.vx += ((dx / d) * sp - b.vx) * steer;
      b.vy += ((dy / d) * sp - b.vy) * steer;
      b.vz += ((dz / d) * sp - b.vz) * steer;
    }
    b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
    b.life -= dt;
  }
  arcade.bullets = arcade.bullets.filter((b) => b.life > 0);

  // Bullet vs enemy.
  for (const b of arcade.bullets) {
    if (b.life <= 0) continue;
    for (const e of arcade.enemies) {
      if (!e.alive) continue;
      if (dist3(b, e) < ARCADE.bulletHitRadius) {
        e.hp -= b.damage;
        e.hitFlash = 0.18;
        b.life = 0;
        events.push('hit');
        if (e.hp <= 0) {
          e.alive = false;
          arcade.kills += 1;
          const spec = ARCADE.enemy[e.type];
          arcade.score += spec.score;
          arcade.killScore += spec.score;
          arcade.coins += spec.coins;
          arcade.explosions.push(spawnExplosion(arcade, e.x, e.y, e.z));
          arcade.message = e.type === 'fighter'
            ? `Fighter jatuh! +${spec.score}  •  +${spec.coins} koin`
            : `Drone jatuh! +${spec.score}  •  +${spec.coins} koin`;
          arcade.messageUntil = now + 2;
          events.push('kill');
        }
        break;
      }
    }
  }
  arcade.bullets = arcade.bullets.filter((b) => b.life > 0);

  // Enemies: weave, turn toward the player, fighters shoot back.
  for (const e of arcade.enemies) {
    if (!e.alive) continue;
    e.hitFlash = Math.max(0, e.hitFlash - dt);
    const desired = headingToward(e, plane)
      + Math.sin(arcade.time * 0.6 + e.weavePhase) * e.weaveAmp;
    let dh = angleDiff(desired, e.heading);
    const turn = Math.max(-18 * dt, Math.min(18 * dt, dh));
    e.heading = (e.heading + turn + 360) % 360;
    const f = {
      x: Math.sin(e.heading * DEG),
      y: 0,
      z: -Math.cos(e.heading * DEG),
    };
    e.x += f.x * e.speed * dt;
    e.z += f.z * e.speed * dt;
    e.y += Math.sin(arcade.time * 0.9 + e.weavePhase) * 6 * dt;
    e.y = Math.max(60, Math.min(320, e.y));
    // Keep them in the arena: steer back toward the centre if too far out.
    if (Math.hypot(e.x, e.z) > 2100) {
      e.heading = (headingToward(e, { x: 0, y: e.y, z: 0 }) + 360) % 360;
    }
    // Ram the player.
    if (dist3(e, plane) < ARCADE.collisionRadius) {
      e.alive = false;
      arcade.explosions.push(spawnExplosion(arcade, e.x, e.y, e.z));
      plane.hp = Math.max(0, plane.hp - ARCADE.collisionDamage);
      arcade.message = `Tabrakan! -${ARCADE.collisionDamage} HP`;
      arcade.messageUntil = now + 2;
      events.push('player-hit');
    }
    // Fighters shoot slow projectiles at the player's position.
    if (e.type === 'fighter') {
      e.fireTimer -= dt;
      const d = dist3(e, plane);
      if (e.fireTimer <= 0 && d < ARCADE.fighterFireRange) {
        const dx = plane.x - e.x, dy = plane.y - e.y, dz = plane.z - e.z;
        const dl = d || 1;
        // Only fire when roughly facing the player.
        const ef = { x: Math.sin(e.heading * DEG), y: 0, z: -Math.cos(e.heading * DEG) };
        const dot = (dx * ef.x + dz * ef.z) / dl;
        if (dot > Math.cos(ARCADE.fighterFireConeDeg * DEG)) {
          arcade.ebullets.push({
            x: e.x, y: e.y, z: e.z,
            vx: (dx / dl) * ARCADE.enemyBulletSpeed,
            vy: (dy / dl) * ARCADE.enemyBulletSpeed,
            vz: (dz / dl) * ARCADE.enemyBulletSpeed,
            life: 8,
          });
        }
        e.fireTimer = ARCADE.fighterFireInterval[0]
          + arcade.rng() * (ARCADE.fighterFireInterval[1] - ARCADE.fighterFireInterval[0]);
      }
    }
  }

  // Enemy bullets vs player.
  for (const b of arcade.ebullets) {
    b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
    b.life -= dt;
    if (b.life > 0 && dist3(b, plane) < ARCADE.enemyBulletRadius) {
      b.life = 0;
      plane.hp = Math.max(0, plane.hp - ARCADE.enemyBulletDamage);
      arcade.message = `Kena tembak! -${ARCADE.enemyBulletDamage} HP`;
      arcade.messageUntil = now + 2;
      events.push('player-hit');
    }
  }
  arcade.ebullets = arcade.ebullets.filter((b) => b.life > 0);

  if (plane.hp <= 0) {
    arcade.finished = true;
    arcade.won = false;
    events.push('shot-down');
    return events;
  }

  // Wave cleared?
  if (arcade.enemies.length > 0 && arcade.enemies.every((e) => !e.alive)) {
    const ci = ARCADE.waveClearCoins[arcade.wave];
    const si = ARCADE.waveClearScore[arcade.wave];
    arcade.score += si;
    arcade.bonusScore += si;
    arcade.coins += ci;
    arcade.message = `WAVE ${arcade.wave + 1} BERSIH! +${si}  •  +${ci} koin`;
    arcade.messageUntil = now + 2.5;
    arcade.waveState = 'clear';
    arcade.waveTimer = ARCADE.waveClearPause;
    events.push('wave-clear');
  }
  return events;
}

// Called once when the Arcade run ends (win, shot down, or crash).
export function arcadeFinish(arcade, plane) {
  const rows = [
    { label: 'Musuh jatuh', value: String(arcade.kills), points: arcade.killScore },
    { label: 'Bonus wave & menang', value: arcade.won ? '3/3' : `${arcade.wave}/3`, points: arcade.bonusScore },
    { label: 'Tembakan', value: String(arcade.shotsFired), points: 0 },
    { label: 'Koin didapat', value: `+${arcade.coins}`, points: 0 },
  ];
  arcade.breakdown = rows;
  return rows;
}

export function arcadeHint(arcade, plane) {
  const left = arcade.enemies.filter((e) => e.alive).length;
  if (arcade.waveState === 'intro') return { text: `Wave ${arcade.wave + 1} datang...`, dist: 0 };
  if (arcade.waveState === 'clear') return { text: 'Wave bersih! Siap-siap...', dist: 0 };
  return { text: `Musuh tersisa: ${left}  •  Wave ${arcade.wave + 1}/3`, dist: 0 };
}
