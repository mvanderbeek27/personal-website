import { hasWebGL, loadTourScene, mountTour, type TourScene } from './tour';
import { initRouterToy } from './router/toy';
import type { SheetLayout } from './workbench/arrival';

const FILM_FADE_MS = 400;
const LANDING_SHARE = 0.72;
const CARD_FADE_MS = 700;

export interface StageLayout extends SheetLayout {
  stage: number[];
}

export interface WarmTour {
  page: Document;
  scene: TourScene;
  launch: () => void;
}

async function adoptStyles(page: Document) {
  const present = new Set([...document.querySelectorAll<HTMLLinkElement>('link[rel="stylesheet"]')].map((l) => l.href));
  const links = [...page.querySelectorAll<HTMLLinkElement>('link[rel="stylesheet"]')].filter((l) => !present.has(l.href));
  for (const style of page.head.querySelectorAll('style')) document.head.append(document.importNode(style, true));
  await Promise.all(
    links.map(
      (link) =>
        new Promise<void>((resolve, reject) => {
          const copy = document.importNode(link, true);
          copy.onload = () => resolve();
          copy.onerror = () => reject(new Error(`stylesheet ${link.href} failed`));
          document.head.append(copy);
        }),
    ),
  );
}

export async function warmTour(tourUrl: string, film: HTMLElement, layout: StageLayout): Promise<WarmTour> {
  if (!hasWebGL()) throw new Error('no WebGL');
  const response = await fetch(tourUrl);
  if (!response.ok) throw new Error(`tour ${response.status}`);
  const page = new DOMParser().parseFromString(await response.text(), 'text/html');
  const base = page.createElement('base');
  base.href = location.origin;
  page.head.prepend(base);
  await adoptStyles(page);

  const stage = document.adoptNode(page.querySelector<HTMLElement>('[data-tour-stage]')!);
  document.body.prepend(stage);
  try {
    const scene = await loadTourScene(stage);
    scene.workbench.resize();
    scene.workbench.follow({ kind: 'room' }, { kind: 'room' }, 0, { left: 0, top: 0, bottom: 0 });
    const launch = await scene.workbench.arrive(layout, () => {
      const rect = film.getBoundingClientRect();
      return {
        focalPx: (layout.perspective * rect.width) / layout.stage[0],
        centerX: rect.left + rect.width / 2,
        centerY: rect.top + rect.height / 2,
      };
    });
    return { page, scene, launch };
  } catch (err) {
    stage.remove();
    throw err;
  }
}

export function flyToTour({ page, scene, launch }: WarmTour, tourUrl: string) {
  const root = document.documentElement;
  const splash = document.querySelector<HTMLElement>('.hero-top')!;
  root.classList.add('tour-flight', 'intro-to-tour', 'intro-film-out');
  document.body.append(splash);
  document.querySelector('.site-header')!.replaceWith(document.adoptNode(page.querySelector('.site-header')!));
  document.querySelector('main')!.replaceChildren(...[...page.querySelector('main')!.childNodes].map((n) => document.adoptNode(n)));
  document.title = page.title;
  history.pushState(null, '', tourUrl);
  window.dispatchEvent(new Event('page:moved'));
  scrollTo({ top: 0, behavior: 'instant' });

  initRouterToy();
  mountTour().attach(scene);
  launch();

  setTimeout(() => splash.remove(), FILM_FADE_MS);
  setTimeout(() => {
    root.classList.add('tour-landing');
    root.classList.remove('intro', 'intro-again', 'intro-play', 'intro-to-tour', 'intro-film-out', 'tour-flight');
    window.dispatchEvent(new Event('page:swapped'));
    const main = document.querySelector<HTMLElement>('main')!;
    main.tabIndex = -1;
    main.focus({ preventScroll: true });
    setTimeout(() => root.classList.remove('tour-landing'), CARD_FADE_MS);
  }, scene.flightMs * LANDING_SHARE);
}
