"""Small modelling kit for the Toy Box boards and forts (Blender's bpy module)."""
import math, random
import bpy, bmesh
from mathutils import Vector

R = random.Random(7)
TAU = math.tau


def lin(h, a=1):
    c = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return [x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4 for x in c] + [a]


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    MATS.clear(); MESH.clear(); R.seed(7)


# ---------------------------------------------------------------- materials
MATS, MESH = {}, {}


def mat(color, rough=.5, metal=0, coat=0, emit=0, vary=0, bump=0, scale=6, grain=0, cobble=None, name=None):
    """A painted-toy material. vary shifts each copy's brightness, grain adds wood streaks along local x,
    cobble=(grout colour, scale) draws fitted stones."""
    key = (color, rough, metal, coat, emit, vary, bump, scale, grain, cobble)
    if key in MATS:
        return MATS[key]
    m = bpy.data.materials.new(name or f'm{len(MATS)}')
    m.use_nodes = True
    t = m.node_tree
    n, l = t.nodes, t.links
    p = next(x for x in n if x.type == 'BSDF_PRINCIPLED')
    s = p.inputs
    s['Base Color'].default_value = lin(color)
    s['Roughness'].default_value = rough
    s['Metallic'].default_value = metal
    s['Coat Weight'].default_value = coat
    s['Coat Roughness'].default_value = .12
    if emit:
        s['Emission Color'].default_value = lin(color)
        s['Emission Strength'].default_value = emit
    out = None

    def mul(value, prev):
        """Multiply the running colour by a grey value."""
        x = n.new('ShaderNodeMix'); x.data_type = 'RGBA'; x.blend_type = 'MULTIPLY'; x.inputs[0].default_value = 1
        if prev:
            l.new(prev, x.inputs[6])
        else:
            x.inputs[6].default_value = lin(color)
        l.new(value, x.inputs[7])
        return x.outputs[2]

    def remap(src, lo, hi, a=0, b=1):
        r = n.new('ShaderNodeMapRange')
        for i, v in ((1, a), (2, b), (3, lo), (4, hi)):
            r.inputs[i].default_value = v
        l.new(src, r.inputs[0])
        return r.outputs[0]

    co = n.new('ShaderNodeTexCoord')
    if vary:
        o = n.new('ShaderNodeObjectInfo')
        out = mul(remap(o.outputs['Random'], 1 - vary, 1 + vary), out)
    if grain:
        mp = n.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (1.2, 14, 14)
        l.new(co.outputs['Object'], mp.inputs[0])
        w = n.new('ShaderNodeTexNoise'); w.inputs['Scale'].default_value = grain; w.inputs['Detail'].default_value = 3
        l.new(mp.outputs[0], w.inputs['Vector'])
        out = mul(remap(w.outputs[0], .62, 1.22, .3, .7), out)
    if bump:
        w = n.new('ShaderNodeTexNoise'); w.inputs['Scale'].default_value = scale; w.inputs['Detail'].default_value = 4
        l.new(co.outputs['Object'], w.inputs['Vector'])
        out = mul(remap(w.outputs[0], .8, 1.16, .3, .7), out)
        b = n.new('ShaderNodeBump'); b.inputs['Strength'].default_value = bump; b.inputs['Distance'].default_value = .03
        l.new(w.outputs[0], b.inputs['Height']); l.new(b.outputs[0], s['Normal'])
    if cobble:
        grout, size = cobble
        v = n.new('ShaderNodeTexVoronoi'); v.feature = 'DISTANCE_TO_EDGE'; v.inputs['Scale'].default_value = size
        c = n.new('ShaderNodeTexVoronoi'); c.inputs['Scale'].default_value = size
        geo = n.new('ShaderNodeNewGeometry')
        for x in (v, c):
            l.new(geo.outputs['Position'], x.inputs['Vector'])
        sep = n.new('ShaderNodeSeparateColor'); l.new(c.outputs['Color'], sep.inputs[0])
        out = mul(remap(sep.outputs[0], .84, 1.13), out)
        edge = remap(v.outputs[0], 0, 1, .015, .075)
        x = n.new('ShaderNodeMix'); x.data_type = 'RGBA'; x.inputs[6].default_value = lin(grout)
        l.new(edge, x.inputs[0]); l.new(out, x.inputs[7]); out = x.outputs[2]
        b = n.new('ShaderNodeBump'); b.inputs['Strength'].default_value = .8; b.inputs['Distance'].default_value = .04
        l.new(edge, b.inputs['Height']); l.new(b.outputs[0], s['Normal'])
    if out:
        l.new(out, s['Base Color'])
        if emit:
            l.new(out, s['Emission Color'])
    MATS[key] = m
    return m


def cells(low, high, glow=0, size=1.6, rough=.15, width=.12, warp=.5, name='cells'):
    """Water caustics or lava crust: bright lines between dark cells."""
    m = bpy.data.materials.new(name); m.use_nodes = True
    t = m.node_tree; n, l = t.nodes, t.links
    p = next(x for x in n if x.type == 'BSDF_PRINCIPLED')
    g = n.new('ShaderNodeNewGeometry'); w = n.new('ShaderNodeTexNoise'); w.inputs['Scale'].default_value = 1.7
    l.new(g.outputs['Position'], w.inputs['Vector'])
    a = n.new('ShaderNodeMix'); a.data_type = 'RGBA'; a.blend_type = 'ADD'; a.inputs[0].default_value = warp
    l.new(g.outputs['Position'], a.inputs[6]); l.new(w.outputs['Color'], a.inputs[7])
    v = n.new('ShaderNodeTexVoronoi'); v.feature = 'DISTANCE_TO_EDGE'; v.inputs['Scale'].default_value = size
    l.new(a.outputs[2], v.inputs['Vector'])
    r = n.new('ShaderNodeValToRGB'); e = r.color_ramp.elements
    e[0].position = 0; e[0].color = lin(high); e[1].position = width * 2.6; e[1].color = lin(low)
    l.new(v.outputs[0], r.inputs[0])
    if not glow:
        l.new(r.outputs[0], p.inputs['Base Color'])
    else:
        p.inputs['Base Color'].default_value = (0, 0, 0, 1)
    p.inputs['Roughness'].default_value = rough
    if glow:
        l.new(r.outputs[0], p.inputs['Emission Color']); p.inputs['Emission Strength'].default_value = glow
    return m


# ---------------------------------------------------------------- geometry
def obj(me, m, at=(0, 0, 0), rot=0, scale=1, tilt=None):
    o = bpy.data.objects.new('o', me)
    o.location = at
    o.rotation_euler = tilt or (0, 0, rot)
    o.scale = (scale,) * 3 if isinstance(scale, (int, float)) else scale
    bpy.context.scene.collection.objects.link(o)
    if m:
        if not me.materials:
            me.materials.append(m)
        o.material_slots[0].link = 'OBJECT'
        o.material_slots[0].material = m
    return o


def mesh(verts, faces, angle=35):
    me = bpy.data.meshes.new('m')
    me.from_pydata(verts, [], faces)
    me.update()
    b = bmesh.new(); b.from_mesh(me)
    bmesh.ops.recalc_face_normals(b, faces=b.faces); b.to_mesh(me); b.free()
    me.polygons.foreach_set('use_smooth', [True] * len(me.polygons))
    me.set_sharp_from_angle(angle=math.radians(angle))
    return me


def rrect(w, d, r, n=7):
    """Outline of a rounded rectangle, as a function of how far it is inset."""
    def at(i):
        a, b, c = w / 2 - i, d / 2 - i, max(.002, r - i)
        return [(sx * (a - c) + c * math.cos(q), sy * (b - c) + c * math.sin(q))
                for k, (sx, sy) in enumerate(((1, 1), (-1, 1), (-1, -1), (1, -1)))
                for q in [(k + j / n) * TAU / 4 for j in range(n + 1)]]
    return at


def ring(r, n=48, wave=0, k=0):
    return lambda i: [((r - i) * (1 + wave * math.cos(k * a)) * math.cos(a), (r - i) * (1 + wave * math.cos(k * a)) * math.sin(a))
                      for a in (TAU * j / n for j in range(n))]


def solid(shape, profile, cap=True, closed=False):
    """Rings of the outline at each (inset, height). closed joins last to first, for tubes."""
    v, f = [], []
    for inset, z in profile:
        pts = shape(inset); v += [(x, y, z) for x, y in pts]
    n = len(pts); rows = len(profile)
    for r in range(rows if closed else rows - 1):
        q = (r + 1) % rows
        f += [(r * n + j, r * n + (j + 1) % n, q * n + (j + 1) % n, q * n + j) for j in range(n)]
    if cap and not closed:
        f += [tuple(range(n))[::-1], tuple((rows - 1) * n + j for j in range(n))]
    return mesh(v, f)


def bevel(h, b, z=0, n=3):
    """Profile of a block of height h with a rounded top edge."""
    return [(0, z)] + [(b * (1 - math.cos(a)), z + h - b + b * math.sin(a)) for a in (TAU / 4 * j / n for j in range(n + 1))]


def block(w, d, h, r=.03, b=None):
    key = ('block', round(w, 3), round(d, 3), round(h, 3), r, b)
    if key not in MESH:
        MESH[key] = solid(rrect(w, d, r, 3), bevel(h, min(b or r, h * .49, w * .4, d * .4)))
    return MESH[key]


def drum(r, h, b=.03, n=40):
    key = ('drum', r, h, b, n)
    if key not in MESH:
        MESH[key] = solid(ring(r, n), bevel(h, b))
    return MESH[key]


def cone(r, h, top=0, n=40):
    key = ('cone', r, h, top, n)
    if key not in MESH:
        MESH[key] = solid(ring(r, n), [(0, 0), (.0, .02), (r - max(top, .004), h)])
    return MESH[key]


def tube(shape, r, n=12):
    """A tube following an outline: swim rings and buoys. The outline is its outer edge."""
    return solid(shape, [(r - r * math.cos(a), r + r * math.sin(a)) for a in (TAU * j / n for j in range(n))], closed=True)


def ball(r=1, squash=1, seg=24):
    key = ('ball', r, squash, seg)
    if key not in MESH:
        b = bmesh.new(); bmesh.ops.create_uvsphere(b, u_segments=seg, v_segments=seg // 2, radius=r)
        for v in b.verts:
            v.co.z *= squash
        me = bpy.data.meshes.new('b'); b.to_mesh(me); b.free()
        me.polygons.foreach_set('use_smooth', [True] * len(me.polygons)); MESH[key] = me
    return MESH[key]


def rock(seed=0):
    key = ('rock', seed)
    if key not in MESH:
        q = random.Random(seed); b = bmesh.new(); bmesh.ops.create_icosphere(b, subdivisions=2, radius=1)
        cuts = [(Vector((q.uniform(-1, 1), q.uniform(-1, 1), q.uniform(-.2, 1))).normalized(), q.uniform(.62, .86)) for _ in range(9)]
        for v in b.verts:
            for c, d in cuts:
                over = v.co.dot(c) - d
                if over > 0:
                    v.co -= c * over
            v.co.z *= .7
        me = bpy.data.meshes.new('r'); b.to_mesh(me); b.free()
        me.polygons.foreach_set('use_smooth', [True] * len(me.polygons)); me.set_sharp_from_angle(angle=.5); MESH[key] = me
    return MESH[key]


def star(r=1, h=.2, inner=.46):
    key = ('star', r, h, inner)
    if key not in MESH:
        def out(i):
            return [((r if k % 2 == 0 else r * inner) * (1 - i) * math.sin(TAU * k / 10), (r if k % 2 == 0 else r * inner) * (1 - i) * math.cos(TAU * k / 10)) for k in range(10)]
        MESH[key] = solid(out, [(0, 0), (0, h * .6), (.18, h)])
    return MESH[key]


# ---------------------------------------------------------------- paths
def bez(a, b, bend=(0, 0), n=48):
    """Points along a quadratic curve, evenly spaced: (x, y, tangent angle), and its length."""
    mx, my = (a[0] + b[0]) / 2 + bend[0], (a[1] + b[1]) / 2 + bend[1]
    p = [((1 - t) ** 2 * a[0] + 2 * t * (1 - t) * mx + t * t * b[0], (1 - t) ** 2 * a[1] + 2 * t * (1 - t) * my + t * t * b[1]) for t in (i / n for i in range(n + 1))]
    d = [0]
    for i in range(n):
        d.append(d[-1] + math.dist(p[i], p[i + 1]))
    return p, d


def along(curve, step, trim=.36, count=None):
    """Even stops along a curve, clear of the bases at both ends."""
    p, d = curve; span = d[-1] - 2 * trim
    k = count or max(1, round(span / step)); i = 0
    for j in range(k):
        at = trim + span * (j + .5) / k
        while d[i + 1] < at:
            i += 1
        f = (at - d[i]) / (d[i + 1] - d[i]); (x, y), (u, v) = p[i], p[i + 1]
        yield x + (u - x) * f, y + (v - y) * f, math.atan2(v - y, u - x), span / k


def sweep(curve, section, trim=.2, wobble=0, seed=0):
    """Pull a cross-section [(sideways, up), ...] along a curve."""
    pts = list(along(curve, .07, trim)); q = random.Random(seed); v, f = [], []
    k = len(section); drift = [q.uniform(-wobble, wobble) for _ in range(2)]
    for x, y, a, _ in pts:
        drift = [e * .6 + q.uniform(-wobble, wobble) * .6 for e in drift]
        for s, z in section:
            w = s + (drift[0] if s > 0 else drift[1] if s < 0 else 0)
            v.append((x - math.sin(a) * w, y + math.cos(a) * w, z))
    for r in range(len(pts) - 1):
        f += [(r * k + j, r * k + j + 1, (r + 1) * k + j + 1, (r + 1) * k + j) for j in range(k - 1)]
    return mesh(v, f, 50)


# ---------------------------------------------------------------- camera and light
def studio(w, h, px, py, samples, angle=0, clear=False):
    s = bpy.context.scene
    s.render.engine = 'CYCLES'; s.cycles.device = 'CPU'; s.cycles.samples = samples
    s.cycles.use_denoising = True; s.cycles.max_bounces = 5; s.cycles.caustics_reflective = s.cycles.caustics_refractive = False
    s.cycles.use_adaptive_sampling = True; s.cycles.adaptive_threshold = .03
    s.render.resolution_x, s.render.resolution_y, s.render.resolution_percentage = px, py, 100
    s.render.film_transparent = clear
    s.view_settings.view_transform = 'Standard'; s.view_settings.look = 'None'
    s.render.image_settings.file_format = 'PNG'
    s.render.image_settings.color_mode = 'RGBA' if clear else 'RGB'
    c = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); c.data.type = 'ORTHO'
    c.data.ortho_scale = max(w, h); s.collection.objects.link(c); s.camera = c
    c.location = (0, 0, 20); c.rotation_euler = (0, 0, angle)
    return c


def lights(angle=0, sun=2.3, sky=.62, tint='#fff4dc', shade='#dfe9ff', height=.66, soft=.22):
    """Sun from the viewer's upper left, whichever way up the board is shown."""
    s = bpy.context.scene
    o = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN')); s.collection.objects.link(o)
    o.data.energy = sun; o.data.angle = soft; o.data.color = lin(tint)[:3]
    o.rotation_euler = Vector((math.cos(angle + TAU * 3 / 8 + .15) * (1 - height), math.sin(angle + TAU * 3 / 8 + .15) * (1 - height), height)).to_track_quat('Z', 'Y').to_euler()
    w = bpy.data.worlds.new('w'); s.world = w; w.use_nodes = True
    bg = next(x for x in w.node_tree.nodes if x.type == 'BACKGROUND')
    bg.inputs[0].default_value = lin(shade); bg.inputs[1].default_value = sky


def shoot(path):
    bpy.context.scene.render.filepath = path
    bpy.ops.render.render(write_still=True)
