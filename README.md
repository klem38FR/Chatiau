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
- `js/relief.js` : modèles de cartes, terrassement, falaises, semis d'arbres et de rochers
- `js/creneaux.js` : parapets, merlons, mâchicoulis et hourds des murailles, des tours et du châtelet
- `js/monde.js` : plan du château, collisions, chemins, maillages
- `js/passages.js` : cages d'escalier, couloirs, galeries sur arcades, accès au chemin de ronde, empilement
- `js/pieces.js` : pièces libres (fusion de rectangles, portes choisies, usage par niveau, toits des ailes)
- `js/escaliers.js` : escaliers posés par le joueur (droit ou en colimaçon), trémies, rampes, niveaux desservis, division d'une pièce
- `js/ponts.js` : ponts relevables en bois entre deux façades (appuis, pose, manœuvre, dessin)
- `js/heurts.js` : raccord des remparts aux tours (marches du chemin de ronde) et collisions à pied
- `js/coursives.js` : coursives de bois entre un étage de bâtiment et les remparts (tracé, marches, coudes, poteaux)
- `js/huile.js` : huile bouillante du châtelet (bretèche, chaudron, versement, recharge)
- `js/mobilier.js` : ameublement selon l'usage, sans meuble devant les portes
- `js/blason.js` : héraldique, dessin de l'écu et blasonnement
- `js/heros.js` : le joueur à pied, corps visible, équipement (protection, vitesse, vision), frappe, parade et tir à l'arc
- `js/gens.js` : les villageois, sept silhouettes articulées, habits, outils et gestes selon le métier
- `js/jeu.js` : économie, outils, interface, visite à pied, sauvegarde
- `assets/` : textures (albédo et rugosité, normales, occlusion et relief) et modèles
- `atelier/` : scripts qui produisent les textures (`tex.py`, `pack.py`) et les modèles dans Blender (`kit.py`)

## Commandes (ordinateur)

- Molette : zoom. Clic droit et glisser : tourner et incliner la vue. ZQSD ou flèches : se déplacer
- R : pivoter le bâtiment. Suppr : démolir la sélection. Ctrl+Z, Ctrl+Y : annuler, rétablir
- À pied : ZQSD, souris, Maj pour courir, E pour agir, I pour s'équiper, clic gauche (ou F) pour frapper ou bander l'arc,
  clic droit (ou C) pour parer avec l'écu, Échap pour sortir

## Construire une pièce

1. Pièce : tracer un rectangle vide. En partant d'une pièce, on l'agrandit (en L, en T, en croix) ou on la fusionne avec sa voisine
2. Portes : toucher un mur pour percer, toucher une porte pour murer. La vue passe au rez le temps du choix. Sans choix, une porte s'ouvre seule
3. Chapelle, armurerie, cellier... : toucher la pièce pour lui donner cet usage. Il remplit toute la pièce, avec un seul clocher ou âtre,
   et aucun meuble ne se pose devant une porte

Une pièce de 128 m² compte comme deux pièces ordinaires pour les bonus, 192 m² comme trois, etc.

## Escaliers et cloisons

- Aucun bâtiment ne reçoit d'escalier tout seul, donjon compris : c'est le joueur qui le pose. Les tours d'enceinte gardent leur vis
- Escalier droit (bois, côté de 6 m au moins) ou Colimaçon (pierre, seul possible dans un donjon rond) : toucher l'intérieur d'un
  bâtiment à étages. Il se cale contre le mur, à l'écart des portes, et dessert tous les niveaux. Le toucher le retire, toucher
  ailleurs le déplace. Un escalier par aile. R inverse le sens de montée
- Diviser : toucher l'intérieur d'une pièce, ou tracer la cloison d'un mur à l'autre. Elle coupe tous les niveaux, chaque côté garde
  4 m de large au moins et son usage, une porte s'ouvre entre les deux. Fusionner fait l'inverse
- La fiche d'un bâtiment signale l'étage que rien ne dessert
- Enregistrement : `S.esc`. Un escalier qui ne tient plus après un agrandissement ou une fusion se décale, sinon il est retiré

## Densifier un petit château

- Avec l'outil Pièce, toucher une pièce existante lui ajoute un étage (4 niveaux au plus)
- La cage d'escalier (4 x 4 m) dessert les pièces et couloirs accolés, qui peuvent se passer d'escalier intérieur
- Le couloir et la galerie sur arcades se tracent d'un bâtiment ou d'une muraille à l'autre
- Une porte s'ouvre d'elle-même sur le chemin de ronde quand un étage arrive à sa hauteur (souvent 3 niveaux pour une courtine)

## Relier deux façades par un pont relevable

- Onglet Enceinte, Pont relevable : faire glisser d'une façade à celle d'en face (ou toucher l'une puis l'autre). Une façade est
  le haut d'une muraille ou d'une tour, ou un étage de bâtiment, où une porte s'ouvre d'elle-même
- De 3 à 16 m, en une volée, ou deux au-delà de 7,5 m. Les limites sont en tête de `js/ponts.js`
- Relever ou baisser : depuis la fiche du pont, ou à pied avec E à l'une de ses extrémités. Relevé, il coupe le passage
- Un pont qui perd un appui ou dont le passage est bâti est retiré, la moitié du bois est rendue

## Rejoindre les remparts par une coursive

- Onglet Château, Coursive : faire glisser d'un bâtiment à une muraille, une tour ou un autre bâtiment (ou toucher l'un puis l'autre).
  Aussi depuis la fiche du bâtiment : Relier par une coursive. Une porte s'ouvre d'elle-même à l'étage
- Elle part d'un étage, donjon compris, et rattrape la différence de hauteur par des marches : deux niveaux suffisent pour une courtine
- Le tracé est droit, sinon avec un ou deux coudes pour contourner un obstacle. 32 m et 85 % de pente au plus (en tête de `js/coursives.js`)
- On circule dessous. Les poteaux évitent les portes, les chemins et l'eau
- Enregistrement : `S.cours`, appuis seuls. Si son passage se bouche, la coursive cherche un autre tracé, sinon elle est retirée et la moitié du bois rendue

## Défendre la porte à l'huile bouillante

- Toucher le châtelet (ou l'une de ses tours), puis « Ajouter l'huile bouillante » : 30 pierres, 20 bois, 30 or. Il faut une muraille de pierre
- Verser : depuis la fiche, ou à pied avec E sur le chemin de ronde, devant le chaudron. L'huile rechauffe ensuite en 30 s
- La vue défense en tient compte dans le trajet d'assaut. Prix, recharge, rayon et frein sont en tête de `js/huile.js`

## Cartes et relief

- Sept cartes au choix en début de partie : butte, plaine, éperon, vallée, île, côte, deux collines (`CARTES` dans `js/relief.js`)
- Onglet Terrain : élever, abaisser, aplanir, adoucir, rétablir le relief d'origine. R change la taille du pinceau. Le coup de pinceau s'annule d'un bloc
- Au-delà de 100 % de pente (45°, constante `SEUIL`), un versant devient une falaise : infranchissable, inconstructible, et elle peut
  fermer une enceinte. En dessous, il redevient une colline
- Le sol sous les constructions est protégé. Creuser sous le niveau de l'eau forme un étang
- Seuls les écarts avec la carte sont enregistrés (`S.map`, `S.rel`). Les parties sans carte reprennent sur la butte, à l'identique

## Villageois

- Les modèles sont construits au chargement par `js/gens.js`, en deux niveaux de détail. Une silhouette = une ligne de `SILH`
- L'outil et le geste viennent du métier (`METIER`) : houe aux champs, pic à la carrière, hache chez le bûcheron, houlette au pâturage,
  sac au moulin et à la ferme, panier au marché et à la taverne, marteau à la forge
- L'animation est calculée par la carte graphique (`GENSV` dans `js/moteur.js`) : pieds et mains ont une cible, genoux et coudes s'en déduisent

## Collisions à pied

- `solid` et `floorAt` (`js/monde.js`) décident où l'on passe. Les obstacles viennent des modèles dessinés : `masque` (`js/heurts.js`)
  relève la silhouette d'un modèle à hauteur du corps, sans boîte à régler à la main
- Une descente de plus de 0,65 m est refusée, comme à la montée : on peut toujours revenir sur ses pas
- Le chemin de ronde monte vers chaque tour par des marches, depuis le bord réel de sa plate-forme (`raccorderTours`)
- Un meuble qui couperait le passage entre les portes et l'escalier d'une pièce n'est pas posé (`planLibre`)

## Vérifier les shaders

Chrome sous Windows compile les shaders avec Direct3D, plus strict que Linux ou macOS : dans le GLSL, ne pas mêler entiers et réels
dans un même vecteur (`vec3(s, 0., 0.)` et non `vec3(s, 0, 0)`), sinon la 3D reste vide.

## Prévu

Vagues d'assaillants (tower defense) : portées, résistances et trajet d'assaut sont déjà calculés.
L'armure est chiffrée (`protection()`, `pare()` dans `js/heros.js`) mais ne sert pas encore : il n'y a ni ennemi ni dégât.
