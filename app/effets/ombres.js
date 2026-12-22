// Ombres douces : l'ombre de l'astre avec une pénombre réglable, plus l'assombrissement des recoins.
const COTE = 512;   // carte des hauteurs, en pixels

// Vue de dessus : hauteur du point le plus haut de chaque endroit, puis floutée.
function carteHauteurs({ THREE, renderer, scene }, cadre) {
  const options = { depthBuffer: true, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter };
  const cibles = [0, 1].map(() => new THREE.WebGLRenderTarget(COTE, COTE, options));
  const demi = cadre.z / 2;
  const camera = new THREE.OrthographicCamera(-demi, demi, demi, -demi, 0.1, 60);
  camera.position.set(cadre.x, 40, cadre.y);
  camera.up.set(0, 0, -1);
  camera.lookAt(cadre.x, 0, cadre.y);

  const hauteur = new THREE.ShaderMaterial({
    vertexShader: 'varying float vY; void main() { vec4 m = modelMatrix * vec4(position, 1.0); vY = m.y; gl_Position = projectionMatrix * viewMatrix * m; }',
    fragmentShader: 'varying float vY; void main() { gl_FragColor = vec4(vec3(clamp(vY / 8.0, 0.0, 1.0)), 1.0); }',
    side: THREE.DoubleSide,
  });
  const caches = [];
  scene.traverse((o) => { if ((o.isMesh && !o.castShadow || o.isSprite) && o.visible) { o.visible = false; caches.push(o); } });
  const couleur = renderer.getClearColor(new THREE.Color()), alpha = renderer.getClearAlpha();
  const ancienne = renderer.getRenderTarget();
  renderer.setClearColor(0x000000, 1);
  scene.overrideMaterial = hauteur;
  renderer.setRenderTarget(cibles[0]);
  renderer.clear();
  renderer.render(scene, camera);
  scene.overrideMaterial = null;
  caches.forEach((o) => { o.visible = true; });

  const flou = new THREE.ShaderMaterial({
    depthTest: false,
    uniforms: { uCarte: { value: null }, uPas: { value: new THREE.Vector2() } },
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: `uniform sampler2D uCarte; uniform vec2 uPas; varying vec2 vUv;
      void main() {
        float s = 0.0, total = 0.0;
        for (int i = -8; i <= 8; i++) { float p = exp(-float(i * i) / 24.0); s += texture2D(uCarte, vUv + uPas * float(i)).r * p; total += p; }
        gl_FragColor = vec4(vec3(s / total), 1.0);
      }`,
  });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), flou);
  const plat = new THREE.Scene().add(quad);
  const vueQuad = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const pas = 0.085 / cadre.z;   // environ 8 cm entre deux prises
  for (const [de, vers, x, y] of [[0, 1, pas, 0], [1, 0, 0, pas]]) {
    flou.uniforms.uCarte.value = cibles[de].texture;
    flou.uniforms.uPas.value.set(x, y);
    renderer.setRenderTarget(cibles[vers]);
    renderer.render(plat, vueQuad);
  }
  renderer.setRenderTarget(ancienne);
  renderer.setClearColor(couleur, alpha);
  hauteur.dispose(); flou.dispose(); quad.geometry.dispose();
  cibles[1].dispose();
  return cibles[0];
}

// Changer la finesse de la carte d'ombre oblige à la recréer.
function redimensionner(lumiere, taille) {
  if (!lumiere || lumiere.shadow.mapSize.x === taille) return;
  lumiere.shadow.mapSize.setScalar(taille);
  lumiere.shadow.map?.dispose();
  lumiere.shadow.map = null;
}

export default {
  id: 'ombres',
  nom: 'Ombres douces',
  motCle: 'Soft shadows',
  explication: 'Le code calcule ce qui cache la lumière : des ombres au bord flou et des recoins plus sombres.',
  parametres: [
    { id: 'noirceur', nom: 'Noirceur', min: 0.3, max: 0.9, pas: 0.05, defaut: 0.75 },
    { id: 'douceur', nom: 'Douceur du bord', min: 0, max: 1, pas: 0.05, defaut: 0.5 },
    { id: 'recoins', nom: 'Ombre dans les recoins', min: 0, max: 1, pas: 0.05, defaut: 0.7 },
  ],
  roles: [],            // agit sur toute la scène
  niveau: 60,
  balayage: false,

  installer(ctx) {
    const lumiere = ctx.lumiereOmbre;
    const cadre = new ctx.THREE.Vector3(...(ctx.theme.cadreOmbres ?? [0, 0, 24]));
    const carte = carteHauteurs(ctx, cadre);
    const avant = lumiere && { taille: lumiere.shadow.mapSize.x, rayon: lumiere.shadow.radius, decalage: lumiere.shadow.normalBias };
    // Une carte moins fine pour les bords flous : le flou y est net de tout grain.
    redimensionner(lumiere, Math.min(ctx.qualite.ombre, 1536));
    if (lumiere) lumiere.shadow.normalBias = 0.035;
    ctx.majOmbres();
    return { lumiere, avant, carte, cadre, atmosphere: ctx.atmosphere, bruit: ctx.bruit, majOmbres: ctx.majOmbres };
  },
  mettreAJour(etat, { dosage, parametres }) {
    const { atmosphere, lumiere } = etat;
    atmosphere.uOccCarte.value = etat.carte.texture;
    atmosphere.uOccCadre.value.copy(etat.cadre);
    atmosphere.uOcc.value = dosage * parametres.recoins;
    if (!lumiere) return;
    const camera = lumiere.shadow.camera;
    const metresParPoint = (camera.right - camera.left) / lumiere.shadow.mapSize.x;
    lumiere.shadow.intensity = dosage * parametres.noirceur;
    lumiere.shadow.radius = Math.max(1, (0.015 + 0.16 * parametres.douceur) / metresParPoint);
  },
  liberer(etat) {
    const { lumiere, avant, atmosphere } = etat;
    atmosphere.uOcc.value = 0;
    atmosphere.uOccCarte.value = etat.bruit;
    etat.carte.dispose();
    if (!lumiere) return;
    redimensionner(lumiere, avant.taille);
    lumiere.shadow.radius = avant.rayon;
    lumiere.shadow.normalBias = avant.decalage;
    etat.majOmbres();
  },
};
