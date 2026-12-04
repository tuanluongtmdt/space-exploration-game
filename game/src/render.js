// Drawing only: the world's state and the current screen in, pixels out. The 1280x720
// window is a camera over the 3200x2400 star map, centred on the ship and clamped to the
// map's edge; the margin around the window is filled with the backdrop colour. The HUD and
// the title, pause and end panels are drawn by hud.js; this file draws the world itself.
import { FONT, PALETTE, SCAN, SHIP, VIEW, WORLD } from './config.js';
import { KIND_PLANET } from './world.js';
import { drawEndPanel, drawHud, drawPausedPanel, drawTitlePanel } from './hud.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

function clamp(value, low, high) {
  return Math.min(high, Math.max(low, value));
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const camera = { x: WORLD.width / 2, y: WORLD.height / 2 };

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / VIEW.width, height / VIEW.height);
    view.x = (width - VIEW.width * view.scale) / 2;
    view.y = (height - VIEW.height * view.scale) / 2;
  }

  const fonts = new Map();
  function text(value, x, y, size, color, align) {
    if (!fonts.has(size)) fonts.set(size, `${size}px ${FONT}`);
    context.font = fonts.get(size);
    context.fillStyle = color;
    context.textAlign = align;
    context.fillText(value, x, y);
  }

  function updateCamera(state) {
    const ship = state.ship;
    camera.x = clamp(ship.x, VIEW.width / 2, WORLD.width - VIEW.width / 2);
    camera.y = clamp(ship.y, VIEW.height / 2, WORLD.height - VIEW.height / 2);
  }

  /** Turn a point on the page (client pixels) into a point in the world. */
  function toWorld(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const logicalX = ((clientX - rect.left) / rect.width) * VIEW.width;
    const logicalY = ((clientY - rect.top) / rect.height) * VIEW.height;
    return {
      x: camera.x + (logicalX - VIEW.width / 2),
      y: camera.y + (logicalY - VIEW.height / 2),
    };
  }

  function drawBackground(state) {
    context.fillStyle = PALETTE.space;
    context.fillRect(camera.x - VIEW.width / 2, camera.y - VIEW.height / 2, VIEW.width, VIEW.height);
    for (let index = 0; index < state.nebulae.length; index += 1) {
      const nebula = state.nebulae[index];
      const gradient = context.createRadialGradient(nebula.x, nebula.y, 0, nebula.x, nebula.y, nebula.r);
      gradient.addColorStop(0, nebula.color);
      gradient.addColorStop(1, 'rgba(10, 14, 30, 0)');
      context.fillStyle = gradient;
      context.beginPath();
      context.arc(nebula.x, nebula.y, nebula.r, 0, Math.PI * 2);
      context.fill();
    }
    // Two star layers, each scrolling slower than the camera: the parallax that sells depth.
    for (let index = 0; index < state.stars.length; index += 1) {
      const star = state.stars[index];
      const wrappedX = (((star.x - camera.x * star.layer) % VIEW.width) + VIEW.width) % VIEW.width;
      const wrappedY = (((star.y - camera.y * star.layer) % VIEW.height) + VIEW.height) % VIEW.height;
      const screenX = camera.x - VIEW.width / 2 + wrappedX;
      const screenY = camera.y - VIEW.height / 2 + wrappedY;
      const twinkle = 0.55 + 0.45 * Math.sin(state.elapsed * 2 + star.twinkle);
      context.globalAlpha = twinkle;
      context.fillStyle = '#dfe9ff';
      context.beginPath();
      context.arc(screenX, screenY, star.r, 0, Math.PI * 2);
      context.fill();
    }
    context.globalAlpha = 1;
  }

  function drawSun(sun, time) {
    const pulse = 1 + 0.03 * Math.sin(time * 1.5 + sun.x);
    const gradient = context.createRadialGradient(sun.x, sun.y, 0, sun.x, sun.y, sun.radius * 2.4 * pulse);
    gradient.addColorStop(0, sun.color);
    gradient.addColorStop(0.35, 'rgba(255, 180, 80, 0.35)');
    gradient.addColorStop(1, 'rgba(255, 180, 80, 0)');
    context.fillStyle = gradient;
    context.beginPath();
    context.arc(sun.x, sun.y, sun.radius * 2.4 * pulse, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.sunCore;
    context.beginPath();
    context.arc(sun.x, sun.y, sun.radius * 0.62, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = sun.color;
    context.beginPath();
    context.arc(sun.x, sun.y, sun.radius * 0.8, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.sunCore;
    context.beginPath();
    context.arc(sun.x, sun.y, sun.radius * 0.55, 0, Math.PI * 2);
    context.fill();
    text(sun.name, sun.x, sun.y + sun.radius + 26, 18, PALETTE.muted, 'center');
    text('scoop fuel here', sun.x, sun.y + sun.radius + 48, 14, PALETTE.muted, 'center');
  }

  function drawPlanet(target, time) {
    if (target.ring) {
      context.strokeStyle = 'rgba(220, 200, 160, 0.7)';
      context.lineWidth = 5;
      context.beginPath();
      context.ellipse(target.x, target.y, target.radius * 1.7, target.radius * 0.42, -0.35, 0, Math.PI * 2);
      context.stroke();
    }
    const gradient = context.createRadialGradient(
      target.x - target.radius * 0.35, target.y - target.radius * 0.35, target.radius * 0.1,
      target.x, target.y, target.radius,
    );
    gradient.addColorStop(0, '#ffffff');
    gradient.addColorStop(0.25, target.color);
    gradient.addColorStop(1, '#0a0e1e');
    context.fillStyle = gradient;
    context.beginPath();
    context.arc(target.x, target.y, target.radius, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = 'rgba(0, 0, 0, 0.25)';
    for (let index = 0; index < target.craters.length; index += 1) {
      const crater = target.craters[index];
      context.beginPath();
      context.arc(target.x + crater.dx, target.y + crater.dy, crater.r, 0, Math.PI * 2);
      context.fill();
    }
    if (target.charted) {
      context.strokeStyle = PALETTE.good;
      context.lineWidth = 3;
      context.beginPath();
      context.arc(target.x, target.y, target.radius + 10, 0, Math.PI * 2);
      context.stroke();
      text('✓ ' + target.name, target.x, target.y - target.radius - 14, 18, PALETTE.good, 'center');
    } else if (target.revealed) {
      context.strokeStyle = PALETTE.anomaly;
      context.setLineDash([8, 6]);
      context.lineWidth = 2;
      context.beginPath();
      context.arc(target.x, target.y, target.radius + 10, 0, Math.PI * 2);
      context.stroke();
      context.setLineDash([]);
      text('◆ ' + target.name + ' — survey target', target.x, target.y - target.radius - 14, 18, PALETTE.anomaly, 'center');
    } else {
      text('? uncharted signal', target.x, target.y - target.radius - 14, 16, PALETTE.muted, 'center');
    }
  }

  function drawAnomaly(target, time) {
    const pulse = 1 + 0.18 * Math.sin(time * 3 + target.x);
    const size = target.radius * pulse;
    context.strokeStyle = PALETTE.anomaly;
    context.lineWidth = 3;
    context.beginPath();
    context.moveTo(target.x, target.y - size);
    context.lineTo(target.x + size, target.y);
    context.lineTo(target.x, target.y + size);
    context.lineTo(target.x - size, target.y);
    context.closePath();
    context.stroke();
    context.fillStyle = 'rgba(199, 125, 255, 0.18)';
    context.fill();
    context.beginPath();
    context.arc(target.x, target.y, 6, 0, Math.PI * 2);
    context.fillStyle = PALETTE.anomaly;
    context.fill();
    if (target.charted) {
      text('✓ ' + target.name, target.x, target.y - size - 16, 18, PALETTE.good, 'center');
    } else if (target.revealed) {
      text('◆ ' + target.name + ' — survey target', target.x, target.y - size - 16, 18, PALETTE.anomaly, 'center');
    } else {
      text('? uncharted signal', target.x, target.y - size - 16, 16, PALETTE.muted, 'center');
    }
  }

  function drawRocks(state) {
    for (let index = 0; index < state.rocks.length; index += 1) {
      const rock = state.rocks[index];
      context.save();
      context.translate(rock.x, rock.y);
      context.rotate(rock.angle);
      context.fillStyle = PALETTE.rock;
      context.beginPath();
      context.moveTo(rock.vertices[0].dx, rock.vertices[0].dy);
      for (let v = 1; v < rock.vertices.length; v += 1) {
        context.lineTo(rock.vertices[v].dx, rock.vertices[v].dy);
      }
      context.closePath();
      context.fill();
      context.restore();
    }
  }

  function drawResources(state, time) {
    for (let index = 0; index < state.resources.length; index += 1) {
      const cache = state.resources[index];
      if (cache.collected) continue;
      const bob = Math.sin(time * 2 + cache.phase) * 4;
      const size = 12 + Math.sin(time * 3 + cache.phase) * 2;
      context.save();
      context.translate(cache.x, cache.y + bob);
      context.rotate(Math.PI / 4);
      context.fillStyle = PALETTE.resource;
      context.fillRect(-size / 2, -size / 2, size, size);
      context.restore();
      text('helium-3', cache.x, cache.y + bob + 30, 13, PALETTE.muted, 'center');
    }
  }

  function drawShip(state, time) {
    const ship = state.ship;
    // The engine trail: a fading line through where the ship has drifted.
    const trail = ship.trail;
    if (trail.length > 1) {
      for (let index = 1; index < trail.length; index += 1) {
        context.strokeStyle = `rgba(79, 195, 247, ${(index / trail.length) * 0.45})`;
        context.lineWidth = 2.5;
        context.beginPath();
        context.moveTo(trail[index - 1].x, trail[index - 1].y);
        context.lineTo(trail[index].x, trail[index].y);
        context.stroke();
      }
    }
    context.save();
    context.translate(ship.x, ship.y);
    context.rotate(ship.angle);
    if (ship.thrusting || ship.flame > 0.05) {
      const flicker = 1 + 0.25 * Math.sin(time * 40);
      const flameLength = (18 + 26 * ship.flame) * flicker;
      const flameGradient = context.createLinearGradient(-SHIP.radius, 0, -SHIP.radius - flameLength, 0);
      flameGradient.addColorStop(0, PALETTE.flameCore);
      flameGradient.addColorStop(1, 'rgba(255, 154, 60, 0)');
      context.fillStyle = flameGradient;
      context.beginPath();
      context.moveTo(-SHIP.radius + 2, -7);
      context.lineTo(-SHIP.radius - flameLength, 0);
      context.lineTo(-SHIP.radius + 2, 7);
      context.closePath();
      context.fill();
    }
    // The ship itself: a dart hull with a gold stripe and a glass cockpit.
    context.fillStyle = PALETTE.ship;
    context.beginPath();
    context.moveTo(SHIP.radius + 6, 0);
    context.lineTo(-SHIP.radius, -11);
    context.lineTo(-SHIP.radius + 6, 0);
    context.lineTo(-SHIP.radius, 11);
    context.closePath();
    context.fill();
    context.fillStyle = PALETTE.shipAccent;
    context.fillRect(-4, -2.5, 12, 5);
    context.fillStyle = '#7cc7ff';
    context.beginPath();
    context.arc(4, 0, 4, 0, Math.PI * 2);
    context.fill();
    context.restore();

    if (ship.waypoint !== null) {
      context.strokeStyle = PALETTE.good;
      context.lineWidth = 2;
      context.beginPath();
      context.arc(ship.waypoint.x, ship.waypoint.y, 10, 0, Math.PI * 2);
      context.stroke();
      context.beginPath();
      context.moveTo(ship.waypoint.x - 14, ship.waypoint.y);
      context.lineTo(ship.waypoint.x + 14, ship.waypoint.y);
      context.moveTo(ship.waypoint.x, ship.waypoint.y - 14);
      context.lineTo(ship.waypoint.x, ship.waypoint.y + 14);
      context.stroke();
      context.setLineDash([6, 8]);
      context.beginPath();
      context.moveTo(ship.x, ship.y);
      context.lineTo(ship.waypoint.x, ship.waypoint.y);
      context.stroke();
      context.setLineDash([]);
    }
  }

  function drawPulses(state) {
    for (let index = 0; index < state.pulses.length; index += 1) {
      const pulse = state.pulses[index];
      const progress = pulse.age / SCAN.pulseTime;
      const radius = SCAN.radius * progress;
      context.strokeStyle = `rgba(124, 199, 255, ${0.8 * (1 - progress)})`;
      context.lineWidth = 3;
      context.beginPath();
      context.arc(pulse.x, pulse.y, radius, 0, Math.PI * 2);
      context.stroke();
      context.strokeStyle = `rgba(124, 199, 255, ${0.35 * (1 - progress)})`;
      context.lineWidth = 10;
      context.beginPath();
      context.arc(pulse.x, pulse.y, radius * 0.85, 0, Math.PI * 2);
      context.stroke();
    }
  }

  function drawWorld(state) {
    drawBackground(state);
    for (let index = 0; index < state.suns.length; index += 1) drawSun(state.suns[index], state.elapsed);
    for (let index = 0; index < state.targets.length; index += 1) {
      const target = state.targets[index];
      if (target.kind === KIND_PLANET) drawPlanet(target, state.elapsed);
      else drawAnomaly(target, state.elapsed);
    }
    drawRocks(state);
    drawResources(state, state.elapsed);
    drawPulses(state);
    drawShip(state, state.elapsed);
  }

  /** Paint one frame: the world through the camera, then the HUD or a panel. */
  function draw(state, screen, best) {
    updateCamera(state);
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    context.save();
    context.translate(VIEW.width / 2 - camera.x, VIEW.height / 2 - camera.y);
    context.textBaseline = 'alphabetic';
    drawWorld(state);
    context.restore();
    drawHud(context, text, state, screen);
    if (screen === SCREEN_TITLE) drawTitlePanel(context, text, state, best);
    else if (screen === SCREEN_PAUSED) drawPausedPanel(context, text, state);
    else if (screen === SCREEN_OVER) drawEndPanel(context, text, state, best);
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw, toWorld, camera };
}
