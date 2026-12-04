// The scanner: its pulse, what it reveals, and the small sounds the game makes. A pulse
// expands from the ship, fades over SCAN.pulseTime, and marks every uncharted target inside
// SCAN.radius as revealed, so the minimap and the map itself start to show where to go next.
import { SCAN } from './config.js';

export function startScan(state) {
  const ship = state.ship;
  state.pulses.push({ x: ship.x, y: ship.y, age: 0 });
  let found = 0;
  for (let index = 0; index < state.targets.length; index += 1) {
    const target = state.targets[index];
    if (target.charted || target.revealed) continue;
    if (Math.hypot(target.x - ship.x, target.y - ship.y) <= SCAN.radius) {
      target.revealed = true;
      found += 1;
    }
  }
  return found;
}

/** Age every pulse and drop the ones that have finished expanding. */
export function updateScanPulses(state, dt) {
  for (let index = state.pulses.length - 1; index >= 0; index -= 1) {
    state.pulses[index].age += dt;
    if (state.pulses[index].age >= SCAN.pulseTime) state.pulses.splice(index, 1);
  }
}

// ---- Sounds: tiny WebAudio blips, made on the spot, no audio files and no network. ----

let audioContext = null;

function tone(frequency, duration, type, volume) {
  try {
    if (audioContext === null) audioContext = new (window.AudioContext || window.webkitAudioContext)();
    if (audioContext.state === 'suspended') audioContext.resume();
    const oscillator = audioContext.createOscillator();
    const gain = audioContext.createGain();
    oscillator.type = type;
    oscillator.frequency.value = frequency;
    gain.gain.setValueAtTime(volume, audioContext.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audioContext.currentTime + duration);
    oscillator.connect(gain);
    gain.connect(audioContext.destination);
    oscillator.start();
    oscillator.stop(audioContext.currentTime + duration);
  } catch {
    // Sound is garnish: a browser without audio still plays the game.
  }
}

/** The scanner's ping. */
export function scanSound() {
  tone(880, 0.18, 'sine', 0.08);
  setTimeout(() => tone(1320, 0.22, 'sine', 0.06), 90);
}

/** The two-note chime when a target is charted. */
export function discoverySound() {
  tone(523.25, 0.16, 'triangle', 0.1);
  setTimeout(() => tone(783.99, 0.28, 'triangle', 0.1), 120);
}

/** A soft click when a resource cache is collected. */
export function collectSound() {
  tone(1046.5, 0.1, 'sine', 0.06);
}
