import * as THREE from '../lib/three/three.module.js';
import { injecterBrume } from './atmosphere.js';

// Une « surface » = un matériau du décor, marqué d'un rôle, sur lequel les effets empilent des couches.
export const ROLES = ['mur', 'toit', 'boiserie', 'sol', 'roche', 'metal', 'vitre', 'vegetation', 'herbe', 'eau', 'ciel', 'lointain', 'carrosserie', 'creature', 'tissu'];

// Formule commune du balayage avant/après : position à l'écran, légèrement penchée.
export const BALAYAGE_GLSL = /* glsl */`
uniform vec2 uResolution;
float coordBalayage() { return gl_FragCoord.x / uResolution.x + (gl_FragCoord.y / uResolution.y - 0.5) * 0.14; }
float frontBalayage(float d) { return d * 1.25 - 0.125; }
float masqueBalayage(float d) {
  if (d >= 1.0) return 1.0;
  if (d <= 0.0) return 0.0;
  return 1.0 - smoothstep(-0.005, 0.005, coordBalayage() - frontBalayage(d));
}
`;

// Une cible = 'role' (toutes les surfaces du rôle) ou 'role:etiquette' (seulement celles marquées ainsi).
export function lireCible(cible) {
  const [role, etiquette = null] = String(cible).split(':');
  if (!ROLES.includes(role)) throw new Error('Rôle inconnu : ' + role + '. Rôles : ' + ROLES.join(', ') + '.');
  return { role, etiquette };
}

export const COUCHES_MAX = 4;   // par surface : au-delà, la puce intégrée manque d'unités de texture et de temps

// Code GLSL d'une couche. « haut » : posée au-dessus d'une greffe. « animee » : une couche s'éclaire.
// cReglage : x = dosage, y = répétitions par mètre, z = force du relief, w = relief du dessous conservé
// cTeinte  : rgb = multiplicateur, a = imprégnation (la couleur du dessous transparaît)
// cDessus  : x = ne tient que sur le dessus, y = vert de référence qui rend le bord irrégulier
const codeCouche = (c, i, haut, animee) => `{
  vec2 u = vUvm * cReglage${i}.y;
  vec4 coul = texture2D(cCouleur${i}, u);
  vec4 rel = texture2D(cRelief${i}, u);
  float w = coul.a * masqueBalayage(cReglage${i}.x) * mix(1.0, smoothstep(0.1, 0.7, vDessus + (coul.g - cDessus${i}.y) * 0.8), cDessus${i}.x);
  float dessous = clamp(dot(diffuseColor.rgb, vec3(0.3, 0.6, 0.1)) * 7.0, 0.3, 1.15);
  vec3 teinte = coul.rgb * cTeinte${i}.rgb * mix(1.0, dessous, cTeinte${i}.a);
  ${c.variation ? `teinte *= 1.0 + (variaCouche - 0.5) * ${c.variation.toFixed(3)};` : ''}
  diffuseColor.rgb = mix(diffuseColor.rgb, teinte, w);
  rugCouche = mix(rugCouche, rel.a, w);
  penteCouche = mix(penteCouche, penteCouche * cReglage${i}.w + (rel.xy * 2.0 - 1.0) * cReglage${i}.z, w);
  float d = cReglage${i}.x;
  if (d > 0.0 && d < 1.0) lueurCouche = max(lueurCouche, 1.0 - smoothstep(0.0, 0.03, abs(coordBalayage() - frontBalayage(d))));
  ${haut ? 'couvert = mix(couvert, 1.0, w);' : ''}
  ${c.anime ? `{
    float masqueLumiere = rel.b, t = uTempsCouche;
    vec3 face = normalize(cross(dFdx(vViewPosition), dFdy(vViewPosition)));
    float fresnel = pow(1.0 - abs(dot(face, normalize(vViewPosition))), 3.0);
    vec3 emission = vec3(0.0);
    { ${c.anime} }
    emissionCouche = mix(emissionCouche, emission, w);
  }` : animee ? 'emissionCouche *= 1.0 - w;' : ''}
}\n`;

export function creerSurfaces(atmosphere, uResolution) {
  const cache = new Map();
  const couches = [];
  const greffes = [];   // morceaux de shader qu'un effet ajoute à un rôle (eau…)
  const uTempsCouche = { value: 0 };   // matières animées : réglé à chaque image
  let numero = 0, prevenu = false;

  function brancher(materiau) {
    const miennes = () => {
      const liste = couches.filter((c) => c.role === materiau.userData.role && (!c.etiquette || c.etiquette === materiau.userData.etiquette));
      if (liste.length > COUCHES_MAX && !prevenu) {
        prevenu = true;
        console.warn('Plus de ' + COUCHES_MAX + ' matières sur « ' + materiau.userData.role + ' » : les plus basses sont ignorées (' + liste.map((c) => c.cle || 'sans nom').join(', ') + ').');
      }
      return liste.slice(-COUCHES_MAX);
    };
    const miennesGreffes = () => greffes.filter((g) => g.role === materiau.userData.role);
    // Les couches posées au-dessus d'une greffe (neige sur l'herbe, glace sur l'eau) passent après elle.
    const seuilGreffes = () => { const g = miennesGreffes(); return g.length ? Math.max(...g.map((x) => x.niveau)) : Infinity; };
    // La clé décrit tout ce qui change le code du shader.
    materiau.customProgramCacheKey = () => {
      const seuil = seuilGreffes();
      return 'surface' + miennes().map((c) => [c.variation, c.anime ?? '', c.niveau > seuil ? 'h' : ''].join('/')).join(';')
        + '|' + miennesGreffes().map((g) => g.cle).join();
    };
    materiau.onBeforeCompile = (shader) => {
      const liste = miennes(), ajouts = miennesGreffes(), seuil = seuilGreffes();
      injecterBrume(shader, atmosphere.uniforms);
      shader.uniforms.uResolution = uResolution;
      let decl = 'varying vec2 vUvm;\nvarying float vDessus;\n' + BALAYAGE_GLSL;
      let corps = 'float rugCouche = roughness; vec2 penteCouche = vec2(0.0); float lueurCouche = 0.0;\n';
      let audessus = '';
      const animee = liste.some((c) => c.anime);
      if (animee) { decl += 'uniform float uTempsCouche;\n'; shader.uniforms.uTempsCouche = uTempsCouche; corps += 'vec3 emissionCouche = vec3(0.0);\n'; }
      // une seule lecture de bruit par pixel pour toutes les couches : de grandes variations, sans « papier peint »
      if (liste.some((c) => c.variation)) corps += 'float variaCouche = clamp(texture2D(uBruit, vUvm * 0.043).r * 1.8 - 0.4, 0.0, 1.0);\n';
      liste.forEach((c, i) => {
        shader.uniforms['cCouleur' + i] = c.uCouleur;
        shader.uniforms['cRelief' + i] = c.uRelief;
        shader.uniforms['cReglage' + i] = c.uReglage;
        shader.uniforms['cTeinte' + i] = c.uTeinte;
        shader.uniforms['cDessus' + i] = c.uDessus;
        decl += `uniform vec2 cDessus${i}; uniform sampler2D cCouleur${i}; uniform sampler2D cRelief${i}; uniform vec4 cReglage${i}; uniform vec4 cTeinte${i};\n`;
        if (c.niveau > seuil) audessus += codeCouche(c, i, true, animee);
        else corps += codeCouche(c, i, false, animee);
      });
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nattribute vec2 uvm; varying vec2 vUvm; varying float vDessus;')
        .replace('#include <uv_vertex>', '#include <uv_vertex>\nvUvm = uvm;')
        .replace('#include <defaultnormal_vertex>', '#include <defaultnormal_vertex>\nvDessus = normalize(mat3(modelMatrix) * objectNormal).y;');
      const dans = { declarations: '', couleur: '', normale: '', emissif: '' };
      for (const g of ajouts) {
        Object.assign(shader.uniforms, g.uniforms);
        for (const k in dans) dans[k] += g[k] ? (k === 'declarations' ? g[k] : '{' + g[k] + '}\n') : '';
      }
      if (!liste.length && !ajouts.length) return;
      corps += dans.couleur;
      if (audessus) {
        // là où une couche couvre la greffe, le relief et les reflets de la greffe s'effacent
        corps += 'float couvert = 0.0;\n' + audessus;
        dans.normale = '{ vec3 nAvant = normal;\n' + dans.normale + 'normal = normalize(mix(normal, nAvant, couvert)); }\n';
        dans.emissif = '{ vec3 eAvant = totalEmissiveRadiance;\n' + dans.emissif + 'totalEmissiveRadiance = mix(totalEmissiveRadiance, eAvant, couvert); }\n';
      }
      // après les déclarations de la brume (uBruit, vMonde), que les greffes peuvent utiliser
      shader.fragmentShader = shader.fragmentShader.replace('void main() {', dans.declarations + 'void main() {');
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\n' + decl)
        .replace('#include <map_fragment>', '#include <map_fragment>\n' + corps)
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = rugCouche;')
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
          {
            vec3 q0 = dFdx(-vViewPosition), q1 = dFdy(-vViewPosition);
            vec2 s0 = dFdx(vUvm), s1 = dFdy(vUvm);
            vec3 q1p = cross(q1, normal), q0p = cross(normal, q0);
            vec3 T = q1p * s0.x + q0p * s1.x, B = q1p * s0.y + q0p * s1.y;
            float det = max(dot(T, T), dot(B, B));
            float ech = det == 0.0 ? 0.0 : inversesqrt(det);
            vec2 p = clamp(penteCouche, -0.95, 0.95);
            normal = normalize((T * p.x + B * p.y) * ech + normal * sqrt(max(1.0 - dot(p, p), 0.1)));
          }
          ${dans.normale}`)
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vec3(0.9, 0.75, 0.45) * lueurCouche * 0.6' + (animee ? ' + emissionCouche' : '') + ';\n' + dans.emissif);
    };
    return materiau;
  }

  const recompiler = (role) => {
    // dispose() oblige Three.js à rappeler onBeforeCompile avec les nouvelles textures.
    for (const m of cache.values()) if (m.userData.role === role) { m.dispose(); m.needsUpdate = true; }
  };

  return {
    // Matériau « jouet » : couleur unie. Réutilisé pour un même rôle, une même couleur et une même étiquette.
    surface(role, couleur, { rugosite = 0.6, metal = 0, facettes = false, etiquette = null } = {}) {
      if (!ROLES.includes(role)) throw new Error('Rôle inconnu : ' + role);
      const cle = [role, couleur, rugosite, metal, facettes, etiquette].join('|');
      if (!cache.has(cle)) {
        const m = new THREE.MeshStandardMaterial({ color: couleur, roughness: rugosite, metalness: metal, flatShading: facettes });
        m.userData.role = role;
        m.userData.etiquette = etiquette;
        cache.set(cle, brancher(m));
      }
      return cache.get(cle);
    },
    ajouterGreffe(role, morceaux) {
      const greffe = { niveau: 15, ...morceaux, role };
      greffes.push(greffe);
      recompiler(role);
      return { retirer() { const i = greffes.indexOf(greffe); if (i >= 0) { greffes.splice(i, 1); recompiler(role); } } };
    },
    ajouterCouche(cible, { textures, cle = '', niveau = 0, teinte = '#ffffff', relief = 1, garderRelief = 0, impregnation = 0, dessus = 0, seuilDessus = 0.1, variation = 0, anime = null }) {
      const { role, etiquette } = lireCible(cible);
      const c = new THREE.Color(teinte);
      const couche = {
        role, etiquette, cle, niveau, variation, anime, numero: numero++,
        uCouleur: { value: textures.couleur },
        uRelief: { value: textures.relief },
        uReglage: { value: new THREE.Vector4(0, 1 / textures.echelle, relief, garderRelief) },
        uTeinte: { value: new THREE.Vector4(c.r, c.g, c.b, impregnation) },
        uDessus: { value: new THREE.Vector2(dessus, seuilDessus) },
        set dosage(v) { this.uReglage.value.x = v; },
        get dosage() { return this.uReglage.value.x; },
        retirer() {
          const i = couches.indexOf(couche);
          if (i >= 0) { couches.splice(i, 1); recompiler(role); }
        },
      };
      couches.push(couche);
      // à niveau égal, l'ordre suit le nom de la matière : il ne dépend pas de l'ordre d'installation
      couches.sort((a, b) => a.niveau - b.niveau || a.cle.localeCompare(b.cle) || a.numero - b.numero);
      recompiler(role);
      return couche;
    },
    regler(t) { uTempsCouche.value = t; },
    liberer() { for (const m of cache.values()) m.dispose(); cache.clear(); couches.length = 0; greffes.length = 0; },
  };
}
