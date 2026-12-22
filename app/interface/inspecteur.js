// Onglet « Ce plan » : durée, caméra, effet, textes et curseurs de l'effet.
import { themes, effets } from '../moteur/index.js';
import { reglages, transition } from '../moteur/chronologie.js';
import { etat, ecouter, modifier } from './etat.js';
import { $, el } from './dom.js';
import { aller, debutPlan, montrerPlan, couleurEffet, temps, pause, comparer } from './vue.js';

let cleStructure = '', champs = null;

const plan = () => etat.projet.plans[etat.sel];
const nombre = (v) => String(Math.round(v * 100) / 100).replace('.', ',');

function changerDuree(valeur) {
  if (!Number.isFinite(valeur)) return sync();
  const d = Math.round(Math.max(0.5, Math.min(60, valeur)) * 10) / 10;
  modifier(() => { plan().duree = d; }, { cle: 'duree' + etat.sel });
  sync(true);
}

function changerEffet(id) {
  modifier((p) => {
    const courant = plan();
    delete courant.effet;
    delete courant.parametres;
    if (!id) return;
    // Reprend les réglages déjà choisis pour cet effet ailleurs dans la vidéo.
    const dejaRegle = p.plans.some((x) => x.effet === id && x.parametres && Object.keys(x.parametres).length);
    const valeurs = reglages(p, effets[id]);
    courant.effet = id;
    if (dejaRegle) courant.parametres = valeurs;
  });
  montrerPlan(etat.sel);
}

// Amène l'aperçu à un moment où le réglage se voit.
function rendreVisible() {
  comparer(false);
  pause();
  const debut = debutPlan(etat.sel), d = plan().duree;
  const voulu = debut + Math.min(transition(d).fin + 0.15, d * 0.95);
  if (temps() < voulu || temps() >= debut + d) aller(voulu);
}

// Les réglages valent pour toute la vidéo : on les écrit dans tous les plans qui citent l'effet.
function regler(id, parametre, valeur, delai) {
  modifier((p) => {
    for (const x of p.plans) if (x.effet === id) x.parametres = { ...x.parametres, [parametre]: valeur };
  }, { cle: 'reglage-' + id + '-' + parametre, delai });
}

function parDefaut(id) {
  modifier((p) => { for (const x of p.plans) if (x.effet === id) delete x.parametres; });
  rendreVisible();
  sync(true);
}

function champTexte(nom, titre, conseil, maxi) {
  const compte = el('span', { class: 'compte' });
  const zone = el('textarea', { id: 'champ-' + nom, rows: 2, maxlength: 120, placeholder: conseil });
  zone.addEventListener('input', () => {
    modifier(() => {
      if (zone.value) plan()[nom] = zone.value; else delete plan()[nom];
    }, { cle: nom + etat.sel, delai: 200 });
    majCompte();
  });
  zone.addEventListener('focus', () => montrerPlanSiAilleurs());
  const majCompte = () => {
    compte.textContent = zone.value.length + ' / ' + maxi;
    compte.classList.toggle('long', zone.value.length > maxi);
  };
  return { zone, majCompte, bloc: el('div', { class: 'champ' }, el('div', { class: 'titre-champ' }, el('label', { for: zone.id }, titre), compte), zone) };
}

function montrerPlanSiAilleurs() {
  const debut = debutPlan(etat.sel);
  if (temps() < debut || temps() >= debut + plan().duree) montrerPlan(etat.sel);
}

function construire() {
  const theme = themes[etat.projet.theme];
  const p = plan();
  const effet = effets[p.effet];
  champs = {};

  champs.duree = el('input', { id: 'champ-duree', type: 'number', min: 0.5, max: 60, step: 0.5, inputmode: 'decimal' });
  champs.duree.addEventListener('change', () => changerDuree(champs.duree.valueAsNumber));

  champs.camera = el('select', { id: 'champ-camera' }, ...Object.entries(theme.cameras).map(([id, c]) => el('option', { value: id }, c.nom)));
  champs.camera.addEventListener('change', () => { modifier(() => { plan().camera = champs.camera.value; }); montrerPlan(etat.sel); });

  champs.effet = el('select', { id: 'champ-effet' }, el('option', { value: '' }, 'Aucun nouvel effet'),
    ...theme.effets.filter((id) => effets[id]).map((id) => el('option', { value: id }, effets[id].nom)));
  champs.effet.addEventListener('change', () => changerEffet(champs.effet.value));

  champs.haut = champTexte('texteHaut', 'Texte du haut', 'Le titre', 22);
  champs.bas = champTexte('texteBas', 'Texte du bas', 'La petite phrase', 40);

  const blocs = [
    el('h2', { class: 'ruban' }, 'Plan ' + (etat.sel + 1) + ' sur ' + etat.projet.plans.length),
    el('div', { class: 'champ duree-champ' }, el('label', { for: 'champ-duree' }, 'Durée (s)'),
      el('button', { class: 'icone', 'aria-label': 'Raccourcir de 0,5 seconde', onclick: () => changerDuree(plan().duree - 0.5) }, '−'),
      champs.duree,
      el('button', { class: 'icone', 'aria-label': 'Allonger de 0,5 seconde', onclick: () => changerDuree(plan().duree + 0.5) }, '+')),
    el('div', { class: 'deux' },
      el('div', { class: 'champ' }, el('label', { for: 'champ-camera' }, 'Caméra'), champs.camera),
      el('div', { class: 'champ' }, el('label', { for: 'champ-effet' }, 'Effet qui arrive'), champs.effet)),
    champs.haut.bloc,
    champs.bas.bloc,
  ];

  champs.curseurs = [];
  if (effet) {
    const premier = etat.projet.plans.findIndex((x) => x.effet === effet.id);
    const carte = el('section', { class: 'effet' },
      el('h3', {}, effet.nom, ' ', el('span', { class: 'motcle', lang: 'en', title: 'Le terme technique, en anglais' }, effet.motCle)),
      el('p', {}, effet.explication),
      el('p', { class: 'portee' }, 'Ces réglages valent pour toute la vidéo.'
        + (premier < etat.sel ? ' L’effet arrive au plan ' + (premier + 1) + ' : ici, il est déjà en place.' : '')));
    for (const param of effet.parametres) {
      const id = 'reglage-' + param.id;
      const curseur = el('input', { id, type: 'range', min: param.min, max: param.max, step: param.pas });
      const sortie = el('output', { for: id });
      const appliquerValeur = (delai) => {
        sortie.textContent = nombre(Number(curseur.value));
        regler(effet.id, param.id, Number(curseur.value), delai);
      };
      // Pendant le glissement on attend une pause : recalculer les textures à chaque pixel serait trop lourd.
      curseur.addEventListener('input', () => appliquerValeur(350));
      curseur.addEventListener('change', () => { appliquerValeur(0); rendreVisible(); });
      champs.curseurs.push({ param, curseur, sortie });
      carte.append(el('div', { class: 'reglage' }, el('label', { for: id }, param.nom), sortie, curseur));
    }
    champs.defaut = el('button', { onclick: () => parDefaut(effet.id) }, 'Revenir aux valeurs de départ');
    carte.append(champs.defaut);
    carte.style.setProperty('--effet', couleurEffet(effet.id));
    blocs.push(carte);
  } else {
    blocs.push(el('p', { class: 'aide' }, 'Choisis un effet pour transformer le décor pendant ce plan. Les effets des plans précédents restent en place.'));
  }
  $('volet-plan').replaceChildren(...blocs);
}

// Recopie les valeurs du projet dans les champs, sans toucher à celui en cours de saisie.
function sync(forcer = false) {
  const p = plan();
  const poser = (champ, valeur) => { if (forcer || document.activeElement !== champ) champ.value = valeur; };
  poser(champs.duree, p.duree);
  champs.camera.value = p.camera;
  champs.effet.value = p.effet ?? '';
  for (const [c, nom] of [[champs.haut, 'texteHaut'], [champs.bas, 'texteBas']]) {
    if (c.zone.value !== (p[nom] ?? '')) c.zone.value = p[nom] ?? '';
    c.majCompte();
  }
  if (p.effet && effets[p.effet]) {
    const valeurs = reglages(etat.projet, effets[p.effet]);
    for (const { param, curseur, sortie } of champs.curseurs) {
      curseur.value = valeurs[param.id];
      sortie.textContent = nombre(valeurs[param.id]);
    }
    champs.defaut.disabled = effets[p.effet].parametres.every((x) => valeurs[x.id] === x.defaut);
  }
}

function rendre(neuf = false) {
  if (!themes[etat.projet.theme]) return;
  const premier = etat.projet.plans.findIndex((x) => x.effet === plan().effet);
  const cle = [etat.id, etat.projet.theme, etat.sel, etat.projet.plans.length, plan().effet, premier].join('|');
  if (neuf || cle !== cleStructure) {
    const actif = $('volet-plan').contains(document.activeElement) ? document.activeElement.id : null;
    cleStructure = cle;
    construire();
    sync(true);
    if (actif) $(actif)?.focus();
  } else sync();
}

export function demarrerInspecteur() {
  ecouter('projet', () => rendre(true));
  ecouter('modif', () => rendre());
  ecouter('selection', () => rendre());
}
