# Modelling kit for tools/build_still.py: parametric surfaces, tubes, lathes, procedural materials and numpy-painted textures.
# Blender axes: X right, Y away from the viewer (= -z of the film), Z up. Units = wall units of src/timeline.js.
import bpy, math, numpy as np
from mathutils import Vector, Matrix, Euler
PI = math.pi

# ---------- noise ----------
def _h(ix, iy, s):
    n = (ix * 374761393 + iy * 668265263 + s * 974634777) & 0xffffffff
    n = ((n ^ (n >> 13)) * 1274126177) & 0xffffffff
    return ((n ^ (n >> 16)) & 0xffffff) / 0xffffff
def vnoise(x, y, seed=0):
    x = np.asarray(x, float); y = np.asarray(y, float)
    ix = np.floor(x).astype(np.int64); iy = np.floor(y).astype(np.int64); fx = x - ix; fy = y - iy
    u = fx * fx * fx * (fx * (fx * 6 - 15) + 10); v = fy * fy * fy * (fy * (fy * 6 - 15) + 10)
    a, b, c, d = _h(ix, iy, seed), _h(ix + 1, iy, seed), _h(ix, iy + 1, seed), _h(ix + 1, iy + 1, seed)
    return (a + (b - a) * u) * (1 - v) + (c + (d - c) * u) * v
def fbm(x, y, o=5, seed=0, g=0.5):
    s, a, n = 0, 1, 0
    for i in range(o):
        s = s + a * vnoise(np.asarray(x) * 2 ** i, np.asarray(y) * 2 ** i, seed + i * 17); n += a; a *= g
    return s / n
def ss(a, b, x): k = np.clip((np.asarray(x, float) - a) / (b - a), 0, 1); return k * k * (3 - 2 * k)
def mix(a, b, k): k = np.asarray(k)[..., None]; return np.asarray(a, float) * (1 - k) + np.asarray(b, float) * k
def srgb(h): return np.array([int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)])
def lin(h):
    if isinstance(h, str): h = srgb(h)
    h = np.asarray(h, float); return tuple(np.where(h <= .04045, h / 12.92, ((h + .055) / 1.055) ** 2.4))
def rnd(seed): return np.random.default_rng(seed)

# ---------- images ----------
def image(name, rgb, srgb=True):
    h, w = rgb.shape[:2]; im = bpy.data.images.new(name, w, h, alpha=False, float_buffer=False)
    if not srgb: im.colorspace_settings.name = 'Non-Color'
    px = np.ones((h, w, 4), np.float32); px[..., :3] = np.clip(rgb, 0, 1); im.pixels.foreach_set(px.ravel()); im.pack(); return im

# ---------- meshes ----------
def obj(name, v, f, mat=None, uv=None, smooth=True, idx=0, loc=None, rot=None, scale=None, mats=None, fmat=None):
    me = bpy.data.meshes.new(name); v = np.asarray(v, np.float64)
    me.from_pydata(v.tolist(), [], f.tolist() if isinstance(f, np.ndarray) else f); me.update()
    if uv is not None:
        l = me.uv_layers.new(name='uv'); li = np.zeros(len(me.loops), np.int32); me.loops.foreach_get('vertex_index', li)
        l.data.foreach_set('uv', np.asarray(uv, np.float32)[li].ravel())
    if smooth: me.polygons.foreach_set('use_smooth', [True] * len(me.polygons))
    o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o)
    for m in (mats or ([mat] if mat else [])): me.materials.append(m)
    if fmat is not None: me.polygons.foreach_set('material_index', np.asarray(fmat, np.int32))
    return put(o, loc, rot, scale, idx)
def put(o, loc=None, rot=None, scale=None, idx=None):
    if loc is not None: o.location = [float(x) for x in loc]
    if rot is not None: o.rotation_euler = [float(x) for x in rot]
    if scale is not None: o.scale = scale if hasattr(scale, '__len__') else (scale,) * 3
    if idx is not None: o.pass_index = idx
    return o
def dup(o, loc=None, rot=None, scale=None, idx=None, mat=None):
    n = o.copy(); bpy.context.scene.collection.objects.link(n)
    if mat: n.data = o.data.copy(); n.data.materials.clear(); n.data.materials.append(mat)
    return put(n, loc, rot, scale, idx)
def grid(name, fn, nu, nv, mat, cu=False, cv=False, idx=0, flip=False, su=1, sv=1, **k):
    """surface P(u, v), u,v in 0..1; cu/cv = closed. Closed directions keep a duplicate seam row so UVs do not wrap back."""
    U = np.linspace(0, 1, nu); V = np.linspace(0, 1, nv); u, v = np.meshgrid(U, V, indexing='ij')
    p = np.stack(np.broadcast_arrays(*fn(u, v)), -1).reshape(-1, 3)
    A, B = np.meshgrid(np.arange(nu - 1), np.arange(nv - 1), indexing='ij'); A = A.ravel(); B = B.ravel(); q = lambda i, j: i * nv + j
    f = np.stack([q(A, B), q(A + 1, B), q(A + 1, B + 1), q(A, B + 1)], 1)
    if flip: f = f[:, ::-1]
    return obj(name, p, f, mat, uv=np.stack([u.ravel() * su, v.ravel() * sv], 1), idx=idx, **k)
def lathe(name, prof, mat, seg=96, idx=0, sub=6, wob=None, **k):
    pr = smoothline(np.asarray(prof, float), sub) if sub else np.asarray(prof, float); n = len(pr)
    def fn(u, v):
        i = np.clip(v * (n - 1), 0, n - 1).round().astype(int); r = pr[i, 0]; z = pr[i, 1]; a = u * 2 * PI
        if wob: r = r * (1 + wob(a, z))
        return r * np.cos(a), r * np.sin(a), z
    return grid(name, fn, seg + 1, n, mat, idx=idx, **k)
def smoothline(p, sub=8, closed=False):
    p = np.asarray(p, float); n = len(p); out = []
    for i in range(n if closed else n - 1):
        g = (lambda j: p[j % n]) if closed else (lambda j: p[min(max(j, 0), n - 1)])
        a, b, c, d = g(i - 1), g(i), g(i + 1), g(i + 2)
        for s in range(sub):
            t = s / sub; out.append(.5 * ((2 * b) + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - 3 * c + d - a) * t ** 3))
    out.append(p[0] if closed else p[-1])
    return np.array(out)
def frames(p):
    t = np.gradient(p, axis=0); t /= np.linalg.norm(t, axis=1, keepdims=True) + 1e-9
    n = np.zeros_like(p); r = np.array([0, 0, 1.]) if abs(t[0][2]) < .9 else np.array([1., 0, 0])
    for i in range(len(p)):
        r = r - t[i] * r.dot(t[i]); r /= np.linalg.norm(r) + 1e-9; n[i] = r
    return t, n, np.cross(t, n)
def tube(name, pts, rad, mat, seg=8, sub=6, closed=False, idx=0, twist=0, strands=0, amp=.5, **k):
    p = smoothline(pts, sub, closed) if sub else np.asarray(pts, float); n = len(p); t, a, b = frames(p)
    R = np.interp(np.linspace(0, 1, n), np.linspace(0, 1, len(rad)), rad) if hasattr(rad, '__len__') else np.full(n, float(rad))
    def fn(u, v):
        i = (v * (n - 1)).round().astype(int); an = u * 2 * PI
        r = R[i] * (1 + (amp * (np.abs(np.cos(an * strands / 2 + twist * v)) - .6) if strands else 0))
        q = p[i] + a[i] * (r * np.cos(an))[..., None] + b[i] * (r * np.sin(an))[..., None]; return q[..., 0], q[..., 1], q[..., 2]
    return grid(name, fn, seg + 1, n, mat, idx=idx, **k)
def ball(name, mat, r=1., nu=48, nv=28, disp=None, idx=0, **k):
    def fn(u, v):
        a = u * 2 * PI; th = v * PI; x, y, z = np.sin(th) * np.cos(a), np.sin(th) * np.sin(a), np.cos(th)
        R = r * (1 + (disp(x, y, z, a, th) if disp else 0)); return x * R, y * R, z * R
    return grid(name, fn, nu + 1, nv, mat, flip=True, idx=idx, **k)
def merge(objs, name):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]; bpy.ops.object.join(); objs[0].name = name; return objs[0]

# ---------- materials ----------
def mat(name, c1, c2=None, rough=.6, metal=0., nscale=6., ndetail=6., bump=0., bscale=30., bkind='noise', img=None, uvscale=None, imgbump=0., rough2=None,
        sss=0., sssr=(.2, .08, .04), trans=0., ior=1.45, coat=0., sheen=0., emit=0., spec=.5, wear=None, wscale=3., aniso=0., c3=None, coord='Object', stretch=(1, 1, 1)):
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; N, L = nt.nodes, nt.links; b = N['Principled BSDF']
    def nd(t, **k):
        n = N.new(t)
        for a, v in k.items(): setattr(n, a, v)
        return n
    tc = nd('ShaderNodeTexCoord'); mp = nd('ShaderNodeMapping'); mp.inputs['Scale'].default_value = stretch; L.new(tc.outputs[coord], mp.inputs[0]); P = mp.outputs[0]
    def noise(s, d=6., r=.55):
        n = nd('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = s; n.inputs['Detail'].default_value = d; n.inputs['Roughness'].default_value = r; L.new(P, n.inputs['Vector']); return n.outputs[0]
    n1 = noise(nscale, ndetail); rm = nd('ShaderNodeValToRGB'); L.new(n1, rm.inputs[0]); e = rm.color_ramp.elements; e[0].position, e[1].position = .32, .7
    A = lin(c1); B = lin(c2) if c2 else A; e[0].color = (*A, 1); e[1].color = (*B, 1)
    if c3: x = e.new(.52); x.color = (*lin(c3), 1)
    col = rm.outputs[0]; bh = None
    if img is not None:
        t = nd('ShaderNodeTexImage', image=img, extension='REPEAT'); um = nd('ShaderNodeMapping'); um.inputs['Scale'].default_value = (*(uvscale or (1, 1)), 1); L.new(tc.outputs['UV'], um.inputs[0]); L.new(um.outputs[0], t.inputs[0])
        if c2:   # multiply by the mottling
            mx = nd('ShaderNodeMix', data_type='RGBA', blend_type='MULTIPLY'); mx.inputs[0].default_value = 1; L.new(t.outputs[0], mx.inputs[6]); L.new(col, mx.inputs[7]); col = mx.outputs[2]
        else: col = t.outputs[0]
        if imgbump: bw = nd('ShaderNodeRGBToBW'); L.new(t.outputs[0], bw.inputs[0]); bh = (bw.outputs[0], imgbump)
    if wear:
        w = noise(wscale, 10, .7); wr = nd('ShaderNodeValToRGB'); L.new(w, wr.inputs[0]); wr.color_ramp.elements[0].position = .52; wr.color_ramp.elements[1].position = .66
        mx = nd('ShaderNodeMix', data_type='RGBA'); L.new(wr.outputs[0], mx.inputs[0]); L.new(col, mx.inputs[6]); mx.inputs[7].default_value = (*lin(wear), 1); col = mx.outputs[2]
    L.new(col, b.inputs['Base Color'])
    b.inputs['Metallic'].default_value = metal; b.inputs['Specular IOR Level'].default_value = spec; b.inputs['IOR'].default_value = ior
    if rough2 is not None:
        r = nd('ShaderNodeMapRange'); L.new(noise(nscale * 2.3, 8), r.inputs[0]); r.inputs[1].default_value = .35; r.inputs[2].default_value = .65; r.inputs[3].default_value = rough; r.inputs[4].default_value = rough2; L.new(r.outputs[0], b.inputs['Roughness'])
    else: b.inputs['Roughness'].default_value = rough
    if sss: b.inputs['Subsurface Weight'].default_value = sss; b.inputs['Subsurface Radius'].default_value = sssr; b.inputs['Subsurface Scale'].default_value = .5
    b.inputs['Transmission Weight'].default_value = trans; b.inputs['Coat Weight'].default_value = coat; b.inputs['Coat Roughness'].default_value = .12; b.inputs['Sheen Weight'].default_value = sheen; b.inputs['Anisotropic'].default_value = aniso
    if emit: L.new(col, b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value = emit
    nrm = None
    def add(h, s, dist):
        nonlocal nrm
        bp = nd('ShaderNodeBump'); bp.inputs['Strength'].default_value = min(1, s); bp.inputs['Distance'].default_value = dist; L.new(h, bp.inputs['Height'])
        if nrm: L.new(nrm, bp.inputs['Normal'])
        nrm = bp.outputs[0]
    if bump:
        if bkind in ('pores', 'crack'):
            v = nd('ShaderNodeTexVoronoi', feature='F1' if bkind == 'pores' else 'DISTANCE_TO_EDGE'); v.inputs['Scale'].default_value = bscale; L.new(P, v.inputs['Vector'])
            rr = nd('ShaderNodeMapRange'); rr.inputs[2].default_value = .35 if bkind == 'pores' else .06; L.new(v.outputs[0], rr.inputs[0]); add(rr.outputs[0], bump, .02)
        else: add(noise(bscale, 8, .6), bump, .03)
    if bh: add(bh[0], min(1, bh[1]), .02)
    if nrm: L.new(nrm, b.inputs['Normal'])
    return m
def wood(name, a, b, scale=1.4, rough=.42, axis=0):
    s = [9, 9, 9]; s[axis] = .7
    return mat(name, a, b, rough=rough, rough2=rough + .22, nscale=scale, ndetail=10, bump=.35, bscale=scale * 4, stretch=s, wear='1a0d06', wscale=1.2, coat=.15)
