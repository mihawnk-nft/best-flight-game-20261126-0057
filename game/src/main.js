// main.js — bootstrap and game loop for Langit Nusantara (Sky Courier).
// Owns the state machine (title -> flying -> paused / ended), wires input,
// physics, missions, audio and the renderer together, and nothing else.
import { CONFIG, SORTIES } from './config.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { createPlane, stepPlane } from './physics.js';
import { createMission, missionStart, missionUpdate, missionFinish } from './missions.js';
import { createCamera, drawWorld } from './render.js';
import { drawHud, drawTitle, drawEndScreen } from './hud.js';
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
  state: 'title', // title | flying | paused | ended
  plane: createPlane(),
  mission: createMission(SORTIES[0]),
  camera: createCamera(),
  time: 0,
  frozen: false, // screenshot poses: render only, never simulate
  endReason: '',
};

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
if (shot) {
  applyShot(game, shot);
}

function startSortie(index) {
  game.selected = index;
  game.plane = createPlane();
  game.mission = createMission(SORTIES[index]);
  game.state = 'flying';
  missionStart(game.mission, game.time);
  audio.unlock();
  audio.click();
}

function backToTitle() {
  game.plane = createPlane();
  game.mission = createMission(SORTIES[game.selected]);
  game.state = 'title';
  audio.click();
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
      missionFinish(game.mission, game.plane);
      audio.touchdown();
      game.state = 'ended';
    }
    if (e === 'crashed' || e === 'ditched') {
      game.endReason = e;
      missionFinish(game.mission, game.plane);
      audio.crash();
      game.state = 'ended';
    }
  }
}

function update(dt, inputState) {
  const plane = game.plane;
  const pressed = inputState.pressed;

  if (game.state === 'title') {
    if (pressed.has('confirm')) { startSortie(game.selected); return; }
    if (pressed.has('restart')) { startSortie(game.selected); return; }
    // Number keys 1-3 pick a sortie (Digit1..3 are not in the keymap, so read
    // them from the raw key set via a fallback: check window keydown below).
    return;
  }
  if (game.state === 'ended') {
    if (pressed.has('restart')) { startSortie(game.selected); return; }
    if (pressed.has('pause')) { backToTitle(); return; }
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
  if (pressed.has('restart')) { startSortie(game.selected); return; }

  const stick = {
    pitch: inputState.pitch,
    roll: inputState.roll,
    throttle: inputState.throttle,
    throttleSet: null,
    brake: inputState.brake,
  };
  const events = stepPlane(plane, stick, dt);
  const missionEvents = missionUpdate(game.mission, plane, dt, game.time);
  handleEvents([...events, ...missionEvents], inputState);
  audio.update(plane.throttle, plane.speed, plane.onGround);
}

// Sortie selection by number keys lives here because input.js maps actions only.
window.addEventListener('keydown', (e) => {
  if (game.state !== 'title') return;
  const n = { Digit1: 0, Digit2: 1, Digit3: 2 }[e.code];
  if (n !== undefined) {
    game.selected = n;
    audio.unlock();
    audio.click();
  }
});
canvas.addEventListener('mousedown', () => {
  audio.unlock();
  if (game.state === 'title') startSortie(game.selected);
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
      ctx.fillText('Tekan P atau ENTER untuk lanjut  •  R untuk mulai ulang sortie', W / 2, H / 2 + 26);
      ctx.restore();
    }
  } else if (game.state === 'ended') {
    drawHud(ctx, game, W, H, game.time);
    drawEndScreen(ctx, game, W, H);
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
