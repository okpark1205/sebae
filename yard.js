// 한옥 마당. 모든 모양은 코드로 직접 만든다(외부 그림·모델 없음).
import * as THREE from "three";

let seed = 7;
export const rnd = (a = 1, b = 0) => { seed = (seed * 16807) % 2147483647; return b + (seed / 2147483647) * (a - b); };
export const mat = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.9, ...o });
export function add(parent, geo, m, x = 0, y = 0, z = 0, shadow = true) {
  const o = new THREE.Mesh(geo, m);
  o.position.set(x, y, z); o.castShadow = shadow; o.receiveShadow = true;
  parent.add(o); return o;
}
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const noise = (x, z) => (Math.sin(x * 1.3 + z * 0.7) + Math.sin(x * 0.47 - z * 1.9 + 2) + Math.sin(x * 2.9 + z * 2.3 + 5) * 0.5) / 2.5;

// 움직이지 않는 조각들을 색을 살려 한 덩어리로 합친다(느려지지 않게)
export function bake(group, o = {}) {
  group.updateMatrixWorld(true); const inv = group.matrixWorld.clone().invert(), P = [], N = [], C = [], gone = [];
  group.traverse(m => {
    if (!m.isMesh || m.isInstancedMesh || m.material.map || m.material.transparent || m.userData.keep || m.material.vertexColors) return;
    const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone(); g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, m.matrixWorld));
    const p = g.attributes.position.array, n = g.attributes.normal.array, c = m.material.color;
    for (let i = 0; i < p.length; i += 3) { P.push(p[i], p[i + 1], p[i + 2]); N.push(n[i], n[i + 1], n[i + 2]); C.push(c.r, c.g, c.b); }
    gone.push(m);
  });
  gone.forEach(m => m.removeFromParent()); if (!P.length) return group;
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(N, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(C, 3));
  add(group, g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, side: THREE.DoubleSide, ...o })); return group;
}

const SNOW = mat("#f3f6fc", { roughness: 0.75 });
const WOOD = mat("#5d3823"), DARK = mat("#3d2619"), PLASTER = mat("#efe4cf"), STONE = mat("#9a968f"), TILE = mat("#3b4552");

function instanced(parent, geo, m, list) {
  const mesh = new THREE.InstancedMesh(geo, m, list.length), o = new THREE.Object3D(), c = new THREE.Color();
  list.forEach((p, i) => {
    o.position.set(p.x, p.y, p.z); o.rotation.set(p.rx || 0, p.ry || 0, p.rz || 0); o.scale.set(p.sx || p.s || 1, p.sy || p.s || 1, p.sz || p.s || 1);
    o.updateMatrix(); mesh.setMatrixAt(i, o.matrix);
    if (p.c) mesh.setColorAt(i, c.set(p.c));
  });
  mesh.castShadow = mesh.receiveShadow = true; parent.add(mesh); return mesh;
}

// 기와지붕: 용마루 쪽이 가파르고 처마 끝과 양 끝이 살짝 들린다. 골에는 눈이 남는다.
function roof(len, depth, h, rise) {
  const g = new THREE.Group(), pitch = 0.42, nx = Math.round(len / pitch) * 5, nz = 18;
  const prof = (x, v) => { const a = 1 - Math.abs(v), u = Math.abs(x) / (len / 2); return h * (a * 0.55 + a * a * 0.45) + rise * u ** 3; };
  const pos = [], col = [], idx = [], tile = new THREE.Color("#3b4552"), snow = new THREE.Color("#f6f8fd"), c = new THREE.Color();
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
    const x = (i / nx - 0.5) * len, v = (j / nz) * 2 - 1, w = Math.cos((x / pitch) * Math.PI * 2);
    pos.push(x, prof(x, v) + 0.085 * Math.max(0, w), v * depth / 2);
    const s = THREE.MathUtils.smoothstep(noise(x * 0.8, v * 4) + (0.35 - w * 0.55) + (1 - Math.abs(v)) * 0.25, 0.05, 0.4);
    c.copy(tile).lerp(snow, s); col.push(c.r, c.g, c.b);
    if (i < nx && j < nz) { const a = j * (nx + 1) + i, b = a + nx + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  geo.setIndex(idx); geo.computeVertexNormals();
  add(g, geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 }));
  const under = geo.clone(); under.deleteAttribute("color");
  add(g, under, mat("#6b4329", { side: THREE.DoubleSide }), 0, -0.2, 0);
  const ends = [], rafters = [], ridge = [], cap = [];
  for (let x = -len / 2 + pitch / 2; x < len / 2; x += pitch) for (const s of [-1, 1]) {
    const y = prof(x, 1);
    ends.push({ x: x - pitch / 2, y: y - 0.02, z: s * depth / 2, rx: Math.PI / 2 });
    rafters.push({ x, y: y - 0.2, z: s * (depth / 2 - 0.45), rx: Math.PI / 2 + s * 0.35 });
  }
  instanced(g, new THREE.CylinderGeometry(0.12, 0.12, 0.12, 10), TILE, ends);
  instanced(g, new THREE.CylinderGeometry(0.075, 0.075, 1, 7), mat("#8a5a37"), rafters);
  for (let x = -len / 2; x <= len / 2; x += 0.25) { const y = prof(x, 0); ridge.push({ x, y: y + 0.14, z: 0 }); cap.push({ x, y: y + 0.36, z: 0 }); }
  instanced(g, box(0.27, 0.4, 0.34), TILE, ridge);
  instanced(g, box(0.27, 0.12, 0.4), SNOW, cap);
  for (const s of [-1, 1]) { // 박공벽
    const sh = new THREE.Shape(); sh.moveTo(-depth * 0.36, 0); sh.lineTo(depth * 0.36, 0); sh.lineTo(0, h * 0.86);
    const m = add(g, new THREE.ShapeGeometry(sh), mat("#d9c9ac", { side: THREE.DoubleSide }), s * (len / 2 - 0.55), 0.1, 0); m.rotation.y = Math.PI / 2;
  }
  return g;
}

function flakeTexture() {
  const c = document.createElement("canvas"); c.width = c.height = 32; const g = c.getContext("2d"), r = g.createRadialGradient(16, 16, 0, 16, 16, 16);
  r.addColorStop(0.3, "#fff"); r.addColorStop(1, "#fff0"); g.fillStyle = r; g.fillRect(0, 0, 32, 32); return new THREE.CanvasTexture(c);
}
function doorTexture() {
  const c = document.createElement("canvas"); c.width = 256; c.height = 256; const g = c.getContext("2d");
  g.fillStyle = "#fff0cf"; g.fillRect(0, 0, 256, 256); g.fillStyle = "#5d3823";
  g.fillRect(0, 0, 256, 12); g.fillRect(0, 244, 256, 12); g.fillRect(0, 200, 256, 8); g.fillRect(0, 208, 256, 36);
  for (const x of [0, 122, 244]) g.fillRect(x, 0, 12, 256);
  for (let x = 12; x < 256; x += 18) g.fillRect(x, 0, 3, 200);
  for (const y of [28, 40, 52, 96, 108, 120, 164, 176, 188]) g.fillRect(0, y, 256, 3);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
const doorTex = doorTexture();
const DOOR = new THREE.MeshStandardMaterial({ map: doorTex, emissive: "#ffb866", emissiveMap: doorTex, emissiveIntensity: 0.45, roughness: 1 });

// 돌담: x축을 따라 놓는다
function wall(len, h, sides = [1]) {
  const g = new THREE.Group(), stones = [], tiles = [], cols = ["#a39c90", "#8d8880", "#b3aa9b", "#7f7c78"];
  add(g, box(len, h, 0.42), mat("#b99f7c"), 0, h / 2, 0);
  for (let y = 0.2; y < h - 0.05; y += 0.3) for (let x = -len / 2 + 0.2; x < len / 2; x += 0.42) for (const s of sides)
    stones.push({ x: x + rnd(0.1, -0.1), y: y + rnd(0.04, -0.04), z: s * 0.19, sx: rnd(0.23, 0.16), sy: rnd(0.15, 0.11), sz: 0.1, ry: rnd(0.4, -0.4), rz: rnd(0.4, -0.4), c: cols[Math.floor(rnd(3.99))] });
  instanced(g, new THREE.IcosahedronGeometry(1, 0), mat("#ffffff", { flatShading: true }), stones);
  for (let x = -len / 2 + 0.12; x < len / 2; x += 0.3) for (const s of [-1, 1]) tiles.push({ x, y: h + 0.1, z: s * 0.22, rx: s * 1.05 });
  instanced(g, new THREE.CylinderGeometry(0.11, 0.13, 0.62, 8), TILE, tiles);
  const top = add(g, new THREE.CylinderGeometry(0.24, 0.24, len, 10), SNOW, 0, h + 0.2, 0); top.rotation.z = Math.PI / 2; top.scale.x = 0.8;
  return g;
}

function jar(s) {
  const g = new THREE.Group(), p = [[0, 0], [0.34, 0], [0.5, 0.3], [0.55, 0.6], [0.48, 0.88], [0.36, 1], [0.4, 1.05]].map(a => new THREE.Vector2(...a));
  add(g, new THREE.LatheGeometry(p, 20), mat("#5a2f1e", { roughness: 0.28 }));
  add(g, new THREE.CylinderGeometry(0.3, 0.46, 0.12, 20), mat("#4a2618", { roughness: 0.3 }), 0, 1.09, 0);
  const cap = add(g, new THREE.SphereGeometry(0.44, 18, 8, 0, 7, 0, Math.PI / 2), SNOW, 0, 1.13, 0); cap.scale.y = 0.5;
  g.scale.setScalar(s); return g;
}

function tree() {
  const g = new THREE.Group(), wood = mat("#4b3a30"), limbs = [], snow = [], fruit = [], up = new THREE.Vector3(0, 1, 0), e = new THREE.Euler();
  (function grow(p, dir, len, r, d) {
    const q = p.clone().addScaledVector(dir, len), mid = p.clone().lerp(q, 0.5);
    e.setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(up, dir));
    limbs.push({ x: mid.x, y: mid.y, z: mid.z, rx: e.x, ry: e.y, rz: e.z, sx: r, sy: len, sz: r });
    if (d < 4 && dir.y < 0.93) snow.push({ x: mid.x, y: mid.y + r * 0.8, z: mid.z, rx: e.x, ry: e.y, rz: e.z, sx: r * 0.8, sy: len * 0.9, sz: r * 0.8 });
    if (d === 0) { if (rnd() < 0.28) fruit.push({ x: q.x, y: q.y - 0.13, z: q.z, sx: 0.15, sy: 0.13, sz: 0.15 }); return; }
    for (let i = 0; i < (d > 3 ? 4 : 3); i++) {
      const n = dir.clone().multiplyScalar(0.75).add(new THREE.Vector3(rnd(1, -1), rnd(0.7, -0.1), rnd(1, -1)).normalize().multiplyScalar(0.85)).normalize();
      grow(q, n, len * rnd(0.85, 0.62), r * 0.6, d - 1);
    }
  })(new THREE.Vector3(), new THREE.Vector3(0.08, 1, 0).normalize(), 1.6, 0.24, 4);
  instanced(g, new THREE.CylinderGeometry(0.7, 1, 1, 6), wood, limbs);
  instanced(g, new THREE.CylinderGeometry(0.8, 1, 1, 6), SNOW, snow);
  instanced(g, new THREE.SphereGeometry(1, 10, 8), mat("#ee6a1c", { roughness: 0.4 }), fruit);
  return g;
}

function snowman() {
  const g = new THREE.Group(), coal = mat("#22201f");
  add(g, new THREE.SphereGeometry(0.62, 20, 16), SNOW, 0, 0.5, 0); add(g, new THREE.SphereGeometry(0.42, 20, 16), SNOW, 0, 1.3, 0);
  for (const s of [-1, 1]) { add(g, new THREE.SphereGeometry(0.05, 8, 8), coal, s * 0.14, 1.4, 0.38); const a = add(g, new THREE.CylinderGeometry(0.025, 0.035, 0.8, 5), DARK, s * 0.8, 1, 0); a.rotation.z = -s * 1; }
  const n = add(g, new THREE.ConeGeometry(0.055, 0.34, 8), mat("#e8742a"), 0, 1.28, 0.54); n.rotation.x = Math.PI / 2;
  const scarf = add(g, new THREE.TorusGeometry(0.33, 0.09, 8, 20), mat("#b3261e"), 0, 0.99, 0); scarf.rotation.x = Math.PI / 2;
  add(g, new THREE.CylinderGeometry(0.5, 0.5, 0.04, 24), coal, 0, 1.63, 0); add(g, new THREE.CylinderGeometry(0.22, 0.27, 0.42, 20), coal, 0, 1.84, 0); // 갓
  return g;
}

export const doors = []; // 대문 문짝 [모양, 방향]
function gate() { // 안쪽이 +z
  const g = new THREE.Group();
  for (const s of [-1, 1]) {
    add(g, box(0.34, 3, 0.34), WOOD, s * 1.6, 1.5, 0);
    const d = new THREE.Group(); d.position.set(s * 1.42, 0, 0); g.add(d); doors.push([d, s]);
    add(d, box(1.4, 2.6, 0.1), mat("#6d4128"), -s * 0.7, 1.35, 0).userData.keep = true;
    for (const y of [0.5, 1.35, 2.2]) add(d, box(1.4, 0.1, 0.15), DARK, -s * 0.7, y, 0).userData.keep = true;
    for (const z of [-0.09, 0.09]) add(d, new THREE.TorusGeometry(0.11, 0.022, 8, 18), mat("#c99a3f"), -s * 1.18, 1.3, z).userData.keep = true;
  }
  add(g, box(3.8, 0.3, 0.4), WOOD, 0, 2.9, 0);
  const r = roof(4.9, 2.6, 1, 0.25); r.position.y = 3.05; g.add(r); return g;
}
export const swing = k => doors.forEach(([d, s]) => { d.rotation.y = s * 1.45 * k; });

// ── 지도 ── x는 오른쪽, z는 화면 아래쪽
export const BOUNDS = { x0: -27, x1: 26.4, z0: -35.9, z1: 13 };
export const CIRCLES = []; // 둥근 장애물 { x, z, r }
export const BOXES = [];   // 벽과 네모난 가구
export const HOUSES = [], LAMPS = [], HIDES = {};
export const GATE_X = 27.5, GATE_Z = 7;
export const SPAWNS = [[-2, -5], [-9.8, -10.5], [4, -10], [-21, -0.6], [-21, 6], [21, -7.5], [20, -2], [-16, -31.5], [8, -31.5], [14, -31.5], [-25.5, -14], [22, -14], [0, -17], [-15, -20], [2, -26], [18, -24], [-24, -27], [-10, 9], [-25.6, 11], [8, 5.5]].map(([x, z]) => ({ x, z }));
export const FLOOR = 0.5;
export const inside = (x, z) => HOUSES.find(h => x > h.x0 && x < h.x1 && z > h.z0 && z < h.z1);
export function floorY(x, z) {
  let y = 0;
  for (const h of HOUSES) { const d = Math.max(h.x0 - 0.5 - x, x - h.x1 - 0.5, h.z0 - 0.5 - z, z - h.z1 - 0.5); if (d < 0.7) y = Math.max(y, FLOOR * (1 - THREE.MathUtils.smoothstep(d, 0, 0.7))); }
  return y;
}

const LOW = 0.8, H = 2.7, FRAME = mat("#6b412a");
// 집은 아래(base)와 뚜껑(lid)으로 나뉜다. 안에 들어가면 뚜껑이 들려 방이 보인다.
function house({ x0, z0, x1, z1, turn, roofH, floors, walls, posts }) {
  const h = { x0, z0, x1, z1, turn, base: new THREE.Group(), lid: new THREE.Group(), up: 0 }, F = FLOOR, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
  add(h.base, box(x1 - x0 + 1.8, F - 0.04, z1 - z0 + 1.8), STONE, cx, (F - 0.04) / 2, cz);
  for (const [a, b, c, d, color] of floors) {
    add(h.base, box(c - a, 0.06, d - b), mat(color), (a + c) / 2, F, (b + d) / 2);
    if (color === "#a8713f") for (let x = a + 0.4; x < c; x += 0.42) add(h.base, box(0.025, 0.02, d - b), DARK, x, F + 0.03, (b + d) / 2, false);
  }
  for (const [a, b, c, d, kind] of walls) { // [x, z, x, z, "door" | "wall" | "gap"]
    const along = a !== c, len = along ? c - a : d - b, x = (a + c) / 2, z = (b + d) / 2, W = (hh, t, m, y, g) => add(g, along ? box(len, hh, t) : box(t, hh, len), m, x, y, z);
    W(0.26, 0.24, WOOD, F + H - 0.08, h.lid);
    if (kind === "gap") continue;
    BOXES.push({ x0: a - (along ? 0 : 0.1), x1: c + (along ? 0 : 0.1), z0: b - (along ? 0.1 : 0), z1: d + (along ? 0.1 : 0) });
    W(LOW, 0.16, kind === "door" ? FRAME : PLASTER, F + LOW / 2, h.base); W(0.09, 0.22, WOOD, F + LOW, h.base);
    W(H - LOW, 0.16, PLASTER, F + (H + LOW) / 2, h.lid);
    if (kind === "door") for (let k = 0, n = Math.round(len / 2.5); k < n; k++) for (const s of [-1, 1]) {
      const o = (k + 0.5) * len / n, m = add(h.lid, new THREE.PlaneGeometry(1.95, 2.1), DOOR, along ? a + o : x + s * 0.13, F + 1.2, along ? z + s * 0.13 : b + o, false);
      m.rotation.y = along ? (s > 0 ? 0 : Math.PI) : s * Math.PI / 2;
    }
  }
  for (const [x, z] of posts) { add(h.base, new THREE.CylinderGeometry(0.16, 0.18, LOW, 10), WOOD, x, F + LOW / 2, z); add(h.lid, new THREE.CylinderGeometry(0.15, 0.16, H - LOW, 10), WOOD, x, F + (H + LOW) / 2, z); }
  const w = turn ? z1 - z0 : x1 - x0, d = turn ? x1 - x0 : z1 - z0, r = roof(w + 2.2, d + 2.7, roofH, 0.55); r.position.set(cx, F + H - 0.05, cz); if (turn) r.rotation.y = Math.PI / 2;
  h.lid.add(r); HOUSES.push(h); return h;
}

function screenTexture() { // 병풍: 산수와 해
  const c = document.createElement("canvas"); c.width = 640; c.height = 256; const g = c.getContext("2d");
  g.fillStyle = "#f3e7cc"; g.fillRect(0, 0, 640, 256); g.fillStyle = "#c8402f"; g.beginPath(); g.arc(470, 66, 26, 0, 7); g.fill();
  for (const [y, col, a] of [[120, "#a9bfc4", 46], [160, "#6f939b", 38], [205, "#3f6a6b", 26]]) { g.fillStyle = col; g.beginPath(); g.moveTo(0, 256); for (let x = 0; x <= 640; x += 8) g.lineTo(x, y - Math.abs(Math.sin(x * 0.013 + y)) * a - Math.sin(x * 0.05 + y) * 7); g.lineTo(640, 256); g.fill(); }
  g.fillStyle = "#7c2320"; for (let i = 0; i <= 8; i++) g.fillRect(i * 80 - 3, 0, 6, 256); g.fillRect(0, 0, 640, 9); g.fillRect(0, 247, 640, 9);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
const LACQ = mat("#6a2f1c"), BRASS = mat("#c99a3f");
function table(w, d, dishes) {
  const g = new THREE.Group(); add(g, box(w, 0.09, d), LACQ, 0, 0.5, 0); add(g, box(w - 0.12, 0.03, d - 0.12), mat("#8a4527"), 0, 0.55, 0);
  for (const a of [-1, 1]) for (const b of [-1, 1]) add(g, box(0.1, 0.48, 0.1), LACQ, a * (w / 2 - 0.12), 0.24, b * (d / 2 - 0.12));
  for (const [x, z, r, col, tall] of dishes) {
    add(g, new THREE.CylinderGeometry(r, r * 0.7, 0.09, 16), mat("#f8f6ef"), x, 0.61, z); 
    if (tall) for (let i = 0; i < 4; i++) add(g, new THREE.SphereGeometry(r * 0.42, 10, 8), mat(col), x + (i < 3 ? Math.cos(i * 2.1) * r * 0.4 : 0), 0.73 + (i === 3 ? r * 0.55 : 0), z + (i < 3 ? Math.sin(i * 2.1) * r * 0.4 : 0));
    else add(g, new THREE.CylinderGeometry(r * 0.82, r * 0.82, 0.04, 16), mat(col), x, 0.655, z);
  }
  return g;
}

const ONDOL = "#e3bf74", MARU = "#a8713f", EARTH = "#a58a6c";
export function buildYard(scene) {
  const geo = new THREE.PlaneGeometry(170, 170, 170, 170); geo.rotateX(-Math.PI / 2); const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i), road = x > 20 ? THREE.MathUtils.smoothstep(Math.abs(z - GATE_Z), 4, 9) : 1, out = Math.max(0, x - 29, -29 - x, z - 15.5, -38.5 - z);
    p.setY(i, noise(x * 0.5, z * 0.5) * 0.05 - 0.05 + Math.min(out * 0.12, 1.5) * (1 + noise(x * 0.2, z * 0.2)) * road);
  }
  geo.computeVertexNormals(); add(scene, geo, SNOW, 0, 0, 0, false);
  const still = new THREE.Group(); scene.add(still);
  const put = (o, x, z, ry = 0, y = 0) => { o.position.set(x, y, z); o.rotation.y = ry; still.add(o); return o; };
  const round = (x, z, r) => CIRCLES.push({ x, z, r }), rect = (x, z, w, d) => BOXES.push({ x0: x - w / 2, x1: x + w / 2, z0: z - d / 2, z1: z + d / 2 });
  const F = FLOOR + 0.03, B = (w, h, d, c, x, y, z) => add(still, box(w, h, d), typeof c === "string" ? mat(c) : c, x, y, z);
  // 벽 한 줄: 같은 줄 위의 점과 종류를 차례로 적는다
  const rowX = (z, x, ...rest) => { const out = []; for (let i = 0; i < rest.length; i += 2) { out.push([x, z, rest[i + 1], z, rest[i]]); x = rest[i + 1]; } return out; };
  const rowZ = (x, z, ...rest) => { const out = []; for (let i = 0; i < rest.length; i += 2) { out.push([x, z, x, rest[i + 1], rest[i]]); z = rest[i + 1]; } return out; };
  const ends = walls => { const m = new Map(); for (const [a, b, c, d] of walls) for (const [x, z] of [[a, b], [c, d]]) m.set(x + "," + z, [x, z]); return [...m.values()]; };
  const build = o => { const h = house({ ...o, posts: ends(o.walls).concat(o.more || []) }); scene.add(h.base, h.lid); return h; };

  // 안채: 안방 | 대청마루 | 건넌방 | 옷방
  const part = (x, n = -14, f = -7.5) => rowZ(x, n, "wall", n + 2, "gap", n + 4.3, "door", f);
  const main = build({ x0: -13.5, z0: -14, x1: 11.5, z1: -7.5, roofH: 2.6, floors: [[-13.5, -14, -6, -7.5, ONDOL], [-6, -14, 1.5, -7.5, MARU], [1.5, -14, 6.5, -7.5, ONDOL], [6.5, -14, 11.5, -7.5, "#d8b98c"]], more: [[-3.5, -7.5], [-1, -7.5]],
    walls: [...rowX(-7.5, -13.5, "door", -11, "gap", -8.5, "door", -6, "gap", 1.5, "gap", 4, "door", 6.5, "door", 9, "gap", 11.5), ...rowX(-14, -13.5, "wall", -8.5, "gap", -6, "wall", -2, "gap", 0.6, "wall", 9.2, "gap", 11.5),
      ...rowZ(-13.5, -14, "wall", -7.5), ...rowZ(11.5, -14, "wall", -11.7, "gap", -9.5, "wall", -7.5), ...part(-6), ...part(1.5), ...part(6.5)] });
  // 사랑채(왼쪽): 부엌 | 식당 | 사랑방
  const cross = (z, a, b) => rowX(z, a, "wall", a + 1.8, "gap", a + 4.1, "wall", b);
  const west = build({ x0: -24, z0: -6, x1: -18, z1: 9, turn: true, roofH: 2.1, floors: [[-24, -6, -18, -1, EARTH], [-24, -1, -18, 4, MARU], [-24, 4, -18, 9, ONDOL]],
    walls: [...rowZ(-18, -6, "wall", -3.5, "gap", -1, "door", 1.5, "gap", 4, "door", 6.5, "gap", 9), ...rowZ(-24, -6, "wall", 9), ...cross(-6, -24, -18), ...cross(-1, -24, -18), ...cross(4, -24, -18), ...rowX(9, -24, "door", -18)] });
  // 행랑채(오른쪽): 놀이방 | 손님방
  const east = build({ x0: 18, z0: -10, x1: 24, z1: 0, turn: true, roofH: 2.1, floors: [[18, -10, 24, -5, "#cfa877"], [18, -5, 24, 0, ONDOL]],
    walls: [...rowZ(18, -10, "door", -7.5, "gap", -2.5, "door", 0), ...rowZ(24, -10, "wall", 0), ...cross(-10, 18, 24), ...cross(-5, 18, 24), ...rowX(0, 18, "door", 24)], more: [[18, -5]] });
  // 뒷마당: 곳간, 별당(찜질방 | 서재)
  const barn = build({ x0: -20, z0: -34.5, x1: -12.5, z1: -29.5, roofH: 1.8, floors: [[-20, -34.5, -12.5, -29.5, EARTH]],
    walls: [...rowX(-29.5, -20, "wall", -17.5, "gap", -15, "wall", -12.5), ...rowX(-34.5, -20, "wall", -12.5), ...rowZ(-20, -34.5, "wall", -29.5), ...rowZ(-12.5, -34.5, "wall", -33.2, "gap", -30.8, "wall", -29.5)] });
  const annex = build({ x0: 5, z0: -35, x1: 17.5, z1: -29.5, roofH: 1.9, floors: [[5, -35, 10, -29.5, "#b07c4c"], [10, -35, 17.5, -29.5, MARU]],
    walls: [...rowX(-29.5, 5, "door", 7.5, "gap", 10, "door", 12.5, "gap", 15, "door", 17.5), ...rowX(-35, 5, "wall", 17.5), ...rowZ(5, -35, "wall", -33.4, "gap", -31.2, "wall", -29.5), ...rowZ(10, -35, "wall", -33.6, "gap", -31.3, "wall", -29.5), ...rowZ(17.5, -35, "wall", -33.4, "gap", -31.2, "wall", -29.5)] });
  for (const [x, y, z, i] of [[-9.8, 2.6, -10.5, 24], [-2.2, 2.6, -10.5, 26], [4, 2.6, -10.5, 20], [9, 2.6, -10.5, 20], [-21, 2.4, -3.5, 22], [-21, 2.4, 1.5, 20], [-21, 2.4, 6.5, 20], [21, 2.4, -7.5, 20], [21, 2.4, -2.5, 16], [-16.2, 2.3, -32, 16], [7.5, 2.2, -32.3, 24], [13.8, 2.3, -32.3, 20]]) LAMPS.push({ x, y, z, i });
  for (const [x, z, t] of [[-9.75, -6.2], [-4.75, -6.2], [-2.25, -6.2], [0.25, -6.2], [2.75, -6.2], [10.25, -6.2], [-16.7, -2.25, 1], [-16.7, 2.75, 1], [-16.7, 7.75, 1], [16.7, -6.2, 1], [16.7, -3.8, 1], [-16.25, -28.2], [8.75, -28.2], [13.75, -28.2], [-7.25, -15.3], [-0.7, -15.3]]) add(still, t ? box(0.6, 0.26, 1.5) : box(1.5, 0.26, 0.6), STONE, x, 0.13, z);

  const dish = { rice: "#fbf8f0", o: "#e7862c", r: "#c8402f", y: "#e9c356", g: "#8fae5a", p: "#dfe3a0", b: "#c98a3a" };
  const quilts = (x, z, n = 5, y = F + 1.32) => ["#cf3b52", "#f0c23c", "#3f8f6b", "#e58aa5", "#3d62a8"].slice(0, n).forEach((c, i) => { const q = add(still, new THREE.CapsuleGeometry(0.13, 1.9, 6, 12), mat(c), x, y + i * 0.21, z); q.rotation.z = Math.PI / 2; q.scale.z = 2.2; });
  const shelf = (x, z, w, ry = 0) => { const g = put(new THREE.Group(), x, z, ry, F), cs = ["#e8dcc0", "#c9b48a", "#5b7a94", "#a8543f", "#6b8a5a", "#d9a84e"]; add(g, box(w, 1.7, 0.1), LACQ, 0, 0.85, -0.2); for (const y of [0.03, 0.57, 1.12, 1.68]) add(g, box(w, 0.07, 0.5), LACQ, 0, y, 0); for (const a of [-1, 1]) add(g, box(0.08, 1.7, 0.5), LACQ, a * w / 2, 0.85, 0); for (let r = 0; r < 3; r++) for (let q = -w / 2 + 0.16; q < w / 2 - 0.1; q += 0.13) if (rnd() < 0.85) add(g, box(0.1, rnd(0.42, 0.28), 0.3), mat(cs[Math.floor(rnd(5.99))]), q, 0.27 + r * 0.545, 0.05); };
  const cushion = (x, z, c) => { const q = add(still, new THREE.CylinderGeometry(0.42, 0.45, 0.12, 20), mat(c), x, F + 0.06, z); return q; };

  // 안방
  const scr = add(scene, new THREE.PlaneGeometry(4.4, 1.7), new THREE.MeshStandardMaterial({ map: screenTexture(), roughness: 0.9 }), -11, F + 0.85, -13.75); scr.userData.keep = true;
  B(3.6, 0.16, 1.2, "#a8323f", -11, F + 0.08, -12.9); B(3.7, 0.1, 0.16, BRASS, -11, F + 0.08, -12.25); rect(-11, -13, 3.8, 1.6);
  put(table(1.7, 1.1, [[-0.5, 0, 0.23, dish.rice], [0.5, 0, 0.23, dish.rice], [0, -0.28, 0.16, "#b8412c"]]), -12.3, -9.2, 0, F); rect(-12.3, -9.2, 1.7, 1.1);
  // 대청
  put(table(3, 1.2, [[-1.1, -0.2, 0.24, dish.o, 1], [-0.5, -0.2, 0.24, dish.r, 1], [0.15, -0.2, 0.24, dish.p, 1], [0.8, -0.2, 0.26, dish.y], [-0.8, 0.3, 0.22, dish.b], [-0.1, 0.32, 0.22, dish.g], [0.6, 0.3, 0.22, dish.rice]]), -2.2, -9.7, 0, F); rect(-2.2, -9.7, 3, 1.2); cushion(-3, -10.75, "#7a3a55");
  B(1.5, 1, 0.7, LACQ, -4.6, F + 0.5, -13.5); rect(-4.6, -13.5, 1.6, 0.9); for (const x of [-4.95, -4.25]) { const v = add(still, new THREE.LatheGeometry([[0, 0], [0.13, 0], [0.24, 0.25], [0.16, 0.46], [0.1, 0.55], [0.13, 0.6]].map(a => new THREE.Vector2(...a)), 18), mat("#e4eef0"), x, F + 1, -13.5); v.scale.setScalar(1); }
  // 건넌방
  B(2.6, 1.2, 0.7, LACQ, 4, F + 0.6, -13.5); rect(4, -13.5, 2.6, 0.8); quilts(4, -13.45); B(1.1, 0.4, 0.7, LACQ, 5.7, F + 0.2, -8.4); rect(5.7, -8.4, 1.1, 0.8); B(0.5, 0.03, 0.35, "#dfe6ee", 5.7, F + 0.42, -8.4);
  // 옷방: 옷걸이와 거울
  B(1.9, 0.05, 0.05, BRASS, 9.2, F + 1.35, -10.4); for (const a of [-1, 1]) { B(0.05, 1.35, 0.05, BRASS, 9.2 + a * 0.95, F + 0.67, -10.4); B(0.08, 0.05, 0.7, BRASS, 9.2 + a * 0.95, F + 0.03, -10.4); }
  ["#b3261e", "#e7b93c", "#2f6b5e", "#d97b9c", "#34508a", "#f1ead9", "#7d5aa0"].forEach((c, i) => { const q = add(still, new THREE.CylinderGeometry(0.09, 0.2, 0.95, 10), mat(c), 8.45 + i * 0.25, F + 0.82, -10.4); q.scale.z = 1.6; q.scale.x = 0.7; }); rect(9.2, -10.4, 2, 0.7);
  B(0.1, 1.5, 0.9, BRASS, 6.75, F + 0.8, -8.5); B(0.04, 1.36, 0.76, "#cfe4ee", 6.82, F + 0.8, -8.5);
  // 부엌
  B(1.3, 0.8, 3.2, "#b59a7a", -23.2, F + 0.4, -3.6); rect(-23.2, -3.6, 1.5, 3.2);
  for (const z of [-4.5, -2.8]) { add(still, new THREE.SphereGeometry(0.5, 18, 10, 0, 7, 0, Math.PI / 2), mat("#2a2a2c"), -23.2, F + 0.8, z).scale.y = 0.45; add(still, new THREE.SphereGeometry(0.08, 8, 8), mat("#2a2a2c"), -23.2, F + 1.06, z); B(0.05, 0.36, 0.45, "#ff8a2a", -22.53, F + 0.24, z); }
  B(1.5, 0.75, 0.7, LACQ, -18.9, F + 0.37, -5.4); rect(-18.9, -5.4, 1.6, 0.9); [dish.y, dish.b, dish.o].forEach((c, i) => { for (let k = 0; k < 4; k++) add(still, new THREE.CylinderGeometry(0.18, 0.18, 0.035, 14), mat(c), -19.35 + i * 0.45, F + 0.78 + k * 0.04, -5.4 + (k % 2) * 0.04); });
  // 식당
  put(table(3.2, 1.3, [[-1.2, 0.3, 0.24, dish.rice], [-0.4, 0.32, 0.24, dish.rice], [0.45, 0.32, 0.24, dish.rice], [1.2, 0.3, 0.24, dish.rice], [-0.9, -0.28, 0.25, dish.y], [-0.2, -0.2, 0.28, dish.r], [0.5, -0.28, 0.25, dish.g], [1.15, -0.28, 0.22, dish.o, 1]]), -21.3, 1.6, 0, F); rect(-21.3, 1.6, 3.2, 1.3); [["#b3455a", -22.3, 0.6], ["#4f7a8a", -20.5, 0.6], ["#d9a84e", -22, 2.65], ["#6f8f5a", -20.6, 2.65]].forEach(([c, x, z]) => cushion(x, z, c));
  // 사랑방: 바둑판과 책장
  B(1, 0.36, 1, "#d9a85a", -21.6, F + 0.2, 6.5); rect(-21.6, 6.5, 1.1, 1.1); for (let i = 0; i < 26; i++) add(still, new THREE.SphereGeometry(0.045, 8, 6), mat(i % 2 ? "#1d1d20" : "#f8f6f0"), -22 + Math.floor(rnd(8.9)) * 0.1, F + 0.39, 6.1 + Math.floor(rnd(8.9)) * 0.1).scale.y = 0.5;
  shelf(-23.65, 7.6, 2.4, Math.PI / 2); rect(-23.6, 7.7, 0.8, 2.8); cushion(-22.7, 6.5, "#58708c");
  // 놀이방: 양탄자, 텔레비전, 블록
  add(still, new THREE.CylinderGeometry(1.5, 1.5, 0.03, 32), mat("#5aa7b8"), 21, F + 0.02, -7.4); add(still, new THREE.CylinderGeometry(1.1, 1.1, 0.035, 32), mat("#f3d36b"), 21, F + 0.025, -7.4);
  B(0.5, 0.45, 1.6, LACQ, 23.6, F + 0.22, -6.7); B(0.08, 0.85, 1.4, "#17181c", 23.55, F + 0.92, -6.7); add(scene, box(0.02, 0.72, 1.26), new THREE.MeshStandardMaterial({ color: "#3d8fe0", emissive: "#2f7fe0", emissiveIntensity: 0.9 }), 23.5, F + 0.92, -6.7, false); rect(23.55, -6.7, 0.7, 1.7);
  [["#d8352a", 18.7, -9.5], ["#f2b632", 19.1, -9.4], ["#2d5fa8", 18.9, -9.45, 1], ["#2f8f5b", 18.6, -5.6], ["#e27aa0", 23.4, -5.5]].forEach(([c, x, z, u]) => B(0.34, 0.34, 0.34, c, x, F + 0.17 + (u ? 0.34 : 0), z));
  // 손님방: 이부자리
  B(1.4, 0.14, 2.4, "#f3ead6", 22.9, F + 0.07, -1.5); const cover = add(still, new THREE.CapsuleGeometry(0.55, 0.75, 8, 18), mat("#6f8fc4"), 22.9, F + 0.2, -1.05); cover.rotation.x = Math.PI / 2; cover.scale.z = 0.62; B(0.8, 0.16, 0.36, "#e58aa5", 22.9, F + 0.2, -2.5); rect(22.9, -1.5, 1.5, 2.6); quilts(18.9 + 0.4, -0.45, 3, F + 0.18); rect(19.3, -0.45, 2.3, 0.7);
  // 곳간: 쌀가마와 항아리
  for (const [x, y, z] of [[-13.2, 0, -30.2], [-13.9, 0, -30.2], [-13.5, 0.42, -30.2], [-15.2, 0, -34], [-14.4, 0, -34]]) { const q = add(still, new THREE.CapsuleGeometry(0.26, 0.5, 6, 14), mat("#d9bf86"), x, F + 0.26 + y, z); q.rotation.x = Math.PI / 2; } rect(-13.55, -30.2, 1.5, 0.9); rect(-14.8, -34, 1.4, 0.9);
  for (const [x, z, q] of [[-16.9, -33.9, 0.8], [-19.5, -30.4, 0.75]]) { const o = jar(q); o.position.set(x, F, z); still.add(o); round(x, z, 0.5); }
  // 찜질방: 달군 돌, 달걀과 식혜
  for (let i = 0; i < 16; i++) add(still, new THREE.IcosahedronGeometry(rnd(0.3, 0.2), 0), mat(["#6d6660", "#8b5b45", "#a3603f"][i % 3]), 5.9 + rnd(0.9, -0.4), F + 0.16 + Math.floor(i / 8) * 0.24, -34.3 + rnd(0.5, -0.3)); rect(6.1, -34.3, 1.8, 1.2);
  for (const [x, z] of [[7.2, -30.4], [6, -30.4]]) B(0.6, 0.16, 0.24, "#8a5a37", x, F + 0.08, z); add(still, new THREE.CylinderGeometry(0.34, 0.34, 0.05, 20), mat("#c9a36a"), 9.2, F + 0.03, -34.1); for (let i = 0; i < 4; i++) add(still, new THREE.SphereGeometry(0.075, 10, 8), mat("#b9784c"), 9.1 + (i % 2) * 0.16, F + 0.12, -34.2 + (i >> 1) * 0.16);
  // 서재
  shelf(12, -34.55, 2.6); shelf(14.8, -34.55, 2.6); rect(13.4, -34.6, 5.6, 0.8); B(1.5, 0.08, 0.75, LACQ, 11.4, F + 0.5, -30.3); for (const a of [-1, 1]) B(0.08, 0.5, 0.6, LACQ, 11.4 + a * 0.65, F + 0.25, -30.3); B(0.5, 0.03, 0.34, "#c5ccd4", 11.4, F + 0.56, -30.2); rect(11.4, -30.3, 1.6, 0.9);

  // 숨을 곳 (흔들려야 해서 따로 둔다)
  const hide = (id, x, z, ox, oz, make) => { const g = new THREE.Group(); make(g); g.position.set(x, F, z); scene.add(g); bake(g); HIDES[id] = { g, x: ox, z: oz }; };
  hide("tkd", 7.9, -13.4, 7.9, -12.3, g => { add(g, box(2, 1.9, 0.8), mat("#8a4a2a"), 0, 0.95, 0); for (const a of [-1, 1]) { add(g, box(0.92, 1.7, 0.05), mat("#a5623a"), a * 0.48, 0.95, 0.41); add(g, new THREE.SphereGeometry(0.05, 8, 8), BRASS, a * 0.09, 0.95, 0.47); } }); rect(7.9, -13.4, 2.1, 1);
  hide("dino", 23.2, -9.3, 22.2, -8.6, g => { add(g, box(1.3, 0.8, 1), mat("#e5674f"), 0, 0.4, 0); add(g, box(1.4, 0.12, 1.1), mat("#f3d36b"), 0, 0.86, 0); for (const a of [-1, 1]) add(g, new THREE.SphereGeometry(0.13, 12, 10), mat("#fff"), a * 0.3, 0.45, 0.5); }); rect(23.2, -9.3, 1.5, 1.2);
  hide("ninja", -18.8, -33.6, -17.9, -32.4, g => { for (const [x, y, z] of [[-0.6, 0, 0], [0, 0, 0], [0.6, 0, 0], [-0.3, 0.42, 0], [0.3, 0.42, 0], [0, 0.84, 0]]) { const q = add(g, new THREE.CapsuleGeometry(0.27, 0.6, 6, 14), mat("#d9bf86"), x, 0.27 + y, z); q.rotation.x = Math.PI / 2; } }); rect(-18.8, -33.6, 1.9, 1.3);

  // 담과 대문
  put(wall(41.7, 1.7, [-1, 1]), GATE_X, -15.6, Math.PI / 2); put(wall(5.4, 1.7, [-1, 1]), GATE_X, 11.4, Math.PI / 2); put(gate(), GATE_X, GATE_Z, -Math.PI / 2);
  put(wall(51, 1.7), -27.9, -11.4, Math.PI / 2); put(wall(55.4, 1.7), -0.2, -36.8); put(wall(55.4, 0.75), -0.2, 14.1);

  // 뒷마당: 장독대, 텃밭, 그네, 대나무
  const j = put(new THREE.Group(), -5.5, -32.2); round(-5.5, -32.2, 2.3);
  add(j, new THREE.CylinderGeometry(2.2, 2.3, 0.3, 10), STONE, 0, 0.15, 0); add(j, new THREE.CylinderGeometry(2.1, 2.18, 0.08, 10), SNOW, 0, 0.33, 0);
  for (const [x, z, q] of [[-1.1, -0.9, 1.15], [0.1, -1.2, 1.3], [1.2, -0.6, 1.1], [-1.3, 0.3, 0.85], [-0.3, 0, 0.95], [0.75, 0.5, 0.8], [-0.7, 1.15, 0.65], [0.25, 1.35, 0.6], [1.45, 0.6, 0.6]]) { const o = jar(q); o.position.set(x, 0.33, z); j.add(o); }
  B(3.4, 0.2, 2, "#6b4a34", -22.5, 0.1, -20.6); for (let i = 0; i < 10; i++) { const x = -23.8 + (i % 5) * 0.65, z = -21 + (i >> 2 > 1 ? 1 : i > 4 ? 1 : 0) * 0.85; add(still, new THREE.IcosahedronGeometry(0.24, 1), mat("#8fb56a"), x, 0.3, z); add(still, new THREE.SphereGeometry(0.2, 10, 6), SNOW, x, 0.43, z).scale.y = 0.5; } rect(-22.5, -20.6, 3.4, 2);
  for (const a of [-1, 1]) { B(0.16, 3, 0.16, WOOD, 1.6 + a * 1.1, 1.5, -33.6); B(0.03, 2.3, 0.03, "#d9c9a0", 1.6 + a * 0.32, 1.75, -33.6); round(1.6 + a * 1.1, -33.6, 0.2); } B(2.6, 0.16, 0.16, WOOD, 1.6, 2.95, -33.6); B(0.8, 0.07, 0.35, LACQ, 1.6, 0.6, -33.6); round(1.6, -33.6, 0.45);
  for (const [x, z, w] of [[-9.5, -21.2, 3.6], [3.4, -23.6, 3.6], [13.6, -20.6, 3.2]]) { // 눈싸움하던 눈담: 낮아서 뒤에 있는 사람도 보인다
    for (let i = 0; i < 9; i++) { const q = add(still, new THREE.SphereGeometry(0.42, 12, 8), SNOW, x + (i / 8 - 0.5) * (w - 0.5), 0.2 + (i % 2) * 0.16, z); q.scale.y = 1.05; } rect(x, z, w, 0.8);
    for (let i = 0; i < 3; i++) add(still, new THREE.SphereGeometry(0.17, 10, 8), SNOW, x + w / 2 + 0.35 + (i % 2) * 0.3, 0.15 + (i >> 1) * 0.24, z + 0.1);
  }
  const stalks = [], leaves = []; for (let i = 0; i < 90; i++) { const x = rnd(26, -27), z = rnd(-37.3, -39.6), h = rnd(6.5, 4.2); stalks.push({ x, y: h / 2, z, sy: h, rz: rnd(0.08, -0.08) }); for (let k = 0; k < 4; k++) leaves.push({ x: x + rnd(0.5, -0.5), y: h - rnd(2.2, 0.1), z: z + rnd(0.5, -0.5), sx: 0.5, sy: 0.12, sz: 0.3, ry: rnd(6), rz: rnd(0.6, -0.6) }); }
  instanced(scene, new THREE.CylinderGeometry(0.06, 0.08, 1, 6), mat("#7fa35a"), stalks); instanced(scene, new THREE.IcosahedronGeometry(1, 0), mat("#5f8f4c"), leaves);
  const logs = []; for (let y = 0; y < 5; y++) for (let i = 0; i < 9 - y; i++) logs.push({ x: -23.3 + (i + y / 2) * 0.32, y: 0.16 + y * 0.28, z: -10.5, rx: Math.PI / 2, c: ["#8a6242", "#9b7250", "#75512f"][(i + y) % 3] });
  instanced(scene, new THREE.CylinderGeometry(0.155, 0.155, 1.2, 9), mat("#ffffff"), logs); rect(-22, -10.5, 3, 1.2);

  // 앞마당: 우물, 평상, 감나무, 눈사람, 디딤돌
  const well = put(new THREE.Group(), 12.4, 1.4); round(12.4, 1.4, 1.15);
  for (let k = 0; k < 3; k++) for (let i = 0; i < 12; i++) { const a = (i + k / 2) * Math.PI / 6, q = add(well, box(0.52, 0.28, 0.32), mat(["#a39c90", "#8d8880", "#b3aa9b"][(i + k) % 3]), Math.sin(a) * 0.95, 0.15 + k * 0.29, Math.cos(a) * 0.95); q.rotation.y = a; }
  add(well, new THREE.CylinderGeometry(0.8, 0.8, 0.05, 20), mat("#2b4a5e"), 0, 0.5, 0, false); for (const a of [-1, 1]) add(well, box(0.14, 2.4, 0.14), WOOD, a * 1.05, 1.2, 0); const wr = roof(2.9, 1.7, 0.6, 0.15); wr.position.y = 2.4; well.add(wr); add(well, new THREE.CylinderGeometry(0.2, 0.16, 0.3, 12), WOOD, 0, 1.3, 0);
  const ps = put(new THREE.Group(), 8, 9.4); add(ps, box(3, 0.12, 2), mat("#a06a3c"), 0, 0.5, 0); add(ps, box(2.9, 0.1, 1.9), SNOW, 0, 0.6, 0); for (const a of [-1, 1]) for (const c of [-1, 1]) add(ps, box(0.16, 0.5, 0.16), WOOD, a * 1.3, 0.25, c * 0.8); rect(8, 9.4, 3, 2);
  for (const [x, z, a] of [[-7.5, 3.6, 0], [-13, 10.4, 4], [23.4, -34.6, 2], [-25.2, -34.4, 1]]) { put(tree(), x, z, a); round(x, z, 0.6); }
  put(snowman(), 5.4, 2.6, -0.2); round(5.4, 2.6, 0.8);
  for (let i = 0; i < 15; i++) { const k = i / 14, x = 25.4 - k * 27, z = 7 - Math.sin(k * 1.57) * 11.4; const q = add(still, new THREE.CylinderGeometry(0.5, 0.52, 0.06, 9), mat("#aaa69f"), x, 0.03, z + (i % 2) * 0.35); q.scale.x = 1.25; }
  for (const [x, z, q] of [[-7.5, 3.6, 0.9], [-13, 10.4, 0.9], [23.4, -34.6, 0.9], [-25.2, -34.4, 0.9], [27, -12, 1.3], [27, 1.4, 1], [-9, 13.6, 1.3], [1.5, 13.8, 1.1], [15, 13.6, 1.4], [-26.5, 12.8, 1.4], [26, -29, 1.3], [-27, -8, 1], [-9.6, -36, 1.2]]) { const m = add(still, new THREE.SphereGeometry(q, 18, 10), SNOW, x, -0.08, z); m.scale.y = 0.36; }
  B(0.7, 5.6, 0.7, "#a5674a", -25, 2.8, -4); B(0.9, 0.2, 0.9, TILE, -25, 5.7, -4); B(0.8, 0.12, 0.8, SNOW, -25, 5.86, -4); rect(-25, -4, 0.9, 0.9);
  bake(still);
  // 처마 끝 청사초롱
  for (const x of [-6, -3.5, -1, 1.5]) { const g = new THREE.Group(); g.position.set(x, F + 2.05, -6.75); main.lid.add(g); add(g, new THREE.CylinderGeometry(0.17, 0.17, 0.24, 14), new THREE.MeshStandardMaterial({ color: "#d63a2e", emissive: "#ff5a30", emissiveIntensity: 0.7 }), 0, 0.12, 0, false).userData.keep = true; add(g, new THREE.CylinderGeometry(0.17, 0.17, 0.24, 14), new THREE.MeshStandardMaterial({ color: "#2f57a8", emissive: "#3f7be0", emissiveIntensity: 0.55 }), 0, -0.12, 0, false).userData.keep = true; add(g, box(0.02, 0.5, 0.02), DARK, 0, 0.45, 0); }
  for (const h of HOUSES) { bake(h.base); bake(h.lid); }

  // 바깥: 눈 덮인 소나무와 산
  const trunks = [], leaf = [], tops = [];
  for (let i = 0; i < 120; i++) {
    const a = rnd(Math.PI * 1.15, -Math.PI * 0.2), d = rnd(62, 38), x = Math.cos(a) * d, z = -Math.sin(a) * d - 3 - 10 * Math.max(0, Math.sin(a)), q = rnd(1.8, 1); if (x > 26 && Math.abs(z - GATE_Z) < 6) continue;
    trunks.push({ x, y: 1.5 * q, z, s: q });
    for (let k = 0; k < 3; k++) { const y = (2.2 + k * 1.05) * q, w = 1.55 - k * 0.4; leaf.push({ x, y, z, sx: w * q, sy: 1.5 * q, sz: w * q, ry: k }); tops.push({ x, y: y + 0.24 * q, z, sx: w * 0.78 * q, sy: 1.15 * q, sz: w * 0.78 * q, ry: k }); }
  }
  instanced(scene, new THREE.CylinderGeometry(0.14, 0.2, 3, 6), DARK, trunks); instanced(scene, new THREE.ConeGeometry(1, 1, 8), mat("#3d5b4e"), leaf); instanced(scene, new THREE.ConeGeometry(1, 1, 8), SNOW, tops);
  for (const [x, z, q, h, c] of [[-46, -86, 34, 15, "#b9c9e4"], [-12, -104, 42, 23, "#a9bcdb"], [26, -98, 34, 18, "#b4c5e0"], [58, -84, 34, 14, "#c3d0e6"]]) {
    const hill = new THREE.SphereGeometry(1, 40, 24), a = hill.attributes.position;
    for (let i = 0; i < a.count; i++) { const k = 1 + noise(a.getX(i) * 5 + x, a.getZ(i) * 5 + a.getY(i) * 4) * 0.13; a.setXYZ(i, a.getX(i) * q * k, a.getY(i) * h * k, a.getZ(i) * q * 0.5 * k); }
    hill.computeVertexNormals(); add(scene, hill, mat(c), x, -2, z, false);
  }

  const smoke = [], sg = new THREE.SphereGeometry(0.4, 10, 8);
  for (let i = 0; i < 9; i++) { const m = new THREE.Mesh(sg, new THREE.MeshBasicMaterial({ color: "#fff6ea", transparent: true, depthWrite: false })); m.userData.t = i / 9; scene.add(m); smoke.push(m); }
  const N = 420, fp = new Float32Array(N * 3); for (let i = 0; i < N; i++) { fp[i * 3] = rnd(17, -17); fp[i * 3 + 1] = rnd(14); fp[i * 3 + 2] = rnd(14, -14); }
  const fg = new THREE.BufferGeometry(); fg.setAttribute("position", new THREE.BufferAttribute(fp, 3));
  const snow = new THREE.Points(fg, new THREE.PointsMaterial({ map: flakeTexture(), color: "#ffffff", size: 0.16, transparent: true, depthWrite: false })); snow.frustumCulled = false; scene.add(snow);
  const lights = [0, 1, 2].map(() => { const l = new THREE.PointLight("#ffbf78", 20, 8); scene.add(l); return l; }); // 가까운 방 셋만 켠다
  let t = 0;
  return (dt, at, eye = at) => { // at: 주인공 자리(지붕을 열 곳), eye: 보고 있는 곳
    t += dt;
    for (const h of HOUSES) { // 안에 있거나 집 뒤에 가려지면 지붕을 든다
      const m = at && at.z < h.z0 ? 5 : h.turn ? 0.3 : 2.4, on = at && at.x > h.x0 - m && at.x < h.x1 + m && at.z > h.z0 - 11.5 && at.z < h.z1 + 0.1;
      h.up = THREE.MathUtils.clamp(h.up + (on ? dt : -dt) * 3.6, 0, 1); h.lid.position.y = h.up * h.up * 9; h.lid.visible = h.up < 1;
    }
    if (eye) LAMPS.map(l => [Math.hypot(l.x - eye.x, l.z - eye.z), l]).sort((a, b) => a[0] - b[0]).slice(0, 3).forEach(([, l], i) => { lights[i].position.set(l.x, l.y, l.z); lights[i].intensity = l.i; });
    snow.position.set(eye ? eye.x : 0, 0, eye ? eye.z : 0); snow.visible = !(at && inside(at.x, at.z));
    for (const m of smoke) { m.userData.t = (m.userData.t + dt * 0.13) % 1; const k = m.userData.t; m.position.set(-25 + k * 2.2 + Math.sin(k * 7) * 0.25, 6 + k * 5, -4); m.scale.setScalar(0.6 + k * 3); m.material.opacity = 0.55 * (1 - k) * Math.min(1, k * 8); }
    for (let i = 0; i < N; i++) { fp[i * 3 + 1] -= dt * (0.8 + (i % 5) * 0.12); fp[i * 3] += Math.sin(t + i) * dt * 0.3; if (fp[i * 3 + 1] < 0) fp[i * 3 + 1] = 14; }
    fg.attributes.position.needsUpdate = true;
  };
}
