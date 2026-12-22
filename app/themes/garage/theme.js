// Garage de nuit en ville, néons roses, cyan et orange. Unités : mètres. La façade est à z = 0 et
// regarde vers +z, le sol est à y = 0. La voiture, inventée de toutes pièces, est la vedette.
import { lisser, peau, ombreContact } from '../outils.js';

const ROSE = '#ff1f8e', CYAN = '#12e0ff', ORANGE = '#ff8a12';

// Tubes néon : des lignes brisées posées face à +z. Ils servent aussi aux halos de l'effet « lueur ».
const cercle = (x, y, r, n, z) => Array.from({ length: n + 1 }, (_, i) => [x + Math.cos(i / n * Math.PI * 2) * r, y + Math.sin(i / n * Math.PI * 2) * r, z]);
const TUBES = [
  // encadrement cyan de l'ouverture
  { couleur: CYAN, points: [[-2.86, 0.35, 0.12], [-2.86, 3.5, 0.12], [2.86, 3.5, 0.12], [2.86, 0.35, 0.12]] },
  // enseigne : un éclair rose dans un anneau orange
  { couleur: ROSE, points: [[0.3, 6.05, 0.14], [-0.48, 4.98, 0.14], [0.02, 4.98, 0.14], [-0.3, 3.95, 0.14], [0.55, 5.22, 0.14], [0.05, 5.22, 0.14], [0.3, 6.05, 0.14]] },
  { couleur: ORANGE, points: cercle(0, 5.0, 1.3, 40, 0.1) },
  // traits de vitesse de chaque côté de l'enseigne
  { couleur: CYAN, points: [[-2.75, 5.3, 0.12], [-1.65, 5.3, 0.12]] },
  { couleur: CYAN, points: [[-2.4, 4.85, 0.12], [-1.65, 4.85, 0.12]] },
  { couleur: CYAN, points: [[1.65, 5.3, 0.12], [2.75, 5.3, 0.12]] },
  { couleur: CYAN, points: [[1.65, 4.85, 0.12], [2.4, 4.85, 0.12]] },
  // à l'intérieur : deux barres au mur du fond et un chevron
  { couleur: ROSE, points: [[-2.5, 2.72, -4.36], [2.5, 2.72, -4.36]] },
  { couleur: ORANGE, points: [[1.1, 1.75, -4.36], [1.65, 2.2, -4.36], [2.2, 1.75, -4.36]] },
  { couleur: ORANGE, points: [[1.1, 1.35, -4.36], [1.65, 1.8, -4.36], [2.2, 1.35, -4.36]] },
  // bâtiment voisin de gauche
  { couleur: ROSE, points: [[-4.35, 1.1, -0.19], [-4.35, 4.4, -0.19]] },
];
const NEONS = TUBES.flatMap((t) => t.points.slice(1).map((b, i) => ({ a: t.points[i], b, couleur: t.couleur })));

// Huit grandes sources reflétées par le sol mouillé.
const REFLETS = [
  { a: [-2.86, 0.35, 0.12], b: [-2.86, 3.5, 0.12], couleur: CYAN, force: 0.8 },
  { a: [2.86, 0.35, 0.12], b: [2.86, 3.5, 0.12], couleur: CYAN, force: 0.8 },
  { a: [-2.86, 3.5, 0.12], b: [2.86, 3.5, 0.12], couleur: CYAN, force: 0.7 },
  { a: [0.3, 6.05, 0.14], b: [-0.3, 3.95, 0.14], couleur: ROSE, force: 1.6 },
  { a: [-1.3, 5.0, 0.1], b: [1.3, 5.0, 0.1], couleur: ORANGE, force: 0.8 },
  { a: [-4.35, 1.1, -0.19], b: [-4.35, 4.4, -0.19], couleur: ROSE, force: 1.3 },
  { a: [4.3, 0.6, -0.18], b: [4.3, 2.8, -0.18], couleur: ORANGE, force: 1.1 },
  { a: [-2.5, 2.72, -4.36], b: [2.5, 2.72, -4.36], couleur: ROSE, force: 0.9 },
];

const LUEURS = [
  { position: [-1.7, 4.0, 1.5], couleur: ROSE, intensite: 7, portee: 9, halo: 0.1, forceHalo: 0 },
  { position: [3.3, 1.7, 1.6], couleur: CYAN, intensite: 5, portee: 8, halo: 0.1, forceHalo: 0 },
  { position: [0.2, 2.75, -2.6], couleur: ORANGE, intensite: 4.5, portee: 7, halo: 1.3, forceHalo: 0.45, positionHalo: [-1.0, 2.87, -2.2], avance: 0.3 },
];

const PROJET = {
  version: 1,
  theme: 'garage',
  format: { largeur: 1080, hauteur: 1920, ips: 30 },
  plans: [
    { duree: 3, camera: 'large', texteHaut: 'Le garage secret', texteBas: 'Pour l\'instant : un jouet en plastique.' },
    { duree: 3.6, camera: 'grosPlanPeinture', effet: 'peinture', parametres: { teinte: 195, usure: 0.45 }, texteHaut: 'La peinture', texteBas: 'Ce mur a connu des jours meilleurs.' },
    { duree: 4, camera: 'grosPlanMetal', effet: 'metal', parametres: { rouille: 0.3, brillance: 0.85 }, texteHaut: 'Le métal', texteBas: 'La caisse brille. Le rideau rouille.' },
    { duree: 4.2, camera: 'grosPlanSol', effet: 'mouille', parametres: {}, texteHaut: 'Le sol mouillé', texteBas: 'Il a plu. Enfin… le code a plu.' },
    { duree: 3.2, camera: 'grosPlanOmbres', effet: 'ombres', parametres: {}, texteHaut: 'Les ombres', texteBas: 'La voiture arrête de léviter.' },
    { duree: 4.2, camera: 'grosPlanLueur', effet: 'lueur', parametres: {}, texteHaut: 'On branche !', texteBas: 'La facture d\'électricité pleure.' },
    { duree: 3, camera: 'grosPlanCiel', effet: 'ciel', parametres: { nuages: 0.6, etoiles: 0.3, couleurs: 0.7 }, texteHaut: 'Le ciel', texteBas: 'Pollution lumineuse offerte.' },
    { duree: 3.2, camera: 'grosPlanBrume', effet: 'brouillard', parametres: { densite: 0.6 }, texteHaut: 'La brume', texteBas: 'Ambiance film de casse.' },
    { duree: 3.6, camera: 'final', texteHaut: 'Elle démarre quand ?', texteBas: 'Après le permis. 100 % code.' },
  ],
  audio: { voix: null, musique: null, volumes: { voix: 1, musique: 0.35 } },
};

const CAMERAS = {
  large: { nom: 'Plan large', de: { position: [1.0, 2.7, 14.2], cible: [0, 2.45, 0], fov: 40 }, a: { position: [0.2, 2.35, 12.9], cible: [0, 2.3, 0], fov: 40 } },
  final: { nom: 'Plan large final', de: { position: [-3.4, 1.2, 12.8], cible: [0, 2.0, 0.6], fov: 42 }, a: { position: [-1.0, 2.2, 14.4], cible: [0, 2.35, 0], fov: 41 } },
  grosPlanPeinture: { nom: 'Gros plan mur', de: { position: [-6.2, 3.0, 11.0], cible: [-1.8, 3.6, 0], fov: 38 }, a: { position: [-4.6, 3.2, 10.2], cible: [-1.6, 3.7, 0], fov: 38 } },
  grosPlanMetal: { nom: 'Gros plan voiture', de: { position: [-3.0, 2.5, 13.4], cible: [0.05, 0.85, 1.5], fov: 37 }, a: { position: [-2.0, 2.0, 12.4], cible: [0.05, 0.85, 1.5], fov: 37 } },
  grosPlanSol: { nom: 'Au ras des flaques', de: { position: [-2.4, 1.7, 11.6], cible: [-0.1, 0.45, 2.6], fov: 42 }, a: { position: [-1.0, 1.4, 10.4], cible: [0, 0.5, 2.4], fov: 42 } },
  grosPlanOmbres: { nom: 'Gros plan ombres', de: { position: [-6.4, 6.0, 10.2], cible: [0.1, 0.6, 1.0], fov: 38 }, a: { position: [-5.0, 5.4, 11.0], cible: [0.1, 0.6, 1.0], fov: 38 } },
  grosPlanLueur: { nom: 'Les néons', de: { position: [1.9, 1.7, 12.4], cible: [0, 2.8, 0], fov: 42 }, a: { position: [0.6, 2.1, 11.4], cible: [0, 3.0, 0], fov: 42 } },
  grosPlanCiel: { nom: 'Vers le ciel', de: { position: [2.4, 1.0, 18], cible: [-0.4, 7.4, 0], fov: 42 }, a: { position: [1.4, 0.9, 17], cible: [-0.6, 8.0, 0], fov: 42 } },
  grosPlanBrume: { nom: 'Ambiance', de: { position: [-6.6, 1.3, 10.6], cible: [-0.2, 1.6, 0], fov: 42 }, a: { position: [-5.2, 1.15, 10.2], cible: [0, 1.6, 0], fov: 42 } },
};

// Valeur interpolée dans une table [x, valeur] triée par x.
function courbe(table, x) {
  if (x <= table[0][0]) return table[0][1];
  for (let i = 1; i < table.length; i++) {
    const [b, vb] = table[i], [a, va] = table[i - 1];
    if (x <= b) return va + (vb - va) * (x - a) / (b - a);
  }
  return table[table.length - 1][1];
}

// Coupé sportif imaginaire : nez bas en coin, ailes arrière larges, habitacle en goutte, aileron.
// Repère de la voiture : l'avant vers +x, les roues posées sur y = 0.
function voiture(ctx, groupe, m) {
  const { THREE, geo, ajouter } = ctx;
  const XAV = 1.4, XAR = -1.36, RAYON = 0.37, ARCHE = 0.45;
  const largeur = [[-2.2, 0.82], [-1.9, 0.95], [-1.35, 1.01], [-0.6, 0.9], [0.4, 0.89], [1.4, 0.98], [1.9, 0.88], [2.25, 0.6]];
  const epaule = [[-2.2, 0.86], [-1.9, 0.93], [-1.35, 0.95], [-0.7, 0.84], [0.5, 0.82], [1.4, 0.87], [1.85, 0.68], [2.25, 0.42]];
  const dessus = [[-2.2, 0.9], [-1.35, 0.92], [-0.2, 0.86], [0.7, 0.82], [1.4, 0.72], [1.9, 0.57], [2.25, 0.39]];
  const bas = [[-2.2, 0.46], [-1.95, 0.27], [-1.5, 0.2], [1.9, 0.18], [2.25, 0.23]];
  const plancher = (x) => {
    let y = courbe(bas, x);
    for (const c of [XAV, XAR]) if (Math.abs(x - c) < ARCHE) y = Math.max(y, RAYON + Math.sqrt(ARCHE * ARCHE - (x - c) ** 2) - 0.03);
    return y;
  };

  const xs = [-2.2, -2.12, -2.0, -1.9, -0.7, -0.3, 0.15, 0.55, 1.9, 2.05, 2.17, 2.25];
  for (const c of [XAV, XAR]) for (let k = 0; k <= 10; k++) xs.push(c + ARCHE * Math.cos(k / 10 * Math.PI) * 0.999);
  xs.push(XAV - ARCHE - 0.01, XAV + ARCHE + 0.01, XAR - ARCHE - 0.01, XAR + ARCHE + 0.01);
  xs.sort((a, b) => a - b);
  const profil = (x) => {
    const w = courbe(largeur, x), yb = plancher(x), ys = Math.max(courbe(epaule, x), yb + 0.06), yc = courbe(dessus, x);
    return [[x, yb, 0], [x, yb, w * 0.86], [x, yb + 0.035, w * 0.97], [x, yb + (ys - yb) * 0.48, w], [x, ys - 0.07, w * 0.975], [x, ys, w * 0.87], [x, yc, w * 0.52], [x, yc + 0.02, 0]];
  };
  const poser = (geometrie, mat, angle = 42) => ajouter(geo.uvMetres(lisser(THREE, geometrie, angle)), mat, { parent: groupe });
  const miroir = (s) => [...s].reverse().map(([x, y, z]) => [x, y, -z]);
  // en miroir, les points sont parcourus de haut en bas : le numéro de bande est inversé
  for (const [sections, rang] of [[xs.map(profil), (j) => j], [xs.map((x) => miroir(profil(x))), (j) => 6 - j]]) {
    for (const [q, g] of peau(THREE, sections, (i, j) => (rang(j) <= 1 ? 1 : 0))) poser(g, q ? m.noir : m.peinture);
  }
  // nez et poupe fermés
  for (const [x, sens] of [[2.25, 1], [-2.2, -1]]) {
    const s = profil(x), milieu = [x, (s[0][1] + s[7][1]) / 2, 0], points = [];
    for (let j = 0; j < s.length - 1; j++) {
      for (const cote of [1, -1]) {
        const a = [s[j][0], s[j][1], s[j][2] * cote], b = [s[j + 1][0], s[j + 1][1], s[j + 1][2] * cote];
        points.push(...milieu, ...(sens * cote > 0 ? [...b, ...a] : [...a, ...b]));
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
    g.computeVertexNormals();
    poser(g, m.peinture, 20);
  }

  // habitacle : une bulle vitrée, toit peint
  const toits = [[-1.55, 0.9], [-1.15, 1.06], [-0.75, 1.21], [-0.35, 1.28], [0.02, 1.25], [0.35, 1.11], [0.62, 0.96], [0.88, 0.8]];
  const bulle = (x) => {
    const y = courbe(toits, x), y0 = courbe(dessus, x) - 0.04, k = Math.min(1, Math.max(0, (y - y0) / 0.42));
    const wb = courbe([[-1.55, 0.5], [-1.0, 0.74], [0.2, 0.76], [0.88, 0.62]], x), wt = wb - 0.2 * k;
    return [[x, y0, wb], [x, y, wt], [x, y + 0.04 * k, wt * 0.55], [x, y + 0.05 * k, 0]];
  };
  const xb = toits.map((t) => t[0]);
  for (const sections of [xb.map(bulle), xb.map((x) => miroir(bulle(x)))]) {
    const toit = (i, j) => { const col = sections[0][0][2] > 0 ? j : 2 - j; return col > 0 && i >= 2 && i <= 3 ? 1 : 0; };
    for (const [q, g] of peau(THREE, sections, toit)) poser(g, q ? m.peinture : m.vitre, 50);
  }
  const jonc = (a, b, r, mat) => ajouter(geo.branche(new THREE.Vector3(...a), new THREE.Vector3(...b), r, r, 6), mat, { parent: groupe });
  for (const s of [1, -1]) {
    const z = (p) => [p[0], p[1], p[2] * s];
    for (let i = 0; i < xb.length - 1; i++) jonc(z(bulle(xb[i])[1]), z(bulle(xb[i + 1])[1]), 0.024, m.peinture);
    jonc(z(bulle(-0.42)[0]), z(bulle(-0.42)[1]), 0.03, m.noir);
    // rétroviseur
    jonc([0.55, 0.86, 0.72 * s], [0.62, 0.99, 0.98 * s], 0.022, m.noir);
    ajouter(lisser(THREE, geo.boite(0.14, 0.1, 0.22), 30), m.peinture, { parent: groupe, position: [0.63, 1.01, 1.03 * s], rotation: [0, s * 0.18, 0] });
    // bas de caisse, ouïe latérale, phare effilé, feu arrière
    ajouter(geo.boite(1.86, 0.09, 0.05, 'x'), m.noir, { parent: groupe, position: [0.02, 0.22, 0.89 * s], rotation: [0, -s * 0.004, 0] });
    ajouter(geo.boite(0.36, 0.14, 0.03, 'x'), m.noir, { parent: groupe, position: [-0.72, 0.56, 0.905 * s], rotation: [0, s * 0.07, 0.35] });
    ajouter(geo.boite(0.4, 0.035, 0.14, 'x'), m.phare, { parent: groupe, position: [2.0, courbe(epaule, 2.0) - 0.012, 0.56 * s], rotation: [s * 0.18, s * 0.24, -0.52], ombre: false });
    ajouter(geo.boite(0.04, 0.07, 0.52), m.feu, { parent: groupe, position: [-2.21, 0.78, 0.45 * s], ombre: false });
    // échappements
    ajouter(new THREE.CylinderGeometry(0.075, 0.075, 0.16, 12), m.jante, { parent: groupe, position: [-2.2, 0.42, 0.5 * s], rotation: [0, 0, Math.PI / 2] });
    // aileron
    jonc([-1.93, 0.9, 0.6 * s], [-2.05, 1.14, 0.62 * s], 0.035, m.noir);
    ajouter(geo.boite(0.34, 0.14, 0.03, 'x'), m.peinture, { parent: groupe, position: [-2.08, 1.16, 0.97 * s] });
  }
  ajouter(lisser(THREE, geo.boite(0.34, 0.045, 1.94, 'z'), 30), m.peinture, { parent: groupe, position: [-2.08, 1.17, 0], rotation: [0, 0, 0.1] });
  // lame avant, prise d'air, diffuseur arrière
  ajouter(geo.boite(0.34, 0.045, 1.42, 'z'), m.noir, { parent: groupe, position: [2.14, 0.2, 0] });
  ajouter(geo.boite(0.03, 0.09, 0.8), m.noir, { parent: groupe, position: [2.255, 0.31, 0] });
  ajouter(geo.boite(0.2, 0.16, 1.3), m.noir, { parent: groupe, position: [-2.12, 0.36, 0] });
  // le dessous, pour qu'on ne voie pas au travers
  ajouter(geo.boite(1.7, 0.3, 1.3, 'x'), m.noir, { parent: groupe, position: [0.02, 0.4, 0] });

  // deux bandes de course sur le capot et la poupe
  for (const [x0, x1] of [[0.9, 2.24], [-2.19, -1.56]]) {
    const liste = [x0, ...xs.filter((x) => x > x0 && x < x1), x1];
    for (const [a, b] of [[0.09, 0.21], [-0.21, -0.09]]) {
      const sections = liste.map((x) => {
        const p = profil(x), y = (z) => p[7][1] + (p[6][1] - p[7][1]) * Math.min(1, Math.abs(z) / p[6][2]) + 0.008;
        return [[x, y(b), b], [x, y(a), a]];
      });
      for (const g of peau(THREE, sections).values()) ajouter(geo.uvMetres(g), m.bande, { parent: groupe, ombre: false });
    }
  }

  // roues
  const tour = (pts, n) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), n);
  const pneu = lisser(THREE, tour([[0.25, -0.13], [0.33, -0.15], [RAYON, -0.11], [RAYON, 0.11], [0.33, 0.15], [0.25, 0.13]], 24).toNonIndexed(), 40);
  for (const xw of [XAV, XAR]) for (const s of [1, -1]) {
    const z = (courbe(largeur, xw) - 0.14) * s;
    const roue = new THREE.Group();
    roue.position.set(xw, RAYON, z);
    roue.scale.z = 1;
    roue.rotation.y = s > 0 ? 0 : Math.PI;     // la face à jante regarde vers l'extérieur
    groupe.add(roue);
    ajouter(pneu, m.pneu, { parent: roue, rotation: [Math.PI / 2, 0, 0] });
    ajouter(new THREE.CylinderGeometry(0.25, 0.25, 0.08, 24), m.noir, { parent: roue, position: [0, 0, 0.04], rotation: [Math.PI / 2, 0, 0] });
    ajouter(new THREE.TorusGeometry(0.245, 0.028, 8, 28), m.jante, { parent: roue, position: [0, 0, 0.13] });
    ajouter(geo.boite(0.08, 0.18, 0.05), m.etrier, { parent: roue, position: [-0.14, 0.04, 0.09] });
    for (let k = 0; k < 5; k++) {
      const a = k / 5 * Math.PI * 2 + 0.3;
      for (const d of [-0.11, 0.11]) ajouter(geo.boite(0.032, 0.23, 0.03), m.jante, { parent: roue, position: [Math.sin(a + d) * 0.13, Math.cos(a + d) * 0.13, 0.135], rotation: [0, 0, -a - d * 0.4] });
    }
    ajouter(new THREE.CylinderGeometry(0.055, 0.06, 0.06, 10), m.jante, { parent: roue, position: [0, 0, 0.14], rotation: [Math.PI / 2, 0, 0] });
    ombreContact(ctx, { parent: groupe, position: [xw, 0.012, z], largeur: 0.8, profondeur: 0.5, force: 0.7 });
  }
  ombreContact(ctx, { parent: groupe, position: [0, 0.008, 0], largeur: 5.4, profondeur: 2.6, force: 0.55 });
}

function construire(ctx) {
  const { THREE, geo, ajouter, surface, scene } = ctx;
  const alea = ctx.alea('garage');
  const V = (x, y, z) => new THREE.Vector3(x, y, z);

  const mur = surface('mur', '#6b3f7e', { rugosite: 0.9, etiquette: 'atelier' });
  const murFond = surface('mur', '#2f7286', { rugosite: 0.9, etiquette: 'fond' });
  const murVoisin = surface('mur', '#34457c', { rugosite: 0.9, etiquette: 'voisin' });
  const beton = surface('toit', '#2c2946', { rugosite: 0.8 });
  const sol = surface('sol', '#41425c', { rugosite: 0.8 });
  const bois = surface('boiserie', '#b0704a', { rugosite: 0.7 });
  const boisSombre = surface('boiserie', '#6e4638', { rugosite: 0.8 });
  const acier = surface('metal', '#8f94b8', { metal: 0.3, rugosite: 0.5 });
  const acierSombre = surface('metal', '#4a4a68', { metal: 0.3, rugosite: 0.5 });
  const futBleu = surface('metal', '#2f8fd0', { metal: 0.2, rugosite: 0.5 });
  const futRouge = surface('metal', '#d2543f', { metal: 0.2, rugosite: 0.5 });
  const futJaune = surface('metal', '#e2a62c', { metal: 0.2, rugosite: 0.5 });
  const lointain = surface('lointain', '#1c1942', { rugosite: 1 });
  const pneu = surface('lointain', '#181824', { rugosite: 0.75 });
  const auto = {
    peinture: surface('carrosserie', '#f02a55', { rugosite: 0.35, metal: 0.15 }),
    bande: surface('carrosserie', '#f4f1ff', { rugosite: 0.35 }),
    jante: surface('carrosserie', '#c9cde4', { rugosite: 0.35, metal: 0.3 }),
    noir: pneu,
    etrier: surface('lointain', '#ff9a1f', { rugosite: 0.4 }),
    pneu,
  };
  const vitres = new Map();   // une matière par sorte de lampe : moins d'appels de dessin
  const lampe = (couleur, allumee, force) => {
    const cle = [couleur, allumee, force].join();
    if (!vitres.has(cle)) {
      const m = ctx.materiau(new THREE.MeshStandardMaterial({ color: couleur, roughness: 0.3 }), 'vitre');
      m.userData.lueur = allumee ? { couleur: allumee, force } : false;
      vitres.set(cle, m);
    }
    return vitres.get(cle);
  };
  auto.vitre = lampe('#2a3560', null);
  auto.phare = lampe('#dfe8ff', '#cfe4ff', 2.2);
  auto.feu = lampe('#b01430', '#ff1030', 2.0);

  const bloc = (mat, l, h, p, x, y, z, { fil = 'y', rot, ombre = true, parent } = {}) =>
    ajouter(geo.boite(l, h, p, fil), mat, { position: [x, y, z], rotation: rot, ombre, parent });
  const cylindre = (mat, r, h, x, y, z, { rot, cotes = 20, ombre = true, rayonHaut = r } = {}) =>
    ajouter(new THREE.CylinderGeometry(rayonHaut, r, h, cotes), mat, { position: [x, y, z], rotation: rot, ombre });

  // ----- sol et trottoir -----
  const terrain = new THREE.PlaneGeometry(70, 70);
  terrain.rotateX(-Math.PI / 2);
  ajouter(geo.uvMetres(terrain, 'z'), sol, { ombre: false });
  for (let x = -9; x <= 9; x += 1.0) if (Math.abs(x) > 3.2) bloc(beton, 0.96, 0.12, 0.9, x, 0.06, 0.55, { fil: 'x' });
  bloc(acierSombre, 5.4, 0.02, 0.14, 0, 0.012, 0.02, { fil: 'x', ombre: false });   // caniveau

  // ----- le box -----
  bloc(murFond, 5.5, 3.45, 0.2, 0, 1.72, -4.5);
  for (const s of [-1, 1]) {
    bloc(mur, 0.2, 3.45, 4.5, s * 2.82, 1.72, -2.3);
    bloc(mur, 0.85, 3.45, 0.35, s * 3.14, 1.72, -0.18);         // piliers de façade
    bloc(beton, 0.95, 0.35, 0.45, s * 3.14, 0.17, -0.14);
  }
  bloc(beton, 5.6, 0.14, 4.6, 0, 3.5, -2.3, { fil: 'x' });      // plafond
  bloc(mur, 7.13, 3.4, 0.35, 0, 5.2, -0.19, { fil: 'x' });      // façade au-dessus
  bloc(beton, 7.4, 0.22, 0.62, 0, 6.98, -0.1, { fil: 'x' });    // corniche
  bloc(mur, 7.13, 1.9, 0.3, 0, 8.02, -0.22, { fil: 'x' });
  bloc(beton, 7.4, 0.18, 0.55, 0, 9.05, -0.14, { fil: 'x' });
  // fenêtres de l'étage
  const fenetreAllumee = lampe('#54619a', '#ffb45a', 0.9);
  const fenetreEteinte = lampe('#38406c', null);
  [-2.35, -0.8, 0.8, 2.35].forEach((x, i) => {
    bloc(i % 3 === 1 ? fenetreAllumee : fenetreEteinte, 0.9, 1.1, 0.04, x, 8.0, -0.05, { ombre: false });
    bloc(beton, 1.04, 0.1, 0.16, x, 7.4, -0.03, { fil: 'x' });
    bloc(acierSombre, 0.05, 1.1, 0.05, x, 8.0, -0.02);
    bloc(acierSombre, 0.9, 0.05, 0.04, x, 8.2, -0.02, { fil: 'x' });
  });
  // toit : citerne et antenne
  cylindre(boisSombre, 0.62, 0.95, -2.2, 9.9, -0.9, { cotes: 14 });
  cylindre(beton, 0.72, 0.35, -2.2, 10.54, -0.9, { cotes: 14, rayonHaut: 0.04 });
  for (const x of [-2.55, -1.85]) bloc(acierSombre, 0.07, 0.3, 0.07, x, 9.3, -0.65);
  bloc(acierSombre, 0.04, 1.5, 0.04, 2.5, 9.85, -0.4);
  for (const [y, l] of [[10.45, 0.6], [10.2, 0.42]]) bloc(acierSombre, l, 0.035, 0.035, 2.5, y, -0.4, { fil: 'x' });

  // ----- rideau métallique : enroulé en haut, quelques lames descendues -----
  cylindre(acier, 0.17, 5.3, 0, 3.27, -0.22, { rot: [0, 0, Math.PI / 2] });
  bloc(acierSombre, 5.45, 0.2, 0.2, 0, 3.33, 0.0, { fil: 'x' });
  for (let i = 0; i < 4; i++) bloc(acier, 5.3, 0.115, 0.045, 0, 3.17 - i * 0.125, -0.02 + (i % 2) * 0.012, { fil: 'x' });
  bloc(acierSombre, 5.3, 0.06, 0.09, 0, 2.70, -0.02, { fil: 'x' });
  bloc(acierSombre, 0.3, 0.05, 0.05, 0, 2.66, 0.05, { fil: 'x' });
  for (const x of [-2.66, 2.66]) bloc(acierSombre, 0.1, 3.4, 0.14, x, 1.7, -0.02);

  // ----- établi, panneau d'outils, étagères -----
  bloc(bois, 2.3, 0.1, 0.78, -1.45, 0.98, -3.95, { fil: 'x' });
  for (const x of [-2.5, -0.4]) for (const z of [-4.25, -3.65]) bloc(acierSombre, 0.08, 0.93, 0.08, x, 0.47, z);
  bloc(boisSombre, 2.15, 0.06, 0.62, -1.45, 0.36, -3.95, { fil: 'x' });
  bloc(boisSombre, 2.2, 1.25, 0.06, -1.45, 1.85, -4.36, { fil: 'x' });
  // outils accrochés : clés, marteau, scie ronde
  for (let i = 0; i < 4; i++) {
    const x = -2.3 + i * 0.22, h = 0.5 - i * 0.06;
    bloc(acier, 0.05, h, 0.03, x, 1.95, -4.3);
    ajouter(new THREE.TorusGeometry(0.055, 0.02, 6, 12, Math.PI * 1.55), acier, { position: [x, 1.95 + h / 2 + 0.04, -4.3], rotation: [0, 0, -0.9] });
  }
  bloc(boisSombre, 0.06, 0.45, 0.05, -1.2, 1.9, -4.29);
  bloc(acierSombre, 0.26, 0.11, 0.09, -1.2, 2.15, -4.29, { fil: 'x' });
  cylindre(acier, 0.24, 0.025, -0.7, 1.95, -4.3, { rot: [Math.PI / 2, 0, 0], cotes: 16 });
  cylindre(futRouge, 0.07, 0.04, -0.7, 1.95, -4.28, { rot: [Math.PI / 2, 0, 0], cotes: 10 });
  // sur l'établi : étau, pots de peinture, boîte à outils
  bloc(acierSombre, 0.24, 0.16, 0.2, -2.25, 1.11, -3.8);
  bloc(acier, 0.3, 0.06, 0.06, -2.25, 1.22, -3.66, { fil: 'x' });
  [[futBleu, -1.75], [futJaune, -1.5]].forEach(([m, x]) => cylindre(m, 0.11, 0.24, x, 1.15, -4.0, { cotes: 14 }));
  bloc(futRouge, 0.56, 0.24, 0.28, -0.75, 1.15, -3.9, { fil: 'x' });
  bloc(acier, 0.3, 0.04, 0.04, -0.75, 1.34, -3.9, { fil: 'x' });
  for (const x of [-0.89, -0.61]) bloc(acier, 0.035, 0.08, 0.035, x, 1.3, -3.9);
  // étagère de droite
  for (const y of [0.55, 1.25]) {
    bloc(boisSombre, 0.5, 0.05, 1.7, 2.45, y, -3.4, { fil: 'z' });
    for (let i = 0; i < 4; i++) {
      const h = alea.entre(0.18, 0.34);
      cylindre([futBleu, futJaune, acier, futRouge][(i + (y > 1 ? 1 : 0)) % 4], 0.13, h, 2.45, y + 0.025 + h / 2, -4.05 + i * 0.4, { cotes: 12 });
    }
  }
  for (const z of [-4.2, -2.6]) bloc(acierSombre, 0.06, 1.5, 0.06, 2.2, 0.75, z);
  // suspension allumée
  bloc(acierSombre, 0.03, 0.42, 0.03, -1.0, 3.22, -2.2);
  cylindre(acierSombre, 0.3, 0.2, -1.0, 2.98, -2.2, { rayonHaut: 0.08 });
  cylindre(lampe(ORANGE, ORANGE, 1.5), 0.2, 0.05, -1.0, 2.865, -2.2, { ombre: false });

  // ----- pneus, fûts, cônes -----
  const profilPneu = [[0.18, -0.11], [0.3, -0.12], [0.34, -0.06], [0.34, 0.06], [0.3, 0.12], [0.18, 0.11], [0.18, -0.11]];
  const gomme = lisser(THREE, new THREE.LatheGeometry(profilPneu.map(([r, y]) => new THREE.Vector2(r, y)), 18).toNonIndexed(), 40);
  for (const [x, z, n] of [[2.05, -1.25, 4], [3.15, 1.6, 3]]) {
    for (let i = 0; i < n; i++) ajouter(gomme, pneu, { position: [x + alea.entre(-0.03, 0.03), 0.12 + i * 0.238, z + alea.entre(-0.03, 0.03)] });
    ombreContact(ctx, { position: [x, 0.01, z], largeur: 1.0, profondeur: 1.0 });
  }
  const fut = (mat, x, y, z) => {
    cylindre(mat, 0.3, 0.86, x, y + 0.43, z);
    for (const h of [0.03, 0.3, 0.57, 0.84]) ajouter(new THREE.TorusGeometry(0.305, 0.02, 6, 22), acierSombre, { position: [x, y + h, z], rotation: [Math.PI / 2, 0, 0] });
    cylindre(acierSombre, 0.05, 0.03, x + 0.14, y + 0.87, z + 0.08, { cotes: 8 });
    ombreContact(ctx, { position: [x, y + 0.012, z], largeur: 0.95, profondeur: 0.95 });
  };
  fut(futBleu, -3.12, 0, 0.62);
  fut(futJaune, -4.05, 0.12, 0.5);
  fut(futRouge, -2.3, 0, -1.7);
  fut(futJaune, -2.45, 0, 1.3);                                  // celui qu'on voit à côté de la voiture
  for (const [x, z] of [[2.75, 3.5], [-2.95, 2.0]]) {
    bloc(pneu, 0.42, 0.05, 0.42, x, 0.025, z);
    cylindre(auto.etrier, 0.15, 0.55, x, 0.32, z, { rayonHaut: 0.03, cotes: 14 });
    cylindre(auto.bande, 0.101, 0.09, x, 0.33, z, { rayonHaut: 0.081, cotes: 14, ombre: false });
  }
  // plaque d'égout
  cylindre(acierSombre, 0.45, 0.012, -1.9, 0.008, 4.6, { cotes: 24, ombre: false });
  ajouter(new THREE.TorusGeometry(0.34, 0.018, 4, 24), acier, { position: [-1.9, 0.016, 4.6], rotation: [Math.PI / 2, 0, 0], ombre: false });

  // ----- bâtiments voisins et ville au loin -----
  for (const [x, l, h] of [[-5.3, 3.4, 5.6], [5.4, 3.6, 4.4]]) {
    bloc(murVoisin, l, h, 1.0, x, h / 2, -0.75, { fil: 'x' });
    bloc(beton, l + 0.2, 0.18, 1.2, x, h + 0.06, -0.7, { fil: 'x' });
    for (const dx of [-0.6, 0.6]) {
      bloc(dx > 0 === x > 0 ? fenetreAllumee : fenetreEteinte, 0.7, 0.9, 0.04, x + dx + (x > 0 ? 0.25 : -0.25), h - 1.1, -0.23, { ombre: false });
      bloc(beton, 0.84, 0.08, 0.14, x + dx + (x > 0 ? 0.25 : -0.25), h - 1.6, -0.21, { fil: 'x' });
    }
  }
  bloc(acierSombre, 1.1, 2.3, 0.08, 4.9, 1.15, -0.22);              // porte de service
  bloc(lampe(ORANGE, ORANGE, 1.5), 0.09, 2.2, 0.09, 4.3, 1.7, -0.18, { ombre: false });
  bloc(acierSombre, 0.14, 5.4, 0.14, -3.72, 2.7, -0.05);             // descente d'eau
  for (let i = 0; i < 26; i++) {
    const cote = i % 2 ? 1 : -1;
    const x = cote * alea.entre(1.5, 17), z = alea.entre(-30, -13), h = alea.entre(7, 16), l = alea.entre(2.2, 4.2);
    bloc(lointain, l, h, 2, x, h / 2, z, { ombre: false });
    for (let k = 0; k < 7; k++) {
      bloc(alea() < 0.3 ? fenetreAllumee : fenetreEteinte, 0.28, 0.4, 0.04, x + (Math.floor(alea() * 4) - 1.5) * l * 0.21, h - 0.7 - Math.floor(alea() * 9) * 0.75, z + 1.02, { ombre: false });
    }
  }
  // fil électrique entre les immeubles
  const points = Array.from({ length: 9 }, (_, i) => V(-7 + i * 1.75, 7.3 - Math.sin(i / 8 * Math.PI) * 0.7, 0.9));
  for (let i = 0; i < 8; i++) ajouter(geo.branche(points[i], points[i + 1], 0.012, 0.012, 4), auto.noir, { ombre: false });

  // ----- néons -----
  for (const t of TUBES) {
    const mat = lampe(t.couleur, t.couleur, 1.5);
    for (let i = 0; i < t.points.length - 1; i++) {
      ajouter(geo.branche(V(...t.points[i]), V(...t.points[i + 1]), 0.038, 0.038, 6), mat, { ombre: false, recoit: false });
    }
    for (const p of t.points) ajouter(new THREE.SphereGeometry(0.04, 6, 4), mat, { position: p, ombre: false, recoit: false });
  }

  // ----- la voiture -----
  const groupe = new THREE.Group();
  groupe.position.set(0.05, 0, 1.5);
  groupe.rotation.y = -0.98;
  scene.add(groupe);
  voiture(ctx, groupe, auto);

  // ----- ciel et lumières -----
  ctx.ciel({ haut: '#0d0b2b', horizon: '#4a2c6e', lune: { position: [9, 36, -50], rayon: 1.7 } });
  scene.add(new THREE.HemisphereLight('#a79cff', '#4a3350', 1.9));
  const rue = new THREE.DirectionalLight('#dfe0ff', 2.0);    // seule lumière avec ombres
  rue.position.set(-8.5, 9, 6.5);
  Object.assign(rue.shadow.camera, { left: -9, right: 9, top: 11, bottom: -9, near: 1, far: 40 });
  scene.add(rue);
  const contre = new THREE.DirectionalLight('#ff5fae', 1.1);
  contre.position.set(8, 4, 5);
  scene.add(contre);

  return { lumiereOmbre: rue };
}

export default {
  id: 'garage',
  nom: 'Garage néon',
  cameras: CAMERAS,
  // matières (app/matieres/) compatibles : à la fin ; « cibles » choisit les surfaces quand le décor s'y prête
  effets: ['mouille', 'metal', 'peinture', 'ombres', 'lueur', 'ciel', 'brouillard', 'brique', 'beton', 'panneaux', 'paves', 'neige', 'lave', 'marbre'],
  // deux matières sur des murs différents : la brique sur l'atelier et le voisin, le béton sur le mur du fond
  cibles: { brique: ['mur:atelier', 'mur:voisin'], beton: ['mur:fond'] },
  lueurs: LUEURS,
  neons: NEONS,
  reflets: REFLETS,
  // effet « sol mouillé » : flaques autour de la voiture
  sol: { flaques: [[-1.3, 4.6, 1.3], [1.5, 6.2, 0.9], [-2.4, 2.4, 0.8], [2.4, 2.2, 0.8], [-0.2, 8.6, 1.2]] },
  cadreOmbres: [0, 0, 22],
  nappesBrume: [
    { position: [0, 0.5, 4.8], largeur: 18, hauteur: 1.2 },
    { position: [0, 0.7, -3.0], largeur: 6, hauteur: 1.6 },
    { position: [0, 2.0, -10], largeur: 44, hauteur: 5 },
  ],
  projet: PROJET,
  // montrés dans la bibliothèque (FORMATS.md §7)
  objets: [
    { nom: 'Voiture de sport', centre: [0.05, 0.6, 1.5], recul: 9, angle: -0.5 },
    { nom: 'Garage', centre: [0, 4.4, 0], recul: 20, angle: 0.3, haut: 0.05 },
    { nom: 'Enseigne au néon', centre: [0, 5.2, 0], recul: 10, angle: 0.2, haut: 0 },
    { nom: 'Établi et outils', centre: [-1.45, 1.4, -3.95], recul: 5, angle: 0.15 },
    { nom: 'Pile de pneus', centre: [3.15, 0.36, 1.6], recul: 2.7, angle: 0.2, haut: 0.3 },
    { nom: 'Fût', centre: [-3.12, 0.45, 0.62], recul: 2.7, angle: -0.5 },
    { nom: 'Cône de chantier', centre: [2.75, 0.28, 3.5], recul: 1.8, angle: 0.2 },
    { nom: 'Citerne', centre: [-2.2, 9.9, -0.9], recul: 5.5, angle: -0.3, haut: 0 },
  ],
  construire,
};
