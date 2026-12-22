// Export MP4 : vérification du PC, progression, annulation.
import { api } from './api.js';
import { etat, enregistrer } from './etat.js';
import { $, el, secondes, message } from './dom.js';
import { suspendre } from './vue.js';
import { depassementVoix, ajusterDurees } from './son.js';

let enCours = false;

const boite = () => $('fenetre');

function montrer(titre, ...contenu) {
  boite().replaceChildren(el('h2', {}, titre), ...contenu);
  // Échap ne ferme pas la fenêtre pendant le rendu.
  boite().oncancel = (e) => { if (enCours) e.preventDefault(); };
  // Le navigateur ferme quand même au deuxième Échap : on rouvre.
  boite().onclose = () => { if (enCours && !boite().open) boite().showModal(); };
  if (!boite().open) boite().showModal();
}
const fermer = () => el('button', { onclick: () => boite().close() }, 'Fermer');
const actions = (...b) => el('div', { class: 'actions' }, ...b);

function echec(texte) {
  montrer('L’export n’a pas abouti', el('p', { class: 'erreur' }, texte),
    actions(fermer(), el('button', { class: 'principal', onclick: verifier }, 'Réessayer')));
}

async function verifier() {
  montrer('Exporter la vidéo', el('p', {}, 'Vérification de l’ordinateur…'));
  try {
    const { pret, manquant = [] } = await api.etat();
    if (!pret) {
      return montrer('Il manque quelque chose pour exporter',
        el('ul', { class: 'manque' }, ...manquant.map((m) => el('li', {}, el('b', {}, m.quoi), el('span', {}, m.commentFaire)))),
        actions(fermer(), el('button', { class: 'principal', onclick: verifier }, 'Vérifier à nouveau')));
    }
    const trop = depassementVoix();
    if (trop > 0.05) {
      return montrer('Ta voix dépasse la vidéo',
        el('p', {}, 'Les ' + secondes(trop) + ' de la fin seraient coupées.'),
        actions(fermer(), el('button', { onclick: lancer }, 'Exporter quand même'),
          el('button', { class: 'principal', onclick: () => { ajusterDurees(); lancer(); } }, 'Ajuster les plans et exporter')));
    }
    await lancer();
  } catch (e) {
    echec(e.message);
  }
}

async function lancer() {
  montrer('Exporter la vidéo', el('p', {}, 'Préparation…'));
  try {
    if (!(await enregistrer())) return echec('La vidéo n’a pas pu être enregistrée : l’export utiliserait une ancienne version.');
    const { tache } = await api.lancerExport(etat.id);
    await suivre(tache);
  } catch (e) {
    echec(e.code === 409 ? 'Un export est déjà en train de tourner. Attends qu’il se termine.' : e.message);
  }
}

async function suivre(tache) {
  enCours = true;
  suspendre(true);
  const barre = el('progress', { max: 1, value: 0, 'aria-label': 'Avancement de l’export' });
  const pourcent = el('b', { class: 'pourcent' }, '0 %');
  const detail = el('p', {}, 'Démarrage du rendu…');
  const stop = el('button', { id: 'annuler-export', onclick: async () => {
    stop.disabled = true;
    stop.textContent = 'Annulation…';
    try { await api.annulerExport(tache); } catch (e) { message(e.message, true); stop.disabled = false; stop.textContent = 'Annuler l’export'; }
  } }, 'Annuler l’export');
  montrer('Fabrication de ta vidéo…', pourcent, barre, detail,
    el('p', { class: 'aide' }, 'Cela peut prendre plusieurs minutes. Laisse l’ordinateur allumé et ne ferme pas la fenêtre noire.'),
    actions(stop));

  let ratés = 0, suite;
  while (!suite) {
    let r;
    try {
      r = await api.suivreExport(tache);
      ratés = 0;
    } catch (e) {
      // Une coupure brève ne doit pas faire perdre le suivi.
      if (e.code === 404 || ++ratés >= 5) { suite = { etat: 'perdu', message: e.message }; break; }
      detail.textContent = e.message;
      await new Promise((ok) => setTimeout(ok, 1500));
      continue;
    }
    barre.value = r.progression ?? 0;
    pourcent.textContent = Math.round((r.progression ?? 0) * 100) + ' %';
    if (r.message) detail.textContent = r.message;
    if (r.etat !== 'encours') suite = r;
    else await new Promise((ok) => setTimeout(ok, 700));
  }

  enCours = false;
  suspendre(false);
  if (!boite().open) boite().showModal();
  if (suite.etat === 'fini') {
    montrer('Ta vidéo est prête 🎬',
      el('p', {}, 'Fichier : ', el('b', { class: 'fichier' }, String(suite.fichier ?? '').split(/[\\/]/).pop())),
      actions(fermer(), el('button', { class: 'principal', id: 'ouvrir-dossier', onclick: () => api.ouvrirVideos().catch((e) => message(e.message, true)) }, 'Ouvrir le dossier')));
  } else if (suite.etat === 'annule') {
    montrer('Export annulé', el('p', {}, 'Rien n’a été créé. Tu peux relancer quand tu veux.'), actions(fermer()));
  } else {
    echec(suite.message || 'Le rendu s’est arrêté sans explication.');
  }
}

export function demarrerExport() {
  $('exporter').addEventListener('click', verifier);
  // Onglet fermé ou page rechargée pendant un export : le serveur continue, on reprend le suivi.
  fetch('./api/export')
    .then((r) => (r.ok ? r.json() : null))
    .then((r) => (r?.etat === 'encours' && !enCours ? suivre(r.tache) : null))
    .catch(() => {});   // serveur arrêté : la page le signale déjà
}
