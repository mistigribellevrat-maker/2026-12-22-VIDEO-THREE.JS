// Tuiles en terre cuite : colonnes bombées qui descendent la pente, rangs qui se recouvrent.
export default {
  id: 'tuiles',
  nom: 'Tuiles',
  motCle: 'Procedural roof tiles',
  explication: "Le code fait se chevaucher des tuiles bombées, rang après rang.",
  etiquettes: ['tuiles', 'toit', 'maison', 'village', 'provence', 'méditerranée', 'campagne', 'été', 'terre cuite', 'orange'],
  roles: ['toit', 'mur'],
  cibles: ['toit'],
  niveau: 19,
  echelle: 1.6,        // mètres couverts par la texture
  relief: 0.045,      // mètres de creux au maximum
  parametres: [
    { id: 'teinte', nom: "Terre cuite → ardoise", min: 0, max: 1, pas: 0.05, defaut: 0.05 },
    { id: 'usure', nom: "Lichen et usure", min: 0, max: 1, pas: 0.05, defaut: 0.4 },
    { id: 'relief', nom: "Relief", min: 0, max: 2, pas: 0.1, defaut: 1 },
  ],
  couche: { variation: 0.24 },
  glsl: /* glsl */`
uniform float uTeinte;
uniform float uUsure;
void matiere(vec2 uv, out vec3 couleur, out float alpha, out float hauteur, out float rugosite) {
  const vec2 N = vec2(8.0, 6.0);                      // tuiles de 20 × 27 cm
  vec2 x = uv * N;
  float col = floor(x.x), fx = fract(x.x);
  // le bas de chaque tuile est arrondi, et aucune n'est posée tout à fait droit
  float y = x.y + (hasard(vec2(mod(col, N.x), 2.0)) - 0.5) * 0.16 - 0.17 * (1.0 - sin(fx * 3.14159));
  float rang = floor(y), fy = fract(y);              // fy = 0 : bord bas de la tuile, qui recouvre le rang du dessous
  vec2 id = mod(vec2(col, rang), N);
  float h1 = hasard(id + 2.1), h2 = hasard(id + 9.4), h3 = hasard(id + 31.0);
  float dx = fx - 0.5 + (h3 - 0.5) * 0.06;
  float profil = sqrt(max(0.0, 1.0 - pow(dx / 0.47, 2.0)));       // dos de la tuile
  float gorge = smoothstep(0.035, 0.085, 0.5 - abs(dx));          // sillon entre deux colonnes
  float grain = bruit(uv, vec2(260.0));
  float taches = bruitFin(uv + h1, vec2(16.0));
  float lichen = smoothstep(0.68 - 0.08 * uUsure, 0.82 - 0.08 * uUsure, bruitFin(uv + 0.31, vec2(14.0)) + (grain - 0.5) * 0.25) * uUsure;
  float ebreche = smoothstep(0.62, 0.8, bruitFin(uv, vec2(40.0))) * (1.0 - smoothstep(0.0, 0.12, fy)) * uUsure;

  vec3 cuite = mix(vec3(0.62, 0.25, 0.13), vec3(0.83, 0.47, 0.23), h1);
  cuite = mix(cuite, vec3(0.46, 0.21, 0.15), step(0.82, h2));
  cuite = mix(cuite, vec3(0.87, 0.62, 0.38), step(h2, 0.1));
  vec3 ardoise = mix(vec3(0.20, 0.24, 0.32), vec3(0.38, 0.42, 0.50), h1);
  couleur = mix(cuite, ardoise, uTeinte);
  couleur *= 0.8 + 0.4 * taches + (grain - 0.5) * 0.24;
  couleur *= (0.55 + 0.45 * gorge) * (0.8 + 0.2 * profil);
  couleur *= 1.0 - 0.48 * smoothstep(0.7, 1.0, fy);                // ombre portée par le rang du dessus
  couleur *= 1.0 + 0.2 * (1.0 - smoothstep(0.02, 0.09, fy));      // arête du bord bas
  couleur *= 1.0 - ebreche * 0.45;
  couleur = mix(couleur, mix(vec3(0.55, 0.58, 0.36), vec3(0.78, 0.76, 0.55), bruit(uv, vec2(90.0))), lichen * 0.65);

  alpha = 1.0;
  hauteur = profil * gorge * 0.45 + (1.0 - fy) * 0.45 * smoothstep(0.0, 0.035, fy) + 0.03 + (taches - 0.5) * 0.08 - ebreche * 0.15 + lichen * 0.05;
  rugosite = 0.66 + taches * 0.2 + lichen * 0.25 - uTeinte * 0.12;
}
`,
};
