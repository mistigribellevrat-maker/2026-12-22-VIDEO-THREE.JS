// Bois procédural : planches sur les murs, bois massif ailleurs, écorce sur les arbres (app/matieres/).
export default {
  id: 'bois',
  nom: 'Bois procédural',
  motCle: 'Procedural wood',
  explication: "Le code dessine lui-même les planches et les veines du bois, sans aucune photo.",
  parametres: [
    { id: 'largeur', nom: 'Largeur des planches (cm)', min: 12, max: 36, pas: 2, defaut: 22 },
    { id: 'veines', nom: 'Force des veines', min: 0, max: 1, pas: 0.05, defaut: 0.8 },
    { id: 'teinte', nom: 'Bois clair → bois sombre', min: 0, max: 1, pas: 0.05, defaut: 0.2 },
    { id: 'relief', nom: 'Relief', min: 0, max: 2, pas: 0.1, defaut: 1 },
  ],
  roles: ['mur', 'toit', 'boiserie', 'vegetation'],
  niveau: 10,
  balayage: true,

  installer(ctx, p) {
    const grain = { veines: p.veines, teinte: p.teinte };
    const planches = ctx.cuireMatiere('planches', { ...grain, largeur: p.largeur });
    const ecorce = ctx.cuireMatiere('ecorce', grain);
    const massif = ctx.cuireMatiere('bois-massif', grain);
    const couche = (role, textures, teinte) => ctx.ajouterCouche(role, { textures, niveau: 10, teinte, relief: p.relief });
    return {
      textures: [planches, massif, ecorce],
      couches: [
        couche('mur', planches, '#ffffff'),
        couche('toit', massif, '#7d7a86'),
        couche('boiserie', massif, '#dcc2ad'),
        couche('vegetation', ecorce, '#ffffff'),
      ],
    };
  },
  mettreAJour(etat, { dosage }) { for (const c of etat.couches) c.dosage = dosage; },
  liberer(etat) {
    etat.couches.forEach((c) => c.retirer());
    etat.textures.forEach((t) => t.liberer());
  },
};
