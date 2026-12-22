// Terre et petits cailloux (effet « terrain »).
export default {
  id: 'terre',
  nom: 'Terre',
  motCle: 'Procedural dirt',
  explication: "Le code mélange de la terre et des petits cailloux.",
  etiquettes: ['terre', 'boue', 'chemin', 'campagne', 'ferme', 'mars', 'marron'],
  roles: ['sol', 'roche'],
  cibles: ['sol'],
  niveau: 15.6,
  echelle: 1.6,        // mètres couverts par la texture
  relief: 0.025,      // mètres de creux au maximum
  parametres: [
    { id: 'cailloux', nom: "Cailloux", min: 0, max: 1, pas: 0.05, defaut: 0.5 },
    { id: 'rouge', nom: "Brune → rouge", min: 0, max: 1, pas: 0.05, defaut: 0 },
  ],
  effet: 'terrain',
  glsl: /* glsl */`
uniform float uCailloux;
uniform float uRouge;
void matiere(vec2 uv, out vec3 couleur, out float alpha, out float hauteur, out float rugosite) {
  float masse = bruitFin(uv, vec2(7.0));
  float grain = bruit(uv, vec2(130.0));
  float bord = craquelure(uv, vec2(24.0));
  float caillou = step(0.62 - (uCailloux - 0.5) * 0.48, bruit(uv, vec2(24.0))) * smoothstep(0.08, 0.3, bord);
  couleur = mix(vec3(0.27, 0.18, 0.11), vec3(0.53, 0.39, 0.24), masse) * (0.82 + 0.36 * grain);
  couleur = mix(couleur, vec3(0.60, 0.55, 0.47) * (0.8 + 0.4 * grain), caillou);
  couleur = mix(couleur, couleur * vec3(1.35, 0.8, 0.65), uRouge);
  alpha = 1.0;
  hauteur = masse * 0.4 + grain * 0.15 + caillou * 0.45;
  rugosite = 0.92;
}
`,
};
