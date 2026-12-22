// Chemins du dossier de l'atelier, réglages des outils d'export et vérification de ce qui est installé.
import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { get } from 'node:http';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const RACINE = fileURLToPath(new URL('../', import.meta.url));
export const DOSSIER_APP = join(RACINE, 'app');
export const DOSSIER_PROJETS = join(RACINE, 'projets');
export const DOSSIER_VIDEOS = join(RACINE, 'videos');
export const DOSSIER_OUTILS = join(RACINE, 'outils-export');
export const DOSSIER_CACHE = join(DOSSIER_OUTILS, 'hf-cache');
export const CLI_HYPERFRAMES = join(DOSSIER_OUTILS, 'node_modules', 'hyperframes', 'dist', 'cli.js');
export const VERSION_HYPERFRAMES = '0.10.60';

// Port de l'atelier (variable PORT pour changer) ; s'il est pris, un port voisin.
export const PORT_DEFAUT = 8840;

// Permet de reconnaître un atelier (de ce dossier) déjà ouvert.
export const SIGNATURE = createHash('sha1').update(RACINE.toLowerCase()).digest('hex');

// Qui occupe le port ? 'libre', 'atelier' (celui de ce dossier) ou 'autre'.
export function sonder(numero) {
  return new Promise((ok) => {
    const demande = get({ host: '127.0.0.1', port: numero, path: '/api/projets', timeout: 1500 }, (r) => {
      r.resume();
      ok(r.headers['x-atelier3d'] === SIGNATURE ? 'atelier' : 'autre');
    });
    demande.on('timeout', () => { ok('autre'); demande.destroy(); });
    demande.on('error', (e) => ok(e.code === 'ECONNREFUSED' ? 'libre' : 'autre'));
  });
}

// Environnement de HyperFrames : aucune télémétrie, aucune mise à jour, tout reste dans l'atelier.
export function environnement(temporaire) {
  const env = {
    ...process.env,
    DO_NOT_TRACK: '1',
    HYPERFRAMES_NO_TELEMETRY: '1',
    HYPERFRAMES_NO_UPDATE_CHECK: '1',
    HYPERFRAMES_NO_AUTO_INSTALL: '1',
    HYPERFRAMES_NO_OPTIONAL_INSTALL: '1',
    HYPERFRAMES_SKIP_SKILLS: '1',
    HYPERFRAMES_CONFIG_DIR: join(DOSSIER_OUTILS, 'hf-config'),
    HYPERFRAMES_CACHE_DIR: DOSSIER_CACHE,
  };
  // Des réglages laissés sur le PC ne doivent pas changer le comportement de l'export.
  for (const nom of Object.keys(env)) if (/^(PRODUCER_|HYPERFRAMES_(BROWSER|FFMPEG|FFPROBE))/i.test(nom)) delete env[nom];
  if (temporaire) Object.assign(env, { TEMP: temporaire, TMP: temporaire });
  return env;
}

// Le navigateur de rendu téléchargé par installer.bat (jamais celui du système).
export function chercherNavigateur(dossier = join(DOSSIER_CACHE, 'chrome'), profondeur = 6) {
  let entrees;
  try { entrees = readdirSync(dossier, { withFileTypes: true }); } catch { return null; }
  for (const e of entrees) {
    if (e.isFile() && e.name === 'chrome-headless-shell.exe') return join(dossier, e.name);
    if (e.isDirectory() && profondeur > 0 && !e.name.startsWith('.')) {
      const trouve = chercherNavigateur(join(dossier, e.name), profondeur - 1);
      if (trouve) return trouve;
    }
  }
  return null;
}

export function nodeAssezRecent() {
  const [a, b] = process.versions.node.split('.').map(Number);
  return a > 22 || (a === 22 && b >= 19);
}

export function programmePresent(nom) {
  return new Promise((ok) => execFile(nom, ['-version'], { windowsHide: true, timeout: 20000 }, (erreur) => ok(!erreur)));
}

export function hyperframesInstalle() {
  try {
    const fiche = join(DOSSIER_OUTILS, 'node_modules', 'hyperframes', 'package.json');
    return JSON.parse(readFileSync(fiche, 'utf8')).version === VERSION_HYPERFRAMES && existsSync(CLI_HYPERFRAMES);
  } catch { return false; }
}

export async function verifierPrerequis() {
  const manquant = [];
  const relancer = 'Ferme l\'atelier, puis double-clique sur installer.bat (avec internet).';
  if (!nodeAssezRecent()) manquant.push({ quoi: 'Node.js 22.19 ou plus', commentFaire: relancer });
  const [ffmpeg, ffprobe] = await Promise.all([programmePresent('ffmpeg'), programmePresent('ffprobe')]);
  if (!ffmpeg || !ffprobe) manquant.push({ quoi: 'FFmpeg (fabrique le fichier vidéo)', commentFaire: relancer });
  if (!hyperframesInstalle()) manquant.push({ quoi: 'HyperFrames ' + VERSION_HYPERFRAMES + ' (filme l\'animation)', commentFaire: relancer });
  if (!chercherNavigateur()) manquant.push({ quoi: 'Navigateur de rendu', commentFaire: relancer });
  return { pret: manquant.length === 0, manquant };
}
