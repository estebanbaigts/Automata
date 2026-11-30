/**
 * État partagé de l'application.
 *
 * Ces objets simples sont animés par GSAP (qui interpole directement leurs
 * propriétés) puis lus à chaque image par la boucle de rendu. Cette séparation
 * « l'animation écrit, la boucle lit » évite que les modules s'appellent entre eux.
 */

export const media = {
  reducedMotion: matchMedia('(prefers-reduced-motion: reduce)').matches,
  mobileQuery: matchMedia('(max-width: 820px)'),
  get isMobile() {
    return this.mobileQuery.matches;
  },
};

/** État de la machine et du récit. Toutes les valeurs numériques vont de 0 à 1 sauf mention contraire. */
export const state = {
  mode: 'init',          // chapitre actif : init | core | exploded | components | system
  selected: 'core',      // sous-ensemble sélectionné dans « Components »

  introExplode: 0,       // éclatement imposé par la séquence de démarrage (peut dépasser 1)
  scrollExplode: 0,      // éclatement demandé par le défilement du chapitre 03
  override: null,        // éclatement forcé par les boutons Reconstruire / Décomposer (0, 1 ou null)
  overrideAt: 0,         // progression du défilement au moment du clic, pour libérer le forçage ensuite
  explode: 0,            // éclatement réellement affiché (lissé)

  lights: 1,             // éclairage de la scène
  power: 1,              // énergie du noyau (émissifs, particules)
  spin: 1,               // vitesse des mécanismes
  rot: 1,                // rotation lente de toute la machine
  xray: 0,               // transparence du carter (chapitre « System »)
  flow: 0.45,            // intensité du flux de particules
  focus: 0,              // 1 = la caméra vise la pièce sélectionnée
};

/** Caméra « souhaitée », en coordonnées sphériques (voir CAMERA_PRESETS). */
export const cameraRig = { r: 18.5, theta: 0.75, phi: 1.26, ty: -0.7, shift: 0 };
if (media.isMobile) cameraRig.r = 28;

/** Rotation ajoutée par l'utilisateur au glisser, avec sa vitesse d'inertie. */
export const userOrbit = { theta: 0, phi: 0, velocity: 0 };
