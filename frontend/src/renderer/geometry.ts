import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export function taperedTube(curve: T.Curve<T.Vector3>, radius: (t: number) => number, segments: number, sides: number) {
  const geometry = new T.TubeGeometry(curve, segments, 1, sides, false);
  const position = geometry.attributes.position;
  const point = new T.Vector3();
  for (let i = 0; i <= segments; i++) {
    const t = i / segments, center = curve.getPointAt(t), width = radius(t);
    for (let j = 0; j <= sides; j++) {
      const index = i * (sides + 1) + j;
      point.fromBufferAttribute(position, index).sub(center).multiplyScalar(width).add(center);
      position.setXYZ(index, point.x, point.y, point.z);
    }
  }
  geometry.computeVertexNormals();
  // TubeGeometry duplicates the UV seam. Smooth both copies into the same normal.
  const normal = geometry.attributes.normal;
  const opposite = new T.Vector3();
  for (let i = 0; i <= segments; i++) {
    const first = i * (sides + 1), last = first + sides;
    point.fromBufferAttribute(normal, first).add(opposite.fromBufferAttribute(normal, last)).normalize();
    normal.setXYZ(first, point.x, point.y, point.z);
    normal.setXYZ(last, point.x, point.y, point.z);
  }
  return geometry;
}

// Material and render order stay independent for the different transparent surfaces.
export function batchLayer(group: T.Group) {
  group.updateMatrixWorld(true);
  const batches = new Map<string, T.Mesh<T.BufferGeometry, T.Material>[]>();
  group.traverse(object => {
    if (!(object instanceof T.Mesh) || Array.isArray(object.material)) return;
    const key = `${object.material.id}/${object.renderOrder}`;
    const meshes = batches.get(key) ?? [];
    meshes.push(object);
    batches.set(key, meshes);
  });
  const replaced = new Set<T.BufferGeometry>();
  const inverse = group.matrixWorld.clone().invert();
  for (const meshes of batches.values()) {
    if (meshes.length < 2) continue;
    const parts = meshes.map(mesh => mesh.geometry.clone().applyMatrix4(inverse.clone().multiply(mesh.matrixWorld)));
    const geometry = mergeGeometries(parts);
    parts.forEach(part => part.dispose());
    if (!geometry) continue;
    const batch = new T.Mesh(geometry, meshes[0].material);
    batch.renderOrder = meshes[0].renderOrder;
    for (const mesh of meshes) {
      replaced.add(mesh.geometry);
      mesh.removeFromParent();
    }
    group.add(batch);
  }
  group.traverse(object => { if (object instanceof T.Mesh) replaced.delete(object.geometry); });
  replaced.forEach(geometry => geometry.dispose());
}
