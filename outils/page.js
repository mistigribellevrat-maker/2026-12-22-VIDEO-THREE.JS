// Fonctions exécutées DANS le navigateur sans fenêtre (chargé par navigateur.mjs).
import { creerMoteur, themes, effets } from '/moteur/index.js';
import { QUALITES, qualiteVideo } from '/moteur/qualite.js';
import { creerTextes } from '/moteur/textes.js';
import { transition } from '/moteur/chronologie.js';

const L = 1080, H = 1920;
let moteur = null, toile = null, compteur = null;

// ---------- Textes : mesurés avec le moteur de textes de la vidéo ----------
export async function mesurerTextes({ plans }) {
  await document.fonts.ready;
  const textes = creerTextes(L, H, { value: { x: L, y: H } });
  const [ligne] = textes.scene.children;
  const boites = (plan) => {
    textes.preparer({ plans: [plan] }, effets);
    return textes.scene.children.filter((o) => o !== ligne).map((m) => ({
      l: m.geometry.parameters.width, h: m.geometry.parameters.height, x: m.userData.x, y: m.userData.y,
    }));
  };
  // Hauteur d'une et de deux lignes de chaque style : elles donnent le nombre de lignes d'un texte.
  const reperes = {}, pleine = {};
  for (const champ of ['texteHaut', 'texteBas']) {
    const h1 = boites({ [champ]: 'A' })[0].h, h2 = boites({ [champ]: 'A\nA' })[0].h;
    reperes[champ] = { h1, pas: h2 - h1 };
    // Une ligne fait 900 px au plus (textes.js) plus deux marges : un mot seul plus large est écrasé.
    pleine[champ] = 900 + 2 * (h1 - (h2 - h1));
  }
  const resultat = plans.map((plan) => {
    const r = {};
    for (const champ of ['texteHaut', 'texteBas']) {
      if (!plan[champ]) continue;
      const b = boites({ [champ]: String(plan[champ]) })[0];
      const lignes = Math.round((b.h - reperes[champ].h1) / reperes[champ].pas) + 1;
      const deborde = String(plan[champ]).split(/\s+/).some((mot) => mot && boites({ [champ]: mot })[0].l > pleine[champ] + 2);
      r[champ] = { lignes, deborde, haut: H - (b.y + b.h / 2), bas: H - (b.y - b.h / 2) };
    }
    if (effets[plan.effet]) {
      const b = boites({ effet: plan.effet })[0];
      r.badge = { haut: H - (b.y + b.h / 2) };
    }
    return r;
  });
  textes.liberer();
  return resultat;
}

// ---------- Moteur ----------
// Compte les appels de dessin et les triangles ; les textes (après l'effacement de la profondeur) à part.
function compter() {
  const c = { appels: 0, triangles: 0, textes: false };
  const P = WebGL2RenderingContext.prototype;
  const clear = P.clear;
  P.clear = function (bits) { if (bits === this.DEPTH_BUFFER_BIT) c.textes = true; return clear.call(this, bits); };
  for (const [nom, sommets, copies] of [['drawArrays', 2, -1], ['drawElements', 1, -1], ['drawArraysInstanced', 2, 3], ['drawElementsInstanced', 1, 4]]) {
    const original = P[nom];
    P[nom] = function (...a) {
      if (!c.textes) {
        c.appels++;
        if (a[0] === this.TRIANGLES) c.triangles += a[sommets] / 3 * (copies < 0 ? 1 : a[copies]);
      }
      return original.apply(this, a);
    };
  }
  return c;
}

export async function demarrer({ projet, mesure = false, qualite = 'auto', taille = null }) {
  if (mesure) compteur = compter();
  toile = document.createElement('canvas');
  document.body.append(toile);
  moteur = await creerMoteur(toile, projet, { qualite: qualiteVideo(qualite), taille });
  return { duree: moteur.duree };
}

export const enCinema = () => !!moteur.qualite.prises;

export function image({ t }) {
  moteur.dessiner(t);
  return toile.toDataURL('image/png');
}

// Vignette JPEG à la taille voulue.
function vignette(t, l, h) {
  moteur.dessiner(t);
  const c = Object.assign(document.createElement('canvas'), { width: l, height: h });
  const d = c.getContext('2d');
  d.imageSmoothingQuality = 'high';
  d.drawImage(toile, 0, 0, l, h);
  return c.toDataURL('image/jpeg', 0.95);
}

export function vignettes({ instants, l, h }) {
  return instants.map((t) => vignette(t, l, h));
}

// Avant et après un effet : même instant et même caméra, avec ou sans lui (les précédents restent).
export function avantApres({ projet, effet, t, l, h }) {
  const sans = JSON.parse(JSON.stringify(projet));
  for (const p of sans.plans) if (p.effet === effet) { delete p.effet; delete p.parametres; }
  moteur.appliquer(sans);
  const avant = vignette(t, l, h);
  moteur.appliquer(projet);
  return { avant, apres: vignette(t, l, h) };
}

// Colle des vignettes sur une planche. cases : [{ source, x, y, l, h, titre }].
export async function planche({ largeur, hauteur, cases, bandeau, qualite }) {
  const c = Object.assign(document.createElement('canvas'), { width: largeur, height: hauteur });
  const d = c.getContext('2d');
  d.fillStyle = '#16161c';
  d.fillRect(0, 0, largeur, hauteur);
  d.textBaseline = 'middle';
  d.imageSmoothingQuality = 'high';
  for (const k of cases) {
    const img = new Image();
    img.src = k.source;
    await img.decode();
    d.drawImage(img, k.x, k.y + bandeau, k.l, k.h);
    d.fillStyle = '#ffffff';
    d.font = '600 ' + Math.round(bandeau * 0.6) + 'px "Segoe UI", Arial, sans-serif';
    d.fillText(k.titre, k.x + 6, k.y + bandeau / 2, k.l - 10);
  }
  return c.toDataURL('image/jpeg', qualite);
}

// ---------- Mesure ----------
export function compte({ instants }) {
  let pire = { appels: 0, triangles: 0, tAppels: 0, tTriangles: 0 };
  for (const t of instants) {
    compteur.appels = 0; compteur.triangles = 0; compteur.textes = false;
    moteur.dessiner(t);
    if (compteur.appels > pire.appels) { pire.appels = compteur.appels; pire.tAppels = t; }
    if (compteur.triangles > pire.triangles) { pire.triangles = compteur.triangles; pire.tTriangles = t; }
  }
  // « cinéma » dessine la scène plusieurs fois par image : on compte une seule prise
  const prises = moteur.qualite.prises ?? 1;
  return { ...pire, appels: Math.round(pire.appels / prises), triangles: pire.triangles / prises };
}

function pixels() {
  const c = Object.assign(document.createElement('canvas'), { width: L, height: H });
  const d = c.getContext('2d', { willReadFrequently: true });
  d.drawImage(toile, 0, 0);
  return d.getImageData(0, 0, L, H).data;
}

// Chaque instant est dessiné dans l'ordre, puis revu après des sauts dans le désordre.
export function determinisme({ instants }) {
  const reference = instants.map((t) => { moteur.dessiner(t); return pixels(); });
  let pire = { pixels: 0, ecart: 0, t: instants[0] };
  const ordre = instants.map((_, i) => i).reverse();
  for (const i of ordre) {
    moteur.dessiner(instants[(i + Math.ceil(instants.length / 2)) % instants.length]);
    moteur.dessiner(instants[i]);
    const a = reference[i], b = pixels();
    let n = 0, ecart = 0;
    for (let p = 0; p < a.length; p += 4) {
      const e = Math.max(Math.abs(a[p] - b[p]), Math.abs(a[p + 1] - b[p + 1]), Math.abs(a[p + 2] - b[p + 2]));
      if (e) { n++; ecart = Math.max(ecart, e); }
    }
    if (n > pire.pixels) pire = { pixels: n, ecart, t: instants[i] };
  }
  return pire;
}

export const debutTransformation = (duree) => transition(duree);
