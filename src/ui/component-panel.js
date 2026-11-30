/**
 * Chapitre « Components » : liste des huit sous-ensembles et fiche technique
 * du sous-ensemble sélectionné.
 */
import { gsap } from 'gsap';
import { COMPONENT_UI_ORDER } from '../config.js';

export function createComponentPanel({ list, detail, machine, onSelect, animate }) {
  const buttons = COMPONENT_UI_ORDER.map((key) => {
    const { code, name } = machine.components[key].info;
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.key = key;
    button.setAttribute('role', 'option');
    button.innerHTML = `<code>${code}</code>${name}`;
    button.addEventListener('click', () => onSelect(key));
    list.appendChild(button);
    return button;
  });

  /** Met en avant le bouton `key` et affiche sa fiche. */
  function show(key) {
    buttons.forEach((button) => {
      const active = button.dataset.key === key;
      button.classList.toggle('on', active);
      button.setAttribute('aria-selected', String(active));
    });

    const component = machine.components[key];
    const { code, name, desc, specs } = component.info;
    const position = COMPONENT_UI_ORDER.indexOf(key) + 1;
    detail.innerHTML = `
      <div class="eyebrow" style="border:0;padding:0">
        <span><b>${code}</b> · Sous-ensemble ${position}/${COMPONENT_UI_ORDER.length}</span>
        <span>${component.pieces.length} pièces</span>
      </div>
      <h3>${name}</h3>
      <p>${desc}</p>
      <dl class="specs">${specs.map(([label, value]) => `<dt>${label}</dt><dd>${value}</dd>`).join('')}</dl>`;

    if (animate) {
      gsap.fromTo(detail.children, { opacity: 0, y: 8 }, { opacity: 1, y: 0, duration: 0.5, stagger: 0.05, ease: 'power2.out' });
    }
  }

  return { show };
}
