# Carves the museum: frame mouldings, corner cartouches, cornice, dado, tufted bench. Every shape is a formula, nothing is downloaded.
#   blender -b --factory-startup -P tools/build_museum.py -- [--samples 48]      -> assets/museum/pieces.bin (gzip)
# A piece is a mesh with baked per-vertex data: r = ambient occlusion (dust sits there), g = convex edges (wear shows there), b = gilding mask.
# Frame pieces use (s along the side, d outward from the sight edge, z off the wall). src/museum/frames.js repeats and mitres them.
import bpy, sys, os, json, gzip, struct
import numpy as np
from math import pi, sin, cos

ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
SAMPLES = int(ARGS[ARGS.index('--samples') + 1]) if '--samples' in ARGS else 48
OUT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'assets', 'museum', 'pieces.bin')
np.seterr(all='ignore')


class Piece:
    def __init__(s, name, repeat=0.0, wall=True):
        s.name, s.repeat, s.wall, s.P, s.F, s.G, s.n = name, repeat, wall, [], [], [], 0

    def grid(s, P, gilt=1.0, close_u=False, close_v=False, out='z', ref=None):
        """P[nu, nv, 3]. out: 'z' = mean normal looks off the wall, 'ref' = away from the per-row reference points"""
        P = np.asarray(P, float); nu, nv = P.shape[:2]; idx = np.arange(nu * nv).reshape(nu, nv)
        a = idx if not close_u else np.vstack([idx, idx[:1]]); a = a if not close_v else np.hstack([a, a[:, :1]])
        q = np.stack([a[:-1, :-1], a[1:, :-1], a[1:, 1:], a[:-1, 1:]], -1).reshape(-1, 4); V = P.reshape(-1, 3)
        n = np.cross(V[q[:, 2]] - V[q[:, 0]], V[q[:, 3]] - V[q[:, 1]]); c = V[q].mean(1)
        if out == 'z': sgn = n[:, 2].sum()
        else: R = np.repeat(np.asarray(ref, float)[:, None], nv, 1).reshape(-1, 3); sgn = (n * (c - R[q].mean(1))).sum()
        if sgn < 0: q = q[:, ::-1]
        s.P.append(V); s.F.append(q + s.n); s.G.append(np.full(len(V), gilt) if np.isscalar(gilt) else np.asarray(gilt, float).reshape(-1)); s.n += len(V)

    def mirrored(s, f, flip=True):
        P, F, G = np.vstack(s.P), np.vstack(s.F), np.concatenate(s.G); s.P.append(f(P)); s.F.append((F[:, ::-1] if flip else F) + s.n); s.G.append(G); s.n *= 2

    def mesh(s): return np.vstack(s.P), np.vstack(s.F), np.concatenate(s.G)


# ---------------------------------------------------------------- ornament
def leaf(L, W, a0=25, bend=-60, curl=0, N=5, nu=46, nv=25, relief=1.0, sweep=0.55):
    """Acanthus leaf: deep eyes between plump, toothed lobes, a channelled midrib, edges cupped up, tip curling. Returns (along, across, up)."""
    nu = int(nu * 1.35); u = np.linspace(0, 1, nu)[:, None]; v = np.linspace(-1, 1, nv)[None]; av = np.abs(v)
    ang = np.radians(a0 + bend * u + curl * u ** 5); du = L / (nu - 1)
    cx = np.cumsum(np.cos(ang), 0) * du; cz = np.cumsum(np.sin(ang), 0) * du
    env = np.power(np.sin(pi * np.clip(u * 0.92 + 0.07, 0, 1) ** 0.9), 0.65); env = env * (0.60 + 0.40 * (1 - u) ** 0.5) + 0.015
    n = max(1, N - 1); g = lambda q: q ** 0.86 * n; f = g(u) - np.floor(np.clip(g(u), 0, n - 1e-6)); lobe = np.power(np.sin(pi * np.clip(f, 0.001, 0.999)), 0.62) if N > 1 else np.ones_like(u)
    teeth = 1 - 0.10 * np.abs(np.sin(3 * pi * f)) ** 3 if N > 2 else 1.0; w = W * 0.5 * env * (0.40 + 0.66 * lobe * teeth); y = v * w
    push = sweep * w * av ** 1.5; body = av ** 0.7 * (lobe - 0.45); rib = np.exp(-((av - 0.13) / 0.075) ** 2) * 0.075 - np.exp(-(v / 0.07) ** 2) * 0.05; vein = -0.045 * np.exp(-((f - 0.5) / 0.085) ** 2) * np.clip((av - 0.2) * 2, 0, 1)
    h = W * relief * (0.20 * body - 0.20 * av ** 2 + 0.22 * av ** 6 + rib + vein + 0.03 * np.cos(6 * pi * (f - 0.5)) * av * (av < 0.98)) * (0.35 + 0.65 * env)
    x = cx + push * np.cos(ang) - h * np.sin(ang); z = cz + push * np.sin(ang) + h * np.cos(ang)
    return np.stack([x, y + 0 * x, z], -1)


def put(P, o, heading, tilt=0.0, z=(0, 0, 1)):
    """place an (along, across, up) grid on the face of the frame: heading in degrees in the (s, d) plane"""
    h = np.radians(heading); X = np.array([cos(h), sin(h), 0]); Y = np.array([-sin(h), cos(h), 0]); Z = np.array([0, 0, 1.0]); t = np.radians(tilt)
    X, Z = X * cos(t) + Z * sin(t), Z * cos(t) - X * sin(t)
    return np.asarray(o) + P[..., :1] * X + P[..., 1:2] * Y + P[..., 2:] * Z


def wrap(P, s0, dc, zc, r, sgn=1):
    """lay a leaf along the side over a round moulding of radius r"""
    a = P[..., 1] / r * 1.0; R = r + P[..., 2]; return np.stack([s0 + sgn * P[..., 0], dc + R * np.sin(a), zc + R * np.cos(a)], -1)


def tube(pc, C, r, na=20, flat=0.8, ribs=3, groove=0.2, gilt=1.0, up=(0, 0, 1)):
    """grooved strap swept along C[n, 3] with radius r[n]"""
    C = np.asarray(C, float); T = np.gradient(C, axis=0); T /= np.linalg.norm(T, axis=1)[:, None] + 1e-9; U = np.tile(np.asarray(up, float), (len(C), 1)); S = np.cross(T, U); S /= np.linalg.norm(S, axis=1)[:, None] + 1e-9; U = np.cross(S, T)
    a = np.linspace(0, 2 * pi, na, endpoint=False)[None, :, None]; k = 1 - groove * (1 - np.abs(np.cos(ribs * (a - pi / 2) / 2)) ** 0.7); r = np.asarray(r)[:, None, None]
    pc.grid(C[:, None] + r * k * (np.cos(a) * S[:, None] + flat * np.sin(a) * U[:, None]), gilt, close_v=True, out='ref', ref=C)


def volute(pc, c, R0, R1, a0, turns, sgn, r0, r1, z, rise=0.05, n=90, tail=None):
    k = np.linspace(0, 1, n); a = np.radians(a0) + sgn * turns * 2 * pi * k; R = R0 * (R1 / R0) ** k
    C = np.stack([c[0] + R * np.cos(a), c[1] + R * np.sin(a), z + rise * k ** 2], -1); r = r0 + (r1 - r0) * k
    if tail is not None:                                   # ease in from a tail point so the scroll grows out of the moulding
        m = 26; t = np.linspace(0, 1, m)[:, None]; d = (C[1] - C[0]) * n * 0.05; p0 = np.asarray(tail, float); p1 = C[0] - d * 2.2; H = (1 - t) ** 2 * p0 + 2 * t * (1 - t) * p1 + t ** 2 * C[0]
        C = np.vstack([H[:-1], C]); r = np.concatenate([np.linspace(r0 * 0.25, r0, m)[:-1], r])
    tube(pc, C, r); ball(pc, C[-1] + [0, 0, 0.01], R1 * 1.05 + r1, flat=0.8)


def ball(pc, c, r, flat=1.0, gilt=1.0, nu=9, nv=14):
    u = np.linspace(0.02, pi * 0.62, nu)[:, None]; v = np.linspace(0, 2 * pi, nv, endpoint=False)[None]
    pc.grid(np.stack([c[0] + r * np.sin(u) * np.cos(v), c[1] + r * np.sin(u) * np.sin(v), c[2] + r * flat * np.cos(u) + 0 * v], -1), gilt, close_v=True)


def shell(pc, o, heading, R, spread=105, ribs=11, z=0.0, cup=0.35):
    a = np.linspace(-1, 1, ribs * 8 + 1)[None]; p = np.linspace(0.06, 1, 34)[:, None]; th = a * np.radians(spread); rb = np.abs(np.cos(a * ribs * pi / 2)); edge = 0.86 + 0.14 * rb ** 0.6
    rr = R * p * edge * (1 - 0.10 * np.abs(a)); up = R * (cup * p ** 1.7 + 0.085 * (rb ** 0.7 - 0.5) * p + 0.05 * np.sin(p * 9) * (p > 0.55) * 0.35 - 0.30 * np.clip(p - 0.86, 0, 1) ** 1.0)
    pc.grid(put(np.stack([rr * np.cos(th), rr * np.sin(th), up + 0 * rr], -1), (o[0], o[1], z), heading))


def profile(pc, L, pts, gilt=1.0, ns=2, bump=None):
    """extrude a (d, z) polyline along s, one smooth strip per call. bump(s, d, k) -> (dd, dz)"""
    pts = np.asarray(pts, float); s = np.linspace(-L / 2, L / 2, ns)[:, None]; d = pts[None, :, 0] + 0 * s; z = pts[None, :, 1] + 0 * s; k = np.linspace(0, 1, len(pts))[None] + 0 * s
    if bump is not None: dd, dz = bump(s + 0 * d, d, k); d = d + dd; z = z + dz
    pc.grid(np.stack([s + 0 * d, d, z], -1), gilt)


def arc(c, r, a0, a1, n=14, flat=1.0): a = np.radians(np.linspace(a0, a1, n)); return np.stack([c[0] + r * np.cos(a), c[1] + r * flat * np.sin(a)], -1)
def seg(*p, n=4):
    p = np.asarray(p, float); return np.vstack([np.linspace(p[i], p[i + 1], n, endpoint=False) for i in range(len(p) - 1)] + [p[-1:]])


def beads(pc, L, n, d, z, r, gilt=1.0, long=0.0):
    for i in range(n):
        s = -L / 2 + (i + 0.5) * L / n; ball(pc, (s, d, z), r, gilt=gilt, nu=7, nv=12)
        if long: u = np.linspace(0, pi, 8)[:, None]; pc.grid(np.stack([s + L / n / 2 + long * (np.linspace(-1, 1, 5)[None] + 0 * u), d + r * 0.55 * np.cos(u) + 0 * np.linspace(-1, 1, 5)[None], z + r * 0.55 * np.sin(u) + 0 * np.linspace(-1, 1, 5)[None]], -1), gilt)


def eggs(pc, L, n, d, z, w, h, gilt=1.0):                 # egg and dart
    for i in range(n):
        s = -L / 2 + (i + 0.5) * L / n; a = np.linspace(0, 2 * pi, 20, endpoint=False)[None]
        for r0, r1, zt, zb in ((0.0, 0.30, 1.0, 0.55), (0.30, 0.36, 0.55, 0.05), (0.40, 0.46, 0.62, 0.62), (0.46, 0.50, 0.62, 0.0)):
            k = np.linspace(0, 1, 6)[:, None]; r = (r0 + (r1 - r0) * k) * w; zz = z + h * (zt + (zb - zt) * k ** 1.8); pc.grid(np.stack([s + r * np.cos(a), d + 1.35 * r * np.sin(a) - 0.04 * w * np.sin(a) ** 2, zz + 0 * a], -1), gilt, close_v=True)
        sd = s + L / n / 2; k = np.linspace(-1, 1, 9)[:, None]; pc.grid(np.stack([sd + 0.05 * w * np.linspace(-1, 1, 5)[None] * (1.2 - k), d + 0.6 * w * k + 0 * np.linspace(-1, 1, 5)[None], z + h * 0.7 * (1 - np.abs(np.linspace(-1, 1, 5)[None])) + 0 * k], -1), gilt)


# ---------------------------------------------------------------- pieces
def home_run():                                           # baroque gilt: bead, leaf-tip cove, acanthus over a torus, gadrooned back edge
    p = Piece('home_run', 1.12); L = 1.12
    # the hump sits near the canvas, so the lower rail is a real step: Clawd climbs over it
    profile(p, L, seg((0, -0.02), (0, 0.10), n=3)); profile(p, L, arc((0.03, 0.10), 0.03, 180, 0, 8)); profile(p, L, seg((0.06, 0.10), (0.088, 0.115), (0.093, 0.24), n=3))
    profile(p, L, arc((0.225, 0.27), 0.13, 180, 0, 22)); profile(p, L, seg((0.355, 0.27), (0.36, 0.245), (0.375, 0.24), n=2)); k = np.linspace(0, 1, 14); profile(p, L, np.stack([0.375 + 0.175 * k, 0.24 - 0.035 * k - 0.045 * np.sin(k * pi)], -1))
    n = 15
    def gad(s, d, k): w = np.abs(np.sin((s + d * 1.3) / L * n * pi)); return 0 * s, 0.022 * (w ** 0.6 - 0.5) * np.sin(k * pi) ** 0.5
    profile(p, L, arc((0.602, 0.19), 0.052, 165, -10, 12), ns=150, bump=gad); profile(p, L, seg((0.654, 0.18), (0.656, -0.02), n=3))
    beads(p, L, 20, 0.030, 0.121, 0.019)
    for i in range(8): p.grid(put(leaf(0.20, 0.145, -22, 70, -30, N=4, nu=22, nv=13), (-L / 2 + (i + 0.5) * L / 8, 0.375, 0.255), 90))
    for i in range(8): p.grid(put(leaf(0.12, 0.05, -20, 60, 0, N=1, nu=10, nv=7), (-L / 2 + i * L / 8, 0.375, 0.248), 90))
    # rinceau: a stem that throws a volute to either side, a leaf breaking from each, buds between
    z = 0.375
    for q, (s0, dc, sg) in enumerate(((-0.28, 0.30, 1), (0.28, 0.215, -1))):
        volute(p, (s0, dc), 0.128, 0.024, 180 if sg > 0 else 180, 1.45, -sg, 0.034, 0.015, z, 0.075, n=70, tail=(s0 - 0.46, 0.2575 - sg * 0.02, z - 0.03))
        p.grid(put(leaf(0.50, 0.26, 20, -44, 90, N=5, nu=40, nv=23), (s0 - 0.20, dc - sg * 0.04, z - 0.01), sg * 52)); p.grid(put(leaf(0.40, 0.20, 20, -40, 80, N=4, nu=32, nv=19), (s0 - 0.10, dc - sg * 0.10, z - 0.015), -sg * 24))
        p.grid(put(leaf(0.26, 0.13, 22, -40, 70, N=3, nu=22, nv=15), (s0 + 0.12, dc + sg * 0.02, z), -sg * 58))
        for k in range(3): ball(p, (s0 + 0.235 + k * 0.045, dc - sg * (0.13 + k * 0.016), z - 0.008 * k), 0.026 - 0.004 * k)
    return p


def home_corner():
    p = Piece('home_corner'); z = 0.40
    p.grid(put(leaf(1.18, 0.52, 13, -26, 95, N=7, nu=84, nv=41), (0.30, 0.40, z - 0.02), 180))
    p.grid(put(leaf(0.70, 0.32, 24, -44, 80, N=5, nu=50, nv=27), (0.16, 0.56, z - 0.05), 160)); p.grid(put(leaf(0.62, 0.28, 22, -44, 80, N=5, nu=46, nv=25), (0.12, 0.24, z - 0.10), 200))
    volute(p, (-0.52, 0.60), 0.155, 0.028, 250, 1.55, 1, 0.045, 0.020, z - 0.05, 0.10, tail=(0.18, 0.34, z - 0.02)); volute(p, (-0.86, 0.23), 0.125, 0.024, 80, 1.5, -1, 0.038, 0.017, z - 0.12, 0.10, tail=(-0.30, 0.47, z - 0.04))
    for i, (x, y) in enumerate(((-0.98, 0.42), (-1.06, 0.43), (-1.135, 0.425), (-1.20, 0.425))): ball(p, (x, y, z + 0.045 - i * 0.008), 0.043 - i * 0.006)
    p.mirrored(lambda P: P[:, [1, 0, 2]])
    p.grid(put(leaf(0.52, 0.42, 30, -40, 100, N=5, nu=50, nv=31), (0.50, 0.50, z - 0.04), 45)); p.grid(put(leaf(0.66, 0.34, 25, -42, 70, N=5, nu=50, nv=27), (0.36, 0.36, z - 0.06), 225))
    shell(p, (0.40, 0.40), 45, 0.38, 118, 11, z + 0.07, 0.42); shell(p, (0.40, 0.40), 225, 0.20, 95, 7, z + 0.07, 0.40); ball(p, (0.40, 0.40, z + 0.10), 0.075, 0.9)
    for k in range(9): a = np.radians(k * 40); ball(p, (0.40 + 0.098 * cos(a), 0.40 + 0.098 * sin(a), z + 0.095), 0.021)
    return p


def home_centre():                                        # middle of a side, mirrored in s
    p = Piece('home_centre'); z = 0.40
    p.grid(put(leaf(0.86, 0.42, 14, -28, 95, N=6, nu=66, nv=35), (0.02, 0.42, z - 0.02), 0)); p.grid(put(leaf(0.46, 0.26, 24, -46, 80, N=4, nu=38, nv=23), (0.05, 0.56, z - 0.05), 28))
    volute(p, (0.52, 0.60), 0.13, 0.024, 290, 1.5, -1, 0.038, 0.018, z - 0.06, 0.09, tail=(0.05, 0.36, z - 0.03)); volute(p, (0.33, 0.20), 0.095, 0.02, 70, 1.4, 1, 0.030, 0.014, z - 0.13, 0.09, tail=(0.0, 0.42, z - 0.05))
    p.mirrored(lambda P: P * [-1, 1, 1])
    shell(p, (0, 0.40), 90, 0.40, 112, 13, z + 0.06, 0.40); p.grid(put(leaf(0.36, 0.30, 22, -48, 70, N=4, nu=36, nv=25), (0, 0.38, z - 0.03), 270)); ball(p, (0, 0.40, z + 0.09), 0.08, 0.9)
    for k in range(9): a = np.radians(k * 40); ball(p, (0.104 * cos(a), 0.40 + 0.104 * sin(a), z + 0.085), 0.022)
    return p


def still_run():                                          # Dutch ripple mouldings in ebony, a gilt sight edge and a gilt fillet
    p = Piece('still_run', 0.48); L = 0.48; ns = 8 * 12 + 1; W = 2 * pi / (L / 8)
    profile(p, L, seg((0, -0.02), (0, 0.07), n=3)); profile(p, L, arc((0.028, 0.07), 0.028, 180, 20, 8)); beads(p, L, 11, 0.027, 0.088, 0.020)
    for i in range(6): p.grid(put(leaf(0.10, 0.085, 5, 55, -30, N=3, nu=16, nv=11), (-L / 2 + (i + 0.5) * L / 6, 0.052, 0.075), 90))
    profile(p, L, seg((0.05, 0.075), (0.135, 0.10), n=3)); w = lambda a, ph=0, sh=0: (lambda s, d, k: (0 * s, a * (np.abs(np.sin(W * s / 2 + ph + sh * k)) ** 0.7 - 0.5) * np.sin(np.clip(k, 0.02, 0.98) * pi) ** 0.35))
    profile(p, L, seg((0.135, 0.10), (0.135, 0.135), n=2), 0); profile(p, L, arc((0.185, 0.135), 0.05, 180, 0, 14), 0, ns, w(0.016)); profile(p, L, seg((0.235, 0.135), (0.235, 0.12), (0.25, 0.12), n=2), 0)
    profile(p, L, np.stack([np.linspace(0.25, 0.42, 20), 0.12 + 0.20 * np.linspace(0, 1, 20) ** 1.7], -1), 0, ns, w(0.020, 0.8, 5.2)); profile(p, L, seg((0.42, 0.32), (0.42, 0.345), (0.432, 0.345), n=2), 0)
    profile(p, L, arc((0.452, 0.345), 0.020, 180, 0, 8), 1); profile(p, L, seg((0.472, 0.345), (0.485, 0.345), n=2), 0)
    profile(p, L, arc((0.555, 0.345), 0.07, 180, 0, 18), 0, ns, w(0.022, 0, 2.6)); profile(p, L, seg((0.625, 0.345), (0.625, 0.30), (0.64, 0.30), n=2), 0); profile(p, L, arc((0.67, 0.27), 0.038, 140, -20, 9), 0, ns, w(0.012)); profile(p, L, seg((0.706, 0.26), (0.71, -0.02), n=3), 0)
    return p


def still_corner():                                       # gilt strapwork over the mitre
    p = Piece('still_corner'); z = 0.36
    p.grid(put(leaf(0.86, 0.34, 12, -24, 80, N=6, nu=64, nv=29), (0.44, 0.50, z), 180)); volute(p, (-0.16, 0.36), 0.115, 0.022, 100, 1.45, 1, 0.032, 0.015, z - 0.06, 0.09, tail=(0.36, 0.50, z))
    p.mirrored(lambda P: P[:, [1, 0, 2]])
    p.grid(put(leaf(0.62, 0.36, 20, -46, 60, N=5, nu=48, nv=27), (0.52, 0.52, z), 225)); p.grid(put(leaf(0.34, 0.32, 30, -40, 90, N=4, nu=34, nv=23), (0.52, 0.52, z), 45)); ball(p, (0.52, 0.52, z + 0.08), 0.085, 0.8)
    for k in range(10): a = np.radians(k * 36); ball(p, (0.52 + 0.108 * cos(a), 0.52 + 0.108 * sin(a), z + 0.075), 0.02)
    return p


def stone_run():                                          # carved limestone: bead and reel, a bed for the tesserae, a rope outside
    p = Piece('stone_run', 0.36); L = 0.36
    profile(p, L, seg((0, -0.02), (0, 0.10), n=3), 0); profile(p, L, arc((0.045, 0.10), 0.045, 180, 0, 9), 0); beads(p, L, 4, 0.045, 0.125, 0.036, 0, 0.012); profile(p, L, seg((0.09, 0.10), (0.115, 0.10), (0.12, 0.115), (0.13, 0.115), (0.135, 0.07), n=2), 0)
    profile(p, L, seg((0.135, 0.07), (0.405, 0.07), n=4), 0); profile(p, L, seg((0.405, 0.07), (0.41, 0.13), (0.43, 0.13), (0.435, 0.10), n=2), 0)
    a = np.linspace(-0.25, pi + 0.25, 30)[None]; s = np.linspace(-L / 2, L / 2, 61)[:, None]; tw = np.abs(np.cos((a * 1.0 + s / L * 2 * pi * 1.5))) ** 0.6; r = 0.088 * (0.72 + 0.34 * tw); p.grid(np.stack([s + 0 * a, 0.525 - r * np.cos(a), 0.13 + r * 1.15 * np.sin(a)], -1), 0)
    profile(p, L, seg((0.61, 0.13), (0.615, -0.02), n=3), 0); return p


def small_run():                                          # salon frames: leaf-tip, cove, ribbon
    p = Piece('small_run', 0.36); L = 0.36
    profile(p, L, seg((0, -0.02), (0, 0.06), n=2)); profile(p, L, arc((0.02, 0.06), 0.02, 180, 0, 6)); profile(p, L, np.stack([np.linspace(0.04, 0.17, 12), 0.06 + 0.11 * np.linspace(0, 1, 12) ** 2], -1), 0.35); profile(p, L, seg((0.17, 0.17), (0.185, 0.175), n=2))
    rb = lambda s, d, k: (0 * s, 0.020 * (np.abs(np.sin((s / L + k * 0.5) * 5 * pi)) ** 0.6 - 0.5) * np.sin(k * pi) ** 0.5)
    profile(p, L, arc((0.225, 0.17), 0.04, 180, 0, 10), ns=61, bump=rb); profile(p, L, seg((0.265, 0.17), (0.275, 0.13), (0.30, 0.12), (0.30, -0.02), n=2))
    for i in range(5): p.grid(put(leaf(0.085, 0.07, 5, 55, -30, N=2, nu=12, nv=9), (-L / 2 + (i + 0.5) * L / 5, 0.04, 0.062), 90))
    return p


def small_corner():
    p = Piece('small_corner'); z = 0.15; p.grid(put(leaf(0.50, 0.22, 12, -30, 90, N=5, nu=44, nv=21), (0.17, 0.19, z), 180)); volute(p, (-0.17, 0.27), 0.07, 0.014, 270, 1.4, 1, 0.020, 0.010, z, 0.05, n=60, tail=(0.12, 0.16, z))
    p.mirrored(lambda P: P[:, [1, 0, 2]]); p.grid(put(leaf(0.30, 0.22, 26, -46, 90, N=4, nu=30, nv=19), (0.20, 0.20, z), 45)); p.grid(put(leaf(0.28, 0.18, 20, -46, 60, N=4, nu=28, nv=17), (0.20, 0.20, z), 225)); ball(p, (0.19, 0.19, z + 0.045), 0.05, 0.9); return p


def cornice():                                            # d = up, z = out into the hall, y = 0 is its lower edge
    p = Piece('cornice', 0.80); L = 0.80
    profile(p, L, seg((0, -0.02), (0, 0.06), (0.05, 0.08), n=3), 1); profile(p, L, arc((0.05, 0.16), 0.08, -90, 0, 8), 0); eggs(p, L, 5, 0.215, 0.13, 0.155, 0.10, 0.75); profile(p, L, seg((0.13, 0.13), (0.30, 0.17), (0.31, 0.20), n=3), 0); profile(p, L, seg((0.31, 0.20), (0.34, 0.22), n=2), 1)
    for i in range(8):                                     # dentils
        s = -L / 2 + (i + 0.5) * L / 8; w = 0.034; b = 0.006; q = [(-w, 0), (-w + b, b), (w - b, b), (w, 0)]
        p.grid(np.stack([np.array([[s - w, s - w, s - w + b, s + w - b, s + w, s + w]] * 4), np.tile(np.array([[0.36], [0.366], [0.484], [0.49]]), (1, 6)), np.array([[0.22, 0.36, 0.366, 0.366, 0.36, 0.22]] * 4) - np.array([[0.14], [0], [0], [0]])], -1), 0)
    profile(p, L, seg((0.34, 0.22), (0.50, 0.24), (0.51, 0.40), (0.53, 0.42), n=3), 0); beads(p, L, 16, 0.545, 0.43, 0.022, 1)
    profile(p, L, seg((0.56, 0.42), (0.60, 0.44), (0.78, 0.44), n=3), 0)
    for i in range(2):                                     # acanthus modillions under the corona
        s = -L / 4 + i * L / 2; P = leaf(0.46, 0.24, 78, -88, 40, N=5, nu=44, nv=23); p.grid(np.stack([s + P[..., 1], 0.60 + P[..., 2] * 0.42, 0.44 + P[..., 0] * 1.0], -1), 1)
        k = np.linspace(-1, 1, 3)[None] * 0.09; t = np.linspace(0, 1, 16)[:, None]; p.grid(np.stack([s + k + 0 * t, 0.66 - 0.05 * np.cos(t * 2 * pi) + 0 * k, 0.44 + 0.36 * t + 0 * k], -1), 0, out='z')
        shell(p, (s + L / 4, 0.63), 90, 0.105, 100, 7, 0.445, 0.35)
    profile(p, L, seg((0.78, 0.44), (0.785, 0.86), (0.80, 0.88), (0.92, 0.88), n=4), 0); profile(p, L, seg((0.92, 0.88), (0.935, 0.90), (0.95, 0.90), n=2), 1); profile(p, L, arc((0.95, 1.06), 0.16, -90, 0, 12), 0.0); profile(p, L, seg((1.11, 1.06), (1.13, 1.08), (1.19, 1.08), n=2), 1); return p


def dado():                                               # one walnut panel with its rail; d = up from the floor, 1.75 tall
    p = Piece('dado', 2.4); L = 2.4; a, b, y0, y1 = -1.02, 1.02, 0.52, 1.36
    def ring(pts, gilt, ns=2, bump=None):                   # moulding around the panel: pts = (inset, z)
        q = np.asarray(pts, float); X = np.stack([np.where([1, 0, 0, 1], a + q[:, :1], b - q[:, :1])], 0)[0]; Y = np.where([1, 1, 0, 0], y0 + q[:, :1], y1 - q[:, :1]); P = np.stack([X, Y, q[:, 1:] + 0 * X], -1)
        for e in range(4): f = (e + 1) % 4; t = np.linspace(0, 1, ns)[None, :, None]; G = P[:, e:e + 1] * (1 - t) + P[:, f:f + 1] * t; G = G.copy(); G[..., 2] += 0 if bump is None else bump(np.linalg.norm(G - G[:, :1], axis=-1), np.linspace(0, 1, len(q))[:, None]); p.grid(G, gilt)
    f = 0.10; H = lambda x0, x1, h0, h1: p.grid(np.stack(np.broadcast_arrays(np.linspace(x0, x1, 6)[:, None], np.linspace(h0, h1, 5)[None], f), -1), 0)
    H(-L / 2, a, 0.40, 1.50); H(b, L / 2, 0.40, 1.50); H(a, b, 0.40, y0); H(a, b, y1, 1.50)
    ring([(0, f), (0.012, f + 0.03), (0.035, f + 0.045), (0.06, f + 0.035), (0.075, f + 0.005)], 0); ring([(0.075, f + 0.005), (0.085, f + 0.015), (0.10, f + 0.015), (0.11, f - 0.01)], 1)
    ring([(0.11, f - 0.01), (0.14, f - 0.03), (0.17, f - 0.045)], 0, 121, lambda s, k: 0.010 * np.abs(np.sin(s * 40)) * np.sin(k * pi)); ring([(0.17, f - 0.045), (0.26, f + 0.02), (0.27, f + 0.03)], 0)
    p.grid(np.stack(np.broadcast_arrays(np.linspace(a + 0.27, b - 0.27, 8)[:, None], np.linspace(y0 + 0.27, y1 - 0.27, 5)[None], f + 0.03), -1), 0)
    profile(p, L, seg((0, 0.20), (0.26, 0.20), n=3), 0); profile(p, L, np.stack([np.linspace(0.26, 0.40, 14), 0.20 - 0.10 * np.sin(np.linspace(0, 1, 14) * pi / 2) + 0.012 * np.sin(np.linspace(0, 1, 14) * 2 * pi)], -1), 0)
    profile(p, L, seg((1.50, 0.10), (1.505, 0.14), (1.53, 0.15), n=2), 1); eggs(p, L, 18, 1.585, 0.13, 0.115, 0.07, 0.5); profile(p, L, seg((1.53, 0.13), (1.64, 0.15), (1.645, 0.24), n=3), 0); profile(p, L, arc((1.695, 0.24), 0.05, -90, 90, 10), 0); profile(p, L, seg((1.745, 0.24), (1.75, -0.02), n=3), 0); return p


def bench():                                              # tufted velvet, x along, y up, z depth, stands on y = 0. gilt mask: 0 velvet, 1 gilt wood
    p = Piece('bench', wall=False); Lx, Lz = 5.2, 1.7; nx, nz = 210, 80; x = np.linspace(-1, 1, nx)[:, None] * Lx / 2; z = np.linspace(-1, 1, nz)[None] * Lz / 2
    a, b = x / 0.52 + z / 0.42, x / 0.52 - z / 0.42; da, db = np.abs(a - np.round(a)), np.abs(b - np.round(b)); crease = np.minimum(da, db); btn = np.sqrt(da ** 2 + db ** 2)
    ed = np.minimum(Lx / 2 - np.abs(x), Lz / 2 - np.abs(z)); round_ = np.sqrt(np.clip(1 - (1 - np.clip(ed / 0.24, 0, 1)) ** 2, 0, 1)); inside = np.clip(ed / 0.2, 0, 1)
    h = 1.02 + 0.42 * round_ + inside * (0.10 * np.clip(crease / 0.32, 0, 1) ** 0.5 - 0.13 * np.exp(-(btn / 0.13) ** 2)) + 0.05 * np.cos(x / Lx * pi); P = np.stack(np.broadcast_arrays(x, h, z), -1); p.grid(P, 0, out='ref', ref=P.mean(1) * [1, 0, 0])
    i, j = np.meshgrid(np.arange(-14, 15), np.arange(-14, 15))
    for bx, bz in zip(((i + j) * 0.26).ravel(), ((i - j) * 0.21).ravel()):
        if abs(bx) < Lx / 2 - 0.2 and abs(bz) < Lz / 2 - 0.2: u = np.linspace(0, 1.5, 5)[:, None]; v = np.linspace(0, 2 * pi, 10, endpoint=False)[None]; p.grid(np.stack([bx + 0.045 * np.sin(u) * np.cos(v), 1.42 + 0.05 * cos(bx / Lx * pi) + 0.035 * np.cos(u) + 0 * v, bz + 0.045 * np.sin(u) * np.sin(v)], -1), 0, close_v=True)
    t = np.linspace(0, 1, 260); c = 0.12; per = []                       # rails, a rope of piping, carved apron
    for (x0, z0), (x1, z1) in (((-1, 1), (1, 1)), ((1, 1), (1, -1)), ((1, -1), (-1, -1)), ((-1, -1), (-1, 1))):
        k = np.linspace(0, 1, 90 if z0 == z1 else 34)[:, None]; per.append(np.array([[x0 * Lx / 2, 0, z0 * Lz / 2]]) * (1 - k) + np.array([[x1 * Lx / 2, 0, z1 * Lz / 2]]) * k)
    for q in per:
        d = q[-1] - q[0]; d /= np.linalg.norm(d); n = np.array([d[2], 0, -d[0]]); n = n if (n * q[len(q) // 2]).sum() > 0 else -n; C = q + [0, 1.03, 0]; r = np.full(len(C), 0.04); tube(p, C, r, 10, 1, 1, 0, 0, up=(0, 1, 0))
        s = np.linalg.norm(q - q[0], axis=1)[:, None]; e = np.linspace(0, 1, 14)[None]; ap = 0.74 - 0.10 * np.abs(np.sin(s / s.max() * pi * 3)); yy = 1.0 + (ap - 1.0) * e; oo = 0.02 + 0.05 * np.sin(e * pi) + 0.018 * np.abs(np.sin(s * 14)) * np.sin(e * pi); G = q[:, None] * [1, 0, 1] + n * oo[..., None] + np.array([0, 1, 0]) * yy[..., None]; p.grid(G, 1, out='ref', ref=q * 0.5)
    prof = np.array([(0.13, 1.0), (0.13, 0.9), (0.09, 0.84), (0.12, 0.78), (0.135, 0.7), (0.10, 0.58), (0.075, 0.36), (0.065, 0.2), (0.10, 0.17), (0.115, 0.11), (0.09, 0.04), (0.06, 0.0)]); pr = np.vstack([np.linspace(prof[i], prof[i + 1], 5, endpoint=False) for i in range(len(prof) - 1)] + [prof[-1:]])
    for lx in (-1, -0.34, 0.34, 1):
        for lz in (-1, 1):
            v = np.linspace(0, 2 * pi, 48, endpoint=False)[None]; fl = np.where((pr[:, 1:] < 0.62) & (pr[:, 1:] > 0.2), 0.012 * np.abs(np.sin(v * 6)), 0); R = pr[:, :1] - fl; c0 = np.array([lx * (Lx / 2 - 0.16), 0, lz * (Lz / 2 - 0.16)]); C = c0 + np.stack([0 * pr[:, 0], pr[:, 1], 0 * pr[:, 0]], -1); p.grid(np.stack([c0[0] + R * np.cos(v), pr[:, 1:] + 0 * v, c0[2] + R * np.sin(v)], -1), 1, close_v=True, out='ref', ref=C)
    return p


def bust():                                               # marble: an ancestor in a laurel wreath, draped, on a round socle. y up, faces +z, 1.9 tall
    p = Piece('bust', wall=False); up = (0, 1, 0)
    def solid(c, r, e, n=(70, 96), f=None):                 # superellipsoid
        a = np.linspace(-pi / 2 + 0.001, pi / 2 - 0.001, n[0])[:, None]; b = np.linspace(-pi, pi, n[1], endpoint=False)[None]; pw = lambda x, k: np.sign(x) * np.abs(x) ** k
        P = np.stack([r[0] * pw(np.cos(a), e) * pw(np.cos(b), e), r[1] * pw(np.sin(a), e) + 0 * b, r[2] * pw(np.cos(a), e) * pw(np.sin(b), e)], -1); P = P if f is None else f(P); P = P + np.asarray(c); p.grid(P, 0, close_v=True, out='ref', ref=np.repeat(np.array([c], float), n[0], 0) + np.stack([0 * a[:, 0], P[:, :, 1].mean(1) - c[1], 0 * a[:, 0]], -1) * 0.9)
    def face(P):                                            # carved eyes, smile, cheeks
        x, y, z = P[..., 0], P[..., 1], P[..., 2]; fr = np.clip(z * 6 - 1.2, 0, 1); d = 0
        for s_ in (-1, 1): e = ((x - s_ * 0.24) / 0.085) ** 2 + ((y - 0.05) / 0.135) ** 2; d = d - 0.055 * np.exp(-e ** 3) + 0.022 * np.exp(-((np.sqrt(e) - 1.25) / 0.22) ** 2); d = d + 0.03 * np.exp(-((x - s_ * 0.42) / 0.10) ** 2 - ((y + 0.12) / 0.08) ** 2) + 0.03 * np.exp(-((x - s_ * 0.24) / 0.11) ** 2 - ((y - 0.25 + 0.4 * (x - s_ * 0.24) ** 2) / 0.025) ** 2)
        m = y + 0.13 - 1.2 * x ** 2; d = d - 0.035 * np.exp(-(m / 0.022) ** 2) * (np.abs(x) < 0.13); Q = P.copy(); Q[..., 2] = z + d * fr; return Q
    solid((0, 1.28, 0), (0.62, 0.46, 0.40), 0.42, (150, 200), face)
    for s_ in (-1, 1): solid((s_ * 0.70, 1.20, 0.02), (0.15, 0.13, 0.13), 0.7, (24, 32))
    for s_ in (-1, 1):                                      # laurel wreath
        for i in range(11):
            k = i / 10; a = pi * (0.03 + 0.44 * k); c = np.array([s_ * 0.60 * abs(sin(a)) ** 0.5, 1.50 + 0.10 * k + 0.03, 0.40 * abs(cos(a)) ** 0.5]); L = leaf(0.24, 0.10, 20, -30, 20, N=1, nu=14, nv=9); hd = np.array([s_ * cos(a) * 0.9, 0.38, -sin(a) * 0.9 + 0.1]); hd = -hd if i > 11 else hd; hd /= np.linalg.norm(hd); nr = np.array([s_ * sin(a), 0.35, cos(a)]); nr -= hd * (nr @ hd); nr /= np.linalg.norm(nr); sd = np.cross(nr, hd)
            for o in (-0.05, 0.06): P = c + L[..., :1] * (hd * 0.92 + np.array([0, 1, 0]) * (0.35 if o > 0 else -0.35)) + L[..., 1:2] * sd + (L[..., 2:] + 0.015) * nr; p.grid(P, 0, out='ref', ref=np.tile(np.array([[0, 1.28, 0.0]]), (P.shape[0], 1)))
    a = np.linspace(0, 1, 60)[:, None]; b = np.linspace(0, 2 * pi, 150, endpoint=False)[None]; fold = np.abs(np.sin(b * 5 + a * 5.0 + 1.4 * np.sin(b * 2 + a * 3))) ** 0.7
    rx = 0.52 + 0.26 * np.sin(a * pi * 0.62) - 0.40 * a ** 3; rz = 0.34 + 0.14 * np.sin(a * pi * 0.6) - 0.20 * a ** 3; r = 1 + 0.10 * fold * np.sin(a * pi) ** 0.5; P = np.stack([rx * r * np.cos(b), 0.98 - 0.52 * a + 0.03 * np.sin(b * 3) * (1 - a), rz * r * np.sin(b)], -1); p.grid(P, 0, close_v=True, out='ref', ref=np.stack([0 * a[:, 0], 0.98 - 0.52 * a[:, 0], 0 * a[:, 0]], -1))
    pr = np.array([(0.05, 0.52), (0.20, 0.50), (0.17, 0.44), (0.12, 0.38), (0.115, 0.30), (0.15, 0.24), (0.22, 0.20), (0.27, 0.17), (0.28, 0.14), (0.25, 0.115), (0.33, 0.10), (0.34, 0.06), (0.34, 0.0)]); pr = np.vstack([np.linspace(pr[i], pr[i + 1], 5, endpoint=False) for i in range(len(pr) - 1)] + [pr[-1:]]); v = np.linspace(0, 2 * pi, 56, endpoint=False)[None]; p.grid(np.stack([pr[:, :1] * np.cos(v), pr[:, 1:] + 0 * v, pr[:, :1] * np.sin(v)], -1), 0, close_v=True, out='ref', ref=np.stack([0 * pr[:, 0], pr[:, 1], 0 * pr[:, 0]], -1)); return p


# ---------------------------------------------------------------- bake and export
def smooth(vals, E, n, it):
    for _ in range(it): acc = np.zeros(n); cnt = np.zeros(n); np.add.at(acc, E[:, 0], vals[E[:, 1]]); np.add.at(acc, E[:, 1], vals[E[:, 0]]); np.add.at(cnt, E[:, 0], 1); np.add.at(cnt, E[:, 1], 1); vals = 0.5 * vals + 0.5 * acc / np.maximum(cnt, 1)
    return vals


def obj(name, V, F):
    m = bpy.data.meshes.new(name); m.from_pydata(V.tolist(), [], F.tolist()); m.shade_smooth(); o = bpy.data.objects.new(name, m); bpy.context.collection.objects.link(o); return o


def bake(pc):
    for o in list(bpy.data.objects): bpy.data.objects.remove(o)
    V, F, G = pc.mesh(); up_y = pc.name in ('bench',)
    o = obj(pc.name, V, F); m = o.data; n = len(V)
    ca = m.color_attributes.new('ao', 'FLOAT_COLOR', 'POINT'); m.color_attributes.active_color = ca
    if pc.repeat:
        for k in (-1, 1): obj('nb', V + [k * pc.repeat, 0, 0], F)
    if pc.wall: obj('wall', np.array([[-9, -9, 0], [9, -9, 0], [9, 9, 0], [-9, 9, 0.0]]), np.array([[0, 1, 2, 3]]))
    else: obj('floor', np.array([[-9, 0, 9], [9, 0, 9], [9, 0, -9], [-9, 0, -9.0]]), np.array([[0, 1, 2, 3]]))
    mat = bpy.data.materials.new('m'); mat.use_nodes = True; m.materials.append(mat)
    sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = SAMPLES; sc.render.threads_mode = 'FIXED'; sc.render.threads = 6
    if sc.world is None: sc.world = bpy.data.worlds.new('w')
    sc.world.light_settings.distance = 0.35 if pc.wall else 0.7; bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
    sc.render.bake.target = 'VERTEX_COLORS'; bpy.ops.object.bake(type='AO', target='VERTEX_COLORS')
    c = np.empty(n * 4, np.float32); ca.data.foreach_get('color', c); ao = c.reshape(-1, 4)[:, 0].astype(float)
    N = np.empty(n * 3, np.float32); m.vertex_normals.foreach_get('vector', N); N = N.reshape(-1, 3)
    E = np.empty(len(m.edges) * 2, np.int32); m.edges.foreach_get('vertices', E); E = E.reshape(-1, 2)
    d = V[E[:, 0]] - V[E[:, 1]]; l = np.linalg.norm(d, axis=1)[:, None] + 1e-9; d /= l; cur = np.zeros(n); cnt = np.zeros(n)
    np.add.at(cur, E[:, 0], (N[E[:, 0]] * d).sum(1)); np.add.at(cur, E[:, 1], -(N[E[:, 1]] * d).sum(1)); np.add.at(cnt, E[:, 0], 1); np.add.at(cnt, E[:, 1], 1); cur = smooth(cur / np.maximum(cnt, 1), E, n, 1)
    wear = np.clip(cur * 2.6, 0, 1) * np.clip(ao * 1.4 - 0.2, 0, 1); ao = smooth(np.clip(ao, 0, 1), E, n, 1)
    T = np.vstack([F[:, [0, 1, 2]], F[:, [0, 2, 3]]]); ar = np.linalg.norm(np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]), axis=1); T = T[ar > 1e-9]
    print('[piece]', pc.name, n, 'verts', len(T), 'tris', 'ao %.2f..%.2f' % (ao.min(), ao.max()), flush=True); return V, N, np.stack([ao, wear, G, np.ones(n)], -1), T


def main():
    head, blob = [], b''
    for f in (home_run, home_corner, home_centre, still_run, still_corner, stone_run, small_run, small_corner, cornice, dado, bench, bust):
        pc = f(); V, N, C, T = bake(pc); lo, hi = V.min(0), V.max(0); q = np.round((V - lo) / np.maximum(hi - lo, 1e-6) * 65535).astype('<u2'); q = np.hstack([q, np.zeros((len(q), 1), '<u2')])
        nb = np.hstack([np.round(N * 127), np.zeros((len(N), 1))]).astype('i1'); cb = np.round(np.clip(C, 0, 1) * 255).astype('u1'); wide = len(V) > 65535; ib = T.astype('<u4' if wide else '<u2')
        parts = [q.tobytes(), nb.tobytes(), cb.tobytes(), ib.tobytes()]; off = []
        for b in parts: blob += b'\0' * (-len(blob) % 4); off.append(len(blob)); blob += b
        head.append(dict(name=pc.name, repeat=pc.repeat, n=len(V), tris=len(T), wide=wide, lo=lo.round(6).tolist(), hi=hi.round(6).tolist(), off=off))
    j = json.dumps(head).encode(); j += b' ' * (-len(j) % 4); os.makedirs(os.path.dirname(OUT), exist_ok=True)
    with open(OUT, 'wb') as fh: fh.write(gzip.compress(struct.pack('<I', len(j)) + j + blob, 9, mtime=0))
    print('[done]', os.path.getsize(OUT) // 1024, 'KB', flush=True)


main()
