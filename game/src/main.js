// main.js — bootstrap and game loop for Langit Nusantara (Sky Courier).
// Owns the state machine (title -> garage / flying -> paused / ended), wires
// input, physics, missions, arcade, garage, audio and the renderer together.
import { CONFIG, SORTIES } from './config.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { createPlane, stepPlane } from './physics.js';
import { createMission, missionStart, missionUpdate, missionFinish } from './missions.js';
import { createArcade, arcadeStart, arcadeUpdate, arcadeFinish } from './arcade.js';
import { loadGarage, loadCoins, saveCoins, earnCoins, planeStats, weaponById, paintById, buyOrSelect, PLANES, WEAPONS, PAINTS } from './garage.js';
import { createCamera, drawWorld } from './render.js';
import { drawHud, drawTitle, drawGarage, drawEndScreen } from './hud.js';
import { applyShot } from './shots.js';

const W = 1280;
const H = 800;

const canvas = document.getElementById('game');
canvas.width = W;
canvas.height = H;
const ctx = canvas.getContext('2d');

const input = createInput(canvas);
const audio = createAudio();

const game = {
  sorties: SORTIES,
  selected: 0,
  mode: 'courier', // courier | arcade
  state: 'title', // title | garage | flying | paused | ended
  plane: createPlane(),
  mission: createMission(SORTIES[0]),
  arcade: null,
  camera: createCamera(),
  time: 0,
  frozen: false, // screenshot poses: render only, never simulate
  endReason: '',
  garage: loadGarage(),
  coins: loadCoins(),
  paint: paintById(loadGarage().paint),
  garageSel: { section: 0, index: 0 },
  garageMsg: '',
  garageMsgGood: true,
  titleRegions: [],
  garageRegions: [],
};

// Test/debug hook: the headless playtest reads game state through this.
window.__game = game;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
if (shot) {
  applyShot(game, shot);
}

function refreshPaint() {
  game.paint = paintById(game.garage.paint);
}

function startSortie(index) {
  game.mode = 'courier';
  game.selected = index;
  game.plane = createPlane(planeStats(game.garage));
  game.mission = createMission(SORTIES[index]);
  game.arcade = null;
  game.state = 'flying';
  missionStart(game.mission, game.time);
  audio.unlock();
  audio.click();
}

function startArcade() {
  game.mode = 'arcade';
  game.plane = createPlane(planeStats(game.garage));
  game.mission = createMission(SORTIES[0]); // dummy: HUD/world use arcade in this mode
  game.arcade = createArcade();
  game.state = 'flying';
  arcadeStart(game.arcade, game.time);
  audio.unlock();
  audio.click();
}

function startSelectedMode() {
  if (game.mode === 'arcade') startArcade();
  else startSortie(game.selected);
}

function openGarage() {
  game.state = 'garage';
  game.garageMsg = '';
  refreshPaint();
  audio.click();
}

function backToTitle() {
  game.plane = createPlane(planeStats(game.garage));
  game.mission = createMission(SORTIES[game.selected]);
  game.arcade = null;
  game.state = 'title';
  audio.click();
}

function garageAction(kind, id) {
  // Move the keyboard cursor to the clicked row, then buy-or-select it.
  const list = kind === 'plane' ? PLANES : kind === 'weapon' ? WEAPONS : PAINTS;
  const idx = list.findIndex((x) => x.id === id);
  if (idx >= 0) {
    game.garageSel = { section: kind === 'plane' ? 0 : kind === 'weapon' ? 1 : 2, index: idx };
  }
  const res = buyOrSelect(game.garage, kind, id, game.coins);
  if (res.ok && res.reason === 'bought') {
    game.coins -= res.spent;
    saveCoins(game.coins);
    game.garageMsg = `Dibeli! ${list.find((x) => x.id === id).name} sekarang dipakai.`;
    game.garageMsgGood = true;
    audio.coin();
  } else if (res.ok && res.reason === 'selected') {
    game.garageMsg = `${list.find((x) => x.id === id).name} dipilih.`;
    game.garageMsgGood = true;
    audio.click();
  } else if (res.ok) {
    game.garageMsg = 'Sudah dipakai.';
    game.garageMsgGood = true;
  } else if (res.reason === 'poor') {
    game.garageMsg = 'Koin kurang! Main Arcade / Kurir dulu buat nabung.';
    game.garageMsgGood = false;
    audio.hit();
  }
  refreshPaint();
}

function garageConfirm() {
  const { section, index } = game.garageSel;
  const item = section === 0 ? PLANES[index] : section === 1 ? WEAPONS[index] : PAINTS[index];
  if (!item) return;
  garageAction(section === 0 ? 'plane' : section === 1 ? 'weapon' : 'paint', item.id);
}

function handleEvents(events, inputState) {
  for (const e of events) {
    if (e === 'ring') audio.ring();
    if (e === 'takeoff') {
      game.mission.message = 'Lepas landas! Ikuti cincin emas.';
      game.mission.messageUntil = game.time + 3;
    }
    if (e === 'engine-out') {
      game.mission.message = 'Bahan bakar habis — meluncur ke landasan!';
      game.mission.messageUntil = game.time + 4;
    }
    if (e === 'landed') {
      if (game.mode === 'arcade') {
        // Arcade never ends on landing: roll on and take off again.
        game.plane.landed = false;
        game.arcade.message = 'Mendarat — lepas landas lagi, musuh masih ada!';
        game.arcade.messageUntil = game.time + 2.5;
        continue;
      }
      missionFinish(game.mission, game.plane);
      game.coins = earnCoins(game.mission.coinsEarned);
      audio.touchdown();
      game.state = 'ended';
    }
    if (e === 'crashed' || e === 'ditched') {
      game.endReason = e;
      if (game.mode === 'arcade') {
        arcadeFinish(game.arcade, game.plane);
        game.coins = earnCoins(game.arcade.coins);
      } else {
        missionFinish(game.mission, game.plane);
        game.coins = earnCoins(game.mission.coinsEarned);
      }
      audio.crash();
      game.state = 'ended';
    }
  }
}

function handleArcadeEvents(events) {
  for (const e of events) {
    // A crash in the same frame already ended the run — never pay coins twice.
    if (game.state !== 'flying') break;
    if (e === 'shoot') audio.shoot();
    if (e === 'missile') audio.missile();
    if (e === 'hit') audio.hit();
    if (e === 'kill') audio.explosion();
    if (e === 'player-hit') audio.hit();
    if (e === 'wave-clear') audio.coin();
    if (e === 'won' || e === 'shot-down') {
      arcadeFinish(game.arcade, game.plane);
      game.coins = earnCoins(game.arcade.coins);
      if (e === 'won') audio.coin();
      else audio.crash();
      game.state = 'ended';
    }
  }
}

function update(dt, inputState) {
  const plane = game.plane;
  const pressed = inputState.pressed;

  if (game.state === 'title') {
    if (pressed.has('confirm')) { startSelectedMode(); return; }
    if (pressed.has('restart')) { startSelectedMode(); return; }
    if (pressed.has('gear')) { openGarage(); return; }
    // ←/→ or A/D switch mode (edge-triggered, one switch per press).
    if (pressed.has('rollLeft')) { game.mode = 'courier'; audio.click(); return; }
    if (pressed.has('rollRight')) { game.mode = 'arcade'; audio.click(); return; }
    return;
  }
  if (game.state === 'garage') {
    if (pressed.has('pause') || pressed.has('gear')) { backToTitle(); return; }
    if (pressed.has('confirm') || pressed.has('brake')) { garageConfirm(); return; }
    // ↑/↓ move within the section, ←/→ switch section.
    const counts = [PLANES.length, WEAPONS.length, PAINTS.length];
    if (pressed.has('pitchDown')) {
      game.garageSel.index = (game.garageSel.index - 1 + counts[game.garageSel.section]) % counts[game.garageSel.section];
      audio.click();
      return;
    }
    if (pressed.has('pitchUp')) {
      game.garageSel.index = (game.garageSel.index + 1) % counts[game.garageSel.section];
      audio.click();
      return;
    }
    if (pressed.has('rollLeft')) {
      game.garageSel.section = (game.garageSel.section + 2) % 3;
      game.garageSel.index = 0;
      audio.click();
      return;
    }
    if (pressed.has('rollRight')) {
      game.garageSel.section = (game.garageSel.section + 1) % 3;
      game.garageSel.index = 0;
      audio.click();
      return;
    }
    return;
  }
  if (game.state === 'ended') {
    if (pressed.has('restart')) { startSelectedMode(); return; }
    if (pressed.has('pause')) { backToTitle(); return; }
    if (pressed.has('gear')) { openGarage(); return; }
    return;
  }
  if (game.state === 'paused') {
    if (pressed.has('pause') || pressed.has('confirm')) { game.state = 'flying'; }
    return;
  }
  // Flying.
  if (pressed.has('pause')) { game.state = 'paused'; return; }
  if (pressed.has('gear')) {
    plane.gearDown = !plane.gearDown;
    audio.click();
  }
  if (pressed.has('mute')) audio.toggleMute();
  if (pressed.has('restart')) { startSelectedMode(); return; }

  const stick = {
    pitch: inputState.pitch,
    roll: inputState.roll,
    throttle: inputState.throttle,
    throttleSet: null,
    // Space is the trigger in Arcade (brake moves to B there).
    brake: game.mode === 'arcade' ? inputState.brakeAlt : inputState.brake,
  };
  const events = stepPlane(plane, stick, dt);
  if (game.mode === 'arcade') {
    const weapon = weaponById(game.garage.weapon);
    const fireHeld = inputState.brake || inputState.pointerDown;
    const arcadeEvents = arcadeUpdate(game.arcade, plane, weapon, dt, game.time, fireHeld, audio);
    handleEvents(events, inputState);
    handleArcadeEvents(arcadeEvents);
  } else {
    const missionEvents = missionUpdate(game.mission, plane, dt, game.time);
    handleEvents([...events, ...missionEvents], inputState);
  }
  audio.update(plane.throttle, plane.speed, plane.onGround);
}

// Sortie selection by number keys lives here because input.js maps actions only.
// Only in Courier mode — in Arcade the 1/2/3 keys do nothing.
window.addEventListener('keydown', (e) => {
  if (game.state !== 'title' || game.mode !== 'courier') return;
  const n = { Digit1: 0, Digit2: 1, Digit3: 2 }[e.code];
  if (n !== undefined) {
    game.selected = n;
    audio.unlock();
    audio.click();
  }
});

// Mouse: title/garage clicks hit the regions the HUD stored this frame;
// anywhere else on the title does nothing (use ENTER or the TERBANG button).
canvas.addEventListener('mousedown', (e) => {
  audio.unlock();
  const rect = canvas.getBoundingClientRect();
  const mx = (e.clientX - rect.left) / rect.width * W;
  const my = (e.clientY - rect.top) / rect.height * H;
  if (game.state === 'title') {
    for (const r of game.titleRegions) {
      if (mx >= r.x && mx <= r.x + r.w && my >= r.y && my <= r.y + r.h) {
        if (r.action === 'mode') { game.mode = r.value; audio.click(); }
        if (r.action === 'sortie') { game.selected = r.value; audio.click(); }
        if (r.action === 'garage') { openGarage(); }
        if (r.action === 'start') { startSelectedMode(); }
        return;
      }
    }
    return;
  }
  if (game.state === 'garage') {
    for (const r of game.garageRegions) {
      if (mx >= r.x && mx <= r.x + r.w && my >= r.y && my <= r.y + r.h) {
        garageAction(r.kind, r.id);
        return;
      }
    }
  }
});

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
  last = now;
  game.time += dt;
  if (!game.frozen) {
    const inputState = input.poll();
    update(dt, inputState);
  }
  drawWorld(ctx, game, W, H, game.time);
  if (game.state === 'title') {
    drawHud(ctx, game, W, H, game.time);
    drawTitle(ctx, game, W, H, game.selected);
  } else if (game.state === 'garage') {
    drawGarage(ctx, game, W, H);
  } else if (game.state === 'flying' || game.state === 'paused') {
    drawHud(ctx, game, W, H, game.time);
    if (game.state === 'paused') {
      ctx.save();
      ctx.fillStyle = 'rgba(6,18,32,0.55)';
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 44px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('JEDA', W / 2, H / 2 - 10);
      ctx.font = '16px sans-serif';
      ctx.fillStyle = '#bcd9ea';
      ctx.fillText('Tekan P atau ENTER untuk lanjut  •  R untuk mulai ulang', W / 2, H / 2 + 26);
      ctx.restore();
    }
  } else if (game.state === 'ended') {
    drawHud(ctx, game, W, H, game.time);
    drawEndScreen(ctx, game, W, H);
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
