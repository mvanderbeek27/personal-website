type Rect = { x: number; y: number; w: number; h: number };

export type LabelPositions = Map<string, { x: number; y: number; visible: boolean }>;

export interface LabelBounds {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export function placeLabels(labels: Map<string, HTMLElement>, positions: LabelPositions, bounds: LabelBounds) {
  const placed: Rect[] = [];
  const clearOfOthers = (x: number, start: number, w: number, h: number, direction: -1 | 1) => {
    let y = start;
    for (let guard = 0; guard < 8; guard++) {
      const hit = placed.find(
        (r) => Math.abs(r.x - x) < (r.w + w) / 2 + 6 && Math.abs(r.y - y) < (r.h + h) / 2 + 4,
      );
      if (!hit) break;
      y = hit.y + direction * ((hit.h + h) / 2 + 4);
    }
    return y;
  };
  const order = [...positions.entries()].sort((a, b) => b[1].y - a[1].y);
  for (const [slug, p] of order) {
    const a = labels.get(slug);
    if (!a) continue;
    const w = a.offsetWidth;
    const h = a.offsetHeight;
    const x = Math.min(Math.max(p.x, bounds.left + w / 2 + 8), bounds.right - w / 2 - 8);
    const highest = bounds.top + h + 8;
    const lowest = bounds.bottom - 8;
    const above = clearOfOthers(x, Math.max(highest, Math.min(p.y, lowest)), w, h, -1);
    const y = above >= highest ? above : clearOfOthers(x, highest, w, h, 1);
    const fits = y <= lowest;
    if (fits) placed.push({ x, y, w, h });
    a.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -100%)`;
    a.style.visibility = p.visible && fits ? '' : 'hidden';
  }
}
