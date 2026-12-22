import * as THREE from '../lib/three/three.module.js';
import { BRUIT_GLSL } from './bruit.js';

const SOMMET = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';

// Calcule une matière procédurale UNE fois. spec.glsl doit définir :
//   void matiere(vec2 uv, out vec3 couleur, out float alpha, out float hauteur, out float rugosite)
// couleur en valeurs d'écran (sRGB), alpha = couverture, hauteur 0..1, uv 0..1 raccordable.
export function cuireMatiere(renderer, spec, qualite) {
  const { glsl, uniforms = {}, echelle = 1, relief = 0.01 } = spec;
  const taille = spec.taille ?? qualite.texture;
  // gLueur : une matière lumineuse y écrit, point par point, ce qui s'éclaire (rangé dans le canal bleu du relief).
  const commun = 'precision highp float;\nvarying vec2 vUv;\nfloat gLueur = 0.0;\n' + BRUIT_GLSL + glsl;
  const passeCouleur = commun + `
    void main() {
      vec3 c; float a, h, r;
      matiere(vUv, c, a, h, r);
      gl_FragColor = vec4(pow(clamp(c, 0.0, 1.0), vec3(2.2)), clamp(a, 0.0, 1.0));
    }`;
  const passeRelief = commun + `
    void main() {
      vec3 c; float a, h, r, hx, hy;
      float pas = 1.0 / ${taille.toFixed(1)};
      matiere(vUv + vec2(pas, 0.0), c, a, hx, r);
      matiere(vUv + vec2(0.0, pas), c, a, hy, r);
      matiere(vUv, c, a, h, r);
      float force = ${(relief / (echelle / taille)).toFixed(5)};
      vec3 n = normalize(vec3((h - hx) * force, (h - hy) * force, 1.0));
      gl_FragColor = vec4(n.xy * 0.5 + 0.5, clamp(gLueur, 0.0, 1.0), clamp(r, 0.04, 1.0));
    }`;

  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const geometrie = new THREE.PlaneGeometry(2, 2);
  const ancienne = renderer.getRenderTarget();
  const cibles = [passeCouleur, passeRelief].map((fragmentShader, i) => {
    const cible = new THREE.WebGLRenderTarget(taille, taille, {
      depthBuffer: false,
      generateMipmaps: true,
      minFilter: THREE.LinearMipmapLinearFilter,
      magFilter: THREE.LinearFilter,
      wrapS: THREE.RepeatWrapping,
      wrapT: THREE.RepeatWrapping,
      colorSpace: i === 0 ? THREE.SRGBColorSpace : THREE.NoColorSpace,
    });
    cible.texture.anisotropy = qualite.anisotropie;
    const materiau = new THREE.ShaderMaterial({ vertexShader: SOMMET, fragmentShader, uniforms, depthTest: false, depthWrite: false, blending: THREE.NoBlending });
    const scene = new THREE.Scene();
    scene.add(new THREE.Mesh(geometrie, materiau));
    renderer.setRenderTarget(cible);
    renderer.render(scene, camera);
    materiau.dispose();
    return cible;
  });
  renderer.setRenderTarget(ancienne);
  geometrie.dispose();
  return {
    couleur: cibles[0].texture,
    relief: cibles[1].texture,
    echelle,
    liberer() { cibles.forEach((c) => c.dispose()); },
  };
}
