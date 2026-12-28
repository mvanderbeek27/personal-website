import {
  Box3,
  BufferAttribute,
  Color,
  DirectionalLight,
  HemisphereLight,
  Mesh,
  MeshStandardMaterial,
  NeutralToneMapping,
  Object3D,
  PCFShadowMap,
  PerspectiveCamera,
  PMREMGenerator,
  Raycaster,
  Scene,
  Sphere,
  SRGBColorSpace,
  TextureLoader,
  Vector2,
  Vector3,
  WebGLRenderer,
} from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { createArrival, type Arrival, type SheetLayout } from './arrival';
import { createDaylight, timeOfDay } from './daylight';
import { createLoops, restPose } from './loops';
import { mergeStatic } from './merge';
import { createGuide } from './guide';
import { createEggs, type Eggs } from './eggs';
import { createHomelab } from './homelab';
import { createPosters } from './posters';
import { createRightWall } from './right-wall';

export interface WorkbenchOptions {
  canvas: HTMLCanvasElement;
  modelUrl: string;
  guideUrl?: string;
  slugs: string[];
  photos?: Record<string, string>;
  reducedMotion: boolean;
  onHover: (slug: string | null) => void;
  onPick: (slug: string | null) => void;
  onFrame: (positions: Map<string, { x: number; y: number; visible: boolean }>) => void;
  onLost: () => void;
}

export type ViewSpec =
  | { kind: 'overview' }
  | { kind: 'room' }
  | { kind: 'objects'; names: string[]; dir?: [number, number, number]; padding?: number };

export interface TourInset {
  left: number;
  top: number;
  bottom: number;
}

export interface ArrivalCamera {
  focalPx: number;
  centerX: number;
  centerY: number;
}

export interface Workbench {
  focus(slug: string | null, inset: TourInset): void;
  follow(a: ViewSpec, b: ViewSpec, t: number, inset: TourInset): void;
  arrive(layout: SheetLayout, measure: () => ArrivalCamera): Promise<() => void>;
  setStop(name: string): void;
  cover(covered: boolean): void;
  resize(): void;
  dispose(): void;
}

interface View {
  dir: Vector3;
  target: Vector3;
  distance: number;
  offsetX: number;
  offsetY: number;
  fov?: number;
}

const SHORT_STAGE_PX = 600;

const VIEW_DIR = new Vector3(0.62, 0.78, 1.0).normalize();
const PORTRAIT_DIR = new Vector3(1.0, 1.35, 0.42).normalize();
const FOV = 30;
const FOCUS_PADDING = 1.3;
const TWEEN_MS = 750;
const LIFT = 0.07;
const ITEM_LIFTS: [string, Vector3][] = [
  ['item-book-', new Vector3(0.14, 0, 0)],
  ['item-photo-', new Vector3(0.06, 0, 0)],
  ['item-', new Vector3(0, 0.06, 0)],
];
const DRAG_START_PX = 6;
const YAW_PER_PX = 0.005;
const PITCH_PER_PX = 0.004;
const PITCH_LIMIT = 0.35;
const LOOP_FRAME_MS = 30;
const CALM_FRAME_MS = 66;
const CALM_AFTER_MS = 15000;
const UNFOCUSED_CALM_AFTER_MS = 1000;
const MAX_STEP_S = 0.1;
const FOLLOW_RATE = 7;
export const ARRIVAL_MS = 2800;
const MAX_PIXEL_RATIO = 1.5;
const SHADOW_MS = 60;
const CALM_SHADOW_MS = 130;
const INPUT_EVENTS = ['pointermove', 'pointerdown', 'wheel', 'keydown', 'scroll', 'touchstart'] as const;
const STILL_EXPOSURE = 1;
const PHOTO_WAIT_MS = 800;
const PHONE_BOOK_LABEL_DROP = 0.4;
const LITE_QUERY = '(max-width: 899px), (pointer: coarse)';
export const EGG_KEY = 'item-eggs';

const UP = new Vector3(0, 1, 0);
const WALL_NORMALS: Record<string, Vector3> = {
  back: new Vector3(0, 0, -1),
  front: new Vector3(0, 0, 1),
  left: new Vector3(-1, 0, 0),
  right: new Vector3(1, 0, 0),
};

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function fitDistance(sphere: Sphere, aspect: number, padding: number): number {
  const vFov = (FOV * Math.PI) / 180;
  const hFov = 2 * Math.atan(Math.tan(vFov / 2) * aspect);
  const limiting = Math.min(vFov, hFov);
  return (sphere.radius * padding) / Math.sin(limiting / 2);
}

export async function createWorkbench(opts: WorkbenchOptions): Promise<Workbench> {
  const { canvas } = opts;
  const lite = matchMedia(LITE_QUERY).matches;
  const touch = matchMedia('(pointer: coarse)').matches;
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'low-power' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, MAX_PIXEL_RATIO));
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.toneMapping = NeutralToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;

  const scene = new Scene();
  const camera = new PerspectiveCamera(FOV, 1, 0.1, 100);
  const pmrem = new PMREMGenerator(renderer);
  const envTarget = pmrem.fromScene(new RoomEnvironment(), 0.04);
  scene.environment = envTarget.texture;
  scene.environmentIntensity = 0.55;
  pmrem.dispose();

  const hemi = new HemisphereLight(new Color('#F4F6F3'), new Color('#8E9F9D'), 1.1);
  scene.add(hemi);
  const sun = new DirectionalLight(new Color('#FFF4E6'), 2.4);
  sun.castShadow = true;
  sun.shadow.mapSize.setScalar(lite ? 1024 : 2048);
  sun.shadow.camera.left = -9;
  sun.shadow.camera.right = 9;
  sun.shadow.camera.top = 9;
  sun.shadow.camera.bottom = -9;
  sun.shadow.camera.near = 1;
  sun.shadow.camera.far = 30;
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.02;
  sun.shadow.radius = 4;
  sun.shadow.autoUpdate = false;
  sun.shadow.needsUpdate = true;
  scene.add(sun);

  const draco = new DRACOLoader();
  const loader = new GLTFLoader().setDRACOLoader(draco);
  let gltf;
  let guideModel;
  try {
    [gltf, guideModel] = await Promise.all([
      loader.loadAsync(opts.modelUrl),
      opts.guideUrl ? loader.loadAsync(opts.guideUrl).catch(() => null) : Promise.resolve(null),
    ]);
  } catch (err) {
    envTarget.dispose();
    renderer.dispose();
    renderer.forceContextLoss();
    throw err;
  } finally {
    draco.dispose();
  }
  scene.add(gltf.scene);
  const daylight = createDaylight(gltf.scene, scene, sun, hemi, timeOfDay(location.search, new Date()));
  renderer.toneMappingExposure = daylight.set(1);
  const homelab = createHomelab(gltf.scene);

  const groups = new Map<string, Object3D>();
  const rest = new Map<string, Vector3>();
  const liftDirs = new Map<string, Vector3>();
  const pickables: Object3D[] = [];
  gltf.scene.traverse((obj) => {
    if (obj instanceof Mesh) {
      obj.castShadow = true;
      obj.receiveShadow = true;
    }
    const key = pickKey(obj.name);
    if (key) {
      groups.set(key, obj);
      rest.set(key, obj.position.clone());
      liftDirs.set(key, liftDirFor(key));
      pickables.push(obj);
    }
  });

  function pickKey(name: string): string | null {
    if (name.startsWith('proj-')) return opts.slugs.includes(name.slice(5)) ? name.slice(5) : null;
    return name.startsWith('item-') ? name : null;
  }

  function liftDirFor(key: string): Vector3 {
    if (!key.startsWith('item-')) return new Vector3(0, LIFT, 0);
    return ITEM_LIFTS.find(([prefix]) => key.startsWith(prefix))![1].clone();
  }

  const loops = createLoops(gltf.scene, scene);
  if (opts.reducedMotion) restPose(loops);
  const surroundings = ['room', 'bench', 'item-homelab']
    .map((name) => gltf.scene.getObjectByName(name))
    .filter((obj): obj is Object3D => obj !== undefined);
  for (const obj of surroundings) obj.removeFromParent();
  const sceneSphere = new Box3().setFromObject(gltf.scene).getBoundingSphere(new Sphere());
  for (const obj of surroundings) gltf.scene.add(obj);

  const walls: { obj: Object3D; normal: Vector3; plane: number }[] = [];
  for (const [side, normal] of Object.entries(WALL_NORMALS)) {
    const obj = gltf.scene.getObjectByName(`wall-${side}`);
    if (!obj) continue;
    obj.traverse((child) => {
      if (child instanceof Mesh) child.castShadow = false;
    });
    const panel = obj.getObjectByName(`wall-${side}-panel`) ?? obj;
    const center = new Box3().setFromObject(panel).getCenter(new Vector3());
    walls.push({ obj, normal, plane: center.dot(normal) });
  }
  const groupSpheres = new Map<string, Sphere>();
  const labelAnchors = new Map<string, Vector3>();
  for (const [slug, obj] of groups) {
    const box = new Box3().setFromObject(obj);
    groupSpheres.set(slug, box.getBoundingSphere(new Sphere()));
    const center = box.getCenter(new Vector3());
    const anchorY = slug.startsWith('item-photo-')
      ? box.min.y + 0.22
      : slug === 'item-phonebook'
        ? box.min.y - PHONE_BOOK_LABEL_DROP
        : box.max.y + 0.18;
    labelAnchors.set(slug, new Vector3(center.x, anchorY, center.z));
  }

  const guide = guideModel ? createGuide(guideModel, gltf.scene, opts.slugs) : null;
  if (guide) {
    scene.add(guide.object);
    guide.appear();
  }
  let stop = 'intro';

  const eggs: Eggs | null = opts.reducedMotion
    ? null
    : createEggs({
        scene,
        root: gltf.scene,
        loops,
        guide,
        daylight,
        sun,
        setExposure: (exposure) => {
          renderer.toneMappingExposure = exposure;
        },
        stop: () => stop,
        settled: () => arrival === null,
        openKey: () => opts.onPick(EGG_KEY),
        openContact: () => document.getElementById('contact')?.scrollIntoView({ behavior: 'smooth' }),
      });

  mergeStatic(gltf.scene);
  const posters = createPosters(gltf.scene.getObjectByName('wall-back') ?? scene);
  const rightWall = createRightWall(gltf.scene.getObjectByName('wall-right') ?? scene);
  await renderer.compileAsync(scene, camera);

  let width = 0;
  let height = 0;
  let focused: string | null = null;
  let hovered: string | null = null;
  let parallax = new Vector2();
  let yaw = 0;
  let pitch = 0;
  let yawVelocity = 0;
  let dragging = false;
  let inView = true;
  let covered = false;
  let lastInput = performance.now();
  let windowFocused = document.hasFocus();
  let loopTime = 0;
  let lastRender = 0;
  let liftsMoving = false;
  const highlighted = new Set<string>();
  let focusInset: TourInset = { left: 0, top: 0, bottom: 0 };

  function overviewView(): View {
    const portrait = width / height < 0.9;
    return {
      dir: (portrait ? PORTRAIT_DIR : VIEW_DIR).clone(),
      target: sceneSphere.center.clone().add(new Vector3(0, -0.3, portrait ? 0 : 0.45)),
      distance: fitDistance(sceneSphere, width / height, width / height < 0.9 ? 0.58 : 0.66),
      offsetX: 0,
      offsetY: 0,
    };
  }

  function targetView(): View {
    if (focused) return framed(groupSpheres.get(focused)!, VIEW_DIR.clone(), FOCUS_PADDING, focusInset);
    return followTarget() ?? overviewView();
  }

  function boundsOf(names: string[]): Sphere | null {
    arrival?.stage.restore();
    const box = new Box3();
    scene.traverse((obj) => {
      if (names.some((name) => obj.name === name || obj.name.startsWith(`${name}-`))) box.expandByObject(obj);
    });
    return box.isEmpty() ? null : box.getBoundingSphere(new Sphere());
  }

  const roomSphere = (() => {
    const room = scene.getObjectByName('room');
    if (!room) return sceneSphere;
    const box = new Box3();
    room.updateWorldMatrix(true, true);
    room.traverse((obj) => {
      if (obj instanceof Mesh && !isOutdoors(obj)) box.expandByObject(obj, true);
    });
    return box.getBoundingSphere(new Sphere());
  })();

  function isOutdoors(obj: Object3D): boolean {
    for (let node: Object3D | null = obj; node; node = node.parent) if (node.name === 'outside') return true;
    return false;
  }

  const specSpheres = new Map<string, Sphere | null>();

  function framed(sphere: Sphere, dir: Vector3, padding: number, inset: TourInset): View {
    const visibleW = Math.max(1, width - inset.left);
    const visibleH = Math.max(1, height - inset.top - inset.bottom);
    return {
      dir,
      target: sphere.center.clone(),
      distance: fitDistance(sphere, visibleW / visibleH, padding) / Math.max(0.4, visibleH / height),
      offsetX: -inset.left / 2,
      offsetY: (inset.bottom - inset.top) / 2,
    };
  }

  function resolve(spec: ViewSpec, inset: TourInset): View {
    if (spec.kind === 'overview') {
      const view = overviewView();
      return height <= SHORT_STAGE_PX ? { ...view, offsetX: -inset.left / 2 } : view;
    }
    if (spec.kind === 'room') {
      const portrait = width / height < 0.9;
      return framed(roomSphere, (portrait ? PORTRAIT_DIR : VIEW_DIR).clone(), portrait ? 0.5 : 0.62, inset);
    }
    const key = spec.names.join('|');
    if (!specSpheres.has(key)) specSpheres.set(key, boundsOf(spec.names));
    const sphere = specSpheres.get(key);
    if (!sphere) return overviewView();
    const dir = spec.dir ? new Vector3(...spec.dir).normalize() : VIEW_DIR.clone();
    return framed(sphere, dir, spec.padding ?? 1.3, inset);
  }

  let arrival: {
    stage: Arrival;
    measure: () => ArrivalCamera;
    start: ArrivalCamera;
    launched: boolean;
    elapsed: number;
  } | null = null;

  let following: { a: ViewSpec; b: ViewSpec; t: number; inset: TourInset } | null = null;
  let followMoving = false;
  let lastShadow = 0;

  function followTarget(): View | null {
    if (!following) return null;
    const { a, b, t, inset } = following;
    return lerpView(resolve(a, inset), resolve(b, inset), easeInOutCubic(Math.min(1, Math.max(0, t))));
  }

  function viewsClose(a: View, b: View): boolean {
    return (
      a.target.distanceTo(b.target) < 0.001 &&
      a.dir.distanceTo(b.dir) < 0.0005 &&
      Math.abs(a.distance - b.distance) < 0.001 &&
      Math.abs(a.offsetX - b.offsetX) < 0.1 &&
      Math.abs(a.offsetY - b.offsetY) < 0.1
    );
  }

  let from: View = overviewView();
  let to: View = from;
  let tweenStart = 0;
  let tweenDuration = 0;
  let current: View = from;

  const lifts = new Map<string, number>();
  for (const slug of groups.keys()) lifts.set(slug, 0);

  function lerpView(a: View, b: View, t: number): View {
    return {
      dir: a.dir.clone().lerp(b.dir, t).normalize(),
      target: a.target.clone().lerp(b.target, t),
      distance: a.distance + (b.distance - a.distance) * t,
      offsetX: a.offsetX + (b.offsetX - a.offsetX) * t,
      offsetY: a.offsetY + (b.offsetY - a.offsetY) * t,
    };
  }

  function focalFor(fov: number): number {
    return height / 2 / Math.tan((fov * Math.PI) / 360);
  }

  function arrivingView(goal: View, t: number): View {
    if (!arrival) return goal;
    const { stage, start } = arrival;
    const focal = start.focalPx * Math.pow(focalFor(FOV) / start.focalPx, t);
    const opening: View = {
      dir: stage.dir,
      target: new Vector3(),
      distance: stage.distance,
      offsetX: width / 2 - start.centerX,
      offsetY: height / 2 - start.centerY,
    };
    return {
      ...lerpView(opening, goal, t),
      distance: stage.distance * Math.pow(goal.distance / stage.distance, t),
      fov: (Math.atan(height / 2 / focal) * 360) / Math.PI,
    };
  }

  function applyView(v: View, sway: number, wallsSeenBy: View) {
    const dir = v.dir.clone().applyAxisAngle(UP, yaw * sway);
    dir.y += pitch * sway;
    dir.y = Math.max(0.15, dir.y);
    dir.normalize();
    if (!dragging) {
      dir.x += parallax.x * 0.05 * sway;
      dir.y += parallax.y * 0.03 * sway;
      dir.normalize();
    }
    camera.position.copy(v.target).addScaledVector(dir, v.distance);
    camera.lookAt(v.target);
    camera.fov = v.fov ?? FOV;
    camera.aspect = width / height;
    if (v.offsetX || v.offsetY) {
      camera.setViewOffset(width, height, v.offsetX, v.offsetY, width, height);
    } else {
      camera.clearViewOffset();
    }
    camera.updateProjectionMatrix();
    const eye = wallsSeenBy === v ? camera.position : wallsSeenBy.target.clone().addScaledVector(wallsSeenBy.dir, wallsSeenBy.distance);
    for (const wall of walls) wall.obj.visible = eye.dot(wall.normal) < wall.plane;
  }

  const lastMatrix = new Float32Array(32);
  const projected = new Map<string, { x: number; y: number; visible: boolean }>();
  const tmp = new Vector3();

  function cameraMoved(): boolean {
    const world = camera.matrixWorld.elements;
    const proj = camera.projectionMatrix.elements;
    let moved = false;
    for (let i = 0; i < 16; i++) {
      if (lastMatrix[i] !== world[i] || lastMatrix[16 + i] !== proj[i]) moved = true;
      lastMatrix[i] = world[i];
      lastMatrix[16 + i] = proj[i];
    }
    return moved;
  }

  function holding(): boolean {
    return arrival !== null && !arrival.launched;
  }

  function looping(): boolean {
    return !holding() && !opts.reducedMotion && inView && !covered && !document.hidden;
  }

  function calm(now: number): boolean {
    const idle = now - lastInput;
    return idle > CALM_AFTER_MS || (!windowFocused && idle > UNFOCUSED_CALM_AFTER_MS);
  }

  function emitPositions() {
    for (const [slug, anchor] of labelAnchors) {
      tmp.copy(anchor).addScaledVector(liftDirs.get(slug)!, lifts.get(slug)!);
      tmp.project(camera);
      projected.set(slug, {
        x: ((tmp.x + 1) / 2) * width,
        y: ((1 - tmp.y) / 2) * height,
        visible: tmp.z < 1,
      });
    }
    opts.onFrame(projected);
  }

  let frame = 0;
  let wake = 0;
  let lastTick = performance.now();

  function tick() {
    frame = 0;
    const now = performance.now();
    const busy = tweenDuration > 0 || dragging || yawVelocity !== 0 || liftsMoving || followMoving || arrival !== null;
    const resting = calm(now);
    const frameMs = resting ? CALM_FRAME_MS : LOOP_FRAME_MS;
    if (!busy && now - lastRender < frameMs) {
      wakeIn(frameMs - (now - lastRender));
      return;
    }
    let animating = false;

    if (tweenDuration > 0) {
      const t = Math.min(1, (now - tweenStart) / tweenDuration);
      current = lerpView(from, to, easeInOutCubic(t));
      if (t < 1) animating = true;
      else tweenDuration = 0;
    } else if (!following) {
      current = to;
    }

    const dt = Math.min((now - lastTick) / 1000, MAX_STEP_S);
    lastTick = now;

    if (following && tweenDuration === 0) {
      const goal = to;
      const k = opts.reducedMotion ? 1 : 1 - Math.exp(-dt * FOLLOW_RATE);
      current = lerpView(current, goal, k);
      followMoving = !viewsClose(current, goal);
      if (followMoving) animating = true;
      else current = goal;
    }

    if (!dragging && yawVelocity !== 0) {
      yaw += yawVelocity * dt;
      yawVelocity *= Math.exp(-dt * 6);
      if (Math.abs(yawVelocity) < 0.01) yawVelocity = 0;
      else animating = true;
    }

    if (looping()) {
      loopTime += dt;
      highlighted.clear();
      const active = hovered ?? focused;
      if (active) highlighted.add(active);
      loops.update(loopTime, highlighted);
      const attention = active && !active.startsWith('item-') ? active : null;
      guide?.update(dt, { stop, attention, visitor: loops.visitor() });
      eggs?.update(dt);
      animating = true;
    }

    let lifting = false;
    for (const [key, obj] of groups) {
      const goal = key === hovered && !focused ? 1 : 0;
      const value = lifts.get(key)!;
      const next = opts.reducedMotion ? goal : value + (goal - value) * Math.min(1, dt * 14);
      const settled = Math.abs(next - goal) < 0.005 ? goal : next;
      lifts.set(key, settled);
      obj.position.copy(rest.get(key)!).addScaledVector(liftDirs.get(key)!, settled);
      if (settled !== goal) lifting = true;
    }
    liftsMoving = lifting;
    if (lifting) animating = true;

    let shown = current;
    let sway = 1;
    if (arrival) {
      if (arrival.launched) arrival.elapsed += dt * 1000;
      else arrival.start = arrival.measure();
      const progress = Math.min(1, arrival.elapsed / ARRIVAL_MS);
      arrival.stage.update(progress);
      sway = easeInOutCubic(progress);
      shown = arrivingView(current, sway);
      renderer.toneMappingExposure = STILL_EXPOSURE + (daylight.set(sway) - STILL_EXPOSURE) * sway;
      if (progress === 1) {
        guide?.appear();
        arrival.stage.dispose();
        arrival = null;
      }
      if (!holding()) animating = true;
    }

    applyView(shown, sway, current);
    if (arrival || lifting || now - lastShadow > (resting || touch ? CALM_SHADOW_MS : SHADOW_MS)) {
      sun.shadow.needsUpdate = true;
      lastShadow = now;
    }
    renderer.render(scene, camera);
    lastRender = now;
    if (cameraMoved() || lifting) emitPositions();
    if (animating) request();
  }

  function request() {
    if (!frame) frame = requestAnimationFrame(tick);
  }

  function wakeIn(ms: number) {
    if (wake) return;
    wake = window.setTimeout(
      () => {
        wake = 0;
        request();
      },
      Math.max(0, ms - 10),
    );
  }

  function onInput() {
    lastInput = performance.now();
  }
  function onWindowFocus() {
    windowFocused = true;
    onInput();
  }
  function onWindowBlur() {
    windowFocused = false;
  }

  function resize() {
    const rect = canvas.getBoundingClientRect();
    const nextWidth = Math.max(1, rect.width);
    const nextHeight = Math.max(1, rect.height);
    if (nextWidth === width && nextHeight === height) return;
    width = nextWidth;
    height = nextHeight;
    renderer.setSize(width, height, false);
    lastMatrix.fill(0);
    to = targetView();
    current = to;
    tweenDuration = 0;
    request();
  }

  const raycaster = new Raycaster();
  const pointer = new Vector2();

  function aim(event: PointerEvent): { slug: string | null; distance: number } {
    const rect = canvas.getBoundingClientRect();
    pointer.set(((event.clientX - rect.left) / rect.width) * 2 - 1, -((event.clientY - rect.top) / rect.height) * 2 + 1);
    raycaster.setFromCamera(pointer, camera);
    const hit = raycaster.intersectObjects(pickables, true)[0];
    for (let obj: Object3D | null = hit?.object ?? null; obj; obj = obj.parent) {
      const key = pickKey(obj.name);
      if (key) return { slug: key, distance: hit.distance };
    }
    return { slug: null, distance: hit?.distance ?? Infinity };
  }

  let downAt: { x: number; y: number; id: number } | null = null;
  let lastDrag = { x: 0, y: 0, t: 0 };

  function onMove(event: PointerEvent) {
    if (!event.isPrimary) return;
    if (downAt && event.pointerId === downAt.id) {
      if (!dragging && Math.hypot(event.clientX - downAt.x, event.clientY - downAt.y) > DRAG_START_PX) {
        dragging = true;
        yawVelocity = 0;
        lastDrag = { x: event.clientX, y: event.clientY, t: event.timeStamp };
        canvas.setPointerCapture(event.pointerId);
        canvas.style.cursor = 'grabbing';
        if (hovered) {
          hovered = null;
          opts.onHover(null);
        }
      }
      if (dragging) {
        const dx = event.clientX - lastDrag.x;
        const dy = event.clientY - lastDrag.y;
        const dtMs = Math.max(1, event.timeStamp - lastDrag.t);
        yaw -= dx * YAW_PER_PX;
        if (event.pointerType === 'mouse') pitch = Math.max(-PITCH_LIMIT, Math.min(PITCH_LIMIT, pitch + dy * PITCH_PER_PX));
        yawVelocity = opts.reducedMotion ? 0 : 0.7 * yawVelocity + 0.3 * ((-dx * YAW_PER_PX) / dtMs) * 1000;
        lastDrag = { x: event.clientX, y: event.clientY, t: event.timeStamp };
        request();
        return;
      }
    }
    if (event.pointerType === 'mouse' && !focused && !opts.reducedMotion) {
      const rect = canvas.getBoundingClientRect();
      parallax.set((event.clientX - rect.left) / rect.width - 0.5, (event.clientY - rect.top) / rect.height - 0.5);
    }
    const target = focused || arrival ? null : aim(event);
    const egg = target !== null && eggs !== null && eggs.hovering(raycaster.ray, target.distance);
    const slug = egg ? null : (target?.slug ?? null);
    if (slug !== hovered) {
      hovered = slug;
      opts.onHover(slug);
    }
    if (target) canvas.style.cursor = slug || egg ? 'pointer' : 'grab';
    request();
  }

  function onLeave() {
    if (dragging) return;
    if (hovered) {
      hovered = null;
      canvas.style.cursor = 'grab';
      opts.onHover(null);
    }
    request();
  }

  function onDown(event: PointerEvent) {
    downAt = event.button === 0 && event.isPrimary ? { x: event.clientX, y: event.clientY, id: event.pointerId } : null;
  }
  function endDrag(event: PointerEvent): boolean {
    downAt = null;
    if (!dragging) return false;
    dragging = false;
    if (canvas.hasPointerCapture(event.pointerId)) canvas.releasePointerCapture(event.pointerId);
    if (event.timeStamp - lastDrag.t > 80) yawVelocity = 0;
    eggs?.spun(yawVelocity, event.pointerType === 'touch');
    canvas.style.cursor = 'grab';
    request();
    return true;
  }
  function onCancel(event: PointerEvent) {
    endDrag(event);
  }
  function onTouchEnd(event: TouchEvent) {
    if (event.cancelable) event.preventDefault();
  }
  function onUp(event: PointerEvent) {
    const isClick = downAt !== null && !dragging && event.button === 0 && event.isPrimary;
    endDrag(event);
    if (!isClick) return;
    if (focused || arrival) return opts.onPick(null);
    const target = aim(event);
    if (eggs?.click(raycaster.ray, target.distance, event.pointerType === 'touch')) return;
    opts.onPick(target.slug);
  }

  const visibility = new IntersectionObserver(([entry]) => {
    inView = entry.isIntersecting;
    request();
  });
  visibility.observe(canvas);
  function onVisibility() {
    if (!document.hidden) request();
  }
  document.addEventListener('visibilitychange', onVisibility);
  for (const type of INPUT_EVENTS) addEventListener(type, onInput, { passive: true, capture: true });
  addEventListener('focus', onWindowFocus);
  addEventListener('blur', onWindowBlur);
  canvas.style.cursor = 'grab';

  canvas.addEventListener('pointermove', onMove);
  canvas.addEventListener('pointerleave', onLeave);
  canvas.addEventListener('pointerdown', onDown);
  canvas.addEventListener('pointerup', onUp);
  canvas.addEventListener('pointercancel', onCancel);
  canvas.addEventListener('touchend', onTouchEnd, { passive: false });
  canvas.addEventListener('webglcontextlost', opts.onLost);

  resize();
  const photosReady = applyPhotos(gltf.scene, opts.photos ?? {}, daylight.prepare, request);

  return {
    focus(slug, inset) {
      focused = slug && groups.has(slug) ? slug : null;
      focusInset = inset;
      if (focused && hovered) {
        hovered = null;
        canvas.style.cursor = 'grab';
        opts.onHover(null);
      }
      from = current;
      to = targetView();
      tweenStart = performance.now();
      tweenDuration = opts.reducedMotion ? 0 : TWEEN_MS;
      if (!tweenDuration) current = to;
      request();
    },
    follow(a, b, t, inset) {
      const first = following === null;
      following = { a, b, t, inset };
      to = targetView();
      if (first || holding()) current = to;
      followMoving = true;
      request();
    },
    async arrive(layout, measure) {
      await Promise.race([photosReady, new Promise((resolve) => setTimeout(resolve, PHOTO_WAIT_MS))]);
      applyView(current, 1, current);
      sun.shadow.needsUpdate = true;
      renderer.render(scene, camera);
      arrival?.stage.dispose();
      guide?.hide();
      const run = {
        stage: createArrival(gltf.scene, scene, layout),
        measure,
        start: measure(),
        launched: false,
        elapsed: 0,
      };
      arrival = run;
      request();
      return () => {
        run.start = measure();
        run.launched = true;
        request();
      };
    },
    setStop(name) {
      stop = name;
    },
    cover(next) {
      if (next === covered) return;
      covered = next;
      request();
    },
    resize,
    dispose() {
      eggs?.dispose();
      posters.dispose();
      rightWall.dispose();
      homelab.dispose();
      guide?.dispose();
      arrival?.stage.dispose();
      if (frame) cancelAnimationFrame(frame);
      clearTimeout(wake);
      for (const type of INPUT_EVENTS) removeEventListener(type, onInput, { capture: true });
      removeEventListener('focus', onWindowFocus);
      removeEventListener('blur', onWindowBlur);
      canvas.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('pointerleave', onLeave);
      canvas.removeEventListener('pointerdown', onDown);
      canvas.removeEventListener('pointerup', onUp);
      canvas.removeEventListener('pointercancel', onCancel);
      canvas.removeEventListener('touchend', onTouchEnd);
      canvas.removeEventListener('webglcontextlost', opts.onLost);
      visibility.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
      loops.dispose();
      envTarget.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}

function applyPhotos(
  root: Object3D,
  photos: Record<string, string>,
  prepare: (material: MeshStandardMaterial) => void,
  onLoaded: () => void,
): Promise<unknown> {
  const loader = new TextureLoader();
  const pending: Promise<void>[] = [];
  root.updateWorldMatrix(true, true);
  for (const [name, url] of Object.entries(photos)) {
    const plane = root.getObjectByName(`photo-${name}`);
    if (!(plane instanceof Mesh)) continue;
    planarUVs(plane);
    pending.push(
      loader.loadAsync(url).then(
        (texture) => {
          texture.colorSpace = SRGBColorSpace;
          texture.anisotropy = 4;
          const printed = new MeshStandardMaterial({ map: texture, roughness: 0.9 });
          prepare(printed);
          plane.material = printed;
          onLoaded();
        },
        (err) => console.warn(`photo ${name} failed to load`, err),
      ),
    );
  }
  return Promise.all(pending);
}

function planarUVs(plane: Mesh) {
  const position = plane.geometry.getAttribute('position');
  if (position.count < 3) return;
  const world = Array.from({ length: position.count }, (_, i) =>
    new Vector3().fromBufferAttribute(position, i).applyMatrix4(plane.matrixWorld),
  );
  const index = plane.geometry.getIndex();
  const corner = (i: number) => world[index ? index.getX(i) : i];
  const normal = new Vector3()
    .subVectors(corner(1), corner(0))
    .cross(new Vector3().subVectors(corner(2), corner(0)))
    .normalize();
  if (normal.lengthSq() < 0.5) return;
  const up = new Vector3(0, 1, 0).addScaledVector(normal, -normal.y);
  if (up.lengthSq() < 1e-8) up.set(0, 0, -1);
  up.normalize();
  const right = new Vector3().crossVectors(up, normal);
  const across = world.map((p) => p.dot(right));
  const along = world.map((p) => p.dot(up));
  const minAcross = Math.min(...across);
  const minAlong = Math.min(...along);
  const spanAcross = Math.max(1e-6, Math.max(...across) - minAcross);
  const spanAlong = Math.max(1e-6, Math.max(...along) - minAlong);
  const uv = new Float32Array(position.count * 2);
  world.forEach((_, i) => {
    uv[i * 2] = (across[i] - minAcross) / spanAcross;
    uv[i * 2 + 1] = (along[i] - minAlong) / spanAlong;
  });
  plane.geometry.setAttribute('uv', new BufferAttribute(uv, 2));
}
