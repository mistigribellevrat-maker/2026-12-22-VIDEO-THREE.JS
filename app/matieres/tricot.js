// Tricot : rangs de mailles en V, presque blancs (la couleur vient du vêtement).
export default {
  id: 'tricot',
  nom: 'Tricot',
  motCle: 'Procedural knit',
  explication: "Le code tricote des rangs de mailles en V, fil par fil.",
  etiquettes: ['tricot', 'laine', 'tissu', 'vêtement', 'peluche', 'doudou'],
  roles: ['tissu'],
  cibles: ['tissu'],
  niveau: 26,
  echelle: 0.3,
  relief: 0.006,
  parametres: [
    { id: 'mailles', nom: 'Mailles par rang', min: 8, max: 24, pas: 2, defaut: 14 },
    { id: 'relief', nom: 'Relief', min: 0, max: 2, pas: 0.1, defaut: 1 },
  ],
  glsl: /* glsl */`
uniform float uMailles;
void matiere(vec2 uv, out vec3 couleur, out float alpha, out float hauteur, out float rugosite) {
  vec2 x = uv * vec2(uMailles, uMailles);
  float cote = abs(fract(x.x) - 0.5) * 2.0;            // 0 au creux du V, 1 entre deux colonnes
  float rang = fract(x.y - cote * 0.55);
  float fil = sin(3.14159 * rang) * sqrt(max(sin(3.14159 * clamp(cote, 0.02, 0.98)), 0.0));
  float brin = 0.5 + 0.5 * sin((rang * 3.0 + cote * 2.0) * 6.28318);
  float peluche = bruit(uv, vec2(110.0));
  couleur = vec3(0.66 + 0.38 * smoothstep(0.0, 0.7, fil)) * (0.9 + 0.06 * brin + 0.08 * peluche);
  alpha = 1.0;
  hauteur = fil * 0.85 + brin * 0.08 + peluche * 0.07;
  rugosite = 0.95;
}
`,
};
