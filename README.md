# Châtellenie

Jeu de construction de château fort en 3D isométrique, avec visite à pied, dans l'esprit des châteaux
philippiens du XIIIe siècle. WebGL2, sans bibliothèque externe.

## Lancer le jeu

Le jeu charge des fichiers : il faut un petit serveur local.

    python -m http.server 8000

puis ouvrir http://localhost:8000. GitHub Pages convient aussi.

## Contenu

- `index.html` : page, styles et interface
- `js/moteur.js` : rendu PBR (ombres douces, occlusion ambiante, HDR), géométrie, chargement
- `js/monde.js` : relief, plan du château, collisions, chemins, maillages
- `js/passages.js` : cages d'escalier, couloirs, galeries sur arcades, accès au chemin de ronde, empilement
- `js/blason.js` : héraldique, dessin de l'écu et blasonnement
- `js/heros.js` : le joueur à pied, corps visible, équipement (protection, vitesse, vision), frappe, parade et tir à l'arc
- `js/jeu.js` : économie, outils, interface, visite à pied, sauvegarde
- `assets/` : textures (albédo et rugosité, normales, occlusion et relief) et modèles
- `atelier/` : scripts qui produisent les textures (`tex.py`, `pack.py`) et les modèles dans Blender (`kit.py`)

## Commandes (ordinateur)

- Molette : zoom. Clic droit et glisser : tourner et incliner la vue. ZQSD ou flèches : se déplacer
- R : pivoter le bâtiment. Suppr : démolir la sélection. Ctrl+Z, Ctrl+Y : annuler, rétablir
- À pied : ZQSD, souris, Maj pour courir, E pour agir, I pour s'équiper, clic gauche (ou F) pour frapper ou bander l'arc,
  clic droit (ou C) pour parer avec l'écu, Échap pour sortir

## Densifier un petit château

- Avec un outil de pièce, toucher une pièce existante pose la nouvelle au-dessus (4 niveaux au plus)
- La cage d'escalier (4 x 4 m) dessert les pièces et couloirs accolés, qui n'ont plus besoin de leur propre escalier
- Le couloir et la galerie sur arcades se tracent d'un bâtiment ou d'une muraille à l'autre
- Une porte s'ouvre d'elle-même sur le chemin de ronde quand un étage arrive à sa hauteur (souvent 3 niveaux pour une courtine)

## Vérifier les shaders

Chrome sous Windows compile les shaders avec Direct3D, plus strict que Linux ou macOS : dans le GLSL, ne pas mêler entiers et réels
dans un même vecteur (`vec3(s, 0., 0.)` et non `vec3(s, 0, 0)`), sinon la 3D reste vide.

## Prévu

Vagues d'assaillants (tower defense) : portées, résistances et trajet d'assaut sont déjà calculés.
L'armure est chiffrée (`protection()`, `pare()` dans `js/heros.js`) mais ne sert pas encore : il n'y a ni ennemi ni dégât.
