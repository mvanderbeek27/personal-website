import { BoxGeometry, Mesh, MeshStandardMaterial, type Object3D, PlaneGeometry } from 'three';
import { AMBER, BODY_FONT, createDecorKit, INK, MUTED, type Paint, PAPER, TEAL, TITLE_FONT } from './decor';

const WALL_Z = -2.62;
const WIDTH = 0.78;
const HEIGHT = 1.02;
const PX = 512;
const PY = Math.round((PX * HEIGHT) / WIDTH);
const BORDER = 0.035;

interface Poster {
  name: string;
  x: number;
  y: number;
  tilt: number;
  draw: Paint;
}

const POSTERS: Poster[] = [
  { name: 'attention', x: -0.28, y: 2.38, tilt: -0.015, draw: drawAttention },
  { name: 'big-o', x: 0.78, y: 2.42, tilt: 0.02, draw: drawBigO },
];

export interface Posters {
  dispose(): void;
}

export function createPosters(parent: Object3D): Posters {
  const kit = createDecorKit();
  const frameGeometry = kit.keep(new BoxGeometry(WIDTH + BORDER * 2, HEIGHT + BORDER * 2, 0.025));
  const frameMaterial = kit.keep(new MeshStandardMaterial({ color: INK, roughness: 0.6 }));
  const printGeometry = kit.keep(new PlaneGeometry(WIDTH, HEIGHT));

  for (const poster of POSTERS) {
    const map = kit.painted(PX, PY, poster.draw);
    const material = kit.keep(new MeshStandardMaterial({ map, roughness: 0.9 }));

    const frame = new Mesh(frameGeometry, frameMaterial);
    frame.name = `poster-${poster.name}-frame`;
    frame.position.set(poster.x, poster.y, WALL_Z);
    frame.rotation.z = poster.tilt;
    frame.receiveShadow = true;

    const print = new Mesh(printGeometry, material);
    print.name = `poster-${poster.name}`;
    print.position.z = 0.0165;
    print.receiveShadow = true;
    frame.add(print);

    kit.hang(frame, parent);
  }

  return { dispose: kit.dispose };
}

function background(g: CanvasRenderingContext2D, color = PAPER) {
  g.fillStyle = color;
  g.fillRect(0, 0, PX, PY);
}

function title(g: CanvasRenderingContext2D, lines: string[], top: number, size: number, color = INK) {
  g.fillStyle = color;
  g.textAlign = 'left';
  g.textBaseline = 'alphabetic';
  g.font = `800 ${size}px ${TITLE_FONT}`;
  lines.forEach((line, i) => g.fillText(line, 40, top + i * size * 0.98));
}

function caption(g: CanvasRenderingContext2D, text: string, y: number, color = MUTED, size = 22) {
  g.fillStyle = color;
  g.textAlign = 'left';
  g.font = `400 ${size}px ${BODY_FONT}`;
  g.fillText(text, 40, y);
}

function drawAttention(g: CanvasRenderingContext2D) {
  background(g, INK);
  title(g, ['ATTENTION', 'IS ALL YOU', 'NEED'], 92, 62, PAPER);

  const tokens = ['the', 'cat', 'sat', 'on', 'the', 'mat'];
  const n = tokens.length;
  const cell = 46;
  const left = 130;
  const top = 290;
  g.font = `400 20px ${BODY_FONT}`;
  g.textBaseline = 'middle';
  g.textAlign = 'right';
  for (let i = 0; i < n; i++) {
    g.fillStyle = '#B9C4C6';
    g.fillText(tokens[i], left - 12, top + i * cell + cell / 2);
    for (let j = 0; j < n; j++) {
      g.globalAlpha = 0.12 + 0.88 * attention(i, j);
      g.fillStyle = AMBER;
      g.fillRect(left + j * cell + 2, top + i * cell + 2, cell - 4, cell - 4);
    }
    g.globalAlpha = 1;
  }

  g.textBaseline = 'alphabetic';
  g.fillStyle = PAPER;
  g.font = `italic 400 30px ${BODY_FONT}`;
  g.textAlign = 'left';
  g.fillText('softmax(QKᵀ / √dₖ) V', 40, PY - 66);
  caption(g, 'Vaswani et al., 2017', PY - 34, '#8FA0A4');
}

function attention(i: number, j: number) {
  const links: Record<string, number> = { '2,1': 0.95, '5,2': 0.7, '5,3': 0.55, '1,0': 0.6, '4,0': 0.8, '3,5': 0.65 };
  if (i === j) return 0.55;
  return links[`${i},${j}`] ?? 0.05 + 0.08 * ((i * 7 + j * 3) % 4);
}

function drawBigO(g: CanvasRenderingContext2D) {
  background(g);
  g.fillStyle = AMBER;
  g.fillRect(0, 0, PX, 14);
  title(g, ['KNOW YOUR', 'BIG-O'], 92, 64);
  caption(g, 'operations as n grows', 196);

  const left = 64;
  const right = PX - 40;
  const top = 236;
  const bottom = PY - 90;
  g.strokeStyle = INK;
  g.lineWidth = 4;
  g.beginPath();
  g.moveTo(left, top);
  g.lineTo(left, bottom);
  g.lineTo(right, bottom);
  g.stroke();

  const curves: { label: string; color: string; f: (n: number) => number; dx?: number }[] = [
    { label: 'O(2ⁿ)', color: '#C2412D', f: (n) => 2 ** n, dx: -34 },
    { label: 'O(n²)', color: AMBER, f: (n) => n * n, dx: 30 },
    { label: 'O(n log n)', color: '#B07A12', f: (n) => n * Math.log2(n + 1) },
    { label: 'O(n)', color: TEAL, f: (n) => n },
    { label: 'O(log n)', color: '#4C9F94', f: (n) => Math.log2(n + 1) },
    { label: 'O(1)', color: MUTED, f: () => 1 },
  ];
  const span = 12;
  const ceiling = 50;
  const toX = (n: number) => left + (n / span) * (right - left);
  const toY = (v: number) => bottom - Math.sqrt(Math.min(v, ceiling) / ceiling) * (bottom - top);

  g.lineWidth = 5;
  g.lineCap = 'round';
  g.font = `700 21px ${BODY_FONT}`;
  g.textBaseline = 'middle';
  for (const curve of curves) {
    g.strokeStyle = curve.color;
    g.beginPath();
    let lastX = left;
    let lastY = bottom;
    for (let step = 0; step <= 120; step++) {
      const n = (step / 120) * span;
      const v = curve.f(n);
      const x = toX(n);
      const y = toY(v);
      if (step === 0) g.moveTo(x, y);
      else g.lineTo(x, y);
      lastX = x;
      lastY = y;
      if (v >= ceiling) break;
    }
    g.stroke();
    g.fillStyle = curve.color;
    const atTop = lastY <= top + 1;
    g.textAlign = atTop ? 'center' : 'right';
    g.fillText(curve.label, (atTop ? lastX : right) + (curve.dx ?? 0), (atTop ? top : lastY) - 16);
  }

  g.textBaseline = 'alphabetic';
  g.textAlign = 'left';
  g.fillStyle = INK;
  g.font = `400 20px ${BODY_FONT}`;
  g.fillText('n →', right - 40, bottom + 32);
  caption(g, 'Pick the curve before the code.', PY - 30, INK, 22);
}
