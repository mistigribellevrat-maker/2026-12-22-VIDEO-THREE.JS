// Pierre à grain, fissures et lichen (l'effet « pierre » bosselle aussi la géométrie).
export default {
  id: 'roche',
  nom: 'Roche',
  motCle: 'Procedural rock',
  explication: "Le code peint un grain de pierre, des fissures et du lichen.",
  etiquettes: ['pierre', 'rocher', 'montagne', 'grotte', 'château', 'préhistoire', 'gris', 'ocre'],
  roles: ['roche', 'mur', 'sol'],
  cibles: ['roche'],
  niveau: 25,
  echelle: 1.1,        // mètres couverts par la texture
  relief: 0.035,      // mètres de creux au maximum
  parametres: [
    { id: 'fissures', nom: "Fissures", min: 0, max: 1, pas: 0.05, defaut: 0.7 },
    { id: 'teinte', nom: "Pierre grise → pierre ocre", min: 0, max: 1, pas: 0.05, defaut: 0.15 },
  ],
  effet: 'pierre',
  glsl: /* glsl */`
uniform float uFissures;
uniform float uTeinte;
void matiere(vec2 uv, out vec3 couleur, out float alpha, out float hauteur, out float rugosite) {
  vec2 tordu = uv + (vec2(bruitFin(uv, vec2(6.0)), bruitFin(uv + 0.37, vec2(6.0))) - 0.5) * 0.09;
  float masse = bruitFin(tordu, vec2(4.0));
  float moyen = bruitFin(tordu, vec2(14.0));
  float grain = bruit(uv, vec2(150.0));
  float fissure = (1.0 - smoothstep(0.01, 0.07, craquelure(tordu, vec2(5.0))))
                * smoothstep(0.42, 0.62, bruitFin(uv + 0.71, vec2(5.0))) * uFissures;
  float lichen = smoothstep(0.62, 0.72, bruitFin(tordu + 0.2, vec2(9.0)));

  vec3 sombre = mix(vec3(0.25, 0.27, 0.32), vec3(0.36, 0.25, 0.17), uTeinte);
  vec3 clair = mix(vec3(0.62, 0.64, 0.68), vec3(0.80, 0.65, 0.45), uTeinte);
  couleur = mix(sombre, clair, smoothstep(0.25, 0.75, masse * 0.55 + moyen * 0.45));
  couleur *= 0.82 + 0.36 * grain;
  couleur = mix(couleur, vec3(0.52, 0.55, 0.36), lichen * 0.6);
  couleur = mix(couleur, sombre * 0.3, fissure);

  alpha = 1.0;
  hauteur = masse * 0.45 + moyen * 0.4 + grain * 0.1 - fissure * 0.35 + 0.1;
  rugosite = 0.88 - lichen * 0.05;
}
`,
};
