/**
 * AUTOMATA — point d'entrée.
 *
 * Ce fichier assemble les modules et contient la « mise en scène » :
 *   - setChapter()     : ce qui change quand on entre dans un chapitre ;
 *   - selectComponent(): sélection d'un sous-ensemble et vol de la caméra ;
 *   - frame()          : la boucle de rendu, appelée à chaque image.
 *
 * Organisation du code :
 *   config.js            contenu et réglages
 *   state.js             état partagé, animé par GSAP et lu par la boucle
 *   scene/               rendu 3D (renderer, plateau, machine, particules, caméra)
 *   ui/                  interface HTML (étiquettes, fiches, jauges)
 *   interaction.js       souris / tactile
 *   boot.js, scroll.js   séquence de démarrage, pilotage au défilement
 */
import * as THREE from 'three';
import { gsap } from 'gsap';
import { CAMERA_PRESETS } from './config.js';
import { media, state, cameraRig, userOrbit } from './state.js';
import { clamp, damp, normalizeAngle, smoothstep } from './utils/math.js';
import { createRenderer } from './scene/renderer.js';
import { AdaptiveQuality } from './scene/quality.js';
import { createBrushedMetalTexture, createGlowTexture } from './scene/textures.js';
import { createStage } from './scene/stage.js';
import {
  buildMachine, animateMechanisms, updateEmitters, applyExplode, updateVisibility, componentWorldCenter,
} from './scene/machine.js';
import { updateFlows } from './scene/particles.js';
import { createCameraRig } from './scene/camera-rig.js';
import { createPointerControls } from './interaction.js';
import { createExplodedLabels } from './ui/labels.js';
import { createComponentPanel } from './ui/component-panel.js';
import { createReadouts } from './ui/readouts.js';
import { createBootSequence } from './boot.js';
import { setupScroll, scrollToChapter } from './scroll.js';

const $ = (selector) => document.querySelector(selector);
const smoothMotion = !media.reducedMotion;

/* ------------------------------------------------------------------------ */
/* Scène                                                                    */
/* ------------------------------------------------------------------------ */

const canvas = $('#stage');
const { renderer, scene, camera, composer } = createRenderer(canvas, { isMobile: media.isMobile });
const quality = new AdaptiveQuality(renderer, composer, { isMobile: media.isMobile });
const stage = createStage(scene, renderer, { isMobile: media.isMobile });

const machine = buildMachine({
  brushedTexture: createBrushedMetalTexture(renderer),
  glowTexture: createGlowTexture(),
});
scene.add(machine.root);
$('#pieceCount').textContent = `${machine.pieces.length} pièces`;

const cameraController = createCameraRig({ camera, machine, rig: cameraRig, orbit: userOrbit, state, media });

/* ------------------------------------------------------------------------ */
/* Interface                                                                */
/* ------------------------------------------------------------------------ */

const labels = createExplodedLabels({ container: $('#tags'), panel: $('#exploded .panel'), machine, camera, media });
const readouts = createReadouts();
const componentPanel = createComponentPanel({
  list: $('#complist'),
  detail: $('#detail'),
  machine,
  animate: smoothMotion,
  onSelect: (key) => selectComponent(key, { fromUser: true }),
});
const pointer = createPointerControls({
  canvas,
  camera,
  machine,
  orbit: userOrbit,
  tooltip: $('#tip'),
  onPick: (key) => selectComponent(key, { fromUser: true }),
});
const boot = createBootSequence({
  state,
  machine,
  log: $('#bootlog'),
  status: $('#hudState'),
  titleLetters: '#title span',
  reducedMotion: media.reducedMotion,
});

/* ------------------------------------------------------------------------ */
/* Mise en scène                                                            */
/* ------------------------------------------------------------------------ */

/** Ce qui change en entrant dans un chapitre : caméra, transparence, flux, rotation. */
function setChapter(chapter) {
  if (state.mode === chapter) return;
  state.mode = chapter;
  document.querySelectorAll('.chapters a').forEach((link) => link.classList.toggle('on', link.dataset.ch === chapter));

  if (chapter === 'components') {
    // La machine s'immobilise pour qu'on puisse viser une pièce.
    gsap.to(state, { rot: 0, xray: 0, flow: 0.45, duration: 1 });
    selectComponent(state.selected);
    return;
  }

  gsap.to(state, { focus: 0, duration: 1.4, ease: 'power3.inOut' });

  const preset = { ...CAMERA_PRESETS[chapter] };
  if (media.isMobile) {
    // Écran étroit : pas de panneau latéral, on recule davantage et on remonte la machine.
    preset.shift = 0;
    preset.r += chapter === 'init' ? 9.5 : 11;
    preset.ty -= chapter === 'init' ? 0 : 2.2;
  }
  gsap.to(cameraRig, { ...preset, duration: 1.8, ease: 'power3.inOut', overwrite: 'auto' });
  gsap.to(state, {
    rot: chapter === 'exploded' ? 0.35 : 1,
    xray: chapter === 'system' ? 1 : 0,
    flow: chapter === 'system' ? 1 : 0.45,
    duration: 1.4,
    ease: 'power2.inOut',
  });
}

/**
 * Sélectionne un sous-ensemble. Depuis un autre chapitre, un clic sur la
 * machine amène d'abord au chapitre « Components » (qui rappellera cette fonction).
 */
function selectComponent(key, { fromUser = false } = {}) {
  state.selected = key;
  componentPanel.show(key);
  if (fromUser && state.mode !== 'components') {
    scrollToChapter('components', { smooth: smoothMotion });
    return;
  }
  if (state.mode === 'components') flyToComponent(key);
}

const focusCenter = new THREE.Vector3();

/** Fait pivoter la caméra face au sous-ensemble et cadre selon sa taille. */
function flyToComponent(key) {
  machine.root.updateMatrixWorld();
  componentWorldCenter(machine, key, focusCenter);
  const distanceFromAxis = Math.hypot(focusCenter.x, focusCenter.z);
  const currentTheta = cameraRig.theta + userOrbit.theta;

  // Les pièces centrales (noyau, châssis…) se voient de partout : on garde l'angle actuel.
  // Sinon on vient se placer devant la pièce, légèrement de biais (+0,35 rad).
  let theta = currentTheta;
  if (distanceFromAxis > 0.6) {
    theta = currentTheta + normalizeAngle(Math.atan2(focusCenter.z, focusCenter.x) - currentTheta) + 0.35;
  }

  const phi = key === 'chassis' ? 0.85 : key === 'head' || key === 'turbine' ? 1.0 : 1.18;
  const radius = clamp(machine.components[key].radius * 2.4 + 3.2, 6.5, 15) * (media.isMobile ? 1.8 : 1);

  gsap.to(userOrbit, { theta: 0, phi: 0, duration: 1.2, ease: 'power3.inOut', overwrite: true });
  gsap.to(cameraRig, { theta, phi, r: radius, shift: media.isMobile ? 0 : 0.28, duration: 1.6, ease: 'power3.inOut', overwrite: 'auto' });
  gsap.to(state, { focus: 1, duration: 1.6, ease: 'power3.inOut' });
}

/* ------------------------------------------------------------------------ */
/* Défilement et boutons                                                    */
/* ------------------------------------------------------------------------ */

const scroll = setupScroll({
  onChapter: setChapter,
  onExplodedEnter: labels.measurePanel,
  onExplodeProgress: (amount, progress) => {
    state.scrollExplode = amount;
    // Un bouton Reconstruire/Décomposer garde la main jusqu'à ce qu'on défile à nouveau.
    if (state.override !== null && Math.abs(progress - state.overrideAt) > 0.04) state.override = null;
  },
  animatePanels: smoothMotion,
});

const forceExplode = (value) => {
  state.override = value;
  state.overrideAt = scroll.explodedProgress();
};
$('#btnRebuild').addEventListener('click', () => forceExplode(0));
$('#btnExplode').addEventListener('click', () => forceExplode(1));

document.querySelectorAll('[data-go]').forEach((button) =>
  button.addEventListener('click', () => scrollToChapter(button.dataset.go, { smooth: smoothMotion })));
document.querySelectorAll('.chapters a').forEach((link) =>
  link.addEventListener('click', (event) => {
    event.preventDefault();
    scrollToChapter(link.dataset.ch, { smooth: smoothMotion });
  }));

$('#btnRestart').addEventListener('click', () => {
  scrollTo({ top: 0, behavior: 'auto' });
  setTimeout(() => {
    setChapter('init');
    boot.play();
  }, 60);
});

function resize() {
  quality.resize();
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  labels.measure();
}
addEventListener('resize', resize);
document.fonts?.ready.then(labels.measure);

/* ------------------------------------------------------------------------ */
/* Boucle de rendu                                                          */
/* ------------------------------------------------------------------------ */

const clock = new THREE.Clock();
let time = 0;
let motorAngle = 0;
let pistonPhase = 0;
let flowTime = 0;

function frame() {
  const frameSeconds = clock.getDelta();
  // Plafonné à 50 ms : après un onglet en arrière-plan, rien ne fait de bond.
  const dt = Math.min(frameSeconds, 0.05);
  time += dt;
  quality.sample(frameSeconds);

  // Mécanismes. `spin` monte de 0 à 1 au démarrage.
  const speed = state.spin * (media.reducedMotion ? 0.4 : 1);
  motorAngle += dt * speed * 1.4;
  pistonPhase += dt * speed * 7;
  flowTime += dt * (0.35 + state.flow * 0.9) * Math.max(state.power, 0.05);
  machine.root.rotation.y += dt * 0.07 * state.rot * speed;
  animateMechanisms(machine, motorAngle, pistonPhase);

  // Lumières et émissifs, avec un léger scintillement du plasma.
  const flicker = 1 + Math.sin(time * 23) * 0.03 + Math.sin(time * 7.3) * 0.05;
  stage.update({ lights: state.lights, power: state.power, xray: state.xray, flicker, time });
  updateEmitters(machine, { power: state.power, lights: state.lights, flicker, time });

  // Éclatement : le plus fort entre la séquence de démarrage et la demande du chapitre 03.
  const requested = state.mode === 'exploded' ? (state.override ?? state.scrollExplode) : 0;
  const goal = Math.max(requested, state.introExplode);
  state.explode = state.introExplode > 0 ? goal : damp(state.explode, goal, 4, dt);
  applyExplode(machine, state.explode);

  updateVisibility(machine, dt, time, {
    mode: state.mode, selected: state.selected, focus: state.focus, xray: state.xray, hoverKey: pointer.hoverKey,
  });
  updateFlows(machine.flows, flowTime, state.flow, state.power);

  cameraController.update(dt, pointer.isDragging);
  pointer.updateHover();

  const showLabels = state.mode === 'exploded' && state.introExplode === 0;
  labels.layout(showLabels ? smoothstep(0.35, 0.7, state.explode) : 0);
  readouts.update(dt, time, state);

  composer.render(dt);
  requestAnimationFrame(frame);
}

/* ------------------------------------------------------------------------ */
/* Démarrage                                                                */
/* ------------------------------------------------------------------------ */

resize();
componentPanel.show(state.selected);
boot.play();
requestAnimationFrame(frame);
