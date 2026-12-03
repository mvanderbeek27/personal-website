import {
  AdditiveBlending,
  Box3,
  CanvasTexture,
  Color,
  ConeGeometry,
  DoubleSide,
  Group,
  DirectionalLight,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Object3D,
  PlaneGeometry,
  Quaternion,
  Ray,
  Scene,
  SphereGeometry,
  Sprite,
  SpriteMaterial,
  SRGBColorSpace,
  Vector3,
} from 'three';
import type { Daylight } from './daylight';
import type { Guide } from './guide';
import type { Loops } from './loops';
import { EGG_IDS, EGGS_FOUND_EVENT, FOUND_KEY, KONAMI, KONAMI_EVENT, ROUTED_EVENT, readFound, type EggId } from './egg-ids';

export interface EggContext {
  scene: Scene;
  root: Object3D;
  loops: Loops;
  guide: Guide | null;
  daylight: Daylight;
  sun: DirectionalLight;
  setExposure(exposure: number): void;
  stop(): string;
  settled(): boolean;
  openKey(): void;
  openContact(): void;
}

export interface Eggs {
  update(dt: number): void;
  hovering(ray: Ray, blockedAt: number): boolean;
  click(ray: Ray, blockedAt: number, touch: boolean): boolean;
  spun(speed: number, touch: boolean): void;
  dispose(): void;
}

interface Hotspot {
  center: Vector3;
  radius: number;
  touchRadius?: number;
  priority?: number;
  live(): boolean;
  press(): void;
}

const INK = '#1F2A2E';
const PAPER = '#F6F5F0';
const AMBER = '#E8A317';
const NOTE_YELLOW = '#F7E39A';
const LETTER = '#FBE7B8';
const FONT = "'Atkinson Hyperlegible Next', system-ui, sans-serif";
const NOTE_FONT = "'Bricolage Grotesque', 'Arial Narrow', system-ui, sans-serif";

const NOTE_SPOT = new Vector3(-1.98, 1.22, -2.56);
const NOTE_SIZE = 0.46;

const ROUTES_NEEDED = 5;
const ROUTE_WINDOW_MS = 30000;
const HOT_SECONDS = 7;

const MAIL_WAIT = { min: 5, spread: 5 };
const MAIL_FLIGHT = 0.9;
const MAIL_LANDING = new Vector3(-0.62, 0, 0.42);

const SPIN_SPEED = 6.5;
const TOUCH_SPIN_SPEED = 4.3;
const PULL_SECONDS = 2.6;
const HOLD_SECONDS = 0.7;
const SPIT_SECONDS = 1.5;

const LAPSE_SECONDS = 5;
const WINDOW_CENTER = new Vector3(2.9, 1.95, -2.65);
const WINDOW_RADIUS = 1.0;
const UFO_CHANCE = 1 / 8;
const UFO_SECONDS = 5.2;
const DISCO_SECONDS = 6.5;

const Y = new Vector3(0, 1, 0);
const Z = new Vector3(0, 0, 1);

function smooth(x: number): number {
  const t = Math.min(1, Math.max(0, x));
  return t * t * (3 - 2 * t);
}

function progress(t: number, start: number, end: number): number {
  return Math.min(1, Math.max(0, (t - start) / (end - start)));
}

function roundRect(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  g.beginPath();
  g.roundRect(x, y, w, h, r);
}

export function createEggs(ctx: EggContext): Eggs {
  const { scene, root, loops, guide, daylight, sun } = ctx;
  const found = readFound();
  const trash: { dispose(): void }[] = [];
  const added: Object3D[] = [];
  const hotspots: Hotspot[] = [];

  function keep<T extends { dispose(): void }>(thing: T): T {
    trash.push(thing);
    return thing;
  }

  function add(obj: Object3D, parent: Object3D = scene) {
    parent.attach(obj);
    added.push(obj);
  }

  function centerOf(name: string): { center: Vector3; box: Box3 } | null {
    const obj = root.getObjectByName(name) ?? scene.getObjectByName(name);
    if (!obj) return null;
    obj.updateWorldMatrix(true, true);
    const box = new Box3().setFromObject(obj);
    return { center: box.getCenter(new Vector3()), box };
  }

  function canvasTexture(width: number, height: number, draw: (g: CanvasRenderingContext2D) => void): CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const g = canvas.getContext('2d')!;
    draw(g);
    const texture = keep(new CanvasTexture(canvas));
    texture.colorSpace = SRGBColorSpace;
    texture.anisotropy = 4;
    return texture;
  }

  function bubble(lines: string[], width = 0.9): Sprite {
    const px = 512;
    const lineH = 52;
    const height = 40 + lines.length * lineH;
    const map = canvasTexture(px, height, (g) => {
      g.fillStyle = PAPER;
      roundRect(g, 4, 4, px - 8, height - 8, 28);
      g.fill();
      g.lineWidth = 6;
      g.strokeStyle = AMBER;
      g.stroke();
      g.fillStyle = INK;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      lines.forEach((line, i) => {
        g.font = `${i === 0 ? 700 : 400} ${i === 0 ? 40 : 34}px ${FONT}`;
        g.fillText(line, px / 2, 20 + lineH * (i + 0.5), px - 40);
      });
    });
    const sprite = new Sprite(keep(new SpriteMaterial({ map, transparent: true, depthTest: false, opacity: 0 })));
    sprite.scale.set(width, (width * height) / px, 1);
    sprite.renderOrder = 20;
    sprite.visible = false;
    add(sprite);
    return sprite;
  }

  function showBubble(sprite: Sprite, at: Vector3, alpha: number) {
    sprite.visible = alpha > 0.01;
    sprite.position.copy(at);
    (sprite.material as SpriteMaterial).opacity = alpha;
  }

  function fadeInOut(t: number, total: number, edge = 0.35): number {
    return Math.min(progress(t, 0, edge), 1 - progress(t, total - edge, total));
  }

  const note = (() => {
    const px = 256;
    let texture: CanvasTexture | null = null;
    const canvas = document.createElement('canvas');
    canvas.width = px;
    canvas.height = px;
    function draw() {
      const g = canvas.getContext('2d')!;
      g.clearRect(0, 0, px, px);
      g.fillStyle = NOTE_YELLOW;
      g.fillRect(8, 14, px - 16, px - 22);
      g.fillStyle = 'rgba(0,0,0,0.06)';
      g.fillRect(8, px - 40, px - 16, 32);
      g.fillStyle = 'rgba(255,255,255,0.55)';
      g.fillRect(px / 2 - 44, 0, 88, 34);
      g.fillStyle = INK;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.font = `700 44px ${NOTE_FONT}`;
      g.fillText('Easter', px / 2, 82);
      g.fillText('eggs', px / 2, 128);
      g.font = `400 26px ${FONT}`;
      g.fillStyle = '#5B6468';
      g.fillText(`${found.size} / ${EGG_IDS.length} found`, px / 2, 190);
      if (texture) texture.needsUpdate = true;
    }
    draw();
    texture = keep(new CanvasTexture(canvas));
    texture.colorSpace = SRGBColorSpace;
    texture.anisotropy = 4;
    const mesh = new Mesh(
      keep(new PlaneGeometry(NOTE_SIZE, NOTE_SIZE)),
      keep(new MeshStandardMaterial({ map: texture, transparent: true, roughness: 0.95 })),
    );
    mesh.name = 'eggs-note';
    mesh.position.copy(NOTE_SPOT);
    mesh.rotation.z = 0.07;
    mesh.receiveShadow = true;
    add(mesh, root.getObjectByName('wall-back') ?? scene);
    hotspots.push({ center: NOTE_SPOT.clone(), radius: NOTE_SIZE * 0.8, touchRadius: NOTE_SIZE * 1.3, live: () => true, press: ctx.openKey });
    return { redraw: () => void document.fonts.ready.then(draw) };
  })();
  note.redraw();

  function markFound(id: EggId) {
    if (found.has(id)) return;
    found.add(id);
    try {
      localStorage.setItem(FOUND_KEY, JSON.stringify([...found]));
    } catch {}
    note.redraw();
    dispatchEvent(new CustomEvent(EGGS_FOUND_EVENT, { detail: { id, found: [...found] } }));
  }

  const rigs = new Map<string, { obj: Object3D; quaternion: Quaternion }>();
  for (const name of ['fan0', 'fan1', 'needle', 'galaxy', 'clock-hour', 'clock-minute']) {
    const obj = root.getObjectByName(`anim-${name}`);
    if (obj) rigs.set(name, { obj, quaternion: obj.quaternion.clone() });
  }
  const turn = new Quaternion();

  function twist(name: string, axis: Vector3, angle: number) {
    rigs.get(name)?.obj.quaternion.multiply(turn.setFromAxisAngle(axis, angle));
  }

  const router = (() => {
    const spot = centerOf('proj-llm-router');
    if (!spot) return null;
    const top = new Vector3(spot.center.x, spot.box.max.y, spot.center.z);
    const puffGeometry = keep(new SphereGeometry(0.09, 10, 8));
    const puffs = Array.from({ length: 7 }, () => {
      const puff = new Mesh(
        puffGeometry,
        keep(new MeshStandardMaterial({ color: '#C9CDCB', roughness: 1, transparent: true, opacity: 0, depthWrite: false })),
      );
      puff.visible = false;
      add(puff);
      return puff;
    });
    const tag = bubble(['Overheating!', 'Easy prompts belong on the 0.5B', 'model: 413 J cooler each.'], 0.9);
    const routes: number[] = [];
    let hot = -1;
    let spinExtra = 0;

    function onRouted() {
      const now = performance.now();
      routes.push(now);
      while (routes.length && now - routes[0] > ROUTE_WINDOW_MS) routes.shift();
      if (routes.length >= ROUTES_NEEDED && hot < 0) {
        routes.length = 0;
        hot = 0;
        markFound('router');
        guide?.perform('fan', HOT_SECONDS - 1.5);
      }
    }
    addEventListener(ROUTED_EVENT, onRouted);

    return {
      update(dt: number) {
        if (hot < 0) return;
        hot += dt;
        const heat = fadeInOut(hot, HOT_SECONDS, 1.2);
        spinExtra += dt * 45 * heat;
        twist('fan0', Y, spinExtra);
        twist('fan1', Y, -spinExtra);
        const needle = rigs.get('needle');
        if (needle) {
          needle.obj.quaternion.slerp(
            turn.copy(needle.quaternion).multiply(new Quaternion().setFromAxisAngle(Z, -1.15 + 0.1 * Math.sin(hot * 38))),
            heat,
          );
        }
        puffs.forEach((puff, i) => {
          const p = (hot * 0.55 + i / puffs.length) % 1;
          puff.visible = heat > 0.01;
          puff.position.set(top.x + 0.35 * Math.sin(i * 2.4 + hot), top.y + p * 1.1, top.z + 0.25 * Math.cos(i * 1.7 + hot));
          puff.scale.setScalar(0.6 + p * 2.2);
          (puff.material as MeshStandardMaterial).opacity = 0.55 * heat * Math.sin(Math.PI * p);
        });
        showBubble(tag, top.clone().add(new Vector3(0, 0.75, 0)), fadeInOut(hot, HOT_SECONDS));
        if (hot >= HOT_SECONDS) {
          hot = -1;
          spinExtra = 0;
          for (const puff of puffs) puff.visible = false;
          tag.visible = false;
        }
      },
      dispose() {
        removeEventListener(ROUTED_EVENT, onRouted);
      },
    };
  })();

  const mail = (() => {
    const spot = centerOf('proj-job-digest');
    if (!spot) return null;
    const from = new Vector3(spot.center.x, spot.box.max.y - 0.15, spot.center.z);
    const land = spot.center.clone().add(MAIL_LANDING);
    land.y = spot.box.min.y + 0.012;
    const map = canvasTexture(320, 224, (g) => {
      g.fillStyle = LETTER;
      g.fillRect(0, 0, 320, 224);
      g.strokeStyle = '#C9C6BC';
      g.lineWidth = 6;
      g.beginPath();
      g.moveTo(6, 6);
      g.lineTo(160, 120);
      g.lineTo(314, 6);
      g.stroke();
      g.fillStyle = AMBER;
      g.fillRect(250, 150, 50, 56);
      g.fillStyle = INK;
      g.font = `700 30px ${FONT}`;
      g.fillText('To: you', 24, 190);
    });
    const letter = new Group();
    const face = new Mesh(keep(new PlaneGeometry(0.5, 0.35)), keep(new MeshStandardMaterial({ map, roughness: 0.85, side: DoubleSide })));
    face.rotation.x = -Math.PI / 2;
    face.castShadow = true;
    letter.add(face);
    letter.visible = false;
    add(letter);
    const sign = bubble(["You've got mail"], 0.85);
    const reply = bubble(['1 new match: you!', 'Taking you to Contact…'], 1.1);
    let wait = MAIL_WAIT.min + Math.random() * MAIL_WAIT.spread;
    let t = -1;
    let opened = -1;

    hotspots.push({
      center: land,
      radius: 0.3,
      live: () => t > MAIL_FLIGHT && opened < 0,
      press() {
        opened = 0;
        markFound('mail');
        guide?.perform('cheer', 1.6);
      },
    });

    return {
      update(dt: number) {
        if (t < 0) {
          if (ctx.stop() === 'work') wait -= dt;
          if (wait <= 0) t = 0;
          return;
        }
        t += dt;
        letter.visible = true;
        if (t < MAIL_FLIGHT) {
          const u = t / MAIL_FLIGHT;
          letter.position.lerpVectors(from, land, u);
          letter.position.y += Math.sin(Math.PI * u) * 0.6;
          letter.rotation.set(0, u * Math.PI * 2.5, (1 - u) * 0.6);
          return;
        }
        const hop = Math.max(0, Math.sin((t - MAIL_FLIGHT) * 2.4)) ** 8 * 0.08;
        letter.position.copy(land);
        letter.position.y += hop;
        letter.rotation.set(0, 0.25 + hop * 2, 0);
        const label = land.clone().add(new Vector3(0, 0.38, 0));
        if (opened < 0) {
          showBubble(sign, label, progress(t, MAIL_FLIGHT, MAIL_FLIGHT + 0.4));
          return;
        }
        opened += dt;
        sign.visible = false;
        showBubble(reply, label, fadeInOut(opened, 1.8, 0.2));
        letter.scale.setScalar(1 - progress(opened, 1.2, 1.8));
        if (opened >= 1.8) {
          letter.visible = false;
          reply.visible = false;
          t = -1;
          wait = Infinity;
          ctx.openContact();
        }
      },
    };
  })();

  const plane = scene.getObjectByName('anim-plane');
  const planeScale = plane?.scale.x ?? 1;

  const blackHole = (() => {
    const galaxy = rigs.get('galaxy')?.obj;
    if (!plane || !galaxy) return null;
    const core = new Vector3();
    const start = new Vector3();
    let t = -1;
    let spinExtra = 0;
    const total = PULL_SECONDS + HOLD_SECONDS + SPIT_SECONDS;

    return {
      trigger() {
        if (t >= 0) return;
        t = 0;
        start.copy(plane.position);
        markFound('blackhole');
      },
      update(dt: number) {
        if (t < 0) return;
        t += dt;
        galaxy.getWorldPosition(core);
        const storm = fadeInOut(t, total, 0.6);
        spinExtra += dt * 14 * storm;
        twist('galaxy', Y, spinExtra);
        const baseScale = planeScale;
        if (t < PULL_SECONDS) {
          const u = t / PULL_SECONDS;
          const reach = (1 - u) ** 1.6;
          const offset = start.clone().sub(core);
          const angle = Math.atan2(offset.z, offset.x) + u * u * Math.PI * 5;
          const r = Math.hypot(offset.x, offset.z) * reach;
          plane.position.set(core.x + r * Math.cos(angle), core.y + offset.y * reach, core.z + r * Math.sin(angle));
          plane.rotation.set(0.35, -angle, 0.5 * u, 'YXZ');
          plane.scale.setScalar(baseScale * Math.max(0.02, reach ** 0.6));
        } else if (t < PULL_SECONDS + HOLD_SECONDS) {
          plane.visible = false;
        } else if (t < total) {
          plane.visible = true;
          const u = smooth((t - PULL_SECONDS - HOLD_SECONDS) / SPIT_SECONDS);
          plane.position.lerpVectors(core, plane.position, u);
          plane.scale.setScalar(baseScale * Math.max(0.02, u));
        } else {
          plane.visible = true;
          plane.scale.setScalar(planeScale);
          t = -1;
          spinExtra = 0;
        }
      },
      reset() {
        plane.visible = true;
        plane.scale.setScalar(planeScale);
      },
    };
  })();

  const timeLapse = (() => {
    const hand = rigs.get('clock-hour')?.obj;
    if (!hand) return null;
    const center = hand.getWorldPosition(new Vector3());
    let t = -1;
    const lapse = {
      running: () => t >= 0,
      stop() {
        if (t < 0) return;
        t = -1;
        ctx.setExposure(daylight.set(1));
      },
      update(dt: number) {
        if (t < 0) return;
        t += dt;
        const u = smooth(t / LAPSE_SECONDS);
        twist('clock-minute', Z, -u * 24 * Math.PI * 2);
        twist('clock-hour', Z, -u * 2 * Math.PI * 2);
        if (t >= LAPSE_SECONDS) {
          t = -1;
          ctx.setExposure(daylight.set(1));
          return;
        }
        ctx.setExposure(daylight.lapse(u));
      },
    };
    const trigger = {
      live: () => t < 0 && !disco.running() && ctx.settled(),
      press() {
        t = 0;
        markFound('clock');
      },
    };
    hotspots.push({ center, radius: 0.6, ...trigger }, { center: WINDOW_CENTER, radius: WINDOW_RADIUS, ...trigger });
    return lapse;
  })();

  const ufo = (() => {
    let built: { group: Group; body: Group; beam: Mesh; lights: Mesh[] } | null = null;
    let t = -1;
    let target: Object3D | null = null;
    let lastVisitor: Object3D | null = null;
    let pending = -1;
    const at = new Vector3();
    const home = new Vector3();
    const ground = new Vector3();

    function build() {
      const group = new Group();
      const hull = keep(new MeshStandardMaterial({ color: '#AEB7B5', roughness: 0.35, metalness: 0.6 }));
      const saucer = new Mesh(keep(new SphereGeometry(0.5, 28, 12)), hull);
      saucer.scale.set(1, 0.26, 1);
      saucer.castShadow = true;
      const dome = new Mesh(
        keep(new SphereGeometry(0.22, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2)),
        keep(new MeshStandardMaterial({ color: '#7FD3C8', roughness: 0.1, transparent: true, opacity: 0.75 })),
      );
      dome.position.y = 0.08;
      const lightGeometry = keep(new SphereGeometry(0.045, 8, 6));
      const lights = Array.from({ length: 8 }, (_, i) => {
        const a = (i / 8) * Math.PI * 2;
        const light = new Mesh(lightGeometry, keep(new MeshStandardMaterial({ color: AMBER, emissive: new Color(AMBER), emissiveIntensity: 1.5 })));
        light.position.set(0.42 * Math.cos(a), -0.02, 0.42 * Math.sin(a));
        return light;
      });
      const beamGeometry = keep(new ConeGeometry(0.42, 1, 24, 1, true));
      beamGeometry.translate(0, -0.5, 0);
      const beam = new Mesh(
        beamGeometry,
        keep(new MeshBasicMaterial({ color: '#C8FFD9', transparent: true, opacity: 0, depthWrite: false, blending: AdditiveBlending, side: DoubleSide })),
      );
      const body = new Group();
      body.add(saucer, dome, ...lights);
      group.add(body, beam);
      group.scale.setScalar(0.55);
      group.visible = false;
      add(group);
      return { group, body, beam, lights };
    }

    function summon(visitor: Object3D) {
      if (t >= 0) return;
      built ??= build();
      target = visitor;
      t = 0;
      markFound('ufo');
    }

    hotspots.push({
      center: at,
      radius: 0.5,
      touchRadius: 0.85,
      priority: 1,
      live: () => {
        const visitor = loops.visitor();
        if (!visitor || t >= 0) return false;
        visitor.getWorldPosition(at);
        at.y += 0.3;
        return true;
      },
      press() {
        const visitor = loops.visitor();
        if (visitor) summon(visitor);
      },
    });

    return {
      update(dt: number) {
        const visitor = loops.visitor();
        if (visitor && visitor !== lastVisitor) pending = Math.random() < UFO_CHANCE ? 1.5 + Math.random() * 1.5 : -1;
        lastVisitor = visitor;
        if (pending >= 0 && visitor) {
          pending -= dt;
          if (pending < 0) summon(visitor);
        }
        if (t < 0 || !built) return;
        t += dt;
        const { group, body, beam, lights } = built;
        const still = target && target === loops.visitor() && target.visible;
        if (still) target!.getWorldPosition(ground);
        const descend = smooth(progress(t, 0, 1.2));
        const leave = smooth(progress(t, 3.9, UFO_SECONDS));
        const beamOn = progress(t, 1.2, 1.5) * (1 - progress(t, 3.3, 3.6)) * (t > 3 && t < 3.6 ? (Math.sin(t * 60) > 0 ? 1 : 0.2) : 1);
        home.copy(ground);
        home.y += 2.6 - 1.5 * descend + 2.5 * leave;
        home.x += 3.5 * leave;
        group.visible = true;
        group.position.copy(home);
        body.rotation.set(0.12 * Math.sin(t * 3), t * 2.5, 0.12 * Math.cos(t * 3) + (t > 3.6 && t < 3.9 ? 0.25 * Math.sin(t * 40) : 0));
        lights.forEach((light, i) => {
          (light.material as MeshStandardMaterial).emissiveIntensity = 0.6 + 1.6 * (Math.sin(t * 10 + i) > 0 ? 1 : 0);
        });
        const height = Math.max(0.01, home.y - ground.y);
        beam.scale.set(1, height / group.scale.y, 1);
        beam.visible = beamOn > 0.01;
        (beam.material as MeshBasicMaterial).opacity = 0.35 * beamOn;
        if (still) {
          const lift = 0.4 * smooth(progress(t, 1.6, 3.0)) * (1 - progress(t, 3.6, 3.85));
          target!.position.y += lift;
          target!.rotateZ(lift * 0.6 * Math.sin(t * 7));
        }
        if (t >= UFO_SECONDS) {
          t = -1;
          group.visible = false;
          target = null;
        }
      },
    };
  })();

  const disco = (() => {
    const bulb = (() => {
      let material: MeshStandardMaterial | null = null;
      root.traverse((obj) => {
        if (obj instanceof Mesh && obj.material instanceof MeshStandardMaterial && obj.material.name === 'bulb') material = obj.material;
      });
      return material as MeshStandardMaterial | null;
    })();
    const saved = { ambient: new Color(), sun: new Color(), emissive: new Color(), emit: 0 };
    const hueColor = new Color();
    let t = -1;
    let typed: string[] = [];

    function start() {
      if (t >= 0 || timeLapse?.running() || !ctx.settled()) return;
      t = 0;
      saved.ambient.copy(daylight.ambient);
      saved.sun.copy(sun.color);
      if (bulb) {
        saved.emissive.copy(bulb.emissive);
        saved.emit = bulb.emissiveIntensity;
      }
      markFound('konami');
      guide?.perform('dance', DISCO_SECONDS - 0.5);
    }

    function restore() {
      daylight.ambient.copy(saved.ambient);
      sun.color.copy(saved.sun);
      sun.shadow.needsUpdate = true;
      if (bulb) {
        bulb.emissive.copy(saved.emissive);
        bulb.emissiveIntensity = saved.emit;
      }
    }

    function onKey(event: KeyboardEvent) {
      if (event.repeat) return;
      const el = event.target as HTMLElement | null;
      if (el?.closest('input, textarea, select, [contenteditable]')) return;
      typed = [...typed, event.key.toLowerCase()].slice(-KONAMI.length);
      if (typed.length === KONAMI.length && typed.every((key, i) => key === KONAMI[i])) {
        typed = [];
        start();
      }
    }
    addEventListener('keydown', onKey);
    addEventListener(KONAMI_EVENT, start);

    return {
      running: () => t >= 0,
      stop() {
        if (t < 0) return;
        t = -1;
        restore();
      },
      update(dt: number) {
        if (t < 0) return;
        t += dt;
        const strength = fadeInOut(t, DISCO_SECONDS, 0.4);
        const hue = (t * 0.9) % 1;
        const pulse = 1 + 0.5 * strength * Math.max(0, Math.sin(t * 16));
        hueColor.setHSL(hue, 0.9, 0.6);
        daylight.ambient.copy(saved.ambient).multiply(new Color(1, 1, 1).lerp(hueColor.clone().multiplyScalar(1.6), strength)).multiplyScalar(pulse);
        hueColor.setHSL((hue + 0.5) % 1, 0.9, 0.6);
        sun.color.copy(saved.sun).lerp(hueColor, strength);
        if (bulb) {
          bulb.emissive.copy(saved.emissive).lerp(hueColor.setHSL((hue + 0.25) % 1, 1, 0.55), strength);
          bulb.emissiveIntensity = saved.emit + 2.5 * strength;
        }
        if (t >= DISCO_SECONDS) {
          t = -1;
          restore();
        }
      },
      dispose() {
        removeEventListener('keydown', onKey);
        removeEventListener(KONAMI_EVENT, start);
      },
    };
  })();

  const toCenter = new Vector3();

  function hotspotAt(ray: Ray, blockedAt: number, touch = false): Hotspot | null {
    let best: Hotspot | null = null;
    let bestDistance = Infinity;
    for (const spot of hotspots) {
      if (!spot.live()) continue;
      const radius = touch ? (spot.touchRadius ?? spot.radius) : spot.radius;
      if (ray.distanceSqToPoint(spot.center) > radius * radius) continue;
      const distance = toCenter.subVectors(spot.center, ray.origin).dot(ray.direction);
      if (distance <= 0 || distance >= blockedAt + spot.radius * 0.5) continue;
      const rank = (spot.priority ?? 0) - (best?.priority ?? 0);
      if (!best || rank > 0 || (rank === 0 && distance < bestDistance)) {
        best = spot;
        bestDistance = distance;
      }
    }
    return best;
  }

  return {
    update(dt) {
      router?.update(dt);
      mail?.update(dt);
      blackHole?.update(dt);
      timeLapse?.update(dt);
      ufo.update(dt);
      disco.update(dt);
    },
    hovering(ray, blockedAt) {
      return hotspotAt(ray, blockedAt) !== null;
    },
    click(ray, blockedAt, touch) {
      const spot = hotspotAt(ray, blockedAt, touch);
      spot?.press();
      return spot !== null;
    },
    spun(speed, touch) {
      if (Math.abs(speed) >= (touch ? TOUCH_SPIN_SPEED : SPIN_SPEED)) blackHole?.trigger();
    },
    dispose() {
      router?.dispose();
      disco.stop();
      disco.dispose();
      timeLapse?.stop();
      blackHole?.reset();
      for (const obj of added) obj.removeFromParent();
      for (const thing of trash) thing.dispose();
    },
  };
}
