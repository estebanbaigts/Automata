/**
 * Le « plateau » autour de la machine : reflets d'atelier, sol, cercle gradué
 * et éclairage.
 */
import * as THREE from 'three';
import { LIGHT_LEVELS } from '../config.js';
import { TAU } from '../utils/math.js';

const FLOOR_Y = -2.64;

export function createStage(scene, renderer, { isMobile }) {
  scene.environment = createStudioEnvironment(renderer);
  const halo = addFloor(scene);
  const lights = addLights(scene, isMobile);

  /** Met à jour lumières et exposition selon l'état de la machine. */
  function update({ lights: lightLevel, power, xray, flicker, time }) {
    lights.hemi.intensity = 0.06 + (LIGHT_LEVELS.hemi - 0.06) * lightLevel;
    lights.key.intensity = LIGHT_LEVELS.key * lightLevel;
    lights.rim.intensity = LIGHT_LEVELS.rim * lightLevel;
    lights.fill.intensity = LIGHT_LEVELS.fill * lightLevel;
    lights.orbit.intensity = LIGHT_LEVELS.orbit * lightLevel;
    // Le noyau éclaire davantage quand le carter devient transparent.
    lights.core.intensity = LIGHT_LEVELS.core * power * flicker * (1 + xray * 0.8);

    // Une lumière orange tourne lentement autour de la machine (éclairage dynamique).
    lights.orbit.position.set(Math.cos(time * 0.5) * 6.5, 1.8 + Math.sin(time * 0.7), Math.sin(time * 0.5) * 6.5);

    halo.material.opacity = 0.45 * power;
    renderer.toneMappingExposure = 0.45 + 0.4 * lightLevel;
  }

  return { update };
}

/**
 * Carte d'environnement pour les reflets du métal : on photographie une petite
 * scène (pièce sombre, bandes lumineuses blanches, un panneau orange) avec le
 * PMREMGenerator. Les couleurs dépassent 1 pour simuler des sources intenses.
 */
function createStudioEnvironment(renderer) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const studio = new THREE.Scene();
  studio.add(new THREE.Mesh(
    new THREE.BoxGeometry(40, 40, 40),
    new THREE.MeshBasicMaterial({ color: 0x0c0d0f, side: THREE.BackSide }),
  ));

  const addPanel = (width, height, color, intensity, position) => {
    const panel = new THREE.Mesh(
      new THREE.PlaneGeometry(width, height),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(intensity), side: THREE.DoubleSide }),
    );
    panel.position.set(...position);
    panel.lookAt(0, 0, 0);
    studio.add(panel);
  };
  // Bande de plafond fine et peu intense : les faces horizontales (disques,
  // engrenages) la reflètent vers la caméra et saturaient en blanc.
  addPanel(24, 0.8, 0xffffff, 0.45, [0, 16, -6]);
  addPanel(1.4, 18, 0xe8eef5, 3, [-16, 3, 6]);
  addPanel(1.0, 14, 0xffffff, 2.5, [12, 2, 11]);
  addPanel(8, 12, 0xff6a14, 2.2, [15, 0, -8]);
  addPanel(16, 1.0, 0xffffff, 2, [3, 7, -16]);

  const texture = pmrem.fromScene(studio, 0.03).texture;
  pmrem.dispose();
  return texture;
}

/** Sol sombre, grille technique et cercle gradué orange. Renvoie le cercle (son opacité suit l'énergie). */
function addFloor(scene) {
  const floor = new THREE.Mesh(
    new THREE.CircleGeometry(40, 64),
    new THREE.MeshStandardMaterial({ color: 0x020203, metalness: 0, roughness: 1 }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = FLOOR_Y;
  floor.receiveShadow = true;
  scene.add(floor);

  const grid = new THREE.GridHelper(44, 44, 0x2a2e33, 0x16181b);
  grid.position.y = FLOOR_Y + 0.01;
  grid.material.transparent = true;
  grid.material.opacity = 0.55;
  scene.add(grid);

  const haloMaterial = new THREE.MeshBasicMaterial({ color: 0xff7a1a, transparent: true, opacity: 0.5 });
  const halo = new THREE.Mesh(new THREE.RingGeometry(5.6, 5.64, 128), haloMaterial);
  halo.rotation.x = -Math.PI / 2;
  halo.position.y = FLOOR_Y + 0.02;
  scene.add(halo);

  // Graduations : 72 traits (tous les 5°), un plus long tous les 30°.
  const shortTick = new THREE.PlaneGeometry(0.03, 0.22);
  const longTick = new THREE.PlaneGeometry(0.03, 0.5);
  for (let i = 0; i < 72; i++) {
    const angle = (i / 72) * TAU;
    const isLong = i % 6 === 0;
    const radius = 5.95 + (isLong ? 0.14 : 0);
    const tick = new THREE.Mesh(isLong ? longTick : shortTick, haloMaterial);
    tick.position.set(Math.cos(angle) * radius, FLOOR_Y + 0.02, Math.sin(angle) * radius);
    tick.rotation.set(-Math.PI / 2, 0, -angle + Math.PI / 2);
    scene.add(tick);
  }
  return halo;
}

/** Éclairage trois points (clé, contre-jour orange, remplissage) + noyau + lumière en orbite. */
function addLights(scene, isMobile) {
  const lights = {
    hemi: new THREE.HemisphereLight(0xc4ccd6, 0x0a0a0b, LIGHT_LEVELS.hemi),
    key: new THREE.DirectionalLight(0xffffff, LIGHT_LEVELS.key),
    rim: new THREE.DirectionalLight(0xff9a50, LIGHT_LEVELS.rim),
    fill: new THREE.DirectionalLight(0xdfe8ff, LIGHT_LEVELS.fill),
    core: new THREE.PointLight(0xff6a14, LIGHT_LEVELS.core, 7, 2),
    orbit: new THREE.PointLight(0xff8a3a, LIGHT_LEVELS.orbit, 11, 2),
  };

  // Lumière clé placée sur le côté : vue d'en haut, elle se reflétait
  // directement dans les faces planes et les brûlait.
  lights.key.position.set(9, 8, 3);
  lights.key.castShadow = true;
  lights.key.shadow.mapSize.setScalar(isMobile ? 1024 : 2048);
  // Volume d'ombre assez large pour couvrir la machine entièrement éclatée.
  Object.assign(lights.key.shadow.camera, { left: -11, right: 11, top: 11, bottom: -11, near: 1, far: 40 });
  lights.key.shadow.bias = -0.0005;
  lights.key.shadow.normalBias = 0.02;

  // Contre-jour et remplissage à ~45° de hauteur : plus bas, ils tombaient à
  // l'élévation de la caméra et les faces horizontales du métal les
  // renvoyaient comme un miroir (engrenages blancs).
  lights.rim.position.set(-6, 9, -5);
  lights.fill.position.set(-6, 8, 6);
  lights.core.position.set(0, 0.6, 0);

  Object.values(lights).forEach((light) => scene.add(light));
  return lights;
}
