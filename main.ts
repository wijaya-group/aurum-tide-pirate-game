// AURUM TIDE — the hand-in program (Node 22, standard library only).
// It copies this repo's game/ and screenshots/ beside it into /output and
// writes /output/dossier.json, the summary the judge reads, with the
// vendored make.fun library. Outside the grader, MAKEFUN_OUTPUT_DIR
// stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildDossier,
  DOSSIER_MAX_BYTES,
  DOSSIER_MAX_IMAGES,
  DossierError,
  INDEX_HTML_MAX_BYTES,
  type DossierCaps,
} from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
// Clear the previous hand-in's game/ and screenshots/ first, so a file
// removed from the repo cannot linger in /output from an earlier run.
rmSync(join(out, 'game'), { recursive: true, force: true });
rmSync(join(out, 'screenshots'), { recursive: true, force: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

// The caps the gate enforces: 4 screenshots at most 256 KiB each, game/ at
// most 993 entries and 48 MiB, every game path at most 1,000 bytes, and the
// dossier text itself capped at 160 KiB.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
  console.log(`dossier written: ${join(out, 'dossier.json')}`);
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(`main.ts: no dossier.json written: ${err.message}`);
  console.error(refusalSummary(out, caps));
  process.exitCode = 1;
}

// A short, human-readable list of everything the dossier refuses, so a local
// run shows all of it at once instead of buildDossier's first refusal only.
function refusalSummary(dir: string, caps: DossierCaps): string {
  const lines: string[] = [];
  const gameDir = join(dir, 'game');
  let entries = 0;
  let bytes = 0;
  const walk = (path: string, rel: string) => {
    for (const e of readdirSync(path, { withFileTypes: true })) {
      const childRel = rel ? `${rel}/${e.name}` : e.name;
      entries += 1;
      if (Buffer.byteLength(childRel) > (caps.game_path_max_bytes ?? 1000)) {
        lines.push(`  game/${childRel}: path is over the 1,000-byte cap`);
      }
      const full = join(path, e.name);
      if (e.isDirectory()) walk(full, childRel);
      else if (e.isFile()) bytes += lstatSync(full).size;
      else lines.push(`  game/${childRel}: not a plain file`);
    }
  };
  try {
    walk(gameDir, '');
  } catch {
    lines.push('  game/ cannot be read');
  }
  if (entries > (caps.game_max_files ?? 993)) lines.push(`  game/ has ${entries} entries (max 993)`);
  if (bytes > (caps.game_max_bytes ?? 50331648)) lines.push(`  game/ totals ${bytes} bytes (max 48 MiB)`);
  const indexBytes = (() => {
    try {
      return readFileSync(join(gameDir, 'index.html')).length;
    } catch {
      return -1;
    }
  })();
  if (indexBytes === -1) lines.push('  game/index.html is missing');
  else if (indexBytes > INDEX_HTML_MAX_BYTES) lines.push(`  game/index.html is ${indexBytes} bytes (max 1 MiB)`);
  const shotsDir = join(dir, 'screenshots');
  let shots: string[] = [];
  try {
    shots = readdirSync(shotsDir).filter((n) => !n.startsWith('.')).sort();
  } catch {
    lines.push('  screenshots/ cannot be read');
  }
  const maxShots = Math.min(caps.screenshots?.max ?? DOSSIER_MAX_IMAGES, DOSSIER_MAX_IMAGES);
  const maxShotBytes = Math.min(caps.screenshots?.max_bytes ?? DOSSIER_MAX_BYTES, DOSSIER_MAX_BYTES);
  if (shots.length > maxShots) lines.push(`  screenshots/ has ${shots.length} files (max ${maxShots})`);
  for (const name of shots) {
    const size = lstatSync(join(shotsDir, name)).size;
    if (size > maxShotBytes) lines.push(`  screenshots/${name} is ${size} bytes (max 256 KiB)`);
  }
  return lines.length ? lines.join('\n') : '  (no further refusal found by the summary walk)';
}
