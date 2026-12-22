// Personnages de ce décor montrés dans la bibliothèque (app/bibliotheque.html).
import { cloche, creerModelage } from './modelage.js';
import { creerDino } from './dino.js';
import { creerDoudou, creerEnfant } from './enfant.js';

const VITESSE = 6.2;

export const vitrine = [
  {
    id: 'tyrannosaure', nom: 'Tyrannosaure', detail: 'Environ 8 m de long et 4 m de haut. Peau d’écailles, mâchoire, paupières et queue mobiles.',
    centre: [0, 2.1, 0], recul: (angle) => 12.5 + 5 * Math.abs(Math.sin(angle)), angle: 0.6, instant: 0.52,
    actions: ['Court', 'Rugit', 'Attend', 'Baisse la tête'],
    construire(ctx) {
      const dino = creerDino(ctx, creerModelage(ctx), ctx.scene);
      ctx.habiller('creature:dino', 'ecailles', { taille: 0.3 });
      return (t, action) => {
        const court = action === 'Court', repos = { distance: 0, allure: 0, baisse: 0, gueule: 0.02, gentil: 0, tend: 0, x: 0, z: 0.6 };
        dino.poserA(t, {
          ...repos,
          ...(court && { distance: t * VITESSE, allure: 1, gueule: 0.12 + 0.12 * Math.sin(t * 7) }),
          ...(action === 'Rugit' && { gueule: 0.95 * cloche(t % 3.4, 0.4, 2.6, 0.35) }),
          ...(action === 'Attend' && { gentil: 1 }),
          ...(action === 'Baisse la tête' && { gentil: 1, baisse: cloche(t % 6, 0.4, 5.4, 1.3) }),
        });
      };
    },
  },
  {
    id: 'enfant', nom: 'Enfant', detail: 'Environ 1,40 m. Sweat et short tricotés, sac à dos, baskets. Bras, jambes, yeux, paupières, sourcils et bouche mobiles.',
    centre: [0, 0.98, 0], recul: () => 4.7, angle: 0.55, instant: 0.3,
    actions: ['Court', 'Saute', 'A peur', 'Sourit'],
    construire(ctx) {
      const enfant = creerEnfant(ctx, creerModelage(ctx), ctx.scene);
      ctx.habiller('tissu:laine', 'tricot');
      return (t, action) => {
        const repos = { distance: 0, allure: 0, x: 0, z: 0, peur: 0 };
        const k = (t % 1.5) / 0.64, vol = action === 'Saute' && k < 1 ? 1 : 0;
        enfant.poserA(t, {
          ...repos,
          ...(action === 'Court' && { distance: t * VITESSE, allure: 1, peur: 1 }),
          ...(vol && { saute: Math.min(1, Math.min(k, 1 - k) * 5), hauteur: 4 * k * (1 - k) * 0.55 }),
          ...(action === 'A peur' && { peur: 1, tremble: 1, leve: 0.5 }),
        });
      };
    },
  },
  {
    id: 'doudou', objet: true, nom: 'Doudou lapin', detail: 'Environ 80 cm avec les oreilles. Tricoté en rose. Il ne bouge pas tout seul.',
    centre: [0, 0.4, 0], recul: () => 1.75, angle: 0.4, instant: 0,
    actions: [],
    construire(ctx) {
      const doudou = creerDoudou(ctx, creerModelage(ctx), ctx.scene);
      doudou.position.y = 0.19;
      ctx.habiller('tissu:laine', 'tricot');
      return () => {};
    },
  },
];
