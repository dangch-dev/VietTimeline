"""Dựng nhân vật có xương và 9 cử động, xuất public/models/nguoi.glb.

blender -b --factory-startup -P scripts/blender/nguoi.py [-- anh_kiem_tra.png]
Trục Blender: z lên, mặt nhìn về -Y, bên trái nhân vật là +X.
"""
import math
import os
import sys

import bmesh
import bpy
from mathutils import Euler, Matrix, Vector

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
OUT = os.path.join(ROOT, "public", "models", "nguoi.glb")
PREVIEW = sys.argv[sys.argv.index("--") + 1] if "--" in sys.argv else None
FPS = 24

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.fps = FPS

MATS = {
    "Da": (0.72, 0.43, 0.27), "Toc": (0.018, 0.014, 0.012), "Ao": (0.30, 0.10, 0.06),
    "Quan": (0.10, 0.08, 0.07), "Giay": (0.12, 0.06, 0.03), "Vien": (0.62, 0.42, 0.16),
    "Mat": (0.03, 0.015, 0.012),
}
for name, c in MATS.items():
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    p = next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    p.inputs["Base Color"].default_value = (*c, 1)
    p.inputs["Roughness"].default_value = 0.85
    m.diffuse_color = (*c, 1)
MAT_NAMES = list(MATS)


def lerp(a, b, t):
    return a + (b - a) * t


def smooth(a, b, x):
    t = max(0.0, min(1.0, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)


class Mesh:
    def __init__(self):
        self.v, self.f, self.m, self.w = [], [], [], []

    def grid(self, rows, weights, mat, closed=True, caps=(False, False)):
        """rows: danh sách vòng điểm; weights: dict cho từng vòng hoặc hàm(điểm)."""
        n, base = len(rows[0]), len(self.v)
        for i, row in enumerate(rows):
            for p in row:
                self.v.append(tuple(p))
                self.w.append(weights(p) if callable(weights) else weights[i])
        k = MAT_NAMES.index(mat)
        for i in range(len(rows) - 1):
            for j in range(n if closed else n - 1):
                a, b = base + i * n + j, base + i * n + (j + 1) % n
                self.f.append((a, b, b + n, a + n))
                self.m.append(k)
        for on, i in ((caps[0], 0), (caps[1], len(rows) - 1)):
            if on:
                c = len(self.v)
                self.v.append(tuple(sum((Vector(p) for p in rows[i]), Vector()) / n))
                self.w.append(self.w[base + i * n])
                for j in range(n):
                    self.f.append((base + i * n + j, base + i * n + (j + 1) % n, c))
                    self.m.append(k)

    def tube(self, pts, radii, weights, mat, n=12, side=(1, 0, 0), caps=(True, True)):
        """Ống theo đường pts, radii = (bán kính theo side, bán kính vuông góc)."""
        pts = [Vector(p) for p in pts]
        rows = []
        for i, p in enumerate(pts):
            d = (pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]).normalized()
            s = (Vector(side) - d * d.dot(Vector(side))).normalized()
            t = d.cross(s)
            ra, rb = radii[i]
            rows.append([p + s * ra * math.cos(a) + t * rb * math.sin(a)
                         for a in (2 * math.pi * j / n for j in range(n))])
        self.grid(rows, weights, mat, True, caps)

    def ball(self, c, r, weight, mat, n=10, k=6, rot=(0, 0, 0)):
        R = Euler([math.radians(a) for a in rot]).to_matrix()
        rows = []
        for i in range(1, k):
            b = math.pi * i / k
            rows.append([Vector(c) + R @ Vector((r[0] * math.sin(b) * math.cos(a), r[1] * math.sin(b) * math.sin(a),
                                                 r[2] * math.cos(b))) for a in (2 * math.pi * j / n for j in range(n))])
        base = len(self.v)
        self.grid(rows, [weight] * len(rows), mat, True, (True, True))
        self.v[-2] = tuple(Vector(c) + R @ Vector((0, 0, r[2])))
        self.v[-1] = tuple(Vector(c) - R @ Vector((0, 0, r[2])))
        return base

    def build(self, name, arm):
        me = bpy.data.meshes.new(name)
        me.from_pydata(self.v, [], self.f)
        for mn in MAT_NAMES:
            me.materials.append(bpy.data.materials[mn])
        for poly, k in zip(me.polygons, self.m):
            poly.material_index = k
            poly.use_smooth = True
        bm = bmesh.new()
        bm.from_mesh(me)
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        bm.to_mesh(me)
        bm.free()
        ob = bpy.data.objects.new(name, me)
        scene.collection.objects.link(ob)
        for b in arm.data.bones:
            ob.vertex_groups.new(name=b.name)
        for i, w in enumerate(self.w):
            tot = sum(w.values())
            for b, x in w.items():
                if x > 0.001:
                    ob.vertex_groups[b].add([i], x / tot, "REPLACE")
        ob.parent = arm
        ob.modifiers.new("Armature", "ARMATURE").object = arm
        return ob


# ---------- Xương ----------
SH, EL, WR, HE = (.165, .005, 1.345), (.232, .012, 1.095), (.285, -.012, .865), (.310, -.035, .72)
HIP, KNEE, ANK = (.085, 0, .87), (.092, -.008, .47), (.095, .012, .085)
BONES = [("hips", None, (0, 0, .90), (0, 0, 1.0)), ("spine", "hips", (0, 0, 1.0), (0, 0, 1.15)),
         ("chest", "spine", (0, 0, 1.15), (0, .01, 1.38)), ("neck", "chest", (0, .01, 1.38), (0, 0, 1.455)),
         ("head", "neck", (0, 0, 1.455), (0, 0, 1.67))]
for s, x in (("L", 1), ("R", -1)):
    mx = lambda p: (p[0] * x, p[1], p[2])
    BONES += [("upperArm" + s, "chest", mx(SH), mx(EL)), ("foreArm" + s, "upperArm" + s, mx(EL), mx(WR)),
              ("hand" + s, "foreArm" + s, mx(WR), mx(HE)), ("thigh" + s, "hips", mx(HIP), mx(KNEE)),
              ("shin" + s, "thigh" + s, mx(KNEE), mx(ANK)), ("foot" + s, "shin" + s, mx(ANK), (.10 * x, -.13, .03))]
arm = bpy.data.objects.new("Xuong", bpy.data.armatures.new("Xuong"))
scene.collection.objects.link(arm)
bpy.context.view_layer.objects.active = arm
bpy.ops.object.mode_set(mode="EDIT")
for name, parent, h, t in BONES:
    b = arm.data.edit_bones.new(name)
    b.head, b.tail = h, t
    if parent:
        b.parent = arm.data.edit_bones[parent]
bpy.ops.object.mode_set(mode="OBJECT")

# ---------- Thân ----------
B = Mesh()
TORSO = [(.84, .150, .108, .0), (.92, .150, .110, .0), (1.0, .134, .096, .0), (1.06, .134, .096, -.002),
         (1.13, .147, .104, -.004), (1.21, .163, .110, -.004), (1.28, .172, .108, 0), (1.33, .168, .098, .004),
         (1.365, .147, .086, .008), (1.392, .102, .070, .010), (1.412, .062, .056, .010)]


def ring_at(table, z):
    if z <= table[0][0]:
        return table[0][1:]
    for a, b in zip(table, table[1:]):
        if z <= b[0]:
            t = (z - a[0]) / (b[0] - a[0])
            return tuple(lerp(a[i], b[i], t) for i in (1, 2, 3))
    return table[-1][1:]


def ellipse(z, rx, ry, cy, n, off=0.0):
    return [(math.cos(a) * (rx + off), cy + math.sin(a) * (ry + off), z)
            for a in (2 * math.pi * j / n for j in range(n))]


def front(table, x, z, off):
    rx, ry, cy = ring_at(table, z)
    q = max(0.0, 1 - (x / (rx + off)) ** 2)
    return (x, cy - (ry + off) * math.sqrt(q), z)


def torso_w(p):
    z = p[2]
    a, b = smooth(.95, 1.06, z), smooth(1.08, 1.22, z)
    return {"hips": 1 - a, "spine": a * (1 - b), "chest": a * b}


B.grid([ellipse(*r, 24) for r in TORSO], torso_w, "Ao", True, (True, False))
B.grid([ellipse(z, *ring_at(TORSO, z), 24, o) for z, o in ((.975, .004), (.982, .017), (1.005, .020), (1.028, .017), (1.035, .004))],
       torso_w, "Vien")
HB = {"hips": 1}
B.ball((.035, -.122, 1.0), (.020, .014, .018), HB, "Vien", 8, 5)
for dx, l in ((-.012, .19), (.014, .15)):
    B.tube([(.035 + dx * k, -.128 - .012 * k, 1.0 - l * k) for k in (0, .4, 1)], [(.010, .003), (.014, .003), (.017, .003)],
           [HB, HB, {"hips": .7, "thighL": .3}], "Vien", 6)


# Cổ áo giao lĩnh: vạt trái đè vạt phải
def band(p0, p1, off, width, steps=9):
    rows = []
    for w, o in ((-.5, -.006), (-.42, 1), (.42, 1), (.5, -.006)):
        rows.append([front(TORSO, lerp(p0[0], p1[0], t) + w * width, lerp(p0[1], p1[1], t) + w * width * (.45 if p0[0] > 0 else -.45),
                           off if o == 1 else o) for t in (i / steps for i in range(steps + 1))])
    B.grid(rows, torso_w, "Vien", False)


V0 = 1.262
B.grid([[front(TORSO, s * .062 * (z - V0) / (1.408 - V0), z, .004) for s in (-1, -.5, 0, .5, 1)]
        for z in (V0, 1.30, 1.34, 1.375, 1.408)], torso_w, "Da", False)
band((-.060, 1.408), (-.008, 1.285), .008, .030)
band((.060, 1.408), (-.112, 1.035), .012, .032, 12)
B.grid([[(math.cos(a) * r, .012 + math.sin(a) * r * .92, z) for a in (math.radians(-28 + 236 * j / 14) for j in range(15))]
        for r, z in ((.066, 1.385), (.069, 1.405), (.064, 1.432), (.056, 1.430), (.055, 1.40))], torso_w, "Vien", False)

# Cổ và đầu
B.tube([(0, .012, 1.34), (0, .010, 1.40), (0, .004, 1.44), (0, .002, 1.49)], [(.050, .050), (.046, .046), (.044, .046), (.048, .05)],
       [{"chest": 1}, {"chest": .5, "neck": .5}, {"neck": 1}, {"head": 1}], "Da", 14)
HEAD = [(1.424, .020, .020, -.058), (1.432, .036, .036, -.046), (1.448, .051, .054, -.033), (1.472, .064, .071, -.020),
        (1.500, .072, .083, -.012), (1.530, .077, .090, -.006), (1.562, .080, .094, -.002), (1.592, .079, .093, 0),
        (1.620, .071, .084, .002), (1.643, .054, .064, .003), (1.657, .032, .038, .003)]
H = {"head": 1}
B.grid([ellipse(*r, 20) for r in HEAD], [H] * len(HEAD), "Da", True, (True, True))
# Mũi
B.tube([front(HEAD, 0, 1.562, -.005), front(HEAD, 0, 1.547, .000), front(HEAD, 0, 1.528, .006), front(HEAD, 0, 1.515, .010),
        front(HEAD, 0, 1.504, .003)], [(.006, .005), (.008, .007), (.011, .009), (.015, .010), (.010, .006)], [H] * 5, "Da", 8)
for x in (1, -1):
    B.ball(front(HEAD, x * .031, 1.551, -.002), (.0150, .005, .0085), H, "Mat", 10, 6, (0, x * -5, x * 20))
    B.tube([front(HEAD, x * a, z, .001) for a, z in ((.014, 1.571), (.030, 1.578), (.048, 1.571))],
           [(.0035, .003), (.0045, .003), (.002, .002)], [H] * 3, "Mat", 6, (0, 0, 1))
    B.ball((x * .081, .006, 1.535), (.009, .017, .029), H, "Da", 8, 6, (-12, 0, x * -18))
B.tube([front(HEAD, x, z, .000) for x, z in ((-.021, 1.483), (-.010, 1.480), (0, 1.481), (.010, 1.480), (.021, 1.483))],
       [(.001, .002), (.0035, .003), (.004, .004), (.0035, .003), (.001, .002)], [H] * 5, "Mat", 6, (0, 0, 1))


# Tóc: mũ tóc theo đường chân tóc, có búi
def hair_row(k, n=24):
    row = []
    for j in range(n):
        a = 2 * math.pi * j / n
        f = -math.sin(a)  # 1 ở trước, -1 ở sau
        low = lerp(1.545, 1.603, smooth(.25, .8, f)) if f > 0 else lerp(1.535, 1.462, smooth(0, .6, -f))
        z = lerp(low, 1.660, k ** .8)
        rx, ry, cy = ring_at(HEAD, z)
        off = .010
        row.append((math.cos(a) * (rx + off), cy + math.sin(a) * (ry + off), z + .006 * k))
    return row


B.grid([hair_row(k) if k >= 0 else [
    (p[0] * .88, p[1] * .88, p[2]) for p in hair_row(0)] for k in (-1, 0, .15, .35, .55, .75, .9, 1)], [H] * 8, "Toc", True, (False, True))
B.ball((0, .022, 1.679), (.034, .034, .026), H, "Toc", 12, 7)
B.tube([(0, .02, 1.658), (0, .021, 1.668)], [(.031, .031), (.030, .030)], [H] * 2, "Vien", 12)

# ---------- Tay, chân ----------
for s, x in (("L", 1), ("R", -1)):
    mv = lambda p: Vector((p[0] * x, p[1], p[2]))
    ua, fa, ha, th, sh, ft = (b + s for b in ("upperArm", "foreArm", "hand", "thigh", "shin", "foot"))
    S, E, W = Vector(SH), Vector(EL), Vector(WR)
    rows = [(S + Vector((-.075, 0, -.012)), .044, {"chest": .85, ua: .15}), (S + Vector((-.034, 0, -.006)), .053, {"chest": .45, ua: .55}),
            (S + Vector((.001, 0, -.022)), .058, {"chest": .2, ua: .8}), (S.lerp(E, .19), .059, {"chest": .04, ua: .96}), (S.lerp(E, .36), .056, {ua: 1}), (S.lerp(E, .6), .052, {ua: 1}),
            (S.lerp(E, .84), .049, {ua: .85, fa: .15}), (E, .049, {ua: .5, fa: .5}), (E.lerp(W, .16), .050, {ua: .15, fa: .85}),
            (E.lerp(W, .45), .052, {fa: 1}), (E.lerp(W, .75), .056, {fa: 1}), (E.lerp(W, .90), .059, {fa: 1}),
            (E.lerp(W, .90), .050, {fa: 1}), (E.lerp(W, .70), .030, {fa: 1})]
    B.tube([mv(r[0]) for r in rows[:12]], [(r[1], r[1]) for r in rows[:12]], [r[2] for r in rows[:12]], "Ao", 14, caps=(True, False))
    d = (W - E).normalized()
    B.tube([mv(E.lerp(W, .84)), mv(E.lerp(W, .87)), mv(E.lerp(W, .92)), mv(E.lerp(W, .93)), mv(E.lerp(W, .80))],
           [(.0585, .0585), (.061, .061), (.061, .061), (.052, .052), (.030, .030)], [{fa: 1}] * 5, "Vien", 14, caps=(False, False))
    # cẳng tay, bàn tay
    HD = (Vector(HE) - W).normalized()
    at = lambda t, out=0, fwd=0: mv(W + HD * t + Vector((out, fwd, 0)))
    B.tube([mv(E.lerp(W, .7)), mv(E.lerp(W, .95)), at(.012), at(.035), at(.062), at(.088), at(.096)],
           [(.028, .028), (.022, .025), (.019, .025), (.017, .034), (.017, .040), (.015, .038), (.010, .032)],
           [{fa: 1}, {fa: .7, ha: .3}, {fa: .3, ha: .7}] + [{ha: 1}] * 4, "Da", 12)
    for i, l in enumerate((.058, .066, .062, .048)):
        y = -.029 + i * .0193
        B.tube([at(.084, 0, y), at(.084 + l * .45, -.002, y), at(.084 + l * .82, -.014, y), at(.084 + l * .95, -.027, y)],
               [(.0095, .0095), (.0092, .0092), (.0085, .0085), (.005, .005)], [{ha: 1}] * 4, "Da", 6)
    B.tube([at(.026, -.002, -.022), at(.050, -.008, -.043), at(.074, -.013, -.054), at(.090, -.016, -.056)],
           [(.012, .013), (.011, .012), (.010, .010), (.005, .005)], [{ha: 1}] * 4, "Da", 7)
    # ống quần
    P, K, A = Vector(HIP), Vector(KNEE), Vector(ANK)
    rows = [((.066, .004, .925), .070, {"hips": 1}), ((.074, .004, .885), .082, {"hips": .7, th: .3}), ((.082, .002, .82), .084, {"hips": .25, th: .75}),
            (P.lerp(K, .35), .080, {th: 1}), (P.lerp(K, .65), .073, {th: 1}), (P.lerp(K, .86), .068, {th: .85, sh: .15}),
            (K, .066, {th: .5, sh: .5}), (K.lerp(A, .15), .065, {th: .15, sh: .85}), (K.lerp(A, .4), .064, {sh: 1}), (K.lerp(A, .7), .062, {sh: 1}),
            (K.lerp(A, .90), .063, {sh: 1}), (K.lerp(A, .905), .055, {sh: 1}), (K.lerp(A, .8), .034, {sh: 1})]
    B.tube([mv(r[0]) for r in rows[:11]], [(r[1], r[1] * 1.04) for r in rows[:11]], [r[2] for r in rows[:11]], "Quan", 16, caps=(True, False))
    B.grid([[(x * (.0946 + math.cos(a) * r), .010 + math.sin(a) * r * 1.03, z) for a in (2 * math.pi * j / 16 for j in range(16))]
            for r, z in ((.063, .1235), (.036, .130))], [{sh: 1}] * 2, "Quan")
    B.tube([mv(K.lerp(A, .75)), mv(A + Vector((0, 0, .02))), mv(A + Vector((0, 0, -.03)))], [(.034, .036), (.031, .036), (.034, .042)],
           [{sh: 1}, {sh: .4, ft: .6}, {ft: 1}], "Da", 12)
    foot = [(.062, .018, .020, .034), (.045, .030, .034, .046), (.010, .033, .040, .052), (-.035, .035, .033, .045), (-.080, .041, .023, .036),
            (-.112, .042, .018, .031), (-.138, .034, .014, .028), (-.152, .018, .009, .025)]
    B.grid([[(x * (.097 + math.cos(a) * rx), y, max(.016, cz + math.sin(a) * rz)) for a in (2 * math.pi * j / 12 for j in range(12))]
            for y, rx, rz, cz in foot], [{ft: 1}] * 8, "Da", True, (True, True))
    out = [(x * (.097 + math.cos(a) * lerp(.036, .050, (1 - math.sin(a)) / 2)), -.044 + math.sin(a) * .120) for a in (2 * math.pi * j / 18 for j in range(18))]
    B.grid([[(px, py, z) for px, py in out] for z in (0, .018)], [{ft: 1}] * 2, "Giay", True, (True, True))
    for y0, rx, top in ((-.085, .050, .070), (-.020, .045, .098)):
        B.grid([[(x * (.097 + math.cos(a) * rx), y0 + dy, .012 + math.sin(a) * (top - .012)) for a in (math.pi * j / 8 for j in range(9))]
                for dy in (-.013, .013)], [{ft: 1}] * 2, "Giay", False)


# ---------- Vạt áo ----------
def skirt_w(p):
    px, _, z = p
    t = 1 - smooth(.76, .99, z)
    k = (1 - smooth(.38, .54, z)) * .92
    left = smooth(-.07, .07, px)
    w = {"hips": 1 - t}
    for s, q in (("L", left), ("R", 1 - left)):
        w["thigh" + s] = t * q * (1 - k)
        w["shin" + s] = t * q * k
    return w


SK = [(1.005, .143, .106), (.95, .160, .119), (.87, .178, .134), (.78, .190, .145), (.68, .200, .154), (.58, .208, .162),
      (.50, .213, .167), (.42, .217, .171), (.34, .221, .175)]


def skirt(name, bottom, slit_from, gap):
    M = Mesh()
    zs = [r[0] for r in SK if r[0] > bottom + .02] + [bottom]
    table = sorted((r[0], r[1], r[2], 0.0) for r in SK)
    for mid in (-90, 90):
        def row(z, off=0.0):
            rx, ry, cy = ring_at(table, z)
            half = 90 - gap * max(0, (slit_from - z) / max(.01, slit_from - bottom)) + (4 if mid < 0 else 0)
            r = []
            for j in range(17):
                a = math.radians(mid + half * (j / 8 - 1))
                fold = 1 + .018 * math.cos(a * 10) * (1 - smooth(.6, .95, z))
                r.append((math.cos(a) * (rx + off) * fold, math.sin(a) * (ry + off) * fold, z))
            return r
        M.grid([row(z) for z in zs], skirt_w, "Ao", False)
        M.grid([row(bottom + .022, .003), row(bottom - .002, .004)], skirt_w, "Vien", False)
    return M.build(name, arm)


body = B.build("Body", arm)
short = skirt("VatNgan", .62, .80, 5)
long_ = skirt("AoDai", .34, .86, 11)

# ---------- Cử động ----------
# Góc xoay theo trục của cả người (độ): x+ là gập thân tới / đưa chân ra sau; y- dang tay trái; z+ quay sang trái.
REST = {b.name: b.matrix_local.copy() for b in arm.data.bones}
for pb in arm.pose.bones:
    pb.rotation_mode = "QUATERNION"
CONTACT = []
for s, x in (("L", 1), ("R", -1)):
    CONTACT += [("foot" + s, Vector((x * .097, y, 0))) for y in (.07, -.10, -.16)] + [("shin" + s, Vector((x * .092, -.066, .47)))]


def both(d, name, r):
    d[name + "L"] = r
    d[name + "R"] = (r[0], -r[1], -r[2])


def base():
    d = {}
    both(d, "upperArm", (2, 7, 0))
    both(d, "foreArm", (-14, 0, 0))
    both(d, "thigh", (0, -2, 0))
    both(d, "foot", (0, 2, 0))
    return d


TAU = 2 * math.pi


def dung(s):
    a, b = math.sin(TAU * s), math.sin(TAU * 2 * s)
    d = base()
    d.update(hips=(0, 1.6 * a, 0), spine=(1.2 * b, -1.8 * a, 0), chest=(-1.6 * b, -.8 * a, 1.5 * a), neck=(.5 * b, 0, 3 * math.sin(TAU * s + .8)),
             head=(1.5 * math.sin(TAU * s + 1), 1 * a, 7 * math.sin(TAU * s + .5)))
    d["thighL"] = (0, -2 - 1.6 * a, 0)
    d["thighR"] = (0, 2 - 1.6 * a, 0)
    both(d, "upperArm", (2 + 1.2 * b, 6 - 1.2 * b, 0))
    both(d, "foreArm", (-15 - 2 * a, 0, 0))
    return d, (.012 * a, 0, 0), 0


WALK = [(-24, 4, 5), (-20, 17, 3), (-6, 9, -3), (8, 5, -13), (20, 13, -8), (9, 44, 10), (-13, 58, 2), (-27, 28, -4)]


def cyc(tab, s):
    u = (s % 1) * len(tab)
    i, t = int(u), u - int(u)
    p = [tab[(i + k) % len(tab)] for k in (-1, 0, 1, 2)]
    return [.5 * (2 * p[1][c] + (p[2][c] - p[0][c]) * t + (2 * p[0][c] - 5 * p[1][c] + 4 * p[2][c] - p[3][c]) * t * t
                  + (3 * p[1][c] - p[0][c] - 3 * p[2][c] + p[3][c]) * t ** 3) for c in range(3)]


def di(s):
    c, q = math.cos(TAU * s), math.sin(TAU * s)
    d = base()
    for side, ph, sg in (("L", s, 1), ("R", s + .5, -1)):
        t, k, f = cyc(WALK, ph)
        d["thigh" + side], d["shin" + side], d["foot" + side] = (t, -1 * sg + 2.5 * q, 0), (k, 0, 0), (f, 0, 0)
        w = c * sg  # tay ngược chân
        d["upperArm" + side] = (22 * w + 2, 6 * sg, 0)
        d["foreArm" + side] = (-24 + 12 * w, 0, 0)
    d.update(hips=(2, -2.5 * q, -6 * c), spine=(2, 2 * q, 5 * c), chest=(0, 1 * q, 7 * c), neck=(-1, 0, -3 * c), head=(-2, 0, -3 * c))
    return d, (.016 * q, 0, 0), 0


def noi(s):
    a, b, e = math.sin(TAU * s), math.sin(TAU * 2 * s), math.sin(TAU * 3 * s)
    d = base()
    up = .5 - .5 * math.cos(TAU * s)
    d.update(spine=(1, 0, 2 * a), chest=(1 + b, 0, 5 * a), neck=(2 * b, 0, 3 * a), head=(4 * e, 2 * a, 6 * math.sin(TAU * s + .7)))
    d["upperArmR"] = (-26 - 8 * b, 10 + 5 * a, 0)
    d["foreArmR"] = (-78 - 16 * b, 0, -12 + 20 * a)
    d["handR"] = (-10 + 14 * e, 0, 10 * b)
    d["upperArmL"] = (-22 * up, 4 - 8 * up, 0)
    d["foreArmL"] = (-22 - 55 * up - 8 * up * b, 0, -14 * up)
    d["handL"] = (-10 * up, 0, 0)
    return d, (.006 * a, 0, 0), 0


def reo(s):
    j = max(0.0, math.sin(TAU * s))
    c = max(0.0, -math.sin(TAU * s))
    d = base()
    d.update(spine=(5 * c - 3 * j, 0, 0), chest=(3 * c - 6 * j, 0, 0), head=(-8 - 5 * j, 0, 0))
    both(d, "upperArm", (-14, -128 - 14 * j + 10 * c, 0))
    both(d, "foreArm", (-12, -16 - 28 * c + 8 * j, 0))
    both(d, "thigh", (-24 * c, -4, 0))
    both(d, "shin", (44 * c + 14 * j, 0, 0))
    both(d, "foot", (-20 * c + 26 * j, 4, 0))
    return d, (0, 0, 0), .10 * j


def danh(s):
    p = (.5 - .5 * math.cos(TAU * 2 * s)) ** 2
    d = base()
    d.update(hips=(5 + 4 * p, 0, -22 + 14 * p), spine=(5 + 4 * p, 0, -4 + 8 * p), chest=(2, 0, -10 + 26 * p), neck=(-4, 0, 14 - 18 * p),
             head=(-6 - 5 * p, 0, 18 - 24 * p))
    d["thighL"], d["shinL"], d["footL"] = (-42 - 9 * p, -8, 16 - 10 * p), (44 + 6 * p, 0, 0), (-7 - p, 6, 0)
    d["thighR"], d["shinR"], d["footR"] = (14 + 14 * p, 10, 0), (34 - 18 * p, 0, 0), (-28 + 2 * p, -6, 0)
    d["upperArmR"], d["foreArmR"] = (lerp(12, -78, p), lerp(12, 0, p), 0), (lerp(-98, -10, p), 0, lerp(8, 0, p))
    d["upperArmL"], d["foreArmL"] = (lerp(-52, -30, p), 0, lerp(-14, 0, p)), (lerp(-62, -92, p), 0, -20)
    return d, (0, -.06 * p, 0), 0


def quy(s):
    a, b = math.sin(TAU * s), math.sin(TAU * 2 * s)
    d = base()
    d.update(hips=(4, 0, 0), spine=(5 + 1.2 * a, 0, 0), chest=(4 - 2 * a, 0, 0), neck=(4, 0, 0), head=(9 + 1.5 * b, 0, 2 * a))
    d["thighL"], d["shinL"], d["footL"] = (-88, -8, 0), (86, 0, 0), (-2, 8, 0)
    d["thighR"], d["shinR"], d["footR"] = (2, 4, 0), (84, 0, 0), (68, 0, 0)
    d["upperArmL"], d["foreArmL"], d["handL"] = (-34 - a, 6, 0), (-36, 0, -8), (30, 0, 0)
    d["upperArmR"], d["foreArmR"] = (-8 - a, 4, 0), (-26, 0, 10)
    return d, (0, 0, 0), 0


RUN = [(-34, 16, 6), (-20, 40, -10), (2, 34, -20), (26, 18, 14), (20, 72, 34), (-12, 108, 18), (-46, 92, 4), (-52, 46, -2)]


def chay(s):
    c, q = math.cos(TAU * s), math.sin(TAU * s)
    d = base()
    for side, ph, sg in (("L", s, 1), ("R", s + .5, -1)):
        t, k, f = cyc(RUN, ph)
        d["thigh" + side], d["shin" + side], d["foot" + side] = (t, -1 * sg, 0), (max(4, k), 0, 0), (f, 0, 0)
        w = c * sg
        d["upperArm" + side] = (44 * w + 8, 9 * sg, 0)
        d["foreArm" + side] = (-78 + 16 * w, 0, 6 * sg)
    d.update(hips=(8, -2 * q, -9 * c), spine=(6, 2 * q, 8 * c), chest=(3, 0, 9 * c), neck=(-6, 0, -4 * c), head=(-8, 0, -4 * c))
    return d, (.01 * q, 0, 0), .075 * max(0.0, math.cos(2 * TAU * (s - .44)))


def cui(s):
    a = math.sin(TAU * s)
    d = base()
    d.update(hips=(26, 0, 0), spine=(14 + a, 0, 0), chest=(12 - a, 0, 0), neck=(-14, 0, 0), head=(-10, 0, 2 * a))
    both(d, "thigh", (-112, -14, 0))
    both(d, "shin", (112, 0, 0))
    both(d, "foot", (-26, 6, 0))
    both(d, "upperArm", (-52 - a, 4, 0))
    both(d, "foreArm", (-14, 0, 0))
    return d, (0, 0, 0), 0


def ngoi(s):
    a = math.sin(TAU * s)
    d = base()
    d.update(hips=(4, 0, 0), spine=(4 + a, 0, 0), chest=(2 - a, 0, 0), neck=(1, 0, 0), head=(-2, 0, 4 * a))
    both(d, "thigh", (-84, -9, 0))
    both(d, "shin", (62, 0, 0))
    both(d, "foot", (18, 4, 0))
    both(d, "upperArm", (-26 - a, 5, 0))
    both(d, "foreArm", (-44, 0, -8))
    return d, (0, 0, 0), 0


CLIPS = [("dung", dung, 96), ("di", di, 24), ("noi", noi, 72), ("reo", reo, 29), ("danh", danh, 38), ("quy", quy, 72),
         ("chay", chay, 16), ("cui", cui, 72), ("ngoi", ngoi, 72)]
arm.animation_data_create()
tracks = {}
for name, fn, n in CLIPS:
    act = bpy.data.actions.new(name)
    arm.animation_data.action = act
    prev = {}
    for fr in range(n + 1):
        pose, off, lift = fn((fr % n) / n)
        for pb in arm.pose.bones:
            R = REST[pb.name].to_3x3()
            q = (R.inverted() @ Euler([math.radians(a) for a in pose.get(pb.name, (0, 0, 0))]).to_matrix() @ R).to_quaternion()
            if pb.name in prev:
                q.make_compatible(prev[pb.name])
            prev[pb.name] = q.copy()
            pb.rotation_quaternion = q
            pb.location = (0, 0, 0)
        bpy.context.view_layer.update()
        # đặt điểm thấp nhất của bàn chân hoặc đầu gối đúng mặt đất
        low = min((arm.pose.bones[b].matrix @ REST[b].inverted() @ p).z for b, p in CONTACT)
        arm.pose.bones["hips"].location = REST["hips"].to_3x3().inverted() @ Vector((off[0], off[1], lift - low))
        for pb in arm.pose.bones:
            pb.keyframe_insert("rotation_quaternion", frame=fr)
        arm.pose.bones["hips"].keyframe_insert("location", frame=fr)
    slot = arm.animation_data.action_slot
    arm.animation_data.action = None
    tr = arm.animation_data.nla_tracks.new()
    tr.name = name
    st = tr.strips.new(name, 0, act)
    if st.action_slot is None:
        st.action_slot = slot
    tr.mute = True
    tracks[name] = tr

for pb in arm.pose.bones:
    pb.matrix_basis = Matrix()
scene.frame_start, scene.frame_end = 0, 96
os.makedirs(os.path.dirname(OUT), exist_ok=True)
bpy.ops.export_scene.gltf(filepath=OUT, export_format="GLB", export_animation_mode="NLA_TRACKS", export_force_sampling=True,
                          export_optimize_animation_size=True, export_yup=True, export_texcoords=False, export_skins=True)
tri = {o.name: sum(len(p.vertices) - 2 for p in o.data.polygons) for o in (body, short, long_)}
print("TRI", tri, "SIZE", os.path.getsize(OUT))

# ---------- Ảnh kiểm tra ----------
if PREVIEW:
    dg = bpy.context.evaluated_depsgraph_get()
    shots = [("dung", 0, 0, 0), ("dung", 24, 1, 35), ("di", 0, 1, 80), ("di", 6, 0, 80), ("di", 15, 1, 40), ("noi", 40, 1, 25),
             ("reo", 7, 0, 0), ("reo", 21, 0, 30), ("danh", 0, 0, 50), ("danh", 10, 0, 80), ("quy", 10, 1, 40), ("quy", 10, 0, 80), ("dung", 0, 1, 180),
             ("chay", 0, 0, 80), ("chay", 4, 0, 80), ("chay", 8, 0, 80), ("chay", 12, 0, 40), ("cui", 0, 0, 80), ("cui", 0, 0, 30), ("ngoi", 0, 0, 80)]
    for i, (clip, fr, lng, yaw) in enumerate(shots):
        for k, tr in tracks.items():
            tr.mute = k != clip
        scene.frame_set(fr)
        dg.update()
        for o in (body, long_ if lng else short):
            me = bpy.data.meshes.new_from_object(o.evaluated_get(dg))
            c = bpy.data.objects.new("x", me)
            scene.collection.objects.link(c)
            c.matrix_world = Matrix.Translation(((i % 7) * 1.0, 0, -(i // 7) * 2.15)) @ Matrix.Rotation(math.radians(yaw), 4, "Z")
    for o in (body, short, long_, arm):
        o.hide_render = True
    cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam"))
    scene.collection.objects.link(cam)
    cam.data.type, cam.data.ortho_scale = "ORTHO", 7.1
    cam.location, cam.rotation_euler = (3, -10, -.15), (math.pi / 2, 0, 0)
    scene.camera = cam
    r = scene.render
    r.engine = "BLENDER_WORKBENCH"
    scene.display.shading.color_type = "MATERIAL"
    scene.display.shading.show_cavity = True
    r.resolution_x, r.resolution_y, r.filepath = 1960, 1200, PREVIEW
    bpy.ops.render.render(write_still=True)
    cam.data.ortho_scale, cam.location = .62, (0, -10, 1.48)
    r.resolution_x, r.resolution_y, r.filepath = 700, 700, PREVIEW.replace(".png", "_mat.png")
    bpy.ops.render.render(write_still=True)
