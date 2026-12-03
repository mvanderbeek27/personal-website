import math
import os
import random
import sys

import bpy
from mathutils import Euler, Matrix, Vector

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)

import diorama  # noqa: E402

OUT = os.path.join(diorama.ROOT, "public", "diorama")
CACHE = os.path.expanduser("~/.cache/personal-website-minimax")
BLEND = os.path.join(CACHE, "minimax.blend")
ARGS = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
FPS = 24

COLORS = {
    "skin": "#EDC4A4",
    "blush": "#E8AC94",
    "hair": "#3B2A22",
    "sweater": diorama.PALETTE["teal"],
    "rib": "#26595C",
    "trousers": "#3F4B55",
    "shoe": diorama.PALETTE["ink"],
    "sole": diorama.PALETTE["paper"],
    "eye": "#1E1A18",
}

HIP_Z = 0.17
SHOULDER = (0.088, 0.0, 0.335)
NECK_Z = 0.36
HEAD_C = (0.0, -0.005, 0.47)
HEAD_R = 0.118
LEG_X = 0.042
ARM_LEN = 0.14
LEG_LEN = 0.14

BONES = {
    "root": ((0, 0, 0), (0, 0, 0.08), None),
    "hips": ((0, 0, HIP_Z), (0, 0, 0.23), "root"),
    "spine": ((0, 0, 0.23), (0, 0, NECK_Z), "hips"),
    "head": ((0, 0, NECK_Z), (0, 0, 0.55), "spine"),
    "arm.L": (SHOULDER, (SHOULDER[0] + 0.012, 0, SHOULDER[2] - ARM_LEN), "spine"),
    "arm.R": ((-SHOULDER[0], 0, SHOULDER[2]), (-SHOULDER[0] - 0.012, 0, SHOULDER[2] - ARM_LEN), "spine"),
    "leg.L": ((LEG_X, 0, HIP_Z), (LEG_X, 0, HIP_Z - LEG_LEN), "hips"),
    "leg.R": ((-LEG_X, 0, HIP_Z), (-LEG_X, 0, HIP_Z - LEG_LEN), "hips"),
}


def mats():
    m = {k: diorama.material(f"mm-{k}", c, 0.62) for k, c in COLORS.items()}
    m["eye"] = diorama.material("mm-eye-gloss", COLORS["eye"], 0.25)
    return m


def blob(name, r, loc, mat, scale=(1, 1, 1), rot=(0, 0, 0), segments=20):
    obj = diorama.sphere(name, r, loc, mat, segments=segments)
    obj.scale = scale
    obj.rotation_euler = rot
    for poly in obj.data.polygons:
        poly.use_smooth = True
    return obj


def capsule(name, r, a, b, mat, verts=16):
    a, b = Vector(a), Vector(b)
    d = b - a
    obj = diorama.cyl(name, r, d.length, (a + b) / 2, mat, verts=verts, bevel=0)
    obj.rotation_euler = d.to_track_quat("Z", "Y").to_euler()
    bevel = obj.modifiers.new("round", "BEVEL")
    bevel.width = r * 0.9
    bevel.segments = 4
    for poly in obj.data.polygons:
        poly.use_smooth = True
    return obj


def ring(name, major, minor, z, mat, y=0.0, x=0.0, sx=1.0, sy=1.0):
    obj = diorama.torus(name, major, minor, (x, y, z), mat)
    obj.scale = (sx, sy, 1)
    for poly in obj.data.polygons:
        poly.use_smooth = True
    return obj


def smile(mat):
    curve = bpy.data.curves.new("mm-smile", "CURVE")
    curve.dimensions = "3D"
    curve.bevel_depth = 0.0042
    curve.bevel_resolution = 2
    spline = curve.splines.new("POLY")
    n = 9
    spline.points.add(n - 1)
    cx, cz = HEAD_C[0], HEAD_C[2] - 0.045
    for i in range(n):
        a = math.radians(-35 + 70 * i / (n - 1))
        x = cx + 0.044 * math.sin(a)
        z = cz - 0.017 * math.cos(a) + 0.017
        y = HEAD_C[1] - math.sqrt(max(HEAD_R ** 2 - x ** 2 - (z - HEAD_C[2]) ** 2, 0)) * 0.97 + 0.004
        spline.points[i].co = (x, y, z, 1)
    obj = bpy.data.objects.new("mm-smile", curve)
    bpy.context.collection.objects.link(obj)
    obj.data.materials.append(mat)
    bpy.ops.object.select_all(action="DESELECT")
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.convert(target="MESH")
    return bpy.context.object


def on_face(u, v, inset=0.0):
    x = HEAD_C[0] + HEAD_R * math.sin(u) * math.cos(v)
    z = HEAD_C[2] + HEAD_R * math.sin(v)
    y = HEAD_C[1] - HEAD_R * math.cos(u) * math.cos(v)
    n = (Vector((x, y, z)) - Vector(HEAD_C)).normalized()
    return Vector((x, y, z)) - n * inset, n


def build_head(m):
    parts = []
    head = blob("mm-head", HEAD_R, HEAD_C, m["skin"], scale=(1.0, 0.94, 1.04), segments=32)
    parts.append(head)
    for side in (-1, 1):
        parts.append(blob(f"mm-ear{side}", 0.026, (side * 0.113, HEAD_C[1] + 0.008, HEAD_C[2] - 0.005),
                          m["skin"], scale=(0.55, 0.85, 1.0)))
        eye, n = on_face(math.radians(19) * side, math.radians(4), 0.004)
        parts.append(blob(f"mm-eye{side}", 0.0135, eye, m["eye"], scale=(1.0, 0.6, 1.25),
                          rot=n.to_track_quat("-Y", "Z").to_euler()))
        brow, n = on_face(math.radians(22) * side, math.radians(21), -0.002)
        parts.append(blob(f"mm-brow{side}", 0.022, brow, m["hair"], scale=(1.0, 0.35, 0.32),
                          rot=(0, side * math.radians(-6), side * math.radians(7))))
        cheek, n = on_face(math.radians(30) * side, math.radians(-18), 0.006)
        parts.append(blob(f"mm-cheek{side}", 0.018, cheek, m["blush"], scale=(1.0, 0.4, 0.7)))
    nose, n = on_face(0, math.radians(-8), 0.005)
    parts.append(blob("mm-nose", 0.014, nose, m["skin"], scale=(0.85, 0.8, 1.1)))
    parts.append(smile(m["eye"]))
    parts += build_hair(m)
    return parts


def build_hair(m):
    rng = random.Random(27)
    c = Vector(HEAD_C) + Vector((0, 0.016, 0.022))
    radii = Vector((1.02, 0.98, 0.92)) * HEAD_R * 1.04
    parts = [blob("mm-hair-cap", 1.0, c, m["hair"], scale=tuple(radii), segments=28)]
    clumps = []
    for ring_lat, count in ((84, 4), (68, 9), (52, 13), (36, 15), (22, 13)):
        for i in range(count):
            yaw = 2 * math.pi * (i + rng.uniform(-0.3, 0.3)) / count + ring_lat
            clumps.append((yaw, math.radians(ring_lat + rng.uniform(-5, 5))))
    down = Vector((0, 0, -1))
    for i, (yaw, lat) in enumerate(clumps):
        n = Vector((math.sin(yaw) * math.cos(lat), math.cos(yaw) * math.cos(lat), math.sin(lat)))
        front = n.y < -0.25
        if front and lat < math.radians(42):
            continue
        base = c + Vector((n.x * radii.x, n.y * radii.y, n.z * radii.z)) * 0.97
        flow = down - n * n.dot(down)
        if flow.length < 0.2:
            flow = Vector((rng.uniform(-1, 1), 0.6, 0)) - n * 0.5
        flow.normalize()
        if front:
            flow = (flow + Vector((math.copysign(0.6, n.x), 0, 0))).normalized()
        flow.rotate(Matrix.Rotation(rng.uniform(-0.45, 0.45), 3, n))
        lift = 0.75 if lat > math.radians(60) and rng.random() < 0.5 else 0.22
        tip = (flow + n * lift).normalized()
        rot = tip.to_track_quat("Z", "Y").to_euler()
        length = 0.052 * rng.uniform(0.85, 1.15)
        parts.append(blob(f"mm-hair{i}", length, base + tip * length * 0.55, m["hair"],
                          scale=(0.5, 0.3, 1.0), rot=rot, segments=12))
    return parts


def build_body(m):
    torso = blob("mm-torso", 0.1, (0, 0, 0.272), m["sweater"], scale=(1.0, 0.78, 1.0), segments=28)
    hem = ring("mm-hem", 0.064, 0.011, 0.196, m["rib"], sy=0.8)
    collar = ring("mm-collar", 0.04, 0.011, NECK_Z - 0.008, m["rib"], sy=0.9)
    neck = diorama.cyl("mm-neck", 0.03, 0.05, (0, 0, NECK_Z + 0.01), m["skin"], verts=16, bevel=0)
    pelvis = blob("mm-pelvis", 0.072, (0, 0, HIP_Z + 0.008), m["trousers"], scale=(1.0, 0.8, 0.55))
    return [torso, hem, neck, pelvis], [collar]


def build_arm(m, side):
    sx, _, sz = SHOULDER
    x = side * sx
    tip_x = x + side * 0.012
    sleeve = capsule(f"mm-sleeve{side}", 0.03, (x, 0, sz + 0.005), (tip_x, 0, sz - ARM_LEN + 0.03), m["sweater"])
    cuff = ring(f"mm-cuff{side}", 0.024, 0.008, sz - ARM_LEN + 0.025, m["rib"], x=tip_x)
    hand = blob(f"mm-hand{side}", 0.029, (tip_x, -0.002, sz - ARM_LEN - 0.002), m["skin"], scale=(0.85, 0.75, 1.0))
    thumb = blob(f"mm-thumb{side}", 0.011, (tip_x - side * 0.004, -0.024, sz - ARM_LEN + 0.006), m["skin"],
                 scale=(1.0, 1.0, 1.5))
    return [sleeve, cuff, hand, thumb]


def build_leg(m, side):
    x = side * LEG_X
    leg = capsule(f"mm-leg{side}", 0.033, (x, 0, HIP_Z), (x, 0, 0.045), m["trousers"])
    shoe = blob(f"mm-shoe{side}", 0.04, (x, -0.016, 0.026), m["shoe"], scale=(0.9, 1.35, 0.6))
    sole = blob(f"mm-sole{side}", 0.04, (x, -0.014, 0.01), m["sole"], scale=(0.86, 1.28, 0.2))
    return [leg, shoe, sole]


def build_armature():
    arm = bpy.data.armatures.new("minimax-rig")
    rig = bpy.data.objects.new("minimax", arm)
    bpy.context.collection.objects.link(rig)
    bpy.context.view_layer.objects.active = rig
    bpy.ops.object.mode_set(mode="EDIT")
    for name, (head, tail, parent) in BONES.items():
        b = arm.edit_bones.new(name)
        b.head, b.tail = head, tail
        b.roll = 0
        if parent:
            b.parent = arm.edit_bones[parent]
    bpy.ops.object.mode_set(mode="OBJECT")
    for pb in rig.pose.bones:
        pb.rotation_mode = "XYZ"
    return rig


def attach(rig, objs, bone):
    for obj in objs:
        world = obj.matrix_world.copy()
        obj.parent = rig
        obj.parent_type = "BONE"
        obj.parent_bone = bone
        obj.matrix_world = world


def build_character():
    m = mats()
    rig = build_armature()
    bpy.context.view_layer.update()
    head = build_head(m)
    body, collar = build_body(m)
    attach(rig, head + collar, "head")
    attach(rig, body, "spine")
    for side, suffix in ((1, "L"), (-1, "R")):
        attach(rig, build_arm(m, side), f"arm.{suffix}")
        attach(rig, build_leg(m, side), f"leg.{suffix}")
    for obj in rig.children:
        if obj.name.startswith("mm-hair") and obj.name != "mm-hair-cap":
            continue
        sub = obj.modifiers.new("smooth", "SUBSURF")
        sub.levels = 1
    join_by_bone_and_material(rig)
    return rig


def join_by_bone_and_material(rig):
    buckets = {}
    for obj in list(rig.children):
        bpy.ops.object.select_all(action="DESELECT")
        obj.select_set(True)
        bpy.context.view_layer.objects.active = obj
        bpy.ops.object.convert(target="MESH")
        buckets.setdefault((obj.parent_bone, obj.data.materials[0].name), []).append(obj)
    for (bone, material), objs in buckets.items():
        bpy.ops.object.select_all(action="DESELECT")
        for obj in objs:
            obj.select_set(True)
        bpy.context.view_layer.objects.active = objs[0]
        if len(objs) > 1:
            bpy.ops.object.join()
        joined = bpy.context.view_layer.objects.active
        joined.name = f"mm-{bone}-{material.removeprefix('mm-')}"
        render_only = joined.modifiers.new("render-smooth", "SUBSURF")
        render_only.levels = 0
        render_only.render_levels = 1


def pose(rig, frame, rot, lift):
    for pb in rig.pose.bones:
        pb.rotation_euler = Euler(tuple(math.radians(v) for v in rot.get(pb.name, (0, 0, 0))))
        pb.keyframe_insert("rotation_euler", frame=frame)
    root = rig.pose.bones["root"]
    root.location = (0, lift, 0)
    root.keyframe_insert("location", frame=frame)


def walk_pose(t):
    s = math.sin(2 * math.pi * t)
    bob = abs(math.cos(2 * math.pi * t))
    return {
        "leg.L": (-32 * s, 0, 0),
        "leg.R": (32 * s, 0, 0),
        "arm.L": (28 * s, 0, -6),
        "arm.R": (-28 * s, 0, 6),
        "hips": (0, 6 * s, 0),
        "spine": (4, -9 * s, 0),
        "head": (3, 7 * s, 0),
    }, 0.014 * (1 - bob)


def idle_pose(t):
    b = math.sin(2 * math.pi * t)
    return {
        "spine": (-1.5 * b, 0, 1.2 * math.sin(2 * math.pi * t + 1)),
        "head": (2 * b, 4 * math.sin(2 * math.pi * t + 0.6), -3 * math.sin(2 * math.pi * t)),
        "arm.L": (2 * b, 0, -5 - 2 * b),
        "arm.R": (-2 * b, 0, 5 + 2 * b),
    }, 0.0


def wave_pose(t):
    raise_in = min(1.0, t / 0.18)
    raise_out = min(1.0, (1 - t) / 0.16)
    lift = min(raise_in, raise_out)
    lift = lift * lift * (3 - 2 * lift)
    w = math.sin(2 * math.pi * t * 3.0) * lift
    return {
        "arm.R": (-18 * lift, 0, 128 * lift + 16 * w),
        "arm.L": (0, 0, -6),
        "head": (-6 * lift, -10 * lift, 8 * lift),
        "spine": (0, -5 * lift, 4 * lift),
    }, 0.006 * abs(w)


def point_pose(t):
    b = math.sin(2 * math.pi * t)
    return {
        "arm.R": (-78 + 3 * b, 0, 22),
        "arm.L": (6, 0, -8),
        "head": (6, -14, 0),
        "spine": (-4, -12, 0),
        "hips": (0, -4, 0),
    }, 0.0


def sit_pose(t):
    b = math.sin(2 * math.pi * t)
    k = math.sin(2 * math.pi * t * 2)
    return {
        "leg.L": (-68 + 9 * k, 0, 3),
        "leg.R": (-68 - 9 * k, 0, -3),
        "arm.L": (-22, 0, -14),
        "arm.R": (-22, 0, 14),
        "spine": (-3 + 1.5 * b, 0, 0),
        "head": (4 + 2 * b, 6 * math.sin(2 * math.pi * t + 1), 0),
    }, 0.0


CLIPS = {
    "idle": (idle_pose, 72),
    "walk": (walk_pose, 14),
    "wave": (wave_pose, 48),
    "point": (point_pose, 48),
    "sit": (sit_pose, 72),
}


def animate(rig):
    rig.animation_data_create()
    actions = {}
    for name, (fn, frames) in CLIPS.items():
        action = bpy.data.actions.new(name)
        action.use_fake_user = True
        rig.animation_data.action = action
        for f in range(frames + 1):
            rot, lift = fn(f / frames)
            pose(rig, f + 1, rot, lift)
        actions[name] = action
    rig.animation_data.action = actions["idle"]
    return actions


def walk_speed():
    stride = 2 * LEG_LEN * math.sin(math.radians(32)) * 2
    return stride / (CLIPS["walk"][1] / FPS)


def export(rig):
    bpy.ops.object.select_all(action="DESELECT")
    rig.select_set(True)
    for obj in rig.children:
        obj.select_set(True)
    bpy.context.view_layer.objects.active = rig
    path = os.path.join(OUT, "minimax.glb")
    bpy.ops.export_scene.gltf(
        filepath=path,
        export_format="GLB",
        use_selection=True,
        export_apply=True,
        export_yup=True,
        export_cameras=False,
        export_lights=False,
        export_extras=False,
        export_texcoords=False,
        export_animations=True,
        export_animation_mode="ACTIONS",
        export_force_sampling=True,
        export_frame_step=1,
        export_draco_mesh_compression_enable=True,
        export_draco_mesh_compression_level=7,
    )
    print(f"minimax: wrote {path} ({os.path.getsize(path) // 1024} KB), walk speed {walk_speed():.3f} u/s")


def preview_scene(rig, clip, frames):
    scene = bpy.context.scene
    diorama.setup_lights(scene)
    diorama.setup_render(scene, 900, 900, transparent=False)
    scene.cycles.samples = 64
    scene.render.image_settings.file_format = "PNG"
    floor = diorama.box("floor", (6, 6, 0.1), (0, 0, -0.05), diorama.material("desk_top", diorama.PALETTE["desk_top"], 0.7),
                        bevel=0)
    floor.hide_select = True
    cam_pivot = bpy.data.objects.new("cam-pivot", None)
    scene.collection.objects.link(cam_pivot)
    cam = bpy.data.cameras.new("cam")
    cam.lens = 85
    cam_obj = bpy.data.objects.new("cam", cam)
    scene.collection.objects.link(cam_obj)
    cam_obj.parent = cam_pivot
    cam_obj.location = (0, -2.6, 0.75)
    cam_obj.rotation_euler = (Vector((0, 0, 0.3)) - Vector((0, -2.6, 0.75))).to_track_quat("-Z", "Y").to_euler()
    scene.camera = cam_obj
    scene.render.fps = FPS
    if clip == "poses":
        sheet = bpy.data.actions.new("sheet")
        rig.animation_data.action = sheet
        picks = [("idle", 0.0), ("walk", 0.25), ("walk", 0.75), ("wave", 0.42), ("point", 0.0), ("sit", 0.0)]
        for i, (name, t) in enumerate(picks):
            rot, lift = CLIPS[name][0](t)
            pose(rig, i + 1, rot, lift)
        scene.frame_start, scene.frame_end = 1, len(picks)
        cam_pivot.rotation_euler = (0, 0, math.radians(-40))
        scene.render.resolution_x = scene.render.resolution_y = 600
    elif clip == "turn":
        rig.animation_data.action = bpy.data.actions["idle"]
        scene.frame_start, scene.frame_end = 1, 4
        for i in range(4):
            cam_pivot.rotation_euler = (0, 0, math.radians(-35 + 90 * i))
            cam_pivot.keyframe_insert("rotation_euler", frame=i + 1)
    else:
        rig.animation_data.action = bpy.data.actions[clip]
        cam_pivot.rotation_euler = (0, 0, math.radians(-30))
        scene.frame_start, scene.frame_end = 1, frames
    scene.frame_set(1)


STUDIO = "#DCE4E0"
FIGURES = os.path.join(diorama.ROOT, "src", "assets", "figures")

STILLS = [
    {
        "name": "whiteboard",
        "pose": {"arm.L": (-70, 0, -30), "arm.R": (4, 0, 8), "head": (2, 14, 0), "spine": (2, 8, 0)},
        "yaw": 32,
        "cam": (0.55, -2.1, 0.62),
        "aim": (0.2, 0, 0.36),
    },
    {
        "name": "at-desk",
        "pose": {"leg.L": (-88, 0, 2), "leg.R": (-88, 0, -2), "arm.L": (-58, 0, 10), "arm.R": (-58, 0, -10),
                 "head": (14, 0, 0), "spine": (6, 0, 0)},
        "yaw": 0,
        "drop": 0.035,
        "cam": (1.05, -1.75, 0.8),
        "aim": (0.05, -0.12, 0.25),
    },
    {
        "name": "waving",
        "pose": {"arm.R": (-18, 0, 136), "arm.L": (0, 0, -6), "head": (-4, -8, 6), "spine": (0, -5, 4)},
        "yaw": -12,
        "cam": (0.35, -2.05, 0.5),
        "aim": (0.0, 0, 0.34),
    },
]


def build_easel(m):
    board = diorama.pivot("still-whiteboard", (0.34, -0.12, 0), rot=(0, 0, math.radians(-28)))
    diorama.box("easel-board", (0.36, 0.025, 0.27), (0, 0, 0.48), m["paper"], board, bevel=0.012)
    diorama.box("easel-frame", (0.39, 0.02, 0.3), (0, 0.006, 0.48), m["teal"], board, bevel=0.014)
    for x, y in ((-0.13, -0.03), (0.13, -0.03), (0, 0.12)):
        diorama.rod(f"easel-leg{x}{y}", (x * 0.9, y * 0.3, 0.34), (x, y, 0.0), 0.009, m["teal"], board)
    for i, (x, z, w) in enumerate(((-0.08, 0.53, 0.1), (0.07, 0.56, 0.07), (0.05, 0.44, 0.11), (-0.1, 0.42, 0.05))):
        diorama.box(f"easel-mark{i}", (w, 0.004, 0.012), (x, -0.016, z), m["amber"] if i % 2 == 0 else m["teal"], board,
                    bevel=0)
    return board


def build_workdesk(m):
    desk = diorama.pivot("still-desk", (0, 0, 0))
    diorama.box("mini-desk-top", (0.5, 0.3, 0.025), (0, -0.25, 0.2), m["sage"], desk, bevel=0.01)
    for x in (-0.22, 0.22):
        for y in (-0.37, -0.13):
            diorama.cyl(f"mini-desk-leg{x}{y}", 0.012, 0.19, (x, y, 0.095), m["sage"], desk, verts=12, bevel=0)
    diorama.cyl("mini-stool", 0.07, 0.025, (0, 0.035, 0.125), m["sage"], desk, verts=24, bevel=0.008)
    for a in range(3):
        ang = 2 * math.pi * a / 3
        diorama.cyl(f"mini-stool-leg{a}", 0.008, 0.12, (0.045 * math.cos(ang), 0.035 + 0.045 * math.sin(ang), 0.056),
                    m["sage"], desk, verts=8, bevel=0)
    laptop = diorama.pivot("mini-laptop", (0, -0.22, 0.2125))
    laptop.parent = desk
    diorama.box("laptop-base", (0.16, 0.11, 0.008), (0, 0, 0.004), m["steel"], laptop, bevel=0.003)
    diorama.box("laptop-lid", (0.16, 0.006, 0.105), (0, -0.058, 0.055), m["steel"], laptop, rot=(math.radians(-12), 0, 0),
                bevel=0.003)
    diorama.box("laptop-screen", (0.145, 0.002, 0.09), (0, -0.054, 0.056), m["teal_glow"], laptop,
                rot=(math.radians(-12), 0, 0), bevel=0)
    return desk


def keyed_visibility(obj, frames_on, total):
    for f in range(1, total + 1):
        for o in [obj, *obj.children_recursive]:
            o.hide_render = f not in frames_on
            o.keyframe_insert("hide_render", frame=f)


def stills_scene(rig):
    scene = bpy.context.scene
    m = diorama.mats()
    world = bpy.data.worlds.new("studio")
    world.use_nodes = True
    world.node_tree.nodes["Background"].inputs["Color"].default_value = diorama.rgba(STUDIO)
    world.node_tree.nodes["Background"].inputs["Strength"].default_value = 0.55
    scene.world = world
    key = bpy.data.objects.new("key", bpy.data.lights.new("key", "AREA"))
    key.data.energy = 80
    key.data.size = 1.6
    key.location = (-1.2, -1.4, 2.0)
    key.rotation_euler = (Vector((0, 0, 0.3)) - key.location).to_track_quat("-Z", "Y").to_euler()
    scene.collection.objects.link(key)
    floor_mat = diorama.material("studio-floor", STUDIO, 0.9)
    floor = diorama.box("studio-floor", (12, 12, 0.1), (0, 0, -0.05), floor_mat, bevel=0)
    floor.is_shadow_catcher = True
    diorama.setup_render(scene, 1024, 1024, transparent=True)
    scene.cycles.samples = 128
    scene.view_settings.view_transform = "Standard"
    scene.render.image_settings.file_format = "PNG"
    easel = build_easel(m)
    desk = build_workdesk(m)
    keyed_visibility(easel, {1}, len(STILLS))
    keyed_visibility(desk, {2}, len(STILLS))
    cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam"))
    cam.data.lens = 70
    scene.collection.objects.link(cam)
    scene.camera = cam
    sheet = bpy.data.actions.new("stills")
    rig.animation_data.action = sheet
    for i, still in enumerate(STILLS):
        f = i + 1
        pose(rig, f, still["pose"], 0.0)
        rig.location = (0, 0, -still.get("drop", 0.0))
        rig.rotation_euler = (0, 0, math.radians(still["yaw"]))
        rig.keyframe_insert("location", frame=f)
        rig.keyframe_insert("rotation_euler", frame=f)
        cam.location = still["cam"]
        cam.rotation_euler = (Vector(still["aim"]) - Vector(still["cam"])).to_track_quat("-Z", "Y").to_euler()
        cam.keyframe_insert("location", frame=f)
        cam.keyframe_insert("rotation_euler", frame=f)
    scene.frame_start, scene.frame_end = 1, len(STILLS)
    scene.frame_set(1)
    path = os.path.join(CACHE, "stills.blend")
    bpy.ops.wm.save_as_mainfile(filepath=path)
    print(f"minimax: saved {path}")


def publish_stills(frames_dir):
    from PIL import Image
    for i, still in enumerate(STILLS):
        src = os.path.join(frames_dir, f"frame_{i + 1:04d}.png")
        shot = Image.open(src).convert("RGBA")
        backdrop = Image.new("RGBA", shot.size, STUDIO)
        Image.alpha_composite(backdrop, shot).convert("RGB").save(os.path.join(FIGURES, f"{still['name']}.jpg"), quality=86)


def main():
    os.makedirs(CACHE, exist_ok=True)
    diorama.reset()
    bpy.context.scene.render.fps = FPS
    rig = build_character()
    animate(rig)
    if "glb" in ARGS or not ARGS:
        export(rig)
    if "stills" in ARGS:
        stills_scene(rig)
    if "publish-stills" in ARGS:
        publish_stills(os.path.join(CACHE, "stills"))
    if "preview" in ARGS:
        after = ARGS[ARGS.index("preview") + 1:]
        clip = after[0] if after and (after[0] in CLIPS or after[0] in ("turn", "poses")) else "turn"
        preview_scene(rig, clip, CLIPS.get(clip, (None, 4))[1])
        bpy.ops.wm.save_as_mainfile(filepath=os.path.join(CACHE, f"preview-{clip}.blend"))


if __name__ == "__main__":
    main()
