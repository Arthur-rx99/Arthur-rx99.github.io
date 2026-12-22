"""Scène Blender de l'intro du portfolio : bureau, écran et objets (utilisée par cuire.py)."""
import bpy, bmesh, math, random, os
from mathutils import Vector, Matrix, geometry
from shapely.geometry import Polygon, Point
from shapely.ops import unary_union
ICI = os.path.dirname(os.path.abspath(__file__))
POLICE = os.path.join(ICI, "JetBrainsMono-Bold.ttf")
Z0 = 0.74                       # dessus du bureau
PL, PH = 0.80, 0.50             # dalle 16:10
PZ = Z0 + 0.155 + PH / 2        # centre de la dalle
PY = 0.06                       # plan de la dalle

def lin(h):
    h = h.lstrip("#"); c = [int(h[i:i+2], 16) / 255 for i in (0, 2, 4)]
    return tuple(x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4 for x in c) + (1,)

M = {}
def mat(nom, couleur, rough=.5, metal=0, emis=0, coat=0):
    m = bpy.data.materials.new(nom); m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = lin(couleur)
    b.inputs["Roughness"].default_value = rough
    b.inputs["Metallic"].default_value = metal
    b.inputs["Coat Weight"].default_value = coat
    if emis:
        b.inputs["Emission Color"].default_value = lin(couleur)
        b.inputs["Emission Strength"].default_value = emis
    M[nom] = m; return m

def regle(nom, couleur=None, rough=None, emis=None):
    b = M[nom].node_tree.nodes["Principled BSDF"]
    if couleur:
        b.inputs["Base Color"].default_value = lin(couleur); b.inputs["Emission Color"].default_value = lin(couleur)
    if rough is not None: b.inputs["Roughness"].default_value = rough
    if emis is not None: b.inputs["Emission Strength"].default_value = emis

GROUPES = {"bureau": [], "objets": [], "piece": [], "aide": []}
def objet(nom, me, m, groupe="objets", lisse=True, dens=1.0):
    o = bpy.data.objects.new(nom, me); bpy.context.scene.collection.objects.link(o)
    if m: me.materials.clear(); me.materials.append(M[m])
    if lisse:
        for p in me.polygons: p.use_smooth = True
    o["dens"] = dens; GROUPES[groupe].append(o); return o

def de_bm(bm, nom):
    me = bpy.data.meshes.new(nom); bm.normal_update(); bm.to_mesh(me); bm.free(); return me

def boite(nom, dims, pos, m, bev=0, seg=2, groupe="objets", rot=None, sans=(), dens=1.0, haut=1.0):
    """Boîte biseautée ; `sans` retire des faces cachées ('-z', '+y'…), `haut` rétrécit le dessus."""
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1)
    for v in bm.verts:
        k = haut if v.co.z > 0 else 1
        v.co = Vector((v.co.x * dims[0] * k, v.co.y * dims[1] * k, v.co.z * dims[2]))
    if bev: bmesh.ops.bevel(bm, geom=bm.edges[:], offset=bev, segments=seg, profile=.5, affect="EDGES")
    bm.normal_update()
    axe = {"x": 0, "y": 1, "z": 2}
    for s in sans:
        a, sg = axe[s[1]], 1 if s[0] == "+" else -1
        bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.normal[a] * sg > .95], context="FACES")
    T = Matrix.Translation(pos) @ (rot or Matrix())
    bm.transform(T); return objet(nom, de_bm(bm, nom), m, groupe, dens=dens)

def tour(nom, profil, pos, m, n=48, groupe="objets", dens=1.0):
    """Objet de révolution (tournage) à partir d'un profil (r, z)."""
    bm = bmesh.new(); anneaux = []
    for r, z in profil:
        if r < 1e-6: anneaux.append([bm.verts.new((0, 0, z))]); continue
        anneaux.append([bm.verts.new((r * math.cos(2*math.pi*i/n), r * math.sin(2*math.pi*i/n), z)) for i in range(n)])
    for a, b in zip(anneaux, anneaux[1:]):
        for i in range(n):
            j = (i + 1) % n
            if len(a) == 1: bm.faces.new((a[0], b[j], b[i])) if len(b) > 1 else None
            elif len(b) == 1: bm.faces.new((a[i], a[j], b[0]))
            else: bm.faces.new((a[i], a[j], b[j], b[i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    bm.transform(Matrix.Translation(pos)); return objet(nom, de_bm(bm, nom), m, groupe, dens=dens)

def tube(nom, pts, r, m, n=8, r2=None, dens=1.0):
    """Tube lissé qui suit une suite de points."""
    P = [Vector(p) for p in pts]; bm = bmesh.new(); an = []; ref = Vector((.3, .9, .2)).normalized()
    for i, p in enumerate(P):
        t = (P[min(i+1, len(P)-1)] - P[max(i-1, 0)]).normalized()
        u = t.cross(ref).normalized(); v = t.cross(u)
        k = i / (len(P)-1); rr = r + ((r2 if r2 is not None else r) - r) * k
        an.append([bm.verts.new(p + rr * (math.cos(2*math.pi*j/n) * u + math.sin(2*math.pi*j/n) * v)) for j in range(n)])
    for a, b in zip(an, an[1:]):
        for j in range(n): bm.faces.new((a[j], a[(j+1) % n], b[(j+1) % n], b[j]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    return objet(nom, de_bm(bm, nom), m, dens=dens)

def bezier(a, b, c, d, n):
    a, b, c, d = map(Vector, (a, b, c, d))
    return [(1-t)**3*a + 3*(1-t)**2*t*b + 3*(1-t)*t*t*c + t**3*d for t in (i/(n-1) for i in range(n))]

def texte(nom, s, h, m, deforme, dens=3):
    cu = bpy.data.curves.new(nom, "FONT"); cu.body = s; cu.font = bpy.data.fonts.load(POLICE, check_existing=True)
    cu.size = h; cu.align_x = "CENTER"; cu.align_y = "CENTER"; cu.resolution_u = 3
    o = bpy.data.objects.new(nom, cu); bpy.context.scene.collection.objects.link(o); bpy.context.view_layer.update()
    me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    bpy.data.objects.remove(o)
    for v in me.vertices: v.co = deforme(v.co)
    return objet(nom, me, m, lisse=False, dens=dens)

def feuille(nom, base, direction, taille, m, tombe=.35, roulis=0, seed=0):
    """Feuille de monstera : contour en cœur découpé entre les nervures, trous, puis galbe."""
    rnd = random.Random(seed)
    def contour(s, t):   # t 0 (pétiole) -> 1 (pointe)
        return s * .52 * (math.sin(math.pi * min(1, t ** .72)) ** .62) * (1 - .12 * t)
    pts = [(contour(1, i/40), i/40 - (.10 * math.sin(math.pi * min(1, i/40/.22)) if i/40 < .22 else 0)) for i in range(41)]
    pts += [(-x, y) for x, y in reversed(pts[1:-1])]
    poly = Polygon(pts).buffer(0)
    coupes = []
    for cote in (1, -1):
        for y0 in (.24, .38, .52, .66, .79):
            y0 += rnd.uniform(-.015, .015); w = rnd.uniform(.020, .030)
            fond = rnd.uniform(.15, .20) * (1 - .45 * abs(y0 - .4))
            coupes.append(Polygon([(cote*fond, y0+.045), (cote*.36, y0+.105-w), (cote*.7, y0+.17-w*1.6), (cote*.7, y0+.17+w*1.6), (cote*.36, y0+.105+w)]).buffer(.006))
        for y0 in (.33, .47, .60):
            coupes.append(Point(0, 0).buffer(.02, 2).__class__([(cote*(.085+.03*math.cos(a)), y0+.02+.012*math.cos(a)+.010*math.sin(a)) for a in (k*math.pi/3 for k in range(6))]))
    poly = poly.difference(unary_union(coupes)).buffer(-.004).buffer(.004)
    if poly.geom_type != "Polygon": poly = max(poly.geoms, key=lambda g: g.area)
    poly = poly.simplify(.0045)
    V, E = [], []
    for an in [poly.exterior, *poly.interiors]:
        c = list(an.coords)[:-1]; d = len(V); V += [Vector(p) for p in c]; E += [(d+i, d+(i+1) % len(c)) for i in range(len(c))]
    pas = .085; interieur = poly.buffer(-.022)
    for i in range(-7, 8):
        for j in range(-2, 13):
            q = Point(i * pas, j * pas)
            if interieur.contains(q): V.append(Vector((q.x, q.y)))
    vo, _, fo, *_ = geometry.delaunay_2d_cdt(V, E, [], 1, 1e-6)
    bm = bmesh.new(); vs = []
    large = poly.buffer(1e-4)
    for v in vo:
        x, y = v.x, v.y
        # galbe : gouttière centrale, bords et pointe qui retombent, ondulation entre nervures
        z = .30*abs(x) - 1.05*x*x - tombe*(y**2) + .012*math.sin(y*44 - abs(x)*16)*min(1, abs(x)*5)
        vs.append(bm.verts.new((x, y, z)))
    for f in fo:
        c = sum((vo[i] for i in f), Vector((0, 0))) / 3
        if poly.contains(Point(c.x, c.y)): bm.faces.new([vs[i] for i in f])
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context="VERTS")
    d = Vector(direction).normalized(); lat = d.cross(Vector((0, 0, 1))).normalized(); nor = lat.cross(d)
    R = Matrix((lat, d, nor)).transposed().to_4x4()
    bm.transform(Matrix.Translation(base) @ R @ Matrix.Rotation(roulis, 4, "Y") @ Matrix.Scale(taille, 4))
    bm.normal_update()
    if sum((f.normal.z for f in bm.faces)) < 0: bmesh.ops.reverse_faces(bm, faces=bm.faces[:])
    uv = bm.loops.layers.uv.new("f")
    me = de_bm(bm, nom)
    o = objet(nom, me, m, dens=1.0)
    # coordonnées propres à la feuille, pour dessiner les nervures dans la matière
    a = me.attributes.new("feuille", "FLOAT_VECTOR", "POINT")
    inv = (Matrix.Translation(base) @ R @ Matrix.Rotation(roulis, 4, "Y") @ Matrix.Scale(taille, 4)).inverted()
    for i, v in enumerate(me.vertices): a.data[i].vector = inv @ v.co
    return o

def matieres():
    mat("noyer", "#4a3020", .42); mat("metal", "#2a312e", .35, .8); mat("coque", "#171c1a", .38, .3)
    mat("menton", "#1c2320", .3, .4); mat("noir", "#050706", .3); mat("verre", "#020403", .1)
    mat("tapis", "#0f1613", .85); mat("vert", "#34d399", .4, emis=3.0); mat("led", "#34d399", .4, emis=14)
    mat("touche", "#39443f", .55); mat("touche_verte", "#2bb581", .5, emis=.25); mat("legende", "#a9b8b0", .6, emis=.25)
    mat("ceramique", "#e9ece8", .18, coat=.6); mat("logo", "#08704a", .4); mat("cafe", "#3a1f0e", .12)
    mat("creme", "#b98a5c", .3); mat("pot", "#dfe3df", .55); mat("terre", "#21160e", .95)
    mat("tige", "#3f8f5c", .5); mat("feuille", "#1f7a48", .32, coat=.25); mat("alu", "#8d9792", .25, .95)
    mat("gris_texte", "#7d8c85", .5); mat("tel", "#ffffff", .15); mat("mur", "#26302b", .9); mat("sol", "#1a211d", .5)
    # veinage du bois
    nt = M["noyer"].node_tree; N, L = nt.nodes, nt.links; b = N["Principled BSDF"]
    tc = N.new("ShaderNodeTexCoord"); mp = N.new("ShaderNodeMapping"); mp.inputs["Scale"].default_value = (1.3, 14, 14)
    n1 = N.new("ShaderNodeTexNoise"); n1.inputs["Scale"].default_value = 3.2; n1.inputs["Detail"].default_value = 9; n1.inputs["Distortion"].default_value = .8
    r = N.new("ShaderNodeValToRGB"); r.name = "bois"
    L.new(tc.outputs["Object"], mp.inputs[0]); L.new(mp.outputs[0], n1.inputs["Vector"]); L.new(n1.outputs[0], r.inputs[0]); L.new(r.outputs[0], b.inputs["Base Color"])
    bp = N.new("ShaderNodeBump"); bp.inputs["Strength"].default_value = .12; bp.inputs["Distance"].default_value = .002
    L.new(n1.outputs[0], bp.inputs["Height"]); L.new(bp.outputs[0], b.inputs["Normal"])
    # nervures des feuilles
    nt = M["feuille"].node_tree; N, L = nt.nodes, nt.links; b = N["Principled BSDF"]
    at = N.new("ShaderNodeAttribute"); at.attribute_name = "feuille"; sp = N.new("ShaderNodeSeparateXYZ"); L.new(at.outputs["Vector"], sp.inputs[0])
    def mth(op, a, bb=None):
        q = N.new("ShaderNodeMath"); q.operation = op
        for i, v in enumerate((a, bb)):
            if v is None: continue
            if isinstance(v, (int, float)): q.inputs[i].default_value = v
            else: L.new(v, q.inputs[i])
        return q.outputs[0]
    ax = mth("ABSOLUTE", sp.outputs[0]); y = sp.outputs[1]
    centrale = mth("LESS_THAN", ax, .011)
    phase = mth("FRACT", mth("DIVIDE", mth("SUBTRACT", y, mth("MULTIPLY", ax, .36)), .14))
    lat = mth("MULTIPLY", mth("LESS_THAN", mth("ABSOLUTE", mth("SUBTRACT", phase, .5)), .035), .55)
    nerv = mth("MAXIMUM", centrale, lat)
    nz = N.new("ShaderNodeTexNoise"); nz.inputs["Scale"].default_value = 4; L.new(at.outputs["Vector"], nz.inputs["Vector"])
    r1 = N.new("ShaderNodeValToRGB"); r1.color_ramp.elements[0].position = .3; r1.color_ramp.elements[1].position = .75
    r1.color_ramp.elements[0].color = lin("#125232"); r1.color_ramp.elements[1].color = lin("#2f9a5c"); L.new(nz.outputs[0], r1.inputs[0])
    mx = N.new("ShaderNodeMix"); mx.data_type = "RGBA"; L.new(nerv, mx.inputs[0]); L.new(r1.outputs[0], mx.inputs[6]); mx.inputs[7].default_value = lin("#8fd6a6")
    L.new(mx.outputs[2], b.inputs["Base Color"]); b.inputs["Transmission Weight"].default_value = 0
    # écran du téléphone
    nt = M["tel"].node_tree; im = nt.nodes.new("ShaderNodeTexImage"); im.image = bpy.data.images.load(os.path.join(ICI, "tel.png")); im.name = "ecran"
    u = nt.nodes.new("ShaderNodeUVMap"); u.uv_map = "ecran"; nt.links.new(u.outputs[0], im.inputs[0])
    b = nt.nodes["Principled BSDF"]; b.inputs["Base Color"].default_value = (0, 0, 0, 1); nt.links.new(im.outputs[0], b.inputs["Emission Color"]); b.inputs["Emission Strength"].default_value = 1.2

def construire():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    matieres(); R = random.Random(4)
    # --- pièce ---
    bm = bmesh.new(); bmesh.ops.create_grid(bm, x_segments=1, y_segments=1, size=1); bm.transform(Matrix.Translation((0, -1.7, 0)) @ Matrix.Diagonal((5, 2.5, 1, 1)))
    objet("sol", de_bm(bm, "sol"), "sol", "piece", False)
    bm = bmesh.new(); bmesh.ops.create_grid(bm, x_segments=1, y_segments=1, size=1)
    bm.transform(Matrix.Translation((0, .8, 1.6)) @ Matrix.Rotation(math.pi/2, 4, "X") @ Matrix.Diagonal((5, 1.6, 1, 1)))
    objet("mur", de_bm(bm, "mur"), "mur", "piece", False)
    # --- bureau ---
    boite("plateau", (1.80, .82, .038), (0, -.06, Z0 - .019), "noyer", .006, 3, "bureau", dens=1)
    for c in (-1, 1):
        boite("pied", (.05, .05, Z0 - .04), (c*.78, -.36, (Z0-.04)/2), "metal", .004, 1, dens=.45)
        boite("pied", (.05, .05, Z0 - .04), (c*.78, .24, (Z0-.04)/2), "metal", .004, 1, dens=.45)
        boite("patin", (.058, .72, .03), (c*.78, -.06, .015), "metal", .004, 1, dens=.45)
        boite("longeron", (.045, .60, .03), (c*.78, -.06, Z0-.055), "metal", .003, 1, dens=.4)
    boite("traverse", (1.52, .03, .06), (0, .24, Z0 - .10), "metal", .004, 1, dens=.4)
    boite("led_avant", (1.62, .008, .006), (0, -.44, Z0 - .042), "led", 0, dens=.3)
    boite("led_arriere", (1.62, .008, .006), (0, .345, Z0 - .03), "led", 0, dens=.2)
    # --- moniteur ---
    b, me = .010, .034; H = PH + b + me; cz = PZ + (b - me) / 2
    bm = bmesh.new()   # cadre avant à coins arrondis avec le trou de la dalle
    def arr(w, h, r, z, n=6):
        out = []
        for cx, cy, a0 in ((w/2-r, h/2-r, 0), (-w/2+r, h/2-r, 90), (-w/2+r, -h/2+r, 180), (w/2-r, -h/2+r, 270)):
            for i in range(n+1):
                a = math.radians(a0 + 90*i/n); out.append((cx + r*math.cos(a), cy + r*math.sin(a) + z))
        return out
    L_ = PL + 2*b
    def anneau(w, h, r, z, y, n=6): return [bm.verts.new((x, y, zz)) for x, zz in arr(w, h, r, z, n)]
    av = PY - .006
    s = [anneau(PL, PH, .0012, PZ, PY + .001), anneau(PL, PH, .0012, PZ, av + .0012), anneau(PL+.002, PH+.002, .002, PZ, av),
         anneau(L_ - .004, H - .004, .010, cz, av), anneau(L_, H, .012, cz, av + .002), anneau(L_, H, .012, cz, PY + .020), anneau(L_*.8, H*.7, .03, cz, PY + .05)]
    for a, c in zip(s, s[1:]):
        for i in range(len(a)):
            j = (i+1) % len(a); bm.faces.new((a[i], a[j], c[j], c[i]))
    bm.faces.new(s[-1]); bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    o = objet("cadre", de_bm(bm, "cadre"), "coque", dens=1.7)
    for p in o.data.polygons:
        if p.normal.y < -.99 or p.normal.y > .99: p.use_smooth = False
    boite("filet", (PL, .0008, .0012), (0, av - .0002, PZ - PH/2 - .0035), "noir", 0, sans=("+y",), dens=1)
    texte("logo_ecran", "<AR/>", .0125, "gris_texte", lambda c: Vector((c.x*1.25 - .008, av - .0004, c.y + PZ - PH/2 - .0185)))
    tour("voyant", [(0, 0), (.0024, 0), (.0028, -.001)], (0, 0, 0), "led", 14, dens=3).data.transform(Matrix.Translation((.042, av - .0008, PZ - PH/2 - .0185)) @ Matrix.Rotation(math.pi/2, 4, "X"))
    tour("webcam", [(0, 0), (.0012, 0), (.0026, .0003), (.003, 0)], (0, 0, 0), "noir", 14, dens=3).data.transform(Matrix.Translation((0, av - .0004, PZ + PH/2 + .005)) @ Matrix.Rotation(math.pi/2, 4, "X"))
    # pied en trapèze + socle
    bm = bmesh.new()
    prof = [(.055, .085, Z0+.155), (.062, .095, Z0+.10), (.074, .105, Z0+.045), (.092, .12, Z0+.012)]
    an = []
    for w, y, z in prof:
        an.append([bm.verts.new((x, yy, z)) for x, yy in ((-w, y-.012), (-w+.006, y-.017), (w-.006, y-.017), (w, y-.012), (w, y+.016), (-w, y+.016))])
    for a, c in zip(an, an[1:]):
        for i in range(6): bm.faces.new((a[i], a[(i+1) % 6], c[(i+1) % 6], c[i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); objet("pied_ecran", de_bm(bm, "pied_ecran"), "metal", lisse=False, dens=1.2)
    bm = bmesh.new(); an = []
    for k, z in ((1, 0), (1, .009), (.985, .012)):
        an.append([bm.verts.new((x*k, yy*k + .10, Z0 + z)) for x, yy in arr(.34, .20, .05, 0, 8)])
    for a, c in zip(an, an[1:]):
        for i in range(len(a)): bm.faces.new((a[i], a[(i+1) % len(a)], c[(i+1) % len(a)], c[i]))
    bm.faces.new(an[-1]); bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    o = objet("socle", de_bm(bm, "socle"), "metal", lisse=False, dens=1.2)
    # --- tapis, clavier, souris ---
    boite("tapis_lisere", (.862, .302, .002), (.05, -.255, Z0 + .001), "vert", 0, sans=("-z",), dens=.7)
    boite("tapis", (.856, .296, .003), (.05, -.255, Z0 + .0017), "tapis", .0008, 1, sans=("-z",), dens=.8)
    zk = Z0 + .0032; kx, ky = -.035, -.245; inc = Matrix.Rotation(math.radians(4), 4, "X")
    TK = Matrix.Translation((kx, ky, zk + .013)) @ inc
    o = boite("clavier", (.462, .158, .018), (0, 0, 0), "coque", .005, 2, sans=("-z",), dens=1.4); o.data.transform(TK)
    u = .0296
    rangs = [[1]*13 + [2], [1.5] + [1]*12 + [1.5], [1.75] + [1]*11 + [2.25], [2.25] + [1]*10 + [2.75], [1.25, 1.25, 1.25, 6.25, 1.25, 1.25, 1.25, 1.25]]
    for r, rang in enumerate(rangs):
        x = -7.5 * u
        for i, w in enumerate(rang):
            vert = (r == 0 and i == 0) or (r == 2 and i == len(rang)-1)
            k = boite("touche", (w*u - .003, u - .003, .009), (0, 0, 0), "touche_verte" if vert else "touche", .0016, 1, sans=("-z",), dens=1.5, haut=.93 if w < 2 else .97)
            k.data.transform(TK @ Matrix.Translation((x + w*u/2, (2 - r)*u, .0128))); x += w*u
    for i, ch in enumerate("1234567890"): texte("lg", ch, .009, "legende", lambda c, i=i: TK @ Vector((c.x + (i-5.97)*u, c.y + 2*u, .01745)), 2)
    for r, (deb, l) in enumerate((( -5.47, "AZERTYUIOP"), (-5.22, "QSDFGHJKLM"), (-4.72, "WXCVBN"))):
        for i, ch in enumerate(l): texte("lg", ch, .009, "legende", lambda c, i=i, r=r, deb=deb: TK @ Vector((c.x + (i+deb)*u, c.y + (1-r)*u, .01745)), 2)
    bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=28, v_segments=16, radius=1)
    for v in bm.verts:
        x, y, z = v.co; z = max(z, -.15)
        v.co = Vector((x*.031*(1 - .10*math.cos(y*2.4)), y*.056, (z*.036)*(1 - .22*y) + .004))
    bm.transform(Matrix.Translation((.345, -.25, zk)) @ Matrix.Rotation(-.12, 4, "Z")); objet("souris", de_bm(bm, "souris"), "coque", dens=1.5)
    tour("molette", [(0, -.003), (.0085, -.003), (.0095, -.0015), (.0095, .0015), (.0085, .003), (0, .003)], (0, 0, 0), "vert", 20, dens=2).data.transform(
        Matrix.Translation((.3486, -.222, zk + .0245)) @ Matrix.Rotation(-.12, 4, "Z") @ Matrix.Rotation(math.pi/2, 4, "Y"))
    # --- tasse ---
    tx, ty = -.60, -.02
    tour("soucoupe", [(0, .004), (.036, .004), (.040, .006), (.070, .013), (.074, .0155), (.073, .012), (.045, .002), (.036, 0)], (tx, ty, Z0), "ceramique", 48, dens=1.3)
    tour("tasse", [(0, .008), (.028, .008), (.033, .012), (.038, .03), (.0415, .06), (.0425, .092), (.0415, .0945), (.040, .092), (.0388, .06), (.037, .03)], (tx, ty, Z0), "ceramique", 56, dens=1.8)
    tour("cafe", [(0, .080), (.0392, .080)], (tx, ty, Z0), "cafe", 40, dens=1.8)
    tour("mousse", [(0, .0804), (.012, .0804), (.018, .0803)], (tx - .006, ty - .004, Z0), "creme", 24, dens=1.8)
    a = -.5; e = Vector((math.cos(a), math.sin(a), 0)); c0 = Vector((tx, ty, Z0))
    tube("anse", bezier(c0 + e*.040 + Vector((0, 0, .080)), c0 + e*.084 + Vector((0, 0, .088)), c0 + e*.080 + Vector((0, 0, .022)), c0 + e*.036 + Vector((0, 0, .028)), 18), .0052, "ceramique", 10, dens=1.8)
    def courbe(c):
        z = .052 + c.y; r = .0405 + (z - .03) * .03 + .0009; an_ = -math.pi/2 - .28 + c.x / r
        return Vector((tx + r*math.cos(an_), ty + r*math.sin(an_), Z0 + z))
    texte("logo_tasse", "<AR/>", .0185, "logo", courbe, 3)
    # --- téléphone ---
    TT = Matrix.Translation((-.545, -.29, Z0)) @ Matrix.Rotation(.30, 4, "Z")
    o = boite("tel_cadre", (.074, .152, .008), (0, 0, .004), "alu", .0025, 2, sans=("-z",), dens=1.6); o.data.transform(TT)
    bm = bmesh.new(); f = bm.faces.new([bm.verts.new((x, y, .0082)) for x, y in arr(.0705, .1485, .009, 0, 5)])
    if f.normal.z < 0: f.normal_flip()
    uv = bm.loops.layers.uv.new("ecran")
    for l in f.loops: l[uv].uv = (l.vert.co.x/.0705 + .5, l.vert.co.y/.1485 + .5)
    bm.normal_update()
    if f.normal.z < 0: f.normal_flip()
    bm.transform(TT); objet("tel_ecran", de_bm(bm, "tel_ecran"), "tel", lisse=False, dens=3.2)
    # --- monstera ---
    px_, py_ = .70, .12; c0 = Vector((px_, py_, Z0))
    tour("pot", [(0, .002), (.058, .002), (.064, .006), (.076, .09), (.084, .142), (.0845, .146), (.080, .146), (.077, .128)], c0, "pot", 48, dens=1.1)
    tour("terre", [(0, .131), (.04, .132), (.0785, .128)], c0, "terre", 28, dens=.8)
    F = [((-.13,  .06, .42), (-.35, -.45, -.55), .20, .15), (( .09, -.03, .46), (.35, -.60, -.55), .22, .05), ((-.02, .07, .57), (-.12, -.55, -.35), .23, 0),
         (( .19,  .04, .36), (.75, -.40, -.45), .20, -.1), ((-.09, -.08, .27), (-.25, -.65, -.60), .17, .1), (( .05, -.13, .30), (.12, -.70, -.60), .18, 0),
         (( .15, -.08, .21), (.60, -.60, -.35), .16, -.1), (( .15,  .11, .53), (.60, -.25, -.20), .19, -.15), ((-.11, .13, .52), (-.50, -.10, -.10), .17, .15)]
    for i, (b_, d_, t_, ro) in enumerate(F):
        base = c0 + Vector(b_); pied = c0 + Vector((R.uniform(-.025, .025), R.uniform(-.025, .025), .125))
        dv = Vector(d_).normalized()
        tube("tige", bezier(pied, pied + Vector((b_[0]*.15, b_[1]*.15, b_[2]*.45)), base - dv*.05 + Vector((0, 0, .015)), base + dv*.004, 12), .0036, "tige", 6, .0022, dens=.7)
        feuille("feuille", base, d_, t_, "feuille", roulis=ro, seed=i, tombe=.42)
    # --- lumières et dalle (aides, non exportées) ---
    bm = bmesh.new(); bmesh.ops.create_grid(bm, x_segments=1, y_segments=1, size=.5)
    bm.transform(Matrix.Translation((0, PY, PZ)) @ Matrix.Rotation(math.pi/2, 4, "X") @ Matrix.Diagonal((PL, PH, 1, 1)))
    mat("dalle", "#1d6b4c", .1, emis=3); objet("dalle", de_bm(bm, "dalle"), "dalle", "aide", False)
    def aire(nom, pos, cible, taille, puissance, coul):
        l = bpy.data.lights.new(nom, "AREA"); l.shape = "RECTANGLE"; l.size, l.size_y = taille; l.energy = puissance; l.color = lin(coul)[:3]
        o = bpy.data.objects.new(nom, l); bpy.context.scene.collection.objects.link(o); o.location = pos
        o.rotation_euler = (Vector(cible) - Vector(pos)).to_track_quat("-Z", "Y").to_euler(); return o
    aire("cle", (-1.5, -1.3, 2.5), (0, -.05, .8), (.9, .9), 20, "#cfe9dd"); aire("contre", (1.7, -.2, 2.0), (.3, 0, .8), (.5, .8), 10, "#8ff0c8")
    aire("halo", (0, .30, PZ), (0, .8, PZ), (.75, .42), 9, "#34d399")
    w = bpy.data.worlds.new("monde"); bpy.context.scene.world = w; w.use_nodes = True
    cam = bpy.data.cameras.new("cam"); o = bpy.data.objects.new("cam", cam); bpy.context.scene.collection.objects.link(o); bpy.context.scene.camera = o
    vise(o, (-.55, -1.75, 1.35), (0, 0, .92)); cam.lens = 40

def vise(o, pos, cible):
    o.location = pos; o.rotation_euler = (Vector(cible) - Vector(pos)).to_track_quat("-Z", "Y").to_euler()

def theme(nom):
    s = nom == "sombre"; L = bpy.data.objects
    bois = M["noyer"].node_tree.nodes["bois"].color_ramp.elements
    bois[0].position, bois[1].position = .30, .72
    bois[0].color, bois[1].color = (lin("#2a1910"), lin("#6b452c")) if s else (lin("#b8936a"), lin("#e2c8a4"))
    regle("metal", "#2a312e" if s else "#dfe4dd"); regle("mur", "#26302b" if s else "#dfe5dc"); regle("sol", "#1a211d" if s else "#d9e0d6", .85 if s else .8)
    regle("tapis", "#0f1613" if s else "#1f2824"); regle("vert", "#34d399", emis=3 if s else .5); regle("led", "#34d399", emis=14 if s else 2.2)
    regle("dalle", "#3f7f68" if s else "#e8efe6", emis=2.2 if s else .8)
    regle("pot", "#dfe3df" if s else "#f1f1ec")
    for n, e, c in (("cle", 32, "#ffecd9"), ("contre", 16, "#8ff0c8"), ("halo", 8, "#34d399")) if s else (("cle", 34, "#fff8f0"), ("contre", 9, "#eef4f0"), ("halo", .5, "#34d399")):
        L[n].data.energy = e; L[n].data.color = lin(c)[:3]
    L["cle"].data.size = L["cle"].data.size_y = .9 if s else 1.3
    bg = bpy.context.scene.world.node_tree.nodes["Background"]
    bg.inputs[0].default_value = lin("#7fae98") if s else lin("#f3f6f1"); bg.inputs[1].default_value = .06 if s else .95

def moteur(ech):
    sc = bpy.context.scene; sc.render.engine = "CYCLES"; c = sc.cycles; c.device = "CPU"; c.samples = ech
    c.max_bounces = 5; c.diffuse_bounces = 3; c.glossy_bounces = 2; c.sample_clamp_indirect = 4; c.caustics_reflective = False; c.caustics_refractive = False
    c.use_adaptive_sampling = True; c.use_denoising = True; sc.view_settings.view_transform = "Standard"
