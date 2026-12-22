# Fixed-eye bake shared by both sets (run by build_still.py).
import OpenImageIO as oiio
cam = bpy.data.cameras.new('eye'); co = bpy.data.objects.new('eye', cam); S.collection.objects.link(co); co.location = (0, -9, 0); co.rotation_euler = (PI / 2, 0, 0); S.camera = co
cam.sensor_fit = 'HORIZONTAL'; cam.angle = 2 * math.atan(W / 2 / 9); cam.clip_end = 60
S.render.engine = 'CYCLES'; C = S.cycles; C.samples = SPP; C.use_denoising = True; C.max_bounces = 8; C.transmission_bounces = 8; C.sample_clamp_indirect = 6; C.use_adaptive_sampling = True; C.adaptive_threshold = .02; C.denoiser = 'OPENIMAGEDENOISE'
try:
    p = bpy.context.preferences.addons['cycles'].preferences; p.compute_device_type = 'OPTIX'; p.get_devices()
    for d in p.devices: d.use = d.type == 'OPTIX'
    C.device = 'CPU' if '--cpu' in A else 'GPU'
except Exception as e: print('[gpu]', e)
S.view_settings.view_transform = 'Raw'; vl = S.view_layers[0]; vl.use_pass_normal = True; vl.use_pass_z = True; vl.use_pass_object_index = True
vl.lightgroups.add(name='key'); bpy.data.objects['key'].lightgroup = 'key'
def exr(path, w, h):
    S.render.resolution_x, S.render.resolution_y, S.render.resolution_percentage = int(w), int(h), 100; S.render.filepath = path; im = S.render.image_settings
    if hasattr(im, 'media_type'): im.media_type = 'MULTI_LAYER_IMAGE'
    im.file_format = 'OPEN_EXR_MULTILAYER'; im.color_depth = '32'; bpy.ops.render.render(write_still=True)
    i = oiio.ImageInput.open(path); d = []; n = []; k = 0
    while i.seek_subimage(k, 0): s = i.spec(); d.append(np.asarray(i.read_image(k, 0, 0, s.nchannels, 'float')).reshape(s.height, s.width, -1)); n += [(s.getattribute('name') or '') + '|' + c for c in s.channelnames]; k += 1
    d = np.concatenate(d, -1); i.close(); print('[passes]', n); return lambda *k: np.stack([d[..., next(i for i, x in enumerate(n) if x.endswith(q))] for q in k], -1)
def save(name, rgb, q=93):
    a = np.ascontiguousarray((np.clip(rgb, 0, 1) * 255 + .5).astype(np.uint8)); o = oiio.ImageOutput.create(name); s = oiio.ImageSpec(a.shape[1], a.shape[0], 3, 'uint8'); s.attribute('Compression', 'jpeg:%d' % q); s.attribute('CompressionQuality', q); s.attribute('jpeg:subsampling', '4:4:4'); o.open(name, s); o.write_image(a); o.close()
def enc(c): c = np.clip(c, 0, None); c = c / (1 + c / 6) * (7 / 6); return np.clip(c / 1.4, 0, 1) ** (1 / 2.2)      # soft shoulder, the inverse is in src/paint/oil.js
def box3(a):
    for _ in range(3): p = np.pad(a, ((1, 1), (1, 1), (0, 0)), 'edge'); a = (p[:-2, 1:-1] + p[2:, 1:-1] + p[1:-1, :-2] + p[1:-1, 2:] + p[1:-1, 1:-1] * 2) / 6
    return a
def keyshare(get, col): kc = box3(get('Combined_key.R', 'Combined_key.G', 'Combined_key.B')).sum(-1); return np.repeat(np.clip(kc / (box3(col).sum(-1) + 1e-4), 0, 1)[..., None], 3, -1)      # how much of every pixel is the key light
tmp = os.path.join(bpy.app.tempdir, 'bake.exr'); RGB = ('Combined.R', 'Combined.G', 'Combined.B'); get = exr(tmp, PX * K, PY * K); col = get(*RGB); print('[lum] mean %.3f p99 %.3f' % (col.mean(), np.percentile(col, 99)))
save(os.path.join(OUT, NAME + '_color.jpg'), enc(col)); save(os.path.join(OUT, NAME + '_key.jpg'), box3(keyshare(get, col))[::2, ::2], 88); nn = get('Normal.X', 'Normal.Y', 'Normal.Z'); save(os.path.join(OUT, NAME + '_normal.jpg'), np.stack([nn[..., 0], nn[..., 2], -nn[..., 1]], -1) * .5 + .5, 90)
z = get('Depth.Z')[..., 0]; q = np.round(np.clip((z - 8) / 12, 0, 1) * 1535).astype(int); idx = np.round(get('Index.X')[..., 0]).astype(int); print('[depth]', z.min(), np.percentile(z, 99), 'ids', len(np.unique(idx)))
save(os.path.join(OUT, NAME + '_data.png'), np.stack([q // 256 * 32, q % 256, idx], -1) / 255.)
if '--noenv' not in A:   # what the sitter "sees": light for the live actors
    cam.type = 'PANO'
    try: cam.panorama_type = 'EQUIRECTANGULAR'
    except Exception: cam.cycles.panorama_type = 'EQUIRECTANGULAR'
    co.location = (0, 1.2, -.9) if NAME == 'home' else (-1.6, 1.4, -.9); C.samples = 64; save(os.path.join(OUT, NAME + '_env.jpg'), enc(exr(tmp, 512, 256)(*RGB)))
print('[bake] done', NAME)
