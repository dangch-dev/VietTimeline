"""Thuyền buồm cánh dơi -> public/models/boat-junk.glb
Chạy: blender -b --factory-startup -P scripts/blender/thuyen.py
Toạ độ viết theo three.js (y lên, mũi thuyền +z), đổi sang Blender khi tạo lưới."""
import bpy, os
from math import sin, cos, pi
from mathutils import Vector as V

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'public', 'models', 'boat-junk.glb')
bpy.ops.wm.read_factory_settings(use_empty=True)
COL = {'Go': '7a5638', 'GoDam': '4e3727', 'GoSang': 'a98458', 'Vien': 'a23f2c', 'Trang': 'efe6cd', 'Buom': 'b0683f'}
bag = {k: ([], [], []) for k in COL}  # đỉnh, mặt, mượt

def add(m, vs, fs, smooth=False):
    v, f, s = bag[m]; o = len(v)
    v += [(p[0], -p[2], p[1]) for p in vs]
    f += [[i + o for i in q] for q in fs]; s += [smooth] * len(fs)
def grid(m, rows, smooth=False):
    n = len(rows[0])
    add(m, [p for r in rows for p in r], [(i*n+j, i*n+j+1, i*n+n+j+1, i*n+n+j) for i in range(len(rows)-1) for j in range(n-1)], smooth)
def box(m, w, h, d, c):
    x, y, z = c
    add(m, [(x+a*w/2, y+b*h/2, z+e*d/2) for a in (-1, 1) for b in (-1, 1) for e in (-1, 1)],
        [(0,1,3,2), (4,6,7,5), (0,4,5,1), (2,3,7,6), (0,2,6,4), (1,5,7,3)])
def tube(m, pts, r0, r1=None, seg=4):
    pts = [V(p) for p in pts]; n = len(pts); r1 = r0 if r1 is None else r1; vs = []
    for i, p in enumerate(pts):
        d = (pts[min(i+1, n-1)] - pts[max(i-1, 0)]).normalized()
        a = d.cross(V((0, 1, 0)) if abs(d.y) < .9 else V((1, 0, 0))).normalized(); c = d.cross(a)
        r = r0 + (r1-r0)*i/(n-1)
        vs += [p + a*cos(2*pi*k/seg)*r + c*sin(2*pi*k/seg)*r for k in range(seg)]
    add(m, vs, [(i*seg+k, i*seg+(k+1) % seg, (i+1)*seg+(k+1) % seg, (i+1)*seg+k) for i in range(n-1) for k in range(seg)]
        + [tuple(range(seg)), tuple(range((n-1)*seg, n*seg))], seg > 4)
def disc(m, k, x, y, z, r, t):
    vs = [(x + k*t, y, z)] + [(x, y + sin(a*pi/6)*r, z + cos(a*pi/6)*r*1.25) for a in range(12)]
    add(m, vs, [(0, 1+a, 1+(a+1) % 12) for a in range(12)])

# Thân: cùng công thức với hull() trong action.ts
L, N = 14, 20
def at(z):
    t = 2*z/L; a = min(1, abs(t)); bow = t > 0
    rise = 1.1 if bow else 1.5
    return (4 + ((1.5 if bow else 2.6) - 4)*a**2.8)/2, 1.1 + rise*a**2.4, -.7 + (.7 + rise*.35)*a**5
def side(z, v, k, off=0):
    w, t, b = at(z)
    return (k*(w*min(1, .1 + .93*v**.42)*(1 if v < .75 else 1 - (v-.75)*.12) + off), b + (t-b)*v, z)
def deck(z): return at(z)[1] - .475
Z = [-L/2 + L*i/N for i in range(N+1)]
ST = [0, .1, .25, .42, .58, .72, .86, 1]
for k in (-1, 1):
    for j in range(7):  # ván lợp chồng mí
        m = 'GoDam' if j < 2 else 'Vien' if j == 6 else 'Go'
        grid(m, [[side(z, ST[j], k, .05), side(z, ST[j+1], k)] for z in Z], True)
        if j: grid('GoDam', [[side(z, ST[j], k), side(z, ST[j], k, .05)] for z in Z])
    grid('Go', [[side(z, 1, k, -.12), (side(z, 1, k, -.14)[0], deck(z), z)] for z in Z])
    tube('GoSang', [side(z, 1, k, -.04) for z in Z], .1)
    tube('GoDam', [side(z, .72, k, .06) for z in Z], .085)
    tube('GoDam', [side(z, .5, k, .06) for z in Z], .06)
    zz = 5.9; p = side(zz, .8, k, .04)
    disc('Trang', k, p[0], p[1], zz, .34, .16)
    disc('GoDam', k, p[0] + k*.1, p[1], zz + .06, .16, .13)
for i in range(0, N):  # sàn từng tấm
    z0, z1 = Z[i], Z[i+1]
    grid('GoSang' if i % 2 else 'Go', [[(-at(z)[0]+.1, deck(z), z), (at(z)[0]-.1, deck(z), z)] for z in (z0, z1)])
for z in (-7, 7):  # vách mũi và lái
    add('Go', [side(z, v, -1) for v in ST] + [side(z, v, 1) for v in ST], [(j, j+1, j+9, j+8) for j in range(7)])
    w, t, b = at(z); s = 1 if z > 0 else -1
    box('Vien', w*2 + .1, .26, .16, (0, t - .1, z + s*.06))
    for q in (.35, .6): box('GoDam', w*1.75, .09, .1, (0, b + (t-b)*q, z + s*.04))
# Cabin và mui cong
box('GoSang', 2.7, 1.5, 2.6, (0, 1.65, -4))
for k in (-1, 1):
    for z in (-5.2, -4, -2.8): box('GoDam', .1, 1.5, .12, (k*1.36, 1.65, z))
    box('GoDam', .05, .5, .7, (k*1.37, 1.9, -3.4)); box('GoDam', .05, .5, .7, (k*1.37, 1.9, -4.6))
box('GoDam', .8, 1.15, .06, (0, 1.5, -2.68))
arc = lambda z, r=1: [(-cos(pi*a/10)*1.55*r, 2.35 + sin(pi*a/10)*.7*r, z) for a in range(11)]
grid('GoSang', [arc(-5.5), arc(-2.5)], True)
for z in (-5.5, -2.5): add('GoSang', arc(z), [tuple(range(11))])
for z in (-5.5, -4.5, -3.5, -2.5): tube('GoDam', arc(z, 1.02), .05)
# Bánh lái, tay lái, neo, hàng hoá
box('GoDam', .12, 1.9, .9, (0, 0, -7.35)); tube('GoDam', [(0, -.6, -7.1), (0, 2.9, -7.1)], .08, seg=6)
tube('GoSang', [(0, 2.85, -7.2), (0, 2.95, -5.7)], .05)
tube('GoDam', [(-1, at(6)[1]+.15, 6.2), (1, at(6)[1]+.15, 6.2)], .13, seg=6)
box('GoSang', .8, .6, .8, (-.9, .95, .6)); box('Go', .6, .45, .6, (-1, .87, 1.5))

def sail(y, z, h, w, yaw):
    R, C = 7, 6
    tube('GoDam', [(0, y-.6, z), (0, y+h*1.08, z)], h*.018, h*.009, 8)
    def p(v, u, off=0):
        lead = w*(.3 - .12*v); trail = -w*(.66 + .16*sin(v*pi) - .34*v**2.2)
        al = lead + (trail-lead)*u
        be = sin(u*pi)*w*.12 + h*.022 + off + sin((v*R % 1)*pi)*w*.03
        return (be*cos(yaw) + al*sin(yaw), y + h*(.12+.76*v) + u*h*(.02+.16*v*v), z + al*cos(yaw) - be*sin(yaw))
    us = [j/C for j in range(C+1)]
    for i in range(R):  # từng khoang vải phồng giữa hai nẹp
        grid('Buom', [[p((i + f)/R if f < 1 else (i+.9999)/R, u) for u in us] for f in (0, .33, .67, 1)], True)
    for i in range(R+1):
        v = i/R
        tube('GoSang' if 0 < i < R else 'GoDam', [p(min(v, .9999) if i == R else v, u, .05) for u in us], h*(.006 if 0 < i < R else .009))
        if i < R:  # dây lèo gom về đuôi buồm
            e = p(v, 1); tube('GoDam', [e, (e[0]*.4, y + .7, z - w*.95)], .014, seg=3)
    top = (0, y+h*1.05, z)
    tube('GoDam', [top, p(.9999, .45)], .02, seg=3)
    for k in (-1, 1):
        for dz in (-.7, .5): tube('GoDam', [top, side(max(-7, min(6.6, z+dz)), 1, k, -.05)], .018, seg=3)
    box('Vien', .04, .35, .9, (0, y+h*1.06, z-.45))
sail(.7, 1, 10, 5.6, .6)
sail(1.2, 5, 6.4, 3.4, .75)
tube('GoDam', [(0, 11.2, 1), (0, 8, 5), (0, 2.2, 6.9)], .018, seg=3)

tri = 0
for n, (v, f, s) in bag.items():
    me = bpy.data.meshes.new(n); me.from_pydata(v, [], f)
    c = [((int(COL[n][i:i+2], 16)/255 + .055)/1.055)**2.4 for i in (0, 2, 4)]
    mt = bpy.data.materials.new(n); mt.use_nodes = True
    bs = next(x for x in mt.node_tree.nodes if x.type == 'BSDF_PRINCIPLED')
    bs.inputs['Base Color'].default_value = (*c, 1); bs.inputs['Roughness'].default_value = .85
    me.materials.append(mt); me.polygons.foreach_set('use_smooth', s); me.update()
    bpy.context.scene.collection.objects.link(bpy.data.objects.new(n, me))
    tri += sum(len(q)-2 for q in f)
bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', export_yup=True, export_texcoords=False)
print('TRI', tri, 'KB', os.path.getsize(OUT)//1024)
