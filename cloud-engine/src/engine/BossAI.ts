import * as THREE from 'three';
import { BOSSES, type BossId } from '../types.ts';
import type { BossRig } from './CharacterRig.ts';
import type { VfxSystem } from './VfxSystem.ts';

export interface BossProjectile {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  damage: number;
  age: number;
  maxAge: number;
  color: number;
}

export interface BossHazardZone {
  mesh: THREE.Mesh;
  position: THREE.Vector3;
  radius: number;
  age: number;
  detonateAt: number;
  damage: number;
  detonated: boolean;
}

export type BossState = 'idle' | 'reposition' | 'telegraph' | 'attack' | 'recover' | 'staggered';

export interface BossHitPlayerCallback {
  (damage: number, parryable: boolean, knockbackDir: THREE.Vector3, isGroundWave?: boolean): void;
}

export class BossAI {
  public id: BossId;
  public spec = BOSSES.duelist;
  public rig: BossRig;
  public position = new THREE.Vector3(0, 0, -10);
  public velocity = new THREE.Vector3();
  public yaw = 0;

  public hp = 3400;
  public maxHp = 3400;
  public qiShield = 120;
  public maxQiShield = 120;
  public phase = 1;
  public state: BossState = 'idle';
  public defeated = false;

  public stateTimer = 0.9;
  public staggerTimer = 0;
  public slowTimer = 0;
  public burnTimer = 0;
  public burnStacks = 0;

  private activePattern = '';
  private attackParryable = true;
  private attackHitDelivered = false;
  private patternCycle = 0;
  private chargeDir = new THREE.Vector3();
  private projectiles: BossProjectile[] = [];
  private hazards: BossHazardZone[] = [];

  private readonly scene: THREE.Scene;
  private readonly vfx: VfxSystem;

  constructor(scene: THREE.Scene, vfx: VfxSystem, id: BossId, rig: BossRig) {
    this.scene = scene;
    this.vfx = vfx;
    this.id = id;
    this.rig = rig;
    this.reset(id, rig);
  }

  reset(id: BossId, rig: BossRig): void {
    this.clearProjectilesAndHazards();
    this.id = id;
    this.spec = BOSSES[id];
    this.rig = rig;
    this.maxHp = this.spec.maxHp;
    this.hp = this.maxHp;
    this.maxQiShield = this.spec.maxQiShield;
    this.qiShield = this.maxQiShield;
    this.phase = 1;
    this.defeated = false;
    this.state = 'idle';
    this.stateTimer = 1.0;
    this.staggerTimer = 0;
    this.slowTimer = 0;
    this.burnTimer = 0;
    this.burnStacks = 0;
    this.position.set(0, id === 'formation' ? 1.1 : 0, -11);
    this.velocity.set(0, 0, 0);
    this.rig.root.position.copy(this.position);
  }

  clearProjectilesAndHazards(): void {
    for (const p of this.projectiles) {
      this.scene.remove(p.mesh);
      p.mesh.geometry.dispose();
      (p.mesh.material as THREE.Material).dispose();
    }
    for (const h of this.hazards) {
      this.scene.remove(h.mesh);
      h.mesh.geometry.dispose();
      (h.mesh.material as THREE.Material).dispose();
    }
    this.projectiles = [];
    this.hazards = [];
  }

  receiveDamage(
    hpDmg: number,
    shieldDmg: number,
    attackerPos: THREE.Vector3,
    isLauncher: boolean
  ): { brokenNow: boolean; phaseTriggered: boolean } {
    if (this.defeated) return { brokenNow: false, phaseTriggered: false };

    const mult = this.state === 'staggered' ? 1.5 : 1.0;
    this.hp = Math.max(0, this.hp - hpDmg * mult);

    let brokenNow = false;
    if (this.state !== 'staggered') {
      this.qiShield = Math.max(0, this.qiShield - shieldDmg);
      if (this.qiShield <= 0) {
        this.state = 'staggered';
        this.staggerTimer = 4.2;
        this.velocity.y = isLauncher ? 7.5 : 1.5;
        brokenNow = true;
        this.setTelegraphOpacity(0);
        this.vfx.spawnShockwave(new THREE.Vector3(this.position.x, 0.15, this.position.z), 7.5, 0xfbbf24, 0.5);
      }
    } else if (isLauncher) {
      this.velocity.y = 7.2;
    }

    // Subtle knockback
    const push = this.position.clone().sub(attackerPos).setY(0);
    if (push.lengthSq() > 0.001) {
      push.normalize();
      this.position.addScaledVector(push, this.state === 'staggered' ? 0.35 : 0.08);
    }

    let phaseTriggered = false;
    if (this.phase === 1 && this.hp > 0 && this.hp / this.maxHp <= 0.55) {
      this.phase = 2;
      phaseTriggered = true;
      this.vfx.spawnShockwave(new THREE.Vector3(this.position.x, 0.2, this.position.z), 12, this.spec.accentColor, 0.7);
      this.vfx.spawnSparks(this.position.clone().add(new THREE.Vector3(0, 1.5, 0)), this.spec.accentColor, 26, 14);
    }

    if (this.hp <= 0) {
      this.defeated = true;
      this.setTelegraphOpacity(0);
      this.clearProjectilesAndHazards();
      this.vfx.spawnShockwave(new THREE.Vector3(this.position.x, 0.2, this.position.z), 15, 0x34d399, 0.8);
    }

    return { brokenNow, phaseTriggered };
  }

  private setTelegraphOpacity(opacity: number, color = 0xfbbf24): void {
    const mat = this.rig.telegraphHalo.material as THREE.MeshBasicMaterial;
    mat.opacity = opacity;
    mat.color.setHex(color);
  }

  update(
    dt: number,
    playerPos: THREE.Vector3,
    arenaRadius: number,
    onHitPlayer: BossHitPlayerCallback,
    onBurnTick: (dmg: number) => void
  ): void {
    if (this.defeated) return;

    const timeScale = this.slowTimer > 0 ? 0.58 : 1.0;
    if (this.slowTimer > 0) this.slowTimer = Math.max(0, this.slowTimer - dt);

    // Burn DoT from Crimson Lotus Flame
    if (this.burnTimer > 0) {
      this.burnTimer -= dt;
      if (Math.random() < dt * 2.5) {
        const tick = 16 + this.burnStacks * 5;
        this.hp = Math.max(1, this.hp - tick);
        onBurnTick(tick);
      }
    }

    const effDt = dt * timeScale;

    // Gravity / air-juggle physics when staggered
    const baseHoverY = this.id === 'formation' && this.state !== 'staggered' ? 1.1 + Math.sin(performance.now() * 0.003) * 0.25 : 0;
    if (this.position.y > baseHoverY || this.velocity.y !== 0) {
      this.velocity.y -= 20 * dt;
      this.position.y += this.velocity.y * dt;
      if (this.position.y <= baseHoverY) {
        this.position.y = baseHoverY;
        this.velocity.y = 0;
      }
    }

    // Rotate weapon orbit & core visually
    this.rig.weaponOrbitGroup.rotation.z += effDt * (this.phase === 2 ? 3.2 : 1.4);
    this.rig.coreMesh.rotation.y += effDt * 2.5;

    this.updateProjectilesAndHazards(effDt, playerPos, onHitPlayer);

    if (this.state === 'staggered') {
      this.staggerTimer -= dt;
      this.rig.bodyPivot.rotation.x = 0.22;
      if (this.staggerTimer <= 0) {
        this.rig.bodyPivot.rotation.x = 0;
        this.qiShield = this.maxQiShield;
        this.state = 'idle';
        this.stateTimer = 0.5;
      }
      this.clampArena(arenaRadius);
      this.rig.root.position.copy(this.position);
      return;
    }

    const toPlayer = playerPos.clone().sub(this.position).setY(0);
    const dist = toPlayer.length();
    const dir = dist > 0.01 ? toPlayer.clone().normalize() : new THREE.Vector3(0, 0, 1);

    if (this.state !== 'attack') {
      this.yaw = Math.atan2(dir.x, dir.z);
      this.rig.root.rotation.y = this.yaw;
    }

    this.stateTimer -= effDt;

    if (this.state === 'idle' || this.state === 'reposition') {
      this.rig.bodyPivot.rotation.x = 0;
      // Distinct movement behavior per archetype!
      if (this.id === 'duelist') {
        if (dist > 4.2) {
          this.position.addScaledVector(dir, this.spec.moveSpeed * effDt);
        } else {
          // Strafe circles swiftly like a sword duelist
          const strafe = new THREE.Vector3(-dir.z, 0, dir.x);
          this.position.addScaledVector(strafe, this.spec.moveSpeed * 0.72 * effDt);
        }
      } else if (this.id === 'colossus') {
        if (dist > 3.6) {
          this.position.addScaledVector(dir, this.spec.moveSpeed * effDt);
        }
      } else if (this.id === 'formation') {
        // Keeps tactical distance
        if (dist < 7.0) {
          this.position.addScaledVector(dir, -this.spec.moveSpeed * 0.8 * effDt);
        } else if (dist > 14.5) {
          this.position.addScaledVector(dir, this.spec.moveSpeed * 0.7 * effDt);
        }
      }

      if (this.stateTimer <= 0) {
        this.chooseNextPattern(dist, dir, playerPos);
      }
    } else if (this.state === 'telegraph') {
      // Pulse telegraph halo (Blue = Brutal Parryable, Red = Killer Dodge-only)
      const pulse = 0.45 + Math.abs(Math.sin(performance.now() * 0.02)) * 0.45;
      this.setTelegraphOpacity(pulse, this.attackParryable ? 0x38bdf8 : 0xef4444);

      if (this.stateTimer <= 0) {
        this.setTelegraphOpacity(0);
        this.state = 'attack';
        this.attackHitDelivered = false;
        this.executeAttackStart(dir, playerPos);
      }
    } else if (this.state === 'attack') {
      this.executeAttackTick(effDt, dist, dir, playerPos, onHitPlayer);
      if (this.stateTimer <= 0) {
        this.state = 'recover';
        this.stateTimer = this.phase === 2 ? 0.55 : 0.85;
      }
    } else if (this.state === 'recover') {
      if (this.stateTimer <= 0) {
        this.state = 'idle';
        this.stateTimer = this.phase === 2 ? 0.35 : 0.65;
      }
    }

    this.clampArena(arenaRadius);
    this.rig.root.position.copy(this.position);
  }

  private chooseNextPattern(dist: number, dir: THREE.Vector3, playerPos: THREE.Vector3): void {
    this.patternCycle = (this.patternCycle + 1) % 3;
    this.chargeDir.copy(dir);

    if (this.id === 'duelist') {
      if (this.phase === 2 && this.patternCycle === 2) {
        this.activePattern = 'duelist_phantom_dash';
        this.attackParryable = true;
        this.stateTimer = 0.5;
      } else if (dist < 6.0) {
        this.activePattern = 'duelist_flash_slash';
        this.attackParryable = true;
        this.stateTimer = 0.48;
      } else {
        this.activePattern = 'duelist_blade_fan';
        this.attackParryable = false;
        this.stateTimer = 0.52;
      }
    } else if (this.id === 'colossus') {
      if (this.phase === 2 && this.patternCycle === 2) {
        this.activePattern = 'colossus_lava_eruption';
        this.attackParryable = false;
        this.stateTimer = 0.65;
      } else if (dist > 7.0) {
        this.activePattern = 'colossus_molten_charge';
        this.attackParryable = true;
        this.stateTimer = 0.72;
      } else {
        this.activePattern = 'colossus_earth_slam';
        this.attackParryable = false;
        this.stateTimer = 0.7;
      }
    } else {
      if (this.phase === 2 && this.patternCycle === 2) {
        this.activePattern = 'formation_gravity_seal';
        this.attackParryable = false;
        this.stateTimer = 0.7;
      } else if (dist < 6.5) {
        this.activePattern = 'formation_bagua_blink';
        this.attackParryable = false;
        this.stateTimer = 0.45;
      } else {
        this.activePattern = 'formation_talisman_barrage';
        this.attackParryable = false;
        this.stateTimer = 0.6;
      }
    }

    void playerPos;
    this.state = 'telegraph';
  }

  private executeAttackStart(dir: THREE.Vector3, playerPos: THREE.Vector3): void {
    this.chargeDir.copy(dir);

    if (this.activePattern === 'duelist_flash_slash' || this.activePattern === 'duelist_phantom_dash') {
      this.stateTimer = 0.42;
      this.vfx.spawnAfterimage(this.position, 0xef4444);
      this.vfx.spawnSlashArc(this.position.clone().add(new THREE.Vector3(0, 1.3, 0)), this.yaw, 0.2, 3.6, 0xef4444);
    } else if (this.activePattern === 'duelist_blade_fan') {
      this.stateTimer = 0.35;
      const count = this.phase === 2 ? 5 : 3;
      for (let i = 0; i < count; i++) {
        const offsetAngle = (i - (count - 1) / 2) * 0.25;
        const pDir = dir.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), offsetAngle);
        this.spawnProjectile(this.position.clone().add(new THREE.Vector3(0, 1.4, 0)), pDir.multiplyScalar(19), 110, 0xf43f5e);
      }
    } else if (this.activePattern === 'colossus_molten_charge') {
      this.stateTimer = 0.72;
      this.vfx.spawnSparks(this.position.clone().add(new THREE.Vector3(0, 1.2, 0)), 0xf97316, 16, 10);
    } else if (this.activePattern === 'colossus_earth_slam') {
      this.stateTimer = 0.45;
    } else if (this.activePattern === 'colossus_lava_eruption') {
      this.stateTimer = 0.55;
      const zones = 3;
      for (let i = 0; i < zones; i++) {
        const pos = playerPos.clone().add(new THREE.Vector3((Math.random() - 0.5) * 7, 0, (Math.random() - 0.5) * 7));
        pos.y = 0.08;
        this.spawnHazardZone(pos, 3.1, 1.05, 165, 0xf97316);
      }
    } else if (this.activePattern === 'formation_bagua_blink') {
      this.stateTimer = 0.35;
      this.vfx.spawnShockwave(new THREE.Vector3(this.position.x, 0.15, this.position.z), 5.5, 0x10b981, 0.4);
      const randomAngle = Math.random() * Math.PI * 2;
      this.position.set(Math.cos(randomAngle) * 14, 1.1, Math.sin(randomAngle) * 14);
      this.vfx.spawnShockwave(new THREE.Vector3(this.position.x, 0.15, this.position.z), 5.5, 0x34d399, 0.4);
      // Leave burst where boss was
      this.spawnHazardZone(new THREE.Vector3(playerPos.x, 0.08, playerPos.z), 2.8, 0.85, 140, 0x10b981);
    } else if (this.activePattern === 'formation_talisman_barrage') {
      this.stateTimer = 0.45;
      const count = this.phase === 2 ? 7 : 5;
      for (let i = 0; i < count; i++) {
        const angle = (i - (count - 1) / 2) * 0.22;
        const pDir = dir.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), angle);
        this.spawnProjectile(this.position.clone().add(new THREE.Vector3(0, 1.6, 0)), pDir.multiplyScalar(15), 95, 0x34d399);
      }
    } else if (this.activePattern === 'formation_gravity_seal') {
      this.stateTimer = 0.55;
      this.spawnHazardZone(new THREE.Vector3(playerPos.x, 0.08, playerPos.z), 4.2, 1.0, 185, 0x34d399);
      const radial = 8;
      for (let i = 0; i < radial; i++) {
        const a = (i / radial) * Math.PI * 2;
        this.spawnProjectile(
          this.position.clone().add(new THREE.Vector3(0, 1.5, 0)),
          new THREE.Vector3(Math.cos(a), 0, Math.sin(a)).multiplyScalar(12),
          85,
          0x2dd4bf
        );
      }
    }
  }

  private executeAttackTick(
    dt: number,
    dist: number,
    dir: THREE.Vector3,
    playerPos: THREE.Vector3,
    onHitPlayer: BossHitPlayerCallback
  ): void {
    void playerPos;

    if (this.activePattern === 'duelist_flash_slash' || this.activePattern === 'duelist_phantom_dash') {
      const speed = this.activePattern === 'duelist_phantom_dash' ? 28 : 21;
      this.position.addScaledVector(this.chargeDir, speed * dt);
      if (!this.attackHitDelivered && dist < 3.4) {
        this.attackHitDelivered = true;
        onHitPlayer(this.activePattern === 'duelist_phantom_dash' ? 175 : 135, true, dir);
      }
    } else if (this.activePattern === 'colossus_molten_charge') {
      this.position.addScaledVector(this.chargeDir, 22 * dt);
      if (!this.attackHitDelivered && dist < 3.8) {
        this.attackHitDelivered = true;
        onHitPlayer(190, true, dir);
      }
    } else if (this.activePattern === 'colossus_earth_slam') {
      if (!this.attackHitDelivered && this.stateTimer < 0.25) {
        this.attackHitDelivered = true;
        this.vfx.spawnShockwave(new THREE.Vector3(this.position.x, 0.14, this.position.z), 11, 0xf97316, 0.55);
        this.vfx.spawnSparks(this.position.clone().add(new THREE.Vector3(0, 0.5, 0)), 0xf97316, 22, 13);
        if (dist < 7.8) {
          onHitPlayer(175, false, dir, true); // Ground wave: jumpable with Qinggong!
        }
      }
    }
  }

  private spawnProjectile(origin: THREE.Vector3, vel: THREE.Vector3, damage: number, color: number): void {
    const mesh = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.32, 0),
      new THREE.MeshBasicMaterial({ color })
    );
    mesh.position.copy(origin);
    mesh.scale.set(0.6, 0.6, 2.2);
    mesh.lookAt(origin.clone().add(vel));
    this.scene.add(mesh);

    this.projectiles.push({ mesh, vel, damage, age: 0, maxAge: 3.2, color });
  }

  private spawnHazardZone(pos: THREE.Vector3, radius: number, detonateAt: number, damage: number, color: number): void {
    const mesh = new THREE.Mesh(
      new THREE.RingGeometry(0.3, radius, 28),
      new THREE.MeshBasicMaterial({
        color,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.42,
        blending: THREE.AdditiveBlending,
      })
    );
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.copy(pos);
    this.scene.add(mesh);

    this.hazards.push({ mesh, position: pos, radius, age: 0, detonateAt, damage, detonated: false });
  }

  private updateProjectilesAndHazards(dt: number, playerPos: THREE.Vector3, onHitPlayer: BossHitPlayerCallback): void {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.age += dt;
      p.mesh.position.addScaledVector(p.vel, dt);

      const d = p.mesh.position.distanceTo(playerPos.clone().add(new THREE.Vector3(0, 1.1, 0)));
      if (d < 1.2) {
        onHitPlayer(p.damage, true, p.vel.clone().normalize());
        this.vfx.spawnSparks(p.mesh.position, p.color, 10, 8);
        this.scene.remove(p.mesh);
        p.mesh.geometry.dispose();
        (p.mesh.material as THREE.Material).dispose();
        this.projectiles.splice(i, 1);
        continue;
      }

      if (p.age >= p.maxAge) {
        this.scene.remove(p.mesh);
        p.mesh.geometry.dispose();
        (p.mesh.material as THREE.Material).dispose();
        this.projectiles.splice(i, 1);
      }
    }

    for (let i = this.hazards.length - 1; i >= 0; i--) {
      const h = this.hazards[i];
      h.age += dt;
      const mat = h.mesh.material as THREE.MeshBasicMaterial;
      mat.opacity = 0.28 + 0.55 * (h.age / h.detonateAt);

      if (!h.detonated && h.age >= h.detonateAt) {
        h.detonated = true;
        this.vfx.spawnShockwave(h.position, h.radius * 1.4, mat.color.getHex(), 0.45);
        this.vfx.spawnSparks(h.position.clone().add(new THREE.Vector3(0, 0.5, 0)), mat.color.getHex(), 18, 12);
        const horizDist = Math.hypot(playerPos.x - h.position.x, playerPos.z - h.position.z);
        if (horizDist <= h.radius && playerPos.y < 1.6) {
          onHitPlayer(h.damage, false, new THREE.Vector3(0, 1, 0), true);
        }
        this.scene.remove(h.mesh);
        h.mesh.geometry.dispose();
        mat.dispose();
        this.hazards.splice(i, 1);
      }
    }
  }

  private clampArena(arenaRadius: number): void {
    const r = Math.hypot(this.position.x, this.position.z);
    if (r > arenaRadius) {
      const s = arenaRadius / r;
      this.position.x *= s;
      this.position.z *= s;
    }
  }
}
