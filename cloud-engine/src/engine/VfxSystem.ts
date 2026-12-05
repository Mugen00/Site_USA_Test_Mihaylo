import * as THREE from 'three';

interface ActiveEffect {
  mesh: THREE.Object3D;
  age: number;
  maxAge: number;
  onUpdate: (progress: number, dt: number) => void;
}

interface Particle {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  age: number;
  maxAge: number;
  gravity: number;
}

export class VfxSystem {
  private readonly scene: THREE.Scene;
  private effects: ActiveEffect[] = [];
  private particles: Particle[] = [];

  private readonly sparkGeo = new THREE.OctahedronGeometry(0.14, 0);

  constructor(scene: THREE.Scene) {
    this.scene = scene;
  }

  spawnSlashArc(
    origin: THREE.Vector3,
    yaw: number,
    tilt: number,
    radius: number,
    color: number,
    arcLength = Math.PI * 0.9
  ): void {
    const geo = new THREE.RingGeometry(radius * 0.62, radius, 24, 1, -arcLength * 0.5, arcLength);
    const mat = new THREE.MeshBasicMaterial({
      color,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.copy(origin);
    mesh.rotation.order = 'YXZ';
    mesh.rotation.y = yaw + Math.PI * 0.5;
    mesh.rotation.x = Math.PI * 0.5 + tilt;
    mesh.rotation.z = -0.35;
    this.scene.add(mesh);

    this.effects.push({
      mesh,
      age: 0,
      maxAge: 0.22,
      onUpdate: (p, dt) => {
        mesh.rotation.z += dt * 7.5;
        mesh.scale.setScalar(1 + p * 0.25);
        mat.opacity = 0.92 * (1 - p);
      },
    });
  }

  spawnShockwave(
    origin: THREE.Vector3,
    maxScale: number,
    color: number,
    duration = 0.42
  ): void {
    const geo = new THREE.RingGeometry(0.45, 0.8, 36);
    const mat = new THREE.MeshBasicMaterial({
      color,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.copy(origin);
    mesh.rotation.x = -Math.PI / 2;
    this.scene.add(mesh);

    this.effects.push({
      mesh,
      age: 0,
      maxAge: duration,
      onUpdate: (p) => {
        const s = 1 + p * maxScale;
        mesh.scale.set(s, s, s);
        mat.opacity = 0.85 * (1 - p);
      },
    });
  }

  spawnSparks(origin: THREE.Vector3, color: number, count = 14, speed = 10): void {
    for (let i = 0; i < count; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 1,
        blending: THREE.AdditiveBlending,
      });
      const mesh = new THREE.Mesh(this.sparkGeo, mat);
      mesh.position.copy(origin);
      this.scene.add(mesh);

      const theta = Math.random() * Math.PI * 2;
      const phi = (Math.random() - 0.2) * Math.PI;
      const spd = speed * (0.45 + Math.random() * 0.85);
      const vel = new THREE.Vector3(
        Math.cos(theta) * Math.cos(phi) * spd,
        Math.abs(Math.sin(phi)) * spd + 2.5,
        Math.sin(theta) * Math.cos(phi) * spd
      );
      this.particles.push({
        mesh,
        vel,
        age: 0,
        maxAge: 0.35 + Math.random() * 0.25,
        gravity: 18,
      });
    }
  }

  spawnAfterimage(origin: THREE.Vector3, color: number): void {
    const mat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.45,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.42, 1.1, 4, 8), mat);
    mesh.position.copy(origin).add(new THREE.Vector3(0, 1.0, 0));
    this.scene.add(mesh);

    this.effects.push({
      mesh,
      age: 0,
      maxAge: 0.32,
      onUpdate: (p) => {
        mat.opacity = 0.45 * (1 - p);
        mesh.scale.setScalar(1 + p * 0.15);
      },
    });
  }

  spawnTribulationLightning(target: THREE.Vector3, color = 0xfef08a): void {
    const geo = new THREE.CylinderGeometry(0.35, 1.1, 28, 12, 1, true);
    const mat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const pillar = new THREE.Mesh(geo, mat);
    pillar.position.set(target.x, 14, target.z);
    this.scene.add(pillar);

    this.effects.push({
      mesh: pillar,
      age: 0,
      maxAge: 0.65,
      onUpdate: (p) => {
        pillar.rotation.y += 0.2;
        const w = 1 - p * 0.6;
        pillar.scale.set(w, 1, w);
        mat.opacity = 0.95 * (1 - p);
      },
    });

    this.spawnShockwave(new THREE.Vector3(target.x, 0.12, target.z), 12, color, 0.65);
    this.spawnSparks(new THREE.Vector3(target.x, 1.4, target.z), color, 28, 15);
  }

  update(dt: number): void {
    for (let i = this.effects.length - 1; i >= 0; i--) {
      const fx = this.effects[i];
      fx.age += dt;
      const p = Math.min(1, fx.age / fx.maxAge);
      fx.onUpdate(p, dt);
      if (fx.age >= fx.maxAge) {
        this.scene.remove(fx.mesh);
        if (fx.mesh instanceof THREE.Mesh) {
          fx.mesh.geometry.dispose();
          if (Array.isArray(fx.mesh.material)) {
            fx.mesh.material.forEach((m) => m.dispose());
          } else {
            fx.mesh.material.dispose();
          }
        }
        this.effects.splice(i, 1);
      }
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.age += dt;
      pt.vel.y -= pt.gravity * dt;
      pt.mesh.position.addScaledVector(pt.vel, dt);
      if (pt.mesh.position.y < 0.08) {
        pt.mesh.position.y = 0.08;
        pt.vel.y *= -0.35;
      }
      const p = pt.age / pt.maxAge;
      const mat = pt.mesh.material as THREE.MeshBasicMaterial;
      mat.opacity = Math.max(0, 1 - p);
      pt.mesh.scale.setScalar(Math.max(0.05, 1 - p));
      if (pt.age >= pt.maxAge) {
        this.scene.remove(pt.mesh);
        mat.dispose();
        this.particles.splice(i, 1);
      }
    }
  }
}
