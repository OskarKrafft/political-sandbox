import {
  BoxGeometry, Color, CylinderGeometry, IcosahedronGeometry, Matrix3, Matrix4, Quaternion, Vector3,
} from 'three';
import type { Part } from './model';

const shapes = {
  block: new BoxGeometry().toNonIndexed(),
  pipe: new CylinderGeometry(.5,.5,1,10).toNonIndexed(),
  crown: new IcosahedronGeometry(1,0),
};

// Triangle soup shared by the WebGL buffers and the Unity reader, interleaved
// XYZ, normal XYZ and linear RGB. Two draw calls per site before shadows.
export function yardMesh(parts: Part[]) {
  const size = parts.reduce((n, part) => n + shapes[part.shape].attributes.position.count, 0);
  const buffer = new Float32Array(size * 9);
  const position = new Vector3(), direction = new Vector3(), up = new Vector3(0,1,0);
  const scale = new Vector3(), rotation = new Quaternion(), colour = new Color();
  const matrix = new Matrix4(), normal = new Matrix3();
  let at = 0;
  for (const part of parts) {
    rotation.identity();
    if (part.axis) rotation.setFromUnitVectors(up, direction.fromArray(part.axis).normalize());
    matrix.compose(position.fromArray(part.at), rotation, scale.fromArray(part.size));
    normal.getNormalMatrix(matrix);
    colour.setHex(part.colour);
    const attributes = shapes[part.shape].attributes;
    for (let i=0;i<attributes.position.count;i++) {
      position.fromBufferAttribute(attributes.position,i).applyMatrix4(matrix).toArray(buffer,at);
      direction.fromBufferAttribute(attributes.normal,i).applyNormalMatrix(normal).toArray(buffer,at+3);
      colour.toArray(buffer,at+6);
      at += 9;
    }
  }
  return buffer;
}
