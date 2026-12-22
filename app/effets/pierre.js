// Vraie pierre : les facettes sont redécoupées et bosselées, puis recouvertes d'une matière minérale.
function bruit3(x, y, z) {
  const h = (i, j, k) => { const s = Math.sin(i * 127.1 + j * 311.7 + k * 74.7) * 43758.5453; return s - Math.floor(s); };
  const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z);
  const d = (v) => v * v * (3 - 2 * v);
  const fx = d(x - ix), fy = d(y - iy), fz = d(z - iz);
  const l = (a, b, t) => a + (b - a) * t;
  return l(l(l(h(ix, iy, iz), h(ix + 1, iy, iz), fx), l(h(ix, iy + 1, iz), h(ix + 1, iy + 1, iz), fx), fy),
    l(l(h(ix, iy, iz + 1), h(ix + 1, iy, iz + 1), fx), l(h(ix, iy + 1, iz + 1), h(ix + 1, iy + 1, iz + 1), fx), fy), fz);
}

const cle = (v) => Math.round(v.x * 500) + ',' + Math.round(v.y * 500) + ',' + Math.round(v.z * 500);

// Normales moyennées par position : la surface paraît lisse même si les sommets sont répétés.
function normalesLisses(THREE, sommets) {
  const sommes = new Map(), cles = sommets.map(cle);
  const a = new THREE.Vector3(), b = new THREE.Vector3();
  for (let i = 0; i < sommets.length; i += 3) {
    a.subVectors(sommets[i + 1], sommets[i]);
    b.subVectors(sommets[i + 2], sommets[i]);
    const n = a.clone().cross(b);
    for (let k = i; k < i + 3; k++) {
      if (!sommes.has(cles[k])) sommes.set(cles[k], new THREE.Vector3());
      sommes.get(cles[k]).add(n);
    }
  }
  for (const n of sommes.values()) n.normalize();
  return cles.map((c) => sommes.get(c));
}

// Redécoupe chaque triangle, puis prépare la forme bosselée comme « morph » (dosage = influence).
function sculpter(THREE, source, bosses, detail) {
  const p = source.attributes.position;
  const coins = Array.from({ length: p.count }, (_, i) => new THREE.Vector3().fromBufferAttribute(p, i));
  const lisses = normalesLisses(THREE, coins);
  const plats = [], guides = [], faces = [], amples = [];
  const n = new THREE.Vector3(), e = new THREE.Vector3();
  for (let t = 0; t < p.count; t += 3) {
    const [a, b, c] = [coins[t], coins[t + 1], coins[t + 2]];
    const face = n.subVectors(b, a).cross(e.subVectors(c, a)).normalize().clone();
    const taille = Math.min(a.distanceTo(b), b.distanceTo(c), c.distanceTo(a));
    const point = (i, j) => {
      const v = i / detail, w = j / detail, u = 1 - v - w;
      plats.push(new THREE.Vector3().addScaledVector(a, u).addScaledVector(b, v).addScaledVector(c, w));
      guides.push(new THREE.Vector3().addScaledVector(lisses[t], u).addScaledVector(lisses[t + 1], v).addScaledVector(lisses[t + 2], w).normalize());
      faces.push(face);
      amples.push(taille);
    };
    for (let i = 0; i < detail; i++) for (let j = 0; j < detail - i; j++) {
      point(i, j); point(i + 1, j); point(i, j + 1);
      if (i + j < detail - 1) { point(i + 1, j); point(i + 1, j + 1); point(i, j + 1); }
    }
  }
  // l'amplitude suit la taille des faces voisines, et reste la même aux sommets partagés
  const ampleurs = new Map();
  const cles = plats.map(cle);
  cles.forEach((c, i) => ampleurs.set(c, Math.min(ampleurs.get(c) ?? 1, amples[i])));
  const bosseles = plats.map((v, i) => {
    const amp = Math.min(0.09, ampleurs.get(cles[i]) * 0.3) * bosses;
    const creux = Math.abs(bruit3(v.x * 5.3, v.y * 5.3, v.z * 5.3) - 0.5) * 2;
    const fin = bruit3(v.x * 13, v.y * 13, v.z * 13) - 0.5;
    return v.clone().addScaledVector(guides[i], amp * (creux * 1.5 - 0.6 + fin * 0.8));
  });
  const doux = normalesLisses(THREE, bosseles);
  const tableau = (liste) => new THREE.BufferAttribute(new Float32Array(liste.flatMap((v) => [v.x, v.y, v.z])), 3);

  const g = new THREE.BufferGeometry();
  g.setAttribute('position', tableau(plats));
  g.setAttribute('normal', tableau(faces));
  g.morphAttributes.position = [tableau(bosseles)];
  // un peu de la facette d'origine reste dans la normale : la pierre garde des arêtes
  g.morphAttributes.normal = [tableau(doux.map((v, i) => v.clone().lerp(faces[i], 0.25).normalize()))];
  // coordonnées en mètres réels (les rochers d'origine sont étirés)
  const uvm = new Float32Array(plats.length * 2);
  plats.forEach((v, i) => {
    const f = faces[i], x = Math.abs(f.x), y = Math.abs(f.y), z = Math.abs(f.z);
    uvm.set(x >= y && x >= z ? [v.z, v.y] : y >= z ? [v.x, v.z] : [v.x, v.y], i * 2);
  });
  g.setAttribute('uvm', new THREE.BufferAttribute(uvm, 2));
  return g;
}

export default {
  id: 'pierre',
  nom: 'Vraie pierre',
  motCle: 'Displacement mapping',
  explication: 'Le code découpe les rochers en petits triangles, les bosselle et leur peint un grain de pierre.',
  parametres: [
    { id: 'bosses', nom: 'Bosses', min: 0, max: 1, pas: 0.05, defaut: 0.65 },
    { id: 'fissures', nom: 'Fissures', min: 0, max: 1, pas: 0.05, defaut: 0.7 },
    { id: 'teinte', nom: 'Pierre grise → pierre ocre', min: 0, max: 1, pas: 0.05, defaut: 0.15 },
  ],
  roles: ['roche'],
  niveau: 25,
  balayage: true,

  installer(ctx, p) {
    const textures = ctx.cuireMatiere('roche', { fissures: p.fissures, teinte: p.teinte });
    const couche = ctx.ajouterCouche('roche', { textures, niveau: 25 });
    const rochers = ctx.objets('roche');
    // beaucoup de rochers : on les découpe un peu moins (budget de la puce intégrée)
    const total = rochers.reduce((s, m) => s + m.geometry.attributes.position.count / 3, 0);
    const detail = total > 2000 ? 3 : 4;
    const maillages = rochers.map((mesh) => {
      const origine = mesh.geometry;
      mesh.geometry = sculpter(ctx.THREE, origine, p.bosses, detail);
      mesh.updateMorphTargets();
      const materiau = mesh.material, facettes = materiau.flatShading;
      materiau.flatShading = false;
      materiau.needsUpdate = true;
      return { mesh, origine, facettes };
    });
    return { textures, couche, maillages, forme: -1, majOmbres: ctx.majOmbres };
  },
  mettreAJour(etat, { dosage }) {
    etat.couche.dosage = dosage;
    for (const { mesh } of etat.maillages) mesh.morphTargetInfluences[0] = dosage;
    if (dosage !== etat.forme) { etat.forme = dosage; etat.majOmbres(); }   // la silhouette change
  },
  liberer(etat) {
    for (const { mesh, origine, facettes } of etat.maillages) {
      mesh.geometry.dispose();
      mesh.geometry = origine;
      delete mesh.morphTargetInfluences;
      delete mesh.morphTargetDictionary;
      mesh.material.flatShading = facettes;
      mesh.material.needsUpdate = true;
    }
    etat.couche.retirer();
    etat.textures.liberer();
  },
};
