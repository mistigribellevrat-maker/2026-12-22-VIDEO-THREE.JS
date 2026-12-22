// Cabane abandonnée, la nuit. Unités : mètres. La façade regarde vers +z, le sol est à y = 0.

const PROJET = {
  version: 1,
  theme: 'cabane',
  format: { largeur: 1080, hauteur: 1920, ips: 30 },
  plans: [
    { duree: 3, camera: 'large', texteHaut: 'La cabane hantée', texteBas: "Pour l'instant… on dirait un jouet." },
    { duree: 3.8, camera: 'grosPlanBois', effet: 'bois', parametres: {}, texteHaut: 'Le bois', texteBas: 'Planches et veines : 100 % code.' },
    { duree: 3.6, camera: 'grosPlanPeinture', effet: 'peinture', parametres: {}, texteHaut: 'La peinture', texteBas: 'Écaillée, elle laisse voir le bois.' },
    { duree: 3, camera: 'grosPlanSol', effet: 'terrain', parametres: {}, texteHaut: 'Le terrain', texteBas: 'Herbe et boue, brin par brin.' },
    { duree: 3.6, camera: 'grosPlanOmbres', effet: 'ombres', parametres: {}, texteHaut: 'Les ombres', texteBas: 'Tout se pose enfin sur le sol.' },
    { duree: 3.6, camera: 'grosPlanCiel', effet: 'ciel', parametres: {}, texteHaut: 'Le ciel', texteBas: 'Chaque étoile est calculée.' },
    { duree: 4, camera: 'grosPlanLueur', effet: 'lueur', parametres: {}, texteHaut: 'Qui a allumé ?', texteBas: "Il n'y a personne ici…" },
    { duree: 3.4, camera: 'grosPlanBrume', effet: 'brouillard', parametres: {}, texteHaut: 'Le brouillard', texteBas: 'Il rampe au ras du sol.' },
    { duree: 4, camera: 'final', texteHaut: 'Du jouet au cauchemar', texteBas: 'Tout est fait avec du code. Tu entres ?' },
  ],
  audio: { voix: null, musique: null, volumes: { voix: 1, musique: 0.35 } },
};

const CAMERAS = {
  large: { nom: 'Plan large', de: { position: [3.8, 2.6, 18.2], cible: [0, 2.5, 0], fov: 40 }, a: { position: [2.4, 2.45, 16.6], cible: [0, 2.45, 0], fov: 40 } },
  final: { nom: 'Plan large final', de: { position: [3.4, 2.0, 15.8], cible: [0, 2.45, 0], fov: 40 }, a: { position: [1.5, 3.0, 18.5], cible: [0, 2.6, 0], fov: 40 } },
  grosPlanBois: { nom: 'Gros plan bois', de: { position: [-2.7, 1.85, 6.8], cible: [-1.45, 1.62, 1.8], fov: 40 }, a: { position: [-2.2, 1.75, 6.1], cible: [-1.35, 1.6, 1.8], fov: 40 } },
  grosPlanPeinture: { nom: 'Gros plan peinture', de: { position: [1.1, 1.75, 6.6], cible: [0.95, 1.65, 1.8], fov: 39 }, a: { position: [0.5, 1.7, 5.8], cible: [0.9, 1.6, 1.8], fov: 39 } },
  grosPlanBrume: { nom: 'Au ras du sol', de: { position: [-7.2, 1.15, 10.6], cible: [-0.6, 1.55, 0], fov: 46 }, a: { position: [-5.6, 1.0, 10.2], cible: [-0.4, 1.6, 0], fov: 46 } },
  grosPlanSol: { nom: 'Gros plan sol', de: { position: [-4.4, 3.5, 11.6], cible: [-1.2, 0.1, 5.2], fov: 40 }, a: { position: [-3.6, 3.0, 10.9], cible: [-1.0, 0.1, 5.0], fov: 40 } },
  grosPlanToit: { nom: 'Gros plan toit', de: { position: [-5.6, 5.6, 8.0], cible: [-0.9, 3.4, 0.4], fov: 36 }, a: { position: [-4.8, 5.3, 7.6], cible: [-0.8, 3.4, 0.4], fov: 36 } },
  grosPlanPierre: { nom: 'Gros plan pierre', de: { position: [-5.6, 1.5, 6.0], cible: [-3.4, 0.35, 2.8], fov: 36 }, a: { position: [-5.0, 1.35, 5.7], cible: [-3.3, 0.35, 2.8], fov: 36 } },
  grosPlanMousse: { nom: 'Gros plan mousse', de: { position: [-4.6, 4.3, 8.2], cible: [-1.0, 2.6, 1.6], fov: 38 }, a: { position: [-3.8, 4.1, 7.6], cible: [-0.9, 2.6, 1.6], fov: 38 } },
  grosPlanMetal: { nom: 'Gros plan métal', de: { position: [4.6, 1.75, 7.6], cible: [2.45, 0.48, 4.3], fov: 33 }, a: { position: [3.7, 1.6, 7.4], cible: [2.45, 0.48, 4.3], fov: 33 } },
  grosPlanEau: { nom: 'Gros plan eau', de: { position: [4.6, 2.3, 14.4], cible: [2.3, 0.25, 8.6], fov: 38 }, a: { position: [4.0, 2.0, 13.7], cible: [2.2, 0.25, 8.4], fov: 38 } },
  grosPlanLueur: { nom: 'Gros plan fenêtre', de: { position: [-0.6, 1.3, 7.6], cible: [0.75, 1.7, 1.8], fov: 37 }, a: { position: [0.1, 1.4, 6.3], cible: [0.85, 1.65, 1.8], fov: 37 } },
  grosPlanOmbres: { nom: 'Gros plan ombres', de: { position: [6.6, 3.4, 9.4], cible: [0.6, 1.2, 1.8], fov: 40 }, a: { position: [5.6, 3.0, 9.6], cible: [0.5, 1.2, 1.8], fov: 40 } },
  grosPlanCiel: { nom: 'Vers le ciel', de: { position: [2.2, 1.2, 16.5], cible: [-0.6, 5.6, 0], fov: 40 }, a: { position: [1.4, 1.1, 15.6], cible: [-1.2, 5.9, 0], fov: 40 } },
};

const MARE = { x: 2.55, z: 8.9, rx: 1.55, rz: 1.4 };

// Lumières de l'effet « lueur » : lanterne du porche, fenêtre, fenêtre du côté.
const LUEURS = [
  { position: [0.12, 2.02, 3.02], couleur: '#ffad55', intensite: 3.6, portee: 9, halo: 1.5, avance: 0.6 },
  { position: [1.0, 1.6, 2.4], positionHalo: [0.98, 1.64, 1.9], couleur: '#ff9a3c', intensite: 1.8, portee: 6, halo: 2.6, forceHalo: 0.3, avance: 0.5 },
  { position: [-2.9, 1.7, 0.1], positionHalo: [-2.45, 1.75, 0], couleur: '#ff8a2a', intensite: 1.4, portee: 5, halo: 1.7, forceHalo: 0.35, avance: 0.4 },
];

// Vitre avec « interior mapping » : pour chaque point du carreau, on suit le regard dans une pièce
// imaginaire. La pièce ne se voit qu'allumée (émissif) : éteinte, c'est une simple vitre.
function vitreInterieur(ctx) {
  const { THREE } = ctx;
  const m = ctx.materiau(new THREE.MeshStandardMaterial({ color: '#5b79ab', roughness: 0.25 }), 'vitre');
  m.userData.lueur = { couleur: '#ffffff', force: 1.25 };
  const brume = m.onBeforeCompile;
  m.onBeforeCompile = (shader, renderer) => {
    brume(shader, renderer);
    shader.fragmentShader = shader.fragmentShader
      .replace('void main() {', INTERIEUR + '\nvoid main() {')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance *= interieur(vMonde - vec3(0.98, 1.64, 1.83), normalize(vMonde - cameraPosition));')
      // allumée, la vitre ne renvoie presque plus la lumière du dehors
      .replace('#include <lights_physical_fragment>', 'diffuseColor.rgb *= 1.0 - 0.85 * clamp(max(emissive.r, emissive.g) * 4.0, 0.0, 1.0);\n#include <lights_physical_fragment>');
  };
  m.customProgramCacheKey = () => 'vitre-interieur';
  return m;
}

const INTERIEUR = /* glsl */`
float pave(vec2 p, vec2 c, vec2 d) { vec2 q = abs(p - c) - d; return 1.0 - smoothstep(-0.008, 0.008, max(q.x, q.y)); }
vec3 interieur(vec3 o, vec3 d) {
  // la pièce : une boîte derrière la fenêtre
  const vec3 mini = vec3(-1.15, -0.9, -1.5), maxi = vec3(1.0, 0.85, 0.0);
  o.z = 0.0;
  d.z = min(d.z, -0.05);
  vec3 inv = 1.0 / (d + vec3(1e-5));
  vec3 loin = max((mini - o) * inv, (maxi - o) * inv);
  float k = min(loin.x, min(loin.y, loin.z));
  vec3 p = o + d * k;
  vec3 c;
  if (k == loin.z) {                       // mur du fond : papier peint, cadre, étagère, cheminée
    c = vec3(0.62, 0.30, 0.11) * (0.85 + 0.15 * step(0.5, fract(p.x * 6.0)));
    c = mix(c, vec3(0.20, 0.08, 0.03), pave(p.xy, vec2(-0.5, 0.25), vec2(0.21, 0.25)));
    c = mix(c, vec3(0.42, 0.34, 0.22), pave(p.xy, vec2(-0.5, 0.25), vec2(0.16, 0.2)));
    c = mix(c, vec3(0.10, 0.05, 0.03), (1.0 - smoothstep(0.075, 0.09, length((p.xy - vec2(-0.5, 0.27)) * vec2(1.2, 1.0)))));
    c = mix(c, vec3(0.16, 0.06, 0.02), pave(p.xy, vec2(0.42, 0.24), vec2(0.36, 0.022)));
    for (int i = 0; i < 4; i++) {
      float x = 0.18 + float(i) * 0.15, h = 0.06 + 0.035 * mod(float(i) * 1.7, 2.0);
      c = mix(c, vec3(0.13, 0.09, 0.05) * (1.0 + float(i) * 0.4), pave(p.xy, vec2(x, 0.262 + h), vec2(0.04, h)));
    }
    c = mix(c, vec3(0.22, 0.10, 0.06), pave(p.xy, vec2(0.45, -0.5), vec2(0.36, 0.4)));
    c = mix(c, vec3(0.04, 0.02, 0.01), pave(p.xy, vec2(0.45, -0.62), vec2(0.23, 0.27)));
    float feu = exp(-18.0 * dot((p.xy - vec2(0.45, -0.72)) * vec2(1.0, 0.8), (p.xy - vec2(0.45, -0.72)) * vec2(1.0, 0.8)));
    c += vec3(2.2, 0.9, 0.2) * feu;
  } else if (k == loin.y) {                // plancher et plafond à poutres
    c = d.y < 0.0 ? vec3(0.28, 0.12, 0.05) * (0.7 + 0.3 * step(0.06, fract(p.x * 4.0)))
                  : vec3(0.30, 0.14, 0.06) * (0.45 + 0.55 * step(0.22, fract(p.z * 2.2)));
  } else {                                 // murs de côté
    c = vec3(0.45, 0.19, 0.07) * (0.8 + 0.2 * step(0.08, fract(p.z * 3.5)));
  }
  // recoins assombris, lumière d'une lampe posée à droite
  c *= 0.35 + 0.65 * smoothstep(0.0, 0.35, min(p.x - mini.x, maxi.x - p.x)) * smoothstep(0.0, 0.3, p.y - mini.y + 0.15);
  c *= 0.45 + 1.3 * exp(-1.4 * length(p - vec3(0.3, 0.1, -1.0)));
  // fauteuil en silhouette, au milieu de la pièce
  float t2 = (-0.85 - o.z) / d.z;
  if (t2 < k) {
    vec2 q = (o + d * t2).xy;
    float siege = max(pave(q, vec2(-0.42, -0.45), vec2(0.17, 0.3)), pave(q, vec2(-0.3, -0.6), vec2(0.3, 0.09)));
    siege = max(siege, 1.0 - smoothstep(0.165, 0.175, length(q - vec2(-0.42, -0.16))));
    c = mix(c, vec3(0.06, 0.022, 0.012), siege);
  }
  // rideaux déchirés, juste derrière le carreau : la lumière passe à travers les plis
  vec2 r = (o + d * ((-0.1) / d.z)).xy;
  float bas = smoothstep(0.5, -0.5, r.y);
  float gauche = -0.52 + 0.36 * smoothstep(-0.25, 0.52, r.y) + 0.035 * sin(r.y * 13.0) - 0.1 * bas * step(-0.2, r.y);
  float droite = 0.52 - 0.33 * smoothstep(-0.15, 0.52, r.y) + 0.028 * sin(r.y * 17.0 + 2.0);
  float dent = 0.04 * abs(fract(r.x * 9.0) - 0.5) + 0.03 * sin(r.x * 23.0);
  float tissu = max((1.0 - smoothstep(-0.006, 0.006, r.x - gauche)) * step(-0.44 + dent * 3.0, r.y),
                    smoothstep(-0.006, 0.006, r.x - droite) * step(-0.2 + dent * 4.0, r.y));
  float pli = 0.5 + 0.5 * sin(r.x * 46.0 + sin(r.y * 4.0) * 1.5);
  c = mix(c, vec3(0.30, 0.055, 0.025) * (0.45 + 0.9 * pli * pli), tissu);
  return c;
}
`;

// Sol plat autour de la cabane, légèrement vallonné au loin.
function hauteurSol(x, z) {
  const loin = Math.min(1, Math.max(0, (Math.hypot(x, z) - 8) / 8));
  return loin * loin * (Math.sin(x * 0.23 + 1.3) * Math.cos(z * 0.19) * 1.1 + 0.25);
}

function construire(ctx) {
  const { THREE, geo, ajouter, surface } = ctx;
  const alea = ctx.alea('cabane');
  const V = (x, y, z) => new THREE.Vector3(x, y, z);

  // Couleurs « jouet » : franches mais assorties.
  const mur = surface('mur', '#b07a4f');
  const toit = surface('toit', '#8a4560');
  const bois = surface('boiserie', '#72493a');
  const boisClair = surface('boiserie', '#8d5d44');
  const sol = surface('sol', '#46654c', { rugosite: 0.95 });
  const chemin = surface('roche', '#8a8f9c', { facettes: true, rugosite: 0.9 });
  const roche = surface('roche', '#757d92', { facettes: true, rugosite: 0.85 });
  const metal = surface('metal', '#3d3f4a', { metal: 0.6, rugosite: 0.45 });
  const arbre = surface('vegetation', '#5d4244', { rugosite: 0.9 });
  const herbe = surface('herbe', '#7d8450', { rugosite: 0.95, facettes: true });
  const lointain = surface('lointain', '#1a2440', { rugosite: 1, facettes: true });

  const bloc = (mat, l, h, p, x, y, z, { fil = 'y', rot, ombre = true } = {}) =>
    ajouter(geo.boite(l, h, p, fil), mat, { position: [x, y, z], rotation: rot, ombre });

  // ----- soubassement et murs -----
  for (const x of [-2.2, -0.75, 0.75, 2.2]) for (const z of [-1.65, 1.65, 3.15]) {
    ajouter(geo.rocher(alea), roche, { position: [x + alea.entre(-0.05, 0.05), 0.14, z], echelle: [0.27, 0.2, 0.27], rotation: [0, alea() * 6, 0] });
  }
  bloc(bois, 4.72, 0.14, 3.72, 0, 0.33, 0, { fil: 'x' });
  bloc(mur, 4.6, 2.6, 0.12, 0, 1.7, 1.74);
  bloc(mur, 4.6, 2.6, 0.12, 0, 1.7, -1.74);
  for (const x of [-2.24, 2.24]) bloc(mur, 0.12, 2.6, 3.36, x, 1.7, 0);
  for (const x of [-2.3, 2.3]) for (const z of [-1.8, 1.8]) bloc(bois, 0.17, 2.64, 0.17, x, 1.72, z);

  // pignons triangulaires
  const forme = new THREE.Shape([new THREE.Vector2(-2.3, 0), new THREE.Vector2(2.3, 0), new THREE.Vector2(0, 1.45)]);
  for (const z of [1.68, -1.8]) {
    ajouter(geo.uvMetres(new THREE.ExtrudeGeometry(forme, { depth: 0.12, bevelEnabled: false }), 'y'), mur, { position: [0, 3.0, z] });
  }
  bloc(bois, 4.6, 0.12, 0.08, 0, 3.0, 1.83, { fil: 'x' });

  // ----- toit principal : un support et des rangées de bardeaux inégaux -----
  const angle = Math.atan2(1.45, 2.3);
  const longueur = 2.75 / Math.cos(angle);
  const faitage = V(0, 4.55, 0);
  for (const s of [-1, 1]) {
    const bas = V(s * Math.cos(angle), -Math.sin(angle), 0);
    const dessus = V(s * Math.sin(angle), Math.cos(angle), 0);
    const placer = (d, e, z) => faitage.clone().addScaledVector(bas, d).addScaledVector(dessus, e).setZ(z).toArray();
    ajouter(geo.boite(longueur, 0.07, 4.2, 'x'), bois, { position: placer(longueur / 2, -0.02, 0), rotation: [0, 0, -s * angle] });
    const rangs = 8, pas = longueur / rangs;
    for (let r = 0; r < rangs; r++) {
      let z = -2.17;
      while (z < 2.15) {
        let l = alea.entre(0.28, 0.52);
        if (2.17 - z - l < 0.2) l = 2.17 - z;
        const tombe = r > 0 && r < rangs - 1 && alea() < 0.025;       // quelques bardeaux manquants
        if (!tombe) {
          ajouter(geo.boite(pas + 0.11, 0.035, l - 0.018, 'x'), toit, {
            position: placer(pas * (r + 0.5) + alea.entre(-0.025, 0.035), 0.055 + alea.entre(0, 0.012), z + l / 2),
            rotation: [0, alea.entre(-0.02, 0.02), -s * (angle - 0.07)],
          });
        }
        z += l;
      }
    }
    for (const z of [-2.14, 2.14]) ajouter(geo.boite(longueur, 0.15, 0.09, 'x'), bois, { position: placer(longueur / 2, -0.03, z), rotation: [0, 0, -s * angle] });
  }
  bloc(bois, 0.2, 0.13, 4.42, 0, 4.66, 0, { fil: 'z', rot: [0, 0, 0] });

  // ----- cheminée de pierre -----
  for (let i = 0; i < 11; i++) {
    const y = 3.2 + i * 0.19;
    bloc(roche, 0.52 + alea.entre(-0.05, 0.05), 0.18, 0.52 + alea.entre(-0.05, 0.05), 1.35, y, -0.8, { rot: [0, alea.entre(-0.08, 0.08), 0] });
  }
  bloc(roche, 0.68, 0.1, 0.68, 1.35, 5.3, -0.8);

  // ----- porche -----
  for (let x = -2.34; x < 2.3; x += 0.3) bloc(boisClair, 0.28, 0.08, 1.58 + alea.entre(-0.04, 0.05), x + 0.15, 0.37, 2.59, { fil: 'z' });
  bloc(bois, 4.74, 0.16, 0.08, 0, 0.29, 3.36, { fil: 'x' });
  for (const x of [-2.2, 2.2]) bloc(bois, 0.14, 2.06, 0.14, x, 1.42, 3.22, { rot: [0, 0, x < 0 ? 0.012 : -0.018] });
  bloc(bois, 4.62, 0.13, 0.13, 0, 2.46, 3.22, { fil: 'x' });
  const pente = Math.atan2(0.42, 1.7);
  const lp = 1.82 / Math.cos(pente);
  const surPorche = (d, e, x) => [x, 2.99 - Math.sin(pente) * d + Math.cos(pente) * e, 1.78 + Math.cos(pente) * d + Math.sin(pente) * e];
  bloc(bois, 4.8, 0.06, lp, 0, surPorche(lp / 2, -0.05, 0)[1], surPorche(lp / 2, -0.05, 0)[2], { fil: 'z', rot: [pente, 0, 0] });
  for (let r = 0; r < 5; r++) {
    let x = -2.44;
    while (x < 2.42) {
      let l = alea.entre(0.28, 0.52);
      if (2.44 - x - l < 0.2) l = 2.44 - x;
      ajouter(geo.boite(l - 0.018, 0.03, lp / 5 + 0.1, 'z'), toit, {
        position: surPorche(lp / 5 * (r + 0.5) + alea.entre(-0.02, 0.03), 0.0 + alea.entre(0, 0.01), x + l / 2),
        rotation: [pente - 0.06, 0, alea.entre(-0.015, 0.015)],
      });
      x += l;
    }
  }
  // rambardes (une barre cassée à gauche)
  const rambarde = (x1, x2) => {
    bloc(bois, x2 - x1, 0.08, 0.09, (x1 + x2) / 2, 1.14, 3.22, { fil: 'x' });
    for (let x = x1 + 0.13; x < x2 - 0.05; x += 0.26) bloc(bois, 0.06, 0.7, 0.06, x, 0.76, 3.22, { rot: [0, 0, alea.entre(-0.04, 0.04)] });
  };
  rambarde(0.15, 2.2);
  bloc(bois, 0.11, 0.8, 0.11, 0.15, 0.8, 3.22);
  bloc(bois, 0.66, 0.08, 0.09, -1.87, 0.92, 3.22, { fil: 'x', rot: [0, 0, -0.55] });
  for (const x of [-2.2, 2.2]) {
    bloc(bois, 0.09, 0.08, 1.4, x, 1.14, 2.52, { fil: 'z' });
    for (const z of [2.1, 2.4, 2.7, 2.98]) bloc(bois, 0.06, 0.7, 0.06, x, 0.76, z);
  }
  // marches
  bloc(boisClair, 1.2, 0.27, 0.34, -0.8, 0.135, 3.55, { fil: 'x' });
  bloc(boisClair, 1.3, 0.13, 0.34, -0.8, 0.065, 3.89, { fil: 'x' });

  // ----- porte -----
  for (let i = 0; i < 4; i++) bloc(boisClair, 0.22, 1.98, 0.06, -1.13 + i * 0.227, 1.4, 1.83);
  for (const y of [0.72, 2.08]) bloc(bois, 0.9, 0.12, 0.04, -0.79, y, 1.875, { fil: 'x' });
  bloc(bois, 0.11, 1.55, 0.035, -0.79, 1.4, 1.872, { rot: [0, 0, -0.55] });
  for (const x of [-1.31, -0.27]) bloc(bois, 0.11, 2.12, 0.1, x, 1.46, 1.84);
  bloc(bois, 1.2, 0.13, 0.12, -0.79, 2.55, 1.85, { fil: 'x' });
  ajouter(new THREE.SphereGeometry(0.045, 10, 8), metal, { position: [-0.45, 1.32, 1.93] });
  for (const y of [0.72, 2.08]) bloc(metal, 0.3, 0.05, 0.02, -1.08, y, 1.905);

  // ----- fenêtre : une pièce simulée derrière les carreaux -----
  const carreaux = vitreInterieur(ctx);
  bloc(carreaux, 1.04, 1.04, 0.04, 0.98, 1.64, 1.81, { ombre: false });
  for (const x of [0.43, 1.53]) bloc(bois, 0.11, 1.2, 0.11, x, 1.64, 1.845);
  for (const y of [1.08, 2.2]) bloc(bois, 1.24, 0.11, 0.13, 0.98, y, 1.855, { fil: 'x' });
  bloc(bois, 1.34, 0.07, 0.2, 0.98, 1.0, 1.88, { fil: 'x' });
  // croisillons : l'horizontal est un peu en retrait pour ne pas scintiller au croisement
  bloc(bois, 0.055, 1.04, 0.05, 0.98, 1.64, 1.848);
  bloc(bois, 1.04, 0.055, 0.036, 0.98, 1.65, 1.84, { fil: 'x' });
  // volet qui pend, accroché par le haut
  const volet = new THREE.Group();
  volet.position.set(1.6, 2.14, 1.87);
  volet.rotation.z = 0.13;
  ctx.scene.add(volet);
  for (let i = 0; i < 3; i++) ajouter(geo.boite(0.14, 1.08, 0.04), boisClair, { parent: volet, position: [0.08 + i * 0.147, -0.54, 0] });
  for (const y of [-0.18, -0.9]) ajouter(geo.boite(0.45, 0.09, 0.03, 'x'), bois, { parent: volet, position: [0.23, y, 0.035] });
  // planches clouées en travers
  bloc(boisClair, 0.95, 0.13, 0.04, 1.72, 0.72, 1.82, { fil: 'x', rot: [0, 0, 0.13] });

  // lucarne du pignon, condamnée
  const vitreNoire = ctx.materiau(new THREE.MeshStandardMaterial({ color: '#1a2a4c', roughness: 0.2 }), 'vitre');
  vitreNoire.userData.lueur = false;
  const vitreCote = ctx.materiau(new THREE.MeshStandardMaterial({ color: '#27406b', roughness: 0.2 }), 'vitre');
  vitreCote.userData.lueur = { couleur: '#ff8a2a', force: 0.8 };
  bloc(vitreNoire, 0.46, 0.42, 0.04, 0, 3.55, 1.81, { ombre: false });
  for (const x of [-0.27, 0.27]) bloc(bois, 0.08, 0.56, 0.07, x, 3.55, 1.83);
  for (const y of [3.3, 3.8]) bloc(bois, 0.62, 0.08, 0.08, 0, y, 1.835, { fil: 'x' });
  bloc(boisClair, 0.72, 0.1, 0.03, 0, 3.56, 1.885, { fil: 'x', rot: [0, 0, 0.55] });
  bloc(boisClair, 0.72, 0.1, 0.03, 0, 3.53, 1.915, { fil: 'x', rot: [0, 0, -0.42] });

  // fenêtre sombre du côté gauche
  bloc(vitreCote, 0.04, 0.8, 0.8, -2.31, 1.75, 0, { ombre: false });
  for (const z of [-0.44, 0, 0.44]) bloc(bois, 0.08, 0.92, 0.08, -2.33, 1.75, z);
  for (const y of [1.3, 2.2]) bloc(bois, 0.1, 0.09, 1.0, -2.34, y, 0, { fil: 'z' });

  // lanterne suspendue sous le porche
  const flamme = ctx.materiau(new THREE.MeshStandardMaterial({ color: '#b9a57c', roughness: 0.3 }), 'vitre');
  flamme.userData.lueur = { couleur: '#ffb04a', force: 2.6 };
  bloc(metal, 0.015, 0.2, 0.015, 0.12, 2.31, 3.0);
  ajouter(new THREE.CylinderGeometry(0.09, 0.09, 0.17, 8), flamme, { position: [0.12, 2.11, 3.0], ombre: false });
  ajouter(new THREE.ConeGeometry(0.13, 0.09, 8), metal, { position: [0.12, 2.235, 3.0], ombre: false });
  bloc(metal, 0.2, 0.025, 0.2, 0.12, 2.012, 3.0, { ombre: false });

  // ----- sol -----
  const terrain = new THREE.PlaneGeometry(90, 90, 56, 56);
  terrain.rotateX(-Math.PI / 2);
  const p = terrain.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, hauteurSol(p.getX(i), p.getZ(i)));
  terrain.computeVertexNormals();
  ajouter(geo.uvMetres(terrain, 'z'), sol, { ombre: false });

  // dalles du chemin
  for (let i = 0; i < 12; i++) {
    const z = 4.4 + i * 0.68;
    ajouter(geo.rocher(alea, 0), chemin, {
      position: [-0.8 + Math.sin(i * 0.7) * 0.35 + i * 0.09, 0.0, z],
      echelle: [alea.entre(0.32, 0.45), 0.05, alea.entre(0.22, 0.3)], rotation: [0, alea() * 6, 0], ombre: false,
    });
  }
  // rochers, à moitié enterrés
  for (const [x, z, t] of [[-3.3, 2.7, 0.55], [-3.95, 3.15, 0.27], [3.15, 3.3, 0.38], [3.5, 2.2, 0.66], [-4.6, -2.8, 0.8], [4.6, 5.6, 0.34], [-2.9, 7.3, 0.3], [5.8, -3.4, 1.0]]) {
    ajouter(geo.rocher(alea), roche, { position: [x, t * 0.22, z], echelle: [t, t * 0.68, t * 0.85], rotation: [alea.entre(-0.2, 0.2), alea() * 6, alea.entre(-0.2, 0.2)] });
  }

  // ----- mare, bordée de galets et de roseaux -----
  const eau = surface('eau', '#1f4166', { rugosite: 0.35 });
  const bord = (a) => 1 + 0.13 * Math.sin(a * 3 + 0.8) + 0.08 * Math.sin(a * 5);
  const contour = [];
  for (let i = 0; i < 40; i++) {
    const a = i / 40 * Math.PI * 2;
    contour.push(new THREE.Vector2(Math.cos(a) * MARE.rx * bord(a), Math.sin(a) * MARE.rz * bord(a)));
  }
  const nappe = new THREE.ShapeGeometry(new THREE.Shape(contour));
  nappe.rotateX(Math.PI / 2);
  nappe.scale(1, -1, 1);       // face vers le haut
  nappe.index.array.reverse();
  nappe.computeVertexNormals();
  ajouter(geo.uvMetres(nappe, 'z'), eau, { position: [MARE.x, 0.015, MARE.z], ombre: false });
  for (let i = 0; i < 34; i++) {
    const a = i / 34 * Math.PI * 2 + alea.entre(-0.06, 0.06), t = alea.entre(0.09, 0.2);
    ajouter(geo.rocher(alea, 0), roche, {
      position: [MARE.x + Math.cos(a) * (MARE.rx * bord(a) + t * 0.5), t * 0.2, MARE.z + Math.sin(a) * (MARE.rz * bord(a) + t * 0.5)],
      echelle: [t, t * 0.6, t * 0.85], rotation: [0, alea() * 6, 0],
    });
  }
  const roseau = new THREE.ConeGeometry(0.014, 0.75, 4);
  roseau.translate(0, 0.375, 0);
  const roseauUv = geo.uvMetres(roseau);
  for (const [a, n] of [[2.6, 9], [3.4, 12], [4.4, 8], [5.5, 6]]) {
    for (let i = 0; i < n; i++) {
      const r = bord(a) * alea.entre(0.86, 1.02), x = MARE.x + Math.cos(a) * MARE.rx * r + alea.entre(-0.14, 0.14), z = MARE.z + Math.sin(a) * MARE.rz * r + alea.entre(-0.14, 0.14);
      ajouter(roseauUv.clone(), herbe, { position: [x, 0, z], rotation: [alea.entre(-0.2, 0.2), 0, alea.entre(-0.2, 0.2)], echelle: [1, alea.entre(0.5, 1.2), 1], ombre: false });
    }
  }

  // ----- tonneau de fer et seau -----
  const fer = surface('metal', '#93a7c0', { metal: 0.3, rugosite: 0.45 });
  const tour = (profil, cotes) => new THREE.LatheGeometry(profil.map(([r, y]) => new THREE.Vector2(r, y)), cotes);
  const tonneau = [2.95, 0, 4.35];
  ajouter(tour([[0, 0], [0.33, 0], [0.33, 0.9], [0.3, 0.9], [0.3, 0.86], [0, 0.86]], 28).toNonIndexed(), fer, { position: tonneau });
  for (const y of [0.04, 0.3, 0.6, 0.87]) {
    ajouter(new THREE.TorusGeometry(0.335, 0.022, 8, 28), metal, { position: [tonneau[0], y, tonneau[2]], rotation: [Math.PI / 2, 0, 0] });
  }
  const seau = [1.85, 0, 4.2];
  ajouter(tour([[0, 0.02], [0.17, 0.02], [0.23, 0.38], [0.205, 0.38], [0.16, 0.06], [0, 0.06]], 24), fer, { position: seau });
  ajouter(new THREE.TorusGeometry(0.226, 0.014, 8, 24), metal, { position: [seau[0], 0.38, seau[2]], rotation: [Math.PI / 2, 0, 0] });
  ajouter(new THREE.TorusGeometry(0.22, 0.01, 6, 20, Math.PI), metal, { position: [seau[0], 0.38, seau[2]], rotation: [-0.5, 0.4, 0] });

  // ----- arbres morts -----
  function pousse(depart, direction, long, rayon, niveau) {
    const milieu = depart.clone().addScaledVector(direction, long * 0.5).add(V(alea.entre(-0.1, 0.1) * long, alea.entre(-0.05, 0.08) * long, alea.entre(-0.1, 0.1) * long));
    const bout = depart.clone().addScaledVector(direction, long);
    ajouter(geo.branche(depart, milieu, rayon, rayon * 0.8), arbre);
    const fin = niveau === 0 ? 0.008 : rayon * 0.55;
    ajouter(geo.branche(milieu, bout, rayon * 0.8, fin), arbre);
    if (niveau === 0) return;
    for (let i = 0; i < 3; i++) {
      const base = i === 0 ? bout : milieu.clone().lerp(bout, alea.entre(0, 0.7));
      const a = alea() * Math.PI * 2;
      const d = direction.clone().multiplyScalar(i === 0 ? 1 : 0.45).add(V(Math.cos(a) * 0.8, alea.entre(0.15, 0.7), Math.sin(a) * 0.8)).normalize();
      pousse(base, d, long * alea.entre(0.55, 0.72), i === 0 ? fin : fin * 0.75, niveau - 1);
    }
  }
  for (const [x, z, h, r] of [[-4.1, 0.4, 1.9, 0.24], [4.2, -0.9, 2.3, 0.28], [-6.8, -6, 2.4, 0.26], [6.6, -7.5, 2.6, 0.3], [-9, 3, 2.0, 0.22], [8.5, 1.5, 1.8, 0.2], [2.2, -9, 2.2, 0.22]]) {
    const y = hauteurSol(x, z);
    pousse(V(x, y - 0.1, z), V(alea.entre(-0.12, 0.12), 1, alea.entre(-0.1, 0.1)).normalize(), h, r, 3);
    for (let i = 0; i < 4; i++) {
      const a = i * 1.57 + alea();
      ajouter(geo.branche(V(x, y + 0.3, z), V(x + Math.cos(a) * r * 2.6, y - 0.05, z + Math.sin(a) * r * 2.6), r * 0.55, 0.02), arbre);
    }
  }

  // ----- clôture cassée -----
  for (const cote of [-1, 1]) {
    for (let i = 0; i < 7; i++) {
      const x = cote * (2.6 + i * 0.62), z = 5.6 - i * 0.12;
      const penche = alea.entre(-0.14, 0.14);
      if (alea() < 0.15) continue;
      bloc(bois, 0.11, alea.entre(0.65, 0.95), 0.08, x, 0.38, z, { rot: [alea.entre(-0.1, 0.1), 0, penche] });
      if (i < 6 && alea() < 0.7) bloc(bois, 0.66, 0.07, 0.04, x + cote * 0.31, 0.52, z - 0.06, { fil: 'x', rot: [0, 0, alea.entre(-0.18, 0.18)] });
    }
  }

  // ----- touffes d'herbe sèche -----
  const brin = new THREE.ConeGeometry(0.018, 0.34, 3);
  brin.translate(0, 0.17, 0);
  const brinUv = geo.uvMetres(brin);
  for (let i = 0; i < 260; i++) {
    const x = alea.entre(-11, 11), z = alea.entre(-7, 12);
    const surCabane = Math.abs(x) < 2.8 && z > -2.2 && z < 4.3;
    const surChemin = Math.abs(x + 0.5) < 1.2 && z > 3;
    const dansLaMare = ((x - MARE.x) / (MARE.rx + 0.3)) ** 2 + ((z - MARE.z) / (MARE.rz + 0.3)) ** 2 < 1;
    if (surCabane || surChemin || dansLaMare) continue;
    for (let b = 0; b < 6; b++) {
      const e = alea.entre(0.5, 1.2);
      ajouter(brinUv.clone(), herbe, {
        position: [x + alea.entre(-0.12, 0.12), hauteurSol(x, z) - 0.02, z + alea.entre(-0.12, 0.12)],
        rotation: [alea.entre(-0.45, 0.45), 0, alea.entre(-0.45, 0.45)], echelle: [1, e, 1], ombre: false,
      });
    }
  }

  // ----- forêt lointaine -----
  for (let i = 0; i < 150; i++) {
    const a = alea() * Math.PI * 2, r = alea.entre(24, 42);
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (z > 10) continue;
    const h = alea.entre(2.2, 5.5), y = hauteurSol(x, z);
    ajouter(new THREE.ConeGeometry(h * 0.2, h, 6), lointain, { position: [x, y + h * 0.5 - 0.2, z], ombre: false });
    ajouter(new THREE.ConeGeometry(h * 0.27, h * 0.6, 6), lointain, { position: [x, y + h * 0.3 - 0.2, z], ombre: false });
  }

  // ----- ciel et lumières -----
  ctx.ciel({ haut: '#0b1233', horizon: '#364a86', lune: { position: [-17, 15, -55], rayon: 2.6 } });

  ctx.scene.add(new THREE.HemisphereLight('#94abe6', '#5c4440', 2.3));
  const clairDeLune = new THREE.DirectionalLight('#b9ccff', 3.0);   // seule lumière avec ombres
  // Lumière haute : le mur sous le porche est entièrement à l'ombre, sans limite au milieu.
  clairDeLune.position.set(6, 14, 8.5);
  Object.assign(clairDeLune.shadow.camera, { left: -11, right: 11, top: 11, bottom: -11, near: 1, far: 45 });
  ctx.scene.add(clairDeLune);
  const contreJour = new THREE.DirectionalLight('#7ea2ff', 1.6);
  contreJour.position.set(-8, 7, -10);
  ctx.scene.add(contreJour);

  return { lumiereOmbre: clairDeLune };
}

export default {
  id: 'cabane',
  nom: 'Cabane abandonnée',
  cameras: CAMERAS,
  // matières (app/matieres/) compatibles : à la fin ; « cibles » choisit les surfaces quand le décor s'y prête
  effets: ['terrain', 'bois', 'peinture', 'pierre', 'mousse', 'metal', 'eau', 'lueur', 'ombres', 'ciel', 'brouillard', 'brique', 'paves', 'neige', 'sable', 'glace'],
  lueurs: LUEURS,
  // effet « terrain » : terre battue sur le chemin et devant le porche, pas de brins dans la maison ni dans la mare
  sol: {
    usures: [[-0.8, 4.4, 1.0], [-0.4, 5.9, 0.9], [-0.1, 7.4, 0.9], [0.1, 9.0, 0.9], [0.4, 10.8, 1.0], [2.6, 4.5, 1.1], [MARE.x, MARE.z, 2.0]],
    sansBrins: [[0, 0.9, 2.6, 3.0], [MARE.x, MARE.z, MARE.rx + 0.25, MARE.rz + 0.25], [-0.6, 6.5, 0.7, 2.8]],
    rayonBrins: 13,
  },
  projet: PROJET,
  // montrés dans la bibliothèque, à leur place dans le décor : [cible], recul en mètres, angle autour de l'objet
  objets: [
    { nom: 'Cabane en bois', centre: [0, 2.3, 0.5], recul: 14, angle: 0.4 },
    { nom: 'Porte', centre: [-0.79, 1.4, 1.85], recul: 5, angle: -0.15 },
    { nom: 'Fenêtre éclairée', centre: [1.15, 1.6, 1.85], recul: 4, angle: 0.25 },
    { nom: 'Lanterne', centre: [0.12, 2.12, 3], recul: 1.7, angle: 0.3 },
    { nom: 'Cheminée de pierre', centre: [1.35, 4.5, -0.8], recul: 5, angle: 0.6 },
    { nom: 'Tonneau de fer', centre: [2.95, 0.45, 4.35], recul: 2.8, angle: -0.45 },
    { nom: 'Seau', centre: [1.85, 0.22, 4.2], recul: 1.6, angle: 0.3 },
    { nom: 'Mare et roseaux', centre: [2.55, 0.2, 8.9], recul: 7.5, angle: 0.3, haut: 0.4 },
    { nom: 'Arbre mort', centre: [4.2, 2.3, -0.9], recul: 10, angle: 0.7 },
    { nom: 'Clôture cassée', centre: [4.3, 0.4, 5.3], recul: 4.6, angle: 0.2 },
    { nom: 'Rocher', centre: [3.5, 0.3, 2.2], recul: 3, angle: 0.9 },
  ],
  construire,
};
