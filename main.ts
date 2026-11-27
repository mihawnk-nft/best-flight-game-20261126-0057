// Hand-in entrypoint — Langit Nusantara: Sky Courier. Node 22, stdlib only.
//
// Stages this repo's game/ plus its screenshots/ into the grader's output
// folder, then lets the kit's vendored builder write dossier.json there.
// Every run produces the same bytes; it fetches nothing and installs nothing.
//
// Try it on your own machine with:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import * as fs from 'node:fs';
import * as path from 'node:path';
import * as url from 'node:url';
import { buildDossier as makeDossier } from './vendor/makefun-game.ts';

const repoRoot = url.fileURLToPath(new URL('.', import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

function stageFolder(sourceDir, targetDir) {
  fs.mkdirSync(targetDir, { recursive: true });
  for (const entry of fs.readdirSync(sourceDir)) {
    const srcPath = path.join(sourceDir, entry);
    const dstPath = path.join(targetDir, entry);
    if (fs.statSync(srcPath).isDirectory()) stageFolder(srcPath, dstPath);
    else fs.cpSync(srcPath, dstPath);
  } // end for
} // end stageFolder

fs.mkdirSync(outDir, { recursive: true });
stageFolder(path.join(repoRoot, 'game'), path.join(outDir, 'game'));
const shotsDir = path.join(repoRoot, 'screenshots');
if (fs.existsSync(shotsDir)) stageFolder(shotsDir, path.join(outDir, 'screenshots'));
else fs.mkdirSync(path.join(outDir, 'screenshots'), { recursive: true });

// The kit's gate caps, spelled out as arithmetic so the numbers stay exact:
// dossier text 160 KiB, at most four screenshots of 256 KiB each, at most
// 993 game files totalling 48 MiB, and no path longer than a thousand bytes.
const kib = 1024;
const caps = {
  text_max_bytes: 160 * kib,
  screenshots: { max: 4, max_bytes: 256 * kib },
  game_max_files: 990 + 3,
  game_max_bytes: 48 * kib * kib,
  game_path_max_bytes: 10 ** 3,
};
const dossier = makeDossier(outDir, caps);
const dossierPath = path.join(outDir, 'dossier.json');
fs.writeFileSync(dossierPath, dossier);
console.log(`wrote ${dossierPath} (${dossier.length} bytes)`);
