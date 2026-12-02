import type { ViewSpec, Workbench } from './workbench/scene';
import { placeLabels, type LabelPositions } from './workbench/labels';

const WIDE_PX = 900;
const CARD_GAP_PX = 32;
const PHONE_SCENE_SHARE = 0.45;
const SETTLE_DELAY_MS = 60;
const NO_SCROLLEND_DELAY_MS = 250;
const SETTLE_SLACK_PX = 2;
const SETTLE_BACK_PX = 24;

interface SceneHandlers {
  onHover: (key: string | null) => void;
  onPick: (key: string | null) => void;
  onFrame: (positions: LabelPositions) => void;
  onLost: () => void;
}

export interface TourScene {
  workbench: Workbench;
  stage: HTMLElement;
  handlers: SceneHandlers;
  flightMs: number;
}

export function hasWebGL(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
    return !!gl;
  } catch {
    return false;
  }
}

export async function loadTourScene(stage: HTMLElement): Promise<TourScene> {
  const { createWorkbench, ARRIVAL_MS } = await import('./workbench/scene');
  const handlers: SceneHandlers = { onHover() {}, onPick() {}, onFrame() {}, onLost() {} };
  stage.classList.add('is-3d');
  const workbench = await createWorkbench({
    canvas: stage.querySelector<HTMLCanvasElement>('[data-tour-canvas]')!,
    modelUrl: '/diorama/diorama.glb',
    slugs: JSON.parse(stage.dataset.slugs ?? '[]'),
    photos: JSON.parse(stage.dataset.photos ?? '{}'),
    reducedMotion: matchMedia('(prefers-reduced-motion: reduce)').matches,
    onHover: (key) => handlers.onHover(key),
    onPick: (key) => handlers.onPick(key),
    onFrame: (positions) => handlers.onFrame(positions),
    onLost: () => handlers.onLost(),
  });
  return { workbench, stage, handlers, flightMs: ARRIVAL_MS };
}

export function mountTour() {
  try {
    sessionStorage.setItem('view', 'tour');
  } catch {}

  const labelList = document.querySelector<HTMLElement>('[data-tour-labels]');
  const allLabels = [...document.querySelectorAll<HTMLElement>('[data-tour-label]')];
  const labels = new Map<string, HTMLElement>();
  let labelStop: string | null | undefined;
  let lastPositions: LabelPositions | null = null;
  let workbench: Workbench | null = null;
  let queued = false;

  const stops = [...document.querySelectorAll<HTMLElement>('[data-stop]')].map((el) => ({
    el,
    spec: JSON.parse(el.dataset.stop!) as ViewSpec,
    name: el.id,
    labels: el.hasAttribute('data-labels') || allLabels.some((a) => a.dataset.labelStop === el.id),
  }));

  function showLabelsFor(stopName: string | null) {
    if (stopName === labelStop) return;
    labelStop = stopName;
    labels.clear();
    for (const a of allLabels) {
      const on = a.dataset.labelStop === stopName;
      a.parentElement!.hidden = !on;
      if (on) labels.set(a.dataset.tourLabel!, a);
    }
    labelList?.classList.toggle('is-shown', stopName !== null);
    if (lastPositions) placeLabels(labels, lastPositions, innerWidth);
  }

  function openPanel(key: string) {
    const panel = document.getElementById(key);
    if (panel instanceof HTMLDialogElement && !panel.open) panel.showModal();
  }

  document.addEventListener('click', (event) => {
    const target = event.target as HTMLElement;
    const opener = target.closest<HTMLElement>('[data-open]');
    if (opener) return openPanel(opener.dataset.open!);
    const panel = target.closest('dialog');
    if (!panel) return;
    const box = panel.getBoundingClientRect();
    const outside =
      target === panel &&
      (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom);
    if (outside || target.closest('[data-close]')) panel.close();
  });

  function insetFor(stopEl: HTMLElement) {
    if (innerWidth >= WIDE_PX) {
      const card = stopEl.querySelector<HTMLElement>('.tour-card');
      return { left: card ? card.getBoundingClientRect().right + CARD_GAP_PX : 0, bottom: 0 };
    }
    return { left: 0, bottom: innerHeight * PHONE_SCENE_SHARE };
  }

  function position() {
    const mid = innerHeight / 2;
    const offsets = stops.map(({ el }) => {
      const rect = el.getBoundingClientRect();
      return rect.top + rect.height / 2 - mid;
    });
    if (offsets[0] >= 0) return { i: 0, t: 0 };
    for (let i = 0; i < offsets.length - 1; i++) {
      if (offsets[i] <= 0 && offsets[i + 1] > 0) return { i, t: -offsets[i] / (offsets[i + 1] - offsets[i]) };
    }
    return { i: stops.length - 1, t: 0 };
  }

  function sync() {
    queued = false;
    if (!workbench) return;
    const { i, t } = position();
    const a = stops[i];
    const b = stops[Math.min(i + 1, stops.length - 1)];
    const nearest = t < 0.5 ? a : b;
    workbench.follow(a.spec, b.spec, t, insetFor(nearest.el));
    const settled = Math.abs(t - (t < 0.5 ? 0 : 1)) < 0.3;
    showLabelsFor(nearest.labels && settled ? nearest.name : null);
  }

  function queue() {
    if (queued) return;
    queued = true;
    requestAnimationFrame(sync);
  }

  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const coarse = matchMedia('(pointer: coarse)');
  let restY = scrollY;
  let settleTimer = 0;

  function restingZones() {
    const zones = stops.map(({ el }, i) => {
      if (i === 0) return { start: 0, end: 0 };
      const rect = el.getBoundingClientRect();
      const top = rect.top + scrollY;
      const spare = rect.height - innerHeight;
      if (spare > 0) return { start: top, end: top + spare };
      const centered = top + spare / 2;
      return { start: centered, end: centered };
    });
    const bottom = document.documentElement.scrollHeight - innerHeight;
    if (bottom > zones[zones.length - 1].end) zones.push({ start: bottom, end: bottom });
    return zones;
  }

  function settle() {
    if (!workbench || coarse.matches || document.querySelector('dialog[open]')) return;
    const zones = restingZones();
    const y = scrollY;
    const inside = zones.some((z) => y >= z.start - SETTLE_SLACK_PX && y <= z.end + SETTLE_SLACK_PX);
    if (inside) {
      restY = y;
      return;
    }
    const below = zones.find((z) => z.start > y);
    const above = zones.findLast((z) => z.end < y);
    if (!below || !above) return;
    const travelled = y - restY;
    const goDown = Math.abs(travelled) > SETTLE_BACK_PX ? travelled > 0 : below.start - y < y - above.end;
    const top = goDown ? below.start : above.end;
    restY = top;
    scrollTo({ top, behavior: calm.matches ? 'instant' : 'smooth' });
  }

  function settleIn(delay: number) {
    clearTimeout(settleTimer);
    settleTimer = window.setTimeout(settle, delay);
  }

  const hasScrollEnd = 'onscrollend' in window;
  addEventListener(
    'scroll',
    () => {
      queue();
      if (hasScrollEnd) clearTimeout(settleTimer);
      else settleIn(NO_SCROLLEND_DELAY_MS);
    },
    { passive: true },
  );
  if (hasScrollEnd) addEventListener('scrollend', () => settleIn(SETTLE_DELAY_MS));
  addEventListener('resize', () => {
    workbench?.resize();
    queue();
  });

  return {
    attach(scene: TourScene) {
      workbench = scene.workbench;
      scene.handlers.onHover = (key) => {
        allLabels.forEach((a) => a.classList.toggle('is-hot', a.dataset.tourLabel === key));
      };
      scene.handlers.onPick = (key) => {
        if (!key) return;
        if (key.startsWith('item-')) openPanel(key);
        else location.href = `/projects/${key}/`;
      };
      scene.handlers.onFrame = (positions) => {
        lastPositions = positions;
        placeLabels(labels, positions, innerWidth);
      };
      scene.handlers.onLost = () => {
        scene.stage.classList.remove('is-3d');
        showLabelsFor(null);
        workbench = null;
      };
      workbench.resize();
      sync();
    },
  };
}
