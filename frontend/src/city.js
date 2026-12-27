import { facadeTexture, makeBuildings, simpleRoof } from './buildings.js';
import * as T from 'three';
const V = (x, y, z) => new T.Vector3(x, y, z),
  col = (c) => new T.Color(c);
export function createCity(data, scene) {
  const chunks = new Map();
  function chunk(x, z) {
    const key = Math.floor(x / 900) + ':' + Math.floor(z / 900);
    if (!chunks.has(key)) chunks.set(key, { pos: [], cols: [], idx: [], uv: [] });
    return chunks.get(key);
  }
  function vertex(g, x, h, z, c, u = 0.06, v = 0.1) {
    g.uv.push(u, v);
    g.pos.push(x, h, z);
    g.cols.push(c.r, c.g, c.b);
  }
  let seed = 5;
  function rand() {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  }
  const ground = col(0xdde3df),
    water = col(0x82c9dc),
    rail = col(0xb3bdbf),
    street = col(0xfffffa);
  scene.background = ground;
  const treeLocs = [];
  function polygon(a, h, color, offset, trees = false, slope = false) {
    const g = chunk(a[1], a[2]),
      vs = [];
    for (let i = 1; i < a.length; i += 2) vs.push(new T.Vector2(a[i], a[i + 1]));
    const faces = T.ShapeUtils.triangulateShape(vs, []);
    if (!faces.length) return;
    const n = vs.length,
      b = g.pos.length / 3,
      roof = color;
    for (let p of vs) vertex(g, p.x, h + offset, p.y, roof);
    if (h) {
      const shadow = col(0xbac7c7);
      for (let p of vs) vertex(g, p.x + h * 0.52, 0.66, p.y + h * 0.35, shadow);
      for (let p of vs) vertex(g, p.x, 0.66, p.y, shadow);
      const sign = T.ShapeUtils.isClockWise(vs) ? -1 : 1;
      for (let i = 0; i < n; i++) {
        const p = vs[i],
          q = vs[(i + 1) % n],
          dx = q.x - p.x,
          dz = q.y - p.y;
        const c = col(0xf3e7d8).multiplyScalar(
          0.88 + (0.21 * sign * (dx * 0.57 - dz * 0.82)) / Math.max(1, Math.hypot(dx, dz)),
        );
        const o = g.pos.length / 3;
        const u = Math.max(1, Math.round(Math.hypot(dx, dz) / 3.3)),
          v = Math.max(1, Math.round(h / 3.3));
        vertex(g, p.x, h, p.y, c, 0, v);
        vertex(g, q.x, h, q.y, c, u, v);
        vertex(g, p.x, 0, p.y, c, 0, 0);
        vertex(g, q.x, 0, q.y, c, u, 0);
        const a = b + n + i,
          k = b + n + ((i + 1) % n);
        g.idx.push(o, o + 1, o + 2, o + 1, o + 3, o + 2, a, k, a + n, k, k + n, a + n);
      }
    }
    if (slope && n === 4 && T.ShapeUtils.isClockWise(vs) === T.ShapeUtils.isClockWise([vs[0], vs[1], vs[2]]))
      simpleRoof(g, vs, h, vertex, rand);
    for (const [i, j, k] of faces) {
      g.idx.push(b + i, b + j, b + k);
      if (h) g.idx.push(b + n + i, b + n + j, b + n + k);
      if (trees) {
        const p = vs[i],
          q = vs[j],
          r = vs[k];
        const count = Math.min(
          65,
          Math.floor(Math.abs((p.x - r.x) * (q.y - r.y) - (q.x - r.x) * (p.y - r.y)) / 1250 + rand()),
        );
        for (let i = 0; i < count; i++) {
          let u = rand(),
            v = rand();
          if (u + v > 1) {
            u = 1 - u;
            v = 1 - v;
          }
          treeLocs.push([p.x * u + q.x * v + r.x * (1 - u - v), p.y * u + q.y * v + r.y * (1 - u - v)]);
        }
      }
    }
  }
  const land = [0, 0xafd6ae, 0x94c7a1, 0x82c9dc, 0x98c7a3, 0xd1dfba].map(col);
  for (let a of data.areas)
    polygon(a, 0, land[a[0]], a[0] == 3 ? 0.25 : 0.05 + a[0] * 0.02, a[0] === 1 || a[0] === 2);
  for (let a of data.roads) {
    let g = chunk(a[2], a[3]),
      k = a[0],
      w = a[1] * 0.7,
      c = k === 1 ? water : k === 2 ? rail : street;
    for (let i = 2; i < a.length - 2; i += 2) {
      const x = a[i],
        z = a[i + 1],
        x1 = a[i + 2],
        z1 = a[i + 3];
      const dx = x1 - x,
        dz = z1 - z,
        l = Math.hypot(dx, dz) || 1;
      const u = (dz * w) / l,
        v = (-dx * w) / l,
        o = g.pos.length / 3,
        h = k === 1 ? 0.26 : k === 2 ? 0.35 : 0.4;
      for (const sign of [-1, 1]) {
        vertex(g, x + sign * u + 0.35 * v, h, z + sign * v - 0.35 * u, c);
        vertex(g, x1 + sign * u - 0.35 * v, h, z1 + sign * v + 0.35 * u, c);
      }
      g.idx.push(o, o + 1, o + 2, o + 1, o + 2, o + 3);
    }
  }
  const roofs = [0xfaf9f4, 0xf7f6f1, 0xeff1ef, 0xf8f8f6, 0xf1f0eb].map(col);
  for (let a of data.houses)
    polygon(a, Math.abs(a[0]), roofs[Math.floor(rand() * roofs.length)], 0, false, a[0] > 0 && a[0] < 23);
  const material = new T.MeshBasicMaterial({ map: facadeTexture(), vertexColors: true, side: T.DoubleSide });
  function flush() {
    for (let g of chunks.values()) {
      const geometry = new T.BufferGeometry();
      geometry.setAttribute('position', new T.Float32BufferAttribute(g.pos, 3));
      geometry.setAttribute('color', new T.Float32BufferAttribute(g.cols, 3));
      geometry.setAttribute('uv', new T.Float32BufferAttribute(g.uv, 2));
      geometry.setIndex(g.idx);
      const mesh = new T.Mesh(geometry, material);
      geometry.computeBoundingSphere();

      scene.add(mesh);
    }
    chunks.clear();
  }
  flush();
  const batches = new Map();
  for (const model of data.models) {
    const key = Math.floor(model[0] / 800) + ',' + Math.floor(model[1] / 800);
    if (!batches.has(key)) batches.set(key, []);
    batches.get(key).push(model);
  }
  for (const [key, models] of batches) {
    makeBuildings({ models }, chunk, vertex, rand);
    flush();
  }
  batches.clear();
  data.models.length = 0;
  data.houses.length = 0;
  const trees = new T.InstancedMesh(
    new T.IcosahedronGeometry(1, 0),
    new T.MeshLambertMaterial({ flatShading: true }),
    treeLocs.length,
  );
  const temp = new T.Object3D();
  treeLocs.forEach(([x, z], i) => {
    let w = 4 + rand() * 5;
    temp.position.set(x, w * 0.8, z);
    temp.scale.set(w, w * 1.35, w);
    temp.rotation.y = rand() * 6;
    temp.updateMatrix();
    trees.setMatrixAt(i, temp.matrix);
    trees.setColorAt(i, col(rand() > 0.5 ? 0x72b989 : 0x91c47c));
  });
  scene.add(trees);
  return Object.fromEntries(Object.entries(data.routes).map(([id, r]) => [id, createRoute(id, r, scene)]));
}
function createRoute(id, data, scene) {
  const tram = !id.startsWith('U'),
    product = tram ? 'Tram' : 'UBahn';
  const color = document.getElementById(id).style.getPropertyValue('--line').trim();
  const points = data.track.map((p) => V(p[0], 0, p[1]));
  const dist = [0];
  for (let i = 1; i < points.length; i++) dist.push(dist[i - 1] + points[i].distanceTo(points[i - 1]));
  const length = dist.at(-1);
  function at(s) {
    s = Math.min(length, Math.max(0, s));
    let i = 1,
      j = points.length - 1;
    while (i < j) {
      const m = (i + j) >> 1;
      if (dist[m] >= s) j = m;
      else i = m + 1;
    }
    return points[i - 1].clone().lerp(points[i], (s - dist[i - 1]) / (dist[i] - dist[i - 1] || 1));
  }
  const stops = data.stops.map(([name, id, s, vgn], i) => ({
    name,
    id,
    s,
    vgn,
    i,
    product,
    p: at(s).setY(4),
  }));

  const side = tram || id === 'U1' ? 0 : id === 'U2' ? -1 : 1;
  const entry = stops.find((s) => s.id === 'RO')?.s,
    exit = stops.find((s) => s.id === 'RA')?.s;
  const sideAt = (s) => (side ? side * Math.min(1, Math.max(0, 1 + Math.min(s - entry, exit - s) / 180)) : 0);
  const map = new T.Group();
  scene.add(map);
  function overlay(geo, color, order) {
    const mesh = new T.Mesh(
      geo,
      new T.MeshBasicMaterial({ color, side: T.DoubleSide, depthTest: false, depthWrite: false }),
    );
    mesh.renderOrder = order;
    map.add(mesh);
    return mesh;
  }
  // Screen-readable line ribbon above buildings, including tunnel sections.
  const directions = dist.map((d) =>
    at(d + 8)
      .sub(at(d - 8))
      .normalize(),
  );
  const ribbons = [
    [-1, 0xffffff, 3],
    [0, color, 4],
    ...[-1, 1].flatMap((sign) =>
      [-1, 1].map((edge) => [0, 0xf1f6fc, 6.5, sign * (tram ? 2.65 : 3.25) + edge * 1.1]),
    ),
  ].map(([margin, color, order, rail]) => {
    const g = new T.BufferGeometry(),
      pos = new T.BufferAttribute(new Float32Array(points.length * 6), 3),
      idx = [];
    for (let i = 2; i < points.length * 2; i += 2) idx.push(i - 2, i - 1, i, i - 1, i + 1, i);
    g.setAttribute('position', pos);
    g.setIndex(idx);
    const m = overlay(g, color, order);
    m.frustumCulled = false;
    if (rail) {
      m.material.transparent = true;
      m.material.opacity = 0.42;
    }
    return { pos, margin, m, rail };
  });
  const pins = stops.map((s) => [
    overlay(new T.CircleGeometry(1, 40), 0xffffff, 5),
    overlay(new T.CircleGeometry(1, 40), color, 6),
    overlay(new T.CircleGeometry(1, 40), 0xffffff, 7),
  ]);
  let lastW;
  let lastUnit, lastLine;
  function update(unit, cam, current, line) {
    map.visible = line.startsWith('U') !== tram;
    if (!map.visible) return;
    const active = tram && line === id;
    for (const { m, margin, rail } of ribbons) {
      if (rail) m.visible = unit < 0.62 && line === id;
      else m.renderOrder = 4 + margin + (active ? 2 : 0);
    }
    const w = Math.min(62, Math.max(6, 5 * unit)) * (tram && !active ? 0.6 : 1);
    if (lastW !== w || lastUnit !== unit || lastLine !== line) {
      lastUnit = unit;
      lastLine = line;
      lastW = w;
      for (const { pos, margin, m, rail } of ribbons) {
        if (rail && !m.visible) continue;
        points.forEach((p, i) => {
          const offset = sideAt(dist[i]);
          const size = rail ? 0.105 : w * (1 - 0.28 * Math.abs(offset)) - margin * Math.min(2.1 * unit, 24);
          const shift = w * offset * 0.79 + (rail || 0);
          const dir = directions[i];
          pos.setXYZ(2 * i, p.x + dir.z * (size + shift), 4, p.z - dir.x * (size + shift));
          pos.setXYZ(2 * i + 1, p.x - dir.z * (size - shift), 4, p.z + dir.x * (size - shift));
        });
        pos.needsUpdate = true;
      }
    }
    pins.forEach((group, i) =>
      group.forEach((m, j) => {
        m.renderOrder = 7 + j + (active ? 3 : 0) + (current === i ? 6 : 0);
        m.quaternion.copy(cam.quaternion);
        m.position.copy(stops[i].p);
        m.scale.setScalar(
          unit *
            (tram && !active ? 0.68 : 1) *
            [11, 9, 5][j] *
            (i === current ? 1.32 : unit > 7 ? 0.65 : 0.92),
        );
      }),
    );
  }
  function trainPoint(s) {
    const p = at(s),
      delta = sideAt(s) * lastW * 0.79;
    if (delta) {
      const d = at(s + 8)
        .sub(at(s - 8))
        .normalize();
      p.x += d.z * delta;
      p.z -= d.x * delta;
    }
    return p;
  }
  return { id, product, at, trainPoint, stops, length, update };
}
