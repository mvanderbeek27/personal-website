import {
  Color,
  DirectionalLight,
  HemisphereLight,
  Mesh,
  MeshStandardMaterial,
  Object3D,
  Scene,
  SpotLight,
  Vector3,
} from 'three';
import baked from './times.json';

export type TimeOfDay = 'morning' | 'afternoon' | 'dusk' | 'night';

interface Glow {
  color: string;
  emit: number;
}

interface BakedTime {
  sun: { dir: number[]; color: string; intensity: number };
  ambient: { color: string; strength: number };
  sky: Glow;
  cloud: Glow;
  sunDisc: Glow;
  lamp: { glow: number; intensity: number };
}

interface LiveTime {
  exposure: number;
  hemiSky: string;
  hemiGround: string;
  hemi: number;
  environment: number;
}

const TIMES = baked.times as Record<TimeOfDay, BakedTime>;
const DAY: TimeOfDay = 'afternoon';
const SUN_DISTANCE = 12;
const LIGHT_ATTRIBUTE = '_light';

const LIVE: Record<TimeOfDay, LiveTime> = {
  morning: { exposure: 1, hemiSky: '#E6EEF6', hemiGround: '#8E9F9D', hemi: 0.7, environment: 0.35 },
  afternoon: { exposure: 1, hemiSky: '#F4F6F3', hemiGround: '#8E9F9D', hemi: 0.7, environment: 0.35 },
  dusk: { exposure: 1, hemiSky: '#F2D9C0', hemiGround: '#8A8F8C', hemi: 0.5, environment: 0.28 },
  night: { exposure: 1.1, hemiSky: '#56657F', hemiGround: '#3A4048', hemi: 0.35, environment: 0.12 },
};

const HOURS: [number, TimeOfDay][] = [
  [5, 'night'],
  [10, 'morning'],
  [17, 'afternoon'],
  [20, 'dusk'],
  [24, 'night'],
];

export function timeOfDay(search: string, now: Date): TimeOfDay {
  const forced = Number.parseFloat(new URLSearchParams(search).get('hour') ?? '');
  const hour = Number.isFinite(forced) ? ((forced % 24) + 24) % 24 : now.getHours() + now.getMinutes() / 60;
  return HOURS.find(([end]) => hour < end)![1];
}

const BAKE_VERTEX = /* glsl */ `
attribute vec3 bake;
varying vec3 vBake;
`;

const BAKE_FRAGMENT = /* glsl */ `
uniform vec3 bakeTint;
varying vec3 vBake;
`;

export interface Daylight {
  readonly time: TimeOfDay;
  prepare(material: MeshStandardMaterial): void;
  readonly ambient: Color;
  set(mix: number): number;
  lapse(phase: number): number;
}

const CYCLE: TimeOfDay[] = ['morning', 'afternoon', 'dusk', 'night'];

interface Tinted {
  material: MeshStandardMaterial;
  glow: (t: BakedTime) => Glow;
}

function ambientOf(time: BakedTime): Color {
  return new Color(time.ambient.color).multiplyScalar(time.ambient.strength * baked.scale);
}

export function createDaylight(
  root: Object3D,
  scene: Scene,
  sun: DirectionalLight,
  hemi: HemisphereLight,
  time: TimeOfDay,
): Daylight {
  const day = TIMES[DAY];
  const goal = TIMES[time];
  const uniforms = { bakeTint: { value: ambientOf(day) } };
  const patched = new Set<MeshStandardMaterial>();

  function prepare(material: MeshStandardMaterial) {
    if (patched.has(material)) return;
    patched.add(material);
    material.vertexColors = false;
    material.onBeforeCompile = (shader) => {
      shader.uniforms.bakeTint = uniforms.bakeTint;
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', `#include <common>\n${BAKE_VERTEX}`)
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvBake = bake;');
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', `#include <common>\n${BAKE_FRAGMENT}`)
        .replace(
          '#include <lights_fragment_maps>',
          '#include <lights_fragment_maps>\nirradiance = vec3(0.0);\niblIrradiance = PI * bakeTint * vBake;',
        );
    };
    material.customProgramCacheKey = () => 'baked-light';
    material.needsUpdate = true;
  }

  const tinted = new Map<string, Tinted>();
  const glows: Partial<Record<string, (t: BakedTime) => Glow>> = {
    sky: (t) => t.sky,
    cloud: (t) => t.cloud,
    sun_disc: (t) => t.sunDisc,
    bulb: (t) => ({ color: t.lamp.glow > 0 ? baked.lamp.color : '#F3EBDD', emit: t.lamp.glow }),
  };
  root.traverse((obj) => {
    if (!(obj instanceof Mesh) || !(obj.material instanceof MeshStandardMaterial)) return;
    const material = obj.material;
    const light = obj.geometry.getAttribute(LIGHT_ATTRIBUTE);
    if (light) {
      obj.geometry.setAttribute('bake', light);
      obj.geometry.deleteAttribute(LIGHT_ATTRIBUTE);
    }
    if (obj.geometry.getAttribute('bake')) prepare(material);
    const glow: ((t: BakedTime) => Glow) | undefined = glows[material.name];
    if (glow && !tinted.has(material.name)) {
      tinted.set(material.name, { material, glow });
    }
  });

  const lamp = goal.lamp.intensity > 0 ? new SpotLight(baked.lamp.color, 0, 0, 1, 0.7, 2) : null;
  if (lamp) {
    lamp.position.set(...(baked.lamp.position as [number, number, number]));
    lamp.target.position.set(...(baked.lamp.target as [number, number, number]));
    lamp.castShadow = true;
    lamp.shadow.mapSize.setScalar(512);
    lamp.shadow.camera.near = 0.05;
    lamp.shadow.camera.far = 6;
    lamp.shadow.bias = -0.0005;
    lamp.shadow.radius = 3;
    lamp.shadow.autoUpdate = false;
    root.add(lamp, lamp.target);
  }

  const a = new Color();
  const b = new Color();

  function blend(target: Color, from: string, to: string, t: number) {
    target.copy(a.set(from)).lerp(b.set(to), t);
  }

  function lerp(from: number, to: number, t: number) {
    return from + (to - from) * t;
  }

  const AMBIENTS = Object.fromEntries(CYCLE.map((name) => [name, ambientOf(TIMES[name])])) as Record<TimeOfDay, Color>;
  const SUN_DIRS = Object.fromEntries(
    CYCLE.map((name) => [name, new Vector3(...TIMES[name].sun.dir).normalize()]),
  ) as Record<TimeOfDay, Vector3>;

  function between(x: TimeOfDay, y: TimeOfDay, mix: number): number {
    const t = Math.min(1, Math.max(0, mix));
    const p = TIMES[x];
    const q = TIMES[y];
    uniforms.bakeTint.value.copy(AMBIENTS[x]).lerp(AMBIENTS[y], t);
    sun.position.copy(SUN_DIRS[x]).lerp(SUN_DIRS[y], t).normalize().multiplyScalar(SUN_DISTANCE);
    blend(sun.color, p.sun.color, q.sun.color, t);
    sun.intensity = lerp(p.sun.intensity, q.sun.intensity, t);
    blend(hemi.color, LIVE[x].hemiSky, LIVE[y].hemiSky, t);
    blend(hemi.groundColor, LIVE[x].hemiGround, LIVE[y].hemiGround, t);
    hemi.intensity = lerp(LIVE[x].hemi, LIVE[y].hemi, t);
    scene.environmentIntensity = lerp(LIVE[x].environment, LIVE[y].environment, t);
    for (const { material, glow } of tinted.values()) {
      const from = glow(p);
      const to = glow(q);
      blend(material.color, from.color, to.color, t);
      blend(material.emissive, from.color, to.color, t);
      material.emissiveIntensity = lerp(from.emit, to.emit, t);
    }
    if (lamp) {
      lamp.intensity = lerp(p.lamp.intensity, q.lamp.intensity, t);
      lamp.shadow.needsUpdate = true;
    }
    sun.shadow.needsUpdate = true;
    return lerp(LIVE[x].exposure, LIVE[y].exposure, t);
  }

  function set(mix: number): number {
    return between(DAY, time, mix);
  }

  function lapse(phase: number): number {
    const start = CYCLE.indexOf(time);
    const along = Math.min(1, Math.max(0, phase)) * CYCLE.length;
    const step = Math.min(CYCLE.length - 1, Math.floor(along));
    const x = CYCLE[(start + step) % CYCLE.length];
    const y = CYCLE[(start + step + 1) % CYCLE.length];
    return between(x, y, along - step);
  }

  return { time, ambient: uniforms.bakeTint.value, prepare, set, lapse };
}
