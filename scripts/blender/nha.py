"""Dựng nhà và tháp, xuất glTF nhị phân vào public/models.
Chạy: blender -b --factory-startup -P scripts/blender/nha.py [-- anh_xem_thu.png]
Toạ độ trong file theo three.js (y lên, mặt trước +z), khớp house() và tower() ở src/world/kit/buildings.ts."""
import bpy, math, os, sys
from mathutils import Vector

OUT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'public', 'models'))
C = dict(wood='#6d4932', woodDark='#4a3226', woodLight='#94694a', red='#8c3a2b', bamboo='#a8975a', thatch='#b1935a',
         thatchDark='#8f7444', tile='#a65a40', tileDark='#77402f', yin='#85604c', stone='#a59d8d', stoneLight='#c1b9a7',
         brick='#a4614a', brickDark='#7f4838', earth='#a58560', wall='#c2a077', plaster='#e2d5b8', ochre='#d6a94f',
         shutter='#4d7568', dark='#2b2521', gold='#d9b45c', lantern='#c9452f')


def mat(name):
    m = bpy.data.materials.get(name)
    if m: return m
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    m.use_backface_culling = False
    p = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    s = [int(C[name][i:i + 2], 16) / 255 for i in (1, 3, 5)]
    col = [v / 12.92 if v <= .04045 else ((v + .055) / 1.055) ** 2.4 for v in s] + [1]
    p.inputs['Base Color'].default_value = col
    p.inputs['Roughness'].default_value = .5 if name == 'gold' else .86
    if name == 'lantern':
        p.inputs['Emission Color'].default_value = col
        p.inputs['Emission Strength'].default_value = .6
    return m


class B:
    def __init__(s): s.p = {}

    def add(s, c, vs, fs):
        V, F = s.p.setdefault(c, ([], []))
        n = len(V)
        V += [(x, -z, y) for x, y, z in vs]
        F += [tuple(i + n for i in f) for f in fs]

    def box(s, w, h, d, c, x=0, y=0, z=0, top=1, bev=0):
        """y là đáy khối. top: tỉ lệ thu ở đỉnh. bev: vát mép trên."""
        rings = [(w / 2, d / 2, y)]
        if bev: rings += [(w / 2 * top, d / 2 * top, y + h - bev), (w / 2 * top - bev, d / 2 * top - bev, y + h)]
        else: rings.append((w / 2 * top, d / 2 * top, y + h))
        vs, fs = [], [(3, 2, 1, 0)]
        for a, b, yy in rings: vs += [(x - a, yy, z + b), (x + a, yy, z + b), (x + a, yy, z - b), (x - a, yy, z - b)]
        for r in range(len(rings) - 1):
            fs += [(r * 4 + i, r * 4 + (i + 1) % 4, r * 4 + 4 + (i + 1) % 4, r * 4 + 4 + i) for i in range(4)]
        k = len(vs) - 4
        s.add(c, vs, fs + [(k, k + 1, k + 2, k + 3)])

    def lathe(s, prof, c, x=0, z=0, seg=8, off=0):
        vs = [(x + r * math.sin(2 * math.pi * (i + off) / seg), y, z + r * math.cos(2 * math.pi * (i + off) / seg)) for r, y in prof for i in range(seg)]
        fs = [(j * seg + i, j * seg + (i + 1) % seg, j * seg + seg + (i + 1) % seg, j * seg + seg + i) for j in range(len(prof) - 1) for i in range(seg)]
        k = len(vs) - seg
        s.add(c, vs, fs + ([tuple(range(k, k + seg))] if prof[-1][0] > .02 else []))

    def bar(s, a, b, t, c, t2=None):
        a, b = Vector(a), Vector(b)
        d = (b - a).normalized()
        u = d.cross(Vector((0, 1, 0)) if abs(d.y) < .95 else Vector((0, 0, 1))).normalized()
        v = u.cross(d)
        vs = [q + u * (i * r / 2) + v * (j * r / 2) for q, r in ((a, t), (b, t if t2 is None else t2)) for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
        s.add(c, [tuple(q) for q in vs], [(3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)])

    def sheet(s, nu, rows, c, f):
        """rows: các cặp (v, độ nâng). f(u, v, i) với u chạy -1..1."""
        vs = []
        for v, dy in rows:
            for i in range(nu + 1):
                q = f(2 * i / nu - 1, v, i)
                vs.append((q[0], q[1] + dy, q[2]))
        n = nu + 1
        s.add(c, vs, [(j * n + i, j * n + i + 1, j * n + n + i + 1, j * n + n + i) for j in range(len(rows) - 1) for i in range(nu)])

    @staticmethod
    def rows(n, step):
        """Các lớp mái gối nhau: mép dưới mỗi lớp nhô lên rồi hụt xuống."""
        r = [(0, 0)]
        for j in range(n):
            v = (j + 1) / n
            r.append((v, step))
            if j < n - 1: r.append((v, 0))
        return r

    def hip(s, w, d, h, c, y, tw, td=0, lift=.6, ridge='tileDark', nx=20, nz=14, rib=.09, rows=None, under='woodDark', horns=True, t=.17):
        def pt(cx, cz, ex, ez, u, v, b):
            k = 1 + .05 * u ** 4 * v
            return ((cx + (ex - cx) * v) * k, y + h * (1 - v) ** 1.45 + lift * u ** 4 * v * v + b, (cz + (ez - cz) * v) * k)
        rows = rows or [(j / 4, 0) for j in range(5)]
        for g in (1, -1):
            F = lambda u, v, i, b=0: pt(u * tw / 2, g * td / 2, u * w / 2, g * d / 2, u, v, b)
            S = lambda u, v, i, b=0: pt(g * tw / 2, u * td / 2, g * w / 2, u * d / 2, u, v, b)
            for P, n in ((F, nx), (S, nz)):
                s.sheet(n, rows, c, lambda u, v, i: P(u, v, i, rib if i % 2 else 0))
                e = rows[-1][1]
                s.sheet(n, [(e, 0), (-.17, 0)], ridge, lambda u, v, i: (lambda q: (q[0], q[1] + (v if v < 0 else v + (rib if i % 2 else 0)), q[2]))(P(u, 1, i)))
                s.sheet(10 if lift > .5 else 6, [(1, -.17), (.8, -.22), (.55, -.2)] if lift > .5 else [(1, -.16), (.55, -.16)], under, P)
            for su in (1, -1):
                q = [F(su, j / 4, 0, .06) for j in range(5)]
                for a, b in zip(q, q[1:]): s.bar(a, b, t, ridge)
                a, b = Vector(q[3]), Vector(q[4])
                s.bar(b, b + (b - a).normalized() * .22 + Vector((0, .2, 0)), t, ridge, .05)
        if tw > .3 and td == 0:
            s.box(tw + .2, .34, .28, ridge, 0, y + h - .1, 0, bev=.06)
            if horns:
                for g in (1, -1):
                    s.bar((g * tw / 2, y + h, 0), (g * (tw / 2 + .22), y + h + .35, 0), .24, ridge, .18)
                    s.bar((g * (tw / 2 + .22), y + h + .35, 0), (g * (tw / 2 + .12), y + h + .62, 0), .18, ridge, .06)

    def gable(s, w, d, h, c, y, sag=0, over=0, lift=.15, ridge='tileDark', nu=16, rib=.08, rows=None, under='woodDark'):
        def f(g, u, v, b=0):
            return (u * w / 2 + u * over * (1 - v), y + h * max(0, 1 - v) ** 1.2 + sag * abs(u) ** 2.4 * (1 - v * .75) + lift * u ** 4 * v + b, g * v * d / 2)
        rows = rows or [(j / 4, 0) for j in range(5)]
        for g in (1, -1):
            s.sheet(nu, rows, c, lambda u, v, i: f(g, u, v, rib if i % 2 else 0))
            e = rows[-1][1]
            s.sheet(nu, [(e, 0), (-.16, 0)], ridge, lambda u, v, i: f(g, u, 1, v if v < 0 else v + (rib if i % 2 else 0)))
            s.sheet(8, [(0, -.16), (.5, -.16), (1, -.16)], under, lambda u, v, i: f(g, u, v))
            for su in (1, -1):
                for j in range(4): s.bar(f(g, su, j / 4), f(g, su, j / 4 + .25), .19, ridge)
        for i in range(8): s.bar(f(1, i / 4 - 1, 0, .06), f(1, i / 4 - .75, 0, .06), .24, ridge)

        def end(x, dw, y0, c2):
            """Tường hồi ôm theo đường cong của mái."""
            pts = [(x, y0, dw / 2), (x, y0, -dw / 2)]
            for k in range(-4, 5):
                v = abs(k) / 4 * dw / d
                q = f(1, abs(x) / (w / 2 + over * (1 - v)), v, -.1)
                pts.append((x, q[1], k / 4 * dw / 2))
            s.add(c2, pts, [tuple(range(len(pts)))])
        s.end = end
        return f

    def flame(s, face, e, w, h, y, dep, c):
        """Vòm hình ngọn lửa của tháp Chăm, áp lên mặt face = (sx, sz), cách tâm e."""
        half = [(.5, 0), (.62, .1), (.6, .28), (.44, .42), (.4, .56), (.22, .72), (.1, .84)]
        o = [(a * w, b * h) for a, b in half] + [(0, h)] + [(-a * w, b * h) for a, b in reversed(half)]
        n = len(o)
        sx, sz = face
        P = lambda a, b, r: (sx * r + sz * a, y + b, sz * r - sx * a)
        vs = [P(a, b, e) for a, b in o] + [P(a, b, e + dep) for a, b in o]
        s.add(c, vs, [tuple(range(n, 2 * n))] + [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)])

    def on(s, face, e, w, h, dep, c, a, y):
        """Khối áp lên một mặt tường, lệch ngang a."""
        sx, sz = face
        s.box(dep if sx else w, h, w if sx else dep, c, sx * e + sz * a, y, sz * e - sx * a)


SIDES = ((0, 1), (0, -1), (1, 0), (-1, 0))


def stilt():
    b = B()
    for px in (-3.4, 0, 3.4):
        for pz in (-1.9, 1.9):
            b.lathe([(.2, -.8), (.17, 4.2)], 'woodDark', px, pz, 8)
            b.box(.62, .14, .62, 'wood', px, 1.62, pz)
        b.box(.2, .2, 5.1, 'woodDark', px, 1.72)
    for i in range(10): b.box(.82, .2 + .02 * (i % 2), 5, 'wood' if i % 2 else 'woodLight', -3.87 + i * .86, 1.9)
    b.box(6.8, 1.9, 3.7, 'woodLight', 0, 2.12)
    for i in range(-3, 4):
        if i: b.box(.13, 1.95, 3.86, 'wood', i * 1.05, 2.12)
    for yy in (2.12, 2.95, 3.9): b.box(6.94, .1, 3.84, 'wood', 0, yy)
    b.box(1.1, 1.62, .14, 'woodDark', 0, 2.12, 1.9)
    for g in (1, -1):
        b.box(.12, 1.75, .24, 'wood', g * .6, 2.12, 1.92)
        for k in (1, -1):  # cửa sổ chấn song
            b.box(.72, .7, .1, 'woodDark', g * 2.62, 2.95, k * 1.9)
            for q in (-.2, 0, .2): b.box(.05, .7, .08, 'bamboo', g * 2.62 + q, 2.95, k * 1.96)
        for yy in (2.42, 2.75):
            b.box(8.4, .08, .08, 'bamboo', 0, yy, -2.4)
            b.box(3.4, .08, .08, 'bamboo', g * 2.5, yy, 2.4)
            b.box(.08, .08, 4.8, 'bamboo', g * 4.16, yy, 0)
        for q in (.8, 1.65, 2.5, 3.35, 4.16):
            for k in (1, -1): b.box(.09, .8, .09, 'bamboo', g * q, 2.08, k * 2.4)
    b.box(1.3, .12, .26, 'wood', 0, 3.76, 1.92)
    f = b.gable(8, 5.8, 3, 'thatch', 3.75, 1.7, 1.9, .35, 'thatchDark', 18, .05, B.rows(6, .13))
    for g in (1, -1):
        b.end(g * 3.4, 3.7, 3.9, 'wood')
        for k in (1, -1): b.bar((g * 5.5, 7.7, k * .5), (g * 6.5, 9.1, -k * .12), .13, 'woodDark', .07)
        b.bar((g * 5.8, 8.3, 0), (g * 6.7, 9.2, 0), .18, 'woodDark', .08)
        # chim đậu đầu nóc, như trên trống đồng
        b.bar((g * 4.6, 7.62, 0), (g * 4.2, 8.05, 0), .1, 'woodDark', .26)
        b.bar((g * 4.2, 8.05, 0), (g * 3.7, 7.85, 0), .26, 'woodDark', .04)
        for k in (1, -1):
            for u in (.15, .45, .75): b.bar(f(k, g * u, .62, -.2), f(k, g * u, 1, -.2), .1, 'wood')
        b.bar((g * .45, 0, 4), (g * .45, 2.1, 2.4), .13, 'wood')
    for i in range(1, 7): b.box(.95, .08, .22, 'woodLight', 0, i * .32, 4.02 - i * .245)
    return b


def thatch():
    b = B()
    b.box(7, 1, 4.8, 'earth', 0, -.75, bev=.1)
    b.box(6, 2.2, 3.6, 'wall', 0, .25)
    for px in (-3, -1, 1, 3):
        for pz in (-1.8, 1.8): b.box(.13, 2.2, .13, 'woodDark', px, .25, pz)
    for yy in (.25, 1.35): b.box(6.08, .07, 3.68, 'bamboo', 0, yy)
    for px in (-2.9, -1, 1, 2.9):
        b.lathe([(.11, .2), (.1, 1.3), (.125, 1.33), (.1, 1.36), (.1, 2.5)], 'bamboo', px, 2.25, 7)
        b.bar((px, 2.3, 1.7), (px, 2.3, 2.6), .1, 'bamboo')
    b.bar((-3.5, 2.32, 2.25), (3.5, 2.32, 2.25), .13, 'bamboo')
    b.box(1.1, 1.8, .12, 'woodDark', 0, .25, 1.8)
    for g in (1, -1):
        b.box(.1, 1.9, .2, 'bamboo', g * .6, .25, 1.84)
        b.box(1, .8, .1, 'woodDark', g * 1.95, 1.05, 1.8)
        for q in range(5): b.box(.06, .8, .08, 'bamboo', g * 1.95 - .4 + q * .2, 1.05, 1.86)
        b.box(1.15, .09, .16, 'bamboo', g * 1.95, 1.02, 1.86)
    b.hip(8, 5.9, 2.7, 'thatch', 2.15, 4.2, lift=-.1, ridge='thatchDark', nx=20, nz=16, rib=.05, rows=B.rows(6, .13), horns=False, t=.24)
    for i in range(5):
        x = -1.8 + i * .9
        for k in (1, -1): b.bar((x - .18, 5.05, k * .05), (x + .1, 4.55, k * .42), .08, 'bamboo')
    for i in range(9):
        for k in (1, -1): b.bar((-3.4 + i * .85, 2.35, k * 1.9), (-3.4 + i * .85, 1.98, k * 2.85), .08, 'bamboo')
    return b


def tile():
    b = B()
    b.box(9.6, 1.2, 6.2, 'stone', 0, -.8, bev=.08)
    b.box(9.7, .1, 6.3, 'stone', 0, .02)
    b.box(2.4, .2, .7, 'stone', 0, 0, 3.4, bev=.04)
    b.box(8.4, 2.7, 4, 'plaster', 0, .4, -.5)
    b.box(8.5, .35, 4.1, 'stone', 0, .4, -.51)
    for i in range(6):
        x = -4 + i * 1.6
        b.lathe([(.27, .4), (.27, .5), (.2, .6)], 'stone', x, 2.4, 8)
        b.lathe([(.15, .58), (.165, 1.5), (.14, 3.2)], 'red', x, 2.4, 9)
        b.box(.13, .2, 1.3, 'red', x, 2.75, 2.0)  # kẻ, bẩy đỡ hiên
        b.bar((x, 2.75, 2.4), (x, 3.02, 3.3), .13, 'red', .09)
    b.box(8.5, .22, .2, 'red', 0, 2.95, 2.4)
    b.box(8.5, .1, .14, 'red', 0, 2.62, 2.4)
    for px in (-3.2, -1.6, 0, 1.6, 3.2):  # cửa bức bàn: ván dưới, song trên
        b.box(1.4, 2.4, .08, 'woodDark', px, .4, 1.52)
        for g in (1, -1):
            b.box(.6, .95, .08, 'wood', px + g * .33, .5, 1.58)
            b.box(.42, .6, .05, 'red', px + g * .33, .67, 1.63)
            for q in (-.22, 0, .22): b.box(.06, .85, .07, 'wood', px + g * .33 + q, 1.5, 1.58)
        b.box(1.4, .12, .13, 'wood', px, 2.4, 1.58)
    for g in (1, -1): b.box(.08, .8, .8, 'woodDark', g * 4.2, 1.5, -.5)
    b.hip(11, 7.6, 2.8, 'tile', 3, 5.4, lift=.75, ridge='woodDark', nx=32, nz=22, rib=.1, rows=B.rows(4, .05))
    return b


def shop():
    b = B()
    b.box(6, .9, 7, 'stone', 0, -.7, bev=.05)
    b.box(5.6, 5.2, 6.4, 'ochre', 0, .2)
    b.box(5.68, .4, 6.48, 'stone', 0, .2)
    for g in (1, -1):
        b.box(.36, 5.1, .2, 'ochre', g * 2.62, .2, 3.26)
        b.box(.46, .16, .28, 'stone', g * 2.62, 3.1, 3.28)
        for yy in (3.05, 5.2): b.box(.12, .12, 6.4, 'stone', g * 2.82, yy)
    b.box(4.9, 2.3, .14, 'wood', 0, .2, 3.22)
    for i in range(13):
        if abs(i - 6) > 1: b.box(.32, 2.1, .08, 'wood', -2.28 + i * .38, .25, 3.3)
    b.box(1.2, 2.0, .06, 'shutter', 0, .2, 3.3)
    for g in (1, -1): b.box(.1, 2.15, .2, 'wood', g * .64, .2, 3.32)
    b.box(5, .14, .22, 'wood', 0, 2.35, 3.32)
    b.sheet(20, [(0, 0), (.5, .05), (.5, 0), (1, .05)], 'yin', lambda u, v, i: (u * 3, 3.2 - v * .65 + (.08 if i % 2 else 0), 3.2 + v * 1.3))
    b.sheet(1, [(0, -.1), (1, -.1)], 'wood', lambda u, v, i: (u * 3, 3.2 - v * .65, 3.2 + v * 1.3))
    b.sheet(20, [(0, 0), (1, 0)], 'yin', lambda u, v, i: (u * 3, 2.6 - v * .14 + (.08 if i % 2 and not v else 0), 4.5))
    for g in (1, -1): b.bar((g * 2.5, 2.2, 3.3), (g * 2.5, 2.55, 4.3), .1, 'wood')
    b.box(2.5, .58, .08, 'wood', 0, 2.56, 3.42)
    b.box(2.3, .42, .08, 'lantern', 0, 2.64, 3.46)
    b.box(5.2, .12, .9, 'wood', 0, 3.4, 3.5)
    for i in range(14): b.box(.07, .7, .07, 'wood', -2.5 + i * 5 / 13, 3.5, 3.9)
    for yy in (3.62, 4.2): b.box(5.2, .08, .11, 'wood', 0, yy, 3.9)
    for px in (-1.6, 0, 1.6):
        b.box(.7, 1.5, .06, 'wood', px, 3.55, 3.22)
        for g in (1, -1):
            b.box(.36, 1.5, .08, 'shutter', px + g * .2, 3.55, 3.27)
            for q in range(5): b.box(.28, .05, .05, 'shutter', px + g * .2, 3.7 + q * .27, 3.33)
        b.box(1.1, .12, .2, 'stone', px, 5.08, 3.26)
    b.gable(6.2, 8.4, 2, 'yin', 5.2, nu=26, rib=.09, rows=B.rows(4, .05), under='wood', ridge='wood')
    for g in (1, -1):
        b.end(g * 2.8, 6.4, 5.35, 'ochre')
        b.box(.06, .5, .5, 'shutter', g * 2.82, 5.9, 0)
        b.bar((g * 1.9, 3.2, 4.3), (g * 1.9, 2.9, 4.3), .04, 'wood')
        b.lathe([(.1, 2.42), (.24, 2.53), (.28, 2.7), (.24, 2.87), (.1, 2.98)], 'lantern', g * 1.9, 4.3, 10)
        b.bar((g * 1.9, 2.42, 4.3), (g * 1.9, 2.18, 4.3), .06, 'lantern')
    return b


def cham():
    b = B()
    b.box(7.6, 1.1, 7.6, 'brickDark', 0, -.4, bev=.06)
    b.box(7.3, .14, 7.3, 'brick', 0, .68)
    b.box(6.8, .4, 6.8, 'stone', 0, .8, bev=.08)
    y, w, h = 1.2, 5.6, 4.6
    for t in range(4):
        b.box(w, h, w, 'brick', 0, y, top=.95)
        for i, (g, k) in enumerate(((.34, .05), (.2, .05), (.1, .04))):  # gờ chân tường
            b.box(w + g, h * k, w + g, 'brickDark' if i == 1 else 'brick', 0, y + h * (0, .05, .1)[i])
        n = 9 if t == 0 else 4
        for i in range(n):  # hàng gạch
            yy = y + h * (.2 + .62 * i / n)
            ww = w * (1 - .05 * (yy - y) / h) + .05
            b.box(ww, .05, ww, 'brickDark', 0, yy)
        for i in range(3): b.box(w * .95 + .14 * (i + 1), h * .045, w * .95 + .14 * (i + 1), ('brick', 'brickDark', 'brick')[i], 0, y + h * (.86 + .046 * i))
        pil = w * .12
        for s in SIDES:
            for k in (-.44, -.24, .24, .44):
                b.on(s, w / 2, pil, h, .3, 'brick', k * w, y)
                b.on(s, w / 2 + .1, pil * .4, h * .66, .16, 'brickDark', k * w, y + h * .16)
                for yy, hh in ((0, .13), (.84, .06)): b.on(s, w / 2, pil * 1.2, h * hh, .42, 'brickDark', k * w, y + h * yy)
            dw, e = w * .3, w / 2
            for g in (1, -1): b.on(s, e + .15, dw * .22, h * .56, .46, 'brick', g * dw * .42, y)
            b.on(s, e + .12, dw * .66, h * .56, .1, 'dark' if t == 0 and s == (0, 1) else 'brickDark', 0, y)
            if t or s != (0, 1):  # cửa giả: thân người đá đơn giản hoá thành phiến
                b.on(s, e + .2, dw * .24, h * .42, .12, 'stone', 0, y + h * .04)
            b.on(s, e + .15, dw * 1.2, h * .05, .56, 'stone', 0, y + h * .54)
            b.flame(s, e, dw * 1.12, h * .38, y + h * .59, .36, 'brickDark')
            b.flame(s, e + .3, dw * .72, h * .26, y + h * .61, .14, 'brick')
        y += h
        b.box(w + .5, .22, w + .5, 'brickDark', 0, y)
        b.box(w + .8, .22, w + .8, 'stone', 0, y + .22, bev=.06)
        y += .44
        q = w * .13
        for sx in (1, -1):
            for sz in (1, -1):
                X, Z = sx * w * .47, sz * w * .47
                b.box(q, h * .2, q, 'brick', X, y, Z)
                b.box(q * 1.3, h * .03, q * 1.3, 'stone', X, y + h * .17, Z)
                b.lathe([(w * .095, y + h * .2), (w * .075, y + h * .3), (w * .03, y + h * .38), (.01, y + h * .45)], 'brickDark', X, Z, 6)
        w *= .72
        h *= .72 if t else .5
    b.lathe([(.8, y), (.85, y + .15), (.6, y + .3), (.65, y + .45), (.45, y + .6)], 'stone', seg=10)
    b.lathe([(.5, y + .6), (.62, y + .85), (.5, y + 1.3), (.2, y + 1.8), (.01, y + 2.1)], 'stone', seg=10)
    return b


def pagoda():
    b = B()
    b.box(7, 1.1, 7, 'stone', 0, -.5, bev=.06)
    b.box(6.4, .1, 6.4, 'stone', 0, .6)
    y = .7
    for t in range(7):
        w, h = 4.4 - t * .42, 2.3 - t * .14
        b.box(w, h, w, 'brick', 0, y)
        b.box(w + .3, .14, w + .3, 'stone', 0, y)
        for i in range(2): b.box(w + .15 * (i + 1), .13, w + .12 * (i + 1), 'brick', 0, y + h - .38 + .13 * i)
        for sx in (1, -1):
            for sz in (1, -1): b.box(.3, h, .3, 'stone', sx * w / 2, y, sz * w / 2)
        o, H = w * .3, h * .6
        for s in SIDES:
            b.on(s, w / 2, o, H * .72, .1, 'red' if s[1] == 1 and not t else 'dark', 0, y + .15)
            sx, sz = s  # vòm cuốn
            r = w / 2 + .05
            pts = [(o / 2 * math.cos(a * math.pi / 8), H * .72 + H * .28 * math.sin(a * math.pi / 8)) for a in range(9)]
            b.add('dark', [(sx * r + sz * p, y + .15 + q, sz * r - sx * p) for p, q in pts], [tuple(range(9))])
            for g in (1, -1): b.on(s, w / 2 + .04, .12, H * .74, .16, 'stone', g * (o / 2 + .06), y + .14)
            for i in range(0, 8, 4):
                (p, q), (p2, q2) = pts[i], pts[i + 4]
                b.bar((sx * r + sz * p, y + .19 + q, sz * r - sx * p), (sx * r + sz * p2, y + .19 + q2, sz * r - sx * p2), .11, 'stone')
        y += h
        last = t == 6
        e, tp = w + 1.7, 0 if last else w - .5
        n = 2 * round(e / .9)
        b.hip(e, e, 1.5 if last else .7, 'tile', y - .1, tp, tp, .4, 'tile', n, n, .07, [(0, 0), (.33, 0), (.66, 0), (1, 0)], 'brick', t=.15)
        for sx in (1, -1):
            for sz in (1, -1):  # chuông gió
                X, Z = sx * e * .52, sz * e * .52
                b.lathe([(.1, y - .1), (.03, y + .14)], 'gold', X, Z, 3)
        y += 1.3 if last else .4
    b.lathe([(.4, y - .1), (.42, y + .1), (.25, y + .2), (.32, y + .4)], 'stone')
    b.lathe([(.2, y + .4), (.26, y + .6), (.12, y + .75), (.2, y + .95), (.08, y + 1.1), (.13, y + 1.25), (.01, y + 2)], 'gold')
    return b


bpy.ops.wm.read_factory_settings(use_empty=True)
os.makedirs(OUT, exist_ok=True)
groups = []
for name, fn in (('house-stilt', stilt), ('house-thatch', thatch), ('house-tile', tile), ('house-shop', shop), ('tower-cham', cham), ('tower-pagoda', pagoda)):
    parts, tris, lo, hi = fn().p, 0, [1e9] * 3, [-1e9] * 3
    bpy.ops.object.select_all(action='DESELECT')
    objs = []
    for c, (vs, fs) in parts.items():
        me = bpy.data.meshes.new(f'{name}-{c}')
        me.from_pydata(vs, [], fs)
        me.materials.append(mat(c))
        me.validate()
        tris += sum(len(p.vertices) - 2 for p in me.polygons)
        for v in vs:
            for i in range(3): lo[i], hi[i] = min(lo[i], v[i]), max(hi[i], v[i])
        ob = bpy.data.objects.new(me.name, me)
        bpy.context.scene.collection.objects.link(ob)
        ob.select_set(True)
        objs.append(ob)
    path = os.path.join(OUT, name + '.glb')
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True, export_yup=True, export_apply=True, export_texcoords=False, export_animations=False)
    groups.append(objs)
    print('MODEL', name, f'{os.path.getsize(path) / 1000:.0f}KB', tris, 'tris', len(parts), 'mats', 'x', [round(lo[0], 2), round(hi[0], 2)], 'y', [round(lo[2], 2), round(hi[2], 2)], 'z', [round(-hi[1], 2), round(-lo[1], 2)])

if '--' in sys.argv:
    sc = bpy.context.scene
    for i, objs in enumerate(groups):
        for o in objs:
            o.rotation_euler.z = math.radians(-32)
            o.location = ((i % 4) * 15 if i < 4 else 62 + (i - 4) * 12, 0, 0)
            if i < 4: o.location = ((i % 2) * 16, 0, (1 - i // 2) * 12.5)
            else: o.location = (29 + (i - 4) * 11, 0, 0)
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))
    sc.collection.objects.link(cam)
    cam.data.type, cam.data.ortho_scale = 'ORTHO', 56
    cam.location, cam.rotation_euler = (19, -80, 22), (math.radians(82), 0, 0)
    sun = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN'))
    sun.data.energy, sun.rotation_euler = 3.5, (math.radians(50), math.radians(-25), 0)
    sc.collection.objects.link(sun)
    sc.world = bpy.data.worlds.new('w')
    sc.world.use_nodes = True
    bg = next(n for n in sc.world.node_tree.nodes if n.type == 'BACKGROUND')
    bg.inputs[0].default_value, bg.inputs[1].default_value = (.7, .8, .9, 1), .7
    sc.render.engine, sc.cycles.samples, sc.camera = 'CYCLES', 12, cam
    sc.cycles.max_bounces = 2
    sc.render.resolution_x, sc.render.resolution_y = 1800, 950
    sc.view_settings.view_transform = 'Standard'
    sc.render.filepath = os.path.abspath(sys.argv[sys.argv.index('--') + 1])
    bpy.ops.render.render(write_still=True)
