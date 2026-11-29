import * as THREE from 'three';
import { BaseplateTheme } from '../types/studio';

export interface BaseplateHandles {
  group: THREE.Group;
  baseplateMesh: THREE.Mesh;
  spawnPadMesh: THREE.Mesh;
  bouncePadMesh: THREE.Mesh;
  bouncePadLight: THREE.PointLight;
  pulseBounce: () => void;
  updateTheme: (theme: BaseplateTheme) => void;
  getTerrainHeight: (x: number, z: number) => { height: number; isBouncePad: boolean };
  dispose: () => void;
}

const THEME_PALETTES: Record<
  BaseplateTheme,
  { base: string; studTop: string; studMid: string; studBot: string; shadow: string }
> = {
  classicGrey: {
    base: '#383e46',
    studTop: '#58626f',
    studMid: '#444d57',
    studBot: '#2b3138',
    shadow: 'rgba(15, 20, 26, 0.45)',
  },
  classicGreen: {
    base: '#2d5c2d',
    studTop: '#4c8a4c',
    studMid: '#366d36',
    studBot: '#1f451f',
    shadow: 'rgba(10, 25, 10, 0.45)',
  },
  darkSlate: {
    base: '#1e293b',
    studTop: '#3b4b63',
    studMid: '#283548',
    studBot: '#141d2b',
    shadow: 'rgba(5, 10, 18, 0.55)',
  },
};

export function createBaseplateStudsTexture(
  theme: BaseplateTheme,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const palette = THEME_PALETTES[theme];
  ctx.fillStyle = palette.base;
  ctx.fillRect(0, 0, size, size);

  // 4x4 studs per tile (each stud tile is 128x128)
  const studsPerTile = 4;
  const step = size / studsPerTile;
  const studRadius = step * 0.27;

  for (let r = 0; r < studsPerTile; r++) {
    for (let c = 0; c < studsPerTile; c++) {
      const cx = c * step + step * 0.5;
      const cy = r * step + step * 0.5;

      // Outer cast shadow
      ctx.fillStyle = palette.shadow;
      ctx.beginPath();
      ctx.arc(cx + 2.5, cy + 3.5, studRadius + 1, 0, Math.PI * 2);
      ctx.fill();

      // Cylindrical stud face with 3D gradient
      const grad = ctx.createLinearGradient(
        cx - studRadius,
        cy - studRadius,
        cx + studRadius,
        cy + studRadius
      );
      grad.addColorStop(0, palette.studTop);
      grad.addColorStop(0.5, palette.studMid);
      grad.addColorStop(1, palette.studBot);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(cx, cy, studRadius, 0, Math.PI * 2);
      ctx.fill();

      // Top-left rim highlight
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(cx - 0.8, cy - 0.8, studRadius - 1.2, Math.PI * 0.8, Math.PI * 1.8);
      ctx.stroke();

      // Concentric inner stud bevel
      ctx.strokeStyle = 'rgba(0, 0, 0, 0.22)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(cx, cy, studRadius * 0.55, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  // Crisp tile grid seams
  ctx.strokeStyle = 'rgba(15, 20, 26, 0.35)';
  ctx.lineWidth = 2;
  ctx.strokeRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(40, 40); // 160 units wide / 4 units per tile = 40 repeats
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createSpawnDecalTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  // Smooth dark backing with metallic sheen
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(0, 0, size, size);

  // Outer border with gold bevel
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 16;
  ctx.strokeRect(8, 8, size - 16, size - 16);

  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 4;
  ctx.strokeRect(20, 20, size - 40, size - 40);

  const cx = 256;
  const cy = 256;

  // 12-point white sunburst rays
  ctx.fillStyle = '#f8fafc';
  const rays = 12;
  for (let i = 0; i < rays; i++) {
    const a = (i / rays) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, 188, a - 0.12, a + 0.12);
    ctx.closePath();
    ctx.fill();
  }

  // Ring bezel
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.arc(cx, cy, 102, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#38bdf8';
  ctx.beginPath();
  ctx.arc(cx, cy, 94, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.arc(cx, cy, 78, 0, Math.PI * 2);
  ctx.fill();

  // Center glowing diamond star
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(cx, cy - 54);
  ctx.lineTo(cx + 46, cy);
  ctx.lineTo(cx, cy + 54);
  ctx.lineTo(cx - 46, cy);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#38bdf8';
  ctx.beginPath();
  ctx.arc(cx, cy, 14, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createBouncePadTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#064e3b';
  ctx.fillRect(0, 0, size, size);

  // High-visibility green warning stripes border
  ctx.strokeStyle = '#10b981';
  ctx.lineWidth = 14;
  ctx.strokeRect(7, 7, size - 14, size - 14);

  // Concentric neon rings
  const cx = 256;
  const cy = 256;
  ctx.strokeStyle = 'rgba(52, 211, 153, 0.4)';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.arc(cx, cy, 190, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(16, 185, 129, 0.85)';
  ctx.lineWidth = 12;
  ctx.beginPath();
  ctx.arc(cx, cy, 140, 0, Math.PI * 2);
  ctx.stroke();

  // Bold upward bounce chevrons (>>> pointing up)
  ctx.fillStyle = '#34d399';
  const drawChevron = (y: number, w: number, h: number) => {
    ctx.beginPath();
    ctx.moveTo(cx, y - h);
    ctx.lineTo(cx + w, y);
    ctx.lineTo(cx + w * 0.7, y + h * 0.45);
    ctx.lineTo(cx, y - h * 0.35);
    ctx.lineTo(cx - w * 0.7, y + h * 0.45);
    ctx.lineTo(cx - w, y);
    ctx.closePath();
    ctx.fill();
  };

  drawChevron(190, 75, 42);
  drawChevron(256, 95, 52);
  drawChevron(330, 75, 42);

  // Text "JUMP"
  ctx.font = '900 36px "Outfit", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.fillText('SUPER JUMP', cx, 435);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function buildBaseplate(
  theme: BaseplateTheme,
  maxAnisotropy: number
): BaseplateHandles {
  const group = new THREE.Group();

  // 1. Massive Studded Baseplate (160 x 2 x 160)
  const baseplateTex = createBaseplateStudsTexture(theme, maxAnisotropy);
  const baseplateGeo = new THREE.BoxGeometry(160, 2.0, 160);
  const baseplateMat = new THREE.MeshStandardMaterial({
    map: baseplateTex,
    roughness: 0.74,
    metalness: 0.08,
  });
  const baseplateSideMat = new THREE.MeshStandardMaterial({
    color: 0x1f242b,
    roughness: 0.9,
    metalness: 0.04,
  });
  // Top face (+Y, index 2) gets the studded texture, sides get dark stone
  const baseplateMaterials = [
    baseplateSideMat,
    baseplateSideMat,
    baseplateMat,
    baseplateSideMat,
    baseplateSideMat,
    baseplateSideMat,
  ];

  const baseplateMesh = new THREE.Mesh(baseplateGeo, baseplateMaterials);
  baseplateMesh.position.set(0, -1.0, 0); // Top surface sits exactly at y = 0.0
  baseplateMesh.receiveShadow = true;
  group.add(baseplateMesh);

  // 2. Spawn Location Pad at (0, 0, 0)
  const spawnDecalTex = createSpawnDecalTexture(maxAnisotropy);
  const spawnGeo = new THREE.BoxGeometry(7.0, 0.08, 7.0);
  const spawnTopMat = new THREE.MeshStandardMaterial({
    map: spawnDecalTex,
    roughness: 0.55,
    metalness: 0.12,
  });
  const spawnBaseMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.7,
    metalness: 0.2,
  });
  const spawnMaterials = [
    spawnBaseMat,
    spawnBaseMat,
    spawnTopMat,
    spawnBaseMat,
    spawnBaseMat,
    spawnBaseMat,
  ];
  const spawnPadMesh = new THREE.Mesh(spawnGeo, spawnMaterials);
  spawnPadMesh.position.set(0, 0.04, 0); // Sits flush on top of baseplate
  spawnPadMesh.receiveShadow = true;
  group.add(spawnPadMesh);

  // 3. Neon Bounce Pad at (-13, 0, 13)
  const bounceTex = createBouncePadTexture(maxAnisotropy);
  const bounceGeo = new THREE.BoxGeometry(6.5, 0.28, 6.5);
  const bounceTopMat = new THREE.MeshStandardMaterial({
    map: bounceTex,
    roughness: 0.42,
    metalness: 0.05,
    emissive: new THREE.Color(0x064e3b),
    emissiveIntensity: 0.35,
  });
  const bounceBaseMat = new THREE.MeshStandardMaterial({
    color: 0x047857,
    roughness: 0.6,
    metalness: 0.2,
  });
  const bounceMaterials = [
    bounceBaseMat,
    bounceBaseMat,
    bounceTopMat,
    bounceBaseMat,
    bounceBaseMat,
    bounceBaseMat,
  ];
  const bouncePadMesh = new THREE.Mesh(bounceGeo, bounceMaterials);
  bouncePadMesh.position.set(-13, 0.14, 13);
  bouncePadMesh.receiveShadow = true;
  group.add(bouncePadMesh);

  // Glowing point light on bounce pad
  const bouncePadLight = new THREE.PointLight(0x10b981, 1.8, 12, 1.5);
  bouncePadLight.position.set(-13, 1.2, 13);
  group.add(bouncePadLight);

  // 4. Colorful Stepping Stairs at (14, 0, -13)
  // Step 1 (Cyan)
  const stepColors = [0x0284c7, 0x10b981, 0xf59e0b, 0xe11d48];
  const stepCoords = [
    { x: 14, z: -17, w: 4.5, h: 0.65, d: 4.5 },
    { x: 18.5, z: -17, w: 4.5, h: 1.3, d: 4.5 },
    { x: 23, z: -17, w: 4.5, h: 1.95, d: 4.5 },
    { x: 27.5, z: -17, w: 4.5, h: 2.6, d: 4.5 },
    // Top observation terrace
    { x: 27.5, z: -10, w: 4.5, h: 2.6, d: 9.5 },
  ];

  stepCoords.forEach((step, idx) => {
    const col = stepColors[idx % stepColors.length];
    const geo = new THREE.BoxGeometry(step.w, step.h, step.d);
    const mat = new THREE.MeshStandardMaterial({
      color: col,
      roughness: 0.62,
      metalness: 0.1,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(step.x, step.h * 0.5, step.z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
  });

  // 5. Sloped Ramp wedge at (-16, 0, -14)
  const rampGeo = new THREE.BoxGeometry(10.0, 1.6, 6.0);
  rampGeo.rotateZ(0.16); // Incline
  const rampMat = new THREE.MeshStandardMaterial({
    color: 0x475569,
    roughness: 0.7,
    metalness: 0.05,
  });
  const rampMesh = new THREE.Mesh(rampGeo, rampMat);
  rampMesh.position.set(-18, 0.72, -14);
  rampMesh.castShadow = true;
  rampMesh.receiveShadow = true;
  group.add(rampMesh);

  // 6. Low hurdles / jump bars at z = 24
  for (let i = -2; i <= 2; i++) {
    const hurdleGeo = new THREE.BoxGeometry(2.4, 0.7, 0.5);
    const hurdleMat = new THREE.MeshStandardMaterial({
      color: i % 2 === 0 ? 0xef4444 : 0xfacc15,
      roughness: 0.5,
      metalness: 0.15,
    });
    const hurdleMesh = new THREE.Mesh(hurdleGeo, hurdleMat);
    hurdleMesh.position.set(i * 4.5, 0.35, 24);
    hurdleMesh.castShadow = true;
    hurdleMesh.receiveShadow = true;
    group.add(hurdleMesh);
  }

  // 7. Perimeter safety corner pillars
  const cornerCoords = [
    { x: 74, z: 74 },
    { x: -74, z: 74 },
    { x: 74, z: -74 },
    { x: -74, z: -74 },
  ];
  cornerCoords.forEach((pt) => {
    const pillarGeo = new THREE.CylinderGeometry(1.2, 1.4, 4.5, 16);
    const pillarMat = new THREE.MeshStandardMaterial({
      color: 0x334155,
      roughness: 0.6,
      metalness: 0.2,
    });
    const pillar = new THREE.Mesh(pillarGeo, pillarMat);
    pillar.position.set(pt.x, 2.25, pt.z);
    pillar.castShadow = true;
    pillar.receiveShadow = true;
    group.add(pillar);

    // Glowing top beacon
    const beacon = new THREE.Mesh(
      new THREE.SphereGeometry(0.65, 14, 10),
      new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: new THREE.Color(0x0284c7),
        emissiveIntensity: 0.8,
        roughness: 0.2,
      })
    );
    beacon.position.set(pt.x, 4.6, pt.z);
    group.add(beacon);
  });

  // Terrain height query for physical ground and obstacle collision
  const getTerrainHeight = (
    x: number,
    z: number
  ): { height: number; isBouncePad: boolean } => {
    // Check if player stepped on the Bounce Pad: (-13 +/- 3.25, 13 +/- 3.25)
    if (x >= -16.25 && x <= -9.75 && z >= 9.75 && z <= 16.25) {
      return { height: 0.28, isBouncePad: true };
    }

    // Check Stairs
    for (const step of stepCoords) {
      const halfW = step.w * 0.5;
      const halfD = step.d * 0.5;
      if (
        x >= step.x - halfW &&
        x <= step.x + halfW &&
        z >= step.z - halfD &&
        z <= step.z + halfD
      ) {
        return { height: step.h, isBouncePad: false };
      }
    }

    // Check Ramp (approximate slope from x=-13 down to x=-23)
    if (x >= -23 && x <= -13 && z >= -17 && z <= -11) {
      const u = THREE.MathUtils.clamp((-x - 13) / 10, 0, 1);
      return { height: u * 1.55, isBouncePad: false };
    }

    // Check Low Hurdles
    if (z >= 23.5 && z <= 24.5 && Math.abs(x) <= 12) {
      return { height: 0.7, isBouncePad: false };
    }

    // Check Spawn pad
    if (Math.abs(x) <= 3.5 && Math.abs(z) <= 3.5) {
      return { height: 0.04, isBouncePad: false };
    }

    // Baseplate ground bounds
    if (Math.abs(x) <= 79.5 && Math.abs(z) <= 79.5) {
      return { height: 0.0, isBouncePad: false };
    }

    // Off the edge: into the void!
    return { height: -100.0, isBouncePad: false };
  };

  const pulseBounce = () => {
    bouncePadLight.intensity = 4.8;
  };

  const updateTheme = (newTheme: BaseplateTheme) => {
    baseplateMat.map?.dispose();
    const nextTex = createBaseplateStudsTexture(newTheme, maxAnisotropy);
    baseplateMat.map = nextTex;
    baseplateMat.needsUpdate = true;
  };

  const dispose = () => {
    baseplateTex.dispose();
    spawnDecalTex.dispose();
    bounceTex.dispose();
    group.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        mesh.geometry.dispose();
        if (Array.isArray(mesh.material)) {
          mesh.material.forEach((m) => m.dispose());
        } else {
          mesh.material.dispose();
        }
      }
    });
  };

  return {
    group,
    baseplateMesh,
    spawnPadMesh,
    bouncePadMesh,
    bouncePadLight,
    pulseBounce,
    updateTheme,
    getTerrainHeight,
    dispose,
  };
}
