// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s steps
// (several in a slow frame, none in a fast one), and the renderer paints what is there. The game
// moves between four screens: title, play, paused and game over.
//
// ?seed=N fixes the star map. ?shot=start|play|end (with &seed=N) stages that scene instead
// of running the loop, paints it twice and sets window.__shotReady for a screenshot.
import { BEST_KEY, STEP } from './config.js';
import { createWorld, EVENT_CHARTED, EVENT_COLLECT, EVENT_LOSE, EVENT_SCAN, EVENT_WIN, OUTCOME_WIN } from './world.js';
import { ACTION_CONFIRM, ACTION_PAUSE, ACTION_SCAN, createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { collectSound, discoverySound, scanSound } from './scan.js';
import { steerToward } from './ship.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(seed);
const renderer = createRenderer(canvas);

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best result then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  input.setToWorld((x, y) => renderer.toWorld(x, y));
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  // Screen readers (and anyone watching the page's text) hear the screen changes and finds.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce('Playing. Chart all 6 survey targets before the mission clock runs out.');
  }

  function endGame() {
    screen = SCREEN_OVER;
    if (world.state.credits > best) {
      best = world.state.credits;
      saveBest(best);
    }
    const won = world.state.outcome === OUTCOME_WIN;
    announce(won
      ? `Mission complete. All 6 targets charted, ${world.state.credits} credits.`
      : `Mission failed. ${world.state.charted} of 6 targets charted, ${world.state.credits} credits.`);
  }

  function handleActions(actions) {
    if ((actions & (ACTION_CONFIRM | ACTION_SCAN)) && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) {
      startGame();
    } else if ((actions & ACTION_PAUSE) && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if ((actions & (ACTION_PAUSE | ACTION_CONFIRM)) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
    }
  }

  /** The title screen's backdrop: the ship drifts slowly toward the nearest uncharted target. */
  function titleDrift() {
    const ship = world.state.ship;
    let nearest = null;
    let nearestDist = Infinity;
    for (let index = 0; index < world.state.targets.length; index += 1) {
      const target = world.state.targets[index];
      const dist = Math.hypot(target.x - ship.x, target.y - ship.y);
      if (dist < nearestDist) {
        nearestDist = dist;
        nearest = target;
      }
    }
    if (nearest === null) return { ax: 0, ay: 0 };
    const steered = steerToward(ship, nearest.x, nearest.y);
    return { ax: steered.ax * 0.4, ay: steered.ay * 0.4 };
  }

  function step(actions) {
    if (screen === SCREEN_TITLE) {
      // The title screen's backdrop: the ship drifts through the map on demo rules.
      world.step(STEP, titleDrift(), false, true);
      return;
    }
    const control = input.control(world.state.ship);
    const events = world.step(STEP, control, (actions & ACTION_SCAN) !== 0, false);
    if (events & EVENT_SCAN) scanSound();
    if (events & EVENT_CHARTED) discoverySound();
    if (events & EVENT_COLLECT) collectSound();
    if (events & (EVENT_WIN | EVENT_LOSE)) endGame();
    else if (events & EVENT_CHARTED) announce(`Charted. ${world.state.charted} of 6 targets. ${world.state.credits} credits.`);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    // Actions are taken once per frame and handed to both handlers, so a scan press the
    // title handler does not eat is still there for the world step that follows.
    const actions = input.takeActions();
    handleActions(actions);
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step(actions);
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen, best);
  }

  // Leaving the tab pauses a running game rather than letting the clock run unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Starlight Cartographer. Press Enter, Space or click to launch.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
