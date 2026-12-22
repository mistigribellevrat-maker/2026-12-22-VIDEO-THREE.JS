import * as THREE from '../lib/three/three.module.js';
import { BRUME_GLSL } from './atmosphere.js';
import { BALAYAGE_GLSL } from './surfaces.js';
import { creerAlea } from './aleatoire.js';

// Ciel de tous les thèmes. « riche » à 0 : un aplat et un disque uni (état jouet) ; à 1 : dégradé,
// halo, nuages, et la nuit étoiles et voie lactée. La nuit est déduite de la couleur du haut.
export function creerCiel(scene, atmosphere, uResolution, { haut, horizon, lune, soleil }) {
  const astre = soleil ?? lune ?? { position: [-17, 15, -55], rayon: 0 };
  const direction = new THREE.Vector3(...astre.position).normalize();
  const cHaut = new THREE.Color(haut), cHorizon = new THREE.Color(horizon);
  const nuit = !soleil && cHaut.r * 0.21 + cHaut.g * 0.72 + cHaut.b * 0.07 < 0.08;
  const couleurAstre = new THREE.Color(astre.couleur ?? (soleil ? '#fff0c0' : '#c8d8ff'));
  const uniforms = {
    ...atmosphere.uniforms,
    uResolution,
    uHaut: { value: cHaut },
    uHorizon: { value: cHorizon },
    uAstre: { value: direction },
    uCouleurAstre: { value: couleurAstre },
    uNuit: { value: nuit ? 1 : 0 },
    uTemps: { value: 0 },
    uRiche: { value: 1 },
    uNuages: { value: 0.5 },
    uEtoiles: { value: 0.5 },
    uCouleurs: { value: 0.4 },
    uVitesse: { value: 0.4 },
  };
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(90, 32, 16),
    new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, uniforms,
      vertexShader: `varying vec3 vDir;
        void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `uniform vec3 uHaut; uniform vec3 uHorizon; uniform vec3 uAstre; uniform vec3 uCouleurAstre;
        uniform float uNuit; uniform float uTemps; uniform float uRiche;
        uniform float uNuages; uniform float uEtoiles; uniform float uCouleurs; uniform float uVitesse;
        varying vec3 vDir;
        ${BRUME_GLSL}
        ${BALAYAGE_GLSL}
        float h3(vec3 p) { p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
        float nb(vec2 p) { return texture2D(uBruit, p).r; }
        vec3 etoiles(vec3 d, float finesse, float seuil) {
          vec3 q = d * finesse, cellule = floor(q);
          float e = h3(cellule);
          if (e < seuil) return vec3(0.0);
          float force = (e - seuil) / (1.0 - seuil);
          float scintille = 0.75 + 0.25 * sin(uTemps * (2.0 + 5.0 * force) + e * 400.0);
          vec3 teinte = mix(vec3(0.7, 0.8, 1.0), vec3(1.0, 0.85, 0.65), h3(cellule + 7.0));
          return teinte * (0.35 + 1.2 * force * force) * scintille * smoothstep(0.45, 0.05, length(fract(q) - 0.5));
        }
        void main() {
          vec3 d = normalize(vDir);
          float y = max(d.y, 0.0);
          vec3 aplat = mix(uHorizon, uHaut, 0.45);
          vec3 c = aplat;
          float k = uRiche >= 1.0 ? 1.0 : masqueBalayage(uRiche);
          if (k > 0.0) {
            float proche = max(dot(d, uAstre), 0.0);
            vec3 r = mix(uHorizon, uHaut, pow(y, 0.5));
            // bandes de couleur près de l'horizon
            vec3 chaud = mix(vec3(0.55, 0.16, 0.30), vec3(0.95, 0.45, 0.20), pow(proche, 3.0));
            vec3 froid = mix(vec3(0.05, 0.28, 0.30), vec3(0.22, 0.10, 0.45), smoothstep(0.02, 0.35, y));
            r = mix(r, froid, uCouleurs * 0.55 * smoothstep(0.55, 0.12, y));
            r = mix(r, chaud, uCouleurs * exp(-y * 11.0) * 0.85);
            r += uCouleurAstre * (pow(proche, 24.0) * 0.16 + pow(proche, 400.0) * 0.25);
            float haut = smoothstep(0.02, 0.2, d.y);
            if (uNuit > 0.5 && uEtoiles > 0.0) {
              float bande = exp(-pow(dot(d, normalize(vec3(0.55, -0.62, 0.56))) * 4.5, 2.0));
              float grain = nb(vec2(atan(d.x, -d.z), d.y) * 0.9);
              r += vec3(0.16, 0.14, 0.30) * bande * smoothstep(0.3, 0.75, grain) * uEtoiles * haut;
              r += (etoiles(d, 150.0, 1.0 - uEtoiles * 0.012) + etoiles(d, 260.0, 1.0 - uEtoiles * (0.006 + 0.03 * bande)) * 0.55) * haut;
            }
            if (uNuages > 0.0) {
              vec2 p = vec2(atan(d.x, -d.z) * 0.32, d.y * 1.35);
              float der = uTemps * uVitesse * 0.012;
              vec2 tordu = p + vec2(nb(p * 2.3), nb(p * 2.3 + 0.4)) * 0.09;
              float n = nb(tordu * vec2(1.0, 1.8) + vec2(der, 0.0)) * 0.68 + nb(tordu * vec2(3.0, 4.6) + vec2(der * 1.7, 0.3)) * 0.32;
              float seuil = mix(0.72, 0.36, uNuages);
              float nuage = smoothstep(seuil, seuil + 0.2, n) * smoothstep(0.0, 0.14, d.y);
              vec3 ombre = mix(uHorizon * 0.9 + 0.12, uHorizon * 0.42 + uHaut * 0.2, uNuit);
              vec3 clair = mix(vec3(0.95), uHorizon * 1.2 + 0.05, uNuit) + uCouleurAstre * (0.45 * pow(proche, 8.0) + 0.06);
              clair += chaud * uCouleurs * exp(-y * 4.0) * 0.6;
              float bord = 1.0 - smoothstep(seuil + 0.02, seuil + 0.22, n);
              r = mix(r, mix(ombre, clair, clamp(bord * 0.8 + pow(proche, 6.0) * 0.4, 0.0, 1.0)), nuage * 0.92);
            }
            c = mix(c, r, k);
          }
          if (uRiche > 0.0 && uRiche < 1.0) c += vec3(0.9, 0.75, 0.45) * (1.0 - smoothstep(0.0, 0.02, abs(coordBalayage() - frontBalayage(uRiche)))) * 0.25;
          c = mix(c, uBrumeCouleur, clamp(uBrume * 5.0, 0.0, 0.85) * exp(-max(d.y, 0.0) * 9.0));
          gl_FragColor = vec4(c, 1.0);
          #include <colorspace_fragment>
        }`,
    }),
  );
  dome.renderOrder = 10;          // après le décor : la puce ne calcule le ciel que là où il se voit
  dome.userData = { role: 'ciel', dynamique: true };
  scene.add(dome);

  const dessin = (taille, peindre) => {
    const cv = document.createElement('canvas');
    cv.width = cv.height = taille;
    peindre(cv.getContext('2d'), taille);
    const t = new THREE.CanvasTexture(cv);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  };
  // Couleur opaque partout et découpe par un masque à part : des bords transparents « noirs »
  // dessineraient un liseré autour du disque.
  const masque = dessin(256, (c, t) => {
    c.fillStyle = '#000'; c.fillRect(0, 0, t, t);
    c.fillStyle = '#fff'; c.beginPath(); c.arc(t / 2, t / 2, t / 2 - 2, 0, Math.PI * 2); c.fill();
  });
  masque.colorSpace = THREE.NoColorSpace;
  const fond = (c, t) => { c.fillStyle = soleil ? '#fff3c4' : '#e9ecf2'; c.fillRect(0, 0, t, t); };
  const texUni = dessin(16, fond);
  const texRiche = dessin(512, (c, t) => {
    fond(c, t);
    // soleil : un disque presque blanc, sinon son bord dessine un cercle plus sombre au milieu du halo
    if (soleil) { c.fillStyle = '#fffdf2'; c.fillRect(0, 0, t, t); return; }
    const alea = creerAlea('lune');
    for (let i = 0; i < 70; i++) {
      const r = 6 + Math.pow(alea(), 3) * 80, x = alea() * t, y = alea() * t;
      const g = c.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, 'rgba(120,130,160,0.35)');
      g.addColorStop(0.8, 'rgba(120,130,160,0.22)');
      g.addColorStop(1, 'rgba(120,130,160,0)');
      c.fillStyle = g;
      c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();
    }
  });
  const texHalo = dessin(256, (c, t) => {
    const g = c.createRadialGradient(t / 2, t / 2, 0, t / 2, t / 2, t / 2);
    g.addColorStop(0, 'rgba(255,255,255,0.5)');
    g.addColorStop(0.25, 'rgba(255,255,255,0.17)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g; c.fillRect(0, 0, t, t);
  });
  const sprite = (options, echelle, ordre) => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ depthWrite: false, toneMapped: false, transparent: true, ...options }));
    s.position.copy(direction).multiplyScalar(80);
    s.scale.setScalar(echelle);
    s.renderOrder = ordre;
    s.visible = astre.rayon > 0;
    scene.add(s);
    return s;
  };
  const halo = sprite({ map: texHalo, color: couleurAstre, blending: THREE.AdditiveBlending }, astre.rayon * 9, 11);
  const disque = sprite({ map: texUni, alphaMap: masque }, astre.rayon * 2, 12);
  const riche = sprite({ map: texRiche, alphaMap: masque }, astre.rayon * 2, 13);

  return {
    uniforms, haut: cHaut, horizon: cHorizon, astre: direction, couleurAstre, nuit,
    // Remet le ciel dans son état de départ avant chaque image (l'effet « ciel » le règle ensuite).
    regler({ richesse = 1, nuages = 0.5, etoiles = 0.5, couleurs = 0.25, vitesse = 0.4 } = {}) {
      uniforms.uRiche.value = richesse;
      uniforms.uNuages.value = nuages;
      uniforms.uEtoiles.value = etoiles;
      uniforms.uCouleurs.value = couleurs;
      uniforms.uVitesse.value = vitesse;
      halo.material.opacity = richesse;
      riche.material.opacity = richesse;
      halo.visible = riche.visible = astre.rayon > 0 && richesse > 0;
      disque.visible = astre.rayon > 0 && richesse < 1;   // jamais deux bords superposés
    },
    animer(t) { uniforms.uTemps.value = t; },
    liberer() {
      for (const t of [texUni, texRiche, texHalo, masque]) t.dispose();
      dome.geometry.dispose(); dome.material.dispose();
      for (const s of [halo, disque, riche]) s.material.dispose();
    },
  };
}
