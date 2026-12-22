# Atelier 3D

Application locale qui fabrique des vidéos verticales (1080×1920, 30 i/s) avec Three.js : un décor « jouet » se transforme effet par effet (avant/après, un gros plan chacun), avec textes, voix et musique, puis sort en MP4. Répondre en français.

**Pour qui** : un débutant. **Deux machines** : un PC à carte graphique dédiée (RTX 4090, 24 Go), où se fabriquent les vidéos en qualité « cinéma » ; un portable à puce Intel intégrée (16 Go de mémoire), qui exporte en qualité simple. Le choix est automatique. La fluidité constatée sur la 4090 ne prouve rien pour le portable : seul le bouton « Mesurer » (lien « Test de vitesse » de l'atelier, `app/apercu.html`), lancé sur le portable, fait foi.

## Où regarder
| Besoin | Fichier |
|---|---|
| Contrat du moteur, des effets, des thèmes, des projets, de l'export et de l'API | `FORMATS.md` : **à lire avant de coder, à tenir à jour** |
| Fabriquer une vidéo à partir d'une idée | skill `creer-video` (`.claude/skills/`) |
| Moteur (scène, chronologie, caméra, textes, matières, ciel, brume) | `app/moteur/` |
| Qualité « cinéma » (flous, ombres de contact, halo) | `app/moteur/cinema.js`, `FORMATS.md` §3 |
| Effets (un fichier chacun, inscrits dans `index.js`) | `app/effets/` |
| Décors (`cabane`, `garage`, `ile`, `poursuite`, inscrits dans `index.js`) | `app/themes/<id>/theme.js` |
| Interface | `app/index.html`, `app/interface/` |
| Matières (textures), une fiche chacune ; galerie pour les voir | `app/matieres/`, `app/galerie.html` |
| Textures photo (domaine public seulement, origines notées) | `app/photos/`, `app/photos/SOURCES.md`, `FORMATS.md` §6 |
| Ligne de commande pour un LLM (aide : `node outils/atelier.mjs`) | `outils/`, `FORMATS.md` §10 |
| Visionneuse : regarder et noter des remarques avant l'export | `app/voir.html`, `voir.css`, `voir.js` |
| Style de la visionneuse et de la bibliothèque (clair, façon Apple ; bleu pour agir, rouge réservé aux remarques) | `app/voir.css` |
| Bibliothèque : personnages, décors, objets, textures, effets (lien dans la visionneuse) | `app/bibliotheque.html`, `bibliotheque.js` ; un nouveau décor y déclare `objets` et `vitrine` (`FORMATS.md` §7) |
| Serveur, projets, export, installation | `serveur.mjs`, `serveur/` |
| Page filmée et outils d'export (HyperFrames 0.10.60, version figée) | `outils-export/` |
| Dépôts GitHub utiles ou écartés, et pourquoi | `DEPOTS.md` |
| Textes destinés au débutant | `MODE-EMPLOI.md`, `INSTALLATION.txt` |

`projets/` et `videos/` contiennent le travail de l'utilisateur : ne jamais les vider. N'y retirer que ses propres essais.

## Commandes
- Ouvrir : `lancer.bat`, ou `node serveur.mjs --ouvrir` (port 8840, ou un port voisin s'il est pris ; 8765 est celui d'une autre application du PC). Pour un essai : variable `PORT`, sans `--ouvrir`.
- Regarder les vidéos : `visionneuse.bat`, ou `node outils/atelier.mjs voir [projet|décor]` ; démarre au besoin l'atelier sans fenêtre (il reste actif jusqu'à l'arrêt du PC ; après une modification du serveur, arrêter ce processus node).
- Installer les outils d'export : `installer.bat`, ou `node serveur\installer.mjs`.
- Après une modification de `serveur.mjs` ou `serveur/` : fermer la fenêtre noire et relancer. Pour `app/`, recharger la page suffit.

## Règles
- **Le dépôt GitHub est public** : aucun nom, âge, adresse e-mail, chemin personnel ni voix enregistrée dans les fichiers suivis. `.gitignore` écarte vidéos, aperçus, sons et outils d'export.
- **L'image à l'instant t est une fonction pure de (projet, t).** Dans le moteur, les thèmes et les effets : pas de `Math.random`, `Date`, `performance.now` ni `requestAnimationFrame`. L'export demande les images une par une. L'aperçu et l'export utilisent le même moteur.
- Three.js 0.188.0 en WebGL, copié dans `app/lib/`. Ni WebGPU, ni framework, ni bundler, ni CDN : l'atelier marche sans internet.
- Textures calculées au chargement, ou photos CC0 de `app/photos/` ; en continu seulement eau, brume, lumière. Une seule lumière à ombres, trois lampes ponctuelles au plus, pas de second rendu de la scène ni de post-traitement hors de `cinema.js`.
- Budget par décor, tous effets actifs. Vidéo faite sur la 4090 : 300 appels de dessin et 1 500 000 triangles. Décor destiné aussi au portable : 40 appels et 120 000 triangles ; la cabane, l'île (45 appels) et surtout la poursuite (139 appels, 1 400 000 triangles) le dépassent. Dans les deux cas, 4 couches de matière par rôle.
- Un effet vise un **rôle** (mur, roche, sol…), jamais un objet d'un thème précis.
- Serveur Node sans dépendance, sur 127.0.0.1 seulement. Garder les contrôles d'`Host`, d'`Origin` et de chemins.
- HyperFrames : jamais `init`, `skills add` ni `skills update` (ils écrivent dans tout le profil utilisateur). Toujours sans télémétrie : passer par `environnement()` de `serveur/commun.mjs`.
- Chemins relatifs, et guillemets dans les `.bat` : le dossier est copié sur un autre PC et son nom contient un espace.
- Textes à l'écran : français, courts, drôles, sans jargon. Le mot-clé anglais de l'effet reste affiché en badge. Aucune marque ni élément d'un jeu existant.

## Ajouter un décor
1. Lire `FORMATS.md` §5 à §7 et prendre `app/themes/garage/theme.js` ou `ile/theme.js` comme modèle.
2. L'état jouet doit déjà être joli. Prévoir au moins 6 effets pertinents, un plan caméra par effet et un projet d'exemple de 25 à 32 s.
3. L'inscrire dans `app/themes/index.js` : l'interface l'affiche toute seule.
4. Si une matière manque, ajouter une fiche dans `app/matieres/` plutôt qu'un cas particulier dans le thème.

## Vérifier avant de livrer
- Regarder de vraies images : une planche d'environ 16 instants dans la qualité de la vidéo (choix automatique), et l'avant/après de chaque effet.
- Console du navigateur sans erreur ni avertissement ; changement de décor et Ctrl+Z dans l'interface.
- Aucune vidéo ni aucun projet d'essai dans `projets/` ou `videos/` : vérifier avec des images fixes, dans un dossier temporaire. L'export se contrôle avec ffprobe (1080×1920, 30 i/s, durée, son) sur les vidéos que l'utilisateur a demandées.
- Navigateur de test : Playwright installé dans le scratchpad, avec un `chromium_headless_shell` de `%LOCALAPPDATA%\ms-playwright` (`executablePath`) et les options `--use-angle=d3d11 --enable-gpu`.
- Travailler sur un disque ordinaire : sur le disque virtuel `R:`, le rendu HyperFrames échoue (`EISDIR … realpath`).
- AVG peut bloquer `installer.bat` (`IDP.HELU.PSD11`) et figer un test lancé depuis un script. Ne pas désactiver l'antivirus : tester avec `node serveur\installer.mjs`.

## Refaire le zip à distribuer
`ATELIER-3D.zip` est à régénérer après chaque modification livrable. Il contient un dossier `ATELIER-3D` avec : `app`, `outils`, `serveur`, `serveur.mjs`, `lancer.bat`, `visionneuse.bat`, `installer.bat`, `INSTALLATION.txt`, `MODE-EMPLOI.md`, `FORMATS.md`, `A_PROPOS.md`, et de `outils-export` seulement `package.json`, `package-lock.json`, `composition.html`. Jamais `node_modules`, `hf-cache`, `projets`, `videos` ni `apercus` (images jetables des outils). L'extraire ensuite dans un dossier neuf et y lancer l'installation.

## Limites connues
- Un modèle IA chargé dans ComfyUI (21 Go sur 24) porte le démarrage d'un rendu de 3 secondes à 2 ou 3 minutes : le décharger avant d'exporter.
- Vitesse sur le portable non mesurée ; micro réel et installation de Node et FFmpeg par `winget` non testés.
- Une musique plus courte que la vidéo ne boucle pas.
- Garage : le sol mouillé peut refléter un néon que la voiture devrait cacher.
- Hors de l'application : publication automatique, sous-titres mot à mot. Personnages animés : seulement ceux du décor `poursuite` (`FORMATS.md` §7). La mise en ligne se fait à la main.
