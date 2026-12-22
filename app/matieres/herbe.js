// Herbe peinte brin par brin (l'effet « terrain » la mélange à la terre).
export default {
  id: 'herbe',
  nom: 'Herbe',
  motCle: 'Procedural grass',
  explication: "Le code peint des milliers de petits brins d'herbe.",
  etiquettes: ['herbe', 'pelouse', 'prairie', 'jardin', 'campagne', 'printemps', 'vert'],
  roles: ['sol', 'toit'],
  cibles: ['sol'],
  niveau: 15.5,
  echelle: 2,        // mètres couverts par la texture
  relief: 0.022,      // mètres de creux au maximum
  parametres: [
    { id: 'sec', nom: "Verte → sèche", min: 0, max: 1, pas: 0.05, defaut: 0 },
    { id: 'densite', nom: "Brins visibles", min: 0, max: 1, pas: 0.05, defaut: 1 },
  ],
  effet: 'terrain',
  glsl: /* glsl */`
// Des milliers de petits brins peints : un par case, orienté au hasard (cases voisines comprises).
float brindilles(vec2 uv, float n, float graine) {
  vec2 x = uv * n, i = floor(x), f = fract(x);
  float trait = 0.0;
  for (int j = -1; j <= 1; j++) for (int k = -1; k <= 1; k++) {
    vec2 v = vec2(float(k), float(j)), c = mod(i + v, n) + graine;
    vec2 d = f - v - vec2(hasard(c), hasard(c + 11.0));
    float a = 1.5708 + (hasard(c + 23.0) - 0.5) * 2.4;
    vec2 axe = vec2(cos(a), sin(a));
    float s = clamp(dot(d, axe), -0.75, 0.75);
    float largeur = 0.13 * (1.0 - (s + 0.75) / 1.6);
    trait = max(trait, (1.0 - smoothstep(largeur * 0.6, largeur + 0.04, length(d - axe * s))) * (0.45 + 0.55 * (s + 0.75) / 1.5));
  }
  return trait;
}
uniform float uSec;
uniform float uDensite;
void matiere(vec2 uv, out vec3 couleur, out float alpha, out float hauteur, out float rugosite) {
  float touffes = bruitFin(uv, vec2(7.0));
  float grain = bruit(uv, vec2(140.0));
  float b1 = brindilles(uv, 34.0, 0.0), b2 = brindilles(uv, 46.0, 5.3);
  b1 *= uDensite;
  b2 *= uDensite;
  couleur = mix(vec3(0.17, 0.30, 0.09), vec3(0.33, 0.50, 0.14), clamp(touffes * 1.2 - 0.1 + (grain - 0.5) * 0.5, 0.0, 1.0));
  couleur = mix(couleur, vec3(0.42, 0.62, 0.20), b1);
  couleur = mix(couleur, vec3(0.62, 0.70, 0.30), b2 * step(0.45, bruit(uv, vec2(23.0))));
  couleur = mix(couleur, couleur.g * vec3(1.45, 1.05, 0.42), uSec);
  alpha = 1.0;
  hauteur = touffes * 0.4 + max(b1, b2) * 0.45 + grain * 0.1;
  rugosite = 0.95;
}
`,
};
