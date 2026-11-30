/**
 * Chapitre 01 « Initialization » : la séquence de démarrage.
 *
 * Timeline GSAP (en secondes) :
 *   0,2 → 3,6  les pièces convergent depuis un éclatement exagéré
 *              (introExplode 1,75 → 0) et les sous-ensembles apparaissent un à un ;
 *   2,6        les lumières s'allument en grésillant ;
 *   2,9 → 4,5  le noyau monte en puissance ;
 *   3,3 → 5,9  les mécanismes prennent leur vitesse ;
 *   3,4        les lettres du titre se révèlent ;
 *   tout du long, le journal de démarrage s'écrit ligne à ligne.
 * Avec « réduire les animations », la machine démarre directement allumée.
 */
import { gsap } from 'gsap';
import { BOOT_LOG, INTRO_ASSEMBLY_ORDER } from './config.js';

export function createBootSequence({ state, machine, log, status, titleLetters, reducedMotion }) {
  let timeline = null;

  const writeLine = ({ text, tone }) => {
    const line = document.createElement('div');
    line.textContent = text;
    line.className = tone;
    log.appendChild(line);
  };
  const setStatus = (text) => () => { status.textContent = text; };

  function play() {
    log.innerHTML = '';
    status.textContent = 'Inactif';
    timeline?.kill();

    if (reducedMotion) {
      Object.assign(state, { introExplode: 0, lights: 1, power: 1, spin: 0.4 });
      machine.order.forEach((key) => { machine.components[key].fade = 1; });
      BOOT_LOG.forEach(writeLine);
      status.textContent = 'En ligne';
      return;
    }

    // Machine éteinte, pièces dispersées et invisibles.
    Object.assign(state, { introExplode: 1.75, lights: 0, power: 0, spin: 0 });
    machine.order.forEach((key) => { machine.components[key].fade = 0; });

    timeline = gsap.timeline();
    timeline.set(titleLetters, { yPercent: 110, opacity: 0 });
    timeline.call(setStatus('Démarrage'), null, 0.2);

    timeline.to(state, { introExplode: 0, duration: 3.4, ease: 'power3.inOut' }, 0.2);
    INTRO_ASSEMBLY_ORDER.forEach((key, i) => {
      timeline.to(machine.components[key], { fade: 1, duration: 0.9, ease: 'power1.out' }, 0.15 + i * 0.2);
    });

    // Allumage irrégulier, comme des néons qui s'amorcent.
    timeline.to(state, {
      keyframes: [
        { lights: 0.55, duration: 0.07 },
        { lights: 0.05, duration: 0.09 },
        { lights: 0.85, duration: 0.06 },
        { lights: 0.2, duration: 0.12 },
        { lights: 1, duration: 0.6 },
      ],
    }, 2.6);
    timeline.to(state, { power: 1, duration: 1.6, ease: 'power2.in' }, 2.9);
    timeline.to(state, { spin: 1, duration: 2.6, ease: 'power2.in' }, 3.3);

    timeline.to(titleLetters, { yPercent: 0, opacity: 1, duration: 1.1, stagger: 0.07, ease: 'expo.out' }, 3.4);
    timeline.call(setStatus('En ligne'), null, 4.4);
    BOOT_LOG.forEach((line) => timeline.call(writeLine, [line], line.at));
  }

  return { play };
}
