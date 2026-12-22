// Aperçu : moteur 3D, horloge, barre de temps. Une image n'est calculée que si elle change.
import { creerMoteur, themes, effets } from '../moteur/index.js';
import { situer, transition, dosage, reglages, dureeTotale } from '../moteur/chronologie.js';
import { etat, ecouter, emettre, choisirPlan } from './etat.js';
import { $, el, secondes, message } from './dom.js';

export const COULEURS_EFFETS = ['#f2a93b', '#4fc4b0', '#9aa7ff', '#ec7a68', '#a8cc5c', '#d58be0', '#c9b48a', '#6fb7ee', '#e39bb5', '#e8dc6a'];
export const couleurEffet = (id) => {
  const i = Object.keys(effets).indexOf(id);
  return i < 0 ? '#6d6a63' : COULEURS_EFFETS[i % COULEURS_EFFETS.length];
};

let moteur = null, t = 0, enLecture = false, comparaison = false, suspendu = false;
let trame = 0, zero = 0, qualite = 'leger', cleTextures = '', minuterie = 0;
let file = Promise.resolve();

export const temps = () => t;
export const joue = () => enLecture;
export const debutPlan = (i) => etat.projet.plans.slice(0, i).reduce((s, p) => s + p.duree, 0);
const duree = () => dureeTotale(etat.projet);

function attente(texte, erreur = false) {
  const zone = $('attente');
  zone.hidden = !texte;
  zone.classList.toggle('erreur', erreur);
  if (typeof texte === 'string') zone.textContent = texte;
  else zone.replaceChildren(...texte);
}
// Laisse le navigateur afficher le message avant un calcul qui le fige (sans compter sur rAF : onglet caché).
const respirer = () => new Promise((r) => setTimeout(r, 40));

const cle = () => JSON.stringify([etat.projet.theme, etat.projet.plans.map((p) => p.effet).filter(Boolean)
  .map((id) => effets[id] && [id, reglages(etat.projet, effets[id])])]);

function webglDisponible() {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
    return !!gl;
  } catch { return false; }
}

async function construire() {
  attente('Préparation du décor…');
  await respirer();
  moteur?.detruire();
  moteur = null;
  const toile = el('canvas', { 'aria-label': 'Aperçu de la vidéo' });
  $('scene').querySelector('canvas').replaceWith(toile);
  if (!webglDisponible()) {
    attente('La 3D (WebGL) n’est pas disponible dans ce navigateur. Essaie avec Microsoft Edge ou Chrome à jour, et vérifie que l’« accélération matérielle » est activée dans ses réglages. Tes plans et tes textes restent modifiables.', true);
    return;
  }
  toile.addEventListener('webglcontextlost', () => {
    if (!moteur || !toile.isConnected) return;
    pause();
    attente([el('p', {}, 'La puce graphique a lâché l’aperçu.'), el('button', { onclick: () => recreer() }, 'Relancer l’aperçu')], true);
  });
  cleTextures = cle();
  moteur = await creerMoteur(toile, etat.projet, { qualite });
  moteur.comparer(comparaison);
  attente('');
  invalider();
}

function enFile(tache) {
  file = file.then(tache).catch((e) => {
    console.error(e);
    attente('Impossible d’afficher la 3D : ' + e.message, true);
  });
  return file;
}
export const recreer = () => enFile(construire);

export function changerQualite(valeur) {
  if (valeur === qualite) return;
  qualite = valeur;
  localStorage.setItem('atelier3d.qualite', valeur);
  return recreer();
}

async function appliquer() {
  if (!moteur) return construire();
  const nouvelle = cle();
  if (nouvelle !== cleTextures) {
    attente('Calcul des textures…');
    await respirer();
  }
  cleTextures = nouvelle;
  moteur.appliquer(etat.projet);
  attente('');
  invalider();
}

// Regroupe les modifications rapprochées (frappe au clavier, curseur qui glisse).
function planifier(delai) {
  clearTimeout(minuterie);
  minuterie = setTimeout(() => enFile(appliquer), delai);
}

export function invalider() {
  if (!trame && !document.hidden && !suspendu) trame = requestAnimationFrame(image);
}

function image() {
  trame = 0;
  if (enLecture) {
    t = (performance.now() - zero) / 1000;
    if (t >= duree()) { t = duree(); pause(); }
  }
  majBarre();
  if (moteur) {
    moteur.dessiner(t);
  }
  emettre('image', { t, enLecture });
  if (enLecture) invalider();
}

export function aller(nouveau) {
  t = Math.max(0, Math.min(duree(), nouveau));
  zero = performance.now() - t * 1000;
  emettre('saut', { t, enLecture });
  majBarre();
  invalider();
}

export function lire() {
  if (suspendu) return;
  if (t >= duree() - 0.05) t = 0;
  enLecture = true;
  zero = performance.now() - t * 1000;
  boutonLecture();
  emettre('lecture', { oui: true, t });
  invalider();
}
export function pause() {
  if (!enLecture) return;
  enLecture = false;
  boutonLecture();
  emettre('lecture', { oui: false, t });
  invalider();
}
export const basculerLecture = () => (enLecture ? pause() : lire());

// Pendant un export, la puce graphique est laissée au rendu.
export function suspendre(oui) {
  if (oui) pause();
  suspendu = oui;
  if (!oui) invalider();
}

// Place l'aperçu sur un plan, à un moment où la transformation et les textes sont visibles.
export function montrerPlan(index) {
  pause();
  const plan = etat.projet.plans[index];
  const voulu = plan.effet ? transition(plan.duree).fin + 0.15 : 1;
  aller(debutPlan(index) + Math.min(voulu, plan.duree * 0.85));
}

export function comparer(oui) {
  comparaison = oui;
  $('comparer').setAttribute('aria-pressed', oui);
  moteur?.comparer(oui);
  majBarre();
  invalider();
}

function boutonLecture() {
  const b = $('lecture');
  b.textContent = enLecture ? '❚❚' : '▶';
  b.setAttribute('aria-label', enLecture ? 'Pause' : 'Lecture');
}

function majBarre() {
  if (!etat.projet) return;
  const total = duree();
  const curseur = $('temps');
  curseur.max = total;
  curseur.value = t;
  curseur.setAttribute('aria-valuetext', secondes(t) + ' sur ' + secondes(total));
  $('tete').style.left = (100 * t / total) + '%';
  $('horloge').textContent = t.toFixed(1).replace('.', ',') + ' / ' + total.toFixed(1).replace('.', ',') + ' s';
  const s = situer(etat.projet, t);
  [...$('segments').children].forEach((c, i) => c.classList.toggle('courant', i === s.index));
  [...$('plans').children].forEach((c, i) => c.classList.toggle('courant', i === s.index));
  const badge = $('etiquette-avant');
  badge.hidden = !comparaison;
  if (comparaison) {
    const posé = Object.keys(effets).some((id) => dosage(etat.projet, id, s) > 0);
    badge.textContent = posé ? 'AVANT : sans les effets' : 'AVANT (ici, aucun effet n’est encore posé)';
  }
}

export function majSegments() {
  $('segments').replaceChildren(...etat.projet.plans.map((p, i) => {
    const s = el('div', { class: 'segment' + (i === etat.sel ? ' choisi' : '') },
      el('b', {}, String(i + 1)), el('span', {}, p.effet ? effets[p.effet]?.nom ?? p.effet : ''));
    s.style.flexGrow = p.duree;
    s.style.setProperty('--effet', couleurEffet(p.effet));
    return s;
  }));
  majBarre();
}

export function demarrerVue() {
  qualite = localStorage.getItem('atelier3d.qualite') === 'normal' ? 'normal' : 'leger';
  $('qualite').value = qualite;
  $('qualite').addEventListener('change', () => changerQualite($('qualite').value));
  $('lecture').addEventListener('click', basculerLecture);
  $('comparer').addEventListener('click', () => comparer(!comparaison));
  $('temps').addEventListener('input', () => aller(Number($('temps').value)));
  $('temps').addEventListener('change', () => choisirPlan(situer(etat.projet, t).index));

  ecouter('projet', () => {
    pause();
    clearTimeout(minuterie);
    if (!themes[etat.projet.theme]) { attente('Ce projet utilise un décor qui n’existe pas ici : ' + etat.projet.theme, true); return; }
    majSegments();
    montrerPlan(0);
    enFile(appliquer);
  });
  ecouter('modif', ({ delai }) => {
    if (t > duree()) t = duree();
    zero = performance.now() - t * 1000;
    majSegments();
    planifier(delai);
  });
  ecouter('selection', majSegments);

  // Onglet caché : on arrête tout.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { pause(); cancelAnimationFrame(trame); trame = 0; } else invalider();
  });
}
