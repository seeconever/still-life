// Frames + soundtrack -> MP4: H.264 High, CRF 14, yuv420p, BT.709 (converted and tagged), 24 fps, faststart, AAC 256k.
//   node tools/encode.mjs [--frames frames] [--from 0] [--to 432] [--crf 14] [--preset slow] [--audio audio/still-life.wav] [--no-audio] [--out dist/still-life.mp4]
// --frames is relative to the work folder, --audio and --out to the repo. The sound always starts at the time of --from. Every frame must exist.
import fs from 'node:fs'; import path from 'node:path'; import { execFileSync } from 'node:child_process'; import { REPO, WORK, opt, flag } from './lib.mjs'; import { FPS, FRAMES } from '../src/timeline.js';
const ff = process.env.FFMPEG || 'ffmpeg', probe = process.env.FFPROBE || 'ffprobe', dir = path.resolve(WORK, opt('frames', 'frames')), from = +opt('from', 0), to = +opt('to', FRAMES), audio = path.resolve(REPO, opt('audio', 'audio/still-life.wav')), out = path.resolve(REPO, opt('out', 'dist/still-life.mp4')), sound = !flag('no-audio');
const miss = []; for (let f = from; f < to; f++) if (!fs.existsSync(path.join(dir, `f_${String(f).padStart(5, '0')}.png`))) miss.push(f);
if (miss.length) { console.error(`${miss.length} frames missing in ${dir}, first: ${miss.slice(0, 8).join(', ')} (run tools/render.mjs)`); process.exit(1); }
if (sound && !fs.existsSync(audio)) { console.error(`no soundtrack at ${audio} (run tools/render-audio.mjs or pass --no-audio)`); process.exit(1); }
fs.mkdirSync(path.dirname(out), { recursive: true }); const n = to - from, dur = (n / FPS).toFixed(6);
execFileSync(ff, ['-y', '-v', 'error', '-framerate', String(FPS), '-start_number', String(from), '-i', path.join(dir, 'f_%05d.png'), ...(sound ? ['-ss', (from / FPS).toFixed(6), '-t', dur, '-i', audio] : []), '-map', '0:v', ...(sound ? ['-map', '1:a'] : []), '-frames:v', String(n),
  '-vf', 'scale=in_range=pc:out_range=tv:out_color_matrix=bt709:flags=lanczos+accurate_rnd+full_chroma_int,format=yuv420p,setparams=color_primaries=bt709:color_trc=bt709:colorspace=bt709:range=tv',
  '-c:v', 'libx264', '-profile:v', 'high', '-preset', opt('preset', 'slow'), '-crf', opt('crf', '14'), '-pix_fmt', 'yuv420p', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv', '-r', String(FPS),
  ...(sound ? ['-c:a', 'aac', '-b:a', '256k', '-ar', '48000'] : []), '-movflags', '+faststart', out], { stdio: 'inherit' });
console.log(`${out} (${(fs.statSync(out).size / 1048576).toFixed(1)} MB)`); console.log(execFileSync(probe, ['-v', 'error', '-show_entries', 'stream=codec_name,profile,width,height,pix_fmt,color_range,color_space,color_primaries,color_transfer,r_frame_rate,nb_frames,duration', '-of', 'compact=p=0', out]).toString().trim());
