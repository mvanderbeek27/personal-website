import {
  DoubleSide,
  Group,
  Mesh,
  MeshStandardMaterial,
  Object3D,
  Quaternion,
  Scene,
  SphereGeometry,
  Vector3,
} from 'three';

export interface Loops {
  update(time: number, highlighted: Set<string>): void;
  visitor(): Object3D | null;
  dispose(): void;
}

interface Rig {
  obj: Object3D;
  position: Vector3;
  quaternion: Quaternion;
}

const X = new Vector3(1, 0, 0);
const Y = new Vector3(0, 1, 0);
const Z = new Vector3(0, 0, 1);
const PUFFS = 3;
const PLANE_CENTER = new Vector3(0, 2.05, 0.1);
const PLANE_RADIUS = { x: 3.3, z: 2.0 };
const PLANE_PERIOD = 18;
const WALKERS = [
  { name: 'sheep', legs: 4, speed: 0.55, stride: 7, swing: 0.5, bob: 0.025 },
  { name: 'chicken', legs: 2, speed: 0.8, stride: 14, swing: 0.7, bob: 0.04 },
];
const WALK_HALF_SPAN = 2.6;
const FIRST_VISIT = { min: 4, spread: 8 };
const LATER_VISIT = { min: 25, spread: 35 };

interface Walk {
  walker: (typeof WALKERS)[number] & { obj: Object3D };
  start: number;
  direction: 1 | -1;
}

function smoothstep(a: number, b: number, x: number): number {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

export function createLoops(root: Object3D, scene: Scene): Loops {
  const rigs = new Map<string, Rig>();
  root.traverse((obj) => {
    if (obj.name.startsWith('anim-')) {
      rigs.set(obj.name.slice(5), { obj, position: obj.position.clone(), quaternion: obj.quaternion.clone() });
    }
  });

  const plane = rigs.get('plane')?.obj;
  if (plane) {
    scene.attach(plane);
    plane.rotation.order = 'YXZ';
    plane.scale.setScalar(1.5);
    if (plane instanceof Mesh) {
      plane.material.side = DoubleSide;
      plane.castShadow = true;
    }
  }

  const steamOrigin = new Vector3();
  rigs.get('steam')?.obj.getWorldPosition(steamOrigin);
  const puffGeometry = new SphereGeometry(0.07, 12, 8);
  const puffs: Mesh<SphereGeometry, MeshStandardMaterial>[] = [];
  const steam = new Group();
  steam.name = 'steam-puffs';
  scene.add(steam);
  if (rigs.has('steam')) {
    for (let i = 0; i < PUFFS; i++) {
      const material = new MeshStandardMaterial({ color: '#ffffff', roughness: 1, transparent: true, opacity: 0, depthWrite: false });
      const puff = new Mesh(puffGeometry, material);
      puff.castShadow = false;
      puff.receiveShadow = false;
      steam.add(puff);
      puffs.push(puff);
    }
  }

  const walkers = WALKERS.flatMap((walker) => {
    const rig = rigs.get(walker.name);
    if (!rig) return [];
    rig.obj.visible = false;
    return [{ ...walker, obj: rig.obj }];
  });
  let walk: Walk | null = null;
  let nextVisit = -1;
  let lastTime = 0;

  const turn = new Quaternion();

  function spin(name: string, axis: Vector3, angle: number) {
    const rig = rigs.get(name);
    if (!rig) return;
    rig.obj.quaternion.copy(rig.quaternion).multiply(turn.setFromAxisAngle(axis, angle));
  }

  function shift(name: string, x: number, y: number, z: number) {
    const rig = rigs.get(name);
    if (!rig) return;
    rig.obj.position.set(rig.position.x + x, rig.position.y + y, rig.position.z + z);
  }

  function visitAt(t: number, wait: { min: number; spread: number }) {
    return t + wait.min + Math.random() * wait.spread;
  }

  function stroll(t: number) {
    if (t < lastTime || nextVisit < 0) {
      if (walk) walk.walker.obj.visible = false;
      walk = null;
      nextVisit = visitAt(t, FIRST_VISIT);
    }
    lastTime = t;
    if (!walk && walkers.length > 0 && t >= nextVisit) {
      walk = {
        walker: walkers[Math.floor(Math.random() * walkers.length)],
        start: t,
        direction: Math.random() < 0.5 ? 1 : -1,
      };
    }
    if (!walk) return;
    const { walker, start, direction } = walk;
    const elapsed = t - start;
    const travelled = elapsed * walker.speed;
    if (travelled > 2 * WALK_HALF_SPAN) {
      walker.obj.visible = false;
      walk = null;
      nextVisit = visitAt(t, LATER_VISIT);
      return;
    }
    walker.obj.visible = true;
    const step = elapsed * walker.stride;
    shift(walker.name, direction * (travelled - WALK_HALF_SPAN), walker.bob * Math.abs(Math.sin(step)), 0);
    spin(walker.name, Y, direction === 1 ? 0 : Math.PI);
    for (let i = 0; i < walker.legs; i++) {
      const diagonalPartner = i % 2 !== Math.floor(i / 2);
      spin(`${walker.name}-leg${i}`, Z, walker.swing * Math.sin(step + (diagonalPartner ? Math.PI : 0)));
    }
  }

  function flyPlane(t: number) {
    if (!plane) return;
    const a = (t / PLANE_PERIOD) * Math.PI * 2;
    const bob = Math.sin(a * 2);
    plane.position.set(
      PLANE_CENTER.x + PLANE_RADIUS.x * Math.cos(a),
      PLANE_CENTER.y + 0.22 * bob,
      PLANE_CENTER.z + PLANE_RADIUS.z * Math.sin(a),
    );
    const vx = -PLANE_RADIUS.x * Math.sin(a);
    const vz = PLANE_RADIUS.z * Math.cos(a);
    const vy = 0.44 * Math.cos(a * 2);
    plane.rotation.y = Math.atan2(-vz, vx);
    plane.rotation.x = 0.35;
    plane.rotation.z = Math.atan2(vy, Math.hypot(vx, vz));
  }

  return {
    update(t, highlighted) {
      const fanSpeed = highlighted.has('llm-router') ? 16 : 6;
      spin('fan0', Y, t * fanSpeed);
      spin('fan1', Y, -t * fanSpeed * 0.9);
      spin('needle', Z, 0.5 * Math.sin(t * 1.3) + 0.12 * Math.sin(t * 4.1));
      spin('galaxy', Y, t * (highlighted.has('attention-galaxy') ? 1.2 : 0.35));
      spin('coin', Y, t * 7);

      const talkCycle = highlighted.has('agent-huddle') ? 1.6 : 3.2;
      const talking = (t % talkCycle) / talkCycle < 0.45;
      shift('huddle-talk', 0, talking ? 0.03 * Math.abs(Math.sin(t * 9)) : 0, 0);

      const w = t * 0.6;
      shift('lens', 0.3 + 0.18 * Math.cos(w), 0.14 + 0.015 * Math.sin(w * 2), -(0.2 + 0.12 * Math.sin(w)));

      const phase = (t % 6) / 6;
      const up = smoothstep(0.05, 0.12, phase) * (1 - smoothstep(0.5, 0.58, phase));
      spin('flag', X, 1.45 * (1 - up));

      const swing = 0.55 * Math.sin(t * 5);
      for (let i = 0; i < 5; i++) {
        const angle = i === 0 ? Math.min(swing, 0) : i === 4 ? Math.max(swing, 0) : 0;
        spin(`cradle${i}`, Z, angle);
      }

      puffs.forEach((puff, i) => {
        const p = (t * 0.3 + i / PUFFS) % 1;
        puff.position.set(
          steamOrigin.x + 0.05 * Math.sin(t * 1.6 + i * 2.1),
          steamOrigin.y + p * 0.6,
          steamOrigin.z + 0.03 * Math.cos(t * 1.3 + i),
        );
        puff.scale.setScalar(0.5 + p * 1.3);
        puff.material.opacity = 0.3 * Math.sin(Math.PI * p);
      });

      const now = new Date();
      const minutes = now.getMinutes() + now.getSeconds() / 60;
      spin('clock-minute', Z, -(minutes / 60) * Math.PI * 2);
      spin('clock-hour', Z, -(((now.getHours() % 12) + minutes / 60) / 12) * Math.PI * 2);
      spin('plant', X, 0.04 * Math.sin(t * 0.9));

      flyPlane(t);
      stroll(t);
    },
    visitor() {
      return walk?.walker.obj ?? null;
    },
    dispose() {
      if (plane) plane.removeFromParent();
      steam.removeFromParent();
      for (const puff of puffs) puff.material.dispose();
      puffGeometry.dispose();
    },
  };
}

const REST_TIME = PLANE_PERIOD * 0.62;

export function restPose(loops: Loops) {
  loops.update(REST_TIME, new Set());
}
