import * as THREE from '../lib/three/three.module.js';

// Brume de hauteur partagée par tous les matériaux. Un effet ne fait que régler ces uniformes.
export function creerAtmosphere(texBruit) {
  const uniforms = {
    uBrume: { value: 0 },                               // densité (0 = aucune)
    uBrumeHauteur: { value: 1 },                        // hauteur caractéristique en mètres
    uBrumeCouleur: { value: new THREE.Color('#55679c') },
    uBrumeDerive: { value: 0 },                         // décalage animé = temps × vitesse
    uBruit: { value: texBruit },
    uLampes: { value: 0 },                              // 0 à 1 : lampes allumées (effet « lueur »)
    uOcc: { value: 0 },                                 // assombrissement de contact (effet « ombres »)
    uOccCarte: { value: texBruit },                     // carte des hauteurs vues de dessus, floutée
    uOccCadre: { value: new THREE.Vector3(0, 0, 24) },  // centre x, centre z, côté en mètres
  };
  return {
    uniforms,
    // Fait passer un matériau standard de Three.js dans la brume.
    brancher(materiau) {
      materiau.onBeforeCompile = (shader) => injecterBrume(shader, uniforms);
      materiau.customProgramCacheKey = () => 'brume';
      return materiau;
    },
    reinitialiser() { uniforms.uLampes.value = 0; uniforms.uOcc.value = 0; uniforms.uBrume.value = 0; uniforms.uBrumeHauteur.value = 1; uniforms.uBrumeDerive.value = 0; },
  };
}

export const BRUME_GLSL = /* glsl */`
uniform float uBrume;
uniform float uBrumeHauteur;
uniform vec3 uBrumeCouleur;
uniform float uBrumeDerive;
uniform float uLampes;
uniform sampler2D uBruit;
vec3 embrumer(vec3 couleur, vec3 pos) {
  if (uBrume <= 0.0) return couleur;
  float d = length(pos - cameraPosition);
  float H = uBrumeHauteur;
  float yc = max(cameraPosition.y, 0.0), yf = max(pos.y, 0.0);
  float moyenne = abs(yf - yc) > 0.02 ? H * (exp(-yc / H) - exp(-yf / H)) / (yf - yc) : exp(-yc / H);
  float n = texture2D(uBruit, pos.xz * 0.055 + vec2(uBrumeDerive, uBrumeDerive * 0.35)).r;
  float n2 = texture2D(uBruit, pos.xz * 0.13 - vec2(uBrumeDerive * 1.3, 0.0)).r;
  float paquets = smoothstep(0.25, 0.75, n * 0.65 + n2 * 0.35);
  float epaisseur = uBrume * d * (moyenne * (0.3 + 1.6 * paquets) + 0.045);
  return mix(couleur, uBrumeCouleur, min(1.0 - exp(-epaisseur), 0.9));
}
`;

// Ombres : 16 prises au lieu de 5, pour que les grands rayons de flou restent propres.
const OMBRES_GLSL = THREE.ShaderChunk.shadowmap_pars_fragment.replace(
  /shadow = \(\s*texture\( shadowMap, vec3\( shadowCoord\.xy \+ vogelDiskSample\( 0, 5[\s\S]*?\) \* 0\.2;/,
  `shadow = 0.0;
        for ( int i = 0; i < 16; i ++ ) shadow += texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( i, 16, phi ) * radius, shadowCoord.z ) );
        shadow *= 0.0625;`,
);

const OCCLUSION_GLSL = /* glsl */`
uniform float uOcc;
uniform sampler2D uOccCarte;
uniform vec3 uOccCadre;
float occlusion(vec3 pos) {
  if (uOcc <= 0.0) return 1.0;
  vec2 u = (pos.xz - uOccCadre.xy) / uOccCadre.z;
  float h = texture2D(uOccCarte, vec2(0.5 + u.x, 0.5 - u.y)).r * 8.0;
  // step : là où la carte est vide (le ciel, sous une île), rien ne doit s'assombrir
  return 1.0 - uOcc * 0.62 * smoothstep(0.05, 1.7, h - pos.y) * step(0.05, h);
}
`;

// Ce qui est nettement plus lumineux que le blanc est noté dans l'opacité (au-delà de 1) : le halo de la qualité
// « cinéma » en part. À l'écran, l'opacité est bornée à 1 et rien ne change.
const CHALEUR_GLSL = `#ifdef OPAQUE
  gl_FragColor.a = 1.0 + max(0.0, max(gl_FragColor.r, max(gl_FragColor.g, gl_FragColor.b)) - 1.5);
#endif
`;

export function injecterBrume(shader, uniforms) {
  Object.assign(shader.uniforms, uniforms);
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', '#include <common>\nvarying vec3 vMonde;')
    .replace('#include <project_vertex>', '#include <project_vertex>\nvMonde = (modelMatrix * vec4(transformed, 1.0)).xyz;');
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', '#include <common>\nvarying vec3 vMonde;\n' + BRUME_GLSL + OCCLUSION_GLSL)
    .replace('#include <shadowmap_pars_fragment>', OMBRES_GLSL)
    .replace('#include <tonemapping_fragment>', 'gl_FragColor.rgb = embrumer(gl_FragColor.rgb * occlusion(vMonde), vMonde);\n' + CHALEUR_GLSL + '#include <tonemapping_fragment>');
}
