import { AnimationAction, AnimationMixer, Box3, LoopOnce, LoopRepeat, Mesh, Object3D, Vector2, Vector3 } from 'three';
import type { GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';

export interface GuideState {
  stop: string;
  attention: string | null;
  visitor: Object3D | null;
}

export interface Guide {
  object: Object3D;
  appear(): void;
  hide(): void;
  update(dt: number, state: GuideState): void;
  perform(act: Act, seconds: number): void;
  dispose(): void;
}

export type Act = 'dance' | 'fan' | 'cheer';

type Clip = 'idle' | 'walk' | 'wave' | 'point' | 'sit';

interface Goal {
  key: string;
  at: Vector2;
  face: Vector2;
  clip: Clip;
  edge?: boolean;
  height?: number;
  stroll?: boolean;
}

interface Leg {
  to: Vector2;
  height: number;
  fly: boolean;
}

interface Flight {
  from: Vector3;
  to: Vector3;
  t: number;
  duration: number;
}

const DESK = { minX: -3.55, maxX: 3.55, minZ: -2.12, maxZ: 2.12 };
const EDGE = { x: 3.72, z: 2.28 };
const CELL = 0.08;
const CLEARANCE = 0.19;
const REACH_HEIGHT = 0.55;
const SCALE = 1.25;
const WALK_SPEED = 0.509 * SCALE;
const TURN_RATE = 9;
const FADE = 0.25;
const SIT_DROP = 0.125 * SCALE;
const POP_SECONDS = 0.4;
const WAVE_SECONDS = 2.0;
const POINT_SECONDS = 3.2;
const WANDER_PAUSE = 2.5;
const REST_SECONDS = 9;
const REST_SPOT = new Vector2(0.95, EDGE.z - 0.06);
const BESIDE = new Vector2(0.62, 0.5);
const BESIDE_FOR: Record<string, Vector2> = { 'llm-router': new Vector2(1.15, 0.1) };
const START = new Vector2(-0.6, 1.75);
const CAMERA_FACING = new Vector2(0.62, 1).normalize();
const FLY_SPEED = 2.4;
const FLY_MIN_SECONDS = 0.6;
const CRUISE = 0.95;
const CRUISE_MARGIN = 0.08;
const LONG_WALK = 3.2;
const FLY_LEAN = 0.85;
const STOP_SETTLE_SECONDS = 0.35;
const ATTENTION_SETTLE_SECONDS = 0.15;
const LEG_SLACK = 1.5;
const LEG_GRACE_SECONDS = 0.75;
const PERCH_INSET = 0.08;
const BOOK_PERCH_FACING = new Vector2(1, 0.18).normalize();
const PERCH_OFFSET = new Vector3(0.3, 0, 0.35);
const PHONE_BOOK_SEAT = 0.12;
const PHONE_BOOK_FACING = new Vector2(0.15, 1).normalize();
const SKIP = /^(room|bench|anim-plane|desk-top|desk-body|wall-)/;
const WALL_TARGETS: Record<string, { name: string; clip: Clip; inset: number; slide: number }> = {
  research: { name: 'bookshelf', clip: 'point', inset: 0.02, slide: 0 },
  volunteering: { name: 'gallery', clip: 'point', inset: 0.02, slide: -0.9 },
  contact: { name: 'phone-corner', clip: 'wave', inset: 0.22, slide: 0.5 },
  homelab: { name: 'item-homelab', clip: 'point', inset: 0.02, slide: 0 },
};

function skipped(obj: Object3D): boolean {
  for (let node: Object3D | null = obj; node; node = node.parent) if (SKIP.test(node.name)) return true;
  return false;
}

class Grid {
  readonly cols = Math.round((DESK.maxX - DESK.minX) / CELL) + 1;
  readonly rows = Math.round((DESK.maxZ - DESK.minZ) / CELL) + 1;
  readonly blocked = new Uint8Array(this.cols * this.rows);
  readonly tops = new Float32Array(this.cols * this.rows);

  cellOf(p: Vector2): [number, number] {
    const c = Math.round((Math.min(DESK.maxX, Math.max(DESK.minX, p.x)) - DESK.minX) / CELL);
    const r = Math.round((Math.min(DESK.maxZ, Math.max(DESK.minZ, p.y)) - DESK.minZ) / CELL);
    return [c, r];
  }

  point(c: number, r: number): Vector2 {
    return new Vector2(DESK.minX + c * CELL, DESK.minZ + r * CELL);
  }

  free(c: number, r: number): boolean {
    return c >= 0 && r >= 0 && c < this.cols && r < this.rows && !this.blocked[r * this.cols + c];
  }

  block(box: Box3) {
    const [c0, r0] = this.cellOf(new Vector2(box.min.x - CLEARANCE, box.min.z - CLEARANCE));
    const [c1, r1] = this.cellOf(new Vector2(box.max.x + CLEARANCE, box.max.z + CLEARANCE));
    for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) this.blocked[r * this.cols + c] = 1;
  }

  recordTop(box: Box3) {
    const [c0, r0] = this.cellOf(new Vector2(box.min.x - CLEARANCE, box.min.z - CLEARANCE));
    const [c1, r1] = this.cellOf(new Vector2(box.max.x + CLEARANCE, box.max.z + CLEARANCE));
    for (let r = r0; r <= r1; r++) {
      for (let c = c0; c <= c1; c++) this.tops[r * this.cols + c] = Math.max(this.tops[r * this.cols + c], box.max.y);
    }
  }

  cruiseOver(a: Vector2, b: Vector2): number {
    const steps = Math.ceil(a.distanceTo(b) / (CELL / 2));
    let top = 0;
    for (let i = 0; i <= steps; i++) {
      const [c, r] = this.cellOf(new Vector2().lerpVectors(a, b, i / Math.max(1, steps)));
      top = Math.max(top, this.tops[r * this.cols + c]);
    }
    return Math.max(CRUISE, top + CRUISE_MARGIN);
  }

  nearestFree(p: Vector2): [number, number] | null {
    const [sc, sr] = this.cellOf(p);
    const seen = new Uint8Array(this.blocked.length);
    const queue: [number, number][] = [[sc, sr]];
    seen[sr * this.cols + sc] = 1;
    for (let i = 0; i < queue.length; i++) {
      const [c, r] = queue[i];
      if (this.free(c, r)) return [c, r];
      for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nc = c + dc;
        const nr = r + dr;
        if (nc < 0 || nr < 0 || nc >= this.cols || nr >= this.rows || seen[nr * this.cols + nc]) continue;
        seen[nr * this.cols + nc] = 1;
        queue.push([nc, nr]);
      }
    }
    return null;
  }

  clearLine(a: Vector2, b: Vector2): boolean {
    const steps = Math.ceil(a.distanceTo(b) / (CELL / 2));
    for (let i = 0; i <= steps; i++) {
      const [c, r] = this.cellOf(new Vector2().lerpVectors(a, b, i / Math.max(1, steps)));
      if (!this.free(c, r)) return false;
    }
    return true;
  }

  route(from: Vector2, to: Vector2): { points: Vector2[]; reached: boolean } | null {
    const start = this.nearestFree(from);
    const goal = this.nearestFree(to);
    if (!start || !goal) return null;
    const n = this.blocked.length;
    const cost = new Float32Array(n).fill(Infinity);
    const came = new Int32Array(n).fill(-1);
    const closed = new Uint8Array(n);
    const open: number[] = [];
    const s = start[1] * this.cols + start[0];
    let g = goal[1] * this.cols + goal[0];
    let nearest = s;
    const h = (i: number) => {
      const dx = Math.abs((i % this.cols) - goal[0]);
      const dy = Math.abs(Math.floor(i / this.cols) - goal[1]);
      return Math.max(dx, dy) + (Math.SQRT2 - 1) * Math.min(dx, dy);
    };
    cost[s] = 0;
    open.push(s);
    while (open.length) {
      let best = 0;
      for (let i = 1; i < open.length; i++) if (cost[open[i]] + h(open[i]) < cost[open[best]] + h(open[best])) best = i;
      const cur = open.splice(best, 1)[0];
      if (cur === g) break;
      if (h(cur) < h(nearest)) nearest = cur;
      closed[cur] = 1;
      const c = cur % this.cols;
      const r = Math.floor(cur / this.cols);
      for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
          if (!dc && !dr) continue;
          const nc = c + dc;
          const nr = r + dr;
          if (!this.free(nc, nr) || (dc && dr && (!this.free(c + dc, r) || !this.free(c, r + dr)))) continue;
          const ni = nr * this.cols + nc;
          if (closed[ni]) continue;
          const next = cost[cur] + (dc && dr ? Math.SQRT2 : 1);
          if (next < cost[ni]) {
            if (cost[ni] === Infinity) open.push(ni);
            cost[ni] = next;
            came[ni] = cur;
          }
        }
      }
    }
    const reached = came[g] !== -1 || g === s;
    if (!reached) g = nearest;
    const cells: Vector2[] = [];
    for (let i = g; i !== -1; i = came[i]) cells.unshift(this.point(i % this.cols, Math.floor(i / this.cols)));
    const path: Vector2[] = [];
    let anchor = from.clone();
    let k = 0;
    while (k < cells.length) {
      let far = k;
      for (let j = cells.length - 1; j > k; j--) {
        if (this.clearLine(anchor, cells[j])) {
          far = j;
          break;
        }
      }
      path.push(cells[far]);
      anchor = cells[far];
      k = far + 1;
    }
    return { points: path, reached };
  }
}

function centerOf(obj: Object3D): Vector3 {
  return new Box3().setFromObject(obj).getCenter(new Vector3());
}

function clampTo(value: number, limit: number): number {
  return Math.min(limit, Math.max(-limit, value));
}

function edgePoint(target: Vector3): { at: Vector2; face: Vector2 } {
  const x = Math.min(EDGE.x, Math.max(-EDGE.x, target.x));
  const z = Math.min(EDGE.z, Math.max(-EDGE.z, target.z));
  const sideX = Math.abs(target.x) - EDGE.x;
  const sideZ = Math.abs(target.z) - EDGE.z;
  if (sideX > sideZ) return { at: new Vector2(Math.sign(target.x) * (EDGE.x - 0.06), z * 0.9), face: new Vector2(Math.sign(target.x), 0) };
  return { at: new Vector2(x * 0.92, Math.sign(target.z) * (EDGE.z - 0.06)), face: new Vector2(0, Math.sign(target.z)) };
}

function pathLength(from: Vector2, legs: Leg[]): number {
  let total = 0;
  let at = from;
  for (const leg of legs) {
    total += at.distanceTo(leg.to);
    at = leg.to;
  }
  return total;
}

function settler<T>(initial: T, seconds: number): (next: T, now: number) => T {
  let value = initial;
  let pending = initial;
  let since = 0;
  return (next, now) => {
    if (next !== pending) {
      pending = next;
      since = now;
    }
    if (pending !== value && now - since >= seconds) value = pending;
    return value;
  };
}

function edgePerch(obj: Object3D | undefined, face: Vector2): { at: Vector2; face: Vector2; height: number } | null {
  if (!obj) return null;
  const box = new Box3().setFromObject(obj);
  const center = box.getCenter(new Vector3());
  const half = box.getSize(new Vector3()).multiplyScalar(0.5);
  const reach = Math.min(half.x / Math.abs(face.x || 1e-6), half.z / Math.abs(face.y || 1e-6)) - PERCH_INSET;
  return { at: new Vector2(center.x + face.x * reach, center.z + face.y * reach), face: face.clone(), height: box.max.y };
}

function cornerSeat(obj: Object3D | undefined): { at: Vector2; face: Vector2; height: number } | null {
  if (!obj) return null;
  const box = new Box3().setFromObject(obj);
  return { at: new Vector2(box.max.x - PHONE_BOOK_SEAT, box.max.z - PERCH_INSET), face: PHONE_BOOK_FACING.clone(), height: box.max.y };
}

function perchOn(portrait: Object3D | undefined): { at: Vector2; face: Vector2; height: number } | null {
  if (!portrait) return null;
  portrait.updateWorldMatrix(true, false);
  const seat = portrait.localToWorld(PERCH_OFFSET.clone());
  const origin = portrait.localToWorld(new Vector3());
  const front = portrait.localToWorld(new Vector3(0, 0, 1)).sub(origin);
  return { at: new Vector2(seat.x, seat.z), face: new Vector2(front.x, front.z).normalize(), height: seat.y };
}

export function createGuide(model: GLTF, desk: Object3D, slugs: string[]): Guide {
  const grid = new Grid();
  desk.updateMatrixWorld(true);
  desk.traverse((obj) => {
    if (!(obj instanceof Mesh) || skipped(obj)) return;
    const box = new Box3().setFromObject(obj);
    if (box.max.y < 0.02) return;
    const size = box.getSize(new Vector3());
    if (size.x > 3 || size.z > 3) return;
    if (box.max.x < DESK.minX || box.min.x > DESK.maxX || box.max.z < DESK.minZ || box.min.z > DESK.maxZ) return;
    grid.recordTop(box);
    if (box.min.y <= REACH_HEIGHT) grid.block(box);
  });

  const object = model.scene;
  object.name = 'guide';
  object.traverse((obj) => {
    if (obj instanceof Mesh) {
      obj.castShadow = true;
      obj.receiveShadow = true;
    }
  });
  const mixer = new AnimationMixer(object);
  const actions = new Map<Clip, AnimationAction>();
  for (const clip of model.animations) {
    const action = mixer.clipAction(clip);
    action.setLoop(LoopRepeat, Infinity);
    actions.set(clip.name as Clip, action);
  }

  const targets = new Map<string, Vector3>();
  for (const slug of slugs) {
    const obj = desk.getObjectByName(`proj-${slug}`);
    if (obj) targets.set(slug, centerOf(obj));
  }
  for (const { name } of Object.values(WALL_TARGETS)) {
    const obj = desk.getObjectByName(name);
    if (obj) targets.set(name, centerOf(obj));
  }

  const perch = perchOn(desk.getObjectByName('portrait'));
  const bookPerch = edgePerch(desk.getObjectByName('book2'), BOOK_PERCH_FACING);
  const phoneBookSeat = cornerSeat(desk.getObjectByName('item-phonebook'));

  const position = START.clone();
  let height = 0;
  let flight: Flight | null = null;
  let yaw = Math.atan2(CAMERA_FACING.x, CAMERA_FACING.y);
  let current: Clip | null = null;
  let goal: Goal | null = null;
  let path: Leg[] = [];
  let arrivedAt = -1;
  let clock = 0;
  let wanderIndex = 0;
  let wanderNext = 0;
  let lastStop = '';
  let legTime = 0;
  let legBudget = -1;
  const settleStop = settler('intro', STOP_SETTLE_SECONDS);
  const settleAttention = settler<string | null>(null, ATTENTION_SETTLE_SECONDS);
  let popStart = -1;
  let sitting = 0;
  let lean = 0;
  let act: { kind: Act; until: number } | null = null;
  let bounce = 0;
  let twirl = 0;
  const visible = { shown: false };
  object.visible = false;

  function play(clip: Clip) {
    if (clip === current) return;
    const next = actions.get(clip);
    if (!next) {
      current = clip;
      return;
    }
    const prev = current ? actions.get(current) : null;
    next.reset();
    next.setLoop(clip === 'wave' ? LoopOnce : LoopRepeat, Infinity);
    next.clampWhenFinished = true;
    next.play();
    if (prev) prev.crossFadeTo(next, FADE, false);
    current = clip;
  }

  function frontOf(slug: string): Goal | null {
    const t = targets.get(slug);
    if (!t) return null;
    const beside = BESIDE_FOR[slug] ?? BESIDE;
    const at = new Vector2(t.x + beside.x, t.z + beside.y);
    const toObject = new Vector2(t.x - at.x, t.z - at.y).normalize();
    return { key: slug, at, face: toObject.add(CAMERA_FACING).normalize(), clip: 'point' };
  }

  function wallGoal(stop: string): Goal | null {
    const spec = WALL_TARGETS[stop];
    const t = spec && targets.get(spec.name);
    if (!t) return null;
    const { at, face } = edgePoint(t);
    const along = new Vector2(-face.y, face.x);
    const inside = at.clone().addScaledVector(face, -spec.inset).addScaledVector(along, spec.slide);
    inside.set(clampTo(inside.x, EDGE.x - 0.06), clampTo(inside.y, EDGE.z - 0.06));
    const toTarget = new Vector2(t.x - inside.x, t.z - inside.y).normalize();
    return { key: stop, at: inside, face: toTarget.add(CAMERA_FACING).normalize(), clip: spec.clip };
  }

  function chooseGoal(state: GuideState): Goal | null {
    const attended = state.attention ? frontOf(state.attention) : null;
    if (attended) return attended;
    if (state.stop === 'router') return frontOf('llm-router');
    if (state.stop === 'volunteering' && bookPerch) {
      return { key: 'volunteering', at: bookPerch.at.clone(), face: bookPerch.face.clone(), clip: 'sit', height: bookPerch.height };
    }
    if (state.stop === 'contact' && phoneBookSeat) {
      return { key: 'contact', at: phoneBookSeat.at.clone(), face: phoneBookSeat.face.clone(), clip: 'sit', height: phoneBookSeat.height };
    }
    if (WALL_TARGETS[state.stop]) return wallGoal(state.stop);
    if (state.stop === 'about') {
      if (perch) return { key: 'about', at: perch.at.clone(), face: perch.face.clone(), clip: 'sit', height: perch.height };
      return { key: 'about', at: position.clone(), face: CAMERA_FACING.clone(), clip: 'idle' };
    }
    if (state.stop === 'work') {
      if (goal && goal.key !== 'intro' && clock < wanderNext) return goal;
      const stopIndex = wanderIndex++ % (slugs.length + 1);
      wanderNext = Infinity;
      if (stopIndex === slugs.length) {
        return { key: 'rest', at: REST_SPOT.clone(), face: new Vector2(0, 1), clip: 'sit', edge: true, stroll: true };
      }
      const wander = frontOf(slugs[stopIndex]);
      return wander && { ...wander, stroll: true };
    }
    return { key: 'intro', at: START.clone(), face: CAMERA_FACING.clone(), clip: 'wave' };
  }

  function walk(from: Vector2, to: Vector2, edge: boolean): Leg[] | null {
    const route = grid.route(from, to);
    if (!route?.reached) return null;
    const points = edge ? [...route.points, to.clone()] : route.points;
    return points.map((p) => ({ to: p, height: 0, fly: false }));
  }

  function airlift(from: Vector2, to: Vector2, landing: number): Leg[] {
    const cruise = Math.max(height, grid.cruiseOver(from, to));
    return [
      { to: from.clone(), height: cruise, fly: true },
      { to: to.clone(), height: cruise, fly: true },
      { to: to.clone(), height: landing, fly: true },
    ];
  }

  function landingSpot(near: Vector2): Vector2 {
    const cell = grid.nearestFree(near);
    return cell ? grid.point(cell[0], cell[1]) : near.clone();
  }

  function startLeg() {
    legTime = 0;
    legBudget = -1;
  }

  function finishLeg(leg: Leg) {
    position.copy(leg.to);
    height = leg.height;
    path.shift();
    startLeg();
  }

  function recover() {
    position.copy(START);
    yaw = Math.atan2(CAMERA_FACING.x, CAMERA_FACING.y);
    height = 0;
    sitting = 0;
    lean = 0;
    flight = null;
    path = [];
    goal = null;
  }

  function setGoal(next: Goal | null) {
    if (!next || (goal && goal.key === next.key && goal.clip === next.clip)) return;
    goal = next;
    arrivedAt = -1;
    flight = null;
    lean = 0;
    startLeg();
    const target = next.height ?? 0;
    const walking = height === 0 && target === 0 ? walk(position, next.at, !!next.edge) : null;
    if (walking && (next.stroll || pathLength(position, walking) <= LONG_WALK)) {
      path = walking;
    } else if (target !== 0) {
      path = airlift(position, next.at, target);
    } else {
      const landing = landingSpot(next.at);
      path = [...airlift(position, landing, 0), ...(walk(landing, next.at, !!next.edge) ?? [])];
    }
  }

  function fly(dt: number) {
    if (!flight) return;
    flight.t = Math.min(1, flight.t + dt / flight.duration);
    const k = flight.t;
    const eased = k * k * (3 - 2 * k);
    const across = Math.hypot(flight.to.x - flight.from.x, flight.to.z - flight.from.z);
    position.set(
      flight.from.x + (flight.to.x - flight.from.x) * eased,
      flight.from.z + (flight.to.z - flight.from.z) * eased,
    );
    height = flight.from.y + (flight.to.y - flight.from.y) * eased;
    lean = across > 0.3 ? FLY_LEAN * Math.sin(Math.PI * k) : 0;
    if (k >= 1) {
      height = flight.to.y;
      lean = 0;
      flight = null;
      path.shift();
      startLeg();
    }
  }

  function turnToward(dir: Vector2, dt: number) {
    if (dir.lengthSq() < 1e-6) return;
    const want = Math.atan2(dir.x, dir.y);
    let delta = want - yaw;
    delta = Math.atan2(Math.sin(delta), Math.cos(delta));
    yaw += delta * Math.min(1, dt * TURN_RATE);
  }

  function place() {
    const pop = popStart < 0 ? 1 : Math.min(1, (clock - popStart) / POP_SECONDS);
    const scale = pop < 1 ? Math.sin(pop * Math.PI * 0.5) * (1 + 0.25 * Math.sin(pop * Math.PI)) : 1;
    object.scale.setScalar(Math.max(0.001, scale) * SCALE);
    object.position.set(position.x, height - SIT_DROP * sitting + bounce, position.y);
    object.rotation.set(lean, yaw + twirl, 0, 'YXZ');
  }

  function waveAgain() {
    play('wave');
    const wave = actions.get('wave');
    if (wave && !wave.isRunning()) wave.reset().play();
  }

  function applyAct(kind: Act, dt: number) {
    sitting = Math.max(0, sitting - dt * 4);
    if (kind === 'dance') {
      const beat = Math.floor(clock * 2.5);
      play(beat % 2 ? 'point' : 'wave');
      bounce = 0.07 * Math.abs(Math.sin(clock * Math.PI * 2.5));
      twirl += dt * 5;
    } else if (kind === 'cheer') {
      waveAgain();
      bounce = 0.1 * Math.abs(Math.sin(clock * Math.PI * 3));
    } else {
      waveAgain();
      bounce = 0;
    }
    if (kind !== 'dance') turnToward(CAMERA_FACING, dt);
  }

  return {
    object,
    perform(kind, seconds) {
      if (!visible.shown) return;
      yaw += twirl;
      twirl = 0;
      act = { kind, until: clock + seconds };
    },
    appear() {
      if (visible.shown) return;
      visible.shown = true;
      object.visible = true;
      popStart = clock;
      play('idle');
      place();
      mixer.update(0);
    },
    hide() {
      visible.shown = false;
      object.visible = false;
    },
    update(dt, raw) {
      if (!visible.shown) return;
      clock += dt;
      const state = { ...raw, stop: settleStop(raw.stop, clock), attention: settleAttention(raw.attention, clock) };
      if (state.stop !== lastStop) {
        lastStop = state.stop;
        wanderNext = 0;
      }
      if (act && clock < act.until) {
        applyAct(act.kind, dt);
        mixer.update(dt);
        place();
        return;
      }
      if (act) {
        act = null;
        bounce = 0;
        yaw += twirl;
        twirl = 0;
      }
      setGoal(chooseGoal(state));
      if (path.length) {
        const leg = path[0];
        const next = leg.to;
        const step = new Vector2().subVectors(next, position);
        const dist = step.length();
        const move = WALK_SPEED * dt;
        sitting = Math.max(0, sitting - dt * 4);
        if (sitting > 0) {
          play('sit');
        } else if (leg.fly) {
          const from = new Vector3(position.x, height, position.y);
          const to = new Vector3(next.x, leg.height, next.y);
          if (!flight && from.distanceTo(to) < 0.01) {
            finishLeg(leg);
          } else {
            flight ??= { from, to, t: 0, duration: Math.max(FLY_MIN_SECONDS, from.distanceTo(to) / FLY_SPEED) };
            turnToward(step, dt);
            play('point');
            fly(dt);
          }
        } else {
          turnToward(step, dt);
          play('walk');
          if (legBudget < 0) legBudget = (dist / WALK_SPEED) * LEG_SLACK + LEG_GRACE_SECONDS;
          legTime += dt;
          if (dist <= move || legTime > legBudget) {
            finishLeg(leg);
          } else {
            position.addScaledVector(step, move / dist);
          }
        }
      } else if (goal) {
        if (arrivedAt < 0) arrivedAt = clock;
        const held = clock - arrivedAt;
        if (state.visitor && goal.clip !== 'sit' && (goal.key === 'intro' || held > POINT_SECONDS)) {
          const v = state.visitor.getWorldPosition(new Vector3());
          turnToward(new Vector2(v.x - position.x, v.z - position.y), dt);
          play('idle');
        } else {
          turnToward(goal.face, dt);
          if (goal.clip === 'sit') {
            sitting = Math.min(1, sitting + dt * 3);
            play('sit');
          } else if (goal.clip === 'wave') {
            play(held < WAVE_SECONDS ? 'wave' : 'idle');
          } else {
            play(held < POINT_SECONDS || state.attention ? 'point' : 'idle');
          }
        }
        if (state.stop === 'work' && !state.attention && wanderNext === Infinity) {
          wanderNext = clock + (goal.clip === 'sit' ? REST_SECONDS : POINT_SECONDS + WANDER_PAUSE);
        }
      }
      if (![position.x, position.y, height, yaw].every(Number.isFinite)) recover();
      mixer.update(dt);
      place();
    },
    dispose() {
      mixer.stopAllAction();
      mixer.uncacheRoot(object);
      object.removeFromParent();
      object.traverse((child) => {
        if (!(child instanceof Mesh)) return;
        child.geometry.dispose();
        for (const material of [child.material].flat()) material.dispose();
      });
    },
  };
}
