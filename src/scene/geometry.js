/**
 * Aides à la construction de la géométrie.
 */
import * as THREE from 'three';
import { TAU } from '../utils/math.js';

/** Crée un mesh déjà positionné. */
export function mesh(geometry, material, x = 0, y = 0, z = 0) {
  const object = new THREE.Mesh(geometry, material);
  object.position.set(x, y, z);
  return object;
}

/** Point à `radius` de l'axe vertical, à l'angle `angle` (radians) et à la hauteur `y`. */
export const polar = (radius, angle, y) =>
  new THREE.Vector3(Math.cos(angle) * radius, y, Math.sin(angle) * radius);

/**
 * Roue dentée extrudée, posée à plat (axe de rotation vertical).
 *
 * Chaque dent occupe un « pas » angulaire : elle monte de 0,20 à 0,45 du pas
 * et le creux est centré à 0,825 du pas. Ces proportions servent à caler la
 * phase des engrenages pour qu'ils s'engrènent (voir machine.js).
 *
 * @param {number} radius      rayon en tête de dent
 * @param {number} teeth       nombre de dents
 * @param {number} depth       épaisseur
 * @param {number} holeRadius  rayon de l'alésage central
 * @param {number} lightening  nombre de trous d'allègement (0 = aucun)
 * @param {number} toothHeight hauteur des dents
 */
export function gearGeometry(radius, teeth, depth, holeRadius, lightening = 0, toothHeight = 0.13) {
  const root = radius - toothHeight;
  const pitch = TAU / teeth;
  const shape = new THREE.Shape();

  for (let i = 0; i < teeth; i++) {
    const start = i * pitch;
    const profile = [
      [root, start],
      [radius, start + pitch * 0.2],
      [radius, start + pitch * 0.45],
      [root, start + pitch * 0.65],
    ];
    profile.forEach(([r, angle], j) => {
      const x = Math.cos(angle) * r;
      const y = Math.sin(angle) * r;
      if (i === 0 && j === 0) shape.moveTo(x, y);
      else shape.lineTo(x, y);
    });
  }
  shape.closePath();

  shape.holes.push(circlePath(0, 0, holeRadius));
  if (lightening) {
    const ringRadius = (holeRadius + root * 0.78) / 2;
    const holeSize = (root * 0.78 - holeRadius) * 0.32;
    for (let i = 0; i < lightening; i++) {
      const angle = (i / lightening) * TAU;
      shape.holes.push(circlePath(Math.cos(angle) * ringRadius, Math.sin(angle) * ringRadius, holeSize));
    }
  }

  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth, bevelEnabled: true, bevelThickness: 0.025, bevelSize: 0.02, bevelSegments: 1, curveSegments: 20,
  });
  geometry.translate(0, 0, -depth / 2);
  geometry.rotateX(-Math.PI / 2);
  return geometry;
}

function circlePath(x, y, radius) {
  const path = new THREE.Path();
  path.absarc(x, y, radius, 0, TAU, true);
  return path;
}
