/**
 * Mini-graphiques de télémétrie du chapitre « System » (puissance, débit,
 * température), dessinés en Canvas 2D. Chaque graphique garde les 80 dernières
 * valeurs, normalisées entre 0 et 1.
 */

const HISTORY = 80;
const COLORS = { grid: '#2a2f35', line: '#ff7a1a', fill: 'rgba(255,122,26,.12)', head: '#f6f8fa' };

export function createTelemetry(canvases) {
  const charts = canvases.map((canvas) => ({ canvas, values: new Array(HISTORY).fill(0) }));

  /** Remplit l'historique avec une courbe plausible pour que les graphes ne s'ouvrent pas vides. */
  function prime(levels) {
    charts.forEach((chart, c) => {
      for (let i = 0; i < HISTORY; i++) chart.values[i] = levels[c] + Math.sin(i * (0.2 + c * 0.15)) * 0.04;
    });
  }

  /** Ajoute une mesure par graphique (dans le même ordre que les canvas). */
  function push(levels) {
    charts.forEach((chart, c) => {
      chart.values.push(levels[c]);
      chart.values.shift();
    });
  }

  function draw() {
    const dpr = Math.min(devicePixelRatio, 2);
    for (const { canvas, values } of charts) {
      const width = canvas.clientWidth;
      const height = canvas.clientHeight;
      if (!width) continue;
      if (canvas.width !== width * dpr) {
        canvas.width = width * dpr;
        canvas.height = height * dpr;
      }

      const ctx = canvas.getContext('2d');
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);

      ctx.strokeStyle = COLORS.grid;
      ctx.lineWidth = 1;
      for (let i = 1; i < 3; i++) {
        ctx.beginPath();
        ctx.moveTo(0, (i * height) / 3 + 0.5);
        ctx.lineTo(width, (i * height) / 3 + 0.5);
        ctx.stroke();
      }

      const x = (i) => (i / (values.length - 1)) * width;
      const y = (v) => height - 3 - v * (height - 6);
      const tracePath = () => {
        ctx.beginPath();
        values.forEach((v, i) => (i ? ctx.lineTo(x(i), y(v)) : ctx.moveTo(x(i), y(v))));
      };

      tracePath();
      ctx.lineTo(width, height);
      ctx.lineTo(0, height);
      ctx.closePath();
      ctx.fillStyle = COLORS.fill;
      ctx.fill();

      tracePath();
      ctx.strokeStyle = COLORS.line;
      ctx.lineWidth = 1.4;
      ctx.stroke();

      const last = values.length - 1;
      ctx.fillStyle = COLORS.head;
      ctx.beginPath();
      ctx.arc(x(last), y(values[last]), 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  return { prime, push, draw };
}
