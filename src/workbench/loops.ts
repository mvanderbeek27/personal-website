import {
  DoubleSide,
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
  if (rigs.has('steam')) {
    for (let i = 0; i < PUFFS; i++) {
      const material = new MeshStandardMaterial({ color: '#ffffff', roughness: 1, transparent: true, opacity: 0, depthWrite: false });
      const puff = new Mesh(puffGeometry, material);
      puff.castShadow = false;
      puff.receiveShadow = false;
      scene.add(puff);
      puffs.push(puff);
    }
  }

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
    },
    dispose() {
      if (plane) plane.removeFromParent();
      for (const puff of puffs) {
        puff.removeFromParent();
        puff.material.dispose();
      }
      puffGeometry.dispose();
    },
  };
}

const REST_TIME = PLANE_PERIOD * 0.62;

export function restPose(loops: Loops) {
  loops.update(REST_TIME, new Set());
}
