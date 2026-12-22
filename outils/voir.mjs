// Ouvre la page de validation (app/voir.html) dans le navigateur de la personne, sans bloquer.
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { DOSSIER_PROJETS, PORT_DEFAUT, RACINE, sonder } from '../serveur/commun.mjs';
import { idValide } from '../serveur/projets.mjs';
import { charger } from './catalogue.mjs';

const premier = Number(process.env.PORT) || PORT_DEFAUT;
const ports = Array.from({ length: 21 }, (_, i) => premier + i);
const patienter = (ms) => new Promise((ok) => setTimeout(ok, ms));

// Le port de l'atelier de CE dossier (en-tête X-Atelier3D), ou null.
async function trouver() {
  const etats = await Promise.all(ports.map(sonder));
  const i = etats.indexOf('atelier');
  return i < 0 ? null : ports[i];
}

async function repondBien(port) {
  try {
    const r = await fetch('http://127.0.0.1:' + port + '/api/export', { signal: AbortSignal.timeout(5000) });
    if (!r.ok) return false;
    const corps = await r.json();
    return corps === null || typeof corps.tache === 'string';
  } catch { return false; }
}

async function demarrerServeur() {
  const serveur = spawn(process.execPath, [join(RACINE, 'serveur.mjs')], { cwd: RACINE, detached: true, stdio: 'ignore', windowsHide: true, env: { ...process.env, PORT: String(premier) } });
  serveur.unref();
  for (let essai = 0; essai < 60; essai++) {
    await patienter(250);
    const port = await trouver();
    if (port) return { port, pid: serveur.pid };
    if (serveur.exitCode !== null) break;
  }
  throw new Error('Le serveur de l\'atelier n\'a pas démarré. Lance « node serveur.mjs » dans ' + RACINE + ' pour voir le message.');
}

export async function voir(cible, { sansOuvrir = false } = {}) {
  let requete = '';
  const { themes } = cible ? await charger() : {};
  if (!cible) requete = '';   // sans cible : la page qui liste toutes les vidéos
  else if (idValide(cible) && existsSync(join(DOSSIER_PROJETS, cible, 'projet.json'))) requete = '?projet=' + cible;
  else if (Object.hasOwn(themes, cible)) requete = '?theme=' + cible;
  else throw new Error('« ' + cible + ' » n\'est ni un projet de projets/ ni un décor (' + Object.keys(themes).join(', ') + ').');

  let port = await trouver(), pid = null;
  if (!port) ({ port, pid } = await demarrerServeur());
  if (!await repondBien(port)) {
    throw new Error('Un atelier de ce dossier tourne sur le port ' + port + ' mais ne répond pas correctement à /api/export (sans doute une version démarrée avant une modification). Ferme sa fenêtre noire (ou arrête son processus node), puis relance « voir ».');
  }
  const adresse = 'http://127.0.0.1:' + port + '/voir.html' + requete;
  if (!sansOuvrir) spawn('cmd', ['/c', 'start', '', adresse], { stdio: 'ignore', windowsHide: true, detached: true }).on('error', () => {}).unref();
  return {
    erreurs: [], avertissements: [], adresse,
    infos: ['Adresse : ' + adresse, sansOuvrir ? 'Page non ouverte (--sans-ouvrir).' : 'Page ouverte dans le navigateur.',
      pid ? 'Atelier démarré sans fenêtre (processus ' + pid + ') ; pour l\'arrêter : taskkill /PID ' + pid + ' /F' : 'Atelier déjà ouvert : réutilisé.'],
  };
}
