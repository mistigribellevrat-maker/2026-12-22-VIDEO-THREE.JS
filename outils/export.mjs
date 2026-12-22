// Export en ligne de commande : mêmes fonctions que l'interface, puis contrôle du MP4 obtenu.
import { execFile } from 'node:child_process';
import { mkdir, rm, stat } from 'node:fs/promises';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { DOSSIER_PROJETS, DOSSIER_VIDEOS, verifierPrerequis } from '../serveur/commun.mjs';
import { Annule, arreterArbre, expliquer, ouvrirJournal, prendreVerrou, ranger, rendre, sonsDuProjet } from '../serveur/export.mjs';
import { idValide } from '../serveur/projets.mjs';
import { avecNavigateur } from './navigateur.mjs';
import { composer, dossierApercus, grille, instantsRepartis, legende } from './images.mjs';
import { lireProjet, verifierStatique } from './projet.mjs';

const executer = promisify(execFile);
const lancer = (programme, args, options) => executer(programme, args, { windowsHide: true, maxBuffer: 20e6, ...options });

async function controler(video, duree, avecSon) {
  const { stdout } = await lancer('ffprobe', ['-v', 'error', '-show_entries', 'stream=codec_type,codec_name,width,height,avg_frame_rate:format=duration', '-of', 'json', video]);
  const info = JSON.parse(stdout);
  const image = info.streams.find((s) => s.codec_type === 'video');
  const son = info.streams.find((s) => s.codec_type === 'audio');
  const [n, d] = (image?.avg_frame_rate ?? '0/1').split('/').map(Number);
  const mesure = { largeur: image?.width, hauteur: image?.height, ips: Math.round(n / d * 100) / 100, duree: Number(info.format.duration), son: son?.codec_name ?? null };
  const erreurs = [];
  const faux = (quoi) => erreurs.push({ ou: video, quoi, corriger: 'relance « exporter » ; si cela persiste, lis dernier-export.log du projet' });
  if (mesure.largeur !== 1080 || mesure.hauteur !== 1920) faux('taille ' + mesure.largeur + '×' + mesure.hauteur + ' au lieu de 1080×1920');
  if (mesure.ips !== 30) faux(mesure.ips + ' images/s au lieu de 30');
  if (Math.abs(mesure.duree - duree) > 0.1) faux('durée ' + mesure.duree + ' s au lieu de ' + duree + ' s');
  if (avecSon && !son) faux('pas de piste son alors que le projet en cite une');
  return { mesure, erreurs };
}

// Planche tirée du MP4 lui-même : ce qu'on y voit est ce qui sera mis en ligne.
async function plancheVideo(video, projet, duree, nom) {
  const g = grille(16);
  const dossier = await dossierApercus(nom, 'planche-video.');
  const travail = join(dossier, 'planche-video.tmp');
  await mkdir(travail, { recursive: true });
  try {
    const instants = instantsRepartis(0, duree, 16);
    const sources = [];
    for (const t of instants) {
      const { stdout } = await lancer('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-ss', String(t), '-i', video, '-frames:v', '1', '-vf', 'scale=' + g.l + ':' + g.h, '-f', 'image2pipe', '-c:v', 'mjpeg', '-q:v', '2', '-'], { encoding: 'buffer' });
      sources.push('data:image/jpeg;base64,' + stdout.toString('base64'));
    }
    return await avecNavigateur(async ({ page, ouvrir }) => {
      await ouvrir();
      return composer(page, g, sources.map((source, i) => ({ source, titre: legende(projet.plans, instants[i]), ...g.place(i) })), join(dossier, 'planche-video.jpg'));
    });
  } finally {
    await rm(travail, { recursive: true, force: true });
  }
}

export async function exporter(id, { qualite } = {}) {
  if (!id || !idValide(id)) throw new Error('Donne l\'identifiant d\'un projet de projets/ (pas un chemin). Crée-le avec « nouveau ».');
  const p = await lireProjet(join(DOSSIER_PROJETS, id, 'projet.json'));
  const r = await verifierStatique(p.projet, p);
  if (r.erreurs.length) return { erreurs: r.erreurs, avertissements: r.avertissements, infos: ['Export non lancé : corrige d\'abord ces erreurs.'] };
  const { pret, manquant } = await verifierPrerequis();
  if (!pret) throw new Error('Export impossible, il manque : ' + manquant.map((m) => m.quoi).join(', ') + '. Lance : node serveur/installer.mjs');

  const dossier = join(DOSSIER_PROJETS, id);
  const sons = await sonsDuProjet(dossier, p.projet);
  const verrou = prendreVerrou(id);
  if (!verrou.liberer) throw new Error('Un export tourne déjà (projet « ' + verrou.projet + ' », processus ' + verrou.pid + ') : attends qu\'il se termine, puis relance.');

  const travail = join(dossier, '_rendu');
  const cheminJournal = join(dossier, 'dernier-export.log');
  const controle = { annule: false, enfant: null };
  const interrompre = () => { controle.annule = true; arreterArbre(controle.enfant); };
  const signaux = ['SIGINT', 'SIGTERM', 'SIGBREAK', 'SIGHUP'];
  signaux.forEach((s) => process.on(s, interrompre));
  const journal = ouvrirJournal(cheminJournal);
  const debut = Date.now();
  let video;
  try {
    const rendu = await rendre({ projet: p.projet, qualite, sons, travail, journal, controle, avancer() {} });
    if (controle.annule) throw new Annule();
    video = join(DOSSIER_VIDEOS, await ranger(rendu, DOSSIER_VIDEOS, p.nom ?? id));
  } catch (erreur) {
    if (erreur instanceof Annule || controle.annule) throw new Error('Export annulé.');
    journal.write('\n' + (erreur.stack ?? erreur) + '\n');
    throw new Error(expliquer(erreur, cheminJournal));
  } finally {
    await new Promise((ok) => journal.end(ok));
    await rm(travail, { recursive: true, force: true, maxRetries: 20, retryDelay: 250 }).catch(() => {});
    signaux.forEach((s) => process.off(s, interrompre));
    verrou.liberer();
  }

  const duree = Math.round(p.projet.plans.reduce((s, x) => s + x.duree, 0) * 1000) / 1000;
  const { mesure, erreurs } = await controler(video, duree, sons.length > 0);
  const fichiers = [video];
  const avertissements = [...r.avertissements];
  try { fichiers.push(await plancheVideo(video, p.projet, duree, id)); } catch (erreur) {
    erreurs.push({ ou: 'planche du MP4', quoi: erreur.message, corriger: 'la vidéo existe ; regarde-la avec la commande « planche »' });
  }
  const { size } = await stat(video);
  return {
    erreurs, avertissements, fichiers, mesures: mesure,
    infos: ['Contrôle ffprobe : ' + mesure.largeur + '×' + mesure.hauteur + ', ' + mesure.ips + ' i/s, ' + mesure.duree + ' s, son ' + (mesure.son ?? 'aucun') + ', ' + (size / 1e6).toFixed(1) + ' Mo, rendu en ' + Math.round((Date.now() - debut) / 1000) + ' s', 'Journal : ' + cheminJournal],
  };
}
