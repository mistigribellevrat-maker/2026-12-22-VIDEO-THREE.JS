// Planches à veines, nœuds et clous (montrées par l'effet « bois »).
export default {
  id: 'planches',
  nom: 'Planches',
  motCle: 'Procedural wood planks',
  explication: "Le code dessine des planches, leurs veines, leurs nœuds et leurs clous.",
  etiquettes: ['bois', 'planches', 'rustique', 'cabane', 'ferme', 'western', 'pirate', 'parquet', 'forêt', 'marron'],
  roles: ['mur', 'sol', 'toit', 'boiserie'],
  cibles: ['mur'],
  niveau: 10,
  echelle: 1.76,        // mètres couverts par la texture
  relief: 0.016,      // mètres de creux au maximum
  parametres: [
    { id: 'largeur', nom: "Largeur des planches (cm)", min: 12, max: 36, pas: 2, defaut: 22 },
    { id: 'veines', nom: "Force des veines", min: 0, max: 1, pas: 0.05, defaut: 0.8 },
    { id: 'teinte', nom: "Bois clair → bois sombre", min: 0, max: 1, pas: 0.05, defaut: 0.2 },
    { id: 'relief', nom: "Relief", min: 0, max: 2, pas: 0.1, defaut: 1 },
  ],
  effet: 'bois',          // déjà montrée par cet effet : pas d'effet séparé
  uniformes: (p) => ({ uNombre: Math.round(176 / p.largeur), uVeines: p.veines, uTeinte: p.teinte }),
  glsl: /* glsl */`
uniform float uNombre;   // planches par répétition
uniform float uVeines;
uniform float uTeinte;
void matiere(vec2 uv, out vec3 couleur, out float alpha, out float hauteur, out float rugosite) {
  float x = uv.x * uNombre;
  float id = mod(floor(x), uNombre);
  float fx = fract(x);
  float h1 = hasard(vec2(id, 3.1)), h2 = hasard(vec2(id, 9.7));
  float y = fract(uv.y + h1);
  float largeurM = 1.76 / uNombre;
  float bordM = min(fx, 1.0 - fx) * largeurM;                  // distance au bord de planche, en mètres
  float boutM = min(y, 1.0 - y) * 1.76;                        // distance au joint en bout
  float joint = min(smoothstep(0.003, 0.011, bordM), smoothstep(0.003, 0.009, boutM));

  // veines : lignes de niveau d'un bruit étiré dans le sens du fil
  float torsion = bruit(uv + h2, vec2(uNombre, 3.0)) * 0.9 + bruit(uv, vec2(uNombre * 4.0, 8.0)) * 0.22;
  vec2 noeud = vec2(0.3 + 0.4 * h2, hasard(vec2(id, 5.0)));
  vec2 dn = vec2((fx - noeud.x) * largeurM, (fract(uv.y - noeud.y + 0.5) - 0.5) * 1.76 * 0.35);
  float presence = step(0.45, hasard(vec2(id, 21.0)));
  float rn = length(dn);
  float tourbillon = presence * exp(-rn * 28.0);
  float anneaux = fract(fx * 3.2 + torsion * 3.0 + tourbillon * 4.0 + h1 * 7.0);
  float veine = pow(1.0 - abs(anneaux - 0.5) * 2.0, 4.0);
  float fibres = bruit(uv, vec2(uNombre * 38.0, 14.0));
  float taches = bruitFin(uv, vec2(5.0, 5.0));

  vec3 clair = mix(vec3(0.78, 0.59, 0.39), vec3(0.45, 0.34, 0.25), uTeinte);
  vec3 fonce = mix(vec3(0.46, 0.29, 0.17), vec3(0.16, 0.11, 0.08), uTeinte);
  couleur = mix(clair, fonce, clamp(veine * uVeines + (fibres - 0.5) * 0.7 * uVeines, 0.0, 1.0));
  couleur *= 0.76 + 0.48 * h2;
  couleur = mix(couleur, vec3(0.34, 0.33, 0.31), smoothstep(0.45, 0.8, taches) * 0.4);   // grisaille du temps
  float coeur = presence * (1.0 - smoothstep(0.008, 0.022, rn));
  couleur = mix(couleur, fonce * 0.45, coeur);
  couleur *= mix(0.16, 1.0, joint);

  // des clous sur une planche sur trois seulement, sinon le motif se voit
  float clou = step(0.66, hasard(vec2(id, 33.0))) * (1.0 - smoothstep(0.006, 0.01, length(vec2((abs(fx - 0.5) - 0.28) * largeurM, boutM - 0.055))));
  couleur = mix(couleur, vec3(0.13, 0.12, 0.13), clou);

  alpha = 1.0;
  float arrondi = smoothstep(0.0, 0.03, bordM);
  hauteur = joint * (0.55 + 0.25 * arrondi + 0.14 * h1) - veine * 0.09 * uVeines + fibres * 0.06 + clou * 0.2;
  rugosite = 0.62 + 0.25 * (1.0 - joint) + taches * 0.15 - veine * 0.08 - clou * 0.3;
}
`,
};
