# AUTOMATA

**🌐 Voir le site en ligne : [https://estebanbaigts.github.io/Automata/](https://estebanbaigts.github.io/Automata/)**

Site vitrine immersif autour d'une machine futuriste entièrement interactive.
On la regarde démarrer, on la fait tourner, on la démonte pièce par pièce,
on inspecte ses composants et on suit l'énergie qui la traverse.

![Vue éclatée de la machine AUTOMATA](docs/vue-eclatee.png)

## Les cinq chapitres

| # | Chapitre | Ce qui se passe |
|---|----------|-----------------|
| 01 | **Initialization** | Machine éteinte et dispersée. Les pièces convergent une à une, les lumières grésillent puis s'allument, le noyau monte en puissance, la rotation démarre et le titre apparaît. |
| 02 | **Core Engine** | La machine complète tourne : engrenages, vérins, anneaux magnétiques, turbine. On la fait pivoter au glisser (avec inertie). Les jauges affichent régime, couple et température en direct. |
| 03 | **Exploded View** | Le défilement décompose la machine : 34 pièces, chacune sur sa propre trajectoire. La caméra recule pour suivre, des étiquettes reliées aux pièces nomment chaque sous-ensemble. Boutons *Reconstruire* / *Décomposer*. |
| 04 | **Components** | Huit sous-ensembles sélectionnables, depuis la liste ou par clic sur la machine. La caméra vole vers la pièce, les autres s'estompent, la fiche technique s'affiche. |
| 05 | **System** | Le carter devient transparent. Des particules lumineuses circulent du noyau vers les vérins puis la turbine. Un schéma du cycle et trois graphiques de télémétrie complètent la vue. |

## Lancer le projet

Aucune installation ni étape de build : les dépendances sont chargées en
modules ES depuis un CDN. Il faut seulement servir le dossier en HTTP (les
modules ES ne se chargent pas depuis `file://`).

```bash
python3 -m http.server 8000
```

ou

```bash
npx serve .
```

Puis ouvrir <http://localhost:8000>.

Le site se déploie tel quel sur n'importe quel hébergement statique
(GitHub Pages, Netlify, Vercel…).

## Structure du code

```
index.html              Balisage des chapitres + import map des dépendances
styles/main.css         Mise en page, jetons de design, interface industrielle
src/
  main.js               Point d'entrée : assemble les modules, mise en scène, boucle de rendu
  config.js             Contenu et réglages (fiches techniques, caméra, lumières, bloom…)
  state.js              État partagé, animé par GSAP et lu par la boucle de rendu
  interaction.js        Glisser pour tourner, clic et survol des pièces
  boot.js               Séquence de démarrage (timeline GSAP)
  scroll.js             Chapitres et éclatement pilotés par ScrollTrigger
  utils/math.js         clamp, lerp, amortissement indépendant du framerate…
  scene/
    renderer.js         Renderer, scène, caméra, chaîne de post-processing
    quality.js          Régulateur de qualité (objectif 60 fps)
    stage.js            Reflets d'atelier, sol, cercle gradué, éclairage
    textures.js         Textures générées par code (métal brossé, halo)
    materials.js        Matériaux PBR, un jeu par sous-ensemble
    geometry.js         Roues dentées et aides de construction
    machine.js          Modélisation des 8 sous-ensembles, animation, éclatement
    particles.js        Flux d'énergie (particules le long de trajets)
    camera-rig.js       Caméra en orbite qui suit l'éclatement et la sélection
  ui/
    labels.js           Étiquettes de la vue éclatée, sans chevauchement
    component-panel.js  Liste des composants et fiche technique
    readouts.js         Jauges et valeurs affichées
    telemetry.js        Mini-graphiques Canvas 2D
```

### Principe général

Les modules ne s'appellent presque pas entre eux. GSAP anime des objets d'état
simples (`state`, `cameraRig` dans `state.js`) et la boucle de rendu
(`frame()` dans `main.js`) les lit à chaque image pour mettre la scène à jour.
Changer de chapitre revient donc à lancer quelques tweens. La caméra et la
machine suivent d'elles-mêmes, même si une transition est interrompue.

### La machine

Tout est modélisé par code dans `scene/machine.js`, sans aucun fichier 3D.
On y trouve deux notions :

- un **composant** est un sous-ensemble sélectionnable (noyau, engrenages…) qui
  possède ses propres matériaux, pour pouvoir l'estomper ou le surligner seul ;
- une **pièce** est un objet qui bouge indépendamment dans la vue éclatée. Elle
  a son vecteur d'éclatement, sa rotation, un arc (elle monte puis redescend) et
  un délai de départ.

La couronne de 36 dents et les trois satellites de 18 dents sont calés en phase
pour s'engrener réellement (rapport 2:1).

### Rendu

`RenderPass` (MSAA, demi-flottants) → `UnrealBloomPass` → correction gamma.
Le seuil du bloom est élevé : seuls les éléments émissifs brillent (plasma,
bandes orange, projecteurs, particules) et le métal reste net.

### Performances

- **Résolution adaptative** (`scene/quality.js`). Sous 52 fps, la résolution
  de rendu baisse par paliers. Au minimum, les ombres ne sont plus recalculées
  qu'une image sur deux. Au-dessus de 58 fps, la qualité remonte.
- Les positions des particules viennent de trajets précalculés : une simple
  interpolation par image.
- Le survol ne lance un rayon que si la souris a bougé.
- Les étiquettes ne sont déplacées qu'avec des transformations CSS.
- Sur mobile : MSAA 2×, carte d'ombres plus petite.

### Accessibilité

Avec « réduire les animations » activé dans le système, la séquence de
démarrage est sautée et les mécanismes tournent plus lentement. Les liens et
boutons ont un état de focus visible.

## Personnaliser

La plupart des réglages se trouvent dans `src/config.js` : textes des fiches,
ordre d'apparition, cadrages de caméra par chapitre, intensité des lumières,
paramètres du bloom et opacités de la vue en transparence.

## Technologies

- [Three.js](https://threejs.org/) r128 : rendu WebGL, post-processing
- [GSAP](https://gsap.com/) 3.12 + ScrollTrigger : animations et défilement
- Polices Google Fonts : Michroma, IBM Plex Sans Condensed, JetBrains Mono

Les valeurs techniques affichées (puissance, pression, régime…) sont fictives
et décrivent une machine imaginaire.
