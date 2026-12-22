// Onglet « Son » : voix (micro ou fichier), musique, volumes et lecture calée sur l'aperçu.
import { dureeTotale } from '../moteur/chronologie.js';
import { api, ErreurApi } from './api.js';
import { etat, ecouter, emettre, modifier, enregistrer } from './etat.js';
import { $, el, message, secondes } from './dom.js';
import { aller, lire, pause, invalider } from './vue.js';

const TYPES = ['voix', 'musique'];
const pistes = Object.fromEntries(TYPES.map((t) => [t, { audio: new Audio(), chemin: null, duree: 0, erreur: '', charge: false }]));
const connus = new Map();   // « projet/chemin » → { url, duree }
let prise = null;           // enregistrement au micro en cours
let envoi = '';             // type en cours d'envoi

const volume = (type) => etat.projet.audio?.volumes?.[type] ?? (type === 'voix' ? 1 : 0.35);
export const depassementVoix = () => (etat.projet.audio?.voix && pistes.voix.duree ? pistes.voix.duree - dureeTotale(etat.projet) : 0);

// Décoder vérifie que le fichier est lisible et donne sa durée exacte.
async function decoder(blob) {
  return new OfflineAudioContext(1, 1, 48000).decodeAudioData(await blob.arrayBuffer());
}

async function charger(type) {
  const piste = pistes[type];
  const chemin = etat.projet.audio?.[type] ?? null;
  const cleCourante = chemin ? etat.id + '/' + chemin : null;
  if (cleCourante === piste.cle) return;
  Object.assign(piste, { cle: cleCourante, chemin, duree: 0, erreur: '', charge: !!chemin });
  piste.audio.pause();
  piste.audio.removeAttribute('src');
  if (!chemin) return;
  try {
    let son = connus.get(cleCourante);
    if (!son) {
      const blob = await api.lireSon(etat.id, chemin);
      son = { duree: (await decoder(blob)).duration, url: URL.createObjectURL(blob) };
      connus.set(cleCourante, son);
    }
    if (piste.cle !== cleCourante) return;
    piste.audio.src = son.url;
    piste.duree = son.duree;
  } catch (e) {
    if (piste.cle !== cleCourante) return;
    piste.erreur = !(e instanceof ErreurApi) ? 'Ce fichier son est illisible.' : e.code === 404 ? 'Le fichier son est introuvable.' : e.message;
  }
  piste.charge = false;
  maj();
}

// Longue voix : on allonge tous les plans dans la même proportion.
export function ajusterDurees() {
  const voulu = Math.ceil((pistes.voix.duree + 0.3) * 10) / 10;
  modifier((p) => {
    const facteur = voulu / dureeTotale(p);
    if (facteur <= 1) return;
    for (const plan of p.plans) plan.duree = Math.round(plan.duree * facteur * 10) / 10;
    const reste = voulu - dureeTotale(p);
    if (reste > 0) p.plans.at(-1).duree = Math.round((p.plans.at(-1).duree + reste) * 10) / 10;
  });
  message('Plans allongés : la vidéo dure maintenant ' + secondes(dureeTotale(etat.projet)) + '.');
}

function poser(type, chemin) {
  modifier((p) => {
    p.audio ??= { voix: null, musique: null, volumes: { voix: 1, musique: 0.35 } };
    p.audio[type] = chemin;
  });
}

async function envoyer(type, nom, blob) {
  const id = etat.id;
  envoi = type;
  maj();
  try {
    const decode = await decoder(blob).catch(() => null);
    if (!decode) throw new Error('Ce fichier son est illisible. Essaie un MP3 ou un WAV.');
    if (!(await enregistrer())) throw new Error('le projet n’a pas pu être enregistré.');
    const { chemin } = await api.envoyerSon(id, type, nom, blob);
    connus.set(id + '/' + chemin, { url: URL.createObjectURL(blob), duree: decode.duration });
    if (etat.id === id) {
      // Le serveur peut redonner le même nom de fichier : on recharge la piste dans tous les cas.
      pistes[type].cle = undefined;
      poser(type, chemin);
      charger(type);
    }
  } catch (e) {
    message('Son non ajouté : ' + e.message, true);
  }
  envoi = '';
  maj();
}

function choisirFichier(type) {
  const champ = el('input', { type: 'file', accept: '.mp3,.wav,.m4a,.ogg,.opus,.webm', id: 'fichier-' + type, hidden: true });
  champ.addEventListener('change', () => {
    const f = champ.files[0];
    champ.value = '';
    if (!f) return;
    envoyer(type, type + '.' + f.name.split('.').pop().toLowerCase(), f);
  });
  return champ;
}

// ----- micro -----
// La prise est convertie en WAV : durée exacte, déplacement précis, lisible à l'export.
function enWav(son) {
  const n = son.length, vue = new DataView(new ArrayBuffer(44 + n * 2));
  const texte = (o, s) => [...s].forEach((c, i) => vue.setUint8(o + i, c.charCodeAt(0)));
  texte(0, 'RIFF'); vue.setUint32(4, 36 + n * 2, true); texte(8, 'WAVEfmt ');
  vue.setUint32(16, 16, true); vue.setUint16(20, 1, true); vue.setUint16(22, 1, true);
  vue.setUint32(24, son.sampleRate, true); vue.setUint32(28, son.sampleRate * 2, true);
  vue.setUint16(32, 2, true); vue.setUint16(34, 16, true); texte(36, 'data'); vue.setUint32(40, n * 2, true);
  const canaux = Array.from({ length: son.numberOfChannels }, (_, i) => son.getChannelData(i));
  for (let i = 0; i < n; i++) {
    const v = Math.max(-1, Math.min(1, canaux.reduce((s, c) => s + c[i], 0) / canaux.length));
    vue.setInt16(44 + i * 2, v * 32767, true);
  }
  return new Blob([vue], { type: 'audio/wav' });
}

async function enregistrerVoix() {
  if (prise) return;
  if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) return message('Ce navigateur ne permet pas d’enregistrer. Choisis plutôt un fichier son.', true);
  prise = { attente: true };
  maj();
  let flux;
  try {
    flux = await navigator.mediaDevices.getUserMedia({ audio: true });
  } catch (e) {
    prise = null;
    maj();
    const raisons = {
      NotAllowedError: 'Micro refusé. Clique sur l’icône à gauche de l’adresse (cadenas), autorise le micro, puis recommence. Sous Windows, vérifie aussi Paramètres › Confidentialité › Microphone.',
      NotFoundError: 'Aucun micro trouvé. Branche un micro ou un casque-micro, puis recommence.',
    };
    return message(raisons[e.name] ?? 'Le micro ne répond pas (une autre application l’utilise peut-être).', true);
  }
  const morceaux = [];
  const enregistreur = new MediaRecorder(flux);
  const contexte = new AudioContext();
  const analyseur = contexte.createAnalyser();
  contexte.createMediaStreamSource(flux).connect(analyseur);
  const echantillons = new Uint8Array(analyseur.fftSize);
  const debut = performance.now();
  const horloge = setInterval(() => {
    analyseur.getByteTimeDomainData(echantillons);
    const crete = echantillons.reduce((m, v) => Math.max(m, Math.abs(v - 128)), 0) / 128;
    $('niveau').value = Math.min(1, crete * 1.6);
    $('chrono').textContent = secondes((performance.now() - debut) / 1000);
  }, 100);
  prise = { enregistreur, abandon: false };
  enregistreur.ondataavailable = (e) => morceaux.push(e.data);
  enregistreur.onstop = async () => {
    const { abandon } = prise;
    clearInterval(horloge);
    flux.getTracks().forEach((p) => p.stop());
    contexte.close();
    prise = null;
    pause();
    maj();
    if (abandon) return;
    try {
      const son = await decoder(new Blob(morceaux, { type: enregistreur.mimeType }));
      await envoyer('voix', 'voix.wav', enWav(son));
      aller(0);
    } catch {
      message('La prise est vide ou illisible. Recommence.', true);
    }
  };
  enregistreur.start();
  maj();
  // La vidéo part du début pour parler en la regardant.
  pause();
  aller(0);
  lire();
}

function arreterPrise(abandon = false) {
  if (!prise?.enregistreur) return;
  prise.abandon = abandon;
  prise.enregistreur.stop();
}

// ----- interface -----
let zones;
function bloc(type, titre) {
  const champ = choisirFichier(type);
  const z = {
    etat: el('p', { class: 'etat-son' }),
    choisir: el('button', { onclick: () => champ.click() }, 'Choisir un fichier'),
    retirer: el('button', { onclick: () => poser(type, null) }, 'Retirer'),
    volume: el('input', { id: 'volume-' + type, type: 'range', min: 0, max: 1, step: 0.05 }),
    sortie: el('output', {}),
  };
  z.volume.addEventListener('input', () => {
    modifier((p) => {
      p.audio ??= { voix: null, musique: null, volumes: { voix: 1, musique: 0.35 } };
      p.audio.volumes = { voix: 1, musique: 0.35, ...p.audio.volumes, [type]: Number(z.volume.value) };
    }, { cle: 'volume-' + type });
  });
  const boutons = [z.choisir, z.retirer];
  if (type === 'voix') {
    z.micro = el('button', { id: 'micro', class: 'micro', onclick: enregistrerVoix }, '● Enregistrer ma voix');
    z.prise = el('div', { class: 'prise', hidden: true },
      el('span', { class: 'point', 'aria-hidden': 'true' }), el('b', {}, 'Enregistrement'), el('span', { id: 'chrono' }),
      el('meter', { id: 'niveau', min: 0, max: 1, value: 0, 'aria-label': 'Niveau du micro' }),
      el('button', { id: 'stop', class: 'principal', onclick: () => arreterPrise() }, '■ Terminer'));
    boutons.unshift(z.micro);
  }
  z.bloc = el('section', { class: 'piste' },
    el('h2', { class: 'ruban' }, titre),
    z.etat, z.prise,
    el('div', { class: 'boutons' }, ...boutons, champ),
    el('div', { class: 'reglage' }, el('label', { for: 'volume-' + type }, 'Volume'), z.sortie, z.volume));
  return z;
}

function construire() {
  zones = {
    voix: bloc('voix', 'Ta voix'),
    musique: bloc('musique', 'Musique'),
    alerte: el('div', { class: 'depassement', hidden: true }),
  };
  $('volet-son').replaceChildren(
    zones.alerte, zones.voix.bloc,
    el('p', { class: 'aide' }, 'Quand tu enregistres, la vidéo se lance depuis le début : parle en la regardant.'),
    zones.musique.bloc,
    el('p', { class: 'aide' }, 'Choisis une musique que tu as le droit d’utiliser.'));
}

function maj() {
  if (!etat.projet) return;
  for (const type of TYPES) {
    const z = zones[type], p = pistes[type];
    z.etat.textContent = envoi === type ? 'Ajout du son…'
      : !p.chemin ? (type === 'voix' ? 'Pas encore de voix.' : 'Pas de musique.')
        : p.erreur ? '⚠ ' + p.erreur
          : p.charge ? 'Chargement du son…' : '✓ Son prêt — ' + secondes(p.duree);
    z.etat.classList.toggle('erreur', !!p.erreur);
    z.retirer.hidden = !p.chemin;
    z.choisir.disabled = z.retirer.disabled = !!envoi || !!prise;
    if (document.activeElement !== z.volume) z.volume.value = volume(type);
    z.sortie.textContent = Math.round(volume(type) * 100) + ' %';
    p.audio.volume = volume(type);
    p.audio.muted = !!prise;
  }
  const enCours = !!prise?.enregistreur;
  zones.voix.prise.hidden = !enCours;
  zones.voix.micro.hidden = enCours;
  zones.voix.micro.disabled = !!prise || !!envoi;

  const trop = depassementVoix();
  zones.alerte.hidden = !(trop > 0.05);
  $('pastille-son').hidden = !(trop > 0.05);
  if (trop > 0.05) {
    zones.alerte.replaceChildren(
      el('p', {}, el('b', {}, 'Ta voix est plus longue que la vidéo : '), 'les ' + secondes(trop) + ' de la fin seraient coupées.'),
      el('button', { class: 'principal', id: 'ajuster', onclick: ajusterDurees }, 'Ajuster la durée des plans'));
  }
}

function caler(t, demarrer) {
  for (const { audio, duree: d } of Object.values(pistes)) {
    if (!audio.src) continue;
    if (t >= d) { audio.pause(); continue; }
    if (demarrer || Math.abs(audio.currentTime - t) > 0.25) audio.currentTime = t;
    if (audio.paused) audio.play().catch(() => {});
  }
}

export function demarrerSon() {
  construire();
  const suivre = () => { TYPES.forEach(charger); maj(); };
  ecouter('projet', () => { arreterPrise(true); suivre(); });
  ecouter('modif', suivre);
  ecouter('lecture', ({ oui, t }) => {
    if (oui) caler(t, true);
    else Object.values(pistes).forEach((p) => p.audio.pause());
  });
  ecouter('saut', ({ t, enLecture }) => { if (enLecture) caler(t, true); });
  ecouter('image', ({ t, enLecture }) => { if (enLecture) caler(t, false); });
}
