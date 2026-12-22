// Film frames -> PNG. Resumable: finished frames are kept, so just run it again after a stop. Several processes can share one job:
// each takes whole chunks through lock files (a lock left by a dead process is taken over).
//   node tools/render.mjs [--from 0] [--to 432] [--step 1] [--chunk 24] [--w 1920] [--h 1080] [--page index.html] [--out frames] [--reverse]
//   two at once: run the same line in two terminals, one of them with --reverse
// Frames land in WORK/<out>/f_00000.png (WORK = $FILM_WORK or <temp>/cmv-111). Prints ms per frame.
// The page's window.__film.frame(t, w, h, 'png') may return a PNG data URL; if it answers with a JPEG the canvas itself is read
// losslessly in the same task (needs preserveDrawingBuffer or a 2D canvas). CHROME=<path> picks the browser.
import fs from 'node:fs'; import path from 'node:path'; import { openPage, opt, flag, WORK } from './lib.mjs'; import { FPS, FRAMES } from '../src/timeline.js';
const from = +opt('from', 0), to = Math.min(+opt('to', FRAMES), FRAMES), step = +opt('step', 1), CH = +opt('chunk', 24), w = +opt('w', 1920), h = +opt('h', 1080), out = path.resolve(WORK, opt('out', 'frames')); fs.mkdirSync(out, { recursive: true });
const file = (f) => path.join(out, `f_${String(f).padStart(5, '0')}.png`), have = (f) => fs.existsSync(file(f)) && fs.statSync(file(f)).size > 1000;
const jobs = []; for (let c = Math.floor(from / CH); c * CH < to; c++) { const fs_ = []; for (let f = from; f < to; f += step) if (Math.floor(f / CH) === c) fs_.push(f); if (fs_.length) jobs.push([c, fs_]); } if (flag('reverse')) jobs.reverse();
const alive = (pid) => { try { process.kill(pid, 0); return true; } catch (e) { return e.code === 'EPERM'; } };
function take(c) { const l = path.join(out, `chunk_${c}.lock`); for (let k = 0; k < 2; k++) { try { fs.writeFileSync(l, String(process.pid), { flag: 'wx' }); return l; } catch { let pid = 0; try { pid = +fs.readFileSync(l, 'utf8'); } catch { continue; } if (pid && alive(pid)) return null; fs.rmSync(l, { force: true }); } } return null; }
let film = null, held = null, n = 0, ms = 0, code = 0; const free = () => { if (held) { fs.rmSync(held, { force: true }); held = null; } };
process.on('SIGINT', () => { free(); process.exit(130); });
try {
  for (const [c, frames] of jobs) {
    if (frames.every(have)) continue; held = take(c); if (!held) { console.log(`frames ${frames[0]}..: another process has them`); continue; }
    film ??= await openPage(opt('page', 'index.html'), w, h); if (!n) console.log(film.gpu);
    for (const f of frames) { if (have(f)) continue; const t0 = Date.now();
      const u = await film.page.evaluate(async ([t, w, h]) => { let u = await window.__film.frame(t, w, h, 'png'); if (!u.startsWith('data:image/png')) { const c = [...document.querySelectorAll('canvas')].sort((a, b) => b.width * b.height - a.width * a.height)[0]; if (!c) throw new Error('frame() did not return a PNG and the page has no canvas'); u = c.toDataURL('image/png'); } return u; }, [f / FPS, w, h]);
      const b = Buffer.from(u.slice(u.indexOf(',') + 1), 'base64'); if (b.readUInt32BE(16) !== w || b.readUInt32BE(20) !== h) throw new Error(`frame ${f} is ${b.readUInt32BE(16)}x${b.readUInt32BE(20)}, expected ${w}x${h}`);
      const tmp = `${file(f)}.${process.pid}.tmp`; fs.writeFileSync(tmp, b); fs.renameSync(tmp, file(f)); ms += Date.now() - t0; n++; if (n === 1 || n % 24 === 0) console.log(`frame ${f}: ${(ms / n).toFixed(0)} ms per frame (${n} new)`); }
    free();
  }
} catch (e) { console.error(String(e.message || e)); code = 1; } finally { free(); await film?.close(); }
let miss = 0; for (let f = from; f < to; f += step) if (!have(f)) miss++;
console.log(`${n} new frames${n ? `, ${(ms / n).toFixed(0)} ms per frame` : ''}; ${miss ? miss + ' still missing' : 'complete'} in ${out}`); process.exit(code || (miss ? 2 : 0));
