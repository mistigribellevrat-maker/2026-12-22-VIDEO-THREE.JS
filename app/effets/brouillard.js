// Brouillard : brume de hauteur sur tous les matériaux + quelques nappes qui dérivent.
const NAPPES_PAR_DEFAUT = [
  { position: [0, 0.55, 6.5], largeur: 24, hauteur: 1.4 },
  { position: [-1, 0.6, -4.5], largeur: 30, hauteur: 2 },
  { position: [2, 0.8, -10], largeur: 44, hauteur: 2.8 },
];

export default {
  id: 'brouillard',
  nom: 'Brouillard',
  motCle: 'Volumetric fog',
  explication: "Plus un objet est loin ou bas, plus le code le noie dans une brume qui bouge.",
  parametres: [
    { id: 'densite', nom: 'Densité', min: 0, max: 1, pas: 0.05, defaut: 0.65 },
    { id: 'hauteur', nom: 'Hauteur (m)', min: 0.3, max: 3, pas: 0.1, defaut: 1 },
    { id: 'vitesse', nom: 'Vitesse', min: 0, max: 1, pas: 0.05, defaut: 0.4 },
  ],
  roles: [],            // agit sur toute la scène
  niveau: 100,
  balayage: false,

  installer(ctx) {
    const { THREE } = ctx;
    // de jour, une brume claire ; de nuit, la brume bleutée
    const teinte = ctx.atmosphere.uBrumeCouleur.value, avant = teinte.clone();
    if (ctx.ciel && !ctx.ciel.nuit) teinte.copy(ctx.ciel.horizon).lerp(new THREE.Color('#ffffff'), 0.35);
    const nappes = (ctx.theme.nappesBrume ?? NAPPES_PAR_DEFAUT).map((n, i) => {
      const materiau = new THREE.ShaderMaterial({
        transparent: true, depthWrite: false,
        uniforms: {
          uBruit: { value: ctx.bruit },
          uCouleur: ctx.atmosphere.uBrumeCouleur,
          uOpacite: { value: 0 },
          uDerive: ctx.atmosphere.uBrumeDerive,
          uDecalage: { value: i * 0.317 },
          uEtire: { value: n.largeur / 14 },
        },
        vertexShader: `varying vec2 vUv;
          void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
        fragmentShader: `uniform sampler2D uBruit; uniform vec3 uCouleur;
          uniform float uOpacite; uniform float uDerive; uniform float uDecalage; uniform float uEtire;
          varying vec2 vUv;
          void main() {
            vec2 p = vec2(vUv.x * uEtire, vUv.y * 0.45);
            float a = texture2D(uBruit, p + vec2(uDerive * 2.2 + uDecalage, uDecalage)).r;
            float b = texture2D(uBruit, p * 2.1 - vec2(uDerive * 1.4, uDecalage)).r;
            float forme = smoothstep(0.34, 0.72, a * 0.65 + b * 0.35);
            float bords = smoothstep(0.0, 0.3, vUv.y) * smoothstep(1.0, 0.35, vUv.y)
                        * smoothstep(0.0, 0.2, vUv.x) * smoothstep(1.0, 0.8, vUv.x);
            gl_FragColor = vec4(uCouleur, forme * bords * uOpacite);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }`,
      });
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(n.largeur, n.hauteur), materiau);
      mesh.position.fromArray(n.position);
      mesh.userData = { role: 'brume', dynamique: true };
      mesh.visible = false;
      ctx.scene.add(mesh);
      return mesh;
    });
    // en plein jour, la même densité mangerait tout le décor
    const force = ctx.ciel && !ctx.ciel.nuit ? 0.22 : 1;
    return { atmosphere: ctx.atmosphere, scene: ctx.scene, nappes, avant, force };
  },
  mettreAJour(etat, { dosage, parametres, t }) {
    const { atmosphere } = etat;
    atmosphere.uBrume.value = dosage * parametres.densite * 0.1 * etat.force;
    atmosphere.uBrumeHauteur.value = parametres.hauteur;
    atmosphere.uBrumeDerive.value = t * parametres.vitesse * 0.03;
    for (const n of etat.nappes) {
      n.visible = dosage > 0 && parametres.densite > 0;
      n.material.uniforms.uOpacite.value = dosage * parametres.densite * 0.75 * (etat.force < 1 ? 0.6 : 1);
    }
  },
  liberer(etat) {
    for (const n of etat.nappes) { etat.scene.remove(n); n.geometry.dispose(); n.material.dispose(); }
    etat.atmosphere.uBrume.value = 0;
    etat.atmosphere.uBrumeCouleur.value.copy(etat.avant);
  },
};
