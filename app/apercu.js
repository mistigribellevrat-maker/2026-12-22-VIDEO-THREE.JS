// Seule cette page possède une horloge : le moteur, lui, ne connaît que « t ».
import { creerMoteur, QUALITES, themes, effets } from './moteur/index.js';
import { situer, transition } from './moteur/chronologie.js';

const $ = (id) => document.getElementById(id);
let projet = structuredClone(themes.cabane.projet);
let moteur = null, qualite = 'leger', t = 0, enLecture = false, occupe = false, carte = '–';
let dernier = null, images = 0, cumul = 0, depuis = 0;

function montrerAttente(texte) { $('attente').textContent = texte; $('attente').hidden = !texte; }

async function charger(nouvelle) {
  occupe = true;
  montrerAttente('Préparation du décor…');
  await new Promise((r) => setTimeout(r, 30));
  moteur?.detruire();
  moteur = null;
  // Un canvas neuf par moteur : les options WebGL ne se changent pas après coup.
  const toile = document.createElement('canvas');
  toile.id = 'toile';
  $('toile').replaceWith(toile);
  qualite = nouvelle;
  const debut = performance.now();
  moteur = await creerMoteur(toile, projet, { qualite });
  const duree = (performance.now() - debut) / 1000;
  const gl = toile.getContext('webgl2');
  const ext = gl.getExtension('WEBGL_debug_renderer_info');
  carte = gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER);
  $('carte').textContent = carte;
  moteur.comparer($('compare').getAttribute('aria-pressed') === 'true');
  $('temps').max = moteur.duree;
  montrerAttente('');
  occupe = false;
  afficher();
  window.__moteur = moteur;
  return duree;
}

function afficher() {
  const debut = performance.now();
  moteur.dessiner(t);
  moteur.synchroniser();            // attend la puce graphique pour mesurer le vrai coût
  cumul += performance.now() - debut;
  images++;
  $('temps').value = t;
  $('horloge').textContent = t.toFixed(1) + ' / ' + moteur.duree.toFixed(1) + ' s';
}

function boucle(maintenant) {
  const ecart = dernier === null ? 0 : (maintenant - dernier) / 1000;
  dernier = maintenant;
  if (enLecture && moteur && !occupe) {
    t = (t + Math.min(ecart, 0.25)) % moteur.duree;
    afficher();
  }
  depuis += ecart;
  if (depuis >= 0.5) {
    $('ips').textContent = enLecture ? (images / depuis).toFixed(0) : '– (en pause)';
    if (images) $('ms').textContent = (cumul / images).toFixed(1) + ' ms';
    images = 0; cumul = 0; depuis = 0;
  }
  requestAnimationFrame(boucle);
}

function lecture(oui) {
  enLecture = oui;
  $('lecture').textContent = oui ? '❚❚ Pause' : '▶ Lecture';
}

function construireCurseurs() {
  const zone = $('effets');
  zone.textContent = '';
  for (const id of themes[projet.theme].effets) {
    const effet = effets[id];
    const titre = document.createElement('h2');
    titre.textContent = effet.nom;
    const note = document.createElement('div');
    note.className = 'note';
    note.textContent = effet.explication;
    zone.append(titre, note);
    for (const p of effet.parametres) {
      const ligne = document.createElement('div');
      ligne.className = 'ligne reglage';
      const label = document.createElement('label');
      label.textContent = p.nom;
      const curseur = Object.assign(document.createElement('input'), { type: 'range', min: p.min, max: p.max, step: p.pas });
      curseur.value = p.defaut;
      const valeur = document.createElement('output');
      valeur.textContent = p.defaut;
      curseur.id = 'p-' + id + '-' + p.id;
      label.htmlFor = curseur.id;
      curseur.addEventListener('input', () => { valeur.textContent = curseur.value; });
      // « change » (au relâchement) : certaines valeurs obligent à recalculer les textures.
      curseur.addEventListener('change', () => {
        if (!moteur || occupe) return;
        for (const plan of projet.plans) if (plan.effet === id) (plan.parametres ??= {})[p.id] = Number(curseur.value);
        moteur.appliquer(projet);
        // Se placer après la transformation de l'effet, pour voir le réglage.
        let debut = 0;
        for (const plan of projet.plans) {
          if (plan.effet === id) {
            const visible = debut + transition(plan.duree).fin;
            const s = situer(projet, t);
            if (t < visible || s.plan !== plan) t = visible + 0.1;
            break;
          }
          debut += plan.duree;
        }
        afficher();
      });
      ligne.append(label, curseur, valeur);
      zone.append(ligne);
    }
  }
}

// Joue toute la vidéo en 10 s et relève la cadence réelle.
function jouerDixSecondes() {
  return new Promise((fini) => {
    let zero = null, precedent = null, total = 0, n = 0, pire = 0, dessin = 0;
    const pas = (maintenant) => {
      zero ??= maintenant;
      const ecoule = (maintenant - zero) / 1000;
      if (precedent !== null) { const e = maintenant - precedent; total += e; n++; pire = Math.max(pire, e); }
      precedent = maintenant;
      if (ecoule >= 10) return fini({ ips: 1000 * n / total, ms: dessin / (n + 1), pire });
      t = ecoule / 10 * moteur.duree;
      const a = performance.now();
      afficher();
      dessin += performance.now() - a;
      requestAnimationFrame(pas);
    };
    requestAnimationFrame(pas);
  });
}

async function mesurer() {
  lecture(false);
  const boutons = [$('mesurer'), $('lecture'), $('qualite'), $('compare'), $('theme')];
  boutons.forEach((b) => { b.disabled = true; });
  const retour = qualite;
  const lignes = [];
  for (const q of Object.values(QUALITES).filter((x) => !x.prises)) {   // « cinéma » n'est pas fait pour la lecture en direct
    const chargement = await charger(q.id);
    montrerAttente('');
    const r = await jouerDixSecondes();
    lignes.push(q.nom.padEnd(7) + (q.largeur + '×' + q.hauteur).padEnd(11) + '| ' + r.ips.toFixed(1) + ' images/s | ' + r.ms.toFixed(1) + ' ms/image | pire ' + r.pire.toFixed(0) + ' ms | chargement ' + chargement.toFixed(1) + ' s');
  }
  $('resume').value = [
    'Atelier 3D — mesure du ' + new Date().toLocaleDateString('fr-FR'),
    'Décor : ' + themes[projet.theme].nom,
    'Carte graphique : ' + carte,
    'Processeurs logiques : ' + navigator.hardwareConcurrency + ' | écran : ' + screen.width + '×' + screen.height,
    'Navigateur : ' + navigator.userAgent,
    ...lignes,
    document.hidden ? 'ATTENTION : la fenêtre était masquée, mesure à refaire.' : '',
  ].join('\n').trim();
  $('resume').hidden = $('copier').hidden = false;
  t = 0;
  await charger(retour);
  boutons.forEach((b) => { b.disabled = false; });
}

for (const q of Object.values(QUALITES)) $('qualite').add(new Option(q.nom + ' (' + q.largeur + '×' + q.hauteur + ')', q.id));
$('qualite').value = qualite;
for (const theme of Object.values(themes)) $('theme').add(new Option(theme.nom, theme.id));
$('theme').value = projet.theme;
$('theme').addEventListener('change', () => {
  projet = structuredClone(themes[$('theme').value].projet);
  t = 0;
  construireCurseurs();
  charger(qualite).catch(erreur);
});
$('qualite').addEventListener('change', () => charger($('qualite').value).catch(erreur));
$('lecture').addEventListener('click', () => lecture(!enLecture));
$('temps').addEventListener('input', () => { t = Number($('temps').value); if (moteur && !occupe) afficher(); });
$('compare').addEventListener('click', () => {
  const actif = $('compare').getAttribute('aria-pressed') !== 'true';
  $('compare').setAttribute('aria-pressed', actif);
  if (moteur) { moteur.comparer(actif); afficher(); }
});
$('mesurer').addEventListener('click', () => mesurer().catch(erreur));
$('copier').addEventListener('click', () => { $('resume').select(); navigator.clipboard.writeText($('resume').value); });

function erreur(e) {
  console.error(e);
  montrerAttente('Impossible d’afficher la 3D : ' + e.message);
}

construireCurseurs();
charger(qualite).then(() => requestAnimationFrame(boucle)).catch(erreur);
