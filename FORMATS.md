# Formats de l'Atelier 3D

Contrat du moteur, des effets, des thèmes et des projets.

## 1. Fichiers

```
lancer.bat              démarre serveur.mjs et ouvre le navigateur
serveur.mjs             sert le dossier app/ sur 127.0.0.1:8840 (variable PORT pour changer)
app/apercu.html, .js    test de vitesse
app/voir.html, .css, .js  visionneuse, en lecture seule : `?projet=<id>` (suit les changements toutes les 2 s) ou `?theme=<id>` ; remarques gardées dans le navigateur
app/bibliotheque.html, .js  tout ce dont on dispose, à regarder : personnages, décors, objets, textures, effets ; se remplit depuis les décors, `app/matieres/` et `app/effets/`
app/lib/three/          Three.js 0.188.0, imports relatifs, aucun addon, aucune import map
app/moteur/index.js     creerMoteur, QUALITES, themes, effets
app/moteur/             chronologie, camera, textes, qualite, cinema, surfaces, cuisson, photos, matieres, atmosphere, ciel, geometrie, bruit, aleatoire
app/matieres/<id>.js    une matière par fichier, inscrite dans app/matieres/index.js (§6)
app/photos/             textures photo et leurs origines (SOURCES.md), lues par app/moteur/photos.js (§6)
app/galerie.html, .js   toutes les matières sur une boule et un pan
app/effets/<id>.js      un effet par fichier, inscrit dans app/effets/index.js
app/themes/<id>/theme.js   un décor, inscrit dans app/themes/index.js
```

## 2. Règles communes

- **L'image à l'instant t est une fonction pure de (projet, t).** L'export demande les images une par une et dans le désordre. Dans le moteur, les thèmes et les effets : pas de `Math.random`, `Date`, `performance.now`, `requestAnimationFrame`, ni de valeur cumulée d'une image à l'autre. Hasard : `ctx.alea('graine')` (thèmes) ou `creerAlea` de `moteur/aleatoire.js`.
- Chemins relatifs uniquement.
- Unités : mètres. Sol à y = 0, façade principale tournée vers +z.
- L'aperçu doit rester fluide sur une puce Intel UHD. Textures calculées ou lues au chargement ; en continu seulement eau, brume, lumière. Une seule lumière à ombres, pas de reflets plans temps réel. Pas de post-traitement hors de `moteur/cinema.js`.
- Interface et commentaires en français.

## 3. Moteur

```js
import { creerMoteur, QUALITES, themes, effets } from './moteur/index.js';
const moteur = await creerMoteur(canvas, projet, { qualite: 'leger' });   // 'leger' | 'normal' | 'export' | 'cinema'
// option facultative « taille » : { largeur, hauteur } remplace celle de la qualité (vignettes de la bibliothèque)
moteur.duree;          // secondes (somme des plans)
moteur.dessiner(t);    // synchrone, t borné à [0, duree]
moteur.appliquer(p);   // synchrone : nouveau projet ou nouveaux réglages (recalcule les textures si besoin)
moteur.comparer(true); // force tous les effets à 0 (bouton avant/après)
moteur.synchroniser(); // attend la puce graphique (mesures de vitesse)
moteur.qualite;        // préréglage actif
moteur.detruire();     // libère tout ; le canvas est ensuite inutilisable, en créer un neuf
```

| Qualité | Image | Textures | Ombres |
|---|---|---|---|
| leger | 540×960 | 512 | 1024 |
| normal | 720×1280 | 1024 | 2048 |
| export | 1080×1920 | 2048 | 4096 |

La taille CSS du canvas est à la charge de la page. Changer de qualité = `detruire()` puis `creerMoteur` sur un canvas neuf. Les textes sont dessinés dans le canvas. Le moteur ne joue pas le son : `projet.audio` est à lire par la page ou l'export.

### Qualité « cinéma » (`moteur/cinema.js`)

Pour l'export sur une carte graphique dédiée. Chaque image est la moyenne de 64 prises (`prises` dans `qualite.js`), chacune décalée d'un rien : instant (flou de mouvement, pose d'un tiers d'image, jamais à cheval sur deux plans), point de vue dans l'objectif (flou d'arrière-plan), direction de la lumière (pénombre), pixel (bords lisses). S'y ajoutent ombres de contact, lumière renvoyée entre objets voisins et halo des lampes ; les deux premières suivent le dosage de l'effet `ombres` quand le décor le propose. Les textes restent nets. Réglages en tête du fichier.

- Un décor ou un effet n'a rien à faire. Conséquence à connaître : `mettreAJour`, `animer` et `cadrer` sont appelés 64 fois par image, à des instants voisins.
- La mise au point se fait sur `foyer` de la caméra, sinon sur la cible (§7).
- `qualiteVideo('auto' | 'export' | 'cinema')` : `auto` choisit `cinema` si la carte est une NVIDIA ou une Radeon RX/Pro, sinon `export`. Rendu logiciel : toujours `export`.
- Coût mesuré sur une RTX 4090 : 29 ms par image pour `ile`, 39 pour `garage` et `cabane`, 64 pour `poursuite` (2 ms en `export`). Export complet de 28 s de `poursuite` : 107 s ; 4 Go de mémoire graphique occupés au total.

## 4. Projet (JSON)

```json
{
  "version": 1,
  "theme": "cabane",
  "format": { "largeur": 1080, "hauteur": 1920, "ips": 30 },
  "plans": [
    { "duree": 4, "camera": "large", "texteHaut": "La cabane hantée", "texteBas": "On dirait un jouet." },
    { "duree": 4.5, "camera": "grosPlanBois", "effet": "bois", "parametres": { "largeur": 22 }, "texteHaut": "Le bois", "texteBas": "100 % code." },
    { "duree": 4, "camera": "final", "texteHaut": "Après !" }
  ],
  "audio": { "voix": null, "musique": null, "volumes": { "voix": 1, "musique": 0.35 } }
}
```

- `plans` : au moins un, dans l'ordre. `duree` > 0 (secondes). `camera` : nom déclaré par le thème. `effet`, `parametres`, `texteHaut`, `texteBas` sont facultatifs.
- `texteHaut` / `texteBas` : `\n` force un retour à la ligne. Viser un titre d'environ 22 caractères et un bas de 40 caractères.
- **Les effets s'accumulent** : absent avant le premier plan qui le cite, un effet monte de 0 à 1 pendant ce plan (après une courte pause en « avant »), puis reste à 1.
- **Un jeu de réglages par effet et par projet** : valeurs par défaut, complétées par les `parametres` de tous les plans qui citent l'effet (le dernier l'emporte), bornées à min/max.
- `audio.voix` / `audio.musique` : `null` ou chemin relatif au dossier du projet enregistré (ex. `audio/voix.webm`) ; volumes de 0 à 1.
- `format` décrit la vidéo finale ; la taille du canvas vient de la qualité.

## 5. Rôles

`mur, toit, boiserie, sol, roche, metal, vitre, vegetation, herbe, eau, ciel, lointain, carrosserie, creature, tissu`

`boiserie` : poteaux, porte, cadres, planchers, clôtures (bois d'un seul tenant, sans joints). `vegetation` : troncs et branches. `herbe` : brins et feuillages fins. `lointain` : silhouettes d'horizon et matières qu'aucun effet ne transforme. `carrosserie` : peinture vernie et pièces chromées (l'effet `metal` les fait briller, sans rouille). `creature` : peau d'un animal. `tissu` : vêtements et peluches. Un effet vise des rôles, jamais un objet d'un thème. Un nouveau rôle s'ajoute dans `ROLES` (`moteur/surfaces.js`).

Les couches et les greffes ne se posent que sur les matériaux créés par `ctx.surface()`. Une surface peut porter une **étiquette** facultative, pour distinguer deux surfaces de même rôle : la cible `mur` les désigne toutes, `mur:annexe` seulement celles marquées `annexe`.

## 6. Effets

Objet exporté par défaut :

| Champ | Contenu |
|---|---|
| `id` | identifiant, égal au nom du fichier |
| `nom` | nom affiché, en français |
| `motCle` | terme technique anglais, affiché en badge à l'écran |
| `explication` | une phrase pour un ado |
| `parametres` | liste de `{ id, nom, min, max, pas, defaut }` (nombres) ; devient des curseurs |
| `roles` | rôles touchés (liste vide = toute la scène) |
| `niveau` | hauteur dans l'empilement : le plus grand passe par-dessus (bois 10, peinture 20, neige 45) |
| `balayage` | `true` : la transformation est un balayage gauche → droite avec un trait lumineux |
| `installer(ctx, valeurs)` | synchrone ; calcule les textures, crée les objets ; renvoie un « état » |
| `mettreAJour(etat, { dosage, parametres, t })` | à chaque image ; `dosage` 0 = jouet, 1 = effet complet. Très léger : uniformes et visibilité |
| `liberer(etat)` | retire tout ce qu'`installer` a ajouté |

Quand un réglage change, le moteur appelle `liberer` puis `installer`.

Effets écrits à la main (et plan caméra qui les montre). À ceux-ci s'ajoute un effet par matière (« Matières », plus bas) :

| `id` | rôles | caméra |
|---|---|---|
| `terrain` | sol (herbe, terre, brins en instances ; zones du thème : `theme.sol`) | `grosPlanSol` |
| `mouille` | sol (bitume et flaques ; reflète `theme.reflets`) | `grosPlanSol` |
| `bois` | mur, toit, boiserie, vegetation | `grosPlanBois` |
| `pierre` | roche (redécoupe et bosselle la géométrie) | `grosPlanPierre` |
| `metal` | metal, carrosserie | `grosPlanMetal` |
| `eau` | eau | `grosPlanEau` |
| `lueur` | vitre, les lampes de `theme.lueurs` et les halos de `theme.neons` | `grosPlanLueur` |
| `ombres` | toute la scène | `grosPlanOmbres` |
| `ciel` | ciel | `grosPlanCiel` |
| `brouillard` | toute la scène | `grosPlanBrume` |

**État « jouet » de la lumière et du ciel.** Si `theme.effets` contient `ombres`, la scène n'a aucune ombre tant que l'effet est à 0 ; s'il contient `ciel`, le ciel est un aplat avec un astre uni. Sinon le thème a ses ombres et son ciel riche en permanence. Le décor doit donc rester lisible sans ombres.

`ctx` d'un effet :

| | |
|---|---|
| `cuire({ glsl, uniforms, echelle, relief, taille })` | calcule une matière une fois ; renvoie `{ couleur, relief, echelle, liberer() }` |
| `matiere(id, { cible, reglages, niveau, teinte, relief })` | pose une matière de `app/matieres/` (tout est facultatif sauf `id`) ; renvoie `{ dosage, retirer() }` |
| `cuireMatiere(id, reglages, { taille })` | cuit seulement les textures d'une matière (mêmes champs que `cuire`) |
| `ajouterCouche(cible, options)` | pose des textures sur une cible (`'mur'` ou `'mur:etiquette'`) ; renvoie une couche avec `dosage` et `retirer()` |
| `ajouterGreffe(role, morceaux)` | ajoute du shader à toutes les surfaces du rôle ; `morceaux.niveau` (défaut 15) : les couches de niveau supérieur passent par-dessus ; renvoie `{ retirer() }` |
| `ciel` | ciel du thème : `haut, horizon, astre, couleurAstre, nuit, regler(valeurs)` (peut manquer) |
| `lumiereOmbre` | la lumière à ombres du thème (peut manquer) |
| `resolution` | uniforme `uResolution` de l'image |
| `qualite` | `texture`, `anisotropie`… |
| `THREE, scene, camera, renderer, theme` | accès direct |
| `objets(role)` | maillages du rôle (les objets immobiles de même matériau sont fusionnés) |
| `brumer(materiau)` | à appeler sur tout matériau standard créé par l'effet, pour qu'il entre dans la brume |
| `atmosphere` | uniformes `uBrume, uBrumeHauteur, uBrumeCouleur, uBrumeDerive`, et `uLampes` (0 à 1, réglé par `lueur`) ; remis à zéro avant chaque image (sauf la couleur) |
| `bruit` | texture de bruit 256², raccordable |
| `majOmbres()` | les ombres ne sont calculées qu'une fois : appeler si la géométrie à ombres change |

### Cuisson

`glsl` définit `void matiere(vec2 uv, out vec3 couleur, out float alpha, out float hauteur, out float rugosite)`, avec ses `uniform` déclarés. `uv` va de 0 à 1 et le motif doit se raccorder. Disponibles : `hasard(vec2)`, `bruit(uv, cases)`, `bruitFin(uv, cases)`, `craquelure(uv, cases)` (`cases` : nombres entiers). `couleur` est en valeurs d'écran, `alpha` est la couverture, `hauteur` va de 0 à 1. Disponible aussi : `cellules(uv, cases, desordre)` (x = distance au bord, y = numéro au hasard, z = distance au centre), et la variable `gLueur` (0 à 1, ce qui s'éclaire : voir `anime`).
`echelle` = mètres couverts par la texture ; `relief` = mètres correspondant à `hauteur` = 1. `taille` vaut `qualite.texture` par défaut.

### Couche

`{ textures, niveau, teinte = '#ffffff', relief = 1, garderRelief = 0, impregnation = 0, dessus = 0, seuilDessus = 0.1, variation = 0, anime = null, cle = '' }`

- `niveau` : les couches se superposent du plus petit au plus grand.
- `teinte` : multiplie la couleur (différencie les rôles).
- `relief` : force du relief. `garderRelief` : 0 remplace le relief du dessous, 1 l'ajoute.
- `impregnation` : 0 à 1, la clarté du dessous transparaît.
- `dessus` : 1 = la matière ne tient que sur les faces tournées vers le haut (mousse, neige) ; `seuilDessus` : niveau de vert de la matière, qui rend ce bord irrégulier (neige : 0,6, pour que les murs restent nus).
- `variation` : 0 à 1, grandes nuances de clarté qui cassent la répétition.
- `anime` : code GLSL de la partie lumineuse (voir « Matières »). `cle` départage deux couches de même niveau.

`textures` peut aussi être fait main : `couleur` (sRGB, alpha = couverture), `relief` (RG = pente, 0,5 = plat ; A = rugosité), `echelle`, textures répétables.

Chaque couche coûte 2 lectures de texture par pixel. **4 couches au plus par surface** : au-delà, les plus basses sont ignorées, avec un avertissement dans la console.

### Greffe

`{ cle, uniforms, declarations, couleur, normale, emissif }` : morceaux GLSL ajoutés au shader standard (`cle` distingue le programme). `declarations` précède `main` ; `couleur` peut modifier `diffuseColor`, `rugCouche`, `lueurCouche` ; `normale` modifie `normal` (repère caméra) ; `emissif` ajoute à `totalEmissiveRadiance`. Disponibles : `vMonde` (position), `uBruit`, `cameraPosition`, `masqueBalayage(dosage)`. Voir `effets/eau.js`.

### Matières

Une matière = un fichier `app/matieres/<id>.js`, ajouté à `app/matieres/index.js`. Cela suffit : elle devient un **effet** du même `id` (balayage avant/après, curseurs, badge). Un décor la propose en la citant dans sa liste `effets`. Voir toutes les matières : `app/galerie.html` ; une image fixe : `galerie.html?matiere=<id>&image=1` (facultatif : `&nuit=1`, `&<réglage>=<valeur>` ; prête quand `<body data-pret="1">`). Les lister en ligne de commande, depuis la racine, dans un shell Bash (id | effet | cibles | réglages | étiquettes) :

```bash
node -e "import('./app/matieres/index.js').then(({matieres}) => { for (const m of Object.values(matieres)) console.log(m.id, '|', m.effet ? 'effet ' + m.effet : 'effet ' + m.id, '|', (m.cibles ?? m.roles).join('+'), '|', m.parametres.map(p => p.id).join(','), '|', m.etiquettes.join(', ')) })"
```

| `id` | cibles par défaut | niveau | réglages |
|---|---|---|---|
| `brique` | mur | 16 | `teinte`, `usure`, `relief` |
| `beton` | mur | 17 | `teinte`, `usure`, `banches`, `relief` |
| `paves` | sol | 18 | `teinte`, `joints`, `mousse`, `relief` |
| `tuiles` | toit | 19 | `teinte`, `usure`, `relief` |
| `marbre` | mur | 22 | `teinte`, `veines`, `dorees`, `dalles` |
| `peinture` | mur | 20 | `usure`, `teinte`, `relief` |
| `mousse` | toit, roche | 30 | `quantite`, `teinte`, `epaisseur` |
| `neige` | toit, roche, sol, boiserie, vegetation | 45 | `quantite`, `paillettes`, `relief` |
| `sable` | sol | 21 | `teinte`, `rides`, `cailloux`, `relief` |
| `glace` | eau | 42 | `givre`, `fissures`, `teinte`, `relief` |
| `lave` | sol | 43 | `chaleur`, `croute`, `vitesse` |
| `panneaux` | mur | 24 | `teinte`, `lumieres`, `couleur`, `relief` |
| `ecailles` | creature | 25 | `taille`, `contraste`, `relief` |
| `tricot` | tissu | 26 | `mailles`, `relief` |

Les autres matières (`planches`, `bois-massif`, `ecorce`, `roche`, `rouille`, `herbe`, `terre`, `bitume`) servent aux effets écrits à la main : leur champ `effet` dit lequel, et elles n'ont pas d'effet à elles.

**Trois façons de s'en servir**

1. Comme effet : `{ "camera": "…", "effet": "brique", "parametres": { "usure": 0.7 } }` dans un plan. Choisir un plan caméra qui cadre la surface visée.
2. Dans un décor, en permanence et sous les effets : `ctx.habiller('mur:annexe', 'beton', { usure: 0.3 })`.
3. Dans un effet : `const pose = ctx.matiere('beton', { cible: 'mur' })`, puis `pose.dosage = dosage` et `pose.retirer()`.

**Cibles et étiquettes.** Une cible est un rôle (`'mur'` : tous les murs) ou `'role:etiquette'`. Le décor marque une surface avec `ctx.surface('mur', couleur, { etiquette: 'annexe' })`. Pour que les **effets** de matière visent des surfaces précises dans un décor : `cibles: { brique: ['mur:facade'], beton: ['mur:annexe'] }` dans le thème. L'effet reste un effet de rôle, avec un seul jeu de réglages par projet.

**Empilement.** Le `niveau` décide, pas l'ordre des plans : sous une matière de niveau supérieur (la peinture, 20, au-dessus de la brique, 16, et du béton, 17), une nouvelle matière ne se voit que par les trous. Sur `sol` et `eau`, les matières de niveau supérieur à la greffe (terrain et sol mouillé 15, eau 40) la recouvrent ; les brins d'herbe du terrain restent visibles à travers.

**Champs d'une matière**

| Champ | Contenu |
|---|---|
| `id`, `nom`, `motCle`, `explication` | comme pour un effet |
| `etiquettes` | mots-clés et ambiances en français, pour la recherche |
| `roles`, `cibles` | surfaces conseillées ; surfaces visées par défaut |
| `niveau`, `echelle`, `relief`, `glsl` | voir « Cuisson » et « Couche » |
| `photo` | à la place de `glsl` : nom d'une texture photo (voir « Textures photo ») ; seul le réglage `relief` agit |
| `parametres` | 2 à 4 curseurs ; le réglage `usure` arrive dans l'uniforme `uUsure`. Un réglage nommé `relief` (ou désigné par `parametreRelief`) règle la force du relief |
| `uniformes(valeurs, THREE)` | facultatif : calcule d'autres uniformes (`{ uNombre: 8 }`) |
| `couche` | facultatif : `teinte, garderRelief, impregnation, dessus, seuilDessus, variation` |
| `anime` | facultatif : partie lumineuse ou animée, sans lecture de texture. GLSL (ou fonction des réglages qui le renvoie) qui écrit `emission` (couleur linéaire) à partir de `masqueLumiere` (le `gLueur` cuit), `coul`, `u`, `t` (secondes), `fresnel` |
| `effet` | id d'un effet écrit à la main qui la montre déjà |
| `finesse` | facultatif : 0.5 = texture deux fois plus petite |

### Textures photo

Une texture `x` = `app/photos/x-couleur.jpg`, `x-relief.jpg` (rouge et vert = pente, convention OpenGL ; bleu = rugosité) et, pour une forme détourée, `x-opacite.jpg`. Images carrées, raccordables, 2048 px. Seulement du domaine public (CC0), avec l'origine notée dans `app/photos/SOURCES.md`.

- Matière : `photo: 'x'` dans la fiche (exemples : `ecorce-pin`, `sous-bois`).
- Feuilles détourées ou autre usage libre : `photos: ['x', { nom: 'y', opacite: true }]` dans le thème, puis `ctx.photo('y')` dans `construire`, qui renvoie `{ couleur, relief }` (exemple : `poursuite/jungle.js`).
- `creerMoteur` attend toutes les images avant de bâtir le décor. Ne jamais charger d'image à l'import d'un thème ou d'une matière : les outils les lisent aussi dans Node, sans `Image`.
- Les photos conviennent aux écorces, aux sols et aux feuilles détourées. Pour l'herbe, les haies et la mousse, les matières calculées sont plus belles.

### Exemple : une matière

```js
export default {
  id: 'damier',
  nom: 'Carrelage en damier',
  motCle: 'Procedural tiles',
  explication: 'Le code pose des carreaux de deux couleurs et creuse les joints.',
  etiquettes: ['carrelage', 'cuisine', 'rétro', 'damier'],
  roles: ['sol', 'mur'],        // surfaces conseillées
  cibles: ['sol'],              // visées par défaut (sinon : toutes les « roles »)
  niveau: 23,                   // ordre d'empilement, unique
  echelle: 1.6,                 // mètres couverts par la texture
  relief: 0.006,                // mètres correspondant à hauteur = 1
  parametres: [
    { id: 'teinte', nom: 'Rouge → bleu', min: 0, max: 1, pas: 0.05, defaut: 0.1 },
    { id: 'usure', nom: 'Usure', min: 0, max: 1, pas: 0.05, defaut: 0.4 },
  ],
  couche: { variation: 0.2 },
  glsl: `
uniform float uTeinte;          // le réglage « teinte » arrive dans uTeinte
uniform float uUsure;
void matiere(vec2 uv, out vec3 couleur, out float alpha, out float hauteur, out float rugosite) {
  vec2 x = uv * 8.0, f = fract(x);                                  // nombre pair de carreaux : raccord parfait
  float sombre = mod(floor(x.x) + floor(x.y), 2.0);
  float joint = smoothstep(0.012, 0.03, min(min(f.x, 1.0 - f.x), min(f.y, 1.0 - f.y)));
  float taches = bruitFin(uv, vec2(12.0));
  vec3 vif = mix(vec3(0.62, 0.16, 0.12), vec3(0.12, 0.24, 0.55), uTeinte);
  couleur = mix(vec3(0.88, 0.84, 0.74), vif, sombre) * (1.0 - uUsure * 0.45 * taches);
  couleur = mix(vec3(0.35, 0.32, 0.28), couleur, joint);
  alpha = 1.0;
  hauteur = joint * (0.8 + 0.2 * taches);
  rugosite = mix(0.9, 0.2 + 0.6 * uUsure * taches, joint);
}
`,
};
```

Pour un effet écrit à la main (géométrie, objets ajoutés, greffe), prendre `app/effets/bois.js` ou `eau.js` comme modèle, puis l'ajouter à `app/effets/index.js` et à la liste `effets` de chaque thème compatible.

## 7. Thèmes

Objet exporté par défaut :

| Champ | Contenu |
|---|---|
| `id`, `nom` | identifiant (nom du dossier) et nom affiché |
| `cameras` | `{ nomDeCamera: { nom, foyer, de: { position, cible, fov }, a: {…} } }` ; `a` facultatif. `foyer` facultatif, `[x, y, z]` : où se fait la mise au point en qualité « cinéma » (défaut : la cible) ; à donner quand la cible n'est pas sur le sujet. Lent mouvement de `de` vers `a` sur la durée du plan. `fov` = angle vertical (image en hauteur : environ 40) |
| `effets` | identifiants des effets compatibles, matières comprises |
| `cibles` | facultatif : `{ idDeMatiere: ['role' ou 'role:etiquette'] }`, surfaces visées par l'effet de cette matière dans ce décor |
| `projet` | projet par défaut |
| `nappesBrume` | facultatif : `[{ position, largeur, hauteur }]`, plans verticaux face à +z pour le brouillard |
| `neons` | facultatif : tubes lumineux `[{ a, b, couleur }]` (posés face à +z), entourés d'un halo par l'effet `lueur` |
| `reflets` | facultatif : 8 sources au plus `[{ a, b, couleur, force }]` reflétées par l'effet `mouille` (et, en couleurs, par `metal`) |
| `sol` | facultatif : `{ usures: [[x, z, rayon]], sansBrins: [[x, z, demiLargeur, demiProfondeur]], rayonBrins }` pour `terrain` ; `{ flaques: [[x, z, rayon]] }` pour `mouille` |
| `lueurs` | facultatif : lampes allumées par l'effet `lueur`, `[{ position, couleur, intensite, portee, halo, forceHalo, avance, positionHalo }]` (`halo` : diamètre en mètres ; `avance` : mètres dont le halo passe devant son support). Trois au plus |
| `cadreOmbres` | facultatif : `[x, z, côté]`, carré au sol couvert par l'ombre des recoins (défaut `[0, 0, 24]`) |
| `photos` | facultatif : textures photo demandées par `ctx.photo` (§6, « Textures photo ») |
| `vitrine` | facultatif : personnages et objets à montrer seuls dans la bibliothèque, `[{ id, nom, detail, objet, centre, recul(angle), angle, instant, actions, construire(ctx) }]` ; `objet: true` le range dans « Objets » ; `construire` renvoie `(t, action) => {}` (voir `poursuite/vitrine.js`) |
| `objets` | facultatif : objets montrés à leur place dans la bibliothèque, `[{ nom, centre: [x, y, z], recul, angle, haut }]` ; `recul` en mètres, `angle` en radians autour de l'objet (0 = depuis +z), `haut` = hauteur de la caméra par mètre de recul (défaut 0,16) |
| `construire(ctx)` | synchrone ; bâtit le décor ; renvoie `{ lumiereOmbre, animer(t), ombresMobiles, cadrer(camera, t) }`. Facultatifs : `ombresMobiles: true` recalcule les ombres à chaque image (personnages animés, coûteux) ; `cadrer` retouche la caméra après son placement (secousses) |

`ctx` d'un thème :

| | |
|---|---|
| `surface(role, couleur, { rugosite, metal, facettes, etiquette })` | matériau « jouet » uni, sur lequel les effets posent leurs couches |
| `habiller(cible, idDeMatiere, reglages, options)` | pose une matière en permanence (niveau 5, sous les effets ; `options` comme `matiere()` au §6) |
| `ajouter(geometrie, materiau, { position, rotation, echelle, ombre, recoit, dynamique, parent })` | ajoute un objet ; le rôle vient du matériau |
| `geo.boite(l, h, p, fil)` | boîte ; `fil` = axe des veines ('x', 'y', 'z') |
| `geo.rocher(alea, detail)`, `geo.branche(a, b, rayonA, rayonB, cotes)` | rocher à facettes ; tronc ou branche |
| `geo.uvMetres(geometrie, fil)` | coordonnées de texture en mètres pour toute autre géométrie |
| `photo(nom)` | textures `{ couleur, relief }` d'une photo déclarée dans `photos` |
| `materiau(materiauThree, role)` | matériau libre (vitre lumineuse…), relié à la brume |
| `ciel({ haut, horizon, lune: { position, rayon } })` ou `ciel({ haut, horizon, soleil: { position, rayon, couleur } })` | dôme du ciel et astre ; la nuit (étoiles) = pas de `soleil` et `haut` sombre |
| `alea(graine)` | `alea()` dans [0, 1[, `alea.entre(min, max)` |
| `THREE, scene, qualite` | lumières à ajouter directement à `scene` |

- Les textures utilisent l'attribut `uvm` (mètres), pas `uv`. `ajouter` le crée au besoin.
- Les objets immobiles sont fusionnés par matériau. Un objet qui bouge : `dynamique: true` (et il n'a d'ombre juste que si le thème redemande les ombres : mettre `ombre: false`).
- `lumiereOmbre` : la seule lumière à ombres (le moteur règle sa résolution) ; définir le cadre `shadow.camera`.
- Le décor doit être plaisant en couleurs unies : silhouette, proportions, rien qui flotte ni se traverse.
- Vitres et lampes (rôle `vitre`) : la couleur du matériau est l'état éteint, sans `emissive`. L'effet `lueur` les allume selon `materiau.userData.lueur = { couleur, force }` (`false` : la vitre reste éteinte). Le vacillement est géré par l'effet.
- Eau (rôle `eau`) : une surface horizontale à peine au-dessus du sol.
- De jour (ciel avec `soleil`), `lueur`, `eau` et `brouillard` s'adoucissent d'eux-mêmes.
- Parties mobiles : grouper, souder avec `geo.fusionner(groupe)` à l'origine, puis marquer les maillages `dynamique` (voir `themes/ile`).
- Outils communs aux décors : `themes/outils.js` (`lisser`, `peau`, `ombreContact`).
- Deux croisillons ou planches qui se croisent : faces avant à des profondeurs différentes, sinon l'image scintille.

### Personnages animés : le décor `poursuite`

`app/themes/poursuite/` raconte une histoire au lieu de montrer des effets avant/après : un tyrannosaure court après un enfant pour lui rendre son doudou.

- `modelage.js` : tubes souples redessinés à chaque image (`souple`, corps et membres), pièces soudées avec une couleur par sommet (`souder`, `peinte`), genou à deux os (`plier`), trajet d'un pied (`foulee`). `dino.js`, `enfant.js` : chacun une fonction `poserA(t, attitude)`.
- `visage.js` : la tête de l'enfant. `poserVisage({ peur, ouvre, clin, rx, ry, ballotte })` règle ensemble paupières, sourcils et bouche ; `peur` va de 1 (crie) à 0 (sourit) sans saut. Tout ce qui touche la peau se place avec `surface(x, y, hauteur)`.
- Les coureurs restent près de l'origine et avancent vers +z ; `jungle.js` fait défiler une bande de 40 m raccordée. Le côté +x est dégagé jusqu'à 9 m pour les caméras de côté.
- La phase des pas dépend de la distance parcourue, pas du temps : les pieds ne glissent pas, même au freinage.
- L'action est écrite en secondes de vidéo (`HISTOIRE`, `ECARTS` dans `theme.js`). Changer la durée d'un plan décale les images par rapport à l'action.

### Exemple complet : `app/themes/clairiere/theme.js`

```js
export default {
  id: 'clairiere',
  nom: 'Clairière',
  cameras: { large: { nom: 'Plan large', de: { position: [2, 2.5, 13], cible: [0, 1.5, 0], fov: 40 }, a: { position: [0, 2.5, 12], cible: [0, 1.5, 0], fov: 40 } } },
  effets: ['bois', 'brouillard'],
  projet: {
    version: 1, theme: 'clairiere', format: { largeur: 1080, hauteur: 1920, ips: 30 },
    plans: [
      { duree: 3, camera: 'large', texteHaut: 'La clairière' },
      { duree: 4, camera: 'large', effet: 'bois', texteHaut: 'Le bois' },
    ],
    audio: { voix: null, musique: null, volumes: { voix: 1, musique: 0.35 } },
  },
  construire(ctx) {
    const { THREE, geo, ajouter, surface, scene } = ctx;
    const sol = new THREE.PlaneGeometry(60, 60);
    sol.rotateX(-Math.PI / 2);
    ajouter(geo.uvMetres(sol, 'z'), surface('sol', '#46654c'), { ombre: false });
    ajouter(geo.boite(2, 2, 2), surface('mur', '#b07a4f'), { position: [0, 1, 0] });
    ajouter(geo.rocher(ctx.alea('rocher')), surface('roche', '#757d92', { facettes: true }), { position: [2, 0.3, 1], echelle: [0.6, 0.5, 0.6] });
    ctx.ciel({ haut: '#0b1233', horizon: '#364a86', lune: { position: [-17, 15, -55], rayon: 2.6 } });
    scene.add(new THREE.HemisphereLight('#8aa0dc', '#4a3636', 1.75));
    const lune = new THREE.DirectionalLight('#b4c8ff', 2.3);
    lune.position.set(7, 9, 14);
    Object.assign(lune.shadow.camera, { left: -8, right: 8, top: 8, bottom: -8, near: 1, far: 40 });
    scene.add(lune);
    return { lumiereOmbre: lune, animer(t) {} };
  },
};
```

Puis : l'ajouter à `app/themes/index.js`.

## 8. Export (HyperFrames 0.10.60)

`serveur/export.mjs` rend un projet enregistré dans `projets/<id>/_rendu/` (effacé ensuite) : copie d'`app/`, page `index.html` tirée de `outils-export/composition.html`, puis `hyperframes render` avec un seul worker, `--browser-gpu` (nouvel essai en `--no-browser-gpu` si aucune image n'a pu être filmée) et l'encodeur x264.

- Page de composition : même moteur, qualité choisie dans la page par `qualiteVideo` (§3), projet inscrit en JSON dans la page. `data-duration` = somme des plans ; `data-no-timeline` évite que le rendu attende une timeline. L'image suit l'évènement `hf-seek`.
- Son : ajouté après le rendu par FFmpeg. Voix et musique aux volumes du projet (défaut 1 et 0,35), partent à 0 s, ne bouclent pas, coupées à la fin de la vidéo avec un fondu de 0,8 s au plus. AAC 48 kHz. Sans son, le MP4 n'a pas de piste audio.
- Sortie : `videos/<nom du projet> <AAAA-MM-JJ>.mp4`, puis ` (2)`, ` (3)`… ; jamais d'écrasement.
- Journal du dernier export d'un projet : `projets/<id>/dernier-export.log`.
- Outils : HyperFrames dans `outils-export/node_modules`, navigateur de rendu dans `outils-export/hf-cache`, réglages dans `outils-export/hf-config`. Toujours `DO_NOT_TRACK=1`, sans télémétrie ni mise à jour (`serveur/commun.mjs`). Ne pas utiliser `hyperframes init`, `skills add` ni `skills update`.
- Installation : `installer.bat` → `serveur/installer.mjs` (journal : `outils-export/installation.log`).
- Sur un disque virtuel en mémoire, le serveur de rendu peut échouer (`EISDIR … realpath`) : placer l'atelier sur un disque ordinaire.

## 9. Serveur local : API utilisée par l'interface

Un projet enregistré = dossier `projets/<id>/` avec `projet.json` (`{ nom, projet }`) et `audio/`. Les MP4 vont dans `videos/`. `<id>` : lettres minuscules, chiffres et tirets.
Ids réservés de Windows (`con`, `nul`…) refusés ; 64 caractères au plus. Le serveur (port 8840, sinon un voisin libre) n'écoute que sur 127.0.0.1.
Réponses en JSON. En cas d'échec : code HTTP 4xx/5xx et `{ "erreur": "phrase en français" }`. Toute requête qui modifie quelque chose doit venir de la page elle-même (en-têtes `Host` et `Origin` locaux).

| Requête | Effet et réponse |
|---|---|
| `GET /api/etat` | `{ pret, manquant: [{ quoi, commentFaire }] }` : l'export est-il possible sur ce PC |
| `GET /api/projets` | `[{ id, nom, theme, modifie }]`, le plus récent d'abord ; `modifie` = date ISO 8601 |
| `GET /api/projets/<id>` | `{ id, nom, projet }` |
| `PUT /api/projets/<id>` | corps `{ nom, projet }` ; crée ou remplace ; `{ id }` |
| `DELETE /api/projets/<id>` | déplace le dossier dans `projets/_corbeille/` ; `{ ok: true }` |
| `POST /api/projets/<id>/audio?type=voix&nom=<fichier>` | `type` : `voix` ou `musique` ; corps = octets du fichier ; `{ chemin }` à ranger dans `projet.audio` |
| `GET /api/projets/<id>/audio/<fichier>` | le son, avec prise en charge de `Range` |
| `POST /api/projets/<id>/export?qualite=auto` | lance l'export du projet enregistré ; `qualite` facultatif : `auto` (défaut), `export`, `cinema` ; `{ tache }` ; 409 si un export tourne déjà |
| `GET /api/export` | l'export en cours, sinon le dernier terminé depuis l'ouverture du serveur : `{ tache, projet, etat, progression, message, fichier }`, ou `null` |
| `GET /api/export/<tache>` | `{ etat, progression, message, fichier }` ; `etat` : `encours`, `fini`, `erreur`, `annule` ; `progression` de 0 à 1 |
| `DELETE /api/export/<tache>` | annule |
| `POST /api/ouvrir-videos` | ouvre le dossier `videos/` dans l'Explorateur |

### Formats de son et limites

| | |
|---|---|
| Formats de son acceptés | webm, ogg, opus, wav, mp3, m4a (contenu vérifié avec ffprobe) |
| Taille d'un son | 200 Mo au plus |
| Taille d'un projet (`PUT`) | 1 Mo au plus |
| Nombre de plans | 1 à 100 |
| Durée | chaque plan > 0 ; vidéo de 10 minutes (600 s) au plus |
| `nom` du projet | 1 à 100 caractères |
| Volumes | 0 à 1 |

- Chaque envoi crée un fichier `audio/<type>-<horodatage>-<hasard>.<ext>` (extension tirée de `nom`) et ne touche pas aux précédents. Le projet doit déjà être enregistré. `projet.audio` vaut `null` ou un chemin `audio/…` de cette forme (ou `audio/<type>.<ext>`).
- À l'ouverture, le serveur efface les sons que leur `projet.json` ne cite pas et qui n'ont pas été modifiés depuis 24 h.
- Export : il continue quand l'onglet est fermé ; fermer la fenêtre du serveur l'arrête. 400 si un son cité est introuvable, 503 s'il manque un outil. `DELETE` d'un projet en cours d'export : 409. `fichier` vaut `videos/<nom>.mp4` (`null` tant que l'export n'est pas fini). Les tâches sont oubliées à l'arrêt du serveur.

## 10. Ligne de commande (`outils/atelier.mjs`), pour piloter l'atelier avec un LLM

`node outils/atelier.mjs <commande>` depuis n'importe quel dossier (PowerShell ou Git Bash ; guillemets autour du chemin, qui contient un espace). Sans argument : l'aide complète. Aucune dépendance propre : le navigateur et `puppeteer-core` sont ceux de `outils-export` (absents : `node serveur/installer.mjs`).

Marche à suivre : `catalogue` → `nouveau` → modifier `projets/<id>/projet.json` → `verifier` → `planche` / `avant-apres` (les regarder) → `voir` (la personne valide) → `exporter`.

`<projet>` = identifiant de `projets/`, ou chemin d'un JSON (`{ nom, projet }` ou le projet seul ; les sons sont cherchés à côté du fichier).

| Commande | Effet |
|---|---|
| `catalogue [mots…] [--theme id]` | décors (caméras, effets, caméra conseillée), effets et matières avec rôles, réglages bornés, mot-clé, étiquettes ; lus dans le code |
| `nouveau <id> --theme <id> --nom "…"` | crée le projet depuis l'exemple du décor ; n'écrase jamais |
| `verifier <projet>` | erreurs et avertissements (ci-dessous) |
| `verifier-code` | interdits du §2 dans `moteur`, `themes`, `effets`, `matieres` ; inscriptions, champs et réglages des effets, matières et décors ; projets d'exemple |
| `planche <projet> [--images 16] [--de s] [--a s]` | `planche.jpg`, 2000 px de côté au plus, 1 à 48 instants légendés |
| `image <projet> --t <s>` | `image-<t>s.png`, 1080×1920 |
| `avant-apres <projet>` | `avant-apres.jpg` : chaque effet sans puis avec, même instant et même caméra, les autres effets inchangés |
| `mesurer <projet|décor>` | appels de dessin et triangles au pire instant (sans les textes ni le calcul unique des ombres), console, déterminisme. Un décor : son exemple complété par tous ses effets |
| `matiere <id> [--regler nom=valeur]` | `matiere.png`, capture de `galerie.html?matiere=<id>&image=1` |
| `voir [projet|décor] [--sans-ouvrir]` | ouvre `voir.html` dans le navigateur ; sans cible : la liste de toutes les vidéos (c'est ce que lance `visionneuse.bat`). Réutilise l'atelier de ce dossier, sinon démarre `serveur.mjs` sans fenêtre et indique son processus |
| `exporter <id>` | MP4 dans `videos/` (mêmes fonctions que l'interface), contrôle ffprobe et `planche-video.jpg` tirée du MP4 |

**Sorties.** Première ligne `OK` ou `ÉCHEC`, puis une ligne par problème (`ERREUR|ATTENTION où : quoi → comment corriger`), des informations et `Fichier : <chemin absolu>`. Code de sortie 0 sans erreur (même avec des avertissements), sinon 1. `--json` partout : un objet `{ ok, commande, erreurs: [{ ou, quoi, corriger }], avertissements, fichiers, infos, … }`. Les images vont dans `apercus/<projet>/`, dossier jetable ; chaque commande remplace ses propres fichiers (une commande à la fois par projet). `planche`, `image`, `avant-apres`, `mesurer` et `exporter` refusent un projet en erreur.

**`verifier`.** Erreurs : version, format, décor, caméra ou effet inconnu ; effet incompatible avec le décor ; effet cité par deux plans ; `parametres` sans effet, réglage inconnu ou hors bornes ; durée ≤ 0, plus de 100 plans ou de 600 s ; nom, volume, chemin de son refusé, son introuvable. Avertissements : champ de plan inconnu ; texte sur plus de 2 lignes ou mot plus large que l'écran (mesurés avec `moteur/textes.js`) ; plus de 20 caractères par seconde (titre + bas, sur la durée du plan moins 0,3 s) ; effet transformé dans un plan de moins de 3 s ; vidéo hors de 15 à 60 s ; premier plan sans texte.

**`mesurer`.** Déterminisme : huit instants au plus, dessinés dans l'ordre puis revus après des sauts ; jusqu'à 100 pixels différents sur 2 073 600 sont tolérés (bruit connu de l'anticrénelage). Avertissement au-delà de 300 appels ou 1 500 000 triangles par prise en « cinéma », de 40 appels ou 120 000 triangles en `export`. La vitesse d'un PC à carte dédiée ne dit rien d'une puce Intel.

**Qualité.** `planche`, `image`, `avant-apres`, `mesurer` et `exporter` acceptent `--qualite cinema` ou `--qualite export`. Par défaut : le choix automatique du §3, donc les images de contrôle ressemblent à la vidéo exportée sur ce PC.

**Rendu.** Un navigateur par commande, toujours refermé ; aucun port ouvert (les fichiers d'`app/` sont lus sur le disque). Puce graphique si elle répond, sinon rendu logiciel (beaucoup plus lent : la sortie l'indique par « logiciel »).

**Un seul export à la fois**, interface et ligne de commande confondues : verrou `projets/_export.lock` (`serveur/export.mjs`), ignoré si son processus n'existe plus. Un serveur démarré avant ce code ne le connaît pas : le redémarrer.
