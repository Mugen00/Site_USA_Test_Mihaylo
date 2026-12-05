import * as THREE from 'three';

export interface ArenaObjects {
  baguaRing: THREE.Mesh;
  emberPoints: THREE.Points;
  lanternLights: THREE.PointLight[];
  arenaRadius: number;
}

export function buildDonghuaArena(scene: THREE.Scene): ArenaObjects {
  const arenaRadius = 26;

  scene.background = new THREE.Color(0x060b14);
  scene.fog = new THREE.FogExp2(0x08101e, 0.0155);

  // Lighting: cool moonlight + warm jade/gold rim
  const hemi = new THREE.HemisphereLight(0x6bb8d9, 0x161224, 0.85);
  scene.add(hemi);

  const dirLight = new THREE.DirectionalLight(0xdbeafe, 1.9);
  dirLight.position.set(18, 34, 16);
  dirLight.castShadow = true;
  dirLight.shadow.mapSize.set(2048, 2048);
  dirLight.shadow.camera.near = 2;
  dirLight.shadow.camera.far = 90;
  const d = 32;
  dirLight.shadow.camera.left = -d;
  dirLight.shadow.camera.right = d;
  dirLight.shadow.camera.top = d;
  dirLight.shadow.camera.bottom = -d;
  dirLight.shadow.bias = -0.0005;
  scene.add(dirLight);

  const rimLight = new THREE.DirectionalLight(0x2dd4bf, 0.75);
  rimLight.position.set(-22, 14, -20);
  scene.add(rimLight);

  // Main stone octagonal platform
  const platformGeo = new THREE.CylinderGeometry(arenaRadius, arenaRadius + 2.2, 2.4, 8);
  const platformMat = new THREE.MeshStandardMaterial({
    color: 0x131b2b,
    roughness: 0.72,
    metalness: 0.18,
  });
  const platform = new THREE.Mesh(platformGeo, platformMat);
  platform.position.y = -1.2;
  platform.receiveShadow = true;
  scene.add(platform);

  // Inner carved jade slate disc
  const innerDisc = new THREE.Mesh(
    new THREE.CylinderGeometry(16.5, 16.5, 0.06, 32),
    new THREE.MeshStandardMaterial({
      color: 0x0f252b,
      roughness: 0.45,
      metalness: 0.35,
    })
  );
  innerDisc.position.y = 0.01;
  innerDisc.receiveShadow = true;
  scene.add(innerDisc);

  // Glowing Bagua / Qi Rune Circle on floor
  const baguaRingGeo = new THREE.RingGeometry(8.6, 9.0, 64);
  const baguaRingMat = new THREE.MeshBasicMaterial({
    color: 0x2dd4bf,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.48,
  });
  const baguaRing = new THREE.Mesh(baguaRingGeo, baguaRingMat);
  baguaRing.rotation.x = -Math.PI / 2;
  baguaRing.position.y = 0.05;
  scene.add(baguaRing);

  const outerRuneRing = new THREE.Mesh(
    new THREE.RingGeometry(16.2, 16.5, 64),
    new THREE.MeshBasicMaterial({
      color: 0xf59e0b,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.35,
    })
  );
  outerRuneRing.rotation.x = -Math.PI / 2;
  outerRuneRing.position.y = 0.05;
  scene.add(outerRuneRing);

  // 8 Jade Pillars + Spirit Lanterns
  const lanternLights: THREE.PointLight[] = [];
  const pillarGeo = new THREE.CylinderGeometry(0.85, 1.15, 9.5, 8);
  const pillarMat = new THREE.MeshStandardMaterial({
    color: 0x1c2536,
    roughness: 0.6,
    metalness: 0.25,
  });
  const lanternGeo = new THREE.OctahedronGeometry(0.55, 0);
  const lanternMat = new THREE.MeshBasicMaterial({ color: 0xfbbf24 });

  for (let i = 0; i < 8; i++) {
    const angle = (i / 8) * Math.PI * 2 + Math.PI / 8;
    const px = Math.cos(angle) * (arenaRadius - 1.5);
    const pz = Math.sin(angle) * (arenaRadius - 1.5);

    const pillar = new THREE.Mesh(pillarGeo, pillarMat);
    pillar.position.set(px, 4.75, pz);
    pillar.castShadow = true;
    pillar.receiveShadow = true;
    scene.add(pillar);

    const cap = new THREE.Mesh(
      new THREE.ConeGeometry(1.45, 1.2, 8),
      new THREE.MeshStandardMaterial({ color: 0x0f3b3b, roughness: 0.4, metalness: 0.4 })
    );
    cap.position.set(px, 9.9, pz);
    scene.add(cap);

    const lantern = new THREE.Mesh(lanternGeo, lanternMat);
    lantern.position.set(px * 0.9, 6.2, pz * 0.9);
    scene.add(lantern);

    if (i % 2 === 0) {
      const pLight = new THREE.PointLight(0xfbbf24, 14, 22, 1.5);
      pLight.position.copy(lantern.position);
      scene.add(pLight);
      lanternLights.push(pLight);
    }
  }

  // Monumental North Sect Archway Gate
  const gateGroup = new THREE.Group();
  const gateColGeo = new THREE.BoxGeometry(1.4, 13, 1.4);
  const gateMat = new THREE.MeshStandardMaterial({ color: 0x281c24, roughness: 0.5, metalness: 0.3 });
  const leftGate = new THREE.Mesh(gateColGeo, gateMat);
  leftGate.position.set(-5.5, 6.5, -arenaRadius + 1);
  const rightGate = new THREE.Mesh(gateColGeo, gateMat);
  rightGate.position.set(5.5, 6.5, -arenaRadius + 1);
  const beam = new THREE.Mesh(new THREE.BoxGeometry(15.5, 1.4, 2.1), gateMat);
  beam.position.set(0, 12.6, -arenaRadius + 1);
  const topRoof = new THREE.Mesh(
    new THREE.BoxGeometry(17.5, 0.9, 2.8),
    new THREE.MeshStandardMaterial({ color: 0x134e4a, roughness: 0.4, metalness: 0.4 })
  );
  topRoof.position.set(0, 14.0, -arenaRadius + 1);
  gateGroup.add(leftGate, rightGate, beam, topRoof);
  scene.add(gateGroup);

  // Distant floating mountain silhouettes
  const peakMat = new THREE.MeshStandardMaterial({
    color: 0x0c1626,
    roughness: 0.95,
    metalness: 0.05,
  });
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2;
    const dist = 54 + (i % 3) * 18;
    const h = 24 + (i % 4) * 12;
    const r = 9 + (i % 3) * 4;
    const peak = new THREE.Mesh(new THREE.ConeGeometry(r, h, 6), peakMat);
    peak.position.set(Math.cos(a) * dist, h * 0.25 - 12, Math.sin(a) * dist);
    scene.add(peak);
  }

  // Moon
  const moon = new THREE.Mesh(
    new THREE.SphereGeometry(9, 24, 24),
    new THREE.MeshBasicMaterial({ color: 0xe2e8f0 })
  );
  moon.position.set(-38, 42, -75);
  scene.add(moon);

  // Floating Qi Embers
  const emberCount = 260;
  const emberPositions = new Float32Array(emberCount * 3);
  for (let i = 0; i < emberCount; i++) {
    const angle = Math.random() * Math.PI * 2;
    const rad = Math.random() * (arenaRadius + 6);
    emberPositions[i * 3] = Math.cos(angle) * rad;
    emberPositions[i * 3 + 1] = 0.4 + Math.random() * 14;
    emberPositions[i * 3 + 2] = Math.sin(angle) * rad;
  }
  const emberGeo = new THREE.BufferGeometry();
  emberGeo.setAttribute('position', new THREE.BufferAttribute(emberPositions, 3));
  const emberMat = new THREE.PointsMaterial({
    color: 0x5eead4,
    size: 0.22,
    transparent: true,
    opacity: 0.72,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const emberPoints = new THREE.Points(emberGeo, emberMat);
  scene.add(emberPoints);

  return {
    baguaRing,
    emberPoints,
    lanternLights,
    arenaRadius: arenaRadius - 1.2,
  };
}
