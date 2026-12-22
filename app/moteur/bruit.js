import * as THREE from '../lib/three/three.module.js';
import { creerAlea } from './aleatoire.js';

// Bruit GLSL périodique (textures raccordables), à disposition de toutes les cuissons.
export const BRUIT_GLSL = /* glsl */`
float hasard(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}
// Bruit de valeur : uv dans [0,1], per = nombre de cases (entier) sur chaque axe.
float bruit(vec2 uv, vec2 per) {
  vec2 x = uv * per, i = floor(x), f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  float a = hasard(mod(i, per)), b = hasard(mod(i + vec2(1.0, 0.0), per));
  float c = hasard(mod(i + vec2(0.0, 1.0), per)), d = hasard(mod(i + 1.0, per));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}
float bruitFin(vec2 uv, vec2 per) {
  float s = 0.0, a = 0.5;
  for (int i = 0; i < 4; i++) { s += a * bruit(uv, per); per *= 2.0; a *= 0.5; }
  return s / 0.9375;
}
// Cellules (Voronoï) : distance au bord de la cellule la plus proche, pour les craquelures.
float craquelure(vec2 uv, vec2 per) {
  vec2 x = uv * per, i = floor(x), f = fract(x);
  float d1 = 8.0, d2 = 8.0;
  for (int j = -1; j <= 1; j++) for (int k = -1; k <= 1; k++) {
    vec2 v = vec2(float(k), float(j));
    vec2 c = mod(i + v, per);
    vec2 pt = v + vec2(hasard(c), hasard(c + 17.3)) - f;
    float d = length(pt);
    if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) { d2 = d; }
  }
  return d2 - d1;
}
// Cellules détaillées : x = distance au bord (en cases), y = numéro tiré au hasard, z = distance au centre.
// desordre : 0 = quadrillage, 1 = cailloux très irréguliers.
vec3 cellules(vec2 uv, vec2 per, float desordre) {
  vec2 x = uv * per, i = floor(x), f = fract(x), mv = vec2(0.0), mr = vec2(0.0);
  float md = 8.0, bord = 8.0;
  for (int j = -1; j <= 1; j++) for (int k = -1; k <= 1; k++) {
    vec2 v = vec2(float(k), float(j)), c = mod(i + v, per);
    vec2 r = v + 0.5 + (vec2(hasard(c), hasard(c + 17.3)) - 0.5) * desordre - f;
    float d = dot(r, r);
    if (d < md) { md = d; mr = r; mv = v; }
  }
  for (int j = -2; j <= 2; j++) for (int k = -2; k <= 2; k++) {
    vec2 v = mv + vec2(float(k), float(j)), c = mod(i + v, per);
    vec2 r = v + 0.5 + (vec2(hasard(c), hasard(c + 17.3)) - 0.5) * desordre - f;
    if (dot(r - mr, r - mr) > 1e-5) bord = min(bord, dot(0.5 * (mr + r), normalize(r - mr)));
  }
  return vec3(bord, hasard(mod(i + mv, per) + 5.7), sqrt(md));
}
`;

// Petite texture de bruit raccordable, calculée une fois, pour les effets continus (brume, nuages).
export function textureBruit(taille = 256) {
  const alea = creerAlea('texture-bruit');
  const somme = new Float32Array(taille * taille);
  for (const [cases, poids] of [[4, 0.5], [8, 0.27], [16, 0.15], [32, 0.08]]) {
    const g = Float32Array.from({ length: cases * cases }, alea);
    const lire = (x, y) => g[(y % cases) * cases + (x % cases)];
    for (let y = 0; y < taille; y++) for (let x = 0; x < taille; x++) {
      const px = x / taille * cases, py = y / taille * cases;
      const ix = Math.floor(px), iy = Math.floor(py);
      let fx = px - ix, fy = py - iy;
      fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
      const haut = lire(ix, iy) * (1 - fx) + lire(ix + 1, iy) * fx;
      const bas = lire(ix, iy + 1) * (1 - fx) + lire(ix + 1, iy + 1) * fx;
      somme[y * taille + x] += poids * (haut * (1 - fy) + bas * fy);
    }
  }
  const data = new Uint8Array(taille * taille * 4);
  for (let i = 0; i < somme.length; i++) data.fill(Math.round(somme[i] * 255), i * 4, i * 4 + 4);
  const t = new THREE.DataTexture(data, taille, taille);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}
