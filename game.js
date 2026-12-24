import * as THREE from "three";
import { buildYard, mat, add, BOUNDS, CIRCLES, BOXES, SPAWNS, HIDES, GATE_X, GATE_Z, swing, floorY, inside, FLOOR } from "./yard.js";
import { person, pose } from "./people.js";
import { KIDS, POP, GIGGLE, COUNT, REPLY, MISS, CALL, JUMP, FAMILY, INTRO, LUCK, QUESTS } from "./words.js";

// ── 바꾸기 쉬운 값 ──
const TIME = 90, WALLET = 30, TIP = 1, CHORE = 1.6;  // 초, 만 원, 심부름 용돈(만 원), 심부름 하나에 걸리는 초
const RUN = 5.7, WIND = 0.42, SLIDE_V = 11.5, HIT = 0.85, LEAP = 6, FALL = 16;
const TITLES = [ // [남은 돈(만 원) 이상, 제목]. 첫 줄은 세배를 한 번도 안 받았을 때만
  [WALLET, r => `한 푼도 안 뺏긴 전설의 ${r}`], [20, r => `발 빠른 ${r}`], [8, r => `마음 약한 ${r}`], [1, r => `차비만 남은 ${r}`], [0, r => `탈탈 털린 ${r}`],
];

const $ = id => document.getElementById(id), V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), { lerp, clamp, smoothstep } = THREE.MathUtils;
const pick = a => a[Math.floor(Math.random() * a.length)], talk = s => s.replace("{r}", role);
let role = "삼촌";

// ── 화면 ──
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
let sharp = Math.min(devicePixelRatio, 1.75); renderer.setPixelRatio(sharp);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.12;
document.body.prepend(renderer.domElement);
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(38, 1, 0.3, 190);
{
  const c = document.createElement("canvas"); c.width = 4; c.height = 256; const g = c.getContext("2d"), s = g.createLinearGradient(0, 0, 0, 256);
  s.addColorStop(0, "#7ea6d8"); s.addColorStop(0.55, "#f3d9c4"); s.addColorStop(1, "#ffe3bd"); g.fillStyle = s; g.fillRect(0, 0, 4, 256);
  scene.background = new THREE.CanvasTexture(c); scene.background.colorSpace = THREE.SRGBColorSpace;
}
scene.fog = new THREE.Fog("#f0d9c8", 55, 150);
const sky = new THREE.HemisphereLight("#bcd3ff", "#d9cfe6", 1.35); scene.add(sky);
const SUN = V(17, 15, 10), sun = new THREE.DirectionalLight("#ffcf96", 3.1); scene.add(sun.target); sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.05;
Object.assign(sun.shadow.camera, { left: -19, right: 19, top: 17, bottom: -17, near: 1, far: 60 }); scene.add(sun);
const yardStep = buildYard(scene);
function resize() { renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); }
addEventListener("resize", resize); resize();

const WHITE = mat("#fbf7ee"), RED = mat("#c8322a"), ball = (a, w = 18, h = 14) => new THREE.SphereGeometry(a, w, h);

// ── 눈가루, 발자국, 봉투 ──
const PUFF = 200, puffs = new THREE.InstancedMesh(ball(0.12, 8, 6), mat("#ffffff"), PUFF), pv = Array.from({ length: PUFF }, () => ({ p: V(0, -9, 0), v: V(), t: 0 })); puffs.frustumCulled = false; scene.add(puffs);
const STEP = 700, steps = new THREE.InstancedMesh(new THREE.CircleGeometry(1, 12).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: "#6f86b5", transparent: true, opacity: 0.5, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }), STEP); steps.frustumCulled = false; scene.add(steps);
const O = new THREE.Object3D(); let pi = 0, si = 0;
const clearSteps = () => { O.position.set(0, -9, 0); O.updateMatrix(); for (let i = 0; i < STEP; i++) steps.setMatrixAt(i, O.matrix); steps.instanceMatrix.needsUpdate = true; }; clearSteps();
function puff(at, n, power) { for (let i = 0; i < n; i++) { const q = pv[pi = (pi + 1) % PUFF]; q.p.set(at.x + (Math.random() - 0.5) * 0.5, 0.15, at.z + (Math.random() - 0.5) * 0.5); q.v.set((Math.random() - 0.5) * power, Math.random() * power * 0.8 + 0.6, (Math.random() - 0.5) * power); q.t = 0.5 + Math.random() * 0.35; } }
function mark(x, z, ry, w, l) { O.position.set(x, 0.035, z); O.rotation.set(0, ry, 0); O.scale.set(w, 1, l); O.updateMatrix(); steps.setMatrixAt(si = (si + 1) % STEP, O.matrix); steps.instanceMatrix.needsUpdate = true; }
const envelope = new THREE.Group(); add(envelope, new THREE.BoxGeometry(0.34, 0.5, 0.03), WHITE); add(envelope, new THREE.BoxGeometry(0.1, 0.51, 0.035), RED); envelope.visible = false; scene.add(envelope);
const bills = Array.from({ length: 7 }, () => { const g = new THREE.Group(); add(g, new THREE.BoxGeometry(0.62, 0.025, 0.3), mat("#79a86b")); add(g, new THREE.BoxGeometry(0.46, 0.032, 0.17), mat("#b9d6a2")); g.visible = false; scene.add(g); return g; }); // 날아가는 지폐
const purse = add(scene, new THREE.BoxGeometry(0.3, 0.22, 0.07), mat("#7a4526")); purse.visible = false;
let gift = null;

// ── 말풍선 ──
function bubble() { const el = document.createElement("div"); el.className = "bubble"; el.hidden = true; document.body.append(el); return { el, t: 0, w: 0 }; }
function say(p, text, t = 1.2, loud = false) { const b = p.b; b.el.textContent = text; b.el.classList.toggle("loud", loud); b.t = t; b.w = 0; }
const tmp = V();
function placeBubble(p, dt) {
  const b = p.b; if (b.t <= 0) { if (!b.el.hidden) b.el.hidden = true; return; } b.t -= dt;
  tmp.copy(p.pos); tmp.y += p.state === "hide" ? 1.7 : p.low ? 1 : 0.6 + p.size * 1.55; tmp.project(camera); if (tmp.z > 1 || (p.lines && (Math.abs(tmp.x) > 1 || Math.abs(tmp.y) > 1))) { b.el.hidden = true; return; }
  b.el.hidden = false; const w = (b.w ||= b.el.offsetWidth) / 2 + 8;
  b.el.style.transform = `translate(${clamp((tmp.x + 1) / 2 * innerWidth, w, innerWidth - w)}px, ${clamp((1 - tmp.y) / 2 * innerHeight, 96, innerHeight - 30)}px) translate(-50%, -100%)`;
}

// ── 사람들 ──
let S = { mode: "title", t: 0 }, me;
const snowPile = mat("#f3f6fc"), quilt = mat("#d3506a");
const kids = KIDS.map(k => {
  const p = person(k.look, scene); p.k = k; p.b = bubble(); p.root.visible = false; p.state = "wait";
  p.lane = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1).rotateX(-Math.PI / 2).translate(0, 0, 0.5), new THREE.MeshBasicMaterial({ color: "#e8541e", transparent: true, opacity: 0.45, depthWrite: false })); p.lane.visible = false; scene.add(p.lane);
  p.pile = add(scene, ball(0.55, 18, 12), snowPile); p.pile.scale.setScalar(0.001); return p;
});
const adults = { 삼촌: person("삼촌", scene), 이모: person("이모", scene) };
for (const a of Object.values(adults)) a.b = bubble();
const family = FAMILY.map(([look, x, z, turn, stance, up, lines]) => {
  const p = person(look, scene); Object.assign(p, { b: bubble(), lines, wait: 0, stance, low: stance === "sleep" }); p.pos.set(x, 0.53 + up, z); p.dir.set(Math.sin(turn), 0, Math.cos(turn));
  if (stance === "sit") p.sitting = true; if (stance !== "sleep") CIRCLES.push({ x, z, r: 0.4 }); for (let i = 0; i < 40; i++) pose(p, stance, 0.05); return p;
});

// ── 부딪힘 ──
function block(p, r) { // 벽과 장애물에서 밀어낸다. 부딪히면 true
  let hit = false; const q = p.pos;
  for (let n = 0; n < 2; n++) {
    for (const b of BOXES) {
      if (q.x < b.x0 - r || q.x > b.x1 + r || q.z < b.z0 - r || q.z > b.z1 + r) continue;
      const nx = clamp(q.x, b.x0, b.x1), nz = clamp(q.z, b.z0, b.z1), dx = q.x - nx, dz = q.z - nz, d = Math.hypot(dx, dz);
      if (d >= r) continue; hit = true;
      if (d > 0.001) { q.x = nx + dx / d * r; q.z = nz + dz / d * r; }
      else { const o = [[q.x - b.x0, -1, 0], [b.x1 - q.x, 1, 0], [q.z - b.z0, 0, -1], [b.z1 - q.z, 0, 1]].sort((a, c) => a[0] - c[0])[0]; q.x += o[1] * (o[0] + r); q.z += o[2] * (o[0] + r); }
    }
    for (const b of CIRCLES) { const dx = q.x - b.x, dz = q.z - b.z, d = Math.hypot(dx, dz) || 0.01, m = b.r + r; if (d < m) { q.x = b.x + dx / d * m; q.z = b.z + dz / d * m; hit = true; } }
    const x = clamp(q.x, BOUNDS.x0, BOUNDS.x1), z = clamp(q.z, BOUNDS.z0, BOUNDS.z1); if (x !== q.x || z !== q.z) { q.x = x; q.z = z; hit = true; }
  }
  return hit;
}
const solid = (x, z, r) => x < BOUNDS.x0 || x > BOUNDS.x1 || z < BOUNDS.z0 || z > BOUNDS.z1 || CIRCLES.some(b => Math.hypot(x - b.x, z - b.z) < b.r + r) || BOXES.some(b => Math.hypot(x - clamp(x, b.x0, b.x1), z - clamp(z, b.z0, b.z1)) < r);
// 막힌 곳을 미리 그려 둔 지도(빠르게 찾아보려고)
const Q = 0.2, QW = Math.ceil((BOUNDS.x1 - BOUNDS.x0) / Q) + 1, QH = Math.ceil((BOUNDS.z1 - BOUNDS.z0) / Q) + 1, dense = new Uint8Array(QW * QH); for (let i = 0; i < dense.length; i++) dense[i] = solid(BOUNDS.x0 + (i % QW) * Q, BOUNDS.z0 + Math.floor(i / QW) * Q, 0.27) ? 1 : 0;
function sees(x, z, X, Z) { const n = Math.ceil(Math.hypot(X - x, Z - z) / 0.2); for (let i = 1; i < n; i++) { const a = Math.round((x + (X - x) * i / n - BOUNDS.x0) / Q), b = Math.round((z + (Z - z) * i / n - BOUNDS.z0) / Q); if (dense[b * QW + a]) return false; } return true; }

// ── 길 찾기 ── 주인공에게서 퍼져 나가는 거리 지도. 조카는 숫자가 작아지는 칸을 따라간다.
const G = 0.5, GW = Math.ceil((BOUNDS.x1 - BOUNDS.x0) / G) + 1, GH = Math.ceil((BOUNDS.z1 - BOUNDS.z0) / G) + 1, far = new Int32Array(GW * GH), queue = new Int32Array(GW * GH);
const gx = x => clamp(Math.round((x - BOUNDS.x0) / G), 0, GW - 1), gz = z => clamp(Math.round((z - BOUNDS.z0) / G), 0, GH - 1);
const shut = new Uint8Array(GW * GH).map((_, i) => solid(BOUNDS.x0 + (i % GW) * G, BOUNDS.z0 + Math.floor(i / GW) * G, 0.36) ? 1 : 0);
const AROUND = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]; let mapped = -1;
const clearTo = (x, z, X, Z) => { for (let i = 1; i <= 8; i++) if (solid(x + (X - x) * i / 8, z + (Z - z) * i / 8, 0.05)) return false; return true; };
function open(x, z) { const cx = gx(x), cz = gz(z), i = cz * GW + cx; if (!shut[i]) return i; for (let r = 1; r < 5; r++) for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) { const X = cx + a, Z = cz + b; if (X >= 0 && Z >= 0 && X < GW && Z < GH && !shut[Z * GW + X] && clearTo(x, z, BOUNDS.x0 + X * G, BOUNDS.z0 + Z * G)) return Z * GW + X; } return i; }
function mapPaths() {
  const s = open(me.pos.x, me.pos.z); if (s === mapped) return; mapped = s; far.fill(-1); far[s] = 0; let a = 0, b = 0; queue[b++] = s;
  while (a < b) { const i = queue[a++], x = i % GW, z = (i - x) / GW; for (let n = 0; n < 4; n++) { const X = x + AROUND[n][0], Z = z + AROUND[n][1], j = Z * GW + X; if (X < 0 || Z < 0 || X >= GW || Z >= GH || shut[j] || far[j] >= 0) continue; far[j] = far[i] + 1; queue[b++] = j; } }
}
function toward(k, out) {
  if (sees(k.pos.x, k.pos.z, me.pos.x, me.pos.z)) return out.copy(me.pos).sub(k.pos).setY(0).normalize();
  let i = open(k.pos.x, k.pos.z), X = BOUNDS.x0 + (i % GW) * G, Z = BOUNDS.z0 + Math.floor(i / GW) * G;
  for (let n = 0; n < 9; n++) {
    const x = i % GW, z = (i - x) / GW; let best = i;
    for (const [a, b] of AROUND) { const xx = x + a, zz = z + b, j = zz * GW + xx; if (xx < 0 || zz < 0 || xx >= GW || zz >= GH || far[j] < 0 || (a && b && (shut[z * GW + xx] || shut[zz * GW + x]))) continue; if (far[best] < 0 || far[j] < far[best]) best = j; }
    if (best === i) break; i = best; const wx = BOUNDS.x0 + (i % GW) * G, wz = BOUNDS.z0 + Math.floor(i / GW) * G; if (n > 0 && !sees(k.pos.x, k.pos.z, wx, wz)) break; X = wx; Z = wz;
  }
  return out.set(X - k.pos.x, 0, Z - k.pos.z).normalize();
}

function set(p, state, t = 0) { p.state = state; p.t = t; }
function walk(p, v, dt) { p.pos.addScaledVector(p.dir, v * dt); feet(p, v * dt); }
function feet(p, d) { p.stepped = (p.stepped || 0) + d; if (p.stepped < 0.55) return; p.stepped = 0; p.foot = -(p.foot || 1); if (floorY(p.pos.x, p.pos.z) > 0.02) return; mark(p.pos.x + p.dir.z * 0.14 * p.foot, p.pos.z - p.dir.x * 0.14 * p.foot, Math.atan2(p.dir.x, p.dir.z), 0.1, 0.19); if (Math.random() < 0.5) puff(p.pos, 1, 1.2); }

// ── 입력 ── 반대쪽 키를 겹쳐 눌러도 멈추지 않게 나중에 누른 쪽을 따른다.
const keys = new Map(), stick = { id: null, x: 0, y: 0, dx: 0, dy: 0 }; let order = 0, leap = 0;
const KEY = { ArrowLeft: "L", ArrowRight: "R", ArrowUp: "U", ArrowDown: "D", KeyA: "L", KeyD: "R", KeyW: "U", KeyS: "D", a: "L", d: "R", w: "U", s: "D", ㅁ: "L", ㅇ: "R", ㅈ: "U", ㄴ: "D" };
const JUMPS = ["Space", "ShiftLeft", "ShiftRight", "Enter", "NumpadEnter"];
const keyOf = e => KEY[e.code] || KEY[e.key] || KEY[(e.key || "").toLowerCase()];
function input() {
  const last = (a, b) => { let v = 0, n = 0; for (const [, k] of keys) if ((k.d === a || k.d === b) && k.n > n) { n = k.n; v = k.d === a ? -1 : 1; } return v; };
  const x = last("L", "R") || stick.dx, z = last("U", "D") || stick.dy, l = Math.hypot(x, z); return l < 0.15 ? null : V(x / l, 0, z / l);
}
function move(dir, dt) { // 막히면 옆의 트인 쪽으로 미끄러져 문을 쉽게 지난다
  const x = me.pos.x, z = me.pos.z, want = RUN * dt; me.pos.addScaledVector(dir, want); block(me, 0.36);
  const got = (me.pos.x - x) * dir.x + (me.pos.z - z) * dir.z; if (got > want * 0.45) return;
  for (const o of [0.25, 0.5, 0.75, 1, 1.3, 1.6]) for (const s of [me.lean || 1, -(me.lean || 1)]) {
    const px = -dir.z * s, pz = dir.x * s; if (solid(x + px * o + dir.x * 0.6, z + pz * o + dir.z * 0.6, 0.34) || solid(x + px * o, z + pz * o, 0.3) || solid(x + px * o / 2, z + pz * o / 2, 0.3)) continue;
    me.lean = s; me.pos.x += px * want * 0.9; me.pos.z += pz * want * 0.9; block(me, 0.36); return;
  }
}

// ── 시작과 끝 ──
const show = id => { for (const s of ["start", "end", "hud", "intro"]) $(s).hidden = s !== id; $("hop").hidden = $("quest").hidden = $("how").hidden = id !== "hud"; arrow.visible = spot.visible = id === "hud"; for (const n of ["got", "flash"]) $(n).classList.remove("hit"); };
const mood = (p, bad) => { p.face.happy.forEach(q => q.visible = !bad); p.face.worry.forEach(q => q.visible = bad); };
function ready(r) {
  role = r; if (document.activeElement) document.activeElement.blur(); keys.clear(); leap = 0;
  for (const [k, a] of Object.entries(adults)) { a.root.visible = k === r; a.b.t = 0; } me = adults[r]; mood(me, false); set(me, "run"); Object.assign(me, { safe: 0, reply: 0, nod: 0, h: 0, vy: 0, lean: 1, vel: V() }); mapped = -1;
  for (const k of kids) { set(k, k.k.hide ? "hide" : "wait"); k.root.visible = false; k.lane.visible = false; k.b.t = 0; k.call = 3; k.pile.scale.setScalar(0.001); if (k.k.hide) { const h = HIDES[k.k.hide]; k.pos.set(h.g.position.x, h.g.position.y, h.g.position.z); } }
  for (const f of family) { f.b.t = 0; f.wait = 0; } clearSteps(); gift = null; envelope.visible = false; bills.forEach(b => b.visible = false);
}
function intro(r) { ready(r); S = { mode: "intro", c: 0 }; me.pos.set(38, 0, GATE_Z); me.dir.set(-1, 0, 0); show("intro"); }
function start(r) {
  ready(r); me.pos.set(24.6, 0, GATE_Z); me.dir.set(-1, 0, 0); purse.visible = false; swing(0);
  S = { mode: "play", t: TIME, money: WALLET, dodged: 0, taken: 0, chores: 0, list: [QUESTS[0], ...QUESTS.slice(1).sort(() => Math.random() - 0.5)] }; hud(); show("hud"); nextChore(); $("how").classList.remove("off"); S.moved = 0; S.cut = true;
}
function hud() { $("money").textContent = `지갑 ${S.money}만 원`; }
function finish() {
  S.mode = "end"; luck = ""; stick.id = null; stick.dx = stick.dy = 0; $("stick").hidden = true; gift = null; envelope.visible = false; me.h = 0;
  // 기념사진: 큰 아이는 뒤에, 작은 아이는 앞에
  const cx = -2.2, cz = -2.4; me.pos.set(cx, 0, cz); me.dir.set(0, 0, 1); me.b.t = 0; const row = kids.filter(k => k.root.visible), small = row.filter(k => k.size < 0.8), big = row.filter(k => k.size >= 0.8);
  big.forEach((k, i) => { const s = i % 2 ? 1 : -1, n = i >> 1; k.pos.set(cx + s * (1.2 + n * 1.1), 0, cz + 0.3 + n * 0.25); k.dir.set(-s * 0.2, 0, 1).normalize(); });
  small.forEach((k, i) => { k.pos.set(cx + (i - (small.length - 1) / 2) * 1.5, 0, cz + 1.75); k.dir.set(0, 0, 1); });
  for (const k of kids) { k.lane.visible = false; k.b.t = 0; k.pile.scale.setScalar(0.001); } for (const f of family) f.b.t = 0;
  $("title").textContent = TITLES.find((t, i) => S.money >= t[0] && (i || !S.taken))[1](role); $("left").textContent = `${S.money}만 원 남음`; $("count").textContent = `피한 세배 ${S.dodged}번, 받은 세배 ${S.taken}번, 심부름 ${S.chores}개`; show("end");
}

// ── 명절 심부름 ── 화살표를 따라가 그 사람 곁에 잠깐 있으면 끝난다
const glow = new THREE.MeshBasicMaterial({ color: "#ffb61e", transparent: true, depthTest: false });
const arrow = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.85, 4).rotateX(Math.PI), glow), spot = new THREE.Mesh(new THREE.RingGeometry(1.75, 2, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: "#ffb61e", transparent: true, opacity: 0.75, depthWrite: false }));
arrow.renderOrder = 9; arrow.visible = spot.visible = false; scene.add(arrow, spot);
function nextChore() {
  const q = S.q = S.list.shift(); S.near = 0; $("quest").querySelector("svg").style.display = q ? "" : "none"; arrow.visible = spot.visible = !!q;
  $("quest").querySelector("small").textContent = q ? q.place : "심부름 끝"; $("quest").querySelector("b").textContent = q ? q.todo : "이제 끝까지 도망가기";
  if (q) { q.to = family.filter(f => q.who.includes(f.look)); S.goal = q.to.reduce((a, f) => a.add(f.pos), V()).divideScalar(q.to.length); spot.position.copy(S.goal).setY(FLOOR + 0.06); }
}
function choreStep(dt) {
  const q = S.q; if (!q) return; const g = S.goal, dx = g.x - me.pos.x, dz = g.z - me.pos.z, here = Math.hypot(dx, dz) < 2.1 && inside(me.pos.x, me.pos.z) === inside(g.x, g.z);
  S.near = clamp(S.near + (here ? dt : -dt), 0, CHORE); S.here = here;
  arrow.position.set(g.x, 3.6 + Math.sin(S.t * 5) * 0.2, g.z); arrow.rotation.y = S.t * 2; spot.material.opacity = here ? 1 : 0.6 + Math.sin(S.t * 6) * 0.25;
  $("quest").firstElementChild.style.transform = `scaleX(${S.near / CHORE})`; $("quest").querySelector("svg").style.rotate = `${Math.atan2(dx, -dz)}rad`;
  if (S.near < CHORE) return;
  S.money += TIP; S.chores++; hud(); say(q.to[0], q.say, 2.4); for (const f of q.to) f.wait = 6; notice(q.done, `용돈 +${TIP}만 원`, true); nextChore(); $("quest").firstElementChild.style.transform = "scaleX(0)";
}
function notice(top, big, good) { const el = $("got"); el.firstElementChild.textContent = top; el.lastElementChild.textContent = big; el.classList.toggle("good", good); el.classList.remove("hit"); void el.offsetWidth; el.classList.add("hit"); }

// ── 조카 ──
const go = V();
function kidStep(k, dt) {
  const K = k.k; k.t -= dt; const d = Math.hypot(me.pos.x - k.pos.x, me.pos.z - k.pos.z), pileTo = k.state === "stuck" ? 1 : 0.001;
  k.pile.scale.setScalar(lerp(k.pile.scale.x, pileTo, 1 - Math.exp(-dt * (pileTo === 1 ? 20 : 5))));
  if (k.state === "wait") {
    if (TIME - S.t < K.at) return;
    const near = SPAWNS.map(a => [Math.hypot(a.x - me.pos.x, a.z - me.pos.z), a]).filter(a => a[0] > 11).sort((a, b) => a[0] - b[0]).slice(0, 5), at = pick(near)[1]; // 너무 가깝지도 멀지도 않은 곳
    k.root.visible = true; k.pos.set(at.x + Math.random() * 0.4, 0, at.z + Math.random() * 0.4); block(k, 0.3); set(k, "chase", 1); k.call = 4; say(k, talk(CALL[0]), 1.8);
  } else if (k.state === "hide") {
    const h = HIDES[K.hide], dd = Math.hypot(me.pos.x - h.g.position.x, me.pos.z - h.g.position.z); h.g.rotation.z = 0;
    if (dd < 8 && inside(me.pos.x, me.pos.z)) { h.g.rotation.z = Math.sin(performance.now() / 45) * 0.03 * (Math.sin(performance.now() / 400) > 0.2 ? 1 : 0); if ((k.call -= dt) < 0) { k.call = 2.6; say(k, pick(GIGGLE), 1.2); } }
    if (dd < 3.1 && sees(me.pos.x, me.pos.z, h.x, h.z)) { h.g.rotation.z = 0; k.root.visible = true; k.pos.set(h.x, 0.5, h.z); k.dir.copy(me.pos).sub(k.pos).setY(0).normalize(); set(k, "pop", 0.75); k.hop = 0; say(k, talk(pick(POP)), 1.3, true); puff(k.pos, 12, 3.5); return; }
  } else if (k.state === "pop") { pose(k, "tada", dt); k.hop += dt; if (k.t <= 0) set(k, "chase", 0.35); }
  else if (k.state === "chase") {
    toward(k, go); for (const o of kids) if (o !== k && o.root.visible) { const ox = k.pos.x - o.pos.x, oz = k.pos.z - o.pos.z, od = Math.hypot(ox, oz); if (od < 1.8 && od > 0.01) { go.x += ox / od * (1.8 - od) * 0.6; go.z += oz / od * (1.8 - od) * 0.6; } } // 서로 뭉치지 않게
    k.dir.lerp(go.normalize(), 1 - Math.exp(-dt * 9)).normalize(); walk(k, K.speed, dt); block(k, 0.3); pose(k, "run", dt, K.speed);
    if ((k.call -= dt) < 0) { k.call = 4 + Math.random() * 5; say(k, talk(pick(CALL)), 1.4); }
    if (d < K.reach && k.t < 0 && me.safe <= 0 && sees(k.pos.x, k.pos.z, me.pos.x, me.pos.z) && kids.filter(o => o.state === "wind" || o.state === "slide").length < 2) {
      k.dir.copy(me.pos).addScaledVector(me.vel, 0.28 + Math.random() * 0.4).sub(k.pos).setY(0).normalize(); set(k, "wind", WIND); k.over = false; say(k, K.cry, WIND + K.slide, true);
    }
  } else if (k.state === "wind") {
    pose(k, "wind", dt); k.lane.visible = true; k.lane.position.set(k.pos.x, k.pos.y + 0.07, k.pos.z); k.lane.rotation.y = Math.atan2(k.dir.x, k.dir.z); k.lane.scale.z = K.slide * SLIDE_V * (1 - k.t / WIND);
    if (k.t <= 0) { k.lane.visible = false; set(k, "slide", K.slide); if (!inside(k.pos.x, k.pos.z)) puff(k.pos, 10, 3); }
  } else if (k.state === "slide") {
    pose(k, "slide", dt); k.pos.addScaledVector(k.dir, SLIDE_V * dt); const out = floorY(k.pos.x, k.pos.z) < 0.02; if (out) { mark(k.pos.x, k.pos.z, Math.atan2(k.dir.x, k.dir.z), 0.3, 0.3); puff(k.pos, 2, 2.4); }
    const touch = Math.hypot(me.pos.x - k.pos.x, me.pos.z - k.pos.z) < HIT && me.safe <= 0;
    if (touch && me.h > 0.35) { if (!k.over) { k.over = true; say(me, pick(JUMP), 0.9); } }
    else if (touch && !k.over) {
      set(k, "bow", 1.5); me.nod = 0.6; me.safe = 2.4; if (k.dir.z > -0.35) k.dir.setZ(-0.35).normalize(); k.pos.copy(me.pos).addScaledVector(k.dir, -2).setY(k.pos.y); block(k, 0.3);
      S.money = Math.max(0, S.money - K.gift); S.taken++; hud(); notice(`세배 ${S.taken}번 받음`, `세뱃돈 −${K.gift}만 원`, false); for (const id of ["money", "flash"]) { const el = $(id); el.classList.remove("hit"); void el.offsetWidth; el.classList.add("hit"); }
      say(k, K.lines[k.said = ((k.said ?? Math.floor(Math.random() * 9)) + 1) % K.lines.length], 2.4, true); me.b.t = 0; me.reply = 1.7; gift = { k, t: 0 }; return;
    }
    if (block(k, 0.3)) { set(k, "stuck", 1.9); S.dodged++; k.pos.addScaledVector(k.dir, -0.62 * k.size); block(k, 0.3); if (out) puff(k.pos, 26, 5); say(k, "읍읍!", 1.2); k.pile.material = out ? snowPile : quilt; k.pile.position.set(k.pos.x + k.dir.x * 0.62 * k.size, k.pos.y, k.pos.z + k.dir.z * 0.62 * k.size); }
    else if (k.t <= 0) { set(k, "flop", 1.1); S.dodged++; if (out) puff(k.pos, 14, 3); say(k, pick(MISS), 1.2); }
  } else { // flop, stuck, bow, tada, count
    pose(k, k.state, dt);
    if (k.t <= 0) {
      if (k.state === "bow") set(k, "tada", 0.9);
      else if (k.state === "tada") { set(k, "count", 4); say(k, pick(COUNT), 1.8); } // 받은 돈을 세느라 잠깐 쉰다
      else { if (k.state === "stuck" && !inside(k.pos.x, k.pos.z)) puff(k.pos, 14, 3.5); set(k, "chase", 0.7); }
    }
  }
  k.pos.y = lerp(k.pos.y, floorY(k.pos.x, k.pos.z) + (k.state === "pop" ? Math.sin(Math.min(1, k.hop / 0.5) * Math.PI) * 0.9 : 0), 1 - Math.exp(-dt * 16));
}

// ── 들어가는 장면 ──
const shot = (px, py, pz, lx, ly, lz) => { cam.p.set(px, py, pz); cam.l.set(lx, ly, lz); };
function introStep(dt) {
  const c = S.c += dt, stop = 33.6, tall = camera.aspect < 0.9, name = role;
  let v = 0, stance = "stand";
  if (c < 3) { v = me.pos.x > stop ? 2.4 : 0; } else if (c > 8.5 && c < 9.1) { v = -0.8; stance = "fear"; } else if (c > 5.9 && c < 11.3) stance = "fear"; else if (c > 11.8) v = 3.3;
  me.dir.set(-1, 0, 0); if (v) { me.pos.x -= v * dt; feet(me, Math.abs(v) * dt); } pose(me, v && stance === "stand" ? "walk" : stance, dt, v ? 2 : 0);
  swing(smoothstep(c, 11.1, 12.2));
  purse.visible = c > 8.6 && c < 11.3; mood(me, c > 3.3); if (purse.visible) { me.root.updateMatrixWorld(); purse.position.copy(me.arms[0].localToWorld(tmp.set(0, -0.6, 0))); purse.position.add(me.arms[1].localToWorld(tmp.set(0, -0.6, 0))).multiplyScalar(0.5); purse.position.x -= 0.08; purse.position.y += 0.1; purse.rotation.y = Math.PI / 2; }
  const X = me.pos.x;
  if (c < 3.1) shot(tall ? X + 5 : X + 3.2, 2.5, GATE_Z + (tall ? 8 : 5.2) - c * 0.3, X - (tall ? 1.6 : 2.6), 1.7, GATE_Z - 0.6);
  else if (c < 5.9) shot(X - (tall ? 5.4 : 4.3) + (c - 3.1) * 0.18, 1.95, GATE_Z + 1.1, X, 1.62, GATE_Z);
  else if (c < 8.5) shot(X + 3.6 - (c - 5.9) * 0.15, 2.5, GATE_Z + (tall ? 0.9 : 1.8), GATE_X - 2, 1.75, GATE_Z - 0.3);
  else if (c < 11.2) shot(X - (tall ? 5 : 3.9), 1.8, GATE_Z - 0.9, X, 1.55, GATE_Z);
  else { if (c - dt < 11.2) S.from = X; const k = smoothstep(c, 11.6, 14.4) * 1.3; shot(S.from + 4.4 - k, 2, GATE_Z + (tall ? 0.3 : 0.7), GATE_X - 4, 1.5, GATE_Z); } // 열린 대문으로 들어가는 뒷모습
  const line = INTRO.find(l => c >= l[0] && c < l[1]), text = line ? talk(line[3]) : ""; if ($("sub").textContent !== text) { $("sub").textContent = text; $("sub").className = line ? line[2] : ""; }
  if (c > 14.4) start(name);
}

// ── 매 순간 ──
const cam = { p: V(4, 3.4, 13), l: V(-0.5, 2.6, -6) };
function step(dt) {
  yardStep(dt, S.mode === "play" ? me.pos : null, S.mode === "play" || S.mode === "intro" ? me.pos : cam.l);
  if (S.mode === "play") {
    S.t -= dt; me.safe -= dt; me.nod -= dt; leap -= dt; const dir = input(); me.vel = dir ? dir.clone().multiplyScalar(RUN) : V();
    if (dir) { me.dir.lerp(dir, 1 - Math.exp(-dt * 18)); if (me.dir.lengthSq() < 0.01) me.dir.copy(dir); me.dir.normalize(); move(dir, dt); if (me.h <= 0) feet(me, RUN * dt); }
    if (leap > 0 && me.h <= 0) { leap = 0; me.vy = LEAP; me.h = 0.01; if (!inside(me.pos.x, me.pos.z)) puff(me.pos, 6, 2); }
    if (me.h > 0) { me.h += me.vy * dt; me.vy -= FALL * dt; if (me.h <= 0) { me.h = 0; if (!inside(me.pos.x, me.pos.z)) puff(me.pos, 8, 2.4); } }
    if (dir) S.moved += dt; if (S.moved > 0.8 && TIME - S.t > 3) $("how").classList.add("off"); // 조작법은 움직일 줄 알게 되면 사라진다
    choreStep(dt); const busy = S.q && S.here && !dir && me.h <= 0 && me.nod <= 0; if (busy) me.dir.set(S.goal.x - me.pos.x, 0, S.goal.z - me.pos.z).normalize();
    pose(me, me.h > 0 ? "jump" : dir ? "run" : me.nod > 0 ? "nod" : busy ? S.q.pose : "stand", dt, dir ? RUN : 0);
    me.ground = lerp(me.ground ?? 0, floorY(me.pos.x, me.pos.z), 1 - Math.exp(-dt * 16)); me.pos.y = me.ground + me.h;
    if (me.reply > 0 && (me.reply -= dt) <= 0) say(me, REPLY[S.taken % REPLY.length], 1.8);
    for (const f of family) if ((f.wait -= dt) < 0 && Math.hypot(f.pos.x - me.pos.x, f.pos.z - me.pos.z) < 4.6 && inside(me.pos.x, me.pos.z)) { f.wait = 5 + Math.random() * 4; for (const o of family) if (o !== f && Math.hypot(o.pos.x - f.pos.x, o.pos.z - f.pos.z) < 3) o.wait = Math.max(o.wait, 2.2); f.n = ((f.n ?? -1) + 1) % f.lines.length; say(f, f.lines[f.n], 2.2); }
    for (const [i, q] of keys) if ((q.t += dt) > 0.09 && q.up) keys.delete(i); // 톡 눌러도 한 걸음은 간다
    mapPaths(); for (const k of kids) kidStep(k, dt);
    const s = Math.max(0, Math.ceil(S.t)); if (S.sec !== s) $("time").textContent = S.sec = s;
    if (S.t <= 0 || (S.money <= 0 && me.safe < 0.4)) finish();
  } else if (S.mode === "end") { pose(me, S.money ? "tada" : "bow", dt); me.pos.y = 0; for (const k of kids) if (k.root.visible) { k.pos.y = 0; pose(k, S.taken ? "tada" : "bow", dt); } }
  else if (S.mode === "intro") introStep(dt);
  else for (const a of Object.values(adults)) pose(a, "stand", dt);
  for (const f of family) if (S.mode !== "play" || Math.abs(f.pos.x - me.pos.x) + Math.abs(f.pos.z - me.pos.z) < 26) pose(f, f.stance, dt);
  if (gift) { // 봉투가 먼저 가고 지폐가 줄줄이 따라간다. 조카는 봉투를 머리 위로 들고 좋아한다
    const k = gift.k, top = k.pos.y + 0.5 + k.size * 1.5; gift.t += dt;
    const fly = (o, u, h) => { o.position.lerpVectors(me.pos, k.pos, u); o.position.y = lerp(me.pos.y + 1.3, h, u) + Math.sin(u * Math.PI) * 1.5; };
    const u = Math.min(1, gift.t / 0.6); envelope.visible = true; envelope.scale.setScalar(1.5); fly(envelope, u, top); envelope.rotation.set(u < 1 ? u * 6.28 : 0, u < 1 ? u * 12.56 : Math.sin(gift.t * 5) * 0.5, 0); if (u === 1) envelope.position.y += Math.abs(Math.sin(gift.t * 6)) * 0.15;
    bills.forEach((b, i) => { const v = (gift.t - 0.12 - i * 0.1) / 0.6; b.visible = i < k.k.gift && v > 0 && v < 1; if (b.visible) { fly(b, v, top - 0.5); b.position.x += Math.sin(i * 2.4) * 0.5 * Math.sin(v * Math.PI); b.rotation.set(v * 7 + i, v * 5, i); } });
    if (gift.t > 2.6 || S.mode !== "play") { gift = null; envelope.visible = false; bills.forEach(b => b.visible = false); }
  }
  pv.forEach((q, i) => { if (q.t > 0) { q.t -= dt; q.v.y -= 9 * dt; q.p.addScaledVector(q.v, dt); } O.position.copy(q.p); O.rotation.set(0, 0, 0); O.scale.setScalar(Math.max(0.001, q.t * 1.7)); O.updateMatrix(); puffs.setMatrixAt(i, O.matrix); }); puffs.instanceMatrix.needsUpdate = true;
  const tall = camera.aspect < 0.9;
  if (S.mode === "play" || S.mode === "end") {
    const e = S.mode === "end", k = S.cut ? 1 : 1 - Math.exp(-dt * (e ? 4 : 6)), d = (e ? (tall ? 1.35 : 0.62) : tall ? 1.12 : 0.88) * (gift && gift.t < 1.3 ? 0.8 : 1) * (!e && me.pos.z < -15 && !inside(me.pos.x, me.pos.z) ? 1.2 : 1), x = e ? -2.2 : clamp(me.pos.x, tall ? -24.5 : -20, tall ? 24 : 20), z = e ? -2.2 : clamp(me.pos.z, -33.5, 10), y = e ? 0 : me.ground || 0;
    cam.p.lerp(tmp.set(x, y + (e ? 6 : 14) * d, z + (e ? 17 : 13.5) * d), k); cam.l.lerp(tmp.set(x, e && !tall ? 0 : 0.4, z - 0.6), k); S.cut = false;
  } else if (S.mode === "title") shot(tall ? -1.6 : 1.5, 3.2, tall ? 9 : 4, -2.2, 1.9, -9);
  camera.position.copy(cam.p); camera.lookAt(cam.l); camera.updateMatrixWorld();
  const g = 38 / 2048, fx = Math.round(cam.l.x / g) * g, fz = Math.round((cam.l.z + 1) / g) * g; sun.target.position.set(fx, 0, fz); sun.position.set(fx, 0, fz).add(SUN); // 그림자는 보고 있는 곳만 또렷하게
}
const talkers = [...kids, ...Object.values(adults), ...family];
const draw = dt => { renderer.render(scene, camera); for (const p of talkers) placeBubble(p, dt || 0); };

// ── 조작 ──
const jump = () => { if (S.mode === "play") leap = 0.16; else if (S.mode === "intro" && S.c > 0.3) start(role); };
addEventListener("keydown", e => {
  if (e.ctrlKey || e.metaKey) return; const playing = S.mode === "play" || S.mode === "intro";
  if (playing && (JUMPS.includes(e.code) || e.key === " ")) { e.preventDefault(); if (!e.repeat) jump(); return; }
  const d = keyOf(e); if (!d) return; e.preventDefault(); const id = e.code || d, k = keys.get(id); if (k && !k.up) return; keys.set(id, { d, n: ++order, t: 0 });
}, true);
addEventListener("keyup", e => { const d = keyOf(e); if (!d) return; for (const [i, k] of keys) if (e.code ? i === e.code : k.d === d) k.up = true; }, true);
addEventListener("blur", () => keys.clear());
const cv = renderer.domElement, knob = $("stick").firstElementChild;
cv.addEventListener("pointerdown", e => { if (S.mode !== "play" || stick.id !== null) return; stick.id = e.pointerId; stick.x = e.clientX; stick.y = e.clientY; cv.setPointerCapture(e.pointerId); $("stick").hidden = false; $("stick").style.translate = `${e.clientX}px ${e.clientY}px`; knob.style.translate = "0 0"; });
cv.addEventListener("pointermove", e => { if (e.pointerId !== stick.id) return; const x = e.clientX - stick.x, y = e.clientY - stick.y, m = Math.min(1, 45 / (Math.hypot(x, y) || 1)); stick.dx = x * m / 45; stick.dy = y * m / 45; knob.style.translate = `${x * m}px ${y * m}px`; });
for (const n of ["pointerup", "pointercancel"]) cv.addEventListener(n, e => { if (e.pointerId === stick.id) { stick.id = null; stick.dx = stick.dy = 0; $("stick").hidden = true; } });
$("hop").addEventListener("pointerdown", e => { e.preventDefault(); jump(); });
document.querySelectorAll("[data-role]").forEach(b => b.onclick = () => intro(b.dataset.role));
$("again").onclick = () => start(role); $("skip").onclick = () => start(role); $("home").onclick = () => { S = { mode: "title" }; show("start"); };

// ── 포춘쿠키와 새해 카드 ── 카드는 이 기기 안에서 그림으로만 만들고 어디에도 보내지 않는다
const SANS = '"Apple SD Gothic Neo", "Malgun Gothic", sans-serif'; let card = null; const logo = $("start").querySelector("h1 img");
function wrap(c, text, w) { // 띄어쓰기에서 줄을 바꾸고, 한 낱말이 너무 길면 글자에서 바꾼다
  const out = []; let line = "";
  for (const word of text.split(/\s+/)) {
    if (line && c.measureText(line + " " + word).width <= w) { line += " " + word; continue; }
    if (line) out.push(line); line = "";
    for (const ch of word) { if (line && c.measureText(line + ch).width > w) { out.push(line); line = ""; } line += ch; }
  }
  return out.concat(line);
}
function drawCard(text) {
  const W = 1080, H = 1350, P = 780, cv = document.createElement("canvas"), c = cv.getContext("2d"); cv.width = W; cv.height = H;
  c.fillStyle = "#fff8ea"; c.fillRect(0, 0, W, H);
  // 가족사진: 같은 장면을 카드 크기로 한 번 더 찍는다
  const eye = new THREE.PerspectiveCamera(23, W / P, 0.1, 200); eye.position.set(-2.2, 3.4, 14.5); eye.lookAt(-2.2, 1.75, -2.4);
  if (!S.money) { mood(me, true); for (let i = 0; i < 30; i++) pose(me, "fear", 1 / 30); } // 다 털려 엎드려 있으면 얼굴이 안 보여서, 사진에서만 일어난다
  renderer.setPixelRatio(1); renderer.setSize(W, P, false); renderer.render(scene, eye); c.drawImage(renderer.domElement, 0, 0, W, P); mood(me, false);
  renderer.setPixelRatio(sharp); resize(); renderer.render(scene, camera);
  c.fillStyle = "#b3261e"; c.fillRect(0, P, W, 10); c.textAlign = "center"; c.textBaseline = "middle";
  const put = (text, y, size, font, color) => { do c.font = `700 ${size}px ${font}`; while (c.measureText(text).width > W - 120 && --size > 20); c.fillStyle = color; c.fillText(text, W / 2, y); };
  put(`${$("title").textContent}의 2027년 포춘쿠키`, P + 82, 42, SANS, "#b3261e");
  let size = 70, lines; do { c.font = `800 ${size}px ${SANS}`; lines = wrap(c, text, W - 140); } while (lines.length * size * 1.3 > 280 && (size -= 4) > 30);
  for (let w = W - 180; w > 300; w -= 40) { const l = wrap(c, text, w); if (l.length > lines.length) break; lines = l; } // 줄 길이를 고르게
  c.fillStyle = "#2b2320"; lines.forEach((l, i) => c.fillText(l, W / 2, P + 295 + (i - (lines.length - 1) / 2) * size * 1.3));
  put(`남은 돈 ${S.money ? S.money + "만 " : "0"}원 · 받은 세배 ${S.taken}번 · 심부름 ${S.chores}개`, H - 78, 36, SANS, "#5b4a44");
  c.drawImage(logo, 28, 24, 250, 250 * logo.height / logo.width);
  return cv;
}
let luck = "", rest = [];
$("get").onclick = () => { // 한 판에 하나. 같은 덕담은 다 돌 때까지 다시 나오지 않는다
  if (!luck) { if (!rest.length) rest = [...LUCK].sort(() => Math.random() - 0.5); luck = rest.pop(); $("luck").textContent = ""; $("cookie").classList.add("shut"); }
  $("cookie").hidden = false; $("crack").focus();
};
$("crack").onclick = () => { if (!$("cookie").classList.contains("shut")) return; $("luck").textContent = luck; $("cookie").classList.remove("shut"); $("keep").focus(); };
$("eat").onclick = () => { $("cookie").hidden = true; };
$("keep").onclick = () => drawCard(luck).toBlob(b => {
  if (S.mode !== "end") return; const img = $("card").querySelector("img"); if (img.src) URL.revokeObjectURL(img.src);
  card = new File([b], "2027_포춘쿠키.jpg", { type: "image/jpeg" }); img.src = URL.createObjectURL(card); img.alt = `새해 카드: ${luck}`;
  $("send").hidden = !navigator.canShare?.({ files: [card] }); $("card").hidden = false; $("save").focus();
}, "image/jpeg", 0.92);
$("shut").onclick = () => { $("card").hidden = true; };
$("save").onclick = () => { const a = document.createElement("a"); a.href = $("card").querySelector("img").src; a.download = card.name; a.click(); };
$("send").onclick = () => navigator.share({ files: [card] }).catch(() => {}); // 보내기를 그만두면 그냥 카드로 돌아온다

// 처음에 모두 한 번 그려 둔다. 게임 중에 새 사람이 나올 때 끊기지 않는다.
{ const hid = []; scene.traverse(o => { if (!o.visible) { hid.push(o); o.visible = true; } if (o.isMesh && o.frustumCulled) { o.frustumCulled = false; o.userData.cull = true; } }); step(0.001); renderer.render(scene, camera); hid.forEach(o => o.visible = false); scene.traverse(o => { if (o.userData.cull) o.frustumCulled = true; }); }
show("start"); $("loading")?.remove();
window.T = { step, draw, start, intro, keys, kids, family, adults, stick, auto: true, get S() { return S; }, get me() { return me; }, set, pose, renderer, scene, camera, sun, sky, cam, input, solid, sees, BOUNDS, floorY, HIDES, person, jump, get sharp() { return sharp; } }; // 확인용
let last = performance.now(), slow = 0, n = 0;
renderer.setAnimationLoop(now => {
  const real = (now - last) / 1000, dt = Math.min(0.2, real); last = now; if (!T.auto) return;
  if (S.mode === "title") return; // 첫 화면은 그림이라 쉬어도 된다
  for (let r = dt; r > 0; r -= 1 / 40) step(Math.min(r, 1 / 40)); // 잠깐 끊겨도 움직임은 시간만큼 따라간다
  draw(dt);
  slow += real; if (++n === 40) { const avg = slow / n; if (avg > 0.024 && sharp > 0.7) { sharp = Math.max(0.7, sharp * 0.85); renderer.setPixelRatio(sharp); resize(); } n = slow = 0; } // 느리면 선명도를 낮춘다
});
