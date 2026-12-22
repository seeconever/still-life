# "Portrait of a Hungry Gentleman": everything round the sitter (run by build_still.py). He stands on the cushion: top z = -1.75, y 0.65..1.6.
SEAT = -1.75
def home():
    r = rnd(23); gd = gold('gilt', .28); go = mat('giltold', '7d4d14', 'e2ac44', c3='b57c26', metal=1, rough=.3, rough2=.5, nscale=5, ndetail=11, bump=.35, bscale=26, wear='3f220c', wscale=3.4)
    wal = wood('walnut', '241008', '6d3a1a', 1.5, .34); walc = mat('walnutcarved', '2a1209', '7a4220', c3='51280f', rough=.32, rough2=.52, nscale=6, ndetail=9, bump=.35, bscale=34, coat=.25)
    # --- wall: viridian damask over a dado, then the sky
    dam = mat('damask', 'ffffff', '9a948a', img=image('damask', T.damask(c0='11231d', c1='2c5243')), uvscale=(3.2, 3.6), rough=.62, sheen=.35, nscale=.7, ndetail=10, imgbump=.35, bump=.2, bscale=50)
    X1 = 1.12; grid('wall', lambda u, v: (-4.5 + u * (4.5 + X1), 5.0 + .02 * fbm(u * 20, v * 20, 3, 1), -1.2 + 5.6 * v), 40, 40, dam, idx=1)
    stone = mat('stone', '6e6250', 'c0b194', c3='948670', rough=.7, nscale=2.2, ndetail=12, bump=.6, bscale=10, wear='4c4236', wscale=2.6)
    obj('jamb', *box(X1 - .02, 4.7, -3, X1 + .26, 5.4, 4.6), stone, smooth=False, idx=2); obj('jamb2', *box(X1 - .10, 4.62, -3, X1 + .02, 5.0, 4.6), walc, smooth=False, idx=2)
    for i, (z, h, d) in enumerate(((-1.0, .10, .12), (-1.12, .05, .16), (-1.9, .09, .12))): obj('dado', *box(-4.5, 5.0 - d, z - h, X1, 5.05, z), walc, smooth=False, idx=3)
    for i in range(7): x = -4.3 + i * .85; obj('panel', *box(x, 4.95, -1.8, x + .7, 5.02, -1.2), wal, smooth=False, idx=3); obj('pin', *box(x + .1, 4.92, -1.72, x + .6, 5.0, -1.28), walc, smooth=False, idx=3)
    land = mat('land', 'ffffff', img=image('land', T.landscape()), rough=1, spec=0, emit=1.25); land.node_tree.nodes['Principled BSDF'].inputs['Base Color'].links and land.node_tree.links.remove(land.node_tree.nodes['Principled BSDF'].inputs['Base Color'].links[0]); land.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (0, 0, 0, 1)
    grid('land', lambda u, v: (.6 + 5.2 * u, 9 + 0 * u, -2.9 + 8.4 * v), 2, 2, land, idx=4)
    # --- balustrade and the fluted column
    obj('sill', *box(X1 + .1, 4.3, -.86, 6, 4.95, -.70), stone, smooth=False, idx=5); obj('sill2', *box(X1 + .1, 4.36, -.94, 6, 4.9, -.86), stone, smooth=False, idx=5); obj('plinth', *box(X1 + .1, 4.35, -3, 6, 4.9, -2.1), stone, smooth=False, idx=5)
    bal = [(.13, 0), (.13, .06), (.08, .09), (.07, .14), (.15, .34), (.16, .46), (.10, .66), (.06, .82), (.06, .90), (.10, .94), (.07, .98), (.12, 1.02), (.13, 1.16)]
    b = lathe('bal', bal, stone, 28, idx=5, sub=4, loc=(0, 0, -20)); [dup(b, (1.62 + i * .42, 4.62, -2.1)) for i in range(7)]
    CX, CY = 2.72, 3.75; marble = mat('marble', 'b7a68a', 'ddd0b4', c3='8c7a62', rough=.35, nscale=1.6, ndetail=14, bump=.25, bscale=9, stretch=(1, 1, .5), wear='6b5a48', wscale=1.7, coat=.15)
    def shaft(u, v): a = u * 2 * PI; R = .50 * (1 - .06 * v); f = np.abs(np.sin(a * 10)) ** .55; R = R - .045 * f; return CX + R * np.cos(a), CY + R * np.sin(a), -.55 + 6 * v
    grid('shaft', shaft, 241, 30, marble, idx=6); lathe('base', [(.74, 0), (.74, .12), (.68, .14), (.72, .20), (.73, .28), (.66, .34), (.58, .37), (.57, .43), (.62, .47), (.63, .54), (.57, .60), (.53, .62)], marble, 120, loc=(CX, CY, -1.17), idx=6, sub=5); obj('ped', *box(CX - .82, CY - .82, -4, CX + .82, CY + .82, -1.17), stone, smooth=False, idx=6); obj('ped2', *box(CX - .9, CY - .9, -1.3, CX + .9, CY + .9, -1.18), stone, smooth=False, idx=6)
    # --- the vermilion curtain: gathered by a gold rope on the left, a swag across the top
    vel = mat('vermilion', 'ffffff', 'c8bcb4', img=image('embro', T.embroidery()), uvscale=(1.7, 2.3), imgbump=.35, rough=.55, sheen=1.0, nscale=1.4, ndetail=8, bump=.25, bscale=70); vel.node_tree.nodes['Principled BSDF'].inputs['Sheen Tint'].default_value = (1, .42, .25, 1)
    def drape(u, v):   # u across the folds, v 0 = top .. 1 = bottom; everything runs through the tie at v = .56
        vt = .56; up = np.clip(v / vt, 0, 1); dn = np.clip((v - vt) / (1 - vt), 0, 1); tx = -2.30 + .42 * (u - .5)
        xt = -3.6 + 3.75 * u; e = up ** (1.0 + 1.5 * u); x = np.where(v < vt, xt + (tx - xt) * e, tx + (u - .5) * 1.0 * ss(0, .7, dn) - .12 * dn); z = 3.7 - np.where(v < vt, 4.0 * up + .60 * u * np.sin(PI * up) ** 1.2 * .55, 4.0 + 2.9 * dn)
        spread = np.where(v < vt, 1 - .74 * up ** 1.6, .26 + .6 * ss(0, .6, dn)); f = 8.5 * (u + .05 * np.sin(u * 9 + 2) + .025 * np.sin(u * 23)) + .20 * np.sin(v * 5 + u * 3) + .18 * (vnoise(u * 7, v * 4, 3) - .5)
        y = 3.05 - (.15 + .16 * vnoise(u * 9, v * 1.5, 8)) * np.sin(f * 2 * PI) * (.35 + .75 * spread) - .05 * np.sin(f * 4 * PI + 2) * spread - .16 * np.exp(-((v - vt) / .10) ** 2) * (1 - (2 * u - 1) ** 2) + .05 * fbm(u * 20, v * 14, 4, 6) - .15 * (1 - (2 * u - 1) ** 2)
        return x, y, z
    grid('drape', drape, 380, 200, vel, idx=7, flip=True)
    e = np.stack(drape(np.full(200, 1.0), np.linspace(.0, 1, 200)), 1); e2 = np.stack(drape(np.full(200, .955), np.linspace(.0, 1, 200)), 1)
    tube('galloon', e + [0, -.03, 0], .030, gd, 8, sub=1, idx=7, strands=3, twist=260, amp=.5); fr = []
    for i in range(330):      # bullion fringe along the leading edge
        k = i / 330 * 198; a = int(k); p = e[a] + (e[a + 1] - e[a]) * (k - a); L = .20 + .02 * math.sin(i * 2.4); d = e[min(a + 1, 199)] - e[max(a - 1, 0)]; d /= np.linalg.norm(d); out = np.array([abs(d[2]) * .55 + .1, 0, -abs(d[0]) - .35]); out /= np.linalg.norm(out); fr.append(tube('fr', [p, p + out * L * .5 + [0, -.02, -.01], p + out * L + [0, -.03 + .02 * math.sin(i * 1.7), -.03]], [.013, .015, .012], gd, 5, sub=3, strands=2, twist=30, amp=.4))
    merge(fr, 'fringe').pass_index = 7
    def swag(u, v):
        s = u * 2 - 1; sag = .32 + .95 * v; z = 3.42 - v * .05 - sag * (1 - np.abs(s) ** 2.2) + .28 * np.abs(s) ** 3; f = 4.6 * (v + .05 * np.sin(v * 9 + 1)) + .35 * np.sin(u * 4) + .12 * np.sin(u * 13); return -.75 + s * 2.25, 2.78 - (.20 + .12 * vnoise(u * 5, v * 4, 3)) * np.abs(np.sin(f * PI)) ** .9 * (1 - .45 * np.abs(s)) - .2 * (1 - s * s) + .03 * fbm(u * 18, v * 8, 4, 3), z + .07 * np.sin(f * 2 * PI)
    grid('swag', swag, 200, 130, vel, idx=8, flip=True); sw = np.stack(swag(np.linspace(0, 1, 160), np.full(160, 1.)), 1); tube('swg', sw + [0, -.02, -.01], .028, gd, 8, sub=1, idx=8, strands=3, twist=200, amp=.5); fr = []
    for i in range(250): k = i / 250 * 158; a = int(k); p = sw[a] + (sw[a + 1] - sw[a]) * (k - a); fr.append(tube('fr', [p, p + [0, -.02, -.10], p + [.01 * math.sin(i), -.02, -.20 - .015 * math.sin(i * 2.2)]], [.013, .015, .012], gd, 5, sub=3, strands=2, twist=30, amp=.4))
    merge(fr, 'fringe2').pass_index = 8
    # rope round the waist of the curtain + two tassels
    tie = [(-2.30 + .33 * math.cos(a), 2.88 - .24 * math.sin(a), -.38 + .05 * math.cos(a * 1 + .6)) for a in np.linspace(0, 2 * PI, 14, endpoint=False)]; tube('rope', tie, .055, gd, 12, closed=True, idx=9, strands=3, twist=70, amp=.55); tube('rope2', [(p[0], p[1] - .01, p[2] - .10) for p in tie], .05, gd, 12, closed=True, idx=9, strands=3, twist=70, amp=.55)
    for x, z0, L in ((-2.12, -.50, .42), (-1.96, -.46, .75)): tube('cord', [(-2.14, 2.62, -.42), (x + .02, 2.56, z0 - L * .4), (x, 2.56, z0 - L)], .032, gd, 9, idx=9, strands=3, twist=40, amp=.5); tassel((x, 2.56, z0 - L), 1.0, gd, vel, 9)
    # --- the armchair: turned posts, carved crest, leather back with brass nails
    lea = mat('chairvelvet', 'ffffff', 'b8b4a4', img=image('chair', T.damask(c0='123a30', c1='2c7258')), uvscale=(2.5, 2.6), rough=.6, sheen=.7, nscale=.9, ndetail=9, imgbump=.4, bump=.25, bscale=60)
    grid('back', lambda u, v: ((u - .5) * 2.35, 2.36 - .20 * np.sin(PI * u) ** .5 * np.sin(PI * v) ** .5 + .045 * np.exp(-((((u * 5) % 1) - .5) ** 2 + (((v * 4 + .5 * (np.floor(u * 5) % 2)) % 1) - .5) ** 2) / .012), -1.86 + 2.81 * v), 160, 160, lea, idx=10, flip=True)
    nail = ball('nail', gd, .030, 14, 9, idx=11, loc=(0, 0, -20)); [dup(nail, ((u - .5) * 2.35, 2.36 - .20 * math.sin(PI * u) ** .5 * math.sin(PI * v) ** .5, -1.86 + 2.81 * v), scale=(1.1, .7, 1.1)) for i in range(6) for j in range(5) for u in [(i + .5) / 5] if u < 1 for v in [((j + .5 - .5 * (i % 2)) / 4)] if .02 < v < .98]
    post = [(.115, 0), (.115, .5), (.075, .54), (.10, .60), (.065, .66), (.10, 1.0), (.115, 1.35), (.085, 1.62), (.065, 1.70), (.10, 1.75), (.075, 1.8), (.11, 1.86), (.115, 2.5), (.115, 2.62), (.075, 2.66), (.12, 2.72), (.075, 2.78), (.055, 2.82), (.13, 2.94), (.135, 3.04), (.08, 3.16), (.04, 3.20), (.055, 3.24), (0, 3.30)]
    for s in (-1, 1):
        lathe('post', post, walc, 40, loc=(s * 1.32, 2.40, -1.75), idx=11, sub=5); [dup(nail, (s * 1.19, 2.27, -1.45 + .115 * i), scale=.9) for i in range(21)]
        for i in range(10): a = i / 10 * 2 * PI; dup(nail, (s * 1.32 + .118 * math.cos(a), 2.40 + .118 * math.sin(a), 1.23), scale=(.7, .7, 1.5))
        # arm with a scrolled end
        tube('arm', [(s * 1.34, 2.38, -.78), (s * 1.48, 1.8, -.70), (s * 1.62, 1.1, -.74), (s * 1.66, .72, -.80), (s * 1.66, .56, -.93), (s * 1.66, .66, -1.05), (s * 1.66, .78, -.98), (s * 1.66, .74, -.90)], [.075, .085, .095, .115, .10, .08, .06, .04], walc, 18, idx=12); lathe('armpost', [(.09, 0), (.10, .1), (.06, .14), (.09, .2), (.10, .4), (.06, .56), (.085, .6), (.06, .66), (.07, .85)], walc, 32, loc=(s * 1.64, 1.02, -1.75), idx=12, sub=4)
        for i in range(5): dup(nail, (s * 1.60, .60 + .02 * i, -.84 + .02 * i), scale=.01)
    crest = lambda x: 1.10 + .34 * np.exp(-(x / .55) ** 2) + .07 * np.cos(x * 5.5)
    grid('crest', lambda u, v: ((u - .5) * 2.42, 2.38 - .10 * np.sin(PI * v) ** .6 - .025 * np.sin(u * 60) * np.sin(PI * v) ** 2, .92 + (crest((u - .5) * 2.42) - .92) * v), 180, 24, walc, idx=11, flip=True); xs = np.linspace(-1.2, 1.2, 60); tube('crestr', np.stack([xs, 0 * xs + 2.33, crest(xs)], 1), .045, go, 12, sub=2, idx=11, strands=2, twist=60, amp=.3); tube('crestl', np.stack([xs, 0 * xs + 2.29, 0 * xs + .95], 1), .035, go, 10, sub=1, idx=11)
    crest_arms((0, 2.10, 1.42), go, 11)
    # shell in the middle of the crest, leafy scrolls to both sides
    grid('shell', lambda u, v: (.32 * v * np.sin((u - .5) * 3.6) * (1 + .06 * np.cos(u * 11 * 2 * PI)), 2.27 - .10 * np.sin(PI * np.clip(v, 0, 1)) - .03 * np.cos(u * 11 * 2 * PI) * v, 1.10 + .36 * v * np.cos((u - .5) * 3.6) * (1 + .06 * np.cos(u * 11 * 2 * PI))), 130, 16, go, idx=11, flip=True); ball('pearl', go, .06, 20, 14, loc=(0, 2.18, 1.12), idx=11)
    for s in (-1, 1):
        for x0, z0, R, tn in ((.50, 1.12, .135, 1.5), (.82, 1.05, .10, 1.5), (1.06, 1.02, .07, 1.4)): a = np.linspace(0, 2 * PI * tn, 40); q = R * np.exp(-a * .20); tube('scroll', np.stack([s * (x0 + q * np.cos(a)), 2.26 - .012 * a, z0 + q * np.sin(a)], 1), np.linspace(.036, .016, 40), go, 10, sub=0, idx=11)
    # --- the cushion: gold-ochre brocade, piping, corner tassels
    br = mat('brocade', 'ffffff', 'd2c4a8', img=image('brocade', T.damask(c0='6b4a12', c1='c9973a')), uvscale=(4, 3), rough=.5, sheen=.5, nscale=1.5, imgbump=.5, bump=.2, bscale=60)
    cx, cy, hx, hy = .12, 1.22, 1.52, .92
    def cush(sgn):
        def fn(u, v): a = u * 2 - 1; b = v * 2 - 1; e = np.clip(1 - np.maximum(np.abs(a), np.abs(b)), 0, 1); f = ss(0, .32, e) ** .75; pinch = 1 + .035 * np.abs(a * b) ** 3 - .03 * (1 - np.abs(a)) * np.abs(b) ** 6; wr = .018 * np.sin(np.arctan2(b, a) * 40 + 3 * vnoise(a * 3 + 9, b * 3 + 9, 2)) * ss(.45, 0, e) * ss(0, .1, e); return cx + a * hx * pinch, cy + b * hy * pinch, (SEAT - .17) + sgn * (.17 * f if sgn > 0 else .15 * f) + wr
        return fn
    grid('cushT', cush(1), 150, 110, br, idx=13); grid('cushB', cush(-1), 150, 110, br, idx=13, flip=True); c_ = [(cx + hx * a * (1 + .035 * abs(a * b) ** 3), cy + hy * b * (1 + .035 * abs(a * b) ** 3), SEAT - .17) for a, b in [(t, -1) for t in np.linspace(-1, 1, 24)] + [(1, t) for t in np.linspace(-1, 1, 14)[1:]] + [(t, 1) for t in np.linspace(1, -1, 24)[1:]] + [(-1, t) for t in np.linspace(1, -1, 14)[1:-1]]]
    tube('piping', c_, .034, vel, 10, sub=3, closed=True, idx=13, strands=3, twist=190, amp=.5)
    for s in (-1, 1): p = (cx + s * hx * 1.035, cy - hy * 1.035, SEAT - .17); tube('ct', [p, (p[0] + s * .05, p[1] - .04, p[2] - .03), (p[0] + s * .07, p[1] - .05, p[2] - .10)], .022, gd, 8, idx=13); tassel((p[0] + s * .07, max(p[1] - .05, .16), p[2] - .10), .68, gd, vel, 13)
    # --- seat rail with a carved frieze under the cushion
    obj('seat', *box(-1.85, .34, SEAT - .52, 1.72, 2.5, SEAT - .30), wal, smooth=False, idx=14); grid('rail', lambda u, v: (-1.98 + 3.72 * u, .26 + .10 * v - .07 * np.sin(v * PI) - .02 * np.abs(np.sin(u * 52)) * np.sin(v * PI), SEAT - .335 - .34 * v), 300, 24, walc, idx=14)
    for i in range(33): x = -1.92 + .11 * i; dup(nail, (x, .215, SEAT - .37), scale=.8); 
    for i in range(9): x = -1.76 + .41 * i; grid('acanth', lambda u, v: (x + .19 * (v - .5) * 2 * np.sin(u * PI * .9 + .1) ** .7 * (1 + .18 * np.sin(u * 26)), .20 - .05 * np.sin(u * PI) - .02 * np.cos((v - .5) * 9), SEAT - .42 - .24 * u), 26, 13, go, idx=14)
    # --- the reason for his face: a pewter plate, licked clean, a chicken bone, an apple core, an empty glass, on a small draped table to his right
    pew = mat('pewter', '7a766c', 'b9b3a4', metal=1, rough=.22, rough2=.4, nscale=7, ndetail=12, bump=.12, bscale=26, wear='4a463e', wscale=4); ivory = mat('bone', 'cdb88e', 'f3e8cc', rough=.45, nscale=6, bump=.3, bscale=20, sss=.2); flesh = mat('core', 'b98a4a', 'f0dca4', c3='d9b873', rough=.6, nscale=5, bump=.6, bscale=18, sss=.2); skin = mat('appleskin', '7a1410', 'c23a20', rough=.3, nscale=5, bump=.2, coat=.3); stem = mat('stem', '3a2812', '6b4a22', rough=.8, nscale=20)
    tx, ty, tz = -1.95, 1.05, -1.42; cloth_ = mat('greencloth', '14302a', '2f6450', c3='1f473a', rough=.85, sheen=.6, nscale=2, bump=.4, bscale=80)
    grid('tcloth', lambda u, v: ((lambda a, q, d: (tx + (np.minimum(q, .52) + .10 * ss(0, .4, d) + .05 * np.cos(a * 9 + 1) * ss(0, .5, d)) * np.cos(a), ty + (np.minimum(q, .52) + .10 * ss(0, .4, d) + .05 * np.cos(a * 9 + 1) * ss(0, .5, d)) * np.sin(a), tz - d))(u * 2 * PI, v * 1.9, np.clip(v * 1.9 - .52, 0, None))), 160, 80, cloth_, idx=15)
    lathe('plate', [(0, .03), (.24, .028), (.28, .05), (.40, .075), (.43, .085), (.44, .078), (.40, .06), (.28, .03), (0, .005)], pew, 120, loc=(tx, ty, tz + .005), rot=(.05, 0, 0), idx=16)
    tube('bone', [(tx - .22, ty - .06, tz + .085), (tx - .08, ty - .10, tz + .10), (tx + .08, ty - .12, tz + .09)], [.026, .017, .024], ivory, 10, idx=16); [ball('kn', ivory, .034, 14, 10, loc=(tx + x, ty + y, tz + z), idx=16) for x, y, z in ((-.235, -.04, .095), (-.235, -.085, .085), (.095, -.10, .095), (.095, -.145, .088))]
    lathe('core', [(0, .0), (.055, .01), (.085, .03), (.05, .07), (.034, .12), (.05, .17), (.082, .205), (.05, .225), (0, .215)], flesh, 36, loc=(tx + .13, ty + .08, tz + .05), rot=(.35, .25, 0), idx=16, wob=lambda a, z: .16 * np.sin(a * 5 + z * 40)); tube('cs', [(tx + .19, ty + .01, tz + .25), (tx + .215, ty - .01, tz + .31), (tx + .25, ty - .01, tz + .34)], [.010, .007, .012], stem, 6, idx=16)
    for i in range(34): a = r.uniform(0, 6.3); d = r.uniform(.04, .6); ball('crumb', flesh, r.uniform(.006, .016), 8, 6, loc=(tx + d * math.cos(a), ty + d * math.sin(a) * .8, tz + .03), idx=16)
    footstool(CAT, mat('stoolv', '123a34', '2a6a58', rough=.7, sheen=.7, nscale=2, bump=.3, bscale=70), gd, walc, 18); cat(CAT, 19); tube('fork', [(tx - .10, ty - .30, tz + .10), (tx + .12, ty - .34, tz + .06), (tx + .34, ty - .38, tz + .05)], [.012, .010, .018], pew, 8, idx=16); [tube('tine', [(tx - .10, ty - .30, tz + .10), (tx - .14, ty - .30 + k, tz + .105), (tx - .24, ty - .28 + k, tz + .11)], .005, pew, 6, idx=16) for k in (-.022, 0, .022)]
    # floor boards
    fl = wood('floor', '1c0d07', '5a3018', 1.0, .4); [obj('fb', *box(-4 + i * .5, .3, -2.75, -4 + i * .5 + .49, 5, -2.62), fl, smooth=False, idx=3) for i in range(18)]
    print('[set] home')
    # --- light: a window high on the left; warm; the background sinks away
    light('key', (-4.6, -4.2, 4.6), (.0, 1.4, -.8), .9, 1050, 'ffe0b8'); light('fill', (5, -7, .5), (0, 2, -.6), 5, 130, '9ab0cc'); light('wallglow', (-.6, 3.1, 3.0), (.1, 5, .9), .8, 34, 'e8b070', spot=100); light('skylight', (3.4, 6.6, 2.4), (1.4, 3.2, -.4), 1.2, 95, 'cfd2c0'); world('171716', 1.0)

def tassel(p, k, gd, m, idx):
    x, y, z = p; lathe('tk', [(0, .02), (.05, .0), (.085, -.05), (.09, -.10), (.055, -.15), (.075, -.17), (.075, -.20), (.06, -.21)], gd, 36, loc=p, scale=k, idx=idx, sub=4, wob=lambda a, z_: .06 * np.sin(a * 12 + z_ * 60)); th = []
    for i in range(46): a = i * 2.399; q = .065 * math.sqrt((i + .5) / 46) * k; L = (.34 + .02 * math.sin(i * 3.1)) * k; th.append(tube('tt', [(x + q * math.cos(a), y + q * math.sin(a), z - .19 * k), (x + 1.35 * q * math.cos(a), y + 1.35 * q * math.sin(a), z - .19 * k - L * .5), (x + 1.55 * q * math.cos(a + .1), y + 1.55 * q * math.sin(a + .1), z - .19 * k - L)], .0115 * k, gd if i % 5 else m, 5, sub=3, strands=2, twist=30, amp=.4))
    merge(th, 'threads').pass_index = idx
