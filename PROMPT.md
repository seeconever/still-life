# STILL LIFE: the prompt

Paste everything below the line into Opus 5.6 (Claude Code, a machine with a GPU, Node 20+, Blender and ffmpeg). Our run had
the Clawd mascot model (`clawd.glb` and its emotion library) in the folder. Without it, Clawd is built from the description below.

This is the production brief of the film, cleaned up into one piece. In our run it was split between a director and six
departments, and we gave notes on stills and drafts along the way. See [docs/MAKING.md](docs/MAKING.md).

---

Make an 18-second film, **STILL LIFE**, entirely in code. three.js in the browser, every frame rendered by code, every sound
synthesized. No video model, no image model, no downloaded assets, no audio samples. It is a seamless loop, it has no
dialogue, and it must read without sound, on a phone, on the first watch.

People should say "wow, that scene" and "wow, that transition". Judge every decision by that.

## WHAT TO DELIVER

1. **still-life.mp4**: 1920x1080, 24 fps, 18.0 s = 432 frames, H.264 High, yuv420p, BT.709, AAC 48 kHz.
2. **One offline HTML file** that plays the film live in WebGL2, with the soundtrack inside.
3. **A clean repo**: `index.html` (live page), `src/`, `tools/` (stills, resumable render, soundtrack, encode, player), three.js
   r160 vendored with no CDN, `npm run build`.

## THE STORY

A grand museum at night. Clawd is the sitter of an old oil portrait, and he is hungry. Three frames down the wall hangs a
still life with a pile of oranges. He climbs out of his canvas, crosses a woodblock wave and a gold mosaic, turning into
each medium as he goes, and steals one orange. A silver goblet falls out of the painting onto the real floor. CLANG. A
guard's torch swings in. He races back and freezes, noble as ever. But he is still a mosaic. The beam drifts off, he shakes
himself back into oil, the beam snaps back: a perfect portrait, cheeks stuffed, a leaf in his mouth, an orange behind his
back. The guard leaves. One bite. All the other portraits are staring at him. Gulp. The belly growls again, and that is
frame 0.

| time | shot |
|---|---|
| 0.0 - 2.2 | His portrait. The belly growls, his eyes slide right. The canvas bulges and a nub of wet paint pushes out toward the lens. |
| 2.2 - 3.8 | The moonlit gallery, wide. He climbs over the gilt frame, right above a sign: PLEASE DO NOT TOUCH THE PAINTINGS. He hops along the wall. |
| 3.8 - 5.4 | He surfs the great wave as a woodblock print. The wave breaks out of its own frame. |
| 5.4 - 6.9 | He tiptoes across the gold garden as a mosaic. A ring of gold runs away from every landing. |
| 6.9 - 9.4 | The still life. He tugs THE orange out of the pile. The pile trembles, another orange rolls away and bumps the goblet. It tips. |
| 9.4 - 10.4 | The goblet falls out of the painting and turns into real silver. The camera falls with it. CLANG. Dust, rattling frames, a torch. |
| 10.4 - 12.0 | One unbroken whip-pan back along the wall. He changes medium in every frame, with a comet tail of paint, tiles, spray and leaves. |
| 12.0 - 13.4 | The beam lands on his portrait. He stands perfectly still. He is still a mosaic. The beam drifts off. |
| 13.4 - 15.2 | The tiles burst off him, strokes of oil spiral back in, the beam snaps back: the noble pose with stuffed cheeks. |
| 15.2 - 18.0 | Dark. Relief. One happy bite. Pull back: the whole wall of portraits is looking at him. Gulp. They look away. Growl. |

## CLAWD

A small creature made of one wide rounded block that is his head and body in one, terracotta `#D97757`. Two big glossy black
eyes with white highlights, a small mouth, two round nubs for arms, four short legs. He acts with the face, squash and
stretch, leans and nubs. One rig, one performance, five looks: oil, woodblock print, mosaic, golden-age oil, and real wet
paint when he is out in the hall. He is recognisable in every one. In his portrait he wears a lace ruff and a chain of
office, and both stay behind in the painting when he climbs out.

## THE ONE TECHNICAL IDEA

- The gallery wall is the plane z = 0. The hall is z > 0. The painted worlds are z < 0. Same units everywhere.
- Every painted world is a real 3D set. It is seen from a fixed eye in front of the picture, with a frustum fitted exactly to
  the canvas, and rendered into textures: colour, and relief with roughness.
- The museum puts those textures on a physical canvas in a carved frame, lit by the museum's own light and the torch.
- Because both projections agree at z = 0, a character crosses the canvas without a jump. The part behind the wall is painted,
  the part in front is solid.
- The film camera never leaves the hall. A "painting shot" is the camera close to a real, textured canvas.

## THE MEDIA

Paint must look like paint. Build each medium the way it is really made, not as a filter.

- **Oil.** Thousands of bent, bristled strokes in layers, from broad underpainting to dabs of light, with a height field, so
  the ridges catch the raking light. Craquelure, linen weave, uneven varnish.
- **Woodblock print.** Draw ink coverage on separate blocks, then print them: wood grain, slight misregistration, uneven
  hand-rubbed density, a pressed-in edge, washi paper.
- **Mosaic.** Real cut stones laid in rows that follow every outline. Each has its own chips, tilt, colour and roughness, gold
  leaf included. Every stone is geometry, so it can move.
- **Silver, gilt, velvet, parquet, damask.** Every surface has normal, roughness, colour variation and wear. No bare primitive,
  no plastic, no empty corner.

All paintings are our own compositions, not copies of real works. The rest of the wall is filled with smaller portraits of
Clawd's relatives in many styles, and they are alive: they gasp at the clang, look away from the torch and stare at the end.

## THE WOW RULE

Something physical crosses the canvas in every transition. No cuts between paintings, no fades.

- **He comes out.** The painted skin of the canvas swells like latex, opens at the tip and slides back over the nub. Strands of
  wet paint with beads hang on and snap one by one.
- **The wave spills.** Printed foam claws and sheets of ink-blue water pour over the gilt into the hall, still with key lines.
- **Turned to stone.** The drops around him harden into tiles in mid-air and click onto his body as he lands.
- **Back to paint.** The tiles fall off like a dropped tray and turn into brush strokes that wrap him.
- **The fall.** The painted goblet becomes real silver exactly at the plane of the canvas.
- **The burst.** The mosaic explodes off him, hangs for a moment in the dark, and strokes of oil spiral in to rebuild him.

Whatever flies, keep his face clear.

## LIGHT AND CAMERA

Night, but never murky: warm picture lamps on every painting, blue moonlight through a skylight and a tree, a hard warm torch
disc with visible air. Rich old-master colour: vermilion, ultramarine, lead-tin yellow, viridian, umber, gold. Average
brightness around 85 to 115 out of 255 in the paintings, 65 to 80 in the night wides, almost nothing clipped.

One camera spline for the whole film. Render each frame as 18 to 28 exposures inside the shutter, every one with its own lens point,
light point and pixel offset, so motion blur, depth of field, soft shadows and antialiasing are one honest average. In fast
moves lock the camera to Clawd: he stays sharp, the wall streaks.

## SOUND

All synthesized, no samples, -14 LUFS, and the loop closes without a click. One sneaky theme, re-orchestrated for every
painting: harpsichord at home, pizzicato in the hall, koto and taiko in the wave, glass bells in the mosaic, a lute in the still
life. A tremolo rises and its last chord never comes. The goblet lands instead.

## RULES

- Everything is a pure function of time. No `Math.random`, no `Date`, no carried state. Any frame can be rendered alone, in any order.
- Static brush strokes stay anchored. Moving things may repaint on twos. No popping, no jitter, no floating contacts.
- The only text in the frame: the museum sign and small engraved brass plaques.
- Look at your own frames often, as small contact sheets. Iterate until a still would stop someone's thumb.
- If you can run agents, split the work by department and by file, so that nobody edits the same file: museum (hall, light,
  camera), mascot, oils, prints, transitions, sound. Share one timeline file as the single source of truth for shots and beats.
- Check the final file with numbers: length, frame count, jumps between frames, the join of the loop, brightness and loudness.
