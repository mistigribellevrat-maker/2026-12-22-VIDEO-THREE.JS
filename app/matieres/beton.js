// Béton coulé : nuances, petites bulles, fissures, coulures et joints de coffrage.
export default {
  id: 'beton',
  nom: 'Béton',
  motCle: 'Procedural concrete',
  explication: "Le code coule le béton, le perce de petites bulles et le fend.",
  etiquettes: ['béton', 'ville', 'parking', 'usine', 'bunker', 'moderne', 'industriel', 'post-apocalyptique', 'urbain', 'gris'],
  roles: ['mur', 'sol', 'toit', 'roche'],
  cibles: ['mur'],
  niveau: 17,
  echelle: 3,        // mètres couverts par la texture
  relief: 0.008,      // mètres de creux au maximum
  parametres: [
    { id: 'teinte', nom: "Gris froid → gris chaud", min: 0, max: 1, pas: 0.05, defaut: 0.35 },
    { id: 'usure', nom: "Coulures et fissures", min: 0, max: 1, pas: 0.05, defaut: 0.5 },
    { id: 'banches', nom: "Joints de coffrage", min: 0, max: 1, pas: 0.05, defaut: 0.6 },
    { id: 'relief', nom: "Relief", min: 0, max: 2, pas: 0.1, defaut: 1 },
  ],
  couche: { variation: 0.22 },
  glsl: /* glsl */`
uniform float uTeinte;
uniform float uUsure;
uniform float uBanches;
void matiere(vec2 uv, out vec3 couleur, out float alpha, out float hauteur, out float rugosite) {
  vec2 tordu = uv + (vec2(bruitFin(uv, vec2(7.0)), bruitFin(uv + 0.37, vec2(7.0))) - 0.5) * 0.11;
  float nuages = bruitFin(tordu, vec2(4.0));
  float marbrures = bruitFin(tordu + 0.5, vec2(13.0));
  float grain = bruit(uv, vec2(330.0));
  float sable = bruit(uv, vec2(140.0));
  // bulles d'air : de petits trous ronds, de tailles variées
  vec3 b = cellules(uv, vec2(95.0), 1.0);
  float rayon = 0.04 + 0.22 * pow(fract(b.y * 7.0), 3.0);        // beaucoup de petites, quelques grosses
  float bulle = step(0.82, b.y) * smoothstep(0.35, 0.65, bruitFin(uv + 0.11, vec2(8.0))) * (1.0 - smoothstep(rayon, rayon + 0.07, b.z));
  float fissure = (1.0 - smoothstep(0.0015, 0.009, cellules(tordu + (marbrures - 0.5) * 0.05, vec2(3.0), 1.0).x))
                * smoothstep(0.52, 0.64, bruitFin(uv + 0.71, vec2(4.0))) * uUsure;
  float coulure = smoothstep(0.52, 0.8, bruitFin(tordu, vec2(22.0, 2.0))) * smoothstep(0.3, 0.7, bruitFin(uv + 0.2, vec2(3.0, 4.0))) * uUsure;

  vec3 base = mix(vec3(0.54, 0.57, 0.61), vec3(0.67, 0.62, 0.55), uTeinte);
  couleur = base * (0.68 + 0.5 * nuages + 0.22 * (marbrures - 0.5) + 0.2 * (grain - 0.5) + 0.1 * (sable - 0.5));
  couleur = mix(couleur, couleur * vec3(0.55, 0.52, 0.46), coulure * 0.75);
  couleur *= 1.0 - bulle * 0.45;
  couleur = mix(couleur, base * 0.38, fissure);

  // banches : un joint horizontal tous les 1,5 m, verticaux décalés, et les trous des tiges
  float rang = floor(uv.y * 2.0);
  float jy = abs(fract(uv.y * 2.0 + 0.5) - 0.5) * 1.5;
  float jx = abs(fract(uv.x * 2.0 + 0.5 * mod(rang, 2.0) + 0.25) - 0.5) * 1.5;
  float joint = (1.0 - smoothstep(0.002, 0.007, min(jx, jy))) * uBanches;
  vec2 trou = vec2(abs(fract(uv.x * 4.0 + 0.5 * mod(rang, 2.0)) - 0.5) * 0.75, abs(fract(uv.y * 4.0) - 0.5) * 0.75);
  float cone = (1.0 - smoothstep(0.018, 0.023, length(trou))) * uBanches;
  couleur *= (1.0 - joint * 0.32) * (1.0 - cone * 0.45);
  couleur *= 1.0 + (hasard(mod(vec2(floor(uv.x * 2.0 + 0.5 * mod(rang, 2.0) + 0.25), rang), 2.0)) - 0.5) * 0.14 * uBanches;

  alpha = 1.0;
  hauteur = 0.7 + (nuages - 0.5) * 0.2 + (sable - 0.5) * 0.12 + (grain - 0.5) * 0.06 - bulle * 0.4 - fissure * 0.45 - joint * 0.35 - cone * 0.5;
  rugosite = 0.82 + (marbrures - 0.5) * 0.25 + coulure * 0.05;
}
`,
};
