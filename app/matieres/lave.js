// Lave : plaques de croûte noire et fentes incandescentes qui palpitent.
export default {
  id: 'lave',
  nom: 'Lave',
  motCle: 'Emissive map',
  explication: "Le code fissure une croûte noire et fait rougeoyer ce qui coule dessous.",
  etiquettes: ['lave', 'volcan', 'enfer', 'feu', 'magma', 'dragon', 'donjon', 'apocalypse', 'chaud', 'orange'],
  roles: ['sol', 'eau', 'roche', 'mur', 'toit'],
  cibles: ['sol'],
  niveau: 43,
  echelle: 2.6,        // mètres couverts par la texture
  relief: 0.07,      // mètres de creux au maximum
  parametres: [
    { id: 'chaleur', nom: "Chaleur", min: 0, max: 1, pas: 0.05, defaut: 0.5 },
    { id: 'croute', nom: "Grosses → petites plaques", min: 0, max: 1, pas: 0.05, defaut: 0.25 },
    { id: 'vitesse', nom: "Palpitation", min: 0, max: 1, pas: 0.05, defaut: 0.4 },
  ],
  uniformes: (p) => ({ uChaleur: p.chaleur, uPlaques: Math.round(4 + p.croute * 7) }),
  // Partie animée, sans lecture de texture : des ondes lentes passent dans les fentes.
  anime: (p) => `float v = t * ${(0.3 + p.vitesse * 2.2).toFixed(3)};
    float onde = sin(u.x * 6.2832 * 2.0 + sin(u.y * 6.2832 * 3.0) + v) * sin(u.y * 6.2832 * 2.0 - v * 0.7);
    float g = masqueLumiere;
    emission = mix(vec3(0.75, 0.04, 0.0), vec3(1.0, 0.5, 0.06), g * g) * g * (1.7 + 0.8 * onde);`,
  glsl: /* glsl */`
uniform float uChaleur;
uniform float uPlaques;
void matiere(vec2 uv, out vec3 couleur, out float alpha, out float hauteur, out float rugosite) {
  vec2 tordu = uv + (vec2(bruitFin(uv, vec2(7.0)), bruitFin(uv + 0.37, vec2(7.0))) - 0.5) * 0.11;
  vec3 c = cellules(tordu, vec2(uPlaques), 0.95);
  float largeur = 0.02 + 0.15 * uChaleur * (0.35 + 1.3 * bruitFin(uv + 0.61, vec2(5.0)));
  float grain = bruit(uv, vec2(220.0));
  float scories = bruitFin(tordu, vec2(38.0));
  float bord = c.x - largeur - (scories - 0.5) * 0.11;
  float plaque = smoothstep(-0.015, 0.02, bord);
  float fente = 1.0 - plaque;
  float coeur = clamp(1.0 - c.x / max(largeur, 0.02), 0.0, 1.0);
  // petites craquelures encore rouges à l'intérieur des plaques
  float veine = (1.0 - smoothstep(0.01, 0.06, cellules(tordu + 0.23, vec2(uPlaques * 3.0), 1.0).x))
              * smoothstep(0.5, 0.72, bruitFin(uv + 0.29, vec2(6.0))) * uChaleur * plaque;
  float cordes = sin((bord + (bruitFin(tordu, vec2(12.0)) - 0.5) * 0.3) * 38.0);      // plis de la lave figée
  float lisere = (1.0 - smoothstep(0.0, 0.11, bord)) * plaque;

  vec3 croute = mix(vec3(0.07, 0.06, 0.065), vec3(0.23, 0.19, 0.18), scories) * (0.7 + 0.6 * grain) * (0.9 + 0.1 * cordes);
  croute = mix(croute, vec3(0.34, 0.09, 0.04), lisere * uChaleur * 0.7);
  couleur = mix(croute, vec3(0.16, 0.03, 0.01), fente);

  alpha = 1.0;
  float corps = 0.45 + 0.35 * sqrt(clamp(bord / 0.35, 0.0, 1.0)) + (scories - 0.5) * 0.3 + cordes * 0.035 + grain * 0.04;
  hauteur = mix(0.06 + grain * 0.04, corps - veine * 0.1, plaque);
  rugosite = mix(0.5, 0.72 + 0.2 * grain, plaque);
  gLueur = clamp(fente * (0.3 + 0.7 * coeur * (0.6 + 0.8 * scories)) + veine * 0.45 + lisere * 0.12 * uChaleur, 0.0, 1.0);
}
`,
};
