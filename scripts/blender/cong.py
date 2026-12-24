"""Dựng 4 cổng chính rồi xuất glTF. Chạy: blender -b --factory-startup -P scripts/blender/cong.py [-- anh.png]
Toạ độ trong tệp này giống three.js (y lên, mặt trước +z). Kích thước khớp gate() trong src/world/kit/buildings.ts."""
import bpy, math, os, sys, random
from mathutils import Vector

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
OUT = os.path.join(ROOT, 'public', 'models')
SHOT = sys.argv[sys.argv.index('--') + 1] if '--' in sys.argv else None
COL = dict(brick='#a4614a', brickD='#885040', lime='#c9c0ad', stone='#a59d8d', stoneD='#8d8576', plaster='#e2d5b8',
           tile='#a65a40', tileD='#77402f', green='#4f7f63', gold='#d9a53c', red='#8c3a2b', wood='#5c3e2b', moss='#75845a')


def lin(h):
    c = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return [x / 12.92 if x < .04045 else ((x + .055) / 1.055) ** 2.4 for x in c] + [1]


class B:
    def __init__(s, name, alias=None, lo=False):
        # lo: bớt lưới cho công trình nhiều mái, giữ tệp dưới 700 KB
        s.lo = lo
        s.name, s.alias, s.p, s.r = name, alias or {}, {}, random.Random(7)

    def add(s, m, vs, fs, smooth=False):
        V, F, S = s.p.setdefault(s.alias.get(m, m), ([], [], []))
        n = len(V)
        V += [(v[0], -v[2], v[1]) for v in vs]
        F += [[n + i for i in f] for f in fs]
        S += [smooth] * len(fs)

    def box(s, w, h, d, m, x=0, y=0, z=0, c=0.0):
        """Hộp đặt đáy tại y; c = vát cạnh trên."""
        a, b = w / 2, d / 2
        v = [(x + i * a, y, z + j * b) for i, j in ((-1, 1), (1, 1), (1, -1), (-1, -1))]
        if c:
            v += [(p[0], y + h - c, p[2]) for p in v[:4]]
            a, b = a - c, b - c
        v += [(x + i * a, y + h, z + j * b) for i, j in ((-1, 1), (1, 1), (1, -1), (-1, -1))]
        f = [] if s.lo and h > .15 else [(3, 2, 1, 0)]
        for k in range(0, len(v) - 4, 4):
            f += [(k + i, k + (i + 1) % 4, k + 4 + (i + 1) % 4, k + 4 + i) for i in range(4)]
        k = len(v) - 4
        s.add(m, v, f + [(k, k + 1, k + 2, k + 3)])

    def cyl(s, rt, rb, h, m, x, y, z, n=8):
        v = [(x + r * math.cos(i * math.tau / n), yy, z - r * math.sin(i * math.tau / n)) for r, yy in ((rb, y), (rt, y + h)) for i in range(n)]
        s.add(m, v, [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)], True)
        if not (s.lo and h > 1):  # đỉnh cột nằm trong mái
            s.add(m, v[n:], [tuple(range(n))])

    def tube(s, pts, rad, m, n=4):
        """Thanh cong thót dần đi qua các điểm."""
        P = [Vector(p) for p in pts]
        n = 3 if s.lo else n
        v = []
        for i, p in enumerate(P):
            t = (P[min(i + 1, len(P) - 1)] - P[max(i - 1, 0)]).normalized()
            a = t.cross(Vector((0, 1, 0)))
            a = a.normalized() if a.length > 1e-3 else Vector((1, 0, 0))
            b = a.cross(t)
            for k in range(n):
                q = (k + .5) * math.tau / n
                v.append(p + (a * math.cos(q) + b * math.sin(q)) * rad[i] * 1.3)
        f = [(i * n + k, i * n + (k + 1) % n, (i + 1) * n + (k + 1) % n, (i + 1) * n + k) for i in range(len(P) - 1) for k in range(n)]
        s.add(m, v, f + [tuple(range(n - 1, -1, -1)), tuple(range((len(P) - 1) * n, len(P) * n))])

    def sheet(s, nu, nv, m, f, smooth=False):
        v = [f(i / nu * 2 - 1, j / nv, i) for i in range(nu + 1) for j in range(nv + 1)]
        k = nv + 1
        s.add(m, v, [(i * k + j, i * k + j + 1, (i + 1) * k + j + 1, (i + 1) * k + j) for i in range(nu) for j in range(nv)], smooth)

    def hip(s, w, d, h, m, x, y, z, tw=None, td=0, lift=.6, ridge='tileD', dragon=True, pitch=.46):
        tw = max(0, w - d * .8) if tw is None else tw

        def pt(cx, cz, ex, ez, u, v, b=0):
            k = 1 + .05 * u ** 4 * v
            return (x + (cx + (ex - cx) * v) * k, y + h * (1 - v) ** 1.45 + lift * u ** 4 * v * v + b, z + (cz + (ez - cz) * v) * k)
        for g in (1, -1):
            for L, fn in ((w, lambda u, v, b=0: pt(u * tw / 2, g * td / 2, u * w / 2, g * d / 2, u, v, b)),
                          (d, lambda u, v, b=0: pt(g * tw / 2, u * td / 2, g * w / 2, u * d / 2, u, v, b))):
                n = 2 * max(3, round(L / (pitch * (1.75 if s.lo else 1))))
                s.sheet(n, 3 if s.lo else 4, m, lambda u, v, i: fn(u, v, .09 if i % 2 else 0))
                # Diềm ngói và ván dưới mái
                def eave(u, v, i):
                    p = fn(u, 1, .09 * (1 - v) if i % 2 else 0)
                    return (p[0], p[1] - v * (.2 if i % 2 else .13), p[2])
                s.sheet(n, 1, ridge, eave)
                s.sheet(4 if s.lo else 8, 1, 'red', lambda u, v, i: (lambda p: (p[0], p[1] - .25, p[2]))(fn(u, .55 + .42 * v)), True)
            for q in (1, -1):
                P = [pt(q * tw / 2, g * td / 2, q * w / 2, g * d / 2, 1, j / 5, .08) for j in range(6)]
                a, b = P[-2], P[-1]
                dx, dz = b[0] - a[0], b[2] - a[2]
                l = math.hypot(dx, dz)
                dx, dz = dx / l, dz / l
                # Đầu đao uốn ngược lên
                P += [(b[0] + dx * o, b[1] + e, b[2] + dz * o) for o, e in ((.22, .16), (.32, .42), (.2, .62))]
                s.tube(P, [.1] * 6 + [.1, .07, .02], ridge)
        if td == 0 and tw > .3:
            s.crest(tw, x, y + h, z, ridge, dragon, False)
        elif tw <= .3 and td > .3 and dragon == 'z':
            s.crest(td, x, y + h, z, ridge, True, True)
        elif tw == 0 and td == 0:
            s.cyl(.16, .24, .25, ridge, x, y + h - .05, z)
            s.cyl(.0, .2, .5, ridge, x, y + h + .2, z)

    def crest(s, L, x, y, z, m, dragon, alongz):
        P = lambda a, b: (x, y + b, z + a) if alongz else (x + a, y + b, z)
        bx = lambda a, w, h, d, yy, c=0: s.box(d if alongz else w, h, w if alongz else d, m, *P(a, yy), c)
        bx(0, L + .2, .34, .26, -.1, .05)
        bx(0, L + .3, .08, .36, .1)
        if not dragon:
            return
        for g in (1, -1):
            e = g * L / 2
            # Rồng chầu giản lược: đuôi cuộn, thân uốn, đầu quay vào giữa
            s.tube([P(e + g * a, b) for a, b in ((.1, .1), (.3, .3), (.28, .58), (.05, .66), (-.02, .5))], [.13, .13, .1, .07, .02], m)
            r = min(L * .4, 2)
            s.tube([P(e - g * a * r, b) for a, b in ((0, .2), (.2, .42), (.42, .24), (.62, .3), (.8, .52), (.95, .5))], [.05, .08, .09, .09, .1, .03], m)
        n = 8 if s.lo else 10
        for f in (1, -1):
            v = [P(math.cos(i * math.tau / n) * (.22 if i % 2 else .32), .55 + math.sin(i * math.tau / n) * (.22 if i % 2 else .32)) for i in range(n)]
            v = [(p[0] + (.05 * f if alongz else 0), p[1], p[2] + (0 if alongz else .05 * f)) for p in v]
            s.add(m, v, [tuple(range(n)) if f > 0 else tuple(range(n - 1, -1, -1))])

    def arches(s, w, h, d, op, m, x=0, y=0, z=0, k=0, trim='lime', course=None, door=True):
        zz = lambda yy, g: z + g * d / 2 * (1 - k * yy / h)
        N = 10 if s.lo else 12
        xs = [-w / 2]
        tops = []
        for ox, ow, oh in op:
            r, sp = ow / 2, oh - ow / 2
            arc = [(ox - r * math.cos(math.pi * i / N), sp + r * math.sin(math.pi * i / N)) for i in range(N + 1)]
            tops.append(arc)
            xs += [ox - r, ox + r]
            # Vòm và hai má cửa
            pr = [(ox - r, 0)] + arc + [(ox + r, 0)]
            v = [(x + a, y + b, zz(b, g)) for a, b in pr for g in (1, -1)]
            s.add(m, v, [(2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2) for i in range(len(pr) - 1)])
            # Đá nêm cuốn vòm
            nv = 9 if s.lo else 11
            for g in (1, -1):
                for i in range(nv):
                    a0, a1 = (math.pi * (i + t) / nv for t in (.03, .97))
                    ro = r + (.48 if i == nv // 2 else .35)
                    F = [(x + ox - rr * math.cos(a), y + sp + rr * math.sin(a), rr * math.sin(a) + sp) for rr, a in ((r, a0), (ro, a0), (ro, a1), (r, a1))]
                    pp = .16 if i == nv // 2 else .1
                    v = [(a, b, zz(c, g) + g * o) for o in (-.05, pp) for a, b, c in F]
                    s.add(trim, v, [(4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)])
                for q in (1, -1):
                    s.box(.4, .16, .2, trim, x + ox + q * (r + .2), y + sp - .16, zz(sp, g), .03)
            if door:
                # Cánh gỗ mở, ép sát má cửa
                lw = min(r * .95, d * .4)
                for q in (1, -1):
                    X = x + ox + q * (r - .04)
                    s.box(.08, sp - .1, lw, 'wood', X, y + .05, z + .2)
                    for t in (.2, .5, .8):
                        s.box(.04, .14, lw, 'red', X - q * .05, y + .05 + (sp - .2) * t, z + .2)
        xs.append(w / 2)
        for g in (1, -1):
            for i in range(0, len(xs), 2):
                a, b = xs[i], xs[i + 1]
                s.add(m, [(x + a, y, zz(0, g)), (x + b, y, zz(0, g)), (x + b, y + h, zz(h, g)), (x + a, y + h, zz(h, g))], [(0, 1, 2, 3)])
            for arc in tops:
                v = [q for a, b in arc for q in ((x + a, y + b, zz(b, g)), (x + a, y + h, zz(h, g)))]
                s.add(m, v, [(2 * i, 2 * i + 2, 2 * i + 3, 2 * i + 1) for i in range(N)])
            s.add(m, [(x + g * w / 2, y, zz(0, 1)), (x + g * w / 2, y, zz(0, -1)), (x + g * w / 2, y + h, zz(h, -1)), (x + g * w / 2, y + h, zz(h, 1))], [(0, 1, 2, 3)])
        s.add(m, [(x - w / 2, y + h, zz(h, 1)), (x + w / 2, y + h, zz(h, 1)), (x + w / 2, y + h, zz(h, -1)), (x - w / 2, y + h, zz(h, -1))], [(0, 1, 2, 3)])
        if not course:
            return
        bw, bh, y0, mats = course[:4]
        rows = int((h - y0) / bh)
        bh = (h - y0) / rows
        for j in range(rows):
            a, b = y0 + j * bh + .02, y0 + (j + 1) * bh - .02
            free, left = [], -w / 2
            for ox, ow, oh in op:
                r, sp = ow / 2 + .42, oh - ow / 2
                hw = r if a < sp else math.sqrt(max(0, r * r - (a - sp) ** 2))
                if hw:
                    free.append((left, ox - hw))
                    left = ox + hw
            free.append((left, w / 2))

            def lay(l, r, put):
                p = l
                first = bw * (.5 if j % 2 else 1)
                while p < r - .05:
                    e = p + first * s.r.uniform(.85, 1.15)
                    first = bw
                    if r - e < bw * .35:
                        e = r
                    put(p + .02, e - .02, mats[0] if s.r.random() < .7 else mats[1])
                    p = e
            c, o = .035, .05
            Q = [(0, 1, 2, 3)] + [(4 + i, 4 + (i + 1) % 4, (i + 1) % 4, i) for i in range(4)]
            for g in (1, -1):
                def pf(l, r, mm):
                    s.add(mm, [(x + q, y + yy, zz(yy, g) + g * o) for q, yy in ((l + c, a + c), (r - c, a + c), (r - c, b - c), (l + c, b - c))] +
                          [(x + q, y + yy, zz(yy, g)) for q, yy in ((l, a), (r, a), (r, b), (l, b))], Q)
                for l, r in free:
                    lay(l, r, pf)
                def ps(l, r, mm):
                    if x * g < 0 and r <= 3.5:
                        return  # mặt trong cánh, bị khối giữa che
                    s.add(mm, [(x + g * (w / 2 + o), y + yy, q) for q, yy in ((l + c, a + c), (r - c, a + c), (r - c, b - c), (l + c, b - c))] +
                          [(x + g * w / 2, y + yy, q) for q, yy in ((l, a), (r, a), (r, b), (l, b))], Q)
                if len(course) < 5:
                    lay(zz(b, -1), zz(b, 1), ps)

    def merlons(s, w, d, y, m, x=0, z=0, sides=True):
        for g in (1, -1):
            s.box(w, .45, .35, m, x, y, z + g * d / 2)
            if sides:
                s.box(.35, .45, d, m, x + g * w / 2, y, z)
            n = max(2, round(w / 1.5))
            for i in range(n + 1):
                s.box(.75, .45, .4, m, x - w / 2 + i * w / n, y + .45, z + g * d / 2, 0 if s.lo else .08)
            n = max(2, round(d / 1.5))
            for i in range(1, n if sides else 0):
                s.box(.4, .45, .75, m, x + g * w / 2, y + .45, z - d / 2 + i * d / n, 0 if s.lo else .08)

    def columns(s, w, d, nx, nz, h, r, m, y, x=0, z=0, rail=True, out=.45):
        for i in range(nx):
            for j in range(nz):
                if 0 < i < nx - 1 and 0 < j < nz - 1:
                    continue
                X, Z = x - w / 2 + i * w / (nx - 1), z - d / 2 + j * d / (nz - 1)
                s.cyl(r, r * 1.1, h, m, X, y, Z, 6 if s.lo else 8)
                s.cyl(r * 1.35, r * 1.8, .16, 'lime', X, y, Z, 6 if s.lo else 8)
                # Đấu củng đỡ mái
                if j in (0, nz - 1):
                    g = 1 if j else -1
                    if not s.lo:
                        s.box(r * 1.5, .13, out, m, X, y + h - .3, Z + g * out * .4)
                    s.box(r * 1.7, .14, out * 1.7, 'gold', X, y + h - .16, Z + g * out * .75)
        for g in (1, -1):
            s.box(w, .16, .14, m, x, y + h - .42, z + g * d / 2)
            s.box(.14, .16, d, m, x + g * w / 2, y + h - .42, z)
            if rail:
                for i in range(nx - 1):
                    if nx % 2 == 0 and i == nx // 2 - 1:
                        continue
                    a = w / (nx - 1)
                    X = x - w / 2 + (i + .5) * a
                    for yy in (.22, .62):
                        s.box(a, .07, .07, m, X, y + yy, z + g * d / 2)
                    for t in ((0,) if s.lo else (-.25, 0, .25)):
                        s.box(.06, .4, .06, m, X + t * a, y + .25, z + g * d / 2)

    def board(s, x, y, z, w=1.8, h=.7):
        s.box(w, h, .08, 'gold', x, y, z)
        s.box(w - .2, h - .2, .06, 'wood', x, y + .1, z + .04)

    def pavilion(s, w, d, y, c1, c2, ridge):
        s.box(w + .6, .35, d + .6, 'lime', 0, y, 0, .05)
        s.box(w - 1.6, 2.7, d - 1.6, 'red', 0, y + .35)
        n = round(w / 2) + 1
        s.columns(w, d, n, 3, 2.7, .16, 'wood', y + .35)
        for g in (1, -1):
            for i in range(round(w / 2) - 1):
                X, Z = -w / 2 + 2 + i * 2, g * (d / 2 - .78)
                s.box(1.3, 2, .08, 'wood', X, y + .4, Z)
                for q in (-.3, .3):
                    s.box(.5, .7, .07, 'red', X + q, y + .5, Z + g * .04)
                    s.box(.5, .85, .07, 'gold', X + q, y + 1.35, Z + g * .02)
                    if not s.lo:
                        s.box(.07, .85, .07, 'wood', X + q, y + 1.35, Z + g * .05)
        s.hip(w + 2.6, d + 2.6, 1.6, c1, 0, y + 2.9, 0, w - 1.6, d - 1.6, .75, ridge)
        s.box(w - 1.8, 1.7, d - 1.8, 'red', 0, y + 4.2)
        s.columns(w - 1.7, d - 1.7, n - 1, 2, 1.5, .1, 'wood', y + 4.4, rail=False, out=.35)
        for g in (1, -1):
            m = int((w - 2.4) / .8)
            for i in range(m):
                s.box(.55, .6, .1, 'gold', (i - (m - 1) / 2) * .8, y + 4.85, g * (d - 1.75) / 2)
        s.board(0, y + 4.65, (d - 1.7) / 2 + .32)
        s.hip(w + .8, d + .8, 2.3, c2, 0, y + 5.7, 0, max(2, w - d * .7), 0, .8, ridge)

    def build(s, off):
        obs = []
        for m, (V, F, S) in s.p.items():
            me = bpy.data.meshes.new(f'{s.name}-{m}')
            me.from_pydata(V, [], F)
            me.polygons.foreach_set('use_smooth', S)
            mt = bpy.data.materials.get(m)
            if not mt:
                mt = bpy.data.materials.new(m)
                mt.use_nodes = True
                b = next(n for n in mt.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
                b.inputs['Base Color'].default_value = lin(COL[m])
                b.inputs['Roughness'].default_value = .6 if m in ('green', 'gold') else .87
            me.materials.append(mt)
            me.update()
            o = bpy.data.objects.new(me.name, me)
            bpy.context.scene.collection.objects.link(o)
            obs.append(o)
        bpy.ops.object.select_all(action='DESELECT')
        for o in obs:
            o.select_set(True)
        path = os.path.join(OUT, f'gate-{s.name}.glb')
        bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True, export_yup=True, export_apply=True,
                                  export_texcoords=False, export_animations=False)
        tri = sum(len(f) - 2 for p in s.p.values() for f in p[1])
        A = [v for p in s.p.values() for v in p[0]]
        bb = [(round(min(v[i] for v in A), 2), round(max(v[i] for v in A), 2)) for i in range(3)]
        print(f'CONG {s.name}: {os.path.getsize(path) / 1024:.0f} KB, {tri} tris, {len(obs)} mats, x{bb[0]} y{bb[2]} z{(-bb[1][1], -bb[1][0])}')
        for o in obs:
            o.location = off


def citadel():
    b = B('citadel', dict(gold='tile', wood='red', stone='lime'))
    b.arches(17, 5.4, 7, [(0, 4.4, 4.2)], 'brick', k=.12, course=(1.15, .5, .6, ('brick', 'brickD'), 0))
    for g in (1, -1):
        b.box(6.45, 1.1, 7.3, 'stone', g * 5.45, -.5, 0, .08)
        for j in range(8):
            b.box(1.2 + .1 * (j % 2), .68, 7.38 + .1 * (j % 2), 'stone', g * (8.2 - .05 * (j % 2)), -.2 + j * .7, 0, .05)
    b.box(17.4, .35, 6.6, 'lime', 0, 5.4, 0, .06)
    b.merlons(17, 6.2, 5.75, 'brickD')
    b.pavilion(8, 4.2, 5.75, 'tile', 'tile', 'tileD')
    return b


def three_arch():
    b = B('three-arch')
    b.arches(26, 8, 8, [(-8, 4.4, 5), (0, 5.6, 6.2), (8, 4.4, 5)], 'stoneD', k=.1, course=(1.7, .95, 0, ('stone', 'stoneD')))
    b.box(26.3, .5, 7.5, 'lime', 0, 7.9, 0, .08)
    for g in (1, -1):
        for i in range(13):
            b.box(1.94, .7 - .06 * (i % 3 == 1), .6, 'stoneD' if i % 3 else 'stone', -12 + i * 2, 8.4, g * 3.3, .07)
    for x, w in ((-9, 3), (-3, 2), (5, 4), (11, 2)):
        b.box(w, .3, 1.6, 'moss', x, 8.38, .8, .12)
    for x, z in ((-11, -1.5), (-1, -1.2), (8, -1.6)):
        b.box(1.4, .16, 1, 'moss', x, 8.38, z, .07)
    return b


def ngo_mon():
    b = B('ngo-mon', lo=True)
    co = (2, .93, 0, ('brick', 'brickD'))
    b.arches(17, 5.6, 7, [(-5, 2.8, 3.7), (0, 4.4, 4.3), (5, 2.8, 3.7)], 'brick', course=co + (0,))
    for g in (1, -1):
        X = g * 11
        b.arches(5, 5.6, 15, [(0, 2.6, 3.5)], 'brick', X, 0, 4, course=(2.7, 1.12) + co[2:], door=False)
        for e in (7, -2.5):
            b.box(2.6, 3.5, .2, 'wood', X, 0, e)
            for q in (-.62, .62):
                for yy in (.3, 1.4):
                    b.box(.9, .9, .26, 'red', X + q, yy, e)
        b.box(5.4, .35, 15.4, 'lime', X, 5.6, 4, .06)
        b.merlons(5, 15, 5.95, 'lime', X, 4)
        b.columns(3.4, 9, 2, 5, 2.6, .13, 'red', 5.95, X, 3.5, rail=False)
        b.box(2.2, 2.5, 7.6, 'red', X, 5.95, 3.5)
        for q in (1, -1):
            for i in range(4):
                b.box(.1, 1.5, 1.2, 'gold', X + q * 1.1, 6.6, .8 + i * 1.8)
                b.box(.16, 1.5, .08, 'red', X + q * 1.1, 6.6, .8 + i * 1.8)
                b.box(.07, .07, 2.1, 'red', X + q * 1.7, 6.6, .12 + i * 2.25)
        b.hip(5.2, 11, 1.8, 'green', X, 8.45, 3.5, .3, 6.5, .6, 'gold', 'z', .55)
        b.columns(2.4, 2.4, 2, 2, 1.6, .12, 'red', 9.4, X, 9, rail=False, out=.3)
        b.box(1.7, 1.6, 1.7, 'gold', X, 9.4, 9)
        b.box(.8, 1.2, 1.8, 'red', X, 9.5, 9)
        b.hip(3.9, 3.9, 1.5, 'green', X, 10.9, 9, 0, 0, .5, 'gold')
    b.box(17, .35, 7.4, 'lime', 0, 5.6, 0, .06)
    b.merlons(16.6, 7, 5.95, 'lime', sides=False)
    b.pavilion(11, 4.6, 5.95, 'green', 'gold', 'gold')
    return b


def van_mieu():
    b = B('van-mieu', dict(gold='brick', wood='red', brickD='tileD'))
    b.arches(8, 4.8, 5, [(0, 4, 3.8)], 'plaster', trim='brick')
    for g in (1, -1):
        b.box(2, .45, 5.3, 'lime', g * 3.05, 0, 0, .08)
    for e in (1, -1):
        b.box(8, .14, .2, 'brick', 0, 4.35, e * 2.5, .04)
    b.box(8.5, .3, 5.5, 'brick', 0, 4.7, 0, .06)
    b.merlons(8, 5, 5, 'lime')
    b.arches(5, 2.9, 3, [(0, 1.7, 2.2)], 'plaster', 0, 5, 0, trim='brick')
    for g in (1, -1):
        for e in (1, -1):
            b.box(.35, 2.75, .35, 'brick', g * 2.4, 5, e * 1.45)
            # Ô cửa tròn hình chữ thọ giản lược
            b.box(.8, .8, .08, 'red', g * 1.62, 6, e * 1.5)
            b.box(.5, .5, .1, 'lime', g * 1.62, 6.15, e * 1.52)
    b.hip(7.2, 5, 1.1, 'tile', 0, 7.7, 0, 4.4, 2.4, .7)
    b.box(4.2, .9, 2.2, 'red', 0, 8.5)
    b.columns(4.2, 2.2, 5, 2, .9, .09, 'red', 8.6, rail=False, out=.3)
    b.board(0, 8.72, 1.62, 1.5, .5)
    b.hip(6, 3.9, 1.7, 'tile', 0, 9.3, 0, 3.2, 0, .7)
    for g in (1, -1):
        for z in (2.6, -2.6):
            b.box(.6, 5, .6, 'brick', g * 3.8, -.3, z)
            b.box(.72, .3, .72, 'lime', g * 3.8, 0, z, .06)
        b.arches(4.6, 3.6, 1.4, [(0, 2, 2.6)], 'plaster', g * 6.4, trim='brick')
        b.box(4.7, .16, 1.6, 'brick', g * 6.4, 3.35, 0, .04)
        b.hip(5.4, 2.6, 1.2, 'tile', g * 6.4, 3.6, 0, 3, 0, .45)
        X = g * 9.2
        b.box(.8, 5, .8, 'lime', X, -.3)
        b.box(1.05, .5, 1.05, 'lime', X, 0, 0, .1)
        for e in (1, -1):
            b.box(.45, 2.8, .06, 'red', X, 1, e * .41)
        b.box(1.05, .16, 1.05, 'brick', X, 4.54, 0, .04)
        b.cyl(.3, .22, .3, 'brick', X, 4.7, 0)
        b.cyl(0, .32, .62, 'brick', X, 5, 0)
    return b


bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.delete()
os.makedirs(OUT, exist_ok=True)
for fn, off in ((ngo_mon, (-17, 0, 0)), (citadel, (17, 0, 0)), (three_arch, (-17, 0, -26)), (van_mieu, (17, 0, -26))):
    fn().build(off)

if SHOT:
    sc = bpy.context.scene
    for z in (0, -26):
        bpy.ops.mesh.primitive_plane_add(size=1, location=(0, 0, z - .02))
        bpy.context.object.scale = (66, 24, 1)
    sun = bpy.data.objects.new('s', bpy.data.lights.new('s', 'SUN'))
    sun.data.energy = 3
    sun.rotation_euler = (.85, .1, .6)
    sc.collection.objects.link(sun)
    sc.world = sc.world or bpy.data.worlds.new('w')
    sc.world.use_nodes = True
    bg = next(n for n in sc.world.node_tree.nodes if n.type == 'BACKGROUND')
    bg.inputs[0].default_value = (.6, .75, 1, 1)
    bg.inputs[1].default_value = .6
    cam = bpy.data.objects.new('c', bpy.data.cameras.new('c'))
    cam.data.type = 'ORTHO'
    cam.data.ortho_scale = 70
    D = Vector((-.38, -1, .42)).normalized()
    cam.location = Vector((0, 0, -9)) + D * 120
    cam.rotation_euler = (-D).to_track_quat('-Z', 'Y').to_euler()
    cam.data.clip_end = 400
    sc.collection.objects.link(cam)
    sc.camera = cam
    sc.render.engine = 'CYCLES'
    sc.cycles.samples = 12
    sc.view_settings.view_transform = 'Standard'
    sc.render.resolution_x, sc.render.resolution_y = 1800, 1350
    sc.render.filepath = SHOT
    bpy.ops.render.render(write_still=True)
