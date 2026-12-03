import math

import bpy

SKIN = (0.74, 0.45, 0.31, 1.0)
SLEEVE = (0.028, 0.159, 0.171, 1.0)
CUFF = (0.020, 0.108, 0.118, 1.0)
CUFF_WIDTH = 0.34
CUFF_RIDGES = 4
WRIST_Y = -0.78

FINGERS = [
    (-0.33, 0.36, 0.86, 0.118, 5),
    (-0.11, 0.40, 0.98, 0.122, 1),
    (0.12, 0.38, 0.90, 0.116, -3),
    (0.34, 0.28, 0.70, 0.102, -9),
]
THUMB = (-0.44, -0.20, 0.74, 0.14, 38)


def clay(name, color, bump):
    existing = bpy.data.materials.get(name)
    if existing:
        return existing
    material = bpy.data.materials.new(name)
    material.use_nodes = True
    nodes, links = material.node_tree.nodes, material.node_tree.links
    shader = nodes["Principled BSDF"]
    shader.inputs["Base Color"].default_value = color
    shader.inputs["Roughness"].default_value = 0.62
    if "Subsurface Weight" in shader.inputs:
        shader.inputs["Subsurface Weight"].default_value = 0.12
        shader.inputs["Subsurface Radius"].default_value = (0.08, 0.04, 0.03)
    noise = nodes.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = 14.0
    noise.inputs["Detail"].default_value = 3.0
    bump_node = nodes.new("ShaderNodeBump")
    bump_node.inputs["Strength"].default_value = bump
    bump_node.inputs["Distance"].default_value = 0.02
    links.new(noise.outputs["Fac"], bump_node.inputs["Height"])
    links.new(bump_node.outputs["Normal"], shader.inputs["Normal"])
    return material


def blob(center, radii, tilt_deg=0.0):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=32, ring_count=16, location=center)
    part = bpy.context.object
    part.scale = radii
    part.rotation_euler = (0.0, 0.0, math.radians(tilt_deg))
    return part


def finger(base_x, base_y, length, radius, tilt_deg):
    tilt = math.radians(tilt_deg)
    reach = length - radius
    tip = (base_x - math.sin(tilt) * reach, base_y + math.cos(tilt) * reach, 0.02)
    middle = ((base_x + tip[0]) / 2, (base_y + tip[1]) / 2, 0.02)
    bpy.ops.mesh.primitive_cylinder_add(
        vertices=32,
        radius=radius,
        depth=reach,
        location=middle,
        rotation=(math.radians(90), 0.0, tilt),
    )
    shaft = bpy.context.object
    return [shaft, blob((base_x, base_y, 0.02), (radius,) * 3), blob(tip, (radius,) * 3)]


def build_hand():
    parts = [
        blob((0.0, 0.0, 0.0), (0.50, 0.56, 0.20)),
        blob((0.0, -0.55, 0.0), (0.34, 0.45, 0.19)),
        blob((-0.36, -0.12, 0.0), (0.24, 0.36, 0.17), 20),
        blob((0.0, 0.34, 0.0), (0.47, 0.26, 0.17)),
    ]
    for shape in (*FINGERS, THUMB):
        parts += finger(*shape)
    bpy.ops.object.select_all(action="DESELECT")
    for part in parts:
        part.select_set(True)
    bpy.context.view_layer.objects.active = parts[0]
    bpy.ops.object.join()
    hand = bpy.context.object
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    remesh = hand.modifiers.new("fuse", "REMESH")
    remesh.mode = "VOXEL"
    remesh.voxel_size = 0.018
    smooth = hand.modifiers.new("soften", "SMOOTH")
    smooth.factor = 1.0
    smooth.iterations = 8
    bpy.ops.object.shade_smooth()
    hand.data.materials.append(clay("clay-skin", SKIN, 0.18))
    return hand


def build_sleeve(length):
    bpy.ops.mesh.primitive_cylinder_add(
        vertices=48,
        radius=0.46,
        depth=length,
        location=(0.0, WRIST_Y - length / 2, -0.02),
        rotation=(math.radians(90), 0.0, 0.0),
    )
    sleeve = bpy.context.object
    sleeve.scale = (1.0, 0.72, 1.0)
    bpy.ops.object.shade_smooth()
    knit = clay("clay-sleeve", SLEEVE, 0.12)
    ribbing = clay("clay-cuff", CUFF, 0.16)
    sleeve.data.materials.append(knit)
    parts = [sleeve]
    bpy.ops.mesh.primitive_cylinder_add(
        vertices=48,
        radius=0.455,
        depth=CUFF_WIDTH,
        location=(0.0, WRIST_Y - CUFF_WIDTH / 2 + 0.02, -0.02),
        rotation=(math.radians(90), 0.0, 0.0),
    )
    band = bpy.context.object
    band.scale = (1.0, 0.75, 1.0)
    bpy.ops.object.shade_smooth()
    band.data.materials.append(ribbing)
    parts.append(band)
    for index in range(CUFF_RIDGES):
        offset = 0.02 - CUFF_WIDTH * (index + 0.5) / CUFF_RIDGES
        bpy.ops.mesh.primitive_torus_add(
            major_radius=0.462,
            minor_radius=0.026,
            major_segments=48,
            minor_segments=12,
            location=(0.0, WRIST_Y + offset, -0.02),
            rotation=(math.radians(90), 0.0, 0.0),
        )
        ridge = bpy.context.object
        ridge.scale = (1.0, 0.75, 1.0)
        bpy.ops.object.shade_smooth()
        ridge.data.materials.append(ribbing)
        parts.append(ridge)
    for edge in (0.02, 0.02 - CUFF_WIDTH):
        bpy.ops.mesh.primitive_torus_add(
            major_radius=0.45,
            minor_radius=0.035,
            major_segments=48,
            minor_segments=12,
            location=(0.0, WRIST_Y + edge, -0.02),
            rotation=(math.radians(90), 0.0, 0.0),
        )
        lip = bpy.context.object
        lip.scale = (1.0, 0.75, 1.0)
        bpy.ops.object.shade_smooth()
        lip.data.materials.append(ribbing)
        parts.append(lip)
    return parts


def build_arm(name, sleeve_length, mirrored=False):
    palm = bpy.data.objects.new(name, None)
    bpy.context.collection.objects.link(palm)
    for part in (build_hand(), *build_sleeve(sleeve_length)):
        part.parent = palm
    if mirrored:
        palm.scale = (-1.0, 1.0, 1.0)
    return palm
