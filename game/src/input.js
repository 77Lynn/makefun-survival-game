// input.js — keyboard + mouse state for the game.
// `keys` holds codes currently down; `pressed` holds codes that went down
// this frame (consumed once, cleared by endFrame). Mouse positions are in
// canvas pixels; main.js converts to world coordinates for clicks.

export const input = {
  keys: new Set(),
  pressed: new Set(),
  mouseX: 0,
  mouseY: 0,
  mouseDown: false,
  clicked: false, // left button went down this frame
  rightClicked: false,
  enabled: true, // shots.js freezes input for staged scenes
};

let attached = false;

export function attachInput(canvas) {
  if (attached) return;
  attached = true;

  window.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
      e.preventDefault();
    }
    if (!e.repeat) input.pressed.add(e.code);
    input.keys.add(e.code);
  });
  window.addEventListener('keyup', (e) => {
    input.keys.delete(e.code);
  });
  window.addEventListener('blur', () => {
    input.keys.clear();
    input.mouseDown = false;
  });

  const setMouse = (e) => {
    const rect = canvas.getBoundingClientRect();
    input.mouseX = e.clientX - rect.left;
    input.mouseY = e.clientY - rect.top;
  };
  canvas.addEventListener('mousemove', setMouse);
  canvas.addEventListener('mousedown', (e) => {
    setMouse(e);
    if (e.button === 0) {
      input.mouseDown = true;
      input.clicked = true;
    } else if (e.button === 2) {
      input.rightClicked = true;
    }
  });
  window.addEventListener('mouseup', (e) => {
    if (e.button === 0) input.mouseDown = false;
  });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
}

export function isDown(code) {
  return input.enabled && input.keys.has(code);
}

export function wasPressed(code) {
  return input.enabled && input.pressed.has(code);
}

// Movement axes from WASD + arrows, normalised.
export function moveAxes() {
  let x = 0;
  let y = 0;
  if (isDown('KeyA') || isDown('ArrowLeft')) x -= 1;
  if (isDown('KeyD') || isDown('ArrowRight')) x += 1;
  if (isDown('KeyW') || isDown('ArrowUp')) y -= 1;
  if (isDown('KeyS') || isDown('ArrowDown')) y += 1;
  if (x !== 0 && y !== 0) {
    const inv = Math.SQRT1_2;
    x *= inv;
    y *= inv;
  }
  return { x, y };
}

export function endFrame() {
  input.pressed.clear();
  input.clicked = false;
  input.rightClicked = false;
}
