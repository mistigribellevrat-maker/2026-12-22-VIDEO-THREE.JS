// Serveur local de l'Atelier 3D, sans dépendance, sur 127.0.0.1 uniquement :
// il sert le dossier « app » et l'API décrite dans FORMATS.md (section 9).
import { createServer } from 'node:http';
import { randomBytes } from 'node:crypto';
import { readFile, mkdir, readdir, rm, stat } from 'node:fs/promises';
// Version JavaScript de realpath : la version native échoue sur certains disques virtuels.
import { realpathSync as realpath } from 'node:fs';
import { spawn } from 'node:child_process';
import { finished } from 'node:stream';
import { extname, join, resolve, sep } from 'node:path';
import { DOSSIER_APP, DOSSIER_PROJETS, DOSSIER_VIDEOS, PORT_DEFAUT, SIGNATURE, sonder, verifierPrerequis } from './serveur/commun.mjs';
import { Refus, TAILLE_MAX_PROJET, dossierProjet, enregistrer, envoyerSon, lire, lister, nettoyerSons, recevoirSon, supprimer } from './serveur/projets.mjs';
import { Annule, arreterArbre, expliquer, exportEnCours, ouvrirJournal, prendreVerrou, QUALITES_VIDEO, ranger, rendre, sonsDuProjet } from './serveur/export.mjs';

const APP = realpath(DOSSIER_APP);
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.wav': 'audio/wav', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2',
};
const PORT_VOULU = Number(process.env.PORT) || PORT_DEFAUT;
let port = PORT_VOULU;

// ---------- Export : un seul à la fois ----------
const taches = new Map();
let enCours = null;
let derniere = null;   // export en cours, sinon le dernier terminé

async function demarrerExport(id, qualite) {
  if (!QUALITES_VIDEO.includes(qualite)) throw new Refus(400, 'Qualité de vidéo inconnue.');
  if (enCours) throw new Refus(409, 'Un export est déjà en cours : attends qu\'il se termine ou annule-le.');
  const tache = {
    id: randomBytes(8).toString('hex'), projet: id, etat: 'encours', progression: 0,
    message: 'Je prépare la scène…', fichier: null, controle: { annule: false, enfant: null },
  };
  // Réservé avant tout « await » : deux demandes simultanées ne passent pas (ni la ligne de commande).
  const verrou = prendreVerrou(id);
  if (!verrou.liberer) throw new Refus(409, 'Un export est déjà en cours : attends qu\'il se termine.');
  tache.liberer = verrou.liberer;
  enCours = tache;
  try {
    const { nom, projet } = await lire(id);
    const { pret, manquant } = await verifierPrerequis();
    if (!pret) throw new Refus(503, 'Export impossible, il manque : ' + manquant.map((m) => m.quoi).join(', ') + '. ' + manquant[0].commentFaire);
    const sons = await sonsDuProjet(dossierProjet(id), projet).catch((erreur) => { throw erreur.sonAbsent ? new Refus(400, erreur.message) : erreur; });
    taches.set(tache.id, tache);
    derniere = tache;
    tache.fin = executer(tache, nom, projet, sons, qualite);
  } catch (erreur) {
    enCours = null;
    tache.liberer();
    throw erreur;
  }
  return { tache: tache.id };
}

async function executer(tache, nom, projet, sons, qualite) {
  const dossier = dossierProjet(tache.projet);
  const travail = join(dossier, '_rendu');
  const cheminJournal = join(dossier, 'dernier-export.log');
  const journal = ouvrirJournal(cheminJournal);
  try {
    const video = await rendre({
      projet, qualite, sons, travail, journal, controle: tache.controle,
      avancer(progression, message) { tache.progression = progression; tache.message = message; },
    });
    if (tache.controle.annule) throw new Annule();
    const fichier = await ranger(video, DOSSIER_VIDEOS, nom);
    Object.assign(tache, { etat: 'fini', progression: 1, fichier: 'videos/' + fichier, message: 'Ta vidéo est prête dans le dossier videos.' });
  } catch (erreur) {
    if (erreur instanceof Annule || tache.controle.annule) {
      Object.assign(tache, { etat: 'annule', message: 'Export annulé.' });
    } else {
      journal.write('\n' + (erreur.stack ?? erreur) + '\n');
      Object.assign(tache, { etat: 'erreur', message: expliquer(erreur, `projets/${tache.projet}/dernier-export.log`) });
    }
  } finally {
    await new Promise((ok) => journal.end(ok));
    await rm(travail, { recursive: true, force: true, maxRetries: 20, retryDelay: 250 }).catch(() => {});
    enCours = null;
    tache.liberer();
  }
}

const vueTache = ({ etat, progression, message, fichier }) => ({ etat, progression: Math.round(progression * 1000) / 1000, message, fichier });
function trouverTache(id) {
  const tache = taches.get(id);
  if (!tache) throw new Refus(404, 'Cet export n\'existe pas.');
  return tache;
}

// ---------- API ----------
async function lireJson(requete) {
  const tropGros = () => new Refus(413, 'Projet trop gros.');
  if (Number(requete.headers['content-length']) > TAILLE_MAX_PROJET) throw tropGros();
  const blocs = [];
  let taille = 0;
  // « destroyOnReturn: false » : un refus ne doit pas couper la connexion avant la réponse.
  for await (const bloc of requete.iterator({ destroyOnReturn: false })) {
    if ((taille += bloc.length) > TAILLE_MAX_PROJET) throw tropGros();
    blocs.push(bloc);
  }
  try { return JSON.parse(Buffer.concat(blocs).toString('utf8')); } catch { throw new Refus(400, 'Contenu illisible (JSON attendu).'); }
}

async function api(requete, reponse, segments, url) {
  const methode = requete.method === 'HEAD' ? 'GET' : requete.method;
  const [zone, id, action, fichier, trop] = segments;
  if (trop !== undefined) throw new Refus(404, 'Adresse inconnue.');
  if (zone === 'etat' && !id && methode === 'GET') return verifierPrerequis();
  if (zone === 'projets' && !id && methode === 'GET') return lister();
  if (zone === 'projets' && id && !action) {
    if (methode === 'GET') return lire(id);
    if (methode === 'PUT') return enregistrer(id, await lireJson(requete));
    if (methode === 'DELETE') {
      if (enCours?.projet === id) throw new Refus(409, 'Ce projet est en cours d\'export : annule l\'export avant de le supprimer.');
      return supprimer(id);
    }
  }
  if (zone === 'projets' && action === 'audio') {
    if (!fichier && methode === 'POST') return recevoirSon(id, url.searchParams.get('type'), url.searchParams.get('nom'), requete);
    if (fichier && methode === 'GET') return envoyerSon(id, fichier, requete, reponse);
  }
  if (zone === 'projets' && action === 'export' && !fichier && methode === 'POST') return demarrerExport(id, url.searchParams.get('qualite') ?? 'auto');
  // Permet à la page de retrouver l'export après la fermeture de l'onglet.
  if (zone === 'export' && !id && methode === 'GET') {
    if (!derniere) return null;
    return { tache: derniere.id, projet: derniere.projet, ...vueTache(derniere) };
  }
  if (zone === 'export' && id && !action) {
    if (methode === 'GET') return vueTache(trouverTache(id));
    if (methode === 'DELETE') {
      const tache = trouverTache(id);
      if (tache.etat === 'encours') {
        tache.controle.annule = true;
        arreterArbre(tache.controle.enfant);
        await tache.fin;
      }
      return vueTache(tache);
    }
  }
  if (zone === 'ouvrir-videos' && !id && methode === 'POST') {
    await mkdir(DOSSIER_VIDEOS, { recursive: true });
    spawn('explorer.exe', [resolve(DOSSIER_VIDEOS)], { stdio: 'ignore', detached: true }).on('error', () => {}).unref();
    return { ok: true };
  }
  throw new Refus(404, 'Adresse inconnue.');
}

// ---------- Serveur ----------
function repondre(reponse, code, donnees) {
  reponse.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' });
  reponse.end(JSON.stringify(donnees));
}

async function servirFichier(requete, reponse, chemin) {
  if (chemin === '/') { reponse.writeHead(302, { Location: '/index.html' }); return reponse.end(); }
  const demande = resolve(join(APP, chemin));
  if (/[\0:]/.test(chemin) || !demande.startsWith(APP + sep)) throw new Refus(403, 'Accès refusé.');
  let reel, contenu;
  try {
    reel = realpath(demande);
    if (!reel.startsWith(APP + sep)) throw new Error();
    contenu = await readFile(reel);
  } catch { throw new Refus(404, 'Fichier introuvable.'); }
  reponse.writeHead(200, {
    'Content-Type': TYPES[extname(reel).toLowerCase()] ?? 'application/octet-stream',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
  });
  reponse.end(requete.method === 'HEAD' ? undefined : contenu);
}

const serveur = createServer(async (requete, reponse) => {
  reponse.setHeader('X-Atelier3D', SIGNATURE);
  try {
    // Empêche un site web extérieur de viser ce serveur par un nom de domaine détourné.
    const hote = requete.headers.host ?? '';
    if (hote !== '127.0.0.1:' + port && hote !== 'localhost:' + port) throw new Refus(403, 'Accès refusé.');
    const lecture = requete.method === 'GET' || requete.method === 'HEAD';
    // Toute modification doit venir de la page de l'atelier elle-même.
    if (!lecture && requete.headers.origin !== 'http://' + hote) throw new Refus(403, 'Demande refusée : elle ne vient pas de la page de l\'atelier.');
    const url = new URL(requete.url, 'http://' + hote);
    let chemin, segments;
    try {
      chemin = decodeURIComponent(requete.url.split('?')[0]);
      segments = chemin.startsWith('/api/') ? chemin.slice(5).split('/') : null;
    } catch { throw new Refus(400, 'Adresse illisible.'); }
    if (segments) {
      const donnees = await api(requete, reponse, segments, url);
      if (!reponse.headersSent) repondre(reponse, 200, donnees);
    } else {
      if (!lecture) throw new Refus(405, 'Méthode non autorisée.');
      await servirFichier(requete, reponse, chemin);
    }
  } catch (erreur) {
    const attendu = erreur instanceof Refus;    if (!attendu) console.error(erreur);
    if (reponse.headersSent || reponse.destroyed) return reponse.destroy();
    // Le reste d'un envoi refusé est lu puis jeté, pour que la page reçoive bien la réponse
    // (sauf envoi démesuré : on répond tout de suite).
    if (!requete.complete) {
      requete.resume();
      if (!(Number(requete.headers['content-length']) > 1e9)) await new Promise((ok) => finished(requete, ok));
    }
    repondre(reponse, attendu ? erreur.code : 500, { erreur: attendu ? erreur.message : 'Erreur inattendue de l\'atelier.' });
  }
});
serveur.requestTimeout = 0;

const adresse = () => 'http://127.0.0.1:' + port + '/index.html';
function ouvrirPage() {
  if (process.argv.includes('--ouvrir')) spawn('cmd', ['/c', 'start', '', adresse()], { stdio: 'ignore', detached: true }).unref();
}

async function demarrer() {
  for (; port <= PORT_VOULU + 20; port++) {
    const occupant = await sonder(port);
    if (occupant === 'atelier') {
      console.log('L\'atelier est déjà ouvert : ' + adresse());
      return ouvrirPage();
    }
    if (occupant === 'autre') continue;
    try {
      await new Promise((ok, echec) => {
        serveur.once('error', echec);
        serveur.listen(port, '127.0.0.1', () => { serveur.off('error', echec); ok(); });
      });
    } catch (erreur) {
      if (erreur.code === 'EADDRINUSE' || erreur.code === 'EACCES') continue;
      throw erreur;
    }
    await preparerDossiers();
    console.log('Atelier 3D prêt : ' + adresse());
    console.log('Laisse cette fenêtre ouverte. Ferme-la pour arrêter.');
    return ouvrirPage();
  }
  throw new Error('aucun port libre entre ' + PORT_VOULU + ' et ' + (PORT_VOULU + 20));
}

// Crée les dossiers et efface les restes d'un export interrompu (fenêtre fermée, PC éteint).
async function preparerDossiers() {
  await mkdir(DOSSIER_PROJETS, { recursive: true });
  await mkdir(DOSSIER_VIDEOS, { recursive: true });
  // Sauf si la ligne de commande est justement en train d'exporter.
  for (const nom of exportEnCours() ? [] : await readdir(DOSSIER_PROJETS)) {
    await rm(join(DOSSIER_PROJETS, nom, '_rendu'), { recursive: true, force: true }).catch(() => {});
  }
  await nettoyerSons();
}

for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP', 'SIGBREAK']) {
  process.on(signal, () => { arreterArbre(enCours?.controle.enfant); enCours?.liberer(); process.exit(0); });
}

demarrer().catch((erreur) => {
  console.error('Impossible de démarrer le serveur : ' + erreur.message);
  process.exit(1);
});
