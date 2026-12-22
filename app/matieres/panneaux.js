// Panneaux de vaisseau : plaques de métal de largeurs inégales, joints, rivets, grilles et voyants.
// couleur vive à partir d'un angle sur la roue des couleurs
const roue = (t) => [0, 8, 4].map((n) => { const k = (n + t / 30) % 12; return 0.58 - 0.42 * Math.max(-1, Math.min(k - 3, 9 - k, 1)); });

export default {
  id: 'panneaux',
  nom: 'Panneaux futuristes',
  motCle: 'Sci-fi panels',
  explication: "Le code découpe des plaques de métal, les rivette et allume leurs voyants.",
  etiquettes: ['spatial', 'vaisseau', 'futur', 'science-fiction', 'robot', 'laboratoire', 'station', 'cyberpunk', 'métal', 'néon', 'lumières'],
  roles: ['mur', 'sol', 'toit', 'metal', 'boiserie'],
  cibles: ['mur'],
  niveau: 24,
  echelle: 2.4,        // mètres couverts par la texture
  relief: 0.022,      // mètres de creux au maximum
  parametres: [
    { id: 'teinte', nom: "Métal clair → sombre", min: 0, max: 1, pas: 0.05, defaut: 0.35 },
    { id: 'lumieres', nom: "Voyants", min: 0, max: 1, pas: 0.05, defaut: 0.5 },
    { id: 'couleur', nom: "Couleur des voyants (°)", min: 0, max: 360, pas: 5, defaut: 190 },
    { id: 'relief', nom: "Relief", min: 0, max: 2, pas: 0.1, defaut: 1 },
  ],
  uniformes: (p, THREE) => ({ uTeinte: p.teinte, uLumieres: p.lumieres, uVoyant: new THREE.Vector3(...roue(p.couleur)) }),
  // voyants qui clignotent chacun à son rythme, et un reflet froid aux angles rasants
  anime: `float qui = dot(floor(u * vec2(24.0, 32.0)), vec2(1.7, 2.9));
    emission = coul.rgb * masqueLumiere * 3.2 * (0.72 + 0.28 * sin(t * 2.3 + qui)) + vec3(0.25, 0.35, 0.6) * fresnel * 0.1;`,
  glsl: /* glsl */`
uniform float uTeinte;
uniform float uLumieres;
uniform vec3 uVoyant;
void matiere(vec2 uv, out vec3 couleur, out float alpha, out float hauteur, out float rugosite) {
  // 4 rangs de 60 cm ; chaque rang est coupé en plaques de largeurs inégales
  float y = uv.y * 4.0, rang = mod(floor(y), 4.0), fy = fract(y);
  float nb = 2.0 + floor(hasard(vec2(rang, 3.0)) * 2.0);
  float x = fract(uv.x + hasard(vec2(rang, 8.0))) * nb;
  float x0 = floor(x);
  // une coupure déplacée rend les largeurs inégales
  float c0 = x0 + (hasard(vec2(mod(x0, nb), rang + 11.0)) - 0.5) * 0.6;
  float c1 = x0 + 1.0 + (hasard(vec2(mod(x0 + 1.0, nb), rang + 11.0)) - 0.5) * 0.6;
  float k = x0, g = c0, d = c1;
  if (x < c0) { k = x0 - 1.0; d = c0; g = x0 - 1.0 + (hasard(vec2(mod(x0 - 1.0, nb), rang + 11.0)) - 0.5) * 0.6; }
  if (x > c1) { k = x0 + 1.0; g = c1; d = x0 + 2.0 + (hasard(vec2(mod(x0 + 2.0, nb), rang + 11.0)) - 0.5) * 0.6; }
  vec2 id = vec2(mod(k, nb), rang);
  float h1 = hasard(id + 1.3), h2 = hasard(id + 7.9), h3 = hasard(id + 19.0);
  // tout en mètres à partir d'ici
  vec2 taille = vec2((d - g) * 2.4 / nb, 0.6);
  vec2 p = vec2((x - g) * 2.4 / nb, fy * 0.6);
  // certaines plaques sont recoupées en deux dans la hauteur
  if (h3 > 0.72) { float m = 0.6 * (h1 > 0.5 ? 0.62 : 0.38); if (p.y > m) { p.y -= m; taille.y -= m; h2 = fract(h2 * 7.0); h1 = fract(h1 * 5.0); } else taille.y = m; }
  vec2 b2 = min(p, taille - p);
  float bord = min(b2.x, b2.y) - 0.004;
  bord = min(bord, (b2.x + b2.y - 0.03) * 0.707);                      // coins coupés
  float plaque = smoothstep(-0.0012, 0.0012, bord);
  float chanfrein = smoothstep(0.0, 0.016, bord);
  float marche = smoothstep(0.032, 0.036, bord) * step(0.45, h2);       // second niveau en relief
  float brosse = bruit(uv, vec2(12.0, 700.0));
  float usure = bruitFin(uv, vec2(12.0));
  float grain = bruit(uv, vec2(300.0));

  vec3 metal = mix(vec3(0.70, 0.73, 0.79), vec3(0.20, 0.23, 0.30), uTeinte) * (0.82 + 0.34 * h1);
  metal = mix(metal, vec3(0.78, 0.45, 0.16), step(0.93, h1) * 0.8);
  couleur = metal * (0.88 + 0.16 * brosse + 0.3 * (usure - 0.5) + 0.08 * (grain - 0.5));
  couleur *= 1.0 + 0.2 * (1.0 - smoothstep(0.004, 0.014, abs(bord - 0.008)));   // arête qui accroche la lumière
  couleur *= 1.0 - 0.25 * (1.0 - smoothstep(0.002, 0.006, abs(bord - 0.034))) * step(0.45, h2);

  vec2 r = b2 - 0.035;
  float rivet = (1.0 - smoothstep(0.008, 0.011, length(r))) * step(0.3, fract(h2 * 3.0));
  couleur = mix(couleur, metal * 1.35, rivet);

  // grille d'aération
  vec2 q = p - taille * vec2(0.5, 0.5);
  float zone = step(abs(q.x), min(0.17, taille.x * 0.3)) * step(abs(q.y), min(0.09, taille.y * 0.28)) * step(h3, 0.24);
  float fente = zone * smoothstep(0.25, 0.4, abs(fract(q.y / 0.03) - 0.5));
  couleur = mix(couleur, vec3(0.05, 0.06, 0.08), fente);

  // voyants : rangée de points, ou barre lumineuse
  float lum = 0.0, cadre = 0.0;
  if (h2 < uLumieres * 0.8) {
    vec2 v = p - vec2(min(0.11, taille.x * 0.25), taille.y - 0.08);
    float dp = length(vec2(v.x - 0.05 * clamp(floor(v.x / 0.05 + 0.5), 0.0, 3.0), v.y));
    lum = 1.0 - smoothstep(0.013, 0.016, dp);
    cadre = 1.0 - smoothstep(0.024, 0.028, dp);
  } else if (h2 > 1.0 - uLumieres * 0.55) {
    vec2 v = abs(p - vec2(taille.x * 0.5, 0.06)) - vec2(taille.x * 0.3, 0.01);
    float db = max(v.x, v.y);
    lum = 1.0 - smoothstep(-0.001, 0.002, db);
    cadre = 1.0 - smoothstep(0.007, 0.01, db);
  }
  couleur = mix(couleur, vec3(0.05, 0.06, 0.09), cadre);
  couleur = mix(couleur, uVoyant, lum);
  vec3 creux = vec3(0.04, 0.05, 0.07);
  couleur = mix(creux, couleur, plaque);

  alpha = 1.0;
  hauteur = plaque * (0.45 + 0.25 * chanfrein + 0.18 * marche + 0.2 * rivet - 0.35 * fente - 0.18 * cadre + 0.12 * lum) + (brosse - 0.5) * 0.015;
  rugosite = mix(0.7, 0.26 + 0.3 * usure + 0.08 * brosse, plaque) - lum * 0.1;
  gLueur = lum;
}
`,
};
