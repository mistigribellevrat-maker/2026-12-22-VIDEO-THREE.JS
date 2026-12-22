// Métal usé : rouille et rayures calculées, plus un faux décor qui se reflète dessus.
// Petit « studio » reflété : le ciel du thème, l'astre et une source chaude. Calculé une fois.
function environnement(ctx) {
  const { THREE, renderer, ciel } = ctx;
  const l = 128, h = 64;
  const data = new Float32Array(l * h * 4);
  const haut = ciel?.haut ?? new THREE.Color('#0b1233');
  const horizon = ciel?.horizon ?? new THREE.Color('#364a86');
  const astre = ciel?.astre ?? new THREE.Vector3(-0.3, 0.5, -0.8);
  const couleurAstre = ciel?.couleurAstre ?? new THREE.Color('#c8d8ff');
  // les néons du thème apparaissent dans les reflets
  const neons = (ctx.theme.reflets ?? []).map((n) => ({
    d: new THREE.Vector3(...n.a).add(new THREE.Vector3(...n.b)).multiplyScalar(0.5).sub(new THREE.Vector3(0, 0.8, 1.5)).normalize(),
    c: new THREE.Color(n.couleur),
  }));
  const d = new THREE.Vector3(), c = new THREE.Color(), chaud = new THREE.Vector3(0.7, 0.15, 0.7).normalize();
  for (let j = 0; j < h; j++) for (let i = 0; i < l; i++) {
    const lat = ((j + 0.5) / h - 0.5) * Math.PI, lon = ((i + 0.5) / l - 0.5) * Math.PI * 2;
    d.set(Math.cos(lat) * Math.cos(lon), Math.sin(lat), Math.cos(lat) * Math.sin(lon));
    if (d.y > 0) c.copy(horizon).lerp(haut, Math.sqrt(d.y)).multiplyScalar(2.2);
    else c.copy(horizon).multiplyScalar(0.5);
    const a = Math.pow(Math.max(d.dot(astre), 0), 60) * 7;
    const b = Math.pow(Math.max(d.dot(chaud), 0), 14) * 3.5;
    const bande = Math.exp(-Math.pow((d.y - 0.3) * 6, 2)) * Math.pow(Math.max(Math.cos(lon - 2.1), 0), 8) * 3;
    let r = 0, v = 0, bl = 0;
    for (const n of neons) {
      const f = Math.pow(Math.max(d.dot(n.d), 0), 30) * 4;
      r += n.c.r * f; v += n.c.g * f; bl += n.c.b * f;
    }
    data.set([r + c.r + couleurAstre.r * a + b + bande, v + c.g + couleurAstre.g * a + b * 0.6 + bande, bl + c.b + couleurAstre.b * a + b * 0.3 + bande * 1.3, 1], (j * l + i) * 4);
  }
  const texture = new THREE.DataTexture(data, l, h, THREE.RGBAFormat, THREE.FloatType);
  texture.mapping = THREE.EquirectangularReflectionMapping;
  texture.magFilter = texture.minFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  const fabrique = new THREE.PMREMGenerator(renderer);
  const cible = fabrique.fromEquirectangular(texture);
  fabrique.dispose();
  texture.dispose();
  return cible;
}

export default {
  id: 'metal',
  nom: 'Métal usé',
  motCle: 'PBR materials',
  explication: 'Le code règle comment le métal brille et reflète, puis le ronge de rouille.',
  parametres: [
    { id: 'rouille', nom: 'Rouille', min: 0, max: 1, pas: 0.05, defaut: 0.5 },
    { id: 'brillance', nom: 'Brillance', min: 0.2, max: 1, pas: 0.05, defaut: 0.75 },
    { id: 'rayures', nom: 'Rayures', min: 0, max: 1, pas: 0.05, defaut: 0.6 },
  ],
  roles: ['metal', 'carrosserie'],
  niveau: 35,
  balayage: true,

  installer(ctx, p) {
    const textures = ctx.cuireMatiere('rouille', { rouille: p.rouille, rayures: p.rayures });
    const couche = ctx.ajouterCouche('metal', { textures, niveau: 35 });
    const cible = environnement(ctx);
    // Les carrosseries reçoivent les reflets, sans la rouille.
    const materiaux = [...new Set([...ctx.objets('metal'), ...ctx.objets('carrosserie')].map((o) => o.material))].map((m) => {
      const avant = { envMap: m.envMap, envMapIntensity: m.envMapIntensity, metalness: m.metalness, roughness: m.roughness };
      m.envMap = cible.texture;
      m.envMapIntensity = 0;
      m.needsUpdate = true;
      return { m, avant };
    });
    return { textures, couche, cible, materiaux };
  },
  mettreAJour(etat, { dosage, parametres }) {
    etat.couche.dosage = dosage;
    for (const { m, avant } of etat.materiaux) {
      if (m.userData.role === 'carrosserie') {
        m.envMapIntensity = dosage * (0.3 + parametres.brillance);
        m.metalness = avant.metalness + (0.6 - avant.metalness) * dosage;
        m.roughness = avant.roughness + (0.34 - parametres.brillance * 0.26 - avant.roughness) * dosage;
        continue;
      }
      m.envMapIntensity = dosage * (0.3 + parametres.brillance * 1.2);
      m.metalness = avant.metalness + (0.9 - avant.metalness) * dosage;
      m.roughness = avant.roughness + (0.62 - parametres.brillance * 0.45 - avant.roughness) * dosage;
    }
  },
  liberer(etat) {
    for (const { m, avant } of etat.materiaux) { Object.assign(m, avant); m.needsUpdate = true; }
    etat.couche.retirer();
    etat.textures.liberer();
    etat.cible.dispose();
  },
};
