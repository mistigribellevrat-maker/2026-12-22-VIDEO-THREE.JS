// Écorce à sillons (effet « bois », sur les troncs et les branches).
export default {
  id: 'ecorce',
  nom: 'Écorce',
  motCle: 'Procedural bark',
  explication: "Le code creuse des sillons dans l'écorce des arbres.",
  etiquettes: ['arbre', 'tronc', 'forêt', 'nature', 'automne', 'hanté', 'marron'],
  roles: ['vegetation', 'boiserie'],
  cibles: ['vegetation'],
  niveau: 10,
  echelle: 0.9,        // mètres couverts par la texture
  relief: 0.02,      // mètres de creux au maximum
  parametres: [
    { id: 'veines', nom: "Profondeur des sillons", min: 0, max: 1, pas: 0.05, defaut: 0.8 },
    { id: 'teinte', nom: "Claire → sombre", min: 0, max: 1, pas: 0.05, defaut: 0.2 },
  ],
  effet: 'bois',
  finesse: 0.5,           // texture deux fois plus petite : suffisant sur un tronc
  glsl: /* glsl */`
uniform float uVeines;
uniform float uTeinte;
void matiere(vec2 uv, out vec3 couleur, out float alpha, out float hauteur, out float rugosite) {
  float torsion = bruit(uv, vec2(5.0, 3.0)) * 1.6;
  float sillon = abs(fract(uv.x * 9.0 + torsion) - 0.5) * 2.0;
  float grain = bruitFin(uv, vec2(24.0, 8.0));
  float crete = smoothstep(0.08, 0.75, sillon + (grain - 0.5) * 0.7);
  vec3 clair = mix(vec3(0.46, 0.36, 0.28), vec3(0.34, 0.28, 0.25), uTeinte);
  couleur = mix(clair * 0.35, clair, mix(1.0, crete, uVeines)) * (0.8 + grain * 0.4);
  alpha = 1.0;
  hauteur = crete * 0.8 + grain * 0.2;
  rugosite = 0.9;
}
`,
};
