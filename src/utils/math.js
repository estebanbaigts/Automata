/**
 * Petites fonctions mathématiques utilisées partout (animation, caméra, interface).
 */

export const TAU = Math.PI * 2;

export const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

export const lerp = (a, b, t) => a + (b - a) * t;

/** Interpolation douce entre 0 et 1 quand `x` passe de `edge0` à `edge1`. */
export function smoothstep(edge0, edge1, x) {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

/** Courbe d'accélération puis de décélération (cubique). */
export const easeInOutCubic = (t) =>
  t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

/**
 * Rapproche `current` de `target` de façon indépendante du framerate :
 * le résultat est le même à 30 ou à 144 images par seconde.
 * `lambda` règle la vitesse (plus il est grand, plus on rattrape vite).
 */
export const damp = (current, target, lambda, dt) =>
  lerp(current, target, 1 - Math.exp(-lambda * dt));

/** Coefficient d'amortissement équivalent, pour les méthodes `.lerp()` de Three.js. */
export const dampFactor = (lambda, dt) => 1 - Math.exp(-lambda * dt);

/** Ramène un angle dans l'intervalle ]-π, π]. */
export const normalizeAngle = (angle) => Math.atan2(Math.sin(angle), Math.cos(angle));
