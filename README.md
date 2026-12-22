# STILL LIFE

An 18-second film about a hungry painting. Every frame is rendered by code: no video model, no image model, no downloaded assets.

![A portrait climbs out of its own canvas](docs/stills/hero.jpg)

| | |
|---|---|
| ![The printed wave breaks out of its frame](docs/stills/wave.jpg) | ![The gold mosaic](docs/stills/mosaic.jpg) |
| ![The still life](docs/stills/still.jpg) | ![The goblet becomes real silver](docs/stills/goblet.jpg) |
| ![Caught as a mosaic](docs/stills/caught.jpg) | ![The noble pose](docs/stills/noble.jpg) |

> Made with **Opus 5.6** in Claude Code. The prompt is in [PROMPT.md](PROMPT.md), and the story of how it was made, mistakes
> included, is in [docs/MAKING.md](docs/MAKING.md).

**Watch it live:** download `dist/still-life.html` (21 MB) and open it in a browser on a computer with a real GPU. It is one
self-contained file with the soundtrack inside, and it works offline. The first start takes a minute or two while the shaders
compile. It repaints every brush stroke live, so it is a slideshow on
most machines: on an RTX 2060 at 720p, 10 to 17 frames a second in the wave and the mosaic and 2 to 3 in the oil portrait. Press
pause and that frame is drawn in film quality.

---

## The story

Night in a grand museum. Clawd is the sitter of an old oil portrait, and he is hungry. Three frames down the wall hangs a still
life with a pile of oranges. He climbs out of his canvas, surfs a woodblock wave, tiptoes across a gold mosaic, turns into each
of them on the way, and steals one orange. A silver goblet falls out of the painting onto the real floor. The guard's torch
swings in. He races home and freezes, noble as ever. But he is still a mosaic.

It loops: the last growl of his belly is the first one.

## How it works

The whole film is one three.js (r160, WebGL2) scene built around one plane.

* **The wall is z = 0.** The hall is in front of it, the painted worlds are behind it, all in the same units. Every painting is a
  real 3D set seen from a fixed eye whose frustum fits the canvas exactly. The two projections agree at the wall, so Clawd
  can climb through the canvas without a jump: what is behind it is painted, what is in front of it is solid.
* **The paintings are lit twice.** Each one is rendered into textures for colour, relief and roughness, and then hangs in the museum as
  a physical canvas in a carved frame. That is why the torch rakes across the brush strokes.
* **The camera never leaves the hall.** One spline runs through all 18 seconds.

| Medium | How it is made |
|---|---|
| oil | thousands of bent, bristled strokes in five layers with a height field, then craquelure, linen and varnish (`src/paint/oil.js`) |
| woodblock print | ink coverage drawn on separate blocks, then printed with wood grain and slight misregistration on washi paper (`src/paint/print.js`) |
| mosaic | cut stones laid in rows along every outline, each one a separate piece of geometry (`src/paint/tiles.js`) |
| the lens | 18 to 28 exposures per frame: motion blur, depth of field, soft shadows and antialiasing in one average (`src/post.js`) |
| sound | an original score and every effect synthesized in plain JavaScript, no samples, mastered to -14 LUFS (`src/audio`) |

Every frame is a pure function of time, so frames render in any order, and the render can stop and resume.

Numbers: 10 shots, 432 frames at 24 fps, 1920x1080. A finished frame takes about 1 second on an RTX 2060.

## Run it

Node 20+, ffmpeg and a GPU.

```bash
npm install
npx playwright install chromium
```

Look around live: serve the folder (`npx serve .`) and open the page. Click for sound, space to pause, left and right for one frame.
`?h=1080` sets the height, `?n=4` draws more exposures per frame.

Build everything (soundtrack, frames, player, MP4):

```bash
npm run build
```

Working frames go to the temp folder, or to `FILM_WORK` if you set it. The player and the MP4 land in `dist/`.

| Tool | What |
|---|---|
| `tools/snap.mjs` | stills at any time: `node tools/snap.mjs --page index.html --t 1.6,10.3 --w 1920 --h 1080 --name still` |
| `tools/render.mjs` | the film as PNG frames, resumable, several processes can share the job |
| `tools/render-audio.mjs` | the soundtrack, with a loudness and loop check |
| `tools/encode.mjs` | frames and sound into an MP4 |
| `tools/build-player.mjs` | the single offline HTML file |
| `tools/build_museum.py`, `build_still.py`, `oils_*.py` | Blender scripts that made the baked assets in `assets/` |

## Layout

```
index.html          the live page, also driven by the renderer
src/timeline.js     shots, beats, places, looks, torch: one clock for picture and sound
src/film.js         puts it all together; src/camera.js, src/post.js
src/museum/         the hall, light, goblet, and the living portraits on the wall
src/paintings/      home, wave, mosaic, still
src/paint/          the three media: oil, print, tiles
src/mascot/         Clawd: rig, acting, five looks
src/fx/             everything that crosses the canvas
src/audio/          score, instruments, effects, mastering
assets/             the mascot model and baked maps
tools/  player/     see above
vendor/three/       three.js r160 (MIT)
```

## License

MIT © 2026 seeconever, see [LICENSE](LICENSE). three.js is MIT.
