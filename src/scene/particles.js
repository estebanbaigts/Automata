/**
 * Flux d'énergie : des particules lumineuses qui circulent le long d'un trajet.
 *
 * Chaque flux est un nuage de points (THREE.Points) dont on recalcule les
 * positions à chaque image. Le trajet est fourni par un « échantillonneur » :
 * une fonction (u, index, out) qui écrit dans `out` la position au paramètre
 * u ∈ [0, 1[. Le nuage est attaché à la pièce qui le porte, il suit donc
 * automatiquement l'éclatement de la machine.
 */
import * as THREE from 'three';
import { TAU, clamp } from '../utils/math.js';

const point = new THREE.Vector3();

/**
 * Échantillonneur le long d'une courbe. Les points sont précalculés à espacement
 * constant : à l'exécution on ne fait qu'une interpolation linéaire, bien plus
 * rapide que `curve.getPointAt()`.
 */
export function createCurveSampler(curve, resolution = 300) {
  const points = curve.getSpacedPoints(resolution);
  return (u, _index, out) => {
    const f = u * resolution;
    const k = Math.floor(f);
    return out.lerpVectors(points[k], points[Math.min(k + 1, resolution)], f - k);
  };
}

/** Échantillonneur en hélice (plusieurs brins qui montent autour d'un cylindre). */
export function createHelixSampler({ radius, bottom, height, turns, strands }) {
  return (u, index, out) => {
    const angle = u * TAU * turns + ((index % strands) * TAU) / strands;
    return out.set(Math.cos(angle) * radius, bottom + u * height, Math.sin(angle) * radius);
  };
}

/**
 * Crée un flux de `count` particules sur le trajet `sampler`, attaché à `parent`.
 * Chaque particule a sa propre vitesse et un léger décalage pour éviter l'effet « file indienne ».
 */
export function createFlow(parent, sampler, { count, speed, glowTexture }) {
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const seeds = new Float32Array(count);
  const speeds = new Float32Array(count);
  const jitter = new Float32Array(count * 3);

  for (let i = 0; i < count; i++) {
    seeds[i] = Math.random();
    speeds[i] = speed * (0.75 + Math.random() * 0.5);
    for (let axis = 0; axis < 3; axis++) jitter[i * 3 + axis] = Math.random() - 0.5;

    // Un quart des particules est « chauffé à blanc », les autres sont orange.
    const whiteHot = Math.random() < 0.25;
    colors[i * 3] = 1;
    colors[i * 3 + 1] = whiteHot ? 0.88 : 0.42 + Math.random() * 0.12;
    colors[i * 3 + 2] = whiteHot ? 0.7 : 0.08;
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));

  const material = new THREE.PointsMaterial({
    size: 0.13,
    map: glowTexture,
    vertexColors: true,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false; // les positions changent à chaque image
  points.renderOrder = 5;       // dessinées après les pièces transparentes
  parent.add(points);

  return { points, positions, seeds, speeds, jitter, count, sampler };
}

/**
 * Avance tous les flux.
 * @param {number} flowTime temps du flux (accéléré quand la machine tourne vite)
 * @param {number} level    intensité du flux (0,45 au repos, 1 dans « System »)
 * @param {number} power    énergie du noyau (0 machine éteinte, 1 allumée)
 */
export function updateFlows(flows, flowTime, level, power) {
  const spread = 0.09 + level * 0.03;
  for (const flow of flows) {
    flow.points.material.opacity = clamp(power, 0, 1) * (0.35 + level * 0.65);
    flow.points.material.size = 0.11 + level * 0.06;

    const { positions, seeds, speeds, jitter, sampler } = flow;
    for (let i = 0; i < flow.count; i++) {
      const u = (seeds[i] + flowTime * speeds[i]) % 1;
      sampler(u, i, point);
      positions[i * 3] = point.x + jitter[i * 3] * spread;
      positions[i * 3 + 1] = point.y + jitter[i * 3 + 1] * spread;
      positions[i * 3 + 2] = point.z + jitter[i * 3 + 2] * spread;
    }
    flow.points.geometry.attributes.position.needsUpdate = true;
  }
}
