/**
 * Construction et animation de la machine AUTOMATA.
 *
 * Vocabulaire :
 *   - un **composant** (component) est un sous-ensemble sélectionnable
 *     (noyau, engrenages, pistons…) avec ses propres matériaux ;
 *   - une **pièce** (piece) est un objet 3D d'un composant qui se déplace
 *     indépendamment dans la vue éclatée. Chaque pièce possède sa position
 *     d'origine, un vecteur d'éclatement, une rotation, un arc (elle monte
 *     puis redescend) et un délai : chaque pièce suit donc sa propre trajectoire.
 *
 * Toutes les mesures sont en unités de scène (≈ 1 m). Le sol est à y = -2,64.
 *
 * Disposition vue de dessus (angles mesurés depuis l'axe X) :
 *   satellites d'engrenage à 30°, 150°, 270°,
 *   vérins à 90°, 210°, 330°,
 *   colonnes de l'exosquelette à 0°, 120°, 240°.
 * Les trois familles s'intercalent sans se toucher.
 */
import * as THREE from 'three';
import { COMPONENTS, XRAY_OPACITY } from '../config.js';
import { TAU, clamp, damp, easeInOutCubic, lerp } from '../utils/math.js';
import { createMaterialSet, isEmitter } from './materials.js';
import { gearGeometry, mesh, polar } from './geometry.js';
import { createCurveSampler, createFlow, createHelixSampler } from './particles.js';

const SATELLITE_ANGLES = [Math.PI / 6, (Math.PI * 5) / 6, Math.PI * 1.5];
const PISTON_ANGLES = [Math.PI / 2, (Math.PI * 7) / 6, (Math.PI * 11) / 6];
const COLUMN_ANGLES = [0, TAU / 3, (TAU * 2) / 3];

/*
 * Engrènement : avec 36 dents, le pas vaut 10°, et les satellites (30°, 150°,
 * 270°) tombent tous sur un multiple du pas. Les phases ci-dessous placent un
 * creux de la couronne et une dent de chaque satellite au point de contact.
 * Le rapport 36/18 = 2 fait ensuite tourner les satellites deux fois plus vite,
 * en sens inverse.
 */
const RING_TEETH = 36;
const SATELLITE_TEETH = 18;
const GEAR_RATIO = RING_TEETH / SATELLITE_TEETH;
const RING_PHASE = (-0.825 * TAU) / RING_TEETH;
const SATELLITE_PHASE = -TAU / RING_TEETH - (0.325 * TAU) / SATELLITE_TEETH;

/** Délai maximal (en fraction de l'éclatement) avant qu'une pièce commence à bouger. */
const MAX_DELAY = 0.3;

/* ======================================================================== */
/* Construction                                                             */
/* ======================================================================== */

/**
 * Construit la machine complète et renvoie son registre : objet racine,
 * composants, pièces, objets cliquables, émissifs, flux de particules et
 * références vers les parties animées.
 */
export function buildMachine({ brushedTexture, glowTexture }) {
  const machine = {
    root: new THREE.Group(),
    components: {},
    order: [],
    pieces: [],
    pickables: [],
    emitters: [],
    flows: [],
    parts: { ringGear: null, satellites: [], rods: [], rotor: null, rings: [], beacon: null, coreGlow: null, lampGlows: [] },
  };

  const kit = {
    machine,
    glowTexture,
    component: (key) => addComponent(machine, key, brushedTexture),
    piece: (component, object, offset, options) => addPiece(machine, component, object, offset, options),
  };

  buildChassis(kit);
  buildGearTrain(kit);
  buildPistons(kit);
  buildCore(kit);
  buildTurbine(kit);
  buildControlHead(kit);
  buildFrame(kit);
  buildConduits(kit);

  measureComponents(machine);
  return machine;
}

function addComponent(machine, key, brushedTexture) {
  const group = new THREE.Group();
  machine.root.add(group);

  const materials = createMaterialSet(brushedTexture);
  const component = {
    key,
    info: COMPONENTS[key],
    group,
    materials,
    materialList: Object.values(materials),
    pieces: [],
    fade: 1,        // apparition pendant la séquence de démarrage
    opacity: 1,     // opacité affichée (lissée)
    highlight: 0,   // surbrillance (survol / sélection)
    center: new THREE.Vector3(),
    radius: 1,
  };
  machine.emitters.push(materials.glow, materials.white);
  machine.components[key] = component;
  machine.order.push(key);
  return component;
}

/**
 * Enregistre une pièce éclatable.
 * @param {number[]} offset            déplacement [x, y, z] quand la machine est totalement éclatée
 * @param {number[]} [options.rot]     rotation supplémentaire [x, y, z] une fois éclatée
 * @param {number}   [options.arc]     hauteur de l'arc parcouru en chemin
 * @param {number}   [options.delay]   retard de départ (0 à MAX_DELAY), aléatoire par défaut
 */
function addPiece(machine, component, object, offset, options = {}) {
  const piece = {
    object,
    basePosition: object.position.clone(),
    baseRotation: object.rotation.clone(),
    offset: new THREE.Vector3(...offset),
    rotation: options.rot ?? [0, 0, 0],
    arc: options.arc ?? 0.9,
    delay: options.delay ?? Math.random() * MAX_DELAY * 0.93,
  };
  component.group.add(object);
  component.pieces.push(piece);
  machine.pieces.push(piece);

  object.traverse((child) => {
    if (!child.isMesh) return;
    child.userData.component = component.key;
    child.castShadow = true;
    child.receiveShadow = true;
    machine.pickables.push(child);
  });
  return piece;
}

/** Centre et rayon de chaque composant assemblé : la caméra s'en sert pour cadrer une sélection. */
function measureComponents(machine) {
  machine.root.updateMatrixWorld(true);
  const size = new THREE.Vector3();
  for (const key of machine.order) {
    const component = machine.components[key];
    const box = new THREE.Box3().setFromObject(component.group);
    box.getCenter(component.center);
    component.radius = box.getSize(size).length() / 2;
  }
}

/* ---------- Châssis : plaque hexagonale, disque central, six ancrages ---------- */
function buildChassis({ component, piece }) {
  const c = component('chassis');
  const m = c.materials;

  piece(c, mesh(new THREE.CylinderGeometry(4.4, 4.62, 0.34, 6), m.dark, 0, -2.45, 0), [0, -2.6, 0], { arc: 0, delay: 0 });
  piece(c, mesh(new THREE.CylinderGeometry(2.7, 2.75, 0.2, 72), m.dark, 0, -2.18, 0), [0, -1.4, 0], { arc: 0.2 });

  const glowRing = mesh(new THREE.TorusGeometry(3.4, 0.035, 8, 120), m.glow, 0, -2.27, 0);
  glowRing.rotation.x = Math.PI / 2;
  piece(c, glowRing, [0, -1.9, 0], { arc: 0.1 });

  for (let i = 0; i < 6; i++) {
    const angle = (i / 6) * TAU;
    const anchor = new THREE.Group();
    anchor.position.copy(polar(4.05, angle, -2.3));
    anchor.rotation.y = -angle;
    anchor.add(mesh(new THREE.BoxGeometry(0.8, 0.36, 0.55), m.steel));
    anchor.add(mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.5, 12), m.alu, 0.18, 0.12, 0));
    anchor.add(mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.5, 12), m.alu, -0.18, 0.12, 0));
    piece(c, anchor, [Math.cos(angle) * 2.6, -2.2, Math.sin(angle) * 2.6], { rot: [0, 0, 0.6], arc: 0.4 });
  }
}

/* ---------- Train d'engrenages : couronne 36 dents + trois satellites 18 dents ---------- */
function buildGearTrain({ machine, component, piece }) {
  const c = component('gears');
  const m = c.materials;

  // La pièce reste fixe ; seul son contenu (`ring`) tourne. Rotation d'animation
  // et trajectoire d'éclatement ne se marchent donc pas dessus.
  const ringPiece = new THREE.Group();
  ringPiece.position.set(0, -1.65, 0);
  const ring = new THREE.Group();
  ring.add(new THREE.Mesh(gearGeometry(2.1, RING_TEETH, 0.3, 0.52, 6), m.steel));
  ring.add(mesh(new THREE.CylinderGeometry(0.52, 0.52, 0.6, 32), m.dark, 0, -0.1, 0));
  for (let i = 0; i < 6; i++) {
    const angle = (i / 6) * TAU;
    ring.add(mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.36, 8), m.alu, Math.cos(angle) * 1.62, 0, Math.sin(angle) * 1.62));
  }
  ringPiece.add(ring);
  machine.parts.ringGear = ring;
  piece(c, ringPiece, [0, -0.7, 0], { rot: [0.25, 0, 0], arc: 0.5, delay: 0.05 });

  // Entraxe = rayon couronne + rayon satellite - hauteur de dent (2,1 + 1,05 - 0,13).
  SATELLITE_ANGLES.forEach((angle, i) => {
    const satellitePiece = new THREE.Group();
    satellitePiece.position.copy(polar(3.02, angle, -1.65));
    const gear = new THREE.Group();
    gear.add(new THREE.Mesh(gearGeometry(1.05, SATELLITE_TEETH, 0.3, 0.13, 4), m.alu));
    satellitePiece.add(gear);
    satellitePiece.add(mesh(new THREE.CylinderGeometry(0.12, 0.12, 1.0, 16), m.dark, 0, -0.2, 0));
    satellitePiece.add(mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.14, 16), m.glow, 0, 0.2, 0));
    machine.parts.satellites.push(gear);
    piece(c, satellitePiece, [Math.cos(angle) * 3.2, -0.2 + i * 0.25, Math.sin(angle) * 3.2], { rot: [0, 0, 0.5 - i * 0.3], arc: 1.2 });
  });
}

/* ---------- Bloc pistons : trois vérins avec tige mobile ---------- */
function buildPistons({ machine, component, piece }) {
  const c = component('pistons');
  const m = c.materials;

  PISTON_ANGLES.forEach((angle, i) => {
    const cylinder = new THREE.Group();
    cylinder.position.copy(polar(3.15, angle, 0));
    cylinder.add(mesh(new THREE.CylinderGeometry(0.34, 0.4, 1.5, 28), m.dark, 0, -1.0, 0));
    cylinder.add(mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.09, 28), m.steel, 0, -0.32, 0));
    cylinder.add(mesh(new THREE.CylinderGeometry(0.44, 0.44, 0.12, 28), m.steel, 0, -1.68, 0));
    cylinder.add(mesh(new THREE.CylinderGeometry(0.405, 0.405, 0.05, 28), m.glow, 0, -0.9, 0));

    const rod = new THREE.Group();
    rod.add(mesh(new THREE.CylinderGeometry(0.13, 0.13, 1.4, 16), m.alu));
    rod.add(mesh(new THREE.BoxGeometry(0.62, 0.18, 0.62), m.steel, 0, 0.78, 0));
    const pin = mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.7, 10), m.dark, 0, 0.78, 0);
    pin.rotation.z = Math.PI / 2;
    rod.add(pin);
    cylinder.add(rod);

    // Déphasage de 120° entre les vérins : ils poussent à tour de rôle.
    machine.parts.rods.push({ rod, phase: (i * TAU) / 3 });
    piece(c, cylinder, [Math.cos(angle) * 3.4, 0.9, Math.sin(angle) * 3.4], {
      rot: [Math.sin(angle) * 0.5, 0, -Math.cos(angle) * 0.5], arc: 1.4,
    });
  });
}

/* ---------- Noyau : plasma, cage de barreaux, capots, trois anneaux magnétiques ---------- */
function buildCore({ machine, glowTexture, component, piece }) {
  const c = component('core');
  const m = c.materials;

  const body = new THREE.Group();
  body.add(mesh(new THREE.CylinderGeometry(0.55, 0.55, 2.6, 40, 1), m.glow, 0, 0.15, 0));
  for (let i = 0; i < 8; i++) {
    const angle = (i / 8) * TAU;
    const bar = mesh(new THREE.BoxGeometry(0.16, 2.8, 0.26), m.steel, Math.cos(angle) * 0.78, 0.15, Math.sin(angle) * 0.78);
    bar.rotation.y = -angle;
    body.add(bar);
  }

  // Halo discret : le bloom fait l'essentiel du travail.
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glowTexture, color: 0xff7a1a, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false,
  }));
  halo.scale.set(4.2, 5.2, 1);
  halo.position.y = 0.15;
  body.add(halo);
  machine.parts.coreGlow = halo;

  // Particules en hélice autour du plasma (trois brins).
  machine.flows.push(createFlow(body, createHelixSampler({ radius: 0.66, bottom: -1.1, height: 2.5, turns: 3.5, strands: 3 }), {
    count: 180, speed: 0.22, glowTexture,
  }));

  piece(c, body, [0, 0.5, 0], { arc: 0, delay: 0.12 });
  piece(c, mesh(new THREE.CylinderGeometry(1.0, 1.08, 0.3, 48), m.steel, 0, 1.55, 0), [0, 1.6, 0], { arc: 0.3, rot: [0.3, 0, 0] });
  piece(c, mesh(new THREE.CylinderGeometry(1.08, 1.0, 0.3, 48), m.steel, 0, -1.25, 0), [0, -0.5, 0], { arc: 0.1 });

  // Anneaux : [hauteur, éclatement x, éclatement z, éclatement y].
  const ringLayout = [[-0.45, -2.4, 0, 1.2], [0.15, 0, 2.3, 1.6], [0.75, 2.2, -1.3, 2.0]];
  ringLayout.forEach(([y, offsetX, offsetZ, offsetY], i) => {
    const holder = new THREE.Group();
    holder.position.y = y;
    const ring = new THREE.Group();
    ring.add(new THREE.Mesh(new THREE.TorusGeometry(1.15, 0.055, 12, 96), m.alu));
    ring.add(new THREE.Mesh(new THREE.TorusGeometry(1.19, 0.018, 6, 96), m.glow));
    holder.add(ring);
    machine.parts.rings.push({ ring, index: i });
    piece(c, holder, [offsetX, offsetY, offsetZ], { rot: [0.8, 0, 0.4 * (i - 1)], arc: 0.8 });
  });
}

/* ---------- Turbine : carénage et rotor à douze aubes ---------- */
function buildTurbine({ machine, component, piece }) {
  const c = component('turbine');
  const m = c.materials;

  const shroud = new THREE.Group();
  shroud.position.y = 2.2;
  const wall = new THREE.Mesh(new THREE.CylinderGeometry(1.75, 1.75, 0.5, 72, 1, true), m.dark);
  m.dark.side = THREE.DoubleSide; // le carénage est ouvert : on doit voir sa face intérieure
  shroud.add(wall);
  [-0.25, 0.25].forEach((y) => {
    const lip = mesh(new THREE.TorusGeometry(1.76, 0.05, 10, 96), m.alu, 0, y, 0);
    lip.rotation.x = Math.PI / 2;
    shroud.add(lip);
  });
  piece(c, shroud, [0, 2.4, 0], { rot: [0.35, 0, -0.2], arc: 0.5 });

  const rotorPiece = new THREE.Group();
  rotorPiece.position.y = 2.2;
  const rotor = new THREE.Group();
  rotor.add(mesh(new THREE.CylinderGeometry(0.34, 0.38, 0.5, 24), m.steel));
  rotor.add(mesh(new THREE.ConeGeometry(0.34, 0.35, 24), m.alu, 0, 0.42, 0));
  for (let i = 0; i < 12; i++) {
    const arm = new THREE.Group();
    arm.rotation.y = (i / 12) * TAU;
    const blade = mesh(new THREE.BoxGeometry(1.32, 0.035, 0.36), m.alu, 1.0, 0, 0);
    blade.rotation.x = 0.55; // calage de l'aube
    arm.add(blade);
    rotor.add(arm);
  }
  rotorPiece.add(rotor);
  machine.parts.rotor = rotor;
  piece(c, rotorPiece, [0, 3.7, 0], { rot: [0, 0, 0.25], arc: 0.4 });
}

/* ---------- Unité de contrôle : dôme, anneau optique, projecteurs, antenne ---------- */
function buildControlHead({ machine, glowTexture, component, piece }) {
  const c = component('head');
  const m = c.materials;

  const head = new THREE.Group();
  head.position.y = 2.85;
  head.add(mesh(new THREE.CylinderGeometry(0.72, 0.92, 0.4, 6), m.dark));
  head.add(mesh(new THREE.SphereGeometry(0.56, 40, 20, 0, TAU, 0, Math.PI / 2), m.steel, 0, 0.2, 0));
  const lens = mesh(new THREE.TorusGeometry(0.6, 0.035, 8, 64), m.white, 0, 0.26, 0);
  lens.rotation.x = Math.PI / 2;
  head.add(lens);

  for (let i = 0; i < 3; i++) {
    const arm = new THREE.Group();
    arm.rotation.y = -((i / 3) * TAU + Math.PI / 3);
    head.add(arm);
    const lamp = new THREE.Group();
    lamp.position.set(0.82, 0.05, 0);
    lamp.rotation.z = -0.5;
    arm.add(lamp);
    lamp.add(mesh(new THREE.CylinderGeometry(0.13, 0.1, 0.3, 16), m.steel));
    lamp.add(mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.02, 16), m.white, 0, 0.16, 0));

    const glare = new THREE.Sprite(new THREE.SpriteMaterial({
      map: glowTexture, color: 0xffffff, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false,
    }));
    glare.scale.setScalar(0.7);
    glare.position.y = 0.2;
    lamp.add(glare);
    machine.parts.lampGlows.push(glare);
  }
  piece(c, head, [0, 4.8, 0], { rot: [0.3, 0, 0.3], arc: 0.3, delay: 0.2 });

  const antenna = new THREE.Group();
  antenna.position.y = 3.25;
  antenna.add(mesh(new THREE.CylinderGeometry(0.025, 0.04, 1.3, 8), m.alu, 0, 0.65, 0));
  antenna.add(mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.06, 12), m.steel, 0, 0.5, 0));
  const beacon = mesh(new THREE.SphereGeometry(0.07, 12, 8), m.glow, 0, 1.32, 0);
  antenna.add(beacon);
  machine.parts.beacon = beacon;
  piece(c, antenna, [0, 6.6, 0], { rot: [0, 0, 0.5], arc: 0.2, delay: 0.25 });
}

/* ---------- Exosquelette : trois colonnes, anneau supérieur et ceinture ---------- */
function buildFrame({ component, piece }) {
  const c = component('frame');
  const m = c.materials;

  COLUMN_ANGLES.forEach((angle, i) => {
    const column = new THREE.Group();
    column.position.copy(polar(3.95, angle, 0.3));
    column.rotation.y = -angle;
    column.add(mesh(new THREE.BoxGeometry(0.26, 5.3, 0.3), m.alu));
    column.add(mesh(new THREE.BoxGeometry(0.36, 0.3, 0.4), m.steel, 0, -2.5, 0));
    column.add(mesh(new THREE.BoxGeometry(0.36, 0.3, 0.4), m.steel, 0, 2.5, 0));
    // Voyants orange sur la face intérieure de la colonne.
    for (let k = 0; k < 4; k++) column.add(mesh(new THREE.BoxGeometry(0.02, 0.5, 0.1), m.glow, -0.14, -1.6 + k * 1.05, 0));
    piece(c, column, [Math.cos(angle) * 3.4, 0.4, Math.sin(angle) * 3.4], { rot: [0, 0, (i - 1) * 0.35 + 0.25], arc: 0.6 });
  });

  const top = new THREE.Group();
  top.position.y = 2.9;
  const topRing = new THREE.Mesh(new THREE.TorusGeometry(3.95, 0.09, 12, 144), m.steel);
  topRing.rotation.x = Math.PI / 2;
  top.add(topRing);
  // Trois bras qui relient l'anneau à l'unité de contrôle, entre les colonnes.
  COLUMN_ANGLES.forEach((angle) => {
    const arm = new THREE.Group();
    arm.rotation.y = -angle - Math.PI / 3;
    arm.add(mesh(new THREE.BoxGeometry(3.1, 0.12, 0.16), m.alu, 2.4, 0, 0));
    top.add(arm);
  });
  piece(c, top, [0, 3.3, 0], { rot: [0.25, 0, -0.15], arc: 0.4, delay: 0.08 });

  const belt = mesh(new THREE.TorusGeometry(3.95, 0.05, 8, 144), m.dark, 0, -0.2, 0);
  belt.rotation.x = Math.PI / 2;
  piece(c, belt, [0, 0.1, 0], { rot: [-0.3, 0, 0.2], arc: 0.3 });
}

/* ---------- Conduits : noyau → vérins → turbine, avec leur flux de particules ---------- */
function buildConduits({ machine, glowTexture, component, piece }) {
  const c = component('conduits');
  const m = c.materials;

  PISTON_ANGLES.forEach((pistonAngle, i) => {
    // Le conduit longe le vérin en restant décalé de 0,32 rad pour ne pas le traverser.
    const angle = pistonAngle + 0.32;
    const start = pistonAngle + 0.1;
    const route = [
      polar(0.86, start, -0.6),        // sortie du noyau
      polar(1.6, start + 0.1, -1.0),
      polar(2.45, angle, -1.12),       // au-dessus de la couronne
      polar(3.35, angle, -0.75),
      polar(3.6, angle, 0.2),          // le long du vérin
      polar(3.55, angle, 1.35),
      polar(2.9, angle, 2.35),
      polar(1.9, angle - 0.05, 2.32),  // entrée du carénage de turbine
    ];

    // La pièce est centrée sur son trajet pour que son éclatement paraisse naturel.
    const center = route.reduce((sum, p) => sum.add(p), new THREE.Vector3()).multiplyScalar(1 / route.length);
    const line = new THREE.Group();
    line.position.copy(center);
    const curve = new THREE.CatmullRomCurve3(route.map((p) => p.clone().sub(center)), false, 'catmullrom', 0.4);
    line.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 140, 0.085, 10, false), m.dark));

    // Colliers de fixation à 18 %, 50 % et 82 % du trajet.
    [0.18, 0.5, 0.82].forEach((t) => {
      const p = curve.getPointAt(t);
      const collar = mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.12, 14), m.steel, p.x, p.y, p.z);
      collar.lookAt(p.clone().add(curve.getTangentAt(t)));
      collar.rotateX(Math.PI / 2);
      line.add(collar);
    });

    machine.flows.push(createFlow(line, createCurveSampler(curve), { count: 150, speed: 0.16 + i * 0.02, glowTexture }));
    piece(c, line, [Math.cos(angle) * 2.2, 0.3 + i * 0.5, Math.sin(angle) * 2.2], { rot: [0.25 * (i - 1), 0, 0.3], arc: 1.1 });
  });
}

/* ======================================================================== */
/* Animation                                                                */
/* ======================================================================== */

/**
 * Mécanismes permanents.
 * @param {number} angle       angle moteur cumulé (radians)
 * @param {number} pistonPhase phase cumulée des vérins (radians)
 */
export function animateMechanisms({ parts }, angle, pistonPhase) {
  const ringAngle = angle * 0.45;
  parts.ringGear.rotation.y = RING_PHASE + ringAngle;
  parts.satellites.forEach((gear) => { gear.rotation.y = SATELLITE_PHASE - ringAngle * GEAR_RATIO; });
  parts.rotor.rotation.y = angle * 4.2;

  // Les anneaux du noyau basculent et tournent à des vitesses différentes.
  parts.rings.forEach(({ ring, index }) => {
    ring.rotation.x = Math.PI / 2 + Math.sin(angle * 0.5 + index) * 0.5;
    ring.rotation.y = angle * (index % 2 ? -1.3 : 1.1) * (1 + index * 0.2);
  });
  parts.rods.forEach(({ rod, phase }) => { rod.position.y = -0.1 + Math.sin(pistonPhase + phase) * 0.28; });
}

/** Émissifs, halos et balise suivent l'énergie du noyau. */
export function updateEmitters({ emitters, parts }, { power, lights, flicker, time }) {
  for (const material of emitters) material.emissiveIntensity = material.userData.baseEmissive * power * flicker;
  parts.coreGlow.material.opacity = 0.32 * power * flicker;
  parts.lampGlows.forEach((glare) => { glare.material.opacity = 0.35 * lights; });
  parts.beacon.visible = power > 0.1 && time % 1.6 < 0.2; // clignote toutes les 1,6 s
}

/**
 * Place chaque pièce selon le niveau d'éclatement `amount`.
 * De 0 à 1 : éclatement normal, chaque pièce démarre après son délai et suit
 * une courbe ease-in-out. Au-delà de 1 (séquence de démarrage) : les pièces
 * continuent en ligne droite, pour partir de plus loin.
 */
export function applyExplode({ pieces }, amount) {
  for (const piece of pieces) {
    let k;
    if (amount <= 1) k = easeInOutCubic(clamp((amount - piece.delay) / (1 - MAX_DELAY), 0, 1));
    else k = 1 + (amount - 1) * 1.6;

    const { object, basePosition: p, baseRotation: r, offset, rotation } = piece;
    const lift = piece.arc * Math.sin(Math.PI * Math.min(k, 1));
    object.position.set(p.x + offset.x * k, p.y + offset.y * k + lift, p.z + offset.z * k);
    object.rotation.set(r.x + rotation[0] * k, r.y + rotation[1] * k, r.z + rotation[2] * k);
  }
}

/**
 * Opacité et surbrillance de chaque composant :
 *   - en « Components », la pièce choisie reste opaque et les autres s'estompent ;
 *   - en « System », chaque composant prend son opacité « rayons X » ;
 *   - au survol ou à la sélection, la pièce pulse en orange.
 */
export function updateVisibility(machine, dt, time, { mode, selected, focus, xray, hoverKey }) {
  for (const key of machine.order) {
    const component = machine.components[key];

    let target = 1;
    if (mode === 'components' && focus > 0.05) target = key === selected ? 1 : lerp(1, 0.16, focus);
    target = lerp(target, XRAY_OPACITY[key], xray) * component.fade;
    component.opacity = damp(component.opacity, target, 6, dt);

    const highlighted = (mode === 'components' && key === selected) || hoverKey === key;
    component.highlight = damp(component.highlight, highlighted ? 1 : 0, 8, dt);
    const pulse = component.highlight * (0.1 + 0.05 * Math.sin(time * 4));

    for (const material of component.materialList) {
      const transparent = component.opacity < 0.985;
      if (material.transparent !== transparent) {
        // Changer `transparent` déplace l'objet dans une autre file de rendu : il faut recompiler.
        material.transparent = transparent;
        material.depthWrite = !transparent || component.opacity > 0.6;
        material.needsUpdate = true;
      }
      material.opacity = component.opacity;
      if (!isEmitter(material)) {
        material.emissive.setRGB(1, 0.48, 0.1);
        material.emissiveIntensity = pulse;
      }
    }
    component.group.visible = component.opacity > 0.01;
  }
}

/** Centre du composant `key` en coordonnées monde (tient compte de la rotation de la machine). */
export function componentWorldCenter(machine, key, target) {
  return target.copy(machine.components[key].center).applyMatrix4(machine.root.matrixWorld);
}
