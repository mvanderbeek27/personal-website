import {
  CanvasTexture,
  CylinderGeometry,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Object3D,
  PlaneGeometry,
  Quaternion,
  Scene,
  SRGBColorSpace,
  Vector3,
} from 'three';

export interface SheetLayout {
  perspective: number;
  pitch: number;
  plane: number[];
  sheet: number[];
}

export interface Arrival {
  readonly dir: Vector3;
  readonly distance: number;
  update(progress: number): void;
  restore(): void;
  dispose(): void;
}

interface Rest {
  obj: Object3D;
  position: Vector3;
  quaternion: Quaternion;
  scale: Vector3;
}

interface Pop {
  rest: Rest;
  start: number;
}

interface Trip {
  rest: Rest;
  position: Vector3;
  quaternion: Quaternion;
  scale: Vector3;
  start: number;
}

const ROLL_START = 0.2;
const ROLL_END = 0.055;
const ROLL_OVERHANG = 0.14;
const SHEET_Y = 0.006;
const CELL = 0.14;
const TEXTURE_PX = 220;

const ROLL_UP: [number, number] = [0.1, 0.46];
const SCROLL_LEAVES: [number, number] = [0.46, 0.57];
const PENCIL_LEAVES: [number, number] = [0.1, 0.22];
const POP_LENGTH = 0.17;
const TRIP_LENGTH = 0.24;
const MUG_START = 0.34;
const TRIP_ARC = 0.7;
const POP_OVERSHOOT = 1.3;

const POP_STARTS: Record<string, number> = {
  book0: 0.16,
  book1: 0.19,
  book2: 0.22,
  'proj-trec-dragun': 0.3,
  'proj-receipt-splitter': 0.34,
  cradle: 0.4,
  stool: 0.46,
  'anim-plane': 0.5,
  'desk-lamp': 0.53,
  'proj-llm-router': 0.57,
  'proj-schedulebuild': 0.6,
};

const UP = new Vector3(0, 1, 0);

function segment(progress: number, [start, end]: [number, number]): number {
  return Math.min(1, Math.max(0, (progress - start) / (end - start)));
}

function smooth(t: number): number {
  return t * t * (3 - 2 * t);
}

function overshoot(t: number): number {
  const back = t - 1;
  return 1 + (POP_OVERSHOOT + 1) * back ** 3 + POP_OVERSHOOT * back ** 2;
}

function restOf(obj: Object3D): Rest {
  return { obj, position: obj.position.clone(), quaternion: obj.quaternion.clone(), scale: obj.scale.clone() };
}

function drawSheet(width: number, height: number): CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(width * TEXTURE_PX);
  canvas.height = Math.round(height * TEXTURE_PX);
  const ctx = canvas.getContext('2d')!;
  const { width: w, height: h } = canvas;

  ctx.save();
  ctx.scale(w, h);
  ctx.translate(0.5, 0.45);
  ctx.scale(0.6, 0.45);
  const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
  glow.addColorStop(0, '#3a65ab');
  glow.addColorStop(1, '#2d4a7e');
  ctx.fillStyle = glow;
  ctx.fillRect(-2, -2, 4, 4);
  ctx.restore();

  const grid = (cells: number, thickness: number, alpha: number) => {
    const spacing = CELL * cells * TEXTURE_PX;
    ctx.fillStyle = `rgb(255 255 255 / ${alpha})`;
    for (let x = (w / 2) % spacing; x < w; x += spacing) ctx.fillRect(x - thickness / 2, 0, thickness, h);
    for (let y = (h / 2) % spacing; y < h; y += spacing) ctx.fillRect(0, y - thickness / 2, w, thickness);
  };
  grid(1, 1.1, 0.12);
  grid(5, 1.6, 0.26);

  const inset = 0.11 * TEXTURE_PX;
  ctx.strokeStyle = 'rgb(255 255 255 / 0.6)';
  ctx.lineWidth = 2;
  ctx.strokeRect(inset, inset, w - 2 * inset, h - 2 * inset);

  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

function buildPencil(x: number): Group {
  const pencil = new Group();
  const part = (radius: number, length: number, offset: number, color: string) => {
    const mesh = new Mesh(
      new CylinderGeometry(radius, radius, length, 6).rotateX(Math.PI / 2),
      new MeshStandardMaterial({ color, roughness: 0.55 }),
    );
    mesh.position.z = offset;
    mesh.castShadow = true;
    pencil.add(mesh);
  };
  part(0.05, 1.3, 0, '#E8A317');
  part(0.05, 0.14, -0.72, '#1B2A33');
  part(0.052, 0.12, 0.71, '#2F6F73');
  pencil.position.set(x, 0.05, 1);
  pencil.rotation.y = (-12 * Math.PI) / 180;
  return pencil;
}

export function createArrival(root: Object3D, scene: Scene, layout: SheetLayout): Arrival {
  const [width, height] = layout.sheet;
  const pitch = (layout.pitch * Math.PI) / 180;
  const sideX = width / 2 + 0.5;

  const props = new Group();
  scene.add(props);

  const paperGeometry = new PlaneGeometry(width, height).rotateX(-Math.PI / 2);
  const paperTexture = drawSheet(width, height);
  const paper = new Mesh(paperGeometry, new MeshBasicMaterial({ map: paperTexture, toneMapped: false }));
  paper.position.y = SHEET_Y;

  const rollGeometry = new CylinderGeometry(1, 1, 1, 32).rotateX(Math.PI / 2);
  const rollMaterial = new MeshStandardMaterial({ color: '#DCE6F4', roughness: 0.8 });
  const rolls = [-1, 1].map((side) => {
    const mesh = new Mesh(rollGeometry, rollMaterial);
    mesh.castShadow = true;
    return { mesh, side };
  });

  const scroll = new Group();
  scroll.add(paper, ...rolls.map(({ mesh }) => mesh));
  const pencil = buildPencil(sideX);
  props.add(scroll, pencil);

  const find = (name: string) => scene.getObjectByName(name) ?? root.getObjectByName(name);

  const pops: Pop[] = Object.entries(POP_STARTS).flatMap(([name, start]) => {
    const obj = find(name);
    return obj ? [{ rest: restOf(obj), start }] : [];
  });

  const trips: Trip[] = [];
  function addTrip(name: string, start: number, from: (rest: Rest) => Vector3, turn = 0, size = 1) {
    const obj = find(name);
    if (!obj) return;
    const rest = restOf(obj);
    trips.push({
      rest,
      position: from(rest),
      quaternion: new Quaternion().setFromAxisAngle(UP, turn).multiply(rest.quaternion),
      scale: rest.scale.clone().multiplyScalar(size),
      start,
    });
  }
  addTrip('proj-attention-galaxy', 0.14, () => new Vector3(-sideX - 0.02, 0, -1.72));
  addTrip('proj-job-digest', 0.18, () => new Vector3(sideX - 0.08, 0, -1.5), Math.PI / 2, 0.9);
  addTrip('proj-agent-huddle', 0.46, () => new Vector3(sideX, 0, -0.35), -Math.PI / 2, 0.9);

  const mug = find('mug');
  if (mug) {
    const shift = new Vector3(-sideX - 0.1 - mug.position.x, 0, -0.95 - mug.position.z);
    for (const name of ['mug', 'mug-coffee', 'mug-handle']) {
      addTrip(name, MUG_START, (rest) => rest.position.clone().add(shift));
    }
  }

  const steam = find('steam-puffs');

  function rollTo(unroll: number) {
    const radius = Math.sqrt(ROLL_START ** 2 * (1 - unroll) + ROLL_END ** 2 * unroll);
    const reach = radius * (1 - unroll) + (unroll * width) / 2;
    for (const { mesh, side } of rolls) {
      mesh.position.set(side * reach, radius, 0);
      mesh.rotation.z = (side * (width / 2 - reach)) / ROLL_START;
      mesh.scale.set(radius, radius, height + ROLL_OVERHANG);
    }
    const position = paperGeometry.getAttribute('position');
    const uv = paperGeometry.getAttribute('uv');
    for (let i = 0; i < position.count; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      position.setX(i, side * reach);
      uv.setX(i, 0.5 + (side * reach) / width);
    }
    position.needsUpdate = true;
    uv.needsUpdate = true;
  }

  function restore() {
    for (const { rest } of [...pops, ...trips]) {
      rest.obj.position.copy(rest.position);
      rest.obj.quaternion.copy(rest.quaternion);
      rest.obj.scale.copy(rest.scale);
      rest.obj.visible = true;
    }
    if (steam) steam.visible = true;
    scene.updateMatrixWorld(true);
  }

  return {
    dir: new Vector3(0, Math.cos(pitch), Math.sin(pitch)),
    distance: (layout.perspective * width) / layout.plane[0],
    update(progress) {
      rollTo(1 - smooth(segment(progress, ROLL_UP)));
      const leaving = segment(progress, SCROLL_LEAVES);
      scroll.visible = leaving < 1;
      scroll.position.y = 0.6 * Math.sin((leaving * Math.PI) / 2);
      scroll.scale.setScalar(Math.max(0.001, 1 - leaving ** 2));
      const putAway = segment(progress, PENCIL_LEAVES);
      pencil.visible = putAway < 1;
      pencil.scale.setScalar(Math.max(0.001, 1 - putAway ** 2));

      for (const { rest, start } of pops) {
        const t = segment(progress, [start, start + POP_LENGTH]);
        rest.obj.visible = t > 0;
        rest.obj.scale.copy(rest.scale).multiplyScalar(Math.max(0.001, overshoot(t)));
      }
      for (const trip of trips) {
        const t = smooth(segment(progress, [trip.start, trip.start + TRIP_LENGTH]));
        const { obj } = trip.rest;
        obj.position.lerpVectors(trip.position, trip.rest.position, t);
        obj.position.y += TRIP_ARC * Math.sin(t * Math.PI);
        obj.quaternion.slerpQuaternions(trip.quaternion, trip.rest.quaternion, t);
        obj.scale.lerpVectors(trip.scale, trip.rest.scale, t);
      }
      if (steam) steam.visible = progress > MUG_START + TRIP_LENGTH;
    },
    restore,
    dispose() {
      restore();
      props.removeFromParent();
      props.traverse((obj) => {
        if (!(obj instanceof Mesh)) return;
        obj.geometry.dispose();
        obj.material.dispose();
      });
      paperTexture.dispose();
    },
  };
}
