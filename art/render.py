"""
Render lesson pictures headless:

    blender -b --python art/render.py -- [--out DIR] [lesson …]

Each shot is (lesson, step, view, pose[, options]); options: `frame` ('full',
'upper' = head and shoulders, for small movements, or 'hand' = close-up of the near hand) and `ghost` (a start pose
drawn faint and dashed behind). Files are named
<lesson>-<step>-<view>.svg.
Prints every pose check and exits non-zero if one fails.
"""

import pathlib
import sys

HERE = pathlib.Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))

import addon_utils  # noqa: E402
import bpy  # noqa: E402

if not hasattr(bpy.types.Scene, 'svg_export'):  # installed but not enabled in this profile
    addon_utils.enable('bl_ext.blender_org.freestyle_svg_exporter', default_set=False)

from lib import Figure, export_line_svg, line_paths, setup_camera  # noqa: E402
from poses import POSES  # noqa: E402

# Steps follow src/data/lessons.ts (1-based), one entry per view the step lists.
SHOTS = [
    ('chin-tuck', 1, 'side', 'stand'),
    ('chin-tuck', 2, 'side', 'chin-tuck', {'frame': 'upper', 'ghost': 'stand'}),
    ('chin-tuck', 3, 'side', 'chin-tuck', {'frame': 'upper'}),
    ('chin-tuck', 3, 'front', 'chin-tuck', {'frame': 'upper'}),
    ('chin-tuck', 4, 'side', 'chin-tuck', {'frame': 'upper', 'ghost': 'stand'}),
    ('high-plank', 1, 'top', 'high-plank'),
    ('high-plank', 2, 'side', 'high-plank'),
    ('high-plank', 3, 'side', 'high-plank'),
    ('high-plank', 4, 'side', 'high-plank'),
    ('jumping-jacks', 1, 'front', 'jj-stand'),
    ('jumping-jacks', 2, 'front', 'jj-arms', {'ghost': 'jj-stand'}),
    ('jumping-jacks', 3, 'front', 'jj-feet', {'ghost': 'jj-stand'}),
    ('jumping-jacks', 4, 'front', 'jj-both', {'ghost': 'jj-stand'}),
    ('jumping-jacks', 5, 'front', 'jj-land'),
    ('door-bar-dead-hang', 1, 'front', 'dead-hang'),
    ('door-bar-dead-hang', 2, 'side', 'hang-passive'),
    ('door-bar-dead-hang', 3, 'side', 'dead-hang', {'ghost': 'hang-passive'}),
    ('door-bar-dead-hang', 4, 'side', 'dead-hang'),
    ('rope-bounce', 1, 'front', 'rope-ready'),
    ('rope-bounce', 2, 'diagonal', 'rope-wrists', {'ghost': 'rope-ready'}),
    ('rope-bounce', 3, 'diagonal', 'rope-hop'),
    ('rope-bounce', 4, 'diagonal', 'rope-hop'),
    ('cobra-lift', 1, 'side', 'cobra-flat'),
    ('cobra-lift', 2, 'side', 'cobra-thumbs', {'frame': 'hand', 'ghost': 'cobra-flat'}),
    ('cobra-lift', 3, 'side', 'cobra-lift', {'ghost': 'cobra-thumbs'}),
    ('cobra-lift', 4, 'side', 'cobra-lift'),
    ('chin-tuck-cobra-hold', 1, 'side', 'cobra-lift'),
    ('chin-tuck-cobra-hold', 2, 'side', 'cobra-tuck', {'frame': 'upper', 'ghost': 'cobra-lift'}),
    ('chin-tuck-cobra-hold', 3, 'side', 'cobra-tuck'),
    ('chin-tuck-cobra-hold', 4, 'side', 'cobra-tuck'),
    ('high-knees', 1, 'side', 'stand'),
    ('high-knees', 2, 'side', 'high-knees-up', {'ghost': 'stand'}),
    ('high-knees', 3, 'front', 'high-knees-up'),
    ('high-knees', 4, 'side', 'high-knees-up'),
    ('downward-dog', 1, 'side', 'dog-all-fours'),
    ('downward-dog', 2, 'side', 'dog-tucked', {'ghost': 'dog-all-fours'}),
    ('downward-dog', 3, 'side', 'dog', {'ghost': 'dog-tucked'}),
    ('downward-dog', 3, 'diagonal', 'dog'),
    ('downward-dog', 4, 'side', 'dog'),
    ('door-bar-scapular-pull', 1, 'front', 'scap-start'),
    ('door-bar-scapular-pull', 2, 'side', 'scap-pull', {'ghost': 'scap-start', 'frame': 'upper'}),
    ('door-bar-scapular-pull', 2, 'front', 'scap-pull', {'ghost': 'scap-start', 'frame': 'upper'}),
    ('door-bar-scapular-pull', 3, 'side', 'scap-pull', {'ghost': 'scap-start', 'frame': 'upper'}),
    ('door-bar-scapular-pull', 4, 'side', 'scap-pull'),
    ('rope-boxer-skip-hiit', 1, 'front', 'rope-hop'),
    ('rope-boxer-skip-hiit', 2, 'diagonal', 'boxer-l', {'ghost': 'boxer-r'}),
    ('rope-boxer-skip-hiit', 3, 'diagonal', 'boxer-r-rope'),
    ('rope-boxer-skip-hiit', 4, 'diagonal', 'boxer-l-rope'),
    ('squat', 1, 'front', 'squat-stance'),
    ('squat', 2, 'side', 'squat-bottom', {'ghost': 'squat-top', 'both': True}),
    ('squat', 3, 'side', 'squat-top', {'ghost': 'squat-bottom', 'both': True}),
    ('squat', 4, 'side', 'squat-bottom'),
    ('plank-to-downdog', 1, 'side', 'plank-from'),
    ('plank-to-downdog', 2, 'side', 'dog', {'ghost': 'plank-from', 'both': True}),
    ('plank-to-downdog', 3, 'side', 'plank-from', {'ghost': 'dog', 'both': True}),
    ('plank-to-downdog', 4, 'side', 'dog', {'ghost': 'plank-from', 'both': True}),
    ('sprawl', 1, 'side', 'squat-hands'),
    ('sprawl', 2, 'side', 'plank-from', {'ghost': 'squat-hands', 'both': True}),
    ('sprawl', 3, 'side', 'squat-hands', {'ghost': 'plank-from', 'both': True}),
    ('sprawl', 4, 'side', 'sprawl-stand', {'ghost': 'squat-hands', 'both': True}),
    ('sprawl', 5, 'side', 'plank-from', {'ghost': 'squat-hands', 'both': True}),
    ('prone-y', 1, 'side', 'prone-rest'),
    ('prone-y', 2, 'top', 'prone-y-flat'),
    ('prone-y', 3, 'side', 'prone-y-lift', {'ghost': 'prone-y-flat', 'both': True}),
    ('prone-y', 4, 'side', 'prone-y-lift', {'ghost': 'prone-y-flat', 'both': True}),
    ('prone-t', 1, 'top', 'prone-rest'),
    ('prone-t', 2, 'top', 'prone-t-flat'),
    ('prone-t', 3, 'front', 'prone-t-lift', {'ghost': 'prone-t-flat', 'both': True}),
    ('prone-t', 4, 'front', 'prone-t-lift'),
    ('prone-w', 1, 'side', 'prone-rest'),
    ('prone-w', 2, 'top', 'prone-w-flat'),
    ('prone-w', 3, 'side', 'prone-w-lift', {'ghost': 'prone-w-flat', 'both': True}),
    ('prone-w', 4, 'top', 'prone-w-lift', {'ghost': 'prone-w-flat', 'both': True}),
    ('prone-ytw-raises', 1, 'top', 'prone-y-lift'),
    ('prone-ytw-raises', 2, 'top', 'prone-t-lift', {'ghost': 'prone-y-lift', 'both': True}),
    ('prone-ytw-raises', 3, 'top', 'prone-w-lift', {'ghost': 'prone-t-lift', 'both': True}),
    ('prone-ytw-raises', 4, 'top', 'prone-w-lift', {'ghosts': ['prone-y-lift', 'prone-t-lift'], 'both': True}),
    ('mountain-climber-sprints', 1, 'side', 'plank-from'),
    ('mountain-climber-sprints', 2, 'side', 'mc-knee-l', {'ghost': 'plank-from', 'both': True}),
    ('mountain-climber-sprints', 3, 'side', 'mc-knee-r', {'ghost': 'mc-knee-l', 'both': True}),
    ('mountain-climber-sprints', 4, 'side', 'mc-knee-l', {'ghost': 'mc-knee-r', 'both': True}),
    ('hollow-tuck', 1, 'side', 'hollow-bent'),
    ('hollow-tuck', 2, 'side', 'hollow-bent'),
    ('hollow-tuck', 3, 'side', 'hollow-tuck', {'ghost': 'hollow-bent', 'both': True}),
    ('hollow-tuck', 4, 'side', 'hollow-tuck'),
    ('hollow-hold', 1, 'side', 'hollow-tuck'),
    ('hollow-hold', 2, 'side', 'hollow-hold', {'ghost': 'hollow-tuck', 'both': True}),
    ('hollow-hold', 3, 'side', 'hollow-tuck', {'ghost': 'hollow-hold', 'both': True}),
    ('hollow-hold', 4, 'side', 'hollow-hold'),
    ('hollow-body-hold-tuck', 1, 'side', 'hollow-hold'),
    ('hollow-body-hold-tuck', 2, 'side', 'hollow-rock-head', {'ghost': 'hollow-rock-hips', 'both': True}),
    ('hollow-body-hold-tuck', 3, 'side', 'hollow-hold'),
    ('hollow-body-hold-tuck', 4, 'side', 'hollow-rock-hips', {'ghost': 'hollow-rock-head', 'both': True}),
    ('rope-high-knees-burn', 1, 'side', 'rope-hop'),
    ('rope-high-knees-burn', 2, 'side', 'rope-knees', {'ghost': 'rope-hop', 'both': True}),
    ('rope-high-knees-burn', 3, 'side', 'rope-knees'),
    ('rope-high-knees-burn', 4, 'side', 'rope-knees'),
    ('door-bar-hanging-knees', 1, 'side', 'dead-hang'),
    ('door-bar-hanging-knees', 2, 'side', 'hang-knees-up', {'ghost': 'dead-hang', 'both': True}),
    ('door-bar-hanging-knees', 3, 'side', 'dead-hang', {'ghost': 'hang-knees-up', 'both': True}),
    ('door-bar-hanging-knees', 4, 'side', 'hang-knees-up', {'ghost': 'dead-hang', 'both': True}),
    ('door-bar-isometric-lock', 1, 'side', 'lock-chair'),
    ('door-bar-isometric-lock', 2, 'front', 'lock'),
    ('door-bar-isometric-lock', 3, 'diagonal', 'dead-hang', {'ghost': 'lock', 'both': True}),
    ('door-bar-isometric-lock', 4, 'diagonal', 'lock'),
    ('plank-downdog-toe-tap', 1, 'side', 'dog', {'ghost': 'plank-from', 'both': True}),
    ('plank-downdog-toe-tap', 2, 'diagonal', 'dog-reach', {'ghost': 'dog'}),
    ('plank-downdog-toe-tap', 3, 'side', 'plank-from', {'ghost': 'dog', 'both': True}),
    ('plank-downdog-toe-tap', 4, 'side', 'dog-reach', {'ghost': 'dog', 'both': True}),
    ('sprawl-burpee-blast', 1, 'side', 'plank-from', {'ghost': 'squat-hands', 'both': True}),
    ('sprawl-burpee-blast', 2, 'side', 'burpee-jump', {'ghost': 'squat-hands', 'both': True}),
    ('sprawl-burpee-blast', 3, 'side', 'burpee-land', {'ghost': 'burpee-jump', 'both': True}),
    ('sprawl-burpee-blast', 4, 'side', 'burpee-jump'),
    ('rope-speed-sprint-tabata', 1, 'side', 'sprint-under'),
    ('rope-speed-sprint-tabata', 2, 'side', 'sprint-fast', {'ghost': 'sprint-under', 'both': True}),
    ('rope-speed-sprint-tabata', 3, 'side', 'sprint-under'),
    ('rope-speed-sprint-tabata', 4, 'side', 'sprint-fast'),
]


def main(argv):
    out, lessons = HERE / 'out', []
    it = iter(argv)
    for a in it:
        if a == '--out':
            out = pathlib.Path(next(it))
        else:
            lessons.append(a)
    out.mkdir(parents=True, exist_ok=True)
    fig = Figure()
    failed = []
    checked = set()

    def pose_as(pose):
        checks = POSES[pose](fig)
        if pose not in checked:
            checked.add(pose)
            for name, (value, ok) in checks.items():
                print(f"{'ok  ' if ok else 'FAIL'} {pose}: {name} = {value}")
                if not ok:
                    failed.append(f'{pose}: {name} = {value}')

    for lesson, step, view, pose, *rest in SHOTS:
        opts = rest[0] if rest else {}
        if lessons and lesson not in lessons:
            continue
        pose_as(pose)
        fig.extra = []
        ghosts = opts.get('ghosts') or ([opts['ghost']] if 'ghost' in opts else [])  # `ghosts`: several
        if opts.get('both'):  # frame the start pose too (large movements)
            for g in ghosts:
                pose_as(g)
                fig.extra += fig.points()
            pose_as(pose)
        setup_camera(fig, view, opts.get('frame', 'full'))
        base = out / f'{lesson}-{step}-{view}'
        ghost = None
        if ghosts:  # same camera, start pose
            ghost = ''
            for g in ghosts:
                pose_as(g)
                ghost += line_paths(base.with_suffix('.svg'))
            pose_as(pose)
        export_line_svg(fig, base.with_suffix('.svg'), view, ghost)
        print('wrote', base.name)
    if failed:
        print('CHECKS FAILED:', *failed, sep='\n  ')
        sys.exit(1)


main(sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else [])
