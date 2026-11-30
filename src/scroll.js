/**
 * Pilotage par le défilement (GSAP ScrollTrigger).
 *
 *   - Chaque chapitre devient actif quand il passe au milieu de l'écran (55 %).
 *   - Dans le chapitre 03, la progression du défilement règle l'éclatement :
 *     il commence à 6 % du chapitre et devient complet à 62 %.
 *   - Les panneaux s'animent en entrée, en partant d'un état encore lisible.
 */
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { smoothstep } from './utils/math.js';

gsap.registerPlugin(ScrollTrigger);
// Pas de « lissage du retard » : la séquence de démarrage suit le temps réel,
// même si une image met longtemps à s'afficher.
gsap.ticker.lagSmoothing(0);

export const CHAPTERS = ['init', 'core', 'exploded', 'components', 'system'];

export function setupScroll({ onChapter, onExplodedEnter, onExplodeProgress, animatePanels }) {
  CHAPTERS.forEach((id) => ScrollTrigger.create({
    trigger: `#${id}`,
    start: 'top 55%',
    end: 'bottom 55%',
    onToggle: (self) => { if (self.isActive) onChapter(id); },
  }));

  const exploded = ScrollTrigger.create({
    trigger: '#exploded',
    start: 'top 40%',
    end: 'bottom bottom',
    onEnter: onExplodedEnter,
    onEnterBack: onExplodedEnter,
    onUpdate: (self) => onExplodeProgress(smoothstep(0.06, 0.62, self.progress), self.progress),
  });

  if (animatePanels) {
    document.querySelectorAll('.panel').forEach((panel) => {
      gsap.from(panel.children, {
        y: 18,
        opacity: 0.15,
        duration: 0.8,
        stagger: 0.06,
        ease: 'power2.out',
        scrollTrigger: { trigger: panel.parentElement, start: 'top 70%', toggleActions: 'play none none reverse' },
      });
    });
  }

  return {
    /** Progression actuelle du chapitre 03, de 0 à 1. */
    explodedProgress: () => exploded.progress,
  };
}

/** Fait défiler la page jusqu'au chapitre `id`. */
export function scrollToChapter(id, { smooth }) {
  const section = document.getElementById(id);
  const top = section.getBoundingClientRect().top + scrollY + (id === 'init' ? 0 : 2);
  scrollTo({ top, behavior: smooth ? 'smooth' : 'auto' });
}
