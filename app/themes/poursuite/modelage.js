// Modelage des personnages : tubes souples redessinés à chaque image, et pièces soudées aux couleurs peintes par sommet.
export const borne = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const doux = (v) => { v = borne(v); return v * v * (3 - 2 * v); };
export const passage = (t, a, b) => doux((t - a) / (b - a));      // 0 avant a, 1 après b
export const cloche = (t, a, b, bord = 0.25) => passage(t, a, a + bord) * (1 - passage(t, b - bord, b));
export const entre = (a, b, k) => a + (b - a) * k;

// Courbe douce passant par des valeurs régulièrement espacées.
function courbe(v, u) {
  const i = Math.min(v.length - 2, Math.max(0, Math.floor(u))), k = u - i;
  const a = v[Math.max(0, i - 1)], b = v[i], c = v[i + 1], d = v[Math.min(v.length - 1, i + 2)];
  return 0.5 * (2 * b + (c - a) * k + (2 * a - 5 * b + 4 * c - d) * k * k + (3 * b - a - 3 * c + d) * k * k * k);
}

export function creerModelage(ctx) {
  const { THREE, geo } = ctx;
  const couleurs = new Map();
  const teinte = (c) => { if (!couleurs.has(c)) couleurs.set(c, new THREE.Color(c)); return couleurs.get(c); };

  // Tube souple. profil : [demi-largeur, hauteur dessus, hauteur dessous] par point de contrôle.
  // couleur(s, angle, sortie) : s de 0 à 1 le long du tube, angle = PI/2 sur le dessus. tour : mètres de texture autour.
  function tube({ anneaux = 12, cotes = 10, profil, tour = 1, couleur, carre = 1 }) {
    const R = anneaux + 2, C = cotes + 1, n = R * C, K = profil.length;
    const pos = new Float32Array(n * 3), uvm = new Float32Array(n * 2), col = new Float32Array(n * 3), index = [];
    for (let i = 0; i < R - 1; i++) for (let j = 0; j < cotes; j++) {
      const a = i * C + j, b = a + 1, c = a + C, d = c + 1;
      index.push(a, b, d, a, d, c);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('uvm', new THREE.BufferAttribute(uvm, 2));
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.setIndex(index);
    const larg = profil.map((p) => p[0]), haut = profil.map((p) => p[1]), bas = profil.map((p) => p[2] ?? p[1]);
    const us = Array.from({ length: R }, (_, r) => borne((r - 1) / (anneaux - 1)) * (K - 1));
    const formes = us.map((u, r) => (r === 0 || r === R - 1 ? [0, 0, 0] : [larg, haut, bas].map((v) => Math.max(0.001, courbe(v, u)))));
    const angles = Array.from({ length: C }, (_, j) => {
      const a = j / cotes * Math.PI * 2 - Math.PI / 2, p = (v) => Math.sign(v) * Math.abs(v) ** carre;
      return [p(Math.cos(a)), p(Math.sin(a)), a];
    });
    const sortie = new THREE.Color();
    for (let r = 0; r < R; r++) for (let j = 0; j < C; j++) {
      if (typeof couleur === 'function') couleur(us[r] / (K - 1), angles[j][2], sortie); else sortie.copy(teinte(couleur ?? '#ffffff'));
      sortie.toArray(col, (r * C + j) * 3);
    }
    const c = new THREE.Vector3(), T = new THREE.Vector3(), N = new THREE.Vector3(), B = new THREE.Vector3(), X = new THREE.Vector3(1, 0, 0);
    let pose = false;
    // points : autant que de lignes dans profil
    function maj(points, cible = g) {
      const xs = points.map((p) => p.x), ys = points.map((p) => p.y), zs = points.map((p) => p.z);
      const p = cible.attributes.position.array;
      let long = 0, px = 0, py = 0, pz = 0;
      for (let r = 0; r < R; r++) {
        const u = us[r], a = Math.max(0, u - 0.05), b = Math.min(K - 1, u + 0.05);
        c.set(courbe(xs, u), courbe(ys, u), courbe(zs, u));
        T.set(courbe(xs, b) - courbe(xs, a), courbe(ys, b) - courbe(ys, a), courbe(zs, b) - courbe(zs, a)).normalize();
        N.crossVectors(T, X).normalize();
        B.crossVectors(N, T);
        if (r) long += Math.hypot(c.x - px, c.y - py, c.z - pz);
        px = c.x; py = c.y; pz = c.z;
        const [w, h, d] = formes[r];
        for (let j = 0; j < C; j++) {
          const [cx, sy] = angles[j], k = (r * C + j) * 3, x = cx * w, y = sy * (sy > 0 ? h : d);
          p[k] = c.x + B.x * x + N.x * y; p[k + 1] = c.y + B.y * x + N.y * y; p[k + 2] = c.z + B.z * x + N.z * y;
          if (!pose) { uvm[(r * C + j) * 2] = j / cotes * tour; uvm[(r * C + j) * 2 + 1] = long; }
        }
      }
      pose = true;
      cible.attributes.position.needsUpdate = true;
      cible.computeVertexNormals();
      // la couture : même normale des deux côtés
      const nn = cible.attributes.normal.array;
      for (let r = 1; r < R - 1; r++) {
        const a = r * C * 3, b = a + cotes * 3;
        let x = nn[a] + nn[b], y = nn[a + 1] + nn[b + 1], z = nn[a + 2] + nn[b + 2];
        const l = Math.hypot(x, y, z) || 1; x /= l; y /= l; z /= l;
        nn[a] = nn[b] = x; nn[a + 1] = nn[b + 1] = y; nn[a + 2] = nn[b + 2] = z;
      }
    }
    return { geometrie: g, maj };
  }

  // Tube figé, à souder avec d'autres pièces.
  function forme(points, options) {
    const t = tube(options);
    t.maj(points.map((p) => (p.isVector3 ? p : new THREE.Vector3(...p))));
    return t.geometrie;
  }

  // Soude des pièces { g, c, p, r, e } (géométrie, couleur ou fonction (x, y, z, sortie), position, rotation, échelle).
  function souder(pieces) {
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), eul = new THREE.Euler(), sortie = new THREE.Color();
    const morceaux = pieces.map(({ g, c, p = [0, 0, 0], r = [0, 0, 0], e = 1 }) => {
      const x = g.index ? g.toNonIndexed() : g.clone();
      if (!x.attributes.uvm) geo.uvMetres(x);
      const P = x.attributes.position;
      if (c || !x.attributes.color) {
        const col = new Float32Array(P.count * 3);
        for (let i = 0; i < P.count; i++) {
          if (typeof c === 'function') c(P.getX(i), P.getY(i), P.getZ(i), sortie); else sortie.copy(teinte(c ?? '#ffffff'));
          sortie.toArray(col, i * 3);
        }
        x.setAttribute('color', new THREE.BufferAttribute(col, 3));
      }
      const ech = Array.isArray(e) ? e : [e, e, e];
      m.compose(new THREE.Vector3(...p), q.setFromEuler(eul.set(...r)), new THREE.Vector3(...ech));
      x.applyMatrix4(m);
      return x;
    });
    const total = morceaux.reduce((s, x) => s + x.attributes.position.count, 0), g = new THREE.BufferGeometry();
    for (const [nom, t] of [['position', 3], ['normal', 3], ['uvm', 2], ['color', 3]]) {
      const tab = new Float32Array(total * t);
      let o = 0;
      for (const x of morceaux) { tab.set(x.attributes[nom].array, o); o += x.attributes.position.count * t; }
      g.setAttribute(nom, new THREE.BufferAttribute(tab, t));
    }
    morceaux.forEach((x) => x.dispose());
    return g;
  }

  // Surface dont la couleur est peinte sur les sommets.
  function peinte(role, etiquette, options = {}) {
    const s = ctx.surface(role, '#ffffff', { etiquette, ...options });
    s.vertexColors = true;
    return s;
  }

  const poser = (g, mat, parent, options) => {
    const mesh = ctx.ajouter(g, mat, { dynamique: true, parent, ...options });
    mesh.frustumCulled = false;
    return mesh;
  };
  // Tube posé dans la scène : maj(points) à chaque image.
  const souple = (options, mat, parent, repos) => {
    const t = tube(options);
    t.maj(repos);
    const mesh = poser(t.geometrie, mat, parent);
    return { mesh, maj: (points) => t.maj(points, mesh.geometry) };
  };

  return { tube, forme, souder, peinte, poser, souple, teinte, boule: (d = 12) => new THREE.SphereGeometry(1, d, Math.round(d * 0.75)) };
}

// Genou (ou coude) d'un membre à deux os, dans le plan y-z. sens : 1 = plie vers l'avant.
export function plier(THREE, haut, bas, l1, l2, sens = 1) {
  const dy = bas.y - haut.y, dz = bas.z - haut.z;
  const d = borne(Math.hypot(dy, dz), 0.05, (l1 + l2) * 0.999), k = Math.hypot(dy, dz) || 1;
  const uy = dy / k, uz = dz / k, c = borne((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1), s = Math.sqrt(1 - c * c) * sens;
  return new THREE.Vector3((haut.x + bas.x) / 2, haut.y + (uy * c + uz * s) * l1, haut.z + (uz * c - uy * s) * l1);
}

// Trajet d'un pied pendant une foulée. phase : 0 à 1 ; appui : part de la foulée au sol ; pas : longueur de l'appui.
export function foulee(phase, appui, pas, levee) {
  const p = phase - Math.floor(phase);
  if (p < appui) {
    const k = p / appui;
    return { z: pas * (0.5 - k), y: 0, bascule: doux((k - 0.6) / 0.4) * 0.6, recul: entre(0.4, -0.5, k), enAppui: true };
  }
  const q = (p - appui) / (1 - appui);
  return {
    z: pas * (doux(q) - 0.5), y: levee * Math.sin(Math.PI * q ** 0.85),
    bascule: entre(0.6, -0.12, doux(q * 1.1)) + 0.5 * Math.sin(Math.PI * borne(q * 1.6)),
    recul: q < 0.35 ? entre(-0.5, -1.05, doux(q / 0.35)) : entre(-1.05, 0.4, doux((q - 0.35) / 0.65)), enAppui: false,
  };
}
