// input.js — keyboard + mouse, in one place. Keys are read as a held set;
// the game polls `readInput()` once per frame, so no event ordering bugs.
export function createInput(canvas) {
  const keys = new Set();
  const state = {
    mouseX: 0, mouseY: 0, mouseActive: false,
    pointerDown: false,
  };

  const KEYMAP = {
    ArrowUp: 'pitchDown', KeyW: 'pitchDown',
    ArrowDown: 'pitchUp', KeyS: 'pitchUp',
    ArrowLeft: 'rollLeft', KeyA: 'rollLeft',
    ArrowRight: 'rollRight', KeyD: 'rollRight',
    ShiftLeft: 'throttleUp', ShiftRight: 'throttleUp',
    ControlLeft: 'throttleDown', ControlRight: 'throttleDown',
    KeyG: 'gear', KeyR: 'restart', KeyP: 'pause', KeyM: 'mute',
    Space: 'brake', Enter: 'confirm', Escape: 'pause',
    KeyB: 'brakeAlt', // brake in Arcade mode (Space is the trigger there)
  };

  const pressed = new Set(); // edge-triggered: consumed by the game each frame

  function onKeyDown(e) {
    const action = KEYMAP[e.code];
    if (!action) return;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
      e.preventDefault();
    }
    if (!keys.has(action)) pressed.add(action);
    keys.add(action);
  }
  function onKeyUp(e) {
    const action = KEYMAP[e.code];
    if (action) keys.delete(action);
  }
  function onMouseMove(e) {
    const rect = canvas.getBoundingClientRect();
    state.mouseX = (e.clientX - rect.left) / rect.width - 0.5;
    state.mouseY = (e.clientY - rect.top) / rect.height - 0.5;
    state.mouseActive = true;
  }
  function onMouseDown() { state.pointerDown = true; }
  function onMouseUp() { state.pointerDown = false; }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('mousedown', onMouseDown);
  window.addEventListener('mouseup', onMouseUp);

  return {
    // Poll once per frame. Returns stick values plus edge events, then clears them.
    poll() {
      // Pitch: keyboard Up = nose down (push), Down = nose up (pull) — arcade style.
      // Mouse: moving the pointer up pulls the nose up.
      let pitch = 0;
      if (keys.has('pitchUp')) pitch += 1;
      if (keys.has('pitchDown')) pitch -= 1;
      if (state.mouseActive && !keys.has('pitchUp') && !keys.has('pitchDown')) {
        pitch = Math.max(-1, Math.min(1, -state.mouseY * 1.6));
      }
      let roll = 0;
      if (keys.has('rollLeft')) roll -= 1;
      if (keys.has('rollRight')) roll += 1;
      if (state.mouseActive && !keys.has('rollLeft') && !keys.has('rollRight')) {
        roll = Math.max(-1, Math.min(1, state.mouseX * 1.8));
      }
      let throttle = 0;
      if (keys.has('throttleUp')) throttle += 1;
      if (keys.has('throttleDown')) throttle -= 1;
      const out = {
        pitch, roll, throttle,
        brake: keys.has('brake'),
        brakeAlt: keys.has('brakeAlt'),
        pointerDown: state.pointerDown,
        pressed: new Set(pressed),
        mouseActive: state.mouseActive,
      };
      pressed.clear();
      return out;
    },
    destroy() {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      canvas.removeEventListener('mousemove', onMouseMove);
      canvas.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('mouseup', onMouseUp);
    },
  };
}
