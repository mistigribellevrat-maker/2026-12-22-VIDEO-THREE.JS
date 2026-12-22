// Installation (avec internet) de tout ce qu'il faut pour exporter, puis mini-export de contrôle.
// Peut être relancée : ce qui est déjà en place n'est pas retéléchargé.
import { execFile, spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdir, rm, rmdir } from 'node:fs/promises';
import { join } from 'node:path';
import { createInterface } from 'node:readline/promises';
import {
  CLI_HYPERFRAMES, DOSSIER_CACHE, DOSSIER_OUTILS, VERSION_HYPERFRAMES,
  chercherNavigateur, environnement, hyperframesInstalle, nodeAssezRecent, programmePresent, verifierPrerequis,
} from './commun.mjs';
import { ouvrirJournal, rendre, tailleFichier } from './export.mjs';

const JOURNAL = join(DOSSIER_OUTILS, 'installation.log');
const journal = ouvrirJournal(JOURNAL);
const dire = (texte) => { console.log(texte); journal.write(texte + '\n'); };

class Echec extends Error {
  constructor(quoi, commentFaire) { super(quoi); this.commentFaire = commentFaire; }
}

// Lance une commande ; sa sortie va dans le journal (ou à l'écran si « visible »).
function executer(commande, args, { cwd = DOSSIER_OUTILS, env = process.env, visible = false } = {}) {
  return new Promise((ok) => {
    const enfant = spawn(commande, args, { cwd, env, stdio: visible ? 'inherit' : ['ignore', 'pipe', 'pipe'] });
    enfant.stdout?.on('data', (d) => journal.write(d));
    enfant.stderr?.on('data', (d) => journal.write(d));
    enfant.on('error', (e) => { journal.write(e.message + '\n'); ok(false); });
    enfant.on('close', (code) => ok(code === 0));
  });
}

async function oui(question) {
  const lecteur = createInterface({ input: process.stdin, output: process.stdout });
  const ferme = new Promise((ok) => lecteur.once('close', () => ok('')));
  const reponse = await Promise.race([lecteur.question(question + ' Tape « oui » pour accepter : ').catch(() => ''), ferme]);
  lecteur.close();
  return reponse.trim().toLowerCase() === 'oui';
}

async function installerFfmpeg() {
  const present = async () => await programmePresent('ffmpeg') && await programmePresent('ffprobe');
  if (await present()) return dire('[1/4] FFmpeg : déjà installé.');
  const commande = 'winget install --id Gyan.FFmpeg -e';
  const aLaMain = 'Ouvre le menu Démarrer, tape « powershell », puis colle : ' + commande + '\n  (ou télécharge-le sur https://www.gyan.dev/ffmpeg/builds/). Relance ensuite installer.bat.';
  dire('[1/4] FFmpeg est absent. Il peut être installé avec cette commande :\n  ' + commande);
  if (!await oui('L\'exécuter maintenant ?')) throw new Echec('FFmpeg', aLaMain);
  if (!await executer('winget', commande.split(' ').slice(1), { visible: true })) throw new Echec('FFmpeg', aLaMain);
  if (!await present()) {
    throw new Echec('FFmpeg n\'est pas encore visible', 'Ferme cette fenêtre puis relance installer.bat.');
  }
}

async function installerHyperframes() {
  if (hyperframesInstalle()) return dire('[2/4] HyperFrames ' + VERSION_HYPERFRAMES + ' : déjà installé.');
  dire('[2/4] Installation de HyperFrames ' + VERSION_HYPERFRAMES + ' (quelques minutes)…');
  const action = existsSync(join(DOSSIER_OUTILS, 'package-lock.json')) ? 'ci' : 'install';
  const fait = await executer('cmd.exe', ['/d', '/c', 'npm', action, '--no-audit', '--no-fund'], { env: environnement() });
  if (!fait || !hyperframesInstalle()) throw new Echec('HyperFrames', 'Vérifie la connexion internet puis relance installer.bat.');
}

async function installerNavigateur() {
  if (chercherNavigateur()) return dire('[3/4] Navigateur de rendu : déjà présent.');
  dire('[3/4] Téléchargement du navigateur de rendu (environ 100 Mo, patiente)…');
  await mkdir(DOSSIER_CACHE, { recursive: true });
  await executer(process.execPath, [CLI_HYPERFRAMES, 'browser', 'ensure'], { env: environnement() });
  if (!chercherNavigateur()) {
    // Un téléchargement interrompu peut laisser des restes : on repart de zéro une fois.
    await executer(process.execPath, [CLI_HYPERFRAMES, 'browser', 'ensure', '--force'], { env: environnement() });
  }
  if (!chercherNavigateur()) throw new Echec('le navigateur de rendu', 'Vérifie la connexion internet et la place sur le disque, puis relance installer.bat.');
}

function mesurer(fichier) {
  return new Promise((ok, echec) => execFile('ffprobe',
    ['-v', 'error', '-show_entries', 'stream=codec_type,width,height:format=duration', '-of', 'json', fichier],
    (erreur, sortie) => erreur ? echec(erreur) : ok(JSON.parse(sortie))));
}

async function controler() {
  dire('[4/4] Mini-vidéo de contrôle (une à plusieurs minutes)…');
  const dossier = join(DOSSIER_OUTILS, 'controle');
  const travail = join(dossier, 'rendu');
  const debut = Date.now();
  try {
    await mkdir(dossier, { recursive: true });
    const son = join(dossier, 'bip.wav');
    if (!await executer('ffmpeg', ['-y', '-f', 'lavfi', '-i', 'sine=frequency=440:duration=1', son])) throw new Error('FFmpeg ne fonctionne pas');
    const projet = {
      version: 1, theme: 'cabane', format: { largeur: 1080, hauteur: 1920, ips: 30 },
      plans: [{ duree: 1, camera: 'large', effet: 'bois', texteHaut: 'Contrôle' }],
      audio: { voix: null, musique: null },
    };
    const video = await rendre({
      projet, sons: [{ fichier: son, volume: 0.5 }], travail, journal,
      controle: { annule: false, enfant: null }, avancer() {},
    });
    const info = await mesurer(video);
    const image = info.streams.find((s) => s.codec_type === 'video');
    if (image?.width !== 1080 || image?.height !== 1920 || !info.streams.some((s) => s.codec_type === 'audio') || await tailleFichier(video) < 10000) {
      throw new Error('la vidéo de contrôle est incorrecte');
    }
    dire(`      Réussi en ${Math.round((Date.now() - debut) / 1000)} secondes.`);
  } catch (erreur) {
    journal.write('\n' + (erreur.stack ?? erreur) + '\n');
    throw new Echec('la mini-vidéo de contrôle n\'a pas pu être fabriquée',
      'Branche le PC, ferme les autres programmes et relance installer.bat. Si ça recommence, montre le fichier ' + JOURNAL + ' à un adulte.');
  } finally {
    await rm(travail, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 }).catch(() => {});
    await rm(join(dossier, 'bip.wav'), { force: true });
    await rmdir(dossier).catch(() => {});
  }
}

try {
  if (!nodeAssezRecent()) throw new Echec('Node.js 22.19 ou plus', 'Installe la version « LTS » depuis https://nodejs.org puis relance installer.bat.');
  await installerFfmpeg();
  await installerHyperframes();
  await installerNavigateur();
  await controler();
  const { pret, manquant } = await verifierPrerequis();
  if (!pret) throw new Echec(manquant.map((m) => m.quoi).join(', '), manquant[0].commentFaire);
  dire('\n  TOUT EST PRÊT. Double-clique sur lancer.bat pour ouvrir l\'atelier.\n');
} catch (erreur) {
  const quoi = erreur instanceof Echec ? erreur.message : 'erreur inattendue (' + erreur.message + ')';
  dire('\n  IL MANQUE QUELQUE CHOSE : ' + quoi + '.\n  Que faire : ' + (erreur.commentFaire ?? 'relance installer.bat ; détail dans ' + JOURNAL) + '\n');
  process.exitCode = 1;
}
journal.end();
