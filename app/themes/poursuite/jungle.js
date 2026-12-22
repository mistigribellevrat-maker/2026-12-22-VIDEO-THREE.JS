// La jungle : une bande de LONGUEUR mètres, raccordée bout à bout, qui défile sous les coureurs.
export const LONGUEUR = 40;   // multiple de l'échelle de l'herbe (2 m) et du sous-bois (1,6 m) : aucun raccord visible
const COPIES = 4;
const SANS_OMBRE = ['herbe', 'terre', 'haie', 'grimpeG', 'grimpeD'];   // rien derrière les murs, ombre invisible au sol

export function creerJungle(ctx, outil) {
  const { THREE, geo, scene } = ctx;
  const { souder, peinte, poser, forme, boule, teinte } = outil;
  const alea = ctx.alea('jungle');
  const T2 = Math.PI * 2 / LONGUEUR;
  const mat = {
    herbe: peinte('sol', 'herbe', { rugosite: 0.9 }), terre: peinte('sol', 'piste', { rugosite: 0.9 }),
    tronc: peinte('vegetation', 'tronc', { rugosite: 0.9 }), roche: peinte('roche', 'rocher', { rugosite: 0.9 }),
    feuille: peinte('herbe', 'feuille', { rugosite: 0.55 }), haie: peinte('herbe', 'haie', { rugosite: 0.8 }),
  };
  mat.feuille.side = THREE.DoubleSide;
  // une feuille garde le même éclairage des deux côtés (sinon, vue de dos, elle devient noire)
  const compiler = mat.feuille.onBeforeCompile, cleFeuille = mat.feuille.customProgramCacheKey;
  mat.feuille.onBeforeCompile = (shader, rendu) => {
    compiler(shader, rendu);
    shader.fragmentShader = shader.fragmentShader.replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0'));
  };
  mat.feuille.customProgramCacheKey = () => cleFeuille() + 'feuille';
  // feuilles photographiées et détourées (6 par image : 2 colonnes, 3 rangées), un peu traversées par la lumière
  const image = ctx.photo('feuille-coeur');
  mat.large = ctx.materiau(new THREE.MeshStandardMaterial({ map: image.couleur, normalMap: image.relief, alphaTest: 0.5, side: THREE.DoubleSide, vertexColors: true, roughness: 0.5 }), 'lointain');
  const compilerLarge = mat.large.onBeforeCompile, cleLarge = mat.large.customProgramCacheKey;
  mat.large.onBeforeCompile = (shader, rendu) => {
    compilerLarge(shader, rendu);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n  totalEmissiveRadiance += diffuseColor.rgb * vec3(0.16, 0.2, 0.05);')
      .replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0'));
  };
  mat.large.customProgramCacheKey = () => cleLarge() + 'large';
  mat.grimpeG = mat.grimpeD = mat.large;
  const lots = { grimpeG: [], grimpeD: [], large: [], herbe: [], terre: [], tronc: [], roche: [], feuille: [], haie: [] };

  // hauteur du terrain : plat sur la piste, vallonné sur les bords (périodique en z)
  const bord = (z, s) => 2.35 + 0.35 * Math.sin(z * T2 * 3 + s) + 0.2 * Math.sin(z * T2 * 7 + s * 2.3);
  const relief = (x, z) => {
    const d = Math.max(0, Math.abs(x) - 2.9);
    return Math.min(1, d * 0.35) * (0.22 + 0.2 * Math.sin(z * T2 * 4 + x * 0.6) + 0.14 * Math.sin(z * T2 * 9 - x)) + d * 0.045;
  };

  // surface réglée : grille (i, j) → [x, y, z] ; textures en mètres
  const nappe = (nx, nz, point, couleur) => {
    const pos = [], uvm = [], col = [], index = [], c = new THREE.Color();
    for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
      const p = point(i / nx, j / nz * LONGUEUR);
      pos.push(p[0], p[1], p[2]); uvm.push(p[3] ?? p[0], j / nz * LONGUEUR);
      couleur(p[0], p[1], p[2], c); col.push(c.r, c.g, c.b);
      if (i < nx && j < nz) { const a = j * (nx + 1) + i, b = a + nx + 1; index.push(a, b, a + 1, a + 1, b, b + 1); }
    }
    const g = new THREE.BufferGeometry();
    for (const [n, v, t] of [['position', pos, 3], ['uvm', uvm, 2], ['color', col, 3]]) g.setAttribute(n, new THREE.Float32BufferAttribute(v, t));
    g.setIndex(index);
    g.computeVertexNormals();
    // mêmes normales au début et à la fin de la bande
    const n = g.attributes.normal, w = nx + 1;
    for (let i = 0; i < w; i++) {
      const a = i, b = nz * w + i, v = new THREE.Vector3(n.getX(a) + n.getX(b), n.getY(a) + n.getY(b), n.getZ(a) + n.getZ(b)).normalize();
      n.setXYZ(a, v.x, v.y, v.z); n.setXYZ(b, v.x, v.y, v.z);
    }
    return g;
  };

  lots.herbe.push({ g: nappe(30, 40, (u, z) => { const x = Math.sign(u - 0.5) * Math.abs(u * 2 - 1) ** 1.5 * 20; return [x, relief(x, z) - 0.02, z]; }, (x, y, z, c) => c.setScalar(0.75 + 0.35 * Math.min(1, Math.max(0, y)) + 0.1 * Math.sin(z * T2 * 5 + x))) });
  lots.terre.push({ g: nappe(10, 80, (u, z) => { const s = u < 0.5 ? -1 : 1, k = Math.abs(u * 2 - 1), x = s * k * bord(z, s); return [x, 0.004 - (k > 0.99 ? 0.05 : 0), z]; },
    (x, y, z, c) => { const o = Math.min(1, Math.abs(Math.abs(x) - 0.75) * 1.6); c.setRGB(0.95, 0.88, 0.8).multiplyScalar(0.72 + 0.34 * o); }) });

  // ----- feuillages -----
  const triangle = (p, c, liste, cols) => { liste.push(...p[0], ...p[1], ...p[2]); for (let i = 0; i < 3; i++) cols.push(c[i].r, c[i].g, c[i].b); };
  const verts = [['#1f5a22', '#5fae35'], ['#17502e', '#3f9a4a'], ['#3c6b1c', '#9ac53a']];
  // palme : nervure arquée et folioles de chaque côté
  const palmes = (n, long, monte, tombe, paires, largeur, gamme) => {
    const l = [], cols = [], [f, k] = gamme.map(teinte);
    for (let i = 0; i < n; i++) {
      const a = i / n * Math.PI * 2 + alea.entre(-0.25, 0.25), L = long * alea.entre(0.8, 1.15), dx = Math.sin(a), dz = Math.cos(a), h = monte * alea.entre(0.8, 1.2);
      const pt = (s) => [dx * L * s, h * s * 2 - (h + tombe) * s * s, dz * L * s];
      for (let j = 0; j < paires; j++) {
        const s = (j + 0.6) / paires, p = pt(s), q = pt(Math.min(1, s + 0.75 / paires)), w = largeur * Math.sin(Math.PI * Math.min(1, s * 0.85 + 0.15)) ** 0.8;
        const c0 = f.clone().lerp(k, s * 0.6), c1 = f.clone().lerp(k, 0.4 + s * 0.6);
        for (const m of [-1, 1]) {
          const bout = [q[0] + dz * m * w + dx * w * 0.35, q[1] - w * 0.28, q[2] - dx * m * w + dz * w * 0.35];
          triangle([p, q, bout], [c0, c0, c1], l, cols);
        }
      }
    }
    return maillage(l, cols);
  };
  // une feuille en cœur : pt(s, m) place le point à s le long de la nervure (0 à 1), m en travers (0 à 1)
  const coeur = (pt, clarte, N, M, l, cols, uv, teinteFeuille = '#ffffff') => {
    const cu = Math.floor(alea() * 2), cv = Math.floor(alea() * 3), c = new THREE.Color();
    for (let j = 0; j < N; j++) for (let q = 0; q < M; q++) {
      const coins = [[j, q], [j + 1, q], [j + 1, q + 1], [j, q + 1]].map(([x, y]) => [x / N, y / M]);
      for (const T of [[0, 1, 2], [0, 2, 3]]) {
        triangle(T.map((x) => pt(...coins[x])), T.map((x) => c.clone().set(teinteFeuille).multiplyScalar(clarte * (0.6 + 0.5 * coins[x][0]))), l, cols);
        for (const x of T) uv.push((cu + 0.005 + coins[x][0] * 0.99) / 2, (cv + 0.01 + coins[x][1] * 0.98) / 3);
      }
    }
  };
  const decoupe = (l, cols, uv) => maillage(l, cols).setAttribute('uvm', new THREE.Float32BufferAttribute(uv, 2));
  // touffe de grandes feuilles au bout de leur tige
  const largesFeuilles = (n, long, monte) => {
    const l = [], cols = [], uv = [], tige = teinte('#5d7d2c');
    for (let i = 0; i < n; i++) {
      const a = i / n * Math.PI * 2 + alea.entre(-0.3, 0.3), L = long * alea.entre(0.7, 1.15), dx = Math.sin(a), dz = Math.cos(a), h = monte * alea.entre(0.7, 1.25), pen = alea.entre(-0.25, 0.25), w = 0.014 * L;
      const pt = (s, m) => { const k = (m - 0.5) * L * 0.66, r = L * (0.35 + s); return [dx * r - dz * k, h * (0.75 + 0.5 * s - 0.95 * s * s) + Math.abs(m - 0.5) * L * 0.22 + k * pen, dz * r + dx * k]; };
      triangle([[-dz * w, 0, dx * w], [dz * w, 0, -dx * w], pt(0.1, 0.5)], [tige, tige, tige], l, cols);
      uv.push(0.25, 0.8, 0.25, 0.8, 0.25, 0.8);   // au milieu d'une feuille : tige pleine
      coeur(pt, alea.entre(0.7, 1.1), 8, 4, l, cols, uv);
    }
    return decoupe(l, cols, uv);
  };
  // feuilles grimpantes : elles pendent devant un mur de végétation, tourné vers +x
  const grimpantes = (n, etendue, long) => {
    const l = [], cols = [], uv = [];
    for (let i = 0; i < n; i++) {
      const y = alea.entre(-1, 1) * etendue, z = alea.entre(-1, 1) * etendue, L = long * alea.entre(0.6, 1.3), a = alea.entre(-1.1, 1.1), ca = Math.cos(a), sa = Math.sin(a), x = alea.entre(0, 0.35), sort = alea.entre(0.25, 0.75);
      const pt = (s, m) => { const k = (m - 0.5) * L * 0.66; return [x + L * sort * s * (1.3 - s) + Math.abs(m - 0.5) * L * -0.18, y - ca * L * s + sa * k, z + sa * L * s + ca * k]; };
      coeur(pt, alea.entre(0.35, 0.95), 3, 2, l, cols, uv, '#8fb48c');   // plus sombre que les personnages
    }
    return decoupe(l, cols, uv);
  };
  const touffe = (n, h) => {
    const l = [], cols = [], f = teinte('#2c5f1e'), k = teinte('#a6cf4a');
    for (let i = 0; i < n; i++) {
      const a = alea() * 6.28, r = alea() * 0.16, x = Math.cos(a) * r, z = Math.sin(a) * r, H = h * alea.entre(0.6, 1.2), b = alea() * 6.28, w = 0.018, p = [x + Math.cos(b) * H * 0.4, H, z + Math.sin(b) * H * 0.4];
      triangle([[x - Math.sin(b) * w, 0, z + Math.cos(b) * w], [x + Math.sin(b) * w, 0, z - Math.cos(b) * w], p], [f, f, k], l, cols);
    }
    return maillage(l, cols);
  };
  function maillage(l, cols) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(l, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
    g.computeVertexNormals();
    // normales redressées : un feuillage éclairé d'un bloc, sans facettes noires
    const n = g.attributes.normal;
    for (let i = 0; i < n.count; i++) { const s = n.getY(i) < 0 ? -1 : 1, v = new THREE.Vector3(n.getX(i) * s, n.getY(i) * s + 0.9, n.getZ(i) * s).normalize(); n.setXYZ(i, v.x, v.y, v.z); }
    return geo.uvMetres(g);
  }

  const modeles = {
    fougere: verts.map((v) => palmes(11, 0.95, 0.75, 0.05, 24, 0.2, v)),
    banane: [0, 1, 2].map(() => largesFeuilles(8, 1.35, 1.25)),
    couronne: verts.slice(0, 2).map((v) => palmes(14, 3.1, 0.9, 1.5, 40, 0.62, v)),
    grimpantes: [0, 1, 2, 3].map(() => grimpantes(16, 0.85, 0.75)),
    herbes: [0, 1, 2].map(() => touffe(12, 0.38)),
  };
  const lotDe = (nom) => lots[nom === 'banane' ? 'large' : 'feuille'];
  const semer = (nom, x, z, e) => { const m = modeles[nom]; lotDe(nom).push({ g: m[Math.floor(alea() * m.length)], p: [x, relief(x, z), z], r: [0, alea() * 6.28, 0], e }); };

  // arbres : gros troncs à contreforts et fougères arborescentes
  const arbre = (x, z, r, h) => {
    const y = relief(x, z), pen = alea.entre(-0.4, 0.4);
    // pied sombre et moussu
    const brun = (s, a, c) => { const m = Math.max(0, 1 - s * 7) * (0.6 + 0.4 * Math.sin(a * 3 + x)); c.setRGB(1 - 0.35 * m, 1 + 0.05 * m, 1 - 0.55 * m).multiplyScalar(0.7 + 0.45 * s); };
    lots.tronc.push({ g: forme([[0, -0.3, 0], [0, 0.5, 0], [pen * 0.2, h * 0.35, 0], [pen * 0.6, h * 0.7, 0], [pen, h, 0]], { anneaux: 12, cotes: 12, tour: 1.2 * Math.round(r * 6.28 / 1.2), profil: [[r * 1.7, r * 1.7], [r * 1.15, r * 1.15], [r * 0.95, r * 0.95], [r * 0.85, r * 0.85], [r * 0.8, r * 0.8]], couleur: brun }), p: [x, y, z] });
    for (let i = 0; i < 5; i++) {
      const a = i / 5 * 6.28 + alea(), dx = Math.sin(a), dz = Math.cos(a);
      if (!i) for (const k of [0, 1]) lots.feuille.push({ g: modeles.couronne[k], p: [x + pen, y + h - 0.4 - k * 1.2, z], r: [0, k * 0.5, 0], e: 2 - k * 0.3 });
      lots.tronc.push({ g: forme([[dx * r * 0.5, 1.5, dz * r * 0.5], [dx * r * 1.1, 0.6, dz * r * 1.1], [dx * r * 2.3, -0.12, dz * r * 2.3]], { anneaux: 7, cotes: 7, tour: 1.2, profil: [[0.1, 0.12], [0.14, 0.2], [0.06, 0.08]], couleur: '#b9b0a6' }), p: [x, y, z] });
    }
  };
  const palmier = (x, z, h) => {
    const y = relief(x, z), dx = -Math.sign(x) * alea.entre(0.1, 0.9), dz = alea.entre(-0.5, 0.5);
    lots.tronc.push({ g: forme([[0, -0.2, 0], [dx * 0.1, h * 0.35, dz * 0.1], [dx * 0.45, h * 0.7, dz * 0.45], [dx, h, dz]], { anneaux: 12, cotes: 9, tour: 1.2, profil: [[0.3, 0.3], [0.2, 0.2], [0.17, 0.17], [0.19, 0.19]], couleur: (s, a, c) => c.set('#ffffff').multiplyScalar(0.6 + 0.4 * Math.abs(Math.sin(s * h * 5))) }), p: [x, y, z] });
    const m = modeles.couronne;
    lots.large.push({ g: modeles.banane[0], p: [x + dx, y + h - 0.15, z + dz], e: 0.75 });
    lots.feuille.push({ g: m[Math.floor(alea() * m.length)], p: [x + dx, y + h - 0.05, z + dz], r: [0, alea() * 6, 0], e: alea.entre(0.85, 1.2) });
  };
  // le côté +x reste dégagé jusqu'à 9 m : c'est là que passent les caméras de côté
  [[-5.4, 3, 0.62], [10.4, 9.5, 0.75], [-6.6, 15, 0.9], [10, 22.5, 0.6], [-5.5, 28, 0.7], [11, 34, 0.95]].forEach(([x, z, r]) => arbre(x, z, r, 17));
  [[10.3, 2, 6.2], [-4.4, 9, 5.8], [9.8, 15.5, 6.8], [-8.5, 21, 7], [-4.7, 22, 5], [10.2, 28.5, 6.4], [-7.8, 35, 7.2], [-4.5, 37, 5.4], [12, 5, 8], [12.2, 26, 8]].forEach((a) => palmier(...a));
  for (let i = 0; i < 26; i++) { const s = i % 2 ? 1 : -1; semer('fougere', s > 0 ? alea.entre(3, 3.7) + (i % 4 === 1 ? 6 : 0) : -alea.entre(3.1, 6.5), (i + alea()) / 26 * LONGUEUR, s > 0 && i % 4 !== 1 ? alea.entre(0.3, 0.45) : alea.entre(0.7, 1.35)); }
  for (let i = 0; i < 14; i++) { const s = i % 2 ? 1 : -1; semer('banane', s > 0 ? alea.entre(9.8, 11.5) : -alea.entre(4, 8), (i + alea()) / 14 * LONGUEUR, alea.entre(0.8, 1.5)); }
  for (let i = 0; i < 120; i++) { const s = i % 2 ? 1 : -1, z = (i + alea()) / 120 * LONGUEUR; semer('herbes', s * (bord(z, s) + alea.entre(-0.15, 1.6) ** 2 * 0.6 + 0.05), z, alea.entre(0.7, 1.5)); }
  for (let i = 0; i < 24; i++) {
    const s = i % 2 ? 1 : -1, z = (i + alea()) / 24 * LONGUEUR, t = i % 4 ? alea.entre(0.1, 0.24) : alea.entre(0.4, 0.85), x = s * (bord(z, s) + 0.15 + t * 1.2 + alea() * 0.8 + (s > 0 && t > 0.3 ? 6 : 0));
    lots.roche.push({ g: geo.rocher(alea, t > 0.3 ? 2 : 1), c: '#d8d2c6', p: [x, relief(x, z) + t * 0.2, z], r: [0, alea() * 6, 0], e: [t, t * 0.75, t * 0.9] });
  }
  // murs de végétation, au fond
  for (const s of [-1, 1]) for (const [x0, h, sombre] of [[s > 0 ? 13 : 10.5, 5, 0.75], [s > 0 ? 17 : 15, 10.5, 0.6]]) {
    const paroi = (k, z) => {
      const b = Math.abs(Math.sin(z * T2 * 3.5 + x0)) * 0.9 + Math.abs(Math.sin(z * T2 * 7 + k * 5)) * 0.55 + Math.sin(z * T2 * 15 - k * 9) * 0.22 - 0.5;
      return [s * (x0 + 1.6 - Math.sin(k * Math.PI) * 1.8 + b * 0.8), (1 - k) * (h + b * 1.3) - 0.2, z, k * h];
    };
    const g = nappe(10, 80, (u, z) => paroi(s > 0 ? 1 - u : u, z), (x, y, z, c) => c.setRGB(0.6, 0.9, 0.55).multiplyScalar(sombre * (0.3 + 0.4 * y / h)));
    lots.haie.push({ g });
    // la paroi disparaît sous les feuilles grimpantes
    const NB = Math.round(h * 34);
    for (let i = 0; i < NB; i++) {
      const z = (i + alea()) / NB * LONGUEUR, [px, py] = paroi(alea.entre(0.12, 0.95), z), e = alea.entre(0.7, 1.2) * (h > 8 ? 1.5 : 1);
      lots[s < 0 ? 'grimpeG' : 'grimpeD'].push({ g: modeles.grimpantes[i % 4], p: [px - s * 0.15, py, z], r: [0, s > 0 ? Math.PI : 0, 0], e, c: null });
    }
    // des palmes dépassent du sommet
    for (let i = 0; i < 11; i++) { const nom = i % 3 ? 'fougere' : 'banane', m = modeles[nom]; lotDe(nom).push({ g: m[i % m.length], p: [s * (x0 + 0.3 + alea() * 0.8), h * alea.entre(0.7, 0.98), (i + alea()) / 11 * LONGUEUR], r: [0, alea() * 6, 0], e: alea.entre(1.4, 2.4) }); }
  }

  const bandes = Array.from({ length: COPIES }, () => { const b = new THREE.Group(); scene.add(b); return b; });
  for (const nom in lots) {
    const g = souder(lots[nom]);
    if (mat[nom] === mat.large) g.setAttribute('uv', g.attributes.uvm.clone());   // la découpe suit la feuille, pas les mètres
    // même géométrie pour toutes les copies
    const premier = poser(g, mat[nom], bandes[0], { ombre: !SANS_OMBRE.includes(nom) });
    premier.geometry.computeBoundingSphere();
    premier.frustumCulled = true;
    for (const b of bandes.slice(1)) { const m = premier.clone(); m.userData = { ...premier.userData }; b.add(m); }
  }
  Object.values(modeles).flat().forEach((g) => g.dispose());

  return {
    poserA(distance) {
      const d = distance - Math.floor(distance / LONGUEUR) * LONGUEUR;
      bandes.forEach((b, i) => { b.position.z = (i - 1.5) * LONGUEUR - d; });
    },
  };
}
