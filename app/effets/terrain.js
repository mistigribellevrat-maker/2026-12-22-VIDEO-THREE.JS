// Herbe et terre : couleurs qui varient, zones usées, petit relief et touffes d'herbe en instances.
// Tout est calé sur la position au sol (et non sur chaque objet) : aucun motif ne se répète à l'œil.
// Le thème peut préciser theme.sol = { usures: [[x, z, rayon]], sansBrins: [[x, z, demiL, demiP]], rayonBrins }.
import { creerAlea } from '../moteur/aleatoire.js';

const DECLARATIONS = /* glsl */`
uniform float uSol, uSolTerre, uSolSec, uSolRelief;
uniform vec3 uSolUsures[10];
uniform sampler2D uHerbeC, uHerbeR, uTerreC, uTerreR;
// Part de terre nue : grandes taches de bruit + zones usées du thème. Même formule en JavaScript.
float partTerre(vec2 p) {
  float n = texture2D(uBruit, p * 0.061).r * 0.7 + texture2D(uBruit, p * 0.173 + 0.31).r * 0.3;
  float use = 0.0;
  for (int i = 0; i < 10; i++) if (uSolUsures[i].z > 0.0) use = max(use, 1.0 - smoothstep(0.35, 1.15, distance(p, uSolUsures[i].xy) / uSolUsures[i].z));
  float seuil = mix(0.86, 0.46, uSolTerre);
  return max(smoothstep(seuil - 0.04, seuil + 0.07, n), use * smoothstep(0.0, 0.5, uSolTerre + 0.25));
}
`;

const COULEUR = /* glsl */`
  vec2 p = vMonde.xz;
  float masque = masqueBalayage(uSol);
  float grain = texture2D(uBruit, p * 0.9).r;
  float terre = smoothstep(0.3, 0.7, partTerre(p) + (grain - 0.5) * 0.7);
  vec3 herbe = texture2D(uHerbeC, p * 0.5).rgb;
  float grand = texture2D(uBruit, p * 0.037 + 0.57).r;
  herbe *= mix(vec3(0.72, 0.86, 0.9), vec3(1.3, 1.18, 0.82), smoothstep(0.25, 0.75, grand));
  herbe = mix(herbe, herbe.g * vec3(1.45, 1.05, 0.42), uSolSec);
  vec3 sol = mix(herbe, texture2D(uTerreC, p * 0.62).rgb, terre);
  // liseré plus sombre là où l'herbe s'arrête
  sol *= 1.0 - 0.3 * smoothstep(0.0, 0.5, terre) * smoothstep(1.0, 0.5, terre);
  diffuseColor.rgb = mix(diffuseColor.rgb, sol, masque);
  rugCouche = mix(rugCouche, 0.95, masque);
  if (uSol > 0.0 && uSol < 1.0) lueurCouche = max(lueurCouche, 1.0 - smoothstep(0.0, 0.03, abs(coordBalayage() - frontBalayage(uSol))));
`;

const NORMALE = /* glsl */`
  vec2 p = vMonde.xz;
  float grain = texture2D(uBruit, p * 0.9).r;
  float terre = smoothstep(0.3, 0.7, partTerre(p) + (grain - 0.5) * 0.7);
  vec2 pente = mix(texture2D(uHerbeR, p * 0.5).xy, texture2D(uTerreR, p * 0.62).xy, terre) * 2.0 - 1.0;
  pente *= uSolRelief * masqueBalayage(uSol);
  normal = normalize(normal + (viewMatrix * vec4(pente.x, 0.0, pente.y, 0.0)).xyz);
`;

// Lecture de la texture de bruit en JavaScript (mêmes coordonnées que dans le shader).
function lecteurBruit(texture) {
  const { data, width: n } = texture.image;
  const lire = (x, y) => data[(((y % n) + n) % n * n + ((x % n) + n) % n) * 4] / 255;
  return (u, v) => {
    const x = u * n - 0.5, y = v * n - 0.5, i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j;
    return (lire(i, j) * (1 - a) + lire(i + 1, j) * a) * (1 - b) + (lire(i, j + 1) * (1 - a) + lire(i + 1, j + 1) * a) * b;
  };
}

// Une touffe : quatre brins fins, faces dans les deux sens, normales vers le haut (éclairés comme le sol).
function geometrieTouffe(THREE) {
  const positions = [], couleurs = [], normales = [];
  for (let i = 0; i < 4; i++) {
    const a = i * 1.7 + 0.4, r = 0.045 * (i ? 1 : 0);
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    const cx = Math.cos(a * 2.3) * 0.016, cz = Math.sin(a * 2.3) * 0.016;
    const h = 0.13 + 0.05 * ((i * 7) % 4) / 3;
    const pied1 = [x - cx, 0, z - cz], pied2 = [x + cx, 0, z + cz], pointe = [x * 2.4, h, z * 2.4];
    for (const [sommets, teintes] of [[[pied1, pied2, pointe], [0.55, 0.55, 1.25]], [[pied2, pied1, pointe], [0.55, 0.55, 1.25]]]) {
      sommets.forEach((s, k) => { positions.push(...s); normales.push(0, 1, 0); couleurs.push(teintes[k], teintes[k], teintes[k]); });
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(normales, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(couleurs, 3));
  return g;
}

function semer(ctx, p, creerAlea) {
  const { THREE, theme } = ctx;
  const reglage = theme.sol ?? {};
  const rayon = reglage.rayonBrins ?? 14;
  const triangles = [];
  let surface = 0;
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), n = new THREE.Vector3(), e = new THREE.Vector3();
  for (const mesh of ctx.objets('sol')) {
    if (mesh.userData.dynamique) continue;
    mesh.updateMatrixWorld();
    const g = mesh.geometry, pos = g.attributes.position, index = g.index;
    const total = index ? index.count : pos.count;
    for (let i = 0; i < total; i += 3) {
      [a, b, c].forEach((v, k) => v.fromBufferAttribute(pos, index ? index.getX(i + k) : i + k).applyMatrix4(mesh.matrixWorld));
      n.subVectors(b, a).cross(e.subVectors(c, a));
      const aire = n.length() / 2;
      if (!aire || n.y / (aire * 2) < 0.8 || Math.hypot((a.x + b.x + c.x) / 3, (a.z + b.z + c.z) / 3) > rayon) continue;
      surface += aire;
      triangles.push({ a: a.clone(), b: b.clone(), c: c.clone(), cumul: surface });
    }
  }
  if (!triangles.length || p.brins <= 0) return null;

  const bruit = lecteurBruit(ctx.bruit);
  const lisser = (x0, x1, x) => { const k = Math.min(1, Math.max(0, (x - x0) / (x1 - x0))); return k * k * (3 - 2 * k); };
  const seuil = 0.86 + (0.46 - 0.86) * p.terre;
  const nue = (x, z) => {
    const g = bruit(x * 0.061, z * 0.061) * 0.7 + bruit(x * 0.173 + 0.31, z * 0.173 + 0.31) * 0.3;
    let use = 0;
    for (const [ux, uz, r] of reglage.usures ?? []) use = Math.max(use, 1 - lisser(0.35, 1.15, Math.hypot(x - ux, z - uz) / r));
    return Math.max(lisser(seuil - 0.04, seuil + 0.07, g), use);
  };
  const alea = creerAlea('brins');
  const voulus = Math.min(1700, Math.round(surface * 11 * p.brins));
  const places = [], point = new THREE.Vector3();
  for (let essai = 0; essai < voulus * 2 && places.length < voulus; essai++) {
    const cible = alea() * surface;
    let bas = 0, haut = triangles.length - 1;
    while (bas < haut) { const m = (bas + haut) >> 1; if (triangles[m].cumul < cible) bas = m + 1; else haut = m; }
    const t = triangles[bas];
    let u = alea(), v = alea();
    if (u + v > 1) { u = 1 - u; v = 1 - v; }
    point.copy(t.a).multiplyScalar(1 - u - v).addScaledVector(t.b, u).addScaledVector(t.c, v);
    if (nue(point.x, point.z) > 0.25) continue;
    if ((reglage.sansBrins ?? []).some(([x, z, l, q]) => Math.abs(point.x - x) < l && Math.abs(point.z - z) < q)) continue;
    places.push(point.clone());
  }

  const materiau = ctx.brumer(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }));
  const uPousse = { value: 0 };
  const brume = materiau.onBeforeCompile;
  materiau.onBeforeCompile = (shader, renderer) => {
    brume(shader, renderer);
    shader.uniforms.uPousse = uPousse;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uPousse;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed *= uPousse;');
  };
  materiau.customProgramCacheKey = () => 'brins';
  const mesh = new THREE.InstancedMesh(geometrieTouffe(THREE), materiau, places.length);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), ech = new THREE.Vector3(), haut = new THREE.Vector3(0, 1, 0), teinte = new THREE.Color();
  const vert = new THREE.Color('#5f8a34'), sec = new THREE.Color('#a8913f');
  places.forEach((pos, i) => {
    const t = alea.entre(0.6, 1.25);
    mesh.setMatrixAt(i, m.compose(pos, q.setFromAxisAngle(haut, alea() * 6.3), ech.set(t, t * alea.entre(0.7, 1.4), t)));
    const grand = bruit(pos.x * 0.037 + 0.57, pos.z * 0.037 + 0.57);
    mesh.setColorAt(i, teinte.copy(vert).lerp(sec, Math.min(1, p.sec + Math.max(0, grand - 0.5) * 1.2)).multiplyScalar(alea.entre(0.75, 1.15)));
  });
  mesh.castShadow = false;
  mesh.receiveShadow = true;
  mesh.userData = { role: 'brins', dynamique: true };
  mesh.visible = false;
  ctx.scene.add(mesh);
  return { mesh, uPousse };
}

export default {
  id: 'terrain',
  nom: 'Herbe et terre',
  motCle: 'Splat mapping',
  explication: "Le code mélange herbe et terre selon une carte, puis plante des brins un par un.",
  parametres: [
    { id: 'terre', nom: 'Terre nue', min: 0, max: 1, pas: 0.05, defaut: 0.45 },
    { id: 'sec', nom: 'Herbe verte → sèche', min: 0, max: 1, pas: 0.05, defaut: 0.15 },
    { id: 'relief', nom: 'Relief', min: 0, max: 2, pas: 0.1, defaut: 1 },
    { id: 'brins', nom: "Brins d'herbe", min: 0, max: 1, pas: 0.05, defaut: 0.6 },
  ],
  roles: ['sol'],
  niveau: 15,
  balayage: true,

  installer(ctx, p) {
    const herbe = ctx.cuireMatiere('herbe');
    const terre = ctx.cuireMatiere('terre');
    const usures = ctx.theme.sol?.usures ?? [];
    const uniforms = {
      uSol: { value: 0 }, uSolTerre: { value: p.terre }, uSolSec: { value: p.sec }, uSolRelief: { value: p.relief },
      uSolUsures: { value: Array.from({ length: 10 }, (_, i) => new ctx.THREE.Vector3(...(usures[i] ?? [0, 0, 0]))) },
      uHerbeC: { value: herbe.couleur }, uHerbeR: { value: herbe.relief }, uTerreC: { value: terre.couleur }, uTerreR: { value: terre.relief },
    };
    const brins = semer(ctx, p, creerAlea);
    const greffe = ctx.ajouterGreffe('sol', { cle: 'terrain', niveau: this.niveau, uniforms, declarations: DECLARATIONS, couleur: COULEUR, normale: NORMALE });
    return { uniforms, greffe, brins, textures: [herbe, terre], scene: ctx.scene };
  },
  mettreAJour(etat, { dosage }) {
    etat.uniforms.uSol.value = dosage;
    if (!etat.brins) return;
    // les brins poussent une fois le balayage bien avancé
    const pousse = Math.min(1, Math.max(0, (dosage - 0.55) / 0.45));
    etat.brins.mesh.visible = pousse > 0;
    etat.brins.uPousse.value = pousse;
  },
  liberer(etat) {
    etat.greffe.retirer();
    etat.textures.forEach((t) => t.liberer());
    if (!etat.brins) return;
    const { mesh } = etat.brins;
    etat.scene.remove(mesh);
    mesh.geometry.dispose();
    mesh.material.dispose();
    mesh.dispose();
  },
};
