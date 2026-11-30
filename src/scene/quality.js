/**
 * Régulateur de qualité : maintient le site autour de 60 images par seconde.
 *
 * Chaque seconde, on mesure le framerate réel :
 *   - sous 52 fps, on baisse la résolution de rendu (pixel ratio) par paliers ;
 *     une fois au minimum, les ombres ne sont plus recalculées qu'une image sur deux ;
 *   - au-dessus de 58 fps pendant trois secondes, on remonte d'un cran
 *     (ombres d'abord, puis résolution).
 * L'écart entre les deux seuils évite que la qualité oscille en permanence.
 */

const LOW_FPS = 52;
const HIGH_FPS = 58;
const STABLE_SECONDS = 3;
const STEP_DOWN = 0.15;
const STEP_UP = 0.1;

export class AdaptiveQuality {
  constructor(renderer, composer, { isMobile }) {
    this.renderer = renderer;
    this.composer = composer;
    this.maxRatio = Math.min(devicePixelRatio, isMobile ? 1.5 : 1.75);
    this.minRatio = 0.65;
    this.ratio = Math.min(this.maxRatio, 1.25);
    this.elapsed = 0;
    this.frames = 0;
    this.stableSeconds = 0;
    this.halfRateShadows = false;
    this.frameIndex = 0;
  }

  /** Redimensionne le canvas et toutes les cibles du composer. */
  resize() {
    const { innerWidth: width, innerHeight: height } = window;
    this.renderer.setPixelRatio(this.ratio);
    this.renderer.setSize(width, height, false);
    this.composer.setPixelRatio(this.ratio);
    this.composer.setSize(width, height);
  }

  /** À appeler à chaque image avec la durée brute de l'image (en secondes). */
  sample(frameSeconds) {
    // Ignore les images après un changement d'onglet : elles faussent la mesure.
    if (document.hidden || frameSeconds > 0.5) return;

    this.elapsed += frameSeconds;
    this.frames++;
    if (this.elapsed >= 1) {
      this.adjust(this.frames / this.elapsed);
      this.elapsed = 0;
      this.frames = 0;
    }

    if (this.halfRateShadows) {
      this.renderer.shadowMap.needsUpdate = ++this.frameIndex % 2 === 0;
    }
  }

  adjust(fps) {
    if (fps < LOW_FPS) {
      this.stableSeconds = 0;
      if (this.ratio > this.minRatio + 0.01) {
        this.ratio = Math.max(this.minRatio, this.ratio - STEP_DOWN);
        this.resize();
      } else if (!this.halfRateShadows) {
        this.setHalfRateShadows(true);
      }
      return;
    }

    if (fps > HIGH_FPS && ++this.stableSeconds >= STABLE_SECONDS) {
      this.stableSeconds = 0;
      if (this.halfRateShadows) {
        this.setHalfRateShadows(false);
      } else if (this.ratio < this.maxRatio - 0.01) {
        this.ratio = Math.min(this.maxRatio, this.ratio + STEP_UP);
        this.resize();
      }
    }
  }

  setHalfRateShadows(enabled) {
    this.halfRateShadows = enabled;
    this.renderer.shadowMap.autoUpdate = !enabled;
  }
}
