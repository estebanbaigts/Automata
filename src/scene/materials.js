/**
 * Matériaux PBR de la machine.
 *
 * Chaque sous-ensemble reçoit son propre jeu de matériaux : on peut ainsi
 * régler l'opacité ou la surbrillance d'un composant sans toucher aux autres.
 */
import * as THREE from 'three';

export function createMaterialSet(brushedTexture) {
  const glow = new THREE.MeshStandardMaterial({
    color: 0x1a0a00, emissive: 0xff6a14, emissiveIntensity: 3, metalness: 0, roughness: 1,
  });
  const white = new THREE.MeshStandardMaterial({
    color: 0x222222, emissive: 0xf2f6ff, emissiveIntensity: 2.2, metalness: 0, roughness: 1,
  });
  // Intensité nominale, modulée ensuite par l'énergie du noyau.
  glow.userData.baseEmissive = 3;
  white.userData.baseEmissive = 2.2;

  return {
    /** Acier brossé : pièces de structure. */
    steel: new THREE.MeshStandardMaterial({
      color: 0x848b92, metalness: 1, roughness: 0.95,
      roughnessMap: brushedTexture, bumpMap: brushedTexture, bumpScale: 0.0015, envMapIntensity: 0.95,
    }),
    /** Aluminium satiné, plus clair : pièces mobiles et colonnes. Rugosité uniforme : avec
     *  la texture brossée, ses faces planes renvoyaient des reflets blancs. */
    alu: new THREE.MeshStandardMaterial({
      color: 0xa9aeb3, metalness: 1, roughness: 0.62, envMapIntensity: 0.9,
    }),
    /** Métal sombre : carters, corps de vérins, conduits. */
    dark: new THREE.MeshStandardMaterial({ color: 0x2a2e33, metalness: 0.85, roughness: 0.5, envMapIntensity: 0.9 }),
    /** Orange incandescent : plasma, bandes lumineuses. */
    glow,
    /** Blanc froid : projecteurs de l'unité de contrôle. */
    white,
  };
}

/** Vrai pour les matériaux qui émettent leur propre lumière. */
export const isEmitter = (material) => material.userData.baseEmissive !== undefined;
