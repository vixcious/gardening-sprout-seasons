// Sprout & Seasons hand-in (Node 22, standard library only). The game is this directory's
// game/ folder — plain static files a browser loads offline — and this program hands it in:
// it copies game/ and screenshots/ beside it into /output and writes /output/dossier.json
// with the vendored make.fun library, under the scorer's own caps. Run it twice and the two
// outputs are byte-identical: nothing here reads a clock or a random source.
//
// Local run:  mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// Play it:    node serve.ts   then open http://localhost:8080

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { lstatSync, openSync, readSync, closeSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, INDEX_HTML_MAX_BYTES, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

// The scorer's caps: text_max_bytes shapes the dossier text; the rest refuse an entry the
// scorer would refuse (over 4 screenshots or one over 256 KiB; over 993 entries or 48 MiB in
// game/; a game path over 1000 bytes).
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  const dossier = buildDossier(out, caps);
  writeFileSync(join(out, 'dossier.json'), dossier);
  console.log(`main.ts: handed in game/ + screenshots/ -> ${out} (dossier.json ${dossier.length} bytes)`);
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(refusalReport(out, caps, err));
  process.exitCode = 1;
}

// ---- refusal report: every cap the entry breaks, not just the first buildDossier met ----

function refusalReport(dir: string, caps: DossierCaps, err: Error): string {
  const lines: string[] = [];
  const num = (v: number): string => v.toLocaleString('en-US');

  const gameDir = join(dir, 'game');
  let gameOk = false;
  try {
    gameOk = lstatSync(gameDir).isDirectory();
  } catch {
    gameOk = false;
  }
  if (!gameOk) {
    lines.push('dossier: game/ is missing or not a directory');
  } else {
    let entries = 0;
    let bytes = 0;
    let indexBytes = -1;
    const stack = [''];
    while (stack.length > 0) {
      const rel = stack.pop() as string;
      for (const entry of readdirSync(rel === '' ? gameDir : join(gameDir, rel), { withFileTypes: true })) {
        const path = rel === '' ? entry.name : `${rel}/${entry.name}`;
        entries += 1;
        if (Buffer.byteLength(path) > (caps.game_path_max_bytes ?? 1000)) {
          lines.push(`dossier cap: game/${path} path is ${num(Buffer.byteLength(path))} bytes (max ${num(caps.game_path_max_bytes ?? 1000)})`);
        }
        const st = lstatSync(join(gameDir, path));
        if (st.isDirectory()) stack.push(path);
        else if (st.isFile()) {
          bytes += st.size;
          if (path === 'index.html') indexBytes = st.size;
        } else {
          lines.push(`dossier: game/${path} is a symbolic link or special file`);
        }
      }
    }
    if (entries > (caps.game_max_files ?? Infinity)) {
      lines.push(`dossier cap: game/ has ${num(entries)} entries (max ${num(caps.game_max_files ?? 0)})`);
    }
    if (bytes > (caps.game_max_bytes ?? Infinity)) {
      lines.push(`dossier cap: game/ files total ${num(bytes)} bytes (max ${num(caps.game_max_bytes ?? 0)})`);
    }
    if (indexBytes < 0) lines.push('dossier: game/index.html is missing');
    else if (indexBytes > INDEX_HTML_MAX_BYTES) {
      lines.push(`dossier cap: game/index.html is ${num(indexBytes)} bytes (max ${num(INDEX_HTML_MAX_BYTES)})`);
    }
  }

  const shotsDir = join(dir, 'screenshots');
  let shotsOk = false;
  try {
    shotsOk = lstatSync(shotsDir).isDirectory();
  } catch {
    shotsOk = false;
  }
  if (!shotsOk) {
    lines.push('dossier: screenshots/ is missing or not a directory');
  } else {
    const shots = readdirSync(shotsDir, { withFileTypes: true })
      .filter((e) => e.isFile() && !e.name.startsWith('.'))
      .map((e) => e.name)
      .sort();
    const maxShots = caps.screenshots?.max ?? 4;
    const maxShotBytes = caps.screenshots?.max_bytes ?? 262144;
    if (shots.length === 0) lines.push('dossier: screenshots/ holds no image');
    if (shots.length > maxShots) lines.push(`dossier cap: screenshots/ has ${shots.length} files (max ${maxShots})`);
    const pngMagic = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
    for (const name of shots) {
      const path = join(shotsDir, name);
      const size = lstatSync(path).size;
      if (size > maxShotBytes) lines.push(`dossier cap: screenshots/${name} is ${num(size)} bytes (max ${num(maxShotBytes)})`);
      const head = Buffer.alloc(8);
      const fd = openSync(path, 'r');
      try {
        readSync(fd, head, 0, 8, 0);
      } finally {
        closeSync(fd);
      }
      const isPng = pngMagic.every((b, i) => head[i] === b);
      const isJpeg = head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff;
      if (!isPng && !isJpeg) lines.push(`dossier: screenshots/${name} is neither a PNG nor a JPEG`);
    }
  }

  if (lines.length === 0) return `main.ts: no dossier.json written: ${err.message}`;
  return [
    `main.ts: no dossier.json written: buildDossier refuses this entry (${lines.length} reason${lines.length === 1 ? '' : 's'}):`,
    ...lines.map((line) => `  ${line}`),
    `(buildDossier stopped at the first it met: ${err.message})`,
  ].join('\n');
}
