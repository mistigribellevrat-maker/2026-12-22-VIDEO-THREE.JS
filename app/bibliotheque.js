// Bibliothèque : tout ce dont l'atelier dispose, à regarder. Rien ne se modifie ici.
// Les rayons se remplissent seuls : personnages (« vitrine » d'un décor), décors, objets (« objets » d'un décor), textures (app/matieres/), effets.
import { creerMoteur, effets, matieres, themes } from './moteur/index.js';
import { $, el, secondes } from './interface/dom.js';

const FOND = '#dcdce1';
const CARRE = { largeur: 420, hauteur: 420 }, GRAND_CARRE = { largeur: 900, hauteur: 900 };
// matières pensées pour être teintées ou posées sur une autre
const TEINTES = { ecailles: '#e8772e', tricot: '#ffc21a' }, DESSOUS = { peinture: 'planches', mousse: 'roche' };
const vue = { action: null, angle: 0, cadre: null };   // réglé par la page, lu par la scène de présentation

const decors = Object.values(themes);
const sansTexte = (plan) => ({ ...plan, texteHaut: '', texteBas: '' });

function placer(camera, { centre, recul, haut = 0.16 }) {
  const d = typeof recul === 'function' ? recul(vue.angle) : recul;
  camera.fov = 32;
  camera.position.set(centre[0] + Math.sin(vue.angle) * d, Math.max(centre[1] + d * haut, haut > 0 ? 0.15 : -99), centre[2] + Math.cos(vue.angle) * d);
  camera.lookAt(...centre);
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
}

// Un petit studio neutre, présenté au moteur comme un décor.
function studio(id, { centre, recul, installer }) {
  themes[id] = {
    id, nom: id, effets: [], cameras: { vue: { nom: 'Studio', de: { position: [0, 1, 5], cible: [0, 0, 0], fov: 32 } } },
    construire(ctx) {
      const { THREE, scene } = ctx;
      scene.background = new THREE.Color(FOND);
      scene.add(new THREE.HemisphereLight('#ffffff', '#8a8078', 1.6));
      const taille = recul(1.5), astre = new THREE.DirectionalLight('#fff3e0', 2.7);
      astre.position.set(0.55 * taille, 0.9 * taille, 0.7 * taille);
      Object.assign(astre.shadow.camera, { left: -taille / 2, right: taille / 2, top: taille / 2, bottom: -taille / 2, near: 0.1, far: taille * 3 });
      astre.shadow.radius = 4;
      scene.add(astre);
      const animer = installer(ctx);
      return {
        lumiereOmbre: astre, ombresMobiles: true, animer,
        cadrer: (camera) => placer(camera, { centre, recul }),
      };
    },
  };
  return { version: 1, theme: id, plans: [{ duree: 3600, camera: 'vue' }] };
}

function solOmbre({ THREE, scene }, cote) {
  const sol = new THREE.Mesh(new THREE.PlaneGeometry(cote, cote).rotateX(-Math.PI / 2), new THREE.ShadowMaterial({ opacity: 0.4 }));
  sol.receiveShadow = true;
  sol.userData = { role: 'lointain', dynamique: true };
  scene.add(sol);
}

const presentes = decors.flatMap((d) => (d.vitrine ?? []).map((p) => ({
  nom: p.nom, objet: !!p.objet, detail: p.detail, court: d.nom, actions: p.actions, angle: p.angle, instant: p.instant, carre: true, tourne: true,
  projet: studio('studio-' + p.id, {
    centre: p.centre, recul: p.recul,
    installer(ctx) { solOmbre(ctx, 60); const poser = p.construire(ctx); return (t) => poser(t, vue.action); },
  }),
})));

const personnages = presentes.filter((p) => !p.objet);

// Les objets restent dans leur décor, tous effets de l'exemple posés ; la caméra tourne autour.
const rayonObjets = [...presentes.filter((p) => p.objet), ...decors.filter((d) => d.objets).flatMap((d) => {
  const id = 'objets-' + d.id, plans = d.projet.plans.map(sansTexte), debut = plans.reduce((s, p) => s + p.duree, 0);
  themes[id] = { ...d, id, construire: (ctx) => ({ ...d.construire(ctx), cadrer: (camera) => placer(camera, vue.cadre) }) };
  const projet = { ...d.projet, theme: id, plans: [...plans, { duree: 3600, camera: d.projet.plans[0].camera }] };
  return d.objets.map((o) => ({ nom: o.nom, court: d.nom, detail: 'Il fait partie du décor « ' + d.nom + ' ».', cadre: o, angle: o.angle, carre: true, tourne: true, projet, debut, instant: debut + 1 }));
})];

const rayonDecors = decors.map((d) => ({
  nom: d.nom, court: d.effets.length + ' effets, ' + Object.keys(d.cameras).length + ' points de vue', lien: './voir.html?theme=' + d.id,
  projet: { ...d.projet, plans: d.projet.plans.map((p) => sansTexte(p)) }, instant: d.projet.plans.reduce((s, p) => s + p.duree, 0) - 0.1,
}));

// Une boule posée devant un pan de la même matière.
const rayonMatieres = Object.values(matieres).map((m) => ({
  nom: m.nom, detail: m.explication, court: m.etiquettes.slice(0, 3).join(', '), carre: true, tourne: true, angle: 0.35, instant: 1.5,
  aide: 'Ambiances : ' + m.etiquettes.join(', ') + '.',
  projet: studio('studio-' + m.id, {
    centre: [0, 0.62, 0], recul: () => 4.1,
    installer(ctx) {
      const { THREE, geo } = ctx, role = [m.cibles ?? m.roles].flat()[0].split(':')[0], surface = ctx.surface(role, '#8d8a96', { etiquette: 'echantillon', rugosite: 0.7 }), R = 0.62;
      const boule = new THREE.SphereGeometry(R, 96, 64), uv = boule.attributes.uv.array;
      boule.setAttribute('uvm', new THREE.BufferAttribute(uv.map((v, i) => v * Math.PI * R * (i % 2 ? 1 : 2)), 2));
      ctx.ajouter(boule, surface, { position: [0, R, 0.35], dynamique: true });
      ctx.ajouter(geo.boite(2.5, 0.16, 2.3, 'z'), surface, { position: [0, -0.08, 0] });
      ctx.ajouter(geo.boite(2.5, 1.7, 0.16), surface, { position: [0, 0.85, -1.07] });
      const cible = role + ':echantillon';
      if (DESSOUS[m.id]) ctx.habiller(cible, DESSOUS[m.id], {}, { niveau: 1 });
      ctx.habiller(cible, m.id, {}, TEINTES[m.id] ? { teinte: TEINTES[m.id] } : {});
      return () => {};
    },
  }),
}));

// Un effet se montre dans un décor dont l'exemple l'utilise : avant, puis après.
const rayonEffets = Object.values(effets).filter((e) => !e.matiere).flatMap((e) => {
  const decor = decors.find((d) => d.projet.plans.some((p) => p.effet === e.id));
  if (!decor) return [];
  const plan = { ...sansTexte(decor.projet.plans.find((p) => p.effet === e.id)), duree: 5 };
  return [{ nom: e.nom, detail: e.explication, court: decor.nom, aide: 'L’image montre l’avant, puis l’après, en boucle.', projet: { ...decor.projet, plans: [plan] }, instant: 4.9, boucle: true }];
});

// ----- la page -----
const rayons = [
  { id: 'personnages', titre: 'Personnages', intro: 'Clique pour les voir bouger.', fiches: personnages },
  { id: 'decors', titre: 'Décors', intro: 'Clique pour regarder la vidéo d’exemple.', fiches: rayonDecors },
  { id: 'objets', titre: 'Objets', intro: 'Montrés à leur place, dans leur décor.', fiches: rayonObjets },
  { id: 'textures', titre: 'Textures', intro: 'De quoi habiller les murs, les sols, les toits, la peau ou les vêtements.', fiches: rayonMatieres },
  { id: 'effets', titre: 'Effets', intro: 'Ils transforment le décor pendant la vidéo.', fiches: rayonEffets },
];
function vignette(f) {
  f.image = el('canvas', f.carre ? { width: 336, height: 336, } : { width: 336, height: 597 });
  if (f.carre) f.image.classList.add('carre');
  const contenu = [f.image, el('b', {}, f.nom), el('small', {}, f.court)];
  return el('li', {}, f.lien ? el('a', { href: f.lien }, ...contenu) : el('button', { onclick: () => ouvrir(f) }, ...contenu));
}
$('choix').append(
  el('h1', {}, 'Bibliothèque'),
  el('p', {}, 'Tout ce dont on dispose pour fabriquer une vidéo.'),
  el('nav', { id: 'rayons', class: 'segments', 'aria-label': 'Rayons' }, ...rayons.map((r) => el('a', { href: '#' + r.id }, r.titre, el('small', {}, String(r.fiches.length))))),
  ...rayons.flatMap((r) => [el('h2', { id: r.id }, r.titre), el('p', { class: 'intro' }, r.intro), el('ul', {}, ...r.fiches.map(vignette))]),
);

// ----- la vue animée -----
let moteur = null, ouverte = null, numero = 0;
async function ouvrir(f) {
  const n = ++numero;
  ouverte = f;
  vue.action = f.actions?.[0] ?? null;
  vue.angle = f.angle ?? 0;
  vue.cadre = f.cadre;
  $('titre').textContent = f.nom;
  $('detail').textContent = f.detail;
  $('aide').textContent = [f.tourne && 'Fais glisser l’image pour tourner autour.', f.aide].filter(Boolean).join(' ');
  let depart = null;
  $('actions').replaceChildren(...(f.actions ?? []).map((a) => el('button', { 'aria-pressed': String(a === vue.action), onclick: (e) => {
    vue.action = a; depart = null;
    for (const b of $('actions').children) b.setAttribute('aria-pressed', String(b === e.currentTarget));
  } }, a)));
  $('scene').className = f.carre ? 'tourne' : 'haute';
  $('scene').querySelector('canvas')?.remove();
  $('attente').textContent = 'Préparation…';
  $('attente').hidden = false;
  if (!$('fiche-vue').open) { $('fiche-vue').showModal(); $('fiche-vue').focus(); }
  await new Promise((r) => setTimeout(r, 30));   // laisse la fenêtre s'afficher
  while (occupe) await new Promise((r) => setTimeout(r, 20));
  if (n !== numero) return;
  const toile = el('canvas');
  try {
    const m = await creerMoteur(toile, f.projet, { qualite: 'normal', taille: f.carre ? GRAND_CARRE : null });
    if (n !== numero) return m.detruire();
    moteur = m;
  } catch (e) { console.warn(e); $('attente').textContent = 'Impossible d’afficher cet élément.'; return; }
  $('scene').prepend(toile);
  $('attente').hidden = true;
  const image = (maintenant) => {
    if (n !== numero) return;
    depart ??= maintenant;
    const t = (maintenant - depart) / 1000;
    moteur.dessiner((f.debut ?? 0) + (f.boucle ? t % (moteur.duree + 1) : t));
    requestAnimationFrame(image);
  };
  requestAnimationFrame(image);
}
$('fiche-vue').addEventListener('close', () => { numero++; ouverte = null; moteur?.detruire(); moteur = null; });
$('fermer').addEventListener('click', () => $('fiche-vue').close());
$('fiche-vue').addEventListener('click', (e) => { if (e.target === $('fiche-vue')) $('fiche-vue').close(); });
$('scene').addEventListener('pointerdown', (e) => { if (ouverte?.tourne) $('scene').setPointerCapture(e.pointerId); });
$('scene').addEventListener('pointermove', (e) => { if (ouverte?.tourne && $('scene').hasPointerCapture(e.pointerId)) vue.angle -= e.movementX * 0.01; });

// ----- les vignettes : une par une, en pause pendant qu'une fiche est ouverte -----
let occupe = false;
async function dessinerVignettes(fiches, taille) {
  const toile = el('canvas');
  let m = null;
  for (const f of fiches) {
    while (ouverte) await new Promise((r) => setTimeout(r, 200));
    occupe = true;
    try {
      vue.action = f.actions?.[0] ?? null;
      vue.angle = f.angle ?? 0;
      vue.cadre = f.cadre;
      if (m) m.appliquer(f.projet); else m = await creerMoteur(toile, f.projet, { qualite: 'leger', taille });
      m.dessiner(f.instant);
      f.image.getContext('2d').drawImage(toile, 0, 0, f.image.width, f.image.height);
    } catch (e) { console.warn(f.nom, e); }
    occupe = false;
    await new Promise((r) => setTimeout(r, 0));
  }
  m?.detruire();
}
for (const r of rayons) await dessinerVignettes(r.fiches, r.fiches[0]?.carre ? CARRE : null);
document.body.dataset.pret = '1';
