// L'enfant : sweat, short, sac à dos, et son doudou lapin. Il regarde vers +z.
import { cloche, entre, foulee, plier } from './modelage.js';
import { creerVisage } from './visage.js';

export const FOULEE_ENFANT = 2.7;
const APPUI = 0.27, PAS = FOULEE_ENFANT * APPUI, HANCHE = 0.6;

export function creerDoudou(ctx, outil, parent) {
  const { souder, peinte, poser, boule, forme } = outil;
  const { THREE } = ctx;
  const laine = peinte('tissu', 'laine', { rugosite: 0.95 }), uni = peinte('lointain', 'uni', { rugosite: 0.38 });
  const g = new THREE.Group();
  parent.add(g);
  const rose = '#ff8fb8', clair = '#fff0e6';
  const cote = (f) => [-1, 1].flatMap(f);
  poser(souder([
    { g: boule(16), c: rose, e: [0.115, 0.14, 0.1] },
    { g: boule(12), c: clair, p: [0, -0.01, 0.035], e: [0.08, 0.1, 0.078] },
    { g: boule(16), c: rose, p: [0, 0.2, 0.01], e: [0.115, 0.105, 0.1] },
    { g: boule(10), c: clair, p: [0, 0.172, 0.085], e: [0.05, 0.036, 0.035] },
    ...cote((s) => [
      { g: forme([[s * 0.05, 0.27, 0], [s * 0.085, 0.4, 0], [s * 0.13, 0.52, 0.03], [s * 0.17, 0.57, 0.07]], { anneaux: 10, cotes: 10, tour: 0.3, profil: [[0.035, 0.022], [0.05, 0.025], [0.045, 0.024], [0.02, 0.015]], couleur: rose }) },
      { g: boule(10), c: rose, p: [s * 0.13, 0.03, 0.05], r: [0.5, 0, s * 0.9], e: [0.04, 0.09, 0.04] },
      { g: boule(10), c: rose, p: [s * 0.075, -0.14, 0.07], r: [1.1, 0, 0], e: [0.048, 0.09, 0.048] },
    ]),
  ]), laine, g);
  poser(souder([
    ...cote((s) => [{ g: boule(10), c: '#1c1018', p: [s * 0.045, 0.222, 0.096], e: 0.017 }, { g: boule(6), c: '#ffffff', p: [s * 0.042, 0.229, 0.111], e: 0.005 }]),
    { g: boule(8), c: '#c43a62', p: [0, 0.188, 0.12], e: [0.016, 0.011, 0.01] },
  ]), uni, g);
  return g;
}

export function creerEnfant(ctx, outil, parent) {
  const { THREE } = ctx;
  const { souder, forme, peinte, poser, souple, boule } = outil;
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const laine = peinte('tissu', 'laine', { rugosite: 0.95 }), uni = peinte('lointain', 'uni', { rugosite: 0.38 }), chair = peinte('lointain', 'chair', { rugosite: 0.62 });
  const PEAU = '#f3b58c', JAUNE = '#ffc21a', BLEU = '#2f5fae';
  const cote = (f) => [-1, 1].flatMap(f);

  const racine = new THREE.Group();
  parent.add(racine);
  const corps = new THREE.Group();
  racine.add(corps);

  // ----- buste -----
  const REPOS = [V(0, 0.5, 0), V(0, 0.6, 0), V(0, 0.74, 0.01), V(0, 0.88, 0), V(0, 0.98, -0.01), V(0, 1.03, 0)];
  // tube montant : l'axe « dessus » regarde vers l'arrière
  const buste = souple({ anneaux: 20, cotes: 18, tour: 0.9, profil: [[0.1, 0.08], [0.15, 0.12], [0.145, 0.125], [0.15, 0.115], [0.1, 0.085], [0.06, 0.06]],
    couleur: (s, a, c) => c.set(s < 0.2 ? BLEU : s < 0.27 ? '#e09a00' : JAUNE) }, laine, corps, REPOS);
  const dos = new THREE.Group();
  corps.add(dos);
  poser(souder([
    { g: new THREE.TorusGeometry(0.095, 0.045, 10, 18), c: JAUNE, p: [0, 0.99, -0.035], r: [Math.PI / 2 - 0.35, 0, 0], e: [1.05, 1, 1] },   // capuche
    { g: boule(16), c: '#d8323c', p: [0, 0.79, -0.19], e: [0.135, 0.17, 0.085] },                       // sac à dos
    { g: boule(12), c: '#f06a4a', p: [0, 0.73, -0.25], e: [0.095, 0.075, 0.05] },
    ...cote((s) => [{ g: new THREE.TorusGeometry(0.13, 0.017, 8, 18, Math.PI), c: '#a81f2c', p: [s * 0.085, 0.81, -0.03], r: [0, Math.PI / 2, 0], e: [1.15, 1.25, 1.3] }]),
  ]), laine, dos);

  // ----- tête -----
  const { tete, poserVisage } = creerVisage(ctx, outil, corps);

  // ----- bras et jambes -----
  // main : doigts vers -y, paume vers +z ; fermée pour courir, ouverte sinon
  const doigt = (pts, r) => ({ g: forme(pts, { anneaux: 9, cotes: 8, tour: 0.1, profil: pts.map((_, i) => { const e = r * (i === pts.length - 1 ? 0.72 : 1); return [e, e]; }), couleur: (k, a, c) => { c.set(PEAU); c.g -= k * 0.05; c.b -= k * 0.05; } }) });
  const X = [-1.5, -0.5, 0.5, 1.5];
  const main = (s, fermee) => souder([
    { g: boule(16), c: PEAU, p: [0, -0.022, 0], e: fermee ? [0.036, 0.038, 0.026] : [0.034, 0.04, 0.018] },
    ...X.map((i) => (fermee
      ? doigt([[i * 0.0165, -0.036, -0.008], [i * 0.0165, -0.064, 0.004], [i * 0.0162, -0.056, 0.031], [i * 0.0155, -0.03, 0.03]], 0.0105)
      : doigt([[i * 0.0155, -0.045, 0], [i * 0.019, -0.07, 0.004], [i * 0.0215, -0.092 + Math.abs(i + 0.4) * 0.006, 0.013]], 0.0098))),
    doigt(fermee ? [[-s * 0.03, -0.008, 0.01], [-s * 0.034, -0.034, 0.034], [-s * 0.008, -0.044, 0.046]] : [[-s * 0.024, -0.006, 0.006], [-s * 0.044, -0.026, 0.016], [-s * 0.054, -0.048, 0.022]], 0.0115),
  ]);
  const bras = [-1, 1].map((s) => {
    const manche = souple({ anneaux: 14, cotes: 10, tour: 0.3, profil: [[0.03, 0.03], [0.055, 0.055], [0.047, 0.047], [0.043, 0.043], [0.046, 0.046]], couleur: JAUNE }, laine, corps, Array.from({ length: 5 }, (_, i) => V(s * 0.2, 0.92 - i * 0.09, 0)));
    const paume = new THREE.Group();
    paume.scale.setScalar(1.22);
    corps.add(paume);
    return { s, manche, paume, poing: poser(main(s, true), chair, paume), ouverte: poser(main(s, false), chair, paume) };
  });
  const jambes = [-1, 1].map((s) => {
    const rep = Array.from({ length: 5 }, (_, i) => V(s * 0.08, 0.58 - i * 0.12, i % 2 * 0.02));
    const jambe = souple({ anneaux: 16, cotes: 10, tour: 1, profil: [[0.06, 0.065], [0.06, 0.062], [0.05, 0.052], [0.048, 0.05], [0.036, 0.038]], couleur: (k, a, c) => c.set(k > 0.86 ? '#ffffff' : PEAU) }, chair, corps, rep);
    const shorty = souple({ anneaux: 10, cotes: 12, tour: 0.6, profil: [[0.078, 0.09], [0.086, 0.094], [0.09, 0.095]], couleur: (k, a, c) => c.set(k > 0.85 ? '#1f427e' : BLEU) }, laine, corps, rep.slice(0, 3));
    const pied = new THREE.Group();
    corps.add(pied);
    poser(souder([
      { g: forme([[0, 0.0, -0.075], [0, 0.005, 0], [0, -0.008, 0.08], [0, -0.015, 0.13]], { anneaux: 12, cotes: 14, tour: 1, carre: 0.8, profil: [[0.04, 0.05, 0.045], [0.05, 0.055, 0.05], [0.056, 0.042, 0.042], [0.035, 0.02, 0.03]], couleur: '#e23b3b' }) },
      { g: forme([[0, -0.04, -0.09], [0, -0.04, 0], [0, -0.04, 0.09], [0, -0.038, 0.145]], { anneaux: 10, cotes: 12, tour: 1, carre: 0.6, profil: [[0.045, 0.016], [0.056, 0.018], [0.062, 0.018], [0.04, 0.014]], couleur: '#ffffff' }) },
      ...[0.02, 0.05].map((z) => ({ g: boule(6), c: '#ffffff', p: [0, 0.045 - (z - 0.02) * 0.3, z], e: [0.03, 0.008, 0.009] })),
    ]), uni, pied);
    return { s, jambe, shorty, pied };
  });
  const prise = new THREE.Group();   // place du doudou serré dans les bras
  prise.position.set(0.07, 0.63, 0.21);
  prise.rotation.set(-0.05, 0, -0.6);
  corps.add(prise);

  const BAS = V(0, -1, 0), HAUT = V(0, 1, 0), q = new THREE.Quaternion();
  // distance, allure ; tour : rotation sur lui-même ; saute : 0 à 1 (en l'air) ; hauteur du saut ; arriere : la tête regarde derrière ;
  // peur : 1 crie, 0 sourit ; tremble ; attrape et calin : 0 à 1 ; leve : regarde vers le haut
  function poserA(t, { distance, allure, x, z, tour = 0, saute = 0, hauteur = 0, arriere = 0, peur = 1, tremble = 0, attrape = 0, calin = 0, leve = 0 }) {
    const f = distance / FOULEE_ENFANT, onde = f * Math.PI * 2, course = allure * (1 - saute);
    racine.position.set(x, hauteur, z);
    racine.rotation.y = tour;
    corps.position.y = 0.045 * Math.cos(onde * 2 - 0.4) * course - 0.03 * allure - tremble * 0.05;
    corps.position.x = Math.sin(t * 58) * 0.006 * tremble;
    const pench = 0.2 * allure - 0.12 * tremble, r = Math.sin(onde) * 0.12 * course;
    buste.maj(REPOS.map((p) => V(p.x, p.y, p.z + (p.y - 0.55) * pench)));
    dos.rotation.set(pench, -r, 0, 'YXZ');
    dos.position.set(0, 0.55 * (1 - Math.cos(pench)), -0.55 * Math.sin(pench));
    dos.position.y += 0.015 * Math.sin(onde * 2 - 1.5) * course;
    tete.position.set(0, 1.02, 0.47 * pench);
    tete.rotation.set(0.02 - leve * 0.45 + Math.sin(onde * 2) * 0.04 * course, arriere, Math.sin(onde) * 0.06 * course + (1 - peur) * Math.sin(t * 3) * 0.09, 'YXZ');

    poserVisage({
      peur, ouvre: Math.min(1, 0.6 + 0.25 * Math.sin(t * 11) + 0.35 * arriere),
      clin: cloche((t + 0.3) % 2.3, 0, 0.16, 0.07),
      rx: -0.3 * leve + 0.03 * Math.sin(t * 2.3), ry: 0.12 * Math.sin(t * 1.7) + 0.3 * arriere,
      ballotte: -0.05 * allure + 0.045 * Math.sin(onde * 2 - 0.9) * course,
    });

    for (const { s, jambe, shorty, pied } of jambes) {
      const e = foulee(f + (s > 0 ? 0.5 : 0), APPUI, PAS, 0.3);
      const zs = entre(e.z, s > 0 ? 0.34 : -0.3, saute), ys = entre(e.y, s > 0 ? 0.26 : 0.2, saute);
      const k = Math.max(allure, saute), zp = entre(s * 0.02, zs, k), yp = ys * k + 0.075, b = entre(e.bascule, s > 0 ? -0.2 : 1.1, saute) * k;
      const talon = Math.max(0, Math.sin(b)) * 0.06;
      pied.position.set(s * 0.078, yp + talon - corps.position.y, zp);
      pied.rotation.set(b, 0, 0);
      const h = V(s * 0.078, HANCHE, 0), a = V(s * 0.078, pied.position.y + 0.045, zp - 0.025), g = plier(THREE, h, a, 0.29, 0.29, 1);
      const pts = [h, h.clone().lerp(g, 0.55), g, g.clone().lerp(a, 0.5), a];
      jambe.maj(pts);
      shorty.maj([V(s * 0.07, HANCHE + 0.02, 0), h.clone().lerp(g, 0.45), h.clone().lerp(g, 0.92)]);
    }
    for (const { s, manche, paume, poing, ouverte } of bras) {
      const b = Math.sin(onde + (s > 0 ? 0 : Math.PI)) * course;
      const ep = V(s * 0.105, 0.915, 0.37 * pench);
      // course : coudes pliés ; saut : bras en l'air ; sinon le long du corps
      let cd = V(s * 0.215, 0.76 + Math.abs(b) * 0.03, ep.z - b * 0.17 - 0.03 * allure), mn = V(s * 0.17, 0.72 + b * 0.13, cd.z + 0.18);
      const vers = (c, m, k) => { cd.lerp(c, k); mn.lerp(m, k); };
      vers(V(s * 0.22, 0.75, 0.0), V(s * 0.2, 0.6, 0.05), 1 - Math.max(allure, saute));
      vers(V(s * 0.27, 1.03, 0.02), V(s * 0.3, 1.2, 0.06), saute);
      vers(V(s * 0.2, 0.85, 0.12), V(s * 0.09, 0.98, 0.21), tremble);
      vers(V(s * 0.19, 0.88, 0.17), V(s * 0.13, 0.93, 0.36), attrape);
      vers(V(s * 0.21, 0.78, 0.13), V(s * 0.05, 0.69 + s * 0.04, 0.33), calin);
      const m = (p, q) => p.clone().lerp(q, 0.5);
      manche.maj([ep, m(ep, cd), cd, m(cd, mn), mn]);
      const v = mn.clone().sub(cd).normalize();
      paume.position.copy(mn).addScaledVector(v, 0.012);
      paume.quaternion.setFromUnitVectors(BAS, v).multiply(q.setFromAxisAngle(HAUT, -s * 1.3));
      poing.visible = course > 0.5; ouverte.visible = !poing.visible;
    }
    racine.updateMatrixWorld(true);
  }
  return { racine, prise, poserA };
}
