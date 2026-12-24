// 사람 모양과 자세. 앞은 +z. rig를 눕히고 waist를 굽혀 자세를 만든다.
import * as THREE from "three";
import { mat, add, bake } from "./yard.js";

const { lerp } = THREE.MathUtils;
const SKIN = mat("#f4cba8"), HAIR = mat("#2a201c"), BROWN = mat("#5e3a27"), WHITE = mat("#fbf7ee"), EYE = mat("#1d1716"), BLUSH = mat("#ec9384"), MOUTH = mat("#a8443c"), RED = mat("#c8322a"), GOLD = mat("#d8ad4c"), GREY = mat("#dcd8d2"), DROP = mat("#7cc4f2"), BLACK = mat("#20222a"), DENIM = mat("#46618c");
const STRIPES = ["#d8352a", "#f2b632", "#2f8f5b", "#f6f1e6", "#2d5fa8"].map(c => mat(c));
const ball = (r, w = 18, h = 14) => new THREE.SphereGeometry(r, w, h);
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const lathe = pts => new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(...p)), 26);

// body: suit 양복 | coat 외투 | robe 긴 치마 | tunic 저고리와 바지 | padding 롱패딩 | knit 티·니트 | gi 도복 | dino 공룡옷 | ninja 복면
const LOOKS = {
  삼촌: { adult: true, size: 1.5, head: 0.68, body: "suit", top: "#2b3a5e", legs: "#2b3a5e", hair: "side" },
  이모: { adult: true, size: 1.44, head: 0.68, body: "coat", top: "#c79a63", legs: "#46618c", hair: "bob", hairColor: BROWN },
  할머니: { adult: true, size: 1.3, head: 0.74, body: "robe", top: "#b98aa6", skirt: "#6d5a7c", hair: "bun", hairColor: GREY, blush: true },
  할아버지: { adult: true, size: 1.36, head: 0.74, body: "tunic", top: "#8d6a45", legs: "#e7dfcf", hair: "scholar", hairColor: GREY },
  큰엄마: { adult: true, size: 1.4, head: 0.72, body: "knit", top: "#d9775f", legs: "#4a4a58", apron: "#f3e3b8", hair: "perm", hairColor: HAIR, blush: true },
  큰아빠: { adult: true, size: 1.46, head: 0.74, body: "knit", top: "#5d7a5a", legs: "#6a5a48", hair: "thin", hairColor: HAIR, belly: true, blush: true },
  작은할아버지: { adult: true, size: 1.34, head: 0.74, body: "tunic", top: "#4f6a86", legs: "#e7dfcf", hair: "bald", hairColor: GREY },
  고모: { adult: true, size: 1.4, head: 0.72, body: "knit", top: "#f0894a", legs: "#f0894a", hair: "towel", hairColor: HAIR, blush: true },
  누나: { adult: true, size: 1.38, head: 0.72, body: "knit", top: "#c9b3e0", legs: "#3c3f4a", hair: "pony", hairColor: BROWN, phone: true, blush: true },
  형: { adult: true, size: 1.44, head: 0.72, body: "knit", top: "#8a8f98", legs: "#8a8f98", hair: "messy", hairColor: HAIR },
  취준생: { adult: true, size: 1.42, head: 0.72, body: "knit", top: "#33415c", legs: "#46618c", hair: "messy", hairColor: HAIR, glasses: true },
  boy: { size: 0.92, body: "tunic", top: "#3f77b8", legs: "#e9dfc9", stripes: true, hair: "bokgeon" },
  girl: { size: 0.88, body: "robe", top: "#f3c43b", skirt: "#cf3340", stripes: true, hair: "braid" },
  twinA: { size: 0.68, head: 1.12, body: "tunic", top: "#f08a3c", legs: "#6fae6a", stripes: true, hair: "tiger" },
  twinB: { size: 0.68, head: 1.12, body: "robe", top: "#ef8fb0", skirt: "#8a6fc0", stripes: true, hair: "buns" },
  teen: { size: 1.12, head: 0.88, body: "padding", top: "#23262e", legs: "#23262e", hair: "mop", phone: true, smile: true },
  uni: { size: 1.32, head: 0.76, body: "knit", top: "#b98d5c", legs: "#4b5566", bag: true, hair: "curly", hairColor: mat("#4a3022"), glasses: true, smile: true },
  tkd: { size: 0.95, body: "gi", top: "#fbfbf8", legs: "#fbfbf8", hair: "pony", hairColor: HAIR },
  dino: { size: 0.74, head: 1.1, body: "dino", top: "#6fbf62", legs: "#6fbf62", hair: "dino" },
  ninja: { size: 0.86, body: "ninja", top: "#2c2f45", legs: "#2c2f45", hair: "ninja" },
};

export function person(look, scene) {
  const L = LOOKS[look], A = !!L.adult, root = new THREE.Group(), rig = new THREE.Group(), waist = new THREE.Group(), head = new THREE.Group(), top = mat(L.top), pants = mat(L.legs || "#fbf7ee"), hairM = L.hairColor || HAIR, B = L.body;
  root.add(rig); rig.add(waist); waist.position.y = 0.52;
  const shoes = { suit: mat("#3a221a"), coat: mat("#6b3f28"), padding: WHITE, knit: WHITE, uni: WHITE, dino: top, ninja: top, gi: SKIN }[B] || WHITE;
  const legs = [-1, 1].map(s => {
    const g = new THREE.Group(); g.position.set(s * (A ? 0.105 : 0.14), 0.5, 0); rig.add(g);
    add(g, new THREE.CylinderGeometry(A ? 0.105 : 0.115, A ? 0.085 : 0.095, 0.44, 12), pants, 0, -0.2, 0);
    add(g, ball(0.13, 14, 10), shoes, 0, -0.43, 0.06).scale.set(0.78, 0.6, 1.35); return g;
  });

  // 몸통
  const belt = (y, r, m, t = 0.02) => { add(waist, new THREE.TorusGeometry(r, t, 8, 28), m, 0, y, 0).rotation.x = Math.PI / 2; };
  if (B === "suit") { // 재킷, 흰 셔츠, 넥타이, 행커치프
    add(waist, lathe([[0.25, -0.12], [0.255, 0.02], [0.235, 0.18], [0.262, 0.4], [0.245, 0.52], [0.13, 0.62], [0, 0.64]]), top);
    const v = new THREE.Shape(); v.moveTo(-0.085, 0.16); v.lineTo(0.085, 0.16); v.lineTo(0, -0.16); const sh = add(waist, new THREE.ShapeGeometry(v), WHITE, 0, 0.44, 0.262); sh.rotation.x = -0.12;
    for (const s of [-1, 1]) { const lp = add(waist, box(0.055, 0.36, 0.018), mat("#22304f"), s * 0.066, 0.43, 0.262); lp.rotation.set(-0.12, s * 0.25, -s * 0.27); const c = add(waist, box(0.075, 0.05, 0.03), WHITE, s * 0.045, 0.6, 0.165); c.rotation.set(-0.5, 0, -s * 0.5); }
    const tie = add(waist, box(0.045, 0.25, 0.014), mat("#a8323f"), 0, 0.45, 0.275); tie.rotation.x = -0.12; add(waist, box(0.055, 0.045, 0.02), mat("#8f2632"), 0, 0.575, 0.252);
    add(waist, box(0.012, 0.36, 0.012), mat("#1f2b48"), 0, 0.08, 0.252); for (const y of [0.2, 0.1]) add(waist, ball(0.015, 8, 6), GOLD, 0.03, y, 0.253); add(waist, box(0.06, 0.03, 0.012), WHITE, 0.14, 0.42, 0.228).rotation.y = 0.5;
  } else if (B === "coat") { // 열린 외투, 크림색 니트, 청바지
    add(waist, lathe([[0.215, -0.1], [0.23, 0.1], [0.24, 0.4], [0.2, 0.55], [0.1, 0.64], [0, 0.65]]), mat("#f4ead7"));
    const c = new THREE.LatheGeometry([[0.33, -0.4], [0.315, -0.2], [0.27, 0.1], [0.268, 0.4], [0.225, 0.55], [0.15, 0.61]].map(p => new THREE.Vector2(...p)), 26, 0.42, Math.PI * 2 - 0.84); add(waist, c, top);
    for (const s of [-1, 1]) { const lp = add(waist, box(0.09, 0.42, 0.025), mat("#b5874f"), s * 0.13, 0.37, 0.25); lp.rotation.set(-0.12, s * 0.4, -s * 0.12); add(waist, box(0.11, 0.025, 0.02), mat("#b5874f"), s * 0.23, 0, 0.2).rotation.y = s * 0.85; }
    add(waist, new THREE.TorusGeometry(0.125, 0.045, 10, 22), mat("#f4ead7"), 0, 0.62, 0).rotation.x = Math.PI / 2; add(waist, new THREE.TorusGeometry(0.12, 0.006, 6, 20, Math.PI), GOLD, 0, 0.53, 0.17).rotation.set(0.35, 0, Math.PI);
  } else if (B === "padding") {
    for (let i = 0; i < 6; i++) add(waist, new THREE.TorusGeometry(0.2 - i * 0.006, 0.1, 10, 24), top, 0, -0.22 + i * 0.14, 0).rotation.x = Math.PI / 2;
    add(waist, box(0.03, 0.72, 0.03), GREY, 0, 0.12, 0.3); add(waist, new THREE.TorusGeometry(0.2, 0.09, 8, 20), top, 0, 0.6, -0.06).rotation.x = Math.PI / 2;
  } else if (B === "robe") {
    add(waist, lathe(A ? [[0.43, -0.4], [0.42, -0.24], [0.34, 0.06], [0.24, 0.34], [0.15, 0.6], [0, 0.63]] : [[0.46, -0.3], [0.45, -0.18], [0.36, 0.1], [0.27, 0.42], [0.2, 0.56], [0, 0.6]]), mat(L.skirt));
    add(waist, lathe([[0.335, 0.16], [0.3, 0.38], [0.21, 0.57], [0, 0.625]]), top);
  } else if (B === "dino") { add(waist, ball(0.36), top, 0, 0.18, 0).scale.set(0.95, 1.15, 0.92); add(waist, ball(0.28), mat("#f2efc0"), 0, 0.14, 0.13).scale.set(0.9, 1.1, 0.8); const t = add(waist, new THREE.ConeGeometry(0.17, 0.62, 14), top, 0, -0.08, -0.46); t.rotation.x = -1.9; for (let i = 0; i < 3; i++) add(waist, new THREE.ConeGeometry(0.07, 0.16, 8), GOLD, 0, 0.42 - i * 0.2, -0.34 - i * 0.04).rotation.x = -1.3; }
  else { // tunic, knit, gi, ninja
    const r = L.belly ? 0.09 : 0; add(waist, lathe([[0.25, -0.12], [0.3 + r * 0.6, 0.04], [0.28 + r, 0.2], [0.27, 0.4], [0.2, 0.55], [0, 0.61]]), B === "tunic" ? pants : top);
    if (B === "tunic") add(waist, lathe([[0.33, 0.12], [0.3, 0.38], [0.21, 0.57], [0, 0.625]]), top);
    if (B === "knit") { add(waist, new THREE.TorusGeometry(0.13, 0.035, 8, 20), top, 0, 0.6, 0).rotation.x = Math.PI / 2; belt(-0.1, 0.255, mat(L.top).clone(), 0.025); }
    if (B === "gi") { belt(0.08, 0.3, BLACK, 0.035); for (const s of [-1, 1]) { add(waist, box(0.05, 0.22, 0.02), BLACK, s * 0.05, -0.03, 0.34).rotation.z = s * 0.25; add(waist, box(0.05, 0.36, 0.02), BLACK, s * 0.07, 0.42, 0.235).rotation.set(-0.35, 0, -s * 0.38); } }
    if (B === "ninja") { belt(0.08, 0.3, RED, 0.035); for (const s of [-1, 1]) add(waist, box(0.05, 0.3, 0.02), RED, 0.12 + s * 0.04, -0.06, 0.31).rotation.z = s * 0.15; }
    if (L.apron) { const p = new THREE.LatheGeometry([[0.34, -0.3], [0.32, -0.05], [0.29, 0.2], [0.275, 0.36]].map(a => new THREE.Vector2(...a)), 16, -1.05, 2.1); add(waist, p, mat(L.apron)); add(waist, box(0.2, 0.1, 0.02), RED, 0, -0.02, 0.33); }
    if (L.bag) { add(waist, box(0.42, 0.5, 0.2), mat("#3c5a48"), 0, 0.3, -0.36); for (const s of [-1, 1]) add(waist, box(0.05, 0.4, 0.03), mat("#3c5a48"), s * 0.17, 0.38, 0.23).rotation.x = -0.25; }
  }
  if (B === "robe" || B === "tunic") { for (const s of [-1, 1]) add(waist, box(A ? 0.042 : 0.06, 0.27, 0.025), WHITE, s * 0.058, A ? 0.5 : 0.48, 0.25).rotation.set(-0.42, 0, -s * 0.42); for (const s of [0, 1]) add(waist, box(0.05, 0.32, 0.02), A ? WHITE : RED, 0.05 + s * 0.055, 0.22 - s * 0.04, 0.355).rotation.set(-0.24, 0, 0.05 * s); }

  const arms = [-1, 1].map(s => {
    const g = new THREE.Group(), n = 6; g.position.set(s * (A ? 0.25 : 0.25), A ? 0.5 : 0.46, 0); waist.add(g);
    if (A) add(g, ball(0.088, 12, 10), top, 0, -0.01, 0);
    for (let i = 0; i < (A ? n : 5); i++) { const r = A ? 0.085 - i * 0.004 : B === "padding" ? 0.115 : 0.095 + i * (L.stripes ? 0.014 : 0.004); add(g, new THREE.CylinderGeometry(r, r + (L.stripes ? 0.01 : -0.002), 0.092, 12), L.stripes ? STRIPES[i] : top, 0, -0.05 - i * 0.085, 0); }
    if (B === "suit") add(g, new THREE.CylinderGeometry(0.066, 0.066, 0.04, 12), WHITE, 0, -0.535, 0);
    add(g, ball(A ? 0.068 : 0.085, 12, 10), B === "dino" ? top : SKIN, 0, A ? -0.59 : -0.5, 0);
    if (L.phone && s > 0) add(g, box(0.13, 0.22, 0.02), mat("#9fd4ff"), 0, A ? -0.68 : -0.6, 0.07);
    return g;
  });

  // 머리
  waist.add(head); head.position.y = A ? 0.65 : 0.62; head.scale.setScalar(L.head || 1);
  add(head, new THREE.CylinderGeometry(0.12, 0.13, 0.16, 12), SKIN, 0, -0.03, 0);
  add(head, ball(0.37, 26, 20), SKIN, 0, 0.3, 0).scale.set(A ? 0.92 : 1, A ? 1 : 0.94, 0.95);
  const cap = (r, tilt, m, y = 0.32, part = 0.5) => { const c = add(head, new THREE.SphereGeometry(r, 26, 14, 0, Math.PI * 2, 0, Math.PI * part), m, 0, y, -0.035); c.rotation.x = tilt; return c; };
  const blob = (r, m, x, y, z, sx, sy, sz, rx = 0, rz = 0) => { const q = add(head, ball(r, 18, 12), m, x, y, z); q.scale.set(sx, sy, sz); q.rotation.set(rx, 0, rz); return q; };
  const face = { happy: [], worry: [] }, masked = L.hair === "ninja";
  for (const s of [-1, 1]) {
    add(head, ball(A ? 0.036 : 0.05, 12, 10), EYE, s * 0.13, 0.29, A ? 0.335 : 0.333).scale.y = 1.35; add(head, ball(0.012, 6, 6), WHITE, s * 0.13 + 0.013, 0.312, A ? 0.369 : 0.382);
    if (!masked && L.hair !== "dino" && L.hair !== "bob") add(head, ball(0.07, 10, 8), SKIN, s * (A ? 0.34 : 0.37), 0.28, 0);
    if ((A || L.size > 1) && look !== "삼촌" && look !== "이모") add(head, box(0.1, 0.02, 0.02), hairM === GREY ? GREY : HAIR, s * 0.135, 0.395, 0.332).rotation.z = -s * 0.1;
    if ((!A || L.blush || look === "이모") && !masked) add(head, ball(0.055, 10, 8), BLUSH, s * 0.215, 0.19, 0.29).scale.set(1, 0.65, 0.35);
    if (L.glasses) add(head, new THREE.TorusGeometry(0.09, 0.013, 6, 20), BLACK, s * 0.13, 0.29, 0.38);
  }
  if (!masked) {
    if (look === "삼촌" || look === "이모") { // 웃는 입과 겁먹은 얼굴(입, 처진 눈썹, 땀)을 바꿔 낀다
      const k = (g, m, x, y, z, rz = 0) => { const q = add(head, g, m, x, y, z); q.rotation.z = rz; q.userData.keep = true; return q; };
      face.happy.push(k(new THREE.TorusGeometry(0.075, 0.013, 6, 16, Math.PI * 0.7), MOUTH, 0, 0.215, 0.338, Math.PI * 1.15), ...[-1, 1].map(s => k(box(0.1, 0.02, 0.02), HAIR, s * 0.135, 0.395, 0.332, -s * 0.1)));
      face.worry.push(k(new THREE.TorusGeometry(0.06, 0.014, 6, 16, Math.PI * 0.8), MOUTH, 0, 0.12, 0.33, Math.PI * 0.1), ...[-1, 1].map(s => k(box(0.11, 0.022, 0.02), HAIR, s * 0.135, 0.415, 0.33, -s * 0.42)), k(new THREE.ConeGeometry(0.03, 0.09, 10), DROP, 0.27, 0.44, 0.235), k(ball(0.032, 12, 10), DROP, 0.27, 0.395, 0.238));
      face.worry.forEach(q => q.visible = false);
    } else if (A || L.smile) add(head, new THREE.TorusGeometry(0.075, 0.013, 6, 16, Math.PI * 0.7), MOUTH, 0, 0.215, 0.338).rotation.z = Math.PI * 1.15; else add(head, ball(0.05, 12, 8), MOUTH, 0, 0.14, 0.33).scale.set(1.3, 0.8, 0.5);
    if (A) add(head, ball(0.028, 8, 6), SKIN, 0, 0.24, 0.36);
  }
  const flower = m => { for (let i = 0; i < 5; i++) add(head, ball(0.05, 8, 8), i % 2 ? GOLD : m, (i - 2) * 0.12, 0.66 - Math.abs(i - 2) * 0.025, 0.14); };
  ({
    side() { cap(0.385, -0.62, HAIR, 0.33, 0.54); blob(0.25, HAIR, 0.07, 0.6, 0.08, 1.2, 0.5, 1.02, 0.28, -0.14); blob(0.14, HAIR, -0.2, 0.55, 0.1, 0.9, 0.55, 1.2, 0.3, 0.5); for (const s of [-1, 1]) blob(0.1, HAIR, s * 0.33, 0.38, 0.02, 0.35, 1.1, 1); },
    bob() { cap(0.4, -0.42, BROWN, 0.32, 0.54); blob(0.37, BROWN, 0, 0.2, -0.13, 1.08, 1.02, 0.82); for (const s of [-1, 1]) { blob(0.2, BROWN, s * 0.335, 0.18, 0.02, 0.5, 1.45, 0.85, 0, s * 0.06); blob(0.2, BROWN, s * 0.17, 0.53, 0.19, 1.05, 0.5, 0.72, 0.4, -s * 0.55); add(head, ball(0.022, 8, 8), GOLD, s * 0.36, 0.07, 0.17); } },
    bun() { cap(0.39, -0.4, hairM); for (const s of [-1, 1]) blob(0.2, hairM, s * 0.16, 0.5, 0.17, 1, 0.72, 0.8, 0, -s * 0.75); blob(0.15, hairM, 0, 0.12, -0.4, 1.25, 0.9, 0.9); add(head, new THREE.CylinderGeometry(0.017, 0.017, 0.52, 8), GOLD, 0, 0.13, -0.45).rotation.z = Math.PI / 2; },
    scholar() { cap(0.385, -0.45, hairM); for (const [r, y] of [[0.3, 0.62], [0.24, 0.74], [0.17, 0.84]]) add(head, new THREE.CylinderGeometry(r, r * 0.86, 0.15, 6), BLACK, 0, y, -0.05); add(head, new THREE.ConeGeometry(0.14, 0.4, 12), hairM, 0, 0, 0.26).rotation.x = Math.PI - 0.2; for (const s of [-1, 1]) add(head, box(0.13, 0.03, 0.03), hairM, s * 0.07, 0.18, 0.36).rotation.z = s * -0.35; },
    perm() { cap(0.4, -0.4, hairM); for (let i = 0; i < 16; i++) { const a = i * 2.4, h = i / 16; blob(0.12, hairM, Math.sin(a) * (0.4 - h * 0.24), 0.38 + h * 0.32, Math.cos(a) * (0.36 - h * 0.22) - 0.08, 1, 1, 1); } },
    thin() { const c = cap(0.385, -0.95, hairM, 0.3, 0.42); c.scale.y = 1; for (const x of [-0.08, 0.02, 0.12]) add(head, new THREE.TorusGeometry(0.33, 0.012, 6, 16, 1.5), hairM, x, 0.33, 0).rotation.set(0, Math.PI / 2, 0); },
    bald() { for (const s of [-1, 1]) blob(0.14, hairM, s * 0.33, 0.33, -0.1, 0.45, 0.9, 1.2); blob(0.2, hairM, 0, 0.2, -0.28, 1.5, 0.7, 0.6); blob(0.13, hairM, 0, 0.08, 0.29, 1.1, 0.75, 0.6); for (const s of [-1, 1]) add(head, new THREE.TorusGeometry(0.08, 0.01, 6, 18), GOLD, s * 0.13, 0.28, 0.375); },
    towel() { const T = mat("#fff3dc"); cap(0.4, -0.4, hairM); cap(0.42, -0.5, T, 0.35, 0.5); for (const s of [-1, 1]) { const r = add(head, new THREE.TorusGeometry(0.1, 0.062, 10, 20), T, s * 0.42, 0.42, 0.02); r.rotation.y = Math.PI / 2; } },
    pony() { cap(0.4, -0.38, hairM, 0.32, 0.53); for (const s of [-1, 1]) blob(0.2, hairM, s * 0.15, 0.53, 0.18, 1.05, 0.5, 0.75, 0.35, -s * 0.5); add(head, new THREE.TorusGeometry(0.07, 0.03, 8, 14), RED, 0, 0.5, -0.4); blob(0.15, hairM, 0, 0.28, -0.5, 0.85, 1.9, 0.8, 0.3); },
    messy() { cap(0.4, -0.38, hairM, 0.32, 0.54); for (let i = 0; i < 9; i++) { const a = i * 0.7; const q = add(head, new THREE.ConeGeometry(0.1, 0.24, 7), hairM, Math.sin(a) * 0.23, 0.64 + (i % 2) * 0.05, Math.cos(a) * 0.2 - 0.02); q.rotation.set(Math.cos(a) * 0.9, 0, -Math.sin(a) * 0.9); } },
    bokgeon() { const N = mat("#20233a"); cap(0.4, -0.35, HAIR, 0.32, 0.52); cap(0.43, -0.42, N, 0.33); add(head, box(0.46, 0.5, 0.05), N, 0, 0.02, -0.36).rotation.x = 0.12; add(head, box(0.1, 0.07, 0.03), GOLD, 0, 0.6, 0.27).rotation.x = -0.7; },
    braid() { cap(0.4, -0.35, HAIR, 0.32, 0.52); for (let i = 0; i < 4; i++) add(head, ball(0.1 - i * 0.01, 10, 8), HAIR, 0, 0.12 - i * 0.13, -0.38); add(head, box(0.17, 0.2, 0.04), RED, 0, -0.42, -0.39); add(head, new THREE.TorusGeometry(0.385, 0.03, 8, 26), RED, 0, 0.4, 0).rotation.x = Math.PI / 2 - 0.35; },
    tiger() { const T = mat("#f2a33a"); cap(0.42, -0.4, T, 0.33, 0.56); for (const s of [-1, 1]) { add(head, ball(0.12, 12, 10), T, s * 0.27, 0.68, -0.02); add(head, ball(0.07, 10, 8), WHITE, s * 0.27, 0.68, 0.07); add(head, ball(0.035, 8, 8), EYE, s * 0.1, 0.63, 0.24); } for (const y of [-0.12, 0, 0.12]) add(head, box(0.3 - Math.abs(y), 0.035, 0.03), BLACK, 0, 0.42 + y, -0.44); add(head, box(0.04, 0.12, 0.03), BLACK, 0, 0.71, 0.13).rotation.x = -0.9; },
    buns() { cap(0.4, -0.35, HAIR, 0.32, 0.52); for (const s of [-1, 1]) { add(head, ball(0.15), HAIR, s * 0.36, 0.6, -0.05); add(head, ball(0.06, 8, 8), RED, s * 0.27, 0.53, 0); } flower(mat("#ff9fbf")); },
    mop() { cap(0.41, -0.3, HAIR, 0.32, 0.55); blob(0.3, HAIR, 0, 0.5, 0.13, 1.15, 0.5, 0.85); },
    curly() { cap(0.4, -0.35, hairM, 0.32, 0.54); for (let i = 0; i < 6; i++) add(head, ball(0.14, 10, 8), hairM, Math.sin(i * 1.05) * 0.22, 0.6, Math.cos(i * 1.05) * 0.2); },
    dino() { cap(0.44, -0.5, top, 0.32, 0.62); blob(0.27, top, 0, 0.62, 0.18, 1.1, 0.6, 1); for (const s of [-1, 1]) { add(head, ball(0.085, 12, 10), WHITE, s * 0.17, 0.76, 0.16); add(head, ball(0.045, 10, 8), EYE, s * 0.17, 0.77, 0.225); add(head, new THREE.ConeGeometry(0.035, 0.08, 6), WHITE, s * 0.12, 0.49, 0.38).rotation.x = Math.PI; } for (let i = 0; i < 3; i++) { const q = add(head, new THREE.ConeGeometry(0.08, 0.18, 8), GOLD, 0, 0.78 - i * 0.2, -0.22 - i * 0.12); q.rotation.x = -0.7 - i * 0.4; } },
    ninja() { cap(0.41, 0, top, 0.31, 0.44); const m = add(head, new THREE.SphereGeometry(0.405, 26, 12, 0, Math.PI * 2, Math.PI * 0.55, Math.PI * 0.45), top, 0, 0.31, 0); m.scale.z = 0.97; add(head, new THREE.TorusGeometry(0.4, 0.035, 8, 26), RED, 0, 0.44, 0).rotation.x = Math.PI / 2; for (const s of [-1, 1]) add(head, box(0.08, 0.34, 0.03), RED, s * 0.07, 0.3, -0.42).rotation.z = s * 0.35; },
  })[L.hair]();

  // 부위마다 한 덩어리로 합친다(그리는 부담 줄이기)
  const at = g => [g.position.clone(), g.scale.clone()], reset = g => { g.position.set(0, 0, 0); g.scale.setScalar(1); };
  for (const g of [...arms, ...legs, head, waist]) { g.userData.home = g.parent; }
  for (const g of [...arms, ...legs, head]) { g.removeFromParent(); const [p, c] = at(g); reset(g); bake(g); g.position.copy(p); g.scale.copy(c); }
  { waist.removeFromParent(); const [p] = at(waist); reset(waist); bake(waist); waist.position.copy(p); }
  for (const g of [waist, ...arms, ...legs, head]) g.userData.home.add(g);
  root.scale.setScalar(L.size); scene.add(root);
  return { look, face, root, rig, waist, head, arms, legs, size: L.size, phase: Math.random() * 6, pos: root.position, dir: new THREE.Vector3(0, 0, 1) };
}

// 자세: [눕기, 높이, 허리, 고개, 팔 앞뒤, 팔 벌림, 다리]
const POSE = {
  stand: [0, 0, 0, 0, 0, 0.12, 0], run: [0, 0, 0.2, -0.1, 0, 0.26, 0], walk: [0, 0, 0.03, 0, 0, 0.12, 0], jump: [0, 0.12, 0.25, -0.15, -1.9, 0.7, -0.75],
  wind: [0, -0.06, -0.3, -0.05, -2.9, -0.12, 0], slide: [1.45, 0.24, 0, -1.05, -2.95, -0.1, 0], flop: [1.5, 0.2, 0, -0.1, -2.6, 0.6, 0], stuck: [2.6, 1.12, 0, 0, -2.4, 0.9, 0],
  bow: [0, -0.3, 1.25, 0.25, -1.55, -0.18, -1.45], nod: [0, 0, 0.5, 0.15, -0.55, -0.25, 0], tada: [0, 0, -0.1, -0.15, -2.6, 0.5, 0], count: [0, 0, 0.12, 0.38, -1.3, -0.25, 0],
  sit: [0, -0.4, 0.04, 0, -0.75, -0.2, -1.5], phone: [0, 0, 0.08, 0.3, -1.35, -0.1, 0], cook: [0, 0, 0.18, 0.2, -0.95, -0.15, 0], sleep: [-1.52, 0.14, 0, 0, -0.1, 0.2, 0], fear: [0, 0, -0.06, 0.06, -1.2, -0.42, 0],
};
export function pose(p, name, dt, speed = 0) {
  const [lie, y, bend, nod, arm, wide, leg] = POSE[name], k = 1 - Math.exp(-dt * (name === "slide" || name === "jump" ? 26 : 14)), to = (o, a, v) => o[a] = lerp(o[a], v, k);
  p.phase += dt * (speed ? 5 + speed * 1.9 : 3); const sw = Math.sin(p.phase), run = name === "run" ? 1 : name === "walk" ? 0.5 : 0, kick = name === "stuck" ? 1 : 0, shake = name === "fear" ? Math.sin(p.phase * 11) * 0.035 : 0, alive = speed ? 0 : sw * 0.018;
  to(p.rig.rotation, "x", lie); to(p.rig.position, "y", y + run * Math.abs(sw) * 0.09); to(p.waist.rotation, "x", bend + alive); to(p.head.rotation, "x", nod); to(p.rig.rotation, "z", run * sw * 0.07 + shake);
  p.arms.forEach((a, i) => { const s = i ? 1 : -1; to(a.rotation, "x", arm + run * s * sw * 1.1 + (name === "cook" && i ? sw * 0.3 : 0)); to(a.rotation, "z", s * wide); });
  p.legs.forEach((l, i) => { const s = i ? 1 : -1; to(l.rotation, "x", leg - run * s * sw * 1.05 + kick * s * Math.sin(p.phase * 6) * 0.8); });
  p.root.rotation.y = Math.atan2(p.dir.x, p.dir.z);
}
