# Restyles a Quaternius "Ultimate Animated Animals" (CC0) glTF into a store creature.
# Run with Blender's Python (bpy): python build-quaternius-animal.py -- <in.gltf> <out.glb> unicorn|stag
# Then: npx @gltf-transform/cli resample out.glb r.glb && npx @gltf-transform/cli draco r.glb public/models/heroes/<name>.glb
import bpy, bmesh, sys, math, json
from mathutils import Vector, Matrix
src, out, kind = sys.argv[-3], sys.argv[-2], sys.argv[-1]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)
sc = bpy.context.scene
for o in list(sc.objects):
    if o.type == 'MESH' and o.parent is None: bpy.data.objects.remove(o)
arm = next(o for o in sc.objects if o.type == 'ARMATURE')

def mat(name, rgb, emit=None, ems=0.0, rough=0.6, metal=0.0):
    m = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    m.use_nodes = True
    p = m.node_tree.nodes['Principled BSDF']
    p.inputs['Base Color'].default_value = (*rgb, 1)
    p.inputs['Roughness'].default_value = rough
    p.inputs['Metallic'].default_value = metal
    if emit:
        p.inputs['Emission Color'].default_value = (*emit, 1)
        p.inputs['Emission Strength'].default_value = ems
    return m

def srgb(h):
    h = h.lstrip('#'); c = [int(h[i:i+2], 16) / 255 for i in (0, 2, 4)]
    return tuple(((x + 0.055) / 1.055) ** 2.4 if x > 0.04045 else x / 12.92 for x in c)

def recolor(name, hexc, **kw):
    m = bpy.data.materials[name]; m.name = kw.pop('rename', name)
    p = m.node_tree.nodes['Principled BSDF']; p.inputs['Base Color'].default_value = (*srgb(hexc), 1)
    for k, v in kw.items():
        p.inputs[{'rough': 'Roughness', 'metal': 'Metallic'}[k]].default_value = v

def spiral_horn(base, direction, length, radius, m):
    bm = bmesh.new(); rings = 14; seg = 8
    d = Vector(direction).normalized(); q = d.to_track_quat('Z', 'Y')
    prev = None; first = None
    for i in range(rings + 1):
        t = i / rings; r = radius * (1 - t) ** 0.9 + 0.002
        ring = []
        for j in range(seg):
            a = j / seg * 2 * math.pi + t * 3 * math.pi
            rr = r * (1.0 if j % 2 == 0 else 0.78)
            ring.append(bm.verts.new(Vector(base) + q @ Vector((rr * math.cos(a), rr * math.sin(a), t * length))))
        if prev:
            for j in range(seg): bm.faces.new((prev[j], prev[(j + 1) % seg], ring[(j + 1) % seg], ring[j]))
        else: first = ring
        prev = ring
    bm.faces.new(list(reversed(first)))
    me = bpy.data.meshes.new('Horn'); bm.to_mesh(me); me.materials.append(m)
    for p in me.polygons: p.use_smooth = True
    return me

def attach(me, bone):
    o = bpy.data.objects.new(me.name, me); sc.collection.objects.link(o)
    bm_ = arm.matrix_world @ arm.data.bones[bone].matrix_local
    o.parent = arm; o.parent_type = 'BONE'; o.parent_bone = bone
    # BONE parenting is relative to bone tail; keep world placement
    tail = arm.matrix_world @ arm.data.bones[bone].tail_local
    o.matrix_parent_inverse = (Matrix.Translation(tail) @ bm_.to_3x3().to_4x4()).inverted()
    return o

if kind == 'unicorn':
    recolor('Main', '#f4eefc', rename='Coat', rough=0.35)
    recolor('Main_Light', '#ffffff', rename='Coat_Light', rough=0.35)
    recolor('Hair', '#b693ff', rename='Mane', rough=0.3)
    recolor('Hooves', '#e8c36a', rename='Hooves_Gold', rough=0.25, metal=0.8)
    recolor('Muzzle', '#e9d9f2')
    horn = mat('Horn', srgb('#ffe9a8'), emit=srgb('#fff1c2'), ems=0.6, rough=0.2, metal=0.6)
    attach(spiral_horn((0, -2.78, 4.42), (0, -0.62, 0.78), 1.05, 0.13, horn), 'Head')
elif kind == 'stag':
    recolor('Material', '#8a5a3b', rename='Coat')
    recolor('Material.003', '#f3e3c6', rename='Coat_Light')
    horns = next(o for o in sc.objects if o.name.startswith('Stag_Horns'))
    a = mat('Antler', srgb('#7dffb0'), emit=srgb('#3dff8a'), ems=0.9, rough=0.3)
    horns.data.materials.clear(); horns.data.materials.append(a)
    # blossoms on the antler tips
    pts = sorted(horns.data.vertices, key=lambda v: -(horns.matrix_world @ v.co).z)
    tips = []
    for v in pts:
        w = horns.matrix_world @ v.co
        if all((w - t).length > 0.35 for t in tips): tips.append(w)
        if len(tips) >= 8: break
    bl = mat('Blossom', srgb('#ffb3d9'), emit=srgb('#ff8cc6'), ems=0.7, rough=0.4)
    bm = bmesh.new()
    for t in tips:
        r = bmesh.ops.create_icosphere(bm, subdivisions=1, radius=0.09)
        bmesh.ops.translate(bm, verts=r['verts'], vec=t)
    me = bpy.data.meshes.new('Blossoms'); bm.to_mesh(me); me.materials.append(bl)
    attach(me, 'Head')

keep = {'Idle': 'Idle', 'Idle_2': 'Idle_Look', 'Idle_Headlow': 'Graze', 'Gallop': 'Gallop', 'Gallop_Jump': 'Leap',
        'Attack_Kick': 'Kick', 'Attack_Headbutt': 'Charge', 'Walk': 'Walk', 'Eating': 'Eating'}
for a in list(bpy.data.actions):
    base = a.name.split('|')[-1]
    if base in keep: a.name = keep[base]
    else: bpy.data.actions.remove(a)
# NLA tracks so every clip exports
arm.animation_data_create()
for ob in sc.objects:
    if ob.animation_data:
        for t in list(ob.animation_data.nla_tracks): ob.animation_data.nla_tracks.remove(t)
        ob.animation_data.action = None
for a in bpy.data.actions:
    tr = arm.animation_data.nla_tracks.new(); tr.name = a.name; st = tr.strips.new(a.name, 0, a)
arm.animation_data.action = None
bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', export_animation_mode='NLA_TRACKS', export_apply=False)
print('DONE', [a.name for a in bpy.data.actions])
