// Pavés bombés et irréguliers, joints de terre où pousse un peu de mousse.
export default {
  id: 'paves',
  nom: 'Pavés',
  motCle: 'Voronoi cobblestone',
  explication: "Le code découpe le sol en cellules et bombe chacune comme un pavé.",
  etiquettes: ['pavés', 'rue', 'médiéval', 'château', 'village', 'chemin', 'paris', 'vieux', 'pierre', 'gris'],
  roles: ['sol', 'roche', 'mur'],
  cibles: ['sol'],
  niveau: 18,
  echelle: 2,        // mètres couverts par la texture
  relief: 0.04,      // mètres de creux au maximum
  parametres: [
    { id: 'teinte', nom: "Gris → ocre", min: 0, max: 1, pas: 0.05, defaut: 0.25 },
    { id: 'joints', nom: "Largeur des joints", min: 0, max: 1, pas: 0.05, defaut: 0.4 },
    { id: 'mousse', nom: "Mousse dans les joints", min: 0, max: 1, pas: 0.05, defaut: 0.35 },
    { id: 'relief', nom: "Relief", min: 0, max: 2, pas: 0.1, defaut: 1 },
  ],
  couche: { variation: 0.26 },
  glsl: /* glsl */`
uniform float uTeinte;
uniform float uJoints;
uniform float uMousse;
void matiere(vec2 uv, out vec3 couleur, out float alpha, out float hauteur, out float rugosite) {
  vec2 tordu = uv + (vec2(bruitFin(uv, vec2(18.0)), bruitFin(uv + 0.43, vec2(18.0))) - 0.5) * 0.02;
  vec3 c = cellules(tordu, vec2(13.0), 0.62);
  float h1 = c.y, h2 = fract(c.y * 13.0), h3 = fract(c.y * 37.0);
  float largeur = 0.035 + 0.075 * uJoints;
  float grain = bruit(uv, vec2(240.0));
  float eclats = bruitFin(uv, vec2(48.0));
  float bord = c.x - largeur - (eclats - 0.5) * 0.09;
  float pave = smoothstep(-0.012, 0.012, bord);
  float bombe = sqrt(clamp(bord / 0.3, 0.0, 1.0));
  float taches = bruitFin(uv + h1, vec2(30.0));

  vec3 pierre = mix(vec3(0.33, 0.35, 0.40), vec3(0.62, 0.61, 0.60), h1);
  pierre = mix(pierre, pierre * vec3(1.28, 1.05, 0.74), uTeinte * (0.5 + h2));
  pierre = mix(pierre, pierre * vec3(1.14, 0.9, 0.86), step(0.82, h3));
  pierre *= 0.75 + 0.5 * taches + (grain - 0.5) * 0.3;
  pierre *= 1.0 + 0.18 * smoothstep(0.5, 0.95, bombe) * smoothstep(0.4, 0.7, eclats);   // dessus poli par les pas
  vec3 terre = mix(vec3(0.19, 0.15, 0.11), vec3(0.34, 0.27, 0.18), bruit(uv, vec2(90.0))) * (0.7 + 0.6 * grain);
  float vert = smoothstep(0.62 - 0.34 * uMousse, 0.72 - 0.3 * uMousse, bruitFin(uv + 0.13, vec2(9.0)) + (eclats - 0.5) * 0.3)
             * step(0.001, uMousse) * (1.0 - smoothstep(0.0, 0.09, bord));
  couleur = mix(terre, pierre * (0.72 + 0.28 * smoothstep(0.0, 0.1, bord)), pave);
  couleur = mix(couleur, mix(vec3(0.12, 0.24, 0.07), vec3(0.34, 0.50, 0.14), bruit(uv, vec2(170.0))), vert);

  alpha = 1.0;
  float corps = 0.3 + bombe * (0.45 + 0.2 * h2) + (taches - 0.5) * 0.16 + grain * 0.04;
  hauteur = mix(0.08 + grain * 0.12 + vert * 0.2, corps, pave);
  rugosite = mix(0.96, 0.62 + 0.25 * taches - 0.12 * bombe, pave);
}
`,
};
