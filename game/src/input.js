// Keyboard + mouse input for VOIDLIGHT PROSPECTOR.
// Produces a plain input object each frame; the sim never reads the DOM.
export function createInput() {
  return {
    keys: new Set(),
    tx: 0, ty: 0, // thrust vector, -1..1
    interact: false, // E held
    scanQueued: false, // SPACE pressed this frame
    click: null, // {x, y} in canvas pixels, consumed by main
    started: false, // ENTER / click on the title screen
    pauseQueued: false,
    muteQueued: false,
    restartQueued: false,
  };
}

const KEYMAP = {
  KeyW: 'up', ArrowUp: 'up',
  KeyS: 'down', ArrowDown: 'down',
  KeyA: 'left', ArrowLeft: 'left',
  KeyD: 'right', ArrowRight: 'right',
  KeyE: 'interact',
};

export function attachInput(canvas, input) {
  window.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
    if (e.repeat) return;
    const mapped = KEYMAP[e.code];
    if (mapped) input.keys.add(mapped);
    if (e.code === 'Space') input.scanQueued = true;
    if (e.code === 'Enter') input.started = true;
    if (e.code === 'KeyP') input.pauseQueued = true;
    if (e.code === 'KeyM') input.muteQueued = true;
    if (e.code === 'KeyR') input.restartQueued = true;
  });
  window.addEventListener('keyup', (e) => {
    const mapped = KEYMAP[e.code];
    if (mapped) input.keys.delete(mapped);
  });
  canvas.addEventListener('mousedown', (e) => {
    const rect = canvas.getBoundingClientRect();
    input.click = { x: e.clientX - rect.left, y: e.clientY - rect.top };
    input.started = true;
  });
  window.addEventListener('blur', () => input.keys.clear());
}

/** Fold the held keys into the thrust vector for this frame. */
export function pollInput(input) {
  const k = input.keys;
  input.tx = (k.has('right') ? 1 : 0) - (k.has('left') ? 1 : 0);
  input.ty = (k.has('down') ? 1 : 0) - (k.has('up') ? 1 : 0);
  input.interact = k.has('interact');
}
