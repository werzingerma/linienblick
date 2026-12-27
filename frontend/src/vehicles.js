import * as T from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const templates = new Map();
const paint = new T.MeshLambertMaterial({ vertexColors: true });
export function modelOf(t) {
  if (t.line.startsWith('U')) return t.line === 'U1' ? 'G1' : 'DT3';
  return Object.hasOwn(TRAM_FLEET, t.num) ? TRAM_FLEET[t.num] : 'Tram';
}
// One shared geometry per section. The car axes follow the tangent of the track.
function build(type) {
  const tram = !['DT3', 'G1'].includes(type),
    modern = ['G1', 'GTA8', 'GTV6'].includes(type);
  const count = { GT6N: 3, GTV6: 3, Tram: 3, GTA8: 4, GT8N: 4, G1: 4, DT3: 2 }[type];
  const spec = TRAM_TYPES[type] || {
    length: tram ? 31 : type === 'G1' ? 75 : 38,
    doors: tram ? [2, 8, 14, 20, 27] : [],
  };
  const spacing = spec.length / count,
    length = spacing - 0.52,
    half = length / 2;
  const red = modern ? 0xec2c26 : 0xdd3023,
    ivory = 0xf5f2e7,
    dark = 0x172738,
    glass = 0x22394a,
    alloy = 0x909ca4;
  const width = tram ? 4.6 : 5.7,
    h = tram ? 5.8 : 6.7;
  function carriage(i) {
    const parts = [];
    function part(geometry, x, y, z, c, angle = 0) {
      const geo = geometry.index ? geometry.toNonIndexed() : geometry;
      geo.rotateZ(angle);
      geo.translate(x, y, z);
      const color = new T.Color(c),
        n = geo.attributes.position.count,
        values = new Float32Array(n * 3);
      for (let j = 0; j < n; j++) color.toArray(values, 3 * j);
      geo.setAttribute('color', new T.BufferAttribute(values, 3));
      parts.push(geo);
    }
    const box = (x, y, z, w, b, d, c, r = 0, a = 0) =>
      part(r ? new RoundedBoxGeometry(w, b, d, 1, r) : new T.BoxGeometry(w, b, d), x, y, z, c, a);
    const nose = i === 0,
      tail = i === count - 1;
    box(0, 0.82, 0, length - 0.6, 1.05, width - 0.58, dark, 0.31);
    for (const x of [-half * 0.6, half * 0.6]) {
      part(new T.CylinderGeometry(0.76, 0.76, width - 0.46, 12).rotateX(Math.PI / 2), x, 0.76, 0, 0x26323b);
    }
    box(0, h / 2 + 0.44, 0, length, h - 0.9, width, red, modern ? 0.74 : 0.43);
    box(0, h * 0.59, 0, length + 0.06, h * 0.42, width + 0.05, glass, 0.46);
    box(0, h * 0.355, 0, length + 0.03, 0.3, width + 0.04, ivory, 0.13);
    box(0, h - 0.32, 0, length - 0.48, 0.84, width - 0.42, ivory, 0.38);
    box(-0.32, h + 0.15, 0, length * 0.55, 0.39, width * 0.65, alloy, 0.15);
    for (let k = -2; k <= 2; k++) box(k * 0.46 - 0.4, h + 0.38, 0, 0.24, 0.1, width * 0.46, 0x596777);
    if (!tail) {
      box(-half - 0.26, h * 0.55, 0, 0.85, h - 0.98, width - 0.38, 0x28313b, 0.2);
      for (const dx of [-0.42, -0.15]) box(-half + dx, h * 0.55, 0, 0.11, h - 0.84, width - 0.26, alloy);
    }
    const doors = tram
      ? spec.doors
          .filter((d) => Math.floor(d / spacing) === i)
          .map((d) => T.MathUtils.clamp(half - (d - i * spacing), -half + 1, half - 1))
      : [-5.8, 0, 5.8];
    for (const sign of [-1, 1]) {
      const z = sign * (width / 2 + 0.04);
      for (let x = -half + 1.1; x < half - 0.6; x += tram ? 1.8 : 2.1)
        box(x, h * 0.59, z, 0.14, h * 0.42, 0.09, dark);
      if (!tram || sign === 1)
        for (const x of doors) {
          const w = tram ? 1.55 : 2.25;
          box(x, h * 0.508, z, w, h * 0.66, 0.14, modern ? ivory : red);
          box(x, h * 0.6, z + sign * 0.09, w - 0.24, h * 0.35, 0.1, dark);
          box(x, h * 0.5, z + sign * 0.15, 0.105, h * 0.65, 0.06, 0x526372);
          box(x, h * 0.194, z + sign * 0.08, w, 0.13, 0.11, 0xf5c15d);
        }
      if ((sign === 1 && nose) || (sign === -1 && tail)) {
        const end = sign * half;
        box(end, h * 0.6, 0, 0.42, h * 0.51, width - 0.31, dark, 0.2, sign * (modern ? 0.13 : 0.04));
        box(end + sign * 0.22, h * 0.755, 0, 0.13, 0.32, width * 0.48, 0xffbb4a);
        for (const side of [-1, 1])
          box(
            end + sign * 0.08,
            h * 0.29,
            side * width * 0.32,
            0.23,
            0.53,
            0.85,
            nose ? 0xfffedd : 0x9a0919,
            0.11,
          );
        box(end, h * 0.18, 0, 0.18, 0.4, width * 0.6, 0x363845);
      }
    }
    if (tram && nose) {
      for (const z of [-0.62, 0.62]) {
        box(-1, h + 1.12, z, 3.8, 0.18, 0.18, dark, 0, -0.39);
        box(-1, h + 2.55, z, 3.8, 0.18, 0.18, dark, 0, 0.39);
      }
      box(0.73, h + 3.3, 0, 0.43, 0.18, 3.95, dark);
    }
    return mergeGeometries(parts);
  }
  return { spacing, geometries: Array.from({ length: count }, (_, i) => carriage(i)) };
}
export function makeTrain(scene, type) {
  if (!templates.has(type)) templates.set(type, build(type));
  const { spacing, geometries } = templates.get(type);
  const root = new T.Group(),
    cars = geometries.map((g) => new T.Mesh(g, paint));
  root.add(...cars);
  scene.add(root);
  return { root, cars, spacing };
}
