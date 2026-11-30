// Keyboard and pointer input. Held keys give a steering vector; one-shot
// presses (attack, build, eat, cook, pause) are queued as bit flags and taken
// once by the loop, so a press between two frames is never lost and never
// counted twice. Gather is held, not pressed. The mouse only aims and clicks
// to attack.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_ATTACK = 4;
export const ACTION_BUILD_FIRE = 8;
export const ACTION_BUILD_WALL = 16;
export const ACTION_BUILD_TENT = 32;
export const ACTION_EAT_BERRY = 64;
export const ACTION_EAT_COOKED = 128;
export const ACTION_COOK = 256;
export const ACTION_MUTE = 512;

const UP = new Set(['ArrowUp', 'KeyW']);
const DOWN = new Set(['ArrowDown', 'KeyS']);
const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);

export function createInput(canvas) {
  const held = { up: false, down: false, left: false, right: false, gather: false };
  let actions = 0;
  let mouseX = 0;
  let mouseY = 0;

  function press(code) {
    if (UP.has(code)) held.up = true;
    else if (DOWN.has(code)) held.down = true;
    else if (LEFT.has(code)) held.left = true;
    else if (RIGHT.has(code)) held.right = true;
    else if (code === 'KeyE') held.gather = true;
  }

  function release(code) {
    if (UP.has(code)) held.up = false;
    else if (DOWN.has(code)) held.down = false;
    else if (LEFT.has(code)) held.left = false;
    else if (RIGHT.has(code)) held.right = false;
    else if (code === 'KeyE') held.gather = false;
  }

  window.addEventListener('keydown', (event) => {
    press(event.code);
    if (event.repeat) return;
    switch (event.code) {
      case 'Space':
      case 'Enter':
        actions |= ACTION_CONFIRM | ACTION_ATTACK;
        break;
      case 'Digit1':
        actions |= ACTION_BUILD_FIRE;
        break;
      case 'Digit2':
        actions |= ACTION_BUILD_WALL;
        break;
      case 'Digit3':
        actions |= ACTION_BUILD_TENT;
        break;
      case 'KeyQ':
        actions |= ACTION_EAT_BERRY;
        break;
      case 'KeyF':
        actions |= ACTION_EAT_COOKED;
        break;
      case 'KeyC':
        actions |= ACTION_COOK;
        break;
      case 'KeyP':
      case 'Escape':
        actions |= ACTION_PAUSE;
        break;
      case 'KeyM':
        actions |= ACTION_MUTE;
        break;
      default:
        return;
    }
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => release(event.code));
  // A key released while the tab is hidden never sends keyup: let go of everything on blur.
  window.addEventListener('blur', () => {
    held.up = false;
    held.down = false;
    held.left = false;
    held.right = false;
    held.gather = false;
  });
  canvas.addEventListener('pointermove', (event) => {
    const rect = canvas.getBoundingClientRect();
    mouseX = event.clientX - rect.left;
    mouseY = event.clientY - rect.top;
  });
  canvas.addEventListener('pointerdown', (event) => {
    const rect = canvas.getBoundingClientRect();
    mouseX = event.clientX - rect.left;
    mouseY = event.clientY - rect.top;
    actions |= ACTION_CONFIRM | ACTION_ATTACK;
  });

  return {
    /** The steering vector: -1, 0 or 1 on each axis. */
    move() {
      return {
        x: (held.right ? 1 : 0) - (held.left ? 1 : 0),
        y: (held.down ? 1 : 0) - (held.up ? 1 : 0),
      };
    },
    /** Whether the gather key is held down right now. */
    gathering() {
      return held.gather;
    },
    /** Mouse position in canvas pixels, for aiming the axe. */
    mouse() {
      return { x: mouseX, y: mouseY };
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
