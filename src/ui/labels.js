/**
 * Étiquettes de la vue éclatée.
 *
 * Chaque étiquette est reliée par un trait coudé à une pièce de référence de son
 * composant (voir LABEL_ANCHORS). Placement, à chaque image :
 *   1. on projette les points d'ancrage à l'écran ;
 *   2. chaque étiquette va du côté (gauche/droite) où se trouve son ancre par
 *      rapport au centre de la machine, sauf si elle déborderait de l'écran ou
 *      passerait sous le panneau ;
 *   3. dans chaque colonne, on trie par hauteur et on écarte les étiquettes
 *      qui se chevauchent, de haut en bas puis de bas en haut pour rester
 *      dans l'écran ;
 *   4. les étiquettes d'une même colonne sont alignées verticalement.
 * Seules des transformations CSS sont écrites : pas de recalcul de mise en page.
 */
import * as THREE from 'three';
import { LABEL_ANCHORS } from '../config.js';

const SVG_NS = 'http://www.w3.org/2000/svg';
const LABEL_HEIGHT = 22;
const LABEL_GAP = 6;
const ROW = LABEL_HEIGHT + LABEL_GAP;
const ELBOW = 18;       // longueur du segment horizontal du trait
const COLUMN_GAP = 48;  // distance entre les ancres et la colonne d'étiquettes
const EDGE = 16;        // marge avec les bords de l'écran
const TOP_LIMIT = 86;   // sous la barre de navigation

export function createExplodedLabels({ container, panel, machine, camera, media }) {
  const svg = document.createElementNS(SVG_NS, 'svg');
  container.appendChild(svg);

  const labels = machine.order.map((key) => {
    const component = machine.components[key];
    const element = document.createElement('div');
    element.className = 'tag';
    element.innerHTML = `<em>${component.info.code}</em>${component.info.name}`;
    container.appendChild(element);

    const line = document.createElementNS(SVG_NS, 'polyline');
    const dot = document.createElementNS(SVG_NS, 'circle');
    dot.setAttribute('r', 3);
    svg.append(line, dot);

    // Point d'ancrage : centre de la pièce de référence, exprimé dans son repère local
    // pour suivre ses déplacements et rotations pendant l'éclatement.
    const anchorPiece = component.pieces[LABEL_ANCHORS[key]];
    const center = new THREE.Box3().setFromObject(anchorPiece.object).getCenter(new THREE.Vector3());
    const anchorLocal = anchorPiece.object.worldToLocal(center);

    return { element, line, dot, anchorObject: anchorPiece.object, anchorLocal, width: 160, ax: 0, ay: 0, x: 0, y: 0, side: 1 };
  });

  const panelBox = { right: 0, top: Infinity };
  const projected = new THREE.Vector3();

  /** Largeur réelle des étiquettes (à refaire quand les polices sont chargées ou la fenêtre redimensionnée). */
  function measure() {
    labels.forEach((label) => { label.width = label.element.offsetWidth || label.width; });
    measurePanel();
  }

  /** Zone occupée par le panneau du chapitre : à gauche sur ordinateur, en bas sur mobile. */
  function measurePanel() {
    const rect = panel.getBoundingClientRect();
    panelBox.right = media.isMobile ? 0 : rect.right;
    panelBox.top = media.isMobile ? rect.top : Infinity;
  }

  function setVisible(label, visible) {
    const value = visible ? 'visible' : 'hidden';
    label.element.style.visibility = label.line.style.visibility = label.dot.style.visibility = value;
  }

  /** Place toutes les étiquettes ; `visibility` (0 à 1) règle leur opacité globale. */
  function layout(visibility) {
    container.style.opacity = visibility;
    if (visibility < 0.01) return;

    const { innerWidth: width, innerHeight: height } = window;
    const minX = panelBox.right + EDGE;
    const bottomLimit = Math.min(height - 20, panelBox.top - 12);

    projected.set(0, 1.2, 0).applyMatrix4(machine.root.matrixWorld).project(camera);
    const centerX = (projected.x * 0.5 + 0.5) * width;
    const centerY = (-projected.y * 0.5 + 0.5) * height;

    // 1–2. Projection des ancres et choix du côté.
    const visible = [];
    for (const label of labels) {
      projected.copy(label.anchorLocal);
      label.anchorObject.localToWorld(projected).project(camera);
      if (projected.z > 1) { setVisible(label, false); continue; } // derrière la caméra

      label.ax = (projected.x * 0.5 + 0.5) * width;
      label.ay = (-projected.y * 0.5 + 0.5) * height;
      label.side = label.ax >= centerX ? 1 : -1;
      if (label.side < 0 && Math.min(label.ax, centerX) - 70 - label.width < minX) label.side = 1;
      if (label.side > 0 && label.ax + 70 + label.width > width - EDGE) label.side = -1;
      // On exagère un peu l'écart vertical au centre pour aérer les colonnes.
      label.y = label.ay + (label.ay - centerY) * 0.2;
      visible.push(label);
    }

    // 3–4. Résolution des chevauchements, colonne par colonne.
    for (const side of [-1, 1]) {
      const column = visible.filter((label) => label.side === side).sort((a, b) => a.y - b.y);
      if (!column.length) continue;

      column.forEach((label, i) => {
        label.y = Math.max(label.y, TOP_LIMIT, i ? column[i - 1].y + ROW : TOP_LIMIT);
      });
      for (let i = column.length - 1; i >= 0; i--) {
        const limit = i === column.length - 1 ? bottomLimit : column[i + 1].y - ROW;
        column[i].y = Math.min(column[i].y, limit);
      }

      const anchorsX = column.map((label) => label.ax);
      const columnX = side > 0
        ? Math.max(...anchorsX, centerX + 120) + COLUMN_GAP
        : Math.min(...anchorsX, centerX - 120) - COLUMN_GAP;

      for (const label of column) {
        label.x = side > 0 ? Math.min(columnX, width - EDGE - label.width) : Math.max(columnX, minX + label.width);
        draw(label, side);
      }
    }
  }

  function draw(label, side) {
    const left = side > 0 ? label.x : label.x - label.width;
    const elbowX = label.x - side * ELBOW;
    setVisible(label, true);
    label.element.style.transform = `translate(${left.toFixed(1)}px, ${(label.y - LABEL_HEIGHT / 2).toFixed(1)}px)`;
    label.line.setAttribute('points',
      `${label.ax.toFixed(1)},${label.ay.toFixed(1)} ${elbowX.toFixed(1)},${label.y.toFixed(1)} ${label.x.toFixed(1)},${label.y.toFixed(1)}`);
    label.dot.setAttribute('cx', label.ax.toFixed(1));
    label.dot.setAttribute('cy', label.ay.toFixed(1));
  }

  return { layout, measure, measurePanel };
}
