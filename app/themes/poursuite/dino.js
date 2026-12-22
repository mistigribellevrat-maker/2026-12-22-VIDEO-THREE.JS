// Le tyrannosaure : corps, queue et pattes souples, tête rigide à mâchoire mobile. Il regarde vers +z.
import { borne, cloche, doux, entre, foulee, passage, plier } from './modelage.js';

export const FOULEE = 4.6, APPUI = 0.42;   // mètres par foulée (deux pas) ; part au sol
const PAS = FOULEE * APPUI;

export function creerDino(ctx, outil, parent) {
  const { THREE } = ctx;
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const { souder, forme, peinte, poser, souple, boule, teinte } = outil;
  const peau = peinte('creature', 'dino', { rugosite: 0.6 });
  const uni = peinte('lointain', 'uni', { rugosite: 0.38 });

  const dos = teinte('#b8401a'), flanc = teinte('#e8772e'), ventre = teinte('#ffe2ae'), rayure = teinte('#4a1a1c');
  // dos sombre rayé, ventre crème
  const robe = (s, haut, sortie, densite = 13, force = 1) => {
    sortie.copy(ventre).lerp(flanc, doux((haut + 0.62) / 0.42)).lerp(dos, doux((haut - 0.05) / 0.8));
    const r = Math.sin(s * densite * Math.PI * 2 + Math.sin(haut * 4) * 0.7);
    return sortie.lerp(rayure, doux((r - 0.25) / 0.4) * doux((haut + 0.15) / 0.5) * 0.85 * force);
  };

  const racine = new THREE.Group();
  parent.add(racine);
  const corps = new THREE.Group();
  racine.add(corps);

  // ----- corps : de la queue à la nuque -----
  const REPOS = [[2.5, -5.3], [2.42, -4.3], [2.32, -3.3], [2.26, -2.3], [2.3, -1.3], [2.42, -0.35], [2.46, 0.55], [2.62, 1.3], [3.0, 1.85], [3.45, 2.12], [3.78, 2.42]].map(([y, z]) => V(0, y, z));
  const PROFIL = [[0.02, 0.03], [0.09, 0.11], [0.18, 0.21], [0.31, 0.35], [0.5, 0.54], [0.72, 0.74, 0.78], [0.78, 0.72, 0.88], [0.66, 0.62, 0.74], [0.46, 0.5, 0.52], [0.38, 0.45, 0.42], [0.36, 0.38, 0.4]];
  const tronc = souple({ anneaux: 64, cotes: 26, profil: PROFIL, tour: 3, couleur: (s, a, c) => robe(s, Math.sin(a), c) }, peau, corps, REPOS);

  // crête d'épines le long du dos
  const NB = 26;
  const epine = souder([{ g: new THREE.ConeGeometry(1, 1, 6), c: (x, y, z, c) => c.copy(rayure).lerp(flanc, doux(y + 0.4)), p: [0, 0.4, 0], e: [0.42, 1, 0.75] }]);
  const crete = new THREE.InstancedMesh(epine, peau, NB);
  crete.castShadow = true; crete.frustumCulled = false;
  crete.userData = { role: 'creature', dynamique: true };
  corps.add(crete);

  // ----- tête : museau vers +z, charnière de la mâchoire à l'arrière -----
  const tete = new THREE.Group();
  corps.add(tete);
  const gencive = teinte('#8c1f2b');
  const crane = forme([[0, 0.02, -0.28], [0, 0.05, -0.02], [0, 0.06, 0.24], [0, 0.04, 0.5], [0, 0, 0.8], [0, -0.02, 1.1], [0, -0.03, 1.36], [0, -0.03, 1.48], [0, -0.03, 1.54]], {
    anneaux: 34, cotes: 26, tour: 2, carre: 0.82,
    profil: [[0.3, 0.32, 0.34], [0.42, 0.42, 0.3], [0.46, 0.46, 0.2], [0.41, 0.42, 0.16], [0.33, 0.33, 0.15], [0.3, 0.31, 0.15], [0.265, 0.27, 0.14], [0.2, 0.19, 0.11], [0.07, 0.06, 0.04]],
    couleur: (s, a, c) => { const h = Math.sin(a); robe(s, h * 1.1 + 0.35, c, 3.2, 0.75); if (h < -0.75 && s > 0.3) c.copy(gencive); },
  });
  const bosse = (c) => (x, y, z, sortie) => sortie.copy(teinte(c));
  const cote = (f) => [-1, 1].flatMap(f);
  // textures projetées face par face : pas d'étoile au bout du museau
  const projeter = (g) => { const x = g.toNonIndexed(); x.deleteAttribute('uvm'); return x; };
  poser(souder([
    { g: projeter(crane) },
    ...cote((s) => [
      { g: boule(14), c: bosse('#d9602a'), p: [s * 0.33, 0.22, 0.42], e: [0.16, 0.2, 0.24] },          // orbite
      { g: boule(10), c: bosse('#b8401a'), p: [s * 0.12, 0.27, 1.22], e: [0.09, 0.08, 0.14] },          // narine bombée
      { g: boule(12), c: bosse('#e8772e'), p: [s * 0.36, -0.12, 0.08], e: [0.13, 0.26, 0.24] },         // joue
      ...[0.66, 0.84, 1.02].map((z, i) => ({ g: boule(8), c: bosse('#b8401a'), p: [s * 0.15, 0.32 - i * 0.02, z], e: [0.06, 0.05, 0.09] })),
    ]),
  ]), peau, tete);

  const dent = new THREE.ConeGeometry(1, 1, 7);
  const rangee = (zs, x, y, sens, taille) => cote((s) => zs.map((z, i) => ({
    g: dent, c: (a, b, d, c) => c.copy(teinte('#fff6dc')).lerp(teinte('#d9bd84'), doux(-(b * 1.6))),
    p: [s * x(z), y - sens * taille(i) * 0.38, z], r: [sens > 0 ? Math.PI : 0, 0, sens * s * 0.1], e: [0.042, taille(i), 0.05],
  })));
  const oeil = (s) => [
    { g: boule(20), c: '#ffd23c', p: [s * 0.415, 0.26, 0.47], e: 0.128 },
    { g: boule(14), c: '#1a0d08', p: [s * 0.49, 0.262, 0.535], r: [0, s * 0.85, 0], e: [0.05, 0.082, 0.035] },
    { g: boule(8), c: '#ffffff', p: [s * 0.5, 0.31, 0.558], e: 0.022 },
  ];
  poser(souder([
    ...oeil(-1), ...oeil(1),
    ...cote((s) => [{ g: boule(8), c: '#2a0d0d', p: [s * 0.17, 0.27, 1.31], e: [0.035, 0.03, 0.04] }]),
    ...rangee([0.42, 0.55, 0.68, 0.81, 0.94, 1.07, 1.2, 1.32], (z) => entre(0.37, 0.235, (z - 0.4) / 0.95), -0.12, 1, (i) => [0.13, 0.17, 0.2, 0.17, 0.21, 0.18, 0.2, 0.15][i]),
    ...[-0.13, -0.045, 0.045, 0.13].map((x) => ({ g: dent, c: '#fff6dc', p: [x, -0.17, 1.43], r: [Math.PI, 0, 0], e: [0.036, 0.13, 0.04] })),
  ]), uni, tete);

  // pupilles rondes, pour la fin de l'histoire
  const pupilles = poser(souder(cote((s) => [
    { g: boule(16), c: '#1a0d08', p: [s * 0.472, 0.262, 0.52], r: [0, s * 0.85, 0], e: [0.088, 0.092, 0.06] },
    { g: boule(10), c: '#ffffff', p: [s * 0.52, 0.305, 0.552], e: 0.03 },
    { g: boule(8), c: '#ffffff', p: [s * 0.525, 0.23, 0.53], e: 0.015 },
  ])), uni, tete);

  // paupières : une calotte par œil, qui bascule
  const paupieres = [-1, 1].map((s) => {
    const m = poser(souder([{ g: new THREE.SphereGeometry(1, 18, 9, 0, Math.PI * 2, 0, Math.PI / 2), c: '#a8381a', e: 0.142 }]), peau, tete);
    m.position.set(s * 0.415, 0.26, 0.47);
    return { m, s };
  });

  const machoire = new THREE.Group();
  machoire.position.set(0, -0.13, 0.08);
  tete.add(machoire);
  poser(souder([{ g: forme([[0, -0.06, -0.12], [0, -0.09, 0.15], [0, -0.1, 0.5], [0, -0.09, 0.85], [0, -0.06, 1.15], [0, -0.03, 1.33]], {
    anneaux: 20, cotes: 22, tour: 1, carre: 0.8, profil: [[0.26, 0.08, 0.16], [0.36, 0.08, 0.2], [0.33, 0.07, 0.16], [0.26, 0.06, 0.14], [0.2, 0.06, 0.12], [0.09, 0.03, 0.05]],
    couleur: (s, a, c) => { const h = Math.sin(a); c.copy(ventre).lerp(flanc, doux((h + 0.5) / 0.6)); if (h > 0.72) c.copy(gencive); },
  }) }]), peau, machoire);
  poser(souder([
    { g: boule(16), c: '#e8607a', p: [0, 0.0, 0.62], e: [0.17, 0.055, 0.48] },
    ...rangee([0.38, 0.52, 0.66, 0.8, 0.94, 1.07], (z) => entre(0.285, 0.18, (z - 0.35) / 0.75), -0.045, -1, (i) => [0.11, 0.14, 0.12, 0.15, 0.13, 0.13][i]),
    ...[-0.08, 0, 0.08].map((x) => ({ g: dent, c: '#fff6dc', p: [x, 0.03, 1.2], e: [0.03, 0.1, 0.034] })),
  ]), uni, machoire);

  // ----- pattes -----
  const L1 = 1.12, L2 = 1.08, L3 = 0.74;
  const pattes = [-1, 1].map((s) => {
    const cuisse = souple({ anneaux: 26, cotes: 16, tour: 1, profil: [[0.3, 0.5, 0.5], [0.36, 0.56, 0.52], [0.27, 0.36, 0.34], [0.2, 0.24, 0.24], [0.15, 0.17, 0.2], [0.12, 0.13, 0.13], [0.14, 0.13, 0.13]],
      couleur: (k, a, c) => robe(k * 0.4 + 0.1, 0.62 - k * 0.5 + Math.cos(a) * s * 0.15, c, 10, 0.8 * (1 - k)) }, peau, corps, Array.from({ length: 7 }, (_, i) => V(s * 0.55, 2.2 - i * 0.33, i % 2 * 0.2)));
    const pied = new THREE.Group();
    racine.add(pied);
    const orteil = (x, z, cap, l) => {
      const dx = Math.sin(cap) * l, dz = Math.cos(cap) * l;
      return { g: projeter(forme([[x, 0.03, z - 0.06], [x + dx * 0.4, 0.03, z + dz * 0.4], [x + dx, -0.03, z + dz]], { anneaux: 9, cotes: 10, tour: 1, profil: [[0.12, 0.12, 0.14], [0.115, 0.11, 0.14], [0.075, 0.07, 0.08]], couleur: '#d9602a' })) };
    };
    const griffe = (x, z, cap, l) => ({ g: dent, c: '#3a2418', p: [x + Math.sin(cap) * (l + 0.12), -0.055, z + Math.cos(cap) * (l + 0.12)], r: [Math.PI / 2 + 0.15, 0, -cap], e: [0.062, 0.24, 0.06] });
    const doigts = [[-0.09, 0.02, -0.42, 0.42], [0, 0.05, 0, 0.52], [0.09, 0.02, 0.42, 0.42]];
    poser(souder(doigts.map((d) => orteil(...d))), peau, pied);
    poser(souder(doigts.map((d) => griffe(...d))), uni, pied);
    return { s, cuisse, pied };
  });

  // ----- petits bras ; celui de +x tient le doudou -----
  const bras = [-1, 1].map((s) => {
    const g = new THREE.Group();
    corps.add(g);
    poser(souder([
      { g: forme([[0, 0, 0], [s * 0.1, -0.24, 0.02], [s * 0.1, -0.42, 0.12], [s * 0.06, -0.42, 0.36], [s * 0.03, -0.38, 0.52]], { anneaux: 16, cotes: 10, tour: 1, profil: [[0.15, 0.16], [0.12, 0.13], [0.095, 0.1], [0.08, 0.08], [0.085, 0.07]], couleur: '#e8772e' }) },
      ...[-1, 1].map((k) => ({ g: forme([[s * 0.03, -0.38, 0.5], [s * 0.03 + k * 0.06, -0.38, 0.6], [s * 0.03 + k * 0.045, -0.44, 0.68]], { anneaux: 6, cotes: 8, tour: 1, profil: [[0.045, 0.045], [0.035, 0.035], [0.018, 0.018]], couleur: '#4a1a1c' }) })),
    ]), peau, g);
    return { s, g };
  });
  const main = new THREE.Group();
  main.position.set(0.06, -0.46, 0.66);
  bras[1].g.add(main);

  const m4 = new THREE.Matrix4(), quat = new THREE.Quaternion(), X = V(1, 0, 0), ech = V(1, 1, 1);

  // distance : mètres parcourus ; allure : 1 = course, 0 = arrêt ; baisse : tête à hauteur d'enfant ; gueule : 0 à 1 ;
  // gentil : 0 = sourcils froncés, 1 = yeux ronds ; tend : le bras s'avance ; regard : la tête tourne
  function poserA(t, { distance, allure, baisse, gueule, gentil, tend, x, z, regard = 0 }) {
    const f = distance / FOULEE, onde = f * Math.PI * 2;
    racine.position.set(x, 0, z);
    const saut = -0.1 * Math.cos(onde * 2 - 1.1) * allure + Math.sin(t * 2.2) * 0.015 * (1 - allure);
    corps.position.y = saut - 0.12 * allure - 0.1 * baisse;
    corps.rotation.z = Math.sin(onde) * 0.035 * allure;
    corps.position.x = Math.sin(onde) * 0.07 * allure;

    const joie = gentil * (1 - allure);
    const pts = REPOS.map((p, i) => {
      const q = V(p.x, p.y, p.z), k = borne((5 - i) / 5), avant = borne((i - 6) / 4);
      q.x += k * k * (Math.sin(onde - i * -0.55) * 0.55 * allure + Math.sin(t * 9 + i * 0.5) * 0.75 * joie + Math.sin(t * 1.4 + i * 0.4) * 0.2);
      q.y += k * k * (Math.sin(onde * 2 + i * 0.5) * 0.14 * allure + 0.35 * baisse);
      q.y += Math.sin(onde * 2 - 0.6) * 0.05 * allure * avant;
      // la nuque descend en arc et s'avance
      q.y -= baisse * avant * avant * 1.95;
      q.z += baisse * avant * 0.75 + allure * avant * 0.12;
      q.x += regard * avant * 0.25;
      return q;
    });
    tronc.maj(pts);

    // épines : posées sur le dessus du tube
    const P = tronc.mesh.geometry.attributes, C = 27;
    for (let i = 0; i < NB; i++) {
      const r = 4 + Math.round(i * 57 / (NB - 1)), k = (r * C + 13) * 3, s = i / (NB - 1);
      const taille = 0.1 + 0.2 * Math.sin(Math.PI * Math.min(1, s * 1.05)) ** 0.7;
      const n = V(P.normal.array[k], P.normal.array[k + 1], P.normal.array[k + 2]);
      quat.setFromUnitVectors(V(0, 1, 0), V(n.x * 0.5, n.y, n.z - 0.35).normalize());
      m4.compose(V(P.position.array[k], P.position.array[k + 1] - 0.02, P.position.array[k + 2]), quat, ech.set(taille, taille, taille));
      crete.setMatrixAt(i, m4);
    }
    crete.instanceMatrix.needsUpdate = true;

    const nuque = pts[10];
    tete.position.set(nuque.x, nuque.y + 0.06, nuque.z + 0.1);
    const rugit = Math.max(0, gueule - 0.45);
    tete.rotation.set(0.14 - gueule * 0.3 + Math.sin(onde * 2 - 1.4) * 0.05 * allure + baisse * 0.08, regard * 0.5 + Math.sin(t * 31) * 0.02 * rugit, Math.sin(onde) * 0.05 * allure + Math.sin(t * 27) * 0.035 * rugit + joie * Math.sin(t * 2.6) * 0.1);
    machoire.rotation.x = 0.03 + gueule * 0.78;
    // clignement toutes les 2,6 s
    const c = (t + 0.7) % 2.6, clin = cloche(c, 0, 0.2, 0.08);
    pupilles.visible = gentil > 0.35 && clin < 0.15;   // sinon elles dépasseraient de la paupière fermée
    for (const { m, s } of paupieres) m.rotation.set(entre(entre(0.12, -0.62, gentil), 1.25, clin), 0, s * entre(-0.5, 0.12, gentil), 'YXZ');

    for (const { s, cuisse, pied } of pattes) {
      const e = foulee(f + (s > 0 ? 0 : 0.5), APPUI, PAS, 0.95);
      const zp = entre(s * 0.22 + 0.15, e.z + 0.2, allure), yp = e.y * allure, bascule = e.bascule * allure, recul = entre(0.3, e.recul, allure);
      pied.position.set(s * 0.5, 0.17 + yp + Math.max(0, Math.sin(bascule)) * 0.28, zp);
      pied.rotation.set(bascule, s * 0.08, 0);
      const b = V(pied.position.x, pied.position.y, pied.position.z);
      b.x -= corps.position.x; b.y -= corps.position.y;
      const a = V(b.x * 1.0, b.y + Math.cos(recul) * L3, b.z - Math.sin(recul) * L3);
      const h = V(s * 0.56, 2.2, -0.15), g = plier(THREE, h, a, L1, L2, 1);
      const mi = (p, q, k) => p.clone().lerp(q, k);
      cuisse.maj([V(s * 0.46, 2.42, -0.2), mi(h, g, 0.38), g, mi(g, a, 0.42), a, mi(a, b, 0.6), b]);
    }
    const poitrine = pts[7];
    for (const { s, g } of bras) {
      const avance = s > 0 ? tend : 0;
      g.position.set(poitrine.x + s * 0.55, poitrine.y - 0.2, poitrine.z + 0.18);
      g.rotation.set(0.1 + Math.sin(onde * 2 + s) * 0.16 * allure - avance * 0.75, s * (0.12 - avance * 0.2), 0);
    }
    racine.updateMatrixWorld(true);
  }
  return { racine, main, poserA };
}
