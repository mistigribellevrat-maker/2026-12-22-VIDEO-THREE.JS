// Bitume gris neutre (l'effet « mouille » le teinte avec la couleur du sol).
export default {
  id: 'bitume',
  nom: 'Bitume',
  motCle: 'Procedural asphalt',
  explication: "Le code sème des gravillons et fend le bitume.",
  etiquettes: ['bitume', 'route', 'rue', 'ville', 'parking', 'course', 'gris'],
  roles: ['sol'],
  niveau: 15.7,
  echelle: 1.7,        // mètres couverts par la texture
  relief: 0.012,      // mètres de creux au maximum
  parametres: [
    { id: 'fissures', nom: "Fissures", min: 0, max: 1, pas: 0.05, defaut: 1 },
    { id: 'gravillons', nom: "Gravillons clairs", min: 0, max: 1, pas: 0.05, defaut: 1 },
  ],
  effet: 'mouille',
  glsl: /* glsl */`
uniform float uFissures;
uniform float uGravillons;
void matiere(vec2 uv, out vec3 couleur, out float alpha, out float hauteur, out float rugosite) {
  float masse = bruitFin(uv, vec2(5.0));
  float grain = bruit(uv, vec2(170.0));
  float gravier = craquelure(uv, vec2(62.0));
  float clair = uGravillons * step(0.8, bruit(uv, vec2(62.0))) * smoothstep(0.05, 0.3, gravier);
  float fissure = (1.0 - smoothstep(0.01, 0.06, craquelure(uv + (vec2(bruitFin(uv, vec2(6.0)), bruitFin(uv + 0.3, vec2(6.0))) - 0.5) * 0.12, vec2(3.0))))
                * smoothstep(0.45, 0.65, bruitFin(uv + 0.7, vec2(4.0)));
  fissure *= uFissures;
  float v = 0.42 + masse * 0.3 + (grain - 0.5) * 0.35 + clair * 0.35 - fissure * 0.35;
  couleur = vec3(v);      // gris neutre : la teinte vient de la couleur du sol
  alpha = 1.0;
  hauteur = 0.4 + gravier * 0.35 + grain * 0.2 - fissure * 0.4;
  rugosite = 0.6;
}
`,
};
