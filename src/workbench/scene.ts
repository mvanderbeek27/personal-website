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
import { createLoops, restPose } from './loops';

export interface WorkbenchOptions {
  canvas: HTMLCanvasElement;
  modelUrl: string;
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
  bottom: number;
}

export interface Workbench {
  focus(slug: string | null, inset: { right: number; bottom: number }): void;
  follow(a: ViewSpec, b: ViewSpec, t: number, inset: TourInset): void;
  resize(): void;
  dispose(): void;
}

interface View {
  dir: Vector3;
  target: Vector3;
  distance: number;
  offsetX: number;
  offsetY: number;
}

const VIEW_DIR = new Vector3(0.62, 0.78, 1.0).normalize();
const PORTRAIT_DIR = new Vector3(1.0, 1.35, 0.42).normalize();
const FOV = 30;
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
const FOLLOW_RATE = 7;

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
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'low-power' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.toneMapping = NeutralToneMapping;
  renderer.toneMappingExposure = 0.95;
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
  sun.position.set(-4.5, 9, -3.5);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left = -9;
  sun.shadow.camera.right = 9;
  sun.shadow.camera.top = 9;
  sun.shadow.camera.bottom = -9;
  sun.shadow.camera.near = 1;
  sun.shadow.camera.far = 30;
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.02;
  sun.shadow.radius = 4;
  scene.add(sun);

  const draco = new DRACOLoader();
  const loader = new GLTFLoader().setDRACOLoader(draco);
  let gltf;
  try {
    gltf = await loader.loadAsync(opts.modelUrl);
  } catch (err) {
    envTarget.dispose();
    renderer.dispose();
    renderer.forceContextLoss();
    throw err;
  } finally {
    draco.dispose();
  }
  scene.add(gltf.scene);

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
  await renderer.compileAsync(scene, camera);

  const surroundings = ['room', 'bench']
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
    const anchorY = slug.startsWith('item-photo-') ? box.min.y + 0.22 : box.max.y + 0.18;
    labelAnchors.set(slug, new Vector3(center.x, anchorY, center.z));
  }

  let width = 1;
  let height = 1;
  let focused: string | null = null;
  let hovered: string | null = null;
  let parallax = new Vector2();
  let yaw = 0;
  let pitch = 0;
  let yawVelocity = 0;
  let dragging = false;
  let inView = true;
  let loopTime = 0;
  let lastRender = 0;
  let liftsMoving = false;
  const highlighted = new Set<string>();
  let currentInset = { right: 0, bottom: 0 };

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

  function focusView(slug: string, inset: { right: number; bottom: number }): View {
    const sphere = groupSpheres.get(slug)!;
    const visibleW = Math.max(1, width - inset.right);
    const visibleH = Math.max(1, height - inset.bottom);
    return {
      dir: VIEW_DIR.clone(),
      target: sphere.center.clone(),
      distance: fitDistance(sphere, visibleW / visibleH, 1.3) / Math.max(0.4, visibleH / height),
      offsetX: inset.right / 2,
      offsetY: inset.bottom / 2,
    };
  }

  function boundsOf(names: string[]): Sphere | null {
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
    const visibleH = Math.max(1, height - inset.bottom);
    return {
      dir,
      target: sphere.center.clone(),
      distance: fitDistance(sphere, visibleW / visibleH, padding) / Math.max(0.4, visibleH / height),
      offsetX: -inset.left / 2,
      offsetY: inset.bottom / 2,
    };
  }

  function resolve(spec: ViewSpec, inset: TourInset): View {
    if (spec.kind === 'overview') return overviewView();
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

  let following: { a: ViewSpec; b: ViewSpec; t: number; inset: TourInset } | null = null;
  let followMoving = false;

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

  function applyView(v: View) {
    const dir = v.dir.clone().applyAxisAngle(UP, yaw);
    dir.y += pitch;
    dir.y = Math.max(0.15, dir.y);
    dir.normalize();
    if (!focused && !dragging) {
      dir.x += parallax.x * 0.05;
      dir.y += parallax.y * 0.03;
      dir.normalize();
    }
    camera.position.copy(v.target).addScaledVector(dir, v.distance);
    camera.lookAt(v.target);
    camera.aspect = width / height;
    if (v.offsetX || v.offsetY) {
      camera.setViewOffset(width, height, v.offsetX, v.offsetY, width, height);
    } else {
      camera.clearViewOffset();
    }
    camera.updateProjectionMatrix();
    for (const wall of walls) wall.obj.visible = camera.position.dot(wall.normal) < wall.plane;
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

  function looping(): boolean {
    return !opts.reducedMotion && inView && !document.hidden;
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
  let lastTick = performance.now();

  function tick() {
    frame = 0;
    const now = performance.now();
    const busy = tweenDuration > 0 || dragging || yawVelocity !== 0 || liftsMoving || followMoving;
    if (!busy && now - lastRender < LOOP_FRAME_MS) {
      request();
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

    const dt = Math.min((now - lastTick) / 1000, 0.05);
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

    applyView(current);
    renderer.render(scene, camera);
    lastRender = now;
    if (cameraMoved() || lifting) emitPositions();
    if (animating) request();
  }

  function request() {
    if (!frame) frame = requestAnimationFrame(tick);
  }

  function resize() {
    const rect = canvas.getBoundingClientRect();
    width = Math.max(1, rect.width);
    height = Math.max(1, rect.height);
    renderer.setSize(width, height, false);
    lastMatrix.fill(0);
    to = followTarget() ?? (focused ? focusView(focused, currentInset) : overviewView());
    current = to;
    tweenDuration = 0;
    request();
  }

  const raycaster = new Raycaster();
  const pointer = new Vector2();

  function slugAt(event: PointerEvent): string | null {
    const rect = canvas.getBoundingClientRect();
    pointer.set(((event.clientX - rect.left) / rect.width) * 2 - 1, -((event.clientY - rect.top) / rect.height) * 2 + 1);
    raycaster.setFromCamera(pointer, camera);
    const hit = raycaster.intersectObjects(pickables, true)[0];
    for (let obj: Object3D | null = hit?.object ?? null; obj; obj = obj.parent) {
      const key = pickKey(obj.name);
      if (key) return key;
    }
    return null;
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
    const slug = focused ? null : slugAt(event);
    if (slug !== hovered) {
      hovered = slug;
      canvas.style.cursor = slug ? 'pointer' : 'grab';
      opts.onHover(slug);
    }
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
    canvas.style.cursor = 'grab';
    request();
    return true;
  }
  function onCancel(event: PointerEvent) {
    endDrag(event);
  }
  function onUp(event: PointerEvent) {
    const isClick = downAt !== null && !dragging && event.button === 0 && event.isPrimary;
    endDrag(event);
    if (isClick) opts.onPick(focused ? null : slugAt(event));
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
  canvas.style.cursor = 'grab';

  canvas.addEventListener('pointermove', onMove);
  canvas.addEventListener('pointerleave', onLeave);
  canvas.addEventListener('pointerdown', onDown);
  canvas.addEventListener('pointerup', onUp);
  canvas.addEventListener('pointercancel', onCancel);
  canvas.addEventListener('webglcontextlost', opts.onLost);

  resize();
  applyPhotos(gltf.scene, opts.photos ?? {}, request);

  return {
    focus(slug, inset) {
      focused = slug && groups.has(slug) ? slug : null;
      currentInset = inset;
      if (focused) {
        hovered = null;
        canvas.style.cursor = 'grab';
        parallax.set(0, 0);
      }
      from = current;
      to = focused ? focusView(focused, inset) : overviewView();
      tweenStart = performance.now();
      tweenDuration = opts.reducedMotion ? 0 : TWEEN_MS;
      if (!tweenDuration) current = to;
      request();
    },
    follow(a, b, t, inset) {
      const first = following === null;
      following = { a, b, t, inset };
      to = followTarget()!;
      if (first) current = to;
      followMoving = true;
      request();
    },
    resize,
    dispose() {
      if (frame) cancelAnimationFrame(frame);
      canvas.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('pointerleave', onLeave);
      canvas.removeEventListener('pointerdown', onDown);
      canvas.removeEventListener('pointerup', onUp);
      canvas.removeEventListener('pointercancel', onCancel);
      canvas.removeEventListener('webglcontextlost', opts.onLost);
      visibility.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
      loops.dispose();
      envTarget.dispose();
      renderer.dispose();
    },
  };
}

function applyPhotos(root: Object3D, photos: Record<string, string>, onLoaded: () => void) {
  const loader = new TextureLoader();
  root.updateWorldMatrix(true, true);
  for (const [name, url] of Object.entries(photos)) {
    const plane = root.getObjectByName(`photo-${name}`);
    if (!(plane instanceof Mesh)) continue;
    planarUVs(plane);
    loader.load(url, (texture) => {
      texture.colorSpace = SRGBColorSpace;
      texture.anisotropy = 4;
      plane.material = new MeshStandardMaterial({ map: texture, roughness: 0.9 });
      onLoaded();
    }, undefined, (err) => console.warn(`photo ${name} failed to load`, err));
  }
}

function planarUVs(plane: Mesh) {
  const position = plane.geometry.getAttribute('position');
  const world = Array.from({ length: position.count }, (_, i) =>
    new Vector3().fromBufferAttribute(position, i).applyMatrix4(plane.matrixWorld),
  );
  const box = new Box3().setFromPoints(world);
  const spanZ = Math.max(1e-6, box.max.z - box.min.z);
  const spanY = Math.max(1e-6, box.max.y - box.min.y);
  const uv = new Float32Array(position.count * 2);
  world.forEach((p, i) => {
    uv[i * 2] = (box.max.z - p.z) / spanZ;
    uv[i * 2 + 1] = (p.y - box.min.y) / spanY;
  });
  plane.geometry.setAttribute('uv', new BufferAttribute(uv, 2));
}
