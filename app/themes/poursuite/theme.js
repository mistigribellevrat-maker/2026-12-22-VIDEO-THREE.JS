// Poursuite : un tyrannosaure court après un enfant dans la jungle… pour lui rendre son doudou.
// Les coureurs restent près de l'origine et courent vers +z ; c'est la jungle qui défile.
// L'histoire est écrite en secondes de vidéo (HISTOIRE) : garder les durées de plans du projet d'exemple.
import { borne, cloche, creerModelage, doux, entre, passage } from './modelage.js';
import { FOULEE, APPUI, creerDino } from './dino.js';
import { FOULEE_ENFANT, creerDoudou, creerEnfant } from './enfant.js';
import { creerJungle } from './jungle.js';
import { vitrine } from './vitrine.js';

const VITESSE = 6.2;
const HISTOIRE = { rugit: [6.5, 8.7], regarde: [9.5, 11.3], saut: 15.9, freine: 18.0, arret: 19.3, demiTour: [18.9, 19.6], baisse: [19.5, 21.0], lance: [22.5, 23.25] };

// Mètres parcourus depuis le début : course régulière, puis freinage doux.
function parcours(t) {
  const { freine, arret } = HISTOIRE, d = arret - freine, u = borne((t - freine) / d);
  return VITESSE * (Math.min(t, freine) + d * (u - (u ** 3 - u ** 4 / 2)));
}
// Écart entre le bassin du dinosaure et l'enfant, image par image.
const ECARTS = [[0, -15], [2.8, -7.2], [4.5, -5.9], [6.2, -6.0], [9, -5.7], [11.5, -5.4], [14.5, -6.2], [18, -6.4], [19.4, -5.7], [30, -5.7]];
function ecart(t) {
  let i = 0;
  while (i < ECARTS.length - 2 && t > ECARTS[i + 1][0]) i++;
  return entre(ECARTS[i][1], ECARTS[i + 1][1], doux((t - ECARTS[i][0]) / (ECARTS[i + 1][0] - ECARTS[i][0])));
}
const lacetX = (t) => 0.3 * Math.sin(t * 1.1) * (1 - passage(t, 18, 19.2));

const CAMERAS = {
  fuite: { nom: 'Face à la fuite', foyer: [0, 1.2, 0.15], de: { position: [0.7, 0.8, 3.9], cible: [0, 0.75, -2], fov: 50 }, a: { position: [1.0, 1.2, 5.2], cible: [0, 1.4, -2], fov: 50 } },
  profil: { nom: 'De trois quarts', foyer: [0.3, 1.6, -1.2], de: { position: [4.6, 1.5, 7.6], cible: [0, 1.5, -2.8], fov: 50 }, a: { position: [6.6, 2.2, 6.0], cible: [0, 1.5, -2.8], fov: 50 } },
  gueule: { nom: 'La gueule', foyer: [0.3, 3.4, -1.6], de: { position: [2.1, 2.9, 1.9], cible: [0.05, 3.45, -2.4], fov: 44 }, a: { position: [1.3, 2.7, 0.9], cible: [0.05, 3.5, -2.4], fov: 44 } },
  visage: { nom: 'Le visage de l’enfant', foyer: [0.1, 1.25, 0.2], de: { position: [0.8, 1.3, 2.7], cible: [0.05, 1.2, -0.3], fov: 44 }, a: { position: [0.5, 1.2, 2.1], cible: [0.03, 1.2, -0.3], fov: 44 } },
  pattes: { nom: 'Entre les pattes', foyer: [0, 1.2, -4], de: { position: [-1.3, 0.45, -11.2], cible: [0.1, 1.35, 0], fov: 46 }, a: { position: [1.2, 0.6, -10.2], cible: [0.1, 1.2, 0], fov: 46 } },
  tronc: { nom: 'Le tronc', foyer: [0.3, 1.3, -0.5], de: { position: [7.2, 1.2, 5.6], cible: [0, 1.4, -2.0], fov: 52 }, a: { position: [8.0, 1.5, 4.8], cible: [0, 1.4, -2.2], fov: 52 } },
  stop: { nom: 'Face à face', foyer: [0.05, 1.2, 0.1], de: { position: [1.9, 1.5, 4.9], cible: [0.1, 1.7, -2], fov: 50 }, a: { position: [1.5, 1.3, 3.4], cible: [0.05, 1.2, -2], fov: 50 } },
  doudou: { nom: 'Le doudou', foyer: [0.1, 1.2, -1.2], de: { position: [6.6, 2.1, 3.6], cible: [0.1, 1.2, -1.5], fov: 50 }, a: { position: [6.6, 1.9, 2.6], cible: [0.1, 1.15, -1.3], fov: 50 } },
  fin: { nom: 'Copains', foyer: [0.2, 1.1, -1], de: { position: [6.3, 1.6, -1.6], cible: [0, 0.95, -1.12], fov: 48 }, a: { position: [5.7, 1.4, -1.6], cible: [0, 0.95, -1.12], fov: 48 } },
};

const PROJET = {
  version: 1, theme: 'poursuite', format: { largeur: 1080, hauteur: 1920, ips: 30 },
  plans: [
    { duree: 3, camera: 'fuite', texteHaut: 'COURS !', texteBas: 'Et surtout, ne te retourne pas.' },
    { duree: 3.2, camera: 'profil', texteHaut: 'Il fait 8 mètres', texteBas: 'Et il court plus vite que le bus.' },
    { duree: 2.8, camera: 'gueule', texteHaut: 'Dents : énormes', texteBas: 'Brossage : jamais.' },
    { duree: 2.8, camera: 'visage', texteHaut: 'Jambes : petites', texteBas: 'Le match est mal parti.' },
    { duree: 2.9, camera: 'pattes', texteHaut: 'BOUM BOUM BOUM', texteBas: 'Non, ce n’est pas la musique.' },
    { duree: 3.3, camera: 'tronc', texteHaut: 'Un tronc !', texteBas: 'L’un saute. L’autre écrase.' },
    { duree: 3, camera: 'stop', texteHaut: 'C’est la fin…', texteBas: 'Adieu, monde cruel.' },
    { duree: 3.4, camera: 'doudou', texteHaut: 'Euh… pardon ?', texteBas: '« Tu avais oublié ton doudou. »' },
    { duree: 3.6, camera: 'fin', texteHaut: 'Merci, gros bêta !', texteBas: 'Il l’avait dans la main depuis le début.' },
  ],
  audio: { voix: null, musique: null, volumes: { voix: 1, musique: 1 } },
};

function construire(ctx) {
  const { THREE, scene } = ctx;
  const outil = creerModelage(ctx);
  const jungle = creerJungle(ctx, outil);
  const dino = creerDino(ctx, outil, scene);
  const enfant = creerEnfant(ctx, outil, scene);
  const doudou = creerDoudou(ctx, outil, scene);

  ctx.habiller('sol:herbe', 'herbe', { sec: 0.15 });
  ctx.habiller('sol:piste', 'sous-bois', {}, { teinte: '#ffcfa6' });
  ctx.habiller('vegetation', 'ecorce-pin', {}, { teinte: '#f3dcc4' });
  ctx.habiller('roche', 'roche');
  ctx.habiller('roche', 'mousse', { quantite: 0.7 }, { niveau: 6 });
  ctx.habiller('herbe:haie', 'herbe');
  ctx.habiller('creature:dino', 'ecailles', { taille: 0.3 });
  ctx.habiller('tissu:laine', 'tricot');

  // ----- le tronc en travers : il se casse en deux sous la patte -----
  const { souder, forme, peinte, poser } = outil;
  const ecorce = peinte('vegetation', 'tronc', { rugosite: 0.9 }), uni = peinte('lointain', 'uni', { rugosite: 0.38 });
  const moities = [-1, 1].map((s) => {
    const g = new THREE.Group();
    scene.add(g);
    // couché le long de x : bâti debout, puis basculé
    const r = [0, 0, -s * Math.PI / 2];
    poser(souder([
      { g: forme([[0, 0, 0], [0.02, 0.9, 0.03], [0, 1.8, 0], [0.03, 2.7, 0]], { anneaux: 12, cotes: 14, tour: 2.4, profil: [[0.27, 0.27], [0.29, 0.28], [0.3, 0.3], [0.33, 0.32]], couleur: '#ffffff' }), r },
      { g: forme([[0, 1.5, 0], [0, 1.65, 0.35], [0, 1.95, 0.55]], { anneaux: 6, cotes: 7, tour: 1.2, profil: [[0.09, 0.09], [0.06, 0.06], [0.035, 0.035]], couleur: '#ffffff' }), r },
    ]), ecorce, g);
    poser(souder(Array.from({ length: 9 }, (_, i) => ({ g: new THREE.ConeGeometry(0.075, 0.3 + (i % 3) * 0.12, 5), c: '#e2b577', p: [-s * 0.05, Math.cos(i * 2.1) * 0.15, Math.sin(i * 2.1) * 0.15], r: [0, 0, s * Math.PI / 2] }))), uni, g);
    return { s, g };
  });
  const LARGE_TRONC = parcours(HISTOIRE.saut + 0.32);
  // instant où une patte du dinosaure atteint le tronc
  let casse = HISTOIRE.saut;
  while (parcours(casse) + ecart(casse) + 1.1 < LARGE_TRONC) casse += 1 / 120;

  // ----- poussière : des bouffées à chaque pas -----
  const flou = document.createElement('canvas'), alea = ctx.alea('poussiere');
  flou.width = flou.height = 128;
  const pinceau = flou.getContext('2d');
  pinceau.fillStyle = '#000'; pinceau.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 26; i++) {
    const a = alea() * 6.283, r = alea() * 30, x = 64 + Math.cos(a) * r, y = 64 + Math.sin(a) * r, d = alea.entre(14, 32), g = pinceau.createRadialGradient(x, y, 0, x, y, d);
    g.addColorStop(0, 'rgba(255,255,255,0.2)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    pinceau.fillStyle = g; pinceau.fillRect(0, 0, 128, 128);
  }
  const NB = 60, bouffees = new THREE.InstancedMesh(new THREE.PlaneGeometry(2, 2), ctx.materiau(new THREE.MeshBasicMaterial({ color: '#d9b68a', alphaMap: new THREE.CanvasTexture(flou), transparent: true, opacity: 0.48, depthWrite: false }), 'lointain'), NB);
  bouffees.frustumCulled = false; bouffees.userData = { role: 'lointain', dynamique: true };
  scene.add(bouffees);
  const m4 = new THREE.Matrix4(), q0 = new THREE.Quaternion(), qv = new THREE.Quaternion(), Z = new THREE.Vector3(0, 0, 1), p3 = new THREE.Vector3(), e3 = new THREE.Vector3();
  const places = [], hasards = Array.from({ length: NB }, () => [alea(), alea(), alea()]);

  // pas du dinosaure déjà posés : [âge en secondes, mètres depuis l'appui, côté]
  function pas(t, n) {
    const f = (parcours(t) + ecart(t)) / FOULEE * 2, dernier = Math.floor(f), liste = [];
    for (let i = 0; i < n; i++) { const m = (f - dernier + i) * FOULEE / 2; liste.push([m / VITESSE + Math.max(0, t - HISTOIRE.arret + 0.3), m, (dernier - i) & 1 ? -1 : 1, dernier - i]); }
    return liste;
  }

  // ----- lointain, ciel et lumières -----
  const volcan = new THREE.Mesh(new THREE.LatheGeometry([[52, -2], [34, 7], [20, 18], [11, 29], [7, 36], [5.5, 35], [0.1, 33]].map(([x, y]) => new THREE.Vector2(x, y)), 40), new THREE.MeshBasicMaterial({ color: '#8fb3b4', fog: false }));
  volcan.position.set(-14, 0, -135); volcan.userData = { role: 'lointain', dynamique: true };
  scene.add(volcan);
  ctx.ciel({ haut: '#3f94cf', horizon: '#ffe3ad', soleil: { position: [22, 21, 50], rayon: 2.4, couleur: '#fff0c0' } });
  scene.fog = new THREE.Fog('#dfe3b4', 16, 72);
  scene.add(new THREE.HemisphereLight('#dcefff', '#6d6a3c', 1.5));
  const soleil = new THREE.DirectionalLight('#ffe2b0', 3.1);
  soleil.position.set(9, 15, 9);
  soleil.target.position.set(0, 0, -3);
  scene.add(soleil.target);
  Object.assign(soleil.shadow.camera, { left: -11, right: 11, top: 13, bottom: -13, near: 1, far: 45 });
  soleil.shadow.radius = 3;
  scene.add(soleil);

  const A = new THREE.Vector3(), B = new THREE.Vector3(), qa = new THREE.Quaternion(), qb = new THREE.Quaternion();
  return {
    lumiereOmbre: soleil,
    ombresMobiles: true,
    animer(t) {
      const H = HISTOIRE, D = parcours(t), allure = 1 - passage(t, H.freine + 0.2, H.arret);
      jungle.poserA(D);

      // dinosaure
      const gentil = passage(t, 21.2, 21.9), z = ecart(t);
      const gueule = Math.max((0.12 + 0.12 * Math.sin(t * 7) * allure) * (1 - gentil * 0.9), 0.95 * cloche(t, ...H.rugit, 0.35), 0.75 * cloche(t, 1.6, 2.9, 0.3), 0.7 * cloche(t, 12.2, 13.4, 0.3), 0.55 * cloche(t, 19.3, 20.6, 0.3), 0);
      dino.poserA(t, { distance: D + z, allure, baisse: passage(t, ...H.baisse), gueule, gentil, tend: passage(t, 21.4, 22.2) * (1 - passage(t, 23.4, 24.2)), x: lacetX(t - 0.6) - 0.05, z });

      // enfant
      const k = (t - H.saut) / 0.64, vol = k > 0 && k < 1 ? 1 : 0;
      const calin = passage(t, H.lance[1] - 0.05, H.lance[1] + 0.4), attrape = passage(t, 22.1, 22.6) * (1 - calin);
      const demi = passage(t, ...H.demiTour);
      enfant.poserA(t, {
        distance: D, allure, x: lacetX(t), z: 0, tour: demi * Math.PI + passage(t, 23.6, 24.6) * -1.0,
        saute: vol * doux(Math.min(k, 1 - k) * 5), hauteur: vol ? 4 * k * (1 - k) * 0.72 : 0,
        arriere: 0.95 * cloche(t, ...H.regarde, 0.35), peur: 1 - passage(t, 21.7, 22.05),
        tremble: passage(t, 19.7, 20.2) * (1 - passage(t, 21.6, 22.1)), attrape, calin, leve: demi * (1 - 0.7 * passage(t, 20, 21)) * 0.9,
      });

      // doudou : dans la main du dinosaure, puis en vol, puis dans les bras de l'enfant
      const v = borne((t - H.lance[0]) / (H.lance[1] - H.lance[0]));
      dino.main.getWorldPosition(A); dino.main.getWorldQuaternion(qa);
      enfant.prise.getWorldPosition(B); enfant.prise.getWorldQuaternion(qb);
      doudou.position.lerpVectors(A, B, v);
      // il passe à côté de la tête, pas à travers
      doudou.position.y += 4 * v * (1 - v) * 0.5;
      doudou.position.x += Math.sin(Math.PI * Math.min(1, v * 1.15)) * 1.15;
      doudou.quaternion.slerpQuaternions(qa, qb, doux(v));
      if (v > 0 && v < 1) doudou.rotateX(-doux(v) * Math.PI * 2);

      // tronc
      const zt = LARGE_TRONC - D, a = Math.max(0, t - casse);
      for (const { s, g } of moities) {
        g.visible = zt > -60 && zt < 60;
        const h = Math.max(0, 2.6 * a - 4.9 * a * a);
        g.position.set(lacetX(H.saut) + s * (0.02 + 0.9 * (1 - Math.exp(-a * 3))), 0.25 + h, zt + 0.5 * (1 - Math.exp(-a * 3)));
        g.rotation.set(-a * 2.2 * Math.exp(-a * 1.2), -s * 0.75 * (1 - Math.exp(-a * 4)), s * Math.min(0.5, a * 3) * Math.exp(-a * 2.5));
      }

      // poussière
      const marques = pas(t, 5);
      for (let i = 0; i < NB; i++) {
        const [age, m, cote] = marques[Math.floor(i / 12)], [r1, r2, r3] = hasards[i], ang = r1 * 6.283;
        const vie = age / (0.55 + r2 * 0.35), taille = vie < 1 ? 0.62 * Math.sin(Math.PI * vie ** 0.5) * (0.5 + r3) : 0;
        const loin = 0.3 + 0.75 * (1 - Math.exp(-age * 5)) * (0.5 + r2);
        p3.set(lacetX(t - 0.6) + cote * 0.5 + Math.cos(ang) * loin, 0.16 + age * (0.4 + r3 * 0.7), z + FOULEE * APPUI * 0.5 + 0.3 - m + Math.sin(ang) * loin);
        places[i] = [p3.x, p3.y, p3.z, Math.max(taille, 0.0001), ang];
      }
    },
    // la caméra tremble à chaque pas du dinosaure, et davantage quand il rugit
    cadrer(camera, t) {
      const loin = camera.position.distanceTo(A.set(0, 1, ecart(t) + 1)), force = 0.055 * borne(9 / (loin + 1), 0.3, 1.4);
      let y = 0;
      for (const [age] of pas(t, 3)) if (age < 0.6) y += Math.exp(-age * 9) * Math.sin(age * 42) * force;
      const r = 0.012 * cloche(t, ...HISTOIRE.rugit, 0.35);
      camera.position.y += y + Math.sin(t * 61) * r;
      camera.position.x += Math.sin(t * 73) * r + lacetX(t) * 0.8;
      camera.rotation.z += y * 0.12;
      camera.updateMatrixWorld();
      // les bouffées font face à la caméra
      places.forEach(([px, py, pz, e, ang], i) => bouffees.setMatrixAt(i, m4.compose(p3.set(px, py, pz), q0.copy(camera.quaternion).multiply(qv.setFromAxisAngle(Z, ang)), e3.setScalar(e))));
      bouffees.instanceMatrix.needsUpdate = true;
    },
  };
}

export default {
  id: 'poursuite',
  nom: 'Poursuite dans la jungle',
  cameras: CAMERAS,
  effets: ['brouillard', 'neige', 'lave', 'sable'],
  cibles: { neige: ['sol', 'roche', 'vegetation'], lave: ['sol:piste'], sable: ['sol:piste'] },
  projet: PROJET,
  vitrine,
  photos: [{ nom: 'feuille-coeur', opacite: true }],
  // montrés dans la bibliothèque (FORMATS.md §7), une fois la course terminée : la jungle ne bouge plus
  objets: [
    { nom: 'Arbre géant', centre: [-5.5, 3.2, 12.4], recul: 14, angle: 1.2, haut: 0 },
    { nom: 'Palmier', centre: [-4.3, 3.6, 6.4], recul: 14, angle: 1.0, haut: -0.05 },
    { nom: 'Bananier', centre: [-4.6, 0.7, 9.5], recul: 6, angle: 1.3, haut: 0.12 },
  ],
  construire,
};
