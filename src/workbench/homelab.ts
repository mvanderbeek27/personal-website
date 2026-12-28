import {
  BoxGeometry,
  type BufferGeometry,
  CylinderGeometry,
  Group,
  type Material,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  type Object3D,
  PlaneGeometry,
} from 'three';
import { AMBER, createDecorKit, INK, PAPER } from './decor';

const POSITION = { x: 4.85, y: -3.4, z: -0.5 };
const FACING = 0.3;

const WIDTH = 1.7;
const DEPTH = 1.95;
const POST = 0.09;
const BASE = 0.3;
const HEIGHT = 2.15;
const UNITS = 12;
const UNIT = (HEIGHT - 0.2) / UNITS;
const SERVER_UNIT = 8;

const SERVER_WIDTH = WIDTH - POST * 2;
const SERVER_HEIGHT = 0.22;
const SERVER_DEPTH = 1.72;

const FACE_PX = 1024;
const FACE_PY = Math.round((FACE_PX * SERVER_HEIGHT) / SERVER_WIDTH);

const SILVER = '#AEB6B9';
const BAY = '#6E777B';
const RUBBER = '#10161A';
const LED = '#7DF0A0';

export interface Homelab {
  dispose(): void;
}

export function createHomelab(parent: Object3D): Homelab {
  const kit = createDecorKit();
  const rack = new Group();
  rack.name = 'item-homelab';
  rack.position.set(POSITION.x, POSITION.y, POSITION.z);
  rack.rotation.y = FACING;

  const steel = kit.keep(new MeshStandardMaterial({ color: INK, roughness: 0.45, metalness: 0.35 }));
  const silver = kit.keep(new MeshStandardMaterial({ color: SILVER, roughness: 0.4, metalness: 0.45 }));
  const rubber = kit.keep(new MeshStandardMaterial({ color: RUBBER, roughness: 0.9 }));
  const lamp = kit.keep(new MeshBasicMaterial({ color: LED, toneMapped: false }));
  const logo = kit.keep(new MeshBasicMaterial({ color: AMBER, toneMapped: false }));

  const place = (geometry: BufferGeometry, material: Material, x: number, y: number, z: number) => {
    const mesh = new Mesh(kit.keep(geometry), material);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    rack.add(mesh);
    return mesh;
  };
  const box = (w: number, h: number, d: number, material: Material, x: number, y: number, z: number) =>
    place(new BoxGeometry(w, h, d), material, x, y, z);

  const sideX = (WIDTH - POST) / 2;
  const endZ = (DEPTH - POST) / 2;
  const railYs = [BASE, BASE + HEIGHT];

  for (const x of [-sideX, sideX]) {
    for (const z of [-endZ, endZ]) {
      box(POST, HEIGHT, POST, steel, x, BASE + HEIGHT / 2, z);
      box(0.1, 0.08, 0.1, steel, x, BASE - 0.08, z);
      place(new CylinderGeometry(0.11, 0.11, 0.08, 16), rubber, x, 0.11, z).rotation.z = Math.PI / 2;
    }
    for (const y of railYs) box(POST, POST, DEPTH, steel, x, y, 0);
  }
  for (const z of [-endZ, endZ]) {
    for (const y of railYs) box(WIDTH, POST, POST, steel, 0, y, z);
  }

  const marks = kit.painted(64, 768, drawUnitMarks);
  const markMaterial = kit.keep(new MeshStandardMaterial({ map: marks, roughness: 0.7 }));
  for (const x of [-sideX, sideX]) {
    place(new PlaneGeometry(POST * 0.8, UNIT * UNITS), markMaterial, x, BASE + 0.1 + (UNIT * UNITS) / 2, endZ + POST / 2 + 0.002);
  }

  const serverY = BASE + 0.1 + UNIT * (SERVER_UNIT - 0.5);
  const frontZ = endZ + POST / 2 + 0.03;
  box(SERVER_WIDTH, SERVER_HEIGHT, SERVER_DEPTH, silver, 0, serverY, frontZ - SERVER_DEPTH / 2);

  const face = kit.painted(FACE_PX, FACE_PY, drawFront);
  const faceMaterial = kit.keep(new MeshStandardMaterial({ map: face, roughness: 0.55, metalness: 0.2 }));
  place(new PlaneGeometry(SERVER_WIDTH, SERVER_HEIGHT), faceMaterial, 0, serverY, frontZ + 0.002);

  for (const x of [-sideX, sideX]) box(POST * 1.1, SERVER_HEIGHT, 0.07, rubber, x, serverY, frontZ);
  box(0.035, 0.035, 0.01, logo, -sideX, serverY, frontZ + 0.04);
  box(0.1, 0.012, 0.3, rubber, 0.12, serverY + SERVER_HEIGHT / 2 + 0.006, frontZ - 0.75);

  for (const column of [0.2, 0.36]) {
    for (const row of [0.012, -0.066]) {
      box(0.022, 0.016, 0.01, lamp, SERVER_WIDTH * column - 0.01, serverY + row, frontZ + 0.008);
    }
  }

  const shelfY = BASE + 0.1 + UNIT * 10;
  box(SERVER_WIDTH, 0.03, 0.55, steel, 0, shelfY, -endZ + 0.28);
  for (const x of [-SERVER_WIDTH / 2, SERVER_WIDTH / 2]) box(0.03, 0.12, 0.55, steel, x, shelfY + 0.06, -endZ + 0.28);
  for (let i = 0; i < 7; i++) box(0.04, 0.008, 0.2, rubber, -0.55 + i * 0.09, shelfY + 0.018, -endZ + 0.3);

  kit.hang(rack, parent);
  return { dispose: kit.dispose };
}

function drawUnitMarks(g: CanvasRenderingContext2D) {
  g.fillStyle = INK;
  g.fillRect(0, 0, 64, 768);
  const unit = 768 / UNITS;
  g.fillStyle = PAPER;
  g.font = '700 26px system-ui, sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  for (let n = 1; n <= UNITS; n++) {
    const y = 768 - (n - 0.5) * unit;
    g.fillText(String(n), 32, y);
    g.fillRect(14, y + unit / 2 - 3, 36, 5);
  }
}

function drawFront(g: CanvasRenderingContext2D) {
  const h = FACE_PY;
  g.fillStyle = SILVER;
  g.fillRect(0, 0, FACE_PX, h);

  const vent = h * 0.24;
  g.fillStyle = RUBBER;
  for (let x = 14; x < FACE_PX - 14; x += 16) {
    for (let y = 6; y < vent - 4; y += 11) g.fillRect(x, y, 10, 7);
  }

  const columns = 5;
  const left = 34;
  const bayW = (FACE_PX - left * 2) / columns;
  const bayH = (h - vent - 10) / 2;
  for (let column = 0; column < columns; column++) {
    for (let row = 0; row < 2; row++) {
      const x = left + column * bayW + 4;
      const y = vent + 3 + row * (bayH + 3);
      const filled = column >= 3;
      g.fillStyle = filled ? RUBBER : BAY;
      g.fillRect(x, y, bayW - 8, bayH);
      if (!filled) continue;
      g.fillStyle = BAY;
      g.fillRect(x + 8, y + bayH * 0.3, bayW * 0.55, bayH * 0.4);
      g.fillStyle = SILVER;
      g.fillRect(x + bayW - 30, y + 3, 12, bayH - 6);
    }
  }
}
