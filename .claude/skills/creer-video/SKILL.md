---
name: creer-video
description: Transformer une idée en vidéo verticale avec l'Atelier 3D (découpage, projet, images de contrôle, validation, export). À utiliser dès que l'utilisateur donne une idée de vidéo, demande une nouvelle vidéo ou un nouveau décor animé, ou veut retoucher une vidéo existante.
---

# Une idée → une vidéo

Le résultat attendu : une vidéo drôle, claire au premier regard, belle en plein écran sur un téléphone. Contrat technique : `FORMATS.md` (§4 projet, §7 décors, §10 commandes).

## 1. Choisir la voie

`node outils/atelier.mjs catalogue` montre ce qui existe.

| L'idée | La voie |
|---|---|
| « avant/après », montrer une technique ou une matière | un projet sur `cabane`, `garage` ou `ile` : du JSON, pas de code |
| la course du dinosaure et de l'enfant, autres textes ou autre montage | un projet sur `poursuite` ; l'action est minutée dans `theme.js`, changer une durée la décale |
| une autre histoire, d'autres personnages, un autre lieu | un nouveau décor : modèle `app/themes/poursuite/` (personnages) ou `ile/` (lieu) |

Un nouveau décor demande beaucoup plus de travail qu'un projet : le dire avant de commencer.

## 2. Écrire le découpage avant de coder

Un tableau montré à l'utilisateur : plan, durée, cadrage, ce que le plan raconte, titre, texte du bas. Puis avancer, sans attendre s'il a demandé la vidéo directement.

- **Une idée, une chute.** La fin donne une raison de revoir le début.
- **La première demi-seconde bouge déjà** et montre le sujet. Pas de plan d'introduction.
- **20 à 32 s**, 7 à 10 plans. 2 à 3 s pour un plan à lire, 1 à 1,5 s pour un détail sans texte, le plus long pour la fin. Un plan avec un effet : 3 s au moins.
- **Durées en images entières** : multiples de 0,1 s à 30 i/s.
- **Textes** : 6 mots au plus par ligne, 22 caractères en haut, 40 en bas. Le texte ajoute une blague à l'image, il ne la décrit pas. Français, sans jargon, aucune marque.

## 3. Cadrer

- Un seul sujet par plan, entre le tiers et la moitié de la hauteur.
- La caméra bouge toujours, lentement (`de` → `a`). Elle est déjà en mouvement à la coupe ; seul le dernier plan se pose.
- À chaque coupe, changer nettement : sujet deux fois plus grand ou plus petit, ou angle tourné de 30° au moins. Un petit changement ressemble à une erreur.
- Couper sur l'action : un pied qui frappe, une gueule qui s'ouvre.
- `fov` de 30 à 40. Plus large seulement pour rendre quelqu'un immense.
- Rien d'important dans les 10 % du haut ni les 15 % du bas (boutons des applications), ni sous les textes.
- **Mise au point** : la qualité « cinéma » floute ce qui est loin du point visé. Si `cible` tombe dans le vide entre deux personnages, donner `foyer: [x, y, z]` à la caméra, sur le visage à regarder.

## 4. Limites techniques

L'image à t dépend seulement de (projet, t) : aucun hasard, aucune horloge, aucune valeur gardée d'une image à l'autre.

| | Export sur carte dédiée (« cinéma ») | Aperçu ou export sans carte dédiée |
|---|---|---|
| Appels de dessin | 300 | 40 |
| Triangles | 1 500 000 | 120 000 |
| Lumières | une à ombres, trois ponctuelles | pareil |

Une vidéo qui dépasse la colonne de droite n'est pas pour le portable : le dire. « Cinéma » ajoute seul le flou d'objectif et de mouvement, les ombres de contact, la lumière renvoyée et le halo : ne pas les imiter dans un décor. Il ne sauve pas un modèle pauvre : les facettes visibles et les surfaces unies restent à corriger dans le décor.

## 5. Le son

Pas de bruitages rétro (bips, console, ZzFX) : l'utilisateur les refuse. Musique et ambiance : voir `projets/dino-doudou/bande-son.mjs`, qui cale les sons sur l'action. Une musique plus courte que la vidéo ne boucle pas.

## 6. Contrôler soi-même, avec les yeux

1. `node outils/atelier.mjs nouveau <id> --theme <décor> --nom "…"`, puis modifier `projets/<id>/projet.json`.
2. `verifier <id>` : zéro erreur. Nouveau décor : aussi `verifier-code` et `mesurer <décor>`.
3. `planche <id>`, et **regarder l'image**. L'histoire se comprend-elle sans le son ? Un membre traverse-t-il un objet ? Le texte cache-t-il un visage ?
4. `image <id> --t <s>` pour les deux ou trois plans clés à taille réelle, et de part et d'autre des coupes. La commande remplace l'image précédente : la regarder avant d'en demander une autre.
5. Corriger, recommencer. Ne montrer à l'utilisateur que ce qui tient debout.

Aucune vidéo d'essai : `projets/` et `videos/` contiennent son travail.

## 7. Faire valider, puis exporter

1. `node outils/atelier.mjs voir <id>` ouvre la visionneuse. L'utilisateur note ses remarques et les colle ici (« Copier pour Claude »).
2. Appliquer les remarques, recontrôler les plans touchés.
3. Quand il est d'accord : `node outils/atelier.mjs exporter <id>` (environ 1 min 50 pour 28 s sur la RTX 4090). Le MP4 est contrôlé et une planche en est tirée : la regarder.
4. Donner le chemin du MP4, un titre, une description courte, 3 à 5 mots-dièse, et le bilan des tokens.
