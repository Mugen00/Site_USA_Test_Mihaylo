import * as THREE from 'three';
import {
  BOSSES,
  CORE_SKILLS,
  ELEMENTS,
  REALMS,
  WEAPONS,
  type BossId,
  type CoreSkillId,
  type ElementId,
  type FloatingDamageEvent,
  type HudSnapshot,
  type StyleRank,
  type WeaponId,
} from '../types.ts';
import { buildDonghuaArena, type ArenaObjects } from './ArenaBuilder.ts';
import { BossAI } from './BossAI.ts';
import { createBossRig, createPlayerRig, playPlayerAnimation, setPlayerRigWeapon, type BossRig, type PlayerRig } from './CharacterRig.ts';
import { VfxSystem } from './VfxSystem.ts';

export interface EngineCallbacks {
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onFloatingDamage: (evt: FloatingDamageEvent, screenX: number, screenY: number) => void;
}

export class GameEngine {
  private readonly canvas: HTMLCanvasElement;
  private readonly callbacks: EngineCallbacks;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly arena: ArenaObjects;
  private readonly vfx: VfxSystem;

  private readonly playerRig: PlayerRig;
  private bossRig: BossRig;
  private readonly bossAI: BossAI;
  private readonly lockOnRing: THREE.Mesh;

  private rafId = 0;
  private lastTime = 0;
  private damageSeq = 1;

  // Player Physics & Combat State
  private playerPos = new THREE.Vector3(0, 0, 10);
  private playerVel = new THREE.Vector3();
  private playerYaw = Math.PI;
  private grounded = true;
  private jumpsUsed = 0;

  private playerHp = 1200;
  private playerMaxHp = 1200;
  private qi = 100;
  private maxQi = 100;
  private domainGauge = 35;
  private isDomainAwakened = false;

  // Cultivation State
  private realmIndex = 0;
  private cultivationXp = 0;
  private unlockedCores = new Set<CoreSkillId>(['blood_rain']);
  private skillCooldowns: Record<CoreSkillId, number> = {
    blood_rain: 0,
    buddha_lotus: 0,
    bagua_seal: 0,
  };

  // Style & Arsenal State
  private activeWeapon: WeaponId = 'katana';
  private activeElement: ElementId = 'flame';
  private stylePoints = 0;
  private comboHits = 0;
  private comboResetTimer = 0;
  private lastActionKey = '';
  private repeatCount = 0;

  // Action Timers
  private attackCooldown = 0;
  private comboStep = 0;
  private swingAnimTimer = 0;
  private dashTimer = 0;
  private dashCooldown = 0;
  private dashDir = new THREE.Vector3();
  private dodgeIFrameTimer = 0;
  private parryWindowTimer = 0;
  private parryCooldown = 0;
  private hitstopTimer = 0;
  private timeDilationTimer = 0;
  private backstabReady = false;
  private cameraShake = 0;
  private bannerText: string | null = null;
  private bannerTimer = 0;

  // Camera & Input
  private camYaw = 0;
  private camPitch = 0.36;
  private camDist = 9.5;
  private lockedOn = true;
  private pointerLocked = false;
  private isDraggingCam = false;
  private keys = new Set<string>();

  constructor(canvas: HTMLCanvasElement, callbacks: EngineCallbacks) {
    this.canvas = canvas;
    this.callbacks = callbacks;

    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(58, window.innerWidth / window.innerHeight, 0.1, 220);

    this.arena = buildDonghuaArena(this.scene);
    this.vfx = new VfxSystem(this.scene);

    this.playerRig = createPlayerRig();
    this.playerRig.root.position.copy(this.playerPos);
    this.scene.add(this.playerRig.root);

    this.bossRig = createBossRig('duelist');
    this.scene.add(this.bossRig.root);
    this.bossAI = new BossAI(this.scene, this.vfx, 'duelist', this.bossRig);

    this.lockOnRing = new THREE.Mesh(
      new THREE.RingGeometry(1.15, 1.32, 24),
      new THREE.MeshBasicMaterial({ color: 0xfbbf24, side: THREE.DoubleSide, transparent: true, opacity: 0.85 })
    );
    this.lockOnRing.rotation.x = -Math.PI / 2;
    this.scene.add(this.lockOnRing);

    this.bindEvents();
    this.showBanner('НЕФРИТОВЫЙ РАСКОЛ — БОЙ НАЧАЛСЯ', 2.4);
  }

  start(): void {
    this.lastTime = performance.now();
    const tick = (now: number) => {
      const rawDt = Math.min(0.05, (now - this.lastTime) / 1000);
      this.lastTime = now;
      this.update(rawDt);
      this.renderer.render(this.scene, this.camera);
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  dispose(): void {
    cancelAnimationFrame(this.rafId);
    window.removeEventListener('resize', this.onResize);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    this.renderer.dispose();
  }

  public switchBoss(bossId: BossId): void {
    this.scene.remove(this.bossRig.root);
    this.bossRig = createBossRig(bossId);
    this.scene.add(this.bossRig.root);
    this.bossAI.reset(bossId, this.bossRig);
    this.playerHp = this.playerMaxHp;
    this.qi = this.maxQi;
    this.showBanner(`${BOSSES[bossId].name.toUpperCase()} — ${BOSSES[bossId].title}`, 2.5);
  }

  public switchWeapon(weapon: WeaponId): void {
    if (this.activeWeapon === weapon) return;
    this.activeWeapon = weapon;
    setPlayerRigWeapon(this.playerRig, weapon);
    // Phantom Blade Zero Swap-to-Refill & Combo Cancel
    this.attackCooldown = 0;
    this.swingAnimTimer = 0;
    this.qi = Math.min(this.maxQi, this.qi + 35);
    this.registerStyle('switch_' + weapon, 10, false, false);
    this.vfx.spawnSparks(this.playerPos.clone().add(new THREE.Vector3(0, 1.3, 0)), WEAPONS[weapon].color, 10, 7);
  }

  public cycleElement(): void {
    const order: ElementId[] = ['flame', 'lightning', 'frost'];
    const next = order[(order.indexOf(this.activeElement) + 1) % order.length];
    this.activeElement = next;
    this.playerRig.auraLight.color.setHex(ELEMENTS[next].color);
    this.vfx.spawnShockwave(new THREE.Vector3(this.playerPos.x, 0.15, this.playerPos.z), 3.6, ELEMENTS[next].color, 0.35);
    this.showBanner(`Стихия: ${ELEMENTS[next].name}`, 1.6);
  }

  public selectElement(element: ElementId): void {
    this.activeElement = element;
    this.playerRig.auraLight.color.setHex(ELEMENTS[element].color);
    this.vfx.spawnShockwave(new THREE.Vector3(this.playerPos.x, 0.15, this.playerPos.z), 3.6, ELEMENTS[element].color, 0.35);
  }

  public triggerBreakthrough(): void {
    const realm = REALMS[this.realmIndex];
    if (this.realmIndex >= REALMS.length - 1 || this.cultivationXp < realm.requiredXp) return;

    this.realmIndex += 1;
    this.cultivationXp = 0;
    const nextRealm = REALMS[this.realmIndex];
    this.playerMaxHp = 1200 + nextRealm.maxHpBonus;
    this.playerHp = this.playerMaxHp;
    this.maxQi = 100 + nextRealm.maxQiBonus;
    this.qi = this.maxQi;

    this.vfx.spawnTribulationLightning(this.playerPos, nextRealm.auraColor);
    this.cameraShake = 0.65;
    this.emitFloatingText(this.playerPos.clone().add(new THREE.Vector3(0, 2.6, 0)), `ПРОРЫВ: ${nextRealm.name.toUpperCase()}!`, 'parry');
    this.showBanner(`НЕБЕСНАЯ КАРА ПРОЙДЕНА! СТУПЕНЬ: ${nextRealm.name.toUpperCase()}`, 3.0);
  }

  public toggleDomainAwakening(): void {
    if (!this.isDomainAwakened && this.domainGauge < 50) return;
    this.isDomainAwakened = !this.isDomainAwakened;
    this.playerRig.domainHalo.visible = this.isDomainAwakened;
    if (this.isDomainAwakened) {
      this.vfx.spawnShockwave(new THREE.Vector3(this.playerPos.x, 0.2, this.playerPos.z), 9.5, 0xfbbf24, 0.55);
      this.vfx.spawnSparks(this.playerPos.clone().add(new THREE.Vector3(0, 1.5, 0)), 0xfbbf24, 24, 14);
      this.cameraShake = 0.4;
      this.showBanner('ПРОБУЖДЕНИЕ ДОМЕНА: НЕФРИТОВЫЙ ПОТОК!', 2.0);
    }
  }

  public castCoreSkill(skillId: CoreSkillId): void {
    if (!this.unlockedCores.has(skillId)) {
      this.showBanner(`Ядро заблокировано: победите босса (${CORE_SKILLS[skillId].name})`, 1.8);
      return;
    }
    const spec = CORE_SKILLS[skillId];
    if (this.skillCooldowns[skillId] > 0 || this.qi < spec.qiCost) return;

    this.qi -= spec.qiCost;
    this.skillCooldowns[skillId] = spec.cooldown;

    const toBoss = this.bossAI.position.clone().sub(this.playerPos).setY(0);
    const dist = toBoss.length();
    const mult = this.getTotalDamageMult();

    if (skillId === 'blood_rain') {
      // 7-blade burst at boss
      for (let i = 0; i < 5; i++) {
        this.vfx.spawnSlashArc(
          this.bossAI.position.clone().add(new THREE.Vector3((Math.random() - 0.5) * 1.6, 1.2 + Math.random(), (Math.random() - 0.5) * 1.6)),
          Math.random() * Math.PI * 2,
          (Math.random() - 0.5) * 1.1,
          2.6,
          spec.color
        );
      }
      if (dist < 16 && !this.bossAI.defeated) {
        const dmg = Math.round(310 * mult);
        this.applyHitToBoss(dmg, 36, false, 'crit', 'ДОЖДЬ КЛИНКОВ');
      }
      this.registerStyle('skill_blood_rain', 34, !this.grounded, false);
    } else if (skillId === 'buddha_lotus') {
      this.vfx.spawnShockwave(new THREE.Vector3(this.playerPos.x, 0.18, this.playerPos.z), 11, spec.color, 0.55);
      this.vfx.spawnSparks(this.playerPos.clone().add(new THREE.Vector3(0, 1.2, 0)), spec.color, 34, 16);
      this.cameraShake = 0.55;
      this.hitstopTimer = 0.08;
      if (dist < 9.0 && !this.bossAI.defeated) {
        const dmg = Math.round(480 * mult);
        this.applyHitToBoss(dmg, 52, true, 'element', 'ОГНЕННЫЙ ЛОТОС');
      }
      this.registerStyle('skill_buddha_lotus', 44, !this.grounded, false);
    } else if (skillId === 'bagua_seal') {
      this.vfx.spawnShockwave(new THREE.Vector3(this.bossAI.position.x, 0.15, this.bossAI.position.z), 9, spec.color, 0.65);
      if (dist < 15 && !this.bossAI.defeated) {
        this.bossAI.slowTimer = 5.0;
        const dmg = Math.round(240 * mult);
        this.applyHitToBoss(dmg, 62, false, 'stagger', 'ПЕЧАТЬ БАГУА');
      }
      this.registerStyle('skill_bagua_seal', 36, false, false);
    }
  }

  private bindEvents(): void {
    window.addEventListener('resize', this.onResize);
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);

    this.canvas.addEventListener('mousedown', (e) => {
      if (e.button === 0) {
        if (!this.pointerLocked && document.pointerLockElement !== this.canvas) {
          this.canvas.requestPointerLock?.();
        }
        this.performAttack(false);
      } else if (e.button === 2) {
        this.isDraggingCam = true;
        this.performAttack(true);
      }
    });

    window.addEventListener('mouseup', (e) => {
      if (e.button === 2) this.isDraggingCam = false;
    });

    this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());

    document.addEventListener('pointerlockchange', () => {
      this.pointerLocked = document.pointerLockElement === this.canvas;
    });

    window.addEventListener('mousemove', (e) => {
      if (this.pointerLocked || this.isDraggingCam) {
        this.camYaw -= e.movementX * 0.0042;
        this.camPitch = THREE.MathUtils.clamp(this.camPitch + e.movementY * 0.0032, 0.1, 1.12);
      }
    });

    this.canvas.addEventListener(
      'wheel',
      (e) => {
        this.camDist = THREE.MathUtils.clamp(this.camDist + e.deltaY * 0.008, 5.5, 16);
      },
      { passive: true }
    );
  }

  private onResize = (): void => {
    this.camera.aspect = window.innerWidth / window.innerHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(window.innerWidth, window.innerHeight);
  };

  private onKeyDown = (e: KeyboardEvent): void => {
    const code = e.code;
    this.keys.add(code);

    if (code === 'Space') {
      e.preventDefault();
      this.performJump();
    } else if (code === 'ShiftLeft' || code === 'ShiftRight') {
      this.performDash();
    } else if (code === 'KeyF') {
      this.performParry();
    } else if (code === 'Digit1') {
      this.switchWeapon('unarmed');
    } else if (code === 'Digit2') {
      this.switchWeapon('katana');
    } else if (code === 'Digit3') {
      this.switchWeapon('tonfa');
    } else if (code === 'Digit4') {
      this.switchWeapon('sai');
    } else if (code === 'Digit5') {
      this.switchWeapon('guandao');
    } else if (code === 'KeyQ') {
      const order: WeaponId[] = ['unarmed', 'katana', 'tonfa', 'sai', 'guandao'];
      this.switchWeapon(order[(order.indexOf(this.activeWeapon) + 1) % order.length]);
    } else if (code === 'KeyZ') {
      this.cycleElement();
    } else if (code === 'KeyE') {
      this.castCoreSkill('blood_rain');
    } else if (code === 'KeyR') {
      this.castCoreSkill('buddha_lotus');
    } else if (code === 'KeyT') {
      this.castCoreSkill('bagua_seal');
    } else if (code === 'KeyV') {
      this.toggleDomainAwakening();
    } else if (code === 'KeyB') {
      this.triggerBreakthrough();
    } else if (code === 'KeyG') {
      this.performExecution();
    } else if (code === 'KeyJ') {
      this.performAttack(false);
    } else if (code === 'KeyK') {
      this.performAttack(true);
    } else if (code === 'Tab') {
      e.preventDefault();
      this.lockedOn = !this.lockedOn;
    } else if (code === 'F1') {
      e.preventDefault();
      this.switchBoss('duelist');
    } else if (code === 'F2') {
      e.preventDefault();
      this.switchBoss('colossus');
    } else if (code === 'F3') {
      e.preventDefault();
      this.switchBoss('formation');
    }
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.code);
  };

  private performJump(): void {
    if (this.grounded) {
      this.grounded = false;
      this.jumpsUsed = 1;
      this.playerVel.y = 12.2;
      this.vfx.spawnShockwave(new THREE.Vector3(this.playerPos.x, 0.12, this.playerPos.z), 2.5, 0x34d399, 0.28);
    } else if (this.jumpsUsed < 2) {
      // Qinggong double-jump in mid-air!
      this.jumpsUsed = 2;
      this.playerVel.y = 11.4;
      this.vfx.spawnShockwave(this.playerPos.clone(), 3.2, 0x38bdf8, 0.32);
      this.registerStyle('qinggong_airstep', 10, true, false);
    }
  }

  private performDash(): void {
    if (this.dashCooldown > 0) return;
    this.dashTimer = 0.2;
    this.dashCooldown = 0.42;
    this.dodgeIFrameTimer = 0.34;
    playPlayerAnimation(this.playerRig, 'Ghoststep', true, 0.32);

    const inputDir = this.getMoveDirection();
    if (inputDir.lengthSq() > 0.01) {
      this.dashDir.copy(inputDir);
    } else {
      this.dashDir.set(Math.sin(this.playerYaw), 0, Math.cos(this.playerYaw));
    }
    this.playerYaw = Math.atan2(this.dashDir.x, this.dashDir.z);
    if (!this.grounded) {
      this.playerVel.y = Math.max(this.playerVel.y, 2.5);
    }
    this.vfx.spawnAfterimage(this.playerPos, ELEMENTS[this.activeElement].color);
  }

  private performParry(): void {
    if (this.parryCooldown > 0) return;
    this.parryWindowTimer = 0.36;
    this.parryCooldown = 0.65;
    playPlayerAnimation(this.playerRig, 'Parry', true, 0.42);
    this.vfx.spawnShockwave(this.playerPos.clone().add(new THREE.Vector3(0, 1.1, 0)), 2.2, 0xfbbf24, 0.25);
  }

  private performAttack(isHeavyLauncher: boolean): void {
    if (this.attackCooldown > 0) return;

    const spec = WEAPONS[this.activeWeapon];
    const speedFactor = this.isDomainAwakened ? 0.78 : 1.0;
    this.attackCooldown = (isHeavyLauncher ? spec.cooldown * 1.28 : spec.cooldown) * speedFactor;
    this.swingAnimTimer = 0.28;
    this.comboStep = (this.comboStep + 1) % 3;

    // Trigger authentic Rigify style clip on Tripo 20k model
    const clipMap: Record<WeaponId, string> = {
      unarmed: 'Unarmed_Combo',
      katana: isHeavyLauncher || this.comboStep === 2 ? 'Katana_Slash02' : 'Katana_Slash01',
      tonfa: 'Tonfa_Flurry',
      sai: 'Sai_Combo',
      guandao: 'Guandao_Sweep',
    };
    playPlayerAnimation(this.playerRig, clipMap[this.activeWeapon], true, this.attackCooldown + 0.16);

    // Auto-orient toward boss if locked on or close
    const toBoss = this.bossAI.position.clone().sub(this.playerPos);
    const flatDist = Math.hypot(toBoss.x, toBoss.z);
    if (this.lockedOn || flatDist < 8.5) {
      this.playerYaw = Math.atan2(toBoss.x, toBoss.z);
    }

    const forward = new THREE.Vector3(Math.sin(this.playerYaw), 0, Math.cos(this.playerYaw));
    // Forward micro-lunge
    this.playerPos.addScaledVector(forward, this.activeWeapon === 'guandao' ? 1.05 : 0.55);

    // DMC5 Air-Juggle suspension!
    if (!this.grounded) {
      this.playerVel.y = Math.max(this.playerVel.y, 3.8);
    }

    const elem = ELEMENTS[this.activeElement];
    const slashTilt = isHeavyLauncher ? -1.1 : this.comboStep === 1 ? -0.32 : 0.28;
    this.vfx.spawnSlashArc(
      this.playerPos.clone().add(new THREE.Vector3(0, 1.25, 0)).addScaledVector(forward, 1.1),
      this.playerYaw,
      slashTilt,
      spec.trailRadius,
      elem.color,
      this.activeWeapon === 'guandao' ? Math.PI * 0.65 : Math.PI * 0.95
    );

    if (this.bossAI.defeated) return;

    // Hit detection in cone + vertical tolerance
    const bossVec = this.bossAI.position.clone().sub(this.playerPos);
    const horizDist = Math.hypot(bossVec.x, bossVec.z);
    const vertDist = Math.abs(bossVec.y);
    const hitRange = spec.range + (this.bossAI.id === 'colossus' ? 1.3 : 0.4);

    if (horizDist <= hitRange && vertDist <= 3.6) {
      const dirToBoss = new THREE.Vector3(bossVec.x, 0, bossVec.z).normalize();
      const angle = forward.angleTo(dirToBoss);
      if (angle <= spec.arcRad * 0.65 || horizDist < 2.2) {
        const isBackstab = this.backstabReady;
        this.backstabReady = false;
        const isCrit = isBackstab || this.comboStep === 2 || isHeavyLauncher || Math.random() < 0.22;
        const base =
          spec.baseDamage *
          (isHeavyLauncher ? 1.35 : 0.95 + this.comboStep * 0.14) *
          (isCrit ? 1.35 : 1.0) *
          (isBackstab ? 1.45 : 1.0);
        const finalDmg = Math.round(base * this.getTotalDamageMult() * elem.bonusMult);
        const shieldDmg = spec.staggerDamage * (isHeavyLauncher ? 1.55 : 1.0) * elem.staggerMult;

        this.hitstopTimer = spec.hitstop * (isHeavyLauncher || isBackstab ? 1.35 : 1.0);
        this.cameraShake = Math.max(this.cameraShake, isHeavyLauncher ? 0.34 : 0.18);
        this.applyHitToBoss(
          finalDmg,
          shieldDmg,
          isHeavyLauncher,
          isCrit ? 'crit' : 'normal',
          isBackstab ? 'УДАР В СПИНУ!' : undefined
        );
        this.registerStyle(
          `${this.activeWeapon}_${isHeavyLauncher ? 'heavy' : this.comboStep}`,
          spec.styleGain,
          !this.grounded,
          false
        );

        // Elemental proc!
        if (this.activeElement === 'flame') {
          this.bossAI.burnTimer = 3.5;
          this.bossAI.burnStacks = Math.min(5, this.bossAI.burnStacks + 1);
          if (this.bossAI.burnStacks === 5) {
            this.bossAI.burnStacks = 0;
            const burst = Math.round(220 * this.getTotalDamageMult());
            this.bossAI.receiveDamage(burst, 18, this.playerPos, false);
            this.emitFloatingText(this.bossAI.position.clone().add(new THREE.Vector3(0, 2.4, 0)), `${burst} ОГН. ВЗРЫВ!`, 'element', elem.hex);
            this.vfx.spawnSparks(this.bossAI.position.clone().add(new THREE.Vector3(0, 1.5, 0)), elem.color, 20, 12);
          }
        } else if (this.activeElement === 'frost') {
          this.bossAI.slowTimer = 2.6;
        }
      }
    }
  }

  private performExecution(): void {
    if (this.bossAI.defeated || this.bossAI.state !== 'staggered') return;
    const dist = this.bossAI.position.distanceTo(this.playerPos);
    if (dist > 6.5) return;

    this.hitstopTimer = 0.12;
    this.cameraShake = 0.72;
    const dmg = Math.round(690 * this.getTotalDamageMult());
    for (let i = 0; i < 4; i++) {
      this.vfx.spawnSlashArc(
        this.bossAI.position.clone().add(new THREE.Vector3(0, 1.4, 0)),
        this.playerYaw + i * 0.8,
        (i - 1.5) * 0.4,
        3.5,
        0xfbbf24
      );
    }
    this.vfx.spawnShockwave(new THREE.Vector3(this.bossAI.position.x, 0.2, this.bossAI.position.z), 9.5, 0xfbbf24, 0.5);
    this.applyHitToBoss(dmg, 0, true, 'parry', 'КАЗНЬ НЕБЕС');
    this.registerStyle('execution', 65, !this.grounded, true);
  }

  private applyHitToBoss(
    dmg: number,
    shieldDmg: number,
    isLauncher: boolean,
    kind: FloatingDamageEvent['kind'],
    labelPrefix?: string
  ): void {
    const elem = ELEMENTS[this.activeElement];
    const hitPos = this.bossAI.position.clone().add(new THREE.Vector3((Math.random() - 0.5) * 0.9, 1.7 + Math.random() * 0.6, (Math.random() - 0.5) * 0.9));
    this.vfx.spawnSparks(hitPos, elem.color, 12, 9);

    const { brokenNow, phaseTriggered } = this.bossAI.receiveDamage(dmg, shieldDmg, this.playerPos, isLauncher);

    this.qi = Math.min(this.maxQi, this.qi + 6);
    this.cultivationXp = Math.min(REALMS[this.realmIndex].requiredXp, this.cultivationXp + 8);
    if (this.isDomainAwakened) {
      this.playerHp = Math.min(this.playerMaxHp, this.playerHp + Math.round(dmg * 0.08));
    }

    const text = labelPrefix ? `${labelPrefix} ${dmg}!` : kind === 'crit' ? `${dmg} КРИТ!` : `${dmg}`;
    this.emitFloatingText(hitPos, text, kind, kind === 'element' ? elem.hex : undefined);

    if (brokenNow) {
      this.emitFloatingText(this.bossAI.position.clone().add(new THREE.Vector3(0, 2.8, 0)), 'РАСКОЛ ЦИ-ЩИТА! [G КАЗНЬ]', 'stagger');
      this.showBanner('ЦИ-ЩИТ РАЗРУШЕН! НАЖМИТЕ [G] ДЛЯ КАЗНИ ИЛИ ВОЗДУШНОГО КОМБО!', 2.2);
    }
    if (phaseTriggered) {
      this.showBanner(`${this.bossAI.spec.name.toUpperCase()}: ФАЗА 2 — ДОМЕН ПРОБУЖДЁН!`, 2.4);
    }
    if (this.bossAI.defeated) {
      const reward = this.bossAI.spec.coreReward;
      this.unlockedCores.add(reward);
      this.cultivationXp = Math.min(REALMS[this.realmIndex].requiredXp, this.cultivationXp + 85);
      this.showBanner(`ПОБЕДА! ПОГЛОЩЕНО ЯДРО: ${this.bossAI.spec.coreName.toUpperCase()}`, 3.8);
    }
  }

  private onBossHitPlayer = (
    damage: number,
    parryable: boolean,
    knockbackDir: THREE.Vector3,
    isGroundWave = false
  ): void => {
    // Jumpable ground waves miss if player is airborne!
    if (isGroundWave && this.playerPos.y > 1.35) {
      this.emitFloatingText(this.playerPos.clone().add(new THREE.Vector3(0, 2.1, 0)), 'УКЛОНЕНИЕ ЦИНГУН!', 'parry');
      this.registerStyle('qinggong_evade', 22, true, false);
      return;
    }

    // 1. Parry Check (Brutal Blue-Flash Deflect -> +Sha-Chi Essence, 0 Qi loss, instant counter!)
    if (parryable && this.parryWindowTimer > 0) {
      this.hitstopTimer = 0.095;
      this.cameraShake = 0.45;
      this.qi = Math.min(this.maxQi, this.qi + 30);
      this.domainGauge = Math.min(100, this.domainGauge + 14);
      this.vfx.spawnShockwave(this.playerPos.clone().add(new THREE.Vector3(0, 1.2, 0)), 6.5, 0x38bdf8, 0.42);
      this.vfx.spawnSparks(this.playerPos.clone().add(new THREE.Vector3(0, 1.2, 0)), 0xfbbf24, 24, 14);
      this.emitFloatingText(this.playerPos.clone().add(new THREE.Vector3(0, 2.3, 0)), 'ПАРИРОВАНИЕ!', 'parry');
      this.registerStyle('perfect_parry', 55, !this.grounded, true);

      const counterDmg = Math.round(180 * this.getTotalDamageMult());
      this.applyHitToBoss(counterDmg, 48, false, 'parry', 'КОНТР-УДАР');
      return;
    }

    // 2. Ghoststep Counter Teleport Behind Boss on Perfect Dodge!
    if (this.dodgeIFrameTimer > 0) {
      this.timeDilationTimer = 1.35;
      this.qi = Math.min(this.maxQi, this.qi + 25);
      this.domainGauge = Math.min(100, this.domainGauge + 12);
      this.backstabReady = true;
      this.vfx.spawnAfterimage(this.playerPos, 0x38bdf8);

      const bossForward = new THREE.Vector3(Math.sin(this.bossAI.yaw), 0, Math.cos(this.bossAI.yaw));
      this.playerPos.copy(this.bossAI.position).addScaledVector(bossForward, -2.4);
      this.playerPos.y = Math.max(0, this.playerPos.y);
      this.playerYaw = Math.atan2(bossForward.x, bossForward.z);
      playPlayerAnimation(this.playerRig, 'Ghoststep', true, 0.35);

      this.vfx.spawnShockwave(this.playerPos.clone().add(new THREE.Vector3(0, 0.2, 0)), 4.5, 0x38bdf8, 0.32);
      this.emitFloatingText(this.playerPos.clone().add(new THREE.Vector3(0, 2.2, 0)), 'ПРИЗРАЧНЫЙ ШАГ!', 'parry');
      this.registerStyle('ghoststep_backstab', 45, !this.grounded, false);
      return;
    }

    // 3. Player takes hit
    this.playerHp = Math.max(0, this.playerHp - damage);
    this.stylePoints = Math.max(0, this.stylePoints - 110);
    this.comboHits = 0;
    this.cameraShake = 0.42;
    this.playerPos.addScaledVector(knockbackDir, 1.4);
    this.emitFloatingText(this.playerPos.clone().add(new THREE.Vector3(0, 2.0, 0)), `-${damage}`, 'element', '#ef4444');

    if (this.playerHp <= 0) {
      this.playerHp = this.playerMaxHp;
      this.qi = this.maxQi;
      this.showBanner('КЛИНОК СЛОМАН — ЦИ ВОССТАНОВЛЕНА НА АЛТАРЕ', 2.4);
    }
  };

  private update(rawDt: number): void {
    if (this.hitstopTimer > 0) {
      this.hitstopTimer = Math.max(0, this.hitstopTimer - rawDt);
      this.updateCamera(rawDt);
      return;
    }

    let worldScale = 1.0;
    if (this.timeDilationTimer > 0) {
      this.timeDilationTimer = Math.max(0, this.timeDilationTimer - rawDt);
      worldScale = 0.3;
    }

    const playerDt = rawDt;
    const bossDt = rawDt * worldScale;

    // Cooldowns & Timers
    this.attackCooldown = Math.max(0, this.attackCooldown - playerDt);
    this.dashCooldown = Math.max(0, this.dashCooldown - playerDt);
    this.dodgeIFrameTimer = Math.max(0, this.dodgeIFrameTimer - playerDt);
    this.parryWindowTimer = Math.max(0, this.parryWindowTimer - playerDt);
    this.parryCooldown = Math.max(0, this.parryCooldown - playerDt);
    this.swingAnimTimer = Math.max(0, this.swingAnimTimer - playerDt);
    this.cameraShake = Math.max(0, this.cameraShake - rawDt * 1.9);

    for (const k of Object.keys(this.skillCooldowns) as CoreSkillId[]) {
      this.skillCooldowns[k] = Math.max(0, this.skillCooldowns[k] - playerDt);
    }

    if (this.bannerTimer > 0) {
      this.bannerTimer -= rawDt;
      if (this.bannerTimer <= 0) this.bannerText = null;
    }

    // Style & Domain passive updates
    this.stylePoints = Math.max(0, this.stylePoints - 8.5 * playerDt);
    if (this.comboResetTimer > 0) {
      this.comboResetTimer -= playerDt;
      if (this.comboResetTimer <= 0) this.comboHits = 0;
    }
    this.qi = Math.min(this.maxQi, this.qi + 5.5 * playerDt);

    if (this.isDomainAwakened) {
      this.domainGauge = Math.max(0, this.domainGauge - 11.5 * playerDt);
      this.playerRig.domainHalo.rotation.z += playerDt * 4.5;
      if (this.domainGauge <= 0) {
        this.isDomainAwakened = false;
        this.playerRig.domainHalo.visible = false;
      }
    }

    // Player Movement
    let isMoving = false;
    if (this.dashTimer > 0) {
      this.dashTimer -= playerDt;
      this.playerPos.addScaledVector(this.dashDir, 24 * playerDt);
      if (Math.random() < 0.45) {
        this.vfx.spawnAfterimage(this.playerPos, ELEMENTS[this.activeElement].color);
      }
    } else {
      const moveDir = this.getMoveDirection();
      const speed = (this.isDomainAwakened ? 11.8 : 9.4) * (this.swingAnimTimer > 0.12 ? 0.45 : 1.0);
      if (moveDir.lengthSq() > 0.001) {
        isMoving = true;
        this.playerPos.addScaledVector(moveDir, speed * playerDt);
        if (this.swingAnimTimer <= 0) {
          this.playerYaw = Math.atan2(moveDir.x, moveDir.z);
        }
        this.playerRig.capeMesh.rotation.x = 0.48 + Math.sin(performance.now() * 0.015) * 0.12;
      } else {
        this.playerRig.capeMesh.rotation.x = 0.18 + Math.sin(performance.now() * 0.004) * 0.05;
      }
    }

    // Vertical Gravity
    if (!this.grounded) {
      const grav = this.swingAnimTimer > 0 ? 11.5 : 27.0;
      this.playerVel.y -= grav * playerDt;
      this.playerPos.y += this.playerVel.y * playerDt;
      if (this.playerPos.y <= 0) {
        this.playerPos.y = 0;
        this.playerVel.y = 0;
        this.grounded = true;
        this.jumpsUsed = 0;
      }
    }

    // Arena boundary clamp
    const r = Math.hypot(this.playerPos.x, this.playerPos.z);
    if (r > this.arena.arenaRadius) {
      const s = this.arena.arenaRadius / r;
      this.playerPos.x *= s;
      this.playerPos.z *= s;
    }

    // Rig & Skeletal Animation update
    this.playerRig.root.position.copy(this.playerPos);
    this.playerRig.root.rotation.y = this.playerYaw;

    if (this.playerRig.hasGlb && this.playerRig.mixer) {
      if (this.playerRig.activeClipLockTimer > 0) {
        this.playerRig.activeClipLockTimer -= playerDt;
      } else {
        const idleClip = this.activeWeapon === 'katana' ? 'Katana_Guard_Chudan' : 'Idle';
        playPlayerAnimation(this.playerRig, isMoving ? 'Run' : idleClip, false);
      }
      this.playerRig.mixer.update(playerDt * 1.15);
    }

    if (this.swingAnimTimer > 0) {
      const swingP = 1 - this.swingAnimTimer / 0.28;
      this.playerRig.rightArmPivot.rotation.x = -1.6 + swingP * 2.7;
      this.playerRig.rightArmPivot.rotation.y = this.comboStep === 1 ? 0.6 : -0.6;
      this.playerRig.leftArmPivot.rotation.x = -1.1 + swingP * 2.0;
    } else {
      this.playerRig.rightArmPivot.rotation.set(0.12, 0, 0);
      this.playerRig.leftArmPivot.rotation.set(0.12, 0, 0);
    }

    // Update Boss AI
    this.bossAI.update(bossDt, this.playerPos, this.arena.arenaRadius, this.onBossHitPlayer, (burnDmg) => {
      this.emitFloatingText(this.bossAI.position.clone().add(new THREE.Vector3(0, 2.0, 0)), `${burnDmg}`, 'element', '#fb923c');
    });

    // Lock-on ring
    this.lockOnRing.visible = this.lockedOn && !this.bossAI.defeated;
    if (this.lockOnRing.visible) {
      this.lockOnRing.position.set(this.bossAI.position.x, 0.14, this.bossAI.position.z);
      this.lockOnRing.rotation.z += rawDt * 2.2;
    }

    // Ambient Arena animation
    this.arena.baguaRing.rotation.z += rawDt * 0.18;
    this.arena.emberPoints.rotation.y += rawDt * 0.04;

    this.vfx.update(rawDt);
    this.updateCamera(rawDt);
    this.callbacks.onHudUpdate(this.buildHudSnapshot());
  }

  private updateCamera(dt: number): void {
    if (this.lockedOn && !this.bossAI.defeated) {
      const toBoss = this.bossAI.position.clone().sub(this.playerPos).setY(0);
      if (toBoss.lengthSq() > 0.5) {
        const targetYaw = Math.atan2(-toBoss.x, -toBoss.z);
        // Smooth shortest-angle lerp
        let diff = targetYaw - this.camYaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        this.camYaw += diff * Math.min(1, dt * 6.5);
      }
    }

    const pivot = this.playerPos.clone().add(new THREE.Vector3(0, 1.85, 0));
    const offset = new THREE.Vector3(
      Math.sin(this.camYaw) * Math.cos(this.camPitch) * this.camDist,
      Math.sin(this.camPitch) * this.camDist,
      Math.cos(this.camYaw) * Math.cos(this.camPitch) * this.camDist
    );

    const desiredPos = pivot.clone().add(offset);
    if (this.cameraShake > 0) {
      desiredPos.x += (Math.random() - 0.5) * this.cameraShake * 0.8;
      desiredPos.y += (Math.random() - 0.5) * this.cameraShake * 0.8;
    }

    this.camera.position.lerp(desiredPos, Math.min(1, dt * 14));
    const lookTarget =
      this.lockedOn && !this.bossAI.defeated
        ? pivot.clone().lerp(this.bossAI.position.clone().add(new THREE.Vector3(0, 1.6, 0)), 0.35)
        : pivot;
    this.camera.lookAt(lookTarget);
  }

  private getMoveDirection(): THREE.Vector3 {
    let f = 0;
    let r = 0;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) f += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) f -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) r += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) r -= 1;

    if (f === 0 && r === 0) return new THREE.Vector3();

    const camForward = new THREE.Vector3(-Math.sin(this.camYaw), 0, -Math.cos(this.camYaw));
    const camRight = new THREE.Vector3(Math.cos(this.camYaw), 0, -Math.sin(this.camYaw));
    return camForward.multiplyScalar(f).addScaledVector(camRight, r).normalize();
  }

  private registerStyle(actionKey: string, baseGain: number, isAerial: boolean, isParry: boolean): void {
    if (actionKey === this.lastActionKey) {
      this.repeatCount += 1;
    } else {
      this.lastActionKey = actionKey;
      this.repeatCount = 0;
    }

    const variety = Math.max(0.2, 1.0 - this.repeatCount * 0.28);
    const gain = baseGain * variety * (isAerial ? 1.35 : 1.0) * (isParry ? 2.0 : 1.0);
    this.stylePoints = Math.min(700, this.stylePoints + gain);
    this.domainGauge = Math.min(100, this.domainGauge + gain * 0.45);
    this.comboHits += 1;
    this.comboResetTimer = 3.2;
  }

  private getStyleRankInfo(): { rank: StyleRank; progress: number; mult: number } {
    const p = this.stylePoints;
    const tiers: { rank: StyleRank; min: number; max: number; mult: number }[] = [
      { rank: 'D', min: 0, max: 60, mult: 1.0 },
      { rank: 'C', min: 60, max: 140, mult: 1.12 },
      { rank: 'B', min: 140, max: 230, mult: 1.24 },
      { rank: 'A', min: 230, max: 340, mult: 1.38 },
      { rank: 'S', min: 340, max: 460, mult: 1.54 },
      { rank: 'SS', min: 460, max: 580, mult: 1.7 },
      { rank: 'SSS', min: 580, max: 700, mult: 1.9 },
    ];
    for (let i = tiers.length - 1; i >= 0; i--) {
      if (p >= tiers[i].min) {
        const t = tiers[i];
        return {
          rank: t.rank,
          progress: Math.min(1, (p - t.min) / (t.max - t.min)),
          mult: t.mult,
        };
      }
    }
    return { rank: 'D', progress: 0, mult: 1.0 };
  }

  private getTotalDamageMult(): number {
    const realmMult = REALMS[this.realmIndex].atkMult;
    const styleMult = this.getStyleRankInfo().mult;
    const domainMult = this.isDomainAwakened ? 1.45 : 1.0;
    return realmMult * styleMult * domainMult;
  }

  private emitFloatingText(
    worldPos: THREE.Vector3,
    text: string,
    kind: FloatingDamageEvent['kind'],
    colorHex?: string
  ): void {
    const projected = worldPos.clone().project(this.camera);
    if (projected.z > 1) return;
    const screenX = (projected.x * 0.5 + 0.5) * window.innerWidth;
    const screenY = (-projected.y * 0.5 + 0.5) * window.innerHeight;
    this.callbacks.onFloatingDamage(
      {
        id: this.damageSeq++,
        worldX: worldPos.x,
        worldY: worldPos.y,
        worldZ: worldPos.z,
        text,
        kind,
        colorHex,
      },
      screenX,
      screenY
    );
  }

  private showBanner(msg: string, duration = 2.0): void {
    this.bannerText = msg;
    this.bannerTimer = duration;
  }

  private buildHudSnapshot(): HudSnapshot {
    const realm = REALMS[this.realmIndex];
    const style = this.getStyleRankInfo();
    const bossDist = this.bossAI.position.distanceTo(this.playerPos);

    return {
      playerHp: Math.round(this.playerHp),
      playerMaxHp: this.playerMaxHp,
      qi: Math.round(this.qi),
      maxQi: this.maxQi,
      domainGauge: Math.round(this.domainGauge),
      isDomainAwakened: this.isDomainAwakened,
      realmIndex: this.realmIndex,
      realmName: realm.name,
      cultivationXp: Math.round(this.cultivationXp),
      cultivationRequiredXp: realm.requiredXp,
      canBreakthrough: this.realmIndex < REALMS.length - 1 && this.cultivationXp >= realm.requiredXp,
      activeWeapon: this.activeWeapon,
      activeElement: this.activeElement,
      styleRank: style.rank,
      styleProgress: style.progress,
      comboHits: this.comboHits,
      styleMultiplier: Number(this.getTotalDamageMult().toFixed(2)),
      bossId: this.bossAI.id,
      bossName: this.bossAI.spec.name,
      bossTitle: this.bossAI.spec.title,
      bossArchetype: this.bossAI.spec.archetypeLabel,
      bossHp: Math.round(this.bossAI.hp),
      bossMaxHp: this.bossAI.maxHp,
      bossQiShield: Math.round(this.bossAI.qiShield),
      bossMaxQiShield: this.bossAI.maxQiShield,
      bossPhase: this.bossAI.phase,
      bossStaggered: this.bossAI.state === 'staggered',
      bossDefeated: this.bossAI.defeated,
      canExecuteBoss: !this.bossAI.defeated && this.bossAI.state === 'staggered' && bossDist <= 6.5,
      lockedOn: this.lockedOn,
      unlockedCores: Array.from(this.unlockedCores),
      skillCooldowns: { ...this.skillCooldowns },
      bannerText: this.bannerText,
      pointerLocked: this.pointerLocked,
    };
  }
}
