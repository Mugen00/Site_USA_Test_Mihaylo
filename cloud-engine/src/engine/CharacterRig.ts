import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import type { BossId, WeaponId } from '../types.ts';

export interface PlayerRig {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  proceduralGroup: THREE.Group;
  rightArmPivot: THREE.Group;
  leftArmPivot: THREE.Group;
  capeMesh: THREE.Mesh;
  domainHalo: THREE.Mesh;
  weaponMeshes: Record<WeaponId, THREE.Object3D>;
  glbWeaponMeshes: Record<WeaponId, THREE.Object3D[]>;
  mixer: THREE.AnimationMixer | null;
  clips: Record<string, THREE.AnimationAction>;
  activeClipName: string;
  activeClipLockTimer: number;
  hasGlb: boolean;
  auraLight: THREE.PointLight;
}

export function createPlayerRig(): PlayerRig {
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const proceduralGroup = new THREE.Group();
  bodyPivot.add(proceduralGroup);

  const robeMat = new THREE.MeshStandardMaterial({
    color: 0x0c0d12,
    roughness: 0.45,
    metalness: 0.25,
  });
  const crimsonMat = new THREE.MeshStandardMaterial({
    color: 0x7a1218,
    emissive: 0x3b070a,
    emissiveIntensity: 0.45,
    roughness: 0.42,
    metalness: 0.18,
  });
  const ivoryMat = new THREE.MeshStandardMaterial({
    color: 0xe6dfd6,
    roughness: 0.62,
    side: THREE.DoubleSide,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xd4ad68,
    roughness: 0.22,
    metalness: 0.88,
  });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xf1d2c2, roughness: 0.55 });
  const hairMat = new THREE.MeshStandardMaterial({ color: 0x0b0b10, roughness: 0.42 });

  const underSkirt = new THREE.Mesh(new THREE.CylinderGeometry(0.30, 0.58, 0.92, 12), crimsonMat);
  underSkirt.position.y = 0.50;
  underSkirt.castShadow = true;
  proceduralGroup.add(underSkirt);

  const skirt = new THREE.Mesh(
    new THREE.CylinderGeometry(0.32, 0.52, 0.88, 12, 1, true, -Math.PI * 0.65, Math.PI * 1.3),
    robeMat
  );
  skirt.position.y = 0.54;
  proceduralGroup.add(skirt);

  const goldHem = new THREE.Mesh(new THREE.TorusGeometry(0.51, 0.022, 6, 24), goldMat);
  goldHem.rotation.x = Math.PI / 2;
  goldHem.position.y = 0.12;
  proceduralGroup.add(goldHem);

  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.28, 0.72, 12), robeMat);
  torso.position.y = 1.25;
  torso.castShadow = true;
  proceduralGroup.add(torso);

  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.17, 0.18, 12), robeMat);
  collar.position.y = 1.66;
  proceduralGroup.add(collar);

  const lapel = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.42, 0.04), crimsonMat);
  lapel.position.set(0, 1.34, 0.31);
  lapel.rotation.z = 0.18;
  proceduralGroup.add(lapel);

  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.31, 0.31, 0.15, 14), crimsonMat);
  belt.position.y = 0.96;
  proceduralGroup.add(belt);

  const medallion = new THREE.Mesh(new THREE.OctahedronGeometry(0.095, 0), goldMat);
  medallion.position.set(0, 0.96, 0.33);
  medallion.scale.set(1, 1.2, 0.35);
  proceduralGroup.add(medallion);

  const pauldronGeo = new THREE.BoxGeometry(0.32, 0.12, 0.34);
  const leftPauldron = new THREE.Mesh(pauldronGeo, robeMat);
  leftPauldron.position.set(-0.43, 1.56, 0);
  leftPauldron.rotation.z = 0.26;
  const rightPauldron = new THREE.Mesh(pauldronGeo, robeMat);
  rightPauldron.position.set(0.43, 1.56, 0);
  rightPauldron.rotation.z = -0.26;
  const pTrimL = new THREE.Mesh(new THREE.BoxGeometry(0.33, 0.04, 0.35), goldMat);
  pTrimL.position.set(-0.43, 1.61, 0);
  pTrimL.rotation.z = 0.26;
  const pTrimR = pTrimL.clone();
  pTrimR.position.x = 0.43;
  pTrimR.rotation.z = -0.26;
  proceduralGroup.add(leftPauldron, rightPauldron, pTrimL, pTrimR);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.21, 14, 14), skinMat);
  head.position.y = 1.84;
  head.castShadow = true;
  proceduralGroup.add(head);

  const hair = new THREE.Mesh(
    new THREE.SphereGeometry(0.225, 12, 12, 0, Math.PI * 2, 0, Math.PI * 0.65),
    hairMat
  );
  hair.position.set(0, 1.86, -0.02);
  proceduralGroup.add(hair);

  const topknot = new THREE.Mesh(new THREE.SphereGeometry(0.085, 10, 10), hairMat);
  topknot.position.set(0, 2.09, -0.04);
  proceduralGroup.add(topknot);

  const hairpin = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.36, 8), goldMat);
  hairpin.position.set(0, 2.09, -0.04);
  hairpin.rotation.z = Math.PI * 0.45;
  proceduralGroup.add(hairpin);

  const backHair = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.95, 8), hairMat);
  backHair.position.set(0, 1.52, -0.22);
  backHair.rotation.x = -0.22;
  proceduralGroup.add(backHair);

  const capeMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(0.76, 1.42, 1, 4),
    new THREE.MeshStandardMaterial({
      color: 0x0e0f15,
      emissive: 0x1e0709,
      emissiveIntensity: 0.22,
      side: THREE.DoubleSide,
      roughness: 0.55,
    })
  );
  capeMesh.position.set(0, 0.96, -0.35);
  capeMesh.rotation.x = 0.22;
  proceduralGroup.add(capeMesh);

  const rightArmPivot = new THREE.Group();
  rightArmPivot.position.set(0.45, 1.52, 0);
  const rArm = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.075, 0.64, 8), robeMat);
  rArm.position.y = -0.28;
  const rIvorySleeve = new THREE.Mesh(new THREE.PlaneGeometry(0.32, 0.95), ivoryMat);
  rIvorySleeve.position.set(0.08, -0.48, -0.14);
  rIvorySleeve.rotation.set(0.24, 0.25, -0.1);
  const rRibbon = new THREE.Mesh(new THREE.PlaneGeometry(0.09, 1.05), crimsonMat);
  rRibbon.position.set(0.11, -0.55, -0.18);
  rRibbon.rotation.set(0.28, 0.2, -0.12);
  rightArmPivot.add(rArm, rIvorySleeve, rRibbon);
  proceduralGroup.add(rightArmPivot);

  const leftArmPivot = new THREE.Group();
  leftArmPivot.position.set(-0.45, 1.52, 0);
  const lArm = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.075, 0.64, 8), robeMat);
  lArm.position.y = -0.28;
  const lIvorySleeve = new THREE.Mesh(new THREE.PlaneGeometry(0.32, 0.95), ivoryMat);
  lIvorySleeve.position.set(-0.08, -0.48, -0.14);
  lIvorySleeve.rotation.set(0.24, -0.25, 0.1);
  const lRibbon = new THREE.Mesh(new THREE.PlaneGeometry(0.09, 1.05), crimsonMat);
  lRibbon.position.set(-0.11, -0.55, -0.18);
  lRibbon.rotation.set(0.28, -0.2, 0.12);
  leftArmPivot.add(lArm, lIvorySleeve, lRibbon);
  proceduralGroup.add(leftArmPivot);

  // Fallback Procedural Weapon Groups for all 5 styles while Tripo GLB streams in
  const unarmedGroup = new THREE.Group();
  const katanaGroup = new THREE.Group();
  const ktBlade = new THREE.Mesh(
    new THREE.BoxGeometry(0.08, 1.65, 0.03),
    new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0x92400e, emissiveIntensity: 0.6, metalness: 0.85, roughness: 0.2 })
  );
  ktBlade.position.set(0, -0.52, 0.85);
  ktBlade.rotation.x = Math.PI * 0.48;
  katanaGroup.add(ktBlade);
  rightArmPivot.add(katanaGroup);

  const tonfaRight = new THREE.Mesh(
    new THREE.CylinderGeometry(0.04, 0.04, 0.88, 8),
    new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.75, metalness: 0.7, roughness: 0.25 })
  );
  tonfaRight.position.set(0, -0.35, 0.28);
  tonfaRight.rotation.x = Math.PI * 0.45;
  rightArmPivot.add(tonfaRight);
  const tonfaLeft = tonfaRight.clone();
  leftArmPivot.add(tonfaLeft);
  const tonfaGroup = new THREE.Group();
  tonfaRight.visible = false;
  tonfaLeft.visible = false;
  tonfaGroup.userData = { left: tonfaLeft, right: tonfaRight };

  const saiRight = new THREE.Mesh(
    new THREE.ConeGeometry(0.05, 0.75, 6),
    new THREE.MeshStandardMaterial({ color: 0xa855f7, emissive: 0x7e22ce, emissiveIntensity: 0.75, metalness: 0.9, roughness: 0.15 })
  );
  saiRight.position.set(0, -0.45, 0.42);
  saiRight.rotation.x = Math.PI * 0.45;
  rightArmPivot.add(saiRight);
  const saiLeft = saiRight.clone();
  leftArmPivot.add(saiLeft);
  const saiGroup = new THREE.Group();
  saiRight.visible = false;
  saiLeft.visible = false;
  saiGroup.userData = { left: saiLeft, right: saiRight };

  const guandaoGroup = new THREE.Group();
  const shaft = new THREE.Mesh(
    new THREE.CylinderGeometry(0.035, 0.035, 2.55, 8),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.7, roughness: 0.3 })
  );
  shaft.position.set(0, -0.45, 0.65);
  shaft.rotation.x = Math.PI * 0.48;
  const gBlade = new THREE.Mesh(
    new THREE.BoxGeometry(0.24, 0.65, 0.03),
    new THREE.MeshStandardMaterial({ color: 0x34d399, emissive: 0x10b981, emissiveIntensity: 0.85 })
  );
  gBlade.position.set(0, -0.37, 1.98);
  gBlade.rotation.x = Math.PI * 0.48;
  guandaoGroup.add(shaft, gBlade);
  guandaoGroup.visible = false;
  rightArmPivot.add(guandaoGroup);

  const domainHalo = new THREE.Mesh(
    new THREE.TorusGeometry(0.95, 0.045, 8, 32),
    new THREE.MeshBasicMaterial({ color: 0xfbbf24, transparent: true, opacity: 0.85 })
  );
  domainHalo.position.set(0, 1.45, -0.42);
  domainHalo.visible = false;
  bodyPivot.add(domainHalo);

  const auraLight = new THREE.PointLight(0x10b981, 2.2, 8);
  auraLight.position.set(0, 1.4, 0);
  bodyPivot.add(auraLight);

  const rig: PlayerRig = {
    root,
    bodyPivot,
    proceduralGroup,
    rightArmPivot,
    leftArmPivot,
    capeMesh,
    domainHalo,
    weaponMeshes: {
      unarmed: unarmedGroup,
      katana: katanaGroup,
      tonfa: tonfaGroup,
      sai: saiGroup,
      guandao: guandaoGroup,
    },
    glbWeaponMeshes: {
      unarmed: [],
      katana: [],
      tonfa: [],
      sai: [],
      guandao: [],
    },
    mixer: null,
    clips: {},
    activeClipName: '',
    activeClipLockTimer: 0,
    hasGlb: false,
    auraLight,
  };

  // Load real Tripo 20k Quad 2K Animated Rigify GLB (/models/LinXuan_Animated.glb)
  const loader = new GLTFLoader();
  loader.load(
    '/models/LinXuan_Animated.glb',
    (gltf) => {
      const model = gltf.scene;
      // Rotate 180 deg around Y if Blender -Y faces Three.js -Z so character faces +Z travel vector
      model.scale.setScalar(1.18);
      model.rotation.y = Math.PI;
      model.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          obj.castShadow = true;
          obj.receiveShadow = true;
          const n = obj.name;
          if (n.includes('Weapon_Katana')) rig.glbWeaponMeshes.katana.push(obj);
          else if (n.includes('Weapon_Tonfa')) rig.glbWeaponMeshes.tonfa.push(obj);
          else if (n.includes('Weapon_Sai')) rig.glbWeaponMeshes.sai.push(obj);
          else if (n.includes('Weapon_Guandao')) rig.glbWeaponMeshes.guandao.push(obj);
        }
      });

      const mixer = new THREE.AnimationMixer(model);
      for (const clip of gltf.animations) {
        const cleanName = clip.name.replace(/^Ctrl_/, '');
        const action = mixer.clipAction(clip);
        rig.clips[cleanName] = action;
      }
      rig.mixer = mixer;
      rig.hasGlb = true;
      rig.proceduralGroup.visible = false;
      bodyPivot.add(model);

      setPlayerRigWeapon(rig, 'katana');
      playPlayerAnimation(rig, 'Idle', false);
    },
    undefined,
    () => {
      // Procedural fallback remains visible if GLB is unavailable
    }
  );

  return rig;
}

export function setPlayerRigWeapon(rig: PlayerRig, weapon: WeaponId): void {
  rig.weaponMeshes.katana.visible = weapon === 'katana';
  rig.weaponMeshes.guandao.visible = weapon === 'guandao';
  const tonfaMeta = rig.weaponMeshes.tonfa.userData as { left: THREE.Mesh; right: THREE.Mesh };
  const isTonfa = weapon === 'tonfa';
  tonfaMeta.left.visible = isTonfa;
  tonfaMeta.right.visible = isTonfa;

  const saiMeta = rig.weaponMeshes.sai.userData as { left: THREE.Mesh; right: THREE.Mesh };
  const isSai = weapon === 'sai';
  saiMeta.left.visible = isSai;
  saiMeta.right.visible = isSai;

  if (rig.hasGlb) {
    (['unarmed', 'katana', 'tonfa', 'sai', 'guandao'] as WeaponId[]).forEach((wId) => {
      const show = wId === weapon;
      for (const m of rig.glbWeaponMeshes[wId]) {
        m.visible = show;
      }
    });
  }
}

export function playPlayerAnimation(rig: PlayerRig, clipName: string, loopOnce = true, lockDuration = 0): void {
  if (!rig.mixer) return;
  const target = rig.clips[clipName] ?? rig.clips.Idle;
  if (!target) return;
  if (rig.activeClipName === clipName && !loopOnce) return;

  const prev = rig.clips[rig.activeClipName];
  if (prev && prev !== target) {
    prev.fadeOut(0.10);
  }
  target.reset();
  target.setLoop(loopOnce ? THREE.LoopOnce : THREE.LoopRepeat, loopOnce ? 1 : Infinity);
  target.clampWhenFinished = loopOnce;
  target.fadeIn(0.08).play();
  rig.activeClipName = clipName;
  if (lockDuration > 0) {
    rig.activeClipLockTimer = lockDuration;
  }
}

export interface BossRig {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  weaponOrbitGroup: THREE.Group;
  telegraphHalo: THREE.Mesh;
  coreMesh: THREE.Mesh;
  accentLight: THREE.PointLight;
}

export function createBossRig(bossId: BossId): BossRig {
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const weaponOrbitGroup = new THREE.Group();
  bodyPivot.add(weaponOrbitGroup);

  let coreMesh: THREE.Mesh;
  let accentColor = 0xef4444;

  if (bossId === 'duelist') {
    accentColor = 0xef4444;
    const armorMat = new THREE.MeshStandardMaterial({ color: 0x1e1118, roughness: 0.35, metalness: 0.55 });
    const crimsonMat = new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0x991b1b, emissiveIntensity: 0.85 });

    const robe = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.62, 1.15, 10), armorMat);
    robe.position.y = 0.62;
    robe.castShadow = true;
    const chest = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.34, 0.85, 10), armorMat);
    chest.position.y = 1.45;
    chest.castShadow = true;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.24, 14, 14), armorMat);
    head.position.y = 2.08;
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.1, 0.28), crimsonMat);
    visor.position.set(0, 2.08, 0.14);

    const cape = new THREE.Mesh(
      new THREE.PlaneGeometry(0.95, 1.65),
      new THREE.MeshStandardMaterial({ color: 0x7f1d1d, side: THREE.DoubleSide, roughness: 0.6 })
    );
    cape.position.set(0, 1.15, -0.4);
    cape.rotation.x = 0.25;

    coreMesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.2, 0), crimsonMat);
    coreMesh.position.set(0, 1.5, 0.35);

    bodyPivot.add(robe, chest, head, visor, cape, coreMesh);

    // Dual floating spirit swords
    for (let i = -1; i <= 1; i += 2) {
      const sword = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.65, 0.04), crimsonMat);
      sword.position.set(i * 0.9, 1.65, -0.2);
      sword.rotation.z = i * 0.22;
      weaponOrbitGroup.add(sword);
    }
  } else if (bossId === 'colossus') {
    accentColor = 0xf97316;
    const obsidianMat = new THREE.MeshStandardMaterial({ color: 0x1c1917, roughness: 0.65, metalness: 0.35 });
    const magmaMat = new THREE.MeshStandardMaterial({ color: 0xf97316, emissive: 0xea580c, emissiveIntensity: 1.2 });

    const legs = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.95, 1.4, 8), obsidianMat);
    legs.position.y = 0.7;
    legs.castShadow = true;
    const torso = new THREE.Mesh(new THREE.DodecahedronGeometry(1.18, 0), obsidianMat);
    torso.position.y = 2.15;
    torso.castShadow = true;
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.68, 0.72), obsidianMat);
    head.position.y = 3.35;

    // Horns
    for (let s = -1; s <= 1; s += 2) {
      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.95, 6), magmaMat);
      horn.position.set(s * 0.52, 3.8, 0.1);
      horn.rotation.z = -s * 0.45;
      bodyPivot.add(horn);

      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.55, 1.75, 0.55), obsidianMat);
      arm.position.set(s * 1.45, 2.0, 0.2);
      arm.rotation.z = s * 0.15;
      arm.castShadow = true;
      bodyPivot.add(arm);
    }

    coreMesh = new THREE.Mesh(new THREE.SphereGeometry(0.45, 12, 12), magmaMat);
    coreMesh.position.set(0, 2.25, 0.92);
    bodyPivot.add(legs, torso, head, coreMesh);
  } else {
    accentColor = 0x10b981;
    const sageMat = new THREE.MeshStandardMaterial({ color: 0x0f292e, roughness: 0.4, metalness: 0.4 });
    const jadeMat = new THREE.MeshStandardMaterial({ color: 0x34d399, emissive: 0x059669, emissiveIntensity: 1.0 });

    const lower = new THREE.Mesh(new THREE.ConeGeometry(0.65, 1.5, 8), sageMat);
    lower.position.y = 1.1;
    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.34, 0.9, 8), sageMat);
    torso.position.y = 1.95;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.24, 14, 14), sageMat);
    head.position.y = 2.65;
    const crown = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.04, 6, 16), jadeMat);
    crown.position.y = 2.85;
    crown.rotation.x = Math.PI / 2;

    const bagua = new THREE.Mesh(new THREE.RingGeometry(1.15, 1.45, 8), jadeMat);
    bagua.position.set(0, 2.05, -0.45);
    weaponOrbitGroup.add(bagua);

    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.85, 0.03), jadeMat);
      blade.position.set(Math.cos(a) * 1.45, 2.05 + Math.sin(a) * 1.45, -0.2);
      blade.rotation.z = a;
      weaponOrbitGroup.add(blade);
    }

    coreMesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), jadeMat);
    coreMesh.position.set(0, 2.0, 0.42);
    bodyPivot.add(lower, torso, head, crown, coreMesh);
  }

  const telegraphHalo = new THREE.Mesh(
    new THREE.RingGeometry(1.5, 1.85, 32),
    new THREE.MeshBasicMaterial({
      color: 0xfbbf24,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.0,
      blending: THREE.AdditiveBlending,
    })
  );
  telegraphHalo.rotation.x = -Math.PI / 2;
  telegraphHalo.position.y = 0.09;
  root.add(telegraphHalo);

  const accentLight = new THREE.PointLight(accentColor, 4.5, 12);
  accentLight.position.set(0, 2.2, 0);
  bodyPivot.add(accentLight);

  return {
    root,
    bodyPivot,
    weaponOrbitGroup,
    telegraphHalo,
    coreMesh,
    accentLight,
  };
}
