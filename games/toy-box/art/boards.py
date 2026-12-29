"""Renders the eight boards. usage: python boards.py maps.json ground_dir out_dir [maps] [views] [scale] [samples]"""
import json, math, sys, os
sys.path.insert(0, os.path.dirname(__file__))
from kit import *

STONE = dict(rough=.75, bump=.25)


class Board:
    def __init__(self, m, info):
        self.m = m
        self.xy = [(x / 100 - 5, 3 - y / 100) for x, y in info['xy']]
        self.edges, self.home, self.special = info['edges'], info['home'], info['special']
        self.plain = [i for i in range(len(self.xy)) if self.home[i] < 0 and i not in self.special]

    def curves(self, bend=0, pick=None):
        """Every path. The bend leans the same way on both halves, so the boards stay fair to look at."""
        for a, c in self.edges:
            p, q = self.xy[a], self.xy[c]
            mx, my = (p[0] + q[0]) / 2, (p[1] + q[1]) / 2; dx, dy = q[0] - p[0], q[1] - p[1]; L = math.hypot(dx, dy)
            nx, ny = -dy / L, dx / L; s = nx * mx + ny * my
            k = pick(a, c, mx, my, L) if pick else bend
            s = 0 if abs(s) < .05 else math.copysign(1, s)
            yield a, c, bez(p, q, (nx * s * k * 2, ny * s * k * 2))


def ground(folder, m):
    me = bpy.data.meshes.new('g'); me.from_pydata([(-5, -3, 0), (5, -3, 0), (5, 3, 0), (-5, 3, 0)], [], [(0, 1, 2, 3)])
    uv = me.uv_layers.new()
    for k, c in enumerate(((0, 0), (1, 0), (1, 1), (0, 1))):
        uv.data[k].uv = c
    x = bpy.data.materials.new('ground'); x.use_nodes = True; t = x.node_tree
    p = next(n for n in t.nodes if n.type == 'BSDF_PRINCIPLED'); p.inputs['Roughness'].default_value = 1; p.inputs['Specular IOR Level'].default_value = 0
    i = t.nodes.new('ShaderNodeTexImage'); i.image = bpy.data.images.load(f'{folder}/map-{m}.png')
    t.links.new(i.outputs[0], p.inputs['Base Color'])
    obj(me, x)


def pad(at, m, w=.92, h=.13, r=.2, b=.035):
    return obj(solid(rrect(w, w, r), bevel(h, b)), m, (*at, 0))


def plinth(at, stone, trim, r=.5):
    """The stand a fort sits on. It has no team colour: the fort itself brings that."""
    obj(drum(r + .1, .07, .03), stone, (*at, 0)); obj(drum(r, .13, .03), trim, (*at, 0))


def rail(curve, off, h, r, m, trim=.42):
    o = [(off + r * math.cos(a), h + r * math.sin(a)) for a in (TAU * k / 8 for k in range(9))]
    obj(sweep(curve, o, trim), m)


# ------------------------------------------------------------------ the boards
def willow(B):
    water = cells('#1c9fdc', '#a5ecff', size=2.6, width=.024, rough=.08, warp=.7)
    bank = mat('#8b6337', rough=.95, bump=.5, scale=9); stone = mat('#d7cfbd', cobble=('#8e8471', 3.6), **STONE)
    earth = mat('#e3b46a', rough=.95, bump=.25, scale=7); rim = mat('#a97838', rough=.95, bump=.4, scale=10)
    plank = mat('#c98546', rough=.6, vary=.16, grain=3); post = mat('#80492a', rough=.6, grain=3, vary=.1)
    grey = mat('#a9a79e', vary=.16, **STONE)
    river = bez((-.05, 3.3), (.05, -3.3), (0, 0), 80)
    p = [(x + .07 * math.sin(y * 2.1), y) for x, y in river[0]]; river = (p, river[1])
    obj(sweep(river, [(-.86, 0), (-.72, .05), (-.55, .035), (-.5, .0), (.5, .0), (.55, .035), (.72, .05), (.86, 0)], 0, .05, 1), bank)
    obj(sweep(river, [(-.6, .03), (.6, .03)], 0), water)
    for k in range(64):
        s = k % 2 * 2 - 1; y = 3 - k * .094
        obj(rock(k % 7), grey, (s * R.uniform(.56, .74) + .07 * math.sin(y * 2.1), y, .02), R.uniform(0, TAU), R.uniform(.05, .13))
    for a, c, cv in B.curves(.05):
        obj(sweep(cv, [(-.2, 0), (-.165, .03), (.165, .03), (.2, 0)], .25, .02, a * 31 + c), rim)
        obj(sweep(cv, [(-.15, .031), (-.1, .042), (.1, .042), (.15, .031)], .25, .014, a * 31 + c), earth)
        for x, y, t, _ in along(cv, .27, .5):
            if abs(x) > .75 and R.random() < .8:
                s = R.choice((-1, 1)) * R.uniform(.17, .22)
                obj(rock(R.randrange(7)), grey, (x - math.sin(t) * s, y + math.cos(t) * s, .02), R.uniform(0, 6), R.uniform(.025, .055))
    for i in B.plain:
        x, y = B.xy[i]
        if abs(x) < .3:  # a bridge
            for k in range(13):
                obj(block(.135, 1.12, .07, .02), plank, ((k - 6) * .146, y, .09))
            for s in (-1, 1):
                obj(block(1.98, .09, .07, .03), post, (0, y + s * .55, .2))
                for k in (-.94, -.47, 0, .47, .94):
                    obj(block(.12, .12, .3, .03), post, (k, y + s * .55, .02))
            pad((x, y), stone, .88, .24)
        else:
            pad((x, y), stone)
    wood = mat('#a86232', rough=.6, grain=2.2, vary=.1); wall = mat('#e9e2d2', vary=.05, **STONE)
    for i in B.special:  # drum towers
        x, y = B.xy[i]
        obj(solid(rrect(1.02, 1.02, .14), bevel(.1, .03)), stone, (x, y, 0)); obj(block(.86, .86, .2, .06), wood, (x, y, 0))
        for k in range(5):
            obj(block(.155, .8, .03, .01), wood, (x + (k - 2) * .163, y, .2))
        for s in (-1, 1):
            for k in range(4):
                for u, v in ((k * .29 - .435, s * .435), (s * .435, k * .29 - .435))[:1 if k in (0, 3) else 2]:
                    obj(block(.2, .2, .36 if k in (0, 3) else .28, .035), wall, (x + u, y + v, 0))
    for i, h in enumerate(B.home):
        if h >= 0:
            x, y = B.xy[i]
            obj(drum(.78, .035, .02), bank, (x, y, 0)); obj(drum(.71, .04, .01), water, (x, y, 0)); plinth((x, y), stone, wall, .48)


def ribbon(B):
    white = mat('#dcd6f2', rough=.3, coat=.4); lilac = mat('#8f7bd0', rough=.4); gold = mat('#ffc84a', rough=.22, metal=.75)
    waffle = mat('#f2a62f', rough=.4, coat=.5); deep = mat('#d98412', rough=.5); pearl = mat('#dedaf0', rough=.3, coat=.4); inlay = mat('#c6bfe6', rough=.35, coat=.3)
    gem = mat('#ff5cae', rough=.08, coat=1, emit=.25); blue = mat('#6fd0ff', rough=.08, coat=1, emit=.2)
    colors = ['#ff6d86', '#ffab4c', '#ffe05c', '#5fdc97', '#54b9ff', '#a98bff']
    for k, c in enumerate(colors):  # the ribbon through the middle
        y = (2.5 - k) * .215; pts = [(-5.2 + j * .13, y + .16 * math.sin((-5.2 + j * .13) * .604)) for j in range(81)]
        d = [0]
        for j in range(80):
            d.append(d[-1] + math.dist(pts[j], pts[j + 1]))
        obj(sweep((pts, d), [(-.108, 0), (-.095, .03), (.095, .03), (.108, 0)], 0), mat(c, rough=.3, coat=.5))
    bend = lambda a, c, mx, my, L: .2 if abs(my) > 1.8 else .13
    for a, c, cv in B.curves(pick=bend):
        obj(sweep(cv, [(-.2, 0), (-.2, .07), (-.17, .1), (.17, .1), (.2, .07), (.2, 0)], .2), lilac)
        for s in (-1, 1):
            rail(cv, s * .165, .12, .032, white, .5)
        for x, y, t, w in along(cv, .13, .4):
            obj(block(w * .74, .27, .05, .015), white, (x, y, .075), t)
    for i in B.plain:
        x, y = B.xy[i]
        obj(solid(rrect(.98, .98, .24), bevel(.14, .05)), pearl, (x, y, 0)); obj(block(.8, .8, .16, .1), deep, (x, y, 0))
        for u in range(5):
            for v in range(5):
                if (u in (0, 4)) + (v in (0, 4)) < 2:
                    obj(block(.128, .128, .05, .025), waffle, (x + (u - 2) * .15, y + (v - 2) * .15, .15))
    for k, i in enumerate(B.special):
        x, y = B.xy[i]
        obj(solid(rrect(1.06, 1.06, .2), bevel(.16, .05)), pearl, (x, y, 0)); obj(solid(rrect(.94, .94, .16), bevel(.19, .02)), gold, (x, y, 0))
        obj(solid(rrect(.86, .86, .12), bevel(.21, .03)), pearl, (x, y, 0))
        for u in (-1, 1):
            for v in (-1, 1):
                obj(ball(.1), gold, (x + u * .47, y + v * .47, .16)); obj(ball(.068), gem if k in (0, 3) else blue, (x + u * .47, y + v * .47, .24))
        obj(solid(rrect(.7, .7, .1), bevel(.225, .015)), inlay, (x, y, 0)); obj(star(.27, .035), gold, (x, y, .222))
    for i, h in enumerate(B.home):
        if h >= 0:
            x, y = B.xy[i]
            for k in range(11):
                q = TAU * k / 11; obj(ball(1, .5), white, (x + .56 * math.cos(q), y + .56 * math.sin(q), .02), 0, .2 + .04 * (k % 3))
            plinth((x, y), pearl, gold, .5)


def ember(B):
    lava = cells('#e63c06', '#ffd84f', glow=1, size=2.2, width=.062, warp=.9, name='lava')
    crust = mat('#4a2c30', bump=.6, rough=.9, scale=5, vary=.2); clay = mat('#c9563c', cobble=('#7c2b22', 3.3), **STONE)
    flag = mat('#e0a468', vary=.13, rough=.85, bump=.3, scale=8); bed = mat('#6d3a2a', rough=.95, bump=.4)
    plank = mat('#7a4a2e', rough=.7, vary=.2, grain=3); rope = mat('#d2a563', rough=.9); post = mat('#96603a', rough=.65, vary=.1, grain=3)
    for cx, cy in ((2.08, 1.03), (-2.08, -1.03)):  # the two craters, under D and L
        rnd = random.Random(4); lobes = [(rnd.uniform(-.05, .05), rnd.uniform(0, TAU), k) for k in range(2, 9)]
        s = 1 if cx > 0 else -1

        def shore(i, s=s):
            out = []
            for k in range(90):
                a = TAU * k / 90; wob = 1 + sum(p * math.sin(j * a + q) for p, q, j in lobes)
                x, y = math.copysign(abs(math.cos(a)) ** .6, math.cos(a)) * (1.72 * wob - i), math.copysign(abs(math.sin(a)) ** .6, math.sin(a)) * (.74 * wob - i)
                out.append((x * s, y * s))
            return out
        obj(solid(shore, [(-.13, 0), (-.06, .07), (.0, .06), (.05, .012), (.2, .012)], cap=False), crust, (cx, cy, 0))
        obj(solid(shore, [(.02, .005), (.03, .02)]), lava, (cx, cy, 0))
        edge = shore(-.05)
        for k in range(0, 90, 2):
            x, y = edge[k]
            obj(rock(k % 7), crust, (cx + x * R.uniform(.97, 1.03), cy + y * R.uniform(.96, 1.05), .02), R.uniform(0, 6), R.uniform(.07, .16))
    for a, c, cv in B.curves(.0):
        bridge = a in B.special or c in B.special
        if bridge:
            for s in (-1, 1):
                rail(cv, s * .19, .15, .018, rope, .5)
            for x, y, t, w in along(cv, .125, .4):
                obj(block(w * .8, .42 + R.uniform(-.03, .03), .05, .015), plank, (x, y, .09), t + R.uniform(-.04, .04))
            for at in (.56,):
                p = list(along(cv, 1, at, 24))
                for x, y, t, _ in (p[0], p[-1]):
                    for s in (-.21, .21):
                        obj(drum(.055, .26, .02, 16), post, (x - math.sin(t) * s, y + math.cos(t) * s, 0))
        else:
            obj(sweep(cv, [(-.21, 0), (-.18, .025), (.18, .025), (.21, 0)], .25, .02, a * 17 + c), bed)
            for x, y, t, w in along(cv, .21, .4):
                k = R.uniform(-.05, .05)
                for s in (-1, 1):
                    d = .16 + s * k; o = s * (.16 - d / 2 + .003) + (0)
                    obj(block(w * .86, d * .95, .05, .025), flag, (x - math.sin(t) * (s * .085 + k / 2), y + math.cos(t) * (s * .085 + k / 2), .015), t + R.uniform(-.05, .05))
    for i in B.plain:
        pad(B.xy[i], clay, .94)
    for i in B.special:
        x, y = B.xy[i]
        for s in (-1, 1):
            obj(block(1.12, .12, .1, .03), post, (x, y + s * .36, .05))
        for k in range(6):
            obj(block(.158, 1.06 + R.uniform(-.05, .05), .07, .02), plank, (x + (k - 2.5) * .17, y, .13), R.uniform(-.015, .015))
        for u in (-1, 1):
            for v in (-1, 1):
                obj(drum(.085, .36, .025, 18), post, (x + u * .53, y + v * .5, 0)); obj(tube(ring(.105, 20), .025, 8), rope, (x + u * .53, y + v * .5, .24))
    for i, h in enumerate(B.home):
        if h >= 0:
            plinth(B.xy[i], mat('#8a4b34', **STONE), mat('#d79a5b', cobble=('#8a4b34', 4), **STONE), .54)


def lantern(B):
    slab = mat('#a9b9cf', cobble=('#56657f', 3.4), **STONE); cob = mat('#8d8ea6', vary=.17, rough=.8, bump=.3, scale=9)
    bed = mat('#33344c', rough=.95, bump=.4); skin = mat('#ee6a12', rough=.35, coat=.4); flesh = mat('#ffb45a', rough=.5); stem = mat('#6f8f3a', rough=.7)
    glow = mat('#ffc23d', emit=.75); ember = mat('#f08a1c', emit=.45); leaf = mat('#5b8a45', rough=.6)
    def bend(a, c, mx, my, L):
        pair = {tag(a), tag(c)}
        return -.2 if pair in ({'B', 'G'}, {'K', 'P'}) else .05 if abs(my) > .4 else 0
    for a, c, cv in B.curves(pick=bend):
        obj(sweep(cv, [(-.21, 0), (-.18, .02), (.18, .02), (.21, 0)], .25, .02, a * 13 + c), bed)
        for x, y, t, w in along(cv, .135, .36):
            n = R.choice((2, 3, 3)); cut = [R.uniform(.8, 1.2) for _ in range(n)]; k = .36 / sum(cut); s = -.18
            for q in cut:
                d = q * k; o = s + d / 2; s += d
                obj(block(.12, round(d * .9, 2), .05, .035), cob, (x - math.sin(t) * o, y + math.cos(t) * o, .012), t + R.uniform(-.14, .14), (w / .135 * R.uniform(.9, 1), 1, R.uniform(.8, 1.2)))
    for i in B.plain:
        pad(B.xy[i], slab, .9, .12, .17)
    def gourd(at, r, h, hole, squash=1):
        # A ribbed shell, open at the top when hole is set.
        v = []; rows = 18; n = 160; stop = math.acos(hole / r) if hole else 1.5
        for q in range(rows + 1):
            e = -.7 + q / rows * (stop + .7)
            for k in range(n):
                t = TAU * k / n; rib = 1 - .1 * (1 - abs(math.sin(t * 6)) ** .55) * math.cos(e) ** .5
                rad = r * math.cos(e) * rib; v.append((rad * math.cos(t), rad * math.sin(t), h * (.64 + math.sin(e)) * (rib if e > 0 else 1)))
        f = [(q * n + k, q * n + (k + 1) % n, (q + 1) * n + (k + 1) % n, (q + 1) * n + k) for q in range(rows) for k in range(n)]
        obj(mesh(v, f, 70), skin, at)
        return h * (.64 + math.sin(stop))
    for i in B.special:  # pumpkins with the lid cut off and set beside them
        x, y = B.xy[i]; z = gourd((x, y, 0), .62, .3, .36)
        obj(tube(ring(.385), .03, 10), flesh, (x, y, z - .05)); obj(drum(.35, z - .06, .01), ember, (x, y, 0)); obj(drum(.24, z - .05, .01), glow, (x, y, 0))
        u, w = x + .5, y - .42 if y > 0 else y + .42
        top = gourd((u, w, .16), .2, .1, 0)
        for k in range(4):
            obj(drum(.05 - k * .007, .05, .01, 10), stem, (u + k * .022, w + k * .012, .16 + top - .02 + k * .04))
        obj(ball(1, .25), leaf, (u - .12, w - .15, .16), .7, (.12, .07, .1))
    for i, h in enumerate(B.home):
        if h >= 0:
            plinth(B.xy[i], mat('#4c566e', **STONE), slab, .52)


def castaway(B):
    sand = mat('#f6d694', rough=.95, bump=.3, scale=10); wet = mat('#c79a5b', rough=.6); foam = mat('#d9fbff', rough=.5, emit=.12)
    grass = mat('#7cb83a', rough=.95, bump=.8, scale=16); turf = mat('#4d8427', rough=.95, bump=.6, scale=14)
    plank = mat('#c57a45', rough=.65, vary=.2, grain=3); post = mat('#7d4727', rough=.65, vary=.1, grain=3); rope = mat('#f0d9a4', rough=.9)
    grey = mat('#b06a4c', vary=.2, **STONE); trunk = mat('#a5713f', rough=.8, vary=.1); frond = mat('#3f9d3a', rough=.5, vary=.2, coat=.2)
    def bend(a, c, mx, my, L):
        return {'FL': -.06, 'EG': .08, 'CE': -.08, 'CF': -.1, 'LN': .2, 'JL': .05, 'KO': .06}.get(''.join(sorted((tag(a), tag(c)))), .03)
    for a, c, cv in B.curves(pick=bend):
        clear = .62 if {tag(a), tag(c)} == {'F', 'L'} else .42
        for s in (-1, 1):
            rail(cv, s * .11, .075, .025, post, clear)
        for x, y, t, w in along(cv, .115, clear):
            obj(block(w * .8, .36 + R.uniform(-.035, .035), .05, .015), plank, (x, y, .1), t + R.uniform(-.05, .05))
        for x, y, t, _ in along(cv, .62, .6):
            for s in (-.2, .2):
                obj(drum(.042, .24, .012, 14), post, (x - math.sin(t) * s, y + math.cos(t) * s, 0))
    def shore(seed, r):
        q = random.Random(seed); w = [(q.uniform(-.022, .022), q.uniform(0, TAU), k) for k in range(2, 7)]
        return lambda i: [((r * (1 + sum(p * math.sin(k * a + o) for p, o, k in w)) - i) * math.cos(a), (r * (1 + sum(p * math.sin(k * a + o) for p, o, k in w)) - i) * math.sin(a)) for a in (TAU * j / 64 for j in range(64))]
    for i, (x, y) in enumerate(B.xy):
        big = .1 if B.home[i] >= 0 else 0; f = shore(i, .69 + big)
        obj(solid(f, [(-.07, .004), (-.05, .012), (.0, .012)]), foam, (x, y, 0))
        obj(solid(f, [(0, 0), (.03, .03), (.07, .035)]), wet, (x, y, 0)); obj(solid(f, [(.04, .02), (.09, .07), (.15, .09), (.3, .095)]), sand, (x, y, 0))
        if B.home[i] < 0:
            obj(solid(rrect(.9, .9, .24), [(0, .05), (.0, .1), (.03, .14)]), turf, (x, y, 0)); obj(solid(rrect(.84, .84, .22), bevel(.17, .04)), grass, (x, y, 0))
            for k in range(3):
                q = R.uniform(0, TAU); obj(rock(k + i % 4), grey, (x + .57 * math.cos(q), y + .57 * math.sin(q), .06), q, R.uniform(.04, .09))
        else:
            for k in range(8):
                obj(block(.15, 1.06, .06, .02), plank, (x + (k - 3.5) * .16, y, .1))
            for u in (-1, 1):
                for v in (-1, 1):
                    obj(drum(.06, .26, .02, 16), post, (x + u * .58, y + v * .5, 0))
    for i, q in ((12, 4.3), (13, 4.3), (4, 5.2), (8, 1.9)):  # palms lean out over the water
        x, y = B.xy[i]; x += .6 * math.cos(q); y += .6 * math.sin(q)
        for k in range(6):
            obj(drum(.05 - k * .004, .1, .01, 12), trunk, (x + math.cos(q) * k * .025, y + math.sin(q) * k * .025, k * .085))
        for k in range(9):
            a = TAU * k / 9 + i; v, fa = [], []
            for j in range(8):
                g = j / 7; w = (.07 if j % 2 else .045) * math.sin(math.pi * min(1, g * .9 + .1)) + .004; d = g * (.42 if k % 2 else .35); z = .6 + .1 * math.sin(g * 2.6) - g * g * .16
                v += [(d, -w, z - .03), (d, 0, z), (d, w, z - .03)]
            for j in range(7):
                fa += [(j * 3, j * 3 + 1, j * 3 + 4, j * 3 + 3), (j * 3 + 1, j * 3 + 2, j * 3 + 5, j * 3 + 4)]
            obj(mesh(v, fa, 20), frond, (x + math.cos(q) * .15, y + math.sin(q) * .15, 0), a)


def gulch(B):
    tie = mat('#8a5230', rough=.75, vary=.18, grain=3); steel = mat('#d5d9e0', rough=.25, metal=.85); gravel = mat('#c08546', rough=.95, bump=.8, scale=22)
    slab = mat('#e9cf9d', cobble=('#a8783f', 3.1), **STONE); deck = mat('#b46f3a', rough=.6, vary=.14, grain=3); post = mat('#6d3c22', rough=.65, grain=3)
    cloth = mat('#4f9a4c', rough=.8); grey = mat('#c98d58', vary=.15, **STONE); brass = mat('#f3bd4a', rough=.3, metal=.8)
    for a, c, cv in B.curves(0):
        obj(sweep(cv, [(-.22, 0), (-.17, .03), (.17, .03), (.22, 0)], .25, .02, a * 7 + c), gravel)
        for x, y, t, w in along(cv, .165, .4):
            obj(block(.085, .38, .045, .015), tie, (x, y, .02), t + R.uniform(-.03, .03))
        for s in (-1, 1):
            obj(sweep(cv, [(s * .105 - .02, .05), (s * .105 - .02, .095), (s * .105 + .02, .095), (s * .105 + .02, .05)], .3), steel)
    for i in B.plain:
        pad(B.xy[i], slab)
        x, y = B.xy[i]
        for k in range(3):
            q = R.uniform(0, TAU); obj(rock(k), grey, (x + .58 * math.cos(q), y + .56 * math.sin(q), 0), q, R.uniform(.03, .07))
    for i in B.special:  # lookout decks
        x, y = B.xy[i]
        for u in (-1, 1):
            obj(block(.09, 1.08, .28, .02), post, (x + u * .49, y, 0)); obj(block(1.08, .09, .28, .02), post, (x, y + u * .49, 0))
        for k in range(6):
            obj(block(.145, .94, .06, .015), deck, (x + (k - 2.5) * .152, y, .16))
        for u in (-1, 1):
            for v in (-1, 1):
                obj(block(.17, .17, .4, .03), post, (x + u * .49, y + v * .49, 0)); obj(ball(.05), brass, (x + u * .49, y + v * .49, .42))
        for k in range(3):
            obj(block(.2, .1, .02, .01), cloth, (x + (k - 1) * .24, y + .49, .28))
    for i, h in enumerate(B.home):
        if h >= 0:
            plinth(B.xy[i], mat('#a8703a', **STONE), slab, .54)


def splash(B):
    foam = mat('#ffffff', rough=.35, coat=.3); aqua = mat('#7fe3f5', rough=.3, coat=.5); gum = mat('#33405f', rough=.35, coat=.4)
    orange = mat('#ff8a1f', rough=.25, coat=.7); white = mat('#fffaf2', rough=.25, coat=.7); mesh_ = mat('#bff3ff', rough=.35, coat=.4)
    tints = [mat(c, rough=.25, coat=.7) for c in ('#ff5d7a', '#ffd23f', '#2fc48d', '#8d6bff')]; ripple = mat('#dffaff', rough=.4, emit=.1)
    for a, c, cv in B.curves(.05):
        for k, (x, y, t, w) in enumerate(along(cv, .155, .4)):
            obj(block(w * .98, .36, .1, .05, .045), foam if k % 2 else aqua, (x, y, .02), t)
    tube_ = lambda r: tube(ring(r), .145, 16)
    for k, i in enumerate(B.plain):
        x, y = B.xy[i]; tint = tints[min(k, len(B.plain) - 1 - k) % 4]
        obj(drum(.56, .006, .002), ripple, (x, y, 0)); obj(drum(.4, .1, .02), mesh_, (x, y, 0)); obj(tube_(.52), tint, (x, y, .0))
        for j in range(6):  # white stripes: thin slices of a slightly fatter ring
            a0 = TAU * j / 6; n = 5; v, f = [], []; m = 14
            for q in range(n + 1):
                a = a0 + q * .055
                for z in range(m):
                    e = TAU * z / m; rr = .375 + .15 * math.cos(e); v.append((rr * math.cos(a), rr * math.sin(a), .145 + .15 * math.sin(e)))
            f = [(q * m + z, q * m + (z + 1) % m, (q + 1) * m + (z + 1) % m, (q + 1) * m + z) for q in range(n) for z in range(m)]
            obj(mesh(v, f, 60), white, (x, y, 0))
    for i in B.special:  # striped square buoys guard the gates
        x, y = B.xy[i]
        obj(solid(rrect(1.12, 1.12, .3), [(0, 0), (.01, .005)]), ripple, (x, y, 0)); obj(block(.84, .84, .1, .1), mesh_, (x, y, 0))
        smooth = rrect(1.06, 1.06, .3, 10)

        def shape(i):  # cut the straight sides up, so they can carry stripes
            p = smooth(i); out = []
            for k, a in enumerate(p):
                b = p[(k + 1) % len(p)]; n = 8 if k % 11 == 10 else 1
                out += [(a[0] + (b[0] - a[0]) * j / n, a[1] + (b[1] - a[1]) * j / n) for j in range(n)]
            return out
        me = tube(shape, .13, 16); o = obj(me, None, (x, y, 0))
        me.materials.append(orange); me.materials.append(white)
        for f in me.polygons:
            u, v = abs(f.center.x), abs(f.center.y); f.material_index = int(.055 < min(u, v) < .2)
    for i, h in enumerate(B.home):
        if h >= 0:
            x, y = B.xy[i]
            obj(drum(.74, .006, .002), ripple, (x, y, 0)); obj(tube(ring(.68), .13, 16), white, (x, y, 0)); obj(drum(.58, .16, .05), aqua, (x, y, 0))


def orbit(B):
    steel = mat('#56628a', rough=.35, metal=.6); dark = mat('#222a47', rough=.5, metal=.3); lamp = mat('#46e2ff', emit=1.6); violet = mat('#a679ff', emit=1.1)
    plate = mat('#e7ecf8', rough=.35, coat=.5); inset = mat('#aebbd8', rough=.4, metal=.2); shield = mat('#3fd0f2', emit=.75); hot = mat('#b9f3ff', emit=.5)
    gold = mat('#ffb638', rough=.3, metal=.5)
    beam = [(0, 3.2), (0, -3.2)]; cv = bez(*beam)
    obj(sweep(cv, [(-.3, 0), (-.27, .03), (.27, .03), (.3, 0)], 0), dark); obj(sweep(cv, [(-.1, .035), (.1, .035)], 0), lamp); obj(sweep(cv, [(-.035, .04), (.035, .04)], 0), hot)
    for a, c, cv in B.curves(0):
        obj(sweep(cv, [(-.2, 0), (-.2, .05), (-.17, .075), (.17, .075), (.2, .05), (.2, 0)], .2), steel)
        obj(sweep(cv, [(-.135, .076), (-.135, .08), (.135, .08), (.135, .076)], .2), dark)
        for s in (-1, 1):
            rail(cv, s * .165, .08, .016, violet, .3)
        # Chevrons run away from the middle, so they read the same for both teams.
        p, q = B.xy[a], B.xy[c]; flip = math.pi if abs(p[0]) < abs(q[0]) else 0
        for x, y, t, w in along(cv, .2, .46):
            t += flip; ch = mesh([(u, v, z) for z in (.08, .095) for u, v in ((.05, 0), (-.035, .1), (-.085, .1), (0, 0), (-.085, -.1), (-.035, -.1))],
                [(6, 7, 8, 9), (6, 9, 10, 11), (0, 1, 7, 6), (0, 5, 11, 6)], 10)
            obj(ch, lamp, (x, y, 0), t)
    for i in B.plain:
        x, y = B.xy[i]
        obj(solid(rrect(.96, .96, .2), bevel(.12, .03)), steel, (x, y, 0)); obj(solid(rrect(.88, .88, .17), bevel(.16, .03)), plate, (x, y, 0)); obj(solid(rrect(.68, .68, .12), bevel(.172, .012)), inset, (x, y, 0))
        for u in (-1, 1):
            for v in (-1, 1):
                obj(drum(.035, .185, .01, 14), steel, (x + u * .345, y + v * .345, 0))
    for i in B.special:
        x, y = B.xy[i]
        obj(solid(rrect(1.1, 1.1, .24), bevel(.12, .04)), steel, (x, y, 0)); obj(solid(rrect(.98, .98, .2), bevel(.17, .03)), shield, (x, y, 0)); obj(solid(rrect(.8, .8, .15), bevel(.19, .03)), hot, (x, y, 0))
        for u in (-1, 1):
            for v in (-1, 1):
                obj(block(.2, .2, .23, .05), gold, (x + u * .48, y + v * .48, 0), TAU / 8)
    for i, h in enumerate(B.home):
        if h >= 0:
            x, y = B.xy[i]; plinth((x, y), dark, steel, .54); obj(tube(ring(.6), .03, 8), lamp, (x, y, .05))


tag = lambda i: chr(65 + i)
BUILD = [willow, ribbon, ember, lantern, castaway, gulch, splash, orbit]
LIGHT = [{}, dict(sky=.68), dict(sky=.55, sun=2.2, shade='#ffe2d0'), dict(sky=.7, sun=2.0, tint='#e9f0ff', shade='#c9d4ff'), {}, dict(sky=.6), dict(sky=.68), dict(sky=.62, sun=2.0, tint='#f1f4ff', shade='#cfd8ff')]
# wide: as drawn. tall: a quarter turn, blue at the bottom. The two flipped views are for red on the lopsided board.
VIEW = dict(wide=0, tall=TAU / 4, wideflip=TAU / 2, tallflip=-TAU / 4)

if __name__ == '__main__':
    src, folder, out = sys.argv[1:4]
    which = [int(c) for c in (sys.argv[4] if len(sys.argv) > 4 else '01234567')]
    views = (sys.argv[5] if len(sys.argv) > 5 else 'wide,tall').split(',')
    scale = float(sys.argv[6]) if len(sys.argv) > 6 else 1; samples = int(sys.argv[7]) if len(sys.argv) > 7 else 64
    info = json.load(open(src))
    for m in which:
        reset(); ground(folder, m); BUILD[m](Board(m, info[m]))
        for v in views:
            a = -VIEW[v]
            for o in [o for o in bpy.data.objects if o.type in ('LIGHT', 'CAMERA')]:
                bpy.data.objects.remove(o)
            px, py = (2000, 1200) if v.startswith('wide') else (1200, 2000)
            studio(10, 6, int(px * scale), int(py * scale), samples, a); lights(a, **LIGHT[m])
            shoot(f'{out}/board-{m}-{v}.png'); print('done', m, v, flush=True)
