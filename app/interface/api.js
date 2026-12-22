// Tous les échanges avec le serveur local (FORMATS.md §9).
export class ErreurApi extends Error {
  constructor(texte, code) { super(texte); this.code = code; }
}

let surPanne = () => {}, surRetour = () => {}, enPanne = false;
export function surveillerServeur(panne, retour) { surPanne = panne; surRetour = retour; }

const ARRET = 'Le serveur de l’atelier ne répond plus. Relance « lancer.bat » et garde sa fenêtre ouverte.';

async function envoyer(url, options) {
  let reponse;
  try {
    reponse = await fetch(url, options);
  } catch {
    if (!enPanne) { enPanne = true; surPanne(ARRET); }
    throw new ErreurApi(ARRET, 0);
  }
  if (enPanne) { enPanne = false; surRetour(); }
  if (!reponse.ok) {
    let texte = 'Le serveur a refusé la demande (code ' + reponse.status + ').';
    try { texte = (await reponse.json()).erreur || texte; } catch { /* réponse sans JSON */ }
    throw new ErreurApi(texte, reponse.status);
  }
  return reponse;
}

const json = async (url, options) => (await envoyer(url, options)).json();
const corpsJson = (methode, valeur, options = {}) => ({ method: methode, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(valeur), ...options });
const projetUrl = (id) => './api/projets/' + encodeURIComponent(id);

export const urlAudio = (id, chemin) => projetUrl(id) + '/audio/' + encodeURIComponent(chemin.split('/').pop());

export const api = {
  etat: () => json('./api/etat'),
  liste: () => json('./api/projets'),
  lire: (id) => json(projetUrl(id)),
  ecrire: (id, nom, projet, options) => json(projetUrl(id), corpsJson('PUT', { nom, projet }, options)),
  supprimer: (id) => json(projetUrl(id), { method: 'DELETE' }),
  envoyerSon: (id, type, nom, octets) => json(projetUrl(id) + '/audio?type=' + type + '&nom=' + encodeURIComponent(nom),
    { method: 'POST', headers: { 'Content-Type': 'application/octet-stream' }, body: octets }),
  lireSon: async (id, chemin) => (await envoyer(urlAudio(id, chemin))).blob(),
  lancerExport: (id, qualite = 'auto') => json(projetUrl(id) + '/export?qualite=' + qualite, { method: 'POST' }),
  suivreExport: (tache) => json('./api/export/' + encodeURIComponent(tache)),
  annulerExport: (tache) => json('./api/export/' + encodeURIComponent(tache), { method: 'DELETE' }),
  ouvrirVideos: () => json('./api/ouvrir-videos', { method: 'POST' }),
};
