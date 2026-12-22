// Marbre poli : veines tordues en deux tailles et nuages clairs.
export default {
  id: 'marbre',
  nom: 'Marbre',
  motCle: 'Domain warping',
  explication: "Le code tord du bruit sur lui-même pour dessiner les veines du marbre.",
  etiquettes: ['marbre', 'palais', 'luxe', 'temple', 'grèce', 'rome', 'musée', 'élégant', 'statue', 'blanc'],
  roles: ['mur', 'sol', 'boiserie', 'roche'],
  cibles: ['mur'],
  niveau: 22,
  echelle: 3.6,        // mètres couverts par la texture
  relief: 0.001,      // mètres de creux au maximum
  parametres: [
    { id: 'teinte', nom: "Blanc → noir", min: 0, max: 1, pas: 0.05, defaut: 0 },
    { id: 'veines', nom: "Veines", min: 0, max: 1, pas: 0.05, defaut: 0.6 },
    { id: 'dorees', nom: "Veines grises → dorées", min: 0, max: 1, pas: 0.05, defaut: 0.2 },
    { id: 'dalles', nom: "Joints des dalles", min: 0, max: 1, pas: 0.05, defaut: 0.5 },
  ],
  couche: { variation: 0.12 },
  // un voile brillant aux angles rasants : le poli se voit même sans reflet de la scène
  anime: 'emission = vec3(0.5, 0.6, 0.85) * fresnel * 0.12;',
  glsl: /* glsl */`
uniform float uTeinte;
uniform float uVeines;
uniform float uDorees;
uniform float uDalles;
void matiere(vec2 uv, out vec3 couleur, out float alpha, out float hauteur, out float rugosite) {
  // chaque dalle de 1,2 m a son propre dessin
  vec2 dalle = mod(floor(uv * 3.0), 3.0);
  float d1 = hasard(dalle * vec2(17.3, 5.7) + 2.0), d2 = hasard(dalle * vec2(7.9, 23.1) + 9.0);
  vec2 p = uv + vec2(d1, d2) * step(0.001, uDalles);
  vec2 q = p + (vec2(bruitFin(p, vec2(4.0)), bruitFin(p + 0.37, vec2(4.0))) - 0.5) * 0.36;
  vec2 r = q + (vec2(bruitFin(q, vec2(16.0)), bruitFin(q + 0.71, vec2(16.0))) - 0.5) * 0.08;
  float n1 = bruitFin(r, vec2(6.0, 4.0));
  float n2 = bruitFin(r + 0.29, vec2(14.0, 12.0));
  float large = pow(max(0.0, 1.0 - abs(n1 - 0.5) * 8.0), 2.5) * smoothstep(0.25, 0.6, bruitFin(p + 0.5, vec2(6.0)));
  float fine = pow(max(0.0, 1.0 - abs(n2 - 0.5) * 14.0), 2.0) * smoothstep(0.42, 0.7, bruitFin(p + 0.13, vec2(9.0)));
  float halo = max(0.0, 1.0 - abs(n1 - 0.5) * 3.2);
  float nuages = bruitFin(q + 0.6, vec2(9.0));
  float grain = bruit(uv, vec2(300.0));

  vec3 fond = mix(vec3(0.91, 0.90, 0.87), vec3(0.07, 0.08, 0.10), uTeinte);
  vec3 gris = mix(vec3(0.24, 0.27, 0.34), vec3(0.72, 0.74, 0.78), uTeinte);
  vec3 veine = mix(gris, vec3(0.72, 0.52, 0.17), uDorees);
  couleur = fond * (0.9 + 0.2 * nuages) + (grain - 0.5) * 0.03;
  couleur = mix(couleur, mix(fond, gris, 0.5), halo * 0.45 * uVeines);
  couleur = mix(couleur, veine, clamp(large * 1.1 + fine * 0.75, 0.0, 1.0) * uVeines);

  vec2 j = (0.5 - abs(fract(uv * 3.0) - 0.5)) * 1.2;
  float joint = (1.0 - smoothstep(0.0015, 0.0045, min(j.x, j.y))) * uDalles;
  couleur *= 1.0 - joint * 0.4;
  couleur *= 1.0 + (d1 - 0.5) * 0.09 * uDalles;

  alpha = 1.0;
  hauteur = 0.8 - joint * 0.8;
  rugosite = 0.14 + 0.08 * (nuages - 0.5) + joint * 0.7;
}
`,
};
