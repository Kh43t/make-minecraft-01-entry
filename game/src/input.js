// Computer keys and mouse into a small, plain state the loop can read each frame. Nothing here
// touches the game: no keys press themselves, and the shots staged for screenshots never need it.
//
// Look is pointer-lock mouselook when the canvas holds the pointer, with a left-drag fallback so the
// game is still steerable if the browser refuses the lock. Left button mines, right button builds,
// the wheel and the number keys choose a hotbar slot.

export function createInput(canvas) {
  // Browsers deny a pointer lock they were not asked for by a gesture; a denied promise is not news.
  const lockPointer = () => {
    if (!canvas.requestPointerLock) return;
    try {
      const request = canvas.requestPointerLock();
      if (request && typeof request.catch === 'function') request.catch(() => {});
    } catch {
      // No lock here; the drag fallback still turns the camera.
    }
  };
  const keys = new Set();
  const state = {
    forward: 0,
    right: 0,
    jump: false,
    flip: false,
    mine: false,
    place: false,
    slot: -1,
    wheel: 0,
    confirm: false,
    restart: false,
    pause: false,
    lookX: 0,
    lookY: 0,
    locked: false,
    dragging: false,
  };
  let jumpQueued = false;
  let flipQueued = false;
  let mineQueued = false;
  let placeQueued = false;
  let confirmQueued = false;
  let restartQueued = false;
  let pauseQueued = false;
  let lookX = 0;
  let lookY = 0;
  let wheel = 0;

  const onKeyDown = (event) => {
    if (event.repeat) return;
    keys.add(event.code);
    if (event.code === 'Space') {
      jumpQueued = true;
      event.preventDefault();
    } else if (event.code === 'KeyF' || event.code === 'KeyQ') {
      flipQueued = true;
      event.preventDefault();
    } else if (event.code === 'KeyP' || event.code === 'Escape') {
      pauseQueued = true;
      event.preventDefault();
    } else if (event.code === 'Enter' || event.code === 'NumpadEnter') {
      confirmQueued = true;
    } else if (event.code === 'KeyR') {
      restartQueued = true;
    } else if (/^Digit[1-9]$/.test(event.code)) {
      state.slot = Number(event.code.slice(5)) - 1;
    }
  };
  const onKeyUp = (event) => keys.delete(event.code);

  const onMouseMove = (event) => {
    if (!state.locked && !state.dragging) return;
    lookX += event.movementX ?? 0;
    lookY += event.movementY ?? 0;
  };
  const onMouseDown = (event) => {
    if (event.button === 0) {
      state.dragging = true;
      if (state.locked) mineQueued = true;
      else lockPointer();
    } else if (event.button === 2) {
      placeQueued = true;
    }
  };
  const onMouseUp = (event) => {
    if (event.button === 0) state.dragging = false;
  };
  const onWheel = (event) => {
    wheel = event.deltaY > 0 ? 1 : event.deltaY < 0 ? -1 : 0;
    event.preventDefault();
  };
  const onPointerLockChange = () => {
    state.locked = document.pointerLockElement === canvas;
  };
  const onContextMenu = (event) => event.preventDefault();

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('mousemove', onMouseMove);
  window.addEventListener('mousedown', onMouseDown);
  window.addEventListener('mouseup', onMouseUp);
  window.addEventListener('wheel', onWheel, { passive: false });
  window.addEventListener('contextmenu', onContextMenu);
  document.addEventListener('pointerlockchange', onPointerLockChange);
  window.addEventListener('blur', () => keys.clear());

  /** Read one frame: continuous axes plus the one-shot requests since last time. */
  state.read = () => {
    state.forward = (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0) - (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0);
    state.right = (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0);
    state.jump = jumpQueued;
    state.flip = flipQueued;
    state.mine = mineQueued;
    state.place = placeQueued;
    state.confirm = confirmQueued;
    state.restart = restartQueued;
    state.pause = pauseQueued;
    state.wheel = wheel;
    state.lookX = lookX;
    state.lookY = lookY;
    jumpQueued = false;
    flipQueued = false;
    mineQueued = false;
    placeQueued = false;
    confirmQueued = false;
    restartQueued = false;
    pauseQueued = false;
    wheel = 0;
    lookX = 0;
    lookY = 0;
    return state;
  };

  state.lock = lockPointer;
  return state;
}
