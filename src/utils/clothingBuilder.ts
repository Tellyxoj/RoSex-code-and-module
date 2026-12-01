import * as THREE from 'three';
import { StudioConfig } from '../types/studio';

export interface ClothingAnchorMetrics {
  waistY: number;
  waistZ: number;
  torsoW: number;
  torsoH: number;
  torsoCenterY: number;
  torsoD: number;
  showChest: boolean;
  chestScale: number;
  collarPos: [number, number, number];
  backNeckPos: [number, number, number];
  chestFrontZ: number;
  headCenterY: number;
  headRadius: number;
  leftHipThighPos: [number, number, number];
  rightHipThighPos: [number, number, number];
  thighRadius: number;
  leftKneeFootBottomY: number;
  rightKneeFootBottomY: number;
  leftCalfCenterY: number;
  rightCalfCenterY: number;
  footWidth: number;
  footDepth: number;
  calfRadius: number;
  leftElbowForearmY: number;
  rightElbowForearmY: number;
  forearmRadius: number;
}

export interface ClothDeformableMesh {
  mesh: THREE.Mesh;
  basePositions: Float32Array;
  topY: number;
  height: number;
}

export interface Clothing3DHandles {
  skirtDeformables: ClothDeformableMesh[];
  skirtGroup: THREE.Group;
  oversizedHemDeformable: ClothDeformableMesh | null;
  oversizedHemGroup: THREE.Group;
  hoodGroup: THREE.Group;
  drawstringLeft: THREE.Group;
  drawstringRight: THREE.Group;
  cardiganGroup: THREE.Group;
  lingerieGroup: THREE.Group;
  waistbandGroup: THREE.Group;
  pantCuffLeft: THREE.Mesh;
  pantCuffRight: THREE.Mesh;
  footwearLeft: THREE.Group;
  footwearRight: THREE.Group;
  legWarmerLeft: THREE.Group;
  legWarmerRight: THREE.Group;
  thighGarterLeft: THREE.Group;
  thighGarterRight: THREE.Group;
  armWarmerLeft: THREE.Group;
  armWarmerRight: THREE.Group;
  chokerGroup: THREE.Group;
  chokerTailLeft: THREE.Group;
  chokerTailRight: THREE.Group;
  headAccGroup: THREE.Group;
  hairBowTailLeft: THREE.Group;
  hairBowTailRight: THREE.Group;
  catEarLeft: THREE.Group;
  catEarRight: THREE.Group;
  outlineMeshes: THREE.Mesh[];
}

export interface ClothingDynamicsInput {
  time: number;
  dt: number;
  moveSpeed: number;
  velY: number;
  torsoSwayX: number;
  torsoPitch: number;
  torsoYaw: number;
  headPitch: number;
  headRoll: number;
  leftLegSwing: number;
  rightLegSwing: number;
  clothTugPulse: number;
  sleeveFiddlePulse: number;
  strapTouchPulse: number;
  hairTuckPulse: number;
  bulgeTentOffset: number;
  assTentOffset: number;
}

function isDarkHex(hex: string): boolean {
  const c = (hex || '#18181b').replace('#', '');
  if (c.length !== 6) return false;
  const r = parseInt(c.slice(0, 2), 16) || 0;
  const g = parseInt(c.slice(2, 4), 16) || 0;
  const b = parseInt(c.slice(4, 6), 16) || 0;
  return 0.299 * r + 0.587 * g + 0.114 * b < 135;
}

function createPleatedSkirtGeometry(
  topRx: number,
  topRz: number,
  bottomRx: number,
  bottomRz: number,
  height: number,
  pleatCount: number,
  pleatDepth: number
): { geometry: THREE.BufferGeometry; basePositions: Float32Array; topY: number; height: number } {
  const radSegs = pleatCount * 4;
  const heightSegs = 6;
  const geo = new THREE.CylinderGeometry(1, 1, height, radSegs, heightSegs, true);
  const pos = geo.attributes.position;

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const ang = Math.atan2(x, z);
    const t = THREE.MathUtils.clamp((height * 0.5 - y) / height, 0, 1);

    const rx = THREE.MathUtils.lerp(topRx, bottomRx, Math.pow(t, 0.92));
    const rz = THREE.MathUtils.lerp(topRz, bottomRz, Math.pow(t, 0.92));
    const rawWave = Math.sin(ang * pleatCount);
    const crispPleat = Math.sign(rawWave) * Math.pow(Math.abs(rawWave), 0.72);
    const pleat = crispPleat * pleatDepth * Math.pow(t, 0.85);

    pos.setXYZ(i, Math.sin(ang) * (rx + pleat), y, Math.cos(ang) * (rz + pleat));
  }

  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return {
    geometry: geo,
    basePositions: new Float32Array(pos.array),
    topY: height * 0.5,
    height,
  };
}

function createTulleTierGeometry(
  topRx: number,
  topRz: number,
  bottomRx: number,
  bottomRz: number,
  height: number,
  ruffleFreq: number,
  ruffleAmp: number
): { geometry: THREE.BufferGeometry; basePositions: Float32Array; topY: number; height: number } {
  const geo = new THREE.CylinderGeometry(1, 1, height, 48, 5, true);
  const pos = geo.attributes.position;

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const ang = Math.atan2(x, z);
    const t = THREE.MathUtils.clamp((height * 0.5 - y) / height, 0, 1);

    const rx = THREE.MathUtils.lerp(topRx, bottomRx, Math.pow(t, 0.8));
    const rz = THREE.MathUtils.lerp(topRz, bottomRz, Math.pow(t, 0.8));
    const ruffle = Math.sin(ang * ruffleFreq) * ruffleAmp * Math.pow(t, 1.15);
    const dip = Math.cos(ang * ruffleFreq) * (ruffleAmp * 0.35) * t;

    pos.setXYZ(i, Math.sin(ang) * (rx + ruffle), y - dip, Math.cos(ang) * (rz + ruffle));
  }

  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return {
    geometry: geo,
    basePositions: new Float32Array(pos.array),
    topY: height * 0.5,
    height,
  };
}

function createTennisStripeTexture(baseColor: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  const dark = isDarkHex(baseColor);
  ctx.fillStyle = baseColor;
  ctx.fillRect(0, 0, 256, 128);

  // Subtle vertical pleat shading + crisp double varsity stripes along lower hem
  for (let x = 0; x < 256; x += 16) {
    ctx.fillStyle = dark ? 'rgba(255,255,255,0.06)' : 'rgba(15,23,42,0.06)';
    ctx.fillRect(x, 0, 3, 128);
  }
  const stripeCol = dark ? '#ffffff' : '#0f172a';
  ctx.fillStyle = stripeCol;
  ctx.fillRect(0, 102, 256, 6);
  ctx.fillRect(0, 113, 256, 6);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.userData.isAccessoryTexture = true;
  tex.needsUpdate = true;
  return tex;
}

function createOversizedHemGeometry(
  topRx: number,
  topRz: number,
  botRx: number,
  botRz: number,
  height: number,
  openFront = false
): { geometry: THREE.BufferGeometry; basePositions: Float32Array; topY: number; height: number } {
  const thetaStart = openFront ? 0.36 : 0;
  const thetaLength = openFront ? Math.PI * 2 - 0.72 : Math.PI * 2;
  const geo = new THREE.CylinderGeometry(1, 1, height, 36, 5, true, thetaStart, thetaLength);
  const pos = geo.attributes.position;

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const ang = Math.atan2(x, z);
    const t = THREE.MathUtils.clamp((height * 0.5 - y) / height, 0, 1);

    // Slight rounded slouch fold above the ribbed hem band
    const slouch = Math.sin(t * Math.PI) * 0.045;
    const rx = THREE.MathUtils.lerp(topRx, botRx, t) + slouch;
    const rz = THREE.MathUtils.lerp(topRz, botRz, t) + slouch * 0.85;
    const wave = Math.sin(ang * 5) * 0.018 * t;
    pos.setXYZ(i, Math.sin(ang) * (rx + wave), y, Math.cos(ang) * (rz + wave));
  }

  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return {
    geometry: geo,
    basePositions: new Float32Array(pos.array),
    topY: height * 0.5,
    height,
  };
}

function buildSatinBow3D(mat: THREE.Material, scale = 1): THREE.Group {
  const g = new THREE.Group();
  const loopGeo = new THREE.TorusGeometry(0.068 * scale, 0.022 * scale, 8, 16);
  const leftLoop = new THREE.Mesh(loopGeo, mat);
  leftLoop.position.set(-0.072 * scale, 0, 0);
  leftLoop.scale.set(1.2, 0.72, 0.55);
  leftLoop.rotation.z = 0.2;
  g.add(leftLoop);

  const rightLoop = new THREE.Mesh(loopGeo, mat);
  rightLoop.position.set(0.072 * scale, 0, 0);
  rightLoop.scale.set(1.2, 0.72, 0.55);
  rightLoop.rotation.z = -0.2;
  g.add(rightLoop);

  const knot = new THREE.Mesh(new THREE.SphereGeometry(0.036 * scale, 10, 8), mat);
  knot.scale.set(1.0, 0.85, 0.75);
  g.add(knot);
  return g;
}

function buildFootwearAssembly(
  kind: StudioConfig['footwear'],
  color: string,
  footW: number,
  footD: number,
  attachOutline: (mesh: THREE.Mesh, thickness?: number) => THREE.Mesh
): THREE.Group {
  const g = new THREE.Group();
  if (kind === 'none') return g;

  const baseColor = new THREE.Color(color || '#18181b');
  const dark = isDarkHex(color || '#18181b');
  const upperMat = new THREE.MeshStandardMaterial({
    color: baseColor,
    roughness: kind === 'maryJanes' ? 0.22 : kind === 'platformBoots' ? 0.36 : 0.78,
    metalness: kind === 'maryJanes' ? 0.08 : 0.04,
  });
  const soleMat = new THREE.MeshStandardMaterial({
    color: kind === 'canvasSneakers' ? 0xf8fafc : dark ? 0x09090b : 0x18181b,
    roughness: 0.75,
    metalness: 0.05,
  });
  const metalMat = new THREE.MeshStandardMaterial({
    color: 0xdbeafe,
    roughness: 0.22,
    metalness: 0.88,
  });

  const w = Math.max(0.76, footW * 1.08);
  const d = Math.max(0.86, footD * 1.12);

  if (kind === 'platformBoots') {
    const soleH = 0.22;
    const sole = new THREE.Mesh(new THREE.BoxGeometry(w * 1.06, soleH, d * 1.08), soleMat);
    sole.position.set(0, soleH * 0.5, 0.05);
    sole.castShadow = true;
    g.add(sole);
    attachOutline(sole, 0.018);

    // Lugged tread blocks along sole bottom
    for (let z = -d * 0.4; z <= d * 0.42; z += 0.19) {
      const tread = new THREE.Mesh(new THREE.BoxGeometry(w * 1.08, 0.05, 0.09), soleMat);
      tread.position.set(0, 0.025, z + 0.05);
      g.add(tread);
    }

    const toe = new THREE.Mesh(new THREE.BoxGeometry(w, 0.24, d * 1.02), upperMat);
    toe.position.set(0, soleH + 0.12, 0.04);
    toe.castShadow = true;
    g.add(toe);
    attachOutline(toe, 0.018);

    const shaftH = 0.72;
    const shaft = new THREE.Mesh(new THREE.BoxGeometry(w * 0.94, shaftH, d * 0.78), upperMat);
    shaft.position.set(0, soleH + 0.22 + shaftH * 0.5, -0.05);
    shaft.castShadow = true;
    g.add(shaft);
    attachOutline(shaft, 0.018);

    // Front buckle straps + chrome silver buckles
    for (const sy of [soleH + 0.38, soleH + 0.66]) {
      const strap = new THREE.Mesh(new THREE.BoxGeometry(w * 0.98, 0.08, d * 0.82), upperMat);
      strap.position.set(0, sy, -0.04);
      g.add(strap);
      const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.11, 0.04), metalMat);
      buckle.position.set(0, sy, d * 0.39);
      g.add(buckle);
    }
  } else if (kind === 'maryJanes') {
    const soleH = 0.14;
    const sole = new THREE.Mesh(new THREE.BoxGeometry(w * 1.02, soleH, d * 1.04), soleMat);
    sole.position.set(0, soleH * 0.5, 0.04);
    sole.castShadow = true;
    g.add(sole);
    attachOutline(sole, 0.016);

    const heel = new THREE.Mesh(new THREE.BoxGeometry(w * 0.88, 0.12, d * 0.36), soleMat);
    heel.position.set(0, 0.06, -d * 0.28);
    g.add(heel);

    // Rounded shoe base with low cutaway collar + instep strap
    const shell = new THREE.Mesh(new THREE.BoxGeometry(w * 0.98, 0.2, d * 0.98), upperMat);
    shell.position.set(0, soleH + 0.1, 0.03);
    shell.castShadow = true;
    g.add(shell);
    attachOutline(shell, 0.016);

    const strap = new THREE.Mesh(new THREE.BoxGeometry(w * 1.02, 0.07, 0.12), upperMat);
    strap.position.set(0, soleH + 0.23, 0.04);
    g.add(strap);

    const buckle = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.014, 6, 12), metalMat);
    buckle.position.set(w * 0.44, soleH + 0.24, 0.04);
    buckle.rotation.y = Math.PI / 2;
    g.add(buckle);
  } else if (kind === 'canvasSneakers') {
    const soleH = 0.13;
    const sole = new THREE.Mesh(new THREE.BoxGeometry(w * 1.04, soleH, d * 1.06), soleMat);
    sole.position.set(0, soleH * 0.5, 0.05);
    sole.castShadow = true;
    g.add(sole);
    attachOutline(sole, 0.016);

    // Classic dark foxing stripe around midsole
    const foxing = new THREE.Mesh(
      new THREE.BoxGeometry(w * 1.055, 0.028, d * 1.075),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.7 })
    );
    foxing.position.set(0, soleH * 0.55, 0.05);
    g.add(foxing);

    // Rubber white toe cap
    const toeCap = new THREE.Mesh(new THREE.BoxGeometry(w * 0.98, 0.16, d * 0.34), soleMat);
    toeCap.position.set(0, soleH + 0.08, d * 0.39);
    g.add(toeCap);

    // Canvas upper
    const upper = new THREE.Mesh(new THREE.BoxGeometry(w * 0.96, 0.32, d * 0.88), upperMat);
    upper.position.set(0, soleH + 0.16, -0.02);
    upper.castShadow = true;
    g.add(upper);
    attachOutline(upper, 0.016);

    // White laces down the tongue
    for (let ly = 0; ly < 3; ly++) {
      const lace = new THREE.Mesh(new THREE.BoxGeometry(w * 0.44, 0.032, 0.06), soleMat);
      lace.position.set(0, soleH + 0.2 + ly * 0.075, d * 0.16 - ly * 0.07);
      g.add(lace);
    }
  }

  return g;
}

export function buildClothing3DRig(
  config: StudioConfig,
  targets: {
    torsoGroup: THREE.Group;
    headGroup: THREE.Group;
    leftShoulder: THREE.Group;
    rightShoulder: THREE.Group;
    leftElbow: THREE.Group;
    rightElbow: THREE.Group;
    leftHip: THREE.Group;
    rightHip: THREE.Group;
    leftKnee: THREE.Group;
    rightKnee: THREE.Group;
  },
  metrics: ClothingAnchorMetrics,
  outlineMaterial: THREE.MeshBasicMaterial
): Clothing3DHandles {
  const outlineMeshes: THREE.Mesh[] = [];
  const attachOutline = (mesh: THREE.Mesh, thickness = 0.018): THREE.Mesh => {
    const cloned = mesh.geometry.clone();
    cloned.computeVertexNormals();
    const pos = cloned.attributes.position;
    const norm = cloned.attributes.normal;
    if (pos && norm) {
      for (let i = 0; i < pos.count; i++) {
        pos.setXYZ(
          i,
          pos.getX(i) + norm.getX(i) * thickness,
          pos.getY(i) + norm.getY(i) * thickness,
          pos.getZ(i) + norm.getZ(i) * thickness
        );
      }
      pos.needsUpdate = true;
    }
    const ol = new THREE.Mesh(cloned, outlineMaterial);
    ol.visible = config.showOutline;
    mesh.add(ol);
    outlineMeshes.push(ol);
    return ol;
  };

  const rxBase = Math.max(0.76, metrics.torsoW * 0.54);
  const rzBase = Math.max(0.46, metrics.torsoD * 0.62);

  // 1. 3D Skirts (Pleated Mini, Tennis Skirt w/ varsity stripes, 3-Tier Ruffled Tulle Skirt)
  const skirtGroup = new THREE.Group();
  skirtGroup.position.set(0, metrics.waistY, metrics.waistZ);
  targets.torsoGroup.add(skirtGroup);
  const skirtDeformables: ClothDeformableMesh[] = [];

  const isSkirtBottom =
    config.bottomPreset === 'pleatedSkirt' ||
    config.bottomPreset === 'tennisSkirt' ||
    config.bottomPreset === 'tulleSkirt';
  skirtGroup.visible = isSkirtBottom;

  const skirtCol = config.bottomBgColor || '#18181b';
  if (config.bottomPreset === 'tennisSkirt') {
    const built = createPleatedSkirtGeometry(
      rxBase * 0.92,
      rzBase * 0.94,
      rxBase * 1.46,
      rzBase * 1.62,
      0.86,
      16,
      0.082
    );
    const mat = new THREE.MeshStandardMaterial({
      map: createTennisStripeTexture(skirtCol),
      roughness: 0.78,
      metalness: 0.02,
      side: THREE.DoubleSide,
    });
    const m = new THREE.Mesh(built.geometry, mat);
    m.position.set(0, -0.34, 0);
    m.castShadow = true;
    m.receiveShadow = true;
    skirtGroup.add(m);
    attachOutline(m, 0.018);
    skirtDeformables.push({ mesh: m, ...built });

    // Crisp waistband
    const band = new THREE.Mesh(
      new THREE.CylinderGeometry(rxBase * 0.93, rxBase * 0.95, 0.14, 28, 1),
      new THREE.MeshStandardMaterial({ color: skirtCol, roughness: 0.72 })
    );
    band.scale.set(1, 1, rzBase / rxBase);
    band.position.set(0, 0.07, 0);
    skirtGroup.add(band);
  } else if (config.bottomPreset === 'tulleSkirt') {
    const tiers = [
      { topMul: 0.96, botMul: 1.46, h: 0.42, y: -0.14, freq: 14, amp: 0.07, opacity: 0.86 },
      { topMul: 1.02, botMul: 1.64, h: 0.48, y: -0.32, freq: 18, amp: 0.085, opacity: 0.74 },
      { topMul: 1.08, botMul: 1.78, h: 0.54, y: -0.50, freq: 22, amp: 0.095, opacity: 0.62 },
    ];
    for (const tier of tiers) {
      const built = createTulleTierGeometry(
        rxBase * tier.topMul,
        rzBase * tier.topMul,
        rxBase * tier.botMul,
        rzBase * tier.botMul,
        tier.h,
        tier.freq,
        tier.amp
      );
      const mat = new THREE.MeshPhysicalMaterial({
        color: new THREE.Color(skirtCol),
        roughness: 0.68,
        sheen: 0.8,
        transparent: true,
        opacity: tier.opacity,
        side: THREE.DoubleSide,
      });
      const m = new THREE.Mesh(built.geometry, mat);
      m.position.set(0, tier.y, 0);
      m.castShadow = true;
      skirtGroup.add(m);
      skirtDeformables.push({ mesh: m, ...built });
    }
    const bowMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(config.accessoryColor || '#f472b6'),
      roughness: 0.35,
    });
    const waistRibbon = buildSatinBow3D(bowMat, 1.35);
    waistRibbon.position.set(0, 0.08, rzBase * 0.98);
    skirtGroup.add(waistRibbon);
  } else if (config.bottomPreset === 'pleatedSkirt') {
    const built = createPleatedSkirtGeometry(
      rxBase * 0.94,
      rzBase * 0.96,
      rxBase * 1.48,
      rzBase * 1.66,
      0.86,
      14,
      0.085
    );
    const mat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(skirtCol),
      roughness: 0.84,
      metalness: 0.02,
      side: THREE.DoubleSide,
    });
    const m = new THREE.Mesh(built.geometry, mat);
    m.position.set(0, -0.34, 0);
    m.castShadow = true;
    m.receiveShadow = true;
    skirtGroup.add(m);
    attachOutline(m, 0.02);
    skirtDeformables.push({ mesh: m, ...built });
  }

  // 2. 3D Oversized Top Drape Hem + Hood + Swinging Drawstrings (supports stacked Outerwear + Base Top)
  const oversizedHemGroup = new THREE.Group();
  oversizedHemGroup.position.set(0, metrics.waistY + 0.16, metrics.waistZ);
  targets.torsoGroup.add(oversizedHemGroup);

  const outerIsOversized =
    config.outerwearPreset === 'oversizedHoodie' ||
    config.outerwearPreset === 'oversizedSweater' ||
    config.outerwearPreset === 'knitCardigan' ||
    config.outerwearPreset === 'flannel' ||
    config.outerwearPreset === 'sheerBabydoll';
  const innerIsOversized =
    config.shirtPreset === 'oversizedHoodie' ||
    config.shirtPreset === 'hoodie' ||
    config.shirtPreset === 'oversizedSweater' ||
    config.shirtPreset === 'knitCardigan' ||
    config.shirtPreset === 'graphicTee' ||
    config.shirtPreset === 'sheerBabydoll';
  const isOversizedTop = outerIsOversized || innerIsOversized;
  oversizedHemGroup.visible = isOversizedTop;

  let oversizedHemDeformable: ClothDeformableMesh | null = null;
  if (isOversizedTop) {
    const activeHemPreset = outerIsOversized ? config.outerwearPreset : config.shirtPreset;
    const activeHemColor = outerIsOversized
      ? config.outerwearBgColor || '#e9d5ff'
      : config.shirtBgColor || '#fbcfe8';
    const isBabydoll = activeHemPreset === 'sheerBabydoll';
    const isOpenFront =
      outerIsOversized &&
      (config.outerwearPreset === 'knitCardigan' || config.outerwearPreset === 'flannel');
    const layerRadialMul = outerIsOversized ? 1.05 : 1.0;
    const hemH = isBabydoll ? 0.86 : 0.66;
    const hemBuilt = createOversizedHemGeometry(
      rxBase * 0.99 * layerRadialMul,
      rzBase * 1.05 * layerRadialMul,
      rxBase * (isBabydoll ? 1.48 : 1.18) * layerRadialMul,
      rzBase * (isBabydoll ? 1.54 : 1.24) * layerRadialMul,
      hemH,
      isOpenFront
    );
    const hemMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(activeHemColor),
      roughness: isBabydoll ? 0.56 : 0.88,
      sheen: isBabydoll ? 0.8 : 0.4,
      transparent: isBabydoll,
      opacity: isBabydoll ? 0.68 : 1.0,
      depthWrite: !isBabydoll,
      side: THREE.DoubleSide,
    });
    const hemMesh = new THREE.Mesh(hemBuilt.geometry, hemMat);
    hemMesh.position.set(0, -hemH * 0.42, 0);
    hemMesh.renderOrder = outerIsOversized ? 4 : 2;
    hemMesh.castShadow = !isBabydoll;
    oversizedHemGroup.add(hemMesh);
    if (!isBabydoll && !isOpenFront) attachOutline(hemMesh, 0.018);
    oversizedHemDeformable = { mesh: hemMesh, ...hemBuilt };
  }

  // 3D Hood + Drawstrings
  const hoodGroup = new THREE.Group();
  hoodGroup.position.set(...metrics.backNeckPos);
  targets.torsoGroup.add(hoodGroup);
  const drawstringLeft = new THREE.Group();
  const drawstringRight = new THREE.Group();

  const outerHasHood =
    config.outerwearPreset === 'oversizedHoodie' || config.outerwearPreset === 'cutoutHoodie';
  const innerHasHood =
    config.shirtPreset === 'oversizedHoodie' ||
    config.shirtPreset === 'hoodie' ||
    config.shirtPreset === 'cutoutHoodie' ||
    config.shirtPreset === 'stripedCropHoodie';
  const hasHood = outerHasHood || innerHasHood;
  hoodGroup.visible = hasHood;

  if (hasHood) {
    const hoodHex = outerHasHood
      ? config.outerwearBgColor || '#fbcfe8'
      : config.shirtBgColor || '#18181b';
    const hoodMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(hoodHex),
      roughness: 0.86,
    });
    // Folded soft fabric hood resting behind the neck/upper back
    const hoodFold = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.16, 10, 22, Math.PI * 1.35), hoodMat);
    hoodFold.rotation.set(Math.PI * 0.34, 0, Math.PI * 0.82);
    hoodFold.position.set(0, -0.06, outerHasHood ? -0.25 : -0.22);
    hoodFold.scale.set(1.18, 0.9, 1.18);
    hoodFold.castShadow = true;
    hoodGroup.add(hoodFold);
    attachOutline(hoodFold, 0.018);

    // Front swinging drawstring cords w/ metal aglets aligned down sternum valley
    const cordColor = isDarkHex(hoodHex) ? 0xf8fafc : 0xffffff;
    const cordMat = new THREE.MeshStandardMaterial({ color: cordColor, roughness: 0.65 });
    const agletMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.2, metalness: 0.85 });

    const cordZ = metrics.chestFrontZ + (metrics.showChest ? 0.1 : 0.07);
    const buildCord = (pivot: THREE.Group, xOff: number) => {
      pivot.position.set(xOff, metrics.collarPos[1] - 0.12, cordZ);
      const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.44, 8), cordMat);
      cord.position.set(0, -0.22, 0);
      pivot.add(cord);
      const aglet = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.026, 0.08, 8), agletMat);
      aglet.position.set(0, -0.45, 0);
      pivot.add(aglet);
      targets.torsoGroup.add(pivot);
    };
    buildCord(drawstringLeft, metrics.showChest ? -0.095 : -0.14);
    buildCord(drawstringRight, metrics.showChest ? 0.095 : 0.14);
  }

  // 3D Cardigan / Jacket / Flannel Open Front Lapels
  const cardiganGroup = new THREE.Group();
  targets.torsoGroup.add(cardiganGroup);
  const outerHasLapels =
    config.outerwearPreset === 'knitCardigan' ||
    config.outerwearPreset === 'jacket' ||
    config.outerwearPreset === 'flannel';
  const showCardigan3D = outerHasLapels || config.shirtPreset === 'knitCardigan';
  cardiganGroup.visible = showCardigan3D;
  if (showCardigan3D) {
    const lapelPreset = outerHasLapels ? config.outerwearPreset : 'knitCardigan';
    const lapelColor = outerHasLapels
      ? config.outerwearBgColor || '#e9d5ff'
      : config.shirtBgColor || '#e9d5ff';
    const isJacket = lapelPreset === 'jacket';
    const knitMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(lapelColor),
      roughness: isJacket ? 0.34 : 0.9,
      metalness: isJacket ? 0.12 : 0.02,
    });
    const buttonMat = new THREE.MeshStandardMaterial({
      color: isJacket ? 0xe2e8f0 : 0x78350f,
      roughness: isJacket ? 0.22 : 0.35,
      metalness: isJacket ? 0.86 : 0.0,
    });
    const panelX = metrics.showChest ? 0.48 + 0.16 * Math.min(1.4, metrics.chestScale) : 0.44;
    const panelZ = metrics.chestFrontZ + (metrics.showChest ? 0.085 : 0.065);
    for (const side of [-1, 1]) {
      const panel = new THREE.Mesh(
        new THREE.BoxGeometry(isJacket ? 0.2 : 0.22, 1.48, 0.065),
        knitMat
      );
      panel.position.set(side * panelX, metrics.torsoCenterY - 0.04, panelZ);
      panel.rotation.z = side * (metrics.showChest ? -0.14 : -0.08);
      panel.rotation.y = side * (metrics.showChest ? 0.18 : 0.05);
      panel.renderOrder = 4;
      panel.castShadow = true;
      cardiganGroup.add(panel);
    }
    for (let i = 0; i < 3; i++) {
      const btn = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.038, 0.03, 10), buttonMat);
      btn.rotation.x = Math.PI / 2;
      btn.position.set(-0.29, metrics.torsoCenterY - 0.32 - i * 0.22, panelZ + 0.02);
      cardiganGroup.add(btn);
    }
  }

  const lingerieGroup = new THREE.Group();
  targets.torsoGroup.add(lingerieGroup);
  const isLingerie =
    config.shirtPreset === 'laceBralette' ||
    config.shirtPreset === 'satinCorset' ||
    config.shirtPreset === 'sheerBabydoll' ||
    config.shirtPreset === 'strappyHarness' ||
    config.shirtPreset === 'camisole';
  lingerieGroup.visible = isLingerie;
  if (isLingerie) {
    const uvYToTorsoY = (fyFrac: number) =>
      metrics.torsoCenterY + (0.5 - fyFrac) * metrics.torsoH;
    const sternumZ =
      metrics.chestFrontZ + (metrics.showChest ? 0.095 * Math.min(1.3, metrics.chestScale) : 0.06);

    if (config.shirtPreset === 'strappyHarness') {
      const ringMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.2, metalness: 0.9 });
      const oRing = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.02, 10, 20), ringMat);
      oRing.position.set(0, uvYToTorsoY(0.26), sternumZ);
      lingerieGroup.add(oRing);
    } else {
      const bowCol = isDarkHex(config.shirtBgColor || '#18181b')
        ? config.accessoryColor || '#f472b6'
        : '#ffffff';
      const bowMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(bowCol), roughness: 0.3 });
      const bow = buildSatinBow3D(bowMat, 1.05);
      const fyFrac =
        config.shirtPreset === 'satinCorset'
          ? 0.29
          : config.shirtPreset === 'camisole'
            ? 0.28
            : config.shirtPreset === 'sheerBabydoll'
              ? 0.56
              : 0.52;
      bow.position.set(0, uvYToTorsoY(fyFrac), sternumZ);
      lingerieGroup.add(bow);
    }
  }

  // 3D Waistband Piping / Belt Lip for Shorts, Jeans, Pants & Lingerie Briefs
  const waistbandGroup = new THREE.Group();
  waistbandGroup.position.set(0, metrics.waistY - 0.02, metrics.waistZ);
  targets.torsoGroup.add(waistbandGroup);
  const showWaistband =
    config.bottomPreset === 'momJeans' ||
    config.bottomPreset === 'wideLegPants' ||
    config.bottomPreset === 'pants' ||
    config.bottomPreset === 'sweats' ||
    config.bottomPreset === 'dolphinShorts' ||
    config.bottomPreset === 'shorts' ||
    config.bottomPreset === 'lacePanties' ||
    config.bottomPreset === 'garterBriefs';
  waistbandGroup.visible = showWaistband;
  if (showWaistband) {
    const isBriefs =
      config.bottomPreset === 'lacePanties' || config.bottomPreset === 'garterBriefs';
    const isJeans = config.bottomPreset === 'momJeans' || config.bottomPreset === 'pants';
    const wbMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(config.bottomBgColor || '#18181b'),
      roughness: isBriefs ? 0.38 : 0.8,
      metalness: 0.03,
    });
    const wbH = isBriefs ? 0.075 : 0.13;
    const wbMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(rxBase * 0.97, rxBase * 0.99, wbH, 28, 1),
      wbMat
    );
    wbMesh.scale.set(1, 1, (rzBase * 1.02) / rxBase);
    wbMesh.renderOrder = 3;
    waistbandGroup.add(wbMesh);

    if (isJeans) {
      const btn = new THREE.Mesh(
        new THREE.CylinderGeometry(0.055, 0.055, 0.035, 12),
        new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.25, metalness: 0.85 })
      );
      btn.rotation.x = Math.PI / 2;
      btn.position.set(0, 0, rzBase * 1.03);
      waistbandGroup.add(btn);
    } else if (isBriefs) {
      const bowCol = isDarkHex(config.bottomBgColor || '#18181b')
        ? config.accessoryColor || '#f472b6'
        : '#ffffff';
      const bow = buildSatinBow3D(
        new THREE.MeshStandardMaterial({ color: new THREE.Color(bowCol), roughness: 0.3 }),
        0.95
      );
      bow.position.set(0, 0.01, rzBase * 1.03);
      waistbandGroup.add(bow);
    }
  }

  // 3. 3D Wide-Leg / Mom Jeans Pant Cuffs (mounted on knees)
  const cuffMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(config.bottomBgColor || '#334155'),
    roughness: 0.85,
  });
  const cuffGeo = new THREE.CylinderGeometry(metrics.calfRadius * 1.24, metrics.calfRadius * 1.38, 0.56, 22, 1, true);
  const pantCuffLeft = new THREE.Mesh(cuffGeo, cuffMat);
  const pantCuffRight = new THREE.Mesh(cuffGeo, cuffMat);
  const showWideCuffs = config.bottomPreset === 'wideLegPants' || config.bottomPreset === 'momJeans';
  pantCuffLeft.visible = showWideCuffs;
  pantCuffRight.visible = showWideCuffs;
  pantCuffLeft.position.set(0, metrics.leftKneeFootBottomY + 0.34, 0);
  pantCuffRight.position.set(0, metrics.rightKneeFootBottomY + 0.34, 0);
  if (config.bottomPreset === 'momJeans') {
    pantCuffLeft.scale.set(0.9, 0.42, 0.9);
    pantCuffRight.scale.set(0.9, 0.42, 0.9);
    pantCuffLeft.position.y = metrics.leftKneeFootBottomY + 0.2;
    pantCuffRight.position.y = metrics.rightKneeFootBottomY + 0.2;
  }
  targets.leftKnee.add(pantCuffLeft);
  targets.rightKnee.add(pantCuffRight);

  // 4. 3D Footwear (Platform Boots, Mary Janes, Canvas Sneakers)
  const footwearLeft = buildFootwearAssembly(
    config.footwear,
    config.footwearColor,
    metrics.footWidth,
    metrics.footDepth,
    attachOutline
  );
  footwearLeft.position.set(0, metrics.leftKneeFootBottomY - 0.01, 0);
  targets.leftKnee.add(footwearLeft);

  const footwearRight = buildFootwearAssembly(
    config.footwear,
    config.footwearColor,
    metrics.footWidth,
    metrics.footDepth,
    attachOutline
  );
  footwearRight.position.set(0, metrics.rightKneeFootBottomY - 0.01, 0);
  targets.rightKnee.add(footwearRight);

  // 5. 3D Knit Leg Warmers (when legwear === 'legWarmers')
  const buildLegWarmer = (footY: number) => {
    const g = new THREE.Group();
    g.visible = config.legwear === 'legWarmers';
    if (!g.visible) return g;
    const lwMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(config.legwearColor || '#f8fafc'),
      roughness: 0.94,
    });
    const sleeve = new THREE.Mesh(
      new THREE.CylinderGeometry(metrics.calfRadius * 1.1, metrics.calfRadius * 1.24, 0.78, 20),
      lwMat
    );
    sleeve.position.set(0, footY + 0.48, 0);
    sleeve.castShadow = true;
    g.add(sleeve);
    attachOutline(sleeve, 0.016);

    const cuff = new THREE.Mesh(new THREE.TorusGeometry(metrics.calfRadius * 1.12, 0.055, 8, 20), lwMat);
    cuff.rotation.x = Math.PI / 2;
    cuff.position.set(0, footY + 0.85, 0);
    g.add(cuff);
    return g;
  };
  const legWarmerLeft = buildLegWarmer(metrics.leftKneeFootBottomY);
  const legWarmerRight = buildLegWarmer(metrics.rightKneeFootBottomY);
  targets.leftKnee.add(legWarmerLeft);
  targets.rightKnee.add(legWarmerRight);

  // 6. 3D Thigh Garters
  const buildThighGarter = (pos: [number, number, number], side: -1 | 1) => {
    const g = new THREE.Group();
    g.visible = config.thighGarters;
    if (!g.visible) return g;
    const strapMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(config.accessoryColor || '#18181b'),
      roughness: 0.55,
    });
    const ringMat = new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      roughness: 0.2,
      metalness: 0.88,
    });
    const band = new THREE.Mesh(
      new THREE.CylinderGeometry(metrics.thighRadius * 1.04, metrics.thighRadius * 1.03, 0.1, 24),
      strapMat
    );
    band.position.set(...pos);
    g.add(band);

    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.065, 0.016, 8, 16), ringMat);
    ring.position.set(pos[0] + side * metrics.thighRadius * 0.92, pos[1], pos[2] + metrics.thighRadius * 0.46);
    ring.rotation.y = side * 0.9;
    g.add(ring);
    return g;
  };
  const thighGarterLeft = buildThighGarter(metrics.leftHipThighPos, -1);
  const thighGarterRight = buildThighGarter(metrics.rightHipThighPos, 1);
  targets.leftHip.add(thighGarterLeft);
  targets.rightHip.add(thighGarterRight);

  // 7. 3D Arm Warmers (Fingerless Knit Forearm Sleeves)
  const buildArmWarmer = (forearmY: number) => {
    const g = new THREE.Group();
    g.visible = config.armWarmers;
    if (!g.visible) return g;
    const awMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(config.accessoryColor || '#18181b'),
      roughness: 0.92,
    });
    const cuff = new THREE.Mesh(
      new THREE.CylinderGeometry(metrics.forearmRadius * 1.06, metrics.forearmRadius * 1.02, 0.72, 18),
      awMat
    );
    cuff.position.set(0, forearmY, 0);
    cuff.castShadow = true;
    g.add(cuff);
    attachOutline(cuff, 0.014);

    const topRib = new THREE.Mesh(new THREE.TorusGeometry(metrics.forearmRadius * 1.06, 0.042, 8, 18), awMat);
    topRib.rotation.x = Math.PI / 2;
    topRib.position.set(0, forearmY + 0.34, 0);
    g.add(topRib);
    return g;
  };
  const armWarmerLeft = buildArmWarmer(metrics.leftElbowForearmY);
  const armWarmerRight = buildArmWarmer(metrics.rightElbowForearmY);
  targets.leftElbow.add(armWarmerLeft);
  targets.rightElbow.add(armWarmerRight);

  // 8. 3D Neck Choker (Ribbon w/ Bow & Tails, Leather Spiked Collar, Silver Chain)
  const chokerGroup = new THREE.Group();
  chokerGroup.position.set(...metrics.collarPos);
  chokerGroup.visible = config.chokerStyle !== 'none';
  targets.torsoGroup.add(chokerGroup);

  const chokerTailLeft = new THREE.Group();
  const chokerTailRight = new THREE.Group();
  if (config.chokerStyle !== 'none') {
    const accColor = new THREE.Color(config.accessoryColor || '#18181b');
    const metalMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.2, metalness: 0.9 });
    if (config.chokerStyle === 'ribbon') {
      const ribMat = new THREE.MeshStandardMaterial({ color: accColor, roughness: 0.35 });
      const band = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.04, 10, 24), ribMat);
      band.rotation.x = Math.PI / 2;
      chokerGroup.add(band);
      const bow = buildSatinBow3D(ribMat, 0.95);
      bow.position.set(0, 0, 0.34);
      chokerGroup.add(bow);

      chokerTailLeft.position.set(-0.04, -0.02, 0.34);
      chokerTailRight.position.set(0.04, -0.02, 0.34);
      const tailGeo = new THREE.BoxGeometry(0.04, 0.26, 0.015);
      const tl = new THREE.Mesh(tailGeo, ribMat);
      tl.position.set(0, -0.12, 0);
      tl.rotation.z = -0.18;
      chokerTailLeft.add(tl);
      const tr = new THREE.Mesh(tailGeo, ribMat);
      tr.position.set(0, -0.12, 0);
      tr.rotation.z = 0.18;
      chokerTailRight.add(tr);
      chokerGroup.add(chokerTailLeft, chokerTailRight);
    } else if (config.chokerStyle === 'leatherSpiked') {
      const leatherMat = new THREE.MeshStandardMaterial({ color: accColor, roughness: 0.48, metalness: 0.08 });
      const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.36, 0.14, 24), leatherMat);
      chokerGroup.add(collar);
      const oRing = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.018, 8, 16), metalMat);
      oRing.position.set(0, -0.04, 0.38);
      chokerGroup.add(oRing);
      for (let s = 0; s < 8; s++) {
        const ang = (s / 8) * Math.PI * 2;
        if (Math.abs(Math.sin(ang)) < 0.25 && Math.cos(ang) > 0) continue;
        const spike = new THREE.Mesh(new THREE.ConeGeometry(0.032, 0.1, 8), metalMat);
        spike.position.set(Math.sin(ang) * 0.38, 0, Math.cos(ang) * 0.38);
        spike.rotation.set(Math.PI / 2, 0, -ang);
        chokerGroup.add(spike);
      }
    } else if (config.chokerStyle === 'silverChain') {
      const chain = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.028, 8, 26), metalMat);
      chain.rotation.x = Math.PI / 2 + 0.2;
      chain.position.set(0, -0.05, 0.04);
      chokerGroup.add(chain);
      const pendant = new THREE.Mesh(new THREE.OctahedronGeometry(0.065), metalMat);
      pendant.position.set(0, -0.14, 0.37);
      chokerGroup.add(pendant);
    }
  }

  // 9. 3D Head Accessories (Cat Ears Headband, Hair Bows, Hair Clips)
  const headAccGroup = new THREE.Group();
  headAccGroup.position.set(0, metrics.headCenterY, 0);
  headAccGroup.visible = config.headAccessory !== 'none';
  targets.headGroup.add(headAccGroup);

  const hairBowTailLeft = new THREE.Group();
  const hairBowTailRight = new THREE.Group();
  const catEarLeft = new THREE.Group();
  const catEarRight = new THREE.Group();

  if (config.headAccessory !== 'none') {
    const accColor = new THREE.Color(config.accessoryColor || '#f472b6');
    const accMat = new THREE.MeshStandardMaterial({ color: accColor, roughness: 0.45 });
    const innerPink = new THREE.MeshStandardMaterial({ color: 0xfbcfe8, roughness: 0.6 });
    const clipMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.22, metalness: 0.8 });
    const hr = metrics.headRadius;

    if (config.headAccessory === 'catEars') {
      const headband = new THREE.Mesh(new THREE.TorusGeometry(hr * 1.03, 0.042, 10, 28, Math.PI * 1.12), accMat);
      headband.rotation.set(0, 0, -Math.PI * 0.06);
      headband.position.set(0, hr * 0.25, 0.04);
      headAccGroup.add(headband);

      const buildEar = (pivot: THREE.Group, side: -1 | 1) => {
        pivot.position.set(side * hr * 0.64, hr * 0.94, 0.05);
        pivot.rotation.z = -side * 0.22;
        const outerEar = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.42, 4), accMat);
        outerEar.rotation.y = Math.PI / 4;
        outerEar.position.set(0, 0.18, 0);
        outerEar.castShadow = true;
        pivot.add(outerEar);
        attachOutline(outerEar, 0.015);
        const inner = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.28, 4), innerPink);
        inner.rotation.y = Math.PI / 4;
        inner.position.set(0, 0.16, 0.065);
        pivot.add(inner);
        headAccGroup.add(pivot);
      };
      buildEar(catEarLeft, -1);
      buildEar(catEarRight, 1);
    } else if (config.headAccessory === 'hairBows') {
      for (const side of [-1, 1]) {
        const bow = buildSatinBow3D(accMat, 1.3);
        bow.position.set(side * hr * 0.78, hr * 0.82, 0.16);
        bow.rotation.set(-0.2, side * 0.35, -side * 0.28);
        headAccGroup.add(bow);
      }
      hairBowTailLeft.position.set(-hr * 0.78, hr * 0.78, 0.16);
      hairBowTailRight.position.set(hr * 0.78, hr * 0.78, 0.16);
      const tailGeo = new THREE.BoxGeometry(0.055, 0.3, 0.018);
      const tl = new THREE.Mesh(tailGeo, accMat);
      tl.position.set(0, -0.14, 0);
      hairBowTailLeft.add(tl);
      const tr = new THREE.Mesh(tailGeo, accMat);
      tr.position.set(0, -0.14, 0);
      hairBowTailRight.add(tr);
      headAccGroup.add(hairBowTailLeft, hairBowTailRight);
    } else if (config.headAccessory === 'hairClips') {
      for (let i = 0; i < 2; i++) {
        const clip = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.055, 0.045), i === 0 ? accMat : clipMat);
        clip.position.set(-hr * 0.74, hr * (0.48 + i * 0.13), hr * 0.72);
        clip.rotation.set(0.12, -0.52, -0.18 + i * 0.08);
        headAccGroup.add(clip);
      }
    }
  }

  return {
    skirtDeformables,
    skirtGroup,
    oversizedHemDeformable,
    oversizedHemGroup,
    hoodGroup,
    drawstringLeft,
    drawstringRight,
    cardiganGroup,
    lingerieGroup,
    waistbandGroup,
    pantCuffLeft,
    pantCuffRight,
    footwearLeft,
    footwearRight,
    legWarmerLeft,
    legWarmerRight,
    thighGarterLeft,
    thighGarterRight,
    armWarmerLeft,
    armWarmerRight,
    chokerGroup,
    chokerTailLeft,
    chokerTailRight,
    headAccGroup,
    hairBowTailLeft,
    hairBowTailRight,
    catEarLeft,
    catEarRight,
    outlineMeshes,
  };
}

function deformClothMesh(
  deformable: ClothDeformableMesh,
  input: ClothingDynamicsInput,
  airFlareMul: number,
  stridePushMul: number,
  allowBulgeTent = false
) {
  const pos = deformable.mesh.geometry.attributes.position;
  const base = deformable.basePositions;
  if (!pos || base.length !== pos.count * 3) return;

  const {
    time,
    moveSpeed,
    velY,
    torsoSwayX,
    leftLegSwing,
    rightLegSwing,
    clothTugPulse,
    bulgeTentOffset,
    assTentOffset,
  } = input;
  const airLift = THREE.MathUtils.clamp(-velY * 0.055, -0.16, 0.28) * airFlareMul;
  const windAmp = 0.012 + Math.min(0.036, moveSpeed * 0.008);

  for (let i = 0; i < pos.count; i++) {
    const bx = base[i * 3];
    const by = base[i * 3 + 1];
    const bz = base[i * 3 + 2];
    const t = THREE.MathUtils.clamp((deformable.topY - by) / Math.max(0.1, deformable.height), 0, 1);
    const flex = t * t;

    const ang = Math.atan2(bx, bz);
    const flutter = Math.sin(time * 3.1 + ang * 3.0 + t * 2.2) * windAmp * flex;

    // Stride push: leg swinging forward (positive swing) lifts front hem (+Z) on that side
    const sideWeightL = THREE.MathUtils.clamp(-bx * 1.4, 0, 1);
    const sideWeightR = THREE.MathUtils.clamp(bx * 1.4, 0, 1);
    const frontFactor = THREE.MathUtils.clamp(bz * 1.6, -1, 1);
    const stridePushZ =
      (leftLegSwing * sideWeightL + rightLegSwing * sideWeightR) *
      Math.max(0, frontFactor) *
      0.34 *
      stridePushMul *
      flex;
    const stridePushBack =
      -(leftLegSwing * sideWeightL + rightLegSwing * sideWeightR) *
      Math.min(0, frontFactor) *
      0.24 *
      stridePushMul *
      flex;

    // Smooth front-center skirt tenting over clothed bulge so pleated/tulle skirts drape cleanly
    let bulgeTentZ = 0;
    if (allowBulgeTent && bulgeTentOffset > 0 && bz > 0) {
      const frontCenterBell = Math.exp(-Math.pow(ang / 0.55, 2));
      const vertBell = Math.sin(THREE.MathUtils.clamp(t / 0.85, 0, 1) * Math.PI);
      bulgeTentZ = bulgeTentOffset * frontCenterBell * (0.35 + 0.65 * vertBell);
    }

    // Smooth rear skirt tenting over 3D ass so pleated/tulle skirts flare cleanly behind glutes
    let assTentZ = 0;
    if (allowBulgeTent && assTentOffset > 0 && bz < 0) {
      const backAng = Math.atan2(bx, -bz);
      const backBell = Math.exp(-Math.pow(backAng / 0.9, 2));
      const vertBell = Math.sin(THREE.MathUtils.clamp((t + 0.14) / 0.95, 0, 1) * Math.PI);
      assTentZ = -assTentOffset * backBell * (0.45 + 0.55 * vertBell);
    }

    // Radial outward air flare on jumps/drops + cloth-tug dip during hem-adjust idle
    const radialFlare = 1 + (Math.max(-0.08, airLift) + flutter * 0.8) * flex;
    const swayLagX = -torsoSwayX * 0.28 * flex;
    const tugDipY = -clothTugPulse * (0.06 + Math.max(0, frontFactor) * 0.05) * flex;
    const tugFwdZ = clothTugPulse * Math.max(0, frontFactor) * 0.06 * flex;

    const nx = bx * radialFlare + swayLagX;
    const ny = by + Math.max(0, airLift) * 0.18 * flex + tugDipY;
    const nz = bz * radialFlare + stridePushZ + stridePushBack + tugFwdZ + bulgeTentZ + assTentZ;

    pos.setXYZ(i, nx, ny, nz);
  }

  pos.needsUpdate = true;
  deformable.mesh.geometry.computeVertexNormals();
}

export function updateClothingDynamics(
  handles: Clothing3DHandles,
  input: ClothingDynamicsInput
) {
  if (handles.skirtGroup.visible) {
    for (const def of handles.skirtDeformables) {
      deformClothMesh(def, input, 1.15, 1.0, true);
    }
  }
  if (handles.oversizedHemGroup.visible && handles.oversizedHemDeformable) {
    deformClothMesh(handles.oversizedHemDeformable, input, 0.72, 0.45, false);
  }

  const { time, torsoPitch, torsoSwayX, headPitch, headRoll, strapTouchPulse, hairTuckPulse, velY } = input;
  const swayWave = Math.sin(time * 2.4) * 0.05;

  if (handles.hoodGroup.visible) {
    const pitchSwing = THREE.MathUtils.clamp(-torsoPitch * 0.8 + velY * 0.03 - 0.08, -0.32, 0.45);
    handles.drawstringLeft.rotation.set(
      pitchSwing + swayWave + strapTouchPulse * 0.35,
      0,
      -torsoSwayX * 0.4 - strapTouchPulse * 0.22
    );
    handles.drawstringRight.rotation.set(
      pitchSwing - swayWave + strapTouchPulse * 0.35,
      0,
      -torsoSwayX * 0.4 + strapTouchPulse * 0.22
    );
  }

  if (handles.chokerGroup.visible) {
    handles.chokerTailLeft.rotation.set(Math.abs(velY) * 0.04 + swayWave, 0, -0.18 - swayWave * 0.6);
    handles.chokerTailRight.rotation.set(Math.abs(velY) * 0.04 - swayWave, 0, 0.18 + swayWave * 0.6);
  }

  if (handles.headAccGroup.visible) {
    handles.hairBowTailLeft.rotation.set(headPitch * 0.4 + swayWave, 0, -headRoll * 0.5 - 0.12);
    handles.hairBowTailRight.rotation.set(headPitch * 0.4 - swayWave, 0, -headRoll * 0.5 + 0.12);
    handles.catEarLeft.rotation.set(
      headPitch * 0.25 + Math.sin(time * 4.2) * 0.03 + hairTuckPulse * 0.14,
      0,
      0.22 + headRoll * 0.2
    );
    handles.catEarRight.rotation.set(
      headPitch * 0.25 + Math.cos(time * 4.2) * 0.03 + hairTuckPulse * 0.14,
      0,
      -0.22 + headRoll * 0.2
    );
  }
}
