// Lueur : les vitres et les lampes s'allument, éclairent autour d'elles et s'entourent d'un halo.
// Les vitres sont les matériaux du rôle « vitre » (userData.lueur = { couleur, force }, ou false) ;
// les lampes sont décrites par theme.lueurs.
const SOMMET = /* glsl */`
uniform float uTaille;
uniform float uAvance;
varying vec2 vUv;
void main() {
  vUv = uv;
  vec4 centre = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0);
  centre.xy += position.xy * uTaille;
  gl_Position = projectionMatrix * centre;
  // profondeur avancée vers la caméra : le halo n'est pas tranché par le mur qui porte la lampe
  vec4 devant = projectionMatrix * vec4(centre.xy, centre.z + uAvance, 1.0);
  gl_Position.z = devant.z / devant.w * gl_Position.w;
}
`;
const FRAGMENT = /* glsl */`
uniform vec3 uCouleur;
uniform float uForce;
varying vec2 vUv;
void main() {
  float r = length(vUv - 0.5) * 2.0;
  float a = (exp(-r * r * 14.0) * 0.55 + exp(-r * r * 3.0) * 0.45) * smoothstep(1.0, 0.6, r);
  gl_FragColor = vec4(uCouleur, a * uForce);
  #include <colorspace_fragment>
}
`;

// Halo d'un tube néon : un rectangle autour du segment, lumière selon la distance au tube.
function halosNeons(THREE, neons) {
  const positions = [], locaux = [], couleurs = [];
  const R = 0.42;
  for (const n of neons) {
    const a = new THREE.Vector3(...n.a), b = new THREE.Vector3(...n.b);
    const axe = b.clone().sub(a), long = axe.length();
    axe.normalize();
    const cote = new THREE.Vector3(-axe.y, axe.x, 0).normalize();   // les tubes sont posés face à +z
    const c = new THREE.Color(n.couleur);
    for (const [u, v] of [[-R, -R], [long + R, -R], [long + R, R], [-R, -R], [long + R, R], [-R, R]]) {
      const p = a.clone().addScaledVector(axe, u).addScaledVector(cote, v);
      positions.push(p.x, p.y, p.z + 0.08);
      locaux.push(u, v, long);
      couleurs.push(c.r, c.g, c.b);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute('local', new THREE.Float32BufferAttribute(locaux, 3));
  g.setAttribute('teinte', new THREE.Float32BufferAttribute(couleurs, 3));
  const m = new THREE.ShaderMaterial({
    // « le plus clair des deux » : deux tubes qui se suivent ne font pas de point brillant à leur jonction
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendEquation: THREE.MaxEquation,
    uniforms: { uForce: { value: 0 } },
    vertexShader: `attribute vec3 local; attribute vec3 teinte; varying vec3 vLocal; varying vec3 vTeinte;
      void main() { vLocal = local; vTeinte = teinte; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `uniform float uForce; varying vec3 vLocal; varying vec3 vTeinte;
      void main() {
        float d = length(vec2(vLocal.x - clamp(vLocal.x, 0.0, vLocal.z), vLocal.y)) / 0.42;
        float a = (exp(-d * d * 28.0) * 0.5 + exp(-d * d * 5.0) * 0.22) * smoothstep(1.0, 0.6, d);
        gl_FragColor = vec4(vTeinte * min(a * uForce * 1.3, 1.0), 1.0);
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(g, m);
  mesh.userData = { role: 'halo', dynamique: true };
  mesh.visible = false;
  return mesh;
}

// Vacillement de flamme : somme de sinus, identique à chaque fois pour un même t.
const flamme = (t, phase, ampleur) => 1 + ampleur * (0.11 * Math.sin(t * 7.3 + phase) + 0.08 * Math.sin(t * 17.1 + 1.7 + phase * 3) + 0.05 * Math.sin(t * 29.9 + phase * 7));

export default {
  id: 'lueur',
  nom: 'Lumières allumées',
  motCle: 'Emissive glow',
  explication: 'Les fenêtres et les lampes émettent de la lumière, éclairent autour et font un halo.',
  parametres: [
    { id: 'intensite', nom: 'Intensité', min: 0.3, max: 1.4, pas: 0.05, defaut: 1 },
    { id: 'portee', nom: 'Portée de la lumière', min: 0.5, max: 1.6, pas: 0.05, defaut: 1 },
    { id: 'halo', nom: 'Halo', min: 0, max: 1, pas: 0.05, defaut: 0.55 },
    { id: 'vacille', nom: 'Vacillement', min: 0, max: 1, pas: 0.05, defaut: 0.5 },
  ],
  roles: ['vitre'],
  niveau: 50,
  balayage: false,

  installer(ctx) {
    const { THREE, scene, theme } = ctx;
    const lampes = (theme.lueurs ?? []).map((l, i) => {
      const lumiere = new THREE.PointLight(l.couleur, 0, l.portee ?? 7, 1.8);
      lumiere.position.fromArray(l.position);
      const materiau = new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
        uniforms: { uCouleur: { value: new THREE.Color(l.couleur) }, uForce: { value: 0 }, uTaille: { value: l.halo ?? 1 }, uAvance: { value: l.avance ?? 0.5 } },
        vertexShader: SOMMET, fragmentShader: FRAGMENT,
      });
      const halo = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), materiau);
      halo.position.fromArray(l.positionHalo ?? l.position);
      halo.frustumCulled = false;
      halo.userData = { role: 'halo', dynamique: true };
      scene.add(lumiere, halo);
      return { lumiere, halo, base: l, phase: i * 2.1 };
    });
    const vitres = [...new Set(ctx.objets('vitre').map((o) => o.material))]
      .filter((m) => m.userData.lueur !== false && m.emissive)
      .map((m, i) => ({
        m, avant: { emissive: m.emissive.clone(), emissiveIntensity: m.emissiveIntensity },
        couleur: new THREE.Color(m.userData.lueur?.couleur ?? '#ffa23e'), force: m.userData.lueur?.force ?? 1.4, phase: i * 1.3,
      }));
    const neons = theme.neons?.length ? halosNeons(THREE, theme.neons) : null;
    if (neons) scene.add(neons);
    // en plein jour, une lumière doit rester discrète, sinon les vitres virent au carré blanc
    const jour = ctx.ciel && !ctx.ciel.nuit ? 1 : 0;
    return { scene, lampes, vitres, neons, jour, atmosphere: ctx.atmosphere };
  },
  mettreAJour(etat, { dosage, parametres, t }) {
    // à l'allumage, la flamme hésite avant de prendre
    const allume = dosage >= 1 ? 1 : dosage * (0.7 + 0.3 * Math.sin(dosage * 38));
    const k = allume * parametres.intensite * (etat.jour ? 0.4 : 1);
    etat.atmosphere.uLampes.value = dosage;
    if (etat.neons) {
      etat.neons.visible = dosage > 0 && parametres.halo > 0;
      etat.neons.material.uniforms.uForce.value = k * parametres.halo * 1.6 * flamme(t, 4.2, parametres.vacille * 0.35);
    }
    for (const v of etat.vitres) {
      v.m.emissive.copy(v.avant.emissive).lerp(v.couleur, Math.min(1, dosage * 2));
      v.m.emissiveIntensity = v.avant.emissiveIntensity * (1 - dosage) + v.force * k * flamme(t, v.phase, parametres.vacille);
    }
    for (const l of etat.lampes) {
      const f = k * flamme(t, l.phase, parametres.vacille);
      l.lumiere.intensity = (l.base.intensite ?? 3) * f;
      l.lumiere.distance = (l.base.portee ?? 7) * parametres.portee;
      l.halo.visible = dosage > 0 && parametres.halo > 0 && l.base.forceHalo !== 0;
      l.halo.material.uniforms.uForce.value = f * parametres.halo * (l.base.forceHalo ?? 0.6) * (etat.jour ? 0.5 : 1);
    }
  },
  liberer(etat) {
    etat.atmosphere.uLampes.value = 0;
    if (etat.neons) { etat.scene.remove(etat.neons); etat.neons.geometry.dispose(); etat.neons.material.dispose(); }
    for (const { m, avant } of etat.vitres) { m.emissive.copy(avant.emissive); m.emissiveIntensity = avant.emissiveIntensity; }
    for (const l of etat.lampes) {
      etat.scene.remove(l.lumiere, l.halo);
      l.lumiere.dispose();
      l.halo.geometry.dispose();
      l.halo.material.dispose();
    }
  },
};
