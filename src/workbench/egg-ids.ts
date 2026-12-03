export const EGG_IDS = ['router', 'mail', 'blackhole', 'clock', 'ufo', 'konami'] as const;
export type EggId = (typeof EGG_IDS)[number];
export const EGGS_FOUND_EVENT = 'eggs:found';
export const ROUTED_EVENT = 'router:routed';
export const FOUND_KEY = 'eggs-found';

export function readFound(): Set<EggId> {
  try {
    const saved = JSON.parse(localStorage.getItem(FOUND_KEY) ?? '[]');
    return new Set((Array.isArray(saved) ? saved : []).filter((id): id is EggId => EGG_IDS.includes(id)));
  } catch {
    return new Set();
  }
}

export const KONAMI_EVENT = 'eggs:konami';
export const KONAMI = ['arrowup', 'arrowup', 'arrowdown', 'arrowdown', 'arrowleft', 'arrowright', 'arrowleft', 'arrowright', 'b', 'a'];
