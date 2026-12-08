// Sunspear Kickoff - the make.fun entry program for the "Make the
// best soccer game" bounty.
//
// The game itself is plain static files under game/ (open
// game/index.html in a desktop browser, no network, no build step).
// This program is only the delivery step: it copies game/ and
// screenshots/ into the output directory and writes dossier.json
// with the kit's own library, so the dossier the scorer checks is
// byte-for-byte the one buildDossier produces from those files.

import { cpSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { buildDossier } from "./vendor/makefun-game.ts";

const here = dirname(fileURLToPath(import.meta.url));
const outDir = process.env.OUTPUT_DIR ?? "/output";

// The caps the bounty's gate describes: game/ shares the platform
// output cap with the four screenshots and the dossier itself.
const caps = {
  text_max_bytes: 163_840,
  screenshots: { max: 4, max_bytes: 262_144 },
  game_max_files: 993,
  game_max_bytes: 48 * 1024 * 1024,
  game_path_max_bytes: 1_000,
};

function main(): void {
  mkdirSync(outDir, { recursive: true });
  cpSync(join(here, "game"), join(outDir, "game"), { recursive: true });
  cpSync(join(here, "screenshots"), join(outDir, "screenshots"), { recursive: true });
  const dossier = buildDossier(here, caps);
  writeFileSync(join(outDir, "dossier.json"), dossier);
  console.log(`wrote game/, screenshots/ and dossier.json (${dossier.length} bytes) to ${outDir}`);
}

main();
