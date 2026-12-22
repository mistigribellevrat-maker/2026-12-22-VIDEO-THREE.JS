import * as THREE from '../lib/three/three.module.js';

// Coordonnées de texture en MÈTRES (attribut « uvm »). « fil » = axe des veines du bois ('x', 'y' ou 'z').
export function uvMetres(geometrie, fil = 'y') {
  const g = geometrie.index ? geometrie.toNonIndexed() : geometrie;
  if (!g.attributes.normal) g.computeVertexNormals();
  const p = g.attributes.position, n = g.attributes.normal;
  const uvm = new Float32Array(p.count * 2);
  const axeFil = 'xyz'.indexOf(fil);
  for (let i = 0; i < p.count; i += 3) {
    // Une seule projection par triangle : celle de la face.
    const nx = Math.abs(n.getX(i) + n.getX(i + 1) + n.getX(i + 2));
    const ny = Math.abs(n.getY(i) + n.getY(i + 1) + n.getY(i + 2));
    const nz = Math.abs(n.getZ(i) + n.getZ(i + 1) + n.getZ(i + 2));
    const face = nx >= ny && nx >= nz ? 0 : ny >= nz ? 1 : 2;
    const autres = [0, 1, 2].filter((a) => a !== face);
    const v = autres.includes(axeFil) ? axeFil : autres[1];
    const u = autres.find((a) => a !== v);
    for (let k = i; k < i + 3; k++) {
      uvm[k * 2] = p.getComponent(k, u);
      uvm[k * 2 + 1] = p.getComponent(k, v);
    }
  }
  g.setAttribute('uvm', new THREE.BufferAttribute(uvm, 2));
  return g;
}

export const boite = (l, h, p, fil = 'y') => uvMetres(new THREE.BoxGeometry(l, h, p), fil);

// Rocher à facettes. Les sommets partagés restent soudés (déplacement fonction de la position).
export function rocher(alea, detail = 1) {
  const g = new THREE.IcosahedronGeometry(1, detail);
  const p = g.attributes.position;
  const graine = alea() * 100;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const s = Math.sin(x * 12.9898 + y * 78.233 + z * 37.719 + graine) * 43758.5453;
    const k = 0.75 + 0.45 * (s - Math.floor(s));
    p.setXYZ(i, x * k, y * k, z * k);
  }
  g.computeVertexNormals();
  return uvMetres(g, 'y');
}

// Tronc ou branche : cylindre effilé entre deux points, veines dans la longueur.
export function branche(a, b, rayonA, rayonB, cotes = 7) {
  const axe = new THREE.Vector3().subVectors(b, a);
  const longueur = axe.length();
  const g = new THREE.CylinderGeometry(rayonB, rayonA, longueur, cotes, 1, false);
  const uv = g.attributes.uv;
  const uvm = new Float32Array(uv.count * 2);
  for (let i = 0; i < uv.count; i++) {
    uvm[i * 2] = uv.getX(i) * Math.PI * (rayonA + rayonB);
    uvm[i * 2 + 1] = uv.getY(i) * longueur;
  }
  g.setAttribute('uvm', new THREE.BufferAttribute(uvm, 2));
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), axe.normalize()));
  g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
  return g;
}

// Soude tous les objets immobiles de même matériau : beaucoup moins d'appels de dessin (puce Intel).
export function fusionner(racine) {
  racine.updateMatrixWorld(true);
  const groupes = new Map();
  racine.traverse((o) => {
    if (!o.isMesh || o.userData.dynamique) return;
    const cle = o.material.uuid + (o.castShadow ? 'O' : '') + (o.receiveShadow ? 'R' : '');
    if (!groupes.has(cle)) groupes.set(cle, []);
    groupes.get(cle).push(o);
  });
  for (const objets of groupes.values()) {
    const morceaux = objets.map((o) => {
      const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
      g.applyMatrix4(o.matrixWorld);
      return g;
    });
    const total = morceaux.reduce((s, g) => s + g.attributes.position.count, 0);
    const fusion = new THREE.BufferGeometry();
    for (const [nom, taille] of [['position', 3], ['normal', 3], ['uvm', 2]]) {
      const tableau = new Float32Array(total * taille);
      let debut = 0;
      for (const g of morceaux) {
        tableau.set(g.attributes[nom].array, debut);
        debut += g.attributes.position.count * taille;
      }
      fusion.setAttribute(nom, new THREE.BufferAttribute(tableau, taille));
    }
    const premier = objets[0];
    const mesh = new THREE.Mesh(fusion, premier.material);
    mesh.castShadow = premier.castShadow;
    mesh.receiveShadow = premier.receiveShadow;
    mesh.userData.role = premier.userData.role;
    for (const o of objets) { o.removeFromParent(); o.geometry.dispose(); }
    morceaux.forEach((g) => g.dispose());
    racine.add(mesh);
  }
}
