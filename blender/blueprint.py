import json
import math
import os
import shutil
import subprocess
import sys

import bpy
import numpy as np
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)

import diorama  # noqa: E402
import hands  # noqa: E402

OUT = os.path.join(diorama.ROOT, "src", "assets", "splash")
CACHE = os.path.expanduser("~/.cache/personal-website-splash")
FPS = 12
LENS, SENSOR = 50.0, 36.0
PITCH = math.radians(22)
CELL = 0.14
ROLL_START, ROLL_END = 0.2, 0.055
ARM_YAW, ARM_PITCH = math.radians(14), math.radians(-9)
SLEEVE_LENGTH = 14.0
ARM_SCALE = 0.85
GRIP_GAP = 0.5

VARIANTS = {
    "wide": {"res": (1920, 1080), "sheet": (5.6, 3.7), "stage": (100.0, 56.25), "fill": 0.60},
    "tall": {"res": (720, 1280), "sheet": (3.3, 4.4), "stage": (56.25, 100.0), "fill": 38 / 56.25},
}

CARRY = [0.30, 0.58, 0.80, 0.94, 1.0]
UNROLL = [0.04, 0.14, 0.30, 0.50, 0.70, 0.86, 0.96, 1.0]
LEAVE = [0.06, 0.22, 0.48, 0.78, 1.0]
FRAMES = 1 + len(CARRY) + len(UNROLL) + len(LEAVE)


def pose(frame):
    if frame == 0:
        return None
    step = frame - 1
    if step < len(CARRY):
        return {"carry": CARRY[step], "unroll": 0.0, "leave": 0.0}
    step -= len(CARRY)
    if step < len(UNROLL):
        return {"carry": 1.0, "unroll": UNROLL[step], "leave": 0.0}
    step -= len(UNROLL)
    return {"carry": 1.0, "unroll": 1.0, "leave": LEAVE[step]}


def blueprint_texture(width, height):
    px = 420
    w, h = round(width * px), round(height * px)
    y, x = np.mgrid[0:h, 0:w].astype(np.float32)
    deep = np.array(diorama.rgba("#173F7A")[:3], dtype=np.float32)
    lit = np.array(diorama.rgba("#2A62AD")[:3], dtype=np.float32)
    spread = np.clip(np.hypot((x / w - 0.5) / 0.6, (y / h - 0.55) / 0.45), 0, 1)[..., None]
    color = lit + (deep - lit) * spread
    cell = CELL * px

    def lines(spacing, thickness):
        off_x = np.abs((x - w / 2 + spacing / 2) % spacing - spacing / 2)
        off_y = np.abs((y - h / 2 + spacing / 2) % spacing - spacing / 2)
        return (np.minimum(off_x, off_y) < thickness / 2).astype(np.float32)[..., None]

    inset = 0.11 * px
    edge = np.minimum.reduce([x - inset, w - inset - x, y - inset, h - inset - y])
    border = (np.abs(edge) < 2.0).astype(np.float32)[..., None]
    ink = np.clip(lines(cell, 2.0) * 0.05 + lines(cell * 5, 3.0) * 0.12 + border * 0.4, 0, 0.5)
    color = color + (1.0 - color) * ink
    image = bpy.data.images.new("blueprint", w, h, alpha=False, float_buffer=True)
    image.colorspace_settings.name = "Linear Rec.709"
    rgba = np.concatenate([color, np.ones((h, w, 1), dtype=np.float32)], axis=2)
    image.pixels.foreach_set(rgba.ravel())
    image.pack()
    return image


def paper_material(width, height):
    material = bpy.data.materials.new("blueprint-paper")
    material.use_nodes = True
    nodes, links = material.node_tree.nodes, material.node_tree.links
    shader = nodes["Principled BSDF"]
    shader.inputs["Roughness"].default_value = 0.85
    coords = nodes.new("ShaderNodeTexCoord")
    mapping = nodes.new("ShaderNodeMapping")
    mapping.inputs["Scale"].default_value = (1 / width, 1 / height, 1.0)
    mapping.inputs["Location"].default_value = (0.5, 0.5, 0.0)
    texture = nodes.new("ShaderNodeTexImage")
    texture.image = blueprint_texture(width, height)
    texture.extension = "EXTEND"
    links.new(coords.outputs["Object"], mapping.inputs["Vector"])
    links.new(mapping.outputs["Vector"], texture.inputs["Vector"])
    links.new(texture.outputs["Color"], shader.inputs["Base Color"])
    return material


class Blueprint:
    def __init__(self, width, height):
        self.width, self.height = width, height
        self.root = diorama.pivot("blueprint", (0, 0, 0))
        mesh = bpy.data.meshes.new("blueprint-paper")
        mesh.from_pydata(self.corners(ROLL_START), [], [(0, 1, 2, 3)])
        self.paper = bpy.data.objects.new("blueprint-paper", mesh)
        bpy.context.collection.objects.link(self.paper)
        self.paper.parent = self.root
        mesh.materials.append(paper_material(width, height))
        back = diorama.material("blueprint-back", "#DCE6F4", 0.8)
        self.rolls = [
            diorama.cyl(f"blueprint-roll{side}", 1.0, 1.0, (0, 0, 0), back, self.root,
                        rot=(math.radians(90), 0, 0), verts=40, bevel=0)
            for side in (-1, 1)
        ]
        self.arms = [
            hands.build_arm("arm-left", SLEEVE_LENGTH, mirrored=True),
            hands.build_arm("arm-right", SLEEVE_LENGTH),
        ]
        for arm in self.arms:
            arm.parent = self.root
            arm.scale = arm.scale * ARM_SCALE
        self.parts = [self.root, *self.root.children_recursive]
        self.add_open_key()

    def corners(self, reach):
        half = self.height / 2
        return [(-reach, -half, 0.004), (reach, -half, 0.004), (reach, half, 0.004), (-reach, half, 0.004)]

    def add_open_key(self):
        self.paper.shape_key_add(name="basis")
        self.open_key = self.paper.shape_key_add(name="open")
        for vertex, point in zip(self.open_key.data, self.corners(self.width / 2)):
            vertex.co = point

    def apply(self, state):
        for part in self.parts:
            part.hide_render = state is None
        if state is None:
            return
        unroll, carry, leave = state["unroll"], state["carry"], state["leave"]
        self.root.location = (0, -7.5 * (1 - carry), 2.4 * (1 - carry))
        radius = math.sqrt(ROLL_START ** 2 * (1 - unroll) + ROLL_END ** 2 * unroll)
        reach = radius * (1 - unroll) + unroll * self.width / 2
        self.open_key.value = (reach - ROLL_START) / (self.width / 2 - ROLL_START)
        self.paper.hide_render = unroll == 0
        for side, roll in zip((-1, 1), self.rolls):
            roll.location = (side * reach, 0, radius)
            roll.scale = (radius, radius, self.height + 0.14)
        away = Vector((0, -9.5 * leave, 1.6 * leave))
        rests = ((-1, -0.06 * self.height), (1, -0.3 * self.height))
        for arm, (side, y) in zip(self.arms, rests):
            grip = reach + 0.04 + GRIP_GAP * (1 - unroll)
            arm.location = Vector((side * grip, y, 2 * radius + 0.2)) + away
            arm.rotation_euler = (ARM_PITCH, 0, side * ARM_YAW)
            for part in (arm, *arm.children_recursive):
                part.hide_render = leave == 1.0


    def keyframe(self, frame):
        for part in self.parts:
            part.keyframe_insert("hide_render", frame=frame)
            if part in (self.root, *self.rolls, *self.arms):
                for channel in ("location", "rotation_euler", "scale"):
                    part.keyframe_insert(channel, frame=frame)
        self.open_key.keyframe_insert("value", frame=frame)


def build_workshop(m, sheet_width):
    diorama.build_desk(m)
    diorama.build_bench(m)
    walls = diorama.build_room(m)
    for wall in walls.values():
        for obj in wall.children_recursive:
            obj.visible_shadow = False
    stool = bpy.data.objects["stool"]
    for obj in (stool, *stool.children_recursive):
        obj.hide_render = True
    x = sheet_width / 2 + 0.5
    pencil = diorama.pivot("pencil", (x, -1.0, 0.05), rot=(0, 0, math.radians(-12)))
    turn = (math.radians(90), 0, 0)
    diorama.cyl("pencil-body", 0.05, 1.3, (0, 0, 0), m["amber"], pencil, rot=turn, verts=6, bevel=0)
    diorama.cyl("pencil-tip", 0.05, 0.14, (0, 0.72, 0), m["ink"], pencil, rot=turn, verts=6, bevel=0)
    diorama.cyl("pencil-end", 0.052, 0.12, (0, -0.71, 0), m["teal"], pencil, rot=turn, verts=12, bevel=0)
    diorama.build_galaxy(m, diorama.group("attention-galaxy", (-x - 0.02, 1.72)))
    diorama.build_mug(m, -x - 0.1, 0.95)
    mailbox = diorama.group("job-digest", (x - 0.08, 1.5))
    mailbox.rotation_euler = (0, 0, math.radians(90))
    mailbox.scale = (0.9, 0.9, 0.9)
    diorama.build_job_digest(m, mailbox)
    huddle = diorama.group("agent-huddle", (x, 0.35))
    huddle.rotation_euler = (0, 0, math.radians(-90))
    huddle.scale = (0.9, 0.9, 0.9)
    diorama.build_huddle(m, huddle)


def place_camera(scene, variant):
    res_x, res_y = variant["res"]
    width = variant["sheet"][0]
    focal_px = LENS / SENSOR * max(res_x, res_y)
    distance = focal_px * (width / variant["fill"]) / res_x
    data = bpy.data.cameras.new("splash-camera")
    data.lens, data.sensor_width, data.sensor_fit = LENS, SENSOR, "AUTO"
    camera = bpy.data.objects.new("splash-camera", data)
    scene.collection.objects.link(camera)
    camera.location = Vector((0, -math.sin(PITCH), math.cos(PITCH))) * distance
    camera.rotation_euler = (PITCH, 0, 0)
    scene.camera = camera
    units_per_px = variant["stage"][0] / res_x
    scale = focal_px * units_per_px / distance
    return {
        "stage": list(variant["stage"]),
        "perspective": round(focal_px * units_per_px, 3),
        "sheet": list(variant["sheet"]),
        "plane": [round(side * scale, 3) for side in variant["sheet"]],
        "pitch": round(math.degrees(PITCH), 3),
    }


def render_frames(scene, blueprint, folder, frames):
    os.makedirs(folder, exist_ok=True)
    for frame in frames:
        blueprint.apply(pose(frame))
        scene.render.filepath = os.path.join(folder, f"f{frame:03d}.png")
        bpy.ops.render.render(write_still=True)


def encode(folder, name):
    os.makedirs(OUT, exist_ok=True)
    frames = os.path.join(folder, "f%03d.png")
    subprocess.run(
        ["ffmpeg", "-y", "-loglevel", "error", "-framerate", str(FPS), "-i", frames,
         "-c:v", "libx264", "-preset", "veryslow", "-crf", "24", "-pix_fmt", "yuv420p",
         "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "iec61966-2-1",
         "-movflags", "+faststart", "-an", os.path.join(OUT, f"blueprint-{name}.mp4")],
        check=True,
    )
    last = os.path.join(folder, f"f{FRAMES - 1:03d}.png")
    subprocess.run(
        ["ffmpeg", "-y", "-loglevel", "error", "-i", last, "-quality", "92",
         os.path.join(OUT, f"blueprint-{name}.webp")],
        check=True,
    )


def build_scene(name):
    variant = VARIANTS[name]
    diorama.reset()
    diorama._materials.clear()
    m = diorama.mats()
    build_workshop(m, variant["sheet"][0])
    blueprint = Blueprint(*variant["sheet"])
    scene = bpy.context.scene
    diorama.setup_lights(scene)
    diorama.setup_render(scene, *variant["res"], transparent=False)
    scene.render.image_settings.file_format = "PNG"
    scene.render.use_persistent_data = True
    scene.cycles.samples = 40
    return scene, blueprint, place_camera(scene, variant)


def save_animated_blend(scene, blueprint, path):
    bpy.context.preferences.edit.keyframe_new_interpolation_type = "CONSTANT"
    for frame in range(FRAMES):
        blueprint.apply(pose(frame))
        blueprint.keyframe(frame)
    scene.frame_start, scene.frame_end = 0, FRAMES - 1
    scene.render.filepath = os.path.join(os.path.dirname(path), "f")
    os.makedirs(os.path.dirname(path), exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=path)


def pc_folder(name):
    return os.path.join(CACHE, name + "-pc")


def collect_pc_frames(name):
    folder = pc_folder(name)
    shutil.rmtree(os.path.join(CACHE, name), ignore_errors=True)
    renamed = os.path.join(CACHE, name)
    os.makedirs(renamed)
    pending = sorted(file for file in os.listdir(os.path.join(folder, "out")) if file.endswith(".png"))
    if len(pending) != FRAMES:
        raise SystemExit(f"expected {FRAMES} frames in {folder}/out, found {len(pending)}")
    for frame, file in enumerate(pending):
        shutil.move(os.path.join(folder, "out", file), os.path.join(renamed, f"f{frame:03d}.png"))
    return renamed


def main():
    args = diorama.ARGS
    modes = ("preview", "blend", "encode")
    unknown = [arg for arg in args if arg not in (*VARIANTS, *modes)]
    if unknown:
        raise SystemExit(f"unknown argument: {' '.join(unknown)}")
    preview = "preview" in args
    blend_only = "blend" in args
    encode_only = "encode" in args
    if not preview and not blend_only and not shutil.which("ffmpeg"):
        raise SystemExit("ffmpeg is needed to encode the clip")
    names = [name for name in VARIANTS if name in args] or list(VARIANTS)
    layout_path = os.path.join(OUT, "sheet.json")
    layout = {}
    if os.path.exists(layout_path):
        with open(layout_path) as handle:
            layout = json.load(handle)
    for name in names:
        if encode_only:
            folder = collect_pc_frames(name)
            encode(folder, name)
            shutil.rmtree(folder)
            shutil.rmtree(pc_folder(name), ignore_errors=True)
            continue
        scene, blueprint, layout[name] = build_scene(name)
        if blend_only:
            save_animated_blend(scene, blueprint, os.path.join(pc_folder(name), f"{name}.blend"))
            continue
        folder = os.path.join(CACHE, name + ("-preview" if preview else ""))
        if preview:
            scene.render.resolution_percentage = 50
            scene.cycles.samples = 24
            render_frames(scene, blueprint, folder, [3, 6, 10, 15, FRAMES - 1])
            continue
        shutil.rmtree(folder, ignore_errors=True)
        render_frames(scene, blueprint, folder, range(FRAMES))
        encode(folder, name)
        shutil.rmtree(folder)
    if not preview and not blend_only and not encode_only:
        layout["fps"], layout["frames"] = FPS, FRAMES
        with open(layout_path, "w") as handle:
            json.dump(layout, handle, indent=2)
            handle.write("\n")


if __name__ == "__main__":
    main()
