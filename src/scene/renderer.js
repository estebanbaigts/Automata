/**
 * Renderer WebGL, scène, caméra et chaîne de post-processing.
 *
 * Chaîne de rendu :
 *   RenderPass  → la scène est rendue dans une cible multi-échantillonnée (MSAA)
 *                 en demi-flottants, ce qui garde l'anticrénelage et évite les
 *                 bandes de couleur dans les noirs ;
 *   UnrealBloom → les zones très lumineuses diffusent un halo ;
 *   Gamma       → conversion linéaire → sRGB pour l'affichage.
 *
 * Avec Three r128, le tone mapping est appliqué dès le rendu dans la cible ; seule
 * la conversion sRGB doit être ajoutée en fin de chaîne.
 */
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { GammaCorrectionShader } from 'three/examples/jsm/shaders/GammaCorrectionShader.js';
import { BLOOM } from '../config.js';

const BACKGROUND = 0x08090a;

export function createRenderer(canvas, { isMobile }) {
  // L'anticrénelage natif est inutile : il ne s'applique pas aux cibles du composer.
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, stencil: false, powerPreference: 'high-performance' });
  renderer.outputEncoding = THREE.sRGBEncoding;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.9;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(BACKGROUND);
  scene.fog = new THREE.Fog(BACKGROUND, 24, 55);

  const camera = new THREE.PerspectiveCamera(34, innerWidth / innerHeight, 0.1, 200);

  const composer = new EffectComposer(renderer, createSceneTarget(renderer, isMobile));
  composer.addPass(new RenderPass(scene, camera));
  composer.addPass(new UnrealBloomPass(new THREE.Vector2(512, 512), BLOOM.strength, BLOOM.radius, BLOOM.threshold));
  composer.addPass(new ShaderPass(GammaCorrectionShader));

  return { renderer, scene, camera, composer };
}

/**
 * Cible de rendu principale : MSAA en WebGL2, demi-flottants si le GPU sait
 * écrire dedans (extension EXT_color_buffer_float), sinon 8 bits.
 */
function createSceneTarget(renderer, isMobile) {
  const isWebGL2 = renderer.capabilities.isWebGL2;
  const canRenderFloat = isWebGL2 && renderer.extensions.has('EXT_color_buffer_float');
  const options = {
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
    format: THREE.RGBAFormat,
    type: canRenderFloat ? THREE.HalfFloatType : THREE.UnsignedByteType,
  };
  if (!isWebGL2) return new THREE.WebGLRenderTarget(2, 2, options);

  const target = new THREE.WebGLMultisampleRenderTarget(2, 2, options);
  target.samples = isMobile ? 2 : 4;
  return target;
}
