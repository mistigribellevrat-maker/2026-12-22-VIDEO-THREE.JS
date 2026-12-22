import * as THREE from '../lib/three/three.module.js';
import { themes } from '../themes/index.js';
import { effets } from '../effets/index.js';
import { QUALITES } from './qualite.js';
import { creerAlea } from './aleatoire.js';
import { textureBruit } from './bruit.js';
import { creerAtmosphere } from './atmosphere.js';
import { creerSurfaces } from './surfaces.js';
import { cuireMatiere } from './cuisson.js';
import { cuireDeMatiere, matieres, poserMatiere, preparerPhotos } from './matieres.js';
import { photo } from './photos.js';
import * as geo from './geometrie.js';
import { creerCiel } from './ciel.js';
import { creerTextes } from './textes.js';
import { creerCinema } from './cinema.js';
import { placerCamera } from './camera.js';
import { dosage, dureeTotale, reglages, situer, verifierProjet } from './chronologie.js';

export { QUALITES, themes, effets, matieres };

// Construit le décor d'un thème et lui fournit les outils décrits dans FORMATS.md.
function construireDecor(theme, renderer, q, uResolution) {
  const scene = new THREE.Scene();
  const bruit = textureBruit();
  const atmosphere = creerAtmosphere(bruit);
  const surfaces = creerSurfaces(atmosphere, uResolution);
  const animations = [];
  const aLiberer = [];
  const decalage = creerAlea('decalage-textures');
  let ciel = null;
  const cuire = (spec) => cuireMatiere(renderer, spec, q);
  const ctx = {
    THREE, scene, qualite: q, geo,
    alea: creerAlea,
    surface: surfaces.surface,
    // Matière posée en permanence par le décor (sans balayage). Les effets passent par-dessus.
    habiller(cible, id, reglages, options) {
      const pose = poserMatiere({ THREE, qualite: q, cuire, ajouterCouche: surfaces.ajouterCouche }, id, { niveau: 5, ...options, cible, reglages, dosage: 1 });
      aLiberer.push(pose.retirer);
      return pose;
    },
    // Texture photo déclarée dans « photos » du décor : { couleur, relief }.
    photo(nom) { const p = photo(nom, q); aLiberer.push(p.liberer); return p; },
    materiau: (m, role) => { if (role) m.userData.role = role; return atmosphere.brancher(m); },
    ajouter(geometrie, materiau, { position, rotation, echelle, ombre = true, recoit = true, dynamique = false, parent = scene } = {}) {
      // Décalage de texture propre à chaque objet, pour que deux planches voisines ne soient pas jumelles.
      geometrie = geometrie.attributes.uvm ? geometrie.clone() : geo.uvMetres(geometrie.clone());
      const uvm = geometrie.attributes.uvm, du = decalage() * 4, dv = decalage() * 4;
      for (let i = 0; i < uvm.count; i++) uvm.setXY(i, uvm.getX(i) + du, uvm.getY(i) + dv);
      const mesh = new THREE.Mesh(geometrie, materiau);
      if (position) mesh.position.fromArray(position);
      if (rotation) mesh.rotation.set(...rotation);
      if (echelle) mesh.scale.fromArray(echelle);
      mesh.castShadow = ombre;
      mesh.receiveShadow = recoit;
      mesh.userData = { role: materiau.userData.role, dynamique };
      parent.add(mesh);
      return mesh;
    },
    ciel(options) {
      ciel = creerCiel(scene, atmosphere, uResolution, options);
      animations.push(ciel.animer);
      aLiberer.push(ciel.liberer);
    },
  };
  const retour = theme.construire(ctx) ?? {};
  if (retour.animer) animations.push(retour.animer);
  geo.fusionner(scene);

  const lumiere = retour.lumiereOmbre;
  if (lumiere) {
    lumiere.castShadow = true;
    lumiere.shadow.mapSize.setScalar(q.ombre);
    lumiere.shadow.bias = -0.0004;
    lumiere.shadow.normalBias = 0.025;
  }

  return {
    scene, surfaces, atmosphere, bruit, ciel, lumiere,
    ombresMobiles: !!retour.ombresMobiles,   // personnages animés : ombres recalculées à chaque image
    cadrer: retour.cadrer,                   // retouche facultative de la caméra (secousses)
    animer(t) { surfaces.regler(t); for (const f of animations) f(t); },
    // État de départ, avant que les effets ne règlent quoi que ce soit. Si le thème propose l'effet
    // « ombres » ou « ciel », leur état « jouet » est : pas d'ombres, ciel en aplat.
    reposer() {
      atmosphere.reinitialiser();
      if (lumiere) lumiere.shadow.intensity = theme.effets.includes('ombres') ? 0 : 1;
      ciel?.regler({ richesse: theme.effets.includes('ciel') ? 0 : 1 });
    },
    liberer() {
      aLiberer.forEach((f) => f());
      scene.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } if (o.isLight) o.dispose?.(); });
      surfaces.liberer();
      bruit.dispose();
    },
  };
}

export async function creerMoteur(canvas, projetInitial, { qualite = 'normal', taille = null } = {}) {
  if (!QUALITES[qualite]) throw new Error('Qualité inconnue : ' + qualite);
  const q = { ...QUALITES[qualite], ...taille };   // taille { largeur, hauteur } : vignettes de la bibliothèque
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: q.antialias, powerPreference: 'high-performance', preserveDrawingBuffer: qualite === 'export' || qualite === 'cinema' });
  renderer.setPixelRatio(1);
  renderer.setSize(q.largeur, q.hauteur, false);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.22;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;   // décor immobile : les ombres sont calculées une seule fois
  renderer.autoClear = false;

  // tous les décors : « appliquer » peut en changer sans attendre
  await Promise.all([document.fonts.ready, preparerPhotos(Object.values(themes).flatMap((t) => t.photos ?? []))]);

  const uResolution = { value: new THREE.Vector2(q.largeur, q.hauteur) };
  const camera = new THREE.PerspectiveCamera(40, q.largeur / q.hauteur, 0.1, 200);
  const textes = creerTextes(q.largeur, q.hauteur, uResolution);
  const cinema = q.prises ? creerCinema(renderer, q) : null;
  let projet, theme, decor, comparaison = false, duree = 0;
  const installes = new Map();   // id → { effet, etat, valeurs, cle }

  function contexteEffet() {
    const ctx = {
      THREE, renderer, scene: decor.scene, qualite: q, camera,
      atmosphere: decor.atmosphere.uniforms, bruit: decor.bruit,
      theme,
      ciel: decor.ciel, lumiereOmbre: decor.lumiere, resolution: uResolution,
      ajouterGreffe: (role, morceaux) => decor.surfaces.ajouterGreffe(role, morceaux),
      cuire: (spec) => cuireMatiere(renderer, spec, q),
      ajouterCouche: (role, options) => decor.surfaces.ajouterCouche(role, options),
      objets(role) { const liste = []; decor.scene.traverse((o) => { if (o.isMesh && o.userData.role === role) liste.push(o); }); return liste; },
      majOmbres() { renderer.shadowMap.needsUpdate = true; },
      brumer: (materiau) => decor.atmosphere.brancher(materiau),
      // matières de app/matieres/ : poser sur des surfaces, ou seulement cuire les textures
      matiere: (id, options) => poserMatiere(ctx, id, options),
      cuireMatiere: (id, reglages, options) => cuireDeMatiere(ctx, id, reglages, options),
    };
    return ctx;
  }

  function retirerEffet(id) {
    const e = installes.get(id);
    e.effet.liberer(e.etat);
    installes.delete(id);
  }

  function preparer(nouveau) {
    let aEchauffer = false;
    verifierProjet(nouveau);
    const copie = JSON.parse(JSON.stringify(nouveau));
    const t = themes[copie.theme];
    if (!t) throw new Error('Thème inconnu : ' + copie.theme);
    for (const plan of copie.plans) {
      if (!t.cameras[plan.camera]) throw new Error('Caméra inconnue dans ce thème : ' + plan.camera);
      if (plan.effet && !(effets[plan.effet] && t.effets.includes(plan.effet))) throw new Error('Effet indisponible dans ce thème : ' + plan.effet);
    }
    if (t !== theme) {
      for (const id of [...installes.keys()]) retirerEffet(id);
      decor?.liberer();
      theme = t;
      decor = construireDecor(theme, renderer, q, uResolution);
      renderer.shadowMap.needsUpdate = true;
      aEchauffer = true;
    }
    projet = copie;
    duree = dureeTotale(projet);
    api.duree = duree;

    const voulus = [...new Set(projet.plans.map((p) => p.effet).filter(Boolean))];
    for (const id of [...installes.keys()]) if (!voulus.includes(id)) { retirerEffet(id); aEchauffer = true; }
    for (const id of voulus) {
      const effet = effets[id];
      const valeurs = reglages(projet, effet);
      const cle = JSON.stringify(valeurs);
      if (installes.get(id)?.cle === cle) continue;
      if (installes.has(id)) retirerEffet(id);
      installes.set(id, { effet, valeurs, cle, etat: effet.installer(contexteEffet(), valeurs) });
      aEchauffer = true;
    }
    if (aEchauffer) renderer.shadowMap.needsUpdate = true;
    textes.preparer(projet, effets);
    return aEchauffer;
  }

  // La toute première image après un (re)calcul de textures peut différer d'un niveau sur quelques
  // pixels : on dessine chaque plan une fois avant de rendre la main.
  function echauffer() {
    let debut = 0;
    for (const plan of projet.plans) { dessiner(debut + plan.duree * 0.75); api.synchroniser(); debut += plan.duree; }
  }

  function appliquer(nouveau) {
    if (preparer(nouveau)) echauffer();
  }

  // Règle toute la scène à l'instant décrit par s ; renvoie l'avancement de la transformation en cours.
  function poser(s) {
    decor.reposer();
    let balayage = 0;
    for (const [id, e] of installes) {
      const d = comparaison ? 0 : dosage(projet, id, s);
      e.effet.mettreAJour(e.etat, { dosage: d, parametres: e.valeurs, t: s.temps });
      if (id === s.plan.effet && e.effet.balayage && d > 0 && d < 1) balayage = d;
    }
    decor.animer(s.temps);
    const vise = placerCamera(camera, theme.cameras[s.plan.camera], s.local / s.plan.duree);
    decor.cadrer?.(camera, s.temps);
    if (decor.ombresMobiles) renderer.shadowMap.needsUpdate = true;
    return { balayage, vise };
  }

  function dessiner(t) {
    const s = situer(projet, t);
    if (cinema) {
      // les ombres de contact arrivent avec l'effet « ombres » ; un décor qui ne le propose pas les a toujours
      const contact = theme.effets.includes('ombres') ? () => Math.min(1, decor.atmosphere.uniforms.uOcc.value / 0.7) : () => 1;
      cinema.dessiner({ t: s.temps, de: s.debut, a: s.debut + s.plan.duree, scene: decor.scene, camera, lumiere: decor.lumiere, contact, poser: (x) => poser(situer(projet, x)).vise });
    }
    const { balayage } = poser(s);
    textes.mettreAJour(s, balayage);
    if (!cinema) {
      renderer.clear();
      renderer.render(decor.scene, camera);
    }
    renderer.clearDepth();
    renderer.render(textes.scene, textes.camera);
  }

  const pixel = new Uint8Array(4);
  const api = {
    duree: 0,
    qualite: q,
    dessiner,
    appliquer,
    // Bouton avant/après : tous les effets à 0 tant que « comparaison » est vrai.
    comparer(vrai) { comparaison = !!vrai; },
    // Attend que la puce graphique ait réellement fini (mesures de vitesse).
    synchroniser() { const gl = renderer.getContext(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel); },
    detruire() {
      for (const id of [...installes.keys()]) retirerEffet(id);
      decor?.liberer();
      textes.liberer();
      cinema?.liberer();
      renderer.dispose();
      renderer.forceContextLoss();   // le canvas n'est plus réutilisable : en créer un neuf
    },
  };

  preparer(projetInitial);
  decor.reposer();
  decor.animer(0);
  placerCamera(camera, theme.cameras[projet.plans[0].camera], 0);
  if (cinema) renderer.setRenderTarget(cinema.cible);
  await renderer.compileAsync(decor.scene, camera);
  renderer.setRenderTarget(null);
  echauffer();
  dessiner(0);
  api.synchroniser();
  return api;
}
