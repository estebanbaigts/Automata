/**
 * Caméra en orbite autour de la machine.
 *
 * La position souhaitée est calculée en coordonnées sphériques à partir de
 * `cameraRig` (animé par GSAP à chaque changement de chapitre) et de
 * `userOrbit` (glisser de l'utilisateur). La caméra réelle la rattrape en
 * douceur : les transitions restent fluides même si une animation est
 * interrompue en cours de route.
 */
import * as THREE from 'three';
import { clamp, dampFactor } from '../utils/math.js';
import { componentWorldCenter } from './machine.js';

const INERTIA = 0.93; // part de la vitesse de glisser conservée à chaque image

export function createCameraRig({ camera, machine, rig, orbit, state, media }) {
  const desiredPosition = new THREE.Vector3();
  const desiredTarget = new THREE.Vector3();
  const currentTarget = new THREE.Vector3(0, 0.9, 0);
  const focusPoint = new THREE.Vector3();
  let firstFrame = true;

  function update(dt, isDragging) {
    // Inertie : la machine continue de tourner un instant après le glisser.
    if (!isDragging) {
      orbit.theta += orbit.velocity;
      orbit.velocity *= INERTIA;
      if (Math.abs(orbit.velocity) < 1e-5) orbit.velocity = 0;
    }

    const explode = state.explode;
    const mobile = media.isMobile;

    // La caméra recule et prend de la hauteur pour accompagner l'éclatement.
    const radius = rig.r + explode * (mobile ? 11 : 8.5);
    const phi = clamp(rig.phi + orbit.phi - Math.min(explode, 1.2) * 0.12, 0.55, 1.5);
    const theta = rig.theta + orbit.theta;

    machine.root.updateMatrixWorld();
    desiredTarget.set(0, rig.ty + Math.min(explode, 1) * 1.5, 0);
    if (state.focus > 0) {
      componentWorldCenter(machine, state.selected, focusPoint);
      if (mobile) focusPoint.y -= 1.2; // sur mobile, le panneau occupe le bas de l'écran
      desiredTarget.lerp(focusPoint, state.focus);
    }

    desiredPosition
      .set(Math.sin(phi) * Math.cos(theta), Math.cos(phi), Math.sin(phi) * Math.sin(theta))
      .multiplyScalar(radius)
      .add(desiredTarget);

    const k = firstFrame ? 1 : dampFactor(5, dt);
    firstFrame = false;
    camera.position.lerp(desiredPosition, k);
    currentTarget.lerp(desiredTarget, k);
    camera.lookAt(currentTarget);

    // Décale l'image vers la droite pour laisser la place au panneau de gauche,
    // sans déplacer la caméra (la perspective reste centrée sur la machine).
    const { innerWidth: width, innerHeight: height } = window;
    camera.setViewOffset(width, height, -width * rig.shift * 0.5, 0, width, height);
  }

  return { update };
}
