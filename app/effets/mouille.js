// Sol mouillé : bitume granuleux et flaques qui renvoient le ciel et les lampes.
// Le reflet est simulé dans le shader (aucun second rendu de la scène) : chaque point du sol suit le
// rayon renvoyé et cherche s'il passe près d'un tube lumineux du thème (theme.reflets, 8 au plus).
// Le thème peut aussi préciser theme.sol.flaques = [[x, z, rayon]].
const DECLARATIONS = /* glsl */`
uniform float uMouille, uFlaques, uMouilleReflet, uMouilleGrain, uMouilleTemps;            // (uLampes est déclaré avec la brume)
uniform vec3 uFlaquesPos[8];
uniform vec3 uSegA[8], uSegB[8], uSegC[8];
uniform vec3 uCielHaut, uCielHorizon;
uniform sampler2D uBitumeC, uBitumeR;
float flaque(vec2 p) {
  float n = texture2D(uBruit, p * 0.083).r * 0.65 + texture2D(uBruit, p * 0.21 + 0.4).r * 0.35;
  float voulu = 0.0;
  for (int i = 0; i < 8; i++) if (uFlaquesPos[i].z > 0.0) voulu = max(voulu, 1.0 - smoothstep(0.4, 1.3, distance(p, uFlaquesPos[i].xy) / uFlaquesPos[i].z));
  float seuil = mix(0.80, 0.44, uFlaques);
  return smoothstep(seuil - 0.015, seuil + 0.025, n + voulu * 0.28 * min(uFlaques * 2.5, 1.0));
}
// Lumière vue dans la direction r depuis le point p : tubes du thème, d'autant plus flous que « flou » est grand.
vec3 lampesRefletees(vec3 p, vec3 r, float flou) {
  vec3 somme = vec3(0.0);
  for (int i = 0; i < 8; i++) {
    vec3 e = uSegB[i] - uSegA[i];
    float c = dot(e, e);
    if (c <= 0.0) continue;
    vec3 w = p - uSegA[i];
    float b = dot(r, e), d = dot(r, w), f = dot(e, w);
    float u = clamp((f - b * d) / max(c - b * b, 1e-4), 0.0, 1.0);
    vec3 q = uSegA[i] + e * u;
    float s = max(dot(q - p, r), 0.0);
    float ecart = length(p + r * s - q);
    float l = 0.09 + flou * (0.3 + s * 0.09);
    somme += uSegC[i] * exp(-ecart * ecart / (l * l)) / (1.0 + flou * 2.2);
  }
  return somme;
}
`;

const COULEUR = /* glsl */`
  vec2 p = vMonde.xz;
  float masque = masqueBalayage(uMouille);
  float eau = flaque(p);
  float grain = texture2D(uBitumeC, p * 0.6).r;
  float large = texture2D(uBruit, p * 0.047 + 0.2).r;
  // la valeur cuite est en linéaire après lecture : on la ramène autour de 1
  float detail = mix(1.0, clamp(grain * 4.2, 0.2, 2.2), uMouilleGrain) * (0.8 + 0.4 * large);
  vec3 sol = diffuseColor.rgb * detail * mix(0.62, 0.3, eau);
  diffuseColor.rgb = mix(diffuseColor.rgb, sol, masque);
  rugCouche = mix(rugCouche, mix(0.5, 0.12, eau), masque);
  if (uMouille > 0.0 && uMouille < 1.0) lueurCouche = max(lueurCouche, 1.0 - smoothstep(0.0, 0.03, abs(coordBalayage() - frontBalayage(uMouille))));
`;

const NORMALE = /* glsl */`
  vec2 p = vMonde.xz;
  vec2 pente = (texture2D(uBitumeR, p * 0.6).xy * 2.0 - 1.0) * uMouilleGrain * (1.0 - flaque(p) * 0.96) * masqueBalayage(uMouille);
  normal = normalize(normal + (viewMatrix * vec4(pente.x, 0.0, pente.y, 0.0)).xyz);
`;

const EMISSIF = /* glsl */`
  vec2 p = vMonde.xz;
  float masque = masqueBalayage(uMouille);
  if (masque > 0.0) {
    float eau = flaque(p);
    float t = uMouilleTemps;
    vec2 ride = vec2(texture2D(uBruit, p * 0.55 + vec2(t * 0.02, t * 0.013)).r, texture2D(uBruit, p * 0.55 - vec2(t * 0.017, t * 0.022) + 0.5).r) - 0.5;
    vec2 rugueux = (texture2D(uBitumeR, p * 0.6).xy - 0.5) * (1.0 - eau);
    vec3 n = normalize(vec3(ride.x * 0.07 * eau + rugueux.x * 0.35, 1.0, ride.y * 0.07 * eau + rugueux.y * 0.35));
    vec3 vue = normalize(cameraPosition - vMonde);
    vec3 r = reflect(-vue, n);
    r.y = abs(r.y);
    float fresnel = pow(1.0 - clamp(dot(vue, n), 0.0, 1.0), 3.0);
    vec3 ciel = mix(uCielHorizon * 1.25, uCielHaut * 0.9, smoothstep(0.03, 0.55, r.y));
    ciel += uCielHorizon * 0.6 * smoothstep(0.45, 0.75, texture2D(uBruit, r.xz / (r.y + 0.3) * 0.2).r);
    vec3 lampes = lampesRefletees(vMonde, r, mix(1.0, 0.0, eau)) * (0.55 + 0.75 * uLampes);
    vec3 reflet = ciel * (0.04 + 0.9 * fresnel) * mix(0.12, 1.0, eau) + lampes * mix(0.22, 0.9, eau);
    totalEmissiveRadiance += reflet * uMouilleReflet * masque;
  }
`;

export default {
  id: 'mouille',
  nom: 'Sol mouillé',
  motCle: 'Wet surface shader',
  explication: 'Le code creuse des flaques et calcule, point par point, quelle lumière elles renvoient.',
  parametres: [
    { id: 'flaques', nom: 'Flaques', min: 0, max: 1, pas: 0.05, defaut: 0.55 },
    { id: 'reflet', nom: 'Force des reflets', min: 0, max: 1.5, pas: 0.05, defaut: 1 },
    { id: 'grain', nom: 'Grain du bitume', min: 0, max: 1, pas: 0.05, defaut: 0.7 },
    { id: 'ondes', nom: "Mouvement de l'eau", min: 0, max: 1, pas: 0.05, defaut: 0.35 },
  ],
  roles: ['sol'],
  niveau: 15,
  balayage: true,

  installer(ctx, p) {
    const { THREE, ciel, theme } = ctx;
    const bitume = ctx.cuireMatiere('bitume');
    const V = (a) => new THREE.Vector3(...a);
    const reflets = theme.reflets ?? [];
    const flaques = theme.sol?.flaques ?? [];
    const huit = (f) => Array.from({ length: 8 }, (_, i) => f(i));
    const uniforms = {
      uMouille: { value: 0 }, uFlaques: { value: p.flaques }, uMouilleReflet: { value: p.reflet }, uMouilleGrain: { value: p.grain },
      uMouilleTemps: { value: 0 }, uLampes: ctx.atmosphere.uLampes,
      uFlaquesPos: { value: huit((i) => V(flaques[i] ?? [0, 0, 0])) },
      uSegA: { value: huit((i) => V(reflets[i]?.a ?? [0, 0, 0])) },
      uSegB: { value: huit((i) => V(reflets[i]?.b ?? [0, 0, 0])) },
      uSegC: { value: huit((i) => { const c = new THREE.Color(reflets[i]?.couleur ?? '#000000').multiplyScalar(reflets[i]?.force ?? 1); return new THREE.Vector3(c.r, c.g, c.b); }) },
      uCielHaut: { value: ciel?.haut ?? new THREE.Color('#0b1233') },
      uCielHorizon: { value: ciel?.horizon ?? new THREE.Color('#364a86') },
      uBitumeC: { value: bitume.couleur }, uBitumeR: { value: bitume.relief },
    };
    const greffe = ctx.ajouterGreffe('sol', { cle: 'mouille', niveau: this.niveau, uniforms, declarations: DECLARATIONS, couleur: COULEUR, normale: NORMALE, emissif: EMISSIF });
    return { uniforms, greffe, bitume };
  },
  mettreAJour({ uniforms }, { dosage, parametres, t }) {
    uniforms.uMouille.value = dosage;
    uniforms.uMouilleTemps.value = t * (0.2 + parametres.ondes * 2.5);
  },
  liberer(etat) {
    etat.greffe.retirer();
    etat.bitume.liberer();
  },
};
