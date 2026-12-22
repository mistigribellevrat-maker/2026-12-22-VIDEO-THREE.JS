// Eau animée : vaguelettes calculées et ciel simulé qui se reflète (aucun reflet du décor).
const DECLARATIONS = /* glsl */`
uniform float uEau, uEauForce, uEauTaille, uEauReflet, uEauTemps;
uniform float uEauJour;
uniform vec3 uEauHaut, uEauHorizon, uEauAstre, uEauCouleurAstre;
float houle(vec2 p) {
  float t = uEauTemps;
  return sin(dot(p, vec2(0.9, 0.44)) * 7.0 - t * 2.3) * 0.22
       + sin(dot(p, vec2(-0.55, 0.83)) * 11.0 - t * 3.1) * 0.13
       + texture2D(uBruit, p * 0.21 + vec2(t * 0.035, t * 0.021)).r * 2.3
       + texture2D(uBruit, p * 0.47 - vec2(t * 0.047, -t * 0.03)).r * 1.1 * 0.55 * (1.0 - uEauJour);
}
`;

const NORMALE = /* glsl */`
  float masque = masqueBalayage(uEau);
  vec2 p = vMonde.xz / uEauTaille;
  float pas = 0.05;
  float h = houle(p);
  vec2 pente = vec2(houle(p + vec2(pas, 0.0)) - h, houle(p + vec2(0.0, pas)) - h) / pas;
  vec3 nm = normalize(vec3(-pente.x * uEauForce * mix(0.11, 0.055, uEauJour), 1.0, -pente.y * uEauForce * mix(0.11, 0.055, uEauJour)));
  normal = normalize(mix(normal, (viewMatrix * vec4(nm, 0.0)).xyz, masque));
`;

const EMISSIF = /* glsl */`
  float masque = masqueBalayage(uEau);
  vec2 p = vMonde.xz / uEauTaille;
  float pas = 0.05;
  float h = houle(p);
  vec2 pente = vec2(houle(p + vec2(pas, 0.0)) - h, houle(p + vec2(0.0, pas)) - h) / pas;
  vec3 nm = normalize(vec3(-pente.x * uEauForce * mix(0.11, 0.055, uEauJour), 1.0, -pente.y * uEauForce * mix(0.11, 0.055, uEauJour)));
  vec3 vue = normalize(cameraPosition - vMonde);
  vec3 r = reflect(-vue, nm);
  r.y = abs(r.y);
  vec3 ciel = mix(uEauHorizon * 1.1, uEauHaut * 0.8, smoothstep(0.02, 0.6, r.y));
  float nuees = smoothstep(0.45, 0.75, texture2D(uBruit, r.xz / (r.y + 0.35) * mix(0.23, 0.11, uEauJour)).r);
  ciel += uEauHorizon * nuees * mix(0.25, 0.2, uEauJour);
  float a = max(dot(r, uEauAstre), 0.0);
  ciel += uEauCouleurAstre * (pow(a, 600.0) * mix(2.2, 0.8, uEauJour) + pow(a, 60.0) * mix(0.25, 0.1, uEauJour));
  float fresnel = mix(0.08, 0.16, uEauJour) + mix(0.92, 0.5, uEauJour) * pow(1.0 - clamp(dot(vue, nm), 0.0, 1.0), 3.0);
  totalEmissiveRadiance += ciel * fresnel * uEauReflet * masque;
`;

export default {
  id: 'eau',
  nom: 'Eau vivante',
  motCle: 'Water shader',
  explication: "Le code fait onduler la surface et calcule le reflet du ciel selon l'angle de vue.",
  parametres: [
    { id: 'vagues', nom: 'Force des vagues', min: 0, max: 1, pas: 0.05, defaut: 0.45 },
    { id: 'taille', nom: 'Taille des vagues', min: 0.5, max: 2, pas: 0.1, defaut: 1 },
    { id: 'reflet', nom: 'Reflet du ciel', min: 0, max: 1, pas: 0.05, defaut: 0.7 },
    { id: 'vitesse', nom: 'Vitesse', min: 0, max: 1, pas: 0.05, defaut: 0.4 },
  ],
  roles: ['eau'],
  niveau: 40,
  balayage: true,

  installer(ctx) {
    const { THREE, ciel } = ctx;
    const uniforms = {
      uEau: { value: 0 }, uEauForce: { value: 0 }, uEauTaille: { value: 1 }, uEauReflet: { value: 0 }, uEauTemps: { value: 0 },
      uEauJour: { value: ciel && !ciel.nuit ? 1 : 0 },
      uEauHaut: { value: ciel?.haut ?? new THREE.Color('#0b1233') },
      uEauHorizon: { value: ciel?.horizon ?? new THREE.Color('#364a86') },
      uEauAstre: { value: ciel?.astre ?? new THREE.Vector3(0, 1, 0) },
      uEauCouleurAstre: { value: ciel?.couleurAstre ?? new THREE.Color('#c8d8ff') },
    };
    const greffe = ctx.ajouterGreffe('eau', {
      cle: 'eau', niveau: this.niveau, uniforms, declarations: DECLARATIONS,
      couleur: 'diffuseColor.rgb *= 1.0 - mix(0.65, 0.35, uEauJour) * masqueBalayage(uEau); rugCouche = mix(rugCouche, 0.12, masqueBalayage(uEau));\n'
        + 'if (uEau > 0.0 && uEau < 1.0) lueurCouche = max(lueurCouche, 1.0 - smoothstep(0.0, 0.03, abs(coordBalayage() - frontBalayage(uEau))));',
      normale: NORMALE, emissif: EMISSIF,
    });
    return { uniforms, greffe, force: ciel && !ciel.nuit ? 0.6 : 1 };   // ciel de jour : bien plus clair
  },
  mettreAJour({ uniforms, force }, { dosage, parametres, t }) {
    uniforms.uEau.value = dosage;
    uniforms.uEauForce.value = parametres.vagues;
    uniforms.uEauTaille.value = parametres.taille;
    uniforms.uEauReflet.value = parametres.reflet * force;
    uniforms.uEauTemps.value = t * (0.3 + parametres.vitesse * 1.7);
  },
  liberer(etat) { etat.greffe.retirer(); },
};
