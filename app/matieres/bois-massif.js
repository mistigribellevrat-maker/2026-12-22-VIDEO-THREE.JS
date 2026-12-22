// Bois d'un seul tenant, sans joints : poteaux, cadres, bardeaux (effet « bois »).
export default {
  id: 'bois-massif',
  nom: 'Bois massif',
  motCle: 'Procedural wood grain',
  explication: "Le code dessine le fil du bois, ses fentes et ses veines.",
  etiquettes: ['bois', 'poutre', 'poteau', 'meuble', 'rustique', 'chaleureux', 'marron'],
  roles: ['boiserie', 'toit', 'mur'],
  cibles: ['boiserie'],
  niveau: 10,
  echelle: 1.3,        // mètres couverts par la texture
  relief: 0.01,      // mètres de creux au maximum
  parametres: [
    { id: 'veines', nom: "Force des veines", min: 0, max: 1, pas: 0.05, defaut: 0.8 },
    { id: 'teinte', nom: "Bois clair → bois sombre", min: 0, max: 1, pas: 0.05, defaut: 0.2 },
  ],
  effet: 'bois',
  glsl: /* glsl */`
uniform float uVeines;
uniform float uTeinte;
void matiere(vec2 uv, out vec3 couleur, out float alpha, out float hauteur, out float rugosite) {
  float torsion = bruit(uv, vec2(6.0, 2.0)) * 1.3 + bruit(uv, vec2(18.0, 5.0)) * 0.3;
  float anneaux = fract(uv.x * 13.0 + torsion * 2.2);
  float veine = pow(1.0 - abs(anneaux - 0.5) * 2.0, 4.0);
  float fibres = bruit(uv, vec2(190.0, 12.0));
  float taches = bruitFin(uv, vec2(5.0, 5.0));
  float fente = smoothstep(0.045, 0.0, abs(bruit(uv, vec2(24.0, 3.0)) - 0.5)) * smoothstep(0.62, 0.8, bruit(uv + 0.4, vec2(9.0, 4.0)));

  vec3 clair = mix(vec3(0.76, 0.57, 0.38), vec3(0.45, 0.34, 0.25), uTeinte);
  vec3 fonce = mix(vec3(0.46, 0.29, 0.17), vec3(0.16, 0.11, 0.08), uTeinte);
  couleur = mix(clair, fonce, clamp((veine * 0.6 + (fibres - 0.5) * 0.55) * uVeines, 0.0, 1.0));
  couleur *= 0.82 + 0.36 * bruit(uv, vec2(7.0, 2.0));
  couleur = mix(couleur, vec3(0.34, 0.33, 0.31), smoothstep(0.45, 0.8, taches) * 0.4);
  couleur *= 1.0 - fente * 0.55;

  alpha = 1.0;
  hauteur = 0.75 - veine * 0.09 * uVeines + fibres * 0.06 - fente * 0.3;
  rugosite = 0.66 + taches * 0.15 - veine * 0.08;
}
`,
};
