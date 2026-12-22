// Contact sheet with timecodes.
//   from rendered frames:  node tools/sheet.mjs [--frames frames] [--every 24] [--from 0] [--to 432] [--cols 6] [--w 480] [--out stills/sheet.jpg]
//   from a film:           node tools/sheet.mjs --video dist/still-life.mp4 [--every 24] ...
//   from any pictures:     node tools/sheet.mjs --dir <folder> [--match regex]      (labels = file names)
// --out is relative to the repo, --frames to the work folder. Missing frames are skipped. FFMPEG=<path> if it is not on the PATH.
import fs from 'node:fs'; import path from 'node:path'; import { execFileSync } from 'node:child_process'; import { REPO, WORK, opt } from './lib.mjs'; import { FPS, FRAMES, shotAt } from '../src/timeline.js';
const ff = process.env.FFMPEG || 'ffmpeg', every = +opt('every', 24), from = +opt('from', 0), to = +opt('to', FRAMES), cols = +opt('cols', 6), w = +opt('w', 480), out = path.resolve(REPO, opt('out', 'stills/sheet.jpg')), tmp = path.join(WORK, `sheet_${process.pid}`), items = [];
const label = (f) => `${(f / FPS).toFixed(2)}s  #${f}  ${shotAt(f / FPS).id}`; fs.mkdirSync(path.dirname(out), { recursive: true }); fs.mkdirSync(tmp, { recursive: true });
if (opt('dir')) { const d = path.resolve(opt('dir')), re = new RegExp(opt('match', '\\.(jpe?g|png|webp)$')); for (const f of fs.readdirSync(d).filter(f => re.test(f)).sort()) items.push([path.join(d, f), f.replace(/\.\w+$/, '')]); }
else { const list = []; for (let f = from; f < to; f += every) list.push(f);
  if (opt('video')) { execFileSync(ff, ['-y', '-v', 'error', '-i', path.resolve(REPO, opt('video')), '-vf', `select='gte(n,${from})*lt(n,${to})*not(mod(n-${from},${every}))'`, '-fps_mode', 'passthrough', path.join(tmp, 'v_%05d.png')]); list.forEach((f, i) => { const p = path.join(tmp, `v_${String(i + 1).padStart(5, '0')}.png`); if (fs.existsSync(p)) items.push([p, label(f)]); }); }
  else for (const f of list) { const p = path.join(path.resolve(WORK, opt('frames', 'frames')), `f_${String(f).padStart(5, '0')}.png`); if (fs.existsSync(p)) items.push([p, label(f)]); } }
if (!items.length) { console.error('no pictures found'); process.exit(1); }
const h = Math.round(w * 9 / 16 / 2) * 2, size = Math.max(11, Math.round(w / 30)), font = process.platform === 'win32' ? "fontfile='C\\:/Windows/Fonts/consola.ttf':" : '', esc = (s) => s.replace(/[\\':%,]/g, ' ');
const cell = items.map(([, l], i) => `[${i}:v]scale=${w}:${h}:force_original_aspect_ratio=decrease:flags=lanczos,pad=${w}:${h}:(ow-iw)/2:(oh-ih)/2,setsar=1,format=rgb24,drawbox=x=0:y=0:w=iw:h=${size + 8}:color=black@0.55:t=fill,drawtext=${font}text='${esc(l)}':x=6:y=5:fontsize=${size}:fontcolor=white[v${i}]`);
const graph = path.join(tmp, 'graph.txt'); fs.writeFileSync(graph, cell.join(';\n') + ';\n' + items.map((_, i) => `[v${i}]`).join('') + (items.length > 1 ? `xstack=inputs=${items.length}:fill=black:layout=${items.map((_, i) => `${(i % cols) * w}_${Math.floor(i / cols) * h}`).join('|')}[o]` : 'null[o]'));
try { execFileSync(ff, ['-y', '-v', 'error', ...items.flatMap(([p]) => ['-i', p]), '-/filter_complex', graph, '-map', '[o]', '-frames:v', '1', '-q:v', '3', out], { stdio: 'inherit' }); } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
console.log(`${items.length} pictures -> ${out}`);
