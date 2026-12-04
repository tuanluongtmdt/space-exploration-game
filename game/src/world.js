// The game's rules and state, with no drawing and no browser in it: the seeded star map
// (suns, planets, anomaly sites, resource caches, drifting rocks), the mission clock, fuel,
// the scanner's reveals, charting, credits and the discovery log. step() advances one fixed
// step and returns what happened as bit flags, so the caller can react without the world
// knowing about screens or sound. Nothing here allocates after createWorld returns.
import { ADRIFT_LIMIT, CHART_RADIUS, COLLECT_RADIUS, MISSION_TIME, SCAN, SHIP, SUN, TARGET_COUNT, WORLD } from './config.js';
import { createRandom } from './random.js';
import { applyShipPhysics, createShip, shipSpeed } from './ship.js';
import { startScan, updateScanPulses } from './scan.js';

export const KIND_PLANET = 0;
export const KIND_ANOMALY = 1;
export const KIND_SUN = 2;

export const EVENT_CHARTED = 1;
export const EVENT_COLLECT = 2;
export const EVENT_SCAN = 4;
export const EVENT_WIN = 8;
export const EVENT_LOSE = 16;

export const OUTCOME_WIN = 'win';
export const OUTCOME_TIME = 'time';
export const OUTCOME_ADRIFT = 'adrift';

/** The six survey targets: four worlds and two anomaly sites, each with its own story. */
const TARGET_DEFS = [
  { kind: KIND_PLANET, name: 'Aurelia', blurb: 'a desert world of glass dunes', color: '#d8a05a', radius: 62, credits: 150, ring: true },
  { kind: KIND_PLANET, name: 'Thessaly', blurb: 'an ice ocean under a cracked shell', color: '#9fd8ef', radius: 54, credits: 150, ring: false },
  { kind: KIND_PLANET, name: 'Virelia', blurb: 'a jungle world, green from orbit', color: '#6fbf6a', radius: 58, credits: 150, ring: false },
  { kind: KIND_PLANET, name: 'Cinder Maw', blurb: 'a volcanic world, still cooling', color: '#b0703c', radius: 48, credits: 150, ring: false },
  { kind: KIND_ANOMALY, name: 'The Whisper Signal', blurb: 'a signal that repeats your own name', color: '#c77dff', radius: 34, credits: 250, ring: false },
  { kind: KIND_ANOMALY, name: 'Derelict Ark', blurb: 'a generation ship, dark for a century', color: '#e8e8e8', radius: 40, credits: 250, ring: false },
];

const SUN_DEFS = [
  { name: 'Halcyon', color: '#ffd76a' },
  { name: 'Pyre', color: '#ff9a5a' },
];

const RESOURCE_COUNT = 8;
const RESOURCE_CREDITS = 25;
const ROCK_COUNT = 10;
const STAR_COUNT = 380;
const NEBULA_COUNT = 7;

function farEnough(x, y, placed, minDist) {
  for (let index = 0; index < placed.length; index += 1) {
    const other = placed[index];
    if (Math.hypot(x - other.x, y - other.y) < minDist) return false;
  }
  return true;
}

function scatter(random, placed, minDist, margin) {
  for (let tries = 0; tries < 200; tries += 1) {
    const x = margin + random() * (WORLD.width - margin * 2);
    const y = margin + random() * (WORLD.height - margin * 2);
    if (farEnough(x, y, placed, minDist)) return { x, y };
  }
  return { x: margin + random() * (WORLD.width - margin * 2), y: margin + random() * (WORLD.height - margin * 2) };
}

export function createWorld(seed) {
  const random = createRandom(seed);
  const state = {
    seed,
    ship: null,
    suns: [],
    targets: [],
    resources: [],
    rocks: [],
    stars: [],
    nebulae: [],
    elapsed: 0,
    credits: 0,
    charted: 0,
    scanCooldown: 0,
    log: [],
    pulses: [],
    toast: null,
    outcome: null,
  };

  function log(text) {
    state.log.push({ t: state.elapsed, text });
    if (state.log.length > 40) state.log.shift();
  }

  function generate() {
    const placed = [];
    state.ship = createShip(560, WORLD.height / 2);
    placed.push({ x: state.ship.x, y: state.ship.y });

    state.suns = SUN_DEFS.map((def) => {
      const spot = scatter(random, placed, 900, 320);
      placed.push(spot);
      return { kind: KIND_SUN, name: def.name, x: spot.x, y: spot.y, radius: 96, color: def.color };
    });

    state.targets = TARGET_DEFS.map((def) => {
      const spot = scatter(random, placed, 600, 260);
      placed.push(spot);
      const craters = [];
      for (let index = 0; index < 5; index += 1) {
        craters.push({ dx: (random() - 0.5) * def.radius, dy: (random() - 0.5) * def.radius, r: 4 + random() * 9 });
      }
      return {
        kind: def.kind,
        name: def.name,
        blurb: def.blurb,
        color: def.color,
        radius: def.radius,
        credits: def.credits,
        ring: def.ring,
        craters,
        x: spot.x,
        y: spot.y,
        revealed: false,
        charted: false,
      };
    });

    state.resources = [];
    for (let index = 0; index < RESOURCE_COUNT; index += 1) {
      const spot = scatter(random, placed, 300, 200);
      placed.push(spot);
      state.resources.push({ x: spot.x, y: spot.y, radius: 12, collected: false, phase: random() * Math.PI * 2 });
    }

    state.rocks = [];
    for (let index = 0; index < ROCK_COUNT; index += 1) {
      const spot = scatter(random, placed, 320, 200);
      placed.push(spot);
      const vertices = [];
      const points = 7 + Math.floor(random() * 3);
      for (let p = 0; p < points; p += 1) {
        const angle = (p / points) * Math.PI * 2;
        vertices.push({ dx: Math.cos(angle) * (26 + random() * 14), dy: Math.sin(angle) * (26 + random() * 14) });
      }
      state.rocks.push({
        x: spot.x,
        y: spot.y,
        radius: 34,
        vx: (random() - 0.5) * 14,
        vy: (random() - 0.5) * 14,
        vertices,
        spin: (random() - 0.5) * 0.4,
        angle: random() * Math.PI * 2,
      });
    }

    state.stars = [];
    for (let index = 0; index < STAR_COUNT; index += 1) {
      state.stars.push({
        x: random() * WORLD.width,
        y: random() * WORLD.height,
        r: 0.6 + random() * 1.8,
        twinkle: random() * Math.PI * 2,
        layer: random() < 0.5 ? 0.35 : 0.7,
      });
    }

    const nebulaColors = ['#2b1e4f', '#123a4a', '#4a1e2b', '#1e3a2b'];
    state.nebulae = [];
    for (let index = 0; index < NEBULA_COUNT; index += 1) {
      state.nebulae.push({
        x: random() * WORLD.width,
        y: random() * WORLD.height,
        r: 260 + random() * 320,
        color: nebulaColors[index % nebulaColors.length],
      });
    }
  }

  function reset() {
    generate();
    state.elapsed = 0;
    state.credits = 0;
    state.charted = 0;
    state.scanCooldown = 0;
    state.log = [];
    state.pulses = [];
    state.toast = null;
    state.outcome = null;
    log('Survey ship Starlight launched. Chart all 6 targets before the clock runs out.');
    log('Suns refill your tanks — scoop fuel near Halcyon or Pyre.');  }

  function nearestSun(x, y) {
    let best = state.suns[0];
    let bestDist = Infinity;
    for (let index = 0; index < state.suns.length; index += 1) {
      const sun = state.suns[index];
      const dist = Math.hypot(x - sun.x, y - sun.y);
      if (dist < bestDist) {
        bestDist = dist;
        best = sun;
      }
    }
    return { sun: best, dist: bestDist };
  }

  /**
   * One fixed step. `control` is { ax, ay } thrust in [-1, 1] and `scan` fires the scanner.
   * With `demo` set (the title screen's backdrop) the ship flies but the clock, fuel and
   * charting do not run, so nothing is decided before the player starts.
   */
  function step(dt, control, scan, demo) {
    let events = 0;
    const ship = state.ship;
    if (state.outcome !== null) {
      updateScanPulses(state, dt);
      return events;
    }
    if (!demo) state.elapsed += dt;
    if (state.scanCooldown > 0) state.scanCooldown -= dt;

    if (scan && !demo && state.scanCooldown <= 0) {
      const found = startScan(state);
      state.scanCooldown = SCAN.cooldown;
      events |= EVENT_SCAN;
      if (found > 0) log(`Scanner pulse: ${found} new signal${found === 1 ? '' : 's'} revealed.`);
      else log('Scanner pulse: no new signals in range.');
    }

    applyShipPhysics(ship, control.ax, control.ay, dt);

    if (!demo) {
      const near = nearestSun(ship.x, ship.y);
      if (near.dist < SUN.scoopRadius + SHIP.radius) {
        ship.fuel = Math.min(SHIP.fuelMax, ship.fuel + SUN.refillRate * dt);
      }
      if (ship.fuel <= 0) {
        if (shipSpeed(ship) < 14) ship.adrift += dt;
        else ship.adrift = 0;
        if (ship.adrift > ADRIFT_LIMIT) {
          state.outcome = OUTCOME_ADRIFT;
          log('Out of fuel, adrift in the dark. Mission failed.');
          events |= EVENT_LOSE;
          return events;
        }
      } else {
        ship.adrift = 0;
      }
    }

    for (let index = 0; index < state.rocks.length; index += 1) {
      const rock = state.rocks[index];
      rock.x += rock.vx * dt;
      rock.y += rock.vy * dt;
      rock.angle += rock.spin * dt;
      if (rock.x < rock.radius || rock.x > WORLD.width - rock.radius) rock.vx *= -1;
      if (rock.y < rock.radius || rock.y > WORLD.height - rock.radius) rock.vy *= -1;
      const dx = ship.x - rock.x;
      const dy = ship.y - rock.y;
      const dist = Math.hypot(dx, dy);
      const min = rock.radius + SHIP.radius;
      if (dist > 0 && dist < min) {
        const nx = dx / dist;
        const ny = dy / dist;
        ship.x = rock.x + nx * min;
        ship.y = rock.y + ny * min;
        const along = ship.vx * nx + ship.vy * ny;
        if (along < 0) {
          ship.vx -= 1.6 * along * nx;
          ship.vy -= 1.6 * along * ny;
        }
      }
    }

    if (!demo) {
      for (let index = 0; index < state.resources.length; index += 1) {
        const cache = state.resources[index];
        if (cache.collected) continue;
        if (Math.hypot(ship.x - cache.x, ship.y - cache.y) < COLLECT_RADIUS) {
          cache.collected = true;
          state.credits += RESOURCE_CREDITS;
          log(`Helium-3 cache collected: +${RESOURCE_CREDITS} credits.`);
          state.toast = { text: `+${RESOURCE_CREDITS} credits — helium-3 cache`, until: state.elapsed + 2.2 };
          events |= EVENT_COLLECT;
        }
      }

      for (let index = 0; index < state.targets.length; index += 1) {
        const target = state.targets[index];
        if (target.charted) continue;
        if (Math.hypot(ship.x - target.x, ship.y - target.y) < CHART_RADIUS) {
          target.charted = true;
          target.revealed = true;
          state.charted += 1;
          state.credits += target.credits;
          log(`Charted ${target.name} — ${target.blurb} (+${target.credits} cr, ${state.charted}/6).`);
          state.toast = { text: `Charted ${target.name}! +${target.credits} credits`, until: state.elapsed + 3 };
          events |= EVENT_CHARTED;
          if (state.charted >= TARGET_COUNT) {
            state.outcome = OUTCOME_WIN;
            log('All six targets charted. The map is complete — mission accomplished!');
            events |= EVENT_WIN;
            return events;
          }
        }
      }

      if (state.elapsed >= MISSION_TIME) {
        state.outcome = OUTCOME_TIME;
        log(`Mission clock expired with ${TARGET_COUNT - state.charted} target${state.charted === TARGET_COUNT - 1 ? '' : 's'} uncharted.`);
        events |= EVENT_LOSE;
        return events;
      }
    }

    updateScanPulses(state, dt);
    return events;
  }

  reset();
  return { state, reset, step, nearestSun };
}
