// The living salon: fourteen sitters in one shared atlas. Nothing is drawn unless a sitter's state changed; states move on twos.
import * as THREE from 'three'; import { BEATS as B, FPS, clamp, loopT, torchAt, hash } from '../../timeline.js';
import { VS, paintFS, RELIEF_FS, FLOW_FS } from './media.js';
import { admiral, king, saint, cherub, unicorn, manuscript, picnic } from './sitters_a.js'; import { cubist, storm, botanic, delft, papercut, cat, charcoal } from './sitters_b.js';

// x, y, w, h on the wall, atlas pixels per unit, how early the beam is felt, who sits there
export const HANG = [[-17.75, 1.15, 2.0, 2.6, 300, 2.8, admiral, 'admiral'], [-17.75, -1.75, 2.0, 2.2, 300, 2.8, king, 'king'], [18.35, 1.7, 1.9, 2.4, 300, 4.0, saint, 'saint'],
  [-15.55, 5.2, 2.3, 2.8, 150, 1.9, cherub, 'cherub'], [14.65, 5.15, 3.1, 2.4, 150, 1.9, unicorn, 'unicorn'], [17.9, 5.25, 2.1, 2.8, 150, 1.9, manuscript, 'manuscript'], [-11.9, 5.15, 3.4, 2.4, 150, 1.9, cat, 'cat', 320, 240], [-8.4, 5.25, 2.1, 2.8, 150, 1.9, cubist, 'cubist'], [1.5, 5.15, 3.2, 2.4, 150, 1.9, picnic, 'picnic', 340, 240],
  [4.8, 5.25, 2.1, 2.8, 150, 1.9, botanic, 'botanic'], [-5.15, 5.15, 3.1, 2.4, 150, 1.9, delft, 'delft', 330, 240], [11.4, 5.25, 2.1, 2.8, 150, 1.9, papercut, 'papercut'], [8.1, 5.15, 3.2, 2.4, 150, 1.9, storm, 'storm'], [-1.87, 5.25, 2.1, 2.8, 150, 1.9, charcoal, 'charcoal']];

const GOBLET = [14.6, -4.9], q = (x, n) => Math.round(x * n) / n;
// the last joke: who stares at the end, the frame each one looks away, and where to
const FR = (t) => Math.round(t * FPS), STARE = [FR(16.5), FR(17.875)], AWAY = { cherub: [418, 0.4, 1, 0], admiral: [419, -0.8, 1, 1], cat: [419, 1, 0.5, 0], king: [420, 0, -1, 3], cubist: [420, 1, 1, 1], delft: [421, 0.8, 0.75, 0] }, CLANG4 = ['papercut', 'unicorn', 'manuscript', 'saint'];
/** everything a sitter does, from the clock alone. i = seat */
export function stateAt(i, t, where) {
  const [x, y, , , , feel, , name] = HANG[i], step = 2 / FPS, off = (i % 2) / FPS, n = Math.round(18 / step); let k = Math.floor((loopT(t) + off) / step + 1e-3) % n; const T = Math.min(17.999, k * step), H = hash(i * 7 + 3), s = { gx: 0, gy: 0, lid: 0, wide: 0, brow: 0, mouth: 0, hop: 0, point: 0, beat: 0, crawl: 0, swap: 0, lean: 0, flash: 0, torch: 0, freeze: 0, look: 0, turn: 0 };
  const look = (px, py, pz = 0.6) => { const dx = px - x, dy = py - y, d = Math.hypot(dx, dy); s.gx = q(clamp(dx / (d * 0.55 + 1.6), -1, 1), 5); s.gy = q(clamp(dy / (d * 0.8 + 2.2), -1, 1), 4); s.look = 1; void pz; };
  const w = where(T), notice = B.nubOut + 0.15 + H * 0.25 + Math.abs(x - w.x) * 0.02, near = i < 2; const tq = torchAt(T), [, , pw, ph] = HANG[i], d = Math.hypot(Math.max(0, Math.abs(tq.x - x) - pw / 2), Math.max(0, Math.abs(tq.y - y) - ph / 2)), felt = tq.k > 0.35 && d < tq.r + feel, lit = tq.k > 0.35 && d < tq.r - 0.1;
  const clang = T - B.clang - Math.abs(x - GOBLET[0]) * 0.007 - H * 0.05;
  // paintings by default; the eyes wake up when a nub leaves its canvas, and go back to sleep before the loop closes
  if (T >= notice && T < B.growl2 - 0.35 - H * 0.3) { look(w.x, w.y); if (T < notice + 0.5) { s.wide = 0.5; s.brow = 1; s.mouth = 1; } }
  { const a = T - B.leaveHome - 0.02 - Math.abs(x + 13.2) * 0.022 - H * 0.06; if (a >= 0 && a < 0.75) { s.wide = a < 0.6 ? 1 : 0.5; s.brow = 1; s.mouth = a < 0.42 ? 2 : 1; s.hop = [0.5, 0.8, 0.5, 0.2][Math.floor(a / step)] ?? 0; look(w.x, w.y); } } // the leap: a gasp runs along the row
  const bl = (T + H * 5) % (4.5 + (i % 3) * 0) / step | 0; if (bl === 20) s.lid = 0.65; else if (bl === 21) s.lid = 1; if (s.wide) s.lid = 0;
  if (clang >= 0 && clang < 1.0) { look(...GOBLET); s.wide = 1; s.brow = 1; s.mouth = 2; s.lid = 0; s.hop = (CLANG4.includes(name) ? [0.7, 1, 0.9, 1, 0.8, 0.9, 0.5, 0.2] : [0.6, 1, 0.85, 0.5, 0.2, 0.05])[Math.floor(clang / step)] ?? 0; } else if (clang >= 1 && clang < 1.7) { s.brow = 1; s.mouth = 1; s.wide = 0.5; }
  if (felt && (clang > (CLANG4.includes(name) ? 0.52 : 0.35) || clang < 0)) { s.freeze = 1; s.torch = lit ? 1 : 0; s.wide = 0; s.hop = 0; s.mouth = 3; s.brow = 0; s.lid = lit ? 0.45 : 0; s.gx = 0; s.gy = 0; s.look = 0; }
  if (near && T >= 11.85 && T < 13.42) { // s08: the beam is on him, not on us
    Object.assign(s, { freeze: 0, torch: 0, lid: 0, wide: 0.5, brow: 1, mouth: 1 }); look(w.x, w.y); if (i === 0) { s.point = T < 11.93 ? 0 : T < 12.01 ? 0.5 : 1; s.wide = T < 12.3 ? 1 : 0.5; s.mouth = 2; if (T > 12.5) s.brow = -1; } else { if (T > 12.2) { s.wide = 0; s.brow = -1; s.mouth = 3; } if (T > 12.95) { s.mouth = 2; s.brow = 1; s.wide = 1; } } }
  if (near && T >= 13.42 && T < 15.0) { Object.assign(s, { freeze: 1, lid: i === 1 ? 1 : 0, wide: 0, mouth: 3, brow: 0, point: T < 13.5 && i === 0 ? 0.5 : 0, gx: 0, gy: 0 }); if (i === 0 && T > 14.1 && T < 14.6) s.gx = 0.8; if (i === 1 && T > 14.3) { s.lid = 0.65; s.gx = 0.8; } }
  if (T >= 16.3 && T < 17.1) { s.mouth = near || name === 'botanic' ? (name === 'botanic' ? 2 : 4) : s.mouth; if (name === 'botanic') { s.wide = 1; s.brow = 1; } if (near) s.brow = 1; }
  // small lives of their own, on fours
  const slow = Math.floor(k / 2); if (['cherub', 'unicorn', 'manuscript', 'delft', 'cat', 'charcoal', 'storm', 'botanic'].includes(name)) s.beat = slow % 108 % 8 + 0; if (name === 'cherub' || name === 'unicorn' || name === 'charcoal' || name === 'manuscript') s.beat = (slow >> 1) % 4; if (name === 'cat' || name === 'delft') s.beat = Math.floor(slow * 48 / 54) % 8; if (name === 'storm' || name === 'botanic') s.beat = Math.floor(slow * 48 / 54) % 8;
  if (name === 'manuscript' || name === 'picnic') s.crawl = q(((T / 18) + (name === 'picnic' ? 0.32 : 0)) % 1, 90); if (name === 'cubist') s.swap = T >= B.clang + 0.15 && T < B.exhale ? 1 : 0; if (name === 'storm') s.flash = (clang >= 0 && clang < 0.17) || (clang > 0.3 && clang < 0.4) || (T > 3.0 && T < 3.1) ? 1 : 0;
  if (name === 'papercut') { const a = T < 9.75 ? 1 : 0; s.lean = clang >= 0 && T < 15.6 ? 0 : T >= 15.6 ? q(clamp((T - 15.6) / 0.8), 4) : a; s.lid = s.lid > 0.6 ? 0.65 : 0; }
  const f = Math.floor(loopT(t) * FPS + 1e-3), aw = AWAY[name];
  if (aw && f >= STARE[0]) { // not on twos: they turn away frame by frame, and from 17.875 on they are the picture of t = 0
    for (const k in s) s[k] = 0; if (f < aw[0]) { look(-13.2, -0.8); s.wide = 1; s.mouth = 3; if (name === 'cat') s.lid = f >= 409 && f < 415 ? (f < 411 || f >= 413 ? 0.55 : 1) : 0; } else if (f < STARE[1]) { [, s.gx, s.gy, s.mouth] = aw; s.brow = name === 'king' ? 0 : 1; s.look = 1; } }
  return s;
}

export async function createSalon({ renderer, mascot, scale = 1, size = null } = {}) {
  const where = mascot.where, PAD = 8, A = size || 2048 * Math.ceil(scale); const cells = HANG.map(([x, y, w, h, ppu, , sit, name, dw = w * 100, dh = h * 100], i) => ({ i, dw, dh, x, y, w, h, sit, name, ppu: ppu * scale, W: Math.round(w * ppu * scale), H: Math.round(h * ppu * scale) }));
  // shelves
  { let X = PAD, Y = PAD, row = 0; for (const c of [...cells].sort((a, b) => b.H - a.H || b.W - a.W)) { if (X + c.W + PAD > A) { X = PAD; Y += row + 2 * PAD; row = 0; } c.X = X; c.Y = Y; X += c.W + 2 * PAD; row = Math.max(row, c.H); if (Y + c.H + PAD > A) throw new Error('salon atlas is full'); } }
  const mrt = (types, mip) => { const r = new THREE.WebGLMultipleRenderTargets(A, A, 2, { depthBuffer: false, generateMipmaps: mip, minFilter: mip ? THREE.LinearMipmapLinearFilter : THREE.NearestFilter, magFilter: mip ? THREE.LinearFilter : THREE.NearestFilter }); r.texture.forEach((x, i) => { x.type = types[i]; x.anisotropy = mip ? 8 : 1; }); return r; };
  const target = mrt([THREE.HalfFloatType, THREE.UnsignedByteType], true), raw = mrt([THREE.HalfFloatType, THREE.UnsignedByteType], false), cam = new THREE.Camera(), paint = new THREE.Scene(), relief = new THREE.Scene(), cache = {};
  const canvas = (W, H, o) => { const e = document.createElement('canvas'); e.width = W; e.height = H; const x = e.getContext('2d', { alpha: false, willReadFrequently: true, ...o }); return x; }, unit = (x, c) => { const m = c.name === 'delft'; x.setTransform((m ? -1 : 1) * c.W / c.dw, 0, 0, c.H / c.dh, m ? c.W : 0, 0); x.lineJoin = 'round'; x.lineCap = 'round'; };
  const tex = (e) => { const x = new THREE.CanvasTexture(e); x.minFilter = THREE.LinearMipmapLinearFilter; x.generateMipmaps = true; x.colorSpace = THREE.NoColorSpace; return x; };
  const quadAt = (c, pad) => { const g = new THREE.PlaneGeometry(2, 2), p = g.attributes.position, u = g.attributes.uv; for (let k = 0; k < 4; k++) { const a = u.getX(k), b = u.getY(k), px = c.X - pad + a * (c.W + 2 * pad), py = A - c.Y - c.H - pad + b * (c.H + 2 * pad); p.setXY(k, px / A * 2 - 1, py / A * 2 - 1); u.setXY(k, (a * (c.W + 2 * pad) - pad) / c.W, (b * (c.H + 2 * pad) - pad) / c.H); } return g; };
  const mat = (fs, uniforms) => new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: VS, fragmentShader: fs, uniforms, depthTest: false, depthWrite: false, blending: THREE.NoBlending }), old = renderer.autoClear; renderer.autoClear = false; const back = renderer.getRenderTarget();
  for (const c of cells) {
    c.base = canvas(c.W, c.H); c.now = canvas(c.W, c.H); const d = canvas(c.W, c.H); unit(c.base, c); unit(d, c); c.sit.still(c.base, d); c.tC = tex(c.now.canvas); c.tD = tex(d.canvas);
    const S = new THREE.Vector2(c.w, c.h), first = tex(c.base.canvas), fl = new THREE.WebGLRenderTarget(c.W >> 1, c.H >> 1, { depthBuffer: false }), fs = new THREE.Scene(), fm = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat(FLOW_FS, { uC: { value: first }, uS: { value: S }, uSeed: { value: c.i * 1.7 }, uPpu: { value: c.ppu } })); fm.frustumCulled = false; fs.add(fm); renderer.setRenderTarget(fl); renderer.render(fs, cam); first.dispose(); fm.material.dispose(); fm.geometry.dispose();
    c.a = new THREE.Mesh(quadAt(c, 5), mat(paintFS(c.sit.medium), { uC: { value: c.tC }, uD: { value: c.tD }, uF: { value: fl.texture }, uS: { value: S }, uK: { value: new THREE.Vector4(...c.sit.K) }, uSeed: { value: c.i + 1 }, uPpu: { value: c.ppu } })); c.b = new THREE.Mesh(quadAt(c, 4), mat(RELIEF_FS, { a: { value: raw.texture[0] }, b: { value: raw.texture[1] }, uR: { value: c.sit.relief * 0.42 * 150 / c.ppu * (c.ppu / 150) } })); c.a.frustumCulled = c.b.frustumCulled = false; paint.add(c.a); relief.add(c.b); c.key = null;
  }
  renderer.setRenderTarget(back); renderer.autoClear = old; void cache;
  const slots = cells.map(c => ({ x: c.x, y: c.y, w: c.w, h: c.h, uv: [c.X / A, 1 - (c.Y + c.H) / A, (c.X + c.W) / A, 1 - c.Y / A], medium: 2, look: c.sit.medium, name: c.name }));
  const self = { slots, target, metalInB: true, size: [A, A], changed: 0, stateAt: (i, t) => stateAt(i, t, where),
    render(t) { let n = 0; for (const c of cells) { const s = stateAt(c.i, t, where), k = Object.values(s).join(); c.a.visible = c.b.visible = k !== c.key; if (k === c.key) continue; c.key = k; n++; const x = c.now; x.setTransform(1, 0, 0, 1, 0, 0); x.globalAlpha = 1; x.drawImage(c.base.canvas, 0, 0); unit(x, c); c.sit.live(x, c.name === 'delft' ? { ...s, gx: -s.gx } : s); /* the tiles are hung mirrored: the angler sits next to home */ c.tC.needsUpdate = true; }
      self.changed = n; if (!n) return false; const rt = renderer.getRenderTarget(), ac = renderer.autoClear; renderer.autoClear = false; renderer.setRenderTarget(raw); renderer.render(paint, cam); renderer.setRenderTarget(target); renderer.render(relief, cam); renderer.setRenderTarget(rt); renderer.autoClear = ac; return true; } };
  return self;
}
