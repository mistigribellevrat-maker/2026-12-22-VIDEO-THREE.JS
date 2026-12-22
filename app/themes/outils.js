// Petits outils communs aux décors.

// Lisse les normales entre faces presque alignées, garde les arêtes vives au-delà de « angle » degrés.
export function lisser(THREE, geometrie, angle = 40) {
  const g = geometrie.index ? geometrie.toNonIndexed() : geometrie;
  const p = g.attributes.position;
  const faces = [], voisins = new Map(), cles = [];
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  for (let i = 0; i < p.count; i += 3) {
    a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1); c.fromBufferAttribute(p, i + 2);
    const n = b.clone().sub(a).cross(c.clone().sub(a));
    faces.push({ n, u: n.clone().normalize() });
    for (let k = 0; k < 3; k++) {
      const cle = [p.getX(i + k), p.getY(i + k), p.getZ(i + k)].map((v) => Math.round(v * 1000)).join();
      cles.push(cle);
      if (!voisins.has(cle)) voisins.set(cle, []);
      voisins.get(cle).push(faces.length - 1);
    }
  }
  const seuil = Math.cos(angle * Math.PI / 180);
  const normales = new Float32Array(p.count * 3), somme = new THREE.Vector3();
  cles.forEach((cle, i) => {
    const face = faces[Math.floor(i / 3)];
    somme.set(0, 0, 0);
    for (const j of voisins.get(cle)) if (faces[j].u.dot(face.u) >= seuil) somme.add(faces[j].n);
    somme.normalize().toArray(normales, i * 3);
  });
  g.setAttribute('normal', new THREE.BufferAttribute(normales, 3));
  return g;
}

// Maillage à partir d'une grille de points (sections successives). « choisir(i, j) » dit à quelle
// géométrie va chaque quadrilatère ; les faces regardent du côté gauche du sens de parcours.
export function peau(THREE, sections, choisir = () => 0) {
  const parts = new Map();
  for (let i = 0; i < sections.length - 1; i++) {
    for (let j = 0; j < sections[i].length - 1; j++) {
      const q = choisir(i, j);
      if (q === null) continue;
      if (!parts.has(q)) parts.set(q, []);
      const [a, b, c, d] = [sections[i][j], sections[i + 1][j], sections[i + 1][j + 1], sections[i][j + 1]];
      parts.get(q).push(...a, ...b, ...c, ...a, ...c, ...d);
    }
  }
  return new Map([...parts].map(([q, positions]) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    g.computeVertexNormals();
    return [q, g];
  }));
}

// Ombre de contact peinte (toujours là, même sans l'effet « ombres ») : un objet ne paraît pas flotter.
// Une seule matière (et une seule image) par décor et par force.
const taches = new WeakMap();
function matiereTache(ctx, force) {
  const { THREE } = ctx;
  if (!taches.has(ctx.scene)) taches.set(ctx.scene, new Map());
  const connues = taches.get(ctx.scene);
  if (connues.has(force)) return connues.get(force);
  const cv = document.createElement('canvas');
  cv.width = cv.height = 64;
  const c = cv.getContext('2d');
  c.fillStyle = '#000'; c.fillRect(0, 0, 64, 64);
  const g = c.createRadialGradient(32, 32, 0, 32, 32, 31);
  g.addColorStop(0, '#fff'); g.addColorStop(0.55, '#bbb'); g.addColorStop(1, '#000');
  c.fillStyle = g; c.fillRect(0, 0, 64, 64);
  const image = new THREE.CanvasTexture(cv);
  const m = ctx.materiau(new THREE.MeshBasicMaterial({ color: '#000000', alphaMap: image, transparent: true, opacity: force, depthWrite: false }));
  m.addEventListener('dispose', () => image.dispose());
  connues.set(force, m);
  return m;
}

export function ombreContact(ctx, { position, largeur, profondeur, force = 0.5, parent }) {
  const { THREE } = ctx;
  const m = matiereTache(ctx, force);
  const plan = new THREE.PlaneGeometry(largeur, profondeur);
  plan.rotateX(-Math.PI / 2);
  return ctx.ajouter(plan, m, { position, ombre: false, recoit: false, parent });
}
