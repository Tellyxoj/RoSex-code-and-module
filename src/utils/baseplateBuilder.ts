import * as THREE from 'three';
import { BaseplateTheme } from '../types/studio';

export type GroundSurface = 'grass' | 'stone' | 'wood';

export interface BaseplateHandles {
  group: THREE.Group;
  baseplateMesh: THREE.Mesh;
  spawnPadMesh: THREE.Mesh;
  bouncePadMesh: THREE.Mesh;
  bouncePadLight: THREE.PointLight;
  pulseBounce: () => void;
  updateTheme: (theme: BaseplateTheme) => void;
  getTerrainHeight: (x: number, z: number) => {
    height: number;
    isBouncePad: boolean;
    surface: GroundSurface;
  };
  resolveHorizontalCollision: (
    x: number,
    z: number,
    y: number,
    radius?: number
  ) => [number, number];
  updateAtmosphere: (dayFactor: number, isNight: boolean, time: number) => void;
  dispose: () => void;
}

const THEME_PALETTES: Record<
  BaseplateTheme,
  { base: string; studTop: string; studMid: string; studBot: string; shadow: string }
> = {
  classicGreen: {
    base: '#3a7a3e',
    studTop: '#5ca95e',
    studMid: '#448a48',
    studBot: '#295b2d',
    shadow: 'rgba(12, 32, 14, 0.36)',
  },
  classicGrey: {
    base: '#64707d',
    studTop: '#8794a3',
    studMid: '#6f7c8a',
    studBot: '#4c5661',
    shadow: 'rgba(15, 20, 26, 0.38)',
  },
  darkSlate: {
    base: '#232e3f',
    studTop: '#3e4f68',
    studMid: '#2c3a4f',
    studBot: '#182130',
    shadow: 'rgba(5, 10, 18, 0.48)',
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

  // Subtle organic turf / stone variation so the courtyard feels warm & natural
  for (let i = 0; i < 60; i++) {
    const rx = ((i * 97) % size);
    const ry = ((i * 173) % size);
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.045)' : 'rgba(0,0,0,0.045)';
    ctx.fillRect(rx, ry, 28, 28);
  }

  // 4x4 studs per tile
  const studsPerTile = 4;
  const step = size / studsPerTile;
  const studRadius = step * 0.25;

  for (let r = 0; r < studsPerTile; r++) {
    for (let c = 0; c < studsPerTile; c++) {
      const cx = c * step + step * 0.5;
      const cy = r * step + step * 0.5;

      ctx.fillStyle = palette.shadow;
      ctx.beginPath();
      ctx.arc(cx + 2, cy + 3, studRadius + 1, 0, Math.PI * 2);
      ctx.fill();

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

      ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(cx - 0.8, cy - 0.8, studRadius - 1.2, Math.PI * 0.8, Math.PI * 1.8);
      ctx.stroke();
    }
  }

  ctx.strokeStyle = 'rgba(15, 20, 26, 0.22)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(30, 30);
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

function createStonePlazaTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#9aa3ad';
  ctx.fillRect(0, 0, size, size);

  const tiles = 8;
  const step = size / tiles;
  for (let r = 0; r < tiles; r++) {
    for (let c = 0; c < tiles; c++) {
      const shade = ((r * 7 + c * 13) % 5) * 4 - 8;
      const base = 154 + shade;
      ctx.fillStyle = `rgb(${base}, ${base + 4}, ${base + 10})`;
      ctx.fillRect(c * step + 2, r * step + 2, step - 4, step - 4);
    }
  }

  ctx.strokeStyle = 'rgba(51, 65, 85, 0.35)';
  ctx.lineWidth = 2;
  for (let i = 0; i <= tiles; i++) {
    ctx.beginPath();
    ctx.moveTo(i * step, 0);
    ctx.lineTo(i * step, size);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i * step);
    ctx.lineTo(size, i * step);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(10, 10);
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

  ctx.fillStyle = '#334155';
  ctx.fillRect(0, 0, size, size);

  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 10;
  ctx.strokeRect(10, 10, size - 20, size - 20);

  const cx = 256;
  const cy = 256;

  // Compass / Courtyard Star emblem
  ctx.fillStyle = '#e2e8f0';
  const rays = 8;
  for (let i = 0; i < rays; i++) {
    const a = (i / rays) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, i % 2 === 0 ? 180 : 120, a - 0.14, a + 0.14);
    ctx.closePath();
    ctx.fill();
  }

  ctx.fillStyle = '#1e293b';
  ctx.beginPath();
  ctx.arc(cx, cy, 84, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#34d399';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.arc(cx, cy, 74, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(cx, cy - 42);
  ctx.lineTo(cx + 36, cy);
  ctx.lineTo(cx, cy + 42);
  ctx.lineTo(cx - 36, cy);
  ctx.closePath();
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

  ctx.strokeStyle = '#10b981';
  ctx.lineWidth = 14;
  ctx.strokeRect(7, 7, size - 14, size - 14);

  const cx = 256;
  const cy = 256;
  ctx.strokeStyle = 'rgba(52, 211, 153, 0.45)';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.arc(cx, cy, 185, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(16, 185, 129, 0.85)';
  ctx.lineWidth = 12;
  ctx.beginPath();
  ctx.arc(cx, cy, 136, 0, Math.PI * 2);
  ctx.stroke();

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

  ctx.font = '900 36px "Outfit", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.fillText('JUMP PAD', cx, 435);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

function createSkylineWindowTexture(
  baseHex: string,
  litColor: string,
  seed: number,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const w = 256;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, w, h);

  const cols = 6;
  const rows = 14;
  const padX = 12;
  const padY = 14;
  const winW = (w - padX * 2) / cols - 6;
  const winH = (h - padY * 2) / rows - 8;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const hash = Math.abs(Math.sin((r * 31 + c * 17 + seed * 7) * 12.9898) * 43758.54) % 1;
      ctx.fillStyle = hash > 0.38 ? litColor : '#1e293b';
      ctx.fillRect(
        padX + c * ((w - padX * 2) / cols) + 3,
        padY + r * ((h - padY * 2) / rows) + 4,
        winW,
        winH
      );
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

interface CylinderCollider {
  x: number;
  z: number;
  r: number;
  maxY: number;
}

interface BoxPlatform {
  x: number;
  z: number;
  halfW: number;
  halfD: number;
  topY: number;
  surface: GroundSurface;
}

export function buildBaseplate(
  theme: BaseplateTheme,
  maxAnisotropy: number
): BaseplateHandles {
  const group = new THREE.Group();
  const colliders: CylinderCollider[] = [];
  const platforms: BoxPlatform[] = [];
  const disposableTextures: THREE.Texture[] = [];
  const lampBulbMaterials: THREE.MeshStandardMaterial[] = [];
  const buildingMaterials: THREE.MeshStandardMaterial[] = [];

  // 1. Courtyard Grass Lawn (114 x 2 x 114, top at y = 0.0)
  const baseplateTex = createBaseplateStudsTexture(theme, maxAnisotropy);
  disposableTextures.push(baseplateTex);
  const baseplateGeo = new THREE.BoxGeometry(114, 2.0, 114);
  const baseplateMat = new THREE.MeshStandardMaterial({
    map: baseplateTex,
    roughness: 0.85,
    metalness: 0.04,
  });
  const baseplateSideMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    roughness: 0.88,
    metalness: 0.05,
  });
  const baseplateMesh = new THREE.Mesh(baseplateGeo, [
    baseplateSideMat,
    baseplateSideMat,
    baseplateMat,
    baseplateSideMat,
    baseplateSideMat,
    baseplateSideMat,
  ]);
  baseplateMesh.position.set(0, -1.0, 0);
  baseplateMesh.receiveShadow = true;
  group.add(baseplateMesh);

  // Outer Stone Promenade Ring (140 x 1.8 x 140, top at y = -0.15)
  const stoneTex = createStonePlazaTexture(maxAnisotropy);
  disposableTextures.push(stoneTex);
  const stoneMat = new THREE.MeshStandardMaterial({
    map: stoneTex,
    roughness: 0.84,
    metalness: 0.06,
  });
  const promenade = new THREE.Mesh(new THREE.BoxGeometry(142, 1.8, 142), stoneMat);
  promenade.position.set(0, -1.05, 0);
  promenade.receiveShadow = true;
  group.add(promenade);

  // 2. Central Octagonal Stone Plaza + Compass Spawn Pad at (0, 0, 0)
  const plazaMat = new THREE.MeshStandardMaterial({
    map: stoneTex,
    color: 0xe2e8f0,
    roughness: 0.78,
    metalness: 0.08,
  });
  const plazaDisc = new THREE.Mesh(new THREE.CylinderGeometry(8.5, 9.0, 0.12, 8), plazaMat);
  plazaDisc.position.set(0, 0.02, 0);
  plazaDisc.receiveShadow = true;
  group.add(plazaDisc);

  const spawnDecalTex = createSpawnDecalTexture(maxAnisotropy);
  disposableTextures.push(spawnDecalTex);
  const spawnTopMat = new THREE.MeshStandardMaterial({
    map: spawnDecalTex,
    roughness: 0.58,
    metalness: 0.12,
  });
  const spawnBaseMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.72,
    metalness: 0.15,
  });
  const spawnPadMesh = new THREE.Mesh(
    new THREE.BoxGeometry(5.6, 0.08, 5.6),
    [spawnBaseMat, spawnBaseMat, spawnTopMat, spawnBaseMat, spawnBaseMat, spawnBaseMat]
  );
  spawnPadMesh.position.set(0, 0.06, 0);
  spawnPadMesh.receiveShadow = true;
  group.add(spawnPadMesh);

  // Stone Garden Walkways (North, West, East, South-East, South-West)
  const pathConfigs: Array<{ x: number; z: number; w: number; d: number; rotY?: number }> = [
    { x: 0, z: -13.5, w: 4.2, d: 14.5 }, // North to Pergola
    { x: -11.5, z: -1.5, w: 12.0, d: 3.6, rotY: 0.12 }, // West to Fountain
    { x: 11.5, z: -2.5, w: 11.0, d: 3.6, rotY: -0.18 }, // East to Terrace Hill
    { x: 8.5, z: 8.5, w: 3.2, d: 13.5, rotY: -Math.PI / 4 }, // SE to Bounce Pad
    { x: -8.0, z: 9.5, w: 3.0, d: 13.0, rotY: Math.PI / 4.2 }, // SW to Stepping Garden
  ];
  const pathMat = new THREE.MeshStandardMaterial({
    color: 0xb6c0cc,
    roughness: 0.82,
    metalness: 0.04,
  });
  for (const p of pathConfigs) {
    const pathMesh = new THREE.Mesh(new THREE.BoxGeometry(p.w, 0.06, p.d), pathMat);
    pathMesh.position.set(p.x, 0.03, p.z);
    if (p.rotY) pathMesh.rotation.y = p.rotY;
    pathMesh.receiveShadow = true;
    group.add(pathMesh);
  }

  // 3. North Timber Pergola / Park Pavilion at (0, 0, -25)
  const woodDarkMat = new THREE.MeshStandardMaterial({
    color: 0x6b4226,
    roughness: 0.8,
    metalness: 0.04,
  });
  const woodLightMat = new THREE.MeshStandardMaterial({
    color: 0xa47148,
    roughness: 0.76,
    metalness: 0.04,
  });
  const deckGeo = new THREE.BoxGeometry(17.5, 0.34, 11.5);
  const deckMesh = new THREE.Mesh(deckGeo, woodLightMat);
  deckMesh.position.set(0, 0.17, -25);
  deckMesh.receiveShadow = true;
  deckMesh.castShadow = true;
  group.add(deckMesh);
  platforms.push({ x: 0, z: -25, halfW: 8.75, halfD: 5.75, topY: 0.34, surface: 'wood' });

  // Pergola Approach Step
  const pergolaStep = new THREE.Mesh(new THREE.BoxGeometry(6.4, 0.17, 1.8), woodDarkMat);
  pergolaStep.position.set(0, 0.085, -18.6);
  pergolaStep.receiveShadow = true;
  group.add(pergolaStep);
  platforms.push({ x: 0, z: -18.6, halfW: 3.2, halfD: 0.9, topY: 0.17, surface: 'wood' });

  // 6 Timber Pillars
  const pillarX = [-7.6, 0, 7.6];
  const pillarZ = [-29.8, -20.2];
  for (const px of pillarX) {
    for (const pz of pillarZ) {
      if (px === 0 && pz === -20.2) continue; // Keep front center entrance open!
      const colMesh = new THREE.Mesh(new THREE.BoxGeometry(0.62, 4.6, 0.62), woodDarkMat);
      colMesh.position.set(px, 2.6, pz);
      colMesh.castShadow = true;
      colMesh.receiveShadow = true;
      group.add(colMesh);
      colliders.push({ x: px, z: pz, r: 0.45, maxY: 5.2 });
    }
  }

  // Pergola Roof Beams & Slats
  const beamSideGeo = new THREE.BoxGeometry(17.2, 0.36, 0.45);
  for (const pz of pillarZ) {
    const beam = new THREE.Mesh(beamSideGeo, woodDarkMat);
    beam.position.set(0, 4.85, pz);
    beam.castShadow = true;
    group.add(beam);
  }
  for (let i = -4; i <= 4; i++) {
    const slat = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.24, 11.4), woodLightMat);
    slat.position.set(i * 1.95, 5.12, -25);
    slat.castShadow = true;
    group.add(slat);
  }

  // 2 Hanging Lanterns + Picnic Tables inside Pergola
  for (const lx of [-3.8, 3.8]) {
    const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.9, 6), woodDarkMat);
    cord.position.set(lx, 4.5, -25);
    group.add(cord);

    const bulbMat = new THREE.MeshStandardMaterial({
      color: 0xfef3c7,
      emissive: new THREE.Color(0xfbbf24),
      emissiveIntensity: 0.45,
      roughness: 0.25,
    });
    lampBulbMaterials.push(bulbMat);
    const lantern = new THREE.Mesh(new THREE.SphereGeometry(0.32, 12, 10), bulbMat);
    lantern.position.set(lx, 4.0, -25);
    group.add(lantern);

    // Picnic table set
    const tableTop = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.16, 1.5), woodLightMat);
    tableTop.position.set(lx, 1.45, -25.4);
    tableTop.castShadow = true;
    tableTop.receiveShadow = true;
    group.add(tableTop);
    platforms.push({ x: lx, z: -25.4, halfW: 1.6, halfD: 0.75, topY: 1.53, surface: 'wood' });

    const tableLegs = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.1, 1.0), woodDarkMat);
    tableLegs.position.set(lx, 0.85, -25.4);
    tableLegs.castShadow = true;
    group.add(tableLegs);
  }

  // 4. West Circular Stone Fountain at (-21, 0, -2)
  const fx = -21;
  const fz = -2;
  const fountainStoneMat = new THREE.MeshStandardMaterial({
    color: 0xcbd5e1,
    roughness: 0.72,
    metalness: 0.08,
  });
  const fountainBasin = new THREE.Mesh(
    new THREE.CylinderGeometry(5.2, 5.6, 0.62, 24),
    fountainStoneMat
  );
  fountainBasin.position.set(fx, 0.31, fz);
  fountainBasin.receiveShadow = true;
  fountainBasin.castShadow = true;
  group.add(fountainBasin);

  const waterMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: new THREE.Color(0x0284c7),
    emissiveIntensity: 0.2,
    roughness: 0.18,
    metalness: 0.25,
    transparent: true,
    opacity: 0.88,
  });
  const waterDisc = new THREE.Mesh(new THREE.CylinderGeometry(4.55, 4.55, 0.1, 24), waterMat);
  waterDisc.position.set(fx, 0.61, fz);
  group.add(waterDisc);

  // Fountain Tiered Spire
  const spireBase = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.45, 2.2, 16), fountainStoneMat);
  spireBase.position.set(fx, 1.35, fz);
  spireBase.castShadow = true;
  group.add(spireBase);

  const spireBowl = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 0.8, 0.55, 18), fountainStoneMat);
  spireBowl.position.set(fx, 2.45, fz);
  spireBowl.castShadow = true;
  group.add(spireBowl);

  const spireTop = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.55, 1.2, 12), fountainStoneMat);
  spireTop.position.set(fx, 3.15, fz);
  spireTop.castShadow = true;
  group.add(spireTop);
  colliders.push({ x: fx, z: fz, r: 1.65, maxY: 4.5 });

  // 3 Park Benches near the Fountain & Plaza
  const benchSpecs: Array<{ x: number; z: number; rotY: number }> = [
    { x: -13.8, z: -7.5, rotY: Math.PI * 0.22 },
    { x: -14.2, z: 4.2, rotY: -Math.PI * 0.28 },
    { x: 9.2, z: -9.8, rotY: -Math.PI * 0.18 },
  ];
  const ironMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.45,
    metalness: 0.65,
  });
  for (const b of benchSpecs) {
    const benchGroup = new THREE.Group();
    benchGroup.position.set(b.x, 0, b.z);
    benchGroup.rotation.y = b.rotY;

    const seat = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.18, 1.05), woodLightMat);
    seat.position.set(0, 0.62, 0);
    seat.castShadow = true;
    seat.receiveShadow = true;
    benchGroup.add(seat);

    const back = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.72, 0.16), woodLightMat);
    back.position.set(0, 1.08, -0.45);
    back.rotation.x = -0.14;
    back.castShadow = true;
    benchGroup.add(back);

    for (const sx of [-1.25, 1.25]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.62, 0.92), ironMat);
      leg.position.set(sx, 0.31, 0);
      leg.castShadow = true;
      benchGroup.add(leg);
    }
    group.add(benchGroup);
  }

  // 5. East 3-Tier Grassy Terrace Hill at (23, 0, -6)
  const hillGrassMat = new THREE.MeshStandardMaterial({
    color: 0x4b8f4d,
    roughness: 0.88,
    metalness: 0.02,
  });
  const hillRetainingMat = new THREE.MeshStandardMaterial({
    color: 0x94a3b8,
    roughness: 0.8,
    metalness: 0.05,
  });
  const hillTiers = [
    { x: 22.5, z: -6, w: 15.0, d: 17.5, h: 0.65 },
    { x: 24.5, z: -6, w: 11.0, d: 13.0, h: 1.3 },
    { x: 26.5, z: -6, w: 7.2, d: 8.6, h: 1.95 },
  ];
  for (const tier of hillTiers) {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(tier.w, tier.h, tier.d), hillRetainingMat);
    wall.position.set(tier.x, tier.h * 0.5, tier.z);
    wall.castShadow = true;
    wall.receiveShadow = true;
    group.add(wall);

    const cap = new THREE.Mesh(new THREE.BoxGeometry(tier.w - 0.35, 0.14, tier.d - 0.35), hillGrassMat);
    cap.position.set(tier.x, tier.h + 0.01, tier.z);
    cap.receiveShadow = true;
    group.add(cap);

    platforms.push({
      x: tier.x,
      z: tier.z,
      halfW: tier.w * 0.5,
      halfD: tier.d * 0.5,
      topY: tier.h + 0.08,
      surface: 'grass',
    });
  }

  // Overlook gazebo bench on top of the hill
  const hillBench = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.65, 3.4), woodLightMat);
  hillBench.position.set(28.2, 2.35, -6);
  hillBench.castShadow = true;
  hillBench.receiveShadow = true;
  group.add(hillBench);

  // 6. South-East Emerald Bounce Pad at (15, 0, 15)
  const bounceTex = createBouncePadTexture(maxAnisotropy);
  disposableTextures.push(bounceTex);
  const bounceTopMat = new THREE.MeshStandardMaterial({
    map: bounceTex,
    roughness: 0.42,
    metalness: 0.06,
    emissive: new THREE.Color(0x064e3b),
    emissiveIntensity: 0.38,
  });
  const bounceBaseMat = new THREE.MeshStandardMaterial({
    color: 0x047857,
    roughness: 0.6,
    metalness: 0.2,
  });
  const bouncePadMesh = new THREE.Mesh(
    new THREE.BoxGeometry(6.2, 0.28, 6.2),
    [bounceBaseMat, bounceBaseMat, bounceTopMat, bounceBaseMat, bounceBaseMat, bounceBaseMat]
  );
  bouncePadMesh.position.set(15, 0.14, 15);
  bouncePadMesh.receiveShadow = true;
  group.add(bouncePadMesh);

  const bouncePadLight = new THREE.PointLight(0x10b981, 1.5, 11, 1.5);
  bouncePadLight.position.set(15, 1.25, 15);
  group.add(bouncePadLight);

  // 7. South-West Garden Stepping Blocks around (-14, 0, 18)
  const steppingBlocks = [
    { x: -11.5, z: 14.5, w: 3.4, d: 3.4, h: 0.55, color: 0x94a3b8 },
    { x: -15.2, z: 17.2, w: 3.4, d: 3.4, h: 1.1, color: 0xcbd5e1 },
    { x: -18.8, z: 19.8, w: 3.4, d: 3.4, h: 1.65, color: 0xe2e8f0 },
    { x: -15.0, z: 22.8, w: 3.6, d: 3.6, h: 2.2, color: 0x38bdf8 },
  ];
  for (const sb of steppingBlocks) {
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(sb.w, sb.h, sb.d),
      new THREE.MeshStandardMaterial({ color: sb.color, roughness: 0.68, metalness: 0.08 })
    );
    mesh.position.set(sb.x, sb.h * 0.5, sb.z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
    platforms.push({
      x: sb.x,
      z: sb.z,
      halfW: sb.w * 0.5,
      halfD: sb.d * 0.5,
      topY: sb.h,
      surface: 'stone',
    });
  }

  // 8. 16 Stylized Multi-Part Park Trees
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.9, metalness: 0.02 });
  const leafMats = [
    new THREE.MeshStandardMaterial({ color: 0x2f7d32, roughness: 0.82, metalness: 0.02 }),
    new THREE.MeshStandardMaterial({ color: 0x388e3c, roughness: 0.82, metalness: 0.02 }),
    new THREE.MeshStandardMaterial({ color: 0x43a047, roughness: 0.82, metalness: 0.02 }),
  ];
  const treeCoords: Array<[number, number, number]> = [
    [-34, -34, 1.15],
    [-22, -36, 1.0],
    [20, -35, 1.1],
    [35, -32, 1.2],
    [-38, -16, 1.05],
    [-38, 12, 1.1],
    [-34, 34, 1.2],
    [-10, 36, 0.95],
    [12, 36, 1.05],
    [34, 33, 1.15],
    [39, 14, 1.0],
    [38, -18, 1.1],
    [-16, -24, 0.92],
    [16, -24, 0.95],
    [-28, 16, 1.0],
    [27, 22, 0.98],
  ];
  treeCoords.forEach(([tx, tz, scale], idx) => {
    const tGroup = new THREE.Group();
    tGroup.position.set(tx, 0, tz);
    const trunkH = 3.2 * scale;
    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.42 * scale, 0.62 * scale, trunkH, 8),
      trunkMat
    );
    trunk.position.y = trunkH * 0.5;
    trunk.castShadow = true;
    trunk.receiveShadow = true;
    tGroup.add(trunk);

    const lMat = leafMats[idx % leafMats.length];
    const canopy1 = new THREE.Mesh(
      new THREE.BoxGeometry(3.5 * scale, 2.5 * scale, 3.5 * scale),
      lMat
    );
    canopy1.position.y = trunkH + 1.0 * scale;
    canopy1.castShadow = true;
    canopy1.receiveShadow = true;
    tGroup.add(canopy1);

    const canopy2 = new THREE.Mesh(
      new THREE.BoxGeometry(2.4 * scale, 1.9 * scale, 2.4 * scale),
      leafMats[(idx + 1) % leafMats.length]
    );
    canopy2.position.set(0.25 * scale, trunkH + 2.4 * scale, -0.2 * scale);
    canopy2.castShadow = true;
    tGroup.add(canopy2);

    group.add(tGroup);
    colliders.push({ x: tx, z: tz, r: 0.72 * scale, maxY: 6.0 });
  });

  // 9. 8 Decorative Park Lamp Posts
  const lampCoords: Array<[number, number]> = [
    [-8.5, -13],
    [8.5, -13],
    [-13.5, -6],
    [12.5, 4.5],
    [-8.5, 11],
    [9.5, 18.5],
    [-25, 10],
    [20, -20],
  ];
  for (const [lx, lz] of lampCoords) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.22, 5.2, 8), ironMat);
    post.position.set(lx, 2.6, lz);
    post.castShadow = true;
    group.add(post);

    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.35, 0.22, 8), ironMat);
    cap.position.set(lx, 5.42, lz);
    group.add(cap);

    const bulbMat = new THREE.MeshStandardMaterial({
      color: 0xfef9c3,
      emissive: new THREE.Color(0xfbbf24),
      emissiveIntensity: 0.35,
      roughness: 0.2,
    });
    lampBulbMaterials.push(bulbMat);
    const globe = new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 8), bulbMat);
    globe.position.set(lx, 5.15, lz);
    group.add(globe);

    colliders.push({ x: lx, z: lz, r: 0.32, maxY: 5.5 });
  }

  // 10. Wrought-Iron & Stone Perimeter Courtyard Fence at ±54.5
  const fencePostMat = new THREE.MeshStandardMaterial({
    color: 0x64748b,
    roughness: 0.72,
    metalness: 0.12,
  });
  const fenceLimit = 54.5;
  const railGeo = new THREE.BoxGeometry(109, 0.14, 0.14);
  for (const sideZ of [-fenceLimit, fenceLimit]) {
    for (const ry of [0.85, 2.1]) {
      const rail = new THREE.Mesh(railGeo, ironMat);
      rail.position.set(0, ry, sideZ);
      group.add(rail);
    }
    for (let x = -54; x <= 54; x += 13.5) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.85, 2.75, 0.85), fencePostMat);
      post.position.set(x, 1.375, sideZ);
      post.castShadow = true;
      group.add(post);
    }
  }
  const railGeoZ = new THREE.BoxGeometry(0.14, 0.14, 109);
  for (const sideX of [-fenceLimit, fenceLimit]) {
    for (const ry of [0.85, 2.1]) {
      const rail = new THREE.Mesh(railGeoZ, ironMat);
      rail.position.set(sideX, ry, 0);
      group.add(rail);
    }
    for (let z = -40.5; z <= 40.5; z += 13.5) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.85, 2.75, 0.85), fencePostMat);
      post.position.set(sideX, 1.375, z);
      post.castShadow = true;
      group.add(post);
    }
  }

  // 11. Distant Stylized City Skyline outside the rooms
  const skylineBuildings: Array<[number, number, number, number, number, string]> = [
    [-115, -115, 24, 38, 22, '#64748b'],
    [-65, -128, 26, 48, 22, '#475569'],
    [65, -128, 26, 52, 22, '#3f4c5e'],
    [115, -115, 24, 40, 24, '#64748b'],
    [128, -60, 22, 46, 24, '#475569'],
    [128, 60, 22, 44, 22, '#526071'],
    [115, 115, 26, 50, 24, '#3f4c5e'],
    [65, 128, 24, 42, 24, '#64748b'],
    [-65, 128, 24, 46, 22, '#475569'],
    [-115, 115, 26, 38, 24, '#526071'],
    [-128, 60, 22, 48, 22, '#3f4c5e'],
    [-128, -60, 22, 42, 24, '#64748b'],
  ];

  skylineBuildings.forEach(([bx, bz, bw, bh, bd, col], idx) => {
    const winTex = createSkylineWindowTexture(col, '#fde68a', idx + 1, maxAnisotropy);
    disposableTextures.push(winTex);
    const mat = new THREE.MeshStandardMaterial({
      map: winTex,
      emissiveMap: winTex,
      emissive: new THREE.Color(0xfef08a),
      emissiveIntensity: 0.08,
      roughness: 0.82,
      metalness: 0.12,
    });
    buildingMaterials.push(mat);
    const bMesh = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), mat);
    bMesh.position.set(bx, bh * 0.5 - 0.15, bz);
    group.add(bMesh);
  });

  // 12. 3D THEMED ROOMS (Comfy Suite, Skyline Penthouse, Zen Hot Spring, Dressing Studio)
  const roomMatIvory = new THREE.MeshStandardMaterial({ color: '#e5e0db', roughness: 0.85 });
  const roomMatWoodFloor = new THREE.MeshStandardMaterial({ color: '#c49a6c', roughness: 0.55 });
  const roomMatCedarFloor = new THREE.MeshStandardMaterial({ color: '#b47946', roughness: 0.65 });
  const roomMatMarbleFloor = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.22, metalness: 0.15 });
  const roomMatDarkFloor = new THREE.MeshStandardMaterial({ color: '#18181b', roughness: 0.4 });
  const roomMatDarkWood = new THREE.MeshStandardMaterial({ color: '#2a1810', roughness: 0.6 });
  const roomMatWhiteCloth = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.7 });
  const roomMatPinkCloth = new THREE.MeshStandardMaterial({ color: '#f472b6', roughness: 0.65 });
  const roomMatSofa = new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.75 });
  const roomMatGold = new THREE.MeshStandardMaterial({ color: '#fbbf24', roughness: 0.25, metalness: 0.8 });

  // --- ROOM 1: Comfy Suite (x: 95, z: 0) ---
  const comfyFloor = new THREE.Mesh(new THREE.BoxGeometry(22, 0.2, 22), roomMatWoodFloor);
  comfyFloor.position.set(95, 0.0, 0);
  comfyFloor.receiveShadow = true;
  group.add(comfyFloor);

  // Comfy Walls
  const comfyWallN = new THREE.Mesh(new THREE.BoxGeometry(22, 3.8, 0.4), roomMatIvory);
  comfyWallN.position.set(95, 1.9, -10.8);
  group.add(comfyWallN);
  const comfyWallS = new THREE.Mesh(new THREE.BoxGeometry(22, 3.8, 0.4), roomMatIvory);
  comfyWallS.position.set(95, 1.9, 10.8);
  group.add(comfyWallS);
  const comfyWallE = new THREE.Mesh(new THREE.BoxGeometry(0.4, 3.8, 22), roomMatIvory);
  comfyWallE.position.set(105.8, 1.9, 0);
  group.add(comfyWallE);

  // King Bed
  const bedFrame = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.65, 6.6), roomMatDarkWood);
  bedFrame.position.set(101, 0.35, 0);
  bedFrame.castShadow = true;
  bedFrame.receiveShadow = true;
  group.add(bedFrame);

  const bedHeadboard = new THREE.Mesh(new THREE.BoxGeometry(0.5, 2.2, 6.8), roomMatDarkWood);
  bedHeadboard.position.set(103.8, 1.1, 0);
  bedHeadboard.castShadow = true;
  group.add(bedHeadboard);

  const bedMattress = new THREE.Mesh(new THREE.BoxGeometry(5.0, 0.55, 6.0), roomMatWhiteCloth);
  bedMattress.position.set(101, 0.7, 0);
  bedMattress.castShadow = true;
  bedMattress.receiveShadow = true;
  group.add(bedMattress);

  const bedDuvet = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.22, 6.02), roomMatPinkCloth);
  bedDuvet.position.set(99.4, 1.05, 0);
  bedDuvet.castShadow = true;
  group.add(bedDuvet);

  // Pillows
  [-1.5, 1.5].forEach((pz) => {
    const pillow = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.32, 1.8), roomMatWhiteCloth);
    pillow.position.set(102.8, 1.05, pz);
    pillow.rotation.z = -0.15;
    group.add(pillow);
  });

  // Nightstands & warm lamps
  [-4.2, 4.2].forEach((nz) => {
    const stand = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.0, 1.4), roomMatDarkWood);
    stand.position.set(103.2, 0.5, nz);
    group.add(stand);

    const lampShade = new THREE.Mesh(
      new THREE.CylinderGeometry(0.35, 0.55, 0.7, 16),
      new THREE.MeshStandardMaterial({ color: '#fef3c7', emissive: '#fef08a', emissiveIntensity: 0.8 })
    );
    lampShade.position.set(103.2, 1.4, nz);
    group.add(lampShade);

    const lampLight = new THREE.PointLight('#fed7aa', 1.8, 14);
    lampLight.position.set(103.2, 1.5, nz);
    group.add(lampLight);
  });

  // Plush Shag Rug
  const shagRug = new THREE.Mesh(
    new THREE.CylinderGeometry(3.8, 3.8, 0.04, 32),
    new THREE.MeshStandardMaterial({ color: '#fce7f3', roughness: 0.95 })
  );
  shagRug.position.set(95, 0.12, 0);
  shagRug.receiveShadow = true;
  group.add(shagRug);

  // --- ROOM 2: Skyline Penthouse (x: 0, z: 95) ---
  const penthouseFloor = new THREE.Mesh(new THREE.BoxGeometry(22, 0.2, 22), roomMatMarbleFloor);
  penthouseFloor.position.set(0, 0.0, 95);
  penthouseFloor.receiveShadow = true;
  group.add(penthouseFloor);

  // Penthouse Walls
  const pentWallW = new THREE.Mesh(new THREE.BoxGeometry(0.4, 3.8, 22), roomMatIvory);
  pentWallW.position.set(-10.8, 1.9, 95);
  group.add(pentWallW);
  const pentWallE = new THREE.Mesh(new THREE.BoxGeometry(0.4, 3.8, 22), roomMatIvory);
  pentWallE.position.set(10.8, 1.9, 95);
  group.add(pentWallE);
  const pentWallS = new THREE.Mesh(new THREE.BoxGeometry(22, 3.8, 0.4), roomMatIvory);
  pentWallS.position.set(0, 1.9, 105.8);
  group.add(pentWallS);

  // Sectional L-Sofa
  const sofaMain = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.85, 2.5), roomMatSofa);
  sofaMain.position.set(0, 0.42, 98.5);
  sofaMain.castShadow = true;
  group.add(sofaMain);

  const sofaChaise = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.85, 4.6), roomMatSofa);
  sofaChaise.position.set(-3.5, 0.42, 95.0);
  sofaChaise.castShadow = true;
  group.add(sofaChaise);

  // Fireplace on South wall
  const fireplace = new THREE.Mesh(
    new THREE.BoxGeometry(6.0, 1.8, 0.8),
    new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.3 })
  );
  fireplace.position.set(0, 1.2, 105.2);
  group.add(fireplace);

  const fireGlow = new THREE.PointLight('#fb923c', 2.4, 18);
  fireGlow.position.set(0, 1.2, 104.5);
  group.add(fireGlow);

  // --- ROOM 3: Zen Hot Spring (x: -95, z: 0) ---
  const zenFloor = new THREE.Mesh(new THREE.BoxGeometry(22, 0.2, 22), roomMatCedarFloor);
  zenFloor.position.set(-95, 0.0, 0);
  zenFloor.receiveShadow = true;
  group.add(zenFloor);

  // Zen Bamboo Walls
  const zenWallW = new THREE.Mesh(new THREE.BoxGeometry(0.4, 3.8, 22), roomMatCedarFloor);
  zenWallW.position.set(-105.8, 1.9, 0);
  group.add(zenWallW);
  const zenWallN = new THREE.Mesh(new THREE.BoxGeometry(22, 3.8, 0.4), roomMatCedarFloor);
  zenWallN.position.set(-95, 1.9, -10.8);
  group.add(zenWallN);
  const zenWallS = new THREE.Mesh(new THREE.BoxGeometry(22, 3.8, 0.4), roomMatCedarFloor);
  zenWallS.position.set(-95, 1.9, 10.8);
  group.add(zenWallS);

  // Octagonal Stone Onsen Tub
  const onsenCurb = new THREE.Mesh(
    new THREE.CylinderGeometry(4.4, 4.4, 0.9, 8),
    new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.85 })
  );
  onsenCurb.position.set(-95, 0.45, 0);
  onsenCurb.castShadow = true;
  onsenCurb.receiveShadow = true;
  group.add(onsenCurb);

  const onsenWater = new THREE.Mesh(
    new THREE.CylinderGeometry(4.0, 4.0, 0.08, 8),
    new THREE.MeshStandardMaterial({
      color: '#06b6d4',
      roughness: 0.1,
      metalness: 0.1,
      transparent: true,
      opacity: 0.85,
    })
  );
  onsenWater.position.set(-95, 0.78, 0);
  group.add(onsenWater);

  const onsenLantern = new THREE.PointLight('#fef08a', 1.6, 15);
  onsenLantern.position.set(-95, 2.4, 0);
  group.add(onsenLantern);

  // --- ROOM 4: Dressing Studio (x: 0, z: -95) ---
  const dressingFloor = new THREE.Mesh(new THREE.BoxGeometry(22, 0.2, 22), roomMatDarkFloor);
  dressingFloor.position.set(0, 0.0, -95);
  dressingFloor.receiveShadow = true;
  group.add(dressingFloor);

  // Studio Walls
  const dressingWallW = new THREE.Mesh(new THREE.BoxGeometry(0.4, 3.8, 22), roomMatIvory);
  dressingWallW.position.set(-10.8, 1.9, -95);
  group.add(dressingWallW);
  const dressingWallE = new THREE.Mesh(new THREE.BoxGeometry(0.4, 3.8, 22), roomMatIvory);
  dressingWallE.position.set(10.8, 1.9, -95);
  group.add(dressingWallE);
  const dressingWallN = new THREE.Mesh(new THREE.BoxGeometry(22, 3.8, 0.4), roomMatIvory);
  dressingWallN.position.set(0, 1.9, -105.8);
  group.add(dressingWallN);

  // Fashion Runway Showcase Pedestal
  const runwayPedestal = new THREE.Mesh(
    new THREE.CylinderGeometry(3.6, 3.6, 0.35, 32),
    new THREE.MeshStandardMaterial({ color: '#27272a', roughness: 0.4 })
  );
  runwayPedestal.position.set(0, 0.18, -95);
  runwayPedestal.castShadow = true;
  runwayPedestal.receiveShadow = true;
  group.add(runwayPedestal);

  const runwayRim = new THREE.Mesh(
    new THREE.TorusGeometry(3.62, 0.06, 16, 48),
    new THREE.MeshStandardMaterial({
      color: '#fbbf24',
      emissive: '#fef08a',
      emissiveIntensity: 1.8,
      roughness: 0.2,
      metalness: 0.8,
    })
  );
  runwayRim.rotation.x = Math.PI * 0.5;
  runwayRim.position.set(0, 0.35, -95);
  group.add(runwayRim);

  // Vanity Mirror Wall & Hollywood Bulbs on North Wall
  const vanityMirror = new THREE.Mesh(
    new THREE.BoxGeometry(10.0, 2.6, 0.1),
    new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.05, metalness: 0.95 })
  );
  vanityMirror.position.set(0, 2.1, -105.4);
  group.add(vanityMirror);

  for (let bx = -4.5; bx <= 4.5; bx += 1.5) {
    const bulb = new THREE.Mesh(
      new THREE.SphereGeometry(0.12, 12, 12),
      new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: '#fffbeb', emissiveIntensity: 1.4 })
    );
    bulb.position.set(bx, 3.3, -105.2);
    group.add(bulb);
  }

  // Overhead Studio Spotlights focused down on player
  const studioSpot = new THREE.PointLight('#ffffff', 2.8, 18);
  studioSpot.position.set(0, 5.5, -95);
  group.add(studioSpot);

  // Terrain & Surface query
  const getTerrainHeight = (
    x: number,
    z: number
  ): { height: number; isBouncePad: boolean; surface: GroundSurface } => {
    // --- Comfy Suite (x: 95, z: 0) ---
    if (x >= 85 && x <= 105 && z >= -9 && z <= 9) {
      if (x >= 98 && x <= 104 && z >= -3.2 && z <= 3.2) {
        return { height: 0.78, isBouncePad: false, surface: 'wood' };
      }
      return { height: 0.1, isBouncePad: false, surface: 'wood' };
    }

    // --- Skyline Penthouse (x: 0, z: 95) ---
    if (x >= -9 && x <= 9 && z >= 85 && z <= 105) {
      if (x >= -4.5 && x <= 3.5 && z >= 93 && z <= 100) {
        return { height: 0.65, isBouncePad: false, surface: 'stone' };
      }
      return { height: 0.1, isBouncePad: false, surface: 'stone' };
    }

    // --- Zen Hot Spring (x: -95, z: 0) ---
    if (x >= -105 && x <= -85 && z >= -9 && z <= 9) {
      if (Math.hypot(x - (-95), z) <= 4.4) {
        return { height: 0.8, isBouncePad: false, surface: 'stone' };
      }
      return { height: 0.1, isBouncePad: false, surface: 'wood' };
    }

    // --- Dressing Studio (x: 0, z: -95) ---
    if (x >= -9 && x <= 9 && z >= -105 && z <= -85) {
      if (Math.hypot(x, z - (-95)) <= 3.6) {
        return { height: 0.35, isBouncePad: false, surface: 'wood' };
      }
      return { height: 0.1, isBouncePad: false, surface: 'wood' };
    }

    // --- Courtyard Park ---
    // Bounce Pad (15 +/- 3.1, 15 +/- 3.1)
    if (x >= 11.9 && x <= 18.1 && z >= 11.9 && z <= 18.1) {
      return { height: 0.28, isBouncePad: true, surface: 'stone' };
    }

    // Check highest matching raised platform (East Hill, Pergola Deck, SW Stepping Blocks)
    let bestHeight = -Infinity;
    let bestSurface: GroundSurface = 'grass';
    for (const plat of platforms) {
      if (
        x >= plat.x - plat.halfW &&
        x <= plat.x + plat.halfW &&
        z >= plat.z - plat.halfD &&
        z <= plat.z + plat.halfD
      ) {
        if (plat.topY > bestHeight) {
          bestHeight = plat.topY;
          bestSurface = plat.surface;
        }
      }
    }
    if (bestHeight > -Infinity) {
      return { height: bestHeight, isBouncePad: false, surface: bestSurface };
    }

    // West Fountain Curb & Basin
    const distFountain = Math.hypot(x - fx, z - fz);
    if (distFountain <= 5.2) {
      return { height: 0.62, isBouncePad: false, surface: 'stone' };
    }

    // Spawn Pad & Central Plaza
    if (Math.abs(x) <= 2.8 && Math.abs(z) <= 2.8) {
      return { height: 0.1, isBouncePad: false, surface: 'stone' };
    }
    if (Math.hypot(x, z) <= 8.5) {
      return { height: 0.08, isBouncePad: false, surface: 'stone' };
    }

    // Stone paths
    if (
      (Math.abs(x) <= 2.2 && z <= -6 && z >= -20) ||
      (z >= -4 && z <= 1 && x <= -6 && x >= -17) ||
      (z >= -5 && z <= 0 && x >= 6 && x <= 17)
    ) {
      return { height: 0.06, isBouncePad: false, surface: 'stone' };
    }

    // Courtyard Lawn
    if (Math.abs(x) <= 54.0 && Math.abs(z) <= 54.0) {
      return { height: 0.0, isBouncePad: false, surface: 'grass' };
    }

    return { height: -0.15, isBouncePad: false, surface: 'stone' };
  };

  // Horizontal cylinder collision & room boundaries
  const resolveHorizontalCollision = (
    x: number,
    z: number,
    y: number,
    radius = 0.72
  ): [number, number] => {
    let rx = x;
    let rz = z;

    if (x > 65) {
      // Comfy Suite
      rx = THREE.MathUtils.clamp(x, 86.5, 104.2);
      rz = THREE.MathUtils.clamp(z, -8.5, 8.5);
      return [rx, rz];
    } else if (z > 65) {
      // Skyline Penthouse
      rx = THREE.MathUtils.clamp(x, -8.5, 8.5);
      rz = THREE.MathUtils.clamp(z, 86.5, 104.2);
      return [rx, rz];
    } else if (x < -65) {
      // Zen Hot Spring
      rx = THREE.MathUtils.clamp(x, -104.2, -86.5);
      rz = THREE.MathUtils.clamp(z, -8.5, 8.5);
      return [rx, rz];
    } else if (z < -65) {
      // Dressing Studio
      rx = THREE.MathUtils.clamp(x, -8.5, 8.5);
      rz = THREE.MathUtils.clamp(z, -104.2, -86.5);
      return [rx, rz];
    }

    // Courtyard Park perimeter
    rx = THREE.MathUtils.clamp(x, -53.2, 53.2);
    rz = THREE.MathUtils.clamp(z, -53.2, 53.2);

    for (const col of colliders) {
      if (y > col.maxY) continue;
      const dx = rx - col.x;
      const dz = rz - col.z;
      const minDist = col.r + radius;
      const distSq = dx * dx + dz * dz;
      if (distSq < minDist * minDist) {
        const dist = Math.sqrt(distSq);
        if (dist > 1e-4) {
          const push = (minDist - dist) / dist;
          rx += dx * push;
          rz += dz * push;
        } else {
          rx += minDist;
        }
      }
    }

    rx = THREE.MathUtils.clamp(rx, -53.2, 53.2);
    rz = THREE.MathUtils.clamp(rz, -53.2, 53.2);
    return [rx, rz];
  };

  const updateAtmosphere = (dayFactor: number, isNight: boolean, time: number) => {
    const nightBoost = isNight ? 1.45 : THREE.MathUtils.lerp(1.25, 0.12, dayFactor);
    for (const bMat of lampBulbMaterials) {
      bMat.emissiveIntensity = nightBoost;
    }
    const winGlow = isNight ? 0.62 : THREE.MathUtils.lerp(0.45, 0.04, dayFactor);
    for (const sMat of buildingMaterials) {
      sMat.emissiveIntensity = winGlow;
    }
    waterMat.emissiveIntensity = 0.16 + Math.sin(time * 2.4) * 0.05;
  };

  const pulseBounce = () => {
    bouncePadLight.intensity = 4.6;
  };

  const updateTheme = (newTheme: BaseplateTheme) => {
    baseplateMat.map?.dispose();
    const nextTex = createBaseplateStudsTexture(newTheme, maxAnisotropy);
    baseplateMat.map = nextTex;
    baseplateMat.needsUpdate = true;
  };

  const dispose = () => {
    for (const t of disposableTextures) {
      t.dispose();
    }
    baseplateMat.map?.dispose();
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
    resolveHorizontalCollision,
    updateAtmosphere,
    dispose,
  };
}
