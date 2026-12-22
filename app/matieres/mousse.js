// Mousse : des plaques qui poussent sur le dessus des rochers et des toits.
export default {
  id: 'mousse',
  nom: 'Mousse',
  motCle: 'Procedural moss',
  explication: "Le code fait pousser des plaques de mousse là où la pluie tomberait : sur le dessus.",
  etiquettes: ['mousse', 'nature', 'ruine', 'forêt', 'humide', 'abandonné', 'temple', 'vert'],
  roles: ['toit', 'roche', 'sol', 'boiserie', 'vegetation'],
  cibles: ['toit', 'roche'],
  niveau: 30,
  echelle: 1.5,        // mètres couverts par la texture
  relief: 0.03,      // mètres de creux au maximum
  parametres: [
    { id: 'quantite', nom: "Quantité", min: 0.1, max: 1, pas: 0.05, defaut: 0.55 },
    { id: 'teinte', nom: "Vert foncé → jaune", min: 0, max: 1, pas: 0.05, defaut: 0.25 },
    { id: 'epaisseur', nom: "Épaisseur", min: 0, max: 2, pas: 0.1, defaut: 1 },
  ],
  couche: { garderRelief: 0.5, dessus: 1 },   // dessus : seulement sur les faces tournées vers le haut
  parametreRelief: 'epaisseur',
  glsl: /* glsl */`
uniform float uQuantite;
uniform float uTeinte;
void matiere(vec2 uv, out vec3 couleur, out float alpha, out float hauteur, out float rugosite) {
  vec2 tordu = uv + (vec2(bruit(uv, vec2(28.0)), bruit(uv + 0.51, vec2(28.0))) - 0.5) * 0.04;
  float plaque = bruitFin(tordu, vec2(5.0)) * 0.8 + bruitFin(tordu, vec2(22.0)) * 0.2;
  float seuil = mix(0.68, 0.30, uQuantite);
  float bord = plaque - seuil;
  float brins = bruit(uv, vec2(110.0));
  float boules = 1.0 - craquelure(tordu, vec2(34.0)) * 0.9;
  alpha = smoothstep(-0.02, 0.04, bord + (brins - 0.5) * 0.09);

  vec3 sombre = mix(vec3(0.07, 0.17, 0.06), vec3(0.24, 0.24, 0.04), uTeinte);
  vec3 clair = mix(vec3(0.30, 0.52, 0.16), vec3(0.72, 0.68, 0.14), uTeinte);
  float coeur = smoothstep(0.0, 0.16, bord);
  couleur = mix(sombre, clair, clamp(coeur * 0.45 + brins * 0.45 + bruit(uv, vec2(17.0)) * 0.35 - boules * 0.15, 0.0, 1.0));
  hauteur = alpha * (0.25 + 0.35 * coeur + 0.2 * brins + 0.2 * (1.0 - boules));
  rugosite = 0.96;
}
`,
};
