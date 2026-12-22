// Projet ouvert, annuler / rétablir et enregistrement automatique.
import { api } from './api.js';
import { $, message } from './dom.js';

export const etat = { id: null, nom: '', projet: null, sel: 0 };

const ecouteurs = {};
export const ecouter = (type, fonction) => (ecouteurs[type] ??= []).push(fonction);
export const emettre = (type, info) => (ecouteurs[type] ?? []).forEach((f) => f(info));

// ----- historique -----
let passe = [], futur = [], derniereCle = null, dernierInstant = 0;
export const peutAnnuler = () => passe.length > 0;
export const peutRetablir = () => futur.length > 0;

export function choisirPlan(index) {
  etat.sel = Math.max(0, Math.min(etat.projet.plans.length - 1, index));
  emettre('selection');
}

// « cle » regroupe les petites modifications successives (frappe, curseur) en une seule à annuler.
export function modifier(fonction, { cle = null, delai = 0, sel } = {}) {
  const avant = JSON.stringify(etat.projet);
  fonction(etat.projet);
  if (sel !== undefined) etat.sel = sel;
  if (JSON.stringify(etat.projet) === avant) return;
  // Limites acceptées par le serveur.
  const plans = etat.projet.plans;
  if (plans.length > 100 || plans.reduce((s, p) => s + p.duree, 0) > 600.001) {
    etat.projet = JSON.parse(avant);
    message('Impossible : une vidéo est limitée à 10 minutes et 100 plans.', true);
    apresChangement(0);
    return;
  }
  const maintenant = performance.now();
  if (!cle || cle !== derniereCle || maintenant - dernierInstant > 1200) {
    passe.push(avant);
    if (passe.length > 200) passe.shift();
  }
  derniereCle = cle;
  dernierInstant = maintenant;
  futur = [];
  apresChangement(delai);
}

function revenir(source, destination) {
  if (!source.length) return;
  destination.push(JSON.stringify(etat.projet));
  etat.projet = JSON.parse(source.pop());
  derniereCle = null;
  apresChangement(0);
}
export const annuler = () => revenir(passe, futur);
export const retablir = () => revenir(futur, passe);

function apresChangement(delai) {
  etat.sel = Math.min(etat.sel, etat.projet.plans.length - 1);
  emettre('modif', { delai });
  planifier();
}

// ----- enregistrement -----
let aEcrire = false, ecriture = Promise.resolve(true), minuterie = 0;

function afficherSauvegarde(classe, texte) {
  const zone = $('sauvegarde');
  zone.className = classe;
  zone.textContent = texte;
}

function planifier(delai = 500) {
  aEcrire = true;
  afficherSauvegarde('attente', '● Enregistrement…');
  clearTimeout(minuterie);
  minuterie = setTimeout(enregistrer, delai);
}

// Renvoie une promesse : vrai si tout est sur le disque.
export function enregistrer() {
  clearTimeout(minuterie);
  ecriture = ecriture.then(async () => {
    if (!aEcrire) return true;
    aEcrire = false;
    try {
      await api.ecrire(etat.id, etat.nom, etat.projet);
      if (!aEcrire) afficherSauvegarde('ok', '✓ Enregistré');
      return true;
    } catch (e) {
      aEcrire = true;
      afficherSauvegarde('echec', '⚠ Pas enregistré');
      if (e.code) message('Enregistrement impossible : ' + e.message, true);
      clearTimeout(minuterie);
      // Serveur arrêté ou en difficulté : on réessaie. Un refus, lui, se répéterait.
      if (!e.code || e.code >= 500) minuterie = setTimeout(enregistrer, 3000);
      return false;
    }
  });
  return ecriture;
}

export function renommer(nom) {
  nom = nom.trim();
  if (!nom || nom === etat.nom) return;
  etat.nom = nom;
  emettre('nom');
  planifier(0);
}

// À appeler avant de supprimer le projet ouvert, pour qu'il ne soit pas recréé.
export async function abandonner() {
  clearTimeout(minuterie);
  aEcrire = false;
  await ecriture;
}

export function ouvrir(id, nom, projet) {
  Object.assign(etat, { id, nom, projet, sel: 0 });
  passe = []; futur = []; derniereCle = null; aEcrire = false;
  localStorage.setItem('atelier3d.dernier', id);
  afficherSauvegarde('ok', '✓ Enregistré');
  emettre('projet');
}

// Fermeture ou rechargement de la page avec une modification pas encore écrite.
addEventListener('pagehide', () => {
  if (aEcrire && etat.id) api.ecrire(etat.id, etat.nom, etat.projet, { keepalive: true }).catch(() => {});
});
addEventListener('beforeunload', (e) => { if (aEcrire && $('sauvegarde').className === 'echec') e.preventDefault(); });
