import { BufferGeometry, Material, Matrix4, Mesh, Object3D } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const ANCHOR = /^(anim|proj|item|wall|photo)-|^(book\d|cradle|stool|mug.*|portrait|bookshelf|gallery|phone-corner|outside|room|bench|desk-lamp)$/;

interface Batch {
  anchor: Object3D;
  material: Material;
  castShadow: boolean;
  meshes: Mesh[];
}

function layoutOf(geometry: BufferGeometry): string {
  const attributes = Object.entries(geometry.attributes).map(
    ([name, a]) => `${name}:${a.itemSize}:${a.array.constructor.name}:${a.normalized}`,
  );
  return `${attributes.sort().join(',')}|${geometry.index ? 'indexed' : 'plain'}`;
}

export function mergeStatic(root: Object3D) {
  root.updateMatrixWorld(true);
  const batches = new Map<string, Batch>();

  root.traverse((obj) => {
    if (!(obj instanceof Mesh) || Array.isArray(obj.material)) return;
    if (obj.children.length > 0 || ANCHOR.test(obj.name)) return;
    if (obj.matrixWorld.determinant() <= 0) return;
    let anchor: Object3D = obj;
    while (anchor.parent && anchor !== root && !ANCHOR.test(anchor.name)) anchor = anchor.parent;
    const key = [anchor.uuid, obj.material.uuid, obj.castShadow, layoutOf(obj.geometry)].join('|');
    const batch = batches.get(key);
    if (batch) batch.meshes.push(obj);
    else batches.set(key, { anchor, material: obj.material, castShadow: obj.castShadow, meshes: [obj] });
  });

  for (const { anchor, material, castShadow, meshes } of batches.values()) {
    if (meshes.length < 2) continue;
    const toAnchor = new Matrix4().copy(anchor.matrixWorld).invert();
    const parts = meshes.map((mesh) => mesh.geometry.clone().applyMatrix4(new Matrix4().multiplyMatrices(toAnchor, mesh.matrixWorld)));
    const geometry = mergeGeometries(parts);
    if (!geometry) continue;
    const merged = new Mesh(geometry, material);
    merged.castShadow = castShadow;
    merged.receiveShadow = true;
    anchor.add(merged);
    for (const mesh of meshes) mesh.removeFromParent();
  }
}
