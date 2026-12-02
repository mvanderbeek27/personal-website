import {
  Box3,
  Color,
  DirectionalLight,
  HemisphereLight,
  Mesh,
  NeutralToneMapping,
  Object3D,
  PCFShadowMap,
  PerspectiveCamera,
  PMREMGenerator,
  Raycaster,
  Scene,
  Sphere,
  SRGBColorSpace,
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
  reducedMotion: boolean;
  onHover: (slug: string | null) => void;
  onPick: (slug: string | null) => void;
  onFrame: (positions: Map<string, { x: number; y: number; visible: boolean }>) => void;
  onLost: () => void;
}

export interface Workbench {
  focus(slug: string | null, inset: { right: number; bottom: number }): void;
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
const DRAG_START_PX = 6;
const YAW_PER_PX = 0.005;
const PITCH_PER_PX = 0.004;
const PITCH_LIMIT = 0.35;
const LOOP_FRAME_MS = 30;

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
  const rest = new Map<string, number>();
  const pickables: Object3D[] = [];
  gltf.scene.traverse((obj) => {
    if (obj instanceof Mesh) {
      obj.castShadow = true;
      obj.receiveShadow = true;
    }
    if (obj.name.startsWith('proj-')) {
      const slug = obj.name.slice(5);
      if (opts.slugs.includes(slug)) {
        groups.set(slug, obj);
        rest.set(slug, obj.position.y);
        pickables.push(obj);
      }
    }
  });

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
    labelAnchors.set(slug, new Vector3(center.x, box.max.y + 0.18, center.z));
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
      tmp.copy(anchor);
      tmp.y += lifts.get(slug)!;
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
    const busy = tweenDuration > 0 || dragging || yawVelocity !== 0 || liftsMoving;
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
    } else {
      current = to;
    }

    const dt = Math.min((now - lastTick) / 1000, 0.05);
    lastTick = now;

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
    for (const [slug, obj] of groups) {
      const goal = slug === hovered && !focused ? LIFT : 0;
      const value = lifts.get(slug)!;
      const next = opts.reducedMotion ? goal : value + (goal - value) * Math.min(1, dt * 14);
      const settled = Math.abs(next - goal) < 0.0005 ? goal : next;
      lifts.set(slug, settled);
      obj.position.y = rest.get(slug)! + settled;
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
    to = focused ? focusView(focused, currentInset) : overviewView();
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
    let obj: Object3D | null = hit?.object ?? null;
    while (obj && !obj.name.startsWith('proj-')) obj = obj.parent;
    return obj ? obj.name.slice(5) : null;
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
