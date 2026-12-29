"""Renders a headquarters for every terrain in both team colours. usage: python forts.py out_dir [maps] [size] [samples]"""
import math, os, sys
sys.path.insert(0, os.path.dirname(__file__))
from kit import *

TEAM = [('#1670e6', '#0c3f98', '#8fd0ff'), ('#dd1f36', '#930f28', '#ff9f98')]
gold = lambda: mat('#ffb931', rough=.25, metal=.55)


def flag(at, team, h=.42, w=.34):
    x, y, z = at
    obj(drum(.022, h, .005, 12), gold(), at); obj(ball(.045), gold(), (x, y, z + h))
    v, f = [], []
    for j in range(9):
        g = j / 8; wave = .045 * math.sin(g * 6); v += [(x + .02 + g * w, y + wave, z + h - .04 - .02 * g), (x + .02 + g * w, y + wave, z + h - .25 + .03 * g)]
    f = [(j * 2, j * 2 + 1, j * 2 + 3, j * 2 + 2) for j in range(8)]
    me = mesh(v, f); o = obj(me, mat(team[0], rough=.4, coat=.4)); m = o.modifiers.new('s', 'SOLIDIFY'); m.thickness = .018


def badge(at, r=.16):
    """A gold star on the front wall, facing the viewer."""
    obj(star(r, .06), gold(), at, tilt=(TAU / 4, 0, 0))


def door(x, y, w, h, team, frame, z=0):
    out = lambda k: (lambda i: [(-(w / 2 + k - i), 0), (w / 2 + k - i, 0)] + [((w / 2 + k - i) * math.cos(a), h - w / 2 + (w / 2 + k - i) * math.sin(a)) for a in (math.pi * j / 14 for j in range(15))])
    obj(solid(out(.055), [(0, 0), (0, .06), (.02, .08)]), frame, (x, y, z), tilt=(TAU / 4, 0, 0))
    obj(solid(out(0), [(0, 0), (0, .09)]), mat(team[1], rough=.45, coat=.3), (x, y, z), tilt=(TAU / 4, 0, 0))
    obj(block(.018, .02, h * .86, .004), mat('#1a1530'), (x, y - .09, z))
    for s in (-1, 1):
        obj(ball(.022), gold(), (x + s * .045, y - .1, z + h * .42))


def crenels(x, y, z, r, n, m, s=.11):
    for k in range(n):
        a = TAU * k / n + .2; obj(block(s, s * 1.1, .12, .02), m, (x + r * math.cos(a), y + r * math.sin(a), z), a)


def tower(x, y, r, h, team, wall, roof=True, n=9):
    obj(drum(r * 1.12, .1, .03), mat(team[1], rough=.4, coat=.4), (x, y, 0)); obj(drum(r, h, .02), wall, (x, y, 0))
    obj(drum(r * 1.2, .1, .02), mat(team[0], rough=.35, coat=.5), (x, y, h - .05)); crenels(x, y, h + .04, r * 1.05, n, mat(team[0], rough=.35, coat=.5), r * .42)
    if roof:
        obj(cone(r * .98, r * 2.1), mat(team[0], rough=.3, coat=.6), (x, y, h + .08)); obj(ball(r * .16), gold(), (x, y, h + .1 + r * 2.1))
    obj(block(r * .34, .04, h * .3, .01), mat('#ffd76a', emit=.7), (x, y - r * .985, h * .48))


def castle(t):
    wall = mat('#e8dfcd', cobble=('#a99c86', 7), rough=.75)
    obj(block(1.12, .7, .5, .04), wall); obj(block(1.18, .76, .1, .03), mat(t[1], rough=.4, coat=.4))
    for k in range(5):
        obj(block(.14, .13, .13, .02), wall, ((k - 2) * .24, -.31, .5))
    tower(-.56, -.24, .21, .66, t, wall); tower(.56, -.24, .21, .66, t, wall); tower(0, .14, .33, .98, t, wall, n=11)
    door(0, -.35, .34, .42, t, gold()); badge((0, -.22, .78), .15); flag((0, .14, 1.72), t)


def palace(t):
    pearl = mat('#ece6fa', rough=.3, coat=.5); roof = mat(t[0], rough=.2, coat=.8)
    for k in range(9):
        a = TAU * k / 9
        if k not in (6, 7):
            obj(ball(1, .55), pearl, (.62 * math.cos(a), .4 * math.sin(a), .08), 0, .24)
    obj(drum(.5, .5, .05), pearl, (0, 0, .1)); obj(tube(ring(.54), .04, 10), gold(), (0, 0, .55))
    prof = lambda R, H: [(R - R * (math.sin(math.pi * min(1, .28 + u * .72)) ** .9 * (1.12 if u < .4 else 1.12 * (1 - (u - .4) ** 1.7 * 1.9))), u * H) for u in (j / 14 for j in range(15))]
    onion = lambda R, H: solid(ring(R, 40), [(min(R * .97, i), z) for i, z in prof(R, H)])
    obj(onion(.5, .82), roof, (0, 0, .6)); obj(ball(.06), gold(), (0, 0, 1.44)); obj(star(.15, .05), gold(), (0, -.0, 1.6), tilt=(TAU / 4, 0, 0))
    for s in (-1, 1):
        x = s * .6; obj(drum(.16, .62, .03), pearl, (x, -.1, .08)); obj(tube(ring(.19), .03, 8), gold(), (x, -.1, .66)); obj(onion(.18, .36), roof, (x, -.1, .7)); obj(ball(.035), gold(), (x, -.1, 1.07))
        obj(block(.08, .04, .2, .02), mat('#ffd76a', emit=.7), (x, -.26, .34))
    door(0, -.49, .32, .44, t, gold())


def temple(t):
    clay = mat('#e59c50', cobble=('#9a5327', 6), rough=.8); trim = mat('#c9743a', rough=.7, bump=.3, scale=8)
    for k in range(4):
        w = 1.42 - k * .28; obj(block(w, w * .82, .25, .03), clay, (0, 0, k * .24)); obj(block(w + .05, w * .82 + .05, .06, .02), trim, (0, 0, k * .24 + .2))
    for k in range(9):
        obj(block(.36, .09, .1 + k * .105, .015), mat(t[0], rough=.4, coat=.3), (0, -.7 + k * .055, 0))
    for s in (-1, 1):
        obj(block(.09, .5, .28, .02), trim, (s * .24, -.47, 0)); obj(block(.09, .3, .7, .02), trim, (s * .24, -.33, 0))
        obj(drum(.09, .2, .02, 20), trim, (s * .56, -.56, .0)); obj(cone(.075, .22, 0, 16), mat('#ff8a1c', emit=1.3), (s * .56, -.56, .2)); obj(cone(.04, .14, 0, 12), mat('#ffe05a', emit=1.4), (s * .56, -.6, .2))
    obj(block(.5, .4, .34, .03), clay, (0, 0, .95)); obj(block(.62, .5, .1, .03), mat(t[0], rough=.35, coat=.5), (0, 0, 1.28)); obj(block(.44, .34, .1, .03), mat(t[1], rough=.35, coat=.5), (0, 0, 1.37))
    obj(block(.2, .05, .24, .02), mat('#2a1526'), (0, -.19, .96)); badge((0, -.24, 1.36), .13); flag((0, .05, 1.45), t, .38)


def crypt(t):
    wall = mat('#aab4cd', cobble=('#59637f', 6), rough=.75); trim = mat('#d8dff0', rough=.6); roof = mat(t[0], rough=.4, coat=.4)
    obj(block(1.24, .92, .1, .03), trim); obj(block(1.0, .72, .72, .03), wall, (0, 0, .08))
    for s in (-1, 1):
        obj(drum(.085, .66, .02, 20), trim, (s * .46, -.4, .1)); obj(block(.24, .24, .07, .02), trim, (s * .46, -.4, .74)); obj(ball(.07), mat('#ffc23d', emit=.9), (s * .46, -.42, .9))
    me = mesh([(-.64, -.5, 0), (.64, -.5, 0), (0, -.5, .5), (-.64, .46, 0), (.64, .46, 0), (0, .46, .5)], [(0, 1, 2), (3, 5, 4), (0, 2, 5, 3), (1, 4, 5, 2), (0, 3, 4, 1)], 10)
    obj(me, trim, (0, 0, .8))
    for s in (-1, 1):  # tiles
        for r in range(4):
            for c in range(5):
                u = .1 + r * .155; o = obj(block(.2, .2, .04, .02), mat(t[0], rough=.4, coat=.4, vary=.12), (s * u, -.4 + c * .2, .8 + .5 * (1 - u / .64) + .035)); o.rotation_euler = (0, s * .663, 0)
    obj(block(.12, 1.02, .08, .03), mat(t[1], rough=.4), (0, -.02, 1.32)); badge((0, -.51, .96), .13); door(0, -.37, .36, .5, t, trim, .1)
    for s in (-1, 1):
        obj(ball(1, 1), mat('#f47a1c', rough=.35, coat=.4), (s * .66, -.5, .11), 0, (.14, .13, .12)); obj(drum(.015, .07, .004, 8), mat('#4d7d35'), (s * .66, -.5, .21))
    flag((0, .3, 1.35), t, .4)


def cabin(t):
    log = mat('#d39454', rough=.65, vary=.12, grain=3); dark = mat('#7d4727', rough=.65); cream = mat('#fff1d6', rough=.7); skin = mat(t[0], rough=.4, coat=.4)
    obj(block(1.5, 1.05, .09, .02), dark)
    for k in range(9):
        obj(block(.155, 1.1, .05, .015), log, ((k - 4) * .164, 0, .08))
    for k in range(8):
        obj(block(.125, .74, .66, .015), log, ((k - 3.5) * .128, .08, .12))
    for x in (-.62, .62):
        obj(drum(.045, .82, .01, 14), dark, (x, -.44, .1)); obj(tube(ring(.065, 16), .02, 8), cream, (x, -.44, .62))
    n = 10
    for k in range(n):  # a striped awning, scalloped in front
        u = (k - (n - 1) / 2) * .15; roof = mesh([(-.075, -.62, 0), (.075, -.62, 0), (.075, 0, .52), (-.075, 0, .52), (.075, .5, .1), (-.075, .5, .1)], [(0, 1, 2, 3), (3, 2, 4, 5)], 20)
        o = obj(roof, cream if k % 2 else skin, (u, 0, .84)); o.modifiers.new('s', 'SOLIDIFY').thickness = .035
        obj(drum(.074, .025, .008, 20), cream if k % 2 else skin, (u, -.6, .85), tilt=(TAU / 4, 0, 0))
    o = obj(drum(.04, 1.56, .01, 12), dark, (-.78, 0, 1.37)); o.rotation_euler = (0, TAU / 4, 0)
    door(0, -.3, .34, .5, t, gold(), .12); badge((0, -.5, 1.13), .16); flag((0, .02, 1.38), t, .42)
    for s in (-1, 1):
        obj(block(.2, .04, .2, .02), mat('#ffd76a', emit=.7), (s * .34, -.3, .42))
    ring_ = tube(ring(.15, 30), .045, 10); obj(ring_, mat('#fff4e2', rough=.2, coat=.8), (.5, -.52, .27), tilt=(TAU / 4 - .25, 0, 0))
    board = solid(lambda i: [((.12 - i) * math.sin(a) * (1 - .25 * math.cos(a)), (.42 - i) * math.cos(a)) for a in (TAU * j / 36 for j in range(36))], [(0, 0), (0, .03), (.02, .045)])
    obj(board, mat('#ffc42e', rough=.2, coat=.8), (-.52, -.5, .5), tilt=(TAU / 4 - .2, .12, 0))


def ship(t):
    wood = mat('#b96b36', rough=.55, grain=3, vary=.05); dark = mat('#6f3b20', rough=.55); sail = mat('#fff3dc', rough=.8)
    def hull(i):
        pts = []
        for j in range(48):
            a = TAU * j / 48; x = math.cos(a) * .86; y = math.copysign(abs(math.sin(a)) ** .8, math.sin(a)) * .4; k = 1 - i / .5
            pts.append((x * k, y * k))
        return pts
    obj(solid(hull, [(.2, 0), (.08, .14), (.0, .36), (-.02, .4), (.03, .42), (.06, .34)]), wood); obj(block(1.2, .6, .02, .01), wood, (0, 0, .36)); obj(solid(hull, [(-.02, .3), (-.035, .33), (-.02, .36)], cap=False), gold()); obj(solid(hull, [(.045, .1), (.03, .14), (.005, .24), (.0, .24)]), mat(t[0], rough=.35, coat=.5))
    for s in (-1, 1):
        obj(block(.42, .6 if s < 0 else .46, .22, .05), wood, (s * .58, 0, .34)); obj(block(.46, .64 if s < 0 else .5, .05, .02), dark, (s * .58, 0, .55))
    for x, h in ((-.2, 1.3), (.42, 1.02)):
        obj(drum(.035, h, .01, 14), dark, (x, 0, .36))
        w, q = (.44, .6) if x < 0 else (.32, .42); v, n = [], 12
        for a in range(n + 1):
            for b in range(n + 1):
                u, z = a / n * 2 - 1, b / n; v.append((x + u * w * (1 - .16 * z), -.06 - .2 * math.sin(math.pi * z) * (1 - .3 * u * u), .62 + z * q))
        for c in range(4):
            fa = [(a * (n + 1) + b, (a + 1) * (n + 1) + b, (a + 1) * (n + 1) + b + 1, a * (n + 1) + b + 1) for a in range(n) if a // 3 == c for b in range(n)]
            o = obj(mesh(v, fa, 80), mat(t[0], rough=.6) if c % 2 else sail); o.modifiers.new('s', 'SOLIDIFY').thickness = .02
        for z in (.6, .64 + q):
            o = obj(drum(.026, w * 2.1, .01, 12), dark, (x - w * 1.05, -.05, z)); o.rotation_euler = (0, TAU / 4, 0)
    badge((-.2, -.3, .92), .15); flag((-.2, 0, 1.64), t, .24, .3)
    for k in range(4):
        obj(tube(ring(.055, 16), .02, 8), gold(), (-.42 + k * .28, -.385, .26), tilt=(TAU / 4 + .3, 0, 0))


def stockade(t):
    log = mat('#b8743d', rough=.7, vary=.14, bump=.3, scale=9); dark = mat('#74421f', rough=.7); plank = mat('#cf8f4f', rough=.65, vary=.12, grain=3)
    for k in range(13):
        x = (k - 6) * .112
        if abs(x) > .2:
            obj(drum(.058, .46 + .04 * (k % 2), .01, 14), log, (x, -.36, 0)); obj(cone(.058, .1, 0, 14), log, (x, -.36, .45 + .04 * (k % 2)))
        obj(drum(.058, .5, .01, 14), log, (x, .36, 0)); obj(cone(.058, .1, 0, 14), log, (x, .36, .5))
    for k in range(5):
        for s in (-1, 1):
            obj(drum(.058, .48, .01, 14), log, (s * .69, -.24 + k * .12, 0)); obj(cone(.058, .1, 0, 14), log, (s * .69, -.24 + k * .12, .48))
    obj(block(1.36, .07, .07, .02), dark, (0, -.42, .26)); door(0, -.38, .36, .46, t, dark)
    for x, y, h, w in ((-.52, -.12, .74, .4), (.52, -.12, .74, .4), (0, .16, 1.0, .52)):
        for u in (-1, 1):
            for v in (-1, 1):
                obj(drum(.035, h + .3, .01, 12), dark, (x + u * w * .42, y + v * w * .42, 0))
        for k in range(4):
            obj(block(w / 4.2, w, h if x == 0 else .2, .01), plank, (x + (k - 1.5) * w / 4, y, 0 if x == 0 else h - .2))
        obj(block(w * 1.12, w * 1.12, .05, .015), dark, (x, y, h - .02)); me = solid(rrect(w * 1.36, w * 1.36, .02, 2), [(0, 0), (0, .04), (w * .6, .3 + w * .2)]); obj(me, mat(t[0], rough=.4, coat=.4), (x, y, h + .28))
        obj(ball(.04), gold(), (x, y, h + .6 + w * .2))
    badge((0, -.13, .8), .17); flag((0, .16, 1.42), t, .36)


def bouncy(t):
    skin = mat(t[0], rough=.15, coat=1); pale = mat('#fff4e2', rough=.18, coat=1); sun = mat('#ffc42e', rough=.15, coat=1)
    puff = lambda r, h: solid(ring(r, 36), [(r * .12 * (1 + math.cos(TAU * 3 * u * 1.0)) * .8 + (r * .35 * max(0, (u - .9) / .1) ** 2 if u > .9 else 0), u * h) for u in (j / 40 for j in range(41))])
    obj(tube(rrect(1.5, 1.1, .3, 9), .13, 14), skin); obj(tube(rrect(1.42, 1.02, .28, 9), .12, 14), pale, (0, 0, .15)); obj(block(1.2, .8, .22, .08), sun)
    for k in range(5):
        obj(puff(.15, .62), (skin, pale)[k % 2], ((k - 2) * .25, .3, .2))
    for x, y, r, h in ((-.56, -.3, .19, .8), (.56, -.3, .19, .8), (-.56, .3, .19, .95), (.56, .3, .19, .95)):
        obj(puff(r, h), skin if y < 0 else pale, (x, y, .14)); obj(cone(r * 1.05, .36, 0, 32), sun if y < 0 else skin, (x, y, h + .1)); obj(ball(.07), skin if y < 0 else sun, (x, y, h + .47))
    arch = [(.32 * math.cos(math.pi * j / 20), .32 + .36 * math.sin(math.pi * j / 20)) for j in range(21)]
    for x, z in arch:
        obj(ball(.115), sun, (x, -.36, z + .1), 0, 1)
    for k in range(6):  # the slide
        o = obj(block(.4, .2, .06, .03), pale if k % 2 else skin, (0, -.3 - k * .085, .42 - k * .068)); o.rotation_euler = (.65, 0, 0)
    badge((0, -.47, .8), .17); flag((0, .32, .86), t, .5)


def rocket(t):
    white = mat('#eef2fb', rough=.2, coat=.9); skin = mat(t[0], rough=.18, coat=.9); steel = mat('#8d98b8', rough=.3, metal=.7); lamp = mat('#5fe8ff', emit=1.2)
    obj(drum(.74, .1, .03), steel); obj(drum(.6, .16, .03), mat('#39446a', rough=.4, metal=.4)); obj(tube(ring(.68), .025, 8), lamp, (0, 0, .09))
    prof = [(.34 * (1 - (u - .38) ** 2 * (1.0 if u < .38 else 2.35)), u) for u in (j / 30 for j in range(31))]; H = 1.42
    part = lambda a, b: solid(ring(.34, 44), [(.34 - max(.004, r), .3 + u * H) for r, u in prof if a <= u <= b + .001])
    obj(part(0, .7), white); obj(part(.7, 1), skin); obj(part(0, .1), skin); obj(tube(ring(.29), .03, 10), gold(), (0, 0, .3 + .69 * H - .02)); obj(drum(.17, .16, .03, 28), steel, (0, 0, .16))
    for k in range(4):
        a = TAU * k / 4 + TAU / 8; fin = mesh([(u, v, z) for v in (-.04, .04) for u, z in ((.26, .82), (.6, .42), (.66, .12), (.5, .22), (.28, .38))], [(0, 1, 2, 3, 4), (9, 8, 7, 6, 5)] + [(j, (j + 1) % 5, 5 + (j + 1) % 5, 5 + j) for j in range(5)], 40)
        o = obj(fin, skin, rot=a); b = o.modifiers.new('b', 'BEVEL'); b.width = .025; b.segments = 3
    obj(tube(ring(.15, 30), .035, 10), gold(), (0, -.3, 1.0), tilt=(TAU / 4 - .06, 0, 0)); obj(drum(.12, .04, .02, 30), mat('#2ba6e8', rough=.05, coat=1), (0, -.3, 1.0), tilt=(TAU / 4 - .06, 0, 0)); obj(ball(.028), white, (-.045, -.35, 1.05))
    badge((0, -.315, .68), .12); obj(drum(.014, .2, .004, 10), steel, (0, 0, 1.7)); obj(ball(.05), lamp, (0, 0, 1.9))


FORT = [castle, palace, temple, crypt, ship, stockade, bouncy, rocket]

if __name__ == '__main__':
    out = sys.argv[1]; which = [int(c) for c in (sys.argv[2] if len(sys.argv) > 2 else '01234567')]
    size = int(sys.argv[3]) if len(sys.argv) > 3 else 512; samples = int(sys.argv[4]) if len(sys.argv) > 4 else 64
    for m in which:
        for p in (0, 1):
            reset(); (cabin if (m, p) == (4, 0) else FORT[m])(TEAM[p])  # the sea board gives blue two cabins and red a ship
            cam = studio(2.75, 2.75, size, size, samples, clear=True); lights(0, sun=2.9, sky=.55)
            e = math.radians(62); d = 8; cam.location = (0, -d * math.sin(e), .92 + d * math.cos(e)); cam.rotation_euler = (e, 0, 0)
            shoot(f'{out}/fort-{m}-{p}.png'); print('done', m, p, flush=True)
