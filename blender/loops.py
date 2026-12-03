import math
import os
import sys

import bpy
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)

import diorama  # noqa: E402
import minimax  # noqa: E402

CACHE = os.path.expanduser("~/.cache/personal-website-loops")
ARGS = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
FPS = 24
FRAMES = 60
RIGHT = Vector((1.0, 0.62)).normalized()
TOWARD_CAMERA = Vector((0.62, -1.0)).normalized()

SPOTS = {
    "trec-dragun": {"at": (0.9, 0.1), "yaw": -38, "action": "point", "scale": 1.3},
    "schedulebuild": {"at": (0.95, 0.3), "yaw": -38, "action": "point", "scale": 1.15},
    "llm-router": {"at": (0.8, 0.7), "yaw": -38, "action": "point", "scale": 1.3},
    "attention-galaxy": {"at": (1.0, 0.0), "yaw": -38, "action": "point", "scale": 1.3},
    "job-digest": {"at": (1.0, 0.0), "yaw": -38, "action": "point", "scale": 1.3},
    "receipt-splitter": {"at": (1.0, 0.0), "yaw": 12, "action": "wave", "scale": 1.3},
    "agent-huddle": {"at": (-0.6, 0.5), "yaw": 24, "action": "wave", "scale": 1.3},
}


def smooth(x):
    x = min(1.0, max(0.0, x))
    return x * x * (3 - 2 * x)


def mix(a, b, w):
    out = {}
    for bone in set(a) | set(b):
        va, vb = a.get(bone, (0, 0, 0)), b.get(bone, (0, 0, 0))
        out[bone] = tuple(x + (y - x) * w for x, y in zip(va, vb))
    return out


def point_loop(t):
    idle, lift = minimax.idle_pose(t)
    pointing, _ = minimax.point_pose(t)
    weight = smooth((t - 0.12) / 0.14) * (1 - smooth((t - 0.62) / 0.14))
    return mix(idle, pointing, weight), lift


def wave_loop(t):
    idle, lift = minimax.idle_pose(t)
    window = (t - 0.14) / 0.72
    waving, wave_lift = minimax.wave_pose(min(1.0, max(0.0, window)))
    weight = smooth((t - 0.04) / 0.1) * (1 - smooth((t - 0.9) / 0.1))
    return mix(idle, waving, weight), lift + wave_lift * weight


LOOPS = {"point": point_loop, "wave": wave_loop}
PEAK = {"point": 0.4, "wave": 0.45}


def build_scene():
    diorama.reset()
    walls = diorama.build()
    for g in walls.values():
        for obj in g.children_recursive:
            obj.visible_shadow = False
    scene = bpy.context.scene
    diorama.setup_lights(scene)
    for g in diorama.camera_side_walls(walls):
        for obj in g.children_recursive:
            obj.hide_render = True
    chicken = bpy.data.objects["anim-chicken"]
    for obj in [chicken, *chicken.children_recursive]:
        obj.hide_render = True
    diorama.texture_portrait_for_renders()
    scene.render.fps = FPS
    return scene


def place(rig, slug):
    spot = SPOTS[slug]
    fx, fy, _ = diorama.focus_point(slug)
    r, c = spot["at"]
    xy = Vector((fx, fy)) + RIGHT * r + TOWARD_CAMERA * c
    s = spot["scale"]
    rig.location = (xy.x, xy.y, 0.0)
    rig.rotation_euler = (0, 0, math.radians(spot["yaw"]))
    rig.scale = (s, s, s)


def key_loop(rig, action_name):
    fn = LOOPS[action_name]
    rig.animation_data_create()
    action = bpy.data.actions.new(f"loop-{action_name}")
    rig.animation_data.action = action
    for f in range(FRAMES + 1):
        rot, lift = fn(f / FRAMES)
        minimax.pose(rig, f + 1, rot, lift)
    for layer in action.layers:
        for strip in layer.strips:
            for bag in strip.channelbags:
                for fcurve in bag.fcurves:
                    for kp in fcurve.keyframe_points:
                        kp.interpolation = "LINEAR"
    return action


def shot(scene, slug, rig):
    place(rig, slug)
    key_loop(rig, SPOTS[slug]["action"])
    diorama.setup_render(scene, 960, 720, transparent=False)
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGB"
    scene.frame_start, scene.frame_end = 1, FRAMES
    return diorama.camera(scene, diorama.focus_point(slug), 4.2, lens=55)


def preview(scene, rig, slugs):
    folder = os.path.join(CACHE, "preview")
    os.makedirs(folder, exist_ok=True)
    for slug in slugs:
        cam = shot(scene, slug, rig)
        scene.cycles.samples = int(os.environ.get("LOOPS_PREVIEW_SAMPLES", "24"))
        scene.render.resolution_percentage = 50
        scene.frame_set(1 + round(PEAK[SPOTS[slug]["action"]] * FRAMES))
        scene.render.filepath = os.path.join(folder, f"{slug}.png")
        bpy.ops.render.render(write_still=True)
        bpy.data.objects.remove(cam)
        rig.animation_data.action = None


def save_for_pc(scene, rig, slugs):
    for slug in slugs:
        cam = shot(scene, slug, rig)
        scene.frame_set(1)
        path = os.path.join(CACHE, f"{slug}.blend")
        bpy.ops.wm.save_as_mainfile(filepath=path, copy=True)
        print(f"loops: saved {path}")
        bpy.data.objects.remove(cam)
        rig.animation_data.action = None


def main():
    os.makedirs(CACHE, exist_ok=True)
    scene = build_scene()
    rig = minimax.build_character()
    names = [a for a in ARGS if a in SPOTS]
    slugs = names or [slug for slug, _ in diorama.PROJECTS]
    if "preview" in ARGS:
        preview(scene, rig, slugs)
    if "pc" in ARGS:
        save_for_pc(scene, rig, slugs)


if __name__ == "__main__":
    main()
