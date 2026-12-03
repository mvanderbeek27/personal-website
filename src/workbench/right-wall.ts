import {
  BoxGeometry,
  ConeGeometry,
  CylinderGeometry,
  Group,
  type Material,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  type BufferGeometry,
  type Object3D,
  PlaneGeometry,
  SphereGeometry,
} from 'three';
import { AMBER, BODY_FONT, createDecorKit, type DecorKit, INK, PAPER, TEAL, TITLE_FONT } from './decor';

const WALL_X = 8.38;
const MARKER_BLUE = '#2456A6';
const MARKER_RED = '#C2412D';
const WOOD = '#C79A5B';
const METAL = '#B8C0C2';
const CORK = '#C49A6C';
const DUCK = '#F5C518';

export interface RightWall {
  dispose(): void;
}

export function createRightWall(parent: Object3D): RightWall {
  const kit = createDecorKit();
  const wall = new Group();
  wall.name = 'right-wall-decor';
  wall.position.set(WALL_X, 0, 0);
  wall.rotation.y = -Math.PI / 2;

  const block: Block = (name, geometry, material, x, y, z) => {
    const mesh = new Mesh(kit.keep(geometry), material);
    mesh.name = name;
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    wall.add(mesh);
    return mesh;
  };
  const mattes = new Map<string, MeshStandardMaterial>();
  const matte: Matte = (color, roughness = 0.8) => {
    const key = `${color}|${roughness}`;
    let material = mattes.get(key);
    if (!material) {
      material = kit.keep(new MeshStandardMaterial({ color, roughness }));
      mattes.set(key, material);
    }
    return material;
  };

  addSign(kit, wall, block, matte);
  addShelf(block, matte);
  addWhiteboard(kit, block, matte);
  addCorkBoard(kit, block, matte);

  kit.hang(wall, parent);
  return { dispose: kit.dispose };
}

type Block = (name: string, geometry: BufferGeometry, material: Material, x: number, y: number, z: number) => Mesh;
type Matte = (color: string, roughness?: number) => MeshStandardMaterial;

function addSign(kit: DecorKit, wall: Group, block: Block, matte: Matte) {
  const x = -1.3;
  const y = 1.3;
  block('sign-backing', new BoxGeometry(1.45, 0.58, 0.03), matte(INK, 0.4), x, y, 0.015);
  const map = kit.painted(1024, 400, drawSign);
  const glow = new Mesh(
    kit.keep(new PlaneGeometry(1.4, 0.55)),
    kit.keep(new MeshBasicMaterial({ map, transparent: true, toneMapped: false })),
  );
  glow.name = 'sign-ship-it';
  glow.position.set(x, y, 0.036);
  wall.add(glow);
}

function addShelf(block: Block, matte: Matte) {
  const x = -1.3;
  const top = 0.0;
  const wood = matte(WOOD, 0.7);
  block('shelf-board', new BoxGeometry(1.5, 0.05, 0.32), wood, x, top - 0.025, 0.16);
  for (const dx of [-0.55, 0.55]) block('shelf-bracket', new BoxGeometry(0.04, 0.18, 0.2), matte(INK, 0.5), x + dx, top - 0.14, 0.1);

  const books: [string, number][] = [
    [TEAL, 0.38],
    [AMBER, 0.33],
    [INK, 0.36],
    [PAPER, 0.3],
  ];
  books.forEach(([color, height], i) => {
    block('shelf-book', new BoxGeometry(0.065, height, 0.24), matte(color, 0.85), x - 0.62 + i * 0.075, top + height / 2, 0.15);
  });

  const yellow = matte(DUCK, 0.45);
  const duckX = x + 0.02;
  const body = block('rubber-duck', new SphereGeometry(0.11, 20, 14), yellow, duckX, top + 0.085, 0.15);
  body.scale.set(1, 0.8, 1.25);
  block('rubber-duck-head', new SphereGeometry(0.07, 18, 12), yellow, duckX, top + 0.2, 0.2);
  const beak = block('rubber-duck-beak', new ConeGeometry(0.03, 0.07, 12), matte('#E8731A', 0.5), duckX, top + 0.19, 0.29);
  beak.rotation.x = Math.PI / 2;
  for (const dx of [-0.035, 0.035]) block('rubber-duck-eye', new SphereGeometry(0.011, 8, 6), matte(INK, 0.3), duckX + dx, top + 0.225, 0.255);

  const cactusX = x + 0.48;
  block('cactus-pot', new CylinderGeometry(0.075, 0.06, 0.11, 18), matte('#C8643B', 0.85), cactusX, top + 0.055, 0.15);
  const green = matte('#4C8C5A', 0.75);
  block('cactus', new CylinderGeometry(0.042, 0.045, 0.22, 14), green, cactusX, top + 0.22, 0.15);
  block('cactus-top', new SphereGeometry(0.042, 14, 10), green, cactusX, top + 0.33, 0.15);
  const arm = block('cactus-arm', new CylinderGeometry(0.022, 0.022, 0.1, 10), green, cactusX + 0.06, top + 0.25, 0.15);
  arm.rotation.z = -0.4;
}

function addWhiteboard(kit: DecorKit, block: Block, matte: Matte) {
  const x = 1.55;
  const y = -0.1;
  const width = 3.4;
  const height = 2.0;
  block('whiteboard-frame', new BoxGeometry(width + 0.08, height + 0.08, 0.035), matte(METAL, 0.35), x, y, 0.0175);
  const map = kit.painted(1024, Math.round((1024 * height) / width), drawWhiteboard);
  block('whiteboard', new PlaneGeometry(width, height), kit.keep(new MeshStandardMaterial({ map, roughness: 0.3 })), x, y, 0.04);

  const trayY = y - height / 2 - 0.06;
  block('whiteboard-tray', new BoxGeometry(1.3, 0.025, 0.09), matte(METAL, 0.35), x, trayY, 0.05);
  [MARKER_BLUE, MARKER_RED, INK].forEach((color, i) => {
    const marker = block('marker', new CylinderGeometry(0.013, 0.013, 0.14, 10), matte(color, 0.5), x - 0.35 + i * 0.16, trayY + 0.026, 0.055);
    marker.rotation.z = Math.PI / 2;
  });
  block('eraser', new BoxGeometry(0.16, 0.045, 0.06), matte(INK, 0.9), x + 0.35, trayY + 0.035, 0.055);
}

function addCorkBoard(kit: DecorKit, block: Block, matte: Matte) {
  const x = 4.6;
  const y = 0.05;
  const width = 1.75;
  const height = 1.35;
  block('cork-frame', new BoxGeometry(width + 0.08, height + 0.08, 0.03), matte(WOOD, 0.7), x, y, 0.015);
  const map = kit.painted(768, Math.round((768 * height) / width), drawCorkBoard);
  block('cork-board', new PlaneGeometry(width, height), kit.keep(new MeshStandardMaterial({ map, roughness: 0.95 })), x, y, 0.035);
}

function drawSign(g: CanvasRenderingContext2D) {
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = `italic 800 210px ${TITLE_FONT}`;
  g.shadowColor = AMBER;
  for (const blur of [60, 30, 12]) {
    g.shadowBlur = blur;
    g.fillStyle = AMBER;
    g.fillText('ship it', 512, 190);
  }
  g.shadowBlur = 0;
  g.fillStyle = '#FFF4D6';
  g.fillText('ship it', 512, 190);
}

function wobble(seed: number) {
  return Math.sin(seed * 12.9898) * 4;
}

function scrawl(g: CanvasRenderingContext2D, x1: number, y1: number, x2: number, y2: number, arrow = false) {
  const mx = (x1 + x2) / 2 + wobble(x1 + y2);
  const my = (y1 + y2) / 2 + wobble(y1 + x2);
  g.beginPath();
  g.moveTo(x1, y1);
  g.quadraticCurveTo(mx, my, x2, y2);
  g.stroke();
  if (!arrow) return;
  const angle = Math.atan2(y2 - my, x2 - mx);
  for (const side of [-1, 1]) {
    g.beginPath();
    g.moveTo(x2, y2);
    g.lineTo(x2 - 22 * Math.cos(angle + side * 0.45), y2 - 22 * Math.sin(angle + side * 0.45));
    g.stroke();
  }
}

function scrawlBox(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) {
  scrawl(g, x, y, x + w, y + 2);
  scrawl(g, x + w, y + 2, x + w - 2, y + h);
  scrawl(g, x + w - 2, y + h, x + 1, y + h - 1);
  scrawl(g, x + 1, y + h - 1, x, y);
}

function drawWhiteboard(g: CanvasRenderingContext2D) {
  const { width, height } = g.canvas;
  g.fillStyle = '#FBFBF8';
  g.fillRect(0, 0, width, height);
  g.fillStyle = 'rgba(120, 130, 135, 0.06)';
  for (const [x, y, rx, ry] of [
    [760, 470, 160, 40],
    [300, 520, 120, 26],
    [880, 120, 90, 30],
  ]) {
    g.beginPath();
    g.ellipse(x, y, rx, ry, -0.2, 0, Math.PI * 2);
    g.fill();
  }

  g.lineCap = 'round';
  g.lineJoin = 'round';
  g.lineWidth = 5;
  g.textBaseline = 'middle';
  g.textAlign = 'left';

  g.strokeStyle = MARKER_BLUE;
  g.fillStyle = MARKER_BLUE;
  g.font = `700 46px ${TITLE_FONT}`;
  g.fillText('LLM router v2', 50, 56);
  scrawl(g, 50, 88, 345, 84);

  g.font = `600 32px ${TITLE_FONT}`;
  g.fillStyle = INK;
  g.strokeStyle = INK;
  g.lineWidth = 4;
  scrawlBox(g, 50, 200, 160, 70);
  g.fillText('prompt', 72, 236);
  scrawl(g, 220, 236, 300, 236, true);
  scrawlBox(g, 310, 196, 200, 80);
  g.fillText('how hard?', 330, 236);

  const sizes = ['0.5B', '1B', '3B', '8B'];
  sizes.forEach((size, i) => {
    const ty = 130 + i * 72;
    scrawl(g, 520, 236, 620, ty, true);
    g.fillText(size, 640, ty);
  });

  g.strokeStyle = MARKER_RED;
  g.fillStyle = MARKER_RED;
  g.lineWidth = 4;
  g.font = `700 34px ${TITLE_FONT}`;
  g.fillText('−37% energy', 740, 206);
  g.font = `600 24px ${TITLE_FONT}`;
  g.fillText('vs. always 8B', 744, 246);
  scrawl(g, 740, 270, 905, 266);

  g.fillStyle = INK;
  g.strokeStyle = INK;
  g.lineWidth = 3;
  g.font = `600 30px ${TITLE_FONT}`;
  g.fillText('TODO', 50, 360);
  const todos: [string, boolean][] = [
    ['ship the demo', true],
    ['write the tests', false],
  ];
  todos.forEach(([text, done], i) => {
    const ty = 410 + i * 50;
    g.strokeRect(54, ty - 14, 28, 28);
    if (done) {
      scrawl(g, 58, ty, 70, ty + 12);
      scrawl(g, 70, ty + 12, 90, ty - 22);
    }
    g.fillText(text, 100, ty);
  });
}

function drawCorkBoard(g: CanvasRenderingContext2D) {
  const { width, height } = g.canvas;
  g.fillStyle = CORK;
  g.fillRect(0, 0, width, height);
  let seed = 7;
  const random = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  for (let i = 0; i < 900; i++) {
    g.fillStyle = random() > 0.5 ? 'rgba(90, 55, 25, 0.25)' : 'rgba(250, 220, 170, 0.25)';
    g.fillRect(random() * width, random() * height, 2 + random() * 3, 2 + random() * 3);
  }

  const cards: { x: number; y: number; w: number; h: number; color: string; tilt: number; pin: string; lines: string[] }[] = [
    { x: 40, y: 40, w: 300, h: 180, color: PAPER, tilt: -0.05, pin: MARKER_RED, lines: ['It works on', 'my machine.'] },
    { x: 410, y: 34, w: 310, h: 190, color: '#F7E39A', tilt: 0.05, pin: TEAL, lines: ['TODO:', 'write tests', '(for real)'] },
    {
      x: 40,
      y: 270,
      w: 350,
      h: 280,
      color: '#CFE6E3',
      tilt: 0.03,
      pin: AMBER,
      lines: ['2 hard problems:', 'cache invalidation,', 'naming things,', 'off-by-1 errors.'],
    },
    { x: 430, y: 280, w: 290, h: 250, color: PAPER, tilt: -0.06, pin: MARKER_BLUE, lines: ['git commit -m', '"fix"', '"fix again"', '"ok now fixed"'] },
  ];

  for (const card of cards) {
    g.save();
    g.translate(card.x + card.w / 2, card.y + card.h / 2);
    g.rotate(card.tilt);
    g.shadowColor = 'rgba(0, 0, 0, 0.3)';
    g.shadowBlur = 10;
    g.shadowOffsetY = 4;
    g.fillStyle = card.color;
    g.fillRect(-card.w / 2, -card.h / 2, card.w, card.h);
    g.shadowColor = 'transparent';
    g.fillStyle = INK;
    g.textAlign = 'left';
    g.textBaseline = 'top';
    card.lines.forEach((line, i) => {
      g.font = `${i === 0 ? 700 : 400} 30px ${i === 0 ? TITLE_FONT : BODY_FONT}`;
      g.fillText(line, -card.w / 2 + 22, -card.h / 2 + 38 + i * 44);
    });
    g.fillStyle = card.pin;
    g.beginPath();
    g.arc(0, -card.h / 2 + 14, 11, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = 'rgba(255, 255, 255, 0.55)';
    g.beginPath();
    g.arc(-3, -card.h / 2 + 10, 4, 0, Math.PI * 2);
    g.fill();
    g.restore();
  }
}
