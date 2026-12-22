// Galerie des matières : une boule et un pan (mur, toit ou sol) par matière, avec le même code que le moteur.
// galerie.html?matiere=brique&image=1 : un seul rendu fixe en 1080×1920, sans interface.
// Facultatif : &nuit=1, et un réglage par son nom (&usure=0.8). Quand l'image est prête : <body data-pret="1">.
import * as THREE from './lib/three/three.module.js';
import { QUALITES } from './moteur/qualite.js';
import { textureBruit } from './moteur/bruit.js';
import { creerAtmosphere } from './moteur/atmosphere.js';
import { creerSurfaces, lireCible } from './moteur/surfaces.js';
import { cuireMatiere } from './moteur/cuisson.js';
import { uvMetres } from './moteur/geometrie.js';
import { matieres, poserMatiere, preparerPhotos } from './moteur/matieres.js';

const $ = (id) => document.getElementById(id);
const demande = new URLSearchParams(location.search);
const imageSeule = demande.get('image') === '1';
const q = QUALITES[imageSeule ? 'export' : 'normal'];
// matières à trous : montrées sur un fond qui les met en valeur
const FONDS = { peinture: 'planches', mousse: 'roche', rouille: null };

const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: imageSeule });
renderer.setPixelRatio(1);
renderer.setSize(q.largeur, q.hauteur, false);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.22;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
$('vue').append(renderer.domElement);

const scene = new THREE.Scene();
const atmosphere = creerAtmosphere(textureBruit());
const surfaces = creerSurfaces(atmosphere, { value: new THREE.Vector2(q.largeur, q.hauteur) });
const camera = new THREE.PerspectiveCamera(40, q.largeur / q.hauteur, 0.1, 100);
const ciel = new THREE.HemisphereLight();
const astre = new THREE.DirectionalLight();
astre.castShadow = true;
astre.shadow.mapSize.setScalar(2048);
astre.shadow.bias = -0.0004;
astre.shadow.normalBias = 0.025;
astre.shadow.radius = 3;
Object.assign(astre.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4, near: 1, far: 25 });
scene.add(ciel, astre);
const ctx = { THREE, qualite: q, cuire: (spec) => cuireMatiere(renderer, spec, q), ajouterCouche: surfaces.ajouterCouche };

function eclairer(nuit) {
  scene.background = new THREE.Color(nuit ? '#141a38' : '#9fc8ee');
  ciel.color.set(nuit ? '#8aa0dc' : '#cfe4ff');
  ciel.groundColor.set(nuit ? '#4a3636' : '#8a7560');
  ciel.intensity = nuit ? 1.5 : 1.7;
  astre.color.set(nuit ? '#b4c8ff' : '#fff0d0');
  astre.intensity = nuit ? 1.9 : 2.8;
}

let objets = [], poses = [], actuelle = null, valeurs = {};

// Le pan suit la première surface visée : mur de face, toit incliné, ou sol vu d'en haut.
function installer(id) {
  const m = matieres[id];
  poses.forEach((p) => p.retirer());
  objets.forEach((o) => { scene.remove(o); o.geometry.dispose(); });
  const { role } = lireCible([m.cibles ?? m.roles].flat()[0]);
  const forme = ['mur', 'boiserie', 'metal', 'vegetation', 'carrosserie'].includes(role) ? 'mur' : role === 'toit' ? 'toit' : 'sol';
  const matiere = surfaces.surface(role, '#8d8a96', { rugosite: 0.7 });
  const neutre = surfaces.surface('lointain', '#6c6a78', { rugosite: 0.9 });

  const poser = (geometrie, materiau, x, y, z, rx = 0) => {
    const mesh = new THREE.Mesh(geometrie, materiau);
    mesh.position.set(x, y, z);
    mesh.rotation.x = rx;
    mesh.castShadow = mesh.receiveShadow = true;
    scene.add(mesh);
    objets.push(mesh);
  };
  const R = 0.52;
  const boule = new THREE.SphereGeometry(R, 96, 64);
  boule.setAttribute('uvm', new THREE.BufferAttribute(boule.attributes.uv.array.map((v, i) => v * Math.PI * R * (i % 2 ? 1 : 2)), 2));
  boule.rotateY(-Math.PI / 2);
  if (forme !== 'mur') boule.rotateZ(1.45);   // les pôles sur le côté : ils ne regardent pas la caméra

  if (forme === 'mur') {
    poser(uvMetres(new THREE.PlaneGeometry(6, 6), 'y'), matiere, 0, 3, 0);
    poser(uvMetres(new THREE.PlaneGeometry(6, 4).rotateX(-Math.PI / 2), 'z'), neutre, 0, 0, 2);
    poser(boule, matiere, 0.22, R, 0.95);
    camera.position.set(0, 1.55, 5.1);
    camera.lookAt(0, 1.45, 0);
    astre.position.set(-3.5, 5, 4.5);
  } else {
    const pente = forme === 'toit' ? 0.62 : 0;
    poser(uvMetres(new THREE.PlaneGeometry(9, 9).rotateX(-Math.PI / 2), 'z'), matiere, 0, 0, 0, pente);
    poser(boule, matiere, 0.12, R + 0.12 * pente, 0.35);
    camera.position.set(0, forme === 'toit' ? 3.9 : 3.3, 3.5);
    camera.lookAt(0, 0.05, -0.15);
    astre.position.set(-4, 4.5, 2.5);
  }
  const fond = FONDS[id];
  poses = [];
  if (fond) poses.push(poserMatiere(ctx, fond, { cible: role, niveau: 1, dosage: 1 }));
  const debut = performance.now();
  poses.push(poserMatiere(ctx, id, { cible: role, reglages: valeurs, dosage: 1 }));
  renderer.getContext().readPixels(0, 0, 1, 1, 6408, 5121, new Uint8Array(4));   // attendre la puce graphique
  return performance.now() - debut;
}

function dessiner(t) { surfaces.regler(t); renderer.render(scene, camera); }

function choisir(id, reglages = {}) {
  actuelle = id;
  valeurs = reglages;
  const duree = installer(id);
  if (imageSeule) return;
  const m = matieres[id];
  for (const b of $('liste').children) b.setAttribute('aria-pressed', b.dataset.id === id);
  const creer = (balise, texte, classe) => Object.assign(document.createElement(balise), { textContent: texte, className: classe ?? '' });
  const fiche = $('fiche');
  fiche.textContent = '';
  const cuisson = creer('p', '', 'note');
  const dire = (ms) => { cuisson.textContent = 'Cuisson : ' + ms.toFixed(0) + ' ms (texture ' + q.texture * (m.finesse ?? 1) + ' px)'; };
  dire(duree);
  fiche.append(creer('h2', m.nom), creer('span', m.motCle, 'motcle'), creer('p', m.explication),
    creer('p', 'Étiquettes : ' + m.etiquettes.join(', '), 'note'),
    creer('p', 'Surfaces conseillées : ' + m.roles.join(', '), 'note'),
    creer('p', 'Dans une vidéo : effet « ' + (m.effet ?? m.id) + ' » (dans les décors qui le citent)', 'note'),
    creer('code', "ctx.habiller('" + [m.cibles ?? m.roles].flat()[0] + "', '" + m.id + "');   // dans un décor"), cuisson);
  for (const p of m.parametres) {
    const ligne = creer('div', '', 'reglage');
    const curseur = Object.assign(document.createElement('input'), { type: 'range', id: 'r-' + p.id, min: p.min, max: p.max, step: p.pas });
    curseur.value = reglages[p.id] ?? p.defaut;
    const sortie = creer('output', curseur.value);
    const nom = creer('label', p.nom);
    nom.htmlFor = curseur.id;
    curseur.addEventListener('input', () => { sortie.textContent = curseur.value; });
    curseur.addEventListener('change', () => { valeurs = { ...valeurs, [p.id]: Number(curseur.value) }; dire(installer(id)); });
    ligne.append(nom, sortie, curseur);
    fiche.append(ligne);
  }
}

const simple = (s) => s.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '');
function filtrer() {
  const mots = simple($('recherche').value).split(/\s+/).filter(Boolean);
  for (const b of $('liste').children) {
    const m = matieres[b.dataset.id];
    const texte = simple([m.id, m.nom, m.motCle, m.explication, ...m.etiquettes, ...m.roles].join(' '));
    b.hidden = !mots.every((x) => texte.includes(x));
  }
}

await preparerPhotos();
const id = matieres[demande.get('matiere')] ? demande.get('matiere') : 'brique';
const reglagesUrl = Object.fromEntries(matieres[id].parametres.filter((p) => demande.has(p.id)).map((p) => [p.id, Number(demande.get(p.id))]));
let nuit = demande.get('nuit') === '1';
eclairer(nuit);

if (imageSeule) {
  document.body.classList.add('image');
  if (demande.has('matiere') && !matieres[demande.get('matiere')]) throw new Error('Matière inconnue : ' + demande.get('matiere'));
  choisir(id, reglagesUrl);
  await renderer.compileAsync(scene, camera);
  dessiner(1.5);
  dessiner(1.5);
  document.body.dataset.pret = '1';
} else {
  for (const m of Object.values(matieres)) {
    const b = Object.assign(document.createElement('button'), { textContent: m.nom });
    b.dataset.id = m.id;
    b.addEventListener('click', () => choisir(m.id));
    $('liste').append(b);
  }
  $('recherche').addEventListener('input', filtrer);
  $('nuit').setAttribute('aria-pressed', nuit);
  $('nuit').addEventListener('click', () => { nuit = !nuit; $('nuit').setAttribute('aria-pressed', nuit); eclairer(nuit); });
  choisir(id, reglagesUrl);
  const boucle = (maintenant) => { dessiner(maintenant / 1000); requestAnimationFrame(boucle); };
  requestAnimationFrame(boucle);
  document.body.dataset.pret = '1';
}
