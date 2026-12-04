// The survey ship: thrust, drift, fuel and the engine trail. No drawing and no browser in
// here, only the numbers the world steps each fixed tick.
import { SHIP, WORLD } from './config.js';

/** A fresh ship at (x, y), pointing up, tanks full, no waypoint set. */
export function createShip(x, y) {
  return {
    x,
    y,
    vx: 0,
    vy: 0,
    angle: -Math.PI / 2,
    fuel: SHIP.fuelMax,
    thrusting: false,
    flame: 0,
    trail: [],
    waypoint: null,
    /** Seconds spent adrift with no fuel and almost no speed. */
    adrift: 0,
  };
}

/**
 * The thrust vector that steers the ship toward (tx, ty) and brakes as it arrives: aim for a
 * speed that grows with distance, then thrust against the difference from the current
 * velocity. Returns ax, ay in [-1, 1] and whether the ship has arrived.
 */
export function steerToward(ship, tx, ty) {
  const dx = tx - ship.x;
  const dy = ty - ship.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 24) return { ax: 0, ay: 0, arrived: true };
  const want = Math.min(SHIP.maxSpeed * 0.85, dist * 0.9);
  const dvx = (dx / dist) * want - ship.vx;
  const dvy = (dy / dist) * want - ship.vy;
  const mag = Math.hypot(dvx, dvy);
  if (mag < 1) return { ax: 0, ay: 0, arrived: false };
  const power = Math.min(1, mag / SHIP.thrust);
  return { ax: (dvx / mag) * power, ay: (dvy / mag) * power, arrived: false };
}

/**
 * Apply one step of thrust (ax, ay in [-1, 1]) and drag, then move the ship and bounce it
 * softly off the map's edge. Burning fuel turns the ship toward the thrust and lights the
 * flame; with empty tanks there is no thrust at all, only drift.
 */
export function applyShipPhysics(ship, ax, ay, dt) {
  const mag = Math.hypot(ax, ay);
  ship.thrusting = false;
  if (mag > 0.05 && ship.fuel > 0) {
    const nx = ax / Math.max(1, mag);
    const ny = ay / Math.max(1, mag);
    const power = Math.min(1, mag);
    ship.vx += nx * SHIP.thrust * power * dt;
    ship.vy += ny * SHIP.thrust * power * dt;
    ship.angle = Math.atan2(ny, nx);
    ship.fuel = Math.max(0, ship.fuel - SHIP.fuelDrain * power * dt);
    ship.thrusting = true;
    ship.flame = Math.min(1, ship.flame + dt * 8);
  } else {
    ship.flame = Math.max(0, ship.flame - dt * 6);
  }
  const drag = Math.max(0, 1 - SHIP.drag * dt);
  ship.vx *= drag;
  ship.vy *= drag;
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > SHIP.maxSpeed) {
    ship.vx *= SHIP.maxSpeed / speed;
    ship.vy *= SHIP.maxSpeed / speed;
  }
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  const margin = SHIP.radius;
  if (ship.x < margin) {
    ship.x = margin;
    ship.vx = Math.abs(ship.vx) * 0.5;
  } else if (ship.x > WORLD.width - margin) {
    ship.x = WORLD.width - margin;
    ship.vx = -Math.abs(ship.vx) * 0.5;
  }
  if (ship.y < margin) {
    ship.y = margin;
    ship.vy = Math.abs(ship.vy) * 0.5;
  } else if (ship.y > WORLD.height - margin) {
    ship.y = WORLD.height - margin;
    ship.vy = -Math.abs(ship.vy) * 0.5;
  }
  ship.trail.push({ x: ship.x, y: ship.y });
  if (ship.trail.length > SHIP.trailLength) ship.trail.shift();
}

/** The ship's current speed, in world pixels per second. */
export function shipSpeed(ship) {
  return Math.hypot(ship.vx, ship.vy);
}
