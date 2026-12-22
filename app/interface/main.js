// Point d'entrée de l'interface.
import { themes } from '../moteur/index.js';
import { api, surveillerServeur } from './api.js';
import { etat, ecouter, annuler, retablir, peutAnnuler, peutRetablir, enregistrer } from './etat.js';
import { $, message } from './dom.js';
import { demarrerVue, basculerLecture } from './vue.js';
import { demarrerPlans } from './plans.js';
import { demarrerInspecteur } from './inspecteur.js';
import { demarrerSon } from './son.js';
import { demarrerProjets, ouvrirProjet, nouveauProjet } from './projets.js';
import { demarrerExport } from './export.js';

demarrerVue();
demarrerPlans();
demarrerInspecteur();
demarrerSon();
demarrerProjets();
demarrerExport();

// ----- onglets -----
const onglets = [$('onglet-plan'), $('onglet-son')];
function ouvrirOnglet(choisi) {
  for (const o of onglets) {
    o.setAttribute('aria-selected', o === choisi);
    o.tabIndex = o === choisi ? 0 : -1;
    $(o.getAttribute('aria-controls')).hidden = o !== choisi;
  }
}
for (const o of onglets) o.addEventListener('click', () => ouvrirOnglet(o));
$('onglets').addEventListener('keydown', (e) => {
  if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
  const suivant = onglets[1 - onglets.indexOf(document.activeElement)];
  ouvrirOnglet(suivant);
  suivant.focus();
});
ouvrirOnglet(onglets[0]);

// ----- annuler / rétablir et clavier -----
const majHistorique = () => { $('annuler').disabled = !peutAnnuler(); $('retablir').disabled = !peutRetablir(); };
ecouter('modif', majHistorique);
ecouter('projet', majHistorique);
ecouter('projet', () => { $('regarder').href = './voir.html?projet=' + encodeURIComponent(etat.id); });
$('annuler').addEventListener('click', annuler);
$('retablir').addEventListener('click', retablir);

addEventListener('keydown', (e) => {
  if (!etat.projet || document.querySelector('dialog[open]')) return;
  const cible = e.target;
  if (cible === $('nom-projet')) return;
  if ((e.ctrlKey || e.metaKey) && !e.altKey) {
    const touche = e.key.toLowerCase();
    if (touche === 'z' && !e.shiftKey) { e.preventDefault(); annuler(); }
    else if (touche === 'y' || (touche === 'z' && e.shiftKey)) { e.preventDefault(); retablir(); }
    else if (touche === 's') { e.preventDefault(); enregistrer(); }
  } else if (e.code === 'Space' && !cible.closest('button, a, select, textarea, input:not([type=range])')) {
    e.preventDefault();
    basculerLecture();
  }
});

// ----- serveur -----
surveillerServeur(
  (texte) => { $('alerte').textContent = texte; $('alerte').hidden = false; },
  () => { $('alerte').hidden = true; message('Le serveur répond de nouveau.'); enregistrer(); },
);

async function demarrer() {
  try {
    const liste = await api.liste();
    const dernier = localStorage.getItem('atelier3d.dernier');
    const ordre = [...liste].sort((a, b) => (b.id === dernier) - (a.id === dernier));
    for (const p of ordre) {
      try { return await ouvrirProjet(p.id); }
      catch (e) {
        if (e.code === 0) throw e;
        message('La vidéo « ' + p.nom + ' » est illisible : ' + e.message, true);
      }
    }
    await nouveauProjet('Ma première vidéo', Object.keys(themes)[0]);
  } catch (e) {
    console.warn(e);
    $('alerte').textContent = e.message;
    $('alerte').hidden = false;
    $('attente').textContent = 'En attente du serveur…';
    setTimeout(demarrer, 3000);
  }
}
demarrer();
