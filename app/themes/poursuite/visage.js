// Le visage de l'enfant : crâne sculpté, yeux qui tournent, paupières, sourcils, bouche redessinée à chaque image, mèches.
import { borne, doux, entre } from './modelage.js';

const PEAU = '#f3b58c', CHEVEUX = '#5a2f18', OEIL = 0.055;
const bosse = (x, y, cx, cy, sx, sy = sx) => Math.exp(-((x - cx) ** 2 / (2 * sx * sx) + (y - cy) ** 2 / (2 * sy * sy)));

export function creerVisage(ctx, outil, parent) {
  const { THREE } = ctx;
  const { souder, forme, peinte, poser, boule } = outil;
  const chair = peinte('lointain', 'chair', { rugosite: 0.58 }), poil = peinte('lointain', 'cheveux', { rugosite: 0.62 });
  const brillant = peinte('lointain', 'oeil', { rugosite: 0.1 }), humide = peinte('lointain', 'uni', { rugosite: 0.38 });
  humide.side = THREE.DoubleSide;
  const cote = (f) => [-1, 1].flatMap(f), alea = ctx.alea('cheveux');
  const tete = new THREE.Group();
  parent.add(tete);

  // ----- crâne : une sphère déformée (joues, orbites, nez, menton) -----
  function peau(d, p) {
    let x = d.x * 0.2, y = d.y * 0.213, z = d.z * 0.19;
    const bas = doux((-y - 0.01) / 0.2), face = borne(d.z * 2.5), ax = Math.abs(x);
    x *= 1 - 0.25 * bas;
    if (z > 0) z += 0.012 * bas;
    const joue = bosse(ax, y, 0.098, -0.06, 0.036) * 0.017 * face;
    x += Math.sign(x) * joue * 0.6;
    z += joue * 0.7 - bosse(ax, y, 0.077, 0.024, 0.036) * 0.016 * face + (bosse(x, y, 0, -0.03, 0.017, 0.019) * 0.03 + bosse(x, y, 0, -0.178, 0.034, 0.024) * 0.012) * face;
    return p.set(x, y + 0.2, z);
  }
  // point de la peau en face de (x, y), soulevé de h
  const essai = new THREE.Vector3(), dir = new THREE.Vector3();
  function surface(x, y, h = 0) {
    dir.set(x / 0.2, (y - 0.2) / 0.213, 0);
    for (let i = 0; i < 6; i++) {
      dir.z = Math.sqrt(Math.max(0.02, 1 - dir.x * dir.x - dir.y * dir.y));
      peau(dir, essai);
      dir.x += (x - essai.x) / 0.2; dir.y += (y - essai.y) / 0.213;
    }
    return [x, y, essai.z + h];
  }
  // naissance des cheveux : hauteur selon l'angle, de la face (0) à la nuque (PI)
  const naissance = (a) => { const v = [0.142, 0.135, 0.075, -0.01, -0.05, -0.1, -0.115], u = Math.min(5.999, a / Math.PI * 6), i = Math.floor(u); return entre(v[i], v[i + 1], doux(u - i)); };
  const crane = new THREE.SphereGeometry(1, 112, 84), P = crane.attributes.position, d = new THREE.Vector3(), p = new THREE.Vector3();
  const teintes = new Float32Array(P.count * 3), c = new THREE.Color(), brun = new THREE.Color(CHEVEUX).multiplyScalar(0.5);
  for (let i = 0; i < P.count; i++) {
    peau(d.fromBufferAttribute(P, i).normalize(), p);
    P.setXYZ(i, p.x, p.y, p.z);
    const y = p.y - 0.2, face = borne(d.z * 3);
    const rouge = (bosse(Math.abs(p.x), y, 0.105, -0.05, 0.03) * 0.8 + bosse(p.x, y, 0, -0.03, 0.018) * 0.7) * face;
    c.set(PEAU);
    c.r += rouge * 0.06; c.g -= rouge * 0.17; c.b -= rouge * 0.12;
    c.lerp(brun, borne((y - naissance(Math.abs(Math.atan2(d.x, d.z)))) / 0.012 + 0.5));
    c.toArray(teintes, i * 3);
  }
  crane.setAttribute('color', new THREE.BufferAttribute(teintes, 3));
  crane.computeVertexNormals();
  // la couture de la sphère : mêmes normales des deux côtés
  for (let j = 0, N = crane.attributes.normal; j <= 84; j++) { const a = j * 113, b = a + 112; d.set(N.getX(a) + N.getX(b), N.getY(a) + N.getY(b), N.getZ(a) + N.getZ(b)).normalize(); N.setXYZ(a, d.x, d.y, d.z); N.setXYZ(b, d.x, d.y, d.z); }
  poser(souder([
    { g: crane },
    { g: boule(16), c: PEAU, e: [0.052, 0.09, 0.052] },
    ...cote((s) => [
      { g: boule(20), c: '#eda27c', p: [s * 0.2, 0.19, -0.012], r: [0, s * 0.35, s * -0.12], e: [0.02, 0.046, 0.034] },
      { g: new THREE.TorusGeometry(0.031, 0.0085, 10, 22), c: PEAU, p: [s * 0.21, 0.194, -0.012], r: [0, s * (Math.PI / 2 - 0.35), 0], e: [0.95, 1.35, 1] },
      ...[[0.082, 0.156], [0.104, 0.168], [0.097, 0.143], [0.12, 0.15]].map(([x, y]) => ({ g: boule(8), c: '#c77a50', p: surface(s * x, y, 0.0005), r: [0, s * 0.5, 0], e: [0.0052, 0.0045, 0.0018] })),
    ]),
  ]), chair, tete);

  // ----- yeux : une bille peinte en cercles autour de la pupille, dans deux paupières -----
  const yeux = [-1, 1].map((s) => {
    const g = new THREE.Group(), [x, y, z] = surface(s * 0.077, 0.224);
    g.position.set(x, y, z - OEIL + 0.024);
    g.rotation.y = s * 0.2;
    g.scale.setScalar(OEIL);
    tete.add(g);
    const bille = poser(souder([{ g: new THREE.SphereGeometry(1, 32, 64).rotateX(Math.PI / 2), c: (x, y, z, k) => {
      const a = Math.acos(borne(z, -1, 1));
      if (a < 0.27) k.set('#0b0708');
      else if (a < 0.57) k.set('#2f7d4c').lerp(new THREE.Color('#8fd07a'), borne((a - 0.27) / 0.3 + (y < 0 ? 0.25 : -0.25)) * 0.8);
      else if (a < 0.63) k.set('#173a26');
      else k.set('#fbf7f2').multiplyScalar(1 - 0.16 * borne((a - 0.7) / 0.6));
    } }]), brillant, g);
    poser(souder([{ g: boule(10), c: '#ffffff', p: [0.3, 0.36, 0.93], e: [0.15, 0.15, 0.06] }, { g: boule(8), c: '#ffffff', p: [-0.24, -0.26, 0.97], e: [0.07, 0.07, 0.03] }]), brillant, g, { ombre: false });
    const paupiere = (haut) => poser(souder([{ g: new THREE.SphereGeometry(1.09, 36, 22, 0, Math.PI * 2, haut ? 0 : Math.PI / 2, Math.PI / 2), c: (x, y, z, k) => { if (Math.abs(y) < (haut ? 0.1 : 0.03)) k.set(haut ? '#4a2416' : '#d08a66'); else k.set('#eda883'); } }]), chair, g);
    return { s, bille, haut: paupiere(true), bas: paupiere(false) };
  });

  // ----- sourcils -----
  const sourcils = [-1, 1].map((s) => {
    const g = new THREE.Group();
    tete.add(g);
    poser(souder([{ g: forme([[-0.045, -0.006, -0.006], [-0.015, 0.004, 0.003], [0.018, 0.005, 0.003], [0.046, -0.007, -0.008]].map(([x, y, z]) => [x, y, z]), { anneaux: 14, cotes: 10, tour: 0.1, profil: [[0.006, 0.006], [0.0105, 0.0085], [0.0105, 0.0085], [0.004, 0.004]], couleur: CHEVEUX }) }]), poil, g);
    return { s, g };
  });

  // ----- bouche : lèvres, intérieur, dents et langue, plaqués sur la peau -----
  const TOUR = 36, ANNEAUX = [[1.2, 0, PEAU], [1.1, 0.0035, '#e39a7a'], [1, 0.004, '#cf7863'], [0.93, 0.0026, '#5a121a'], [0.5, 0.0026, '#380a12'], [0, 0.0026, '#26060c']], DENTS = 12;
  const nb = ANNEAUX.length * TOUR + (DENTS + 1) * 2 + 1 + TOUR, bouche = new THREE.BufferGeometry(), index = [], cb = [];
  const teindre = (hex) => { c.set(hex); cb.push(c.r, c.g, c.b); };
  ANNEAUX.forEach(([, , hex]) => { for (let i = 0; i < TOUR; i++) teindre(hex); });
  for (let i = 0; i < (DENTS + 1) * 2; i++) teindre('#fffaf0');
  teindre('#f0808a');
  for (let i = 0; i < TOUR; i++) teindre('#d85a6c');
  for (let r = 0; r < ANNEAUX.length - 1; r++) for (let i = 0; i < TOUR; i++) { const a = r * TOUR + i, b = r * TOUR + (i + 1) % TOUR; index.push(a, b, a + TOUR, b, b + TOUR, a + TOUR); }
  const D0 = ANNEAUX.length * TOUR, L0 = D0 + (DENTS + 1) * 2;
  for (let i = 0; i < DENTS; i++) { const a = D0 + i * 2; index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  for (let i = 0; i < TOUR; i++) index.push(L0, L0 + 1 + i, L0 + 1 + (i + 1) % TOUR);
  bouche.setAttribute('position', new THREE.BufferAttribute(new Float32Array(nb * 3), 3));
  bouche.setAttribute('uvm', new THREE.BufferAttribute(new Float32Array(nb * 2), 2));
  bouche.setAttribute('color', new THREE.BufferAttribute(new Float32Array(cb), 3));
  bouche.setIndex(index);
  bouche.computeVertexNormals();
  const levres = poser(bouche, humide, tete, { ombre: false });
  function dessinerBouche(large, haut, bas, coin, dents) {
    const tab = levres.geometry.attributes.position.array, Y = 0.094;
    let k = 0;
    const mettre = (q) => { tab[k++] = q[0]; tab[k++] = q[1]; tab[k++] = q[2]; };
    const bord = (a, e) => { const u = Math.cos(a), v = Math.sin(a), ep = e > 1 ? (e - 1) * 0.045 : 0; return [large * u * Math.min(1, e) + Math.sign(u) * Math.abs(u) * ep, Y + (v > 0 ? haut : bas) * v * Math.min(1, e) + v * ep + coin * u * u * Math.min(1, e)]; };
    for (const [e, h] of ANNEAUX) for (let i = 0; i < TOUR; i++) mettre(surface(...bord(i / TOUR * Math.PI * 2, e), h));
    for (let i = 0; i <= DENTS; i++) {
      const u = (i / DENTS * 2 - 1) * 0.8, y = Y + haut * Math.sqrt(1 - u * u) * 0.93 + coin * u * u, b = dents * (1 - 0.35 * u * u) * (i % 2 ? 1 : 0.94);
      mettre(surface(large * u, y, 0.0044)); mettre(surface(large * u, Math.max(y - b, Y - bas * Math.sqrt(1 - u * u) * 0.8 + coin * u * u), 0.0044));
    }
    const ly = Y - bas * 0.66 + coin * 0.1;
    mettre(surface(0, ly, 0.0052));
    for (let i = 0; i < TOUR; i++) { const a = i / TOUR * Math.PI * 2; mettre(surface(Math.cos(a) * large * 0.5, ly + Math.sin(a) * bas * 0.27, 0.0034)); }
    levres.geometry.attributes.position.needsUpdate = true;
    levres.geometry.computeVertexNormals();
  }

  // ----- cheveux : des mèches couchées sur le crâne, qui partent d'un épi à l'arrière du sommet -----
  const mechesDe = [], n0 = new THREE.Vector3(), n1 = new THREE.Vector3(), T = new THREE.Vector3(), B = new THREE.Vector3(), N = new THREE.Vector3(), S = new THREE.Vector3(), flux = new THREE.Vector3(), EPI = new THREE.Vector3(0.12, 0.9, -0.42).normalize(), ORIGINE = new THREE.Vector3(0, 0.2, 0);
  function meche(racine, vers, long, large, leve, clarte) {
    const R = 10, C = 8, pos = [], col = [], idx = [], pts = [], rayon = [];
    for (let r = 0; r <= R; r++) {
      const k = r / R;
      n0.copy(racine).addScaledVector(vers, long * k).normalize();
      peau(n0, S).sub(ORIGINE);
      pts.push(S.clone().multiplyScalar(1 + (0.03 + leve * k * (1.25 - 0.45 * k))).add(ORIGINE));
    }
    for (let r = 0; r <= R; r++) {
      const k = r / R, w = large * (r === R ? 0.03 : (0.62 + 0.75 * k) * (1 - k ** 2.6) + 0.05);
      T.subVectors(pts[Math.min(R, r + 1)], pts[Math.max(0, r - 1)]).normalize();
      N.subVectors(pts[r], ORIGINE).normalize();
      B.crossVectors(T, N).normalize(); N.crossVectors(B, T);
      for (let j = 0; j < C; j++) {
        const a = j / C * Math.PI * 2, x = Math.cos(a) * w, y = Math.sin(a) * w * 0.5;
        pos.push(pts[r].x + B.x * x + N.x * y, pts[r].y + B.y * x + N.y * y, pts[r].z + B.z * x + N.z * y);
        rayon.push(N.x, N.y, N.z);
        c.set(CHEVEUX).multiplyScalar(clarte * (0.82 + 0.45 * k) * (Math.sin(a) > -0.2 ? 1 : 0.6));
        col.push(c.r, c.g, c.b);
        if (r < R) { const q = r * C + j, u = r * C + (j + 1) % C; idx.push(q, u, q + C, u, u + C, q + C); }
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    // éclairées surtout comme une masse : sinon chaque mèche ressort comme une écaille
    const nn = g.attributes.normal;
    for (let i = 0; i < nn.count; i++) { d.fromBufferAttribute(nn, i).multiplyScalar(0.55).add(p.fromArray(rayon, i * 3).multiplyScalar(0.6)).normalize(); nn.setXYZ(i, d.x, d.y, d.z); }
    mechesDe.push({ g });
  }
  // semis régulier (spirale de Fibonacci) au-dessus de la naissance des cheveux
  for (let i = 0; i < 330; i++) {
    const y = 1 - (i + 0.5) / 330 * 1.75, r = Math.sqrt(Math.max(0, 1 - y * y)), a = i * 2.399963;
    n1.set(Math.cos(a) * r, y, Math.sin(a) * r);
    const ang = Math.abs(Math.atan2(n1.x, n1.z)), marge = y * 0.213 - naissance(ang);
    if (marge < 0.004) continue;
    // s'éloigner de l'épi, puis tomber ; devant, balayer vers le côté
    flux.copy(n1).addScaledVector(EPI, -n1.dot(EPI)).normalize();
    const devant = doux(n1.z * 1.6) * doux(y * 1.5);
    flux.x += devant * 0.75 + alea.entre(-0.3, 0.3); flux.y += alea.entre(-0.2, 0.15); flux.z += alea.entre(-0.25, 0.25);
    flux.addScaledVector(n1, -flux.dot(n1)).normalize();
    const haut = doux((y - 0.3) * 1.6), limite = ang < 1 ? Math.min(0.75, 0.16 + marge * 5) : 0.78;
    meche(n1.clone(), flux.clone(), Math.min(limite, alea.entre(0.5, 0.78)), alea.entre(0.018, 0.027), alea.entre(0.03, 0.12) + haut * alea.entre(0.06, 0.26), alea.entre(0.86, 1.16));
  }
  // la frange : de grosses mèches balayées sur le front, en deux rangs
  for (let rang = 0; rang < 2; rang++) for (let i = 0; i < 11; i++) {
    const a = (i / 10 - 0.5) * 2.1 + rang * 0.09, y = 0.8 - rang * 0.07 - Math.abs(a) * 0.12, r = Math.sqrt(1 - y * y);
    n1.set(Math.sin(a) * r, y, Math.cos(a) * r);
    flux.set(Math.sin(a) * 0.55 + 0.42 + alea.entre(-0.12, 0.12), -0.75, 0.35);
    flux.addScaledVector(n1, -flux.dot(n1)).normalize();
    meche(n1.clone(), flux.clone(), alea.entre(0.27, 0.38) - rang * 0.04, alea.entre(0.024, 0.031), alea.entre(0.07, 0.12) + rang * 0.03, alea.entre(0.92, 1.15));
  }
  // l'épi rebelle
  for (let i = 0; i < 5; i++) { n1.copy(EPI).addScaledVector(d.set(alea.entre(-1, 1), 0, alea.entre(-1, 1)), 0.12).normalize(); meche(n1.clone(), flux.set(alea.entre(-0.5, 0.9), 0.1, -0.7).normalize().clone(), 0.42, 0.017, alea.entre(0.35, 0.6), 1.15); }
  // ils glissent autour du centre du crâne, sans jamais y rentrer
  const cheveux = new THREE.Group(), chevelure = new THREE.Group();
  cheveux.position.y = 0.2;
  chevelure.position.y = -0.2;
  tete.add(cheveux);
  cheveux.add(chevelure);
  poser(souder(mechesDe), poil, chevelure);

  // peur : 1 crie, 0 sourit ; ouvre : 0 à 1 ; clin : 0 à 1 ; rx, ry : direction du regard ; ballotte : cheveux
  function poserVisage({ peur, ouvre, clin, rx, ry, ballotte }) {
    for (const { s, bille, haut, bas } of yeux) {
      bille.rotation.set(rx, ry - s * 0.13, 0);
      haut.rotation.x = entre(entre(-0.66, -0.9, peur) + rx * 0.35, 0.5, clin);
      bas.rotation.x = entre(entre(0.62, 0.8, peur), 0.5, clin);
      haut.rotation.z = s * entre(-0.06, 0.14, peur) * (1 - clin);
    }
    for (const { s, g } of sourcils) {
      const [x, y, z] = surface(s * 0.083, entre(0.298, 0.312, peur) - clin * 0.004, 0.011);
      g.position.set(x, y, z);
      g.rotation.set(-0.35, s * 0.46, -s * entre(-0.04, 0.4, peur));
    }
    dessinerBouche(entre(0.058, 0.041, peur), entre(0.004, 0.02 + 0.012 * ouvre, peur), entre(0.036, 0.018 + 0.036 * ouvre, peur), entre(0.02, -0.007, peur), entre(0.012, 0.0095, peur));
    cheveux.rotation.x = ballotte;
  }
  return { tete, poserVisage };
}
