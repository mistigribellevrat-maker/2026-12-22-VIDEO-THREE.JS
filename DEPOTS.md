# Dépôts GitHub repérés

Fiches lues le 22 décembre 2026. Aucun code essayé ni installé. Licence MIT sauf mention contraire. Les étoiles sont arrondies.

## À utiliser

| Dépôt | Ce qu'il apporte | Limite |
|---|---|---|
| [threejs-cinematic-skill-for-agents](https://github.com/michaelheina/threejs-cinematic-skill-for-agents) (400) | Effets d'image « cinéma » pour Three.js : flou d'arrière-plan, halo, ombres de contact, flou de mouvement, étalonnage | Trop lourd pour le portable. Source d'idées pour la qualité « cinéma », pas à installer. |
| [cinematic-3d-video](https://github.com/cumalibilgic/cinematic-3d-video) (40) | Guide de mise en scène : cadrages, coupes, rythme, lumière (`references/cinematography.md`). Même règle que l'atelier : l'image dépend seulement du temps. | A son propre système de rendu : s'en inspirer, ne pas l'installer. |
| [threejs-procedural-animals](https://github.com/majidmanzarpour/threejs-procedural-animals) (90) | 24 animaux animés, tout en code | Avance pas à pas (`update(dt)`) : à adapter à l'export image par image. Pas de dinosaure. |
| [ez-tree](https://github.com/dgreenheck/ez-tree) (1 900) | Arbres variés et reproductibles, avec niveaux de détail | Alourdit le décor : à mesurer. |

## Textures

| Source | Ce qu'elle apporte | Limite |
|---|---|---|
| [ambientCG](https://ambientcg.com) | Textures photo avec relief et rugosité : écorces, sols, mousses, feuilles détourées. Domaine public (CC0), redistribution permise. | Environ 35 Mo par texture en 2K, tous formats compris ; 3 images sur 11 suffisent. |
| [Poly Haven](https://polyhaven.com) | 877 textures et 522 modèles 3D (fougères, arbres, rochers). Domaine public (CC0). | Pas de feuilles détourées repérées. |
| Comfy Tatami (Comfy-Org, sur Hugging Face) | Crée une texture complète à partir d'un texte ou d'une photo, dans ComfyUI. Licence Apache 2. | 30 Go pour « photo → texture », 79 Go pour « texte → texture ». Sorti le 16 décembre 2026, non essayé. |
| [polyplant](https://github.com/henry-luo/polyplant) (1) | 978 plantes pour Three.js, exportables | Très récent, un seul vote : à examiner avant usage. |

Trois textures sont intégrées à l'atelier (`app/photos/SOURCES.md`) : une écorce, un sol de sous-bois et des feuilles en cœur. Pour l'herbe et la mousse, les matières calculées de l'atelier restent meilleures.

## Écartés

| Dépôt | Ce que c'est | Pourquoi |
|---|---|---|
| [claude-animated-shorts](https://github.com/mromidev/claude-animated-shorts) (7 500) | Histoires courtes verticales, personnages plats en 2D dans un monde en 3D | Autre style et autre système de rendu (Remotion) |
| [explainer-video](https://github.com/doorlessai/explainer-video) (5 300) | 132 modèles de vidéos explicatives | Imite le style de chaînes YouTube connues ; environ 300 Mo |
| [claude-animation-skills](https://github.com/artemnovitckii/claude-animation-skills) (3 600) | Seize styles d'animation pour vidéos verticales | Surtout testé sur Mac et Linux ; styles Minecraft, Roblox, Sims, alors que l'atelier ne reprend aucun jeu existant |
| [CHORD](https://github.com/ubisoft/ubisoft-laforge-chord) (250) | Textures complètes par IA, par Ubisoft | Licence réservée à la recherche |
| [tree.js](https://github.com/Casmo/tree.js) (100) | Arbres pour Three.js | Demande WebGPU, que l'atelier n'utilise pas |
| [ZzFX](https://github.com/KilledByAPixel/ZzFX) | Bruitages créés par le code | Sons « jeu vidéo rétro », qui ne conviennent pas |
