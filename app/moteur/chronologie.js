// Fonctions pures : tout ce qui dépend du temps se déduit de (projet, t).
export const borner = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const adoucir = (v) => v * v * (3 - 2 * v);

export const dureeTotale = (projet) => projet.plans.reduce((s, p) => s + p.duree, 0);

export function situer(projet, t) {
  const total = dureeTotale(projet);
  const temps = borner(t, 0, total);
  let debut = 0, index = 0;
  while (index < projet.plans.length - 1 && temps >= debut + projet.plans[index].duree) {
    debut += projet.plans[index].duree;
    index++;
  }
  return { index, plan: projet.plans[index], local: temps - debut, debut, temps };
}

// Instants (dans le plan) où commence et finit la transformation avant → après.
export function transition(duree) {
  const debut = Math.min(0.9, duree * 0.22);
  return { debut, fin: debut + Math.min(2, duree * 0.45) };
}

// Les effets s'accumulent : 0 avant leur premier plan, montée pendant celui-ci, 1 ensuite.
export function dosage(projet, idEffet, situation) {
  const premier = projet.plans.findIndex((p) => p.effet === idEffet);
  if (premier < 0 || situation.index < premier) return 0;
  if (situation.index > premier) return 1;
  const { debut, fin } = transition(situation.plan.duree);
  return adoucir(borner((situation.local - debut) / (fin - debut)));
}

// Réglages d'un effet pour tout le projet : valeurs par défaut, puis celles des plans qui le citent.
export function reglages(projet, effet) {
  const valeurs = Object.fromEntries(effet.parametres.map((p) => [p.id, p.defaut]));
  for (const plan of projet.plans) {
    if (plan.effet !== effet.id) continue;
    for (const p of effet.parametres) {
      const v = plan.parametres?.[p.id];
      if (Number.isFinite(v)) valeurs[p.id] = borner(v, p.min, p.max);
    }
  }
  return valeurs;
}

export function verifierProjet(projet) {
  if (projet?.version !== 1) throw new Error('Projet : version 1 attendue.');
  if (!Array.isArray(projet.plans) || !projet.plans.length) throw new Error('Projet : la liste des plans est vide.');
  projet.plans.forEach((p, i) => {
    if (!(p.duree > 0)) throw new Error('Projet : durée invalide au plan ' + (i + 1) + '.');
  });
  return projet;
}
