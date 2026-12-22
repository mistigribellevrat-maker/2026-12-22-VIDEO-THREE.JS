import * as THREE from '../lib/three/three.module.js';
import { BALAYAGE_GLSL } from './surfaces.js';
import { adoucir, borner, transition } from './chronologie.js';

// Textes dessinés dans la même image que la 3D (identiques à l'aperçu et à l'export).
// Mise en page pensée en 1080×1920, à l'écart des boutons des applis de vidéos courtes.
const STYLES = {
  haut: { taille: 74, police: '900 {t}px "Arial Black", "Segoe UI Black", Arial, sans-serif', centre: 230, contour: 16, couleur: '#ffffff' },
  motCle: { taille: 46, police: '900 {t}px "Segoe UI Black", "Arial Black", Arial, sans-serif', centre: 400, fond: '#ffc547', couleur: '#141018' },
  bas: { taille: 50, police: '700 {t}px "Segoe UI", Arial, sans-serif', centre: 1500, fond: 'rgba(10,12,24,0.78)', couleur: '#ffffff' },
};

export function creerTextes(largeur, hauteur, uResolution) {
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(0, largeur, hauteur, 0, -1, 1);
  const k = Math.min(largeur / 1080, hauteur / 1920);
  let plans = [];

  const uLigne = { value: 0 };
  const ligne = new THREE.Mesh(
    new THREE.PlaneGeometry(largeur, hauteur),
    new THREE.ShaderMaterial({
      transparent: true, depthTest: false,
      uniforms: { uResolution, uDosage: uLigne },
      vertexShader: 'void main() { gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `uniform float uDosage;
        ${BALAYAGE_GLSL}
        void main() {
          float e = abs(coordBalayage() - frontBalayage(uDosage));
          gl_FragColor = vec4(1.0, 0.93, 0.75, 1.0 - smoothstep(0.0025, 0.006, e));
        }`,
    }),
  );
  ligne.position.set(largeur / 2, hauteur / 2, 0);
  ligne.visible = false;
  scene.add(ligne);

  function etiquette(texte, style) {
    if (!texte) return null;
    const taille = style.taille * k;
    const cv = document.createElement('canvas');
    const c = cv.getContext('2d');
    const police = style.police.replace('{t}', taille.toFixed(1));
    c.font = police;
    const maxi = 900 * k;
    const lignes = [];
    for (const bloc of String(texte).split('\n')) {
      let courante = '';
      for (const mot of bloc.split(/\s+/)) {
        const essai = courante ? courante + ' ' + mot : mot;
        if (courante && c.measureText(essai).width > maxi) { lignes.push(courante); courante = mot; } else courante = essai;
      }
      lignes.push(courante);
    }
    const inter = taille * 1.22;
    const marge = taille * 0.55;
    const l = Math.min(largeur, Math.ceil(Math.max(...lignes.map((s) => c.measureText(s).width)) + marge * 2));
    const h = Math.ceil(lignes.length * inter + marge);
    cv.width = l; cv.height = h;
    c.font = police;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    if (style.fond) {
      c.fillStyle = style.fond;
      c.beginPath(); c.roundRect(0, 0, l, h, taille * 0.45); c.fill();
    }
    lignes.forEach((s, i) => {
      const y = marge / 2 + inter * (i + 0.5);
      if (style.contour) {
        c.lineWidth = style.contour * k;
        c.lineJoin = 'round';
        c.strokeStyle = 'rgba(8,8,18,0.92)';
        c.strokeText(s, l / 2, y, l - marge);
      }
      c.fillStyle = style.couleur;
      c.fillText(s, l / 2, y, l - marge);
    });
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.minFilter = THREE.LinearFilter;
    tex.generateMipmaps = false;
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(l, h), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthTest: false, toneMapped: false }));
    mesh.userData = { x: Math.round(largeur / 2 - l / 2) + l / 2, y: Math.round(hauteur - style.centre * hauteur / 1920 - h / 2) + h / 2 };
    mesh.visible = false;
    mesh.renderOrder = 1;
    scene.add(mesh);
    return mesh;
  }

  function vider() {
    for (const p of plans) for (const m of Object.values(p)) {
      if (!m) continue;
      scene.remove(m); m.material.map.dispose(); m.material.dispose(); m.geometry.dispose();
    }
    plans = [];
  }

  function montrer(mesh, depuis) {
    if (!mesh) return;
    const a = adoucir(borner(depuis / 0.35));
    mesh.visible = a > 0;
    mesh.material.opacity = a;
    mesh.position.set(mesh.userData.x, mesh.userData.y - (1 - a) * 30 * k, 0);
  }

  return {
    scene, camera,
    preparer(projet, effets) {
      vider();
      plans = projet.plans.map((p) => ({
        haut: etiquette(p.texteHaut, STYLES.haut),
        motCle: etiquette(effets[p.effet]?.motCle?.toUpperCase(), STYLES.motCle),
        bas: etiquette(p.texteBas, STYLES.bas),
      }));
    },
    // dosageBalayage : dosage d'un effet à couches en cours de transformation (sinon 0).
    mettreAJour(situation, dosageBalayage) {
      for (const p of plans) for (const m of Object.values(p)) if (m) m.visible = false;
      const p = plans[situation.index];
      montrer(p.haut, situation.local - 0.05);
      montrer(p.motCle, situation.local - transition(situation.plan.duree).debut);
      montrer(p.bas, situation.local - 0.3);
      uLigne.value = dosageBalayage;
      ligne.visible = dosageBalayage > 0 && dosageBalayage < 1;
    },
    liberer() { vider(); ligne.geometry.dispose(); ligne.material.dispose(); },
  };
}
