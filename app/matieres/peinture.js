// Peinture écaillée : une couche trouée et craquelée qui laisse voir le dessous.
function teinteVersRvb(t) {
  const f = (n) => { const k = (n + t / 30) % 12; return 0.45 - 0.15 * Math.max(-1, Math.min(k - 3, 9 - k, 1)); };
  return [f(0), f(8), f(4)];
}

export default {
  id: 'peinture',
  nom: 'Peinture écaillée',
  motCle: 'Peeling paint',
  explication: "Une couche de peinture que le code troue et craquelle pour donner de l'âge aux murs.",
  etiquettes: ['peinture', 'abandonné', 'vieux', 'usé', 'friche', 'plage', 'couleur', 'rétro', 'hanté'],
  roles: ['mur', 'boiserie', 'toit', 'metal'],
  cibles: ['mur'],
  niveau: 20,
  echelle: 2.3,        // mètres couverts par la texture
  relief: 0.006,      // mètres de creux au maximum
  parametres: [
    { id: 'usure', nom: "Usure", min: 0, max: 1, pas: 0.05, defaut: 0.5 },
    { id: 'teinte', nom: "Couleur de la peinture (°)", min: 0, max: 360, pas: 5, defaut: 180 },
    { id: 'relief', nom: "Épaisseur", min: 0, max: 2, pas: 0.1, defaut: 1 },
  ],
  couche: { garderRelief: 1, impregnation: 0.6 },   // les rainures du dessous restent visibles
  uniformes: (p, THREE) => ({ uUsure: p.usure, uCouleur: new THREE.Vector3(...teinteVersRvb(p.teinte)) }),
  glsl: /* glsl */`
uniform float uUsure;
uniform vec3 uCouleur;
void matiere(vec2 uv, out vec3 couleur, out float alpha, out float hauteur, out float rugosite) {
  vec2 tordu = uv + (vec2(bruit(uv, vec2(24.0)), bruit(uv + 0.37, vec2(24.0))) - 0.5) * 0.025;
  float grand = bruitFin(tordu, vec2(5.0, 4.0));
  float fil = bruit(tordu, vec2(36.0, 7.0));                    // les éclats suivent le fil du bois
  float fin = bruitFin(tordu, vec2(32.0, 32.0));
  float n = grand * 0.66 + fil * 0.17 + fin * 0.17;
  float seuil = mix(0.24, 0.66, uUsure);
  float bord = n - seuil;                                       // > 0 : il reste de la peinture
  float fissure = (1.0 - smoothstep(0.015, 0.06, craquelure(tordu, vec2(22.0, 16.0))))
                * smoothstep(0.16, 0.02, bord);
  float reste = smoothstep(-0.004, 0.006, bord) * (1.0 - fissure * 0.85);
  float levre = smoothstep(0.035, 0.0, abs(bord - 0.014)) * reste;   // bord qui se soulève, plus clair
  float ombre = smoothstep(-0.028, -0.003, bord) * (1.0 - smoothstep(-0.004, 0.006, bord));

  float salissure = bruitFin(uv, vec2(7.0, 3.0));
  vec3 peint = uCouleur * (0.85 + 0.3 * salissure) * (0.95 + 0.1 * fin);
  peint = mix(peint, peint * 1.35 + 0.08, levre);
  couleur = mix(peint, vec3(0.05, 0.035, 0.03), ombre);
  alpha = max(reste, ombre * 0.6);
  hauteur = reste * (0.55 + 0.45 * levre + 0.1 * fin);
  rugosite = mix(0.85, 0.48 + salissure * 0.25, reste);
}
`,
};
