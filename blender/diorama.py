import math
import os
import random
import sys

import bmesh
import bpy
from mathutils import Matrix, Vector

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "public", "diorama")
BLEND = os.path.join(ROOT, "blender", "diorama.blend")
ARGS = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
SAMPLES = int(os.environ.get("DIORAMA_SAMPLES", "96"))

PALETTE = {
    "paper": "#F6F5F0",
    "ink": "#1B2A33",
    "amber": "#E8A317",
    "teal": "#2F6F73",
    "teal_light": "#7DBDBF",
    "quiet": "#5E6F72",
    "desk_top": "#D3DCD8",
    "desk_side": "#9AABA9",
    "sage": "#B8C7C2",
    "steel": "#A7B1B4",
}

PROJECTS = [
    ("trec-dragun", (-2.35, -1.15)),
    ("schedulebuild", (0.0, 1.35)),
    ("llm-router", (0.15, -1.2)),
    ("attention-galaxy", (-2.5, 0.95)),
    ("job-digest", (2.45, 1.05)),
    ("receipt-splitter", (2.45, -1.2)),
]


def srgb_to_linear(c):
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4


def rgba(hex_color, alpha=1.0):
    h = hex_color.lstrip("#")
    return tuple(srgb_to_linear(int(h[i:i + 2], 16) / 255) for i in (0, 2, 4)) + (alpha,)


_materials = {}


def material(name, color, rough=0.55, metal=0.0, emit=0.0, transmission=0.0):
    if name in _materials:
        return _materials[name]
    m = bpy.data.materials.new(name)
    bsdf = m.node_tree.nodes["Principled BSDF"]
    bsdf.inputs["Base Color"].default_value = rgba(color)
    bsdf.inputs["Roughness"].default_value = rough
    bsdf.inputs["Metallic"].default_value = metal
    if emit:
        bsdf.inputs["Emission Color"].default_value = rgba(color)
        bsdf.inputs["Emission Strength"].default_value = emit
    if transmission:
        bsdf.inputs["Transmission Weight"].default_value = transmission
        bsdf.inputs["IOR"].default_value = 1.2
    _materials[name] = m
    return m


def mats():
    return {
        "paper": material("paper", PALETTE["paper"], 0.8),
        "ink": material("ink", PALETTE["ink"], 0.45),
        "amber": material("amber", PALETTE["amber"], 0.4),
        "amber_glow": material("amber_glow", PALETTE["amber"], 0.3, emit=1.2),
        "teal": material("teal", PALETTE["teal"], 0.5),
        "teal_light": material("teal_light", PALETTE["teal_light"], 0.5),
        "teal_glow": material("teal_glow", PALETTE["teal_light"], 0.3, emit=1.6),
        "quiet": material("quiet", PALETTE["quiet"], 0.55),
        "desk_top": material("desk_top", PALETTE["desk_top"], 0.7),
        "desk_side": material("desk_side", PALETTE["desk_side"], 0.7),
        "sage": material("sage", PALETTE["sage"], 0.6),
        "steel": material("steel", PALETTE["steel"], 0.3, metal=0.8),
        "coin": material("coin", PALETTE["amber"], 0.25, metal=1.0),
        "glass": material("glass", "#EAF4F3", 0.03, transmission=1.0),
    }


def finish(obj, mat, parent, bevel, segments=3):
    obj.data.materials.append(mat)
    if bevel:
        mod = obj.modifiers.new("bevel", "BEVEL")
        mod.width = bevel
        mod.segments = 2
        mod.limit_method = "ANGLE"
    for poly in obj.data.polygons:
        poly.use_smooth = True
    if parent:
        obj.parent = parent
    return obj


def box(name, size, loc, mat, parent=None, rot=(0, 0, 0), bevel=0.02):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc, rotation=rot)
    obj = bpy.context.object
    obj.name = name
    obj.scale = size
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    finish(obj, mat, parent, bevel)
    for poly in obj.data.polygons:
        poly.use_smooth = False
    if bevel:
        obj.modifiers["bevel"].harden_normals = True
    return obj


def cyl(name, r, depth, loc, mat, parent=None, rot=(0, 0, 0), verts=28, bevel=0.01):
    bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=r, depth=depth, location=loc, rotation=rot)
    obj = bpy.context.object
    obj.name = name
    finish(obj, mat, parent, bevel)
    for poly in obj.data.polygons:
        poly.use_smooth = len(poly.vertices) == 4
    return obj


def sphere(name, r, loc, mat, parent=None, segments=32):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=segments, ring_count=segments // 2, radius=r, location=loc)
    obj = bpy.context.object
    obj.name = name
    return finish(obj, mat, parent, 0)


def torus(name, major, minor, loc, mat, parent=None, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_torus_add(major_radius=major, minor_radius=minor, location=loc, rotation=rot,
                                     major_segments=28, minor_segments=8)
    obj = bpy.context.object
    obj.name = name
    return finish(obj, mat, parent, 0)


def group(slug, xy):
    empty = bpy.data.objects.new(f"proj-{slug}", None)
    empty.location = (xy[0], xy[1], 0)
    bpy.context.collection.objects.link(empty)
    return empty


def pivot(name, loc, parent=None, rot=(0, 0, 0)):
    empty = bpy.data.objects.new(name, None)
    empty.location = loc
    empty.rotation_euler = rot
    bpy.context.collection.objects.link(empty)
    if parent:
        empty.parent = parent
    return empty


def lines(prefix, parent, origin, width, rows, gap, mat, z, seed, rot=0.0):
    rnd = random.Random(seed)
    for i in range(rows):
        w = width * rnd.uniform(0.55, 1.0)
        x = origin[0] - (width - w) / 2
        y = origin[1] - i * gap
        c, s = math.cos(rot), math.sin(rot)
        box(f"{prefix}-line{i}", (w, 0.022, 0.004), (x * c - y * s, x * s + y * c, z), mat, parent,
            rot=(0, 0, rot), bevel=0)


def build_desk(m):
    top = box("desk-top", (7.6, 4.7, 0.18), (0, 0, -0.09), m["desk_top"], bevel=0.06)
    box("desk-body", (7.4, 4.5, 0.5), (0, 0, -0.43), m["desk_side"], bevel=0.04)
    return top


def build_trec(m, g):
    for i, (rz, dz) in enumerate([(-0.12, 0.02), (0.07, 0.06), (-0.03, 0.1)]):
        box(f"trec-paper{i}", (1.15, 0.82, 0.035), (0, 0, dz), m["paper"], g, rot=(0, 0, rz), bevel=0.008)
    rot = -0.03
    box("trec-headline", (0.86, 0.09, 0.006), (-0.07, 0.29, 0.12), m["ink"], g, rot=(0, 0, rot), bevel=0)
    lines("trec-col-a", g, (-0.26, 0.16), 0.42, 7, 0.07, m["quiet"], 0.12, 1, rot)
    lines("trec-col-b", g, (0.22, 0.16), 0.3, 3, 0.07, m["quiet"], 0.12, 2, rot)
    cyl("trec-stamp-mark", 0.12, 0.006, (0.24, -0.12, 0.121), m["amber"], g, verts=32, bevel=0)
    torus("trec-stamp-ring", 0.12, 0.012, (0.24, -0.12, 0.124), m["amber"], g)
    cyl("trec-stamp-base", 0.13, 0.07, (0.72, -0.42, 0.035), m["ink"], g, bevel=0.012)
    cyl("trec-stamp-neck", 0.04, 0.2, (0.72, -0.42, 0.17), m["quiet"], g)
    sphere("trec-stamp-knob", 0.085, (0.72, -0.42, 0.31), m["amber"], g)
    rig = pivot("anim-lens", (-0.62, -0.42, 0.04), g)
    torus("trec-lens-rim", 0.22, 0.028, (0, 0, 0), m["ink"], rig, rot=(0, 0, 0.6))
    cyl("trec-lens", 0.205, 0.012, (0, 0, 0), m["glass"], rig, verts=32, bevel=0)
    cyl("trec-lens-handle", 0.035, 0.42, (-0.4 * math.cos(0.6), -0.4 * math.sin(0.6), 0),
        m["ink"], rig, rot=(0, math.pi / 2, 0.6))


def build_schedulebuild(m, g):
    for x in (-0.72, 0.72):
        cyl(f"sb-leg{x}", 0.03, 1.5, (x, 0.05, 0.75), m["quiet"], g, rot=(0.08, 0, 0))
        box(f"sb-foot{x}", (0.1, 0.55, 0.05), (x, 0.0, 0.025), m["ink"], g)
    box("sb-frame", (1.7, 0.07, 1.12), (0, 0.0, 0.98), m["ink"], g, rot=(0.08, 0, 0), bevel=0.025)
    box("sb-board", (1.58, 0.02, 1.0), (0, -0.04, 0.98), m["paper"], g, rot=(0.08, 0, 0), bevel=0.006)
    box("sb-tray", (1.4, 0.12, 0.03), (0, -0.1, 0.42), m["ink"], g, rot=(0.08, 0, 0))
    box("sb-marker", (0.22, 0.035, 0.035), (0.35, -0.12, 0.455), m["amber"], g, bevel=0.012)
    tilt = Matrix.Rotation(0.08, 4, "X")
    rnd = random.Random(7)
    palette = [m["teal"], m["teal_light"], m["sage"], m["teal"], m["quiet"]]
    cols = 5
    col_w = 1.4 / cols
    for c in range(cols):
        x = -0.7 + col_w * (c + 0.5)
        local = tilt @ Vector((x, -0.055, 0.98 + 0.42))
        box(f"sb-day{c}", (col_w - 0.05, 0.008, 0.05), local, m["ink"], g, rot=(0.08, 0, 0), bevel=0)
        z = 0.98 + 0.32
        while z > 0.98 - 0.4:
            h = rnd.choice([0.12, 0.16, 0.22])
            if z - h < 0.98 - 0.42:
                break
            if rnd.random() > 0.25:
                mat = m["amber"] if (c, round(z, 2)) == (2, 1.3) else rnd.choice(palette)
                local = tilt @ Vector((x, -0.056, z - h / 2))
                box(f"sb-block{c}-{round(z, 2)}", (col_w - 0.07, 0.01, h - 0.025), local, mat, g,
                    rot=(0.08, 0, 0), bevel=0.006)
            z -= h


def build_router(m, g):
    box("router-pcb", (1.42, 0.58, 0.03), (0, 0, 0.05), m["teal"], g, bevel=0.006)
    box("router-shroud", (1.36, 0.52, 0.12), (0, 0, 0.13), m["ink"], g, bevel=0.03)
    for i, x in enumerate((-0.33, 0.33)):
        cyl(f"router-fan-well{i}", 0.21, 0.03, (x, 0, 0.19), m["quiet"], g, verts=32)
        rotor = pivot(f"anim-fan{i}", (x, 0, 0.21), g)
        for b in range(7):
            a = b * 2 * math.pi / 7
            box(f"router-fan{i}-blade{b}", (0.16, 0.05, 0.008),
                (0.1 * math.cos(a), 0.1 * math.sin(a), 0), m["sage"], rotor, rot=(0.35, 0, a), bevel=0)
        cyl(f"router-fan-hub{i}", 0.05, 0.03, (0, 0, 0.005), m["amber"], rotor)
    box("router-bracket", (0.03, 0.58, 0.24), (-0.72, 0, 0.12), m["steel"], g, bevel=0.004)
    box("router-strip", (1.2, 0.012, 0.02), (0, -0.265, 0.2), m["amber_glow"], g, bevel=0)
    box("router-meter", (0.5, 0.26, 0.42), (0.38, -0.78, 0.21), m["paper"], g, bevel=0.04)
    cyl("router-dial", 0.15, 0.01, (0.38, -0.915, 0.25), m["ink"], g, rot=(math.pi / 2, 0, 0), verts=32, bevel=0)
    for t in range(9):
        a = math.radians(150 - t * 15)
        box(f"router-tick{t}", (0.004, 0.004, 0.028),
            (0.38 + 0.12 * math.cos(a), -0.922, 0.2 + 0.12 * math.sin(a)), m["paper"], g,
            rot=(0, -(a - math.pi / 2), 0), bevel=0)
    needle = pivot("anim-needle", (0.38, -0.926, 0.2), g)
    a = math.radians(90)
    box("router-needle", (0.004, 0.006, 0.13),
        (0.055 * math.cos(a), 0, 0.055 * math.sin(a)), m["amber_glow"], needle,
        rot=(0, -(a - math.pi / 2), 0), bevel=0)
    sphere("router-led", 0.022, (0.55, -0.915, 0.38), m["amber_glow"], g, segments=16)
    bpy.ops.curve.primitive_bezier_curve_add(location=(0, 0, 0))
    cable = bpy.context.object
    cable.name = "router-cable"
    pts = cable.data.splines[0].bezier_points
    pts[0].co = Vector((0.2, -0.29, 0.1))
    pts[0].handle_right = Vector((0.2, -0.5, 0.02))
    pts[0].handle_left = Vector((0.2, -0.1, 0.18))
    pts[1].co = Vector((0.16, -0.78, 0.15))
    pts[1].handle_left = Vector((0.0, -0.55, 0.0))
    pts[1].handle_right = Vector((0.2, -0.7, 0.2))
    cable.data.bevel_depth = 0.018
    cable.data.bevel_resolution = 3
    cable.data.resolution_u = 12
    cable.data.materials.append(m["ink"])
    cable.parent = g


def build_galaxy(m, g):
    cyl("galaxy-base", 0.34, 0.1, (0, 0, 0.05), m["ink"], g, verts=32, bevel=0.03)
    cyl("galaxy-neck", 0.12, 0.12, (0, 0, 0.16), m["quiet"], g, verts=28)
    sphere("galaxy-orb", 0.48, (0, 0, 0.68), m["glass"], g, segments=32)
    spin = pivot("anim-galaxy", (0, 0, 0.68), g, rot=(0.45, 0, 0))
    rnd = random.Random(42)
    for mat_name, count in (("amber_glow", 70), ("teal_glow", 110)):
        bm = bmesh.new()
        for i in range(count):
            arm = rnd.randrange(3)
            t = rnd.random() ** 0.8
            radius = 0.04 + t * 0.34
            angle = arm * 2 * math.pi / 3 + t * 4.2 + rnd.gauss(0, 0.22)
            pos = Vector((radius * math.cos(angle), radius * math.sin(angle), rnd.gauss(0, 0.025)))
            size = rnd.uniform(0.008, 0.02) * (1.6 if mat_name == "amber_glow" else 1.0)
            bmesh.ops.create_icosphere(bm, subdivisions=1, radius=size, matrix=Matrix.Translation(pos))
        mesh = bpy.data.meshes.new(f"galaxy-stars-{mat_name}")
        bm.to_mesh(mesh)
        bm.free()
        obj = bpy.data.objects.new(mesh.name, mesh)
        bpy.context.collection.objects.link(obj)
        obj.data.materials.append(m[mat_name])
        obj.parent = spin
    sphere("galaxy-core", 0.05, (0, 0, 0), m["amber_glow"], spin, segments=24)


def build_job_digest(m, g):
    cyl("mail-post", 0.05, 0.62, (0, 0.05, 0.31), m["ink"], g)
    box("mail-plate", (0.3, 0.3, 0.04), (0, 0.05, 0.02), m["ink"], g)
    box("mail-body", (0.46, 0.78, 0.3), (0, 0, 0.77), m["teal"], g, bevel=0.02)
    cyl("mail-roof", 0.23, 0.78, (0, 0, 0.92), m["teal"], g, rot=(math.pi / 2, 0, 0), verts=32, bevel=0.015)
    box("mail-door", (0.42, 0.02, 0.34), (0, -0.4, 0.8), m["teal_light"], g, bevel=0.01)
    for i, dz in enumerate((0.0, 0.035, 0.07)):
        box(f"mail-letter{i}", (0.34, 0.26, 0.012), (0.02 * i, -0.47, 0.66 + dz), m["paper"], g,
            rot=(0.15, 0, 0.05 * i), bevel=0.003)
    flag = pivot("anim-flag", (0.25, 0.18, 0.84), g)
    box("mail-flag-arm", (0.03, 0.03, 0.42), (0, 0, 0.18), m["ink"], flag, bevel=0.005)
    box("mail-flag", (0.02, 0.2, 0.13), (0.01, -0.09, 0.33), m["amber"], flag, bevel=0.01)
    for i, (x, y, r) in enumerate(((0.45, -0.45, 0.4), (0.62, -0.2, -0.2), (-0.5, -0.5, 0.9))):
        box(f"mail-envelope{i}", (0.34, 0.22, 0.012), (x, y, 0.006 + i * 0.002), m["paper"], g,
            rot=(0, 0, r), bevel=0.003)
        box(f"mail-envelope{i}-stamp", (0.05, 0.06, 0.004),
            (x + 0.11 * math.cos(r) - 0.05 * math.sin(r), y + 0.11 * math.sin(r) + 0.05 * math.cos(r), 0.014 + i * 0.002),
            m["amber"], g, rot=(0, 0, r), bevel=0)


def build_receipts(m, g):
    cyl("spike-base", 0.2, 0.05, (0, 0, 0.025), m["ink"], g, verts=32, bevel=0.012)
    cyl("spike-pin", 0.012, 0.62, (0, 0, 0.36), m["steel"], g, verts=16)
    sphere("spike-tip", 0.016, (0, 0, 0.67), m["steel"], g, segments=12)
    for i in range(4):
        r = -0.6 + i * 0.45
        z = 0.12 + i * 0.07
        c, s = math.cos(r), math.sin(r)
        box(f"receipt{i}", (0.28, 0.5, 0.004), (-0.1 * s, 0.1 * c, z), m["paper"], g,
            rot=(0.06 * (i % 2 * 2 - 1), 0.05, r), bevel=0)
    for row in range(5):
        y = 0.28 - row * 0.06
        box(f"receipt-top-line{row}", (0.18 if row < 4 else 0.08, 0.016, 0.003),
            (-0.1 * math.sin(0.75) - y * math.sin(0.75) + 0.04, 0.1 * math.cos(0.75) + y * math.cos(0.75), 0.334),
            m["quiet"] if row < 4 else m["amber"], g, rot=(0, 0, 0.75), bevel=0)
    for k, (x, y, n) in enumerate(((0.55, -0.35, 5), (0.32, -0.6, 3), (0.72, -0.05, 2))):
        for j in range(n):
            cyl(f"coin{k}-{j}", 0.1, 0.022, (x + 0.004 * j, y, 0.011 + j * 0.023), m["coin"], g, verts=28, bevel=0.004)
    spinner = pivot("anim-coin", (-0.05, -0.6, 0.1), g)
    cyl("coin-spinning", 0.1, 0.022, (0, 0, 0), m["coin"], spinner, rot=(math.pi / 2, 0, 0), verts=28, bevel=0.004)


def rod(name, a, b, r, mat, parent):
    a, b = Vector(a), Vector(b)
    d = b - a
    obj = cyl(name, r, d.length, (a + b) / 2, mat, parent, verts=8, bevel=0)
    obj.rotation_euler = d.to_track_quat("Z", "Y").to_euler()
    return obj


def build_cradle(m, c):
    box("cradle-base", (0.62, 0.34, 0.04), (0, 0, 0.02), m["ink"], c, bevel=0.012)
    top = 0.5
    for x in (-0.27, 0.27):
        for y in (-0.14, 0.14):
            cyl(f"cradle-post{x}{y}", 0.012, top - 0.04, (x, y, 0.04 + (top - 0.04) / 2), m["steel"], c, verts=12)
    for y in (-0.14, 0.14):
        cyl(f"cradle-bar{y}", 0.012, 0.56, (0, y, top), m["steel"], c, rot=(0, math.pi / 2, 0), verts=12)
    length = 0.34
    for i in range(5):
        x = -0.16 + i * 0.08
        p = pivot(f"anim-cradle{i}", (x, 0, top), c)
        sphere(f"cradle-ball{i}", 0.039, (0, 0, -length), m["steel"], p, segments=20)
        for y in (-0.14, 0.14):
            rod(f"cradle-string{i}{y}", (0, y, 0), (0, 0, -length + 0.03), 0.003, m["quiet"], p)


def build_plane(m):
    bm = bmesh.new()
    nose = bm.verts.new((0.24, 0, 0))
    tail = bm.verts.new((-0.2, 0, 0.0))
    left = bm.verts.new((-0.22, 0.17, 0.035))
    right = bm.verts.new((-0.22, -0.17, 0.035))
    keel = bm.verts.new((-0.2, 0, -0.06))
    for face in ((nose, tail, left), (nose, right, tail), (nose, keel, tail)):
        bm.faces.new(face)
    mesh = bpy.data.meshes.new("anim-plane")
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new("anim-plane", mesh)
    bpy.context.collection.objects.link(obj)
    obj.data.materials.append(m["paper"])
    obj.location = (1.55, 0.6, 1.75)
    obj.rotation_euler = (0.3, 0.08, 2.7)


def build_extras(m):
    mug = cyl("mug", 0.17, 0.32, (-1.05, 0.2, 0.16), m["amber"], verts=28, bevel=0.02)
    torus("mug-handle", 0.09, 0.025, (-0.88, 0.05, 0.17), m["amber"], rot=(math.pi / 2, 0, -0.7))
    cyl("mug-coffee", 0.15, 0.01, (-1.05, 0.2, 0.29), m["ink"], verts=28, bevel=0)
    pivot("anim-steam", (-1.05, 0.2, 0.32))
    build_cradle(m, pivot("cradle", (1.2, 0.05, 0), rot=(0, 0, 0.35)))
    build_plane(m)
    for i, (w, c) in enumerate(((0.95, "ink"), (0.85, "teal"), (0.9, "quiet"))):
        box(f"book{i}", (w, 0.62, 0.1), (-3.1 + 0.02 * i, -0.05, 0.05 + 0.1 * i), m[c], rot=(0, 0, 0.06 * i - 0.05),
            bevel=0.015)


BUILDERS = {
    "trec-dragun": build_trec,
    "schedulebuild": build_schedulebuild,
    "llm-router": build_router,
    "attention-galaxy": build_galaxy,
    "job-digest": build_job_digest,
    "receipt-splitter": build_receipts,
}

FOCUS = {
    "trec-dragun": (0.0, 0.0, 0.1),
    "schedulebuild": (0.0, 0.0, 0.85),
    "llm-router": (0.15, -0.25, 0.18),
    "attention-galaxy": (0.0, 0.0, 0.55),
    "job-digest": (0.0, -0.1, 0.65),
    "receipt-splitter": (0.15, -0.15, 0.25),
}

VIEW_DIR = Vector((0.62, -1.0, 0.78)).normalized()


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def build():
    m = mats()
    build_desk(m)
    for slug, xy in PROJECTS:
        BUILDERS[slug](m, group(slug, xy))
    build_extras(m)


def setup_render(scene, w, h, transparent=True):
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.samples = SAMPLES
    scene.cycles.use_denoising = True
    scene.render.resolution_x = w
    scene.render.resolution_y = h
    scene.render.film_transparent = transparent
    scene.view_settings.view_transform = "Standard"
    scene.view_settings.look = "None"
    scene.render.image_settings.file_format = "WEBP"
    scene.render.image_settings.quality = 82
    scene.render.image_settings.color_mode = "RGBA" if transparent else "RGB"


def setup_lights(scene):
    world = bpy.data.worlds.new("world")
    world.use_nodes = True
    bg = world.node_tree.nodes["Background"]
    bg.inputs["Color"].default_value = rgba("#EEF1EF")
    bg.inputs["Strength"].default_value = 0.55
    scene.world = world
    sun = bpy.data.lights.new("sun", "SUN")
    sun.energy = 2.4
    sun.angle = math.radians(12)
    sun.color = (1.0, 0.96, 0.9)
    obj = bpy.data.objects.new("sun", sun)
    obj.rotation_euler = (math.radians(42), math.radians(-18), math.radians(-35))
    scene.collection.objects.link(obj)


def camera(scene, target, distance, lens=50):
    cam = bpy.data.cameras.new("cam")
    cam.lens = lens
    cam.clip_start = 0.05
    obj = bpy.data.objects.new("cam", cam)
    scene.collection.objects.link(obj)
    obj.location = Vector(target) + VIEW_DIR * distance
    direction = Vector(target) - obj.location
    obj.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()
    scene.camera = obj
    return obj


def focus_point(slug):
    xy = dict(PROJECTS)[slug]
    f = FOCUS[slug]
    return (xy[0] + f[0], xy[1] + f[1], f[2])


def render_poster(scene, path):
    setup_render(scene, 1800, 1100)
    camera(scene, (0, -0.15, 0.3), 12.2, lens=50)
    scene.render.filepath = path
    bpy.ops.render.render(write_still=True)


def render_closeups(scene):
    setup_render(scene, 960, 720)
    for slug, _ in PROJECTS:
        cam = camera(scene, focus_point(slug), 4.2, lens=55)
        scene.render.filepath = os.path.join(OUT, f"{slug}.webp")
        bpy.ops.render.render(write_still=True)
        bpy.data.objects.remove(cam)


def export_glb(path):
    bpy.ops.export_scene.gltf(
        filepath=path,
        export_format="GLB",
        export_apply=True,
        export_yup=True,
        export_cameras=False,
        export_lights=False,
        export_extras=False,
        export_texcoords=False,
        export_draco_mesh_compression_enable=True,
        export_draco_mesh_compression_level=7,
    )


def main():
    os.makedirs(OUT, exist_ok=True)
    reset()
    build()
    scene = bpy.context.scene
    setup_lights(scene)
    bpy.ops.wm.save_as_mainfile(filepath=BLEND)
    if "glb" in ARGS or not ARGS:
        export_glb(os.path.join(OUT, "diorama.glb"))
    if "poster" in ARGS or not ARGS:
        render_poster(scene, os.path.join(OUT, "poster.webp"))
    if "closeups" in ARGS or not ARGS:
        render_closeups(scene)


main()
