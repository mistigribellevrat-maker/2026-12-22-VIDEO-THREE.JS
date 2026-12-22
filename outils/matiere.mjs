// Aperçu d'une matière : capture de app/galerie.html?matiere=<id>&image=1.
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { DOSSIER_APP } from '../serveur/commun.mjs';
import { charger } from './catalogue.mjs';
import { avecNavigateur } from './navigateur.mjs';
import { dossierApercus } from './images.mjs';

export async function matiere(id, { regler = [] } = {}) {
  if (!id || !/^[A-Za-z0-9_-]+$/.test(id)) throw new Error('Donne l\'identifiant d\'une matière : matiere <id> (liste : « catalogue »).');
  const { matieres } = await charger();
  const connue = matieres[id];
  if (Object.keys(matieres).length && !connue) throw new Error('Matière inconnue : ' + id + ' (disponibles : ' + Object.keys(matieres).join(', ') + ').');
  const adresse = new URLSearchParams({ matiere: id, image: '1' });
  for (const paire of regler) {
    const [nom, texte] = paire.split('=');
    const valeur = Number(texte);
    if (!nom || texte === undefined || texte === '' || !Number.isFinite(valeur)) throw new Error('--regler attend nom=valeur avec un nombre, reçu « ' + paire + ' ».');
    if (['matiere', 'image'].includes(nom)) throw new Error('--regler : « ' + nom + ' » n\'est pas un réglage.');
    if (connue) {
      const r = (connue.parametres ?? []).find((x) => x.id === nom);
      if (!r) throw new Error('Réglage inconnu « ' + nom + ' » pour ' + id + ' (réglages : ' + ((connue.parametres ?? []).map((x) => x.id).join(', ') || 'aucun') + ').');
      if (valeur < r.min || valeur > r.max) throw new Error('Réglage « ' + nom + ' » = ' + valeur + ' hors bornes (' + r.min + ' à ' + r.max + ').');
    }
    adresse.set(nom, String(valeur));
  }
  if (!existsSync(join(DOSSIER_APP, 'galerie.html'))) throw new Error('La page app/galerie.html n\'existe pas encore : aperçu de matière impossible.');

  const dossier = await dossierApercus('matiere-' + id, 'matiere.');
  return avecNavigateur(async ({ page, carte, messages, ouvrir }) => {
    await ouvrir('/galerie.html?' + adresse);
    // La page peut signaler qu'elle a fini (window.__pret ou <body data-pret>) ; sinon on attend le calme.
    await page.waitForFunction(() => window.__pret === true || document.body.dataset.pret !== undefined, { timeout: 20000 })
      .catch(() => page.waitForNetworkIdle({ idleTime: 1500, timeout: 20000 }).catch(() => {}));
    const fichier = join(dossier, 'matiere.png');
    await page.screenshot({ path: fichier });
    const erreurs = [...new Set(messages.filter((m) => m.type === 'error').map((m) => m.texte))]
      .map((texte) => ({ ou: 'console de galerie.html', quoi: texte, corriger: 'corrige la matière « ' + id + ' » ou la galerie' }));
    return { erreurs, avertissements: [], fichiers: [fichier], infos: ['Matière ' + id + (regler.length ? ' (' + regler.join(', ') + ')' : '') + '. Rendu : ' + carte] };
  });
}
