# Builds the props of the two oil paintings and bakes the parts that never move, seen from the painting's fixed eye (timeline.js EYE).
#   blender -b -P tools/build_still.py -- still|home [--k 1.0] [--spp 192] [--out dir]
# Output: assets/oils/<name>_color.jpg, _normal.jpg, _data.png (R,G = depth, B = object id), _env.jpg (light around the sitter).
import bpy, sys, os, math, numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
from oils_kit import *; import oils_tex as T
A = sys.argv[sys.argv.index('--') + 1:]; NAME = A[0]; opt = lambda k, d: type(d)(A[A.index('--' + k) + 1]) if '--' + k in A else d
OUT = opt('out', os.path.join(os.path.dirname(HERE), 'assets', 'oils')); K = opt('k', 1.0); SPP = opt('spp', 192); os.makedirs(OUT, exist_ok=True)
W, H, PX, PY = (7.0, 5.0, 2304, 1650) if NAME == 'still' else (4.6, 4.8, 1536, 1600)
bpy.ops.wm.read_factory_settings(use_empty=True); S = bpy.context.scene
run = lambda f: exec(compile(open(os.path.join(HERE, f), encoding='utf8').read(), f, 'exec'), globals())

# ---------- shared pieces ----------
def box(x0, y0, z0, x1, y1, z1):
    v = [(x, y, z) for x in (x0, x1) for y in (y0, y1) for z in (z0, z1)]; return v, [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]
def world(c, s): w = bpy.data.worlds.new('w'); S.world = w; w.use_nodes = True; b = w.node_tree.nodes['Background']; b.inputs[0].default_value = (*lin(c), 1); b.inputs[1].default_value = s
def gold(n, r=.24): return mat(n, 'a8701e', 'f0c25a', c3='d49a34', metal=1, rough=r, rough2=r + .2, nscale=6, ndetail=10, bump=.25, bscale=30, wear='6a3f16', wscale=4)
def light(name, loc, target, size, power, col, spot=None):
    d = bpy.data.lights.new(name, 'SPOT' if spot else 'AREA'); d.energy = power; d.color = lin(col)
    if spot: d.spot_size = math.radians(spot); d.spot_blend = 1; d.shadow_soft_size = size
    else: d.shape = 'DISK'; d.size = size
    o = bpy.data.objects.new(name, d); S.collection.objects.link(o); o.location = loc; o.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); o.visible_camera = False; return o
def leaf_mesh(m, L=.62, w=.17, curl=.5, fold=.35, seed=0):
    def fn(u, v):
        s = v * 2 - 1; ww = w * np.sin(PI * np.clip(u, 0, 1) ** .8) ** .8 * (1 + .05 * np.sin(u * 30 + seed)); y = s * ww; c = max(curl * 1.6, .01)
        z = np.abs(s) * ww * fold + .025 * np.sin(u * 9 + s * 3 + seed) * np.abs(s); return L * np.sin(c * u) / c, y, z + L * (np.cos(c * u) - 1) / c
    return grid('leaf', fn, 28, 13, m)

run('oils_more.py')
if NAME == 'home': run('oils_home.py'); home()
else: run('oils_still.py'); still()
run('oils_bake.py')
