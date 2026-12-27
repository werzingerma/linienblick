import * as T from 'three';

// A neutral repeating window bay. Ground and roof triangles sample a blank corner.
export function facadeTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const ctx = canvas.getContext('2d');
  for (const [color, x, y, w, h] of [
    ['#ffffff', 0, 0, 64, 64],
    ['#f5f2ee', 0, 0, 64, 3],
    ['#e1dcd5', 17, 12, 30, 38],
    ['#9eaeb7', 19, 14, 26, 34],
    ['#c2d2db', 21, 19, 22, 28],
    ['#f9f8f6', 31, 14, 2, 34],
    ['#f9f8f6', 19, 24, 26, 2],
    ['#ebe5dc', 15, 49, 34, 3],
  ]) {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  }
  const map = new T.CanvasTexture(canvas);
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.colorSpace = T.SRGBColorSpace;
  return map;
}
const color = (x) => new T.Color(x);
const walls = [0xfff3dd, 0xf6e1ca, 0xf2eee6, 0xffefd9, 0xf2e5d6, 0xeee9e2, 0xf4d9bd].map(color);
const pitched = [0xd69070, 0xd78c70, 0xe5a888, 0xb07661, 0xaf7971, 0xc17b60, 0xa0a6ae, 0xcb8d71].map(color);
const flat = [0xe9e5dd, 0xd2d3d0, 0xedebe8, 0xd0cec5, 0xb9c4c6].map(color);
const shade = color(0xb4bfbd);
export function makeBuildings(data, chunk, vertex, rand) {
  const pick = (arr) => arr[Math.floor(rand() * arr.length)];
  // The LoD2 data uses local, indexed vertices. Project each face into its
  // own plane before triangulating, including any holes in the roof.
  for (const [x, z, pts, faces] of data.models) {
    const g = chunk(x, z),
      facade = pick(walls),
      tile = pick(pitched),
      deck = pick(flat);
    const points = [];
    for (let i = 0; i < pts.length; i += 3)
      points.push(new T.Vector3(x + pts[i] / 4, pts[i + 2] / 4, z + pts[i + 1] / 4));
    for (const [roof, ...rings] of faces) {
      const outline = rings[0].map((i) => points[i]);
      const normal = new T.Vector3();
      for (let i = 0; i < outline.length; i++) {
        const p = outline[i],
          q = outline[(i + 1) % outline.length];
        normal.x += (p.y - q.y) * (p.z + q.z);
        normal.y += (p.z - q.z) * (p.x + q.x);
        normal.z += (p.x - q.x) * (p.y + q.y);
      }
      if (normal.lengthSq() < 0.01) continue;
      normal.normalize();
      if (roof && normal.y < 0) normal.negate();
      const sun = -normal.x * 0.56 - normal.z * 0.42 + normal.y * 0.71;
      const c = (roof ? (normal.y > 0.988 ? deck : tile) : facade)
        .clone()
        .multiplyScalar(roof ? 0.76 + 0.34 * sun : 0.73 + 0.32 * sun);
      const points2 = [],
        base = outline[0];
      const nx = normal.z,
        nz = -normal.x;
      const uv = rings.map((r) =>
        r.map((i) => {
          const p = points[i];
          points2.push(p);
          return roof
            ? new T.Vector2(p.x, p.z)
            : new T.Vector2(nx * (p.x - base.x) + nz * (p.z - base.z), p.y);
        }),
      );
      const indices = T.ShapeUtils.triangulateShape(uv[0], uv.slice(1));
      const b = g.pos.length / 3,
        n = points2.length;
      for (const p of points2) {
        if (roof) vertex(g, p.x, p.y, p.z, c);
        else vertex(g, p.x, p.y, p.z, c, ((p.x - base.x) * nx + (p.z - base.z) * nz) / 3.35, p.y / 3.3);
      }
      for (const p of points2) vertex(g, p.x + p.y * 0.54, 0.65, p.z + p.y * 0.4, shade);
      for (const [a, i, j] of indices) g.idx.push(b + a, b + i, b + j, b + n + a, b + n + i, b + n + j);
    }
  }
}
// A ridge along the longer axis for rectangular residential footprints.
export function simpleRoof(g, vs, h, vertex, rand) {
  const a = vs.slice();
  if (a[0].distanceTo(a[1]) < a[1].distanceTo(a[2])) a.push(a.shift());
  const mid = (p, q) => p.clone().lerp(q, 0.5);
  const left = mid(a[3], a[0]),
    right = mid(a[1], a[2]);
  const rise = Math.min(5, a[1].distanceTo(a[2]) * 0.3, h * 0.36);
  const tile = pitched[Math.floor(rand() * pitched.length)];
  for (let i = 0; i < 4; i++) {
    const p = a[i],
      q = a[(i + 1) % 4],
      b = g.pos.length / 3;
    const side = i % 2 === 0;
    const c = side ? tile.clone().multiplyScalar(i === 0 ? 0.78 : 1.04) : color(0xe4d9cf);
    vertex(g, p.x, h, p.y, c);
    vertex(g, q.x, h, q.y, c);
    const r = i === 1 || i === 2 ? right : left;
    vertex(g, r.x, h + rise, r.y, c);
    g.idx.push(b, b + 1, b + 2);
    if (side) {
      const s = i === 0 ? right : left;
      vertex(g, s.x, h + rise, s.y, c);
      g.idx.push(b + 1, b + 2, b + 3);
    }
  }
}
