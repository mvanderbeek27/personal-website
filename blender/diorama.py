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
AVATAR_IMAGE = os.path.join(ROOT, "src", "assets", "photos", "max-patio.jpg")
ARGS = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
SAMPLES = int(os.environ.get("DIORAMA_SAMPLES", "96"))
GLB_LIGHT_BITS = int(os.environ.get("DIORAMA_LIGHT_BITS", "7"))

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
    ("agent-huddle", (0.1, 0.0)),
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
        "floor": material("floor", "#B4BDBA", 0.9),
        "wall": material("wall", "#E2E7E3", 0.9),
        "wall_trim": material("wall_trim", "#C3CDC9", 0.8),
        "wood": material("wood", "#CDB48E", 0.75),
        "cardboard": material("cardboard", "#C49A6C", 0.85),
        "leaf": material("leaf", "#5E9A7E", 0.6),
        "sky": material("sky", "#E4F3F2", 0.2, emit=1.4),
        "grass": material("grass", "#9DC394", 0.9),
        "grass_far": material("grass_far", "#7FAE8C", 0.9),
        "dirt": material("dirt", "#D8C49C", 0.95),
        "wool": material("wool", "#F7F5EE", 1.0),
        "cloud": material("cloud", "#FFFFFF", 1.0, emit=0.6),
        "sun_disc": material("sun_disc", "#FFE7A8", 0.5, emit=2.0),
        "marble": material("marble", "#ECE7DE", 0.42),
        "bulb": material("bulb", "#F3EBDD", 0.4),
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


def mesh_object(name, bm, mat, parent, smooth=False, bevel=0):
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    finish(obj, mat, parent, bevel)
    for poly in obj.data.polygons:
        poly.use_smooth = smooth or bool(bevel)
    if bevel:
        obj.modifiers["bevel"].harden_normals = True
    return obj


def prism_into(bm, points, y0, y1):
    front = [bm.verts.new((x, y0, z)) for x, z in points]
    back = [bm.verts.new((x, y1, z)) for x, z in points]
    for i in range(len(points)):
        bm.faces.new((front[i - 1], front[i], back[i], back[i - 1]))
    bm.faces.new(front)
    bm.faces.new(back)


def arch_profile(half_width, base_z, spring_z, segments=16):
    arc = [(half_width * math.cos(math.pi * i / segments), spring_z + half_width * math.sin(math.pi * i / segments))
           for i in range(segments + 1)]
    return [(half_width, base_z)] + arc + [(-half_width, base_z)]


def hollow_shell(name, outer, inner, y_front, y_back, wall, mat, lining, parent, bevel):
    bm = bmesh.new()
    outer_front = [bm.verts.new((x, y_front, z)) for x, z in outer]
    outer_back = [bm.verts.new((x, y_back, z)) for x, z in outer]
    inner_front = [bm.verts.new((x, y_front, z)) for x, z in inner]
    inner_back = [bm.verts.new((x, y_back - wall, z)) for x, z in inner]
    lining_faces = []
    for i in range(len(outer)):
        bm.faces.new((outer_front[i - 1], outer_front[i], outer_back[i], outer_back[i - 1]))
        bm.faces.new((outer_front[i - 1], inner_front[i - 1], inner_front[i], outer_front[i]))
        lining_faces.append(bm.faces.new((inner_front[i - 1], inner_back[i - 1], inner_back[i], inner_front[i])))
    bm.faces.new(outer_back)
    lining_faces.append(bm.faces.new(inner_back))
    for face in lining_faces:
        face.material_index = 1
    obj = mesh_object(name, bm, mat, parent, bevel=bevel)
    obj.data.materials.append(lining)
    return obj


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
    wall, front_y = 0.025, -0.39
    hollow_shell("mail-body", arch_profile(0.23, 0.62, 0.92), arch_profile(0.23 - wall, 0.62 + wall, 0.92),
                 front_y, 0.39, wall, m["teal"], m["ink"], g, bevel=0.008)
    hinge = pivot("mail-door-hinge", (0, front_y, 0.62), g, rot=(math.radians(97), 0, 0))
    bm = bmesh.new()
    prism_into(bm, arch_profile(0.225, 0.0, 0.3), -0.022, 0.0)
    mesh_object("mail-door", bm, m["teal_light"], hinge, bevel=0.006)
    floor_z = 0.62 + wall
    box("mail-letter0", (0.34, 0.26, 0.012), (0.02, -0.17, floor_z + 0.006), m["paper"], g, rot=(0, 0, 0.08),
        bevel=0.003)
    box("mail-letter1", (0.32, 0.26, 0.012), (-0.03, -0.33, floor_z + 0.011), m["paper"], g, rot=(0.08, 0, -0.06),
        bevel=0.003)
    for i, (x, z, spin) in enumerate(((0.03, 0.2, 0.12), (-0.02, 0.27, -0.1))):
        box(f"mail-letter{i + 2}", (0.32, 0.012, 0.22), (x, 0.006 + 0.012 * i, z), m["paper"], hinge,
            rot=(0, spin, 0), bevel=0.003)
        stamp_x = x + 0.1 * math.cos(spin) + 0.06 * math.sin(spin)
        stamp_z = z - 0.1 * math.sin(spin) + 0.06 * math.cos(spin)
        box(f"mail-letter{i + 2}-stamp", (0.05, 0.004, 0.06), (stamp_x, 0.014 + 0.012 * i, stamp_z), m["amber"],
            hinge, rot=(0, spin, 0), bevel=0)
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


def buddy(name, loc, rz, mat, m, parent):
    b = pivot(name, loc, parent, rot=(0, 0, rz))
    box(f"{name}-body", (0.17, 0.13, 0.15), (0, 0, 0.115), mat, b, bevel=0.006)
    for x in (-0.04, 0.04):
        box(f"{name}-eye{x}", (0.025, 0.006, 0.035), (x, -0.066, 0.13), m["ink"], b, bevel=0)
        box(f"{name}-leg{x}", (0.035, 0.05, 0.04), (x * 1.2, 0, 0.02), mat, b, bevel=0)
    for x in (-0.1, 0.1):
        box(f"{name}-arm{x}", (0.03, 0.05, 0.05), (x, 0, 0.1), mat, b, bevel=0)
    return b


def build_huddle(m, g):
    box("huddle-stand", (0.36, 0.2, 0.025), (0, 0.32, 0.0125), m["ink"], g, bevel=0.008)
    box("huddle-neck", (0.05, 0.03, 0.14), (0, 0.36, 0.09), m["quiet"], g, bevel=0)
    tilt = (-0.18, 0, 0)
    panel = pivot("huddle-panel", (0, 0.36, 0.42), g, rot=tilt)
    box("huddle-card", (0.82, 0.035, 0.52), (0, 0, 0), m["ink"], panel, bevel=0.025)
    rows = [(m["teal_light"], 0.62), (m["sage"], 0.4), (m["amber_glow"], 0.75), (m["teal_light"], 1.0)]
    for i, (mat, done) in enumerate(rows):
        z = 0.17 - i * 0.11
        box(f"huddle-row{i}-icon", (0.06, 0.006, 0.06), (-0.32, -0.02, z), mat, panel, bevel=0)
        box(f"huddle-row{i}-text", (0.4, 0.006, 0.018), (-0.04, -0.02, z + 0.015), m["quiet"], panel, bevel=0)
        box(f"huddle-row{i}-track", (0.5, 0.004, 0.012), (0.01, -0.019, z - 0.022), m["quiet"], panel, bevel=0)
        fill = 0.5 * done
        box(f"huddle-row{i}-bar", (fill, 0.006, 0.012), (-0.24 + fill / 2, -0.021, z - 0.022),
            m["amber_glow"] if mat is m["amber_glow"] else m["teal_glow"], panel, bevel=0)
    box("huddle-row2-edge", (0.012, 0.006, 0.09), (-0.39, -0.021, 0.17 - 2 * 0.11), m["amber_glow"], panel, bevel=0)
    crew = [(-0.42, -0.05, 0.35, m["teal"]), (-0.16, -0.2, 0.12, m["sage"]),
            (0.16, -0.2, -0.12, m["teal_light"])]
    for i, (x, y, rz, mat) in enumerate(crew):
        buddy(f"huddle-buddy{i}", (x, y, 0), rz, mat, m, g)
    talker = pivot("anim-huddle-talk", (0.42, -0.05, 0), g)
    buddy("huddle-buddy-amber", (0, 0, 0), -0.35, m["amber"], m, talker)
    bubble = pivot("huddle-bubble", (0.05, 0, 0.36), talker, rot=(0, 0, -0.35))
    box("huddle-bubble-card", (0.14, 0.02, 0.13), (0, 0, 0), m["paper"], bubble, bevel=0.015)
    box("huddle-bubble-tail", (0.03, 0.018, 0.03), (-0.04, 0, -0.07), m["paper"], bubble, rot=(0, 0.7, 0), bevel=0)
    box("huddle-bubble-bang", (0.022, 0.012, 0.06), (0, -0.01, 0.015), m["amber"], bubble, bevel=0)
    box("huddle-bubble-dot", (0.022, 0.012, 0.02), (0, -0.01, -0.04), m["amber"], bubble, bevel=0)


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


def build_mug(m, x, y):
    cyl("mug", 0.17, 0.32, (x, y, 0.16), m["amber"], verts=28, bevel=0.02)
    torus("mug-handle", 0.09, 0.025, (x + 0.17, y - 0.15, 0.17), m["amber"], rot=(math.pi / 2, 0, -0.7))
    cyl("mug-coffee", 0.15, 0.01, (x, y, 0.29), m["ink"], verts=28, bevel=0)
    pivot("anim-steam", (x, y, 0.32))


LAMP = {"base": (-1.6, 1.85), "elbow": (0.1, -0.2, 0.95), "head": (0.42, -0.62, 1.12)}


def build_lamp(m):
    lamp = pivot("desk-lamp", (*LAMP["base"], 0))
    elbow, head = Vector(LAMP["elbow"]), Vector(LAMP["head"])
    cyl("lamp-base", 0.24, 0.07, (0, 0, 0.03), m["ink"], lamp, verts=28, bevel=0.015)
    sphere("lamp-foot-joint", 0.05, (0, 0, 0.08), m["amber"], lamp, segments=16)
    rod("lamp-arm-low", (0, 0, 0.08), elbow, 0.03, m["teal"], lamp)
    sphere("lamp-elbow", 0.055, elbow, m["amber"], lamp, segments=16)
    rod("lamp-arm-high", elbow, head + Vector((0, 0, 0.1)), 0.028, m["teal"], lamp)
    bpy.ops.mesh.primitive_cone_add(vertices=28, radius1=0.27, radius2=0.08, depth=0.3, end_fill_type="NOTHING",
                                    location=head, rotation=(-0.3, 0, 0))
    shade = bpy.context.object
    shade.name = "lamp-shade"
    finish(shade, m["teal"], lamp, 0)
    sphere("lamp-bulb", 0.075, head + Vector((0, -0.03, -0.07)), m["bulb"], lamp, segments=16)


def build_extras(m):
    build_lamp(m)
    build_mug(m, -1.05, 0.2)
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
    "agent-huddle": build_huddle,
}

FOCUS = {
    "trec-dragun": (0.0, 0.0, 0.1),
    "schedulebuild": (0.0, 0.0, 0.85),
    "llm-router": (0.15, -0.25, 0.18),
    "attention-galaxy": (0.0, 0.0, 0.55),
    "job-digest": (0.0, -0.1, 0.65),
    "receipt-splitter": (0.15, -0.15, 0.25),
    "agent-huddle": (0.0, 0.05, 0.3),
}

VIEW_DIR = Vector((0.62, -1.0, 0.78)).normalized()


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)


FLOOR_Z = -3.4
ROOM = {"left": -5.2, "right": 8.4, "back": 2.65, "front": -6.4, "top": 3.4}
WALL_T = 0.25
WINDOW = {"x": 2.9, "z": 1.95, "w": 2.8, "h": 2.0}
OUTSIDE = {"depth": 4.0, "ground": -0.1, "left": -3.4, "right": 6.6}
WALK_DEPTH = 3.0


def dots(name, points, r, depth, mat, parent, axis="Y"):
    bm = bmesh.new()
    turn = Matrix.Rotation(math.pi / 2, 4, "X" if axis == "Y" else "Y")
    for pt in points:
        bmesh.ops.create_cone(bm, cap_ends=True, segments=8, radius1=r, radius2=r, depth=depth,
                              matrix=Matrix.Translation(pt) @ turn)
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    obj.data.materials.append(mat)
    obj.parent = parent
    return obj


def build_bench(m):
    bench = pivot("bench", (0, 0, 0))
    for x in (-3.45, 3.45):
        for y in (-2.05, 2.05):
            box(f"bench-leg{x}{y}", (0.24, 0.24, -0.68 - FLOOR_Z), (x, y, (FLOOR_Z - 0.68) / 2), m["ink"], bench,
                bevel=0.02)
    box("bench-shelf", (7.2, 4.3, 0.1), (0, 0, -2.75), m["wood"], bench, bevel=0.02)
    box("bench-toolbox", (1.1, 0.5, 0.45), (-1.9, 0.6, -2.475), m["teal"], bench, bevel=0.03)
    box("bench-toolbox-lid", (1.12, 0.52, 0.06), (-1.9, 0.6, -2.22), m["ink"], bench, bevel=0.01)
    box("bench-toolbox-handle", (0.5, 0.06, 0.06), (-1.9, 0.6, -2.15), m["amber"], bench, bevel=0.01)
    box("bench-crate", (1.0, 0.9, 0.6), (1.6, -0.4, -2.4), m["cardboard"], bench, bevel=0.015)
    box("bench-crate2", (0.8, 0.7, 0.45), (2.7, 0.7, -2.475), m["cardboard"], bench, bevel=0.015)
    cyl("bench-can", 0.2, 0.42, (0.2, 1.1, -2.49), m["quiet"], bench, verts=20)


def build_wall(m, room, side):
    g = pivot(f"wall-{side}", (0, 0, 0), room)
    left, right, back, front, top = (ROOM[k] for k in ("left", "right", "back", "front", "top"))
    h = top - FLOOR_Z
    zc = (top + FLOOR_Z) / 2
    cx = (left + right) / 2
    cy = (back + front) / 2
    w = right - left + 2 * WALL_T
    d = back - front + 2 * WALL_T
    if side == "back":
        build_back_panel(m, g, w, h)
        box("wall-back-skirt", (right - left, 0.05, 0.28), (cx, back - 0.025, FLOOR_Z + 0.14), m["wall_trim"], g, bevel=0)
    elif side == "front":
        box("wall-front-panel", (w, WALL_T, h), (cx, front - WALL_T / 2, zc), m["wall"], g, bevel=0)
        for i in range(9):
            box(f"wall-front-door{i}", (4.2, 0.08, 0.42), (cx + 1.5, front + 0.04, FLOOR_Z + 0.25 + i * 0.46),
                m["wall_trim"], g, bevel=0.01)
    elif side == "left":
        box("wall-left-panel", (WALL_T, d, h), (left - WALL_T / 2, cy, zc), m["wall"], g, bevel=0)
        box("wall-left-skirt", (0.05, back - front, 0.28), (left + 0.025, cy, FLOOR_Z + 0.14), m["wall_trim"], g, bevel=0)
    else:
        box("wall-right-panel", (WALL_T, d, h), (right + WALL_T / 2, cy, zc), m["wall"], g, bevel=0)
    return g


def build_back_panel(m, g, w, h):
    y = ROOM["back"] + WALL_T / 2
    x0, x1 = ROOM["left"] - WALL_T, ROOM["right"] + WALL_T
    wl, wr = WINDOW["x"] - WINDOW["w"] / 2, WINDOW["x"] + WINDOW["w"] / 2
    wb, wt = WINDOW["z"] - WINDOW["h"] / 2, WINDOW["z"] + WINDOW["h"] / 2
    top = ROOM["top"]
    box("wall-back-panel", (wl - x0, WALL_T, h), ((x0 + wl) / 2, y, (top + FLOOR_Z) / 2), m["wall"], g, bevel=0)
    box("wall-back-panel-right", (x1 - wr, WALL_T, h), ((wr + x1) / 2, y, (top + FLOOR_Z) / 2), m["wall"], g, bevel=0)
    box("wall-back-panel-below", (wr - wl, WALL_T, wb - FLOOR_Z), (WINDOW["x"], y, (wb + FLOOR_Z) / 2), m["wall"], g,
        bevel=0)
    box("wall-back-panel-above", (wr - wl, WALL_T, top - wt), (WINDOW["x"], y, (top + wt) / 2), m["wall"], g, bevel=0)


def build_outside(m, g):
    out = pivot("outside", (0, 0, 0), g)
    y0 = ROOM["back"] + WALL_T
    depth, ground, left, right = (OUTSIDE[k] for k in ("depth", "ground", "left", "right"))
    y1 = y0 + depth
    cx = (left + right) / 2
    width = right - left
    top = ROOM["top"] - 0.1
    box("outside-ground", (width, depth, 0.2), (cx, (y0 + y1) / 2, ground - 0.1), m["grass"], out, bevel=0)
    box("outside-sky", (width, 0.1, top - ground), (cx, y1 + 0.05, (top + ground) / 2), m["sky"], out, bevel=0)
    for name, x in (("left", left - 0.05), ("right", right + 0.05)):
        box(f"outside-side-{name}", (0.1, depth, top - ground), (x, (y0 + y1) / 2, (top + ground) / 2), m["sky"], out,
            bevel=0)
    box("outside-lid", (width + 0.2, depth + 0.2, 0.1), (cx, (y0 + y1) / 2, top + 0.05), m["wall"], out, bevel=0)
    walk_y = y0 + WALK_DEPTH
    box("outside-path", (width, 0.7, 0.02), (cx, walk_y, ground + 0.01), m["dirt"], out, bevel=0)

    rnd = random.Random(3)
    for i in range(7):
        x = left + 0.4 + i * (width - 0.8) / 6
        r = rnd.uniform(1.2, 1.9)
        hill = sphere(f"outside-hill{i}", r, (x, y1 - 0.05, ground - r * 0.55), m["grass_far"], out, segments=20)
        hill.scale = (1.4, 0.12, 1.0)
    for i, (x, s) in enumerate(((-2.4, 1.0), (-1.6, 0.8), (3.9, 1.1), (5.5, 0.9))):
        dy = y1 - 0.45
        cyl(f"outside-trunk{i}", 0.07 * s, 0.6 * s, (x, dy, ground + 0.3 * s), m["wood"], out, verts=10, bevel=0)
        sphere(f"outside-crown{i}", 0.42 * s, (x, dy, ground + 0.8 * s), m["leaf"], out, segments=14)
    barn = pivot("outside-barn", (1.0, y1 - 0.5, ground), out)
    barn.scale = (0.6, 0.6, 0.6)
    box("barn-body", (1.3, 0.8, 0.85), (0, 0, 0.425), m["teal"], barn, bevel=0.02)
    for sgn in (-1, 1):
        box(f"barn-roof{sgn}", (0.82, 0.9, 0.08), (sgn * 0.33, 0, 1.03), m["ink"], barn, rot=(0, sgn * 0.62, 0),
            bevel=0.01)
    box("barn-door", (0.42, 0.04, 0.55), (0, -0.41, 0.275), m["amber"], barn, bevel=0.01)
    for i in range(9):
        x = left + 0.3 + i * (width - 0.6) / 8
        box(f"outside-post{i}", (0.07, 0.07, 0.42), (x, walk_y + 0.4, ground + 0.21), m["wood"], out, bevel=0.01)
    for z in (0.16, 0.33):
        box(f"outside-rail{z}", (width - 0.5, 0.04, 0.05), (cx, walk_y + 0.4, ground + z), m["wood"], out, bevel=0)
    sphere("outside-sun", 0.32, (right - 1.4, y1 - 0.02, ground + 1.35), m["sun_disc"], out, segments=20)
    for i, (x, z) in enumerate(((-1.6, 0.9), (0.9, 1.3), (3.2, 1.0), (-0.4, 1.5), (4.6, 1.2))):
        for j in range(3):
            puff = sphere(f"outside-cloud{i}-{j}", 0.22 + 0.06 * (j == 1), (x + (j - 1) * 0.28, y1 - 0.1, ground + z + 0.06 * (j == 1)),
                          m["cloud"], out, segments=12)
            puff.scale = (1.0, 0.3, 0.8)
    build_sheep(m, out, walk_y, ground)
    build_chicken(m, out, walk_y, ground)


def walk_x():
    return WINDOW["x"] - 0.25 * (WALK_DEPTH + WALL_T)


def build_sheep(m, parent, y, ground):
    sheep = pivot("anim-sheep", (walk_x(), y, ground), parent)
    rnd = random.Random(8)
    for i in range(9):
        loc = (rnd.uniform(-0.25, 0.25), rnd.uniform(-0.14, 0.14), 0.52 + rnd.uniform(-0.08, 0.1))
        sphere(f"sheep-wool{i}", rnd.uniform(0.2, 0.26), loc, m["wool"], sheep, segments=14)
    head = sphere("sheep-head", 0.15, (0.42, 0, 0.62), m["ink"], sheep, segments=14)
    head.scale = (1.25, 0.9, 0.95)
    for sgn in (-1, 1):
        ear = sphere(f"sheep-ear{sgn}", 0.06, (0.36, sgn * 0.15, 0.7), m["ink"], sheep, segments=8)
        ear.scale = (0.6, 1.6, 0.5)
        sphere(f"sheep-eye{sgn}", 0.025, (0.55, sgn * 0.07, 0.67), m["paper"], sheep, segments=8)
    sphere("sheep-tuft", 0.1, (0.38, 0, 0.76), m["wool"], sheep, segments=10)
    for i, (x, sy) in enumerate(((0.2, -1), (0.2, 1), (-0.2, -1), (-0.2, 1))):
        leg = pivot(f"anim-sheep-leg{i}", (x, sy * 0.1, 0.36), sheep)
        cyl(f"sheep-leg{i}", 0.045, 0.36, (0, 0, -0.18), m["ink"], leg, verts=8, bevel=0)


def build_chicken(m, parent, y, ground):
    hen = pivot("anim-chicken", (walk_x(), y + 0.1, ground), parent)
    hen.scale = (1.4, 1.4, 1.4)
    body = sphere("chicken-body", 0.2, (0, 0, 0.36), m["wool"], hen, segments=16)
    body.scale = (1.25, 0.95, 1.0)
    tail = sphere("chicken-tail", 0.12, (-0.24, 0, 0.5), m["wool"], hen, segments=12)
    tail.scale = (0.7, 0.6, 1.2)
    sphere("chicken-head", 0.11, (0.22, 0, 0.62), m["wool"], hen, segments=14)
    box("chicken-beak", (0.09, 0.05, 0.04), (0.34, 0, 0.61), m["amber"], hen, bevel=0.01)
    box("chicken-comb", (0.12, 0.03, 0.07), (0.22, 0, 0.74), m["amber"], hen, bevel=0.01)
    for sgn in (-1, 1):
        sphere(f"chicken-eye{sgn}", 0.018, (0.29, sgn * 0.075, 0.65), m["ink"], hen, segments=8)
    for i, sy in enumerate((-1, 1)):
        leg = pivot(f"anim-chicken-leg{i}", (0, sy * 0.07, 0.2), hen)
        cyl(f"chicken-leg{i}", 0.018, 0.2, (0, 0, -0.1), m["amber"], leg, verts=6, bevel=0)
        box(f"chicken-foot{i}", (0.09, 0.05, 0.015), (0.03, 0, -0.2), m["amber"], leg, bevel=0)


def build_back_decor(m, g):
    y = ROOM["back"]
    px, pz, pw, ph = -2.7, 1.75, 3.8, 2.5
    box("peg-board", (pw, 0.06, ph), (px, y - 0.03, pz), m["wood"], g, bevel=0.01)
    holes = [Vector((px - pw / 2 + 0.25 + i * 0.3, y - 0.062, pz - ph / 2 + 0.2 + j * 0.3))
             for i in range(int((pw - 0.3) / 0.3) + 1) for j in range(int((ph - 0.2) / 0.3) + 1)]
    dots("peg-holes", holes, 0.025, 0.01, m["quiet"], g)
    box("peg-hammer-handle", (0.09, 0.07, 0.85), (-4.15, y - 0.12, 1.65), m["wood"], g, bevel=0.02)
    box("peg-hammer-head", (0.42, 0.13, 0.13), (-4.15, y - 0.12, 2.1), m["steel"], g, bevel=0.02)
    box("peg-wrench", (0.08, 0.03, 0.75), (-3.7, y - 0.1, 1.7), m["steel"], g, bevel=0.01)
    torus("peg-wrench-ring", 0.08, 0.025, (-3.7, y - 0.1, 2.12), m["steel"], g, rot=(math.pi / 2, 0, 0))
    for i, mat in enumerate(("amber", "teal", "ink")):
        x = -3.25 + i * 0.22
        cyl(f"peg-driver{i}", 0.045, 0.3, (x, y - 0.12, 2.15), m[mat], g, verts=12)
        cyl(f"peg-driver{i}-shaft", 0.012, 0.4, (x, y - 0.12, 1.8), m["steel"], g, verts=8, bevel=0)
    torus("peg-cable", 0.26, 0.04, (-2.2, y - 0.12, 2.05), m["ink"], g, rot=(math.pi / 2, 0, 0))
    torus("peg-cable2", 0.22, 0.04, (-2.15, y - 0.14, 2.0), m["ink"], g, rot=(math.pi / 2, 0.2, 0))
    box("peg-ruler", (0.1, 0.02, 1.1), (-1.6, y - 0.1, 1.55), m["amber"], g, bevel=0)
    cyl("peg-tape", 0.16, 0.12, (-1.25, y - 0.12, 2.3), m["amber"], g, rot=(math.pi / 2, 0, 0), verts=20)
    box("peg-shelf", (1.6, 0.35, 0.06), (-3.6, y - 0.18, 0.75), m["wood"], g, bevel=0.01)
    for i, (mat, r, hgt) in enumerate((("teal", 0.12, 0.3), ("amber", 0.1, 0.24), ("quiet", 0.13, 0.36))):
        cyl(f"peg-jar{i}", r, hgt, (-4.1 + i * 0.45, y - 0.18, 0.78 + hgt / 2), m[mat], g, verts=16)

    wx, wz, ww, wh = WINDOW["x"], WINDOW["z"], WINDOW["w"], WINDOW["h"]
    build_outside(m, g)
    for name, size, loc in (
        ("top", (ww + 0.16, 0.12, 0.12), (wx, y - 0.06, wz + wh / 2)),
        ("bottom", (ww + 0.3, 0.22, 0.12), (wx, y - 0.11, wz - wh / 2)),
        ("left", (0.12, 0.12, wh), (wx - ww / 2, y - 0.06, wz)),
        ("right", (0.12, 0.12, wh), (wx + ww / 2, y - 0.06, wz)),
        ("mid-v", (0.06, 0.08, wh), (wx, y - 0.05, wz)),
        ("mid-h", (ww, 0.08, 0.06), (wx, y - 0.05, wz)),
    ):
        box(f"window-frame-{name}", size, loc, m["ink"], g, bevel=0.01)
    cyl("window-pot", 0.12, 0.2, (wx + 0.9, y - 0.12, wz - wh / 2 + 0.16), m["amber"], g, verts=16)
    sphere("window-succulent", 0.13, (wx + 0.9, y - 0.12, wz - wh / 2 + 0.32), m["leaf"], g, segments=12)

    cx, cz = 6.4, 2.25
    cyl("clock-face", 0.48, 0.05, (cx, y - 0.03, cz), m["paper"], g, rot=(math.pi / 2, 0, 0), verts=40, bevel=0)
    torus("clock-rim", 0.48, 0.05, (cx, y - 0.06, cz), m["ink"], g, rot=(math.pi / 2, 0, 0))
    ticks = [Vector((cx + 0.38 * math.cos(a), y - 0.065, cz + 0.38 * math.sin(a)))
             for a in (k * math.pi / 6 for k in range(12))]
    dots("clock-ticks", ticks, 0.025, 0.01, m["ink"], g)
    hour = pivot("anim-clock-hour", (cx, y - 0.08, cz), g)
    box("clock-hour-hand", (0.05, 0.015, 0.24), (0, 0, 0.1), m["ink"], hour, bevel=0)
    minute = pivot("anim-clock-minute", (cx, y - 0.095, cz), g)
    box("clock-minute-hand", (0.035, 0.015, 0.36), (0, 0, 0.16), m["amber"], minute, bevel=0)
    sphere("clock-pin", 0.03, (cx, y - 0.11, cz), m["ink"], g, segments=10)

    box("chest-body", (1.7, 0.95, 2.3), (6.3, y - 0.55, FLOOR_Z + 0.25 + 1.15), m["teal"], g, bevel=0.03)
    for i in range(5):
        z = FLOOR_Z + 0.55 + i * 0.42
        box(f"chest-drawer{i}", (1.55, 0.04, 0.34), (6.3, y - 1.04, z), m["teal_light"], g, bevel=0.01)
        box(f"chest-pull{i}", (0.6, 0.05, 0.05), (6.3, y - 1.08, z + 0.08), m["amber"], g, bevel=0.01)
    for x in (5.6, 7.0):
        cyl(f"chest-wheel{x}", 0.11, 0.08, (x, y - 0.55, FLOOR_Z + 0.11), m["ink"], g, rot=(math.pi / 2, 0, 0), verts=14)
    box("chest-toolbox", (1.0, 0.5, 0.4), (6.2, y - 0.55, FLOOR_Z + 2.75), m["amber"], g, bevel=0.03)
    box("chest-toolbox-handle", (0.5, 0.06, 0.08), (6.2, y - 0.55, FLOOR_Z + 3.0), m["ink"], g, bevel=0.01)


def build_left_decor(m, g):
    x = ROOM["left"]
    sy, sw, sd = -3.9, 2.2, 0.75
    for yy in (sy - sw / 2 + 0.05, sy + sw / 2 - 0.05):
        for xx in (x + 0.05, x + sd - 0.05):
            box(f"rack-post{yy}{xx}", (0.06, 0.06, 5.4), (xx, yy, FLOOR_Z + 2.7), m["steel"], g, bevel=0)
    rnd = random.Random(11)
    for k, z in enumerate((FLOOR_Z + 0.3, FLOOR_Z + 1.6, FLOOR_Z + 2.9, FLOOR_Z + 4.2, FLOOR_Z + 5.35)):
        box(f"rack-shelf{k}", (sd, sw, 0.05), (x + sd / 2, sy, z), m["steel"], g, bevel=0)
        if k == 4:
            continue
        yy = sy - sw / 2 + 0.2
        while yy < sy + sw / 2 - 0.3:
            kind = rnd.choice(("box", "box", "bin", "can"))
            if kind == "can":
                r = 0.16
                cyl(f"rack-can{k}-{round(yy, 2)}", r, 0.38, (x + sd / 2, yy + r, z + 0.215), m[rnd.choice(("amber", "quiet", "teal"))], g, verts=16)
                yy += 2 * r + 0.1
            else:
                bw = rnd.uniform(0.45, 0.7)
                bh = rnd.uniform(0.4, 0.75) if kind == "box" else 0.45
                mat = m["cardboard"] if kind == "box" else m[rnd.choice(("teal", "teal_light", "amber"))]
                box(f"rack-{kind}{k}-{round(yy, 2)}", (sd * 0.85, bw, bh), (x + sd / 2, yy + bw / 2, z + 0.025 + bh / 2), mat, g, bevel=0.015)
                yy += bw + 0.08
    build_bookshelf(m, g)
    build_gallery(m, g)


BOOKSHELF = {"y": -1.45, "w": 2.3, "d": 0.45, "levels": (0.55, 1.55)}
FEATURED_BOOKS = {(0, 4): "book-trec", (1, 3): "book-router"}
FILLER_BOOK_MATS = ("ink", "quiet", "teal", "teal_light", "sage", "paper", "cardboard")


def build_bookshelf(m, g):
    x = ROOM["left"]
    cy, w, d, levels = (BOOKSHELF[k] for k in ("y", "w", "d", "levels"))
    shelf = pivot("bookshelf", (0, 0, 0), g)
    for k, z in enumerate(levels):
        box(f"bookshelf-board{k}", (d, w, 0.06), (x + d / 2, cy, z), m["wood"], shelf, bevel=0.01)
    bottom, top = levels[0] - 0.03, levels[-1] + 0.62
    for side in (-1, 1):
        box(f"bookshelf-side{side}", (d, 0.06, top - bottom), (x + d / 2, cy + side * (w / 2 - 0.03), (top + bottom) / 2),
            m["wood"], shelf, bevel=0.01)
    rnd = random.Random(21)
    for k, z in enumerate(levels):
        yy = cy - w / 2 + 0.1
        i = 0
        while yy < cy + w / 2 - 0.25:
            key = FEATURED_BOOKS.get((k, i))
            thick = 0.17 if key else rnd.uniform(0.08, 0.15)
            hgt = 0.5 if key else rnd.uniform(0.32, 0.46)
            depth = 0.36 if key else rnd.uniform(0.27, 0.35)
            parent = pivot(f"item-{key}", (0, 0, 0), shelf) if key else shelf
            mat = m["amber"] if key else m[rnd.choice(FILLER_BOOK_MATS)]
            bx = x + 0.04 + depth / 2
            by = yy + thick / 2
            bz = z + 0.03 + hgt / 2
            box(f"book{k}-{i}", (depth, thick, hgt), (bx, by, bz), mat, parent, bevel=0.008)
            if key:
                for j, dz in enumerate((0.16, -0.12)):
                    box(f"{key}-band{j}", (0.01, thick * 0.92, 0.035), (bx + depth / 2 + 0.004, by, bz + dz), m["ink"], parent,
                        bevel=0)
            yy += thick + 0.012
            i += 1


PHOTOS = (
    ("soup-kitchen", 0.55, 1.5, 1.2, 1.6),
    ("sock-drive-sandwiches", 1.95, 2.05, 1.0, 0.75),
    ("sock-drive-handout", 1.95, 1.0, 1.0, 0.844),
)


def build_gallery(m, g):
    x = ROOM["left"]
    gallery = pivot("gallery", (0, 0, 0), g)
    for name, y, z, w, h in PHOTOS:
        item = pivot(f"item-photo-{name}", (0, 0, 0), gallery)
        box(f"frame-{name}", (0.05, w + 0.22, h + 0.22), (x + 0.025, y, z), m["ink"], item, bevel=0.01)
        box(f"mat-{name}", (0.02, w + 0.12, h + 0.12), (x + 0.055, y, z), m["paper"], item, bevel=0)
        bpy.ops.mesh.primitive_plane_add(size=1, location=(x + 0.07, y, z), rotation=(0, math.pi / 2, 0))
        plane = bpy.context.object
        plane.name = f"photo-{name}"
        plane.scale = (h, w, 1)
        bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
        finish(plane, m["paper"], item, 0)


def build_phone_corner(m, g):
    y = ROOM["back"]
    x = 4.95
    corner = pivot("phone-corner", (0, 0, 0), g)
    box("phone-body", (0.42, 0.14, 0.62), (x, y - 0.07, 1.25), m["teal"], corner, bevel=0.03)
    cyl("phone-dial", 0.15, 0.03, (x, y - 0.155, 1.32), m["paper"], corner, rot=(math.pi / 2, 0, 0), verts=28, bevel=0)
    torus("phone-dial-ring", 0.1, 0.018, (x, y - 0.175, 1.32), m["ink"], corner, rot=(math.pi / 2, 0, 0))
    box("phone-handset", (0.1, 0.1, 0.56), (x - 0.29, y - 0.12, 1.25), m["ink"], corner, bevel=0.04)
    for i, dz in enumerate((0.25, -0.25)):
        cyl(f"phone-handset-cup{i}", 0.08, 0.08, (x - 0.29, y - 0.17, 1.25 + dz), m["ink"], corner,
            rot=(math.pi / 2, 0, 0), verts=16)
    for i in range(9):
        torus(f"phone-cord{i}", 0.035, 0.01, (x - 0.29, y - 0.12, 0.92 - i * 0.045), m["ink"], corner)
    box("phone-shelf", (0.72, 0.36, 0.05), (x, y - 0.18, 0.3), m["wood"], corner, bevel=0.01)
    for sgn in (-1, 1):
        box(f"phone-bracket{sgn}", (0.04, 0.3, 0.2), (x + sgn * 0.28, y - 0.16, 0.18), m["steel"], corner, bevel=0)
    book = pivot("item-phonebook", (0, 0, 0), corner)
    box("phonebook-pages", (0.54, 0.3, 0.12), (x + 0.01, y - 0.19, 0.385), m["paper"], book, bevel=0.01)
    box("phonebook-cover", (0.58, 0.32, 0.025), (x, y - 0.19, 0.455), m["amber"], book, bevel=0.008)
    box("phonebook-spine", (0.025, 0.32, 0.15), (x - 0.29, y - 0.19, 0.39), m["amber"], book, bevel=0.008)
    box("phonebook-mark", (0.16, 0.1, 0.008), (x + 0.1, y - 0.19, 0.471), m["ink"], book, bevel=0.003)


def build_floor_props(m, room):
    plant = pivot("plant-root", (5.0, -4.1, FLOOR_Z), room)
    cyl("plant-pot", 0.42, 0.75, (0, 0, 0.375), m["amber"], plant, verts=24, bevel=0.03)
    cyl("plant-soil", 0.38, 0.04, (0, 0, 0.74), m["ink"], plant, verts=24, bevel=0)
    sway = pivot("anim-plant", (0, 0, 0.75), plant)
    rnd = random.Random(5)
    for i in range(9):
        a = i * 2 * math.pi / 9 + rnd.uniform(-0.2, 0.2)
        tilt = rnd.uniform(0.3, 0.75)
        length = rnd.uniform(1.1, 1.7)
        direction = Vector((math.sin(tilt) * math.cos(a), math.sin(tilt) * math.sin(a), math.cos(tilt)))
        leaf = cyl(f"plant-leaf{i}", 0.13, length, direction * (length / 2), m["leaf"], sway, verts=8, bevel=0)
        leaf.scale = (1.0, 0.35, 1.0)
        leaf.rotation_euler = direction.to_track_quat("Z", "Y").to_euler()
    stool = pivot("stool", (2.4, -3.6, FLOOR_Z), room)
    cyl("stool-seat", 0.55, 0.14, (0, 0, 2.2), m["ink"], stool, verts=28, bevel=0.04)
    cyl("stool-cushion", 0.5, 0.08, (0, 0, 2.31), m["amber"], stool, verts=28, bevel=0.03)
    for i in range(3):
        a = i * 2 * math.pi / 3
        top = Vector((0.3 * math.cos(a), 0.3 * math.sin(a), 2.15))
        foot = Vector((0.55 * math.cos(a), 0.55 * math.sin(a), 0))
        rod(f"stool-leg{i}", foot, top, 0.045, m["steel"], stool)
    torus("stool-ring", 0.45, 0.03, (0, 0, 0.8), m["steel"], stool)
    build_portrait(m, pivot("portrait", (0, 0, 2.35), stool, rot=(0, 0, PORTRAIT_FACING)))
    for i, (x, y, w, d, h, r) in enumerate(((7.0, -2.4, 1.2, 1.0, 0.9, 0.1), (7.1, -2.35, 0.9, 0.8, 0.7, -0.15),
                                             (6.9, -3.7, 1.0, 0.9, 0.8, 0.3))):
        z = FLOOR_Z + h / 2 + (0.9 if i == 1 else 0)
        box(f"floor-box{i}", (w, d, h), (x, y, z), m["cardboard"], room, rot=(0, 0, r), bevel=0.015)
    torus("floor-cord", 0.38, 0.05, (-3.2, -3.4, FLOOR_Z + 0.05), m["ink"], room)
    torus("floor-cord2", 0.3, 0.05, (-3.15, -3.35, FLOOR_Z + 0.12), m["ink"], room, rot=(0.1, 0.05, 0))
    box("floor-mat", (8.2, 5.4, 0.03), (0, 0, FLOOR_Z + 0.015), m["quiet"], room, bevel=0.01)


PORTRAIT_FACING = 0.985
PORTRAIT_LEAN = math.radians(-10)
PORTRAIT_BOOKS = (
    ("ink", 0.66, 0.5, 0.11, 0.06),
    ("teal", 0.6, 0.46, 0.1, -0.07),
    ("amber", 0.56, 0.44, 0.09, 0.05),
)


def build_book(name, cover, size, z, spin, m, parent):
    width, depth, height = size
    book = pivot(name, (0, 0, z), parent, rot=(0, 0, spin))
    board = 0.016
    for label, board_z in (("back", board / 2), ("front", height - board / 2)):
        box(f"{name}-{label}", (width, depth, board), (0, 0, board_z), cover, book, bevel=0.005)
    box(f"{name}-spine", (0.02, depth, height), (-width / 2 + 0.01, 0, height / 2), cover, book, bevel=0.005)
    box(f"{name}-pages", (width - 0.04, depth - 0.03, height - 2 * board), (0.005, 0, height / 2), m["paper"], book,
        bevel=0)


def build_mortarboard(m, cap):
    cyl("portrait-cap-crown", 0.1, 0.07, (0, 0, 0), m["ink"], cap, verts=20, bevel=0.008)
    box("portrait-cap-board", (0.3, 0.3, 0.018), (0, 0, 0.044), m["ink"], cap, bevel=0.004)
    cyl("portrait-cap-button", 0.018, 0.012, (0, 0, 0.058), m["amber"], cap, verts=12, bevel=0)
    edge = Vector((0.15, -0.09, 0.056))
    rod("portrait-cap-cord", (0, 0, 0.058), edge, 0.006, m["amber"], cap)
    rod("portrait-cap-drop", edge, edge + Vector((0, 0, -0.11)), 0.006, m["amber"], cap)
    cyl("portrait-cap-tassel", 0.016, 0.08, edge + Vector((0, 0, -0.14)), m["amber"], cap, verts=10, bevel=0)


def build_portrait(m, portrait):
    top = 0.0
    for i, (cover, width, depth, height, spin) in enumerate(PORTRAIT_BOOKS):
        build_book(f"portrait-book{i}", m[cover], (width, depth, height), top, spin, m, portrait)
        top += height
    stand = pivot("portrait-stand", (-0.03, -0.02, top), portrait, rot=(PORTRAIT_LEAN, 0, 0))
    box("portrait-frame", (0.44, 0.035, 0.46), (0, 0, 0.23), m["ink"], stand, bevel=0.01)
    box("portrait-mat", (0.38, 0.006, 0.4), (0, -0.019, 0.23), m["paper"], stand, bevel=0)
    bpy.ops.mesh.primitive_plane_add(size=1, location=(0, -0.026, 0.23), rotation=(math.pi / 2, 0, 0))
    photo = bpy.context.object
    photo.name = "photo-avatar"
    photo.scale = (0.33, 0.33, 1)
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    finish(photo, m["paper"], stand, 0)
    box("portrait-strut", (0.07, 0.015, 0.34), (0, 0.092, 0.177), m["ink"], stand, rot=(math.radians(26), 0, 0),
        bevel=0.004)
    build_mortarboard(m, pivot("portrait-cap", (0.19, 0.0, 0.478), stand, rot=(0.2, 0.42, 0.3)))



def build_room(m):
    room = pivot("room", (0, 0, 0))
    left, right, back, front = (ROOM[k] for k in ("left", "right", "back", "front"))
    cx, cy = (left + right) / 2, (back + front) / 2
    box("room-floor", (right - left + 2 * WALL_T, back - front + 2 * WALL_T, 0.3), (cx, cy, FLOOR_Z - 0.15),
        m["floor"], room, bevel=0.03)
    box("room-base", (right - left + 2 * WALL_T, back - front + 2 * WALL_T, 0.5), (cx, cy, FLOOR_Z - 0.55),
        m["ink"], room, bevel=0.03)
    walls = {side: build_wall(m, room, side) for side in ("back", "front", "left", "right")}
    build_back_decor(m, walls["back"])
    build_phone_corner(m, walls["back"])
    build_left_decor(m, walls["left"])
    build_floor_props(m, room)
    return walls


def camera_side_walls(walls):
    return [walls["front"], walls["right"]]


def build():
    m = mats()
    build_desk(m)
    for slug, xy in PROJECTS:
        BUILDERS[slug](m, group(slug, xy))
    build_extras(m)
    build_bench(m)
    return build_room(m)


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


def texture_portrait_for_renders():
    photo = bpy.data.objects["photo-avatar"]
    printed = bpy.data.materials.new("avatar-print")
    printed.use_nodes = True
    nodes, links = printed.node_tree.nodes, printed.node_tree.links
    image = nodes.new("ShaderNodeTexImage")
    image.image = bpy.data.images.load(AVATAR_IMAGE, check_existing=True)
    shader = nodes["Principled BSDF"]
    shader.inputs["Roughness"].default_value = 0.9
    links.new(image.outputs["Color"], shader.inputs["Base Color"])
    photo.data.materials.clear()
    photo.data.materials.append(printed)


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


def save_for_pc(scene, folder):
    os.makedirs(folder, exist_ok=True)
    setup_render(scene, 1800, 1100)
    poster = camera(scene, (0, -0.15, 0.3), 12.2, lens=50)
    scene.frame_start = scene.frame_end = scene.frame_current = 1
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(folder, "poster.blend"), copy=True)
    bpy.data.objects.remove(poster)
    setup_render(scene, 960, 720)
    for frame, (slug, _) in enumerate(PROJECTS, start=1):
        cam = camera(scene, focus_point(slug), 4.2, lens=55)
        cam.name = f"cam-{slug}"
        scene.timeline_markers.new(slug, frame=frame).camera = cam
    scene.frame_start, scene.frame_end = 1, len(PROJECTS)
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(folder, "closeups.blend"), copy=True)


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
        export_vertex_color="NONE",
        export_attributes=True,
        export_draco_generic_quantization=GLB_LIGHT_BITS,
        export_draco_mesh_compression_enable=True,
        export_draco_mesh_compression_level=7,
    )


def main():
    os.makedirs(OUT, exist_ok=True)
    reset()
    walls = build()
    for g in walls.values():
        for obj in g.children_recursive:
            obj.visible_shadow = False
    scene = bpy.context.scene
    setup_lights(scene)
    bpy.ops.wm.save_as_mainfile(filepath=BLEND)
    if "glb" in ARGS or not ARGS:
        sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
        import lightbake
        lightbake.bake_lighting(scene)
        export_glb(os.environ.get("DIORAMA_GLB", os.path.join(OUT, "diorama.glb")))
    for g in camera_side_walls(walls):
        for obj in g.children_recursive:
            obj.hide_render = True
    for obj in [bpy.data.objects["anim-chicken"], *bpy.data.objects["anim-chicken"].children_recursive]:
        obj.hide_render = True
    if ARGS != ["glb"]:
        texture_portrait_for_renders()
    if "pc" in ARGS:
        save_for_pc(scene, os.environ.get("DIORAMA_PC_DIR", os.path.expanduser("~/.cache/personal-website-render")))
        return
    if "poster" in ARGS or not ARGS:
        render_poster(scene, os.path.join(OUT, "poster.webp"))
    if "closeups" in ARGS or not ARGS:
        render_closeups(scene)


if __name__ == "__main__":
    main()
