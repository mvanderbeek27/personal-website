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
  set(mix: number): number;
}

interface Tinted {
  material: MeshStandardMaterial;
  from: Glow;
  to: Glow;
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
  const glows: Record<string, (t: BakedTime) => Glow> = {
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
    const glow = glows[material.name];
    if (glow && !tinted.has(material.name)) {
      tinted.set(material.name, { material, from: glow(day), to: glow(goal) });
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

  const live = { from: LIVE[DAY], to: LIVE[time] };
  const dayDir = new Vector3(...day.sun.dir).normalize();
  const goalDir = new Vector3(...goal.sun.dir).normalize();
  const dayAmbient = ambientOf(day);
  const goalAmbient = ambientOf(goal);
  const a = new Color();
  const b = new Color();

  function blend(target: Color, from: string, to: string, t: number) {
    target.copy(a.set(from)).lerp(b.set(to), t);
  }

  function lerp(from: number, to: number, t: number) {
    return from + (to - from) * t;
  }

  function set(mix: number): number {
    const t = Math.min(1, Math.max(0, mix));
    uniforms.bakeTint.value.copy(dayAmbient).lerp(goalAmbient, t);
    sun.position.copy(dayDir).lerp(goalDir, t).normalize().multiplyScalar(SUN_DISTANCE);
    blend(sun.color, day.sun.color, goal.sun.color, t);
    sun.intensity = lerp(day.sun.intensity, goal.sun.intensity, t);
    blend(hemi.color, live.from.hemiSky, live.to.hemiSky, t);
    blend(hemi.groundColor, live.from.hemiGround, live.to.hemiGround, t);
    hemi.intensity = lerp(live.from.hemi, live.to.hemi, t);
    scene.environmentIntensity = lerp(live.from.environment, live.to.environment, t);
    for (const { material, from, to } of tinted.values()) {
      blend(material.color, from.color, to.color, t);
      blend(material.emissive, from.color, to.color, t);
      material.emissiveIntensity = lerp(from.emit, to.emit, t);
    }
    if (lamp) {
      lamp.intensity = lerp(day.lamp.intensity, goal.lamp.intensity, t);
      lamp.shadow.needsUpdate = true;
    }
    sun.shadow.needsUpdate = true;
    return lerp(live.from.exposure, live.to.exposure, t);
  }

  return { time, prepare, set };
}
