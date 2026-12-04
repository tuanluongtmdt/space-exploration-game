// Keyboard and pointer input. Held keys give a thrust vector; one-shot presses (start or
// restart, pause, scan) are queued as bit flags and taken once by the loop, so a press between
// two frames is never lost and never counted twice. A mouse click sets a waypoint the ship
// steers to on its own; holding the mouse thrusts straight toward the cursor.
import { steerToward } from './ship.js';

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_SCAN = 4;

const UP = new Set(['ArrowUp', 'KeyW']);
const DOWN = new Set(['ArrowDown', 'KeyS']);
const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const CONFIRM = new Set(['Enter']);
const SCAN = new Set(['Space', 'KeyE']);
const PAUSE = new Set(['KeyP', 'Escape']);

export function createInput(target) {
  let up = false;
  let down = false;
  let left = false;
  let right = false;
  let actions = 0;
  let pointerHeld = false;
  let pointerWorld = null;
  let pendingWaypoint = null;
  let toWorld = null;

  window.addEventListener('keydown', (event) => {
    if (UP.has(event.code)) up = true;
    else if (DOWN.has(event.code)) down = true;
    else if (LEFT.has(event.code)) left = true;
    else if (RIGHT.has(event.code)) right = true;
    else if (CONFIRM.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (SCAN.has(event.code)) {
      if (!event.repeat) actions |= ACTION_SCAN;
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    if (UP.has(event.code)) up = false;
    else if (DOWN.has(event.code)) down = false;
    else if (LEFT.has(event.code)) left = false;
    else if (RIGHT.has(event.code)) right = false;
  });
  // A key released while the tab is hidden never sends keyup: let go of everything on blur.
  window.addEventListener('blur', () => {
    up = false;
    down = false;
    left = false;
    right = false;
    pointerHeld = false;
  });

  function setPointer(event) {
    if (toWorld === null) return;
    pointerWorld = toWorld(event.clientX, event.clientY);
  }

  target.addEventListener('pointerdown', (event) => {
    setPointer(event);
    pointerHeld = true;
    // A click drops a waypoint at that spot in the world; the ship steers there itself.
    if (pointerWorld !== null) pendingWaypoint = { x: pointerWorld.x, y: pointerWorld.y };
    actions |= ACTION_CONFIRM;
  });
  target.addEventListener('pointermove', (event) => {
    if (pointerHeld) setPointer(event);
  });
  target.addEventListener('pointerup', () => {
    pointerHeld = false;
  });
  target.addEventListener('pointercancel', () => {
    pointerHeld = false;
  });

  return {
    /** The loop hands the renderer a way to turn screen pixels into world coordinates. */
    setToWorld(fn) {
      toWorld = fn;
    },
    /**
     * This frame's thrust vector for the ship: the keys first, then the held mouse, then the
     * waypoint. Any key press clears the waypoint, so the pilot is always in charge.
     */
    control(ship) {
      if (pendingWaypoint !== null) {
        ship.waypoint = pendingWaypoint;
        pendingWaypoint = null;
      }
      const ax = (right ? 1 : 0) - (left ? 1 : 0);
      const ay = (down ? 1 : 0) - (up ? 1 : 0);
      if (ax !== 0 || ay !== 0) {
        ship.waypoint = null;
        return { ax, ay };
      }
      if (pointerHeld && pointerWorld !== null) {
        ship.waypoint = null;
        return steerToward(ship, pointerWorld.x, pointerWorld.y);
      }
      if (ship.waypoint !== null) {
        const steered = steerToward(ship, ship.waypoint.x, ship.waypoint.y);
        if (steered.arrived) ship.waypoint = null;
        return steered;
      }
      return { ax: 0, ay: 0 };
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
