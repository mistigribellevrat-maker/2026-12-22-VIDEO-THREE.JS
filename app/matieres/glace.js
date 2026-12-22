// Glace : lisse, fêlures blanches dans la profondeur, givre, reflet aux angles rasants.
export default {
  id: 'glace',
  nom: 'Glace',
  motCle: 'Fresnel ice',
  explication: "Le code fêle la glace et la fait briller quand on la regarde de biais.",
  etiquettes: ['glace', 'hiver', 'gel', 'banquise', 'patinoire', 'froid', 'polaire', 'givre', 'cristal', 'bleu'],
  roles: ['eau', 'sol', 'roche', 'mur', 'toit', 'vitre'],
  cibles: ['eau'],
  niveau: 42,
  echelle: 2.4,        // mètres couverts par la texture
  relief: 0.012,      // mètres de creux au maximum
  parametres: [
    { id: 'givre', nom: "Givre", min: 0, max: 1, pas: 0.05, defaut: 0.4 },
    { id: 'fissures', nom: "Fêlures", min: 0, max: 1, pas: 0.05, defaut: 0.65 },
    { id: 'teinte', nom: "Bleu → vert", min: 0, max: 1, pas: 0.05, defaut: 0.2 },
    { id: 'relief', nom: "Relief", min: 0, max: 2, pas: 0.1, defaut: 1 },
  ],
  couche: { variation: 0.15 },
  anime: 'emission = vec3(0.30, 0.52, 0.80) * (0.015 + fresnel * 0.45) * (0.6 + 0.4 * coul.g);',
  glsl: /* glsl */`
uniform float uGivre;
uniform float uFissures;
uniform float uTeinte;
void matiere(vec2 uv, out vec3 couleur, out float alpha, out float hauteur, out float rugosite) {
  vec2 tordu = uv + (vec2(bruitFin(uv, vec2(6.0)), bruitFin(uv + 0.37, vec2(6.0))) - 0.5) * 0.07;
  float fond = bruitFin(tordu, vec2(4.0));
  float nuee = bruitFin(tordu + 0.5, vec2(11.0));
  // fêlures nettes en surface, et une seconde couche floue « sous » la glace
  float f1 = (1.0 - smoothstep(0.003, 0.018, cellules(tordu, vec2(4.0), 1.0).x)) * smoothstep(0.3, 0.55, bruitFin(uv + 0.6, vec2(5.0)));
  float f2 = (1.0 - smoothstep(0.0, 0.09, cellules(tordu + vec2(0.31, 0.17), vec2(9.0), 1.0).x)) * smoothstep(0.45, 0.7, bruitFin(uv + 0.2, vec2(6.0)));
  float felure = max(f1, f2 * 0.45) * uFissures;
  float grain = bruit(uv, vec2(300.0));
  float givre = smoothstep(0.78 - 0.45 * uGivre, 0.92 - 0.4 * uGivre, bruitFin(tordu + 0.13, vec2(7.0)) + (grain - 0.5) * 0.3) * step(0.001, uGivre);
  vec3 bulles = cellules(uv, vec2(55.0), 1.0);
  float bulle = step(0.88, bulles.y) * (1.0 - smoothstep(0.05, 0.14, bulles.z));

  vec3 sombre = mix(vec3(0.06, 0.24, 0.44), vec3(0.04, 0.30, 0.31), uTeinte);
  vec3 clair = mix(vec3(0.42, 0.70, 0.86), vec3(0.45, 0.76, 0.70), uTeinte);
  couleur = mix(sombre, clair, smoothstep(0.28, 0.75, fond * 0.65 + nuee * 0.35));
  couleur = mix(couleur, vec3(0.86, 0.95, 1.0), clamp(felure + bulle * 0.55, 0.0, 1.0));
  couleur = mix(couleur, vec3(0.83, 0.89, 0.96) * (0.9 + 0.2 * grain), givre * 0.9);

  alpha = 0.95;
  hauteur = 0.6 + (fond - 0.5) * 0.3 + (nuee - 0.5) * 0.12 - f1 * uFissures * 0.12 + givre * (grain * 0.2);
  rugosite = mix(0.07 + 0.08 * nuee, 0.7, givre) + felure * 0.1;
}
`,
};
