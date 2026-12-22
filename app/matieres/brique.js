// Briques en quinconce, joints de mortier en creux, briques brûlées et éclats.
export default {
  id: 'brique',
  nom: 'Briques',
  motCle: 'Procedural brickwork',
  explication: "Le code pose les briques une par une, avec leur mortier et leurs éclats.",
  etiquettes: ['brique', 'mur', 'ville', 'usine', 'château', 'londres', 'industriel', 'vintage', 'noël', 'cheminée', 'rouge'],
  roles: ['mur', 'boiserie', 'sol', 'toit', 'roche'],
  cibles: ['mur'],
  niveau: 16,
  echelle: 1.8,        // mètres couverts par la texture
  relief: 0.016,      // mètres de creux au maximum
  parametres: [
    { id: 'teinte', nom: "Rouge → beige", min: 0, max: 1, pas: 0.05, defaut: 0.15 },
    { id: 'usure', nom: "Usure", min: 0, max: 1, pas: 0.05, defaut: 0.45 },
    { id: 'relief', nom: "Relief", min: 0, max: 2, pas: 0.1, defaut: 1 },
  ],
  couche: { variation: 0.3 },   // grandes nuances lentes, pour casser la répétition
  glsl: /* glsl */`
uniform float uTeinte;
uniform float uUsure;
void matiere(vec2 uv, out vec3 couleur, out float alpha, out float hauteur, out float rugosite) {
  const vec2 N = vec2(7.0, 20.0);                       // 7 briques sur 20 rangs : environ 26 × 9 cm
  vec2 tordu = uv + (vec2(bruitFin(uv, vec2(24.0)), bruitFin(uv + 0.43, vec2(24.0))) - 0.5) * (0.004 + 0.007 * uUsure);
  vec2 x = tordu * N;
  float rang = floor(x.y);
  x.x += 0.5 * mod(rang, 2.0) + (hasard(vec2(mod(rang, N.y), 4.0)) - 0.5) * 0.12;
  vec2 id = mod(floor(x), N), f = fract(x);
  // tirage propre à la brique : « hasard » dessine des diagonales sur une grille aussi petite
  vec3 h = fract(sin(vec3(dot(id, vec2(127.1, 311.7)), dot(id, vec2(269.5, 183.3)), dot(id, vec2(113.5, 271.9)))) * 43758.5453);
  float h1 = h.x, h2 = h.y, h3 = h.z;
  // distance au bord de la brique, en mètres, avec des angles mangés par l'usure
  vec2 taille = vec2(1.8) / N;
  vec2 d = min(f, 1.0 - f) * taille;
  float bord = min(d.x, d.y) - 0.006;
  float grumeaux = bruitFin(uv, vec2(64.0));
  bord -= smoothstep(0.55, 0.8, bruitFin(uv + 0.21, vec2(36.0))) * 0.012 * uUsure + (grumeaux - 0.5) * 0.004;
  float brique = smoothstep(-0.0012, 0.0012, bord);
  float grain = bruit(uv, vec2(260.0));
  float taches = bruitFin(uv + h1, vec2(18.0));
  float trou = smoothstep(0.69, 0.76, bruit(uv, vec2(120.0)) * 0.6 + grumeaux * 0.4);

  vec3 rouge = mix(vec3(0.55, 0.22, 0.15), vec3(0.73, 0.37, 0.21), h1);
  vec3 beige = mix(vec3(0.68, 0.52, 0.33), vec3(0.84, 0.71, 0.50), h1);
  vec3 c = mix(rouge, beige, uTeinte);
  c = mix(c, c * vec3(0.62, 0.58, 0.64), step(0.89, h2));                 // briques trop cuites
  c = mix(c, c * 1.2 + 0.04, step(h3, 0.12));                             // briques pâles
  c *= 0.8 + 0.4 * taches + (grain - 0.5) * 0.22;
  c *= 1.0 - trou * 0.35;
  float voile = smoothstep(0.55, 0.8, bruitFin(uv + 0.6, vec2(5.0))) * uUsure;
  c = mix(c, vec3(0.82, 0.78, 0.72), voile * 0.35);                        // sels blanchâtres

  vec3 mortier = mix(vec3(0.62, 0.58, 0.52), vec3(0.74, 0.69, 0.60), uTeinte) * (0.75 + 0.35 * grain + 0.25 * grumeaux - 0.1);
  mortier *= 1.0 - 0.3 * uUsure * bruitFin(uv + 0.15, vec2(9.0));
  couleur = mix(mortier, c, brique);
  couleur *= 1.0 - 0.28 * (1.0 - smoothstep(0.0, 0.004, abs(bord + 0.002)));   // ombre au pied de la brique
  float bombe = smoothstep(-0.001, 0.011, bord);
  hauteur = mix(0.18 + grumeaux * 0.22, 0.62 + bombe * 0.2 + (taches - 0.5) * 0.18 * (0.4 + uUsure) + (h3 - 0.5) * 0.14 - trou * 0.16 + grain * 0.05, brique);
  alpha = 1.0;
  rugosite = mix(0.95, 0.74 + 0.16 * taches, brique);
}
`,
};
