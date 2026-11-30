/**
 * Valeurs affichées à l'écran : barre du haut, jauges du chapitre 02, jauge
 * d'éclatement du chapitre 03, télémétrie et schéma du chapitre 05.
 *
 * Les grandeurs sont simulées à partir de l'état de la machine (régime ∝ spin,
 * température ∝ power…) avec un léger bruit pour qu'elles vivent. Mise à jour
 * 10 fois par seconde : c'est lisible et ça n'encombre pas la boucle de rendu.
 */
import { clamp } from '../utils/math.js';
import { createTelemetry } from './telemetry.js';

const INTERVAL = 0.1;
const NOMINAL = { rpm: 3200, torque: 1240, coreTemp: 1850, ambient: 22, power: 480, flow: 14 };
const format = (value) => Math.round(value).toLocaleString('fr-FR');

export function createReadouts() {
  const $ = (id) => document.getElementById(id);
  const el = {
    rpm: $('hudRpm'), temp: $('hudTemp'),
    gaugeRpm: $('gRpm'), gaugeTorque: $('gTorque'), gaugeTemp: $('gTemp'),
    explodeValue: $('explodeVal'), explodeBar: $('explodeBar'),
    power: $('tPwr'), flow: $('tFlow'), coreTemp: $('tTemp'),
  };
  const flowSteps = [...document.querySelectorAll('#flow li')];
  const telemetry = createTelemetry([$('cPwr'), $('cFlow'), $('cTemp')]);
  telemetry.prime([0.9, 0.82, 0.91]);
  telemetry.draw();

  let sinceUpdate = 0;

  /** Les jauges contiennent une unité en <small> : on ne remplace que le nombre. */
  const setGauge = (element, value) => { element.firstChild.nodeValue = value; };

  function update(dt, time, state) {
    sinceUpdate += dt;
    if (sinceUpdate < INTERVAL) return;
    sinceUpdate = 0;

    const noise = Math.sin(time * 3.1) * 0.5 + Math.sin(time * 7.7) * 0.3;
    const rpm = NOMINAL.rpm * state.spin + noise * 18 * state.spin;
    const temp = NOMINAL.ambient + (NOMINAL.coreTemp - NOMINAL.ambient) * state.power + noise * 6 * state.power;
    const torque = Math.max(0, NOMINAL.torque * state.spin + noise * 9);

    el.rpm.textContent = format(rpm);
    el.temp.textContent = format(temp);
    setGauge(el.gaugeRpm, format(rpm));
    setGauge(el.gaugeTorque, format(torque));
    setGauge(el.gaugeTemp, format(temp));

    const explode = clamp(state.explode, 0, 1);
    el.explodeValue.textContent = `${Math.round(explode * 100)} %`;
    el.explodeBar.style.width = `${explode * 100}%`;

    const power = NOMINAL.power * state.power * (0.94 + 0.06 * Math.sin(time * 1.3) + 0.02 * noise);
    const flow = NOMINAL.flow * state.power * (0.5 + 0.5 * state.flow) * (0.95 + 0.05 * Math.sin(time * 2.1));
    el.power.textContent = `${format(power)} kW`;
    el.flow.textContent = `${flow.toFixed(1).replace('.', ',')} L/s`;
    el.coreTemp.textContent = `${format(temp)} °C`;

    // Graphes et schéma ne sont animés que lorsqu'ils sont visibles.
    if (state.mode === 'system') {
      telemetry.push([power / 520, flow / 16, temp / 2000]);
      telemetry.draw();
      const active = Math.floor(time * 1.6) % flowSteps.length;
      flowSteps.forEach((step, i) => step.classList.toggle('on', i === active));
    }
  }

  return { update };
}
