// Visionneuse : regarder une vidéo telle qu'elle sortira et noter ce qui ne va pas, avant de l'exporter.
// Elle ne modifie jamais le projet ; les remarques restent dans le navigateur jusqu'à « Copier pour Claude ».
//   voir.html                 toutes les vidéos et les exemples
//   voir.html?projet=<id>     un projet enregistré ; la page suit ses changements
//   voir.html?theme=<id>      l'exemple d'un décor
import { creerMoteur, QUALITES, themes, effets } from './moteur/index.js';
import { qualiteVideo } from './moteur/qualite.js';
import { situer } from './moteur/chronologie.js';
import { api, urlAudio } from './interface/api.js';
import { $, el, secondes } from './interface/dom.js';

const adresse = new URLSearchParams(location.search);
const id = adresse.get('projet'), idTheme = adresse.get('theme');
let projet = null, moteur = null, qualite = 'normal', t = 0, joue = false, precedent = null, recu = '', occupe = false, planAffiche = -1;
const sons = {};

function alerter(texte) { $('alerte').textContent = texte ?? ''; $('alerte').hidden = !texte; }
const debutPlan = (i) => projet.plans.slice(0, i).reduce((s, p) => s + p.duree, 0);
const uneLigne = (texte) => (texte ?? '').replace(/\n/g, ' ');

// ----- image -----
async function charger() {
  occupe = true;
  $('attente').hidden = false;
  await new Promise((r) => setTimeout(r, 30));   // laisse le message s'afficher
  try {
    moteur?.detruire();
    moteur = null;
    const toile = el('canvas', { id: 'toile' });   // un canvas neuf par moteur
    $('toile').replaceWith(toile);
    moteur = await creerMoteur(toile, projet, { qualite });
    moteur.comparer($('compare').checked);
    $('attente').hidden = true;
    apresChargement();
  } finally { occupe = false; }
}

function apresChargement() {
  $('temps').max = moteur.duree;
  t = Math.min(t, moteur.duree);
  $('resume').textContent = projet.plans.length + ' plans, ' + secondes(moteur.duree) + ', décor «\u00a0' + themes[projet.theme].nom + '\u00a0»';
  $('titres').replaceChildren(...projet.plans.map((p, i) => {
    const titre = i + 1 + '. ' + uneLigne(p.texteHaut || p.texteBas);
    const b = el('button', { title: titre, onclick: () => aller(debutPlan(i)) }, titre);
    b.style.flex = p.duree + ' 0 0';
    return b;
  }));
  planAffiche = -1;
  dessinerPlanche();
  montrerRemarques();
}

// La bande : chaque plan montre plusieurs instants, donc son avant et son après.
function dessinerPlanche() {
  const planche = $('planche'), l = planche.width = planche.clientWidth * devicePixelRatio, h = planche.height = planche.clientHeight * devicePixelRatio;
  if (!l || !moteur) return;
  const g = planche.getContext('2d'), large = h * 9 / 16;
  g.imageSmoothingQuality = 'high';
  moteur.comparer(false);
  let x = 0;
  projet.plans.forEach((p, i) => {
    const lp = l * p.duree / moteur.duree, n = Math.max(1, Math.round(lp / large)), c = lp / n;
    for (let k = 0; k < n; k++) {
      moteur.dessiner(debutPlan(i) + p.duree * (k + 0.5) / n);
      const toile = $('toile'), e = Math.max(c / toile.width, h / toile.height), sl = c / e, sh = h / e;
      g.drawImage(toile, (toile.width - sl) / 2, (toile.height - sh) / 2, sl, sh, x + k * c, 0, c, h);
    }
    if (i) g.clearRect(x - 2 * devicePixelRatio, 0, 4 * devicePixelRatio, h);
    x += lp;
  });
  moteur.comparer($('compare').checked);
  afficher();
}

function afficher() {
  if (!moteur) return;
  moteur.dessiner(t);
  const { index, plan, debut } = situer(projet, t);
  $('temps').value = t;
  $('temps').setAttribute('aria-valuetext', 'Plan ' + (index + 1) + ', ' + secondes(t));
  $('horloge').textContent = t.toFixed(1).replace('.', ',') + ' / ' + secondes(moteur.duree);
  $('repere').textContent = 'Plan ' + (index + 1) + ', à ' + secondes(t);
  if (index === planAffiche) return;
  planAffiche = index;
  const effet = plan.effet && effets[plan.effet];
  $('plan').replaceChildren(...[
    el('h2', {}, 'Plan ' + (index + 1)),
    plan.texteHaut && el('p', { class: 'dit' }, uneLigne(plan.texteHaut)),
    plan.texteBas && el('p', {}, uneLigne(plan.texteBas)),
    el('p', { class: 'detail' }, themes[projet.theme].cameras[plan.camera].nom + ', de ' + secondes(debut) + ' à ' + secondes(debut + plan.duree)),
    el('p', {}, effet ? 'Effet qui arrive : ' + effet.nom : 'Aucun nouvel effet'),
  ].filter(Boolean));
  [...$('titres').children].forEach((b, i) => b.classList.toggle('actif', i === index));
}

// ----- remarques -----
const cleRemarques = 'remarques:' + (id ? 'projet:' + id : 'theme:' + idTheme);
let remarques = [];
try { remarques = JSON.parse(localStorage.getItem(cleRemarques)) ?? []; } catch { /* stockage refusé ou abîmé : on repart de zéro */ }

function garderRemarques() {
  try { localStorage.setItem(cleRemarques, JSON.stringify(remarques)); } catch { alerter('Le navigateur refuse de garder les remarques : copie-les avant de fermer la page.'); }
  montrerRemarques();
}

function montrerRemarques() {
  const ou = (r) => 'Plan ' + r.plan + ', à ' + secondes(r.t);
  $('remarques').replaceChildren(...remarques.map((r) => el('li', {},
    el('button', { onclick: () => { lire(false); aller(r.t); } }, el('span', {}, ou(r)), el('q', {}, r.texte)),
    el('button', { 'aria-label': 'Effacer la remarque : ' + r.texte, title: 'Effacer', onclick: () => { remarques = remarques.filter((x) => x !== r); garderRemarques(); } }, '✕'))));
  $('envoi').hidden = !remarques.length;
  $('marques').replaceChildren(...remarques.map(() => el('i')));
  [...$('marques').children].forEach((m, i) => { m.style.left = 100 * Math.min(1, remarques[i].t / moteur.duree) + '%'; });
}

$('noter').addEventListener('submit', (e) => {
  e.preventDefault();
  const texte = uneLigne($('texte-remarque').value).trim();
  if (!texte || !moteur) return $('texte-remarque').focus();
  remarques.push({ t: Math.round(t * 10) / 10, plan: situer(projet, t).index + 1, texte });
  remarques.sort((a, b) => a.t - b.t);
  $('texte-remarque').value = '';
  garderRemarques();
});
$('texte-remarque').addEventListener('focus', () => lire(false));
$('texte-remarque').addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); $('noter').requestSubmit(); } });
$('effacer').addEventListener('click', () => { remarques = []; garderRemarques(); });
$('copier').addEventListener('click', async () => {
  const texte = 'Remarques sur la vidéo « ' + $('nom').textContent + ' » (' + (id ? 'projet ' + id : 'décor ' + idTheme) + ') :\n'
    + remarques.map((r) => '- Plan ' + r.plan + ', à ' + secondes(r.t) + ' : ' + r.texte).join('\n');
  try { await navigator.clipboard.writeText(texte); } catch { return alerter('Le navigateur a refusé la copie. Clique dans la page, puis réessaie.'); }
  $('copier').textContent = 'Copié, colle dans Claude';
  setTimeout(() => { $('copier').textContent = 'Copier pour Claude'; }, 3000);
});

// ----- temps et son -----
function calerSons(force) {
  for (const son of Object.values(sons)) {
    if (!son) continue;
    const fini = Number.isFinite(son.duration) && t >= son.duration;
    if (!joue || fini) { son.pause(); continue; }
    if (force || Math.abs(son.currentTime - t) > 0.2) son.currentTime = t;
    if (son.paused) son.play().catch(() => {});
  }
}

function chargerSons() {
  for (const type of ['voix', 'musique']) {
    const chemin = id && projet.audio?.[type], src = chemin ? new URL(urlAudio(id, chemin), location.href).href : null;
    if (sons[type]?.src !== (src ?? undefined)) {
      sons[type]?.pause();
      sons[type] = src ? new Audio(src) : null;
      if (sons[type]) sons[type].onerror = () => alerter('Le son « ' + type + ' » est introuvable ou illisible.');
    }
    if (sons[type]) sons[type].volume = projet.audio.volumes?.[type] ?? (type === 'voix' ? 1 : 0.35);
  }
}

const FORMES = { lire: 'M7 4v16l13-8z', pause: 'M6 4h4v16H6zM14 4h4v16h-4z' };
function lire(oui) {
  if (oui && !moteur) return;
  joue = oui;
  if (joue) $('grand-lecture').hidden = true;
  if (joue && moteur && t >= moteur.duree - 0.02) t = 0;
  $('lecture').querySelector('path').setAttribute('d', joue ? FORMES.pause : FORMES.lire);
  $('lecture').setAttribute('aria-label', joue ? 'Mettre en pause' : 'Lire');
  precedent = null;
  calerSons(true);
  if (joue) requestAnimationFrame(avancer);
}

function avancer(maintenant) {
  if (!joue) return;
  if (precedent !== null && moteur && !occupe) {
    t += Math.min(0.25, (maintenant - precedent) / 1000);
    if (t >= moteur.duree) { t = moteur.duree; afficher(); return lire(false); }
    afficher();
    calerSons(false);
  }
  precedent = maintenant;
  requestAnimationFrame(avancer);
}

function aller(temps) {
  if (!moteur) return;
  $('grand-lecture').hidden = true;
  t = Math.max(0, Math.min(moteur.duree, temps));
  afficher();
  calerSons(true);
}

// ----- suivre le projet pendant qu'il est modifié -----
async function relire() {
  if (occupe || document.hidden) return;
  let nouveau;
  try { nouveau = await api.lire(id); } catch (e) { return alerter(e.message); }
  const texte = JSON.stringify(nouveau);
  if (texte === recu) return;
  if (occupe) return;
  recu = texte;
  try {
    if (moteur) moteur.appliquer(nouveau.projet);
    projet = nouveau.projet;
    if (!moteur) await charger();
    $('nom').textContent = nouveau.nom;
    alerter(null);
    chargerSons();
    apresChargement();
  } catch (e) {
    alerter('La dernière modification contient une erreur, la version d’avant reste affichée. ' + e.message);
  }
}

// ----- export -----
async function suivre(tache) {
  $('exporter').disabled = true;
  $('avance').hidden = false;
  for (;;) {
    const e = await api.suivreExport(tache);
    $('avance').value = e.progression;
    $('export-etat').textContent = e.etat === 'encours' ? 'Export en cours, ' + Math.round(e.progression * 100) + ' %' : e.message;
    if (e.etat !== 'encours') { if (e.etat === 'fini') api.ouvrirVideos().catch(() => {}); break; }
    await new Promise((r) => setTimeout(r, 1000));
  }
  $('avance').hidden = true;
  $('exporter').disabled = false;
}

// ----- boutons et clavier -----
$('compare').addEventListener('change', () => { moteur?.comparer($('compare').checked); afficher(); });
$('telephone').addEventListener('change', () => $('cadre').classList.toggle('telephone', $('telephone').checked));
$('voir-zones').addEventListener('change', () => { $('zones').hidden = !$('voir-zones').checked; });
$('lecture').addEventListener('click', () => lire(!joue));
$('cadre').addEventListener('click', () => lire(!joue));
$('cadre').addEventListener('dblclick', pleinEcran);
function pleinEcran() { if (document.fullscreenElement) document.exitFullscreen(); else $('cadre').requestFullscreen().catch(() => {}); }
$('temps').addEventListener('input', () => aller(Number($('temps').value)));
const NOMS_IMAGE = { leger: 'rapide', normal: 'normale', export: 'export simple', cinema: 'cinéma (pas fluide)' };
for (const q of Object.keys(QUALITES)) $('qualite').add(new Option(NOMS_IMAGE[q] ?? q, q));
$('qualite').value = qualite;
$('qualite').addEventListener('change', () => { qualite = $('qualite').value; charger().catch((e) => alerter(e.message)); });
let attenteTaille = 0;
addEventListener('resize', () => { clearTimeout(attenteTaille); attenteTaille = setTimeout(() => { if (!occupe && !document.fullscreenElement) dessinerPlanche(); }, 200); });
$('qualite-video').value = qualiteVideo();
$('exporter').addEventListener('click', () => {
  lire(false);
  api.lancerExport(id, $('qualite-video').value).then((r) => suivre(r.tache)).catch((e) => { alerter(e.message); $('exporter').disabled = false; });
});
addEventListener('keydown', (e) => {
  if (!moteur || e.ctrlKey || e.altKey || e.metaKey || e.target.closest('select, textarea')) return;
  const { index } = situer(projet, t);
  const actions = {
    ' ': () => lire(!joue), f: pleinEcran, ArrowLeft: () => aller(t - 1), ArrowRight: () => aller(t + 1),
    ArrowUp: () => aller(debutPlan(Math.max(0, index - 1))), ArrowDown: () => aller(debutPlan(Math.min(projet.plans.length - 1, index + 1))),
  };
  if (!actions[e.key] || (e.key === ' ' && e.target.closest('button, a, input[type=checkbox]'))) return;
  e.preventDefault();
  actions[e.key]();
});

// ----- départ -----
async function choisir() {
  document.title = 'Tes vidéos';
  const videos = await api.liste(), affiches = [];
  // un exemple déjà présent tel quel dans « Tes vidéos » n'est pas montré deux fois (il reste dans la bibliothèque)
  const lus = new Map(await Promise.all(videos.map(async (v) => [v.id, await api.lire(v.id).then((r) => r.projet, () => null)])));
  const memeVideo = (th) => [...lus.values()].some((p) => p?.theme === th.id && JSON.stringify(p.plans) === JSON.stringify(th.projet.plans));
  const exemples = Object.values(themes).filter((th) => !memeVideo(th));
  const adresseDe = (parametre, valeur) => './voir.html?' + parametre + '=' + encodeURIComponent(valeur);
  const vignette = (parametre, valeur, titre, detail, lireProjet) => {
    const image = el('canvas', { width: 432, height: 768 });
    affiches.push({ images: [image], lireProjet });
    return el('li', {}, el('a', { href: adresseDe(parametre, valeur) }, image, el('b', {}, titre), el('small', {}, detail)));
  };
  const quand = (d) => new Date(d).toLocaleString('fr-FR', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });
  // la plus récente, en grand : son image nette, et la même en fond flou
  const [derniere, ...autres] = videos;
  const enGrand = (v) => {
    const fond = el('canvas', { class: 'fond', width: 90, height: 160 }), affiche = el('canvas', { class: 'affiche', width: 540, height: 960 });
    affiches.push({ images: [affiche, fond], lireProjet: () => lus.get(v.id) });
    return el('a', { id: 'une', href: adresseDe('projet', v.id) }, fond,
      el('div', {}, el('small', {}, 'La plus récente'), el('h2', {}, v.nom), el('p', {}, quand(v.modifie)), el('span', { class: 'bouton' }, 'Regarder')), affiche);
  };
  $('choix').replaceChildren(
    el('h1', {}, 'Tes vidéos'),
    derniere ? enGrand(derniere) : el('p', {}, 'Aucune pour le moment. Donne une idée à Claude, ou crée-la dans l’atelier.'),
    ...(autres.length ? [el('h2', {}, 'Les autres'), el('ul', {}, ...autres.map((v) => vignette('projet', v.id, v.nom, quand(v.modifie), () => lus.get(v.id))))] : []),
    ...(exemples.length ? [el('h2', {}, 'Exemples'), el('ul', {}, ...exemples.map((th) => vignette('theme', th.id, th.nom, secondes(th.projet.plans.reduce((s, p) => s + p.duree, 0)), () => th.projet)))] : []));
  $('choix').hidden = $('barre').hidden = false;
  // Affiches : la dernière image de chaque vidéo, sans ses textes, une par une, avec un seul moteur.
  const toile = el('canvas');
  let m = null;
  for (const { images, lireProjet } of affiches.slice(0, 40)) {
    try {
      const lu = await lireProjet(), p = { ...lu, plans: lu.plans.map((x) => ({ ...x, texteHaut: '', texteBas: '' })) };
      if (m) m.appliquer(p); else m = await creerMoteur(toile, p, { qualite: 'leger' });
      m.dessiner(m.duree - 0.1);
      for (const image of images) image.getContext('2d').drawImage(toile, 0, 0, image.width, image.height);
    } catch (e) { console.warn(e); }
    await new Promise((r) => setTimeout(r, 0));
  }
  m?.detruire();
}

async function demarrer() {
  if (!id && !idTheme) return choisir();
  let nom;
  if (id) {
    const lu = await api.lire(id);
    recu = JSON.stringify(lu);
    ({ nom, projet } = lu);
  } else {
    if (!themes[idTheme]) throw new Error('Décor inconnu : ' + idTheme);
    projet = structuredClone(themes[idTheme].projet);
    nom = 'Exemple : ' + themes[idTheme].nom;
  }
  $('nom').textContent = nom;
  document.title = nom;
  $('projet').hidden = false;
  $('sortie').hidden = !id;
  chargerSons();
  lire(false);
  await charger();
  $('grand-lecture').hidden = false;
  if (!id) return;
  setInterval(relire, 2000);
  const encours = await fetch('./api/export').then((r) => (r.ok ? r.json() : null)).catch(() => null);
  if (encours?.projet === id && encours.etat === 'encours') suivre(encours.tache).catch((e) => alerter(e.message));
}
demarrer().catch((e) => { console.warn(e); $('attente').textContent = 'Impossible d’afficher cette vidéo.'; alerter(e.message); });
