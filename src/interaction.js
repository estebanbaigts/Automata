/**
 * Interactions à la souris et au doigt sur la scène 3D :
 *   - glisser pour faire pivoter la machine (avec inertie, gérée par la caméra) ;
 *   - cliquer sur une pièce pour la sélectionner ;
 *   - survoler une pièce pour afficher son nom.
 *
 * Un « clic » est un appui relâché sans avoir bougé de plus de quelques pixels,
 * pour ne pas sélectionner une pièce à la fin d'un glisser.
 */
import * as THREE from 'three';
import { clamp } from './utils/math.js';

const DRAG_THRESHOLD = 4;  // px avant qu'un appui devienne un glisser
const CLICK_TOLERANCE = 6; // px de mouvement tolérés pour un clic

export function createPointerControls({ canvas, camera, machine, orbit, tooltip, onPick }) {
  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  let drag = null;
  let pointer = null;
  let pointerMoved = false;
  let hoverKey = null;

  /** Composant sous le point (x, y) de l'écran ; ignore les pièces presque invisibles. */
  function pick(x, y) {
    ndc.set((x / innerWidth) * 2 - 1, -(y / innerHeight) * 2 + 1);
    raycaster.setFromCamera(ndc, camera);
    const hit = raycaster
      .intersectObjects(machine.pickables, false)
      .find(({ object }) => machine.components[object.userData.component].opacity > 0.5);
    return hit ? hit.object.userData.component : null;
  }

  canvas.addEventListener('pointerdown', (event) => {
    drag = { x: event.clientX, y: event.clientY, id: event.pointerId, distance: 0 };
  });

  addEventListener('pointermove', (event) => {
    pointer = [event.clientX, event.clientY];
    pointerMoved = true;
    if (!drag || event.pointerId !== drag.id) return;

    const dx = event.clientX - drag.x;
    const dy = event.clientY - drag.y;
    drag.x = event.clientX;
    drag.y = event.clientY;
    drag.distance += Math.abs(dx) + Math.abs(dy);
    if (drag.distance <= DRAG_THRESHOLD) return;

    canvas.classList.add('drag');
    orbit.velocity = -dx * 0.006;
    orbit.theta += orbit.velocity;
    // Au doigt, le geste vertical sert à faire défiler la page : on ne l'utilise pas.
    if (event.pointerType !== 'touch') orbit.phi = clamp(orbit.phi - dy * 0.004, -0.6, 0.35);
  });

  addEventListener('pointerup', (event) => {
    if (!drag || event.pointerId !== drag.id) return;
    canvas.classList.remove('drag');
    if (drag.distance < CLICK_TOLERANCE) {
      const key = pick(event.clientX, event.clientY);
      if (key) onPick(key);
    }
    drag = null;
  });

  addEventListener('pointercancel', () => {
    drag = null;
    canvas.classList.remove('drag');
  });
  canvas.addEventListener('pointerleave', () => { pointer = null; });

  /** À appeler à chaque image : ne lance un rayon que si le pointeur a bougé. */
  function updateHover() {
    if (pointer && !drag && pointerMoved) {
      pointerMoved = false;
      hoverKey = pick(pointer[0], pointer[1]);
      canvas.classList.toggle('hot', Boolean(hoverKey));
      if (hoverKey) {
        const { code, name } = machine.components[hoverKey].info;
        tooltip.textContent = `${code} · ${name}`;
        tooltip.style.opacity = 1;
        tooltip.style.transform = `translate(${pointer[0] + 14}px, ${pointer[1] + 14}px)`;
      } else {
        tooltip.style.opacity = 0;
      }
    } else if (!pointer && hoverKey) {
      hoverKey = null;
      tooltip.style.opacity = 0;
      canvas.classList.remove('hot');
    }
  }

  return {
    updateHover,
    get hoverKey() { return hoverKey; },
    get isDragging() { return drag !== null && drag.distance > DRAG_THRESHOLD; },
  };
}
