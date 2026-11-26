// AERIE MAIL — hand-in program for make.fun best-flight-game-20261126-0057.
// Copies the static game and its screenshots into the output directory and
// writes the dossier the grader expects, using the kit library verbatim.
import { cpSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { buildDossier } from "./vendor/makefun-game.ts";

const repoRoot = dirname(fileURLToPath(import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";

// Start from a clean output tree so the two grader runs agree byte for byte.
rmSync(outputDir, { recursive: true, force: true });
mkdirSync(outputDir, { recursive: true });

cpSync(join(repoRoot, "game"), join(outputDir, "game"), { recursive: true });
cpSync(join(repoRoot, "screenshots"), join(outputDir, "screenshots"), {
  recursive: true,
});

// Caps mirror the gate's own limits, so a local run fails exactly where
// the sealed scorer would instead of passing here and dying there.
const dossierBytes = buildDossier(outputDir, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
});
writeFileSync(join(outputDir, "dossier.json"), dossierBytes);

console.log(`aerie-mail: wrote game, screenshots and dossier to ${outputDir}`);
