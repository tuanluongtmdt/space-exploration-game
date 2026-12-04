// Every tuning number and colour in one place. The world is a 3200x2400 star map; the
// renderer shows a 1280x720 window of it through a camera that follows the survey ship, so
// no rule below depends on the screen size.

export const VIEW = { width: 1280, height: 720 };
export const WORLD = { width: 3200, height: 2400 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** Seconds on the mission clock. Chart all six survey targets before it runs out. */
export const MISSION_TIME = 240;

/** How many survey targets the mission asks the player to chart. */
export const TARGET_COUNT = 6;

/** How close the ship must fly to a target to chart it. */
export const CHART_RADIUS = 130;

/** How close the ship must fly to a resource cache to collect it. */
export const COLLECT_RADIUS = 48;

export const SHIP = {
  radius: 14,
  thrust: 320,
  maxSpeed: 440,
  /** Linear drag per second: the drift that makes stopping a decision. */
  drag: 0.22,
  fuelMax: 100,
  /** Fuel burned per second of full thrust. */
  fuelDrain: 6.5,
  /** How many past positions the engine trail keeps. */
  trailLength: 26,
};

export const SCAN = {
  /** Radius, in world pixels, a scanner pulse reaches. */
  radius: 640,
  /** Seconds between scanner pulses. */
  cooldown: 3,
  /** Seconds a pulse takes to expand and fade. */
  pulseTime: 1.0,
};

export const SUN = {
  /** Inside this radius of a sun the scoop refills the tanks. */
  scoopRadius: 320,
  /** Fuel per second scooped near a sun. */
  refillRate: 18,
};

/** Seconds adrift with no fuel and almost no speed before the mission is lost. */
export const ADRIFT_LIMIT = 6;

export const PALETTE = {
  backdrop: '#05070f',
  space: '#0a0e1e',
  ship: '#e8f4ff',
  shipAccent: '#ffb347',
  flame: '#ff9a3c',
  flameCore: '#ffe08a',
  sun: '#ffd76a',
  sunCore: '#fff3c4',
  anomaly: '#c77dff',
  resource: '#f2c94c',
  rock: '#6b7280',
  panel: 'rgba(10, 16, 32, 0.95)',
  panelBorder: '#2e4a6b',
  text: '#eef4ff',
  muted: '#93a5c4',
  good: '#7ee2a0',
  warn: '#ffb347',
  bad: '#ff6b6b',
  fuel: '#4fc3f7',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best result is kept between visits (this browser only). */
export const BEST_KEY = 'starlight-cartographer.best';
