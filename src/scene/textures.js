/**
 * Textures générées par code (aucune image à télécharger).
 */
import * as THREE from 'three';

/**
 * Métal brossé : des milliers de traits horizontaux de gris variés.
 * Utilisée comme carte de rugosité et de relief, elle crée les stries qui
 * accrochent la lumière sur l'acier et l'aluminium.
 */
export function createBrushedMetalTexture(renderer) {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#7d7d7d';
  ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 5200; i++) {
    const grey = 95 + Math.floor(Math.random() * 90);
    const x = Math.random() * size;
    const y = Math.random() * size;
    const length = 30 + Math.random() * 320;
    ctx.strokeStyle = `rgba(${grey},${grey},${grey},${0.12 + Math.random() * 0.3})`;
    ctx.lineWidth = 0.3 + Math.random() * 1.1;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + length, y);
    ctx.stroke();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(2, 2);
  texture.anisotropy = renderer.capabilities.getMaxAnisotropy();
  return texture;
}

/** Point lumineux à bord doux, pour les particules et les halos. */
export function createGlowTexture() {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');

  const gradient = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  gradient.addColorStop(0, 'rgba(255,255,255,1)');
  gradient.addColorStop(0.25, 'rgba(255,255,255,0.8)');
  gradient.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, size, size);

  return new THREE.CanvasTexture(canvas);
}
