// Projets enregistrés : projets/<id>/projet.json et projets/<id>/audio/.
import { execFile } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { mkdir, open, readFile, readdir, rename, rm, stat } from 'node:fs/promises';
import { extname, join } from 'node:path';
import { pipeline } from 'node:stream/promises';
import { DOSSIER_PROJETS } from './commun.mjs';

export const TAILLE_MAX_PROJET = 1024 * 1024;
export const TAILLE_MAX_SON = 200 * 1024 * 1024;
const TYPES_SON = {
  '.webm': 'audio/webm', '.ogg': 'audio/ogg', '.opus': 'audio/ogg',
  '.wav': 'audio/wav', '.mp3': 'audio/mpeg', '.m4a': 'audio/mp4',
};
// « voix-<horodatage>-<hasard>.webm » : un nouveau fichier à chaque envoi, pour que « annuler » retrouve l'ancien.
const NOM_SON = /^(voix|musique)(-\d+(-[0-9a-f]+)?)?\.(webm|ogg|opus|wav|mp3|m4a)$/;
const AGE_MIN_MENAGE = 24 * 3600 * 1000;

export class Refus extends Error {
  constructor(code, message) { super(message); this.code = code; }
}

export const idValide = (id) => /^[a-z0-9][a-z0-9-]{0,63}$/.test(id) && !/^(con|prn|aux|nul|com\d|lpt\d)$/.test(id);
export function dossierProjet(id) {
  if (!idValide(id)) throw new Refus(400, 'Nom de projet refusé (lettres minuscules, chiffres et tirets seulement).');
  return join(DOSSIER_PROJETS, id);
}

const objet = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

export function verifierContenu(corps) {
  const non = (quoi) => { throw new Refus(400, 'Projet refusé : ' + quoi + '.'); };
  if (!objet(corps) || !objet(corps.projet)) non('contenu manquant');
  if (typeof corps.nom !== 'string' || !corps.nom.trim() || corps.nom.length > 100) non('il faut un nom de 1 à 100 caractères');
  const p = corps.projet;
  if (typeof p.theme !== 'string' || !/^[a-z0-9-]{1,40}$/.test(p.theme)) non('thème manquant');
  if (!Array.isArray(p.plans) || !p.plans.length || p.plans.length > 100) non('il faut entre 1 et 100 plans');
  if (!p.plans.every((plan) => objet(plan) && Number.isFinite(plan.duree) && plan.duree > 0)) non('chaque plan doit avoir une durée positive');
  if (p.plans.reduce((s, plan) => s + plan.duree, 0) > 600.01) non('la vidéo dépasse 10 minutes');
  for (const type of ['voix', 'musique']) {
    const chemin = p.audio?.[type];
    if (chemin != null && !(typeof chemin === 'string' && chemin.startsWith('audio/') && NOM_SON.test(chemin.slice(6)))) non('chemin du son « ' + type + ' » invalide');
    const volume = p.audio?.volumes?.[type];
    if (volume != null && !(Number.isFinite(volume) && volume >= 0 && volume <= 1)) non('volume hors de 0 à 1');
  }
  return { nom: corps.nom.trim(), projet: p };
}

// Windows peut refuser brièvement un renommage (antivirus, fichier en cours de lecture).
async function renommer(de, vers) {
  for (let essai = 0; ; essai++) {
    try { return await rename(de, vers); } catch (erreur) {
      if (essai >= 20 || !['EPERM', 'EACCES', 'EBUSY'].includes(erreur.code)) throw erreur;
      await new Promise((ok) => setTimeout(ok, 50));
    }
  }
}

const provisoire = (chemin) => chemin + '.' + randomBytes(6).toString('hex') + '.tmp';

export async function enregistrer(id, corps) {
  const dossier = dossierProjet(id);
  const contenu = verifierContenu(corps);
  await mkdir(join(dossier, 'audio'), { recursive: true });
  const cible = join(dossier, 'projet.json'), tmp = provisoire(cible);
  try {
    const f = await open(tmp, 'wx');
    try { await f.writeFile(JSON.stringify(contenu, null, 2)); await f.sync(); } finally { await f.close(); }
    await renommer(tmp, cible);
  } finally {
    await rm(tmp, { force: true });
  }
  return { id };
}

export async function lire(id) {
  let texte;
  try { texte = await readFile(join(dossierProjet(id), 'projet.json'), 'utf8'); } catch (erreur) {
    if (erreur.code === 'ENOENT') throw new Refus(404, 'Ce projet n\'existe pas.');
    throw erreur;
  }
  try {
    const { nom, projet } = verifierContenu(JSON.parse(texte));
    return { id, nom, projet };
  } catch {
    throw new Refus(500, 'Le fichier de ce projet est abîmé.');
  }
}

export async function lister() {
  const entrees = await readdir(DOSSIER_PROJETS, { withFileTypes: true }).catch(() => []);
  const liste = [];
  for (const e of entrees) {
    if (!e.isDirectory() || !idValide(e.name)) continue;
    try {
      const { nom, projet } = await lire(e.name);
      const { mtime } = await stat(join(DOSSIER_PROJETS, e.name, 'projet.json'));
      liste.push({ id: e.name, nom, theme: projet.theme, modifie: mtime.toISOString() });
    } catch { /* projet illisible : absent de la liste */ }
  }
  return liste.sort((a, b) => b.modifie.localeCompare(a.modifie));
}

export async function supprimer(id) {
  await lire(id).catch((erreur) => { if (erreur.code === 404) throw erreur; });
  const corbeille = join(DOSSIER_PROJETS, '_corbeille');
  await mkdir(corbeille, { recursive: true });
  await renommer(dossierProjet(id), join(corbeille, id + '-' + Date.now()));
  return { ok: true };
}

const FORMATS_LUS = ['matroska,webm', 'ogg', 'wav', 'mp3', 'mov,mp4,m4a,3gp,3g2,mj2'];
function sonLisible(chemin) {
  return new Promise((ok) => execFile('ffprobe',
    ['-v', 'error', '-protocol_whitelist', 'file', '-show_entries', 'format=format_name:stream=codec_type', '-of', 'json', chemin],
    { windowsHide: true, timeout: 30000 }, (erreur, sortie) => {
      if (erreur?.code === 'ENOENT') return ok(true);   // ffprobe absent : on accepte sur l'extension
      if (erreur) return ok(false);
      const info = JSON.parse(sortie);
      ok(FORMATS_LUS.includes(info.format?.format_name) && info.streams.some((s) => s.codec_type === 'audio'));
    }));
}

export async function recevoirSon(id, type, nomOrigine, requete) {
  const dossier = dossierProjet(id);
  if (type !== 'voix' && type !== 'musique') throw new Refus(400, 'Le type de son doit être « voix » ou « musique ».');
  const extension = extname(nomOrigine ?? '').toLowerCase();
  if (!TYPES_SON[extension]) throw new Refus(415, 'Format de son non pris en charge (webm, ogg, opus, wav, mp3 ou m4a).');
  await lire(id);
  const tropGros = () => new Refus(413, 'Ce son est trop gros (200 Mo au maximum).');
  if (Number(requete.headers['content-length']) > TAILLE_MAX_SON) throw tropGros();
  await mkdir(join(dossier, 'audio'), { recursive: true });
  const nom = `${type}-${Date.now()}-${randomBytes(3).toString('hex')}${extension}`;
  const cible = join(dossier, 'audio', nom), tmp = provisoire(cible);
  let recu = 0;
  try {
    const f = await open(tmp, 'wx');
    try {
      // « destroyOnReturn: false » : un refus ne doit pas couper la connexion avant la réponse.
      for await (const bloc of requete.iterator({ destroyOnReturn: false })) {
        if ((recu += bloc.length) > TAILLE_MAX_SON) throw tropGros();
        await f.writeFile(bloc);
      }
    } finally {
      await f.close();
    }
    if (!recu) throw new Refus(400, 'Le fichier son est vide.');
    if (!await sonLisible(tmp)) throw new Refus(415, 'Ce fichier n\'est pas un son lisible.');
    await renommer(tmp, cible);
  } finally {
    await rm(tmp, { force: true });
  }
  return { chemin: 'audio/' + nom };
}

// Efface les sons que le projet ne cite plus. Appelé à l'ouverture du serveur seulement, et jamais
// pour un fichier de moins de 24 h. Un projet illisible garde tous ses sons.
export async function nettoyerSons() {
  const entrees = await readdir(DOSSIER_PROJETS, { withFileTypes: true }).catch(() => []);
  for (const e of entrees) {
    if (!e.isDirectory() || !idValide(e.name)) continue;
    try {
      const { projet } = await lire(e.name);
      const cites = new Set([projet.audio?.voix, projet.audio?.musique].filter(Boolean).map((c) => c.toLowerCase()));
      const audio = join(DOSSIER_PROJETS, e.name, 'audio');
      for (const nom of await readdir(audio)) {
        if (!(NOM_SON.test(nom) || nom.endsWith('.tmp')) || cites.has('audio/' + nom.toLowerCase())) continue;
        const chemin = join(audio, nom);
        if (Date.now() - (await stat(chemin)).mtimeMs > AGE_MIN_MENAGE) await rm(chemin, { force: true });
      }
    } catch { /* projet illisible ou sans son : on n'efface rien */ }
  }
}

// Envoie un son au navigateur, en entier ou par morceau (en-tête Range).
export async function envoyerSon(id, fichier, requete, reponse) {
  if (!NOM_SON.test(fichier)) throw new Refus(404, 'Son introuvable.');
  const chemin = join(dossierProjet(id), 'audio', fichier);
  const info = await stat(chemin).catch(() => null);
  if (!info?.isFile()) throw new Refus(404, 'Son introuvable.');
  const entetes = { 'Content-Type': TYPES_SON[extname(fichier)], 'Accept-Ranges': 'bytes', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' };
  let debut = 0, fin = info.size - 1, code = 200;
  const plage = /^bytes=(\d*)-(\d*)$/.exec(requete.headers.range ?? '');
  if (plage && (plage[1] || plage[2])) {
    if (plage[1]) { debut = Number(plage[1]); if (plage[2]) fin = Math.min(fin, Number(plage[2])); }
    else debut = Math.max(0, info.size - Number(plage[2]));
    if (debut > fin || debut >= info.size) {
      reponse.writeHead(416, { 'Content-Range': 'bytes */' + info.size });
      return reponse.end();
    }
    code = 206;
    entetes['Content-Range'] = `bytes ${debut}-${fin}/${info.size}`;
  }
  entetes['Content-Length'] = fin - debut + 1;
  reponse.writeHead(code, entetes);
  if (requete.method === 'HEAD') return reponse.end();
  await pipeline(createReadStream(chemin, { start: debut, end: fin }), reponse).catch(() => {});
}
