"""Voi có xương. Chạy: blender -b --factory-startup -P scripts/blender/voi.py -> public/models/voi.glb
Tọa độ viết theo three.js (y lên, mặt hướng +z), V() đổi sang Blender."""
import bpy, math, os
from mathutils import Vector, Matrix, Quaternion
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "public", "models", "voi.glb")
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
sc.render.fps = 30
V = lambda x, y, z: Vector((x, -z, y))

def mat(n, h):
    m = bpy.data.materials.new(n)
    m.use_nodes = True
    p = next(k for k in m.node_tree.nodes if k.type == "BSDF_PRINCIPLED")
    c = [((int(h[i:i + 2], 16) / 255 + .055) / 1.055) ** 2.4 for i in (0, 2, 4)]
    p.inputs["Base Color"].default_value = (*c, 1)
    p.inputs["Roughness"].default_value = .85
    m.diffuse_color = (*c, 1)
    return m
DA, NGA, MAT = mat("Da", "77736e"), mat("Nga", "eee3c8"), mat("Mat", "1d1a18")

def ball(p, r, m=DA, rot=(0, 0, 0), sub=3):
    """r = bán kính theo trục x, y, z của three."""
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=sub, radius=1)
    o = bpy.context.object
    o.data.transform(Matrix.Translation(V(*p)) @ Matrix.Rotation(rot[1], 4, "Z") @ Matrix.Rotation(rot[0], 4, "X") @ Matrix.Diagonal((r[0], r[2], r[1], 1)))
    o.data.materials.append(m)
    return o
def tube(pts, ra, rb, m=DA, step=.3, sub=2):
    out, n = [], len(pts) - 1
    for i in range(n):
        a, b = Vector(pts[i]), Vector(pts[i + 1])
        k = max(1, int((b - a).length / (step * min(ra, rb) + .02)))
        for j in range(k + (i == n - 1)):
            t = j / k
            r = ra + (rb - ra) * (i + t) / n
            out.append(ball(a.lerp(b, t), (r,) * 3, m, sub=sub))
    return out
def join(obs, name):
    bpy.ops.object.select_all(action="DESELECT")
    for o in obs: o.select_set(True)
    bpy.context.view_layer.objects.active = obs[0]
    if len(obs) > 1: bpy.ops.object.join()
    obs[0].name = name
    return obs[0]
def mod(o, t, **k):
    bpy.context.view_layer.objects.active = o
    m = o.modifiers.new("m", t)
    for a, b in k.items(): setattr(m, a, b)
    bpy.ops.object.modifier_apply(modifier=m.name)

# Thân, đầu, vòi, chân, đuôi: gộp rồi làm mịn
b = [ball((0, 2.05, -.2), (.98, 1.0, 1.55)), ball((0, 1.98, -1.1), (.87, .93, .85)), ball((0, 2.05, .9), (.82, .92, .8)),
     ball((0, 2.35, 1.4), (.62, .68, .6)), ball((0, 2.55, 1.75), (.62, .72, .62)), ball((.2, 3.0, 1.68), (.3, .27, .36)), ball((-.2, 3.0, 1.68), (.3, .27, .36)),
     ball((0, 2.0, 2.0), (.36, .3, .38))]
TR = [(0, 2.4, 2.2), (0, 1.88, 2.55), (0, 1.3, 2.66), (0, .82, 2.65), (0, .52, 2.85)]
b += tube(TR, .33, .11)
b += tube([(0, 2.3, -1.85), (0, 1.7, -2.1), (0, 1.0, -2.08)], .085, .05)
b.append(ball((0, .9, -2.08), (.09, .17, .09)))
LEG = {"FL": (.5, .92), "FR": (-.5, .92), "BL": (.5, -1.2), "BR": (-.5, -1.2)}
for x, z in LEG.values():
    b += tube([(x, 1.7, z), (x, .85, z + (.05 if z > 0 else .1)), (x, .3, z)], .42, .27)
    b.append(ball((x, .2, z + .03), (.33, .2, .35)))
body = join(b, "Voi")
mod(body, "REMESH", mode="VOXEL", voxel_size=.05)
mod(body, "SMOOTH", factor=.5, iterations=7)
body.data.calc_loop_triangles()
mod(body, "DECIMATE", ratio=min(1, 4300 / len(body.data.loop_triangles)))
for v in body.data.vertices: v.co.z = max(v.co.z, .0)

SEG = [("body", (0, 2.05, -1.2), (0, 2.05, .7), .95), ("head", (0, 2.4, 1.5), (0, 2.7, 1.75), .65),
       ("trunk1", TR[0], TR[1], .28), ("trunk2", TR[1], TR[2], .22), ("trunk3", TR[2], TR[4], .16),
       ("tail", (0, 2.2, -1.95), (0, .9, -2.08), .1)]
for n, (x, z) in LEG.items():
    SEG += [("upper" + n, (x, 1.45, z), (x, .85, z), .36), ("lower" + n, (x, .72, z), (x, .1, z), .3)]
def weigh(o, f):
    for v in o.data.vertices:
        w = sorted(f(v.co).items(), key=lambda q: -q[1])[:4]
        s = sum(q[1] for q in w)
        for n, a in w:
            if a / s > .01: (o.vertex_groups.get(n) or o.vertex_groups.new(name=n)).add([v.index], a / s, "REPLACE")
def near(p):
    r = {}
    for n, a, c, rad in SEG:
        a, c = V(*a), V(*c)
        t = max(0, min(1, (p - a).dot(c - a) / (c - a).length_squared))
        r[n] = (rad / max(.03, (p - a - (c - a) * t).length)) ** 7
    return r
weigh(body, near)
parts = [body]
for s, k in (("L", 1), ("R", -1)):
    e = ball((0, 0, 0), (.05, .66, .56), sub=3)
    for v in e.data.vertices:   # vành tai: trên rộng, dưới nhọn, cong ra sau
        q = v.co
        q.y *= 1 + .28 * q.z
        q.x += .22 * (q.y / .56) ** 2 - .05
    e.data.transform(Matrix.Translation(V(.8 * k, 2.42, 1.22)) @ Matrix.Rotation(-.5 * k, 4, "Z") @ Matrix.Diagonal((k, 1, 1, 1)))
    if k < 0: e.data.flip_normals()
    mod(e, "DECIMATE", ratio=.4)
    weigh(e, lambda p, s=s: {"ear" + s: max(0, min(1, (p.y + 1.72) / .3)), "head": 1 - max(0, min(1, (p.y + 1.72) / .3)) + 1e-4})
    t = join(tube([(.32 * k, 2.15, 2.12), (.42 * k, 1.85, 2.6), (.42 * k, 1.84, 3.05), (.36 * k, 2.04, 3.4)], .095, .03, NGA, step=.5, sub=1), "tusk")
    mod(t, "REMESH", mode="VOXEL", voxel_size=.03)
    mod(t, "SMOOTH", factor=.5, iterations=3)
    mod(t, "DECIMATE", ratio=min(1, 260 / (2 * len(t.data.polygons))))
    y = ball((.52 * k, 2.62, 2.12), (.06, .065, .065), MAT, sub=2)
    for o in (t, y): weigh(o, lambda p: {"head": 1})
    parts += [e, t, y]
voi = join(parts, "Voi")
bpy.ops.object.shade_smooth()

arm = bpy.data.objects.new("XuongVoi", bpy.data.armatures.new("XuongVoi"))
sc.collection.objects.link(arm)
bpy.context.view_layer.objects.active = arm
bpy.ops.object.mode_set(mode="EDIT")
def bone(n, a, c, p=None):
    e = arm.data.edit_bones.new(n)
    e.head, e.tail = V(*a), V(*c)
    if p: e.parent = arm.data.edit_bones[p]
bone("body", (0, 2.05, -1.0), (0, 2.05, .9))
bone("head", (0, 2.3, 1.3), (0, 2.7, 1.9), "body")
bone("trunk1", TR[0], TR[1], "head"); bone("trunk2", TR[1], TR[2], "trunk1"); bone("trunk3", TR[2], TR[4], "trunk2")
for s, k in (("L", 1), ("R", -1)): bone("ear" + s, (.6 * k, 2.5, 1.6), (.95 * k, 2.4, .9), "head")
bone("tail", (0, 2.25, -1.9), (0, .9, -2.08), "body")
for n, (x, z) in LEG.items():
    bone("upper" + n, (x, 1.5, z), (x, .78, z), "body"); bone("lower" + n, (x, .78, z), (x, .05, z), "upper" + n)
bpy.ops.object.mode_set(mode="OBJECT")
voi.parent = arm
voi.modifiers.new("Armature", "ARMATURE").object = arm

def pose(n, fr, x=0, y=0, z=0):
    """Xoay quanh trục three.js."""
    pb = arm.pose.bones[n]
    pb.rotation_mode = "QUATERNION"
    r = pb.bone.matrix_local.to_quaternion()
    q = Quaternion((0, 0, 1), y) @ Quaternion((1, 0, 0), x) @ Quaternion((0, 1, 0), -z)
    pb.rotation_quaternion = r.inverted() @ q @ r
    pb.keyframe_insert("rotation_quaternion", frame=fr)
S = lambda t, k=1, p=0: math.sin(2 * math.pi * (t * k + p))
arm.animation_data_create()
def clip(name, N, f):
    arm.animation_data.action = None
    for i in range(0, N + 1, 4):
        f(i / N, i)
    a = arm.animation_data.action
    a.name = name
    arm.animation_data.action = None
    tr = arm.animation_data.nla_tracks.new()
    tr.name = name
    tr.strips.new(name, 0, a).name = name
    tr.mute = True
def dung(t, f):
    pose("body", f, .008 * S(t)); pose("head", f, .04 * S(t, 1, .1), .07 * S(t))
    for i, a in ((1, .07), (2, .13), (3, .2)): pose(f"trunk{i}", f, a * .6 * S(t, 1, -.1 * i), 0, a * S(t, 1, -.12 * i))
    flap = .2 + .2 * S(t, 2, -.25)
    pose("earL", f, 0, -flap); pose("earR", f, 0, flap)
    pose("tail", f, .05 * S(t), 0, .22 * S(t, 2))
    for n in LEG: pose("upper" + n, f); pose("lower" + n, f)
def di(t, f):
    pose("body", f, .015 * S(t, 2), 0, .025 * S(t)); pose("head", f, .06 * S(t, 2, .2), .04 * S(t))
    for i, a in ((1, .06), (2, .1), (3, .16)): pose(f"trunk{i}", f, a * S(t, 2, -.1 * i), 0, a * S(t, 1, -.1 * i))
    flap = .15 + .13 * S(t, 2)
    pose("earL", f, 0, -flap); pose("earR", f, 0, flap)
    pose("tail", f, .06, 0, .2 * S(t))
    for n, p in (("BR", 0), ("FR", .25), ("BL", .5), ("FL", .75)):
        pose("upper" + n, f, .3 * S(t, 1, p)); pose("lower" + n, f, .55 * max(0, -S(t, 1, p + .25)))
clip("dung", 120, dung)
clip("di", 48, di)
voi.data.calc_loop_triangles()
print("TRIS", len(voi.data.loop_triangles))
bpy.ops.export_scene.gltf(filepath=OUT, export_format="GLB", export_animation_mode="NLA_TRACKS", export_yup=True)
