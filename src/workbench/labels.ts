type Rect = { x: number; y: number; w: number; h: number };

export type LabelPositions = Map<string, { x: number; y: number; visible: boolean }>;

export function placeLabels(labels: Map<string, HTMLElement>, positions: LabelPositions, bound: number) {
  const placed: Rect[] = [];
  const order = [...positions.entries()].sort((a, b) => b[1].y - a[1].y);
  for (const [slug, p] of order) {
    const a = labels.get(slug);
    if (!a) continue;
    const w = a.offsetWidth;
    const h = a.offsetHeight;
    const x = Math.min(Math.max(p.x, w / 2 + 8), bound - w / 2 - 8);
    let y = p.y;
    for (let guard = 0; guard < 8; guard++) {
      const hit = placed.find(
        (r) => Math.abs(r.x - x) < (r.w + w) / 2 + 6 && Math.abs(r.y - y) < (r.h + h) / 2 + 4,
      );
      if (!hit) break;
      y = hit.y - (hit.h + h) / 2 - 4;
    }
    placed.push({ x, y, w, h });
    a.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -100%)`;
    a.style.visibility = p.visible ? '' : 'hidden';
  }
}
