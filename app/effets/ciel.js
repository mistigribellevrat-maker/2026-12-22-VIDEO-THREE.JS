// Ciel : d'un aplat de couleur à un ciel riche (dégradé, nuages, astre, et la nuit des étoiles).
export default {
  id: 'ciel',
  nom: 'Ciel vivant',
  motCle: 'Procedural sky',
  explication: 'Chaque point du ciel est calculé : dégradé, nuages qui avancent, étoiles qui scintillent.',
  parametres: [
    { id: 'nuages', nom: 'Nuages', min: 0, max: 1, pas: 0.05, defaut: 0.55 },
    { id: 'etoiles', nom: 'Étoiles (la nuit)', min: 0, max: 1, pas: 0.05, defaut: 0.6 },
    { id: 'couleurs', nom: "Couleurs à l'horizon", min: 0, max: 1, pas: 0.05, defaut: 0.5 },
    { id: 'vitesse', nom: 'Vitesse des nuages', min: 0, max: 1, pas: 0.05, defaut: 0.4 },
  ],
  roles: ['ciel'],
  niveau: 70,
  balayage: true,

  installer(ctx) { return { ciel: ctx.ciel }; },
  mettreAJour({ ciel }, { dosage, parametres }) { ciel?.regler({ richesse: dosage, ...parametres }); },
  liberer({ ciel }) { ciel?.regler(); },
};
