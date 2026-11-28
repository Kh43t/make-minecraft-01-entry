// Hand-in for Updrift Isles.
//
// The game is plain static files (game/index.html and its ES modules, with three.js vendored under
// game/vendor/), so this program has nothing to compile: it copies game/ and screenshots/ into the
// output directory and writes dossier.json, the summary a judge reads, through buildDossier from the
// kit's library. Run it with
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// and play the game with `node serve.ts` (http://localhost:8080). The grader sets no
// MAKEFUN_OUTPUT_DIR and expects /output.

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const repo = dirname(fileURLToPath(import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The limits are the scorer's own. Only the dossier's text cap changes what is written; the rest
// make this program refuse, locally, what the scorer would refuse afterwards: a fifth screenshot,
// an image over 256 KiB, or a game/ tree that is too big or too deep to be a plain static site.
const limits = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

mkdirSync(outDir, { recursive: true });

cpSync(join(repo, 'game'), join(outDir, 'game'), { recursive: true });

const shots = join(repo, 'screenshots');
if (existsSync(shots)) {
  mkdirSync(join(outDir, 'screenshots'), { recursive: true });
  cpSync(shots, join(outDir, 'screenshots'), { recursive: true });
}

const dossier = buildDossier(outDir, limits);
writeFileSync(join(outDir, 'dossier.json'), dossier);
