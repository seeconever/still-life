# How STILL LIFE was made

The film was made in Claude Code with Opus 5.6: one director session and six agents, each with its own department and its own
files. A person picked the idea, looked at stills and drafts, and said what was not good enough.

```
person ── picks one of three ideas, gives notes on stills and drafts
   │
director ── the brief, one timeline (src/timeline.js), a list of "wow" moments, notes on every still
   │
   ├─ museum ── hall, light, camera, integration      src/museum, src/camera.js, src/post.js, src/film.js
   ├─ mascot ── rig, acting, five looks               src/mascot, src/mascot.js, src/orange.js
   ├─ oils ──── the portrait and the still life       src/paint/oil.js, src/paintings/home.js, still.js
   ├─ prints ── the wave, the mosaic, living portraits src/paint/print.js, tiles.js, src/museum/salon
   ├─ fx ────── everything that crosses the canvas    src/fx
   └─ sound ─── score, effects, render tools          src/audio, tools, player
```

## What made it work

**One clock.** `src/timeline.js` holds the shots, the beats, where Clawd stands, what he is made of and where the torch points.
Picture and sound read the same file, so the departments could work at the same time and still meet on the same frame.

**One plane.** The wall is z = 0. That single agreement let the painters, the museum and the effects build separate worlds that
join without a seam. See "The one technical idea" in [PROMPT.md](../PROMPT.md).

**A stub first.** A rough Clawd with the final interface was there from the start, so nobody waited for the real one.

**Notes on pictures, not on code.** The director looked at contact sheets and wrote short notes with a time and a fix.

## What went wrong on the way

- **The first idea was thrown away.** It was a cosy room that sat too close to a reference picture and had too little texture.
  The rule after that: a reference sets the bar for quality, never the setting.
- **The first full check was too dark.** The darkest scenes averaged about 25 out of 255. Written targets for brightness fixed it.
- **The first way out of the canvas looked like a flower.** The torn paint made petals. It was rebuilt as one glossy skin that
  stretches over the nub (`src/fx/skin.js`).
- **In the race he was a blur.** The camera now follows him and the shutter is shorter, so he is sharp and the wall streaks.
- **The key joke did not read.** Under the torch his stuffed cheeks burned out. The beam is dimmer now and comes from the side.
- **His tiles looked like fire.** In the race they flashed gold on his head. The flash is terracotta now.
