"""
Unreal Engine 5 Editor Auto-Setup Script (Tools -> Execute Python Script)
1. Imports Lin Xuan Sculpted Skeletal Mesh + 3 Standalone Weapon StaticMeshes (Katana, Tonfa, Guandao)
   + 9 Locomotion & Multi-Style Combat Animations (Idle, Run, Ghoststep, Unarmed, Katana, Tonfa, Guandao, Parry)
2. Adds hand_r_socket & hand_l_socket onto USkeleton for multi-weapon attachment
3. Builds Phantom Blade Zero-style Rainy Night Courtyard & Donghua Pagoda Duel Level (/Game/Maps/L_RainCourtyard)
4. Creates Blueprint BP_LinXuan inheriting from AJadeCharacter with SK_LinXuan & combat montages wired.
"""
import math
import os
import unreal

PROJECT_DIR = unreal.Paths.project_dir()
CHAR_FBX_DIR = os.path.join(PROJECT_DIR, "Content", "Characters", "LinXuan")
DEST_ASSET_PATH = "/Game/Characters/LinXuan"
WEAPON_ASSET_PATH = "/Game/Weapons"
MAP_PATH = "/Game/Maps/L_RainCourtyard"


def import_skeletal_mesh(fbx_file: str, asset_name: str):
    if not os.path.exists(fbx_file):
        unreal.log_warning(f"Missing Skeletal FBX: {fbx_file}")
        return None
    task = unreal.AssetImportTask()
    task.filename = fbx_file
    task.destination_path = DEST_ASSET_PATH
    task.destination_name = asset_name
    task.replace_existing = True
    task.automated = True
    task.save = True

    opts = unreal.FbxImportUI()
    opts.import_mesh = True
    opts.import_as_skeletal = True
    opts.import_materials = True
    opts.import_textures = True
    opts.skeletal_mesh_import_data.import_morph_targets = True
    task.options = opts

    unreal.AssetToolsHelpers.get_asset_tools().import_asset_tasks([task])
    return unreal.EditorAssetLibrary.load_asset(f"{DEST_ASSET_PATH}/{asset_name}")


def import_static_weapon(fbx_file: str, asset_name: str):
    if not os.path.exists(fbx_file):
        unreal.log_warning(f"Missing Weapon FBX: {fbx_file}")
        return None
    task = unreal.AssetImportTask()
    task.filename = fbx_file
    task.destination_path = WEAPON_ASSET_PATH
    task.destination_name = asset_name
    task.replace_existing = True
    task.automated = True
    task.save = True

    opts = unreal.FbxImportUI()
    opts.import_mesh = True
    opts.import_as_skeletal = False
    opts.import_materials = True
    opts.import_textures = True
    opts.static_mesh_import_data.combine_meshes = True
    task.options = opts

    unreal.AssetToolsHelpers.get_asset_tools().import_asset_tasks([task])
    return unreal.EditorAssetLibrary.load_asset(f"{WEAPON_ASSET_PATH}/{asset_name}")


def import_animation(fbx_file: str, skeleton, asset_name: str):
    if not os.path.exists(fbx_file) or not skeleton:
        return None
    task = unreal.AssetImportTask()
    task.filename = fbx_file
    task.destination_path = f"{DEST_ASSET_PATH}/Animations"
    task.destination_name = asset_name
    task.replace_existing = True
    task.automated = True
    task.save = True

    opts = unreal.FbxImportUI()
    opts.import_mesh = False
    opts.import_animations = True
    opts.skeleton = skeleton
    task.options = opts

    unreal.AssetToolsHelpers.get_asset_tools().import_asset_tasks([task])
    return unreal.EditorAssetLibrary.load_asset(f"{DEST_ASSET_PATH}/Animations/{asset_name}")


def add_weapon_sockets(skeleton):
    if not skeleton:
        return
    for sock_name, bone_name in [("hand_r_socket", "DEF-hand.R"), ("hand_l_socket", "DEF-hand.L")]:
        if skeleton.find_socket(sock_name) is None:
            sock = unreal.SkeletalMeshSocket(outer=skeleton)
            sock.socket_name = unreal.Name(sock_name)
            sock.bone_name = unreal.Name(bone_name)
            skeleton.add_socket(sock)
    unreal.EditorAssetLibrary.save_loaded_asset(skeleton)


def spawn_actor(actor_class, loc):
    actor_sub = unreal.get_editor_subsystem(unreal.EditorActorSubsystem)
    if actor_sub:
        return actor_sub.spawn_actor_from_class(actor_class, loc)
    return unreal.EditorLevelLibrary.spawn_actor_from_class(actor_class, loc)


def spawn_box(label: str, loc, scale, mat_color=None):
    cube = unreal.load_object(None, "/Engine/BasicShapes/Cube.Cube")
    actor = spawn_actor(unreal.StaticMeshActor, unreal.Vector(*loc))
    actor.set_actor_label(label)
    actor.set_actor_scale3d(unreal.Vector(*scale))
    actor.static_mesh_component.set_static_mesh(cube)
    return actor


def build_rain_courtyard_level():
    level_sys = unreal.get_editor_subsystem(unreal.LevelEditorSubsystem)
    level_sys.new_level(MAP_PATH)

    # Obsidian Rain-Slick Courtyard Floor & Raised Imperial Bagua Duel Platform
    spawn_box("Courtyard_ObsidianFloor", (0, 0, -50), (60, 60, 1.0))
    cyl = unreal.load_object(None, "/Engine/BasicShapes/Cylinder.Cylinder")
    arena_ring = spawn_actor(unreal.StaticMeshActor, unreal.Vector(0, 0, 2))
    arena_ring.set_actor_label("Courtyard_BaguaPlatform")
    arena_ring.set_actor_scale3d(unreal.Vector(22.0, 22.0, 0.08))
    arena_ring.static_mesh_component.set_static_mesh(cyl)

    # Outer Perimeter Torii / Pagoda Sanctuary Stairs at North End
    spawn_box("Sanctuary_PlatformBase", (0, -2400, 60), (14.0, 8.0, 1.4))
    spawn_box("Sanctuary_Steps01", (0, -1950, 25), (8.0, 2.2, 0.6))
    spawn_box("Sanctuary_RoofBeam", (0, -2400, 720), (13.0, 7.5, 0.7))

    # 10 Stone & Crimson Perimeter Pillars + Warm Gold Hanging Lantern Lights
    for i in range(10):
        a = (i / 10.0) * math.pi * 2.0
        px, py = math.cos(a) * 1850.0, math.sin(a) * 1850.0
        pillar = spawn_actor(unreal.StaticMeshActor, unreal.Vector(px, py, 460))
        pillar.set_actor_label(f"Courtyard_Pillar_{i}")
        pillar.set_actor_scale3d(unreal.Vector(1.5, 1.5, 9.2))
        pillar.static_mesh_component.set_static_mesh(cyl)

        if i % 2 == 0:
            lantern = spawn_actor(unreal.StaticMeshActor, unreal.Vector(px * 0.86, py * 0.86, 520))
            lantern.set_actor_label(f"Lantern_Mesh_{i}")
            lantern.set_actor_scale3d(unreal.Vector(0.55, 0.55, 0.85))
            lantern.static_mesh_component.set_static_mesh(cyl)

            pl = spawn_actor(unreal.PointLight, unreal.Vector(px * 0.86, py * 0.86, 480))
            pl.set_actor_label(f"Lantern_WarmLight_{i}")
            pl.point_light_component.set_light_color(unreal.LinearColor(1.0, 0.64, 0.22, 1.0))
            pl.point_light_component.set_intensity(16000.0)
            pl.point_light_component.set_attenuation_radius(1750.0)

    # Jade Spirit Altar Accent Light
    jade_altar_light = spawn_actor(unreal.PointLight, unreal.Vector(0, -2250, 320))
    jade_altar_light.set_actor_label("Sanctuary_JadeBeacon")
    jade_altar_light.point_light_component.set_light_color(unreal.LinearColor(0.08, 0.92, 0.62, 1.0))
    jade_altar_light.point_light_component.set_intensity(18000.0)
    jade_altar_light.point_light_component.set_attenuation_radius(2200.0)

    # Phantom Blade Zero Moonlight + Wuxia Noir Atmospheric Height Fog + SkyAtmosphere
    moon = spawn_actor(unreal.DirectionalLight, unreal.Vector(0, 0, 900))
    moon.set_actor_label("Wuxia_Moonlight")
    moon.set_actor_rotation(unreal.Rotator(-38, -42, 0), False)
    moon.directional_light_component.set_light_color(unreal.LinearColor(0.62, 0.78, 1.0, 1.0))
    moon.directional_light_component.set_intensity(2.4)

    fog = spawn_actor(unreal.ExponentialHeightFog, unreal.Vector(0, 0, 120))
    fog.set_actor_label("Courtyard_NoirFog")
    fog.component.set_fog_density(0.032)
    fog.component.set_fog_inscattering_color(unreal.LinearColor(0.025, 0.045, 0.085, 1.0))

    spawn_actor(unreal.PlayerStart, unreal.Vector(0, 750, 110))
    level_sys.save_current_level()


def spawn_showcase_gallery(sk_mesh, anims_map, weapons_map):
    if not sk_mesh or not anims_map:
        return
    showcase_defs = [
        ("Showcase_Idle",          "Anim_Idle",                (-420, -240, 8),  -35, None,             None),
        ("Showcase_KatanaSlash",   "Anim_Katana_Slash01",      (-180, -320, 8),  -15, "SM_Katana",      None),
        ("Showcase_KatanaChudan",  "Anim_Katana_Guard_Chudan", (  80, -340, 8),   10, "SM_Katana",      None),
        ("Showcase_Tonfa",         "Anim_Tonfa_Flurry",        ( 340, -280, 8),   35, "SM_Tonfa",       "SM_Tonfa"),
        ("Showcase_TwinSai",       "Anim_Sai_Combo",           ( 460,  -40, 8),   75, "SM_Sai",         "SM_Sai"),
        ("Showcase_Guandao",       "Anim_Guandao_Sweep",       ( 300,  260, 8),  130, "SM_GuandaoSpear", None),
        ("Showcase_Unarmed",       "Anim_Unarmed_Combo",       (-300,  240, 8), -130, None,             None),
        ("Showcase_Parry",         "Anim_Parry",               (-480,   10, 8),  -80, "SM_Katana",      None),
        ("Showcase_Run",           "Anim_Run",                 (   0, -560, 8),    0, None,             None),
        ("Showcase_Ghoststep",     "Anim_Ghoststep",           (   0,  520, 8),  180, "SM_Katana",      None),
    ]
    for label, anim_key, loc, yaw, w_right, w_left in showcase_defs:
        anim_seq = anims_map.get(anim_key)
        if not anim_seq:
            continue
        act = spawn_actor(unreal.SkeletalMeshActor, unreal.Vector(*loc))
        act.set_actor_label(label)
        act.set_actor_rotation(unreal.Rotator(0, yaw, 0), False)
        comp = act.skeletal_mesh_component
        comp.set_skeletal_mesh_asset(sk_mesh)
        comp.set_animation_mode(unreal.AnimationMode.ANIMATION_SINGLE_NODE)
        try:
            comp.set_animation(anim_seq)
        except Exception:
            pass
        for sock, wkey in [("hand_r_socket", w_right), ("hand_l_socket", w_left)]:
            w_mesh = weapons_map.get(wkey) if wkey else None
            if w_mesh:
                w_act = spawn_actor(unreal.StaticMeshActor, unreal.Vector(*loc))
                w_act.set_actor_label(f"{label}_{sock}")
                w_act.static_mesh_component.set_static_mesh(w_mesh)
                w_act.attach_to_component(
                    comp,
                    unreal.Name(sock),
                    unreal.AttachmentRule.SNAP_TO_TARGET,
                    unreal.AttachmentRule.SNAP_TO_TARGET,
                    unreal.AttachmentRule.KEEP_RELATIVE,
                    False,
                )
    unreal.get_editor_subsystem(unreal.LevelEditorSubsystem).save_current_level()


def create_character_blueprint(skeletal_mesh, weapons_map, anims_map):
    cpp_char_cls = unreal.load_class(None, "/Script/JadeShatter.JadeCharacter")
    parent_cls = cpp_char_cls if cpp_char_cls else unreal.Character
    bp_path = f"{DEST_ASSET_PATH}/BP_LinXuan"
    if unreal.EditorAssetLibrary.does_asset_exist(bp_path):
        unreal.EditorAssetLibrary.delete_asset(bp_path)
    asset_tools = unreal.AssetToolsHelpers.get_asset_tools()
    factory = unreal.BlueprintFactory()
    factory.set_editor_property("parent_class", parent_cls)
    bp = asset_tools.create_asset("BP_LinXuan", DEST_ASSET_PATH, unreal.Blueprint, factory)
    if bp and skeletal_mesh:
        sub = unreal.get_engine_subsystem(unreal.SubobjectDataSubsystem)
        handles = sub.k2_gather_subobject_data_for_blueprint(bp)
        for h in handles:
            data = sub.k2_find_subobject_data_from_handle(h)
            obj = unreal.SubobjectDataBlueprintFunctionLibrary.get_object(data)
            if isinstance(obj, unreal.SkeletalMeshComponent):
                obj.set_skeletal_mesh_asset(skeletal_mesh)
                obj.set_relative_location(unreal.Vector(0, 0, -90), False, False)
                obj.set_relative_rotation(unreal.Rotator(0, -90, 0), False, False)
                idle_seq = anims_map.get("Anim_Idle")
                if idle_seq:
                    try:
                        obj.set_animation_mode(unreal.AnimationMode.ANIMATION_SINGLE_NODE)
                        obj.set_animation(idle_seq)
                    except Exception:
                        pass
            elif isinstance(obj, unreal.StaticMeshComponent):
                name = str(obj.get_name())
                if "WeaponKatana" in name and weapons_map.get("SM_Katana"):
                    obj.set_static_mesh(weapons_map["SM_Katana"])
                elif "WeaponTonfaR" in name and weapons_map.get("SM_Tonfa"):
                    obj.set_static_mesh(weapons_map["SM_Tonfa"])
                elif "WeaponTonfaL" in name and weapons_map.get("SM_Tonfa"):
                    obj.set_static_mesh(weapons_map["SM_Tonfa"])
                elif "WeaponSaiR" in name and weapons_map.get("SM_Sai"):
                    obj.set_static_mesh(weapons_map["SM_Sai"])
                elif "WeaponSaiL" in name and weapons_map.get("SM_Sai"):
                    obj.set_static_mesh(weapons_map["SM_Sai"])
                elif "WeaponGuandao" in name and weapons_map.get("SM_GuandaoSpear"):
                    obj.set_static_mesh(weapons_map["SM_GuandaoSpear"])
    unreal.EditorAssetLibrary.save_asset(bp_path)
    return unreal.load_object(None, f"{bp_path}.BP_LinXuan_C")


def bind_game_mode_to_level(pawn_bp_class):
    if not pawn_bp_class:
        return
    cpp_gm_cls = unreal.load_class(None, "/Script/JadeShatter.JadeGameMode")
    gm_parent = cpp_gm_cls if cpp_gm_cls else unreal.GameModeBase
    gm_asset_path = "/Game/Blueprints/BP_JadeGameMode"
    if unreal.EditorAssetLibrary.does_asset_exist(gm_asset_path):
        unreal.EditorAssetLibrary.delete_asset(gm_asset_path)
    asset_tools = unreal.AssetToolsHelpers.get_asset_tools()
    factory = unreal.BlueprintFactory()
    factory.set_editor_property("parent_class", gm_parent)
    asset_tools.create_asset("BP_JadeGameMode", "/Game/Blueprints", unreal.Blueprint, factory)
    gm_class = unreal.load_object(None, f"{gm_asset_path}.BP_JadeGameMode_C")
    if gm_class:
        cdo = unreal.get_default_object(gm_class)
        cdo.set_editor_property("default_pawn_class", pawn_bp_class)
        unreal.EditorAssetLibrary.save_asset(gm_asset_path)
        ed_sub = unreal.get_editor_subsystem(unreal.UnrealEditorSubsystem)
        world = ed_sub.get_editor_world() if ed_sub else unreal.EditorLevelLibrary.get_editor_world()
        if world:
            ws = world.get_world_settings()
            ws.set_editor_property("default_game_mode", gm_class)
            unreal.get_editor_subsystem(unreal.LevelEditorSubsystem).save_current_level()


def run():
    try:
        unreal.SystemLibrary.execute_console_command(None, "Interchange.FeatureFlags.Import.FBX False")
        unreal.SystemLibrary.execute_console_command(None, "Interchange.FeatureFlags.Import.FBX.ToLevel False")
    except Exception:
        pass
    candidates = [
        os.path.join(CHAR_FBX_DIR, "SK_LinXuan_Tripo.fbx"),
        os.path.join(CHAR_FBX_DIR, "SK_LinXuan_Sculpted.fbx"),
        os.path.join(CHAR_FBX_DIR, "SK_LinXuan_APose.fbx"),
    ]
    chosen_fbx = next((p for p in candidates if os.path.exists(p)), candidates[-1])
    sk_mesh = import_skeletal_mesh(chosen_fbx, "SK_LinXuan")

    weapons_map = {}
    for wname in ["SM_Katana", "SM_Tonfa", "SM_Sai", "SM_GuandaoSpear"]:
        weapons_map[wname] = import_static_weapon(os.path.join(CHAR_FBX_DIR, f"{wname}.fbx"), wname)

    anims_map = {}
    if sk_mesh:
        skel = sk_mesh.skeleton
        add_weapon_sockets(skel)
        anim_names = [
            "Anim_Idle",
            "Anim_Run",
            "Anim_Ghoststep",
            "Anim_Unarmed_Combo",
            "Anim_Katana_Guard_Low",
            "Anim_Katana_Guard_Chudan",
            "Anim_Katana_Slash01",
            "Anim_Katana_Slash02",
            "Anim_Tonfa_Flurry",
            "Anim_Sai_Combo",
            "Anim_Guandao_Sweep",
            "Anim_Parry",
        ]
        for anim in anim_names:
            anims_map[anim] = import_animation(os.path.join(CHAR_FBX_DIR, f"{anim}.fbx"), skel, anim)

    build_rain_courtyard_level()
    has_cpp = unreal.load_class(None, "/Script/JadeShatter.JadeCharacter") is not None
    if not has_cpp:
        spawn_showcase_gallery(sk_mesh, anims_map, weapons_map)
    pawn_cls = create_character_blueprint(sk_mesh, weapons_map, anims_map)
    bind_game_mode_to_level(pawn_cls)
    unreal.log("JadeShatter UE 5.8.4 Setup Completed!")


if __name__ == "__main__":
    run()
