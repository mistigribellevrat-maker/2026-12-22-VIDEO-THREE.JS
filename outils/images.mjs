// Commandes qui ont besoin du navigateur : mesure des textes, planche, image, avant-après, mesure, matière.
import { existsSync } from 'node:fs';
import { mkdir, readdir, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { DOSSIER_APP, DOSSIER_PROJETS, RACINE } from '../serveur/commun.mjs';
import { avecNavigateur, dansPage } from './navigateur.mjs';
import { camerasConseillees, charger } from './catalogue.mjs';
import { lireProjet, verifierStatique } from './projet.mjs';

const arrondi = (v) => Math.round(v * 100) / 100;
export const DOSSIER_APERCUS = join(RACINE, 'apercus');

// apercus/<nom>/ : dossier jetable ; les fichiers de la même commande sont remplacés.
export async function dossierApercus(nom, prefixe) {
  const dossier = join(DOSSIER_APERCUS, nom);
  await mkdir(dossier, { recursive: true });
  for (const f of await readdir(dossier)) if (f.startsWith(prefixe)) await rm(join(dossier, f), { force: true });
  return dossier;
}
export const ecrireImage = async (chemin, donnees) => { await writeFile(chemin, Buffer.from(donnees.slice(donnees.indexOf(',') + 1), 'base64')); return chemin; };

// ---------- Vérification complète ----------
async function alertesTextes(page, plans) {
  const mesures = await dansPage(page, 'mesurerTextes', { plans });
  const alertes = [];
  mesures.forEach((m, i) => {
    for (const [champ, nom, conseil] of [['texteHaut', 'titre', 22], ['texteBas', 'texte du bas', 40]]) {
      const x = m[champ];
      if (!x) continue;
      const ou = 'plan ' + (i + 1) + ' ' + champ;
      if (x.lignes > 2) alertes.push({ ou, quoi: nom + ' trop long : ' + x.lignes + ' lignes à l\'écran' + (m.badge && champ === 'texteHaut' && x.bas > m.badge.haut ? ', il recouvre le badge du mot-clé' : ''), corriger: 'raccourcis-le à environ ' + conseil + ' caractères (2 lignes au plus)' });
      else if (x.deborde) alertes.push({ ou, quoi: nom + ' : un mot est plus large que l\'écran et se retrouve écrasé', corriger: 'coupe ou remplace ce mot' });
    }
  });
  return alertes;
}

export async function verifier(cible) {
  const p = await lireProjet(cible);
  const r = await verifierStatique(p.projet, p);
  const plans = Array.isArray(p.projet?.plans) ? p.projet.plans.filter((x) => x && typeof x === 'object') : [];
  if (plans.length === p.projet?.plans?.length && plans.length) {
    try {
      await avecNavigateur(async ({ page, ouvrir }) => {
        await ouvrir();
        r.avertissements.push(...await alertesTextes(page, plans));
      });
    } catch (erreur) {
      r.erreurs.push({ ou: 'textes', quoi: 'textes non mesurés : ' + erreur.message, corriger: 'règle le problème puis relance « verifier »' });
    }
  }
  return { ...r, infos: ['Projet : ' + p.chemin, ...resumer(p.projet)], projet: p.chemin };
}

function resumer(projet) {
  if (!Array.isArray(projet?.plans)) return [];
  const duree = projet.plans.reduce((s, x) => s + (Number(x?.duree) || 0), 0);
  return ['Décor ' + projet.theme + ', ' + projet.plans.length + ' plans, ' + arrondi(duree) + ' s, effets : ' + (projet.plans.map((x) => x?.effet).filter(Boolean).join(', ') || 'aucun')];
}

// Les commandes d'image refusent un projet en erreur (le moteur ne saurait pas le dessiner).
async function projetValide(cible) {
  const p = await lireProjet(cible);
  const r = await verifierStatique(p.projet, p);
  return { p, refus: r.erreurs.length ? { erreurs: r.erreurs, avertissements: [], infos: ['Rien n\'est dessiné : corrige d\'abord ces erreurs (commande « verifier »).'] } : null };
}

// Toutes les images d'une commande passent par ici : un navigateur, la console surveillée.
async function avecMoteur(projet, travail, { mesure = false, qualite = 'auto' } = {}) {
  return avecNavigateur(async (nav) => {
    await nav.ouvrir();
    try { await dansPage(nav.page, 'demarrer', { projet, mesure, qualite }); } catch (erreur) {
      throw new Error('Le moteur ne démarre pas sur ce projet : ' + erreur.message.split('\n')[0] + ' ' + nav.messages.map((m) => m.texte).join(' | '));
    }
    return travail(nav);
  });
}
const erreursConsole = (messages) => [...new Set(messages.filter((m) => m.type === 'error').map((m) => m.texte))]
  .map((texte) => ({ ou: 'console du navigateur', quoi: texte, corriger: 'lance « verifier-code » puis corrige le fichier en cause' }));

// ---------- Planches ----------
// Range n groupes de « parGroupe » images 9:16 dans 2000×2000 au plus, aussi grandes que possible.
export function grille(n, parGroupe = 1) {
  const max = 2000, bandeau = 30, ecart = 10;
  let meilleure = null;
  for (let colonnes = 1; colonnes <= n; colonnes++) {
    const rangees = Math.ceil(n / colonnes);
    const l = Math.floor(Math.min(540, (max - (colonnes - 1) * ecart) / (colonnes * parGroupe), ((max - (rangees - 1) * ecart) / rangees - bandeau) * 9 / 16));
    if (!meilleure || l > meilleure.l) meilleure = { colonnes, rangees, l };
  }
  const { colonnes, rangees, l } = meilleure;
  const h = Math.round(l * 16 / 9);
  return {
    l, h, bandeau,
    largeur: colonnes * parGroupe * l + (colonnes - 1) * ecart,
    hauteur: rangees * (h + bandeau) + (rangees - 1) * ecart,
    place: (groupe, rang = 0) => ({ x: (groupe % colonnes) * (parGroupe * l + ecart) + rang * l, y: Math.floor(groupe / colonnes) * (h + bandeau + ecart), l, h }),
  };
}

export async function composer(page, g, cases, sortie) {
  const donnees = await dansPage(page, 'planche', { largeur: g.largeur, hauteur: g.hauteur, bandeau: g.bandeau, cases, qualite: 0.86 });
  return ecrireImage(sortie, donnees);
}

function planA(plans, t) {
  let debut = 0;
  for (let i = 0; i < plans.length; i++) {
    if (t < debut + plans[i].duree || i === plans.length - 1) return { i, plan: plans[i] };
    debut += plans[i].duree;
  }
}
export const legende = (plans, t) => { const { i, plan } = planA(plans, t); return t.toFixed(1) + ' s · plan ' + (i + 1) + (plan.effet ? ' · ' + plan.effet : ''); };
export const instantsRepartis = (de, a, n) => Array.from({ length: n }, (_, i) => arrondi(de + (i + 0.5) * (a - de) / n));
const duree = (projet) => projet.plans.reduce((s, x) => s + x.duree, 0);

export async function planche(cible, { images = 16, de = 0, a = null, qualite }) {
  const { p, refus } = await projetValide(cible);
  if (refus) return refus;
  const fin = a ?? duree(p.projet);
  if (!(Number.isInteger(images) && images >= 1 && images <= 48)) throw new Error('--images : un entier de 1 à 48.');
  if (!(de >= 0 && fin > de && fin <= duree(p.projet) + 1e-6)) throw new Error('--de / --a : il faut 0 <= de < a <= ' + arrondi(duree(p.projet)) + ' (durée de la vidéo).');
  const instants = instantsRepartis(de, fin, images);
  const g = grille(images);
  const dossier = await dossierApercus(p.etiquette, 'planche.');
  return avecMoteur(p.projet, async ({ page, carte, messages }) => {
    const sources = await dansPage(page, 'vignettes', { instants, l: g.l, h: g.h });
    const fichier = await composer(page, g, sources.map((source, i) => ({ source, titre: legende(p.projet.plans, instants[i]), ...g.place(i) })), join(dossier, 'planche.jpg'));
    return { erreurs: erreursConsole(messages), avertissements: [], fichiers: [fichier], instants, infos: [images + ' images de ' + arrondi(de) + ' à ' + arrondi(fin) + ' s, ' + g.largeur + '×' + g.hauteur + ' px. Rendu : ' + carte] };
  }, { qualite });
}

export async function uneImage(cible, { t, qualite }) {
  const { p, refus } = await projetValide(cible);
  if (refus) return refus;
  if (!(t >= 0 && t <= duree(p.projet) + 1e-6)) throw new Error('--t : un instant de 0 à ' + arrondi(duree(p.projet)) + ' secondes.');
  const dossier = await dossierApercus(p.etiquette, 'image-');
  return avecMoteur(p.projet, async ({ page, carte, messages }) => {
    const fichier = await ecrireImage(join(dossier, 'image-' + t.toFixed(2) + 's.png'), await dansPage(page, 'image', { t }));
    return { erreurs: erreursConsole(messages), avertissements: [], fichiers: [fichier], infos: [legende(p.projet.plans, t) + ', 1080×1920. Rendu : ' + carte] };
  }, { qualite });
}

export async function avantApres(cible, { qualite } = {}) {
  const { p, refus } = await projetValide(cible);
  if (refus) return refus;
  const { chronologie } = await charger();
  const effetsCites = [];
  let debut = 0;
  for (const plan of p.projet.plans) {
    if (plan.effet) {
      const { fin } = chronologie.transition(plan.duree);
      effetsCites.push({ effet: plan.effet, t: arrondi(debut + (fin + plan.duree) / 2) });
    }
    debut += plan.duree;
  }
  if (!effetsCites.length) throw new Error('Ce projet ne cite aucun effet : rien à comparer.');
  const g = grille(effetsCites.length, 2);
  const dossier = await dossierApercus(p.etiquette, 'avant-apres.');
  return avecMoteur(p.projet, async ({ page, carte, messages }) => {
    const cases = [];
    for (const [i, { effet, t }] of effetsCites.entries()) {
      const r = await dansPage(page, 'avantApres', { projet: p.projet, effet, t, l: g.l, h: g.h });
      cases.push({ source: r.avant, titre: effet + ' : AVANT', ...g.place(i, 0) }, { source: r.apres, titre: effet + ' : APRÈS', ...g.place(i, 1) });
    }
    const fichier = await composer(page, g, cases, join(dossier, 'avant-apres.jpg'));
    return { erreurs: erreursConsole(messages), avertissements: [], fichiers: [fichier], infos: [effetsCites.length + ' effet(s), ' + g.largeur + '×' + g.hauteur + ' px. Rendu : ' + carte] };
  }, { qualite });
}

// ---------- Mesure ----------
// Projet à mesurer : un projet, ou l'exemple d'un décor complété par tous ses effets.
async function projetAMesurer(cible) {
  const { themes } = await charger();
  if (Object.hasOwn(themes, cible) && !existsSync(join(DOSSIER_PROJETS, cible, 'projet.json'))) {
    const t = themes[cible];
    const projet = JSON.parse(JSON.stringify(t.projet));
    const cites = new Set(projet.plans.map((x) => x.effet));
    const conseil = camerasConseillees(t);
    for (const effet of t.effets) if (!cites.has(effet)) projet.plans.push({ duree: 4, camera: conseil[effet] ?? Object.keys(t.cameras)[0], effet });
    return { projet, quoi: 'décor ' + t.id + ' (exemple + tous ses effets)' };
  }
  const { p, refus } = await projetValide(cible);
  return refus ? { refus } : { projet: p.projet, quoi: 'projet ' + p.chemin };
}

// Par prise. « leger » : l'aperçu sur une puce intégrée ; « cinema » : export sur une carte graphique dédiée.
const BUDGETS = { leger: { appels: 40, triangles: 120000 }, cinema: { appels: 300, triangles: 1500000 } };
const TOLERANCE = 100;   // pixels différents sur 2 073 600 : bruit connu de l'anticrénelage

export async function mesurer(cible, { qualite } = {}) {
  const { projet, quoi, refus } = await projetAMesurer(cible);
  if (refus) return refus;
  const total = duree(projet);
  const pas = Math.max(0.25, total / 240);
  const instants = [];
  for (let t = 0; t < total; t += pas) instants.push(arrondi(t));
  instants.push(total);
  // Déterminisme : milieux de transformation et milieux de plans, huit instants au plus.
  let debut = 0;
  const milieux = projet.plans.map((x) => { const t = debut + x.duree * (x.effet ? 0.4 : 0.6); debut += x.duree; return arrondi(t); });
  const choisis = milieux.length <= 8 ? milieux : Array.from({ length: 8 }, (_, i) => milieux[Math.round(i * (milieux.length - 1) / 7)]);

  return avecMoteur(projet, async ({ page, carte, messages }) => {
    const cinema = await dansPage(page, 'enCinema', {});
    const BUDGET = cinema ? BUDGETS.cinema : BUDGETS.leger;
    const pire = await dansPage(page, 'compte', { instants });
    const det = await dansPage(page, 'determinisme', { instants: choisis });
    const erreurs = erreursConsole(messages);
    const avertissements = [...new Set(messages.filter((m) => m.type === 'warning').map((m) => m.texte))]
      .map((texte) => ({ ou: 'console du navigateur', quoi: texte, corriger: 'cherche le fichier en cause dans app/' }));
    if (det.pixels > TOLERANCE) erreurs.push({ ou: 't = ' + det.t + ' s', quoi: 'image non déterministe : ' + det.pixels + ' pixels changent après des sauts (tolérance ' + TOLERANCE + ')', corriger: 'un thème ou un effet garde une valeur d\'une image à l\'autre ; lance « verifier-code » et relis mettreAJour / animer' });
    if (pire.appels > BUDGET.appels) avertissements.push({ ou: 't = ' + pire.tAppels + ' s', quoi: pire.appels + ' appels de dessin (budget environ ' + BUDGET.appels + ')', corriger: 'moins de matériaux ou d\'objets mobiles ; à confirmer par le Test de vitesse sur le PC visé' });
    if (pire.triangles > BUDGET.triangles) avertissements.push({ ou: 't = ' + pire.tTriangles + ' s', quoi: Math.round(pire.triangles) + ' triangles (budget environ ' + BUDGET.triangles + ')', corriger: 'simplifie la géométrie ; à confirmer par le Test de vitesse sur le PC visé' });
    return {
      erreurs, avertissements,
      mesures: { appels: pire.appels, triangles: Math.round(pire.triangles), pixelsDifferents: det.pixels, ecartMax: det.ecart, rendu: carte },
      infos: [
        'Mesuré : ' + quoi,
        'Pire moment : ' + pire.appels + ' appels de dessin, ' + Math.round(pire.triangles) + ' triangles (sans les textes ; ' + instants.length + ' instants)',
        'Déterminisme : ' + det.pixels + ' pixel(s) différent(s) au pire sur ' + choisis.length + ' instants revus dans le désordre (tolérance ' + TOLERANCE + ')',
        'Rendu : ' + carte,
        cinema ? 'Limites appliquées : carte graphique dédiée. Pour un PC sans carte dédiée, mesurer avec --qualite export.' : 'La vitesse de ce PC ne vaut pas pour une puce Intel : seul le Test de vitesse lancé sur le portable fait foi.',
      ],
    };
  }, { mesure: true, qualite });
}
