// Fabrication d'un MP4 : HyperFrames filme le moteur image par image, puis FFmpeg ajoute le son.
import { spawn, spawnSync } from 'node:child_process';
import { createWriteStream, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { constants, copyFile, cp, mkdir, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { CLI_HYPERFRAMES, DOSSIER_APP, DOSSIER_OUTILS, DOSSIER_PROJETS, chercherNavigateur, environnement } from './commun.mjs';

export const QUALITES_VIDEO = ['auto', 'export', 'cinema'];

export class Annule extends Error {}

export const dureeProjet = (projet) => projet.plans.reduce((somme, p) => somme + p.duree, 0);

// Un seul export à la fois sur ce PC, que la demande vienne de l'interface ou de la ligne de commande.
const VERROU = join(DOSSIER_PROJETS, '_export.lock');
function vivant(pid) {
  try { process.kill(pid, 0); return true; } catch (erreur) { return erreur.code === 'EPERM'; }
}
/** L'export en cours ({ pid, projet }), ou null. */
export function exportEnCours() {
  try {
    const contenu = JSON.parse(readFileSync(VERROU, 'utf8'));
    return vivant(contenu.pid) ? contenu : null;
  } catch { return null; }
}
/** Renvoie { liberer() } si la place est libre, sinon { pid, projet } de l'export en cours. */
export function prendreVerrou(projet) {
  mkdirSync(DOSSIER_PROJETS, { recursive: true });
  for (let essai = 0; ; essai++) {
    try {
      writeFileSync(VERROU, JSON.stringify({ pid: process.pid, projet }), { flag: 'wx' });
      return { liberer: () => rmSync(VERROU, { force: true }) };
    } catch (erreur) {
      if (erreur.code !== 'EEXIST') throw erreur;
      const autre = exportEnCours();
      if (autre || essai) return autre ?? { pid: '?', projet: '?' };
      rmSync(VERROU, { force: true });   // verrou laissé par un export interrompu
    }
  }
}

// Les fichiers son cités par un projet, avec leur volume.
export async function sonsDuProjet(dossier, projet) {
  const sons = [];
  for (const type of ['voix', 'musique']) {
    const chemin = projet.audio?.[type];
    if (!chemin) continue;
    const fichier = join(dossier, chemin);
    if (!await stat(fichier).catch(() => null)) throw Object.assign(new Error('Le son « ' + type + ' » est introuvable : ajoute-le à nouveau.'), { sonAbsent: true });
    sons.push({ fichier, volume: projet.audio.volumes?.[type] ?? (type === 'voix' ? 1 : 0.35) });
  }
  return sons;
}

// Arrête un processus lancé par nous et tous ses enfants (navigateur, ffmpeg), rien d'autre.
export function arreterArbre(enfant) {
  if (!enfant || enfant.exitCode !== null || enfant.signalCode !== null) return;
  if (process.platform === 'win32') spawnSync('taskkill', ['/PID', String(enfant.pid), '/T', '/F'], { windowsHide: true });
  else enfant.kill('SIGKILL');
}

function lancer(commande, args, { cwd, env, journal, surLigne, controle }) {
  return new Promise((ok, echec) => {
    if (controle.annule) return echec(new Annule());
    journal.write('\n> ' + commande + ' ' + args.join(' ') + '\n');
    const enfant = spawn(commande, args, { cwd, env, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });
    controle.enfant = enfant;
    let fin = '';
    for (const flux of [enfant.stdout, enfant.stderr]) {
      let reste = '';
      flux.setEncoding('utf8');
      flux.on('data', (bloc) => {
        journal.write(bloc);
        fin = (fin + bloc).slice(-6000);
        const lignes = (reste + bloc).split(/\r?\n|\r/);
        reste = lignes.pop();
        if (surLigne) lignes.forEach(surLigne);
      });
    }
    enfant.on('error', echec);
    enfant.on('close', (code) => {
      controle.enfant = null;
      if (controle.annule) echec(new Annule());
      else if (code === 0) ok();
      else echec(Object.assign(new Error(commande + ' a échoué (code ' + code + ')'), { sortie: fin }));
    });
  });
}

// Voix et musique aux volumes du projet, coupées à la fin de la vidéo avec un court fondu.
function argumentsMixage(video, sons, duree, sortie) {
  const args = ['-y', '-hide_banner', '-loglevel', 'warning', '-i', video];
  for (const s of sons) args.push('-i', s.fichier);
  const filtres = sons.map((s, i) =>
    `[${i + 1}:a:0]aresample=48000,aformat=channel_layouts=stereo,volume=${s.volume},apad,atrim=0:${duree}[s${i}]`);
  const entrees = sons.map((_, i) => `[s${i}]`).join('');
  const melange = sons.length > 1 ? `amix=inputs=${sons.length}:duration=longest:normalize=0,` : '';
  const fondu = Math.min(0.8, duree / 2);
  filtres.push(`${entrees}${melange}alimiter=limit=0.97:level=disabled,afade=t=out:st=${duree - fondu}:d=${fondu}[son]`);
  args.push('-filter_complex', filtres.join(';'), '-map', '0:v:0', '-map', '[son]',
    '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-ar', '48000', '-t', String(duree), '-movflags', '+faststart', sortie);
  return args;
}

/**
 * Rend le projet dans « travail » (effacé ensuite par l'appelant) et renvoie le chemin du MP4 obtenu.
 * qualite : « auto », « export » ou « cinema » ; sons : [{ fichier, volume }] ; controle : { annule, enfant } ; avancer(progression 0..1, message).
 */
export async function rendre({ projet, qualite = 'auto', sons, travail, journal, controle, avancer }) {
  const duree = Math.round(dureeProjet(projet) * 1000) / 1000;
  const temporaire = join(travail, 'tmp');
  await rm(travail, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  await mkdir(temporaire, { recursive: true });
  await cp(DOSSIER_APP, join(travail, 'app'), { recursive: true });
  const modele = await readFile(join(DOSSIER_OUTILS, 'composition.html'), 'utf8');
  const json = JSON.stringify(projet).replace(/</g, '\\u003c');
  await writeFile(join(travail, 'index.html'), modele.replace('__DUREE__', String(duree)).replace('__QUALITE__', qualite).replace('__PROJET__', () => json));

  const env = environnement(temporaire);
  env.HYPERFRAMES_BROWSER_PATH = chercherNavigateur();
  const video = join(travail, 'video.mp4');
  let atteint = 0;
  const progresser = (valeur, message) => { atteint = Math.max(atteint, valeur); avancer(atteint, message); };
  const MESSAGES = { capture: 'Je filme les images…', encode: 'Je fabrique la vidéo…', assemble: 'J\'assemble la vidéo…' };

  // Un seul navigateur à la fois et, d'abord, la puce graphique ; en dernier recours le processeur seul.
  // Encodage x264 (processeur) : il marche sur tous les PC.
  const essai = async (optionGpu) => {
    let images = 0;
    try {
      await lancer(process.execPath, [CLI_HYPERFRAMES, 'render', '--output', video, '--workers', '1', optionGpu,
        '--browser-timeout', '180', '--player-ready-timeout', '300000', '--protocol-timeout', '600000'], {
        cwd: travail, env, journal, controle,
        surLigne(ligne) {
          if (!ligne.startsWith('@hf-progress ')) return;
          try {
            const p = JSON.parse(ligne.slice(13));
            if (p.code === 'capture') images = p.done;
            progresser(0.03 + 0.92 * p.pct / 100, MESSAGES[p.code] ?? 'Je prépare la scène…');
          } catch { /* ligne de progression illisible : ignorée */ }
        },
      });
    } catch (erreur) {
      erreur.images = images;
      throw erreur;
    }
  };

  progresser(0.01, 'Je prépare la scène…');
  try {
    await essai('--browser-gpu');
  } catch (erreur) {
    if (erreur instanceof Annule || erreur.images > 0) throw erreur;
    journal.write('\n--- Nouvel essai sans la puce graphique ---\n');
    progresser(0.02, 'La puce graphique ne répond pas, je réessaie sans elle (plus lent)…');
    await essai('--no-browser-gpu');
  }

  if (!sons.length) return video;
  progresser(0.96, 'J\'ajoute le son…');
  const final = join(travail, 'final.mp4');
  await lancer('ffmpeg', argumentsMixage(video, sons, duree, final), { cwd: travail, env, journal, controle });
  return final;
}

// Range le MP4 sous un nom lisible, sans jamais écraser un fichier existant.
export async function ranger(source, dossier, nom) {
  await mkdir(dossier, { recursive: true });
  const propre = nom.replace(/[<>:"\/\\|?*\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').trim().replace(/[. ]+$/, '').slice(0, 60) || 'Ma vidéo';
  const d = new Date();
  const date = [d.getFullYear(), d.getMonth() + 1, d.getDate()].map((n) => String(n).padStart(2, '0')).join('-');
  for (let n = 1; ; n++) {
    const fichier = `${propre} ${date}${n > 1 ? ` (${n})` : ''}.mp4`;
    try {
      await copyFile(source, join(dossier, fichier), constants.COPYFILE_EXCL);
      return fichier;
    } catch (erreur) {
      if (erreur.code !== 'EEXIST') {
        await rm(join(dossier, fichier), { force: true });   // copie interrompue : disque plein…
        throw erreur;
      }
    }
  }
}

export function ouvrirJournal(chemin) {
  const journal = createWriteStream(chemin);
  journal.on('error', () => {});   // un journal impossible à écrire ne doit pas arrêter l'export
  return journal;
}

export function expliquer(erreur, journal) {
  const texte = (erreur.sortie ?? '') + ' ' + erreur.message;
  let cause = 'L\'export a échoué.';
  if (erreur.code === 'ENOSPC' || /ENOSPC|No space left/i.test(texte)) cause = 'Le disque est plein : libère de la place, puis relance l\'export.';
  else if (/out of memory|ENOMEM|Target closed|crashed/i.test(texte)) cause = 'L\'ordinateur a manqué de mémoire : ferme les autres programmes, puis relance l\'export.';
  else if (/timed out|TimeoutError/.test(texte)) cause = 'L\'ordinateur a mis trop de temps : branche-le sur le secteur, ferme les autres programmes, puis relance.';
  else if (/ffmpeg/i.test(erreur.message)) cause = 'Le son n\'a pas pu être ajouté : essaie avec un autre fichier audio.';
  return `${cause} Le détail est dans le fichier ${journal}.`;
}

export const tailleFichier = async (chemin) => (await stat(chemin)).size;
