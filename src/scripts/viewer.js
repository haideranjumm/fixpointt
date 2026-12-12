// FixPoint: the 3D device in the picker. Loaded only when the picker scrolls into view.
// Every model is built from code (no downloads): drag to rotate, tap a part to pick the repair,
// "Take apart" explodes the device so the inner parts can be reached.
// It talks to site.js through two events on [data-picker]: 'fp:state' (in) and 'fp:part' (out).
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

const root = document.querySelector('[data-picker]');
const stage = document.querySelector('[data-v3]');
const D = JSON.parse(document.getElementById('fp-data').textContent);
const L = D.L;
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const coarse = matchMedia('(pointer: coarse)').matches;

// Which repair a part stands for, per device. Parts not listed are shown but not selectable.
const FIXMAP = {
  phone: { glass: 'screen', screen: 'screen', battery: 'battery', port: 'port', camera: 'cam', board: 'other', back: 'other' },
  tablet: { glass: 'screen', screen: 'screen', battery: 'battery', port: 'port', board: 'other', back: 'other' },
  laptop: { screen: 'screen', lid: 'screen', battery: 'battery', keyboard: 'key', fan: 'heat', ssd: 'data', ram: 'slow', board: 'boot', trackpad: 'other' },
  pc: { fan: 'heat', cooler: 'heat', ssd: 'data', ram: 'slow', psu: 'boot', board: 'boot', gpu: 'other' },
};
const PINK = new THREE.Color('#ff3d9a');
const AMBER = new THREE.Color('#ffae42');

// ---------- geometry helpers ----------
function rr(w, h, r) {
  r = Math.max(0.001, Math.min(r, w / 2, h / 2));
  const s = new THREE.Shape(), x = -w / 2, y = -h / 2;
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y); s.absarc(x + w - r, y + r, r, -Math.PI / 2, 0, false);
  s.lineTo(x + w, y + h - r); s.absarc(x + w - r, y + h - r, r, 0, Math.PI / 2, false);
  s.lineTo(x + r, y + h); s.absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI, false);
  s.lineTo(x, y + r); s.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5, false);
  return s;
}
// A rounded slab w x h in the XY plane, d thick along Z, centred.
function slab(w, h, d, r, hole) {
  const b = Math.min(d * 0.32, 0.12);
  const s = rr(w - 2 * b, h - 2 * b, r - b);
  if (hole) s.holes.push(rr(hole[0], hole[1], hole[2]));
  const g = new THREE.ExtrudeGeometry(s, { depth: Math.max(d - 2 * b, 0.001), bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelSegments: 3, curveSegments: 14 });
  g.translate(0, 0, -(d - 2 * b) / 2);
  return g;
}
// The same, lying flat: thickness along Y (for laptops).
const slabY = (w, depth, t, r) => slab(w, depth, t, r).rotateX(-Math.PI / 2);
// A flat rounded face with 0..1 UVs, for screens.
function face(w, h, r) {
  const g = new THREE.ShapeGeometry(rr(w, h, r), 14);
  const p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, (p.getX(i) + w / 2) / w, (p.getY(i) + h / 2) / h);
  return g;
}
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const cylZ = (r, len, seg = 32) => new THREE.CylinderGeometry(r, r, len, seg).rotateX(Math.PI / 2);
const cylX = (r, len, seg = 32) => new THREE.CylinderGeometry(r, r, len, seg).rotateZ(Math.PI / 2);
const cylY = (r, len, seg = 32) => new THREE.CylinderGeometry(r, r, len, seg);

// ---------- materials ----------
const std = (color, roughness = 0.45, metalness = 0.1, x = {}) => new THREE.MeshStandardMaterial({ color, roughness, metalness, ...x });
const metal = (color, roughness = 0.28) => std(color, roughness, 0.9);
const pcb = () => std('#12203a', 0.55, 0.2);
const chip = () => std('#17161d', 0.4, 0.3);
const shield = () => metal('#b8bcc6', 0.32);
const gold = () => std('#c99a3e', 0.35, 0.85, { emissive: '#5a3a08', emissiveIntensity: 0.4 });
const glow = (c, i = 1.6) => std('#0b0a10', 0.4, 0.1, { emissive: c, emissiveIntensity: i });
const darkGlass = () => new THREE.MeshPhysicalMaterial({ color: '#0d0e16', roughness: 0.08, metalness: 0.2, clearcoat: 1, clearcoatRoughness: 0.05 });
const coverGlass = () => new THREE.MeshPhysicalMaterial({ color: '#dfe6ff', roughness: 0.03, metalness: 0, clearcoat: 1, transparent: true, opacity: 0.2, depthWrite: false, envMapIntensity: 2.2 });

function mesh(geo, mat, x = 0, y = 0, z = 0) { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); return m; }

// The glowing screen image: drawn once on a canvas.
let screenTex;
function screenTexture() {
  if (screenTex) return screenTex;
  const c = document.createElement('canvas'); c.width = 512; c.height = 1024;
  const g = c.getContext('2d');
  const bg = g.createLinearGradient(0, 0, 512, 1024);
  bg.addColorStop(0, '#1d0f2e'); bg.addColorStop(0.55, '#0b0914'); bg.addColorStop(1, '#2a0f1f');
  g.fillStyle = bg; g.fillRect(0, 0, 512, 1024);
  const blob = (x, y, r, col) => { const rg = g.createRadialGradient(x, y, 0, x, y, r); rg.addColorStop(0, col); rg.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = rg; g.fillRect(0, 0, 512, 1024); };
  blob(400, 180, 360, 'rgba(255,61,154,0.55)');
  blob(90, 880, 340, 'rgba(255,174,66,0.38)');
  g.strokeStyle = 'rgba(255,255,255,0.06)'; g.lineWidth = 1;
  for (let i = 0; i <= 512; i += 32) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 1024); g.stroke(); }
  for (let i = 0; i <= 1024; i += 32) { g.beginPath(); g.moveTo(0, i); g.lineTo(512, i); g.stroke(); }
  g.fillStyle = '#fff'; g.textAlign = 'center';
  g.font = '600 76px Geist, ui-sans-serif, system-ui, sans-serif';
  g.shadowColor = 'rgba(255,61,154,0.9)'; g.shadowBlur = 28;
  g.fillText('FixPoint', 246, 540);
  g.fillStyle = '#ffae42'; g.fillText('.', 418, 540);
  screenTex = new THREE.CanvasTexture(c);
  screenTex.colorSpace = THREE.SRGBColorSpace;
  screenTex.anisotropy = 4;
  return screenTex;
}
const screenMat = () => new THREE.MeshBasicMaterial({ map: screenTexture(), toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });

// ---------- models ----------
// Each builder returns { group, parts: [{ key, obj, out: [x,y,z] }], spin: [objects that rotate] }.
function lensSet(kind, w, h) {
  // xy positions of lenses. The back is seen from behind, so "top left" there is +x here.
  const tl = (dx, dy) => [w / 2 - dx, h / 2 - dy];
  switch (kind) {
    case 'pro': return { bump: { x: tl(1.55, 1.55), s: 2.75, r: 0.75 }, lenses: [[...tl(1.0, 0.98), 0.5], [...tl(1.0, 2.12), 0.5], [...tl(2.1, 1.55), 0.5]], flash: tl(2.1, 0.75) };
    case 'duo': return { bump: { x: tl(1.3, 1.6), s: [1.7, 2.75], r: 0.7 }, lenses: [[...tl(1.3, 1.0), 0.48], [...tl(1.3, 2.2), 0.48]], flash: tl(2.5, 1.0) };
    case 'single': return { lenses: [[...tl(1.0, 1.0), 0.42]], flash: tl(1.0, 1.9) };
    case 'vert': return { lenses: [[...tl(1.1, 1.0), 0.45], [...tl(1.1, 2.15), 0.45], [...tl(1.1, 3.3), 0.45]], flash: tl(2.2, 1.0) };
    case 'bar': return { bar: { y: h / 2 - 1.9, hgt: 1.5 }, lenses: [[w / 2 - 1.4, h / 2 - 1.9, 0.48], [w / 2 - 2.6, h / 2 - 1.9, 0.48]], flash: [w / 2 - 3.6, h / 2 - 1.9] };
    case 'circle': return { disc: { x: [0, h / 2 - 2.6], r: 1.9 }, lenses: [[-0.75, h / 2 - 2.0, 0.42], [0.75, h / 2 - 2.0, 0.42], [-0.75, h / 2 - 3.2, 0.42], [0.75, h / 2 - 3.2, 0.42]] };
    default: return { lenses: [[...tl(1.0, 1.0), 0.45], [...tl(1.0, 2.1), 0.45]], flash: tl(2.0, 1.0) };
  }
}

function buildPhone(look) {
  const tablet = look.kind === 'tablet';
  const s = look.scale || 1;
  const w = (tablet ? 12.4 : 7.2) * s, h = (tablet ? 17.6 : 14.8) * s, d = tablet ? 0.62 : 0.82, r = tablet ? 1.0 : 1.05 * s;
  const group = new THREE.Group(), parts = [];
  const add = (key, obj, out) => { group.add(obj); parts.push({ key, obj, out }); };
  const frameCol = look.frame || look.color;

  // back cover, with the camera bump or bar
  const cam = lensSet(tablet ? 'single' : look.cam, w, h);
  const back = new THREE.Group();
  back.add(mesh(slab(w, h, 0.1, r), new THREE.MeshPhysicalMaterial({ color: look.color, roughness: look.matte ? 0.55 : 0.18, metalness: 0.35, clearcoat: look.matte ? 0.2 : 1, clearcoatRoughness: 0.15 })));
  if (cam.bump) { const sz = Array.isArray(cam.bump.s) ? cam.bump.s : [cam.bump.s, cam.bump.s]; back.add(mesh(slab(sz[0], sz[1], 0.14, cam.bump.r), metal(frameCol, 0.35), cam.bump.x[0], cam.bump.x[1], -0.1)); }
  if (cam.bar) back.add(mesh(slab(w - 0.3, cam.bar.hgt, 0.22, cam.bar.hgt / 2), darkGlass(), 0, cam.bar.y, -0.12));
  if (cam.disc) back.add(mesh(cylZ(cam.disc.r, 0.22, 48), metal(frameCol, 0.3), cam.disc.x[0], cam.disc.x[1], -0.12));
  back.position.z = -d / 2 + 0.05;
  add('back', back, [w * 1.2, 0, -2.8]);

  // camera module: metal rings with dark glass and a flash
  const camera = new THREE.Group();
  for (const [x, y, lr] of cam.lenses) {
    camera.add(mesh(cylZ(lr, 0.34), metal('#cfd2da', 0.25), x, y, 0));
    camera.add(mesh(cylZ(lr * 0.74, 0.36), darkGlass(), x, y, 0));
    camera.add(mesh(cylZ(lr * 0.3, 0.37), std('#2a3b8f', 0.05, 0.4, { emissive: '#1b2766', emissiveIntensity: 0.6 }), x, y, 0));
  }
  if (cam.flash) camera.add(mesh(cylZ(0.17, 0.3), std('#fff4d6', 0.3, 0, { emissive: '#ffd58a', emissiveIntensity: 0.5 }), cam.flash[0], cam.flash[1], 0));
  camera.position.z = -d / 2 - 0.07;
  add('camera', camera, [w * 0.92, 0, -2.1]);

  // logic board with chips, shields and gold contacts
  const board = new THREE.Group();
  const bw = tablet ? w * 0.2 : w * 0.8, bh = tablet ? h * 0.72 : h * 0.27;
  const bx = tablet ? w * 0.36 : 0, by = tablet ? 0 : h * 0.31;
  board.add(mesh(slab(bw, bh, 0.06, 0.25), pcb()));
  board.add(mesh(box(bw * 0.42, bw * (tablet ? 0.5 : 0.32), 0.12), shield(), -bw * 0.12, tablet ? bh * 0.22 : 0, 0.08));
  board.add(mesh(box(bw * 0.22, bw * 0.22, 0.1), chip(), bw * 0.26, tablet ? -bh * 0.05 : bh * 0.16, 0.07));
  board.add(mesh(box(bw * 0.18, bw * 0.12, 0.08), chip(), bw * 0.28, tablet ? -bh * 0.22 : -bh * 0.22, 0.06));
  for (let i = 0; i < 6; i++) board.add(mesh(box(0.08, 0.5, 0.02), gold(), -bw * 0.4 + i * 0.16, tablet ? -bh * 0.4 : -bh * 0.32, 0.04));
  board.position.set(bx, by, -0.05);
  add('board', board, [w * 0.62, h * 0.08, -1.4]);

  // battery
  const battery = new THREE.Group();
  const aw = tablet ? w * 0.6 : w * 0.66, ah = tablet ? h * 0.74 : h * 0.47;
  battery.add(mesh(slab(aw, ah, 0.22, 0.25), std('#1e1d27', 0.5, 0.3)));
  battery.add(mesh(slab(aw * 0.78, ah * 0.14, 0.02, 0.06), std('#ffae42', 0.4, 0.1, { emissive: '#8a4d00', emissiveIntensity: 0.5 }), 0, ah * 0.28, 0.12));
  battery.add(mesh(box(aw * 0.5, 0.06, 0.02), std('#9a96a8', 0.5), 0, -ah * 0.12, 0.12));
  battery.add(mesh(box(aw * 0.36, 0.06, 0.02), std('#9a96a8', 0.5), -aw * 0.07, -ah * 0.2, 0.12));
  battery.position.set(tablet ? -w * 0.1 : 0, tablet ? 0 : -h * 0.13, -0.08);
  add('battery', battery, [w * 0.28, 0, -0.7]);

  // frame: a metal ring with side buttons
  const frame = new THREE.Group();
  const t = 0.24;
  frame.add(mesh(slab(w, h, d, r, [w - 2 * t, h - 2 * t, r - t]), metal(frameCol, 0.25)));
  frame.add(mesh(slab(w - 2 * t, h - 2 * t, 0.06, r - t), std('#22212b', 0.6, 0.5), 0, 0, 0.12));
  if (!tablet) {
    frame.add(mesh(box(0.12, 1.6, 0.3), metal(frameCol, 0.3), w / 2 + 0.03, h * 0.18, 0));
    frame.add(mesh(box(0.12, 1.0, 0.3), metal(frameCol, 0.3), -w / 2 - 0.03, h * 0.24, 0));
    frame.add(mesh(box(0.12, 1.0, 0.3), metal(frameCol, 0.3), -w / 2 - 0.03, h * 0.14, 0));
  }
  add('frame', frame, [-w * 0.12, 0, 0]);

  // charging port and speaker holes, at the bottom edge
  const port = new THREE.Group();
  port.add(mesh(slab(tablet ? 1.0 : 0.95, 0.34, 0.28, 0.14), metal('#2a2a33', 0.4)));
  port.add(mesh(slab(0.7, 0.14, 0.3, 0.06), std('#050507', 0.8)));
  for (let i = 0; i < 5; i++) { port.add(mesh(cylY(0.05, 0.3, 10), std('#050507', 0.8), -1.6 + i * 0.22, 0, 0)); port.add(mesh(cylY(0.05, 0.3, 10), std('#050507', 0.8), 0.72 + i * 0.22, 0, 0)); }
  port.position.set(0, -h / 2 + 0.12, 0);
  add('port', port, [0, -2.2, 0.6]);

  // display panel with the glowing screen, and a camera cut-out
  const screen = new THREE.Group();
  screen.add(mesh(slab(w - 0.14, h - 0.14, 0.09, r - 0.07), std('#050507', 0.35, 0.2)));
  const img = mesh(face(w - 0.5, h - 0.5, r - 0.25), screenMat(), 0, 0, 0.065);
  screen.add(img);
  if (!tablet) screen.add(mesh(slab(1.6, 0.48, 0.02, 0.24), std('#000', 0.3), 0, h / 2 - 0.75, 0.06));
  screen.position.z = d / 2 - 0.1;
  add('screen', screen, [-w * 0.55, 0, 1.2]);

  // cover glass
  const glass = new THREE.Group();
  glass.add(mesh(slab(w, h, 0.06, r), coverGlass()));
  glass.position.z = d / 2 - 0.02;
  add('glass', glass, [-w * 0.98, 0, 2.2]);

  return { group, parts, spin: [] };
}

function buildLaptop(look) {
  const W = 30, Dp = 21, group = new THREE.Group(), parts = [], spin = [];
  const add = (key, obj, out, parent = group) => { parent.add(obj); parts.push({ key, obj, out }); };
  const body = metal(look.color, 0.32);

  const base = new THREE.Group();
  base.add(mesh(slabY(W, Dp, 0.4, 1.1), body, 0, 0.2, 0));
  for (const [x, z] of [[-W * 0.4, -Dp * 0.38], [W * 0.4, -Dp * 0.38], [-W * 0.4, Dp * 0.38], [W * 0.4, Dp * 0.38]]) base.add(mesh(cylY(0.5, 0.12, 20), std('#15151a', 0.9), x, -0.04, z));
  add('case', base, [0, -2.6, 0]);

  const battery = new THREE.Group();
  for (const x of [-W * 0.24, 0, W * 0.24]) {
    battery.add(mesh(slabY(W * 0.22, Dp * 0.3, 0.42, 0.3), std('#1e1d27', 0.5, 0.3), x, 0, 0));
    battery.add(mesh(box(W * 0.16, 0.02, Dp * 0.05), std('#ffae42', 0.4, 0.1, { emissive: '#8a4d00', emissiveIntensity: 0.5 }), x, 0.22, -Dp * 0.06));
  }
  battery.position.set(0, 0.62, Dp * 0.2);
  add('battery', battery, [0, -1.5, 0]);

  const board = new THREE.Group();
  board.add(mesh(slabY(W * 0.84, Dp * 0.36, 0.08, 0.3), pcb()));
  board.add(mesh(box(2.6, 0.24, 2.6), shield(), W * 0.04, 0.16, 0));
  board.add(mesh(box(1.8, 0.2, 1.4), chip(), W * 0.17, 0.14, -Dp * 0.06));
  for (let i = 0; i < 10; i++) board.add(mesh(box(0.1, 0.02, 0.9), gold(), -W * 0.38 + i * 0.3, 0.06, Dp * 0.13));
  board.position.set(0, 0.55, -Dp * 0.21);
  add('board', board, [0, -0.8, 0]);

  const ram = new THREE.Group();
  for (const z of [-0.9, 0.9]) { ram.add(mesh(box(6.6, 0.1, 1.5), std('#1a3f2e', 0.5, 0.2), 0, 0, z)); for (let i = 0; i < 4; i++) ram.add(mesh(box(1.1, 0.12, 0.9), chip(), -2.4 + i * 1.6, 0.06, z)); }
  ram.position.set(W * 0.27, 0.72, -Dp * 0.21);
  add('ram', ram, [0, 0.2, 0]);

  const ssd = new THREE.Group();
  ssd.add(mesh(box(4.4, 0.1, 1.2), std('#13243f', 0.5, 0.2)));
  ssd.add(mesh(box(1.4, 0.14, 0.9), chip(), -0.9, 0.06, 0));
  ssd.add(mesh(box(1.2, 0.14, 0.9), chip(), 0.9, 0.06, 0));
  ssd.add(mesh(box(0.5, 0.12, 0.9), gold(), 2.0, 0.02, 0));
  ssd.position.set(-W * 0.1, 0.72, -Dp * 0.21 + 2.2);
  add('ssd', ssd, [0, 0.2, 0.6]);

  const fan = new THREE.Group();
  fan.add(mesh(cylY(2.3, 0.62, 40), std('#26252f', 0.45, 0.6)));
  const blades = new THREE.Group();
  for (let i = 0; i < 9; i++) { const b = mesh(box(1.9, 0.5, 0.36), std('#3a3946', 0.5, 0.2), 1.0, 0, 0); const p = new THREE.Group(); p.rotation.y = (i / 9) * Math.PI * 2; b.rotation.x = 0.5; p.add(b); blades.add(p); }
  blades.position.y = 0.36; fan.add(blades); spin.push([blades, 'y']);
  fan.add(mesh(box(6.5, 0.18, 0.7), std('#b8733a', 0.3, 0.9), 3.6, 0.2, 0));
  fan.position.set(-W * 0.33, 0.85, -Dp * 0.2);
  add('fan', fan, [0, 0.3, 0]);

  const deck = new THREE.Group();
  deck.add(mesh(slabY(W, Dp, 0.3, 1.1), body, 0, 0, 0));
  const keyGeo = box(1.62, 0.18, 1.5), keyMat = std('#16151c', 0.7, 0.1);
  const keys = new THREE.InstancedMesh(keyGeo, keyMat, 14 * 5);
  const m4 = new THREE.Matrix4(); let n = 0;
  for (let row = 0; row < 5; row++) for (let col = 0; col < 14; col++) { m4.makeTranslation(-W * 0.39 + col * 1.85, 0.2, -Dp * 0.38 + row * 1.72); keys.setMatrixAt(n++, m4); }
  deck.add(keys);
  deck.add(mesh(box(9.5, 0.18, 1.5), keyMat, 0, 0.2, -Dp * 0.38 + 5 * 1.72));
  deck.position.y = 1.15;
  add('keyboard', deck, [0, -0.6, Dp + 3]);

  const pad = new THREE.Group();
  pad.add(mesh(slabY(10.5, 6.4, 0.06, 0.6), std(look.mac ? '#c9ccd3' : '#4a4d57', 0.25, 0.6)));
  pad.position.set(0, 1.32, Dp * 0.29);
  add('trackpad', pad, [0, 0.6, Dp + 3]);

  // lid on a hinge
  const hinge = new THREE.Group();
  hinge.position.set(0, 1.25, -Dp / 2 + 0.25);
  hinge.rotation.x = -1.92;
  group.add(hinge);
  const lid = new THREE.Group();
  lid.add(mesh(slabY(W, Dp, 0.32, 1.1), body, 0, 0.16, Dp / 2));
  lid.add(mesh(cylX(0.42, W * 0.7, 20), metal('#2a2a33', 0.4), 0, 0.1, 0.1));
  add('lid', lid, [0, 1.2, 0], hinge);
  const panel = new THREE.Group();
  panel.add(mesh(slabY(W - 0.6, Dp - 0.6, 0.12, 0.8), std('#050507', 0.35, 0.2), 0, 0, Dp / 2));
  panel.add(mesh(face(W - 1.8, Dp - 2.2, 0.4).rotateX(Math.PI / 2), screenMat(), 0, -0.11, Dp / 2 + 0.25));
  panel.position.y = -0.08;
  add('screen', panel, [0, -2.2, 0], hinge);

  return { group, parts, spin };
}

function buildPC(look) {
  const W = 20, H = 42, Dz = 40, group = new THREE.Group(), parts = [], spin = [];
  const add = (key, obj, out) => { group.add(obj); parts.push({ key, obj, out }); };
  const caseMat = std(look.color, 0.5, 0.55);
  const rgb = look.rgb ? PINK : new THREE.Color('#8a879a');

  const shell = new THREE.Group();
  shell.add(mesh(box(0.4, H, Dz), caseMat, -W / 2, 0, 0));
  shell.add(mesh(box(W, 0.4, Dz), caseMat, 0, H / 2, 0));
  shell.add(mesh(box(W, 0.4, Dz), caseMat, 0, -H / 2, 0));
  shell.add(mesh(box(W, H, 0.4), caseMat, 0, 0, -Dz / 2));
  shell.add(mesh(box(W, H, 0.8), std('#121118', 0.7, 0.3), 0, 0, Dz / 2));
  for (let i = 0; i < 9; i++) shell.add(mesh(box(W * 0.8, 0.18, 0.1), std('#2a2933', 0.6), 0, -H * 0.4 + i * 4.4, Dz / 2 + 0.42));
  add('case', shell, [0, 0, 0]);

  const side = new THREE.Group();
  side.add(mesh(box(0.2, H - 0.8, Dz - 0.8), coverGlass()));
  side.position.x = W / 2;
  add('case', side, [12, 0, 0]);

  const board = new THREE.Group();
  board.add(mesh(box(0.18, H * 0.66, Dz * 0.62), pcb()));
  board.add(mesh(box(0.5, 4.2, 4.2), shield(), 0.3, H * 0.13, -Dz * 0.06));
  for (let i = 0; i < 7; i++) board.add(mesh(box(0.06, 0.12, Dz * 0.4), gold(), 0.12, -H * 0.04 - i * 0.7, -Dz * 0.04));
  board.add(mesh(box(0.6, 6, 2.4), std('#1b1a22', 0.6, 0.5), 0.35, H * 0.2, -Dz * 0.27));
  board.position.set(-W / 2 + 0.5, H * 0.1, -Dz * 0.06);
  add('board', board, [1.5, 0, 0]);

  const cooler = new THREE.Group();
  for (let i = 0; i < 16; i++) cooler.add(mesh(box(6, 7, 0.08), metal('#c4c7d0', 0.3), 0, 0, -2.3 + i * 0.3));
  cooler.add(mesh(box(0.8, 0.8, 5), std('#b8733a', 0.3, 0.9), -2.6, -2.5, 0));
  const cf = new THREE.Group();
  cf.add(mesh(cylZ(3.1, 0.9, 40), std('#1b1a22', 0.5, 0.3)));
  const cb = new THREE.Group();
  for (let i = 0; i < 7; i++) { const p = new THREE.Group(); p.rotation.z = (i / 7) * Math.PI * 2; const b = mesh(box(1.3, 2.6, 0.12), std('#2c2b36', 0.5), 0, 1.4, 0); b.rotation.y = 0.5; p.add(b); cb.add(p); }
  cb.position.z = 0.5; cf.add(cb); spin.push([cb, 'z']);
  cf.add(mesh(new THREE.TorusGeometry(3.1, 0.12, 10, 48), glow(rgb, look.rgb ? 2.2 : 0.3), 0, 0, 0.5));
  cf.position.z = 2.9; cooler.add(cf);
  cooler.position.set(-W / 2 + 4, H * 0.23, -Dz * 0.12);
  add('cooler', cooler, [8, 0, 0]);

  const ram = new THREE.Group();
  for (let i = 0; i < 4; i++) {
    ram.add(mesh(box(3.2, 13, 0.32), std('#22212b', 0.5, 0.5), 0, 0, i * 0.75));
    ram.add(mesh(box(0.2, 12.4, 0.34), glow(rgb, look.rgb ? 2 : 0.25), 1.65, 0, i * 0.75));
  }
  ram.position.set(-W / 2 + 2.3, H * 0.22, Dz * 0.06);
  add('ram', ram, [5.5, 0, 0]);

  const ssd = new THREE.Group();
  ssd.add(mesh(box(0.2, 2.2, 8), std('#13243f', 0.5, 0.2)));
  ssd.add(mesh(box(0.25, 1.6, 2.2), chip(), 0.12, 0, -1.6));
  ssd.add(mesh(box(0.25, 1.6, 2.2), chip(), 0.12, 0, 1.4));
  ssd.position.set(-W / 2 + 0.75, -H * 0.03, -Dz * 0.08);
  add('ssd', ssd, [4, 0, 0]);

  const gpu = new THREE.Group();
  gpu.add(mesh(box(12, 4.4, 27), std('#1b1a22', 0.45, 0.6)));
  gpu.add(mesh(box(0.1, 0.4, 24), glow(rgb, look.rgb ? 2.4 : 0.3), 6.05, 1.2, 0));
  for (const z of [-7, 0, 7]) { const f = mesh(cylY(3, 0.3, 36), std('#2c2b36', 0.5, 0.3), 0, -2.3, z); gpu.add(f); }
  gpu.add(mesh(box(12.2, 0.6, 27.2), metal('#9da1ab', 0.35), 0, 2.1, 0));
  gpu.position.set(-W / 2 + 6.6, -H * 0.12, Dz * 0.02);
  add('gpu', gpu, [10.5, 0, 0]);

  const psu = new THREE.Group();
  psu.add(mesh(box(W - 2, 8, 15), std('#18171e', 0.55, 0.5)));
  psu.add(mesh(cylY(5, 0.2, 40), std('#2c2b36', 0.6), 0, 4.05, 0));
  psu.add(mesh(box(4, 0.1, 1), std('#ffae42', 0.4, 0.1, { emissive: '#8a4d00', emissiveIntensity: 0.6 }), W / 2 - 4, 4.06, -6));
  psu.position.set(0, -H / 2 + 4.6, -Dz * 0.28);
  add('psu', psu, [7, -1.5, 0]);

  const fans = new THREE.Group();
  for (const y of [12.5, 0, -12.5]) {
    const f = new THREE.Group();
    f.add(mesh(box(12, 12, 1.2), std('#16151c', 0.6, 0.3)));
    f.add(mesh(new THREE.TorusGeometry(5.3, 0.28, 12, 56), glow(rgb, look.rgb ? 2.6 : 0.35), 0, 0, 0.62));
    const bl = new THREE.Group();
    for (let i = 0; i < 7; i++) { const p = new THREE.Group(); p.rotation.z = (i / 7) * Math.PI * 2; const b = mesh(box(2.2, 4.6, 0.12), std('#2c2b36', 0.5), 0, 2.5, 0); b.rotation.y = 0.5; p.add(b); bl.add(p); }
    bl.position.z = 0.2; f.add(bl); spin.push([bl, 'z']);
    f.position.y = y; fans.add(f);
  }
  fans.position.set(0, 0, Dz / 2 - 1.4);
  add('fan', fans, [0, 0, 7]);

  return { group, parts, spin };
}

// The look follows brand and model, so an iPhone looks different from a Galaxy or a Pixel.
function lookFor(dev, brand, model) {
  const m = String(model || ''), b = String(brand || '');
  if (dev === 'phone') {
    const scale = /Max|Ultra|Plus|Fold/i.test(m) ? 1.07 : /SE|mini|Flip/i.test(m) ? 0.9 : 1;
    if (/iPhone/i.test(b)) return { kind: 'phone', scale, color: /Pro/i.test(m) ? '#8c8884' : '#2e3550', frame: /Pro/i.test(m) ? '#a9a5a0' : '#55607e', cam: /SE/.test(m) ? 'single' : /Pro|Duo/i.test(m) ? 'pro' : 'duo' };
    if (/Samsung/i.test(b)) return { kind: 'phone', scale, color: '#1e2638', frame: '#3b4560', cam: 'vert' };
    if (/Pixel/i.test(b)) return { kind: 'phone', scale, color: '#e6e1d6', frame: '#b9b4a8', cam: 'bar', matte: true };
    if (/Xiaomi|Huawei/i.test(b)) return { kind: 'phone', scale, color: '#1b1b22', frame: '#5b5a66', cam: 'circle' };
    return { kind: 'phone', scale, color: '#2a2a36', frame: '#55556a', cam: 'duo' };
  }
  if (dev === 'tablet') return { kind: 'tablet', scale: /mini/i.test(m) ? 0.85 : /Pro/i.test(m) ? 1.06 : 1, color: /iPad/i.test(b) ? '#b9bcc4' : '#2e3343', frame: /iPad/i.test(b) ? '#c9ccd3' : '#454b5e' };
  if (dev === 'laptop') return { kind: 'laptop', mac: /MacBook/i.test(b), color: /MacBook/i.test(b) ? '#b9bcc4' : /Lenovo/i.test(b) ? '#1d1d22' : '#4a4d57' };
  if (dev === 'pc') return { kind: 'pc', rgb: /Gaming/i.test(b) || !b, color: /iMac|Mac/i.test(b) ? '#b9bcc4' : '#1f1e26' };
  return { kind: 'phone', scale: 1, color: '#2e3550', frame: '#55607e', cam: 'pro' };
}

// ---------- scene ----------
const host = stage.querySelector('[data-v3-canvas]');
const tip = stage.querySelector('[data-v3-tip]');
const btn = stage.querySelector('[data-v3-explode]');
let renderer;
try {
  renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
} catch (e) { stage.hidden = true; throw e; }
renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.outputColorSpace = THREE.SRGBColorSpace;
host.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.55;
const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 500);
const key = new THREE.DirectionalLight('#ffffff', 1.6); key.position.set(4, 8, 10); scene.add(key);
const rimP = new THREE.PointLight('#ff3d9a', 60, 0, 1.6); scene.add(rimP);
const rimA = new THREE.PointLight('#ffae42', 40, 0, 1.6); scene.add(rimA);
scene.add(new THREE.AmbientLight('#b9a8ff', 0.25));

// a glowing ring the device floats above
const halo = new THREE.Mesh(new THREE.TorusGeometry(1, 0.012, 8, 96), new THREE.MeshBasicMaterial({ color: '#ff3d9a', transparent: true, opacity: 0.85, toneMapped: false }));
halo.rotation.x = Math.PI / 2;
const disc = new THREE.Mesh(new THREE.CircleGeometry(1, 64), new THREE.MeshBasicMaterial({ color: '#ff3d9a', transparent: true, opacity: 0.08, depthWrite: false, toneMapped: false }));
disc.rotation.x = -Math.PI / 2;
scene.add(halo, disc);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.08;
controls.enablePan = false;
controls.enableZoom = false;
controls.autoRotate = !reduce;
controls.autoRotateSpeed = 1.1;
controls.minPolarAngle = 0.35;
controls.maxPolarAngle = 2.2;
if (coarse) renderer.domElement.style.touchAction = 'pan-y';

// ---------- state ----------
let cur = null; // { dev, lookKey, group, parts, spin, meshes, dA, dE, center }
let state = window.__fpState || { dev: null, brand: null, model: null, sel: [] };
let explode = 0, explodeTo = 0, enter = 1, hover = null, idleAt = 0;

function frame(model) {
  // Fit the camera to the device, assembled and taken apart.
  const measure = (e) => { setExplode(model, e); model.group.updateMatrixWorld(true); return new THREE.Box3().setFromObject(model.group); };
  const bA = measure(0), bE = measure(1);
  setExplode(model, 0);
  const sA = bA.getBoundingSphere(new THREE.Sphere()), sE = bE.getBoundingSphere(new THREE.Sphere());
  const fit = (r) => r / Math.sin(THREE.MathUtils.degToRad(camera.fov / 2)) * 1.08;
  model.dA = fit(sA.radius); model.dE = fit(sE.radius);
  model.cA = sA.center; model.cE = sE.center;
  model.floor = bA.min.y;
  model.rad = sA.radius;
}
function setExplode(model, e) {
  const k = e * e * (3 - 2 * e);
  for (const p of model.parts) p.obj.position.set(p.home.x + p.out[0] * k, p.home.y + p.out[1] * k, p.home.z + p.out[2] * k);
}

function build(dev, look) {
  const kind = look.kind;
  const made = kind === 'laptop' ? buildLaptop(look) : kind === 'pc' ? buildPC(look) : buildPhone(look);
  const meshes = [];
  for (const p of made.parts) {
    p.home = p.obj.position.clone();
    p.fix = (FIXMAP[dev] || FIXMAP.phone)[p.key] || null;
    p.mats = [];
    p.obj.traverse((o) => {
      if (!o.isMesh) return;
      o.material = o.material.clone();
      const m = o.material;
      p.mats.push({ m, e: m.emissive ? m.emissive.clone() : null, ei: m.emissiveIntensity || 0, c: m.color ? m.color.clone() : null });
      o.userData.part = p;
      meshes.push(o);
    });
  }
  // stand phones and tablets upright, turn laptops and towers to show their best side
  if (kind === 'phone' || kind === 'tablet') made.group.rotation.y = -0.45;
  if (kind === 'laptop') made.group.rotation.y = -0.5;
  if (kind === 'pc') made.group.rotation.y = -0.7;
  return { dev, ...made, meshes };
}

function show(dev, look) {
  const lookKey = dev + JSON.stringify(look);
  if (cur && cur.lookKey === lookKey) return;
  const keepExplode = cur && cur.dev === dev;
  if (cur) { scene.remove(cur.group); cur.group.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } }); }
  cur = build(dev, look);
  cur.lookKey = lookKey;
  frame(cur);
  scene.add(cur.group);
  if (!keepExplode) { explode = explodeTo = 0; syncBtn(); }
  setExplode(cur, explode);
  enter = reduce ? 1 : 0;
  const r = cur.rad;
  const hr = (cur.dev === 'laptop' ? 0.62 : 0.55) * r;
  halo.scale.setScalar(hr); disc.scale.setScalar(hr);
  halo.position.y = disc.position.y = cur.floor - r * 0.08;
  rimP.position.set(-r * 1.6, r * 1.2, -r * 1.2);
  rimA.position.set(r * 1.7, -r * 0.4, r * 1.1);
  rimP.intensity = 4 * r * r; rimA.intensity = 2.6 * r * r;
  // reset the view to a three-quarter angle
  const d = THREE.MathUtils.lerp(cur.dA, cur.dE, explode);
  const up = cur.dev === 'laptop' ? 0.62 : 0.22;
  camera.position.set(cur.cA.x + d * 0.34, cur.cA.y + d * up, cur.cA.z + d * 0.9);
  controls.target.copy(cur.cA);
  controls.update();
  paint();
}

const INNER = new Set(['battery', 'board', 'ram', 'ssd', 'fan', 'cooler', 'psu', 'gpu', 'camera', 'port']);
function paint(t = 0) {
  if (!cur) return;
  const sel = new Set(state.sel || []);
  const pulse = 0.65 + 0.35 * Math.sin(t * 0.004);
  for (const p of cur.parts) {
    const on = p.fix && sel.has(p.fix);
    const hv = hover === p && p.fix;
    for (const x of p.mats) {
      if (x.e) {
        if (on) { x.m.emissive.copy(PINK); x.m.emissiveIntensity = 0.55 * pulse + (hv ? 0.25 : 0); }
        else if (hv) { x.m.emissive.copy(AMBER); x.m.emissiveIntensity = 0.35; }
        else { x.m.emissive.copy(x.e); x.m.emissiveIntensity = x.ei; }
      } else if (x.c) {
        x.m.color.copy(x.c);
        if (on) x.m.color.lerp(PINK, 0.35 * pulse); else if (hv) x.m.color.lerp(AMBER, 0.25);
      }
    }
  }
}

function syncBtn() {
  if (!btn) return;
  const open = explodeTo > 0.5;
  btn.setAttribute('aria-pressed', open ? 'true' : 'false');
  btn.textContent = open ? D.t.v3close : D.t.v3open;
}
if (btn) btn.addEventListener('click', () => { explodeTo = explodeTo > 0.5 ? 0 : 1; if (reduce) explode = explodeTo; syncBtn(); poke(); });

function apply(next) {
  const prevSel = new Set(state.sel || []);
  state = next;
  const dev = next.dev || 'phone';
  show(dev, lookFor(next.dev ? dev : null, next.brand, next.model));
  // a newly chosen inner part opens the device so it can be seen
  const added = (next.sel || []).filter((k) => !prevSel.has(k));
  if (added.length && cur.parts.some((p) => p.fix && added.includes(p.fix) && INNER.has(p.key)) && explodeTo < 0.5) { explodeTo = 1; if (reduce) explode = 1; syncBtn(); }
  paint();
}
root.addEventListener('fp:state', (e) => apply(e.detail));

// ---------- pointer ----------
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
function pick(ev) {
  if (!cur) return null;
  const r = renderer.domElement.getBoundingClientRect();
  ndc.set(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  const hits = ray.intersectObjects(cur.meshes, false);
  for (const h of hits) { const p = h.object.userData.part; if (p && p.fix && (D.devices[cur.dev] || D.devices.phone).f.includes(p.fix)) return p; }
  return null;
}
const label = (p) => (D.parts[p.key] ? D.parts[p.key][L] : p.key) + (D.fix[p.fix] && D.parts[p.key] && D.fix[p.fix][L] !== D.parts[p.key][L] ? ' · ' + D.fix[p.fix][L] : '');
function showTip(p, ev) {
  if (!p) { tip.hidden = true; return; }
  const r = stage.getBoundingClientRect();
  tip.textContent = label(p);
  tip.hidden = false;
  tip.style.transform = `translate(${Math.round(ev.clientX - r.left + 14)}px, ${Math.round(ev.clientY - r.top - 12)}px)`;
}
let down = null;
const el = renderer.domElement;
el.addEventListener('pointerdown', (ev) => { down = { x: ev.clientX, y: ev.clientY }; idleAt = performance.now(); controls.autoRotate = false; });
el.addEventListener('pointermove', (ev) => {
  if (ev.pointerType !== 'mouse' || down) return;
  const p = pick(ev);
  if (p !== hover) { hover = p; paint(); }
  el.style.cursor = p ? 'pointer' : 'grab';
  showTip(p, ev);
});
el.addEventListener('pointerleave', () => { hover = null; tip.hidden = true; paint(); });
el.addEventListener('pointerup', (ev) => {
  const d0 = down; down = null; idleAt = performance.now();
  if (!d0 || Math.hypot(ev.clientX - d0.x, ev.clientY - d0.y) > 6) return;
  const p = pick(ev);
  if (!p) return;
  root.dispatchEvent(new CustomEvent('fp:part', { detail: { dev: cur.dev, fix: p.fix } }));
  if (ev.pointerType !== 'mouse') { showTip(p, ev); clearTimeout(showTip.t); showTip.t = setTimeout(() => { tip.hidden = true; }, 1400); }
});
el.addEventListener('pointercancel', () => { down = null; });

// ---------- loop ----------
let visible = true, raf = 0, last = performance.now();
function loop(t) {
  raf = 0;
  if (!visible || document.hidden) return;
  const dt = Math.min(0.05, (t - last) / 1000); last = t;
  if (cur) {
    if (Math.abs(explodeTo - explode) > 0.001) { explode += (explodeTo - explode) * Math.min(1, dt * 5); setExplode(cur, explode); }
    if (enter < 1) { enter = Math.min(1, enter + dt * 3.2); const k = 1 - Math.pow(1 - enter, 3); cur.group.scale.setScalar(0.82 + 0.18 * k); }
    // keep the framing between assembled and taken apart
    const want = THREE.MathUtils.lerp(cur.dA, cur.dE, explode);
    const c = new THREE.Vector3().lerpVectors(cur.cA, cur.cE, explode);
    controls.target.lerp(c, 0.12);
    const off = camera.position.clone().sub(controls.target);
    off.setLength(THREE.MathUtils.lerp(off.length(), want, 0.12));
    camera.position.copy(controls.target).add(off);
    if (!reduce) for (const [o, ax] of cur.spin) o.rotation[ax] += dt * (explodeTo > 0.5 ? 2.4 : 6);
    if (!reduce && !controls.autoRotate && !down && t - idleAt > 5000) controls.autoRotate = true;
    if (state.sel && state.sel.length) paint(t);
  }
  controls.update();
  renderer.render(scene, camera);
  raf = requestAnimationFrame(loop);
}
function poke() { if (!raf && visible && !document.hidden) { last = performance.now(); raf = requestAnimationFrame(loop); } }

function resize() {
  const w = host.clientWidth, h = host.clientHeight;
  if (!w || !h) return;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  poke();
}
new ResizeObserver(resize).observe(host);
new IntersectionObserver((es) => { visible = es[0].isIntersecting; poke(); }).observe(stage);
document.addEventListener('visibilitychange', poke);
renderer.domElement.addEventListener('webglcontextlost', (e) => { e.preventDefault(); stage.hidden = true; });

apply(state);
resize();
stage.classList.add('is-ready');
