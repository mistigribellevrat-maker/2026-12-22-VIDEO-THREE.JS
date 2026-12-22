// Neige : ne tient que sur les faces tournées vers le haut, avec des paillettes.
export default {
  id: 'neige',
  nom: 'Neige',
  motCle: 'Procedural snow',
  explication: "Le code fait tomber la neige : elle ne tient que sur ce qui regarde le ciel.",
  etiquettes: ['neige', 'hiver', 'noël', 'montagne', 'froid', 'polaire', 'glacial', 'ski', 'blanc'],
  roles: ['toit', 'sol', 'roche', 'boiserie', 'vegetation', 'metal', 'carrosserie', 'mur'],
  cibles: ['toit', 'roche', 'sol', 'boiserie', 'vegetation'],
  niveau: 45,
  echelle: 2.4,        // mètres couverts par la texture
  relief: 0.09,      // mètres de creux au maximum
  parametres: [
    { id: 'quantite', nom: "Quantité", min: 0.1, max: 1, pas: 0.05, defaut: 0.85 },
    { id: 'paillettes', nom: "Paillettes", min: 0, max: 1, pas: 0.05, defaut: 0.5 },
    { id: 'relief', nom: "Bosses", min: 0, max: 2, pas: 0.1, defaut: 1 },
  ],
  // seuilDessus : niveau de vert de la neige (linéaire), pour que les murs restent nus
  couche: { dessus: 1, seuilDessus: 0.6, garderRelief: 0.25, variation: 0.08 },
  glsl: /* glsl */`
uniform float uQuantite;
uniform float uPaillettes;
void matiere(vec2 uv, out vec3 couleur, out float alpha, out float hauteur, out float rugosite) {
  vec2 tordu = uv + (vec2(bruitFin(uv, vec2(9.0)), bruitFin(uv + 0.43, vec2(9.0))) - 0.5) * 0.08;
  float congeres = bruitFin(tordu, vec2(4.0));
  float mottes = bruitFin(tordu, vec2(17.0));
  float grain = bruit(uv, vec2(320.0));
  float plaques = bruitFin(tordu + 0.2, vec2(6.0)) * 0.8 + mottes * 0.2;
  float seuil = mix(0.78, 0.05, uQuantite);
  alpha = smoothstep(-0.015, 0.03, plaques - seuil + (grain - 0.5) * 0.05);

  couleur = mix(vec3(0.66, 0.74, 0.90), vec3(0.87, 0.89, 0.93), smoothstep(0.3, 0.68, congeres * 0.6 + mottes * 0.4));
  couleur += (grain - 0.5) * 0.09;
  couleur = mix(vec3(0.58, 0.68, 0.88), couleur, smoothstep(0.0, 0.14, plaques - seuil));   // bords bleutés
  vec3 c = cellules(uv, vec2(150.0), 1.0);
  float eclat = step(0.93, c.y) * (1.0 - smoothstep(0.1, 0.24, c.z)) * uPaillettes;
  couleur += eclat * 0.25;

  hauteur = alpha * (0.1 + congeres * 0.55 + mottes * 0.38 + grain * 0.03);
  rugosite = 0.78 - eclat * 0.7;
  gLueur = eclat;
}
`,
};
