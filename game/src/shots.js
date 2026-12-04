// The screenshot scenes behind ?shot=start|play|end. Each one plays the real rules forward
// from a fresh seeded world for a fixed number of steps, steered by a simple autopilot (fly
// to the nearest uncharted target, detour to a sun when the tanks run low, scan when a signal
// is near), so the frame is what a short game really looks like and the same seed always
// gives the same frame.
import { MISSION_TIME, STEP, SUN } from './config.js';
import { EVENT_LOSE, EVENT_WIN } from './world.js';
import { steerToward } from './ship.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 6;
const PLAY_SECONDS = 14;
const END_LIMIT_SECONDS = MISSION_TIME;
const SAMPLE = STEP;

/** The nearest uncharted target, or null when the map is complete. */
function nearestTarget(state) {
  let best = null;
  let bestDist = Infinity;
  for (let index = 0; index < state.targets.length; index += 1) {
    const target = state.targets[index];
    if (target.charted) continue;
    const dist = Math.hypot(target.x - state.ship.x, target.y - state.ship.y);
    if (dist < bestDist) {
      bestDist = dist;
      best = target;
    }
  }
  return best;
}

/** The nearest sun, for the fuel detour. */
function nearestSun(state) {
  let best = state.suns[0];
  let bestDist = Infinity;
  for (let index = 0; index < state.suns.length; index += 1) {
    const sun = state.suns[index];
    const dist = Math.hypot(sun.x - state.ship.x, sun.y - state.ship.y);
    if (dist < bestDist) {
      bestDist = dist;
      best = sun;
    }
  }
  return best;
}

/**
 * One autopilot decision: where to thrust and whether to scan. Below 30 fuel it heads for
 * the nearest sun until the tanks are above 70; otherwise it flies to the nearest uncharted
 * target and fires the scanner whenever a signal is close enough to reveal.
 */
function autopilot(state, pilot) {
  const ship = state.ship;
  if (ship.fuel < 30) pilot.seekingFuel = true;
  if (ship.fuel > 70) pilot.seekingFuel = false;
  let destination;
  if (pilot.seekingFuel) {
    const sun = nearestSun(state);
    destination = { x: sun.x, y: sun.y };
  } else {
    const target = nearestTarget(state);
    if (target === null) return { control: { ax: 0, ay: 0 }, scan: false };
    destination = { x: target.x, y: target.y };
  }
  const steered = steerToward(ship, destination.x, destination.y);
  let scan = false;
  if (!pilot.seekingFuel && state.scanCooldown <= 0) {
    for (let index = 0; index < state.targets.length; index += 1) {
      const target = state.targets[index];
      if (!target.charted && !target.revealed && Math.hypot(target.x - ship.x, target.y - ship.y) < 560) {
        scan = true;
        break;
      }
    }
  }
  return { control: steered, scan };
}

/**
 * Set `world` to the named scene (start, play or end; any other name is start) and return the
 * screen to draw over it and the best credits to show.
 */
export function stageShot(name, world) {
  world.reset();
  const pilot = { seekingFuel: false };
  if (name !== 'play' && name !== 'end') {
    // The title scene: the ship drifts through the map on demo rules, nothing decided yet.
    for (let index = 0; index < START_SECONDS / SAMPLE; index += 1) {
      const decision = autopilot(world.state, pilot);
      world.step(SAMPLE, decision.control, false, true);
    }
    return { screen: SCREEN_TITLE, best: 0 };
  }
  const limit = name === 'end' ? END_LIMIT_SECONDS : PLAY_SECONDS;
  for (let index = 0; index < limit / SAMPLE; index += 1) {
    const decision = autopilot(world.state, pilot);
    const events = world.step(SAMPLE, decision.control, decision.scan, false);
    if (events & (EVENT_WIN | EVENT_LOSE)) break;
  }
  const over = world.state.outcome !== null;
  return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best: world.state.credits };
}
