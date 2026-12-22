"""Cuit l'éclairage Cycles dans des textures et exporte la géométrie pour intro.js.
Usage : python cuire.py <sombre|clair> <échantillons> <échelle> <dossier de sortie> [texture à refaire seule]"""
import sys, os, ctypes, glob, gzip, struct, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from scene import *
import numpy as np
from PIL import Image
th, ech, k, dst = sys.argv[1], int(sys.argv[2]), float(sys.argv[3]), sys.argv[4]
TAILLES = {"objets": (2048, 2048), "bureau": (2048, 1024), "piece": (1024, 1024)}

def denoise(col, alb):
    lib = ctypes.CDLL(next(q for d in sys.path for q in glob.glob(os.path.join(d, "bpy", "lib", "libOpenImageDenoise.so.2"))))
    P = ctypes.c_void_p; S = ctypes.c_size_t
    for f, res, args in (("oidnNewDevice", P, [ctypes.c_int]), ("oidnCommitDevice", None, [P]), ("oidnNewFilter", P, [P, ctypes.c_char_p]),
        ("oidnSetSharedFilterImage", None, [P, ctypes.c_char_p, P, ctypes.c_int, S, S, S, S, S]), ("oidnSetFilterBool", None, [P, ctypes.c_char_p, ctypes.c_bool]),
        ("oidnCommitFilter", None, [P]), ("oidnExecuteFilter", None, [P]), ("oidnGetDeviceError", ctypes.c_int, [P, ctypes.POINTER(ctypes.c_char_p)])):
        g = getattr(lib, f); g.restype = res; g.argtypes = args
    d = lib.oidnNewDevice(0); lib.oidnCommitDevice(d); f = lib.oidnNewFilter(d, b"RT"); h, w = col.shape[:2]; out = np.zeros_like(col)
    for n, a in ((b"color", col), (b"albedo", alb), (b"output", out)): lib.oidnSetSharedFilterImage(f, n, a.ctypes.data, 3, w, h, 0, 0, 0)
    lib.oidnSetFilterBool(f, b"hdr", True); lib.oidnCommitFilter(f); lib.oidnExecuteFilter(f)
    m = ctypes.c_char_p(); e = lib.oidnGetDeviceError(d, ctypes.byref(m)); assert not e, m.value
    return out

def alleger(objs):
    """Retire les faces que la caméra de l'intro ne voit jamais (dessous, dos de l'écran, faces cachées)."""
    bpy.context.view_layer.update(); dg = bpy.context.evaluated_depsgraph_get(); sc = bpy.context.scene
    cams = [Vector((-d*math.sin(a)*math.cos(e), -d*math.cos(a)*math.cos(e), .98 + d*math.sin(e))) for d in (1.0, 1.7, 2.6, 4.5) for a in (0, .3, .6, .9) for e in (.02, .2, .5)]
    avant = apres = 0; garder = {}
    for o in objs:
        me = o.data; avant += len(me.polygons); g = []
        for p in me.polygons:
            if o.name.startswith("feuille"): g.append(True); continue
            c = p.center; vs = [me.vertices[i].co for i in p.vertices]; pts = [c] + [c.lerp(v, .8) for v in vs]
            if p.area > .02: pts += [vs[0].lerp(vs[1], i/9).lerp(vs[3 % len(vs)].lerp(vs[2], i/9), j/9) for i in range(1, 9) for j in range(1, 9)]
            vu = False
            for cam in cams:
                if (cam - c).dot(p.normal) <= 0: continue
                for q in pts:
                    dv = q + p.normal*5e-5 - cam; L_ = dv.length
                    ok, *_ = sc.ray_cast(dg, cam, dv.normalized(), distance=max(L_ - 1e-4, 1e-4))
                    if not ok: vu = True; break
                if vu: break
            g.append(vu)
        garder[o] = g
    reste = []
    for o, g in garder.items():
        if not any(g): bpy.data.objects.remove(o); continue
        bm = bmesh.new(); bm.from_mesh(o.data); bm.faces.ensure_lookup_table()
        bmesh.ops.delete(bm, geom=[f for f, k_ in zip(bm.faces[:], g) if not k_], context="FACES"); bm.to_mesh(o.data); bm.free(); reste.append(o); apres += len(o.data.polygons)
    print("faces", avant, "->", apres, flush=True); return reste

def uv_bureau(o):
    """Le plateau est déplié à plat : dessus au centre, chants rabattus autour."""
    me = o.data; u = me.uv_layers.new(name="cuit"); me.uv_layers.active = u; u.active_render = True
    for p in me.polygons:
        for l in p.loop_indices:
            c = me.vertices[me.loops[l].vertex_index].co; h = Z0 - c.z; x, y = c.x, c.y + .06
            if abs(x) > .8995: x += math.copysign(h, x)
            if abs(y) > .4095: y += math.copysign(h, y)
            u.data[l].uv = (.5 + x/1.90, .5 + y/.95)
    o.name = "bureau"; return o

def uv_atlas(objs, nom):
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs:
        me = o.data; u = me.uv_layers.new(name="cuit"); me.uv_layers.active = u; u.active_render = True
        bpy.context.view_layer.objects.active = o; o.select_set(True)
        bpy.ops.object.mode_set(mode="EDIT"); bpy.ops.mesh.select_all(action="SELECT")
        bpy.ops.uv.smart_project(angle_limit=math.radians(55), island_margin=.002, scale_to_bounds=False)
        bpy.ops.object.mode_set(mode="OBJECT"); o.select_set(False)
        c = np.empty(len(me.loops)*2, "f4"); me.uv_layers["cuit"].data.foreach_get("uv", c); c = c.reshape(-1, 2)
        a3 = sum(p.area for p in me.polygons); a2 = 0
        for p in me.polygons:
            q = c[p.loop_start:p.loop_start+p.loop_total]; x, y = q[:, 0], q[:, 1]; a2 += abs(np.dot(x, np.roll(y, 1)) - np.dot(y, np.roll(x, 1))) / 2
        c *= math.sqrt(a3 / max(a2, 1e-12)) * o["dens"]; me.uv_layers["cuit"].data.foreach_set("uv", c.ravel())
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]; bpy.ops.object.join(); o = objs[0]; o.name = nom
    W, H = TAILLES[nom]
    bpy.ops.object.mode_set(mode="EDIT"); bpy.ops.mesh.select_all(action="SELECT"); bpy.ops.uv.select_all(action="SELECT")
    bpy.ops.uv.pack_islands(rotate=True, scale=True, margin_method="FRACTION", margin=.0022, shape_method="CONCAVE")
    bpy.ops.object.mode_set(mode="OBJECT"); return o

t0 = time.time(); construire(); theme(th); moteur(ech); sc = bpy.context.scene; sc.cycles.use_adaptive_sampling = False
noms = GROUPES["objets"] + GROUPES["bureau"]; vus_ = alleger(noms); plat = next(o for o in vus_ if o.name == "plateau")
fini = {"bureau": uv_bureau(plat), "objets": uv_atlas([o for o in vus_ if o is not plat], "objets")}
# pièce : le sol occupe la moitié basse de la texture, le mur la moitié haute
for o, v0, (x0, dx, ax, a0, da) in ((GROUPES["piece"][0], 0, (-5, 10, 1, -4.2, 5)), (GROUPES["piece"][1], .5, (-5, 10, 2, 0, 3.2))):
    u = o.data.uv_layers.new(name="cuit")
    for l in o.data.loops:
        c = o.data.vertices[l.vertex_index].co; u.data[l.index].uv = ((c.x - x0)/dx, v0 + .002 + .496*(c[ax] - a0)/da)
bpy.ops.object.select_all(action="DESELECT")
for o in GROUPES["piece"]: o.select_set(True)
bpy.context.view_layer.objects.active = GROUPES["piece"][0]; bpy.ops.object.join(); fini["piece"] = GROUPES["piece"][0]
vise(sc.camera, (-.75, -1.75, 1.45), (0, 0, .9)); print("uv", time.time() - t0, flush=True)
os.makedirs(dst, exist_ok=True)

def cuire(o, nom, typ, n):
    w, h = (int(x*k) for x in TAILLES[nom]); im = bpy.data.images.new(nom+typ, w, h, float_buffer=True, alpha=False)
    for m in {s.material for s in o.material_slots}:
        nt = m.node_tree; nd = nt.nodes.get("cible") or nt.nodes.new("ShaderNodeTexImage"); nd.name = "cible"; nd.image = im
        for q in nt.nodes: q.select = False
        nd.select = True; nt.nodes.active = nd
    bpy.ops.object.select_all(action="DESELECT"); o.select_set(True); bpy.context.view_layer.objects.active = o; sc.cycles.samples = n
    b = sc.render.bake; b.margin = int(8*k) + 2; b.margin_type = "EXTEND"; b.view_from = "ACTIVE_CAMERA"
    if typ == "COMBINED": bpy.ops.object.bake(type=typ, uv_layer="cuit")
    else: bpy.ops.object.bake(type=typ, pass_filter={"COLOR"}, uv_layer="cuit")
    a = np.empty(w*h*4, "f4"); im.pixels.foreach_get(a); return np.ascontiguousarray(a.reshape(h, w, 4)[:, :, :3])

def developper(x):   # exposition + courbe filmique douce + sRGB
    x = x * (1.75 if th == "sombre" else .80)
    m = x.max(-1, keepdims=True); s = .65; f = np.where(m < s, m, s + (1 - s)*(1 - np.exp(-(m - s)/(1 - s))))
    x = x * f / np.maximum(m, 1e-6); x += (1 - x) * .22 * np.clip((m - 1.5)/6, 0, 1)   # garde la teinte des LED
    return np.where(x <= .0031308, x*12.92, 1.055*np.power(np.maximum(x, 1e-6), 1/2.4) - .055)

seule = sys.argv[5] if len(sys.argv) > 5 else None
for nom, o in fini.items():
    if seule and nom != seule: continue
    t = time.time(); n = ech * (3 if nom == "piece" else 1)
    c = denoise(cuire(o, nom, "COMBINED", n), cuire(o, nom, "DIFFUSE", 4)); a = developper(np.clip(c, 0, None)).clip(0, 1)*255
    if nom == "piece": a += np.random.default_rng(1).random(a.shape) - .5   # tramage : pas de bandes sur le mur
    a = (a + .5).clip(0, 255).astype("u1")[::-1]
    Image.fromarray(a).save(f"{dst}/{nom}-{th}.webp", quality=96 if nom == "piece" else 86, method=4); print(nom, time.time() - t, flush=True)

if seule: sys.exit()

# géométrie : positions int16 (÷ 6000 m), uv uint16, un seul tampon pour les trois textures
P, I, plages = [], [], []
for nom in ("piece", "bureau", "objets"):
    me = fini[nom].data; me.calc_loop_triangles(); uvs = me.uv_layers["cuit"].data; vus = {}; deb = len(I)
    for tr in me.loop_triangles:
        for l in tr.loops:
            co = me.vertices[me.loops[l].vertex_index].co; q = uvs[l].uv
            cle = tuple(round(x*6000) for x in co) + (round(min(max(q[0], 0), 1)*65535), round((1 - min(max(q[1], 0), 1))*65535))
            if cle not in vus: vus[cle] = len(P); P.append(cle)
            I.append(vus[cle])
    plages += [deb, len(I) - deb]
assert len(P) < 65536
pos = np.array(P); v = np.zeros(len(P), dtype=[("p", "<i2", 4), ("t", "<u2", 2)]); v["p"][:, :3] = pos[:, :3]; v["t"] = pos[:, 3:]
brut = struct.pack("<8I", len(P), len(I), *plages) + v.tobytes() + np.array(I, "<u2").tobytes()
open(f"{dst}/scene.bin", "wb").write(gzip.compress(brut, 9, mtime=0)); print("sommets", len(P), "tris", len(I)//3, flush=True)
