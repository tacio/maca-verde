"""
Poses for lesson pictures. Each pose sets up the figure and returns its checks:
{name: (value, ok)}. A render fails if any check fails, so a picture can't
silently teach the wrong form (docs/design/04-curriculum.md cues).
"""

import math

import bpy
from mathutils import Vector

from lib import ARM, LEG, NECK, SPINE, TOES, add_bar, add_chair, add_rope, angle, side_bones, top_profile

SIDES = (('L', 1), ('R', -1))  # bone suffix, sign of the figure's left (+X)


def _arms_down(fig):
    for s, sx in SIDES:
        fig.aim_chain(side_bones(fig, ARM[:2], s), fig.body((sx * 0.12, 0.0, -1)))
        fig.aim_chain(side_bones(fig, ARM[2:], s), fig.body((sx * 0.06, -0.06, -1)))
        fig.aim(f'wrist.{s}', fig.body((sx * 0.03, -0.04, -1)))


def _legs_hip_width(fig):
    feet = {s: fig.world_rot(f'foot.{s}') for s, _ in SIDES}
    for s, sx in SIDES:
        fig.aim_chain(side_bones(fig, LEG, s), fig.body((sx * 0.03, 0, -1)))
        fig.keep_world_rotation(f'foot.{s}', feet[s])


def stand(fig):
    """Standing tall, feet hip-width apart, arms relaxed, eyes level."""
    fig.reset()
    _legs_hip_width(fig)
    _arms_down(fig)
    fig.ground()
    head_dir = (fig.p('head', True) - fig.p('head')).normalized()
    tilt = math.degrees(head_dir.angle(Vector((0, 0, 1))))
    return {'head tilt from vertical (°)': (round(tilt, 1), tilt < 12)}


def chin_tuck(fig):
    """Head slid straight back (double chin), not tilted down."""
    stand(fig)
    head_rot = fig.world_rot('head')
    before = fig.p('head', True)
    fig.aim_chain(NECK, fig.body((0, 0.12, 1)))  # neck leans back (+Y is behind)
    fig.keep_world_rotation('head', head_rot)  # eyes stay level
    after = fig.p('head', True)
    back = after.y - before.y
    drop = before.z - after.z
    tilt = math.degrees(fig.world_rot('head').to_quaternion().rotation_difference(head_rot.to_quaternion()).angle)
    return {
        'head moved back (cm)': (round(back * 100, 1), 2.0 <= back * 100 <= 6.0),
        'head dropped (cm)': (round(drop * 100, 1), drop * 100 < 1.5),
        'head tilt change (°)': (round(tilt, 1), tilt < 2),
    }


def _plank_at(fig, theta):
    fig.reset()
    fig.turn(theta)  # lean forward around X: head towards −Y, face to the floor
    up = fig.body((0, 0, 1))
    fig.aim_chain(SPINE + NECK + ['head'], up)
    for s, sx in SIDES:
        # Shoulder blades follow raised arms (upward rotation): spreads the bend
        # over the girdle instead of a hump at the shoulder joint.
        for b in (f'clavicle.{s}', f'shoulder01.{s}'):
            rest = (fig.p(b, True) - fig.p(b)).normalized()
            fig.aim(b, (rest + up * 0.3).normalized())
        fig.aim_chain(side_bones(fig, LEG, s), fig.body((sx * 0.03, 0, -1)))
        fig.aim_chain(side_bones(fig, ARM, s), Vector((0, 0, -1)))
        fig.aim(f'wrist.{s}', Vector((0, -1, -0.05)))
        fig.aim(f'foot.{s}', Vector((0, 0.25, -1)))
        for t in side_bones(fig, TOES, s):
            fig.aim(t, Vector((0, -1, -0.1)))
    hand = min(fig.p(f'wrist.{s}').z for s, _ in SIDES)
    toe = min(fig.p(f'toe3-3.{s}', True).z for s, _ in SIDES)
    return hand - toe


def _with_neck(fig, k):
    fig.aim_chain(NECK + ['head'], fig.body((0, k, 1)))
    return _back_line(fig)


def _back_line(fig):
    """Outline heights (side view) at head and hips relative to the upper-back→calves line."""
    ys = {k: fig.p(b).y for k, b in (('head', 'head'), ('upper back', 'spine01'),
                                      ('hips', 'spine05'), ('calves', 'lowerleg01.L'))}
    zs = {k: top_profile(fig, y) for k, y in ys.items()}
    (y0, z0), (y1, z1) = (ys['upper back'], zs['upper back']), (ys['calves'], zs['calves'])
    return {k: zs[k] - (z0 + (z1 - z0) * (ys[k] - y0) / (y1 - y0)) for k in ('head', 'hips')}


def high_plank(fig):
    """Hands under shoulders, one straight line from head to heels."""
    theta = _cached('plank-theta', lambda: min((abs(_plank_at(fig, t / 4)), t / 4) for t in range(240, 360))[1])
    gap = _plank_at(fig, theta)
    fig.ground()
    # Neck: the angle (towards the back, +Y in the body frame) that puts the
    # head on the back's outline, as a coach would cue "head in line".
    lift = _cached('plank-neck', lambda: min((abs(_with_neck(fig, k / 20)['head']), k / 20) for k in range(0, 11))[1])
    off = _with_neck(fig, lift)
    sh = fig.p('upperarm01.L')
    under = abs(fig.p('wrist.L').y - sh.y)
    return {
        'head off the back line (cm)': (round(off['head'] * 100, 1), abs(off['head']) < 0.04),
        'hips off the back line (cm)': (round(off['hips'] * 100, 1), -0.02 < off['hips'] < 0.05),
        'hands under shoulders (cm)': (round(under * 100, 1), under < 0.06),
        'hands vs toes height (cm)': (round(gap * 100, 1), abs(gap) < 1.5),
    }



# --- jumping jacks (front view) ---------------------------------------------------

def _jj(fig, spread, arms_up, heels=0.0):
    """Standing, legs spread `spread` (0 = together, sideways run per unit drop), arms down or overhead."""
    fig.reset()
    feet = {s: fig.world_rot(f'foot.{s}') for s, _ in SIDES}
    for s, sx in SIDES:
        # Hips are ~0.17 m apart: "together" leans the legs in so the feet touch.
        fig.aim_chain(side_bones(fig, LEG, s), fig.body((sx * (spread - 0.09), 0, -1)))
        fig.keep_world_rotation(f'foot.{s}', feet[s])
        if heels:  # balls of the feet: heel up, toes stay flat
            fig.aim(f'foot.{s}', fig.body((0, -heels, -1)))
            for t in side_bones(fig, TOES, s):
                fig.aim(t, fig.body((0, -1, 0)))
        if arms_up:
            for b in (f'clavicle.{s}', f'shoulder01.{s}'):
                rest = (fig.p(b, True) - fig.p(b)).normalized()
                fig.aim(b, (rest + fig.body((0, 0, 1)) * 0.45).normalized())
            fig.aim_chain(side_bones(fig, ARM, s), fig.body((-sx * 0.31, 0, 1)))
            fig.aim(f'wrist.{s}', fig.body((0, 0, 1)))  # hands straight up, palms meet
    if not arms_up:
        _arms_down(fig)
    fig.ground()


def _jj_checks(fig, feet, arms):
    ank = abs(fig.p('foot.L').x - fig.p('foot.R').x)
    shoulders = abs(fig.p('upperarm01.L').x - fig.p('upperarm01.R').x)
    out = {}
    if feet == 'together':
        out['feet gap (cm)'] = (round(ank * 100, 1), ank < 0.09)
    else:
        r = ank / shoulders
        out['feet gap / shoulder width'] = (round(r, 2), 1.15 < r < 1.8)
    head_top = fig.p("head", True).z
    if arms == 'up':
        gap = abs(fig.p('wrist.L').x - fig.p('wrist.R').x)
        out['hands gap (cm)'] = (round(gap * 100, 1), gap < 0.10)
        hz = min(fig.p(f'wrist.{s}').z for s, _ in SIDES)
        out['hands above head (cm)'] = (round((hz - head_top) * 100, 1), hz > head_top)
    else:
        w = max(abs(fig.p(f'wrist.{s}').x - fig.p(f'upperarm01.{s}').x) for s, _ in SIDES)
        out['hands off the thighs (cm)'] = (round(w * 100, 1), w < 0.12)
    return out


def jj_stand(fig):
    """Feet together, arms by the sides."""
    _jj(fig, 0.0, False)
    return _jj_checks(fig, 'together', 'down')


def jj_arms(fig):
    """Arms only: hands meet overhead, feet together."""
    _jj(fig, 0.0, True)
    return _jj_checks(fig, 'together', 'up')


def jj_feet(fig):
    """Feet only: hopped wider than the shoulders, arms down."""
    _jj(fig, 0.26, False)
    return _jj_checks(fig, 'apart', 'down')


def jj_both(fig):
    """Both at once: feet wide, hands overhead."""
    _jj(fig, 0.26, True)
    return _jj_checks(fig, 'apart', 'up')


def jj_land(fig):
    """Soft landing: on the balls of the feet, heels just off the floor."""
    _jj(fig, 0.0, False, heels=0.5)
    heel = fig.p('foot.L').z
    toe = min(fig.p(f'toe3-3.{s}', True).z for s, _ in SIDES)
    out = _jj_checks(fig, 'together', 'down')
    out['heel above toes (cm)'] = (round((heel - toe) * 100, 1), 3 < (heel - toe) * 100 < 12)
    return out


# --- dead hang (door bar) ----------------------------------------------------------

def _palm(fig, s):
    """Unit normal out of the palm (calibrated: palms-down at rest points to −Z)."""
    v = fig.p(f'metacarpal4.{s}') - fig.p(f'metacarpal2.{s}')
    d = (fig.p(f'finger3-1.{s}') - fig.p(f'wrist.{s}')).normalized()
    n = v.cross(d).normalized()
    return n if s == 'L' else -n  # mirror


def _palm_sign(fig):
    fig.reset()
    return 1 if _palm(fig, 'L').z < 0 else -1


def _hang(fig, active, grip=0.1, roll=0.0, bar_z=None, shrug=None):
    """Hanging from a bar; returns the bar. `active`: shoulders pulled down; else shrugged."""
    fig.reset()
    for s, sx in SIDES:
        fig.aim_chain(side_bones(fig, LEG, s), fig.body((sx * -0.02, 0, -1)))
        fig.aim(f'foot.{s}', fig.body((0, -0.3, -1)))  # relaxed, toes pointing down
        for t in side_bones(fig, TOES, s):
            fig.aim(t, fig.body((0, -0.4, -1)))
        for b in (f'clavicle.{s}', f'shoulder01.{s}'):
            rest = (fig.p(b, True) - fig.p(b)).normalized()
            fig.aim(b, (rest + fig.body((0, 0, 1)) * (shrug if shrug is not None else (0.15 if active else 0.9))).normalized())
        up = fig.body((sx * grip, 0, 1))
        fig.aim_chain(side_bones(fig, ARM, s), up)
        fig.aim(f'wrist.{s}', up)
        for b in ('lowerarm01', 'lowerarm02'):  # pronate: palms face forward (overhand)
            fig.roll(f'{b}.{s}', roll * (1 if s == 'L' else -1) / 2)
        # fingers wrap forward over the bar
        for k in (1, 2, 3):
            for f in range(2, 6):
                nm = f'finger{f}-{k}.{s}'
                if nm in fig.rig.pose.bones:
                    fig.aim(nm, fig.body((0, -1, 0.2 if k == 1 else -0.8)))
    def grip_pt():
        return sum(((fig.p(f'metacarpal3.{s}') + fig.p(f'metacarpal3.{s}', True)) / 2 for s, _ in SIDES), Vector()) / 2 + Vector((0, 0, 0.03))  # bar sits in the palm, fingers curl over

    if bar_z is None:  # the bar's height: straight arms leave the feet 20 cm off the floor
        fig.ground()
        fig.rig.location.z += 0.20
    else:  # same bar, whatever the shoulders do
        fig.rig.location.z += bar_z - grip_pt().z
    fig.update()
    g = grip_pt()
    _BAR.update(z=g.z, y=g.y)
    return add_bar(fig, Vector((0, g.y, g.z)))


def _hang_checks(fig, passive_gap=None):
    pts = fig.points()
    out = {}
    for s in ('L',):
        elbow = angle(fig.p('upperarm01.L'), fig.p('lowerarm01.L'), fig.p('wrist.L'))
        out['arm straight (elbow °)'] = (round(elbow, 1), elbow > 168)
    sh = abs(fig.p('upperarm01.L').x - fig.p('upperarm01.R').x)
    gw = abs(fig.p('wrist.L').x - fig.p('wrist.R').x)
    out['grip / shoulder width'] = (round(gw / sh, 2), 1.1 < gw / sh < 1.6)
    low = min(p.z for p in pts)
    out['feet off the floor (cm)'] = (round(low * 100, 1), low > 0.15)
    hips = abs(fig.p('spine05').y - fig.p('upperarm01.L').y)
    out['hips under shoulders (cm)'] = (round(hips * 100, 1), hips < 0.07)
    palm = _palm(fig, 'L') * _PALM_SIGN[0]
    out['palm faces forward (y)'] = (round(palm.y, 2), palm.y < -0.5)
    return out


_PALM_SIGN = [1]
_BAR = {}


def _best_roll(fig):
    """Forearm twist that turns the palms to face forward (overhand grip)."""
    _PALM_SIGN[0] = _palm_sign(fig)

    def face(r):
        _hang(fig, False, roll=r)
        return (_palm(fig, 'L') * _PALM_SIGN[0]).y

    ROLL[0] = min(range(-180, 181, 15), key=face)


def hang_passive(fig):
    """Relaxed hang: shoulders shrugged up to the ears, head forward."""
    _best_roll(fig)
    _hang(fig, True, roll=ROLL[0])  # fixes the bar height
    _hang(fig, False, roll=ROLL[0], bar_z=_BAR['z'])
    return {}


def dead_hang(fig):
    """Active hang: shoulders pulled down away from the ears, chin tucked, arms straight."""
    _best_roll(fig)
    _hang(fig, True, roll=ROLL[0])
    bz = _BAR['z']
    _hang(fig, False, roll=ROLL[0], bar_z=bz)
    passive = fig.p('upperarm01.L').z - fig.p('neck01').z
    _hang(fig, True, roll=ROLL[0], bar_z=bz)
    active = fig.p('upperarm01.L').z - fig.p('neck01').z
    head_rot = fig.world_rot('head')
    before = fig.p('head', True)
    fig.aim_chain(NECK, fig.body((0, 0.12, 1)))
    fig.keep_world_rotation('head', head_rot)
    back = fig.p('head', True).y - before.y
    out = _hang_checks(fig)
    out['shoulders down vs shrugged (cm)'] = (round((passive - active) * 100, 1), passive - active > 0.02)
    out['head back (cm)'] = (round(back * 100, 1), 2 <= back * 100 <= 6)
    return out


ROLL = [0.0]
LIFT = [0.4, 0.8]  # boxer skip: thigh forward, shin back (of the lifted leg)

# --- rope bounce -------------------------------------------------------------------


def _rope(fig, hands, phase, ft=None):
    """Handles in the fists and the rope: `rest` behind the heels, `under` the feet, `overhead`."""
    if ft is None:
        ft = (fig.p('foot.L') + fig.p('foot.R')) / 2
    apex, mid = {
        'rest': (Vector((0, ft.y + 0.30, 0.012)), (0.3, ft.y + 0.12, 0.45)),
        'under': (Vector((0, ft.y - 0.02, 0.006)), (0.34, ft.y - 0.12, 0.5)),
        'overhead': (Vector((0, ft.y + 0.2, 1.95)), (0.34, ft.y - 0.38, 1.5)),
    }[phase]
    pts = []
    for (s, sx), h in zip(SIDES, hands):
        bottom = h - Vector((0, 0, 0.07))
        pts.append((bottom, Vector((sx * mid[0], mid[1], mid[2]))))
        from lib import add_prop
        bpy.ops.mesh.primitive_cylinder_add(radius=0.015, depth=0.14, vertices=12, location=tuple(h))
        add_prop(fig, bpy.context.active_object)
    add_rope(fig, [pts[0][0], pts[0][1], apex, pts[1][1], pts[1][0]])


def _rope_pose(fig, phase, hop=0.0, roll=0.0, lift=None, knee=None, soft=False):
    fig.reset()
    feet = {s: fig.world_rot(f'foot.{s}') for s, _ in SIDES}
    for s, sx in SIDES:
        if knee:  # high knees: `knee` side thigh forward (hip height), the other leg stands on the ball of the foot
            if s == knee:
                fig.aim_chain(side_bones(fig, LEG[:2], s), fig.body((sx * 0.03, -1, -0.05)))
                fig.aim_chain(side_bones(fig, LEG[2:], s), fig.body((sx * 0.03, -0.25, -1)))
            else:
                fig.aim_chain(side_bones(fig, LEG, s), fig.body((sx * 0.03, 0, -1)))
        elif lift:  # boxer skip: weight on one leg, the other knee a little bent, foot just off the floor
            if s == lift:
                fig.aim_chain(side_bones(fig, LEG[:2], s), fig.body((sx * 0.0, -LIFT[0], -1)))
                fig.aim_chain(side_bones(fig, LEG[2:], s), fig.body((sx * 0.0, LIFT[1], -1)))
            elif soft:  # landing leg: knee a little bent
                fig.aim_chain(side_bones(fig, LEG[:2], s), fig.body((sx * -0.10, -0.2, -1)))
                fig.aim_chain(side_bones(fig, LEG[2:], s), fig.body((sx * -0.10, 0.25, -1)))
            else:
                fig.aim_chain(side_bones(fig, LEG, s), fig.body((sx * -0.10, 0, -1)))
        else:
            fig.aim_chain(side_bones(fig, LEG, s), fig.body((sx * -0.08, 0, -1)))
        fig.keep_world_rotation(f'foot.{s}', feet[s])
        if knee:  # after keep_world_rotation, which would level the feet again
            if s == knee:
                fig.aim(f'foot.{s}', fig.body((0, -0.4, -1)))
                for t in side_bones(fig, TOES, s):
                    fig.aim(t, fig.body((0, -0.4, -1)))
            else:
                fig.aim(f'foot.{s}', fig.body((0, -0.5, -1)))
                for t in side_bones(fig, TOES, s):
                    fig.aim(t, fig.body((0, -1, 0)))
        elif lift:
            fig.aim(f'foot.{s}', fig.body((0, -0.45, -1)))
            for t in side_bones(fig, TOES, s):
                fig.aim(t, fig.body((0, -1, 0) if s != lift else (0, -0.5, -1)))
        elif hop:  # balls of the feet
            fig.aim(f'foot.{s}', fig.body((0, -0.45, -1)))
            for t in side_bones(fig, TOES, s):
                fig.aim(t, fig.body((0, -1, 0)))
        # upper arm by the ribs, forearm forward and a little out, hands at hip height
        fig.aim_chain(side_bones(fig, ARM[:2], s), fig.body((sx * 0.05, 0.0, -1)))
        fig.aim_chain(side_bones(fig, ARM[2:], s), fig.body((sx * 0.25, -1, -0.45)))
        fig.aim(f'wrist.{s}', fig.body((sx * 0.25, -1, -0.45)))
        for b in ('lowerarm01', 'lowerarm02'):  # thumbs up: palms face each other
            fig.roll(f'{b}.{s}', roll * (1 if s == 'L' else -1) / 2)
        for k in (1, 2, 3):
            for f in range(2, 6):
                nm = f'finger{f}-{k}.{s}'
                if nm in fig.rig.pose.bones:
                    fig.aim(nm, fig.body((-sx * (0.9 if k == 1 else 0.3), -0.1, 0 if k == 1 else -1)))
    fig.ground()
    if hop:
        fig.rig.location.z += hop
        fig.update()
    hands = [(fig.p(f'metacarpal3.{s}') + fig.p(f'metacarpal3.{s}', True)) / 2 for s, _ in SIDES]
    stand = fig.p('foot.L' if knee == 'R' else 'foot.R') if knee else None
    _rope(fig, hands, phase, stand)


def _rope_checks(fig, hop):
    pts = fig.points()
    out = {}
    sh = fig.p('upperarm01.L')
    el = fig.p('lowerarm01.L')
    gap = abs(el.x) - abs(sh.x)
    out['elbow beside the ribs (cm out)'] = (round(gap * 100, 1), gap < 0.07)
    hip = fig.p('upperleg01.L').z
    dz = fig.p('wrist.L').z - hip
    out['hands vs hip height (cm)'] = (round(dz * 100, 1), abs(dz) < 0.12)
    ang = angle(sh, el, fig.p('wrist.L'))
    out['elbow bend (°)'] = (round(ang, 1), 80 < ang < 130)
    if hop:
        low = min(p.z for p in pts)
        out['feet off the floor (cm)'] = (round(low * 100, 1), 1.0 <= low * 100 <= 2.0)
    return out


def _best_rope_roll(fig):
    """Forearm twist that turns the palm inwards (thumbs up)."""
    def inward(r):
        _rope_pose(fig, 'rest', roll=r)
        return (_palm(fig, 'L') * _PALM_SIGN[0]).x  # inward for the left hand is −X

    _PALM_SIGN[0] = _palm_sign(fig)
    ROLL[0] = min(range(-180, 181, 15), key=inward)


def rope_ready(fig):
    """Handles at hip height, elbows by the ribs, rope resting behind the heels."""
    _best_rope_roll(fig)
    _rope_pose(fig, 'rest', roll=ROLL[0])
    out = _rope_checks(fig, 0)
    palm = _palm(fig, 'L') * _PALM_SIGN[0]
    out['palm faces inwards (x)'] = (round(-palm.x, 2), -palm.x > 0.5)
    return out


def rope_wrists(fig):
    """The rope passes overhead while the hands stay at the hips."""
    _best_rope_roll(fig)
    _rope_pose(fig, 'overhead', roll=ROLL[0])
    return {}


def rope_hop(fig):
    """On the balls of both feet, 1-2 cm off the floor, the rope passes under."""
    _best_rope_roll(fig)
    _rope_pose(fig, 'under', hop=0.015, roll=ROLL[0])
    out = _rope_checks(fig, 0.015)
    heel = fig.p('foot.L').z
    toe = min(fig.p(f'toe3-3.{s}', True).z for s, _ in SIDES)
    out['heel above toes (cm)'] = (round((heel - toe) * 100, 1), 3 < (heel - toe) * 100 < 12)
    return out


# --- cobra lift (prone) ------------------------------------------------------------

def _elev(v):
    """Elevation (°) of a direction above the horizontal plane."""
    return math.degrees(math.asin(max(-1, min(1, v.normalized().z))))


_KL = {}
_K = {}  # hand-on-floor slope per arm twist
_ROLLS = {}


def _prone(fig, lift, roll=0.0, k=None):
    """Face down, head towards −Y, arms by the sides; chest raised by `lift` degrees.

    The arms slope down just enough that the hands rest on the floor of the flat pose
    (`k` is found there and reused when lifted).
    """
    fig.reset()
    fig.turn(90)
    head = Vector((0, -1, 0))

    def tilt(deg):
        a = math.radians(deg)
        return Vector((0, -math.cos(a), math.sin(a)))

    def build(k, lift_deg, kl=None):
        fig.reset()
        fig.turn(90)
        fig.aim_chain(SPINE[:3], head)  # spine05..03 stay flat
        fig.aim('spine02', tilt(lift_deg * 0.45))
        fig.aim('spine01', tilt(lift_deg))
        fig.aim_chain(NECK + ['head'], tilt(lift_deg * 1.1))  # neck follows the chest line
        for s, sx in SIDES:
            fig.aim_chain(side_bones(fig, LEG, s), Vector((sx * 0.03, 1, -(_KL.get('v', 0.0) if kl is None else kl))))
            fig.aim(f'foot.{s}', Vector((0, 1, -0.2)))  # tops of the feet on the floor
            for t in side_bones(fig, TOES, s):
                fig.aim(t, Vector((0, 1, -0.1)))
            d = Vector((sx * 0.10, 1, -k))
            fig.aim_chain(side_bones(fig, ARM, s), d)
            fig.aim(f'wrist.{s}', d)
            for b in ('upperarm02', 'lowerarm01', 'lowerarm02'):
                fig.roll(f'{b}.{s}', roll * (1 if s == 'L' else -1) / 3)
        fig.ground()

    def hand_gap(k):
        build(k, 0)
        return abs(fig.p('wrist.L').z - 0.03)

    if 'v' not in _KL:  # legs slope down so thighs and chest both rest on the floor
        def both_down(kl):
            build(0.1, 0, kl)
            pts = fig.points()
            hip = fig.p('spine05').y
            return max(min(q.z for q in pts if q.y > hip + 0.12), min(q.z for q in pts if q.y < hip - 0.25))

        _KL['v'] = min((i / 100 for i in range(0, 25, 2)), key=both_down)
    if k is not None:
        build(k, lift)
        return
    if roll not in _K:
        _K[roll] = min((i / 100 for i in range(0, 40, 2)), key=hand_gap)
    build(_K[roll], lift)


def _chest_top(fig, y=None):
    """Height of the upper back's outline (arms excluded) around the chest's position."""
    lo, hi = y  # y window between the head and the waist
    return max(q.z for q in fig.points() if lo < q.y < hi and abs(q.x) < 0.12)


def _best_prone_roll(fig, toward):
    """Arm twist that points the left palm along `toward` (world), e.g. down or inwards."""
    _PALM_SIGN[0] = _palm_sign(fig)
    key = tuple(toward)
    if key not in _ROLLS:
        def err(r):
            _prone(fig, 0, r, k=0.1)
            return -(_palm(fig, 'L') * _PALM_SIGN[0]).dot(toward)

        _ROLLS[key] = min(range(-180, 181, 30), key=err)
    ROLL[0] = _ROLLS[key]


def _thumbs_up(fig):
    """Loose fists with the thumbs pointing at the ceiling; returns the lowest thumb z (unit)."""
    ups = []
    for s, _ in SIDES:
        n = _palm(fig, s) * _PALM_SIGN[0]
        d = (fig.p(f'finger3-1.{s}') - fig.p(f'wrist.{s}')).normalized()
        for f in range(2, 6):  # fingers curl toward the palm side
            fig.aim(f'finger{f}-1.{s}', (d * 0.3 + n).normalized())
            fig.aim(f'finger{f}-2.{s}', (-d + n * 0.3).normalized())
            fig.aim(f'finger{f}-3.{s}', (-d - n * 0.6).normalized())
        fig.aim_chain([f'finger1-{i}.{s}' for i in (1, 2, 3)], Vector((0, 0, 1)))
        ups.append((fig.p(f'finger1-3.{s}', True) - fig.p(f'finger1-2.{s}')).normalized().z)
    return min(ups)


def _cobra(fig, lift, thumbs):
    _best_prone_roll(fig, Vector((-1, 0, 0.3)) if thumbs else Vector((0, 0, -1)))
    _prone(fig, 0, ROLL[0])
    flat_y = (fig.p('head').y + 0.2, fig.p('spine05').y - 0.25)
    flat_chest = _chest_top(fig, flat_y)
    flat_hip = fig.p('spine05').z
    _prone(fig, lift, ROLL[0])
    pts = fig.points()
    out = {}
    palm = _palm(fig, 'L') * _PALM_SIGN[0]
    if thumbs:
        up = _thumbs_up(fig)
        out['thumbs up: palm faces inwards (x)'] = (round(-palm.x, 2), -palm.x > 0.6)
        out['thumb points at the ceiling (z)'] = (round(up, 2), up > 0.8)
    else:
        out['palm faces down (z)'] = (round(-palm.z, 2), -palm.z > 0.6)
    out['belly down: lowest point (cm)'] = (round(min(p.z for p in pts) * 100, 1), True)
    rise = _chest_top(fig, flat_y) - flat_chest
    if lift:
        out['chest rise (cm)'] = (round(rise * 100, 1), 4 <= rise * 100 <= 12)
        out['hips stay down (cm)'] = (round((fig.p('spine05').z - flat_hip) * 100, 1),
                                      abs(fig.p('spine05').z - flat_hip) < 0.015)
        he = _elev(fig.p('head', True) - fig.p('head'))
        ce = _elev(fig.p('spine01', True) - fig.p('spine01'))
        out['head vs chest elevation (°)'] = (round(he - ce, 1), he - ce < 6 and he < 30)
    else:
        he = _elev(fig.p('head', True) - fig.p('head'))
        out['head flat, face down (°)'] = (round(he, 1), abs(he) < 8)
    return out


def cobra_flat(fig):
    """Lying face down, arms by the sides, palms down."""
    return _cobra(fig, 0, False)


def cobra_thumbs(fig):
    """Lying face down, thumbs turned up toward the ceiling."""
    return _cobra(fig, 0, True)


def cobra_lift(fig):
    """Chest a few cm off the floor, eyes on the floor, thumbs up."""
    return _cobra(fig, 20, True)



# --- cobra & chin tuck -------------------------------------------------------------

def cobra_tuck(fig):
    """Cobra lift plus a chin tuck: head slid back along the line of the chest, eyes down."""
    cobra_lift(fig)
    head_rot = fig.world_rot('head')
    before = fig.p('head', True)
    # neck steepens just enough to slide the head back ~3 cm (a rigid neck lifts it a little too)
    for extra in range(0, 41):
        a = math.radians(22 + extra)
        fig.aim_chain(NECK, Vector((0, -math.cos(a), math.sin(a))))
        fig.keep_world_rotation('head', head_rot)
        if fig.p('head', True).y - before.y >= 0.03:
            break
    after = fig.p('head', True)
    back = after.y - before.y
    drop = before.z - after.z
    tilt = math.degrees(fig.world_rot('head').to_quaternion().rotation_difference(head_rot.to_quaternion()).angle)
    chest = _elev(fig.p('spine01', True) - fig.p('spine01'))
    he = _elev(fig.p('head', True) - fig.p('head'))
    pts = fig.points()
    return {
        'head moved back (cm)': (round(back * 100, 1), 2.0 <= back * 100 <= 6.0),
        'head rose (cm)': (round(-drop * 100, 1), -drop * 100 < 4.5),
        'head tilt change (°)': (round(tilt, 1), tilt < 2),
        'head vs chest elevation (°)': (round(he - chest, 1), he - chest < 8),
        'lowest point (cm)': (round(min(p.z for p in pts) * 100, 1), min(p.z for p in pts) > -0.01),
    }


# --- high knees --------------------------------------------------------------------

def _low_near(fig, pt, r):
    """Lowest mesh height within r of a point (contact of a hand, knee or foot with the floor)."""
    return min((q.z for q in fig.points() if (q - pt).length < r), default=float('nan'))


def _hk(fig, knee_up):
    fig.reset()
    # left knee lifted (thigh forward), right leg stands on the ball of the foot
    for s, sx in SIDES:
        lift = knee_up and s == 'L'
        if lift:
            fig.aim_chain(side_bones(fig, LEG[:2], s), fig.body((sx * 0.03, -1, -0.05)))
            fig.aim_chain(side_bones(fig, LEG[2:], s), fig.body((sx * 0.03, -0.25, -1)))
            fig.aim(f'foot.{s}', fig.body((0, -0.4, -1)))
            for t in side_bones(fig, TOES, s):
                fig.aim(t, fig.body((0, -0.4, -1)))
        else:
            fig.aim_chain(side_bones(fig, LEG, s), fig.body((sx * 0.03, 0, -1)))
            fig.aim(f'foot.{s}', fig.body((0, -0.5, -1)))  # heel up
            for t in side_bones(fig, TOES, s):
                fig.aim(t, fig.body((0, -1, 0)))
        # arms: bent at the elbow; opposite arm to the lifted knee swings forward
        fwd = (s == 'R') if knee_up else None
        if fwd is None:
            _arms = fig.body((sx * 0.12, 0, -1))
            fig.aim_chain(side_bones(fig, ARM[:2], s), _arms)
            fig.aim_chain(side_bones(fig, ARM[2:], s), fig.body((sx * 0.06, -0.06, -1)))
        else:
            ua = fig.body((sx * 0.1, -0.7 if fwd else 0.6, -1))
            fig.aim_chain(side_bones(fig, ARM[:2], s), ua)
            fa = fig.body((sx * 0.1, -1 if fwd else -0.2, 0.25 if fwd else -0.9))
            fig.aim_chain(side_bones(fig, ARM[2:], s), fa)
            fig.aim(f'wrist.{s}', fa)
    fig.ground()


def high_knees_up(fig):
    """Running in place: left knee to hip height, standing heel up, arms bent and swinging."""
    _hk(fig, True)
    hip, knee = fig.p('upperleg01.L'), fig.p('lowerleg01.L')
    st = fig.p('upperleg01.R'), fig.p('lowerleg01.R'), fig.p('foot.R')
    knee_dz = knee.z - hip.z
    trunk = math.degrees((fig.p('neck01') - fig.p('spine05')).angle(Vector((0, 0, 1))))
    stand_leg = angle(*st)
    pts = fig.points()
    heel = fig.p('foot.R').z
    toe = min(fig.p(f'toe3-3.{s}', True).z for s, _ in SIDES)
    elbow = angle(fig.p('upperarm01.R'), fig.p('lowerarm01.R'), fig.p('wrist.R'))
    return {
        'knee vs hip height (cm)': (round(knee_dz * 100, 1), abs(knee_dz) < 0.08),
        'trunk lean from vertical (°)': (round(trunk, 1), trunk < 10),
        'standing leg straight (knee °)': (round(stand_leg, 1), stand_leg > 165),
        'standing heel above toes (cm)': (round((heel - toe) * 100, 1), 3 < (heel - toe) * 100 < 14),
        'arm bend (elbow °)': (round(elbow, 1), 60 < elbow < 120),
        'arms swing opposite (y)': (round((fig.p('wrist.R').y - fig.p('wrist.L').y) * 100, 1),
                                    fig.p('wrist.R').y < fig.p('wrist.L').y - 0.15),
        'lifted foot clear of floor (cm)': (round((fig.p('foot.L').z - toe) * 100, 1), fig.p('foot.L').z - toe > 0.15),
    }


# --- downward dog ------------------------------------------------------------------

def _dog(fig, trunk_deg, arm_deg, thigh, shin, knee_gap=None, toes='flat', head='loose'):
    """Quadruped-family pose built in world space.

    trunk_deg / arm_deg: direction hips→head and shoulder→wrist, degrees below horizontal
    (towards −Y). thigh / shin: world directions (unit-ish) of hip→knee and knee→ankle.
    """
    fig.reset()
    ta = math.radians(trunk_deg)
    tdir = Vector((0, -math.cos(ta), -math.sin(ta)))
    fig.turn(90 + trunk_deg)  # body up-axis along the trunk, head towards −Y
    up = fig.body((0, 0, 1))
    fig.aim_chain(SPINE, up)
    fig.aim_chain(NECK + ['head'], up)
    aa = math.radians(arm_deg)
    adir = Vector((0, -math.cos(aa), -math.sin(aa)))
    for s, sx in SIDES:
        for b in (f'clavicle.{s}', f'shoulder01.{s}'):
            rest = (fig.p(b, True) - fig.p(b)).normalized()
            fig.aim(b, (rest + up * 0.3).normalized())
        d = (adir + Vector((sx * 0.03, 0, 0))).normalized()
        fig.aim_chain(side_bones(fig, ARM, s), d)
        fig.aim(f'wrist.{s}', Vector((0, -1, -0.05)))
        th = (Vector(thigh) + Vector((sx * 0.03, 0, 0))).normalized()
        fig.aim_chain(side_bones(fig, LEG[:2], s), th)
        fig.aim_chain(side_bones(fig, LEG[2:], s), Vector(shin).normalized())
        if toes == 'flat':  # sole towards the floor, heel a little up
            fig.aim(f'foot.{s}', Vector((0, -1, -0.35)))
            for t in side_bones(fig, TOES, s):
                fig.aim(t, Vector((0, -1, 0)))
        elif toes == 'tucked':  # on the balls, toes bent forward under
            fig.aim(f'foot.{s}', Vector((0, 0.1, -1)))
            for t in side_bones(fig, TOES, s):
                fig.aim(t, Vector((0, -1, -0.1)))
        else:  # toes untucked: tops of the feet on the floor
            fig.aim(f'foot.{s}', Vector((0, 1, -0.2)))
            for t in side_bones(fig, TOES, s):
                fig.aim(t, Vector((0, 1, -0.1)))
    if head == 'loose':
        hd = Vector((0, -0.25, -1)).normalized()  # hangs down between the arms
        fig.aim_chain(NECK + ['head'], hd)
    fig.ground()
    fig.rig.location.y -= fig.p('wrist.L').y  # hands stay where they are across the dog poses
    fig.update()


def _dog_search(fig, build, gap, rng):
    """Value in rng minimising |gap| after build(value)."""
    best = None
    for v in rng:
        build(v)
        g = abs(gap())
        if best is None or g < best[0]:
            best = (g, v)
    build(best[1])
    return best[1]


def _hand_low(fig):
    return _low_near(fig, fig.p('wrist.L'), 0.1)


def _knee_low(fig):
    return _low_near(fig, fig.p('lowerleg01.L'), 0.16)


def _dog_checks_common(fig):
    sh = fig.p('upperarm01.L')
    out = {}
    el = angle(sh, fig.p('lowerarm01.L'), fig.p('wrist.L'))
    out['arm straight (elbow °)'] = (round(el, 1), el > 165)
    under = abs(fig.p('wrist.L').x - sh.x)
    out['hands under shoulders, width (cm off)'] = (round(under * 100, 1), under < 0.05)
    return out


def dog_all_fours(fig):
    """Hands under shoulders, knees under hips, back flat like a table."""
    # hands/knees on the floor: lean the table (trunk angle, degrees below horizontal) until both touch
    def b(t):
        _dog(fig, t, 90, (0, 0.0, -1), (0, 1, 0.0), toes='untucked', head='level')
    best = _dog_search(fig, b, lambda: _hand_low(fig) - _knee_low(fig), [x / 2 for x in range(-50, 20)])
    sh, hip = fig.p('upperarm01.L'), fig.p('upperleg01.L')
    back = _elev(sh - hip)  # shoulders vs hips: a flat table
    out = _dog_checks_common(fig)
    out['hand vs knee contact gap (cm)'] = (round((_hand_low(fig) - _knee_low(fig)) * 100, 1),
                                           abs(_hand_low(fig) - _knee_low(fig)) < 0.015)
    out['back angle to floor (°)'] = (round(back, 1), abs(back) < 15)
    return out



_CACHE = {}


def _toe_low(fig):
    return min(_low_near(fig, fig.p(f'toe3-3.{s}', True), 0.05) for s, _ in SIDES)


def dog_tucked(fig):
    """Hands and knees, toes tucked, knees hovering a few cm off the floor."""
    best = _CACHE.get('tucked')
    for t in ([] if best else range(-6, 31, 3)):
        for f in (0.0, 0.15, 0.3):
            for d in [x / 20 for x in range(0, 12)]:
                _dog(fig, t, 90, (0, -f, -1), (0, 1, -d), toes='tucked', head='level')
                hover = _knee_low(fig) - _hand_low(fig)
                err = 3 * abs(_hand_low(fig) - _toe_low(fig)) + abs(hover - 0.045)
                if best is None or err < best[0]:
                    best = (err, t, d, f)
    _CACHE['tucked'] = best
    _dog(fig, best[1], 90, (0, -best[3], -1), (0, 1, -best[2]), toes='tucked', head='level')
    out = _dog_checks_common(fig)
    hover = _knee_low(fig) - _hand_low(fig)
    out['knees off the floor (cm)'] = (round(hover * 100, 1), 2.0 <= hover * 100 <= 14.0)
    gap = _hand_low(fig) - _toe_low(fig)
    out['hands vs toes contact gap (cm)'] = (round(gap * 100, 1), abs(gap) < 0.015)
    toe = fig.p('toe3-1.L')
    out['toes tucked: toes point forward (y)'] = (round(fig.p('toe3-3.L', True).y - fig.p('toe3-1.L').y, 2),
                                                  fig.p('toe3-3.L', True).y < fig.p('toe3-1.L').y)
    return out


def dog(fig):
    """Downward dog: inverted V, straight arms in line with the back, hips highest, head hanging."""
    tau = 45
    best = _CACHE.get('dog')
    for lam in ([] if best else range(35, 86)):
        a = math.radians(lam)
        d = (0, math.cos(a), -math.sin(a))
        _dog(fig, tau, tau, d, d, toes='flat')
        gap = abs(_hand_low(fig) - _toe_low(fig))
        if best is None or gap < best[0]:
            best = (gap, lam)
    _CACHE['dog'] = best
    a = math.radians(best[1])
    d = (0, math.cos(a), -math.sin(a))
    _dog(fig, tau, tau, d, d, toes='flat')
    out = _dog_checks_common(fig)
    gap = _hand_low(fig) - _toe_low(fig)
    out['hands vs toes contact gap (cm)'] = (round(gap * 100, 1), abs(gap) < 0.015)
    knee = angle(fig.p('upperleg01.L'), fig.p('lowerleg01.L'), fig.p('foot.L'))
    out['legs straight (knee °)'] = (round(knee, 1), knee > 165)
    sh, hip = fig.p('upperarm01.L'), fig.p('upperleg01.L')
    out['hips above shoulders (cm)'] = (round((hip.z - sh.z) * 100, 1), hip.z - sh.z > 0.2)
    pts = fig.points()
    top = max(p.z for p in pts)
    out['hips are the highest point (cm below)'] = (round((top - max(p.z for p in pts if abs(p.y - hip.y) < 0.12)) * 100, 1),
                                                    max(p.z for p in pts if abs(p.y - hip.y) < 0.12) > top - 0.03)
    bend = angle(fig.p('upperleg01.L'), sh, fig.p('wrist.L'))
    out['back-to-arm line (°)'] = (round(bend, 1), bend > 165)
    ank = fig.p('foot.L').z
    out['heel height (ankle, cm)'] = (round(ank * 100, 1), ank < 0.16)
    hd = fig.p('head', True)
    out['head below shoulders (cm)'] = (round((sh.z - hd.z) * 100, 1), sh.z - hd.z > 0.05)
    neck_a = math.degrees((fig.p('head', True) - fig.p('neck01')).angle(fig.p('spine01', True) - fig.p('spine05')))
    fw = abs(fig.p('foot.L').x - fig.p('foot.R').x)
    hw = abs(fig.p('wrist.L').x - fig.p('wrist.R').x)
    out['feet gap / hands gap'] = (round(fw / hw, 2), 0.4 < fw / hw < 1.0)
    out['head hangs off the back line (°)'] = (round(neck_a, 1), neck_a > 15)
    return out


# --- scapular pull (door bar) ---------------------------------------------------------

RELAXED, PULLED = 0.35, 0.15  # how far the shoulder blades ride up (0.15 = the dead hang's active shoulders)


def _scap_hang(fig, pulled, bar_z=None):
    return _hang(fig, False, roll=ROLL[0], bar_z=bar_z, shrug=PULLED if pulled else RELAXED)


def _scap_setup(fig):
    """Starts from the relaxed hang: the bar sits 20 cm above straight-armed feet, as in the dead hang lesson."""
    _best_roll(fig)
    _scap_hang(fig, False)
    return _BAR['z']


def _grip_gap(fig, bz):
    g = sum(((fig.p(f'metacarpal3.{s}') + fig.p(f'metacarpal3.{s}', True)) / 2 for s, _ in SIDES), Vector()) / 2
    return abs(g.z + 0.03 - bz)


def scap_start(fig):
    """Relaxed dead hang: arms straight, shoulders loose up by the ears."""
    bz = _scap_setup(fig)
    _scap_hang(fig, False, bar_z=bz)
    out = _hang_checks(fig)
    out.pop('hips under shoulders (cm)', None)
    return out


def scap_pull(fig):
    """Shoulder blades pulled down and back, arms still straight: the body rises a few cm."""
    bz = _scap_setup(fig)
    _scap_hang(fig, False, bar_z=bz)
    hip0 = fig.p('spine05').z
    sh0 = fig.p('upperarm01.L').z - fig.p('neck01').z
    _scap_hang(fig, True, bar_z=bz)
    out = _hang_checks(fig)
    out.pop('hips under shoulders (cm)', None)
    rise = fig.p('spine05').z - hip0
    out['body rise (cm)'] = (round(rise * 100, 1), 2.0 <= rise * 100 <= 7.0)
    sh1 = fig.p('upperarm01.L').z - fig.p('neck01').z
    out['shoulders down vs relaxed (cm)'] = (round((sh0 - sh1) * 100, 1), sh0 - sh1 > 0.02)
    out['hands on the bar (cm off)'] = (round(_grip_gap(fig, bz) * 100, 1), _grip_gap(fig, bz) < 0.02)
    return out


SCAP = {}


# --- boxer skip (front view) ---------------------------------------------------------

def _boxer(fig, lifted, phase, soft=False):
    _best_rope_roll(fig)
    _rope_pose(fig, phase, roll=ROLL[0], lift=lifted, soft=soft)
    stand_s = 'R' if lifted == 'L' else 'L'
    toe_up = min(p.z for p in fig.points() if (p - fig.p(f'toe3-3.{lifted}', True)).length < 0.06)
    out = _rope_checks(fig, 0)
    out['lifted foot off the floor (cm)'] = (round(toe_up * 100, 1), 3.0 <= toe_up * 100 <= 11.0)
    pelvis = (fig.p('upperleg01.L').x + fig.p('upperleg01.R').x) / 2
    over = abs(pelvis - fig.p(f'foot.{stand_s}').x)
    out['hips over the standing foot (cm off)'] = (round(over * 100, 1), over < 0.04)
    low = min(p.z for p in fig.points())
    out['standing foot on the floor (cm)'] = (round(low * 100, 3), abs(low) < 0.005)
    head = (fig.p('head', True) - fig.p('head')).normalized()
    tilt = math.degrees(head.angle(Vector((0, 0, 1))))
    out['head tilt from vertical (°)'] = (round(tilt, 1), tilt < 12)
    return out


def boxer_l(fig):
    """Weight on the right foot, left foot just off the floor; rope behind."""
    return _boxer(fig, 'L', 'rest')


def boxer_r(fig):
    """Weight on the left foot, right foot just off the floor; rope behind."""
    return _boxer(fig, 'R', 'rest')


def boxer_l_rope(fig):
    return _boxer(fig, 'L', 'under')


def boxer_r_rope(fig):
    return _boxer(fig, 'R', 'under')


# --- rope high knees (burn) and speed sprint (tabata) -----------------------------------

def rope_knees(fig):
    """Rope high knees: far (right) knee to hip height, handles at the hips, chest up."""
    _best_rope_roll(fig)
    _rope_pose(fig, 'under', roll=ROLL[0], knee='R')
    out = _rope_checks(fig, 0)
    hip, knee = fig.p('upperleg01.R'), fig.p('lowerleg01.R')
    dz = knee.z - hip.z
    out['knee vs hip height (cm)'] = (round(dz * 100, 1), abs(dz) < 0.08)
    st = angle(fig.p('upperleg01.L'), fig.p('lowerleg01.L'), fig.p('foot.L'))
    out['standing leg straight (knee deg)'] = (round(st, 1), st > 165)
    heel, toe = fig.p('foot.L').z, min(fig.p(f'toe3-3.{s}', True).z for s, _ in SIDES)
    out['standing heel above toes (cm)'] = (round((heel - toe) * 100, 1), 3 < (heel - toe) * 100 < 14)
    out['lifted foot clear of floor (cm)'] = (round((fig.p('foot.R').z - toe) * 100, 1), fig.p('foot.R').z - toe > 0.15)
    trunk = math.degrees((fig.p('neck01') - fig.p('spine05')).angle(Vector((0, 0, 1))))
    out['chest up: trunk lean (deg)'] = (round(trunk, 1), trunk < 8)
    lean = (fig.p('neck01') - (fig.p('upperleg01.L') + fig.p('upperleg01.R')) / 2)
    tilt = math.degrees(math.atan2(abs(lean.y), lean.z))
    out['shoulders over hips (deg)'] = (round(tilt, 1), tilt < 8)
    head = (fig.p('head', True) - fig.p('head')).normalized()
    ht = math.degrees(head.angle(Vector((0, 0, 1))))
    out['head tilt from vertical (deg)'] = (round(ht, 1), ht < 12)
    return out


def _sprint(fig, lifted, phase):
    out = _boxer(fig, lifted, phase, soft=True)
    sh = (fig.p('upperarm01.L').z + fig.p('upperarm01.R').z) / 2
    neck = fig.p('neck01').z
    drop = (neck - sh) * 100
    out['shoulders down from the neck (cm)'] = (round(drop, 1), 3 < drop < 14)
    trunk = math.degrees((fig.p('neck01') - fig.p('spine05')).angle(Vector((0, 0, 1))))
    out['trunk upright, core braced (deg)'] = (round(trunk, 1), trunk < 8)
    kn = angle(fig.p(f'upperleg01.{lifted}'), fig.p(f'lowerleg01.{lifted}'), fig.p(f'foot.{lifted}'))
    st = 'R' if lifted == 'L' else 'L'
    ks = angle(fig.p(f'upperleg01.{st}'), fig.p(f'lowerleg01.{st}'), fig.p(f'foot.{st}'))
    out['landing leg soft: knee (deg)'] = (round(ks, 1), 150 < ks < 178)
    return out


def sprint_fast(fig):
    """Boxer skip at speed: the rope passes overhead, hands stay at the hips."""
    return _sprint(fig, 'L', 'overhead')


def sprint_under(fig):
    """Boxer skip: the rope passes under the standing foot."""
    return _sprint(fig, 'R', 'under')


# --- squat and sprawl -----------------------------------------------------------------

def _squat(fig, lean, thigh, shin, arm, toes_out=0, stance=0.10, hands=False, head_level=True, flat_hand=False):
    """Standing/squatting figure built in world space.

    lean: trunk lean forward (°); thigh/shin: (y, z) world directions hip→knee, knee→ankle
    (−y is forward); arm: world direction of the arms; toes_out: foot turn (°).
    """
    fig.reset()
    feet = {s: fig.world_rot(f'foot.{s}') for s, _ in SIDES}
    head = fig.world_rot('head')
    fig.turn(lean)
    up = fig.body((0, 0, 1))
    fig.aim_chain(SPINE, up)
    la = math.radians(lean)
    fig.aim_chain(NECK + ['head'], Vector((0, -math.sin(la) * (0.5 if head_level else 1.0), math.cos(la))))
    if head_level:
        fig.keep_world_rotation('head', head)
    for s, sx in SIDES:
        for b in (f'clavicle.{s}', f'shoulder01.{s}'):
            rest = (fig.p(b, True) - fig.p(b)).normalized()
            fig.aim(b, (rest + up * 0.3).normalized())
        fig.aim_chain(side_bones(fig, ARM, s), Vector((sx * 0.03, arm[0], arm[1])))
        fig.aim(f'wrist.{s}', Vector((0, -1, -0.05)) if flat_hand else Vector((0, arm[0], arm[1])))
        fig.aim_chain(side_bones(fig, LEG[:2], s), Vector((sx * stance, thigh[0], thigh[1])))
        fig.aim_chain(side_bones(fig, LEG[2:], s), Vector((sx * stance * 0.6, shin[0], shin[1])))
        rot = feet[s]
        if toes_out:
            from mathutils import Matrix
            rot = Matrix.Rotation(math.radians(toes_out * sx), 3, 'Z') @ rot
        fig.keep_world_rotation(f'foot.{s}', rot)
    fig.ground()
    fig.rig.location.y -= fig.p('foot.L').y  # feet stay where they are across the squat poses
    fig.update()


def _foot_contacts(fig):
    """Lowest heel and toe heights (m) of the left foot: both ~0 when the foot is flat."""
    ank = fig.p('foot.L')
    toe = fig.p('toe3-3.L', True)
    heel = min((q.z for q in fig.points() if abs(q.x - ank.x) < 0.05 and 0 < q.y - ank.y < 0.1), default=9)
    return heel, _low_near(fig, toe, 0.05)


def _squat_checks(fig):
    out = {}
    heel, toes = _foot_contacts(fig)
    out['heel on the floor (cm)'] = (round(heel * 100, 1), heel < 0.015)
    out['toes on the floor (cm)'] = (round(toes * 100, 1), toes < 0.015)
    return out


def squat_stance(fig):
    """Feet shoulder-width, toes slightly out, standing tall, arms down."""
    _squat(fig, 0, (0, -1), (0, -1), (-0.06, -1), toes_out=20)
    ank = abs(fig.p('foot.L').x - fig.p('foot.R').x)
    sh = abs(fig.p('upperarm01.L').x - fig.p('upperarm01.R').x)
    v = fig.p('toe3-3.L', True) - fig.p('foot.L')
    out_deg = math.degrees(math.atan2(v.x, -v.y))
    return {
        'feet width / shoulder width': (round(ank / sh, 2), 0.8 < ank / sh < 1.15),
        'toes turned out (°)': (round(out_deg, 1), 8 < out_deg < 30),
        'legs straight (knee °)': (round(angle(fig.p('upperleg01.L'), fig.p('lowerleg01.L'), fig.p('foot.L')), 1),
                                   angle(fig.p('upperleg01.L'), fig.p('lowerleg01.L'), fig.p('foot.L')) > 170),
    }


def squat_top(fig):
    """Standing, arms forward for balance (the squat's start and end)."""
    _squat(fig, 0, (0, -1), (0, -1), (-1, 0.0), toes_out=10)
    return {}


def squat_bottom(fig):
    """Hips back and down, thighs about parallel, chest up, knees over the toes, heels down."""
    best = _CACHE.get('squat')
    if not best:
        for lean in (30, 38, 46):
            for tz in (0.0, 0.1, 0.2):
                for sy in [x / 10 for x in range(4, 13)]:
                    _squat(fig, lean, (-1, tz), (sy, -1), (-1, 0.0), toes_out=10)
                    ank, knee, hip = fig.p('foot.L'), fig.p('lowerleg01.L'), fig.p('upperleg01.L')
                    toe = fig.p('toe3-3.L', True)
                    pts = fig.points()
                    com = sum(q.y for q in pts) / len(pts)
                    heel, toes = _foot_contacts(fig)
                    err = (2 * abs(com - (ank.y + toe.y) / 2) + abs(knee.y - toe.y - 0.04) + abs(hip.z - knee.z - 0.03)
                           + 3 * (abs(heel) + abs(toes)))
                    if best is None or err < best[0]:
                        best = (err, lean, tz, sy)
        _CACHE['squat'] = best
    _, lean, tz, sy = best
    _squat(fig, lean, (-1, tz), (sy, -1), (-1, 0.0), toes_out=10)
    hip, knee, ank = fig.p('upperleg01.L'), fig.p('lowerleg01.L'), fig.p('foot.L')
    thigh_dz = (hip - knee).z  # hip height above knee: ~0 = parallel
    tr = (fig.p('neck01') - fig.p('spine05')).normalized()
    lean_d = math.degrees(tr.angle(Vector((0, 0, 1))))
    back = angle(fig.p('neck01'), fig.p('spine03'), fig.p('spine05'))
    toe = fig.p('toe3-3.L', True)
    out = _squat_checks(fig)
    out['hips vs knees height (cm)'] = (round(thigh_dz * 100, 1), -0.03 < thigh_dz < 0.08)
    out['hips back of the ankles (cm)'] = (round((hip.y - ank.y) * 100, 1), hip.y - ank.y > 0.05)
    out['trunk lean from vertical (°)'] = (round(lean_d, 1), 20 < lean_d < 55)
    out['back straight (spine °)'] = (round(back, 1), back > 160)
    out['knee over toes: knee behind toe tip (cm)'] = (round((knee.y - toe.y) * 100, 1), 0 < (knee.y - toe.y) * 100 < 18)
    hd = (fig.p('head', True) - fig.p('head')).normalized()
    out['head tilt from vertical (°)'] = (round(math.degrees(hd.angle(Vector((0, 0, 1)))), 1),
                                          math.degrees(hd.angle(Vector((0, 0, 1)))) < 25)
    sh = fig.p('upperarm01.L').y - (ank.y + toe.y) / 2
    out['shoulders vs midfoot (cm, + = behind)'] = (round(sh * 100, 1), abs(sh) < 0.25)
    return out


def squat_hands(fig):
    """Sprawl start: deep squat, hands flat on the floor in front of the feet."""
    best = _CACHE.get('squat-hands')
    if not best:
        for lean in range(40, 91, 5):
            for tz in (0.25, 0.5):
                for sy in [x / 10 for x in range(6, 17, 2)]:
                    for ay in (-0.15,):
                        _squat(fig, lean, (-1, tz), (sy, -1), (ay, -1), toes_out=0, head_level=False, flat_hand=True)
                        hand = _low_near(fig, fig.p('wrist.L'), 0.1)
                        heel, toes = _foot_contacts(fig)
                        hip = fig.p('upperleg01.L')
                        err = 3 * abs(hand - toes) + 3 * abs(heel - toes) + 0.2 * max(0, hip.z - 0.45)
                        if best is None or err < best[0]:
                            best = (err, lean, tz, sy, ay)
        _CACHE['squat-hands'] = best
    _, lean, tz, sy, ay = best
    _squat(fig, lean, (-1, tz), (sy, -1), (ay, -1), toes_out=0, head_level=False, flat_hand=True)
    fig.rig.location.y -= fig.p('wrist.L').y
    fig.update()
    hand = _low_near(fig, fig.p('wrist.L'), 0.1)
    toe = _low_near(fig, fig.p('toe3-3.L', True), 0.05)
    sh = fig.p('upperarm01.L')
    el = angle(sh, fig.p('lowerarm01.L'), fig.p('wrist.L'))
    ank = fig.p('foot.L')
    out = {
        'hands vs feet contact gap (cm)': (round((hand - toe) * 100, 1), abs(hand - toe) < 0.015),
        'arms straight (elbow °)': (round(el, 1), el > 160),
        'hips low (cm)': (round(fig.p('upperleg01.L').z * 100, 1), fig.p('upperleg01.L').z < 0.5),
        'hands ahead of the ankles (cm)': (round((ank.y - fig.p('wrist.L').y) * 100, 1), ank.y - fig.p('wrist.L').y > 0.0),
        'ankle height, heels may lift (cm)': (round(ank.z * 100, 1), ank.z < 0.12),
    }
    return out


def sprawl_stand(fig):
    """Sprawl end: standing upright, arms down, feet where the squat pose has them."""
    squat_hands(fig)
    fy = fig.p('foot.L').y
    _squat(fig, 0, (0, -1), (0, -1), (-0.06, -1), toes_out=0)
    fig.rig.location.y += fy - fig.p('foot.L').y
    fig.update()
    head = (fig.p('head', True) - fig.p('head')).normalized()
    tilt = math.degrees(head.angle(Vector((0, 0, 1))))
    knee = angle(fig.p('upperleg01.L'), fig.p('lowerleg01.L'), fig.p('foot.L'))
    tr = (fig.p('neck01') - fig.p('spine05')).normalized()
    lean = math.degrees(tr.angle(Vector((0, 0, 1))))
    return {'head tilt from vertical (°)': (round(tilt, 1), tilt < 12),
            'legs straight (knee °)': (round(knee, 1), knee > 170),
            'trunk upright (°)': (round(lean, 1), lean < 8),
            'feet on the floor (cm)': (round(min(q.z for q in fig.points()) * 100, 2), abs(min(q.z for q in fig.points())) < 0.005)}


def _plank_at_hands(fig):
    out = high_plank(fig)
    fig.rig.location.y -= fig.p('wrist.L').y
    fig.update()
    out['hands stay at y=0 (cm)'] = (round(fig.p('wrist.L').y * 100, 1), abs(fig.p('wrist.L').y) < 0.01)
    return out


def plank_from(fig):
    """The high plank, hands where the next pose keeps them."""
    return _plank_at_hands(fig)


# --- prone Y / T / W ---------------------------------------------------------------

_CACHE_FILE = None


def _cached(key, fn):
    """Searched values kept between runs in art/out/pose-cache.json (delete it to re-search)."""
    import json
    import pathlib
    path = pathlib.Path(__file__).resolve().parent / 'out' / 'pose-cache.json'
    try:
        data = json.loads(path.read_text())
    except (OSError, ValueError):
        data = {}
    if key not in data:
        data[key] = fn()
        path.parent.mkdir(exist_ok=True)
        path.write_text(json.dumps(data))
    return data[key]


def _horiz(sx, h, y, z):
    return Vector((sx * h, y, z)).normalized()


def _ytw_arms(fig, kind, k, lift_deg, roll):
    """Aim both arms for Y / T / W; `k` slopes them down to the floor, `lift_deg` raises them."""
    lift = math.tan(math.radians(lift_deg))
    for s, sx in SIDES:
        arm = side_bones(fig, ARM, s)
        if kind == 'y':
            d = _horiz(sx, 0.57, -0.82, -k + lift)
        elif kind == 't':
            d = _horiz(sx, 1.0, 0.0, -k + lift)
        else:
            d = _horiz(sx, 0.3, 0.95, -k + lift)
        rest = (fig.p(f'clavicle.{s}', True) - fig.p(f'clavicle.{s}')).normalized()
        if kind == 'y':  # shoulder blades follow arms raised overhead
            for b in (f'clavicle.{s}', f'shoulder01.{s}'):
                r = (fig.p(b, True) - fig.p(b)).normalized()
                fig.aim(b, (r + d * 0.3).normalized())
        if kind == 'w':
            fig.aim_chain(arm[:2], d)
            fig.roll(f'upperarm02.{s}', roll * (1 if s == 'L' else -1) / 3)  # twist before the elbow bends
            f = _horiz(sx, 0.6, -0.8, lift * 1.3)
            fig.aim_chain(arm[2:], f)
            fig.aim(f'wrist.{s}', f)
            for b in ('lowerarm01', 'lowerarm02'):
                fig.roll(f'{b}.{s}', roll * (1 if s == 'L' else -1) / 3)
            continue
        else:
            fig.aim_chain(arm, d)
            fig.aim(f'wrist.{s}', d)
        for b in ('upperarm02', 'lowerarm01', 'lowerarm02'):
            fig.roll(f'{b}.{s}', roll * (1 if s == 'L' else -1) / 3)


def _tuck(fig, a):
    """Chin tucked: the neck flexes down so the forehead hangs just above the floor."""
    fig.aim_chain(NECK + ['head'], Vector((0, -math.cos(math.radians(a)), -math.sin(math.radians(a)))))


def _tucked_prone(fig):
    """Body flat on the floor (grounded without the arms), chin tucked."""
    _prone(fig, 0, 0.0, k=0.1)

    def err(a):
        _tuck(fig, a)
        return abs(_head_gap(fig) - 1.5)

    _tuck(fig, _cached('tuck', lambda: min(range(0, 41, 2), key=err)))


def _ytw_body(fig, kind, k, lift_deg, roll):
    _tucked_prone(fig)
    _ytw_arms(fig, kind, k, lift_deg, roll)


def _ytw_params(fig, kind):
    """(slope k that puts the hands on the floor, roll that turns the thumbs up)."""
    _PALM_SIGN[0] = _palm_sign(fig)
    toward = {'y': Vector((-1, 0, 0)), 't': Vector((0, -1, 0)), 'w': Vector((-1, 0, 0))}[kind]

    def find_k():
        def gap(k):
            _ytw_body(fig, kind, k / 100, 0, 0.0)
            pts = [fig.p('lowerarm01.L')] if kind == 'w' else [fig.p('wrist.L')]
            return sum(abs(p.z - 0.04) for p in pts)
        return min(range(0, 120, 3), key=gap) / 100

    def find_roll():
        k = _cached(f'k-{kind}', find_k)

        def err(r):
            _ytw_body(fig, kind, k, 0, r)
            return -(_palm(fig, 'L') * _PALM_SIGN[0]).dot(toward)
        return min(range(-180, 181, 15), key=err)

    k = _cached(f'k-{kind}', find_k)
    return k, _cached(f'roll-{kind}', find_roll)


def _head_gap(fig):
    """Lowest point of the head (cm above the floor): the forehead rests just off it."""
    hy = fig.p('head').y
    return min(q.z for q in fig.points() if q.y < hy - 0.02 and abs(q.x) < 0.12) * 100


def _ytw(fig, kind, lift_deg):
    k, roll = _ytw_params(fig, kind)
    _ytw_body(fig, kind, k, lift_deg, roll)
    out = {}
    wl = fig.p('wrist.L')
    ang = lambda a, b, c: angle(fig.p(a, 'tail' in a), fig.p(b), fig.p(c))
    tops = {s: fig.p(f'upperarm01.{s}') for s, _ in SIDES}
    if kind != 'w':
        el = angle(fig.p('upperarm01.L'), fig.p('lowerarm01.L'), fig.p('wrist.L'))
        out['arm straight: elbow angle (°)'] = (round(el, 0), el > 168)
        v = wl - tops['L']
        spread = math.degrees(math.atan2(abs(v.x), abs(v.y)))
        if kind == 'y':
            out['Y: arms angle from the head line (°)'] = (round(spread, 0), 25 <= spread <= 45 and v.y < 0)
        else:
            out['T: arms square to the body (°)'] = (round(spread, 0), spread > 80)
    else:
        el = angle(fig.p('upperarm01.L'), fig.p('lowerarm01.L'), fig.p('wrist.L'))
        out['W: elbows bent (°)'] = (round(el, 0), 50 <= el <= 100)
        elb = fig.p('lowerarm01.L')
        out['W: elbows by the ribs, x from spine (cm)'] = (round(elb.x * 100, 0), 18 <= elb.x * 100 <= 30)
        out['W: hands ahead of the elbows (cm)'] = (round((elb.y - wl.y) * 100, 0), 12 < (elb.y - wl.y) * 100 < 30)
    up = None
    if kind != 'w':
        up = _thumbs_up(fig)
        palm = _palm(fig, 'L') * _PALM_SIGN[0]
        out['thumb points at the ceiling (z)'] = (round(up, 2), up > 0.8)
    hand = min(fig.p(f'wrist.{s}').z for s, _ in SIDES) * 100
    hand_hi = max(fig.p(f'wrist.{s}').z for s, _ in SIDES) * 100
    if lift_deg:
        pts = fig.points()
        out['hands lifted off the floor (cm)'] = (round(hand, 1), 5 <= hand <= 14)
        out['both arms equally (cm diff)'] = (round(hand_hi - hand, 1), hand_hi - hand < 1)
    else:
        out['hands rest on the floor (cm)'] = (round(hand, 1), hand < 6)
    ch = max(q.z for q in fig.points() if fig.p('spine03').y - 0.1 < q.y < fig.p('spine03').y + 0.1 and abs(q.x) < 0.12)
    out['chest stays down: back top (cm)'] = (round(ch * 100, 1), True)
    gap = _head_gap(fig)
    out['forehead just off the floor (cm)'] = (round(gap, 1), -0.5 <= gap <= 4)
    he = _elev(fig.p('head', True) - fig.p('head'))
    out['head angled down at the floor (°)'] = (round(he, 1), -25 <= he <= -5)
    return out


def prone_rest(fig):
    """Face down, forehead just off the floor, chin tucked, arms by the sides."""
    _tucked_prone(fig)
    gap = _head_gap(fig)
    he = _elev(fig.p('head', True) - fig.p('head'))
    pts = fig.points()
    return {'forehead just off the floor (cm)': (round(gap, 1), -0.5 <= gap <= 4),
            'head angled down at the floor (°)': (round(he, 1), -25 <= he <= -5),
            'lowest point (cm)': (round(min(p.z for p in pts) * 100, 1), min(p.z for p in pts) > -0.01)}


POSES_YTW = {'prone-rest': prone_rest}
for _kind in 'ytw':
    POSES_YTW[f'prone-{_kind}-flat'] = (lambda f, _k=_kind: _ytw(f, _k, 0))
    POSES_YTW[f'prone-{_kind}-lift'] = (lambda f, _k=_kind: _ytw(f, _k, 8))


# --- mountain climbers (side view, on the high plank) ---------------------------------

def _rot_x(v, deg):
    from mathutils import Matrix
    return Matrix.Rotation(math.radians(deg), 3, 'X') @ v


def _mc(fig, lifted, f, k, leg):
    """The plank leg of `lifted` (world direction `leg`) flexed: thigh `f`° from the plank line, knee bent `k`°."""
    s, sx = (('L', 1) if lifted == 'L' else ('R', -1))
    thigh = _rot_x(leg, -f)  # +Y (behind) → −Z (down) → −Y (towards the head)
    shin = _rot_x(thigh, k)
    fig.aim_chain(side_bones(fig, LEG[:2], s), thigh)
    fig.aim_chain(side_bones(fig, LEG[2:], s), shin)
    fd = (shin + Vector((0, 0, -0.5))).normalized()  # foot relaxed, pointing on from the shin
    fig.aim(f'foot.{s}', fd)
    for t in side_bones(fig, TOES, s):
        fig.aim(t, fd)


def _mc_pose(fig, lifted):
    key = f'mc4-{lifted}'
    base = plank_from(fig)
    hip0 = fig.p('upperleg01.L').z
    s = lifted
    floor = _low_near(fig, fig.p(f"toe3-3.{'R' if s == 'L' else 'L'}", True), 0.05)
    leg0 = (fig.p(f'lowerleg01.{s}') - fig.p(f'upperleg01.{s}')).normalized()

    def err(fk):
        f, k = fk
        _mc(fig, lifted, f, k, leg0)
        knee, ank = fig.p(f'lowerleg01.{s}'), fig.p(f'foot.{s}')
        hip = fig.p(f'upperleg01.{s}')
        toe = _low_near(fig, fig.p(f'toe3-3.{s}', True), 0.12)
        return abs(hip.y - knee.y - 0.33) * 2 + abs(toe - 0.11) * 3

    f, k = _cached(key, lambda: min(((f, k) for f in range(100, 151, 5) for k in range(100, 171, 5)), key=err))
    _mc(fig, lifted, f, k, leg0)
    stay = 'R' if lifted == 'L' else 'L'
    knee, ank = fig.p(f'lowerleg01.{s}'), fig.p(f'foot.{s}')
    hip = fig.p(f'upperleg01.{s}')
    out = dict(base)
    out['hips stay low and level (cm change)'] = (round((fig.p('upperleg01.L').z - hip0) * 100, 1),
                                                  abs(fig.p('upperleg01.L').z - hip0) < 0.02)
    ang = angle(hip, knee, ank)
    out['lifted knee bent (°)'] = (round(ang, 0), 25 <= ang <= 80)
    toward = hip.y - knee.y
    out['knee driven towards the chest (cm ahead of hip)'] = (round(toward * 100, 1), 12 <= toward * 100 <= 45)
    leg = angle(fig.p(f'upperleg01.{stay}'), fig.p(f'lowerleg01.{stay}'), fig.p(f'foot.{stay}'))
    out['other leg straight (knee °)'] = (round(leg, 1), leg > 165)
    toe = _low_near(fig, fig.p(f'toe3-3.{stay}', True), 0.12)
    out['standing foot unchanged (cm)'] = (round((toe - floor) * 100, 1), abs(toe - floor) < 0.01)
    low = _low_near(fig, fig.p(f'toe3-3.{s}', True), 0.12)
    out['lifted foot above the standing feet (cm)'] = (round((low - floor) * 100, 1), 0.02 < low - floor < 0.14)
    wr = _low_near(fig, fig.p('wrist.L'), 0.12)
    out['hands stay on the floor (cm)'] = (round(wr * 100, 1), wr < 0.025)
    return out


def mc_knee_l(fig):
    """Left knee to the chest."""
    return _mc_pose(fig, 'L')


def mc_knee_r(fig):
    """Right knee to the chest (the far leg from the side view)."""
    return _mc_pose(fig, 'R')


# --- hollow body (lying on the back, head towards -Y) ----------------------------------

def _supine(fig, spine_lift, thigh, shin, foot, arm, rock=0.0, hips=0.0):
    """On the back; world directions given as (y, z) with +y towards the feet.

    spine_lift: degrees the (spine03, spine02, spine01, neck+head) rise off the floor;
    rock: whole-body rotation (° about X, + = feet up, head down).
    """
    fig.reset()
    fig.turn(-90 + rock, 0, 180)
    R = lambda v: _rot_x(Vector(v), rock)
    H = (0, -1, 0)

    def tilt(deg):
        a = math.radians(deg)
        return R((0, -math.cos(a), math.sin(a)))

    sl = spine_lift
    fig.aim_chain(SPINE[:2], tilt(hips))
    fig.aim('spine03', tilt(sl[0]))
    fig.aim('spine02', tilt(sl[1]))
    fig.aim('spine01', tilt(sl[2]))
    fig.aim_chain(NECK + ['head'], tilt(sl[3]))
    up = R((0, 0, 1))
    for s, sx in SIDES:
        sw = -sx  # the figure's left is -X once lying with its head at -Y
        for b in (f'clavicle.{s}', f'shoulder01.{s}'):
            rest = (fig.p(b, True) - fig.p(b)).normalized()
            fig.aim(b, (rest + up * 0.15).normalized())
        fig.aim_chain(side_bones(fig, LEG[:2], s), R((sw * 0.06, thigh[0], thigh[1])))
        fig.aim_chain(side_bones(fig, LEG[2:], s), R((sw * 0.04, shin[0], shin[1])))
        fig.aim(f'foot.{s}', R((0, foot[0], foot[1])))
        for t in side_bones(fig, TOES, s):
            fig.aim(t, R((0, foot[0], foot[1])))
        d = R((sw * arm[0], arm[1], arm[2]))
        fig.aim_chain(side_bones(fig, ARM, s), d)
        fig.aim(f'wrist.{s}', d)
    fig.ground()


def _slice_low(fig, y, half=0.04):
    return min((q.z for q in fig.points() if abs(q.y - y) < half and abs(q.x) < 0.12), default=float('nan'))


def _hollow_checks(fig, flat_back=True):
    out = {}
    pts = fig.points()
    back = _slice_low(fig, fig.p('spine04').y)
    if flat_back:
        out['lower back on the floor (cm gap)'] = (round(back * 100, 1), back < 0.04)
    sh = fig.p('upperarm01.L').z
    out['shoulders off the floor (cm)'] = (round(sh * 100 - 4, 1), sh > 0.09)
    out['head clear of the floor (cm)'] = (round(_slice_low(fig, fig.p('head').y) * 100, 1),
                                           _slice_low(fig, fig.p('head').y) > 0.05)
    return out


HOLLOW_LIFT = (6, 22, 36, 48)
CAND = {}


def _tuck_pose(fig, rock=0.0, hips=0.0):
    _supine(fig, HOLLOW_LIFT, (0.0, 1.0), (1.0, 0.1), (0.7, -0.4), (0.18, 1.0, 0.25), rock=rock, hips=hips)


def hollow_tuck(fig):
    """Shoulders and feet up, knees over hips, shins level, arms forward, lower back flat."""
    best = _cached('hollow-hips', lambda: min(range(-20, 21, 4), key=lambda h: (_tuck_pose(fig, hips=h),
                                                              _slice_low(fig, fig.p('spine04').y))[1]))
    _tuck_pose(fig, hips=best)
    out = _hollow_checks(fig)
    hip, knee, ank = fig.p('upperleg01.L'), fig.p('lowerleg01.L'), fig.p('foot.L')
    over = abs(knee.y - hip.y)
    out['knees over hips (cm off)'] = (round(over * 100, 1), over < 0.1)
    out['knees bent (°)'] = (round(angle(hip, knee, ank), 0), 70 <= angle(hip, knee, ank) <= 115)
    out['feet off the floor (cm)'] = (round(ank.z * 100, 1), ank.z > 0.2)
    return out


def _bent(fig, e, sh, hips, fs=0.08):
    d1 = (math.cos(math.radians(e)), math.sin(math.radians(e)))
    d2 = (math.cos(math.radians(sh)), -math.sin(math.radians(sh)))
    _supine(fig, (0, 0, 0, 0), d1, d2, (-1.0, -fs), (0.2, 1.0, -0.12), hips=hips)


def hollow_bent_feet(fig):
    """Lying on the back, knees bent, feet flat on the floor, arms by the sides."""
    hips = _cached('hollow-hips-bent', lambda: min(range(-20, 21, 4), key=lambda h: (
        _bent(fig, 55, 60, h), _slice_low(fig, fig.p('spine04').y))[1]))

    def err(es):
        _bent(fig, es[0], es[1], hips, es[2])
        ank, toe = fig.p('foot.L'), fig.p('toe3-3.L', True)
        heel = min((q.z for q in fig.points() if abs(q.x - ank.x) < 0.05 and 0 < q.y - ank.y < 0.1), default=9)
        toes = _low_near(fig, toe, 0.05)
        k = angle(fig.p('upperleg01.L'), fig.p('lowerleg01.L'), ank)
        return abs(heel) + abs(toes) + (0 if 70 <= k <= 100 else 0.5)

    e, sh, fs = _cached('hollow-bent2', lambda: min(((e, sh, fs) for e in range(45, 66, 5) for sh in range(35, 86, 10)
                                                    for fs in (0.1, 0.25, 0.4, 0.55)), key=err))
    _bent(fig, e, sh, hips, fs)
    pts = fig.points()
    back = _slice_low(fig, fig.p('spine04').y)
    hip, knee, ank = fig.p('upperleg01.L'), fig.p('lowerleg01.L'), fig.p('foot.L')
    toe = _low_near(fig, fig.p('toe3-3.L', True), 0.05)
    sole = _low_near(fig, ank, 0.12)
    return {'lower back near the floor (cm gap; natural arch)': (round(back * 100, 1), back < 0.05),
            'knees bent (°)': (round(angle(hip, knee, ank), 0), 60 <= angle(hip, knee, ank) <= 105),
            'foot on the floor (cm)': (round(sole * 100, 1), sole < 0.02),
            'foot flat: toes (cm)': (round(toe * 100, 1), toe < 0.02),
            'head on the floor (cm)': (round(_slice_low(fig, fig.p('head').y) * 100, 1), _slice_low(fig, fig.p('head').y) < 0.03)}


def _hold_pose(fig, elev=25, rock=0.0, hips=0.0):
    e = math.radians(elev)
    d = (math.cos(e), math.sin(e))
    _supine(fig, HOLLOW_LIFT, d, d, (d[0], d[1] - 0.45), (0.18, 1.0, 0.25), rock=rock, hips=hips)


def hollow_hold(fig, rock=0.0):
    """Legs straight and low, shoulders up, lower back flat: the banana."""
    best = _cached('hollow-hips', lambda: 0)
    _hold_pose(fig, rock=rock, hips=best)
    out = _hollow_checks(fig, flat_back=rock == 0)
    hip, knee, ank = fig.p('upperleg01.L'), fig.p('lowerleg01.L'), fig.p('foot.L')
    k = angle(hip, knee, ank)
    out['legs straight (knee °)'] = (round(k, 1), k > 168)
    out['feet low: height (cm)'] = (round(ank.z * 100, 1), 0.2 < ank.z < 0.55)
    arch = angle(fig.p('neck01'), fig.p('spine04'), ank)
    out['banana: shoulders-hips-feet angle (°)'] = (round(arch, 0), 120 < arch < 165)
    return out


def hollow_rock_head(fig):
    """Rocked towards the head: feet higher, shoulders lower."""
    return hollow_hold(fig, rock=9)


def hollow_rock_hips(fig):
    """Rocked back towards the hips: shoulders higher, feet lower."""
    return hollow_hold(fig, rock=-9)




# --- hanging knees (door bar) ---------------------------------------------------------

def _hang_ready(fig):
    """Palm sign, forearm roll and bar height of the dead hang, kept between runs (the roll search is slow)."""
    _PALM_SIGN[0] = _cached('hang-palm-sign', lambda: _palm_sign(fig))
    ROLL[0] = _cached('hang-roll', lambda: (_best_roll(fig), ROLL[0])[1])
    return _cached('hang-bar', lambda: (_hang(fig, True, roll=ROLL[0]), [_BAR['z'], _BAR['y']])[1])


def _dead_fast(fig):
    """dead_hang's figure without its searches (same result: ROLL and the bar come from the cache)."""
    bz, by = _hang_ready(fig)
    _BAR.update(z=bz, y=by)
    _hang(fig, True, roll=ROLL[0], bar_z=bz)
    head_rot = fig.world_rot('head')
    fig.aim_chain(NECK, fig.body((0, 0.12, 1)))
    fig.keep_world_rotation('head', head_rot)
    return _hang_checks(fig)


def _knee_raise(fig, f, k):
    """Dead hang with the legs curled: thighs `f`° from hanging down (towards the chest), knees bent `k`°."""
    out = _dead_fast(fig)
    head0 = fig.p('head', True)
    for s, sx in SIDES:
        a, b = math.radians(f), math.radians(f - k)
        fig.aim_chain(side_bones(fig, LEG[:2], s), fig.body((sx * 0.03, -math.sin(a), -math.cos(a))))
        sd = fig.body((sx * 0.02, -math.sin(b), -math.cos(b)))
        fig.aim_chain(side_bones(fig, LEG[2:], s), sd)
        fd = (sd + fig.body((0, 0, -0.6))).normalized()  # foot relaxed, toes pointing down
        fig.aim(f'foot.{s}', fd)
        for t in side_bones(fig, TOES, s):
            fig.aim(t, fd)
    return out, head0


def hang_knees_up(fig):
    """Knees curled up and in front of the hips, thighs about level, body not swinging."""
    _dead_fast(fig)
    hip0, head_dead = fig.p('spine05').copy(), fig.p('head', True).copy()
    f, k = _cached('hang-knees', lambda: min(((f, k) for f in range(85, 131, 5) for k in range(70, 131, 5)),
                                              key=lambda fk: _knee_err(fig, *fk)))
    out, _ = _knee_raise(fig, f, k)
    hip, knee, ank = fig.p('upperleg01.L'), fig.p('lowerleg01.L'), fig.p('foot.L')
    shin = (ank - knee).normalized()
    res = {n: v for n, v in out.items() if n.startswith(('arm straight', 'palm', 'grip'))}
    res['knees above the hips (cm)'] = (round((knee.z - hip.z) * 100, 1), -0.03 < knee.z - hip.z < 0.15)
    res['knees ahead of the hips (cm)'] = (round((hip.y - knee.y) * 100, 1), 0.20 < hip.y - knee.y < 0.40)
    res['knee bend (°)'] = (round(angle(hip, knee, ank), 0), 50 < angle(hip, knee, ank) < 120)
    res['shin from vertical (°)'] = (round(math.degrees(shin.angle(Vector((0, 0, -1)))), 0),
                                     math.degrees(shin.angle(Vector((0, 0, -1)))) < 35)
    head_move = (fig.p('head', True) - head_dead).length
    res['head still vs the hang (cm)'] = (round(head_move * 100, 1), head_move < 0.03)
    sw = (fig.p('spine05') - hip0).length
    res['hips swing vs the hang (cm)'] = (round(sw * 100, 1), sw < 0.06)
    res['feet off the floor (cm)'] = (round(min(q.z for q in fig.points()) * 100, 1), min(q.z for q in fig.points()) > 0.1)
    return res


def _knee_err(fig, f, k):
    _knee_raise(fig, f, k)
    hip, knee, ank = fig.p('upperleg01.L'), fig.p('lowerleg01.L'), fig.p('foot.L')
    return abs(hip.y - knee.y - 0.30) * 2 + abs(knee.z - hip.z - 0.05) + abs(ank.y - knee.y) * 0.5


# --- flexed-arm hang / isometric lock (door bar) -----------------------------------------

def _chin_z(fig):
    hm = (fig.p('head') + fig.p('head', True)) / 2
    return min(q.z for q in fig.points() if (q - hm).length < 0.11 and q.y < hm.y - 0.03)


def _lock(fig, a=38, on_chair=False, drop=0.0):
    """Chin at bar height, elbows tucked to the ribs, hands overhand on the bar."""
    bz, by = _hang_ready(fig)  # same bar as the dead hang
    fig.reset()
    feet = {s: fig.world_rot(f'foot.{s}') for s, _ in SIDES}
    for s, sx in SIDES:
        fig.aim_chain(side_bones(fig, LEG, s), fig.body((sx * 0.02, 0, -1)))
        if on_chair:
            fig.keep_world_rotation(f'foot.{s}', feet[s])
        else:
            fig.aim(f'foot.{s}', fig.body((0, -0.3, -1)))
            for t in side_bones(fig, TOES, s):
                fig.aim(t, fig.body((0, -0.4, -1)))
        for b in (f'clavicle.{s}', f'shoulder01.{s}'):
            rest = (fig.p(b, True) - fig.p(b)).normalized()
            fig.aim(b, (rest + fig.body((0, 0, 1)) * 0.15).normalized())
        for b in ('lowerarm01', 'lowerarm02'):
            fig.roll(f'{b}.{s}', ROLL[0] * (1 if s == 'L' else -1) / 2)
    head_rot = fig.world_rot('head')
    fig.aim_chain(NECK, fig.body((0, 0.05, 1)))
    fig.keep_world_rotation('head', head_rot)  # eyes stay level, neck long
    fig.rig.location.z += bz - _chin_z(fig) - drop
    fig.update()
    add_bar(fig, Vector((0, by, bz)))

    def arms(dy, a=a):
        al = math.radians(a)
        fig.rig.location.y = dy
        fig.update()
        err = 0
        for s, sx in SIDES:
            fig.aim_chain(side_bones(fig, ARM[:2], s), Vector((-sx * 0.12, -math.sin(al), -math.cos(al))))
            e = fig.p(f'lowerarm01.{s}')
            tgt = Vector((fig.p(f'upperarm01.{s}').x + sx * 0.05, by, bz - 0.03))
            d = (tgt - e).normalized()
            fig.aim_chain(side_bones(fig, ARM[2:], s), d)
            fig.aim(f'wrist.{s}', d)
            for kk in (1, 2, 3):
                for ff in range(2, 6):
                    nm = f'finger{ff}-{kk}.{s}'
                    if nm in fig.rig.pose.bones:
                        fig.aim(nm, fig.body((0, -1, 0.2 if kk == 1 else -0.8)))
        return _grip_err(fig, bz, by)

    a, dy = _cached(f'lock-a-dy-{drop}', lambda: min(((a, x / 100) for a in (range(15, 71, 5) if drop < 0.1 else range(60, 176, 10)) for x in range(-30, 31)),
                                                      key=lambda ad: arms(ad[1], ad[0])))
    arms(dy, a)
    return bz, by


def _grip_err(fig, bz, by):
    g = sum(((fig.p(f'metacarpal3.{s}') + fig.p(f'metacarpal3.{s}', True)) / 2 for s, _ in SIDES), Vector()) / 2
    return math.hypot(g.z + 0.03 - bz, g.y - by)


def _lock_checks(fig, bz, by, chair=False):
    out = {}
    out['hands on the bar (cm off)'] = (round(_grip_err(fig, bz, by) * 100, 1), _grip_err(fig, bz, by) < 0.03)
    c = _chin_z(fig)
    if not chair:
        out['chin vs bar height (cm)'] = (round((c - bz) * 100, 1), abs(c - bz) < 0.04)
    for s in ('L',):
        sh, el, wr = fig.p(f'upperarm01.{s}'), fig.p(f'lowerarm01.{s}'), fig.p(f'wrist.{s}')
        ang = angle(sh, el, wr)
        out['elbow bend (°)'] = (round(ang, 0), (ang > 100) if chair else (20 < ang < 90))
        if not chair:
            out['elbow below the shoulder (cm)'] = (round((sh.z - el.z) * 100, 1), sh.z - el.z > 0.10)
        out['elbow beside the ribs, outside shoulder width (cm)'] = (
            round((abs(el.x) - abs(sh.x)) * 100, 1), abs(el.x) - abs(sh.x) < 0.03)
    head = (fig.p('head', True) - fig.p('head')).normalized()
    tilt = math.degrees(head.angle(Vector((0, 0, 1))))
    out['head tilt from vertical (°)'] = (round(tilt, 1), tilt < 18)
    nk = angle(fig.p('head', True), fig.p('neck01'), fig.p('spine03'))
    out['neck long, in line with the back (°)'] = (round(nk, 0), nk > 150)
    ch = max(q.y for q in fig.points() if abs(q.z - (fig.p('spine01').z)) < 0.05 and abs(q.x) < 0.15)
    if not chair:
        out['chest to the bar (cm)'] = (round((ch - by) * 100, 1), abs(ch - by) < 0.25 and ch > by - 0.02)
    return out


def lock(fig):
    """Flexed-arm hang: hanging with chin at bar height."""
    bz, by = _lock(fig)
    out = _lock_checks(fig, bz, by)
    out['feet off the floor (cm)'] = (round(min(q.z for q in fig.points()) * 100, 1), min(q.z for q in fig.points()) > 0.3)
    out['bar'] = (round(bz, 3), True)
    return out


def lock_chair(fig):
    """Standing on a low chair (about 35 cm), hands on the bar, arms nearly straight, ready to pull up into the lock."""
    bz, by = _lock(fig, on_chair=True, drop=0.38)
    out = _lock_checks(fig, bz, by, chair=True)
    low = min(q.z for q in fig.points())
    ank = fig.p('foot.L')
    add_chair(fig, low, ank.y + 0.02)
    out['chair seat height (cm)'] = (round(low * 100, 1), 0.28 < low < 0.50)
    return out


# --- plank / dog reach ---------------------------------------------------------------------

def dog_reach(fig):
    """Downward dog, left hand swept back under the body towards the right ankle; the rest stays planted."""
    dog(fig)
    hand0 = fig.p('wrist.L').copy()
    r0, f0 = _low_near(fig, fig.p('wrist.R'), 0.1), _toe_low(fig)
    sh, ank = fig.p('upperarm01.L'), fig.p('foot.R')
    d = (ank - sh).normalized()
    fig.aim_chain(side_bones(fig, ARM, 'L'), d)
    fig.aim('wrist.L', d)
    for nm in [f'finger{f}-{k}.L' for f in range(1, 6) for k in (1, 2, 3)]:
        if nm in fig.rig.pose.bones:
            fig.aim(nm, d)
    wr = fig.p('wrist.L')
    near0, near1 = (hand0 - ank).length, (wr - ank).length
    out = {}
    out['reaching hand off the floor (cm)'] = (round(_low_near(fig, wr, 0.1) * 100, 1), _low_near(fig, wr, 0.1) > 0.12)
    out['hand closer to the opposite ankle (cm)'] = (round((near0 - near1) * 100, 1), near0 - near1 > 0.25)
    out['hand to the ankle (cm)'] = (round(near1 * 100, 1), near1 < 0.5)
    out['hand crosses to the midline (cm from centre)'] = (round(wr.x * 100, 1), wr.x < 0.04)
    el = angle(sh, fig.p('lowerarm01.L'), wr)
    out['reaching arm straight (elbow °)'] = (round(el, 1), el > 165)
    r = fig.p('wrist.R')
    out['other hand stays planted (cm change)'] = (round((_low_near(fig, r, 0.1) - r0) * 100, 1), abs(_low_near(fig, r, 0.1) - r0) < 0.005)
    out['feet stay planted (cm change)'] = (round((_toe_low(fig) - f0) * 100, 1), abs(_toe_low(fig) - f0) < 0.005)
    out['head hangs below the shoulders (cm)'] = (round((sh.z - fig.p('head', True).z) * 100, 1), sh.z - fig.p('head', True).z > 0.05)
    return out


# --- sprawl burpee ---------------------------------------------------------------------------

def _align_feet(fig):
    """Feet where the squat-with-hands pose has them (so the sprawl poses line up in the picture)."""
    squat_hands(fig)
    return fig.p('foot.L').y


def _overhead_clap(fig, tilt):
    up = fig.body((0, 0, 1))
    for s, sx in SIDES:
        for b in (f'clavicle.{s}', f'shoulder01.{s}'):
            rest = (fig.p(b, True) - fig.p(b)).normalized()
            fig.aim(b, (rest + up * 0.8).normalized())
        d = Vector((-sx * tilt, 0, 1))
        fig.aim_chain(side_bones(fig, ARM, s), d)
        fig.aim(f'wrist.{s}', d)


def _jump_pose(fig, tilt, air=0.15):
    fy = _align_feet(fig)
    _squat(fig, 0, (0, -1), (0, -1), (0, 1))
    _overhead_clap(fig, tilt)
    for s, sx in SIDES:
        fd = fig.body((0, -0.3, -1))  # toes pointing down
        fig.aim(f'foot.{s}', fd)
        for t in side_bones(fig, TOES, s):
            fig.aim(t, fig.body((0, -0.5, -1)))
    fig.ground()
    fig.rig.location.z += air
    fig.rig.location.y += fy - fig.p('foot.L').y
    fig.update()


def burpee_jump(fig):
    """The jump: body long and upright in the air, feet off the floor, hands clapping overhead, head in line."""
    tilt = _cached('clap-tilt', lambda: min((t / 100 for t in range(0, 60, 2)),
                                           key=lambda t: (_jump_pose(fig, t), abs(fig.p('wrist.L').x - fig.p('wrist.R').x))[1]))
    _jump_pose(fig, tilt)
    gap = abs(fig.p('wrist.L').x - fig.p('wrist.R').x)
    head = fig.p('head', True)
    sh = fig.p('upperarm01.L')
    el = angle(sh, fig.p('lowerarm01.L'), fig.p('wrist.L'))
    knee = angle(fig.p('upperleg01.L'), fig.p('lowerleg01.L'), fig.p('foot.L'))
    tr = (fig.p('neck01') - fig.p('spine05')).normalized()
    lean = math.degrees(tr.angle(Vector((0, 0, 1))))
    nk = angle(head, fig.p('neck01'), fig.p('spine03'))
    air = min(q.z for q in fig.points())
    return {
        'hands meet overhead (cm apart)': (round(gap * 100, 1), gap < 0.08),
        'hands above the head (cm)': (round((fig.p('wrist.L').z - head.z) * 100, 1), fig.p('wrist.L').z - head.z > 0.1),
        'arms straight (elbow °)': (round(el, 1), el > 160),
        'legs straight (knee °)': (round(knee, 1), knee > 170),
        'trunk upright (°)': (round(lean, 1), lean < 8),
        'head in line with the spine (°)': (round(nk, 0), nk > 160),
        'feet off the floor (cm)': (round(air * 100, 1), 0.08 < air < 0.3),
    }


def _land_pose(fig, lean, ty, sy, air=0.0):
    fy = _align_feet(fig)
    _squat(fig, lean, (ty, -1), (sy, -1), (-0.35, -1), toes_out=0)
    fig.rig.location.y += fy - fig.p('foot.L').y
    fig.update()


def burpee_land(fig):
    """Soft landing: feet flat, knees and hips bent a little, chest forward, arms swinging down to the floor."""
    best = _CACHE.get('land')
    if not best:
        for lean in (15, 25, 35):
            for ty in (-0.3, -0.45, -0.6, -0.8):
                for sy in [x / 10 for x in range(0, 8)]:
                    _land_pose(fig, lean, ty, sy)
                    ank, knee = fig.p('foot.L'), fig.p('lowerleg01.L')
                    heel, toes = _foot_contacts(fig)
                    pts = fig.points()
                    com = sum(q.y for q in pts) / len(pts)
                    kn = angle(fig.p('upperleg01.L'), knee, ank)
                    err = 3 * (abs(heel) + abs(toes)) + 2 * abs(com - ank.y - 0.02) + abs(kn - 135) / 100
                    if best is None or err < best[0]:
                        best = (err, lean, ty, sy)
        _CACHE['land'] = best
    _, lean, ty, sy = best
    _land_pose(fig, lean, ty, sy)
    knee = angle(fig.p('upperleg01.L'), fig.p('lowerleg01.L'), fig.p('foot.L'))
    tr = (fig.p('neck01') - fig.p('spine05')).normalized()
    ln = math.degrees(tr.angle(Vector((0, 0, 1))))
    back = angle(fig.p('neck01'), fig.p('spine03'), fig.p('spine05'))
    nk = angle(fig.p('head', True), fig.p('neck01'), fig.p('spine03'))
    out = _squat_checks(fig)
    out['knees bent, soft (°)'] = (round(knee, 0), 105 < knee < 160)
    out['trunk lean from vertical (°)'] = (round(ln, 1), 10 < ln < 45)
    out['back straight (spine °)'] = (round(back, 1), back > 160)
    out['head in line with the spine (°)'] = (round(nk, 0), nk > 150)
    return out


POSES = {'stand': stand, 'chin-tuck': chin_tuck, 'high-plank': high_plank,
         'jj-stand': jj_stand, 'jj-arms': jj_arms, 'jj-feet': jj_feet, 'jj-both': jj_both, 'jj-land': jj_land,
         'hang-passive': hang_passive, 'dead-hang': dead_hang,
         'rope-ready': rope_ready, 'rope-wrists': rope_wrists, 'rope-hop': rope_hop,
         'cobra-tuck': cobra_tuck, 'high-knees-up': high_knees_up, 'scap-start': scap_start, 'scap-pull': scap_pull, 'dog-all-fours': dog_all_fours, 'dog-tucked': dog_tucked, 'dog': dog,
         'boxer-l': boxer_l, 'boxer-r': boxer_r, 'boxer-l-rope': boxer_l_rope, 'boxer-r-rope': boxer_r_rope,
         'squat-stance': squat_stance, 'squat-top': squat_top, 'squat-bottom': squat_bottom, 'squat-hands': squat_hands,
         'plank-from': plank_from, 'mc-knee-l': mc_knee_l, 'mc-knee-r': mc_knee_r,
         'hollow-bent': hollow_bent_feet, 'hollow-tuck': hollow_tuck, 'hollow-hold': hollow_hold,
         'hollow-rock-head': hollow_rock_head, 'hollow-rock-hips': hollow_rock_hips, 'sprawl-stand': sprawl_stand,
         'dog-reach': dog_reach, 'burpee-jump': burpee_jump, 'burpee-land': burpee_land,
         'hang-knees-up': hang_knees_up, 'lock': lock, 'lock-chair': lock_chair,
         'cobra-flat': cobra_flat, 'cobra-thumbs': cobra_thumbs, 'cobra-lift': cobra_lift}
POSES.update(POSES_YTW)
POSES.update({'rope-knees': rope_knees, 'sprint-fast': sprint_fast, 'sprint-under': sprint_under})
