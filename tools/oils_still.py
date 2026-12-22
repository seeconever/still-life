# "Still Life with Oranges": every prop on the table (run by build_still.py). Front edge of the table y = 0.15.
TABLE = -1.9
def still():
    r = rnd(11)
    # --- wall: near-black umber plaster with a scallop niche in it, a shelf of things that measure the world
    plaster = mat('plaster', '0b0705', '20160e', c3='140d08', rough=.85, nscale=.6, ndetail=14, bump=.8, bscale=3.2)
    w = grid('wall', lambda u, v: ((u - .5) * 20, 6.3 + .05 * fbm(u * 30, v * 20, 4, 2), -4 + v * 11), 400, 240, plaster, idx=1); import bmesh; bm = bmesh.new(); bm.from_mesh(w.data); NX, NZ, NR = -.55, .95, 1.95
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if (lambda q: math.hypot(q.x - NX, max(q.z - NZ, 0)) < NR and q.z > -3)(f.calc_center_median())], context='FACES'); bm.to_mesh(w.data); bm.free()
    nst = mat('niche', '1e160f', '5a4830', c3='382b1d', rough=.75, nscale=1.8, ndetail=12, bump=.6, bscale=9, wear='1c140d', wscale=2); brs = gold('brass', .2); shelf_things(*niche(nst, 43), brs, 44)
    vel = mat('velvet', '1d2a1e', '3c4a2c', rough=.8, sheen=.5, nscale=3, bump=.3, bscale=60)
    def cur(u, v):
        s = 1 - v; pull = ss(0, .75, s); x = 1.6 + 3.6 * u + pull * (1 - u) * 2.1; f = 8.2 * (u + .10 * np.sin(u * 7 + 1) + .05 * np.sin(u * 17 + v * 2.2)) + .45 * np.sin(v * 3 + u * 4) + pull * .5 + .25 * vnoise(u * 9, v * 5, 4)
        return x, 5.4 + (.16 + .20 * vnoise(u * 8, v * 2.5, 8)) * np.sin(f * 2 * PI) * (.45 + .6 * v) + .08 * np.sin(f * 4 * PI + 1 + 3 * v) + .05 * fbm(u * 30, v * 14, 4, 6), -2.2 + 7.2 * v - .55 * np.sin(PI * s) * (1 - u)
    grid('curtain', cur, 260, 90, vel, idx=2)
    # --- carved oak table
    oak = wood('oak', '20100a', '5a3218', 1.2); oakd = mat('oakcarved', '190c07', '4e2a14', rough=.4, rough2=.6, nscale=5, bump=.4, bscale=40, wear='7a4d23', wscale=3)
    obj('top', *box(-6, .20, TABLE - .10, 6, 6.2, TABLE - .012), oak, smooth=False, idx=3)
    prof = np.array([[.35, 0], [.22, -.012], [.16, -.05], [.175, -.10], [.23, -.125], [.24, -.15], [.27, -.16], [.30, -.165], [.33, -.40], [.27, -.42], [.27, -.46], [.33, -.50], [.36, -1.2]])
    pr = smoothline(prof, 5); vv = np.linspace(0, 1, len(pr)); grid('edge', lambda u, v: ((u - .5) * 12, np.interp(v, vv, pr[:, 0]), TABLE + np.interp(v, vv, pr[:, 1])), 240, 90, oakd, idx=3)
    g = ball('gad', oakd, 1, 18, 12, idx=3, loc=(0, 0, -20))
    for i in range(48):
        x = -4.7 + i * .2; dup(g, (x, .31, TABLE - .275), (0, 0, 0), (.078, .055, .105)); dup(g, (x + .1, .325, TABLE - .21), scale=(.018, .03, .05)); dup(g, (x + .1, .325, TABLE - .345), scale=(.028, .03, .03)); dup(g, (x, .16, TABLE - .062), scale=(.035, .014, .016))
    # --- Persian rug over the right half, hanging over the edge
    rugm = mat('rug', 'ffffff', 'b9b0a6', rough=.95, img=image('rug', T.rug()), imgbump=.55, sheen=.35, nscale=2, bump=.25, bscale=90)
    def rug(u, v):   # v: 0 = far edge .. 1 = hanging end
        x0 = .55 + 4.3 * u; L = 5.4 * v; flat = 3.55; k = np.clip(L - flat, 0, None); b = .13; an = np.clip(k / b, 0, PI / 2); hang = np.clip(k - b * PI / 2, 0, None)
        y = 3.84 - np.minimum(L, flat) - b * np.sin(an); z = TABLE + .035 - b * (1 - np.cos(an)) - hang
        rp = (.045 * np.sin(u * 23 + v * 4) + .02 * np.sin(u * 47 + 2)) * ss(0, .5, hang); sk = .22 * (v - .3) * (1 - u); wv = .022 * ss(.45, .75, vnoise(u * 7 + 2, v * 8, 3)) * (k <= 0)
        return x0 - sk + .3 * (v - .7), y - rp, z + wv
    grid('rug', rug, 170, 240, rugm, idx=4, su=.88, flip=True)
    # --- crumpled white linen (cloth simulation)
    lin_m = mat('linen', 'ffffff', 'e9e2d2', rough=.85, img=image('linen', linen()), uvscale=(4, 4), sheen=.15, sss=.08, sssr=(.05, .04, .03), nscale=3, bump=.15, bscale=140)
    put(cloth(lin_m), idx=5)
    # --- Delft bowl with the pyramid of oranges
    cx, cy = .9, 2.7; por = mat('delft', 'ffffff', 'e6e8e4', img=image('delft', T.delft()), rough=.14, coat=.6, nscale=2, bump=.05, bscale=12)
    bowl = [(.02, .10), (.42, .09), (.46, .0), (.50, .01), (.52, .09), (.60, .15), (.86, .28), (1.05, .50), (1.13, .72), (1.17, .80), (1.15, .82), (1.10, .78), (1.02, .55), (.8, .32), (.3, .2), (.0, .2)]
    lathe('bowl', bowl, por, 160, loc=(cx, cy, TABLE + .03), rot=(0, 0, .5), idx=6, wob=lambda a, z: .012 * np.sin(a * 24) * ss(.45, .8, z))
    R = .36; skins = [mat('orange%d' % i, a, b, c3=c, rough=.34, rough2=.5, nscale=3 + i, bump=.5, bscale=34, bkind='pores', sss=.38, sssr=(.35, .10, .02), coat=.22) for i, (a, b, c) in enumerate((('c8500a', 'ee8c16', 'e2700e'), ('b9440c', 'e87812', 'd85c0c'), ('d2640e', 'f2a024', 'ea8414')))]
    pos = []; z0 = TABLE + .03 + .72; ring = lambda q, n, a0, z: [(cx + q * math.cos(a), cy + q * math.sin(a), z0 + z + .015 * r.uniform(-1, 1)) for a in np.arange(n) * 2 * PI / n + a0]
    pos += ring(.80, 6, .28, 0) + [(cx, cy, z0 + .06)] + ring(.68, 5, -1.02, .52) + [(cx, cy, z0 + .72)] + ring(.42, 3, -.95, 1.10) + [(cx + .02, cy - .02, z0 + 1.66)]
    stem = mat('stem', '4a3a18', '6f7a34', rough=.8, nscale=20, bump=.6, bscale=50); leafs = [mat('leaf%d' % i, 'ffffff', 'c8c8b8', img=image('leaf%d' % i, T.leaf(a=a, b=b)), rough=.32, coat=.25, imgbump=.4, nscale=4) for i, (a, b) in enumerate((('1f3d17', '4f7a2c'), ('2b4a1a', '7d9438'), ('4a4a1a', 'a08c34')))]
    LM = [put(leaf_mesh(m, .55 + .1 * i, .16 + .02 * i, .35 + .3 * i, .3, i), (0, 0, -20)) for i, m in enumerate(leafs)]
    for i, p in enumerate(pos):
        e = (r.uniform(-1.2, 1.2), r.uniform(-1.2, 1.2), r.uniform(0, 6)); s = R * r.uniform(.965, 1.02)
        ball('or', skins[i % 3], 1, 56, 36, lambda x, y, z, a, th: -.05 * np.exp(-(th / .16) ** 2) - .03 * z * z + .012 * fbm(x * 2 + i, y * 2 + z, 3, i) - .006, loc=p, rot=e, scale=s, idx=20 + i)
        q = Vector(p) + Euler(e).to_matrix() @ Vector((0, 0, 1)) * s * .93; ball('cal', stem, 1, 20, 8, lambda x, y, z, a, th: .45 * np.cos(a * 5) * np.sin(th), loc=q, rot=e, scale=(.055, .055, .018), idx=20 + i)
    def spray(q, d, n, idx, sc=1.):   # a twig with leaves
        q = Vector(q); d = Vector(d).normalized(); side = d.cross(Vector((0, -1, .3))).normalized()
        tube('twig', [q, q + d * .10 * sc + Vector((0, 0, .02)), q + d * .28 * sc], [.014, .01, .007], stem, 7, idx=idx)
        for j in range(n):
            t = (j + .6) / n; a = (1 if j % 2 else -1) * (1.05 - .5 * t); dr = (d * math.cos(a) + side * math.sin(a) + Vector((0, -.25 * r.uniform(0, 1.4), .15 * r.uniform(-1, 1)))).normalized()
            up = Vector((r.uniform(-.4, .4), -.8, .7)); y = up.cross(dr).normalized(); z = dr.cross(y); m = Matrix((dr, y, z)).transposed().to_euler(); dup(LM[int(r.integers(3))], q + d * .28 * t * sc, m, sc * r.uniform(.75, 1.1), idx)
    top = pos[-1]
    spray((top[0] - .03, top[1] - .05, top[2] + .33), (-.5, -.3, .75), 5, 36); spray((top[0] + .05, top[1], top[2] + .33), (.7, -.1, .5), 4, 36)
    for i, d in ((8, (-.85, -.6, .3)), (7, (.6, -.8, .1)), (13, (1, -.4, .35)), (0, (.9, -.3, -.1)), (4, (-.5, -.8, -.25)), (15, (-1, -.35, .25))): p = Vector(pos[i]); spray(p + Vector(d).normalized() * R * .97, d, 4, 20 + i, .95)
    # --- grapes
    gm = [mat('grape%d' % i, a, b, c3=c, rough=.28, rough2=.62, nscale=2.2, ndetail=8, sss=.5, sssr=s, coat=.35, wear=w, wscale=2.5) for i, (a, b, c, w, s) in enumerate((('1a0a1e', '4a2148', '2f1430', '6f6a8c', (.12, .02, .06)), ('2a0c14', '6a1c30', '48131f', '86708a', (.15, .02, .03)), ('6a7426', 'b8bc54', '93983a', 'd0d3a0', (.12, .14, .02))))]
    def bunch(c, ax, n, rad, L, mats, idx, seed):
        q = rnd(seed); c = np.array(c, float); ax = np.array(ax, float); ax /= np.linalg.norm(ax); g = .108
        t = q.uniform(0, 1, n) ** .8; b = np.cross(ax, [0, 0, 1.]); b /= np.linalg.norm(b); d = np.cross(ax, b); an = q.uniform(0, 2 * PI, n); rr = rad * (1 - .72 * t) * np.sqrt(q.uniform(.2, 1, n)); P = c + ax * (t * L)[:, None] + b * (rr * np.cos(an))[:, None] + d * (rr * np.sin(an))[:, None]
        for _ in range(260):     # push the berries apart until they touch
            D = P[:, None] - P[None]; l = np.linalg.norm(D, axis=2) + 1e-6; np.fill_diagonal(l, 9); k = np.clip(2 * g * .93 - l, 0, None); P += (D / l[..., None] * (k * .25)[..., None]).sum(1); cen = c + ax * np.clip(((P - c) @ ax), 0, L)[:, None]; P += (cen - P) * .012; P[:, 2] = np.maximum(P[:, 2], TABLE + .04 + g)
        base = [ball('gr', m, 1, 26, 16, idx=idx, loc=(0, 0, -20)) for m in mats]
        for i, p in enumerate(P): dup(base[int(q.integers(len(base)))], p, q.uniform(0, 6, 3), g * q.uniform(.86, 1.08) * np.array([1, 1, q.uniform(1, 1.14)]), 60 + 40 * (idx - 40) + i % 40)      # own ids: strokes stop at every berry
        tube('st', [c + ax * L * .5, c, c - ax * .22 + [0, 0, .08], c - ax * .4 + [0, 0, .06]], [.012, .018, .022, .03], stem, 8, idx=idx)
    bunch((2.85, 3.15, TABLE + .44), (-.62, -.70, -.34), 66, .42, 1.15, gm[:2], 40, 3); bunch((-3.45, 2.95, TABLE + .66), (.62, -.75, -.42), 48, .32, 1.0, gm[2:], 41, 4)
    spray((2.80, 2.85, TABLE + .74), (.5, -.5, .4), 5, 40, 1.25)
    # --- pewter plate over the edge with the lemon
    pew = mat('pewter', '6d6a62', 'a39e92', metal=1, rough=.26, rough2=.42, nscale=7, ndetail=12, bump=.12, bscale=26, wear='4a463e', wscale=4)
    pl = [(0, .035), (.30, .032), (.46, .036), (.50, .06), (.54, .085), (.72, .105), (.76, .12), (.785, .112), (.78, .095), (.70, .085), (.52, .06), (.46, .01), (0, .006)]
    P0 = (-1.42, .70, TABLE + .075); lathe('plate', pl, pew, 160, loc=P0, scale=.68, rot=(math.radians(3.2), 0, 0), idx=7, wob=lambda a, z: .006 * np.sin(a * 60) * ss(.1, .115, z)); lemon((P0[0], P0[1] + .06, P0[2] - .03), 8)
    # --- pomegranate, cut, and a whole one
    pomegranate((-.10, .98, TABLE + .47), .43, 9, True); pomegranate((-2.62, 2.75, TABLE + .44), .43, 10, False)
    # --- roemer with white wine
    gl = mat('glass', '9fb87a', trans=1, rough=.02, ior=1.45, nscale=2); wine = mat('wine', 'd8b050', trans=1, rough=0, ior=1.33)
    ro = [(.0, .0), (.40, .01), (.42, .03), (.34, .07), (.22, .13), (.175, .22), (.17, .62), (.20, .68), (.34, .80), (.45, 1.0), (.48, 1.2), (.44, 1.42), (.385, 1.58), (.375, 1.58), (.43, 1.42), (.465, 1.2), (.435, 1.0), (.325, .82), (.18, .71), (.145, .62), (.14, .2), (.0, .15)]
    q = (-.42, 3.75, TABLE + .02); lathe('roemer', ro, gl, 96, loc=q, idx=11); lathe('wine', [(0, .74), (.20, .745), (.318, .83), (.425, 1.0), (.45, 1.14), (0, 1.14)], wine, 64, sub=0, loc=q, idx=11)
    for i in range(24): a = i * PI / 4 + (i // 8) * .4; ball('prunt', gl, .042, 14, 10, loc=(q[0] + .172 * math.cos(a), q[1] + .172 * math.sin(a), q[2] + .30 + .12 * (i // 8)), idx=11)
    for i in range(9): tube('coil', [(q[0] + (.40 - i * .022) * math.cos(a), q[1] + (.40 - i * .022) * math.sin(a), q[2] + .03 + i * .011) for a in np.linspace(0, 2 * PI, 25)], .009, gl, 6, sub=1, idx=11)
    # --- pewter flagon in the shade, a loaf
    fl = [(0, 0), (.46, .0), (.48, .06), (.42, .12), (.40, .2), (.50, .5), (.50, .8), (.40, 1.15), (.31, 1.4), (.31, 1.75), (.36, 1.86), (.34, 1.9), (.24, 2.02), (.10, 2.1), (.06, 2.16), (.09, 2.24), (0, 2.3)]
    f = (2.75, 4.2); lathe('flagon', fl, pew, 120, loc=(*f, TABLE), idx=12); tube('fh', [(f[0] + .30, f[1] - .1, TABLE + 1.7), (f[0] + .72, f[1] - .2, TABLE + 1.75), (f[0] + .84, f[1] - .2, TABLE + 1.2), (f[0] + .62, f[1] - .15, TABLE + .7), (f[0] + .46, f[1] - .1, TABLE + .6)], [.05, .06, .05, .04, .05], pew, 12, idx=12)
    crust = mat('crust', '6a3512', 'd39a4a', c3='a8662a', rough=.75, nscale=3.5, ndetail=12, bump=1, bscale=9, wear='c99a58', wscale=7)
    # --- the bouquet, cheese, broken bread, oysters, the lobster, a watch on a blue ribbon
    wat = mat('water', 'ffffff', trans=1, rough=0, ior=1.33); dr = ball('drop', wat, 1, 24, 14, lambda x, y, z, a, th: np.where(z < 0, .75 * z, 0), idx=19, loc=(0, 0, -20)); bouquet((-2.30, 4.05, TABLE), spray, stem, LM, dr, 38)
    ag = mat('agate', '5a1f12', 'd9a066', c3='9a4a26', rough=.12, coat=.5, nscale=2.2, stretch=(1, 7, 7)); st = mat('steel', '8f9298', 'b9bcc0', metal=1, rough=.2, rough2=.35, nscale=9, stretch=(1, 12, 1)); gd = gold('gilt')
    cheese((-3.55, 3.05, TABLE + .01), 45, st, ag); crm = mat('crumbm', 'c9a468', 'f4e2b6', c3='e4cb94', rough=.95, nscale=10, ndetail=9, bump=1, bscale=18, sss=.2); broken_loaf((-1.30, 3.05, TABLE), crust, crm, 13)
    for i, (x, y, a, k) in enumerate(((-3.22, .50, .5, .92), (-2.72, .42, 2.4, .84), (-2.98, .82, 4.0, .78))): oyster((x, y, TABLE + .13), a, k * 1.2, 46, i * 1.7 + 1)
    lathe('plate2', pl, pew, 160, loc=(1.02, .80, TABLE + .075), scale=.74, rot=(math.radians(2.5), 0, 0), idx=47, wob=lambda a, z: .006 * np.sin(a * 60) * ss(.1, .115, z)); lobster((1.14, 1.08, TABLE + .17), (0, .10, math.radians(214)), .92, 48); watch((.27, .10, TABLE - .37), 49, gd)
    # --- walnuts, a cracked one, crumbs
    shell = mat('walnut', '6b4422', 'b98a52', c3='94683a', rough=.62, nscale=7, ndetail=9, bump=.9, bscale=14); kern = mat('kernel', '9a6a34', 'e0bd80', rough=.7, nscale=9, bump=1, bscale=16)
    wn = lambda s: (lambda x, y, z, a, th: .10 * np.exp(-(y / .10) ** 2) + .16 * (fbm(x * 3.2 + s, z * 3.2 + y * 2, 4, s) - .5) + .10 * z * z)
    for i, (x, y, e) in enumerate(((-.62, .34, 1), (.40, 1.42, 2.2), (-.36, .42, .3), (.12, 1.62, 2.6))): ball('wn', shell, 1, 64, 40, wn(i), loc=(x, y, TABLE + .185), rot=(e, .3 * i, e * 2), scale=(.17, .16, .19), idx=14)
    ball('hs', shell, 1, 64, 40, lambda x, y, z, a, th: np.where(z > .12, -.55 * ss(.12, .3, z), 0) + .1 * (fbm(x * 3, y * 3, 4, 2) - .5), loc=(-.86, .30, TABLE + .13), rot=(.5, -.2, 1), scale=.19, idx=14); ball('kn', kern, 1, 50, 30, lambda x, y, z, a, th: .5 * (fbm(x * 4, y * 4 + z * 3, 4, 6) - .5), loc=(-.86, .29, TABLE + .19), scale=(.13, .12, .08), idx=14)
    for i in range(60): a = r.uniform(0, 6.3); d = r.uniform(.05, .6); ball('crumb', shell if i % 3 else kern, r.uniform(.008, .028), 8, 6, lambda x, y, z, a, th: .5 * vnoise(x * 3 + i, y * 3, i), loc=(-.75 + d * math.cos(a), .42 + .4 * d * math.sin(a), TABLE + .03), idx=14)
    # --- little lives: snail, fly, butterfly, drops
    snail((1.78, .40, TABLE + .06), 16); fly((-1.02, .62, TABLE + .36), 17); butterfly((top[0] - .50, top[1] - .50, top[2] + .16), 18)
    for i in range(46): s = r.uniform(.010, .036); dup(dr, (r.uniform(-3.3, .5), r.uniform(.42, 1.6), TABLE + .004), (0, 0, r.uniform(0, 6)), (s * r.uniform(1, 1.6), s, s * .7))
    for i in range(70): p = Vector(pos[int(r.integers(len(pos)))]); n = Vector((r.uniform(-1, .6), -r.uniform(.5, 1.2), r.uniform(-.2, 1))).normalized(); s = r.uniform(.008, .022); dup(dr, p + n * R * .985, n.to_track_quat('Z', 'Y').to_euler(), (s, s, s * .8))
    import json; json.dump([dict(id=20 + i, p=[round(float(q[0]), 4), round(float(q[2]), 4), round(-float(q[1]), 4)]) for i, q in enumerate(pos)], open(os.path.join(OUT, 'still_pile.json'), 'w'))      # film axes, for the trembling
    # --- light: one high window on the left, a whisper of fill, a glow on the wall behind the shadow side
    light('key', (-6.2, -2.6, 5.2), (.3, 2.2, -.7), 1.1, 2300, 'ffe4c4'); light('fill', (6, -7, 1.5), (0, 2, -1), 5, 34, '7f95b8'); light('wallglow', (2.6, 3.6, 4.6), (-.8, 6.3, .4), 1.4, 60, 'd8a068', spot=100); light('rim', (4.6, 5.2, 2.8), (.8, 2.6, 0), .7, 260, 'ffb870'); world('0a0908', 1.0)

def linen(n=512):
    v, u = np.mgrid[0:n, 0:n].astype(float); a = .5 + .5 * np.sin(u * PI / 2); b = .5 + .5 * np.sin(v * PI / 2); s = .84 + .10 * a * b + .06 * fbm(u / 3, v / 60, 3, 2) + .06 * fbm(u / 60, v / 3, 3, 3); return np.stack([s, s * .975, s * .92], -1)
def cloth(m):      # crumpled linen thrown on the corner of the table; the simulation is cached next to the bake
    N, M = 150, 170; f = os.path.join(bpy.app.tempdir, '..', 'cmv-111-linen3.npy')
    o = grid('cloth', lambda u, v: (-1.35 + (u - .5) * 2.9 * (1 + .10 * v) + .25 * (v - .5), -.42 + 2.5 * v, TABLE + .20 + .30 * fbm(u * 4, v * 3.2, 3, 5) + .13 * np.sin(u * 21 + 5 * vnoise(u * 3, v * 3, 2)) * (.4 + .6 * vnoise(u * 3, v * 2, 7)) + .06 * np.sin(v * 15 + u * 7)), N, M, m)
    if not os.path.exists(f):
        tb = obj('coll', *box(-6, .125, TABLE - 1.5, 6, 6, TABLE + .004), smooth=False); tb.modifiers.new('c', 'COLLISION'); tb.collision.thickness_outer = .01; tb.collision.cloth_friction = 60
        c = o.modifiers.new('cloth', 'CLOTH'); st = c.settings; st.quality = 6; st.mass = .3; st.tension_stiffness = 12; st.compression_stiffness = 12; st.bending_stiffness = .12; st.air_damping = 3; o.shape_key_add(name='Basis'); rk = o.shape_key_add(name='rest'); uu, vv = np.meshgrid(np.linspace(0, 1, N), np.linspace(0, 1, M), indexing='ij'); rk.data.foreach_set('co', np.stack([uu * 3.75, vv * 3.05, 0 * uu], -1).ravel()); rk.value = 0; st.rest_shape_key = rk; c.collision_settings.collision_quality = 3; c.collision_settings.distance_min = .01
        S.frame_start, S.frame_end = 1, 46; c.point_cache.frame_end = 46
        for q in range(1, 47): S.frame_set(q)
        me = o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); z = np.zeros(len(me.vertices) * 3); me.vertices.foreach_get('co', z); np.save(f, z); o.modifiers.clear(); o.shape_key_clear(); bpy.data.objects.remove(tb); S.frame_set(1)
    z = np.load(f); print('[cloth] z', z[2::3].min(), z[2::3].max(), 'x', z[0::3].min(), z[0::3].max(), 'y', z[1::3].min(), z[1::3].max()); u_, v_ = np.meshgrid(np.linspace(0, 1, N), np.linspace(0, 1, M), indexing='ij'); rg = lambda a, b, sd: (1 - np.abs(fbm(a, b, 3, sd) * 2 - 1)) ** 5; w_ = rg(u_ * 3 + v_ * 2.2, v_ * 2.5 - u_, 5) * .16 + rg(u_ * 5 - v_ * 2, v_ * 4 + u_ * 2, 9) * .07; tp = z[2::3] > TABLE - .03; z[2::3] += np.where(tp, w_.ravel(), 0); z[1::3] -= np.where(tp, 0, w_.ravel() * .22); z[1::3] = np.maximum(z[1::3], .05); o.data.vertices.foreach_set('co', z); o.data.update()
    so = o.modifiers.new('t', 'SOLIDIFY'); so.thickness = .010; sd = o.modifiers.new('s', 'SUBSURF'); sd.render_levels = sd.levels = 1; return o
def lemon(P0, idx):
    rind = mat('rind', 'd9a010', 'f6d236', c3='ecbc1c', rough=.36, rough2=.5, nscale=4, bump=.7, bscale=36, bkind='pores', sss=.15, sssr=(.12, .1, .02), coat=.15); pith = mat('pith', 'e6d79a', 'fbf4d2', rough=.8, nscale=8, bump=.7, bscale=14, sss=.3, sssr=(.12, .1, .05)); flesh = mat('flesh', 'ffffff', 'f2e6c0', img=image('slice', T.lemonslice()), rough=.22, coat=.4, imgbump=.5, sss=.25, sssr=(.15, .12, .03))
    x, y, z = P0; sh = lambda t: .33 * np.sqrt(np.clip(1 - t * t, 0, 1)) ** .92 + .045 * np.exp(-((np.abs(t) - .97) / .06) ** 2)
    ax = Euler((math.radians(-62), math.radians(14), math.radians(28))); ax = Euler((math.radians(62), math.radians(14), math.radians(-28))); c = (x - .06, y - .02, z + .36); Lh = .43; A2 = 2 * PI
    def barrel(t0, t1, off, rough):   # part of the lemon body between two axis positions (functions of the angle)
        def fn(u, v): t = t0(u) + v * (t1(u) - t0(u)); q = sh(t) - off + rough * fbm(u * 40, v * 9, 3, 3); return q * np.cos(u * A2), q * np.sin(u * A2), t * Lh
        return fn
    grid('lrind', barrel(lambda u: -1 + 0 * u, lambda u: -.10 + .34 * u, 0, 0), 90, 40, rind, loc=c, rot=ax, idx=idx); grid('lpith', barrel(lambda u: -.3 + 0 * u, lambda u: .63 + 0 * u, .022, .008), 90, 40, pith, loc=c, rot=ax, idx=idx)
    def disc(name, R_, zc, loc, rot):
        n = 72; an = np.linspace(0, A2, n, endpoint=False); obj(name, [(0, 0, zc + .005)] + [(R_ * math.cos(a), R_ * math.sin(a), zc) for a in an], [(0, 1 + i, 1 + (i + 1) % n) for i in range(n)], flesh, uv=[(.5, .5)] + [(.5 + .48 * math.cos(a), .5 + .48 * math.sin(a)) for a in an], loc=loc, rot=rot, idx=idx)
    disc('lflesh', float(sh(np.array(.63))) - .016, .63 * Lh, c, ax)
    # the curling rind: a helix that slides off the plate and hangs over the table edge
    s0 = Vector(c) + ax.to_matrix() @ Vector((float(sh(np.array(.24))), 0, .22 * Lh))
    P = [s0, s0 + Vector((.12, -.10, .05)), (x + .36, y - .34, z + .30), (x + .22, y - .62, z + .20), (x - .02, y - .66, z + .10), (x - .10, y - .54, z + .06), (x + .10, y - .62, z + .02), (x + .27, y - .80, z - .10), (x + .14, y - .86, z - .24), (x - .06, y - .84, z - .30), (x + .0, y - .76, z - .39), (x + .20, y - .78, z - .47), (x + .16, y - .86, z - .55)]
    p = smoothline([list(q) for q in P], 14); t, a, b = frames(p); n = len(p); out = p - np.array([x + .1, y - .74, 0]); out[:, 2] = 0; out /= np.linalg.norm(out, axis=1, keepdims=True) + 1e-6; out = out - t * (out * t).sum(1, keepdims=True); out /= np.linalg.norm(out, axis=1, keepdims=True); wd = np.cross(t, out); l = np.linspace(0, 1, n); w = .085 * np.minimum(1, l * 8 + .6) * np.minimum(1, (1 - l) * 7 + .12)
    def rib(off):
        def fn(u, v): i = (u * (n - 1)).round().astype(int); s = v * 2 - 1; q = p[i] + wd[i] * (s * w[i] * (1 + .06 * np.sin(u * 60)))[..., None] + out[i] * (off - .02 * s * s)[..., None]; return q[..., 0], q[..., 1], q[..., 2]
        return fn
    grid('peelo', rib(.014), n, 9, rind, idx=idx); grid('peeli', rib(-.012), n, 9, pith, idx=idx)
    # a cut half leaning on it
    h = (x - .44, y + .10, z + .27); hr = Euler((math.radians(72), 0, math.radians(-20))); grid('half', lambda u, v: (.235 * np.sin(v * PI / 2) * np.cos(u * A2), .235 * np.sin(v * PI / 2) * np.sin(u * A2), -.28 * np.cos(v * PI / 2)), 60, 20, rind, loc=h, rot=hr, idx=idx); disc('halff', .234, .0, h, hr)
def pomegranate(c, R, idx, open_):
    r = rnd(idx); sk = mat('pom%d' % idx, '6a120f', 'b8402a', c3='962418', rough=.4, rough2=.55, nscale=3, ndetail=10, bump=.35, bscale=12, wear='c98a4a', wscale=2.4, coat=.12); pi = mat('pomp%d' % idx, 'd9b468', 'f3e2ae', rough=.7, nscale=7, bump=.6, bscale=14, sss=.3)
    ar = mat('aril%d' % idx, '7a0412', 'e01a2a', c3='b00a1c', rough=.08, sss=.35, sssr=(.3, .02, .03), coat=.6, nscale=4, trans=.25); dsp = lambda a: 1 + .035 * np.cos(a * 6 + 1); rot = Euler((math.radians(58), 0, math.radians(-24))) if open_ else Euler((math.radians(18), math.radians(24), 0)); A2 = 2 * PI
    th = (lambda u: .86 + .10 * np.sin(u * A2 * 3 + 1) + .08 * np.sin(u * A2 * 7)) if open_ else (lambda u: 0. * u)
    def skin(u, v): t = th(u) + (PI - th(u)) * v; a = u * A2; return R * np.sin(t) * np.cos(a) * dsp(a), R * np.sin(t) * np.sin(a) * dsp(a), R * np.cos(t)
    grid('pskin', skin, 100, 50, sk, loc=c, rot=rot, idx=idx, flip=True); s = -1 if open_ else 1; cr = Vector(c) + rot.to_matrix() @ Vector((0, 0, s * R * .98))
    grid('crown', lambda u, v: ((.09 + .05 * v) * np.cos(u * A2), (.09 + .05 * v) * np.sin(u * A2), s * (-.03 + v * (.10 + .09 * np.abs(np.cos(u * PI * 6)) ** .6))), 72, 10, sk, loc=cr, rot=rot, idx=idx)
    if not open_: return
    def lip(u, v): t = th(u) - .02 + .16 * v; a = u * A2; q = R * (1.0 - .10 * np.sin(v * PI * .5) - .06 * v); return q * np.sin(t) * np.cos(a) * dsp(a), q * np.sin(t) * np.sin(a) * dsp(a), q * np.cos(t) + .018 * np.sin(v * PI)
    grid('plip', lip, 100, 10, pi, loc=c, rot=rot, idx=idx); grid('pin', lambda u, v: (.8 * R * v * np.cos(u * A2), .8 * R * v * np.sin(u * A2), .50 * R + .06 * R * v * v), 60, 12, pi, loc=c, rot=rot, idx=idx)
    M = rot.to_matrix(); b = ball('aril', ar, 1, 16, 12, lambda x, y, z, a, th: .12 * np.cos(a * 5) * np.sin(th) + .1 * z, idx=idx, loc=(0, 0, -20)); g = .046; pts = []; k = 0
    while len(pts) < 135 and k < 9000:
        k += 1; a = r.uniform(0, A2); q = math.sqrt(r.uniform(0, 1)) * .70 * R
        if abs(((a / A2 * 5) % 1) - .5) * 2 * q * A2 / 5 < .016 and q > .05: continue
        p = np.array([q * math.cos(a), q * math.sin(a), .60 * R + .20 * R * (1 - (q / (.7 * R)) ** 2) + r.uniform(-.02, .02)])
        if all(np.linalg.norm(p - o) > g * 1.35 for o in pts): pts.append(p)
    for i, p in enumerate(pts): dup(b, Vector(c) + M @ Vector(p), r.uniform(0, 6, 3), g * r.uniform(.85, 1.1) * np.array([.85, .8, 1.1]), 165 + i % 25)
    for i in range(5): a = (i + .5) / 5 * A2; tube('memb', [Vector(c) + M @ Vector((q * R * math.cos(a), q * R * math.sin(a), .70 * R + .10 * R * (1 - q))) for q in (.08, .3, .5, .72)], [.012, .02, .02, .026], pi, 6, idx=idx)
    for i in range(16): dup(b, (c[0] - .15 + r.uniform(-.55, .5), c[1] - .48 + r.uniform(-.18, .2), TABLE + .055), r.uniform(0, 6, 3), g * r.uniform(.85, 1.05))
def snail(c, idx):
    sh = mat('shell', '6a3f1c', 'e0b878', c3='b07c42', rough=.3, coat=.4, nscale=9, stretch=(1, 1, 5)); bd = mat('sbody', '6a5a40', 'a08e68', rough=.35, nscale=12, bump=.8, bscale=40, sss=.3); x, y, z = c; n = 120; a = np.linspace(0, 2 * PI * 2.6, n); g = np.exp(-a * .17)
    tube('sh', np.stack([x + .03 + .115 * g * np.cos(a), y - .02 - .05 * (1 - g), z + .15 + .115 * g * np.sin(a)], 1), .078 * g, sh, 20, sub=0, idx=idx)
    tube('sb', [(x + .22, y, z - .03), (x + .08, y, z), (x - .10, y, z), (x - .20, y - .02, z + .03), (x - .25, y - .03, z + .08)], [.004, .04, .05, .042, .03], bd, 14, idx=idx)
    for s in (-1, 1): tube('eye', [(x - .25, y - .03, z + .09), (x - .28, y - .03 + s * .02, z + .15), (x - .30, y - .03 + s * .03, z + .19)], [.008, .006, .011], bd, 8, idx=idx)
def fly(c, idx):
    b = mat('fly', '08080c', '26303c', rough=.2, metal=.4, nscale=9); w = mat('wing', 'b8c4cc', trans=.8, rough=.15, ior=1.1); e = mat('fe', '5a0c08', '8a1c10', rough=.2); x, y, z = c
    for m, dx, s in ((b, 0, (.042, .03, .026)), (b, .055, (.05, .03, .026)), (e, -.045, (.018, .028, .02))): ball('f', m, 1, 18, 12, loc=(x + dx, y, z), scale=s, idx=idx)
    for s in (-1, 1):
        grid('fw', lambda u, v: (x + .12 * u, y + s * (.012 + .045 * np.sin(u * PI) ** .7 * v + .03 * u), z + .022 + 0 * u), 10, 5, w, idx=idx)
        for k in (-.02, .01, .035): tube('fl', [(x + k, y, z - .01), (x + k * 1.6, y + s * .05, z + .012), (x + k * 2.2, y + s * .075, z - .035)], .0035, b, 5, idx=idx)
def butterfly(c, idx):
    n = 256; v, u = np.mgrid[0:n, 0:n] / n; im = mix(srgb('d8731a'), srgb('f3b440'), fbm(u * 5, v * 5, 4, 3)); veins = np.abs(((np.arctan2(v - .1, u + .02) * 9) % 1) - .5); im = mix(im, srgb('1a0f0a'), ss(.44, .49, veins)); im = mix(im, srgb('150d0b'), ss(.72, .8, np.maximum(u, v * .95) + .04 * vnoise(u * 20, v * 20)))
    for (a, b, q) in ((.86, .3, .03), (.87, .45, .03), (.85, .6, .035), (.8, .74, .03), (.9, .15, .025), (.62, .86, .03), (.45, .88, .03)): im = mix(im, srgb('f2ead0'), ss(q, q * .7, np.hypot(u - a, v - b)))
    im = mix(im, srgb('3a6fb0'), ss(.07, .05, np.hypot(u - .55, v - .5))); w = mat('bw', 'ffffff', 'e0d8d0', img=image('bw', im), rough=.6, sheen=.3); b = mat('bb', '120c08', '3a2614', rough=.8, nscale=20, bump=.8); c = Vector(c)
    for s in (-1, 1):
        for L, Wd, a0 in ((.34, .26, .55), (.25, .24, -.55)):
            def fn(u, v): q = (v - .5) * 2; return s * L * u * .80, -.02 - .10 * u - .02 * np.sin(q * 3), Wd * .5 * q * np.sin(np.clip(u * .82 + .12, 0, 1) * PI) ** .6 + L * u * math.tan(a0) * .55 + .05 * u
            grid('bwing', fn, 20, 14, w, loc=c, rot=(-.25, 0, .25), idx=idx)
    tube('bbody', [c + Vector((0, -.03, .10)), c + Vector((0, -.03, .03)), c + Vector((0, -.02, -.14))], [.016, .022, .008], b, 10, idx=idx)
    for s in (-1, 1): tube('ant', [c + Vector((0, -.03, .10)), c + Vector((s * .04, -.05, .19)), c + Vector((s * .08, -.06, .24))], [.003, .003, .008], b, 5, idx=idx)
