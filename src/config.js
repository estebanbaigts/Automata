/**
 * Données et réglages du site.
 *
 * Tout ce qui relève du contenu (fiches techniques, journal de démarrage) ou du
 * réglage artistique (caméra, lumières, bloom) est regroupé ici. Le reste du
 * code ne contient ainsi que de la logique.
 */

/* ------------------------------------------------------------------------ */
/* Fiches techniques des huit sous-ensembles de la machine                  */
/* ------------------------------------------------------------------------ */

export const COMPONENTS = {
  core: {
    code: 'AX-01',
    name: 'Noyau réacteur',
    desc: "Cellule de confinement qui produit toute l'énergie de la machine. Le plasma est tenu au centre par trois anneaux magnétiques contrarotatifs.",
    specs: [['Puissance', '480 kW'], ['Température cœur', '1 850 °C'], ['Anneaux', '3 × Ø 2,3 m'], ['Matériau', 'Inconel 718']],
  },
  gears: {
    code: 'GT-36',
    name: "Train d'engrenages",
    desc: 'Une couronne de 36 dents entraîne trois satellites de 18 dents. Il convertit la poussée des vérins en rotation continue.',
    specs: [['Couronne', '36 dents · Ø 4,2 m'], ['Satellites', '3 × 18 dents'], ['Rapport', '2 : 1'], ['Acier', '42CrMo4 trempé']],
  },
  pistons: {
    code: 'PX-03',
    name: 'Bloc pistons',
    desc: 'Trois vérins hydrauliques déphasés de 120°. Chacun reçoit le fluide chaud du noyau et pousse la couronne à tour de rôle.',
    specs: [['Vérins', '3'], ['Course', '220 mm'], ['Alésage', '64 mm'], ['Pression', '210 bar']],
  },
  turbine: {
    code: 'TB-12',
    name: 'Turbine axiale',
    desc: "Douze aubes en titane évacuent la chaleur du noyau et récupèrent l'énergie résiduelle du flux ascendant.",
    specs: [['Aubes', '12'], ['Diamètre', '3,5 m'], ['Régime', '3 200 tr/min'], ['Alliage', 'Ti-6Al-4V']],
  },
  head: {
    code: 'CU-07',
    name: 'Unité de contrôle',
    desc: 'Le cerveau de la machine. 48 capteurs mesurent vibration, pression et température, et la boucle de régulation corrige chaque milliseconde.',
    specs: [['Capteurs', '48'], ['Boucle', '1 kHz'], ['Latence', '0,8 ms'], ['Projecteurs', '3 × 6 500 K']],
  },
  conduits: {
    code: 'CN-06',
    name: 'Réseau de conduits',
    desc: 'Trois lignes isolées transportent le sel fondu du noyau vers les vérins, puis vers la turbine.',
    specs: [['Lignes', '3'], ['Diamètre', '90 mm'], ['Débit', '14 L/s'], ['Fluide', 'Sel fondu']],
  },
  frame: {
    code: 'FR-03',
    name: 'Exosquelette',
    desc: "Trois colonnes et un anneau supérieur en aluminium brossé portent la turbine et l'unité de contrôle.",
    specs: [['Colonnes', '3 × 5,4 m'], ['Alliage', 'Alu 7075-T6'], ['Charge', '12 t'], ['Finition', 'Brossé']],
  },
  chassis: {
    code: 'CH-06',
    name: 'Châssis hexagonal',
    desc: 'La plaque de fondation. Six ancrages amortis isolent le sol des vibrations du moteur.',
    specs: [['Épaisseur', '40 mm'], ['Masse', '2,4 t'], ['Ancrages', '6 amortis'], ['Matériau', 'Acier S355']],
  },
};

/** Ordre d'affichage dans la liste du chapitre « Components ». */
export const COMPONENT_UI_ORDER = ['core', 'gears', 'pistons', 'turbine', 'head', 'conduits', 'frame', 'chassis'];

/** Ordre dans lequel les sous-ensembles apparaissent pendant la séquence de démarrage. */
export const INTRO_ASSEMBLY_ORDER = ['chassis', 'frame', 'gears', 'pistons', 'core', 'conduits', 'turbine', 'head'];

/* ------------------------------------------------------------------------ */
/* Caméra                                                                   */
/* ------------------------------------------------------------------------ */

/**
 * Position de la caméra pour chaque chapitre, en coordonnées sphériques autour
 * de la machine : r = distance, phi = inclinaison (0 = vue du dessus),
 * ty = hauteur du point visé, shift = décalage horizontal de l'image (fraction
 * de la largeur) pour laisser la place au panneau de gauche.
 * Le chapitre « components » calcule sa caméra à partir de la pièce choisie.
 */
export const CAMERA_PRESETS = {
  init: { r: 18.5, phi: 1.26, ty: -0.7, shift: 0 },
  core: { r: 16, phi: 1.3, ty: 0.7, shift: 0.26 },
  exploded: { r: 15, phi: 1.14, ty: 0.9, shift: 0.26 },
  system: { r: 14.5, phi: 1.1, ty: 0.8, shift: 0.26 },
};

/* ------------------------------------------------------------------------ */
/* Rendu                                                                    */
/* ------------------------------------------------------------------------ */

/** Intensité de chaque lumière quand la machine est allumée. */
export const LIGHT_LEVELS = { hemi: 0.16, key: 0.85, rim: 0.9, fill: 0.3, core: 1.1, orbit: 2.2 };

/**
 * Bloom : seuls les pixels dont la luminance dépasse `threshold` brillent.
 * Le seuil élevé réserve l'effet aux éléments émissifs (plasma, bandes orange,
 * projecteurs, particules) et laisse le métal net.
 */
export const BLOOM = { strength: 0.8, radius: 0.5, threshold: 0.86 };

/** Opacité de chaque sous-ensemble en vue « System » (mode rayons X). */
export const XRAY_OPACITY = {
  chassis: 0.1, frame: 0.12, gears: 0.3, pistons: 0.3,
  turbine: 0.28, head: 0.45, core: 0.55, conduits: 0.4,
};

/**
 * Pièce de référence de chaque sous-ensemble pour les étiquettes de la vue
 * éclatée (index dans la liste de ses pièces). Ancrer chaque étiquette sur une
 * pièce distincte évite qu'elles se retrouvent toutes au centre de la machine.
 */
export const LABEL_ANCHORS = { core: 0, gears: 2, pistons: 0, turbine: 1, head: 0, conduits: 1, frame: 0, chassis: 3 };

/* ------------------------------------------------------------------------ */
/* Séquence de démarrage                                                    */
/* ------------------------------------------------------------------------ */

/** Lignes du journal de démarrage : instant d'apparition (s), texte, style. */
export const BOOT_LOG = [
  { at: 0.1, text: 'BOOT AX-7 · FIRMWARE 4.12.0', tone: '' },
  { at: 0.6, text: 'CHÂSSIS ............... VERROUILLÉ', tone: 'ok' },
  { at: 1.2, text: "TRAIN D'ENGRENAGES .... ALIGNÉ", tone: 'ok' },
  { at: 1.8, text: 'VÉRINS ................ 210 BAR', tone: 'ok' },
  { at: 2.5, text: 'NOYAU ................. AMORÇAGE', tone: 'ok' },
  { at: 3.3, text: 'TURBINE ............... ROTATION', tone: 'ok' },
  { at: 4.4, text: '> SYSTÈME EN LIGNE', tone: 'live' },
];
