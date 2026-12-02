# Lesson pictures

Generated, not drawn: a neutral MPFB2 figure (CC0) in Blender is posed by script,
checked by numbers, and rendered from the views each lesson step lists
(`src/data/lessons.ts`, P14).

```bash
blender -b --python art/render.py -- [--out DIR] [lesson …]
```

- `lib.py` — figure, world-space bone aiming, mesh measurements, cameras, both styles.
- `poses.py` — one function per pose; each returns checks (`{name: (value, ok)}`) that
  encode the lesson's cue (plank: head and hips on the back's outline; chin tuck: head
  back 2–6 cm, no tilt). A failed check exits non-zero.
- `render.py` — the shot list (lesson, step, view, pose, options: `frame: 'upper'`
  for small movements, `ghost` = start pose drawn dashed behind).

Style: outlines only — Freestyle silhouettes → SVG in `currentColor` (follows tokens
and dark mode, a few KB gzipped). No creases: interior detail on an unclothed,
hairless figure looks like a mannequin.
Output goes to `art/out/` (ignored).

Setup: Blender ≥ 5.1 on PATH with the MPFB and Freestyle SVG Exporter extensions
(`blender --online-mode -c extension install mpfb freestyle_svg_exporter --enable`).

## Status and pending

As of 2026-12-01 (day 14371). All 28 lessons are drawn (all checks pass; `art/out/`,
regenerate with the command above) and shown in the app.

Views: `side`, `front`, `top` and `diagonal` (front-left, ~20° above; no floor line, since a
tilted floor isn't a line). Use `diagonal` when depth matters: a rope loop collapses into a
line from the side. `front` on a prone figure is a low camera at the head end (prone T lift).
Frames: `full`, `upper`, `hand` (close-up of the near hand, e.g. thumbs).
View changes are lesson content: edit docs/design/04-curriculum.md §3 first (user approval),
then `src/data/lessons.ts`, then re-render.

Shot options in `render.py`: `ghost` (start pose dashed behind), `both` (frame ghost and end
pose together), `ghosts: [...]` (several ghosts). Searched pose values persist in
`art/out/pose-cache.json` (`_cached()` in poses.py); delete it to force a re-search.

**Weak but accepted:** dead hang active vs passive is subtle from the side; jumping-jacks step 5
heel lift barely visible from the front; cobra & chin tuck relies on the step-2 ghost;
high-knees step 3 (front) foreshortens the arm swing; downward-dog's hanging head reads as a
rounded mass (inherited by plank-to-downdog and the toe tap); scapular pulls show "down" but
not "back"; boxer skip and speed sprint look more like a walk than a bounce; sprawl's crouch is
on the balls of the feet (arm length); hollow tuck steps 1–2 are the same picture (a flat lower
back can't be seen from the side); prone W step 3 lift is small against the ghost; mountain
climbers' knee comes forward but low; hanging knees curl the legs, not the pelvis; burpee clap
isn't visible from the side; the high plank's toes float a few cm above the floor (bone-based
check; visible in planks, sprawl and mountain climbers). Several "Try N" steps repeat an
earlier picture.

**In the app** (since 2026-11-27): `npm run art:ship` copies `art/out/*.svg` to
`src/assets/lessons/` (committed). `src/data/lessonImages.ts` finds a step's picture by its
name, `<lesson>-<step>-<view>.svg`, and a step without one shows the placeholder. The lesson
screen draws each SVG as a CSS mask over `bg-ink`, so lines follow the theme. Vite bundles the
files and the PWA precaches them for offline use. `lessonImages.test.ts` rejects a file whose
step or view isn't in `lessons.ts`, and a lesson that is only partly drawn. After re-rendering,
run `art:ship` and update the lesson baselines.

**Setup on a new machine:** Blender ≥ 5.1 on PATH; extensions `mpfb` and
`freestyle_svg_exporter` (command under Setup above); Inkscape and ImageMagick for
`art/preview.sh`. Optional: Blender Lab MCP (`uv tool install
"git+https://projects.blender.org/lab/blender_mcp.git#subdirectory=mcp"`, add-on from the
`https://lab.blender.org/` extensions repo, `claude mcp add blender -- blender-mcp`).
