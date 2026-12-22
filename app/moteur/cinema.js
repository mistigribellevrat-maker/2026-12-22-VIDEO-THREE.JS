import * as THREE from '../lib/three/three.module.js';

// Qualité « cinéma » : chaque image est la moyenne de plusieurs prises, comme la pose d'une vraie caméra.
// D'une prise à l'autre changent un peu l'instant (flou de mouvement), le point de vue dans l'objectif
// (flou d'arrière-plan), la place de l'astre (pénombre) et le pixel visé (bords lisses).
// S'y ajoutent les ombres de contact, la lumière renvoyée d'un objet sur l'autre et le halo des lampes. Aucun hasard : tout dépend du numéro de la prise.
const POSE = 0.35 / 30;         // obturateur ouvert pendant un tiers d'image : les visages restent lisibles
const FLOU_LOIN = 0.0065;        // tache de flou à l'infini, en part de la hauteur de l'image
const OUVERTURE_MAX = 0.05;     // diamètre de l'objectif en mètres : les plans larges restent nets
const ASTRE = 0.011;            // demi-largeur de l'astre, en radians
const CONTACT = 0.85, RAYON_CONTACT = 0.45;   // force et portée (m) des ombres de contact
const REBOND = 1.6, RAYON_REBOND = 2.2;       // force et portée (m) de la lumière renvoyée par les objets voisins
const HALO = 1.1, VIGNETTE = 0.1;

const inverse = (i, base) => { let f = 1, r = 0; for (i += 1; i > 0; i = Math.floor(i / base)) { f /= base; r += f * (i % base); } return r; };

const SOMMETS = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';

// Une prise : décodée en lumière, éclairée et assombrie par son voisinage, puis ajoutée aux autres.
const PRISE = /* glsl */`
uniform sampler2D tImage, tFond; uniform vec2 uTaille; uniform mat4 uProj, uProjInv;
uniform float uPart, uContact, uRayon, uRebond, uForceRebond, uNumero;
#define PAS 12
varying vec2 vUv;
vec3 lieu(vec2 u) {
  vec4 p = uProjInv * vec4(vec3(u, texture2D(tFond, u).r) * 2.0 - 1.0, 1.0);
  return p.xyz / p.w;
}
vec3 decoder(vec3 c) { c = max(c, 0.0); return mix(c / 12.92, pow((c + 0.055) / 1.055, vec3(2.4)), step(0.04045, c)); }
// Autour du point : ce qui bouche la lumière du ciel (a) et la lumière renvoyée par les voisins (rgb).
vec4 voisinage(vec3 p) {
  vec2 e = 1.0 / uTaille;
  vec3 d = lieu(vUv + vec2(e.x, 0.0)) - p, g = p - lieu(vUv - vec2(e.x, 0.0));
  vec3 h = lieu(vUv + vec2(0.0, e.y)) - p, b = p - lieu(vUv - vec2(0.0, e.y));
  vec3 n = normalize(cross(abs(d.z) < abs(g.z) ? d : g, abs(h.z) < abs(b.z) ? h : b));
  float parMetre = uProj[1][1] * 0.5 / -p.z;
  float grain = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
  vec4 s = vec4(0.0);
  for (int i = 0; i < PAS; i++) {
    // la moitié des essais tout près (creux fins), l'autre plus loin (rebonds)
    float portee = i % 2 == 0 ? uRayon : uRebond;
    float k = fract(grain + (uNumero * float(PAS) + float(i)) * 0.754878), a = 6.2832 * fract(grain * 7.0 + (uNumero * float(PAS) + float(i)) * 0.569840);
    vec2 u = vUv + vec2(cos(a) * uTaille.y / uTaille.x, sin(a)) * min(portee * parMetre, 0.35) * k;
    if (u.x < 0.0 || u.x > 1.0 || u.y < 0.0 || u.y > 1.0) continue;
    float fond = texture2D(tFond, u).r;
    if (fond > 0.99999) continue;
    vec3 v = lieu(u) - p;
    float l = length(v), cosinus = max(dot(v, n) - 0.003 * -p.z, 0.0) / (l + 0.01), poids = clamp(1.0 - l / portee, 0.0, 1.0);
    s.a += cosinus * poids * (i % 2 == 0 ? 1.4 : 0.6);
    if (i % 2 == 1) { vec4 c = texture2D(tImage, u); s.rgb += decoder(c.rgb) * (1.0 + 2.0 * clamp(c.a - 1.0, 0.0, 4.0)) * cosinus * poids; }
  }
  return s / float(PAS);
}
void main() {
  vec4 c = texture2D(tImage, vUv);
  vec3 l = decoder(c.rgb);
  float chaud = clamp(c.a - 1.0, 0.0, 4.0);
  if (uContact > 0.0 && texture2D(tFond, vUv).r < 0.99999) {
    vec3 p = lieu(vUv);
    float force = uContact * (1.0 - smoothstep(20.0, 50.0, -p.z)) * (1.0 - min(chaud * 2.0, 1.0));
    if (force > 0.0) {
      vec4 s = voisinage(p);
      vec3 matiere = l / (max(l.r, max(l.g, l.b)) + 0.12);
      l = l * mix(1.0, clamp(1.0 - s.a * 2.4, 0.0, 1.0), force) + s.rgb * matiere * uForceRebond * force;
    }
  }
  gl_FragColor = vec4(l, chaud) * uPart;
}`;

// Halo : la part « chaude » de l'image, réduite d'étage en étage puis remontée.
const EXTRAIRE = 'uniform sampler2D tImage; varying vec2 vUv; void main() { vec4 c = texture2D(tImage, vUv); float m = dot(c.rgb, vec3(0.333)); gl_FragColor = vec4(max(mix(vec3(m), c.rgb, 1.35), 0.0) * min(c.a, 1.5), 1.0); }';
const REDUIRE = `uniform sampler2D tImage; uniform vec2 uPas; varying vec2 vUv;
void main() {
  vec4 s = texture2D(tImage, vUv) * 4.0;
  s += texture2D(tImage, vUv + uPas) + texture2D(tImage, vUv - uPas) + texture2D(tImage, vUv + vec2(uPas.x, -uPas.y)) + texture2D(tImage, vUv - vec2(uPas.x, -uPas.y));
  gl_FragColor = s / 8.0;
}`;
const REMONTER = `uniform sampler2D tImage; uniform vec2 uPas; varying vec2 vUv;
void main() {
  vec4 s = vec4(0.0);
  for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) s += texture2D(tImage, vUv + vec2(x, y) * uPas) * float((2 - abs(x)) * (2 - abs(y)));
  gl_FragColor = s / 16.0;
}`;
const FINIR = /* glsl */`
uniform sampler2D tImage, tHalo; uniform float uHalo, uVignette; varying vec2 vUv;
void main() {
  vec3 c = clamp(texture2D(tImage, vUv).rgb, 0.0, 1.0), h = min(texture2D(tHalo, vUv).rgb * uHalo, 1.0);
  c = 1.0 - (1.0 - c) * (1.0 - h);
  vec2 q = vUv - 0.5;
  c *= 1.0 - uVignette * smoothstep(0.12, 0.5, dot(q, q));
  c = mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
  // trame fixe d'un demi-niveau : pas de bandes dans les ciels
  c += (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5) / 255.0;
  gl_FragColor = vec4(c, 1.0);
}`;

export function creerCinema(renderer, q) {
  const { largeur, hauteur, prises } = q;
  const additionFine = !!renderer.extensions.get('EXT_float_blend');
  const cible = (l, h, options) => new THREE.WebGLRenderTarget(l, h, { type: THREE.HalfFloatType, depthBuffer: false, ...options });
  const scene = cible(largeur, hauteur, { depthBuffer: true, colorSpace: THREE.SRGBColorSpace, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
  scene.depthTexture = new THREE.DepthTexture(largeur, hauteur, THREE.FloatType);
  // Three.js applique alors aux matériaux le même rendu des couleurs que sur l'écran : l'image garde son aspect.
  scene.isXRRenderTarget = true;
  const somme = cible(largeur, hauteur, { type: additionFine ? THREE.FloatType : THREE.HalfFloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
  const etages = [];
  for (let i = 1; i <= 7; i++) etages.push(cible(Math.max(2, largeur >> i), Math.max(2, hauteur >> i)));

  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
  quad.frustumCulled = false;
  const plat = new THREE.Scene().add(quad), oeil = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const passe = (fragmentShader, uniforms, addition = false) => new THREE.ShaderMaterial({
    vertexShader: SOMMETS, fragmentShader, uniforms, depthTest: false, depthWrite: false, toneMapped: false,
    ...(addition ? { blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor } : { blending: THREE.NoBlending }),
  });
  const u = (value) => ({ value });
  const prise = passe(PRISE, { tImage: u(scene.texture), tFond: u(scene.depthTexture), uTaille: u(new THREE.Vector2(largeur, hauteur)), uProj: u(new THREE.Matrix4()), uProjInv: u(new THREE.Matrix4()), uPart: u(1 / prises), uContact: u(0), uRayon: u(RAYON_CONTACT), uRebond: u(RAYON_REBOND), uForceRebond: u(REBOND), uNumero: u(0) }, true);
  const extraire = passe(EXTRAIRE, { tImage: u(somme.texture) });
  const reduire = passe(REDUIRE, { tImage: u(null), uPas: u(new THREE.Vector2()) });
  const remonter = passe(REMONTER, { tImage: u(null), uPas: u(new THREE.Vector2()) }, true);
  const finir = passe(FINIR, { tImage: u(somme.texture), tHalo: u(etages[0].texture), uHalo: u(HALO / etages.length), uVignette: u(VIGNETTE) });
  const passer = (materiau, vers) => { quad.material = materiau; renderer.setRenderTarget(vers); renderer.render(plat, oeil); };

  const droite = new THREE.Vector3(), haut = new THREE.Vector3(), devant = new THREE.Vector3(), place = new THREE.Vector3(), v = new THREE.Vector3(), w = new THREE.Vector3();

  return {
    cible: scene,
    // poser(t) règle toute la scène à l'instant t et renvoie le point visé ; de et a bornent le plan en cours.
    dessiner({ t, de, a, scene: decor, camera, lumiere, contact, poser }) {
      const opacite = renderer.getClearAlpha();
      renderer.setClearAlpha(0);   // l'opacité additionne ici la chaleur : elle part de zéro
      renderer.setRenderTarget(somme);
      renderer.clear();
      renderer.setClearAlpha(opacite);
      for (let i = 0; i < prises; i++) {
        // jamais à cheval sur deux plans : une coupe reste franche
        const foyer = poser(Math.min(a - 1e-4, Math.max(de, t + (inverse(i, 2) - 0.5) * POSE)));
        camera.updateMatrixWorld();
        camera.matrixWorld.extractBasis(droite, haut, devant);
        const distance = Math.max(0.3, -v.copy(foyer).sub(camera.position).dot(devant));
        const P = camera.projectionMatrix.elements;
        const ouverture = Math.min(OUVERTURE_MAX, FLOU_LOIN * 2 * distance / P[5]);
        const rayon = 0.5 * ouverture * Math.sqrt((i + 0.5) / prises), angle = i * 2.399963;
        const x = rayon * Math.cos(angle), y = rayon * Math.sin(angle);
        camera.position.addScaledVector(droite, x).addScaledVector(haut, y);
        P[8] += -P[0] * x / distance + (inverse(i, 3) - 0.5) * 2 / largeur;
        P[9] += -P[5] * y / distance + (inverse(i, 5) - 0.5) * 2 / hauteur;
        camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();

        const ombre = lumiere && lumiere.shadow.intensity > 0;
        if (ombre) {
          place.copy(lumiere.position);
          v.copy(place).sub(lumiere.target.position);
          const l = v.length() * ASTRE, r = l * Math.sqrt(inverse(i, 7)), b = 6.2832 * inverse(i, 3);
          v.normalize();
          w.set(0, 1, 0).cross(v).normalize();
          lumiere.position.addScaledVector(w, r * Math.cos(b)).addScaledVector(v.cross(w), r * Math.sin(b));
          renderer.shadowMap.needsUpdate = true;
        }
        renderer.setRenderTarget(scene);
        renderer.clear();
        renderer.render(decor, camera);
        if (ombre) lumiere.position.copy(place);

        const e = prise.uniforms;
        e.uProj.value.copy(camera.projectionMatrix);
        e.uProjInv.value.copy(camera.projectionMatrixInverse);
        e.uContact.value = CONTACT * contact();
        e.uNumero.value = i;
        passer(prise, somme);
      }
      passer(extraire, etages[0]);
      for (let i = 1; i < etages.length; i++) {
        reduire.uniforms.tImage.value = etages[i - 1].texture;
        reduire.uniforms.uPas.value.set(1 / etages[i - 1].width, 1 / etages[i - 1].height);
        passer(reduire, etages[i]);
      }
      for (let i = etages.length - 1; i > 0; i--) {
        remonter.uniforms.tImage.value = etages[i].texture;
        remonter.uniforms.uPas.value.set(1 / etages[i].width, 1 / etages[i].height);
        passer(remonter, etages[i - 1]);
      }
      passer(finir, null);
    },
    liberer() {
      scene.depthTexture.dispose();
      for (const c of [scene, somme, ...etages]) c.dispose();
      for (const m of [prise, extraire, reduire, remonter, finir]) m.dispose();
      quad.geometry.dispose();
    },
  };
}
