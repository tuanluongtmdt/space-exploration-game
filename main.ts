// Starlight Cartographer — the hand-in program for this make.fun entry.
//
// What this file does, in plain terms: it takes the finished game that lives
// in the game/ folder next to this file (a self-contained set of static files
// a browser can open with no network at all) together with the screenshots in
// screenshots/, copies both into the hand-in directory, and writes a
// dossier.json there. That dossier is the summary the judge reads first: it
// lists every file, its size, and the screenshots, and it is produced by the
// vendored make.fun library (vendor/makefun-game.ts), not by hand.
//
// The hand-in directory is /output inside the grader's container. When you run
// this locally, set MAKEFUN_OUTPUT_DIR to point somewhere else instead:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// and you can serve the game yourself with `node serve.ts`, then open
// http://localhost:8080.
//
// The game itself is Starlight Cartographer: you chart an unmapped sector of
// space, scanning star systems, logging what you find, and steering a survey
// ship between them. The entry point below only packages it; all of the play
// lives in game/.

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { closeSync, lstatSync, openSync, readdirSync, readSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';
import { DOSSIER_MAX_BYTES, DOSSIER_MAX_IMAGES, DossierError, GAME_PATH_MAX_BYTES, INDEX_HTML_MAX_BYTES, type DossierCaps } from './vendor/makefun-game.ts';

// Where this file lives, and where the hand-in goes.
const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// Stage the entry: the game folder, then the screenshots beside it.
mkdirSync(outputDir, { recursive: true });
cpSync(join(repoRoot, 'game'), join(outputDir, 'game'), { recursive: true });
mkdirSync(join(outputDir, 'screenshots'), { recursive: true });
if (existsSync(join(repoRoot, 'screenshots'))) {
  cpSync(join(repoRoot, 'screenshots'), join(outputDir, 'screenshots'), { recursive: true });
}

// The caps the scorer enforces (reference/gate.json). Only text_max_bytes
// changes how many bytes the dossier itself may hold; the rest are guard
// rails that refuse an entry the scorer would refuse anyway: at most 4
// screenshots and none over 256 KiB; at most 993 files inside game/ and 48 MiB
// of game files in total; no path under game/ longer than 1000 bytes. game/
// sits beside /output's own 1000-entry cap, its screenshots/ and dossier.json.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  writeFileSync(
    join(outputDir, 'dossier.json'),
    buildDossier(outputDir, caps),
  );
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  // buildDossier stops at the first thing it refuses, so print every refusal
  // found instead, each with the path and the cap it breaks, then exit 1.
  // The grader keeps a run's output, so read this report from a local run.
  console.error(formatRefusalReport(outputDir, 'game', caps, err));
  process.exitCode = 1;
}

// ---- Refusal reporting: the same checks buildDossier makes, listed in full ----

/** Format a count the way the report prints it, with thousands separators. */
function formatCount(value: number): string {
  return value.toLocaleString('en-US');
}

/** True when `path` exists and is a directory; false for anything else. */
function isDirectory(path: string): boolean {
  try {
    return lstatSync(path).isDirectory();
  } catch {
    return false;
  }
}

/**
 * Read one directory, returning its entries. When the directory cannot be
 * read at all, record that as a refusal and return an empty list.
 */
function readEntries(path: string, shown: string, found: string[]) {
  try {
    return readdirSync(path, { withFileTypes: true });
  } catch {
    found.push(`dossier: ${shown} cannot be read`);
    return [];
  }
}

/**
 * Every refusal buildDossier would make of `dir` under `caps`, one line each.
 * buildDossier itself stops at the first refusal it meets; this walks the
 * whole entry so the report can name them all. A line is either a cap
 * (`dossier cap:`) with the path over it and what was measured — a count or a
 * byte total — or another rule a file breaks (`dossier:`). `root` is the
 * directory the kit hands in, game or app. Only directory listings and each
 * screenshot's first 8 bytes are read.
 */
function collectRefusals(dir: string, root: 'game' | 'app', caps: DossierCaps): string[] {
  const found: string[] = [];
  const capFor = (kind: 'max_files' | 'max_bytes' | 'path_max_bytes'): number | undefined =>
    (caps as unknown as Record<string, number | undefined>)[`${root}_${kind}`];

  // --- The game tree, walked the way buildDossier walks it ---
  const treeDir = join(dir, root);
  const maxEntries = capFor('max_files') ?? Infinity;
  const maxTreeBytes = capFor('max_bytes') ?? Infinity;
  const maxPathBytes = capFor('path_max_bytes') ?? GAME_PATH_MAX_BYTES;

  if (!isDirectory(treeDir)) {
    found.push(`dossier: ${root}/ is missing or not a directory (it is a directory of static files, its index.html at its root)`);
  } else {
    const files: { path: string; bytes: number }[] = [];
    const directories: string[] = [];
    const longPaths: string[] = [];
    // How many entries sit under each top-level folder: where an over-cap
    // count comes from.
    const underTopLevel = new Map<string, number>();
    let entries = 0;
    const pending = [''];
    while (pending.length > 0) {
      const rel = pending.pop()!;
      const shownDir = rel === '' ? `${root}/` : `${root}/${rel}/`;
      for (const entry of readEntries(rel === '' ? treeDir : join(treeDir, rel), shownDir, found)) {
        const path = rel === '' ? entry.name : `${rel}/${entry.name}`;
        const pathBytes = Buffer.byteLength(path);
        if (pathBytes > maxPathBytes) {
          longPaths.push(`dossier cap: ${root}/${path} is a path of ${formatCount(pathBytes)} bytes (max ${formatCount(maxPathBytes)})`);
        }
        entries++;
        const top = path.split('/')[0]!;
        const stat = lstatSync(join(treeDir, path));
        if (stat.isDirectory()) {
          directories.push(path);
          pending.push(path);
        } else if (stat.isFile()) {
          files.push({ path, bytes: stat.size });
        } else {
          found.push(`dossier: ${root}/${path} is a symbolic link or special file (${root}/ holds plain files and directories only)`);
        }
        if (rel !== '') underTopLevel.set(top, (underTopLevel.get(top) ?? 0) + 1);
      }
    }
    found.push(...longPaths.slice(0, 5));
    if (longPaths.length > 5) {
      found.push(`dossier cap: ... and ${formatCount(longPaths.length - 5)} more paths under ${root}/ over ${formatCount(maxPathBytes)} bytes`);
    }
    if (entries > maxEntries) {
      const busiest = [...underTopLevel]
        .sort((a, b) => b[1] - a[1])
        .slice(0, 3)
        .map(([top, count]) => `${root}/${top}/ (${formatCount(count)})`);
      found.push(`dossier cap: ${root}/ has ${formatCount(entries)} files and directories (max ${formatCount(maxEntries)})${busiest.length > 0 ? `; the most in ${busiest.join(', ')}` : ''}`);
    }
    const totalBytes = files.reduce((sum, file) => sum + file.bytes, 0);
    if (totalBytes > maxTreeBytes) {
      const largest = [...files]
        .sort((a, b) => b.bytes - a.bytes)
        .slice(0, 3)
        .map((file) => `${root}/${file.path} (${formatCount(file.bytes)} bytes)`);
      found.push(`dossier cap: ${root}/'s files come to ${formatCount(totalBytes)} bytes (max ${formatCount(maxTreeBytes)}); the largest: ${largest.join(', ')}`);
    }
    const index = files.find((file) => file.path === 'index.html');
    if (directories.includes('index.html')) {
      found.push(`dossier: ${root}/index.html is a directory, not the page`);
    } else if (index === undefined) {
      found.push(`dossier: ${root}/index.html is missing (the page a browser opens, at ${root}/'s root)`);
    } else if (index.bytes > INDEX_HTML_MAX_BYTES) {
      found.push(`dossier cap: ${root}/index.html is ${formatCount(index.bytes)} bytes (max ${formatCount(INDEX_HTML_MAX_BYTES)})`);
    }
  }

  // --- screenshots/: plain files whose names do not start with '.', in name order ---
  checkScreenshots(dir, caps, found);
  return found;
}

/**
 * The screenshots/ half of collectRefusals, kept apart so the two halves of
 * the entry can be read on their own: the game tree above, the cover images
 * here. Appends any refusal it finds to `found` and returns nothing.
 */
function checkScreenshots(dir: string, caps: DossierCaps, found: string[]): void {
  const shotsDir = join(dir, 'screenshots');
  const maxShots = Math.min(caps.screenshots?.max ?? DOSSIER_MAX_IMAGES, DOSSIER_MAX_IMAGES);
  const maxShotBytes = Math.min(caps.screenshots?.max_bytes ?? DOSSIER_MAX_BYTES, DOSSIER_MAX_BYTES);
  if (!isDirectory(shotsDir)) {
    found.push('dossier: screenshots/ is missing or not a directory (it holds your PNG or JPEG screenshots, the first by name the cover)');
    return;
  }
  const shots = readEntries(shotsDir, 'screenshots/', found)
    .filter((entry) => entry.isFile() && !entry.name.startsWith('.'))
    .map((entry) => entry.name)
    .sort();
  if (shots.length === 0) {
    found.push('dossier: screenshots/ holds no image (the first by name is the cover)');
  }
  if (shots.length > maxShots) {
    found.push(`dossier cap: screenshots/ has ${formatCount(shots.length)} files (max ${formatCount(maxShots)}): ${shots.join(', ')}`);
  }
  const pngMagic = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  for (const name of shots) {
    const path = join(shotsDir, name);
    if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) {
      found.push(`dossier: screenshots/${name}: a name is letters, digits and . _ -, 1 to 128 characters, not starting with . or -`);
    }
    const bytes = lstatSync(path).size;
    if (bytes > maxShotBytes) {
      found.push(`dossier cap: screenshots/${name} is ${formatCount(bytes)} bytes (max ${formatCount(maxShotBytes)})`);
    }
    const head = Buffer.alloc(8);
    const fd = openSync(path, 'r');
    try {
      readSync(fd, head, 0, 8, 0);
    } finally {
      closeSync(fd);
    }
    if (!head.equals(pngMagic) && !(head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff)) {
      found.push(`dossier: screenshots/${name} is neither a PNG nor a JPEG (screenshots/ holds only the images: keep a file such as shots.json beside it)`);
    }
  }
}

/**
 * What this program prints on stderr when buildDossier refuses: every refusal
 * collectRefusals finds, followed by buildDossier's own words.
 */
function formatRefusalReport(dir: string, root: 'game' | 'app', caps: DossierCaps, err: Error): string {
  let found: string[] = [];
  try {
    found = collectRefusals(dir, root, caps);
  } catch {
    // A file that went away mid-walk: buildDossier's own words below still
    // name what it refused.
  }
  if (found.length === 0) return `main.ts: no dossier.json written: ${err.message}`;
  return [
    `main.ts: no dossier.json written: buildDossier refuses this entry (${found.length === 1 ? '1 reason' : `${found.length} reasons`}):`,
    ...found.map((line) => `  ${line}`),
    `(buildDossier stopped at the first it met: ${err.message})`,
  ].join('\n');
}
