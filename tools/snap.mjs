// node tools/snap.mjs --page dev/mascot.html --t 0,3.6,5.8 --w 1920 --h 1080 --out <folder> --name mascot
import fs from 'node:fs'; import path from 'node:path'; import { openPage, opt, WORK } from './lib.mjs';
const out = path.resolve(opt('out', path.join(WORK, 'snap'))); fs.mkdirSync(out, { recursive: true });
const f = await openPage(opt('page', 'index.html'), +opt('w', 1920), +opt('h', 1080));
for (const t of opt('t', '0').split(',').map(Number)) { const t0 = Date.now(), b = await f.frame(t), p = path.join(out, `${opt('name', 'film')}_${t.toFixed(2)}.${b[0] === 0x89 ? 'png' : 'jpg'}`); fs.writeFileSync(p, b); console.log(p, Date.now() - t0, 'ms'); }
await f.close();
