import json
import math
import os

import bmesh
import bpy
import numpy as np
from mathutils import Vector

import diorama

TIMES_JSON = os.path.join(diorama.ROOT, "src", "workbench", "times.json")
BAKE_SAMPLES = int(os.environ.get("BAKE_SAMPLES", "160"))
LIGHT_SCALE = 2.0
DEFAULT_TIME = "afternoon"
LIGHT_ATTRIBUTE = "_light"

TIMES = {
    "afternoon": {
        "sun": {"elevation": 45.0, "azimuth": -143.9, "color": "#FFF9F3", "energy": 2.4},
        "world": {"color": "#EEF1EF", "strength": 0.55},
        "sky": {"color": "#E4F3F2", "emit": 1.4},
        "cloud": {"color": "#FFFFFF", "emit": 0.6},
        "sun_disc": {"color": "#FFE7A8", "emit": 2.0},
        "ambient": {"color": "#FFFFFF", "strength": 1.0},
        "lamp": 0.0,
    },
    "morning": {
        "sun": {"elevation": 20.0, "azimuth": 58.0, "color": "#E4EEFF", "energy": 2.2},
        "sky": {"color": "#D3E6F5", "emit": 1.35},
        "cloud": {"color": "#FCEFF2", "emit": 0.6},
        "sun_disc": {"color": "#FFF4D8", "emit": 2.2},
        "ambient": {"color": "#E3ECF8", "strength": 0.95},
        "lamp": 0.0,
    },
    "dusk": {
        "sun": {"elevation": 13.0, "azimuth": -168.0, "color": "#FFB56B", "energy": 2.3},
        "sky": {"color": "#F4BE86", "emit": 1.25},
        "cloud": {"color": "#F7C7A4", "emit": 0.5},
        "sun_disc": {"color": "#FFB04A", "emit": 2.6},
        "ambient": {"color": "#F6CFAA", "strength": 0.78},
        "lamp": 0.0,
    },
    "night": {
        "sun": {"elevation": 52.0, "azimuth": -70.0, "color": "#B4C6FF", "energy": 0.7},
        "sky": {"color": "#2C3F62", "emit": 1.0},
        "cloud": {"color": "#46536B", "emit": 0.25},
        "sun_disc": {"color": "#EEF2F7", "emit": 1.6},
        "ambient": {"color": "#7183A8", "strength": 0.3},
        "lamp": 1.0,
    },
}

LAMP_INTENSITY = 9.0
LAMP_COLOR = "#FFC98A"
LAMP_GLOW = 6.0

GRID = {
    "desk-top": 0.14,
    "desk-body": 0.3,
    "floor-mat": 0.25,
    "room-floor": 0.3,
    "bench-shelf": 0.3,
    "wall-back-panel": 0.3,
    "wall-back-panel-right": 0.3,
    "wall-back-panel-below": 0.3,
    "wall-back-panel-above": 0.3,
    "wall-left-panel": 0.3,
    "wall-front-panel": 0.35,
    "wall-right-panel": 0.35,
    "peg-board": 0.25,
    "outside-ground": 0.35,
}

QUIET_FOR_OTHERS = ("anim-plane", "anim-sheep", "anim-chicken")
RAY_FLAGS = ("visible_diffuse", "visible_glossy", "visible_transmission", "visible_shadow")


def sun_vector(spec):
    e, a = math.radians(spec["elevation"]), math.radians(spec["azimuth"])
    return Vector((math.cos(e) * math.cos(a), math.cos(e) * math.sin(a), math.sin(e)))


def to_three(v):
    return [round(v.x, 4), round(v.z, 4), round(-v.y, 4)]


def bakeable_objects():
    for obj in [o for o in bpy.data.objects if o.type == "CURVE"]:
        mesh = bpy.data.meshes.new_from_object(obj.evaluated_get(bpy.context.evaluated_depsgraph_get()))
        twin = bpy.data.objects.new(obj.name, mesh)
        bpy.context.collection.objects.link(twin)
        twin.parent = obj.parent
        twin.matrix_world = obj.matrix_world.copy()
        for slot in obj.data.materials:
            mesh.materials.append(slot)
        name = obj.name
        bpy.data.objects.remove(obj)
        twin.name = name
    depsgraph = bpy.context.evaluated_depsgraph_get()
    meshes = [o for o in bpy.data.objects if o.type == "MESH"]
    for obj in meshes:
        if not obj.modifiers:
            continue
        baked = bpy.data.meshes.new_from_object(obj.evaluated_get(depsgraph), preserve_all_data_layers=True,
                                                depsgraph=depsgraph)
        old = obj.data
        obj.modifiers.clear()
        obj.data = baked
        baked.name = old.name
        if old.users == 0:
            bpy.data.meshes.remove(old)
    return meshes


def add_grid(obj, spacing):
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    lo = Vector([min(v.co[i] for v in bm.verts) for i in range(3)])
    hi = Vector([max(v.co[i] for v in bm.verts) for i in range(3)])
    for axis in range(3):
        span = hi[axis] - lo[axis]
        cuts = int(span / spacing)
        if cuts < 2:
            continue
        normal = Vector((0, 0, 0))
        normal[axis] = 1
        for k in range(1, cuts):
            co = lo.copy()
            co[axis] = lo[axis] + span * k / cuts
            geom = bm.verts[:] + bm.edges[:] + bm.faces[:]
            bmesh.ops.bisect_plane(bm, geom=geom, plane_co=co, plane_no=normal)
    bm.to_mesh(obj.data)
    bm.free()


def set_material(name, color, emit):
    mat = bpy.data.materials.get(name)
    if not mat:
        return
    bsdf = mat.node_tree.nodes["Principled BSDF"]
    bsdf.inputs["Base Color"].default_value = diorama.rgba(color)
    bsdf.inputs["Emission Color"].default_value = diorama.rgba(color)
    bsdf.inputs["Emission Strength"].default_value = emit


def apply_time(scene, spec, sun_on=True):
    sun = bpy.data.objects["sun"]
    sun.rotation_euler = (-sun_vector(spec["sun"])).to_track_quat("-Z", "Y").to_euler()
    sun.data.color = diorama.rgba(spec["sun"]["color"])[:3]
    sun.data.energy = spec["sun"]["energy"] if sun_on else 0.0
    bg = scene.world.node_tree.nodes["Background"]
    bg.inputs["Color"].default_value = diorama.rgba(spec["world"]["color"])
    bg.inputs["Strength"].default_value = spec["world"]["strength"]
    for name in ("sky", "cloud", "sun_disc"):
        set_material(name, spec[name]["color"], spec[name]["emit"])
    set_material("bulb", LAMP_COLOR if spec["lamp"] else "#F3EBDD", LAMP_GLOW * spec["lamp"])


def corner_groups(mesh):
    corners = len(mesh.loops)
    vert = np.empty(corners, dtype=np.int64)
    mesh.loops.foreach_get("vertex_index", vert)
    normals = np.empty(corners * 3, dtype=np.float32)
    mesh.corner_normals.foreach_get("vector", normals)
    key = np.concatenate([vert[:, None].astype(np.float64), np.round(normals.reshape(-1, 3), 3)], axis=1)
    _, inverse = np.unique(key, axis=0, return_inverse=True)
    inverse = inverse.ravel()
    starts = np.empty(len(mesh.polygons), dtype=np.int64)
    sizes = np.empty(len(mesh.polygons), dtype=np.int64)
    mesh.polygons.foreach_get("loop_start", starts)
    mesh.polygons.foreach_get("loop_total", sizes)
    corner = np.arange(corners)
    face = np.repeat(np.arange(len(starts)), sizes)
    following = starts[face] + (corner - starts[face] + 1) % sizes[face]
    a, b = inverse[corner], inverse[following]
    return inverse, (np.concatenate([a, b]), np.concatenate([b, a]))


def relax(values, links, rounds):
    a, b = links
    degree = np.bincount(a, minlength=len(values))[:, None]
    for _ in range(rounds):
        acc = np.zeros_like(values)
        np.add.at(acc, a, values[b])
        values = np.where(degree > 0, 0.5 * values + 0.5 * acc / np.maximum(degree, 1), values)
    return values


def read_colors(mesh, name):
    values = np.empty(len(mesh.loops) * 4, dtype=np.float32)
    mesh.color_attributes[name].data.foreach_get("color", values)
    return values.reshape(-1, 4)


def bake_pass(objects, name, pass_filter):
    for obj in objects:
        attrs = obj.data.color_attributes
        attr = attrs.get(name) or attrs.new(name, "FLOAT_COLOR", "CORNER")
        attrs.active_color = attr
    bpy.ops.object.bake(type="DIFFUSE", pass_filter=pass_filter, target="VERTEX_COLORS", use_clear=True)


def bake_times(scene, objects):
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.samples = BAKE_SAMPLES
    scene.cycles.caustics_reflective = False
    scene.cycles.caustics_refractive = False
    scene.cycles.sample_clamp_indirect = 2.0
    scene.cycles.blur_glossy = 1.0
    scene.render.bake.target = "VERTEX_COLORS"
    for obj in objects:
        if obj.name in GRID:
            add_grid(obj, GRID[obj.name])
    bpy.ops.object.select_all(action="DESELECT")
    for obj in objects:
        obj.select_set(True)
    bpy.context.view_layer.objects.active = objects[0]
    groups = {obj.name: corner_groups(obj.data) for obj in objects}
    spec = TIMES[DEFAULT_TIME]
    apply_time(scene, spec, sun_on=True)
    bake_pass(objects, "tmp-indirect", {"INDIRECT"})
    apply_time(scene, spec, sun_on=False)
    bake_pass(objects, "tmp-direct", {"DIRECT"})
    apply_time(scene, spec)
    for obj in objects:
        mesh = obj.data
        total = read_colors(mesh, "tmp-indirect")[:, :3] + read_colors(mesh, "tmp-direct")[:, :3]
        inverse, links = groups[obj.name]
        sums = np.zeros((inverse.max() + 1, 3))
        np.add.at(sums, inverse, total)
        values = relax(sums / np.bincount(inverse)[:, None], links, 3 if obj.name in GRID else 1)
        light = np.clip(values[inverse] / LIGHT_SCALE, 0.0, 1.0).astype(np.float32)
        for tmp in ("tmp-indirect", "tmp-direct"):
            mesh.color_attributes.remove(mesh.color_attributes[tmp])
        mesh.attributes.new(LIGHT_ATTRIBUTE, "FLOAT_VECTOR", "CORNER").data.foreach_set("vector", light.ravel())


def quiet_for_others(objects):
    walls = bpy.data.objects
    hidden = []
    for side in ("front", "right"):
        hidden += [walls[f"wall-{side}"], *walls[f"wall-{side}"].children_recursive]
    for name in QUIET_FOR_OTHERS:
        hidden += [walls[name], *walls[name].children_recursive]
    saved = [(obj, {flag: getattr(obj, flag) for flag in RAY_FLAGS}) for obj in hidden]
    for obj in hidden:
        for flag in RAY_FLAGS:
            setattr(obj, flag, False)
    return saved


def restore_visibility(saved):
    for obj, flags in saved:
        for flag, value in flags.items():
            setattr(obj, flag, value)


def lamp_spot():
    bulb = bpy.data.objects["lamp-bulb"].matrix_world.translation
    aim = (bpy.data.objects["lamp-shade"].matrix_world.to_3x3() @ Vector((0, 0, -1))).normalized()
    return {"position": to_three(bulb + aim * 0.1), "target": to_three(bulb + aim * 1.5)}


def write_times():
    out = {"scale": LIGHT_SCALE, "default": DEFAULT_TIME, "lamp": {"color": LAMP_COLOR, **lamp_spot()}, "times": {}}
    for time, spec in TIMES.items():
        out["times"][time] = {
            "sun": {"dir": to_three(sun_vector(spec["sun"])), "color": spec["sun"]["color"],
                    "intensity": spec["sun"]["energy"]},
            "ambient": spec["ambient"],
            "sky": spec["sky"],
            "cloud": spec["cloud"],
            "sunDisc": spec["sun_disc"],
            "lamp": {"glow": LAMP_GLOW * spec["lamp"], "intensity": LAMP_INTENSITY * spec["lamp"]},
        }
    with open(TIMES_JSON, "w") as f:
        json.dump(out, f, indent=2)
        f.write("\n")


def bake_lighting(scene):
    objects = bakeable_objects()
    hidden = quiet_for_others(objects)
    bake_times(scene, objects)
    restore_visibility(hidden)
    write_times()
    if os.environ.get("BAKE_BLEND"):
        bpy.ops.wm.save_as_mainfile(filepath=os.environ["BAKE_BLEND"], copy=True)
