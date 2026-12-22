# Textures painted with numpy for the two oil sets: Persian rug, Delft porcelain, damask, leaf, lemon slice, stormy landscape.
import numpy as np
from oils_kit import fbm, vnoise, ss, mix, srgb, PI, rnd

def rosette(x, y, r, n, seed=0):
    """petals, inner ring, heart as masks"""
    a = np.arctan2(y, x); d = np.hypot(x, y) / r
    pet = d < (.72 + .28 * np.abs(np.cos(a * n / 2)))
    return pet, d < .5, d < .24
def rug(w=760, h=520):
    v, u = np.mgrid[0:h, 0:w].astype(float); X = (u + .5) / w * 1.46; Y = (v + .5) / h
    X = X + (vnoise(u / 40, v / 9, 5) - .5) * .004; Y = Y + (vnoise(u / 9, v / 40, 6) - .5) * .004     # hand-knotted wobble
    C = {k: srgb(c) for k, c in dict(red='9c1f1a', deep='6d1213', navy='15213f', ivory='dcc9a0', gold='c08a34', green='3d5a3f', blue='3f6a86', rose='c9695a', dark='1c0f12').items()}
    W = 1.46; d = np.minimum(np.minimum(X, W - X), np.minimum(Y, 1 - Y)); im = np.zeros((h, w, 3)) + C['red']
    horiz = np.minimum(Y, 1 - Y) < np.minimum(X, W - X); s = np.where(horiz, X, Y)      # running coordinate along the border
    def put(m, c): im[m] = C[c]
    # field: herati lattice
    p = .115; q = lambda a, o=0: ((a / p + o) % 1 - .5) * p
    for o, c1, c2, c3 in ((0, 'ivory', 'rose', 'navy'), (.5, 'gold', 'blue', 'deep')):
        x, y = q(X, o), q(Y, o); a, b, c = rosette(x, y, .036, 8); put(a, c1); put(b, c2); put(c, c3)
        for sx, sy in ((1, 1), (1, -1), (-1, 1), (-1, -1)):                              # curled leaves round every rosette
            lx, ly = x * sx - .034, y * sy - .024; r = (lx + ly) * .707, (ly - lx) * .707
            put((r[0] / .021) ** 2 + ((r[1] - 8 * r[0] ** 2) / .0062) ** 2 < 1, 'green' if o else 'navy')
    x, y = q(X, 0), q(Y, 0); put(np.abs(np.abs(x) + np.abs(y) - p * .5) < .0022, 'gold')
    # centre medallion
    cx, cy = np.abs(X - W / 2), np.abs(Y - .5); m = np.hypot(cx / 1.35, cy); a = np.arctan2(cy, cx / 1.35); e = .235 + .018 * np.cos(a * 16)
    put(m < e, 'navy'); put(np.abs(m - e) < .006, 'ivory'); k = m < e - .012
    for R, n, sz, cols in ((.175, 12, .027, ('rose', 'ivory', 'red')), (.105, 8, .026, ('gold', 'red', 'ivory'))):
        aa = (a / (2 * PI) * n + .5) % 1 - .5; rx, ry = aa * 2 * PI / n * R, m - R; A, B, D = rosette(rx, ry, sz, 6); put(A & k, cols[0]); put(B & k, cols[1]); put(D & k, cols[2])
    A, B, D = rosette(cx / 1.35, cy, .062, 10); put(A, 'red'); put(B, 'ivory'); put(D, 'navy'); put((np.abs(m - .14) < .003) & k, 'gold')
    # borders, outside in
    put(d < .150, 'dark'); put(d < .146, 'ivory')
    put((d < .146) & (np.abs(((s / .022) % 1) - .5) * .02 + .121 > d - .004) & (d > .124), 'red'); put(d < .122, 'dark'); put(d < .118, 'navy')
    y = d - .076; x = ((s / .092) % 1 - .5) * .092; A, B, D = rosette(x, y, .034, 8)
    vine = (d < .118) & (d > .034) & (np.abs(y - .024 * np.sin(s / .092 * PI)) < .0032); put(vine, 'green')
    k = (d < .114) & (d > .038); put(A & k, 'rose'); put(B & k, 'ivory'); put(D & k, 'red')
    x2 = (((s / .092) + .5) % 1 - .5) * .092; A, B, D = rosette(x2, y, .021, 6); put(A & k, 'gold'); put(B & k, 'red')
    put(d < .034, 'dark'); put(d < .031, 'gold'); put((d < .031) & (((s / .014) % 1) < .5) & (d > .02), 'red'); put(d < .018, 'red'); put(d < .008, 'dark')
    # wool: abrash bands, knot grid, worn spots
    im *= (.72 + .55 * fbm(u / 160, v / 7, 4, 3))[..., None]; im *= (.86 + .28 * vnoise(u * 1.37 + .5, v * 1.71 + .5, 77))[..., None]
    im = mix(im, C['ivory'] * .55, .35 * ss(.62, .75, fbm(u / 60, v / 60, 5, 9)))
    k = 3; big = np.repeat(np.repeat(im, k, 0), k, 1); yy, xx = np.mgrid[0:h * k, 0:w * k]
    big *= (.72 + .28 * np.sin((xx % k + .5) / k * PI) * np.sin((yy % k + .5) / k * PI) ** .5)[..., None]; return big

def delft(w=2048, h=512):
    v, u = np.mgrid[0:h, 0:w].astype(float); U = u / w; V = v / h
    base = mix(srgb('d9dcd4'), srgb('eef0ea'), fbm(U * 30, V * 8, 4, 1)); c1, c2 = srgb('16306f'), srgb('4a6fb0'); ink = np.zeros((h, w)); wash = np.zeros((h, w))
    wb = (fbm(U * 60, V * 15, 3, 4) - .5) * .02
    n = 8; x = ((U * n) % 1 - .5) + wb; y = V - .55 + wb; r = np.hypot(x, y * 1.9); a = np.arctan2(y * 1.9, x)
    pet = .17 + .055 * np.abs(np.cos(a * 4)); wash += (r < pet) * .8; ink += np.abs(r - pet) < .012; ink += (np.abs(np.sin(a * 4)) < .1) & (r < pet) & (r > .06); ink += r < .05; ink += np.abs(r - .085) < .008
    for k in range(6):     # scrolls between the flowers
        sx = ((U * n + .5) % 1 - .5) + wb; cx, cy = (-.16 + .16 * (k % 3)), (-.17 + .34 * (k // 3)); rr = np.hypot(sx - cx, (V - .55 - cy) * 1.9); aa = np.arctan2(V - .55 - cy, sx - cx)
        ink += (np.abs(rr - (.03 + .011 * (aa + PI))) < .008) & (rr < .11); wash += rr < .035
    ink += np.abs(V - .9) < .012; ink += np.abs(V - .16) < .012; ink += (V > .915) & (((U * 96) % 1) < .5) & (V < .965); wash += (V > .97) * 1.0
    ink += (V < .14) & (np.abs(((U * 64) % 1) - .5) < (.14 - V) * 3.0); tone = .75 + .5 * fbm(U * 90, V * 20, 4, 8)
    im = mix(base, c2, np.clip(wash * .62 * tone, 0, 1)); im = mix(im, c1, np.clip(ink * tone, 0, .95)); cr = fbm(U * 200, V * 60, 3, 9); return im * (.94 + .1 * cr[..., None])

def damask(w=1024, h=1024, c0='10231c', c1='24483a'):
    v, u = np.mgrid[0:h, 0:w].astype(float); x0 = np.abs(u / w - .5) * 2; y = v / h; m = np.zeros((h, w))
    def leaf(X_, cy, an, L, W):
        X, Y = X_, y - cy; c, s = np.cos(an), np.sin(an); p, q = X * c + Y * s, -X * s + Y * c; t = np.clip(p / L, 0, 1); q = np.abs(q - .12 * L * np.sin(t * PI))
        return (q < W * np.sin(t * PI) ** .7 * (1 + .28 * np.sin(t * 34))) & (p > 0) & (p < L) & (q > .006)
    for cy in (.5, 1.0, 0.0):
        X = x0 if cy == .5 else 1 - x0
        for an, L, W, ox, oy in ((1.5, .34, .075, 0, .02), (1.05, .33, .06, .03, 0), (.6, .36, .055, .05, -.04), (.1, .34, .05, .06, -.09), (-.5, .3, .05, .05, -.13), (-1.2, .26, .05, .02, -.16)): m = np.maximum(m, leaf(X - ox, cy + oy - .02, an, L, W))
        d = np.hypot(X, (y - cy + .04) * 1.2); m = np.maximum(m, (np.abs(d - .1) < .014) | (d < .055))
    thread = .5 + .5 * np.sin((u + v * 2) * PI / 2.5); th2 = .5 + .5 * np.sin((u * 2 - v) * PI / 2.5)
    k = np.where(m > .5, .75 + .25 * thread, .1 + .15 * th2); return mix(srgb(c0), srgb(c1), k) * (.8 + .4 * fbm(u / 180, v / 180, 5, 2))[..., None]

def leaf(w=512, h=256, a='2c4a1c', b='6f8a35'):
    v, u = np.mgrid[0:h, 0:w].astype(float); U = u / w; V = np.abs(v / h - .5) * 2; s = (U * 9 - V * 2.2); vein = np.abs((s % 1) - .5) * 2
    k = .35 + .5 * fbm(U * 6, v / h * 4, 5, 3); im = mix(srgb(a), srgb(b), k); im = mix(im, srgb('a8b060'), .55 * ss(.86, .97, vein) * (1 - V * .7)); im = mix(im, srgb('c3c078'), ss(.07, .02, V))
    im = mix(im, srgb('8a5a22'), .8 * ss(.62, .74, fbm(U * 7 + 9, v / h * 4, 5, 13))); return im
def lemonslice(n=512):
    y, x = np.mgrid[-1:1:n * 1j, -1:1:n * 1j]; r = np.hypot(x, y); a = np.arctan2(y, x) / (2 * PI) * 10; f = np.abs((a % 1) - .5) * 2
    fib = fbm(np.floor(a) * 5 + (a % 1) * 26, r * 5, 4, 3); im = mix(srgb('d8b62c'), srgb('f6e27a'), fib); im = mix(im, srgb('f4ecc4'), ss(1 - .10 / (r + .08), 1 - .03 / (r + .08), f)); im = mix(im, srgb('f4ecc4'), np.maximum(ss(.10, .06, r), ss(.84, .88, r)))
    im = mix(im, srgb('e0b01c'), ss(.95, .97, r)); return im

def landscape(w=1100, h=1300):
    """storm over a river valley; row 0 = bottom"""
    v, u = np.mgrid[0:h, 0:w].astype(float); U = u / w; V = v / h; hz = .30
    t = (V - hz) / (1 - hz); wx = fbm(U * 2.2, V * 3, 4, 40) - .5
    c = fbm(U * 2.4 + wx * 1.6 + 3, t * 4.6 + wx * 2.2 + 20, 7, 21, .55); c2 = fbm(U * 2.4 + wx * 1.6 + 3.10, t * 4.6 + wx * 2.2 + 19.84, 7, 21, .55); lit = np.clip((c - c2) * 7 + .45, 0, 1)
    sky = mix(srgb('e9b65c'), srgb('5d7a86'), ss(0, .36, t)); sky = mix(sky, srgb('24404f'), ss(.3, 1, t)); cov = ss(.40, .56, c + .16 * ss(.05, .7, t) - .12 * ss(.25, 0, t))
    cl = mix(srgb('1b2630'), srgb('8b8375'), lit); cl = mix(cl, srgb('f3cf86'), ss(.72, 1, lit) * ss(.75, .1, t)); im = mix(sky, cl, cov * .94)
    rain = ss(.55, .8, fbm(U * 5 + V * 1.3, V * .7, 3, 60)) * ss(.0, .1, t) * ss(.45, .1, t); im = mix(im, srgb('53616a'), .55 * rain)
    for i, (y0, am, fr, ca, cb) in enumerate(((.315, .05, 2.2, '51686f', '7f8a7c'), (.275, .055, 3.1, '34493f', '6b7a4a'), (.20, .06, 2.4, '26351f', '7a7a34'), (.10, .07, 1.7, '15200f', '4a5423'))):
        hgt = y0 + am * (fbm(U * fr + i * 9, U * 0 + i, 5, 70 + i) - .5) * 2; tr = .016 * (i + .3) * fbm(U * 60 / (i * .5 + 1), U * 0 + 3, 3, 80 + i); k = V < hgt + tr
        g = mix(srgb(ca), srgb(cb), ss(.45, .62, fbm(U * 27 / (i + 1), V * 60 / (i + 1), 5, 90 + i)) * ss(hgt - .09, hgt, V)); im[k] = g[k]
    rx = .58 + .10 * np.sin(V * 30) * (V < .3); rw = .006 + .11 * ss(.27, .02, V); k = (np.abs(U - rx) < rw) & (V < .262); im[k] = mix(srgb('6f7f80'), srgb('f0cd8c'), fbm(U * 8, V * 120, 3, 33))[k]
    # ruined tower on the ridge
    k = (np.abs(U - .30) < .020) & (V < .385 + .010 * np.sign(np.sin(U * 600))) & (V > .27); im[k] = mix(srgb('2b2a26'), srgb('a08a5e'), ss(.29, .285, U))[k]; 
    # wind-bent tree
    r = rnd(5)
    for j in range(520):
        a = r.uniform(0, 2 * PI); q = r.uniform(0, 1) ** .6; X = .83 + .15 * q * np.cos(a) - .05 * q; Y = .40 + .10 * q * np.sin(a) + .02 * np.cos(a * 3); R = r.uniform(.006, .016); y0, y1 = int((Y - R) * h), int((Y + R) * h); x0, x1 = int((X - R) * w), int((X + R) * w)
        x0, x1, y0, y1 = max(x0, 0), min(x1, w), max(y0, 0), min(y1, h)
        if x1 <= x0: continue
        yy, xx = np.mgrid[y0:y1, x0:x1]; m = np.hypot((xx / w - X) * 1.2, yy / h - Y) < R; im[y0:y1, x0:x1][m] = mix(srgb('141c0e'), srgb('7d7a36'), np.clip(r.uniform(-.2, .6) + (.3 if np.sin(a) > 0 and np.cos(a) < 0 else 0), 0, 1))
    k = np.abs(U - (.845 - .10 * (V - .15))) < .007 * (1.3 - (V - .1) * 2.5); im[k & (V < .40) & (V > .1)] = srgb('1d150d')
    return im * (.94 + .12 * fbm(U * 120, V * 120, 3, 4))[..., None]

def flame(w=256, h=512, base='f4ead6', c1='b3121c', c2='6d0a18', seed=1):      # a "broken" tulip petal: u across, v from base to tip
    v, u = np.mgrid[0:h, 0:w].astype(float); U = u / w - .5; V = v / h; f = fbm(U * 13 + .8 * np.sin(V * 4 + seed), V * 2.4 + seed, 5, seed); k = ss(.44, .60, f + .30 * np.abs(U) * 2 * (.4 + V) - .16 + .10 * V)
    im = mix(srgb(base), srgb(c1), k); im = mix(im, srgb(c2), ss(.62, .8, f) * k * .7); im = mix(im, srgb('d9c35a'), ss(.16, .0, V)); return im * (.90 + .16 * fbm(U * 60, V * 5, 3, seed + 4))[..., None]
def veined(w=256, h=256, a='e9a7a0', b='f6dccb', c='b8455a', seed=1):          # rose / peony petal
    v, u = np.mgrid[0:h, 0:w].astype(float); U = u / w - .5; V = v / h; vein = np.abs(((np.arctan2(U, V + .15) * 16) % 1) - .5) * 2; im = mix(srgb(c), srgb(a), ss(-.05, .55, V)); im = mix(im, srgb(b), ss(.6, 1.0, V + .25 * fbm(U * 6, V * 6, 4, seed)) * .85); return im * (1 - .10 * ss(.8, 1, vein))[..., None] * (.9 + .2 * fbm(U * 8, V * 8, 4, seed + 3))[..., None]
def globe(w=1024, h=512):
    v, u = np.mgrid[0:h, 0:w].astype(float); a = u / w * 2 * PI; b = (v / h - .5) * PI; x, y = np.cos(b) * np.cos(a), np.cos(b) * np.sin(a); f = fbm(x * 1.6 + 5, y * 1.6 + np.sin(b) * 1.9 + 7, 6, 12); land = ss(.50, .515, f); sea = mix(srgb('2f5a5c'), srgb('6d8a70'), fbm(u / 90, v / 90, 5, 4)); ln = mix(srgb('b98f4c'), srgb('dcc48c'), fbm(u / 40, v / 40, 5, 6)); im = mix(sea, ln, land); im = mix(im, srgb('3a2412'), .85 * ss(.014, .004, np.abs(f - .507)))
    g = np.minimum(np.abs(((u / w * 24) % 1) - .5), np.abs(((v / h * 12) % 1) - .5)); im = mix(im, srgb('4a3018'), .6 * ss(.03, .012, .5 - np.maximum(np.abs(((u / w * 24) % 1) - .5), np.abs(((v / h * 12) % 1) - .5)))); return im * (.8 + .3 * fbm(u / 160, v / 160, 5, 8))[..., None]
def dial(n=512):      # the face of the pocket watch: strokes only, no letters
    y, x = np.mgrid[-1:1:n * 1j, -1:1:n * 1j]; r = np.hypot(x, y); a = np.arctan2(x, y); im = np.zeros((n, n, 3)) + srgb('efe6cf'); im *= (.93 + .1 * fbm(x * 6 + 9, y * 6 + 9, 4, 2))[..., None]; ink = np.zeros((n, n))
    for i in range(12):
        t = i / 12 * 2 * PI; p, q = x * np.sin(t) + y * np.cos(t), x * np.cos(t) - y * np.sin(t); w_ = .035 if i % 3 else .06; ink += (np.abs(q) < w_ * .5) & (p > .62) & (p < .84); ink += (np.abs(np.abs(q) - w_) < .008) & (p > .62) & (p < .84)
    ink += (np.abs(r - .9) < .012) | (np.abs(r - .57) < .008)
    for t, L_, w_ in ((-.9, .46, .04), (1.9, .74, .026)): p, q = x * np.sin(t) + y * np.cos(t), x * np.cos(t) - y * np.sin(t); ink += (np.abs(q) < w_ * (1.1 - p / L_)) & (p > -.12) & (p < L_)
    ink += r < .05; im = mix(im, srgb('15203c'), np.clip(ink, 0, 1)); return mix(im, srgb('a8781e'), ss(.955, .965, r))
def embroidery(w=1400, h=1400, c0='8f150c', c1='c9341d', gold='d9a640'):        # velvet with a tone-on-tone damask and gold-thread sprigs
    im = damask(w, h, c0, c1); v, u = np.mgrid[0:h, 0:w].astype(float); n = 5
    for ox, oy in ((0, 0), (.5, .5)):
        x = ((u / w * n + ox) % 1 - .5) * 2; y = ((v / h * n + oy) % 1 - .5) * 2; r = np.hypot(x, y); a = np.arctan2(y, x); m = (np.abs(r - .19 - .07 * np.cos(a * 8)) < .026) | (r < .06) | (np.abs(r - .10) < .012)
        for s in (-1, 1):
            for lx, ly, an, L, W_ in ((.10, -.34, .75, .34, .062), (.05, -.58, .55, .28, .05), (.16, .22, .95, .28, .05)): p, q = (s * x - lx) * np.cos(an) + (y - ly) * np.sin(an), -(s * x - lx) * np.sin(an) + (y - ly) * np.cos(an); t = np.clip(p / L, 0, 1); m |= (np.abs(q) < W_ * np.sin(t * PI) ** .8) & (p > 0) & (p < L) & (np.abs(q) > .007)
        m |= (np.abs(x) < .016) & (y < -.2) & (y > -.8); th = .65 + .35 * np.sin((u + v * (1 if ox else -1)) * .9); im = np.where(m[..., None], srgb(gold) * th[..., None], im); im = mix(im, srgb('3a0504'), .5 * ss(.0, 1, np.roll(m, (-5, 4), (0, 1)) & ~m))
    return im
