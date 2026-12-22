// Textures photo (app/photos/) : lues une fois au démarrage, puis servies comme une matière cuite.
// Une photo « x » = x-couleur.jpg, x-relief.jpg (rouge et vert = pente, bleu = rugosité) et parfois x-opacite.jpg.
import * as THREE from '../lib/three/three.module.js';

const lues = new Map();   // nom → { couleur, relief, opacite } (images décodées)

async function lire(nom, sorte) {
  const image = new Image();
  image.src = new URL('../photos/' + nom + '-' + sorte + '.jpg', import.meta.url).href;
  try { await image.decode(); } catch { throw new Error('Texture introuvable : app/photos/' + nom + '-' + sorte + '.jpg'); }
  return image;
}

/** photos : [nom] ou [{ nom, opacite: true }]. À attendre avant de construire un décor. */
export async function chargerPhotos(photos) {
  await Promise.all(photos.map(async (p) => {
    const { nom, opacite = false } = typeof p === 'string' ? { nom: p } : p;
    if (lues.has(nom)) return;
    const [couleur, relief, trous] = await Promise.all([lire(nom, 'couleur'), lire(nom, 'relief'), opacite ? lire(nom, 'opacite') : null]);
    lues.set(nom, { couleur, relief, opacite: trous });
  }));
}

function pixels(image, taille) {
  const c = Object.assign(document.createElement('canvas'), { width: taille, height: taille });
  const d = c.getContext('2d', { willReadFrequently: true });
  d.imageSmoothingQuality = 'high';
  // de bas en haut, comme les textures cuites
  d.translate(0, taille);
  d.scale(1, -1);
  d.drawImage(image, 0, 0, taille, taille);
  return d.getImageData(0, 0, taille, taille).data;
}

/** Renvoie { couleur (alpha = opacité), relief (RG = pente, A = rugosité), echelle, liberer() }. */
export function photo(nom, qualite, echelle = 1) {
  const p = lues.get(nom);
  if (!p) throw new Error('Texture photo non chargée : ' + nom + '. Déclare-la dans « photos » du décor ou « photo » de la matière.');
  const taille = Math.min(qualite.texture, p.couleur.width);
  const texture = (donnees, colorSpace) => {
    const t = new THREE.DataTexture(donnees, taille, taille);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    t.magFilter = THREE.LinearFilter;
    t.generateMipmaps = true;
    t.anisotropy = qualite.anisotropie;
    t.colorSpace = colorSpace;
    t.needsUpdate = true;
    return t;
  };
  const c = pixels(p.couleur, taille), r = pixels(p.relief, taille), o = p.opacite && pixels(p.opacite, taille);
  for (let i = 0; i < c.length; i += 4) {
    if (o) c[i + 3] = o[i];
    r[i + 3] = Math.max(10, r[i + 2]);
    r[i + 2] = o ? 255 : 0;   // découpe : sert aussi de carte de normales ordinaire ; sinon canal de la lueur
  }
  const couleur = texture(c, THREE.SRGBColorSpace), relief = texture(r, THREE.NoColorSpace);
  return { couleur, relief, echelle, liberer() { couleur.dispose(); relief.dispose(); } };
}
