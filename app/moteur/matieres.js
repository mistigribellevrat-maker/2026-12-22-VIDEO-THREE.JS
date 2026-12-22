// Matières (app/matieres/) : cuisson, pose sur les surfaces d'un rôle, et effet automatique.
// Format d'une matière et exemples : FORMATS.md §6.
import { borner } from './chronologie.js';
import { chargerPhotos, photo } from './photos.js';
import { matieres } from '../matieres/index.js';

export { matieres };

/** Textures photo des matières, plus celles que les décors déclarent. */
export const preparerPhotos = (autres = []) => chargerPhotos([...Object.values(matieres).map((m) => m.photo).filter(Boolean), ...autres]);

export function trouverMatiere(id) {
  const m = matieres[id];
  if (!m) throw new Error('Matière inconnue : ' + id + '. Matières : ' + Object.keys(matieres).join(', ') + '.');
  return m;
}

// Valeurs par défaut, complétées et bornées. Un réglage inconnu est une erreur (faute de frappe).
export function reglagesMatiere(matiere, donnes = {}) {
  const valeurs = Object.fromEntries(matiere.parametres.map((p) => [p.id, p.defaut]));
  for (const [id, v] of Object.entries(donnes)) {
    const p = matiere.parametres.find((x) => x.id === id);
    if (!p || !Number.isFinite(v)) throw new Error('Matière ' + matiere.id + ' : réglage inconnu ou non numérique « ' + id + ' ». Réglages : ' + matiere.parametres.map((x) => x.id).join(', ') + '.');
    valeurs[id] = borner(v, p.min, p.max);
  }
  return valeurs;
}

// Par défaut, le réglage « usure » devient l'uniforme « uUsure ». matiere.uniformes(valeurs, THREE) remplace cette règle.
function uniformes(matiere, valeurs, THREE) {
  if (matiere.uniformes) {
    return Object.fromEntries(Object.entries(matiere.uniformes(valeurs, THREE)).map(([k, value]) => [k, { value }]));
  }
  return Object.fromEntries(Object.entries(valeurs).map(([k, value]) => ['u' + k[0].toUpperCase() + k.slice(1), { value }]));
}

// ctx : { THREE, qualite, cuire }. Renvoie { couleur, relief, echelle, liberer() }.
export function cuireDeMatiere(ctx, id, reglages, { taille } = {}) {
  const m = trouverMatiere(id);
  const valeurs = reglagesMatiere(m, reglages);
  if (m.photo) return photo(m.photo, ctx.qualite, m.echelle);
  return ctx.cuire({
    glsl: m.glsl, uniforms: uniformes(m, valeurs, ctx.THREE), echelle: m.echelle, relief: m.relief,
    taille: taille ?? (m.finesse ? ctx.qualite.texture * m.finesse : undefined),
  });
}

// Cuit la matière et la pose sur une ou plusieurs cibles ('mur' ou 'mur:etiquette').
// ctx : { THREE, qualite, cuire, ajouterCouche }. Renvoie { dosage (écriture), retirer() }.
export function poserMatiere(ctx, id, { cible, reglages, niveau, teinte, relief, garderRelief, impregnation, dessus, dosage = 0 } = {}) {
  const m = trouverMatiere(id);
  const valeurs = reglagesMatiere(m, reglages);
  const textures = cuireDeMatiere(ctx, id, valeurs);
  const cibles = [cible ?? m.cibles ?? m.roles].flat();
  const c = m.couche ?? {};
  const couches = cibles.map((ou) => ctx.ajouterCouche(ou, {
    textures, cle: id,
    niveau: niveau ?? m.niveau,
    teinte: teinte ?? c.teinte,
    relief: relief ?? valeurs[m.parametreRelief ?? 'relief'] ?? 1,
    garderRelief: garderRelief ?? c.garderRelief,
    impregnation: impregnation ?? c.impregnation,
    dessus: dessus ?? c.dessus,
    seuilDessus: c.seuilDessus,
    variation: c.variation,
    anime: typeof m.anime === 'function' ? m.anime(valeurs) : m.anime,
  }));
  const pose = {
    set dosage(v) { for (const x of couches) x.dosage = v; },
    get dosage() { return couches[0]?.dosage ?? 0; },
    retirer() { couches.forEach((x) => x.retirer()); textures.liberer(); },
  };
  pose.dosage = dosage;
  return pose;
}

// Chaque matière devient un effet (même id), sauf celles qu'un effet écrit à la main montre déjà (champ « effet »).
// Le thème peut choisir les surfaces visées : theme.cibles = { brique: ['mur:facade'] }.
export function effetDeMatiere(m) {
  return {
    id: m.id, nom: m.nom, motCle: m.motCle, explication: m.explication,
    parametres: m.parametres,
    roles: [m.cibles ?? m.roles].flat(),
    niveau: m.niveau,
    balayage: true,
    matiere: true,
    installer(ctx, valeurs) { return ctx.matiere(m.id, { cible: ctx.theme.cibles?.[m.id], reglages: valeurs }); },
    mettreAJour(pose, { dosage }) { pose.dosage = dosage; },
    liberer(pose) { pose.retirer(); },
  };
}
