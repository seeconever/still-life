// Static server on the repo + GPU Chromium. A page must set window.__film = { ready: Promise, frame(t, w, h) -> dataURL }.
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os'; import { fileURLToPath } from 'node:url';
export const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
export const opt = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : d; };
export const flag = (k) => args.includes('--' + k);
export const WORK = process.env.FILM_WORK || path.join(os.tmpdir(), 'cmv-111');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.glb': 'model/gltf-binary', '.wav': 'audio/wav', '.woff2': 'font/woff2' };
export async function serve() {
  const server = http.createServer((q, r) => {
    const p = path.resolve(REPO, decodeURIComponent(new URL(q.url, 'http://x').pathname).replace(/^\/+/, '') || 'index.html');
    if (!p.startsWith(REPO) || !fs.existsSync(p) || !fs.statSync(p).isFile()) { r.writeHead(404); r.end(); return; }
    r.writeHead(200, { 'Content-Type': TYPES[path.extname(p)] || 'application/octet-stream', 'Cache-Control': 'no-store' }); fs.createReadStream(p).pipe(r);
  });
  await new Promise(ok => server.listen(0, '127.0.0.1', ok));
  return { url: `http://127.0.0.1:${server.address().port}/`, close: () => server.close() };
}
export async function openPage(file = 'index.html', w = 1920, h = 1080) {
  const { chromium } = await import('playwright'), srv = await serve();
  const br = await chromium.launch({ headless: true, executablePath: process.env.CHROME || undefined, args: ['--enable-gpu', '--ignore-gpu-blocklist', ...(process.platform === 'win32' ? ['--use-angle=d3d11'] : [])] });
  const close = async () => { await br.close(); srv.close(); };
  const page = await br.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
  page.on('pageerror', e => console.log('[pageerror]', e.message.slice(0, 600)));
  page.on('console', m => { const s = m.text(); if (m.type() === 'error' || /^\[film\]/.test(s)) console.log('[page]', s.slice(0, 600)); });
  await page.goto(srv.url + file + (file.includes('?') ? '&' : '?') + 'render=1');
  await page.waitForFunction(() => window.__film, null, { timeout: 300000 }); await page.evaluate(() => window.__film.ready);
  const gpu = await page.evaluate(() => { const g = document.createElement('canvas').getContext('webgl2'), e = g.getExtension('WEBGL_debug_renderer_info'); return g.getParameter(e ? e.UNMASKED_RENDERER_WEBGL : g.RENDERER); });
  if (/swiftshader|llvmpipe|basic render/i.test(gpu)) { await close(); throw new Error('software renderer: ' + gpu); }
  return { page, gpu, close, frame: async (t) => { const u = await page.evaluate(([t, w, h]) => window.__film.frame(t, w, h), [t, w, h]); return Buffer.from(u.slice(u.indexOf(',') + 1), 'base64'); } };
}
