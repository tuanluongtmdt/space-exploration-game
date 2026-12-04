// The interface over the world: the top bar (fuel gauge, mission clock, credits, targets),
// the minimap, the discovery log, the toast that lands when something is found, and the
// title, pause and end panels. The renderer hands this file its canvas context and its text
// helper, so every panel here is drawn in the same 1280x720 logical space as the world.
import { MISSION_TIME, PALETTE, SCAN, SHIP, TARGET_COUNT, VIEW, WORLD } from './config.js';
import { KIND_ANOMALY, KIND_SUN, OUTCOME_ADRIFT, OUTCOME_TIME, OUTCOME_WIN } from './world.js';

const MINIMAP = { width: 220, height: 165, x: 0, y: 0 };
MINIMAP.x = VIEW.width - MINIMAP.width - 16;
MINIMAP.y = 16;

function formatTime(seconds) {
  const left = Math.max(0, Math.ceil(seconds));
  const minutes = Math.floor(left / 60);
  const rest = left % 60;
  return `${minutes}:${rest < 10 ? '0' : ''}${rest}`;
}

function drawBar(context, x, y, width, height, fraction, color, background) {
  context.fillStyle = background;
  context.fillRect(x, y, width, height);
  context.fillStyle = color;
  context.fillRect(x, y, width * Math.min(1, Math.max(0, fraction)), height);
  context.strokeStyle = PALETTE.panelBorder;
  context.lineWidth = 1;
  context.strokeRect(x, y, width, height);
}

function drawTopBar(context, text, state) {
  const ship = state.ship;
  const timeLeft = MISSION_TIME - state.elapsed;
  const fuelColor = ship.fuel > 30 ? PALETTE.fuel : ship.fuel > 12 ? PALETTE.warn : PALETTE.bad;
  const timeColor = timeLeft > 60 ? PALETTE.text : PALETTE.bad;

  context.fillStyle = PALETTE.panel;
  context.fillRect(0, 0, VIEW.width, 64);
  context.strokeStyle = PALETTE.panelBorder;
  context.lineWidth = 1;
  context.beginPath();
  context.moveTo(0, 64);
  context.lineTo(VIEW.width, 64);
  context.stroke();

  text('FUEL', 16, 13, 13, PALETTE.muted, 'left');
  drawBar(context, 16, 30, 190, 16, ship.fuel / SHIP.fuelMax, fuelColor, '#16202e');
  text(`${Math.round(ship.fuel)}%`, 212, 44, 16, fuelColor, 'left');
  if (ship.fuel <= 0) text('ADRIFT — reach a sun!', 212, 58, 13, PALETTE.bad, 'left');

  text('TIME', 300, 13, 13, PALETTE.muted, 'left');
  text(formatTime(timeLeft), 300, 50, 26, timeColor, 'left');

  text('CREDITS', 470, 13, 13, PALETTE.muted, 'left');
  text(`${state.credits}`, 470, 50, 26, PALETTE.resource, 'left');

  text('TARGETS', 620, 13, 13, PALETTE.muted, 'left');
  text(`${state.charted} / ${TARGET_COUNT}`, 620, 50, 26, state.charted === TARGET_COUNT ? PALETTE.good : PALETTE.text, 'left');

  const scanReady = state.scanCooldown <= 0;
  text('SCANNER [E]', 800, 13, 13, PALETTE.muted, 'left');
  text(scanReady ? 'READY' : `${Math.ceil(state.scanCooldown)}s`, 800, 50, 22, scanReady ? PALETTE.good : PALETTE.muted, 'left');
}

function drawMinimap(context, text, state) {
  const scaleX = MINIMAP.width / WORLD.width;
  const scaleY = MINIMAP.height / WORLD.height;
  context.fillStyle = PALETTE.panel;
  context.fillRect(MINIMAP.x, MINIMAP.y, MINIMAP.width, MINIMAP.height);
  context.strokeStyle = PALETTE.panelBorder;
  context.lineWidth = 1;
  context.strokeRect(MINIMAP.x, MINIMAP.y, MINIMAP.width, MINIMAP.height);
  text('STAR MAP', MINIMAP.x + 8, MINIMAP.y + 16, 12, PALETTE.muted, 'left');

  for (let index = 0; index < state.suns.length; index += 1) {
    const sun = state.suns[index];
    context.fillStyle = PALETTE.sun;
    context.beginPath();
    context.arc(MINIMAP.x + sun.x * scaleX, MINIMAP.y + sun.y * scaleY, 5, 0, Math.PI * 2);
    context.fill();
  }
  for (let index = 0; index < state.targets.length; index += 1) {
    const target = state.targets[index];
    const x = MINIMAP.x + target.x * scaleX;
    const y = MINIMAP.y + target.y * scaleY;
    if (target.charted) {
      context.fillStyle = PALETTE.good;
      context.beginPath();
      context.arc(x, y, 4, 0, Math.PI * 2);
      context.fill();
    } else if (target.revealed) {
      context.fillStyle = target.kind === KIND_ANOMALY ? PALETTE.anomaly : '#7cc7ff';
      context.beginPath();
      context.arc(x, y, 4, 0, Math.PI * 2);
      context.fill();
    }
    // Unrevealed targets stay off the map: the scanner has to earn them.
  }
  for (let index = 0; index < state.resources.length; index += 1) {
    const cache = state.resources[index];
    if (cache.collected) continue;
    context.fillStyle = PALETTE.resource;
    context.fillRect(MINIMAP.x + cache.x * scaleX - 1.5, MINIMAP.y + cache.y * scaleY - 1.5, 3, 3);
  }
  // The viewport rectangle: where the camera is looking right now.
  context.strokeStyle = 'rgba(238, 244, 255, 0.5)';
  context.strokeRect(
    MINIMAP.x + (state.ship.x - VIEW.width / 2) * scaleX,
    MINIMAP.y + (state.ship.y - VIEW.height / 2) * scaleY,
    VIEW.width * scaleX,
    VIEW.height * scaleY,
  );
  // The ship.
  context.fillStyle = '#ffffff';
  context.beginPath();
  context.arc(MINIMAP.x + state.ship.x * scaleX, MINIMAP.y + state.ship.y * scaleY, 3.5, 0, Math.PI * 2);
  context.fill();
}

function drawLog(context, text, state) {
  const width = 520;
  const height = 148;
  const x = 16;
  const y = VIEW.height - height - 16;
  context.fillStyle = PALETTE.panel;
  context.fillRect(x, y, width, height);
  context.strokeStyle = PALETTE.panelBorder;
  context.lineWidth = 1;
  context.strokeRect(x, y, width, height);
  text('DISCOVERY LOG', x + 12, y + 20, 13, PALETTE.muted, 'left');
  const entries = state.log.slice(-5);
  context.font = `14px ${'system-ui, -apple-system, "Segoe UI", sans-serif'}`;
  for (let index = 0; index < entries.length; index += 1) {
    const entry = entries[index];
    const minutes = Math.floor(entry.t / 60);
    const seconds = Math.floor(entry.t % 60);
    const stamp = `${minutes}:${seconds < 10 ? '0' : ''}${seconds}`;
    let line = `[${stamp}] ${entry.text}`;
    // Keep the line inside the panel, trimming the middle so the credits and the
    // charted count at the end of the line survive.
    if (context.measureText(line).width > width - 24) {
      const tail = line.slice(-20);
      let head = line.slice(0, -20);
      while (head.length > 4 && context.measureText(`${head}…${tail}`).width > width - 24) {
        head = head.slice(0, -1);
      }
      line = `${head}…${tail}`;
    }
    text(line, x + 12, y + 46 + index * 20, 14, PALETTE.text, 'left');
  }
}

function drawToast(context, text, state) {
  if (state.toast === null || state.elapsed > state.toast.until) return;
  const message = state.toast.text;
  context.font = `22px ${'system-ui, -apple-system, "Segoe UI", sans-serif'}`;
  const width = context.measureText(message).width + 48;
  const x = (VIEW.width - width) / 2;
  const y = 84;
  context.fillStyle = 'rgba(20, 40, 24, 0.92)';
  context.fillRect(x, y, width, 40);
  context.strokeStyle = PALETTE.good;
  context.lineWidth = 2;
  context.strokeRect(x, y, width, 40);
  text(message, VIEW.width / 2, y + 27, 22, PALETTE.good, 'center');
}

function drawHint(context, text, state) {
  if (state.charted === 0 && state.elapsed < 20) {
    text('Press E to scan — revealed targets appear on the star map.', VIEW.width / 2, VIEW.height - 24, 16, PALETTE.muted, 'center');
  }
}

/** The interface over the world while playing: top bar, minimap, log, toast and hint. */
export function drawHud(context, text, state, screen) {
  if (screen === 'title') return;
  context.textBaseline = 'alphabetic';
  drawTopBar(context, text, state);
  drawMinimap(context, text, state);
  drawLog(context, text, state);
  drawToast(context, text, state);
  if (screen === 'play') drawHint(context, text, state);
}

function drawPanel(context, text, title, lines, prompt, accent) {
  const width = 680;
  const lineHeight = 30;
  const height = 150 + lines.length * lineHeight + 64;
  const x = (VIEW.width - width) / 2;
  const y = (VIEW.height - height) / 2;
  context.fillStyle = PALETTE.panel;
  context.fillRect(x, y, width, height);
  context.strokeStyle = accent || PALETTE.panelBorder;
  context.lineWidth = 2;
  context.strokeRect(x, y, width, height);
  context.textBaseline = 'alphabetic';
  text(title, VIEW.width / 2, y + 72, 46, PALETTE.text, 'center');
  for (let index = 0; index < lines.length; index += 1) {
    text(lines[index], VIEW.width / 2, y + 122 + index * lineHeight, 20, PALETTE.muted, 'center');
  }
  text(prompt, VIEW.width / 2, y + height - 32, 22, PALETTE.resource, 'center');
}

const TITLE_LINES = [
  'Pilot the survey ship Starlight across a procedurally charted star map.',
  'Chart all 6 survey targets before the mission clock runs out.',
  'WASD / arrows — thrust    E or Space — scanner    Click — set a waypoint',
  'Fuel burns with thrust. Scoop more near a sun. Helium-3 caches pay credits.',
  '',
];

export function drawTitlePanel(context, text, state, best) {
  TITLE_LINES[4] = best > 0 ? `Best run: ${best} credits.` : 'Your first survey awaits, Cartographer.';
  drawPanel(context, text, 'STARLIGHT CARTOGRAPHER', TITLE_LINES, 'Press Enter, Space or click to launch', PALETTE.fuel);
}

export function drawPausedPanel(context, text, state) {
  drawPanel(context, text, 'Paused', ['The stars will wait for you.'], 'Press P to resume', null);
}

export function drawEndPanel(context, text, state, best) {
  const won = state.outcome === OUTCOME_WIN;
  const title = won ? 'MISSION COMPLETE' : state.outcome === OUTCOME_TIME ? 'TIME EXPIRED' : 'ADRIFT IN THE DARK';
  const lines = [
    won ? 'All six targets charted. The map of this sector is complete.' : state.outcome === OUTCOME_TIME
      ? `The clock ran out with ${TARGET_COUNT - state.charted} target${TARGET_COUNT - state.charted === 1 ? '' : 's'} still uncharted.`
      : 'Your tanks ran dry far from any sun, and the drift never stopped.',
    `Targets charted: ${state.charted} / ${TARGET_COUNT}      Credits earned: ${state.credits}`,
    best > 0 ? `Best run: ${best} credits.` : '',
  ];
  drawPanel(context, text, title, lines, 'Press Enter, Space or click to fly again', won ? PALETTE.good : PALETTE.bad);
}
