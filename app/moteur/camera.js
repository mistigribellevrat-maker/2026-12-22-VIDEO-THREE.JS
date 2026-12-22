import * as THREE from '../lib/three/three.module.js';
import { adoucir, borner } from './chronologie.js';

const a = new THREE.Vector3(), b = new THREE.Vector3(), cible = new THREE.Vector3();

// Un plan caméra = un mouvement lent entre « de » et « a » sur la durée du plan.
export function placerCamera(camera, vue, avancement) {
  const k = 0.5 * avancement + 0.5 * adoucir(borner(avancement));
  const fin = vue.a ?? vue.de;
  camera.position.copy(a.fromArray(vue.de.position).lerp(b.fromArray(fin.position), k));
  cible.copy(a.fromArray(vue.de.cible).lerp(b.fromArray(fin.cible), k));
  camera.fov = vue.de.fov + ((fin.fov ?? vue.de.fov) - vue.de.fov) * k;
  camera.lookAt(cible);
  camera.updateProjectionMatrix();
  // Où se fait la mise au point (qualité « cinéma ») : « foyer » du plan, sinon le point visé.
  return vue.foyer ? cible.fromArray(vue.foyer) : cible;
}
