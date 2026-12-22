// Sable : rides laissées par le vent, grains et petits cailloux.
export default {
  id: 'sable',
  nom: 'Sable',
  motCle: 'Procedural sand ripples',
  explication: "Le code trace les rides que le vent laisse dans le sable.",
  etiquettes: ['sable', 'désert', 'plage', 'été', 'dune', 'égypte', 'pirate', 'île', 'mars', 'chaud', 'beige'],
  roles: ['sol', 'roche', 'toit'],
  cibles: ['sol'],
  niveau: 21,
  echelle: 2.2,        // mètres couverts par la texture
  relief: 0.03,      // mètres de creux au maximum
  parametres: [
    { id: 'teinte', nom: "Blond → rouge", min: 0, max: 1, pas: 0.05, defaut: 0.1 },
    { id: 'rides', nom: "Force des rides", min: 0, max: 1, pas: 0.05, defaut: 0.65 },
    { id: 'cailloux', nom: "Cailloux et coquillages", min: 0, max: 1, pas: 0.05, defaut: 0.35 },
    { id: 'relief', nom: "Relief", min: 0, max: 2, pas: 0.1, defaut: 1 },
  ],
  couche: { variation: 0.2 },
  glsl: /* glsl */`
uniform float uTeinte;
uniform float uRides;
uniform float uCailloux;
void matiere(vec2 uv, out vec3 couleur, out float alpha, out float hauteur, out float rugosite) {
  float torsion = bruitFin(uv, vec2(3.0)) * 3.2 + bruitFin(uv + 0.41, vec2(8.0)) * 0.9;
  float phase = fract(uv.y * 14.0 + uv.x * 3.0 + torsion);          // nombres entiers : raccord parfait
  // crête dissymétrique : pente douce face au vent, chute courte derrière
  float ride = phase < 0.72 ? smoothstep(0.0, 0.72, phase) : 1.0 - smoothstep(0.72, 1.0, phase);
  float present = uRides * smoothstep(0.28, 0.62, bruitFin(uv + 0.77, vec2(4.0)));
  float grain = bruit(uv, vec2(380.0));
  float gros = bruit(uv, vec2(160.0));
  float dunes = bruitFin(uv, vec2(5.0));
  vec3 c = cellules(uv, vec2(34.0), 0.95);
  float taille = 0.07 + 0.16 * fract(c.y * 11.0);
  float caillou = step(1.0 - uCailloux * 0.22, c.y) * (1.0 - smoothstep(taille - 0.03, taille, c.z));

  vec3 base = mix(vec3(0.86, 0.70, 0.45), vec3(0.76, 0.39, 0.22), uTeinte);
  couleur = base * (0.82 + 0.28 * dunes + (ride - 0.5) * 0.24 * present + (grain - 0.5) * 0.3 + (gros - 0.5) * 0.14);
  couleur = mix(couleur, base * 0.55, step(0.83, gros) * 0.5);
  couleur = mix(couleur, mix(vec3(0.93, 0.87, 0.76), vec3(0.40, 0.31, 0.24), step(0.5, fract(c.y * 71.0))), caillou);

  alpha = 1.0;
  hauteur = 0.25 + ride * present * 0.45 + dunes * 0.22 + (grain - 0.5) * 0.08 + caillou * (1.0 - c.z / taille) * 0.45;
  rugosite = 0.94 - caillou * 0.35 - step(0.9, grain) * 0.3;
}
`,
};
