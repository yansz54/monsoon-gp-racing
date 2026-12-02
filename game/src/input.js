// MONSOON GP — keyboard + mouse input.
// Arrows / WASD to drive, Space to handbrake-drift, Shift for the boost
// meter, P pause, M mute, R restart, Enter to confirm menus. Mouse clicks
// the menu buttons and the car/track cards. One object, read every frame.

export function createInput(canvas) {
  const keys = {};
  const input = {
    up: false, down: false, left: false, right: false,
    handbrake: false, boostKey: false,
    pressed: {},      // edge-triggered keys, consumed by the game each frame
    mouse: { x: 0, y: 0, clicked: false, clickX: 0, clickY: 0 },
  };

  function updateHeld() {
    input.up = keys['ArrowUp'] || keys['KeyW'];
    input.down = keys['ArrowDown'] || keys['KeyS'];
    input.left = keys['ArrowLeft'] || keys['KeyA'];
    input.right = keys['ArrowRight'] || keys['KeyD'];
    input.handbrake = !!keys['Space'];
    input.boostKey = !!(keys['ShiftLeft'] || keys['ShiftRight']);
  }

  window.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
    if (!keys[e.code]) input.pressed[e.code] = true;
    keys[e.code] = true;
    updateHeld();
  });
  window.addEventListener('keyup', (e) => {
    keys[e.code] = false;
    updateHeld();
  });
  window.addEventListener('blur', () => {
    for (const k of Object.keys(keys)) keys[k] = false;
    updateHeld();
  });
  canvas.addEventListener('mousemove', (e) => {
    const r = canvas.getBoundingClientRect();
    input.mouse.x = (e.clientX - r.left) * (canvas.width / r.width);
    input.mouse.y = (e.clientY - r.top) * (canvas.height / r.height);
  });
  canvas.addEventListener('click', (e) => {
    const r = canvas.getBoundingClientRect();
    input.mouse.clickX = (e.clientX - r.left) * (canvas.width / r.width);
    input.mouse.clickY = (e.clientY - r.top) * (canvas.height / r.height);
    input.mouse.clicked = true;
  });
  return input;
}

/** Driving input for the physics step, from held keys. */
export function driveInput(input) {
  return {
    throttle: input.up ? 1 : 0,
    brake: input.down ? 1 : 0,
    steer: (input.left ? -1 : 0) + (input.right ? 1 : 0),
    handbrake: input.handbrake,
    boost: input.boostKey,
  };
}

/** Drain the edge-triggered keys after the game has read them. */
export function clearPressed(input) {
  input.pressed = {};
  input.mouse.clicked = false;
}
