// Colonne de gauche : choix du décor et liste des plans.
import { themes, effets } from '../moteur/index.js';
import { etat, ecouter, modifier, choisirPlan } from './etat.js';
import { $, el, secondes, message } from './dom.js';
import { montrerPlan, couleurEffet, temps, joue } from './vue.js';

const copie = (v) => JSON.parse(JSON.stringify(v));

function choisir(index) {
  choisirPlan(index);
  montrerPlan(etat.sel);
  $('onglet-plan').click();
}

function deplacer(de, vers) {
  if (vers < 0 || vers >= etat.projet.plans.length || de === vers) return;
  modifier((p) => p.plans.splice(vers, 0, p.plans.splice(de, 1)[0]), { sel: vers });
  montrerPlan(vers);
}

function inserer(plan) {
  const i = etat.sel + 1;
  modifier((p) => p.plans.splice(i, 0, plan), { sel: i });
  montrerPlan(i);
}

function supprimer(i) {
  if (etat.projet.plans.length === 1) return message('Il faut garder au moins un plan.', true);
  modifier((p) => p.plans.splice(i, 1), { sel: Math.max(0, i < etat.sel ? etat.sel - 1 : Math.min(etat.sel, etat.projet.plans.length - 2)) });
  montrerPlan(etat.sel);
  message('Plan supprimé. Ctrl+Z pour le récupérer.');
}

// Change de décor. Vidéo d'exemple intacte : on prend l'exemple du nouveau décor.
// Sinon on garde plans, durées et textes ; caméras et effets absents sont remplacés.
function changerDeTheme(id) {
  if (id === etat.projet.theme) return;
  const theme = themes[id];
  const intacte = JSON.stringify(etat.projet.plans) === JSON.stringify(themes[etat.projet.theme]?.projet.plans);
  let retires = 0;
  modifier((p) => {
    p.theme = id;
    if (intacte) { p.plans = copie(theme.projet.plans); return; }
    p.plans.forEach((plan, i) => {
      if (!theme.cameras[plan.camera]) plan.camera = theme.projet.plans[i % theme.projet.plans.length].camera;
      if (plan.effet && !theme.effets.includes(plan.effet)) { delete plan.effet; delete plan.parametres; retires++; }
    });
  }, intacte ? { sel: 0 } : {});
  if (!intacte) message('Tes plans et tes textes sont gardés.' + (retires ? ' Effets absents de ce décor, retirés : ' + retires + '.' : '') + ' Ctrl+Z pour revenir.');
  montrerPlan(etat.sel);
}

function majThemes() {
  $('themes').replaceChildren(...Object.values(themes).map((theme) => el('button', {
    class: 'theme', 'aria-pressed': String(theme.id === etat.projet.theme), onclick: () => changerDeTheme(theme.id),
  }, theme.nom)));
}

let glisse = null;

function ligne(plan, i) {
  const theme = themes[etat.projet.theme];
  const bouton = (texte, nom, action, inactif) => el('button', {
    class: 'icone', title: nom, 'aria-label': nom + ' (plan ' + (i + 1) + ')', 'data-action': nom, disabled: !!inactif,
    onclick: (e) => { e.stopPropagation(); action(); },
  }, texte);
  const li = el('li', { class: i === etat.sel ? 'choisi' : '', draggable: 'true' },
    el('button', { class: 'plan', 'data-action': 'choisir', 'aria-current': i === etat.sel ? 'true' : 'false', onclick: () => choisir(i) },
      el('span', { class: 'numero' }, String(i + 1)),
      el('span', { class: 'resume' },
        el('b', {}, plan.texteHaut?.replace(/\n/g, ' ') || '(sans titre)'),
        el('small', {}, (plan.effet ? effets[plan.effet]?.nom : theme?.cameras[plan.camera]?.nom) ?? '')),
      el('span', { class: 'duree' }, secondes(plan.duree))),
    el('div', { class: 'outils' },
      bouton('↑', 'Monter', () => deplacer(i, i - 1), i === 0),
      bouton('↓', 'Descendre', () => deplacer(i, i + 1), i === etat.projet.plans.length - 1),
      bouton('⧉', 'Dupliquer', () => { choisirPlan(i); inserer(copie(etat.projet.plans[i])); }),
      bouton('✕', 'Supprimer', () => supprimer(i), etat.projet.plans.length === 1)));
  li.style.setProperty('--effet', couleurEffet(plan.effet));
  li.addEventListener('dragstart', (e) => { glisse = i; e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', String(i)); });
  li.addEventListener('dragover', (e) => { if (glisse !== null) { e.preventDefault(); li.classList.add('cible'); } });
  li.addEventListener('dragleave', () => li.classList.remove('cible'));
  li.addEventListener('drop', (e) => { e.preventDefault(); if (glisse !== null) deplacer(glisse, i); });
  li.addEventListener('dragend', () => { glisse = null; li.classList.remove('cible'); });
  return li;
}

function majListe() {
  const liste = $('plans');
  // Garde le focus clavier sur le même bouton après reconstruction.
  const actif = liste.contains(document.activeElement) ? document.activeElement.dataset.action : null;
  liste.replaceChildren(...etat.projet.plans.map(ligne));
  $('duree-totale').textContent = secondes(etat.projet.plans.reduce((s, p) => s + p.duree, 0));
  const choisie = liste.children[etat.sel];
  if (actif && choisie) {
    const cible = choisie.querySelector('[data-action="' + actif + '"]:not(:disabled)') ?? choisie.querySelector('.plan');
    cible.focus();
  }
  choisie?.scrollIntoView({ block: 'nearest' });
}

export function demarrerPlans() {
  $('ajouter-plan').addEventListener('click', () => {
    const modele = etat.projet.plans[etat.sel];
    inserer({ duree: 3, camera: modele.camera, texteHaut: 'Nouveau plan' });
  });
  const tout = () => { majThemes(); majListe(); };
  ecouter('projet', tout);
  ecouter('modif', tout);
  ecouter('selection', majListe);
}
