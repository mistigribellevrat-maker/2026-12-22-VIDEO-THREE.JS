// Terre de sous-bois : texture photo (app/photos/SOURCES.md).
export default {
  id: 'sous-bois',
  nom: 'Terre de sous-bois',
  motCle: 'Photo ground',
  explication: "De la vraie terre de forêt, semée de petites feuilles.",
  etiquettes: ['sol', 'chemin', 'forêt', 'jungle', 'boue', 'nature', 'photo', 'marron'],
  roles: ['sol'],
  niveau: 20,
  echelle: 1.6,        // mètres couverts par la texture
  parametres: [
    { id: 'relief', nom: 'Relief', min: 0, max: 2, pas: 0.05, defaut: 1.2 },
  ],
  photo: 'sous-bois',
};
