// « Mes vidéos » : nouveau, ouvrir, renommer, dupliquer, supprimer.
import { themes } from '../moteur/index.js';
import { verifierProjet } from '../moteur/chronologie.js';
import { api } from './api.js';
import { etat, ecouter, ouvrir, enregistrer, abandonner, renommer } from './etat.js';
import { $, el, confirmer, message } from './dom.js';

const simplifier = (texte) => texte.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'video';
const nouvelId = (nom) => simplifier(nom) + '-' + Date.now().toString(36);

export async function ouvrirProjet(id) {
  if (etat.id && !(await enregistrer())) throw new Error('La vidéo ouverte n’est pas encore enregistrée.');
  const recu = await api.lire(id);
  verifierProjet(recu.projet);
  ouvrir(id, recu.nom, recu.projet);
}

export async function nouveauProjet(nom, idTheme = Object.keys(themes)[0]) {
  if (etat.id && !(await enregistrer())) throw new Error('La vidéo ouverte n’est pas encore enregistrée.');
  const projet = JSON.parse(JSON.stringify(themes[idTheme].projet));
  const id = nouvelId(nom);
  await api.ecrire(id, nom, projet);
  ouvrir(id, nom, projet);
}

async function dupliquer(id) {
  if (id === etat.id) await enregistrer();
  const source = await api.lire(id);
  const nom = (source.nom + ' (copie)').slice(0, 60);
  const copie = nouvelId(nom);
  const projet = JSON.parse(JSON.stringify(source.projet));
  const sons = ['voix', 'musique'].filter((type) => projet.audio?.[type]);
  for (const type of sons) projet.audio[type] = null;
  await api.ecrire(copie, nom, projet);
  // L'API ne copie pas les fichiers : on les renvoie dans la nouvelle vidéo.
  for (const type of sons) {
    const chemin = source.projet.audio[type];
    try {
      const blob = await api.lireSon(id, chemin);
      projet.audio[type] = (await api.envoyerSon(copie, type, chemin.split('/').pop(), blob)).chemin;
    } catch {
      message('Le son « ' + type + ' » n’a pas pu être copié.', true);
    }
  }
  if (sons.length) await api.ecrire(copie, nom, projet);
}

async function renommerProjet(id, nom) {
  if (id === etat.id) return renommer(nom);
  const source = await api.lire(id);
  await api.ecrire(id, nom, source.projet);
}

async function supprimer(id) {
  const courant = id === etat.id;
  if (courant) await abandonner();
  await api.supprimer(id);
  if (!courant) return;
  etat.id = null;
  const [suivant] = await api.liste();
  if (suivant) await ouvrirProjet(suivant.id);
  else await nouveauProjet('Nouvelle vidéo');
}

const dateLisible = (d) => {
  const date = new Date(d);
  return Number.isNaN(date.getTime()) ? '' : date.toLocaleString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
};

const boite = () => $('fenetre');

async function essayer(action) {
  try { await action(); } catch (e) { console.warn(e); message(e.message, true); }
}

function ligne(p) {
  const courant = p.id === etat.id;
  const titre = el('div', { class: 'titre-video' }, el('b', {}, courant ? etat.nom : p.nom),
    el('small', {}, [themes[p.theme]?.nom ?? p.theme, dateLisible(p.modifie), courant ? 'ouverte' : ''].filter(Boolean).join(' · ')));
  const li = el('li', { class: courant ? 'courante' : '' }, titre,
    el('div', { class: 'actions' },
      el('button', { onclick: () => essayer(async () => { if (!courant) await ouvrirProjet(p.id); boite().close(); }) }, 'Ouvrir'),
      el('button', { onclick: () => {
        const champ = el('input', { value: courant ? etat.nom : p.nom, maxlength: 60, 'aria-label': 'Nouveau nom' });
        const valider = el('form', { class: 'renommage', onsubmit: (e) => {
          e.preventDefault();
          const nom = champ.value.trim();
          if (nom) essayer(async () => { await renommerProjet(p.id, nom); await enregistrer(); await afficher(); });
        } }, champ, el('button', {}, 'OK'));
        titre.replaceWith(valider);
        champ.select();
      } }, 'Renommer'),
      el('button', { onclick: () => essayer(async () => { await dupliquer(p.id); await afficher(); }) }, 'Dupliquer'),
      el('button', { class: 'danger', onclick: () => essayer(async () => {
        const oui = await confirmer('Supprimer « ' + (courant ? etat.nom : p.nom) + ' » ?', 'La vidéo part dans la corbeille de l’atelier (dossier projets/_corbeille). Les MP4 déjà exportés restent.', 'Supprimer');
        if (!oui) return;
        await supprimer(p.id);
        await afficher();
      }) }, 'Supprimer')));
  return li;
}

async function afficher() {
  await enregistrer();
  const liste = await api.liste();
  const champTheme = el('select', { id: 'nouveau-theme', 'aria-label': 'Décor de la nouvelle vidéo' },
    ...Object.values(themes).map((t) => el('option', { value: t.id }, t.nom)));
  boite().replaceChildren(
    el('div', { class: 'entete' }, el('h2', {}, 'Mes vidéos'), el('button', { class: 'icone', 'aria-label': 'Fermer', onclick: () => boite().close() }, '✕')),
    el('div', { class: 'nouveau' },
      el('label', { for: 'nouveau-theme' }, 'Décor'), champTheme,
      el('button', { class: 'principal', id: 'nouveau', onclick: () => essayer(async () => { await nouveauProjet('Nouvelle vidéo', champTheme.value); boite().close(); }) }, '+ Nouvelle vidéo')),
    el('ul', { class: 'videos' }, ...liste.map(ligne)));
  boite().oncancel = boite().onclose = null;
  if (!boite().open) boite().showModal();
}

export function demarrerProjets() {
  $('mes-projets').addEventListener('click', () => essayer(afficher));
  const champ = $('nom-projet');
  champ.addEventListener('change', () => { renommer(champ.value); champ.value = etat.nom; });
  champ.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') champ.value = etat.nom;
    if (e.key === 'Enter' || e.key === 'Escape') champ.blur();
  });
  const majNom = () => { champ.value = etat.nom; document.title = etat.nom + ' — Atelier 3D'; };
  ecouter('projet', majNom);
  ecouter('nom', majNom);
}
