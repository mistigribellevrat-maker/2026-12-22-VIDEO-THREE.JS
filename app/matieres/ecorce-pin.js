// Écorce de pin : texture photo (app/photos/SOURCES.md).
export default {
  id: 'ecorce-pin',
  nom: 'Écorce de pin',
  motCle: 'Photo bark',
  explication: "Une vraie écorce photographiée, avec tous ses creux.",
  etiquettes: ['arbre', 'tronc', 'forêt', 'jungle', 'nature', 'photo', 'marron'],
  roles: ['vegetation'],
  niveau: 10,
  echelle: 1.2,        // mètres couverts par la texture
  parametres: [
    { id: 'relief', nom: 'Relief', min: 0, max: 2, pas: 0.05, defaut: 1.4 },
  ],
  photo: 'ecorce-pin',
};
