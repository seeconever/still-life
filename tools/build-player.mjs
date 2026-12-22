// One offline HTML file with the whole film: every ES module, every asset and the soundtrack inlined. Opens by double click, no server.
//   node tools/build-player.mjs [--page index.html] [--out dist/still-life.html] [--audio audio/still-life.m4a] [--no-audio] [--assets assets] [--title "STILL LIFE"]
// How: modules reachable from the page's <script type="module"> are embedded and wired up with an import map of blob: URLs; files under
// --assets (a comma-separated list of folders) are embedded as base64 and served to fetch(), <img> and FontFace by a small shim (player/player.html).
// For that to work the code must use string-literal imports and reach assets by relative URL or new URL('...', import.meta.url).
// The player drives window.__film.frame(t, w, h, 'none'): 'none' = draw only, skip toDataURL (faster; optional).
import fs from 'node:fs'; import path from 'node:path'; import { REPO, opt, flag } from './lib.mjs'; import { DURATION, FPS } from '../src/timeline.js';
const posix = (p) => p.split(path.sep).join('/'), rel = (p) => posix(path.relative(REPO, p)), JSM = path.join(REPO, 'vendor/three/examples/jsm'), CORE = path.join(REPO, 'vendor/three/build/three.module.js'), page = path.resolve(REPO, opt('page', 'index.html')), html = fs.readFileSync(page, 'utf8');
const keyOf = (f) => f === CORE ? 'three' : '@film/' + rel(f), find = (s, from) => s === 'three' ? CORE : s.startsWith('three/addons/') ? path.join(JSM, s.slice(13)) : /^\.{0,2}\//.test(s) ? path.resolve(path.dirname(from), s) : null;
const mods = {}, seen = new Set(), RE = /(\bfrom\s*|\bimport\s*\(\s*|\bimport\s*)(['"])([^'"\n]+)\2/g;
function rewrite(src, abs) {
  src = src.replace(RE, (m, pre, q, s, at) => { if (/^\s*(\/\/|\*|\/\*)/.test(src.slice(src.lastIndexOf('\n', at) + 1, at + 1).padEnd(3))) return m; const f = find(s, abs); if (!f) return m; if (!fs.existsSync(f)) { if (/^\./.test(s)) throw new Error(`${rel(abs)} imports ${s}, which does not exist`); return m; } visit(f); return pre + q + keyOf(f) + q; });
  if (abs !== CORE && !abs.startsWith(JSM)) { const dyn = src.match(/\bimport\s*\(\s*[^'"\s]/); if (dyn) console.log(`WARNING ${rel(abs)}: an import() with a computed path cannot be inlined`); src = src.replace(/\blocation\.search\b/g, 'globalThis.__FILM_SEARCH'); }
  return src.replace(/\bimport\.meta\.url\b/g, JSON.stringify('https://film.local/' + rel(abs)));
}
function visit(f) { if (seen.has(f)) return; seen.add(f); mods[keyOf(f)] = rewrite(fs.readFileSync(f, 'utf8'), f); }
let entry = 0; for (const [, attr, body] of html.matchAll(/<script([^>]*)>([\s\S]*?)<\/script>/g)) { if (!/type=["']module["']/.test(attr)) continue; const src = /\bsrc=["']([^"']+)["']/.exec(attr); mods[`@entry/${entry++}`] = src ? `import ${JSON.stringify(keyOf(path.resolve(path.dirname(page), src[1])))};` : rewrite(body, page); if (src) visit(path.resolve(path.dirname(page), src[1])); }
if (!entry) { console.error(`${rel(page)} has no <script type="module">`); process.exit(1); }
const TYPES = { '.glb': 'model/gltf-binary', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.woff2': 'font/woff2', '.svg': 'image/svg+xml' }, assets = {};
const walk = (d) => { for (const f of fs.readdirSync(d)) { const p = path.join(d, f); if (fs.statSync(p).isDirectory()) walk(p); else if (!/\.(m?js|md|py|txt|blend\d*)$/.test(f)) assets[rel(p)] = [TYPES[path.extname(p).toLowerCase()] || 'application/octet-stream', fs.readFileSync(p).toString('base64')]; } };
for (const d of opt('assets', 'assets').split(',')) walk(path.resolve(REPO, d));
let audio = null; if (!flag('no-audio')) { const a = path.resolve(REPO, opt('audio', 'audio/still-life.m4a')); if (!fs.existsSync(a)) { console.error(`no soundtrack at ${rel(a)} (run tools/render-audio.mjs or pass --no-audio)`); process.exit(1); } audio = fs.readFileSync(a).toString('base64'); }
const data = JSON.stringify({ title: opt('title', 'STILL LIFE'), duration: DURATION, fps: FPS, dir: posix(path.relative(REPO, path.dirname(page))), entries: entry, mods, assets, audio }).replace(/</g, '\\u003c'), out = path.resolve(REPO, opt('out', 'dist/still-life.html'));
fs.mkdirSync(path.dirname(out), { recursive: true }); fs.writeFileSync(out, fs.readFileSync(path.join(REPO, 'player/player.html'), 'utf8').replace('__TITLE__', () => opt('title', 'STILL LIFE')).replace('"__DATA__"', () => data));
console.log(`${rel(out)}: ${(fs.statSync(out).size / 1048576).toFixed(1)} MB, ${Object.keys(mods).length} modules, ${Object.keys(assets).length} assets${audio ? ', sound' : ', silent'}`);
