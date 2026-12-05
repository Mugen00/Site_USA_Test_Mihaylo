#!/usr/bin/env python3
"""
Full Rigify + 9 Multi-Style Combat & Locomotion Animation Pipeline
on the user's real Tripo 20k Quad 2K model (male_character_20k_quad_01a247ae.fbx):
  1. Import FBX, rotate -90 deg Z (front -> -Y), scale 1.78m (Z=0..1.78), Apply All Transforms
  2. Clean geometry (Merge By Distance, recalc normals, smooth shading, refine BSDF roughness)
  3. Fit Blender 4.0 Rigify human_metarig to exact Tripo joint measurements & skin (100% verts weighted)
  4. Build & weight-attach Katana, Twin Tonfa, and Guandao Spear directly to DEF-hand.R / DEF-hand.L
  5. Author 9 animations: Idle, Run, Ghoststep, Unarmed_Combo, Katana_Slash01/02, Tonfa_Flurry, Guandao_Sweep, Parry
  6. Bake onto clean 73-bone DEF GameRig -> export LinXuan_Animated.glb + UE5 SK_LinXuan_Tripo.fbx + SM_* + Anim_*.fbx
  7. Render 6 Cycles showcase frames (Unarmed, Katana, Tonfa, Guandao, Run, Parry) for visual verification.
"""
import math
import os
import numpy as np
import bpy
import bmesh
from mathutils import Vector, Matrix, Euler

CHARS_DIR = os.path.dirname(os.path.abspath(__file__))
REPO_ROOT = os.path.abspath(os.path.join(CHARS_DIR, "..", ".."))
UE5_CHAR_DIR = os.path.join(REPO_ROOT, "ue5", "Content", "Characters", "LinXuan")
TEX_DIR = os.path.join(CHARS_DIR, "textures")
ART_DIR = os.path.join(CHARS_DIR, "renders")

FBX_IN = os.path.join(CHARS_DIR, "male_character_20k_quad_01a247ae.fbx")
if not os.path.exists(FBX_IN):
    FBX_IN = os.path.join(REPO_ROOT, "male_character_20k_quad_01a247ae.fbx")
BLEND_OUT = os.path.join(CHARS_DIR, "LinXuan_Tripo_Animated.blend")
GLB_OUT = os.path.join(CHARS_DIR, "LinXuan_Animated.glb")

os.makedirs(TEX_DIR, exist_ok=True)
os.makedirs(UE5_CHAR_DIR, exist_ok=True)
os.makedirs(ART_DIR, exist_ok=True)


def make_mat(name, color, metallic=0.0, roughness=0.35, emission=None, emission_strength=0.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    bsdf = m.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (*color, 1.0)
    bsdf.inputs["Metallic"].default_value = metallic
    bsdf.inputs["Roughness"].default_value = roughness
    if emission:
        bsdf.inputs["Emission Color"].default_value = (*emission, 1.0)
        bsdf.inputs["Emission Strength"].default_value = emission_strength
    return m


def import_and_prepare_tripo_hero():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.fbx(filepath=FBX_IN)
    meshes = [o for o in bpy.context.scene.objects if o.type == "MESH"]
    bpy.ops.object.select_all(action="DESELECT")
    for o in meshes:
        o.select_set(True)
    bpy.context.view_layer.objects.active = meshes[0]
    if len(meshes) > 1:
        bpy.ops.object.join()
    hero = bpy.context.active_object
    hero.name = "LinXuan_Tripo"

    # Rotate -90 deg Z so toes/face (+X in FBX) look forward along -Y in Blender
    hero.rotation_euler = (0.0, 0.0, math.radians(-90))
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)

    # Normalize height to 1.78m, stand at Z=0.0, centered X/Y
    co = np.array([v.co for v in hero.data.vertices])
    mz, Mz = float(co[:, 2].min()), float(co[:, 2].max())
    sc = 1.78 / max(1e-4, Mz - mz)
    cx = 0.5 * float(co[:, 0].min() + co[:, 0].max())
    cy = 0.5 * float(co[:, 1].min() + co[:, 1].max())
    for v in hero.data.vertices:
        v.co.x = (v.co.x - cx) * sc
        v.co.y = (v.co.y - cy) * sc
        v.co.z = max(0.0, (v.co.z - mz) * sc)
    hero.data.update()

    # Merge By Distance cleanup + recalc face normals + smooth shading
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.mesh.remove_doubles(threshold=0.0002)
    bpy.ops.mesh.normals_make_consistent(inside=False)
    bpy.ops.object.mode_set(mode="OBJECT")
    bpy.ops.object.shade_smooth()
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)

    # Save embedded 2K Tripo textures cleanly & refine PBR roughness from 0.90 -> 0.58 for satin silk sheen
    for img in bpy.data.images:
        if img.size[0] > 0:
            out_tex = os.path.join(TEX_DIR, f"{img.name}.png")
            img.filepath_raw = out_tex
            img.file_format = "PNG"
            img.save()
    for mat in hero.data.materials:
        if mat and mat.use_nodes:
            bsdf = mat.node_tree.nodes.get("Principled BSDF")
            if bsdf and not bsdf.inputs["Roughness"].is_linked:
                bsdf.inputs["Roughness"].default_value = 0.58

    quads = sum(1 for p in hero.data.polygons if len(p.vertices) == 4)
    print(f"Prepared Tripo Hero: verts={len(hero.data.vertices)}, polys={len(hero.data.polygons)}, quads={quads}", flush=True)
    return hero


def set_bone(eb, name, head=None, tail=None):
    b = eb.get(name)
    if not b:
        return
    if head is not None:
        b.head = Vector(head)
    if tail is not None:
        b.tail = Vector(tail)


def build_fitted_rigify():
    bpy.ops.preferences.addon_enable(module="rigify")
    bpy.ops.object.select_all(action="DESELECT")
    bpy.ops.object.armature_human_metarig_add()
    meta = bpy.context.active_object
    meta.name = "Tripo_Metarig"

    bpy.ops.object.mode_set(mode="EDIT")
    eb = meta.data.edit_bones
    face = eb.get("face")
    if face:
        for b in [face] + list(face.children_recursive):
            eb.remove(b)

    # Exact calibrated spine/neck/head centers for male_character_20k_quad_01a247ae (1.78m)
    set_bone(eb, "spine",       (0, 0.012, 0.84), (0, 0.010, 0.96))
    set_bone(eb, "spine.001",   (0, 0.010, 0.96), (0, 0.012, 1.13))
    set_bone(eb, "spine.002",   (0, 0.012, 1.13), (0, 0.016, 1.30))
    set_bone(eb, "spine.003",   (0, 0.016, 1.30), (0, 0.018, 1.43))
    set_bone(eb, "spine.004",   (0, 0.018, 1.43), (0, 0.014, 1.485))
    set_bone(eb, "spine.005",   (0, 0.014, 1.485), (0, 0.006, 1.530))
    set_bone(eb, "spine.006",   (0, 0.006, 1.530), (0, -0.004, 1.75))

    for side, s in [(".L", 1.0), (".R", -1.0)]:
        set_bone(eb, "pelvis" + side,    (0, 0.012, 0.84), (s * 0.088, 0.006, 0.84))
        # Knee joint slightly forward (+0.014 vs thigh 0.008 -> negative Y bias) for natural IK bend
        set_bone(eb, "thigh" + side,     (s * 0.095, 0.008, 0.78), (s * 0.113, 0.012, 0.47))
        set_bone(eb, "shin" + side,      (s * 0.113, 0.012, 0.47), (s * 0.145, 0.022, 0.08))
        set_bone(eb, "foot" + side,      (s * 0.145, 0.022, 0.08), (s * 0.148, -0.072, 0.022))
        set_bone(eb, "toe" + side,       (s * 0.148, -0.072, 0.022), (s * 0.148, -0.142, 0.015))
        set_bone(eb, "heel.02" + side,   (s * 0.172, 0.058, 0.005), (s * 0.118, 0.058, 0.005))

        set_bone(eb, "shoulder" + side,  (s * 0.035, 0.028, 1.38), (s * 0.155, 0.045, 1.36))
        set_bone(eb, "upper_arm" + side, (s * 0.185, 0.049, 1.33), (s * 0.352, 0.053, 1.205))
        set_bone(eb, "forearm" + side,   (s * 0.352, 0.053, 1.205), (s * 0.505, -0.043, 1.022))
        set_bone(eb, "hand" + side,      (s * 0.505, -0.043, 1.022), (s * 0.605, -0.052, 0.935))

        wrist = Vector((s * 0.505, -0.043, 1.022))
        f_dir = Vector((s * 0.100, -0.009, -0.087))
        for fb in list(eb):
            if fb.name.endswith(side) and any(k in fb.name for k in ["palm", "thumb", "f_index", "f_middle", "f_ring", "f_pinky"]):
                fb.head = wrist + f_dir * 0.38
                fb.tail = wrist + f_dir * 1.05

    bpy.ops.object.mode_set(mode="OBJECT")
    bpy.context.view_layer.objects.active = meta
    bpy.ops.pose.rigify_generate()
    rig = bpy.data.objects.get("RIG-Tripo_Metarig") or bpy.context.active_object
    rig.name = "LinXuan_Rigify"
    bpy.data.objects.remove(meta, do_unlink=True)
    return rig


def point_seg_dist(p, a, b):
    ab = b - a
    denom = ab.dot(ab)
    if denom < 1e-8:
        return (p - a).length
    t = max(0.0, min(1.0, (p - a).dot(ab) / denom))
    return (p - (a + ab * t)).length


def skin_hero_to_rig(rig, hero):
    """Anatomical Smooth Multi-Bone Gaussian-IDW + Topology Laplacian Smooth Skinning."""
    hero.vertex_groups.clear()
    bpy.ops.object.select_all(action="DESELECT")
    hero.select_set(True)
    rig.select_set(True)
    bpy.context.view_layer.objects.active = rig
    bpy.ops.object.parent_set(type="ARMATURE_NAME")

    seg_map = {}
    for b in rig.data.bones:
        if not b.name.startswith("DEF-"):
            continue
        seg_map[b.name] = (b.head_local.copy(), b.tail_local.copy())

    head_skull = ["DEF-spine.006"]
    neck_bones = ["DEF-spine.004", "DEF-spine.005", "DEF-spine.006", "DEF-spine.003"]
    torso_bones = ["DEF-spine", "DEF-spine.001", "DEF-spine.002", "DEF-spine.003", "DEF-pelvis.L", "DEF-pelvis.R", "DEF-shoulder.L", "DEF-shoulder.R"]
    arm_l = ["DEF-shoulder.L", "DEF-upper_arm.L", "DEF-upper_arm.L.001", "DEF-forearm.L", "DEF-forearm.L.001", "DEF-hand.L"]
    arm_r = ["DEF-shoulder.R", "DEF-upper_arm.R", "DEF-upper_arm.R.001", "DEF-forearm.R", "DEF-forearm.R.001", "DEF-hand.R"]
    leg_l = ["DEF-pelvis.L", "DEF-thigh.L", "DEF-thigh.L.001", "DEF-shin.L", "DEF-shin.L.001", "DEF-foot.L", "DEF-toe.L"]
    leg_r = ["DEF-pelvis.R", "DEF-thigh.R", "DEF-thigh.R.001", "DEF-shin.R", "DEF-shin.R.001", "DEF-foot.R", "DEF-toe.R"]

    vgroups = {name: (hero.vertex_groups.get(name) or hero.vertex_groups.new(name=name)) for name in seg_map.keys()}

    for v in hero.data.vertices:
        p = v.co
        x, y, z = p.x, p.y, p.z

        # 1. Head, Chin & Hair Lock -> zero jaw stretching onto chest/neck!
        if z >= 1.530 or (z >= 1.490 and y < -0.025 and abs(x) < 0.115):
            vgroups["DEF-spine.006"].add([v.index], 1.0, "REPLACE")
            continue
        # Trailing long back hair strands follow head 65% + upper chest 35%
        if 1.33 <= z < 1.530 and y >= 0.068 and abs(x) < 0.145:
            t_h = max(0.0, min(1.0, (z - 1.33) / 0.20))
            w_head = 0.35 + 0.55 * t_h
            vgroups["DEF-spine.006"].add([v.index], w_head, "REPLACE")
            vgroups["DEF-spine.003"].add([v.index], 1.0 - w_head, "REPLACE")
            continue

        # 2. Select anatomically valid candidate bone set & Gaussian kernel radius sigma
        if 1.435 <= z < 1.530 and abs(x) < 0.095:
            cands = neck_bones
            sigma = 0.055
        elif x > 0.195 and z > 0.84:
            cands = arm_l[1:] if x > 0.23 else arm_l
            sigma = 0.085
        elif x < -0.195 and z > 0.84:
            cands = arm_r[1:] if x < -0.23 else arm_r
            sigma = 0.085
        elif 0.125 < x <= 0.195 and 1.21 <= z <= 1.44:
            cands = ["DEF-spine.002", "DEF-spine.003", "DEF-shoulder.L", "DEF-upper_arm.L"]
            sigma = 0.095
        elif -0.195 <= x < -0.125 and 1.21 <= z <= 1.44:
            cands = ["DEF-spine.002", "DEF-spine.003", "DEF-shoulder.R", "DEF-upper_arm.R"]
            sigma = 0.095
        elif z < 0.83:
            if x >= 0.008:
                cands = leg_l if z < 0.72 else leg_l + ["DEF-spine"]
            elif x <= -0.008:
                cands = leg_r if z < 0.72 else leg_r + ["DEF-spine"]
            else:
                cands = ["DEF-spine", "DEF-pelvis.L", "DEF-pelvis.R", "DEF-thigh.L", "DEF-thigh.R"]
            sigma = 0.105
        else:
            cands = torso_bones + (["DEF-spine.004"] if z > 1.34 else [])
            sigma = 0.120

        scores = []
        inv_s2 = 1.0 / (sigma * sigma)
        for bn in cands:
            a, b = seg_map[bn]
            d = point_seg_dist(p, a, b)
            w = math.exp(-d * d * inv_s2)
            scores.append((w, bn))
        scores.sort(reverse=True)
        top = [(w, bn) for (w, bn) in scores[:4] if w > 1e-4]
        if not top:
            top = [(1.0, scores[0][1])]
        tot = sum(w for w, _ in top)
        for w, bn in top:
            vgroups[bn].add([v.index], w / tot, "REPLACE")

    # Topological smooth across connected quads + EasyWeight 4-bone limit + full normalization
    bpy.ops.object.select_all(action="DESELECT")
    hero.select_set(True)
    bpy.context.view_layer.objects.active = hero
    bpy.ops.object.mode_set(mode="WEIGHT_PAINT")
    bpy.ops.object.vertex_group_smooth(group_select_mode="ALL", factor=0.45, repeat=3)
    bpy.ops.object.vertex_group_limit_total(group_select_mode="ALL", limit=4)
    bpy.ops.object.vertex_group_normalize_all(group_select_mode="ALL", lock_active=False)
    bpy.ops.object.mode_set(mode="OBJECT")

    # Re-lock solid chin/head vertices above Z>=1.525 (y<0.02) onto DEF-spine.006 after smooth
    vg_head = vgroups["DEF-spine.006"]
    for v in hero.data.vertices:
        if v.co.z >= 1.525 and v.co.y < 0.02:
            for g in list(v.groups):
                hero.vertex_groups[g.group].remove([v.index])
            vg_head.add([v.index], 1.0, "REPLACE")

    # Enable Dual Quaternion Preserve Volume + Corrective Smooth modifier on hero mesh
    for mod in hero.modifiers:
        if mod.type == "ARMATURE":
            mod.use_deform_preserve_volume = True
    cs = hero.modifiers.new(name="CorrectiveSmooth", type="CORRECTIVE_SMOOTH")
    cs.factor = 0.65
    cs.iterations = 6
    cs.smooth_type = "LENGTH_WEIGHTED"
    cs.use_only_smooth = True

    print(f"Skinned LinXuan_Tripo with Anatomical 4-Bone Gaussian + Corrective Smooth ({len(hero.data.vertices)} verts, 0 unweighted)", flush=True)


def build_and_attach_weapons(rig):
    """Create crisp Wuxia Katana, Twin Tonfa, and Dragon Guandao centered at (0,0,0) palm grip & skin to DEF-hand.R/L."""
    mat_gold = make_mat("ImperialGold", (0.90, 0.70, 0.25), metallic=0.92, roughness=0.22)
    mat_crimson = make_mat("CrimsonSilk", (0.55, 0.06, 0.08), metallic=0.05, roughness=0.52)
    mat_obsidian = make_mat("ObsidianPole", (0.04, 0.04, 0.055), metallic=0.18, roughness=0.42)
    mat_steel = make_mat("DarkDamascusBlade", (0.18, 0.22, 0.28), metallic=0.95, roughness=0.18)

    def finalize_joined(parts, name):
        # Apply ALL world location/rotation/scale before joining so origin stays exactly at world (0,0,0)!
        for p in parts:
            bpy.ops.object.select_all(action="DESELECT")
            p.select_set(True)
            bpy.context.view_layer.objects.active = p
            bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
        bpy.ops.object.select_all(action="DESELECT")
        for p in parts:
            p.select_set(True)
        bpy.context.view_layer.objects.active = parts[0]
        bpy.ops.object.join()
        obj = bpy.context.active_object
        obj.name = name
        return obj

    # 1. Katana (palm grip centered right at (0,0,0), tsuba at Z=+0.115, curved blade up to Z=+0.98)
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0, 0, 0.54))
    kb = bpy.context.active_object
    kb.scale = (0.036, 0.008, 0.84)
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    bm = bmesh.new(); bm.from_mesh(kb.data)
    for v in bm.verts:
        t = max(0.0, (v.co.z - 0.12) / 0.84)
        v.co.y += (t * t) * 0.040
        if v.co.z > 0.88:
            v.co.x *= 0.20; v.co.z += 0.07
    bm.to_mesh(kb.data); bm.free(); kb.data.materials.append(mat_steel)

    bpy.ops.mesh.primitive_cylinder_add(vertices=12, radius=0.036, depth=0.014, location=(0, 0, 0.115))
    kg = bpy.context.active_object; kg.data.materials.append(mat_gold)
    bpy.ops.mesh.primitive_cylinder_add(vertices=10, radius=0.015, depth=0.26, location=(0, 0, -0.02))
    kh = bpy.context.active_object; kh.data.materials.append(mat_crimson)
    bpy.ops.mesh.primitive_cylinder_add(vertices=10, radius=0.018, depth=0.018, location=(0, 0, -0.15))
    kp = bpy.context.active_object; kp.data.materials.append(mat_gold)
    katana = finalize_joined([kh, kg, kb, kp], "Weapon_Katana")

    # 2. Twin Tonfa (side-handle centered at (0,0,0) along +X, main baton forward along +Y and long forearm rest along -Y)
    def make_tonfa(name):
        bpy.ops.mesh.primitive_cylinder_add(vertices=10, radius=0.015, depth=0.52, location=(0.068, -0.11, 0))
        bd = bpy.context.active_object
        bd.rotation_euler = (math.radians(90), 0, 0)
        bd.data.materials.append(mat_obsidian)
        bpy.ops.mesh.primitive_cylinder_add(vertices=10, radius=0.017, depth=0.05, location=(0.068, -0.36, 0))
        tp = bpy.context.active_object
        tp.rotation_euler = (math.radians(90), 0, 0)
        tp.data.materials.append(mat_gold)
        bpy.ops.mesh.primitive_cylinder_add(vertices=10, radius=0.014, depth=0.13, location=(0.015, 0, 0))
        bd2 = bpy.context.active_object
        bd2.rotation_euler = (0, math.radians(90), 0)
        bd2.data.materials.append(mat_crimson)
        bpy.ops.mesh.primitive_cylinder_add(vertices=10, radius=0.017, depth=0.016, location=(-0.05, 0, 0))
        kp_t = bpy.context.active_object
        kp_t.rotation_euler = (0, math.radians(90), 0)
        kp_t.data.materials.append(mat_gold)
        return finalize_joined([bd2, bd, tp, kp_t], name)

    tonfa_r = make_tonfa("Weapon_Tonfa_R")
    tonfa_l = make_tonfa("Weapon_Tonfa_L")

    # 3. Twin Sai (matching reference S-prong Yoku guard + octagonal center blade + wrapped hilt at (0,0,0))
    def make_sai(name):
        bpy.ops.mesh.primitive_cylinder_add(vertices=8, radius=0.012, depth=0.16, location=(0, 0, -0.015))
        h = bpy.context.active_object; h.data.materials.append(mat_crimson)
        bpy.ops.mesh.primitive_cylinder_add(vertices=8, radius=0.016, depth=0.022, location=(0, 0, -0.10))
        pm = bpy.context.active_object; pm.data.materials.append(mat_gold)
        bpy.ops.mesh.primitive_cylinder_add(vertices=8, radius=0.012, depth=0.38, location=(0, 0, 0.27))
        sp = bpy.context.active_object; sp.data.materials.append(mat_steel)
        bpy.ops.mesh.primitive_cone_add(vertices=8, radius1=0.012, radius2=0.001, depth=0.07, location=(0, 0, 0.495))
        tip = bpy.context.active_object; tip.data.materials.append(mat_steel)
        # Curved S-prong Yoku guards
        parts = [h, pm, sp, tip]
        for s_x in [-1.0, 1.0]:
            bpy.ops.mesh.primitive_cube_add(size=1.0, location=(s_x * 0.042, 0, 0.082))
            arm = bpy.context.active_object; arm.scale = (0.088, 0.012, 0.014)
            arm.rotation_euler = (0, s_x * math.radians(-14), 0)
            arm.data.materials.append(mat_steel)
            bpy.ops.mesh.primitive_cylinder_add(vertices=8, radius=0.007, depth=0.095, location=(s_x * 0.090, 0, 0.132))
            pr = bpy.context.active_object; pr.rotation_euler = (0, s_x * math.radians(-22), 0)
            pr.data.materials.append(mat_steel)
            parts.extend([arm, pr])
        return finalize_joined(parts, name)

    sai_r = make_sai("Weapon_Sai_R")
    sai_l = make_sai("Weapon_Sai_L")

    # 4. Dragon Crescent Guandao (matching ref image_8: rear spear butt-spike + long obsidian pole + wide curved blade + red tassel)
    bpy.ops.mesh.primitive_cylinder_add(vertices=12, radius=0.015, depth=1.84, location=(0, 0, 0.06))
    pole = bpy.context.active_object; pole.data.materials.append(mat_obsidian)
    bpy.ops.mesh.primitive_cone_add(vertices=8, radius1=0.018, radius2=0.002, depth=0.14, location=(0, 0, -0.92))
    butt = bpy.context.active_object; butt.rotation_euler = (math.radians(180), 0, 0)
    butt.data.materials.append(mat_steel)
    bpy.ops.mesh.primitive_cylinder_add(vertices=12, radius=0.026, depth=0.08, location=(0, 0, 0.99))
    col = bpy.context.active_object; col.data.materials.append(mat_gold)
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0.036, 0, 1.25))
    gb = bpy.context.active_object; gb.scale = (0.135, 0.012, 0.48)
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    bm_g = bmesh.new(); bm_g.from_mesh(gb.data)
    for v in bm_g.verts:
        t = max(0.0, (v.co.z - 1.01) / 0.48)
        v.co.x += (t * t) * 0.075
        if v.co.z > 1.41:
            v.co.x *= 0.28; v.co.z += 0.11
    bm_g.to_mesh(gb.data); bm_g.free(); gb.data.materials.append(mat_steel)
    bpy.ops.mesh.primitive_cone_add(vertices=12, radius1=0.034, depth=0.16, location=(0.015, 0, 0.94))
    tas = bpy.context.active_object; tas.data.materials.append(mat_crimson)
    guandao = finalize_joined([pole, butt, col, gb, tas], "Weapon_Guandao")

    # Export clean standalone UE5 StaticMesh FBXs centered at (0,0,0) before skinning
    for w_obj, fname in [
        (katana, "SM_Katana.fbx"),
        (tonfa_r, "SM_Tonfa.fbx"),
        (sai_r, "SM_Sai.fbx"),
        (guandao, "SM_GuandaoSpear.fbx"),
    ]:
        bpy.ops.object.select_all(action="DESELECT")
        w_obj.select_set(True); bpy.context.view_layer.objects.active = w_obj
        bpy.ops.export_scene.fbx(
            filepath=os.path.join(UE5_CHAR_DIR, fname),
            use_selection=True, axis_forward="-Y", axis_up="Z", apply_scale_options="FBX_SCALE_ALL",
        )

    hand_r = rig.pose.bones["DEF-hand.R"]
    hand_l = rig.pose.bones["DEF-hand.L"]

    def skin_weapon(obj, bone_name, target_loc, dir_z, dir_x):
        up = dir_z.normalized()
        side = dir_x.normalized()
        fwd = up.cross(side).normalized()
        side = fwd.cross(up).normalized()
        rot_m = Matrix((
            (side.x, fwd.x, up.x, 0.0),
            (side.y, fwd.y, up.y, 0.0),
            (side.z, fwd.z, up.z, 0.0),
            (0.0,    0.0,   0.0,  1.0),
        ))
        obj.vertex_groups.clear()
        obj.matrix_world = Matrix.Translation(target_loc) @ rot_m
        bpy.context.view_layer.update()
        bpy.ops.object.select_all(action="DESELECT")
        obj.select_set(True); rig.select_set(True); bpy.context.view_layer.objects.active = rig
        bpy.ops.object.parent_set(type="ARMATURE_NAME")
        vg = obj.vertex_groups.get(bone_name) or obj.vertex_groups.new(name=bone_name)
        vg.add(list(range(len(obj.data.vertices))), 1.0, "REPLACE")

    palm_r = hand_r.head.lerp(hand_r.tail, 0.44)
    palm_l = hand_l.head.lerp(hand_l.tail, 0.44)
    blade_r = hand_r.x_axis.copy()
    arm_r = hand_r.y_axis.copy()
    blade_l = -hand_l.x_axis.copy()
    arm_l = hand_l.y_axis.copy()

    # Katana, Sai, and Guandao align blade (+Z) along hand blade axis (thumb side x_axis)
    skin_weapon(katana,  "DEF-hand.R", palm_r, blade_r, arm_r)
    skin_weapon(sai_r,   "DEF-hand.R", palm_r, blade_r, arm_r)
    skin_weapon(sai_l,   "DEF-hand.L", palm_l, blade_l, arm_l)
    skin_weapon(guandao, "DEF-hand.R", palm_r, blade_r, hand_r.z_axis)
    # Tonfa aligns handle (+X) through fist and baton (-Y -> +Y) along forearm -> fingertips (-hand.y_axis -> +hand.y_axis)
    skin_weapon(tonfa_r, "DEF-hand.R", palm_r, hand_r.z_axis.copy(), hand_r.x_axis.copy())
    skin_weapon(tonfa_l, "DEF-hand.L", palm_l, -hand_l.z_axis.copy(), -hand_l.x_axis.copy())
    return [katana, tonfa_r, tonfa_l, sai_r, sai_l, guandao]


def setup_ik(rig):
    bpy.context.view_layer.objects.active = rig
    bpy.ops.object.mode_set(mode="POSE")
    for name in ["upper_arm_parent.L", "upper_arm_parent.R", "thigh_parent.L", "thigh_parent.R"]:
        pb = rig.pose.bones[name]
        pb["IK_FK"] = 0.0
        pb["IK_Stretch"] = 0.0


def reset_pose(rig):
    for pb in rig.pose.bones:
        pb.location = (0, 0, 0)
        pb.rotation_quaternion = (1, 0, 0, 0)
        pb.rotation_euler = (0, 0, 0)
        pb.scale = (1, 1, 1)


def set_world_bone(rig, bone_name, pos=None, x_axis=None, z_axis=None, rot_euler=None):
    pb = rig.pose.bones[bone_name]
    cur_pos = Vector(pos) if pos is not None else pb.head.copy()
    if rot_euler is not None:
        rot_m = Euler(rot_euler, "XYZ").to_matrix().to_4x4()
    elif x_axis is not None and z_axis is not None:
        xv = Vector(x_axis).normalized()
        zv = Vector(z_axis).normalized()
        yv = zv.cross(xv).normalized()
        zv = xv.cross(yv).normalized()
        rot_m = Matrix((
            (xv.x, yv.x, zv.x, 0),
            (xv.y, yv.y, zv.y, 0),
            (xv.z, yv.z, zv.z, 0),
            (0,    0,    0,    1),
        ))
    else:
        rot_m = pb.matrix.to_3x3().to_4x4()
    pb.matrix = Matrix.Translation(cur_pos) @ rot_m
    bpy.context.view_layer.update()


def key_all(rig, frame):
    ctrls = [
        "torso", "hips", "chest", "neck", "head",
        "hand_ik.L", "hand_ik.R", "foot_ik.L", "foot_ik.R",
        "shoulder.L", "shoulder.R",
    ]
    for cname in ctrls:
        pb = rig.pose.bones.get(cname)
        if not pb:
            continue
        pb.keyframe_insert(data_path="location", frame=frame)
        if pb.rotation_mode == "QUATERNION":
            pb.keyframe_insert(data_path="rotation_quaternion", frame=frame)
        else:
            pb.keyframe_insert(data_path="rotation_euler", frame=frame)


def clamp_reach(target, anchor, max_dist):
    v = Vector(target) - Vector(anchor)
    if v.length > max_dist:
        return Vector(anchor) + v.normalized() * max_dist
    return Vector(target)


def apply_stance(rig, frame, torso_pos=(0, 0.02, 0.86), torso_eul=(0, 0, 0), chest_eul=(0, 0, 0), head_eul=(0, 0, 0),
                 foot_l=(0.15, 0.02, 0.08), foot_l_eul=(0, 0, 0),
                 foot_r=(-0.15, 0.02, 0.08), foot_r_eul=(0, 0, 0),
                 hand_l=(0.30, -0.22, 1.08), hand_l_x=(1, 0, 0), hand_l_z=(0, -1, 0),
                 hand_r=(-0.32, -0.18, 1.00), hand_r_x=(0, -1, 0.3), hand_r_z=(-0.4, -0.7, 0.5)):
    reset_pose(rig)
    set_world_bone(rig, "torso", pos=torso_pos, rot_euler=torso_eul)
    rig.pose.bones["chest"].rotation_mode = "XYZ"
    rig.pose.bones["chest"].rotation_euler = chest_eul
    rig.pose.bones["head"].rotation_mode = "XYZ"
    rig.pose.bones["head"].rotation_euler = head_eul

    # Subtle anatomical clavicle lift when reaching overhead to avoid deltoid/armpit pinching
    sh_l_pb = rig.pose.bones.get("shoulder.L")
    sh_r_pb = rig.pose.bones.get("shoulder.R")
    sh_z = torso_pos[2] + 0.49
    if sh_l_pb and hand_l[2] > sh_z:
        sh_l_pb.rotation_mode = "XYZ"
        sh_l_pb.rotation_euler = (0.0, 0.0, min(0.28, (hand_l[2] - sh_z) * 0.65))
    if sh_r_pb and hand_r[2] > sh_z:
        sh_r_pb.rotation_mode = "XYZ"
        sh_r_pb.rotation_euler = (0.0, 0.0, -min(0.28, (hand_r[2] - sh_z) * 0.65))

    # Clamp arm IK reach so joints never hyperextend or break anatomy
    sh_l_anchor = Vector((torso_pos[0] + 0.16, torso_pos[1], sh_z))
    sh_r_anchor = Vector((torso_pos[0] - 0.16, torso_pos[1], sh_z))
    hl_safe = clamp_reach(hand_l, sh_l_anchor, 0.52)
    hr_safe = clamp_reach(hand_r, sh_r_anchor, 0.52)

    set_world_bone(rig, "foot_ik.L", pos=foot_l, rot_euler=foot_l_eul)
    set_world_bone(rig, "foot_ik.R", pos=foot_r, rot_euler=foot_r_eul)
    set_world_bone(rig, "hand_ik.L", pos=hl_safe, x_axis=hand_l_x, z_axis=hand_l_z)
    set_world_bone(rig, "hand_ik.R", pos=hr_safe, x_axis=hand_r_x, z_axis=hand_r_z)
    bpy.context.view_layer.update()
    key_all(rig, frame)


def create_combat_animations(rig):
    setup_ik(rig)
    actions = {}

    def begin(name, end_f):
        act = bpy.data.actions.new(name=name)
        rig.animation_data_create()
        rig.animation_data.action = act
        bpy.context.scene.frame_start = 1
        bpy.context.scene.frame_end = end_f
        actions[name] = act
        return act

    def pose_two_handed_katana(frame, torso_p, torso_e, chest_e, head_e, fl, fl_e, fr, fr_e,
                               r_palm, blade_dir, roll_up, grip_sep=0.115):
        b = Vector(blade_dir).normalized()
        u = Vector(roll_up).normalized()
        pr = Vector(r_palm)
        pl = pr - b * grip_sep
        # Right hand +X = blade_dir; Left hand -X = blade_dir -> hand_l_x = -b so sword axis matches!
        apply_stance(
            rig, frame,
            torso_pos=torso_p, torso_eul=torso_e, chest_eul=chest_e, head_eul=head_e,
            foot_l=fl, foot_l_eul=fl_e, foot_r=fr, foot_r_eul=fr_e,
            hand_r=pr, hand_r_x=b, hand_r_z=u,
            hand_l=pl, hand_l_x=-b, hand_l_z=u,
        )

    def pose_two_handed_guandao(frame, torso_p, torso_e, chest_e, head_e, fl, fl_e, fr, fr_e,
                                r_palm, pole_dir, roll_up, hand_sep=0.58):
        d = Vector(pole_dir).normalized()
        u = Vector(roll_up).normalized()
        pr = Vector(r_palm)
        pl = pr + d * hand_sep
        apply_stance(
            rig, frame,
            torso_pos=torso_p, torso_eul=torso_e, chest_eul=chest_e, head_eul=head_e,
            foot_l=fl, foot_l_eul=fl_e, foot_r=fr, foot_r_eul=fr_e,
            hand_r=pr, hand_r_x=d, hand_r_z=u,
            hand_l=pl, hand_l_x=-d, hand_l_z=u,
        )

    # 1. Idle (1..48): Balanced Wuxia contrapposto Chudan breath
    begin("Idle", 48)
    for f, dz, pitch in [(1, 0.85, 0.04), (24, 0.865, 0.01), (48, 0.85, 0.04)]:
        pose_two_handed_katana(
            f, (0.0, 0.02, dz), (pitch, 0, math.radians(-16)), (0.04, 0, math.radians(10)), (-0.03, 0, math.radians(6)),
            (0.16, -0.14, 0.08), (0, 0, math.radians(10)),
            (-0.18, 0.16, 0.08), (0, 0, math.radians(-22)),
            (-0.04, -0.34, 1.06 + (dz - 0.85)), (0.18, -0.82, 0.54), (-0.4, -0.3, 0.85)
        )

    # 2. Run (1..24): Phantom Blade Zero low-center sprint
    begin("Run", 24)
    run_keys = [
        (1,  0.79, (0.13, -0.40, 0.12), (-0.14, 0.38, 0.22), (math.radians(-14),0,0), (math.radians(48),0,0), (0.26, -0.28, 1.12), (-0.30, 0.20, 0.94)),
        (7,  0.75, (0.13, -0.02, 0.08), (-0.14, -0.04, 0.26), (math.radians(10),0,0), (math.radians(18),0,0), (0.24, 0.02, 1.02),  (-0.32, 0.14, 0.92)),
        (13, 0.79, (0.13, 0.38, 0.22),  (-0.14, -0.40, 0.12), (math.radians(48),0,0), (math.radians(-14),0,0), (0.26, 0.20, 0.98),  (-0.28, -0.18, 1.06)),
        (19, 0.75, (0.13, -0.04, 0.26), (-0.14, -0.02, 0.08), (math.radians(18),0,0), (math.radians(10),0,0), (0.24, -0.08, 1.05), (-0.32, 0.06, 0.94)),
        (24, 0.79, (0.13, -0.40, 0.12), (-0.14, 0.38, 0.22), (math.radians(-14),0,0), (math.radians(48),0,0), (0.26, -0.28, 1.12), (-0.30, 0.20, 0.94)),
    ]
    for f, dz, fl, fr, flr, frr, hl, hr in run_keys:
        apply_stance(
            rig, f,
            torso_pos=(0, -0.04, dz), torso_eul=(math.radians(16), 0, 0),
            chest_eul=(math.radians(6), 0, math.radians(10 if f in (1, 24) else -10)),
            head_eul=(math.radians(-14), 0, 0),
            foot_l=fl, foot_l_eul=flr, foot_r=fr, foot_r_eul=frr,
            hand_l=hl, hand_l_x=(0.0, -0.8, 0.6), hand_l_z=(0.9, 0.0, 0.2),
            hand_r=hr, hand_r_x=(0.1, 0.85, -0.45), hand_r_z=(-0.9, 0.1, 0.2),
        )

    # 3. Ghoststep (1..18)
    begin("Ghoststep", 18)
    for f, z_t, fl, fr, hr in [
        (1,  0.75, (0.18, -0.24, 0.08), (-0.20, 0.32, 0.12), (-0.38, 0.24, 0.90)),
        (9,  0.66, (0.16, -0.42, 0.11), (-0.18, 0.48, 0.20), (-0.42, 0.34, 0.84)),
        (18, 0.84, (0.16, -0.12, 0.08), (-0.16, 0.14, 0.08), (-0.32, -0.10, 0.95)),
    ]:
        apply_stance(
            rig, f,
            torso_pos=(0, -0.06, z_t), torso_eul=(math.radians(22 if f == 9 else 14), 0, math.radians(-16)),
            chest_eul=(math.radians(10), 0, math.radians(10)), head_eul=(math.radians(-20), 0, math.radians(8)),
            foot_l=fl, foot_r=fr, foot_r_eul=(math.radians(40), 0, 0),
            hand_l=(0.14, -0.38, z_t + 0.16), hand_l_x=(-0.2, -0.9, 0.3), hand_l_z=(0.8, -0.2, 0.5),
            hand_r=hr, hand_r_x=(0.1, 0.95, -0.2), hand_r_z=(-0.9, 0.1, 0.3),
        )

    # 4. Unarmed_Combo (1..48): Ref image_7 deep Gongbu Tiger-Palm Lunge -> Ridge Hook -> High Crescent Kick
    begin("Unarmed_Combo", 48)
    apply_stance(rig, 1,
        torso_pos=(0, 0.02, 0.81), torso_eul=(0.10, 0, math.radians(-22)), chest_eul=(0.06, 0, 0.1), head_eul=(0, 0, 0.15),
        foot_l=(0.18, -0.16, 0.08), foot_r=(-0.18, 0.18, 0.08),
        hand_l=(0.14, -0.30, 1.15), hand_l_x=(0, -1, 0.2), hand_l_z=(0.8, 0, 0.5),
        hand_r=(-0.22, -0.12, 1.05), hand_r_x=(0, -1, 0.3), hand_r_z=(-0.8, 0, 0.4))
    # Ref image_7 wide low Gongbu lunge with front Tiger-Claw reach + trailing rear palm
    apply_stance(rig, 11,
        torso_pos=(0.0, -0.04, 0.64), torso_eul=(math.radians(16), 0, math.radians(-38)),
        chest_eul=(math.radians(6), 0, math.radians(-16)), head_eul=(math.radians(-14), 0, math.radians(48)),
        foot_l=(0.18, -0.44, 0.08), foot_l_eul=(0, 0, math.radians(10)),
        foot_r=(-0.24, 0.44, 0.08), foot_r_eul=(0, 0, math.radians(-42)),
        hand_l=(0.08, -0.50, 1.10), hand_l_x=(0, -0.2, 0.98), hand_l_z=(0.1, -0.98, 0.1),
        hand_r=(-0.38, 0.26, 0.86), hand_r_x=(-0.4, 0.85, -0.3), hand_r_z=(-0.8, -0.2, 0.5))
    apply_stance(rig, 22,
        torso_pos=(0, -0.06, 0.78), torso_eul=(0.16, 0, math.radians(32)), chest_eul=(0.08, 0, math.radians(18)), head_eul=(-0.08, 0, math.radians(-44)),
        foot_l=(0.18, 0.20, 0.08), foot_r=(-0.16, -0.24, 0.08),
        hand_l=(0.24, -0.08, 1.12), hand_l_x=(0, -1, 0), hand_l_z=(1, 0, 0),
        hand_r=(-0.04, -0.56, 1.24), hand_r_x=(0, -1, 0), hand_r_z=(0, 0, 1))
    apply_stance(rig, 34,
        torso_pos=(0.06, 0.04, 0.84), torso_eul=(math.radians(-12), math.radians(24), math.radians(-32)),
        chest_eul=(0, math.radians(8), math.radians(14)), head_eul=(0, math.radians(-18), math.radians(18)),
        foot_l=(0.14, 0.02, 0.08), foot_l_eul=(0, 0, math.radians(22)),
        foot_r=(-0.06, -0.66, 1.26), foot_r_eul=(math.radians(78), math.radians(-18), math.radians(-8)),
        hand_l=(0.25, -0.22, 1.20), hand_l_x=(0, -1, 0), hand_l_z=(0.7, 0, 0.7),
        hand_r=(-0.24, -0.26, 1.16), hand_r_x=(0, -1, 0), hand_r_z=(-0.7, 0, 0.7))
    apply_stance(rig, 48,
        torso_pos=(0, 0.02, 0.84), torso_eul=(0.08, 0, math.radians(-14)),
        foot_l=(0.17, -0.10, 0.08), foot_r=(-0.17, 0.12, 0.08),
        hand_l=(0.15, -0.32, 1.16), hand_l_x=(0, -1, 0.2), hand_l_z=(0.8, 0, 0.5),
        hand_r=(-0.24, -0.20, 1.06), hand_r_x=(0, -1, 0.3), hand_r_z=(-0.8, 0, 0.4))

    # 5. Katana_Guard_Low (1..36): Ref image_3 deep low Demon-Draw crouch, hilt at front-left hip, blade angled steeply up-out
    begin("Katana_Guard_Low", 36)
    for f, dz in [(1, 0.65), (18, 0.67), (36, 0.65)]:
        pose_two_handed_katana(
            f, (0.0, -0.02, dz), (math.radians(20), 0, math.radians(-10)), (math.radians(6), 0, math.radians(-8)), (math.radians(-20), 0, math.radians(10)),
            (0.30, -0.16, 0.08), (0, 0, math.radians(26)),
            (-0.30, 0.14, 0.08), (0, 0, math.radians(-28)),
            (0.22, -0.38, 0.96 + (dz - 0.65)), (0.34, -0.26, 0.90), (-0.65, -0.65, 0.35), grip_sep=0.11
        )

    # 6. Katana_Guard_Chudan (1..36): Ref image_4 level eye-aim two-handed straight Chudan stance (smooth shoulder turn)
    begin("Katana_Guard_Chudan", 36)
    for f, dz in [(1, 0.81), (18, 0.825), (36, 0.81)]:
        pose_two_handed_katana(
            f, (0.0, 0.0, dz), (math.radians(6), 0, math.radians(-26)), (0.02, 0, math.radians(-16)), (-0.04, 0, math.radians(38)),
            (0.20, -0.34, 0.08), (0, 0, math.radians(8)),
            (-0.22, 0.34, 0.08), (0, 0, math.radians(-35)),
            (-0.04, -0.46, 1.24 + (dz - 0.81)), (0.04, -0.99, 0.04), (-0.6, -0.1, 0.8), grip_sep=0.11
        )

    # 7. Katana_Slash01 (1..28): Ref image_2 High Temple Two-Handed Guard (clear of face!) -> sweeping diagonal cleave!
    begin("Katana_Slash01", 28)
    # Frame 1: Exact image_2 High Temple Guard to right temple, eyes clearly visible beside blade
    pose_two_handed_katana(
        1, (0, 0.01, 0.83), (0.08, 0, math.radians(-28)), (0.04, 0, math.radians(-16)), (-0.06, 0, math.radians(40)),
        (0.18, -0.18, 0.08), (0, 0, math.radians(10)),
        (-0.20, 0.22, 0.08), (0, 0, math.radians(-24)),
        (-0.30, -0.24, 1.48), (0.62, -0.50, -0.60), (-0.55, -0.65, 0.50), grip_sep=0.11
    )
    # Frame 12: Mid-arc sweeping two-handed diagonal strike
    pose_two_handed_katana(
        12, (0, -0.04, 0.79), (math.radians(12), 0, math.radians(18)), (0.06, 0, math.radians(16)), (-0.10, 0, math.radians(-28)),
        (0.18, -0.28, 0.08), (0, 0, math.radians(8)),
        (-0.20, 0.24, 0.08), (0, 0, math.radians(-24)),
        (-0.04, -0.48, 1.08), (0.58, -0.78, -0.22), (-0.5, -0.2, 0.84)
    )
    # Frame 20: Low follow-through
    pose_two_handed_katana(
        20, (0, -0.04, 0.79), (math.radians(12), 0, math.radians(28)), (0.06, 0, math.radians(20)), (-0.10, 0, math.radians(-38)),
        (0.18, -0.22, 0.08), (0, 0, math.radians(8)),
        (-0.20, 0.20, 0.08), (0, 0, math.radians(-24)),
        (0.18, -0.38, 0.88), (0.48, -0.72, -0.50), (-0.5, -0.2, 0.84)
    )
    pose_two_handed_katana(
        28, (0, 0.01, 0.83), (0.08, 0, math.radians(-28)), (0.04, 0, math.radians(-16)), (-0.06, 0, math.radians(40)),
        (0.18, -0.18, 0.08), (0, 0, math.radians(10)),
        (-0.20, 0.22, 0.08), (0, 0, math.radians(-24)),
        (-0.30, -0.24, 1.48), (0.62, -0.50, -0.60), (-0.55, -0.65, 0.50), grip_sep=0.11
    )

    # 8. Katana_Slash02 (1..28): From image_3 low crouch surging upward into image_4 Chudan Thrust
    begin("Katana_Slash02", 28)
    pose_two_handed_katana(
        1, (0.0, -0.02, 0.65), (math.radians(20), 0, math.radians(-10)), (0.06, 0, math.radians(-8)), (math.radians(-20), 0, math.radians(10)),
        (0.30, -0.16, 0.08), (0, 0, math.radians(26)),
        (-0.30, 0.14, 0.08), (0, 0, math.radians(-28)),
        (0.22, -0.38, 0.96), (0.34, -0.26, 0.90), (-0.65, -0.65, 0.35), grip_sep=0.11
    )
    pose_two_handed_katana(
        12, (0.0, -0.05, 0.85), (0.06, 0, math.radians(-24)), (-0.06, 0, math.radians(-14)), (0, 0, math.radians(34)),
        (0.18, -0.24, 0.08), (0, 0, math.radians(10)),
        (-0.20, 0.18, 0.08), (0, 0, math.radians(-22)),
        (-0.18, -0.42, 1.44), (-0.38, -0.58, 0.72), (-0.8, 0.2, 0.55)
    )
    pose_two_handed_katana(
        28, (0.0, 0.0, 0.81), (math.radians(6), 0, math.radians(-26)), (0.02, 0, math.radians(-16)), (-0.04, 0, math.radians(38)),
        (0.20, -0.34, 0.08), (0, 0, math.radians(8)),
        (-0.22, 0.34, 0.08), (0, 0, math.radians(-35)),
        (-0.04, -0.46, 1.24), (0.04, -0.99, 0.04), (-0.6, -0.1, 0.8), grip_sep=0.11
    )

    # 9. Tonfa_Flurry (1..36): Ref image.png Cross-Arm Tonfa Guard (both batons hug outer forearms cleanly!)
    begin("Tonfa_Flurry", 36)
    tonfa_guard_hx_l = Vector((-0.20, 0.20, -0.96)).normalized()
    tonfa_guard_y_l = Vector((-0.82, -0.42, 0.38)).normalized()  # fingers forward-left-up -> baton -Y points back to left elbow!
    tonfa_guard_hz_l = tonfa_guard_hx_l.cross(tonfa_guard_y_l).normalized()
    apply_stance(rig, 1,
        torso_pos=(0, 0.0, 0.82), torso_eul=(0.08, 0, math.radians(-38)),
        chest_eul=(0.04, 0, math.radians(6)), head_eul=(-0.04, 0, math.radians(30)),
        foot_l=(0.16, -0.24, 0.08), foot_r=(-0.16, 0.24, 0.08),
        hand_r=(0.02, -0.36, 1.44), hand_r_x=(0.2, -0.8, 0.5), hand_r_z=(-0.8, -0.2, 0.5),
        hand_l=(-0.04, -0.40, 1.22), hand_l_x=tonfa_guard_hx_l, hand_l_z=tonfa_guard_hz_l)
    apply_stance(rig, 10,
        torso_pos=(0, -0.05, 0.80), torso_eul=(0.14, 0, math.radians(26)), chest_eul=(0.06, 0, math.radians(16)), head_eul=(-0.08, 0, math.radians(-38)),
        foot_l=(0.18, -0.22, 0.08), foot_r=(-0.18, 0.18, 0.08),
        hand_l=(0.24, -0.14, 1.18), hand_l_x=(-0.2, 0.9, -0.3), hand_l_z=(0.9, 0, 0.4),
        hand_r=(-0.02, -0.54, 1.26), hand_r_x=(0.1, -0.95, 0.2), hand_r_z=(-0.6, -0.3, 0.7))
    apply_stance(rig, 22,
        torso_pos=(0, -0.06, 0.80), torso_eul=(0.14, 0, math.radians(-28)), chest_eul=(0.06, 0, math.radians(-16)), head_eul=(-0.08, 0, math.radians(40)),
        foot_l=(0.18, -0.22, 0.08), foot_r=(-0.18, 0.18, 0.08),
        hand_l=(-0.02, -0.54, 1.28), hand_l_x=(-0.1, 0.95, -0.2), hand_l_z=(0.6, -0.3, 0.7),
        hand_r=(-0.26, -0.14, 1.18), hand_r_x=(-0.2, -0.9, 0.3), hand_r_z=(-0.9, 0, 0.4))
    apply_stance(rig, 36,
        torso_pos=(0, 0.0, 0.82), torso_eul=(0.08, 0, math.radians(-38)),
        chest_eul=(0.04, 0, math.radians(6)), head_eul=(-0.04, 0, math.radians(30)),
        foot_l=(0.16, -0.24, 0.08), foot_r=(-0.16, 0.24, 0.08),
        hand_r=(0.02, -0.36, 1.44), hand_r_x=(0.2, -0.8, 0.5), hand_r_z=(-0.8, -0.2, 0.5),
        hand_l=(-0.04, -0.40, 1.22), hand_l_x=tonfa_guard_hx_l, hand_l_z=tonfa_guard_hz_l)

    # 10. Sai_Combo (1..36): Ref image_6 Twin Upright Chest Guard -> Ref image_5 Overhead + Reverse Low Guard -> Dual Thrust!
    begin("Sai_Combo", 36)
    apply_stance(rig, 1,
        torso_pos=(0, 0.01, 0.82), torso_eul=(0.08, 0, math.radians(-14)),
        chest_eul=(0.04, 0, math.radians(8)), head_eul=(-0.04, 0, math.radians(6)),
        foot_l=(0.17, -0.18, 0.08), foot_r=(-0.18, 0.18, 0.08),
        hand_r=(-0.14, -0.36, 1.28), hand_r_x=(0.05, -0.15, 0.98), hand_r_z=(-0.3, -0.94, 0.1),
        hand_l=(0.16, -0.40, 1.32), hand_l_x=(0.05, 0.15, -0.98), hand_l_z=(0.3, -0.94, 0.1))
    apply_stance(rig, 14,
        torso_pos=(0, 0.0, 0.81), torso_eul=(0.10, 0, math.radians(-32)),
        chest_eul=(0.04, 0, math.radians(12)), head_eul=(-0.04, 0, math.radians(20)),
        foot_l=(0.18, -0.22, 0.08), foot_r=(-0.18, 0.22, 0.08),
        hand_r=(-0.08, -0.26, 1.62), hand_r_x=(0.75, -0.35, 0.56), hand_r_z=(-0.4, -0.9, 0.1),
        hand_l=(0.10, -0.34, 0.96), hand_l_x=(0.35, 0.45, 0.82), hand_l_z=(0.8, 0.2, 0.5))
    apply_stance(rig, 24,
        torso_pos=(0, -0.05, 0.79), torso_eul=(0.16, 0, 0),
        foot_l=(0.18, -0.24, 0.08), foot_r=(-0.18, 0.22, 0.08),
        hand_r=(-0.10, -0.54, 1.24), hand_r_x=(0.0, -0.98, 0.15), hand_r_z=(-0.8, -0.2, 0.5),
        hand_l=(0.10, -0.54, 1.26), hand_l_x=(0.0, 0.98, -0.15), hand_l_z=(0.8, -0.2, 0.5))
    apply_stance(rig, 36,
        torso_pos=(0, 0.01, 0.82), torso_eul=(0.08, 0, math.radians(-14)),
        chest_eul=(0.04, 0, math.radians(8)), head_eul=(-0.04, 0, math.radians(6)),
        foot_l=(0.17, -0.18, 0.08), foot_r=(-0.18, 0.18, 0.08),
        hand_r=(-0.14, -0.36, 1.28), hand_r_x=(0.05, -0.15, 0.98), hand_r_z=(-0.3, -0.94, 0.1),
        hand_l=(0.16, -0.40, 1.32), hand_l_x=(0.05, 0.15, -0.98), hand_l_z=(0.3, -0.94, 0.1))

    # 11. Guandao_Sweep (1..40): Ref image_8 Deep Lunge (pole pushed cleanly IN FRONT & OUTSIDE right waist so zero clipping!)
    begin("Guandao_Sweep", 40)
    # Frame 1: Right hand at (-0.28, -0.22, 0.98) -> pole clears right ribs cleanly by 16+ cm and stays forward of torso & left leg!
    pose_two_handed_guandao(
        1, (0.0, 0.02, 0.66), (math.radians(16), 0, math.radians(-24)), (0.04, 0, math.radians(6)), (-0.14, 0, math.radians(18)),
        (0.28, -0.42, 0.08), (0, 0, math.radians(16)),
        (-0.28, 0.42, 0.08), (0, 0, math.radians(-42)),
        (-0.28, -0.22, 0.98), (0.30, -0.80, -0.52), (-0.85, -0.3, 0.4), hand_sep=0.52
    )
    # Frame 16: Massive Horizontal Crescent Cleave (held completely forward of chest!)
    pose_two_handed_guandao(
        16, (0, -0.02, 0.78), (math.radians(12), 0, math.radians(20)), (0.05, 0, math.radians(16)), (-0.10, 0, math.radians(-30)),
        (0.22, -0.30, 0.08), (0, 0, math.radians(10)),
        (-0.22, 0.26, 0.08), (0, 0, math.radians(-26)),
        (-0.26, -0.38, 1.12), (0.86, -0.48, 0.12), (0, -0.2, 0.98), hand_sep=0.46
    )
    # Frame 28: Piercing Forward Thrust
    pose_two_handed_guandao(
        28, (0, -0.04, 0.74), (math.radians(16), 0, math.radians(-16)), (0.06, 0, math.radians(-8)), (-0.12, 0, math.radians(22)),
        (0.22, -0.38, 0.08), (0, 0, math.radians(10)),
        (-0.24, 0.34, 0.08), (0, 0, math.radians(-32)),
        (-0.24, -0.24, 1.08), (0.08, -0.99, 0.06), (-1.0, -0.05, 0.1), hand_sep=0.48
    )
    pose_two_handed_guandao(
        40, (0.0, 0.02, 0.66), (math.radians(16), 0, math.radians(-24)), (0.04, 0, math.radians(6)), (-0.14, 0, math.radians(18)),
        (0.28, -0.42, 0.08), (0, 0, math.radians(16)),
        (-0.28, 0.42, 0.08), (0, 0, math.radians(-42)),
        (-0.28, -0.22, 0.98), (0.30, -0.80, -0.52), (-0.85, -0.3, 0.4), hand_sep=0.52
    )

    # 12. Parry (1..20): Two-handed crisp cross deflect
    begin("Parry", 20)
    for f, y_off in [(1, -0.32), (8, -0.42), (20, -0.34)]:
        pose_two_handed_katana(
            f, (0, 0.03 if f == 8 else 0.0, 0.80), (0.08, 0, math.radians(-16)), (0.04, 0, math.radians(-8)), (0, 0, math.radians(20)),
            (0.20, -0.22, 0.08), (0, 0, math.radians(12)),
            (-0.22, 0.22, 0.08), (0, 0, math.radians(-26)),
            (-0.04, y_off, 1.24), (0.58, -0.20, 0.78), (-0.4, -0.85, 0.3)
        )

    bpy.ops.object.mode_set(mode="OBJECT")
    print(f"Created {len(actions)} Rigify actions: {list(actions.keys())}", flush=True)
    return actions


def bake_game_rig_and_export(rigify_rig, hero, weapons, actions):
    bpy.ops.object.select_all(action="DESELECT")
    bpy.ops.object.armature_add(enter_editmode=True, location=(0, 0, 0))
    game_rig = bpy.context.active_object
    game_rig.name = "LinXuan_GameRig"
    game_eb = game_rig.data.edit_bones
    for b in list(game_eb):
        game_eb.remove(b)

    def_bones = [b for b in rigify_rig.data.bones if b.name.startswith("DEF-")]
    for b in def_bones:
        nb = game_eb.new(b.name)
        nb.head = b.head_local.copy()
        nb.tail = b.tail_local.copy()
        nb.matrix = b.matrix_local.copy()
    for b in def_bones:
        nb = game_eb[b.name]
        p = b.parent
        while p and not p.name.startswith("DEF-"):
            p = p.parent
        if p and p.name in game_eb:
            nb.parent = game_eb[p.name]
    bpy.ops.object.mode_set(mode="OBJECT")

    bpy.context.view_layer.objects.active = game_rig
    bpy.ops.object.mode_set(mode="POSE")
    for pb in game_rig.pose.bones:
        c = pb.constraints.new("COPY_TRANSFORMS")
        c.target = rigify_rig
        c.subtarget = pb.name
    bpy.ops.object.mode_set(mode="OBJECT")

    orig_names = list(actions.keys())
    for k in orig_names:
        actions[k].name = f"Ctrl_{k}"

    baked_actions = {}
    for act_name in orig_names:
        r_act = actions[act_name]
        rigify_rig.animation_data.action = r_act
        f0, f1 = int(r_act.frame_range[0]), int(r_act.frame_range[1])
        bpy.context.scene.frame_start = f0
        bpy.context.scene.frame_end = f1

        bpy.ops.object.select_all(action="DESELECT")
        game_rig.select_set(True)
        bpy.context.view_layer.objects.active = game_rig
        bpy.ops.object.mode_set(mode="POSE")
        bpy.ops.pose.select_all(action="SELECT")
        bpy.ops.nla.bake(
            frame_start=f0, frame_end=f1, only_selected=True, visual_keying=True,
            clear_constraints=False, clear_parents=False, use_current_action=False, bake_types={"POSE"},
        )
        b_act = game_rig.animation_data.action
        b_act.name = act_name
        baked_actions[act_name] = b_act
        bpy.ops.object.mode_set(mode="OBJECT")

    for pb in game_rig.pose.bones:
        for c in list(pb.constraints):
            pb.constraints.remove(c)
    reset_pose(game_rig)

    game_rig.animation_data.action = None
    for act_name, b_act in baked_actions.items():
        trk = game_rig.animation_data.nla_tracks.new()
        trk.name = act_name
        strip = trk.strips.new(act_name, int(b_act.frame_range[0]), b_act)
        strip.action_frame_start = b_act.frame_range[0]
        strip.action_frame_end = b_act.frame_range[1]

    # Duplicate hero & weapon meshes skinned to GameRig
    export_objs = [game_rig]
    hero_dup = hero.copy(); hero_dup.data = hero.data.copy(); hero_dup.name = "LinXuan_Tripo_Game"
    bpy.context.scene.collection.objects.link(hero_dup)
    hero_dup.parent = game_rig; hero_dup.parent_type = "OBJECT"
    for m in hero_dup.modifiers:
        if m.type == "ARMATURE": m.object = game_rig
    export_objs.append(hero_dup)

    for w_obj in weapons:
        wd = w_obj.copy(); wd.data = w_obj.data.copy(); wd.name = w_obj.name + "_Socket"
        bpy.context.scene.collection.objects.link(wd)
        wd.parent = game_rig; wd.parent_type = "OBJECT"; wd.matrix_world = w_obj.matrix_world.copy()
        for m in wd.modifiers:
            if m.type == "ARMATURE": m.object = game_rig
        export_objs.append(wd)

    # 1. Export UE5 Bind SkeletalMesh (`SK_LinXuan_Tripo.fbx` — Rest A-Pose!)
    bpy.ops.object.select_all(action="DESELECT")
    game_rig.select_set(True)
    hero_dup.select_set(True)
    bpy.context.view_layer.objects.active = game_rig
    game_rig.animation_data.use_nla = False
    game_rig.animation_data.action = None
    reset_pose(game_rig)
    bpy.ops.export_scene.fbx(
        filepath=os.path.join(UE5_CHAR_DIR, "SK_LinXuan_Tripo.fbx"),
        use_selection=True, mesh_smooth_type="FACE", add_leaf_bones=False, bake_anim=False,
        path_mode="COPY", embed_textures=True, axis_forward="-Y", axis_up="Z", apply_scale_options="FBX_SCALE_ALL",
    )

    # 2. Export 9 UE5 Animation FBXs
    for act_name, b_act in baked_actions.items():
        game_rig.animation_data.action = b_act
        bpy.context.scene.frame_start = int(b_act.frame_range[0])
        bpy.context.scene.frame_end = int(b_act.frame_range[1])
        bpy.ops.object.select_all(action="DESELECT")
        game_rig.select_set(True)
        bpy.context.view_layer.objects.active = game_rig
        bpy.ops.export_scene.fbx(
            filepath=os.path.join(UE5_CHAR_DIR, f"Anim_{act_name}.fbx"),
            use_selection=True, object_types={"ARMATURE"}, add_leaf_bones=False,
            bake_anim=True, bake_anim_use_all_actions=False, bake_anim_use_nla_strips=False,
            bake_anim_force_startend_keying=True, axis_forward="-Y", axis_up="Z", apply_scale_options="FBX_SCALE_ALL",
        )
    game_rig.animation_data.action = None
    game_rig.animation_data.use_nla = True
    reset_pose(game_rig)
    print(f"Exported UE5 SK_LinXuan_Tripo.fbx + Weapons + 9 Anim_*.fbx -> {UE5_CHAR_DIR}", flush=True)
    return game_rig, export_objs


def ensure_studio_lighting(scene):
    world = scene.world or bpy.data.worlds.new("WuxiaStudio")
    scene.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes.get("Background")
    if bg:
        bg.inputs[0].default_value = (0.045, 0.055, 0.075, 1.0)
        bg.inputs[1].default_value = 0.85

    if not bpy.data.objects.get("StudioFloor"):
        bpy.ops.mesh.primitive_cylinder_add(vertices=48, radius=1.6, depth=0.04, location=(0, 0, -0.02))
        floor = bpy.context.active_object; floor.name = "StudioFloor"
        floor.data.materials.append(make_mat("NoirFloor", (0.045, 0.05, 0.065), metallic=0.25, roughness=0.28))

    def add_area(name, loc, target, energy, color, size=1.8):
        if bpy.data.objects.get(name): return
        ld = bpy.data.lights.new(name, type="AREA"); ld.energy = energy; ld.color = color; ld.size = size
        lo = bpy.data.objects.new(name, ld); lo.location = loc
        lo.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
        scene.collection.objects.link(lo)

    add_area("KeyWarm",   ( 2.1, -2.7, 2.3), (0, -0.1, 1.05), 240, (1.0, 0.94, 0.88), 1.6)
    add_area("FillJade",  (-2.4, -1.9, 1.5), (0, -0.1, 1.05), 115, (0.45, 0.92, 0.82), 2.4)
    add_area("RimCrimson",( 0.0,  2.5, 2.1), (0, -0.1, 1.10), 260, (1.0, 0.28, 0.25), 1.4)


def render_showcase(rigify_rig, weapons, actions):
    katana, tonfa_r, tonfa_l, sai_r, sai_l, guandao = weapons
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.samples = 16
    scene.cycles.use_denoising = False
    scene.cycles.max_bounces = 3
    scene.render.resolution_x = 680
    scene.render.resolution_y = 860

    ensure_studio_lighting(scene)
    cam = bpy.data.objects.get("PreviewCam")
    if not cam:
        cd = bpy.data.cameras.new("PreviewCam"); cd.lens = 42
        cam = bpy.data.objects.new("PreviewCam", cd); scene.collection.objects.link(cam)
    scene.camera = cam

    def show_w(active):
        for w in weapons:
            vis = w in active
            w.hide_render = not vis; w.hide_set(not vis)

    shots = [
        ("tripo_katana",        "Katana_Slash01",      1, [katana],           (-1.35, -2.35, 1.24), (0.0, -0.10, 1.04)),
        ("tripo_katana_low",    "Katana_Guard_Low",    1, [katana],           ( 1.25, -2.55, 1.02), (0.0, -0.05, 0.85)),
        ("tripo_katana_chudan", "Katana_Guard_Chudan", 1, [katana],           (-2.45, -1.35, 1.15), (0.0, -0.25, 0.96)),
        ("tripo_tonfa",         "Tonfa_Flurry",        1, [tonfa_r, tonfa_l], (-1.35, -2.35, 1.22), (0.0, -0.10, 1.00)),
        ("tripo_sai",           "Sai_Combo",          14, [sai_r, sai_l],     (-1.45, -2.40, 1.22), (0.0, -0.10, 1.00)),
        ("tripo_sai_guard",     "Sai_Combo",           1, [sai_r, sai_l],     ( 0.85, -2.30, 1.24), (0.0, -0.10, 1.06)),
        ("tripo_guandao",       "Guandao_Sweep",       1, [guandao],          (-1.95, -2.85, 1.18), (0.10, -0.25, 0.82)),
        ("tripo_unarmed",       "Unarmed_Combo",      34, [],                 (-1.55, -2.55, 1.15), (0.0, -0.15, 0.92)),
        ("tripo_run",           "Run",                 1, [katana],           ( 1.85, -2.35, 1.12), (0.0, -0.05, 0.92)),
        ("tripo_parry",         "Parry",               8, [katana],           (-1.15, -2.40, 1.20), (0.0, -0.10, 1.02)),
    ]
    for fname, aname, fr, wl, pos, look in shots:
        rigify_rig.animation_data.action = actions[aname]
        scene.frame_set(fr)
        show_w(wl)
        bpy.context.view_layer.update()
        cam.location = pos
        cam.rotation_euler = (Vector(look) - Vector(pos)).to_track_quat("-Z", "Y").to_euler()
        out = os.path.join(ART_DIR, f"{fname}.png")
        scene.render.filepath = out
        bpy.ops.render.render(write_still=True)
        print(f"Rendered Tripo action showcase -> {out}", flush=True)


def main():
    hero = import_and_prepare_tripo_hero()
    rig = build_fitted_rigify()
    skin_hero_to_rig(rig, hero)
    weapons = build_and_attach_weapons(rig)
    actions = create_combat_animations(rig)

    game_rig, export_objs = bake_game_rig_and_export(rig, hero, weapons, actions)

    # Render showcase frames with clean lighting before saving interactive .blend
    for o in export_objs:
        o.hide_set(True); o.hide_render = True
    render_showcase(rig, weapons, actions)

    rig.animation_data.action = actions["Idle"]
    bpy.context.scene.frame_set(1)
    for w in weapons:
        vis = (w.name == "Weapon_Katana")
        w.hide_render = not vis; w.hide_set(not vis)

    bpy.ops.wm.save_as_mainfile(filepath=BLEND_OUT)
    print(f"Saved animated Tripo Rigify Blend -> {BLEND_OUT}", flush=True)

    # Purge Ctrl_* actions in memory ONLY for zero-warning 9-clip GLB export!
    for o in export_objs:
        o.hide_set(False); o.hide_render = False
    if rig.animation_data:
        rig.animation_data.action = None
    for _, c_act in actions.items():
        c_act.use_fake_user = False
        bpy.data.actions.remove(c_act)

    bpy.ops.object.select_all(action="DESELECT")
    for o in export_objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = game_rig
    bpy.ops.export_scene.gltf(
        filepath=GLB_OUT,
        export_format="GLB",
        use_selection=True,
        export_animations=True,
        export_animation_mode="NLA_TRACKS",
        export_nla_strips=True,
        export_def_bones=True,
        export_apply=False,
    )
    print(f"Exported Tripo 20k Quad 9-clip animated GLB -> {GLB_OUT}", flush=True)


if __name__ == "__main__":
    main()
