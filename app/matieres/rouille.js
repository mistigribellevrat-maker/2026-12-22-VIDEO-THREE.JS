// Rouille et rayures, à trous : le métal reste visible entre elles (effet « metal »).
export default {
  id: 'rouille',
  nom: 'Rouille',
  motCle: 'Procedural rust',
  explication: "Le code ronge le métal de rouille et le griffe de rayures.",
  etiquettes: ['rouille', 'métal', 'friche', 'usine', 'épave', 'vieux', 'orange'],
  roles: ['metal', 'carrosserie', 'mur'],
  cibles: ['metal'],
  niveau: 35,
  echelle: 0.8,        // mètres couverts par la texture
  relief: 0.006,      // mètres de creux au maximum
  parametres: [
    { id: 'rouille', nom: "Rouille", min: 0, max: 1, pas: 0.05, defaut: 0.5 },
    { id: 'rayures', nom: "Rayures", min: 0, max: 1, pas: 0.05, defaut: 0.6 },
  ],
  effet: 'metal',
  glsl: /* glsl */`
uniform float uRouille;
uniform float uRayures;
void matiere(vec2 uv, out vec3 couleur, out float alpha, out float hauteur, out float rugosite) {
  vec2 tordu = uv + (vec2(bruitFin(uv, vec2(8.0)), bruitFin(uv + 0.29, vec2(8.0))) - 0.5) * 0.08;
  float n = bruitFin(tordu, vec2(5.0)) * 0.7 + bruitFin(tordu, vec2(21.0)) * 0.3;
  float coulure = bruit(tordu, vec2(30.0, 3.0));                // traînées verticales
  float seuil = mix(0.82, 0.34, uRouille);
  float rouille = smoothstep(-0.015, 0.03, n + (coulure - 0.5) * 0.22 - seuil) * step(0.001, uRouille);
  float halo = smoothstep(-0.09, 0.0, n - seuil) * (1.0 - rouille) * step(0.001, uRouille);
  float grain = bruit(uv, vec2(130.0));
  float rayure = 0.0;
  for (int i = 0; i < 3; i++) {
    float fi = float(i);
    vec2 q = fi < 1.5 ? vec2(uv.x + uv.y * (fi + 1.0), uv.y) : vec2(uv.x - uv.y * 2.0, uv.y);
    rayure = max(rayure, smoothstep(0.022, 0.0, abs(bruit(q + fi * 0.31, vec2(46.0, 3.0)) - 0.5))
                         * smoothstep(0.55, 0.75, bruit(uv + fi * 0.17, vec2(7.0))));
  }
  rayure *= uRayures * (1.0 - rouille);

  vec3 ocre = mix(vec3(0.23, 0.10, 0.05), vec3(0.62, 0.33, 0.13), smoothstep(0.3, 0.75, bruitFin(uv + 0.6, vec2(13.0))));
  couleur = ocre * (0.75 + 0.5 * grain);
  couleur = mix(couleur, vec3(0.80, 0.82, 0.86), rayure);
  couleur = mix(couleur, vec3(0.34, 0.18, 0.08), halo);
  alpha = max(rouille, max(rayure * 0.9, halo * 0.55));
  hauteur = 0.5 + rouille * (0.2 + 0.3 * grain) - rayure * 0.25;
  rugosite = mix(mix(0.3, 0.5, halo), 0.9, rouille);
  rugosite = mix(rugosite, 0.18, rayure);
}
`,
};
