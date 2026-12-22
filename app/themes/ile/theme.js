// Île flottante, de jour : un moulin, un arbre, un bassin qui déborde en cascade, un pont de bois et
// de petits îlots. Unités : mètres. Le dessus de l'île est à y = 0, la façade regarde vers +z.
import { peau } from '../outils.js';

const MOULIN = { x: -0.9, z: -0.8 };
const BASSIN = { x: 1.25, z: 1.0, r: 0.85 };
const CHUTE = { x: 2.15, z: 2.08 };          // bord de l'île d'où tombe la cascade
const ILOT_PONT = { x: -3.55, z: 2.55, r: 0.72 };

const LUEURS = [
  { position: [-0.9, 1.9, 0.55], couleur: '#ffb45a', intensite: 2.4, portee: 5, halo: 1.6, forceHalo: 0.45, avance: 0.5 },
  { position: [-1.95, 1.22, 0.75], couleur: '#ffc46a', intensite: 2.0, portee: 4, halo: 1.1, forceHalo: 0.7, avance: 0.4 },
  { position: [-3.55, 1.02, 2.55], couleur: '#ffc46a', intensite: 2.0, portee: 4, halo: 1.1, forceHalo: 0.7, avance: 0.4 },
];

const PROJET = {
  version: 1,
  theme: 'ile',
  format: { largeur: 1080, hauteur: 1920, ips: 30 },
  plans: [
    { duree: 3, camera: 'large', texteHaut: "L'île volante", texteBas: 'Version jouet. Pas de panique.' },
    { duree: 3.4, camera: 'grosPlanBois', effet: 'bois', parametres: { largeur: 18, teinte: 0.05 }, texteHaut: 'Le bois', texteBas: 'Zéro arbre coupé, promis.' },
    { duree: 3.6, camera: 'grosPlanPierre', effet: 'pierre', parametres: { teinte: 0.55, bosses: 0.8, fissures: 0.3 }, texteHaut: 'La roche', texteBas: 'Elle vole. Ne pose pas de questions.' },
    { duree: 3.6, camera: 'grosPlanSol', effet: 'terrain', parametres: { terre: 0.3, brins: 0.8, sec: 0.05 }, texteHaut: "L'herbe", texteBas: 'Pas tondue depuis mille ans.' },
    { duree: 3.4, camera: 'grosPlanEau', effet: 'eau', parametres: {}, texteHaut: "L'eau", texteBas: 'Elle tombe où ? Mystère.' },
    { duree: 3.2, camera: 'grosPlanOmbres', effet: 'ombres', parametres: { noirceur: 0.65 }, texteHaut: 'Les ombres', texteBas: 'Enfin, les choses pèsent.' },
    { duree: 3, camera: 'grosPlanMousse', effet: 'mousse', parametres: { quantite: 0.35 }, texteHaut: 'La mousse', texteBas: 'Le toit a besoin d\'une douche.' },
    { duree: 3, camera: 'grosPlanCiel', effet: 'ciel', parametres: { nuages: 0.6, couleurs: 0.45 }, texteHaut: 'Le ciel', texteBas: 'Des nuages faits maison.' },
    { duree: 4, camera: 'final', texteHaut: 'Tu viens habiter ?', texteBas: 'Loyer : apprendre à coder.' },
  ],
  audio: { voix: null, musique: null, volumes: { voix: 1, musique: 0.35 } },
};

const CAMERAS = {
  large: { nom: 'Plan large', de: { position: [2.2, 3.2, 19.2], cible: [-0.35, -0.3, 0], fov: 40 }, a: { position: [0.8, 2.8, 17.8], cible: [-0.35, -0.3, 0], fov: 40 } },
  final: { nom: 'Plan large final', de: { position: [-5.6, 1.2, 17.2], cible: [-0.3, -0.1, 0], fov: 40 }, a: { position: [1.0, 3.8, 19.6], cible: [-0.3, -0.3, 0], fov: 40 } },
  grosPlanBois: { nom: 'Le pont', de: { position: [-6.4, 2.9, 10.2], cible: [-2.2, 0.4, 1.3], fov: 37 }, a: { position: [-5.2, 2.5, 10.4], cible: [-2.0, 0.4, 1.2], fov: 37 } },
  grosPlanPeinture: { nom: 'Le moulin', de: { position: [2.6, 2.6, 8.6], cible: [-0.9, 1.6, -0.6], fov: 40 }, a: { position: [1.4, 2.3, 8.2], cible: [-0.9, 1.6, -0.6], fov: 40 } },
  grosPlanPierre: { nom: 'Sous l\'île', de: { position: [-4.6, -2.0, 12.4], cible: [0, -1.5, 0], fov: 40 }, a: { position: [-2.4, -1.4, 12.0], cible: [0.1, -1.4, 0], fov: 40 } },
  grosPlanSol: { nom: 'Vue d\'en haut', de: { position: [3.0, 7.0, 9.2], cible: [-0.3, -0.1, 0.5], fov: 39 }, a: { position: [1.4, 6.2, 9.2], cible: [-0.3, -0.1, 0.5], fov: 39 } },
  grosPlanEau: { nom: 'La cascade', de: { position: [6.4, 3.6, 9.6], cible: [1.6, -0.5, 1.4], fov: 38 }, a: { position: [5.0, 3.1, 10.0], cible: [1.6, -0.6, 1.5], fov: 38 } },
  grosPlanMousse: { nom: 'Le toit', de: { position: [-5.0, 5.8, 8.0], cible: [-0.9, 2.5, -0.8], fov: 37 }, a: { position: [-3.8, 5.4, 8.2], cible: [-0.9, 2.5, -0.8], fov: 37 } },
  grosPlanLueur: { nom: 'La porte', de: { position: [-3.2, 2.0, 8.6], cible: [-1.1, 1.3, -0.3], fov: 39 }, a: { position: [-2.2, 1.7, 7.8], cible: [-1.1, 1.35, -0.3], fov: 39 } },
  grosPlanOmbres: { nom: 'Gros plan ombres', de: { position: [5.6, 5.4, 10.4], cible: [-0.4, 0.5, 0], fov: 38 }, a: { position: [4.2, 5.0, 11.0], cible: [-0.4, 0.5, 0], fov: 38 } },
  grosPlanCiel: { nom: 'Vers le ciel', de: { position: [3.0, -1.2, 18.5], cible: [-1.2, 3.4, 0], fov: 42 }, a: { position: [1.8, -1.0, 17.5], cible: [-1.4, 3.8, 0], fov: 42 } },
  grosPlanBrume: { nom: 'Sur les nuages', de: { position: [-6.0, 1.4, 18.0], cible: [-0.3, -1.0, 0], fov: 40 }, a: { position: [-4.0, 1.2, 17.6], cible: [-0.3, -1.0, 0], fov: 40 } },
};

// Cascade : un ruban animé qui tombe du bord de l'île et se dissout en bas. Animation fonction de t.
function cascade(ctx, depart, dehors) {
  const { THREE } = ctx;
  const N = 18, LARGE = 0.34;
  const cote = new THREE.Vector3(-dehors.z, 0, dehors.x);
  const positions = [], uv = [];
  const point = (i, s) => {
    const k = i / N;
    const avance = 0.55 * Math.sqrt(k) + 0.1 * k;
    const l = LARGE * (1 + k * 0.7);
    return [depart.x + dehors.x * avance + cote.x * s * l, 0.02 - 5.4 * k * k - 0.25 * k, depart.z + dehors.z * avance + cote.z * s * l];
  };
  for (let i = 0; i < N; i++) {
    for (const [di, s] of [[0, -1], [1, -1], [1, 1], [0, -1], [1, 1], [0, 1]]) {
      positions.push(...point(i + di, s));
      uv.push((s + 1) / 2, (i + di) / N);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  const uTemps = { value: 0 };
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uTemps },
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform float uTemps; varying vec2 vUv;
      void main() {
        float chute = vUv.y * vUv.y * 9.0 + vUv.y * 2.0 - uTemps * 2.6;
        float filet = sin(vUv.x * 19.0 + sin(vUv.x * 7.0) * 2.0);
        float traits = smoothstep(0.55, 0.95, sin(chute * 2.4 + filet * 2.2) * 0.5 + 0.5);
        float bord = smoothstep(0.0, 0.16, vUv.x) * smoothstep(1.0, 0.84, vUv.x);
        vec3 c = mix(vec3(0.10, 0.45, 0.80), vec3(0.75, 0.93, 1.0), traits * 0.8 + smoothstep(0.55, 1.0, vUv.y) * 0.5);
        gl_FragColor = vec4(c, bord * (0.88 - 0.88 * smoothstep(0.55, 1.0, vUv.y)));
        #include <colorspace_fragment>
      }`,
  });
  ctx.ajouter(g, m, { ombre: false, recoit: false, dynamique: true });
  return uTemps;
}

// Soude les pièces d'un groupe mobile (même matière = un seul appel de dessin). À appeler quand le
// groupe est encore à l'origine ; le résultat reste « dynamique » pour ne pas rejoindre le décor fixe.
function souder(ctx, groupe) {
  ctx.geo.fusionner(groupe);
  for (const m of groupe.children) { m.userData.dynamique = true; m.castShadow = false; }
}

function construire(ctx) {
  const { THREE, geo, ajouter, surface, scene } = ctx;
  const alea = ctx.alea('ile');
  const V = (x, y, z) => new THREE.Vector3(x, y, z);

  const herbeSol = surface('sol', '#79c54a', { rugosite: 0.95 });
  const bordure = surface('herbe', '#5ba53a', { rugosite: 0.95, facettes: true });
  const terre = surface('roche', '#b0764c', { facettes: true, rugosite: 0.9 });
  const roche = surface('roche', '#8d8199', { facettes: true, rugosite: 0.9 });
  const caillou = surface('roche', '#b9b3c4', { facettes: true, rugosite: 0.85 });
  const mur = surface('mur', '#f3e2bd');
  const toit = surface('toit', '#e0533f', { rugosite: 0.7 });
  const bois = surface('boiserie', '#a86b3f', { rugosite: 0.75 });
  const boisSombre = surface('boiserie', '#6f4530', { rugosite: 0.8 });
  const tronc = surface('vegetation', '#80553a', { rugosite: 0.9 });
  const feuilles = surface('herbe', '#3f9e4d', { rugosite: 0.9, facettes: true });
  const feuilles2 = surface('herbe', '#6cbc44', { rugosite: 0.9, facettes: true });
  const toile = surface('lointain', '#fff6e4', { rugosite: 0.9 });
  const fer = surface('metal', '#4a5270', { metal: 0.5, rugosite: 0.45 });
  const eau = surface('eau', '#2f9fd8', { rugosite: 0.35 });
  const fleurs = ['#ff6fa5', '#ffd23f'].map((c) => surface('herbe', c, { rugosite: 0.8, facettes: true }));
  const lampe = (couleur, allumee, force) => {
    const m = ctx.materiau(new THREE.MeshStandardMaterial({ color: couleur, roughness: 0.3 }), 'vitre');
    m.userData.lueur = { couleur: allumee, force };
    return m;
  };
  const carreau = lampe('#4f86c6', '#ffa63a', 1.1);
  const lanterne = lampe('#ffe9ae', '#ffb347', 2.0);

  const bloc = (mat, l, h, p, x, y, z, { fil = 'y', rot, ombre = true, parent, dynamique = false } = {}) =>
    ajouter(geo.boite(l, h, p, fil), mat, { position: [x, y, z], rotation: rot, ombre, parent, dynamique });
  const branche = (a, b, ra, rb, mat, options) => ajouter(geo.branche(V(...a), V(...b), ra, rb), mat, options);

  // ----- une île : dessus herbeux, bourrelet d'herbe, falaise de terre puis de roche en pointe -----
  function ile({ x = 0, y = 0, z = 0, rx, rz, profondeur, cotes, graine, parent, herbeBord = bordure }) {
    const a2 = ctx.alea(graine);
    const bords = Array.from({ length: cotes }, () => a2.entre(0.9, 1.08));
    const anneau = (echelle, h, bruit, dx = 0) => Array.from({ length: cotes + 1 }, (_, j) => {
      const i = j % cotes, a = -i / cotes * Math.PI * 2;    // sens qui tourne les faces vers l'extérieur
      const k = echelle * bords[i] * (1 + (bruit ? (((Math.sin(i * 12.9 + h * 7.3) * 43758.5) % 1) * bruit) : 0));
      return [x + dx + Math.cos(a) * rx * k, y + h + (bruit ? Math.sin(i * 5.1 + h * 3.7) * bruit * profondeur * 0.16 : 0), z + Math.sin(a) * rz * k];
    });
    const poser = (g, mat) => ajouter(geo.uvMetres(g), mat, { parent });
    const dessus = [anneau(0.001, 0, 0), anneau(0.45, 0, 0), anneau(0.75, 0, 0), anneau(1, 0, 0)];
    const g = peau(THREE, dessus).get(0);
    // le dessus regarde vers le haut
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i += 3) {
      const bx = p.getX(i + 1), by = p.getY(i + 1), bz = p.getZ(i + 1);
      const haut = (p.getZ(i + 1) - p.getZ(i)) * (p.getX(i + 2) - p.getX(i)) - (p.getX(i + 1) - p.getX(i)) * (p.getZ(i + 2) - p.getZ(i));
      if (haut < 0) { p.setXYZ(i + 1, p.getX(i + 2), p.getY(i + 2), p.getZ(i + 2)); p.setXYZ(i + 2, bx, by, bz); }
    }
    g.computeVertexNormals();
    poser(g, herbeSol);
    const P = profondeur;
    poser(peau(THREE, [anneau(1, 0, 0), anneau(1.07, -0.06, 0), anneau(1.04, -0.2, 0.07), anneau(0.95, -0.3, 0.05)]).get(0), herbeBord);
    poser(peau(THREE, [anneau(0.97, -0.16, 0), anneau(0.9, -0.14 * P, 0.14), anneau(0.76, -0.3 * P, 0.2)]).get(0), terre);
    poser(peau(THREE, [anneau(0.76, -0.3 * P, 0.2), anneau(0.6, -0.52 * P, 0.3, 0.05 * rx), anneau(0.34, -0.76 * P, 0.4, -0.04 * rx), anneau(0.02, -P, 0, 0.08 * rx)]).get(0), roche);
  }

  ile({ rx: 2.75, rz: 2.55, profondeur: 4.6, cotes: 26, graine: 'grande' });
  // blocs accrochés sous l'île et racines qui pendent
  for (const [x, y, z, t] of [[-1.6, -1.3, 1.2, 0.55], [1.5, -1.7, 0.7, 0.5], [-0.3, -2.6, 1.0, 0.55], [0.8, -3.2, -0.1, 0.4], [1.9, -0.95, -0.9, 0.55], [-2.0, -0.9, -0.6, 0.45], [0.1, -1.4, 2.0, 0.34]]) {
    ajouter(geo.rocher(alea), roche, { position: [x, y, z], echelle: [t, t * 1.25, t], rotation: [alea(), alea() * 6, alea()] });
  }
  for (const [x, z, l] of [[-1.5, 2.0, 1.7], [-0.4, 2.45, 1.1], [0.7, 2.35, 1.5], [2.5, 0.4, 1.3], [-2.55, 0.3, 1.0]]) {
    const milieu = [x + alea.entre(-0.2, 0.2), -l * 0.55, z + 0.06];
    branche([x, -0.15, z], milieu, 0.04, 0.026, tronc);
    branche(milieu, [milieu[0] + alea.entre(-0.3, 0.3), -l, z - 0.05], 0.026, 0.006, tronc);
  }

  // ----- moulin -----
  const { x: mx, z: mz } = MOULIN;
  ajouter(new THREE.CylinderGeometry(1.02, 1.12, 0.28, 10), caillou, { position: [mx, 0.14, mz] });
  ajouter(new THREE.CylinderGeometry(0.74, 0.95, 2.45, 10).toNonIndexed(), mur, { position: [mx, 1.5, mz] });
  ajouter(new THREE.CylinderGeometry(0.86, 0.86, 0.13, 10), boisSombre, { position: [mx, 2.74, mz] });
  ajouter(new THREE.ConeGeometry(1.1, 1.35, 10).toNonIndexed(), toit, { position: [mx, 3.46, mz] });
  ajouter(new THREE.ConeGeometry(0.72, 0.62, 10).toNonIndexed(), toit, { position: [mx, 3.98, mz], rotation: [0, 0.31, 0] });
  ajouter(new THREE.SphereGeometry(0.09, 8, 6), fer, { position: [mx, 4.35, mz] });
  // porte, avec un arrondi, et petites fenêtres
  const fx = mz + 0.93;
  bloc(bois, 0.56, 0.86, 0.1, mx, 0.71, fx - 0.02);
  ajouter(new THREE.CylinderGeometry(0.28, 0.28, 0.1, 14, 1, false, -Math.PI / 2, Math.PI), bois, { position: [mx, 1.14, fx - 0.02], rotation: [-Math.PI / 2, 0, 0] });
  for (const dx of [-0.33, 0.33]) bloc(boisSombre, 0.09, 0.92, 0.15, mx + dx, 0.72, fx - 0.01);
  ajouter(new THREE.TorusGeometry(0.325, 0.048, 6, 14, Math.PI), boisSombre, { position: [mx, 1.16, fx - 0.01] });
  ajouter(new THREE.SphereGeometry(0.035, 8, 6), fer, { position: [mx + 0.17, 0.74, fx + 0.05] });
  bloc(caillou, 0.78, 0.1, 0.36, mx, 0.33, fx + 0.14, { fil: 'x' });
  for (const [angle, y] of [[0, 1.82], [1.1, 1.15], [-1.1, 1.75]]) {
    const r = 0.95 - (y - 0.28) / 2.45 * 0.21;
    const groupe = new THREE.Group();
    groupe.position.set(mx + Math.sin(angle) * r, y, mz + Math.cos(angle) * r);
    groupe.rotation.y = angle;
    scene.add(groupe);
    ajouter(new THREE.CircleGeometry(0.19, 16), carreau, { parent: groupe, position: [0, 0, 0.02], ombre: false });
    ajouter(new THREE.TorusGeometry(0.205, 0.045, 6, 18), boisSombre, { parent: groupe, position: [0, 0, 0.025] });
    bloc(boisSombre, 0.035, 0.38, 0.03, 0, 0, 0.035, { parent: groupe });
    bloc(boisSombre, 0.38, 0.035, 0.02, 0, 0, 0.03, { parent: groupe, fil: 'x' });
  }

  // les ailes, qui tournent
  const ailes = new THREE.Group();
  scene.add(ailes);
  branche([mx, 2.38, mz + 0.6], [mx, 2.38, mz + 1.34], 0.1, 0.09, boisSombre);
  ajouter(new THREE.CylinderGeometry(0.17, 0.17, 0.16, 12), boisSombre, { parent: ailes, rotation: [Math.PI / 2, 0, 0] });
  for (let i = 0; i < 4; i++) {
    const aile = new THREE.Group();
    aile.rotation.z = i * Math.PI / 2;
    ailes.add(aile);
    const piece = (mat, l, h, p, x, y, z) => bloc(mat, l, h, p, x, y, z, { parent: aile, fil: l > h ? 'x' : 'y' });
    piece(bois, 0.08, 1.75, 0.06, 0, 0.95, 0.02);
    piece(toile, 0.4, 1.28, 0.02, 0.23, 1.14, 0);
    for (let k = 0; k < 4; k++) piece(bois, 0.44, 0.035, 0.035, 0.24, 0.52 + k * 0.41, 0.025);
    piece(bois, 0.035, 1.28, 0.035, 0.44, 1.14, 0.025);
  }
  souder(ctx, ailes);
  ailes.position.set(mx, 2.38, mz + 1.28);

  // ----- arbre -----
  branche([1.55, -0.05, -0.85], [1.68, 1.05, -0.9], 0.24, 0.17, tronc);
  branche([1.68, 1.05, -0.9], [1.55, 2.0, -0.95], 0.17, 0.09, tronc);
  branche([1.66, 1.1, -0.9], [2.35, 1.75, -0.6], 0.09, 0.05, tronc);
  branche([1.62, 1.35, -0.9], [0.95, 1.9, -1.2], 0.08, 0.04, tronc);
  for (let i = 0; i < 4; i++) {
    const a = i * 1.6 + 0.5;
    branche([1.56, 0.25, -0.86], [1.56 + Math.cos(a) * 0.5, -0.02, -0.86 + Math.sin(a) * 0.5], 0.11, 0.02, tronc);
  }
  const boule = new THREE.IcosahedronGeometry(1, 1);
  [[1.55, 2.35, -0.95, 0.78, feuilles], [2.25, 1.95, -0.65, 0.5, feuilles2], [0.95, 2.05, -1.15, 0.52, feuilles2],
    [1.85, 2.95, -1.05, 0.5, feuilles2], [1.2, 2.8, -0.75, 0.45, feuilles], [2.15, 2.5, -1.35, 0.5, feuilles]].forEach(([x, y, z, t, m]) => {
    ajouter(boule, m, { position: [x, y, z], echelle: [t, t * 0.85, t], rotation: [alea() * 3, alea() * 3, 0] });
  });

  // ----- bassin, ruisseau et cascade -----
  const nappe = (points, y) => {
    const g = new THREE.ShapeGeometry(new THREE.Shape(points.map(([x, z]) => new THREE.Vector2(x, z))));
    g.rotateX(Math.PI / 2);
    g.index.array.reverse();
    g.computeVertexNormals();
    const p = g.attributes.position;
    if (g.attributes.normal.getY(0) < 0) { g.index.array.reverse(); g.computeVertexNormals(); }
    for (let i = 0; i < p.count; i++) p.setY(i, y);
    ajouter(geo.uvMetres(g, 'z'), eau, { ombre: false });
  };
  nappe(Array.from({ length: 24 }, (_, i) => {
    const a = i / 24 * Math.PI * 2, k = 1 + 0.1 * Math.sin(a * 3 + 1);
    return [BASSIN.x + Math.cos(a) * BASSIN.r * k, BASSIN.z + Math.sin(a) * BASSIN.r * 0.9 * k];
  }), 0.02);
  const dehors = V(CHUTE.x - BASSIN.x, 0, CHUTE.z - BASSIN.z).normalize();
  const travers = [-dehors.z * 0.33, dehors.x * 0.33];
  nappe([[1.6, 1.42], [CHUTE.x, CHUTE.z]].flatMap(([x, z], i) => (i ? [[x + travers[0], z + travers[1]], [x - travers[0], z - travers[1]]] : [[x - travers[0], z - travers[1]], [x + travers[0], z + travers[1]]])), 0.026);
  for (let i = 0; i < 22; i++) {
    const a = i / 22 * Math.PI * 2 + alea.entre(-0.08, 0.08), k = 1 + 0.1 * Math.sin(a * 3 + 1), t = alea.entre(0.09, 0.17);
    const x = BASSIN.x + Math.cos(a) * (BASSIN.r * k + t * 0.6), z = BASSIN.z + Math.sin(a) * (BASSIN.r * 0.9 * k + t * 0.6);
    if ((x - BASSIN.x) * dehors.x + (z - BASSIN.z) * dehors.z > BASSIN.r * 0.75) continue;   // la sortie du ruisseau
    ajouter(geo.rocher(alea, 0), caillou, { position: [x, t * 0.25, z], echelle: [t, t * 0.65, t], rotation: [0, alea() * 6, 0] });
  }
  for (const s of [-1, 1]) for (const k of [0.45, 0.85]) {
    ajouter(geo.rocher(alea, 0), caillou, { position: [1.6 + (CHUTE.x - 1.6) * k + travers[0] * 1.35 * s, 0.05, 1.42 + (CHUTE.z - 1.42) * k + travers[1] * 1.35 * s], echelle: [0.13, 0.1, 0.13], rotation: [0, alea() * 6, 0] });
  }
  const temps = cascade(ctx, { x: CHUTE.x, z: CHUTE.z }, dehors);

  // ----- pont de bois vers un petit îlot -----
  ile({ x: ILOT_PONT.x, z: ILOT_PONT.z, rx: ILOT_PONT.r, rz: ILOT_PONT.r, profondeur: 1.5, cotes: 12, graine: 'pont' });
  const de = V(-2.05, 0.03, 1.35), vers = V(-3.05, 0.03, 2.22);
  const axe = vers.clone().sub(de), long = axe.length(), cap = Math.atan2(-axe.z, axe.x);
  const bord = V(-axe.z, 0, axe.x).normalize().multiplyScalar(0.37);
  const planche = (k) => de.clone().addScaledVector(axe, k).add(V(0, Math.sin(k * Math.PI) * 0.22, 0));
  for (let i = 0; i <= 8; i++) {
    const p = planche(i / 8);
    bloc(i % 2 ? bois : boisSombre, long / 9.4, 0.075, 0.72, p.x, p.y + 0.02, p.z, { fil: 'z', rot: [0, cap, 0] });
  }
  for (const s of [-1, 1]) {
    const poteaux = [0, 0.33, 0.67, 1].map((k) => planche(k).addScaledVector(bord, s));
    poteaux.forEach((p) => branche([p.x, p.y - 0.12, p.z], [p.x, p.y + 0.55, p.z], 0.045, 0.04, bois));
    for (let i = 0; i < 3; i++) branche([poteaux[i].x, poteaux[i].y + 0.47, poteaux[i].z], [poteaux[i + 1].x, poteaux[i + 1].y + 0.47, poteaux[i + 1].z], 0.025, 0.025, boisSombre);
  }

  // ----- lanternes -----
  for (const [x, y, z] of [[-1.95, 1.22, 0.75], [-3.55, 1.02, 2.55]]) {
    branche([x, 0, z], [x, y - 0.14, z], 0.05, 0.04, boisSombre);
    bloc(fer, 0.24, 0.04, 0.24, x, y - 0.13, z);
    bloc(lanterne, 0.17, 0.22, 0.17, x, y, z, { ombre: false });
    for (const dx of [-0.095, 0.095]) for (const dz of [-0.095, 0.095]) bloc(fer, 0.025, 0.24, 0.025, x + dx, y, z + dz, { ombre: false });
    ajouter(new THREE.ConeGeometry(0.2, 0.14, 4), fer, { position: [x, y + 0.18, z], rotation: [0, Math.PI / 4, 0] });
  }

  // ----- clôture, tonneau, caisse, fleurs, cailloux -----
  const piquets = [];
  for (let i = 0; i < 7; i++) {
    const a = -0.35 - i * 0.2;
    piquets.push([Math.cos(a) * 2.45, Math.sin(a) * 2.25]);
  }
  piquets.forEach(([x, z], i) => {
    bloc(bois, 0.09, 0.55, 0.09, x, 0.27, z, { rot: [0, 0, alea.entre(-0.08, 0.08)] });
    if (i) for (const h of [0.24, 0.42]) branche([piquets[i - 1][0], h, piquets[i - 1][1]], [x, h, z], 0.028, 0.028, boisSombre);
  });
  ajouter(new THREE.CylinderGeometry(0.22, 0.22, 0.5, 12).toNonIndexed(), bois, { position: [0.2, 0.25, -0.25] });
  for (const h of [0.1, 0.4]) ajouter(new THREE.TorusGeometry(0.224, 0.018, 6, 20), fer, { position: [0.2, h, -0.25], rotation: [Math.PI / 2, 0, 0] });
  bloc(boisSombre, 0.34, 0.34, 0.34, 0.55, 0.17, -0.62, { rot: [0, 0.4, 0] });
  const petit = new THREE.IcosahedronGeometry(1, 0);
  for (const [cx, cz, n] of [[-2.0, -0.6, 9], [0.0, 1.95, 8], [2.2, 0.3, 7], [-0.2, -2.0, 8], [-1.0, 1.3, 5]]) {
    for (let i = 0; i < n; i++) {
      const x = cx + alea.entre(-0.34, 0.34), z = cz + alea.entre(-0.28, 0.28), h = alea.entre(0.08, 0.17);
      branche([x, 0, z], [x, h, z], 0.008, 0.007, feuilles);
      ajouter(petit, fleurs[Math.floor(alea() * 2)], { position: [x, h, z], echelle: [0.05, 0.035, 0.05] });
    }
  }
  for (const [x, z, t] of [[-2.3, -1.2, 0.3], [2.35, -0.2, 0.24], [0.3, -1.9, 0.36], [-1.6, 1.75, 0.16]]) {
    ajouter(geo.rocher(alea), caillou, { position: [x, t * 0.35, z], echelle: [t, t * 0.7, t * 0.85], rotation: [0, alea() * 6, 0] });
  }

  // ----- petits îlots qui flottent autour -----
  const flotteurs = new THREE.Group();
  scene.add(flotteurs);
  [[3.7, -2.5, -1.2, 0.8], [-4.0, 2.6, -4.5, 0.95], [-3.0, -3.4, 0.2, 0.55], [4.3, 2.2, -5.5, 0.7]].forEach(([x, y, z, r], i) => {
    ile({ x, y, z, rx: r, rz: r * 0.9, profondeur: r * 2, cotes: 10, graine: 'ilot' + i, parent: flotteurs, herbeBord: feuilles2 });
    const objet = (geometrie, mat, position, echelle) => ajouter(geometrie, mat, { parent: flotteurs, position, echelle });
    objet(geo.branche(V(x + 0.1, y, z), V(x + 0.15, y + r * 0.75, z), r * 0.1, r * 0.06), tronc);
    objet(boule, feuilles2, [x + 0.15, y + r * 0.95, z], [r * 0.45, r * 0.4, r * 0.45]);
    objet(petit, roche, [x - r * 0.45, y + r * 0.07, z + r * 0.2], [r * 0.18, r * 0.12, r * 0.18]);
  });
  souder(ctx, flotteurs);

  // ----- nuages de coton, sous l'île et au loin -----
  const nuages = new THREE.Group();
  scene.add(nuages);
  [[-9, -8, -14, 1.7], [7, -9.5, -12, 2.0], [-2, -12, -20, 2.6], [12, -3, -26, 2.0], [-13, 3, -30, 2.2], [9, 9, -34, 1.8], [2, -10, -8, 1.3]].forEach(([x, y, z, t], i) => {
    const a2 = ctx.alea('nuage' + i);
    for (let k = 0; k < 6; k++) {
      ajouter(boule, toile, { parent: nuages, recoit: false, position: [x + (k - 2.5) * t * 0.62, y + a2.entre(-0.1, 0.35) * t * (k > 0 && k < 5 ? 1.6 : 0.4), z + a2.entre(-0.4, 0.4) * t], echelle: [t * a2.entre(0.6, 0.95), t * a2.entre(0.4, 0.65), t * 0.7] });
    }
  });
  souder(ctx, nuages);

  // ----- ciel et lumières -----
  ctx.ciel({ haut: '#2f78d8', horizon: '#a9dcff', soleil: { position: [-19, 18, -55], rayon: 2.2, couleur: '#fff1c4' } });
  scene.add(new THREE.HemisphereLight('#d8ecff', '#8d7488', 1.35));
  const soleil = new THREE.DirectionalLight('#fff0d4', 2.1);   // seule lumière avec ombres
  soleil.position.set(-6, 11, 8);
  Object.assign(soleil.shadow.camera, { left: -7, right: 7, top: 8, bottom: -8, near: 1, far: 35 });
  scene.add(soleil);

  return {
    lumiereOmbre: soleil,
    // ailes, flottaison et dérive des nuages : uniquement fonction de t
    animer(t) {
      temps.value = t;
      ailes.rotation.z = -t * 0.55 + 0.35;
      flotteurs.position.y = Math.sin(t * 0.8) * 0.14;
      nuages.position.x = t * 0.07;
    },
  };
}

export default {
  id: 'ile',
  nom: 'Île flottante',
  cameras: CAMERAS,
  // matières (app/matieres/) compatibles : à la fin ; « cibles » choisit les surfaces quand le décor s'y prête
  effets: ['terrain', 'bois', 'peinture', 'pierre', 'mousse', 'eau', 'lueur', 'ombres', 'ciel', 'brouillard', 'brique', 'marbre', 'tuiles', 'paves', 'neige', 'sable', 'glace', 'lave'],
  lueurs: LUEURS,
  sol: {
    usures: [[-0.9, 0.55, 0.65], [-1.45, 0.9, 0.55], [-2.05, 1.35, 0.55], [-3.35, 2.35, 0.45], [-0.3, 0.3, 0.45]],
    sansBrins: [[MOULIN.x, MOULIN.z, 1.05, 1.05], [BASSIN.x, BASSIN.z, 0.95, 0.9], [1.9, 1.75, 0.35, 0.4], [-0.9, 0.5, 0.45, 0.4]],
    rayonBrins: 6,
  },
  cadreOmbres: [0, 0, 14],
  nappesBrume: [
    { position: [0, -4.2, 3.5], largeur: 16, hauteur: 2.6 },
    { position: [0, -3.0, -6], largeur: 30, hauteur: 4 },
  ],
  projet: PROJET,
  // montrés dans la bibliothèque (FORMATS.md §7)
  objets: [
    { nom: 'Moulin', centre: [-0.9, 2.3, -0.3], recul: 9.5, angle: 0.3 },
    { nom: 'Île', centre: [-0.3, -0.4, 0], recul: 21, angle: 0.3, haut: 0.12 },
    { nom: 'Petit îlot', centre: [4.3, 2.2, -5.5], recul: 5, angle: 0.2, haut: 0.05 },
    { nom: 'Arbre', centre: [1.6, 1.7, -0.9], recul: 7, angle: 0.5 },
    { nom: 'Bassin et cascade', centre: [1.7, -0.3, 1.5], recul: 7.5, angle: 0.75, haut: 0.35 },
    { nom: 'Pont de bois', centre: [-2.55, 0.25, 1.8], recul: 4.6, angle: 0, haut: 0.35 },
    { nom: 'Lanterne sur pied', centre: [-1.95, 0.75, 0.75], recul: 3, angle: 0.1 },
    { nom: 'Tonneau et caisse', centre: [0.35, 0.25, -0.4], recul: 2.3, angle: 0.4, haut: 0.35 },
  ],
  construire,
};
