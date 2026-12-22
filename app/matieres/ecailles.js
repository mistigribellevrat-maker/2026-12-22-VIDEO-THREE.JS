// Peau d'écailles, presque blanche : la couleur vient du personnage (couleurs par sommet).
export default {
  id: 'ecailles',
  nom: 'Écailles',
  motCle: 'Procedural scales',
  explication: "Le code pave la peau de petites plaques bombées, toutes différentes.",
  etiquettes: ['écailles', 'dinosaure', 'dragon', 'reptile', 'serpent', 'peau'],
  roles: ['creature'],
  cibles: ['creature'],
  niveau: 25,
  echelle: 1,
  relief: 0.018,
  parametres: [
    { id: 'taille', nom: 'Taille des écailles', min: 0, max: 1, pas: 0.05, defaut: 0.4 },
    { id: 'contraste', nom: 'Contraste', min: 0, max: 1, pas: 0.05, defaut: 0.6 },
    { id: 'relief', nom: 'Relief', min: 0, max: 2, pas: 0.1, defaut: 1 },
  ],
  uniformes: (v) => ({ uCases: Math.round(26 - v.taille * 16), uContraste: v.contraste }),
  glsl: /* glsl */`
uniform float uCases;
uniform float uContraste;
void matiere(vec2 uv, out vec3 couleur, out float alpha, out float hauteur, out float rugosite) {
  vec3 g = cellules(uv, vec2(uCases), 0.75);          // grandes plaques
  vec3 p = cellules(uv, vec2(uCases * 3.0), 0.8);     // grains entre elles
  float grande = step(0.42, g.y);
  float bombe = mix(smoothstep(0.0, 0.3, p.x) * 0.45, smoothstep(0.0, 0.32, g.x), grande);
  float grain = bruit(uv, vec2(90.0)), masse = bruitFin(uv, vec2(5.0));
  float clair = mix(1.0, 0.5 + 0.55 * bombe, uContraste) * (0.84 + 0.16 * mix(p.y, g.y, grande)) * (0.86 + 0.2 * masse);
  couleur = vec3(clair) * mix(vec3(1.0, 0.95, 0.9), vec3(0.96, 1.0, 1.0), masse);
  alpha = 1.0;
  hauteur = bombe * 0.85 + grain * 0.08;
  rugosite = mix(0.85, 0.46 + 0.14 * grain, bombe);
}
`,
};
