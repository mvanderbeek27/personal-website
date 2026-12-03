import { loadRouter } from './router.js';
import { ROUTED_EVENT } from '../workbench/egg-ids';

type Router = ReturnType<typeof loadRouter>;

let routerPromise: Promise<Router> | null = null;

function getRouter(): Promise<Router> {
  routerPromise ??= fetch('/router/router-model.json', { signal: AbortSignal.timeout(15000) })
    .then((r) => {
      if (!r.ok) throw new Error(`model ${r.status}`);
      return r.json();
    })
    .then(loadRouter)
    .catch((err) => {
      routerPromise = null;
      throw err;
    });
  return routerPromise;
}

export function initRouterToy() {
  const root = document.getElementById('router');
  const form = root?.querySelector<HTMLFormElement>('[data-router-form]');
  const input = root?.querySelector<HTMLInputElement>('[data-router-input]');
  const promptEl = root?.querySelector<HTMLElement>('[data-router-prompt]');
  const summary = root?.querySelector<HTMLElement>('[data-router-summary]');
  const bars = root ? Array.from(root.querySelectorAll<HTMLElement>('.router-bar')) : [];
  const labels = bars.map((b) => b.querySelector('.router-bar-label')?.textContent ?? '');

  async function route(prompt: string) {
    const text = prompt.trim();
    if (!promptEl || !summary) return;
    if (!text) {
      summary.textContent = 'Type a prompt first, or tap an example.';
      return;
    }
    promptEl.textContent = `“${text}”`;
    summary.textContent = 'Loading the router…';
    try {
      const router = await getRouter();
      const r = router.score(text);
      bars.forEach((b, i) => b.classList.toggle('chosen', i === r.tier));
      dispatchEvent(new Event(ROUTED_EVENT));
      const saved = Math.round(r.savedPct);
      summary.replaceChildren(
        'Routed to ',
        Object.assign(document.createElement('strong'), { textContent: labels[r.tier] }),
        saved > 0
          ? `: ${saved}% less energy than always using the 8B model.`
          : ': this one needs the largest model.',
      );
    } catch (err) {
      console.error('router toy failed', err);
      summary.textContent = 'The router could not load. Try again in a moment.';
    }
  }

  input?.addEventListener('focus', () => void getRouter().catch(() => {}), { once: true });
  form?.addEventListener('submit', (e) => {
    e.preventDefault();
    if (input) void route(input.value);
  });
  root?.querySelectorAll<HTMLButtonElement>('[data-router-example]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const p = btn.dataset.routerExample ?? '';
      if (input) input.value = p;
      void route(p);
    });
  });
}
