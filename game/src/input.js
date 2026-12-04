// Keyboard and mouse input. Keys drive thrust; a click sets an autopilot
// waypoint; E (or clicking a nearby target) uses it; Enter starts, R restarts.
export function createInput(canvas, toWorld) {
  const keys = new Set();
  const state = {
    up: false, down: false, left: false, right: false,
    brake: false, action: false, start: false, restart: false,
    waypoint: null,
  };
  const KEYMAP = {
    ArrowUp: 'up', KeyW: 'up',
    ArrowDown: 'down', KeyS: 'down',
    ArrowLeft: 'left', KeyA: 'left',
    ArrowRight: 'right', KeyD: 'right',
    Space: 'brake',
  };

  window.addEventListener('keydown', (event) => {
    if (event.code === 'Enter') state.start = true;
    if (event.code === 'KeyR') state.restart = true;
    if (event.code === 'KeyE') state.action = true;
    if (KEYMAP[event.code]) {
      keys.add(KEYMAP[event.code]);
      event.preventDefault();
    }
  });
  window.addEventListener('keyup', (event) => {
    if (KEYMAP[event.code]) keys.delete(KEYMAP[event.code]);
  });
  canvas.addEventListener('mousedown', (event) => {
    const rect = canvas.getBoundingClientRect();
    const x = (event.clientX - rect.left) * (canvas.width / rect.width);
    const y = (event.clientY - rect.top) * (canvas.height / rect.height);
    state.waypoint = toWorld(x, y);
  });
  return {
    state,
    poll() {
      state.up = keys.has('up');
      state.down = keys.has('down');
      state.left = keys.has('left');
      state.right = keys.has('right');
      state.brake = keys.has('brake');
      return state;
    },
    // One-shot flags are consumed after the game loop reads them.
    consume() {
      const out = { action: state.action, start: state.start, restart: state.restart, waypoint: state.waypoint };
      state.action = false;
      state.start = false;
      state.restart = false;
      state.waypoint = null;
      return out;
    },
  };
}
