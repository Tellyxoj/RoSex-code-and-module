import * as THREE from 'three';
import {
  AssShape,
  BodyType,
  CucumberShape,
  FinishType,
  PropShape,
  RobloxAvatarAsset,
  RobloxBodyBundle,
  RobloxBodyPartData,
  StudioConfig,
} from '../types/studio';
import {
  ACCESSORY_CATEGORIES,
  analyzeImageCanvas,
  resolveAssetImage,
  RobloxImageCache,
  RobloxMeshCache,
  RobloxMeshData,
  sampleRegionColor,
} from './robloxAssets';
import { AvatarTextureBundle } from './shirtTextures';
import {
  buildClothing3DRig,
  Clothing3DHandles,
  ClothingAnchorMetrics,
} from './clothingBuilder';

export interface PropRigSide {
  side: 'left' | 'right';
  anchorGroup: THREE.Group;
  swingGroup: THREE.Group;
  melonMesh: THREE.Mesh;
  basePositions: Float32Array;
  clothInnerMesh: THREE.Mesh;
  clothInnerBasePositions: Float32Array;
  clothOuterMesh: THREE.Mesh;
  clothOuterBasePositions: Float32Array;
  stemGroup: THREE.Group;
  gizmoGroup: THREE.Group;
  coneMesh: THREE.Mesh;
  tetherLine: THREE.Line;
  axisNeedle: THREE.Line;
  hitProxy: THREE.Mesh;
}

export interface CucumberRigHandle {
  anchorGroup: THREE.Group;
  swingGroup: THREE.Group;
  meshGroup: THREE.Group;
  cucumberMesh: THREE.Mesh;
  basePositions: Float32Array;
  outlineMesh: THREE.Mesh;
  calyxMesh: THREE.Mesh;
  bulgeGroup: THREE.Group;
  bulgeMesh: THREE.Mesh;
  bulgeOutlineMesh: THREE.Mesh;
  bulgeHitProxy: THREE.Mesh;
  gizmoGroup: THREE.Group;
  coneMesh: THREE.Mesh;
  tetherLine: THREE.Line;
  axisNeedle: THREE.Line;
  hitProxy: THREE.Mesh;
}

export interface AssRigSide {
  side: 'left' | 'right';
  anchorGroup: THREE.Group;
  swingGroup: THREE.Group;
  cheekMesh: THREE.Mesh;
  basePositions: Float32Array;
  clothMesh: THREE.Mesh;
  clothBasePositions: Float32Array;
  hitProxy: THREE.Mesh;
}

export interface SoftBodyTorsoMeshBundle {
  torsoMesh: THREE.Mesh;
  torsoTopShell: THREE.Mesh;
  torsoOuterShell?: THREE.Mesh | null;
  torsoOutlineMesh?: THREE.Mesh | null;
  basePositionsTorso: Float32Array;
  basePositionsTop: Float32Array;
  basePositionsOuter?: Float32Array | null;
  basePositionsOutline?: Float32Array | null;
}

export interface SoftBodyDeformParams {
  time: number;
  dt: number;
  leftDispX: number;
  leftDispY: number;
  leftDispZ: number;
  leftThetaX: number;
  leftThetaZ: number;
  leftSquashXZ: number;
  leftSquashY: number;
  rightDispX: number;
  rightDispY: number;
  rightDispZ: number;
  rightThetaX: number;
  rightThetaZ: number;
  rightSquashXZ: number;
  rightSquashY: number;
  assLeftDispY: number;
  assLeftDispZ: number;
  assRightDispY: number;
  assRightDispZ: number;
  breatheAmt: number;
  chestScale: number;
  showChest: boolean;
  showAss: boolean;
  assScale: number;
}

export interface AvatarRigHandles {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  torsoGroup: THREE.Group;
  torsoMesh: THREE.Mesh;
  softBodyTorso?: SoftBodyTorsoMeshBundle;
  waistBeltMesh: THREE.Mesh;
  headGroup: THREE.Group;
  hairGroup: THREE.Group;
  leftShoulder: THREE.Group;
  leftElbow: THREE.Group;
  rightShoulder: THREE.Group;
  rightElbow: THREE.Group;
  leftHip: THREE.Group;
  leftKnee: THREE.Group;
  rightHip: THREE.Group;
  rightKnee: THREE.Group;
  leftProp: PropRigSide;
  rightProp: PropRigSide;
  assLeft: AssRigSide;
  assRight: AssRigSide;
  cucumberProp: CucumberRigHandle;
  skirtMesh: THREE.Mesh;
  skirtMaterial: THREE.MeshStandardMaterial;
  propMaterial: THREE.MeshPhysicalMaterial;
  propClothInnerMaterial: THREE.MeshPhysicalMaterial;
  propClothOuterMaterial: THREE.MeshPhysicalMaterial;
  assMaterial: THREE.MeshPhysicalMaterial;
  assClothLeftMaterial: THREE.MeshPhysicalMaterial;
  assClothRightMaterial: THREE.MeshPhysicalMaterial;
  stemMaterial: THREE.MeshStandardMaterial;
  skinMaterial: THREE.MeshStandardMaterial;
  cucumberMaterial: THREE.MeshStandardMaterial;
  bulgeMaterial: THREE.MeshStandardMaterial;
  clothing3D: Clothing3DHandles;
  outlineMeshes: THREE.Mesh[];
  hasGear: boolean;
  propBounds: {
    torsoW: number;
    torsoH: number;
    torsoCenterY: number;
    chestFrontZ: number;
    chestYOffset: number;
    chestXScale: number;
    propScaleFactor: number;
    pelvisY: number;
    pelvisZ: number;
    pelvisBackY: number;
    pelvisBackZ: number;
    worldTorsoY: number;
  };
  dispose: () => void;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = THREE.MathUtils.clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

/**
 * Applies smooth edge beveling to a normalized coordinate triple (nx, ny, nz in [-1, 1])
 * while preserving exact seam continuity at shared BoxGeometry vertices.
 */
function roundNormalizedBox(
  nx: number,
  ny: number,
  nz: number,
  roundXZ: number,
  roundY: number
): [number, number, number] {
  const ax = Math.abs(nx);
  const ay = Math.abs(ny);
  const az = Math.abs(nz);

  const ex = Math.max(0, ax - (1 - roundXZ)) / Math.max(1e-4, roundXZ);
  const ez = Math.max(0, az - (1 - roundXZ)) / Math.max(1e-4, roundXZ);
  const rXZ = Math.hypot(ex, ez);
  let ox = nx;
  let oz = nz;
  if (rXZ > 1) {
    const scale = 1 / rXZ;
    ox = Math.sign(nx) * (1 - roundXZ + ex * scale * roundXZ);
    oz = Math.sign(nz) * (1 - roundXZ + ez * scale * roundXZ);
  }

  let oy = ny;
  if (roundY > 0 && ay > 1 - roundY) {
    const ey = (ay - (1 - roundY)) / roundY;
    const radial = Math.max(Math.abs(ox), Math.abs(oz));
    const capPull = 1 - Math.sqrt(Math.max(0, 1 - ey * ey));
    ox *= 1 - capPull * roundY * 0.42 * radial;
    oz *= 1 - capPull * roundY * 0.42 * radial;
    oy = Math.sign(ny) * (1 - roundY + Math.sin(ey * Math.PI * 0.5) * roundY);
  }

  return [ox, oy, oz];
}

export function createSkaterSkirtGeometry(): THREE.BufferGeometry {
  const topRadius = 1.06;
  const bottomRadius = 1.62;
  const height = 0.62;
  const radialSegments = 48;
  const heightSegments = 8;

  const geo = new THREE.CylinderGeometry(
    topRadius,
    bottomRadius,
    height,
    radialSegments,
    heightSegments,
    true
  );
  // Shift pivot so the top waistband rim is at y = 0, hanging downwards to y = -height
  geo.translate(0, -height * 0.5, 0);

  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);

    const angle = Math.atan2(z, x);
    const yNorm = -y / height; // 0 at top, 1 at bottom hem

    // Elliptical scaling to match avatar hip aspect ratio
    const zRatio = 0.7;

    // Pleat displacement: 20 crisp knife / box pleats that expand toward hem
    const pleat = Math.sin(angle * 20) * 0.048 * (0.12 + 0.88 * yNorm);
    const r = Math.hypot(x, z) + pleat;

    const newX = Math.cos(angle) * r;
    const newZ = Math.sin(angle) * r * zRatio;

    pos.setXYZ(i, newX, y, newZ);
  }

  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

export function createTorsoGeometry(
  bodyType: BodyType,
  config?: StudioConfig
): THREE.BufferGeometry {
  if (bodyType === 'blocky') {
    const halfW = 1.0;
    const halfH = 1.0;
    const halfD = 0.5;
    const geo = new THREE.BoxGeometry(halfW * 2, halfH * 2, halfD * 2, 12, 14, 8);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const [rx, ry, rz] = roundNormalizedBox(
        pos.getX(i) / halfW,
        pos.getY(i) / halfH,
        pos.getZ(i) / halfD,
        0.1,
        0.06
      );
      pos.setXYZ(i, rx * halfW, ry * halfH, rz * halfD);
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();
    return geo;
  }

  if (bodyType === 'man') {
    const halfW = 1.04;
    const halfH = 1.0;
    const halfD = 0.54;
    const geo = new THREE.BoxGeometry(halfW * 2, halfH * 2, halfD * 2, 16, 20, 12);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const [rx, ry, rz] = roundNormalizedBox(
        pos.getX(i) / halfW,
        pos.getY(i) / halfH,
        pos.getZ(i) / halfD,
        0.2,
        0.1
      );
      // Softened V-taper from broad shoulders down to trim waist without prominent shoulder blades
      const vTaper = smoothstep(0.65, -0.75, ry) * 0.08;
      const chestPec = Math.exp(-Math.pow((ry - 0.32) / 0.48, 2)) * 0.04;
      const widthFactor = 1.0 - vTaper * 0.5;
      const depthFactor = 0.98 - vTaper * 0.35 + chestPec;
      pos.setXYZ(i, rx * halfW * widthFactor, ry * halfH, rz * halfD * depthFactor);
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();
    return geo;
  }

  // 'woman' | 'womanBlocky': Fully Integrated Sculpted Female Torso (matching reference IMG_5148)
  const halfW = 0.98;
  const halfH = 1.0;
  const halfD = 0.51;
  const segX = 44;
  const segY = 52;
  const segZ = 32;
  const geo = new THREE.BoxGeometry(halfW * 2, halfH * 2, halfD * 2, segX, segY, segZ);
  const pos = geo.attributes.position;

  const showChest = config ? config.showChest : true;
  const breastScale = showChest ? (config?.scale ?? 1.0) : 0;
  const breastSag = config?.sag ?? 0;
  const breastShape = config?.shape ?? 'plump';
  const breastOffX = config?.offsetX ?? 0;
  const breastOffY = config?.offsetY ?? 0;
  const breastOffZ = config?.offsetZ ?? 0;

  const showAss = config ? config.showAss : true;
  const assScale = showAss ? (config?.assScale ?? 1.0) : 0;
  const assSag = config?.assSag ?? 0;
  const assOffX = config?.assOffsetX ?? 0;
  const assOffY = config?.assOffsetY ?? 0;
  const assOffZ = config?.assOffsetZ ?? 0;

  const chestPeakX = 0.41 + breastOffX * 0.16;
  const chestPeakY = -0.04 + breastOffY * 0.22;
  const assPeakX = 0.40 + assOffX * 0.16;
  const assPeakY = -0.48 + assOffY * 0.20;

  for (let i = 0; i < pos.count; i++) {
    const nx = pos.getX(i) / halfW;
    const ny = pos.getY(i) / halfH;
    const nz = pos.getZ(i) / halfD;

    const [rx, ry, rz] = roundNormalizedBox(nx, ny, nz, 0.22, 0.12);

    // Hourglass waist curve and hip flare
    const waistBell = Math.exp(-Math.pow((ry + 0.35) / 0.44, 2));
    const hipFlare = smoothstep(-0.35, -1.0, ry) * 0.14;
    const shoulderRound = smoothstep(0.68, 1.0, ry) * 0.04;
    const widthFactor = 1.0 - 0.20 * waistBell + hipFlare - shoulderRound;
    const depthBase = 0.98 - 0.14 * waistBell + hipFlare * 0.65;

    let x = rx * halfW * widthFactor;
    let y = ry * halfH;
    let z = rz * halfD * depthBase;

    // 1. Fully Integrated Breasts on Front (+Z face)
    if (breastScale > 0.02 && rz > -0.15 && ry > -0.75 && ry < 0.85) {
      const dxL = (x - chestPeakX) / 0.45;
      const dxR = (x + chestPeakX) / 0.45;
      const dyBase = ry - chestPeakY;
      const effectiveDy = dyBase + (dyBase < 0 ? breastSag * 0.14 : -breastSag * 0.06);
      const dyUpper = effectiveDy / 0.54;
      const dyLower = effectiveDy / (breastShape === 'plump' ? 0.38 : 0.42);
      const dy = effectiveDy >= 0 ? dyUpper : dyLower;

      const distSqL = dxL * dxL + dy * dy;
      const distSqR = dxR * dxR + dy * dy;

      const moundL = Math.max(0, 1 - distSqL);
      const moundR = Math.max(0, 1 - distSqR);

      // Deep, eye-pleasing cleavage cleft down center (x = 0)
      const cleftValley = smoothstep(0.01, 0.24, Math.abs(x));
      const cleftMod = 0.34 + 0.66 * cleftValley;

      let fullnessExponent = 1.30;
      if (breastShape === 'pointed') fullnessExponent = 1.65;
      else if (breastShape === 'sphere') fullnessExponent = 1.35;
      else if (breastShape === 'plump') fullnessExponent = 1.28;
      else if (breastShape === 'teardrop') fullnessExponent = 1.45;
      else if (breastShape === 'wide') fullnessExponent = 1.22;
      else if (breastShape === 'oval') fullnessExponent = 1.32;

      const leftVolume = Math.pow(moundL, fullnessExponent);
      const rightVolume = Math.pow(moundR, fullnessExponent);
      const combinedVolume = Math.pow(
        Math.pow(leftVolume, 1.3) + Math.pow(rightVolume, 1.3),
        1 / 1.3
      );

      // Inframammary fold tucking under into ribcage
      const underbustTuck = effectiveDy < 0 ? smoothstep(-0.48, -0.15, effectiveDy) : 1.0;

      // Voluptuous forward elevation matching reference
      const forwardElev = combinedVolume * cleftMod * underbustTuck * (0.64 * breastScale);
      const frontWeight = smoothstep(-0.15, 0.4, rz);
      z += forwardElev * frontWeight + breastOffZ * 0.12 * combinedVolume;
    }

    // 2. Fully Integrated Buttocks / Ass on Rear (-Z face)
    if (assScale > 0.02 && rz < 0.1 && ry > -0.98 && ry < 0.15) {
      const dxAssL = (x - assPeakX) / 0.46;
      const dxAssR = (x + assPeakX) / 0.46;
      const dyAss = ry - assPeakY;

      const distSqAssL = dxAssL * dxAssL + dyAss * dyAss;
      const distSqAssR = dxAssR * dxAssR + dyAss * dyAss;

      const moundAssL = Math.max(0, 1 - distSqAssL);
      const moundAssR = Math.max(0, 1 - distSqAssR);

      const assCleftValley = smoothstep(0.01, 0.22, Math.abs(x));
      const assCleftMod = 0.26 + 0.74 * assCleftValley;

      const assVolume = Math.pow(Math.pow(moundAssL, 1.4) + Math.pow(moundAssR, 1.4), 1 / 1.4);
      const underAssTuck = dyAss < 0 ? smoothstep(-0.46, -0.12, dyAss) : 1.0;
      const rearElev = assVolume * assCleftMod * underAssTuck * (0.42 * assScale);

      const rearWeight = smoothstep(0.1, -0.4, rz);
      z -= rearElev * rearWeight - assOffZ * 0.12 * assVolume;
    }

    pos.setXYZ(i, x, y, z);
  }

  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

/**
 * High-performance real-time soft-body vertex deformation for cohesive torso and clothing layers.
 */
export function deformTorsoSoftBody(
  softBody: SoftBodyTorsoMeshBundle,
  params: SoftBodyDeformParams
) {
  const {
    torsoMesh,
    torsoTopShell,
    torsoOuterShell,
    torsoOutlineMesh,
    basePositionsTorso,
    basePositionsTop,
    basePositionsOuter,
    basePositionsOutline,
  } = softBody;

  const posTorso = torsoMesh.geometry.attributes.position as THREE.BufferAttribute;
  const posTop = torsoTopShell.geometry.attributes.position as THREE.BufferAttribute;
  const posOuter = torsoOuterShell?.geometry.attributes.position as THREE.BufferAttribute | undefined;
  const posOutline = torsoOutlineMesh?.geometry.attributes.position as THREE.BufferAttribute | undefined;

  const count = posTorso.count;
  const chestPeakX = 0.41;
  const chestPeakY = -0.04;
  const assPeakX = 0.4;
  const assPeakY = -0.48;

  const showChest = params.showChest && params.chestScale > 0.05;
  const showAss = params.showAss && params.assScale > 0.05;

  for (let i = 0; i < count; i++) {
    const idx = i * 3;
    const bx = basePositionsTorso[idx];
    const by = basePositionsTorso[idx + 1];
    const bz = basePositionsTorso[idx + 2];

    let dx = 0;
    let dy = 0;
    let dz = 0;

    // 1. Front Breast Region Soft-Body Deformation
    if (showChest && bz > 0.12 && by > -0.65 && by < 0.8) {
      // Left Breast influence
      const dxL = (bx - chestPeakX) / 0.46;
      const dyL = (by - chestPeakY) / 0.46;
      const dzL = (bz - 0.45) / 0.42;
      const distSqL = dxL * dxL + dyL * dyL + dzL * dzL;
      const weightL = Math.exp(-distSqL * 1.75);

      // Right Breast influence
      const dxR = (bx + chestPeakX) / 0.46;
      const dyR = (by - chestPeakY) / 0.46;
      const dzR = (bz - 0.45) / 0.42;
      const distSqR = dxR * dxR + dyR * dyR + dzR * dzR;
      const weightR = Math.exp(-distSqR * 1.75);

      if (weightL > 1e-4) {
        const squashedX = dxL * (params.leftSquashXZ - 1) * 0.42;
        const squashedY = dyL * (params.leftSquashY - 1) * 0.42;
        const tiltZ = Math.sin(params.leftThetaX) * 0.28;
        const rollX = Math.sin(params.leftThetaZ) * 0.22;

        dx += (params.leftDispX + squashedX + rollX) * weightL;
        dy += (params.leftDispY + squashedY) * weightL;
        dz += (params.leftDispZ + tiltZ) * weightL;
      }

      if (weightR > 1e-4) {
        const squashedX = dxR * (params.rightSquashXZ - 1) * 0.42;
        const squashedY = dyR * (params.rightSquashY - 1) * 0.42;
        const tiltZ = Math.sin(params.rightThetaX) * 0.28;
        const rollX = Math.sin(params.rightThetaZ) * 0.22;

        dx += (params.rightDispX + squashedX + rollX) * weightR;
        dy += (params.rightDispY + squashedY) * weightR;
        dz += (params.rightDispZ + tiltZ) * weightR;
      }

      // Breathing rhythm
      const totalChestWeight = Math.min(1.0, weightL + weightR);
      dz += params.breatheAmt * totalChestWeight * 0.038;
      dy += params.breatheAmt * totalChestWeight * 0.012;
    }

    // 2. Rear Glute Region Soft-Body Deformation
    if (showAss && bz < -0.12 && by > -0.96 && by < 0.1) {
      const dxAssL = (bx - assPeakX) / 0.45;
      const dyAssL = (by - assPeakY) / 0.44;
      const dzAssL = (bz + 0.42) / 0.4;
      const distSqAssL = dxAssL * dxAssL + dyAssL * dyAssL + dzAssL * dzAssL;
      const weightAssL = Math.exp(-distSqAssL * 2.1);

      const dxAssR = (bx + assPeakX) / 0.45;
      const dyAssR = (by - assPeakY) / 0.44;
      const dzAssR = (bz + 0.42) / 0.4;
      const distSqAssR = dxAssR * dxAssR + dyAssR * dyAssR + dzAssR * dzAssR;
      const weightAssR = Math.exp(-distSqAssR * 2.1);

      if (weightAssL > 1e-4) {
        dy += params.assLeftDispY * weightAssL * 0.85;
        dz += params.assLeftDispZ * weightAssL * 0.85;
      }
      if (weightAssR > 1e-4) {
        dy += params.assRightDispY * weightAssR * 0.85;
        dz += params.assRightDispZ * weightAssR * 0.85;
      }
    }

    // Apply synchronized deformation to torso skin
    posTorso.setXYZ(i, bx + dx, by + dy, bz + dz);

    // Apply synchronized deformation to base top (crop hoodie / camisole / shirt)
    posTop.setXYZ(
      i,
      basePositionsTop[idx] + dx,
      basePositionsTop[idx + 1] + dy,
      basePositionsTop[idx + 2] + dz
    );

    // Apply synchronized deformation to outerwear shell (jacket / cardigan)
    if (posOuter && basePositionsOuter) {
      posOuter.setXYZ(
        i,
        basePositionsOuter[idx] + dx,
        basePositionsOuter[idx + 1] + dy,
        basePositionsOuter[idx + 2] + dz
      );
    }

    // Apply synchronized deformation to outline mesh
    if (posOutline && basePositionsOutline) {
      posOutline.setXYZ(
        i,
        basePositionsOutline[idx] + dx,
        basePositionsOutline[idx + 1] + dy,
        basePositionsOutline[idx + 2] + dz
      );
    }
  }

  posTorso.needsUpdate = true;
  posTop.needsUpdate = true;
  if (posOuter) posOuter.needsUpdate = true;
  if (posOutline) posOutline.needsUpdate = true;

  torsoMesh.geometry.computeVertexNormals();
  torsoTopShell.geometry.computeVertexNormals();
  if (torsoOuterShell) torsoOuterShell.geometry.computeVertexNormals();
}

function createLegGeometry(bodyType: BodyType, side: -1 | 1): THREE.BufferGeometry {
  if (bodyType === 'blocky' || bodyType === 'womanBlocky') {
    const halfW = 0.49;
    const halfH = 1.0;
    const halfD = 0.49;
    const geo = new THREE.BoxGeometry(halfW * 2, halfH * 2, halfD * 2, 10, 12, 10);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const ny = pos.getY(i) / halfH;
      const [rx, ry, rz] = roundNormalizedBox(
        pos.getX(i) / halfW,
        ny,
        pos.getZ(i) / halfD,
        0.1,
        ny > 0 ? 0.05 : 0.02
      );
      const finalY = ny <= -0.999 ? -halfH : ry * halfH;
      pos.setXYZ(i, rx * halfW, finalY, rz * halfD);
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();
    return geo;
  }

  if (bodyType === 'man') {
    const halfW = 0.49;
    const halfH = 1.0;
    const halfD = 0.5;
    const geo = new THREE.BoxGeometry(halfW * 2, halfH * 2, halfD * 2, 12, 18, 12);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const ny = pos.getY(i) / halfH;
      const [rx, ry, rz] = roundNormalizedBox(
        pos.getX(i) / halfW,
        ny,
        pos.getZ(i) / halfD,
        0.2,
        ny > 0 ? 0.08 : 0.03
      );
      const ankleTaper = smoothstep(0.2, -1.0, ry) * 0.12;
      const widthScale = 1.0 - ankleTaper;
      const depthScale = 1.0 - ankleTaper * 0.85;
      const finalY = ny <= -0.999 ? -halfH : ry * halfH;
      pos.setXYZ(i, rx * halfW * widthScale, finalY, rz * halfD * depthScale);
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();
    return geo;
  }

  // 'woman': Thick curvy Plush legs
  const halfW = 0.54;
  const halfH = 1.0;
  const halfD = 0.54;
  const geo = new THREE.BoxGeometry(halfW * 2, halfH * 2, halfD * 2, 14, 22, 14);
  const pos = geo.attributes.position;

  for (let i = 0; i < pos.count; i++) {
    const nx = pos.getX(i) / halfW;
    const ny = pos.getY(i) / halfH;
    const nz = pos.getZ(i) / halfD;

    const [rx, ry, rz] = roundNormalizedBox(nx, ny, nz, 0.28, ny > 0 ? 0.1 : 0.04);

    const thighCurve = Math.exp(-Math.pow((ry - 0.28) / 0.62, 2));
    const hipTuck = smoothstep(0.65, 1.0, ry) * 0.1;
    const ankleTaper = smoothstep(-0.2, -1.0, ry) * 0.06;

    const isOuter = rx * side > 0;
    const outerFlare = isOuter ? 0.22 * thighCurve - 0.06 * hipTuck : 0.02 * thighCurve;
    const widthScale = 0.96 + outerFlare - ankleTaper - hipTuck * 0.06;
    const depthScale = 0.98 + 0.14 * thighCurve - ankleTaper * 0.8 - hipTuck * 0.06;
    const finalY = ny <= -0.999 ? -halfH : ry * halfH;

    pos.setXYZ(i, rx * halfW * widthScale, finalY, rz * halfD * depthScale);
  }

  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

function createArmGeometry(bodyType: BodyType): THREE.BufferGeometry {
  if (bodyType === 'blocky' || bodyType === 'womanBlocky') {
    const halfW = 0.49;
    const halfH = 0.99;
    const halfD = 0.49;
    const geo = new THREE.BoxGeometry(halfW * 2, halfH * 2, halfD * 2, 10, 12, 10);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const [rx, ry, rz] = roundNormalizedBox(
        pos.getX(i) / halfW,
        pos.getY(i) / halfH,
        pos.getZ(i) / halfD,
        0.1,
        0.06
      );
      pos.setXYZ(i, rx * halfW, ry * halfH, rz * halfD);
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();
    return geo;
  }

  if (bodyType === 'man') {
    const halfW = 0.47;
    const halfH = 0.99;
    const halfD = 0.49;
    const geo = new THREE.BoxGeometry(halfW * 2, halfH * 2, halfD * 2, 12, 18, 12);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const [rx, ry, rz] = roundNormalizedBox(
        pos.getX(i) / halfW,
        pos.getY(i) / halfH,
        pos.getZ(i) / halfD,
        0.22,
        0.12
      );
      const wristTaper = smoothstep(0.2, -1.0, ry) * 0.14;
      const shoulderCap = smoothstep(0.7, 1.0, ry) * 0.05;
      const scaleXZ = 1.0 - wristTaper - shoulderCap;
      pos.setXYZ(i, rx * halfW * scaleXZ, ry * halfH, rz * halfD * scaleXZ);
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();
    return geo;
  }

  // 'woman': Soft-beveled blocky arm
  const halfW = 0.45;
  const halfH = 0.98;
  const halfD = 0.48;
  const geo = new THREE.BoxGeometry(halfW * 2, halfH * 2, halfD * 2, 10, 16, 10);
  const pos = geo.attributes.position;

  for (let i = 0; i < pos.count; i++) {
    const nx = pos.getX(i) / halfW;
    const ny = pos.getY(i) / halfH;
    const nz = pos.getZ(i) / halfD;
    const [rx, ry, rz] = roundNormalizedBox(nx, ny, nz, 0.24, 0.14);
    pos.setXYZ(i, rx * halfW, ry * halfH, rz * halfD);
  }

  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

function evaluateClassicHeadPoint(nx: number, ny: number, nz: number): [number, number, number] {
  const halfW = 0.58;
  const halfH = 0.56;
  const halfD = 0.58;

  const lenXZ = Math.hypot(nx, nz) || 1;
  const cylX = nx / lenXZ;
  const cylZ = nz / lenXZ;
  const cylBlend = 0.82;
  const bx = THREE.MathUtils.lerp(nx, cylX * Math.max(Math.abs(nx), Math.abs(nz)), cylBlend);
  const bz = THREE.MathUtils.lerp(nz, cylZ * Math.max(Math.abs(nx), Math.abs(nz)), cylBlend);

  const [rx, ry, rz] = roundNormalizedBox(bx, ny, bz, 0.25, 0.28);
  return [rx * halfW, ry * halfH, rz * halfD];
}

/**
 * Classic rounded-cylinder Roblox head preserving planar front face UVs.
 */
function createClassicHeadGeometry(): THREE.BufferGeometry {
  const halfW = 0.58;
  const halfH = 0.56;
  const halfD = 0.58;
  const geo = new THREE.BoxGeometry(halfW * 2, halfH * 2, halfD * 2, 14, 14, 14);
  const pos = geo.attributes.position;

  for (let i = 0; i < pos.count; i++) {
    const nx = pos.getX(i) / halfW;
    const ny = pos.getY(i) / halfH;
    const nz = pos.getZ(i) / halfD;
    const [hx, hy, hz] = evaluateClassicHeadPoint(nx, ny, nz);
    pos.setXYZ(i, hx, hy, hz);
  }

  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a clean uniform BackSide silhouette outline mesh by averaging coincident
 * vertex normals so UV-split box edges never crack apart.
 */
export function createOutlineGeometry(
  sourceGeometry: THREE.BufferGeometry,
  thickness: number
): THREE.BufferGeometry {
  return createInflatedShellGeometry(sourceGeometry, thickness, false);
}

/**
 * Creates a crack-free outward shell geometry by averaging coincident vertex
 * normals across quantized positions so UV-split box/mesh seams never tear open.
 */
export function createInflatedShellGeometry(
  sourceGeometry: THREE.BufferGeometry,
  offset: number,
  clampBottomFloor = false
): THREE.BufferGeometry {
  const clone = sourceGeometry.clone();
  pushGeometryAlongNormals(clone, offset, clampBottomFloor);
  return clone;
}

/**
 * Displaces an existing geometry smoothly along averaged vertex normals in-place.
 */
export function pushGeometryAlongNormals(
  geometry: THREE.BufferGeometry,
  offset: number,
  clampBottomFloor = false
) {
  if (!geometry.attributes.normal) {
    geometry.computeVertexNormals();
  }
  const pos = geometry.attributes.position;
  const norm = geometry.attributes.normal;
  if (!pos || !norm || Math.abs(offset) < 1e-6) return;

  const accum = new Map<string, THREE.Vector3>();
  let minY = Infinity;

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    if (clampBottomFloor && y < minY) minY = y;

    const key = `${Math.round(x * 1000)},${Math.round(y * 1000)},${Math.round(z * 1000)}`;
    let v = accum.get(key);
    if (!v) {
      v = new THREE.Vector3();
      accum.set(key, v);
    }
    v.x += norm.getX(i);
    v.y += norm.getY(i);
    v.z += norm.getZ(i);
  }

  for (const v of accum.values()) {
    if (v.lengthSq() > 1e-6) v.normalize();
  }

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const key = `${Math.round(x * 1000)},${Math.round(y * 1000)},${Math.round(z * 1000)}`;
    const avg = accum.get(key)!;
    const dy = clampBottomFloor && y <= minY + 0.025 ? Math.max(0, avg.y * offset) : avg.y * offset;

    // Subtle stretch fabric tension across cleavage valley so clothing conforms with realistic cloth tension
    let tensionBridgeZ = 0;
    if (offset > 0.01 && Math.abs(x) < 0.20 && z > 0.30 && y > -0.30 && y < 0.38) {
      const cleftCenter = 1.0 - Math.abs(x) / 0.20;
      const vertSpan = Math.cos(((y - 0.04) / 0.34) * (Math.PI * 0.5));
      tensionBridgeZ = Math.max(0, cleftCenter * vertSpan) * offset * 0.45;
    }

    pos.setXYZ(i, x + avg.x * offset, y + dy, z + avg.z * offset + tensionBridgeZ);
  }

  pos.needsUpdate = true;
}

function createOutlineMesh(
  sourceGeometry: THREE.BufferGeometry,
  thickness: number,
  outlineMaterial: THREE.MeshBasicMaterial
): THREE.Mesh {
  return new THREE.Mesh(createOutlineGeometry(sourceGeometry, thickness), outlineMaterial);
}

function getFinishProperties(finish: FinishType): {
  roughness: number;
  metalness: number;
  clearcoat: number;
  clearcoatRoughness: number;
  sheen: number;
} {
  switch (finish) {
    case 'fabric':
      return { roughness: 0.84, metalness: 0.0, clearcoat: 0.0, clearcoatRoughness: 0.6, sheen: 0.55 };
    case 'smooth':
      return { roughness: 0.42, metalness: 0.04, clearcoat: 0.25, clearcoatRoughness: 0.28, sheen: 0.0 };
    case 'glossy':
      return { roughness: 0.14, metalness: 0.05, clearcoat: 1.0, clearcoatRoughness: 0.08, sheen: 0.0 };
    case 'chrome':
      return { roughness: 0.22, metalness: 0.72, clearcoat: 0.4, clearcoatRoughness: 0.15, sheen: 0.0 };
  }
}

function createTaperedStrandGeometry(
  points: Array<[number, number, number]>,
  radiusFn: (t: number) => number,
  tubularSegs = 14,
  radialSegs = 8
): THREE.BufferGeometry {
  const vecs = points.map((p) => new THREE.Vector3(p[0], p[1], p[2]));
  const curve = new THREE.CatmullRomCurve3(vecs);
  const geo = new THREE.TubeGeometry(curve, tubularSegs, 1, radialSegs, false);
  const pos = geo.attributes.position;
  const ringSize = radialSegs + 1;
  const center = new THREE.Vector3();
  const v = new THREE.Vector3();

  for (let i = 0; i <= tubularSegs; i++) {
    const t = i / tubularSegs;
    curve.getPointAt(t, center);
    const r = Math.max(0.012, radiusFn(t));
    for (let j = 0; j < ringSize; j++) {
      const idx = i * ringSize + j;
      if (idx >= pos.count) break;
      v.fromBufferAttribute(pos, idx);
      v.sub(center).multiplyScalar(r).add(center);
      pos.setXYZ(idx, v.x, v.y, v.z);
    }
  }

  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a fitted scalp hair cap directly conforming to createClassicHeadGeometry(),
 * with a clean hairline opening above the eyebrows so forehead never pokes through
 * and no hair rim crosses the eyes.
 */
function createFittedHairCrownGeometry(
  baseThickness = 0.068,
  topLift = 0.092,
  frontRimNy = 0.54,
  backRimNy = -0.82
): THREE.BufferGeometry {
  const segsU = 48;
  const segsV = 18; // row 0 is tucked slightly inside skin so rim has zero underside gap
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let j = 0; j <= segsV; j++) {
    const isTuckLip = j === 0;
    const v = isTuckLip ? 0 : (j - 1) / (segsV - 1);

    for (let i = 0; i <= segsU; i++) {
      const uFrac = i / segsU;
      const theta = uFrac * Math.PI * 2; // 0 = +Z front
      const dirX = Math.sin(theta);
      const dirZ = Math.cos(theta);
      const maxAxis = Math.max(Math.abs(dirX), Math.abs(dirZ), 1e-4);
      const sqX = dirX / maxAxis;
      const sqZ = dirZ / maxAxis;

      const backWeight = smoothstep(0.55, -0.55, dirZ); // 0 front, 1 back
      const rimNy = THREE.MathUtils.lerp(frontRimNy, backRimNy, backWeight);

      const wallEnd = 0.7;
      let ny: number;
      let radScale: number;
      if (v <= wallEnd) {
        const wallT = v / wallEnd;
        ny = THREE.MathUtils.lerp(rimNy, 1.0, wallT);
        radScale = 1.0;
      } else {
        const capT = (v - wallEnd) / (1 - wallEnd);
        ny = 1.0;
        radScale = Math.cos(capT * Math.PI * 0.5);
      }

      const [hx, hy, hz] = evaluateClassicHeadPoint(sqX * radScale, ny, sqZ * radScale);

      // Smooth outward unit vector from slightly below head center
      const ox = hx;
      const oy = Math.max(0, hy + 0.16);
      const oz = hz;
      const oLen = Math.hypot(ox, oy, oz) || 1;
      const ux = ox / oLen;
      const uy = oy / oLen;
      const uz = oz / oLen;

      if (isTuckLip) {
        // Tuck hairline lip slightly inside scalp surface so upward angles show no hollow edge
        positions.push(hx * 0.97, hy + 0.012, hz * 0.97);
      } else {
        const frontHug = THREE.MathUtils.lerp(
          THREE.MathUtils.lerp(0.54, 1.0, smoothstep(0.0, 0.26, v)),
          1.0,
          backWeight
        );
        const crownBlend = smoothstep(0.5, 1.0, v);
        const thickness = THREE.MathUtils.lerp(baseThickness, topLift, crownBlend) * frontHug;
        positions.push(hx + ux * thickness, hy + uy * thickness, hz + uz * thickness);
      }
      uvs.push(uFrac, v);
    }
  }

  const stride = segsU + 1;
  for (let j = 0; j < segsV; j++) {
    for (let i = 0; i < segsU; i++) {
      const a = j * stride + i;
      const b = j * stride + i + 1;
      const c = (j + 1) * stride + i + 1;
      const d = (j + 1) * stride + i;
      indices.push(a, b, c, a, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function createFittedHairCylinderShell(
  yTop: number,
  yBottom: number,
  thetaStart: number,
  thetaEnd: number,
  topOutset: number,
  botOutset: number,
  segsU = 28,
  segsV = 10
): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let j = 0; j <= segsV; j++) {
    const v = j / segsV; // 0 bottom, 1 top
    const y = THREE.MathUtils.lerp(yBottom, yTop, v);
    const ny = THREE.MathUtils.clamp(y / 0.56, -1, 1);
    const outset = THREE.MathUtils.lerp(botOutset, topOutset, v);

    for (let i = 0; i <= segsU; i++) {
      const uFrac = i / segsU;
      const theta = THREE.MathUtils.lerp(thetaStart, thetaEnd, uFrac);
      const dirX = Math.sin(theta);
      const dirZ = Math.cos(theta);
      const maxAxis = Math.max(Math.abs(dirX), Math.abs(dirZ), 1e-4);
      const [hx, hy, hz] = evaluateClassicHeadPoint(dirX / maxAxis, ny, dirZ / maxAxis);

      const lenXZ = Math.hypot(hx, hz) || 1;
      positions.push(hx + (hx / lenXZ) * outset, hy, hz + (hz / lenXZ) * outset);
      uvs.push(uFrac, v);
    }
  }

  const stride = segsU + 1;
  for (let j = 0; j < segsV; j++) {
    for (let i = 0; i < segsU; i++) {
      const a = j * stride + i;
      const b = j * stride + i + 1;
      const c = (j + 1) * stride + i + 1;
      const d = (j + 1) * stride + i;
      indices.push(a, b, c, a, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function buildHairMeshGroup(
  hairStyle: StudioConfig['hairStyle'],
  hairMat: THREE.MeshStandardMaterial,
  accentColorHex: string,
  attachOutline: (mesh: THREE.Mesh, thickness?: number) => THREE.Mesh
): THREE.Group {
  const group = new THREE.Group();
  if (hairStyle === 'none') return group;

  const addLock = (
    points: Array<[number, number, number]>,
    radiusFn: (t: number) => number,
    tubularSegs = 14,
    withOutline = false
  ) => {
    const mesh = new THREE.Mesh(
      createTaperedStrandGeometry(points, radiusFn, tubularSegs, 8),
      hairMat
    );
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
    if (withOutline) attachOutline(mesh, 0.016);
    return mesh;
  };

  // Fitted rounded-cylinder hair crown covering forehead hairline & entire back skull seamlessly
  const frontRimNy = hairStyle === 'bob' ? 0.58 : 0.54;
  const crown = new THREE.Mesh(
    createFittedHairCrownGeometry(0.068, 0.095, frontRimNy, -0.82),
    hairMat
  );
  crown.castShadow = true;
  crown.receiveShadow = true;
  group.add(crown);
  attachOutline(crown, 0.018);

  if (hairStyle === 'longWaves') {
    // Curtain bangs framing temples cleanly without crossing forehead or eyes
    for (const s of [-1, 1]) {
      addLock(
        [
          [s * 0.06, 0.59, 0.36],
          [s * 0.34, 0.48, 0.56],
          [s * 0.56, 0.26, 0.46],
          [s * 0.65, -0.18, 0.28],
          [s * 0.60, -0.74, 0.12],
        ],
        (t) => 0.125 * Math.sin(t * Math.PI * 0.85 + 0.35) + 0.024,
        16,
        true
      );
      addLock(
        [
          [s * 0.44, 0.46, 0.12],
          [s * 0.66, 0.16, 0.04],
          [s * 0.68, -0.34, -0.08],
          [s * 0.62, -0.96, -0.16],
        ],
        (t) => 0.145 * (1 - 0.58 * t) + 0.03,
        16,
        true
      );
    }

    // Lush cascading back waves
    const backCols = [-0.42, -0.21, 0.0, 0.21, 0.42];
    for (let i = 0; i < backCols.length; i++) {
      const bx = backCols[i];
      const depthCurve = Math.abs(bx) < 0.25 ? -0.65 : -0.59;
      const waveOut = i % 2 === 0 ? -0.09 : 0.05;
      addLock(
        [
          [bx * 0.85, 0.46, -0.34],
          [bx, 0.08, depthCurve],
          [bx * 1.1, -0.42, depthCurve - 0.12],
          [bx * 1.18, -0.92, depthCurve + waveOut],
          [bx * 1.12, -1.36, depthCurve - 0.06],
        ],
        (t) => 0.175 * (1 - 0.48 * Math.pow(t, 1.35)) + 0.03,
        18,
        true
      );
    }
  } else if (hairStyle === 'wolfCut') {
    // Tousled choppy fringe wisps stopping cleanly along high brow (above eyebrows)
    for (const [fx, fy, fz, tipX, tipY] of [
      [-0.24, 0.58, 0.48, -0.34, 0.34],
      [-0.08, 0.60, 0.52, -0.04, 0.34],
      [0.10, 0.60, 0.52, 0.16, 0.34],
      [0.27, 0.57, 0.48, 0.36, 0.33],
    ]) {
      addLock(
        [
          [fx, fy, 0.28],
          [fx * 1.04, fy - 0.07, fz],
          [tipX, tipY, fz + 0.07],
        ],
        (t) => 0.082 * (1 - 0.72 * t) + 0.014,
        10
      );
    }

    // Shaggy cheek-skimming outward-flicked side layers
    for (const s of [-1, 1]) {
      addLock(
        [
          [s * 0.36, 0.48, 0.24],
          [s * 0.63, 0.18, 0.18],
          [s * 0.68, -0.14, 0.14],
          [s * 0.78, -0.36, 0.22],
        ],
        (t) => 0.125 * (1 - 0.62 * t) + 0.02,
        12,
        true
      );
      addLock(
        [
          [s * 0.44, 0.42, -0.06],
          [s * 0.66, 0.04, -0.18],
          [s * 0.72, -0.42, -0.22],
          [s * 0.82, -0.68, -0.16],
        ],
        (t) => 0.135 * (1 - 0.65 * t) + 0.022,
        14,
        true
      );
    }

    // Layered rear mullet flicks
    for (const bx of [-0.36, -0.13, 0.13, 0.36]) {
      addLock(
        [
          [bx * 0.85, 0.44, -0.36],
          [bx, 0.06, -0.63],
          [bx * 1.08, -0.38, -0.67],
          [bx * 1.24, -0.78, -0.80],
        ],
        (t) => 0.155 * (1 - 0.68 * t) + 0.025,
        14,
        true
      );
    }
  } else if (hairStyle === 'twinTails') {
    const tieMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(accentColorHex || '#f472b6'),
      roughness: 0.42,
    });

    // Soft parted bangs framing temples
    for (const s of [-1, 1]) {
      addLock(
        [
          [s * 0.05, 0.59, 0.36],
          [s * 0.28, 0.48, 0.56],
          [s * 0.52, 0.28, 0.48],
          [s * 0.62, -0.08, 0.32],
        ],
        (t) => 0.115 * Math.sin(t * Math.PI * 0.8 + 0.35) + 0.02,
        12
      );
    }

    // Dual hair ties & voluminous curled twin-tails
    for (const s of [-1, 1]) {
      const tie = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.036, 10, 18), tieMat);
      tie.position.set(s * 0.64, 0.24, -0.14);
      tie.rotation.y = s * 0.95;
      group.add(tie);

      addLock(
        [
          [s * 0.62, 0.24, -0.14],
          [s * 0.86, 0.16, -0.20],
          [s * 1.00, -0.22, -0.22],
          [s * 0.94, -0.68, -0.14],
          [s * 0.82, -1.08, -0.06],
        ],
        (t) => 0.16 * Math.sin(t * Math.PI * 0.72 + 0.42) + 0.03,
        18,
        true
      );
      addLock(
        [
          [s * 0.64, 0.22, -0.14],
          [s * 0.90, 0.02, -0.28],
          [s * 1.06, -0.44, -0.32],
          [s * 0.98, -0.92, -0.22],
        ],
        (t) => 0.11 * (1 - 0.65 * t) + 0.02,
        14
      );
    }
  } else if (hairStyle === 'messyBun') {
    const tieMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(accentColorHex || '#f472b6'),
      roughness: 0.48,
    });

    // Delicate face-framing sideburn tendrils & bangs
    for (const s of [-1, 1]) {
      addLock(
        [
          [s * 0.06, 0.59, 0.36],
          [s * 0.30, 0.48, 0.56],
          [s * 0.55, 0.29, 0.45],
        ],
        (t) => 0.095 * (1 - 0.5 * t) + 0.02,
        10
      );
      addLock(
        [
          [s * 0.56, 0.24, 0.22],
          [s * 0.62, 0.02, 0.26],
          [s * 0.58, -0.18, 0.22],
        ],
        (t) => 0.048 * (1 - 0.65 * t) + 0.012,
        10
      );
    }

    // Scrunchie + Sculpted High Messy Bun
    const scrunchie = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.055, 10, 22), tieMat);
    scrunchie.position.set(0, 0.58, -0.38);
    scrunchie.rotation.x = Math.PI * 0.32;
    group.add(scrunchie);

    const bunCore = new THREE.Mesh(new THREE.SphereGeometry(0.28, 18, 14), hairMat);
    bunCore.scale.set(1.12, 0.92, 1.06);
    bunCore.position.set(0, 0.72, -0.45);
    bunCore.castShadow = true;
    group.add(bunCore);
    attachOutline(bunCore, 0.018);

    const bunCoil = new THREE.Mesh(new THREE.TorusGeometry(0.21, 0.095, 10, 22), hairMat);
    bunCoil.position.set(0, 0.73, -0.46);
    bunCoil.rotation.set(0.75, 0.35, 0.25);
    group.add(bunCoil);

    addLock(
      [
        [0.05, 0.85, -0.42],
        [0.24, 0.84, -0.52],
        [0.16, 0.64, -0.62],
      ],
      (t) => 0.08 * (1 - 0.6 * t) + 0.018,
      10
    );
  } else if (hairStyle === 'bob') {
    // Sleek sculpted chin-length curved bob drape wrapping left, back, and right cleanly
    const bobDrapeGeo = createFittedHairCylinderShell(
      0.34,
      -0.46,
      0.66,
      Math.PI * 2 - 0.66,
      0.068,
      0.046,
      30,
      10
    );
    const bobDrape = new THREE.Mesh(bobDrapeGeo, hairMat);
    bobDrape.castShadow = true;
    bobDrape.receiveShadow = true;
    group.add(bobDrape);
    attachOutline(bobDrape, 0.018);

    // Smooth curved high-brow bangs hugging head contour cleanly above eyebrows
    const bangGeo = createFittedHairCylinderShell(0.45, 0.28, -0.68, 0.68, 0.062, 0.044, 20, 6);
    const bangMesh = new THREE.Mesh(bangGeo, hairMat);
    bangMesh.castShadow = true;
    group.add(bangMesh);
    attachOutline(bangMesh, 0.015);
  } else {
    // 'bacon': Modern sculpted dynamic spiky locks radiating from fitted scalp cap
    const spikeDefs: Array<Array<[number, number, number]>> = [
      [
        [-0.22, 0.58, 0.20],
        [-0.36, 0.62, 0.48],
        [-0.46, 0.44, 0.62],
      ],
      [
        [-0.04, 0.60, 0.20],
        [-0.06, 0.68, 0.50],
        [-0.12, 0.48, 0.64],
      ],
      [
        [0.16, 0.59, 0.20],
        [0.24, 0.64, 0.48],
        [0.32, 0.44, 0.62],
      ],
      [
        [-0.40, 0.44, 0.10],
        [-0.63, 0.30, 0.14],
        [-0.68, -0.06, 0.10],
      ],
      [
        [0.40, 0.44, 0.10],
        [0.63, 0.30, 0.14],
        [0.68, -0.06, 0.10],
      ],
      [
        [-0.28, 0.42, -0.28],
        [-0.38, 0.24, -0.63],
        [-0.44, -0.18, -0.66],
      ],
      [
        [0.0, 0.44, -0.30],
        [0.0, 0.24, -0.66],
        [0.0, -0.24, -0.68],
      ],
      [
        [0.28, 0.42, -0.28],
        [0.38, 0.24, -0.63],
        [0.44, -0.18, -0.66],
      ],
    ];
    for (const pts of spikeDefs) {
      addLock(pts, (t) => 0.145 * Math.sin(t * Math.PI * 0.72 + 0.32) + 0.02, 12, true);
    }
  }

  return group;
}

function buildStemGroup(stemMat: THREE.MeshStandardMaterial): THREE.Group {
  const stemGroup = new THREE.Group();

  const calyx = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 0.05, 14), stemMat);
  calyx.position.set(0, 0.02, 0);
  stemGroup.add(calyx);

  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.03, 0),
    new THREE.Vector3(0.02, 0.14, -0.01),
    new THREE.Vector3(0.08, 0.22, 0.02),
  ]);
  const stalk = new THREE.Mesh(new THREE.TubeGeometry(curve, 10, 0.042, 8, false), stemMat);
  stalk.castShadow = true;
  stemGroup.add(stalk);

  return stemGroup;
}

export function sculptChestPropSag(
  geometry: THREE.BufferGeometry,
  basePositions: Float32Array,
  sag: number,
  shape: PropShape = 'sphere',
  side: 'left' | 'right' = 'left'
) {
  const pos = geometry.attributes.position;
  if (!pos || basePositions.length !== pos.count * 3) return;

  const clampedSag = THREE.MathUtils.clamp(sag, 0, 1);
  // Inner sternum direction (+1 on viewer's left breast at -X, -1 on viewer's right breast at +X)
  const innerSign = side === 'left' ? 1 : -1;

  for (let i = 0; i < pos.count; i++) {
    let bx = basePositions[i * 3];
    let by = basePositions[i * 3 + 1];
    let bz = basePositions[i * 3 + 2];

    const nx = bx / 0.5; // -1 to +1
    const ny = by / 0.5; // -1 bottom to +1 top
    const nz = bz / 0.5; // -1 back to +1 front

    if (shape === 'teardrop') {
      const topSlope = 1 - 0.30 * Math.max(0, ny);
      const bottomFull = 1 + 0.15 * Math.max(0, -ny);
      bx *= topSlope * bottomFull;
      bz *= topSlope * bottomFull;
      by *= 1.05;
    } else if (shape === 'wide') {
      bx *= 1.16;
      by *= 0.94;
      bz *= 0.88;
    } else if (shape === 'pointed') {
      const fwd = Math.max(0, nz);
      const coneNarrow = 1 - 0.22 * fwd;
      bx *= coneNarrow;
      by *= coneNarrow;
      bz += fwd * 0.06;
    } else if (shape === 'plump') {
      const belly = 1 + 0.10 * (1 - ny * ny);
      const upperGentle = 1 - 0.14 * Math.max(0, ny);
      bx *= belly * upperGentle * 1.06;
      by *= 1.01;
      bz *= belly * upperGentle * 1.04;
    }

    if (clampedSag > 0.001) {
      const upperTaper = 1 - clampedSag * 0.26 * Math.max(0, ny);
      const lowerSwell = 1 + clampedSag * 0.17 * Math.max(0, -ny);
      const xzScale = upperTaper * lowerSwell;

      const stretchY = 1 + clampedSag * 0.24;
      const dropY = -clampedSag * 0.15 * (0.6 + 0.4 * (1 - ny));
      const droopZ = -clampedSag * 0.04 * Math.max(0, -ny);

      bx *= xzScale;
      by = by * stretchY + dropY;
      bz = bz * xzScale + droopZ;
    }

    // Anatomical pectoral chest-wall integration:
    // 1. Compress rear hemisphere smoothly into chest wall + wrap outer ribcage perimeter backward
    const rootBlend = smoothstep(0.24, -0.80, nz);
    const rootFlare = 1 + 0.32 * rootBlend;
    bx *= rootFlare;
    by *= 1 + 0.24 * rootBlend;
    if (bz < 0.05) {
      bz = bz * (1 - 0.68 * rootBlend);
    }

    // 2. Smooth concave-to-convex upper pole slope descending naturally from collarbone plane
    const upperSlope = smoothstep(-0.08, 0.96, ny);
    const upperFrontRecess = upperSlope * Math.max(0, nz);
    bz -= upperFrontRecess * (0.21 + clampedSag * 0.08);
    by += upperSlope * 0.045;

    // 3. Soft lower-pole teardrop fullness + subtle inframammary tuck at base
    const lowerPole = smoothstep(0.06, -0.84, ny) * Math.max(0, nz);
    const underTuck = smoothstep(-0.74, -1.0, ny) * Math.max(0, nz);
    by -= lowerPole * (0.042 + clampedSag * 0.045);
    bz += lowerPole * 0.032 - underTuck * 0.045;

    // 4. Medial sternum cleavage contour & lateral ribcage curvature wrap
    const innerFactor = Math.max(0, nx * innerSign);
    const outerFactor = Math.max(0, -nx * innerSign);
    bx += innerSign * innerFactor * (0.048 * (1 - rootBlend) - 0.025 * upperSlope);
    bz -= outerFactor * outerFactor * (0.075 + 0.03 * rootBlend);

    pos.setXYZ(i, bx, by, bz);
  }

  pos.needsUpdate = true;
  geometry.computeVertexNormals();
}

function buildPropSide(
  side: 'left' | 'right',
  propMaterial: THREE.MeshPhysicalMaterial,
  propClothInnerMaterial: THREE.MeshPhysicalMaterial,
  propClothOuterMaterial: THREE.MeshPhysicalMaterial,
  stemMaterial: THREE.MeshStandardMaterial
): PropRigSide {
  const anchorGroup = new THREE.Group();
  const swingGroup = new THREE.Group();
  anchorGroup.add(swingGroup);

  const sphereGeo = new THREE.SphereGeometry(0.5, 44, 32);
  const basePositions = new Float32Array(sphereGeo.attributes.position.array);
  const melonMesh = new THREE.Mesh(sphereGeo, propMaterial);
  melonMesh.castShadow = true;
  melonMesh.receiveShadow = true;
  melonMesh.userData.propSide = side;
  swingGroup.add(melonMesh);

  const clothInnerGeo = new THREE.SphereGeometry(0.5, 44, 32);
  const clothInnerBasePositions = new Float32Array(clothInnerGeo.attributes.position.array);
  const clothInnerMesh = new THREE.Mesh(clothInnerGeo, propClothInnerMaterial);
  clothInnerMesh.castShadow = true;
  clothInnerMesh.receiveShadow = true;
  clothInnerMesh.renderOrder = 2;
  clothInnerMesh.userData.propSide = side;
  swingGroup.add(clothInnerMesh);

  const clothOuterGeo = new THREE.SphereGeometry(0.5, 44, 32);
  const clothOuterBasePositions = new Float32Array(clothOuterGeo.attributes.position.array);
  const clothOuterMesh = new THREE.Mesh(clothOuterGeo, propClothOuterMaterial);
  clothOuterMesh.castShadow = true;
  clothOuterMesh.receiveShadow = true;
  clothOuterMesh.renderOrder = 4;
  clothOuterMesh.userData.propSide = side;
  swingGroup.add(clothOuterMesh);

  const hitProxy = new THREE.Mesh(
    new THREE.SphereGeometry(0.58, 16, 12),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  hitProxy.layers.set(1);
  hitProxy.userData.propSide = side;
  swingGroup.add(hitProxy);

  const stemGroup = buildStemGroup(stemMaterial);
  melonMesh.add(stemGroup);

  const gizmoGroup = new THREE.Group();
  const anchorDot = new THREE.Mesh(
    new THREE.SphereGeometry(0.055, 12, 10),
    new THREE.MeshBasicMaterial({
      color: 0xf59e0b,
      transparent: true,
      opacity: 0.95,
      depthTest: false,
    })
  );
  anchorDot.renderOrder = 10;
  gizmoGroup.add(anchorDot);

  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(0.16, 0.022, 10, 28),
    new THREE.MeshBasicMaterial({
      color: 0x10b981,
      transparent: true,
      opacity: 0.85,
      depthTest: false,
    })
  );
  ring.renderOrder = 9;
  gizmoGroup.add(ring);

  const coneGeo = new THREE.ConeGeometry(1, 1, 24, 1, true);
  coneGeo.translate(0, -0.5, 0);
  coneGeo.rotateX(-Math.PI / 2);
  const coneMesh = new THREE.Mesh(
    coneGeo,
    new THREE.MeshBasicMaterial({
      color: 0x10b981,
      wireframe: true,
      transparent: true,
      opacity: 0.45,
    })
  );
  coneMesh.renderOrder = 9;
  gizmoGroup.add(coneMesh);
  anchorGroup.add(gizmoGroup);

  const tetherGeo = new THREE.BufferGeometry().setFromPoints([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0, 0, 0),
  ]);
  const tetherLine = new THREE.Line(
    tetherGeo,
    new THREE.LineBasicMaterial({
      color: 0xf59e0b,
      transparent: true,
      opacity: 0.95,
      depthTest: false,
    })
  );
  tetherLine.renderOrder = 11;
  anchorGroup.add(tetherLine);

  const axisGeo = new THREE.BufferGeometry().setFromPoints([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0, 0, 0.92),
    new THREE.Vector3(0, 0.16, 0.92),
  ]);
  const axisNeedle = new THREE.Line(
    axisGeo,
    new THREE.LineBasicMaterial({
      color: 0x06b6d4,
      transparent: true,
      opacity: 0.95,
      depthTest: false,
    })
  );
  axisNeedle.renderOrder = 11;
  swingGroup.add(axisNeedle);

  return {
    side,
    anchorGroup,
    swingGroup,
    melonMesh,
    basePositions,
    clothInnerMesh,
    clothInnerBasePositions,
    clothOuterMesh,
    clothOuterBasePositions,
    stemGroup,
    gizmoGroup,
    coneMesh,
    tetherLine,
    axisNeedle,
    hitProxy,
  };
}

export function sculptAssCheekShape(
  geometry: THREE.BufferGeometry,
  basePositions: Float32Array,
  sag: number,
  shape: AssShape = 'peach',
  side: 'left' | 'right' = 'left'
) {
  const pos = geometry.attributes.position;
  if (!pos || basePositions.length !== pos.count * 3) return;

  const clampedSag = THREE.MathUtils.clamp(sag, 0, 1);
  // Inner cleft direction (+1 on viewer's left cheek at -X, -1 on viewer's right cheek at +X)
  const innerSign = side === 'left' ? 1 : -1;
  const r = 0.46;

  for (let i = 0; i < pos.count; i++) {
    let bx = basePositions[i * 3];
    let by = basePositions[i * 3 + 1];
    let bz = basePositions[i * 3 + 2];

    const nx = bx / r;
    const ny = by / r;
    const nz = bz / r; // -1 rear protrusion, +1 forward into pelvis wall

    if (shape === 'peach') {
      const upperTaper = 1 - 0.2 * Math.max(0, ny);
      const lowerSwell = 1 + 0.14 * Math.max(0, -ny);
      bx *= upperTaper * lowerSwell;
      bz *= upperTaper * lowerSwell;
      by *= 1.06;
    } else if (shape === 'heart') {
      const midShelf = 1 + 0.12 * Math.exp(-Math.pow((ny - 0.15) / 0.55, 2));
      const lowerSpread = 1 + 0.16 * Math.max(0, -ny);
      bx *= lowerSpread * 1.08;
      bz *= midShelf;
      by *= 1.04;
    } else if (shape === 'wide') {
      bx *= 1.22;
      by *= 0.96;
      bz *= 0.92;
    } else if (shape === 'perky') {
      const lift = Math.max(0, ny) * 0.08;
      bx *= 0.96;
      by = by * 0.94 + lift;
      bz *= 1.04;
    } else {
      // 'round'
      bx *= 1.08;
      by *= 1.04;
      bz *= 1.06;
    }

    if (clampedSag > 0.001) {
      const upperSoft = 1 - clampedSag * 0.22 * Math.max(0, ny);
      const lowerSwell = 1 + clampedSag * 0.16 * Math.max(0, -ny);
      const xzScale = upperSoft * lowerSwell;
      bx *= xzScale;
      bz *= xzScale;
      by = by * (1 + clampedSag * 0.18) - clampedSag * 0.12 * (0.55 + 0.45 * (1 - ny));
    }

    // 1. Compress forward (+Z) hemisphere cleanly into lower-back pelvis wall
    const wallBlend = smoothstep(-0.18, 0.78, nz);
    bx *= 1 + 0.18 * wallBlend;
    by *= 1 + 0.16 * wallBlend;
    if (bz > -0.04) {
      bz = bz * (1 - 0.72 * wallBlend);
    }

    // 2. Smooth upper glute slope from lower back without sudden shelf step
    const upperBackSlope = smoothstep(0.05, 0.96, ny) * Math.max(0, -nz);
    bz += upperBackSlope * (0.16 + clampedSag * 0.06);
    by += upperBackSlope * 0.03;

    // 3. Natural lower infragluteal fold & crease tuck
    const lowerGlute = smoothstep(0.02, -0.82, ny) * Math.max(0, -nz);
    const underCrease = smoothstep(-0.72, -1.0, ny) * Math.max(0, -nz);
    by -= lowerGlute * (0.03 + clampedSag * 0.03);
    bz -= lowerGlute * 0.025;
    bz += underCrease * 0.065;

    // 4. Medial gluteal cleft contour + lateral hip wrap
    const innerFactor = Math.max(0, nx * innerSign);
    const outerFactor = Math.max(0, -nx * innerSign);
    bz += innerFactor * innerFactor * Math.max(0, -nz) * 0.055;
    bx -= innerSign * Math.pow(innerFactor, 2.2) * Math.max(0, -nz) * 0.025;
    bz += outerFactor * outerFactor * (0.07 + 0.03 * wallBlend);

    pos.setXYZ(i, bx, by, bz);
  }

  pos.needsUpdate = true;
  geometry.computeVertexNormals();
}

function buildAssSide(
  side: 'left' | 'right',
  assMaterial: THREE.MeshPhysicalMaterial,
  assClothMaterial: THREE.MeshPhysicalMaterial
): AssRigSide {
  const anchorGroup = new THREE.Group();
  const swingGroup = new THREE.Group();
  anchorGroup.add(swingGroup);

  const sphereGeo = new THREE.SphereGeometry(0.46, 40, 28);
  const basePositions = new Float32Array(sphereGeo.attributes.position.array);
  const cheekMesh = new THREE.Mesh(sphereGeo, assMaterial);
  cheekMesh.castShadow = true;
  cheekMesh.receiveShadow = true;
  cheekMesh.userData.propSide = side === 'left' ? 'assLeft' : 'assRight';
  swingGroup.add(cheekMesh);

  const clothGeo = new THREE.SphereGeometry(0.46, 40, 28);
  const clothBasePositions = new Float32Array(clothGeo.attributes.position.array);
  const clothMesh = new THREE.Mesh(clothGeo, assClothMaterial);
  clothMesh.castShadow = true;
  clothMesh.receiveShadow = true;
  clothMesh.renderOrder = 3;
  clothMesh.userData.propSide = side === 'left' ? 'assLeft' : 'assRight';
  swingGroup.add(clothMesh);

  const hitProxy = new THREE.Mesh(
    new THREE.SphereGeometry(0.55, 14, 10),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  hitProxy.layers.set(1);
  hitProxy.userData.propSide = side === 'left' ? 'assLeft' : 'assRight';
  swingGroup.add(hitProxy);

  return {
    side,
    anchorGroup,
    swingGroup,
    cheekMesh,
    basePositions,
    clothMesh,
    clothBasePositions,
    hitProxy,
  };
}

export function sculptCucumberShape(
  geometry: THREE.BufferGeometry,
  basePositions: Float32Array,
  shape: CucumberShape = 'curved'
) {
  const pos = geometry.attributes.position;
  if (!pos || basePositions.length !== pos.count * 3) return;

  const tipSwellFactor = (t: number, neckDepth: number, swellAmp: number) => {
    const neckPinch = neckDepth * Math.exp(-Math.pow((t - 0.65) / 0.085, 2));
    const tipSwell = swellAmp * Math.exp(-Math.pow((t - 0.81) / 0.115, 2));
    return 1 - neckPinch + tipSwell;
  };

  for (let i = 0; i < pos.count; i++) {
    const bx = basePositions[i * 3];
    const by = basePositions[i * 3 + 1];
    const bz = basePositions[i * 3 + 2];

    const t = THREE.MathUtils.clamp(bz / 0.92, 0, 1);
    const rootCollar = 0.88 + 0.12 * smoothstep(0.0, 0.14, t);
    let rxScale = 1.0;
    let ryScale = 1.0;
    let zScale = 1.0;
    let archY = 0;

    if (shape === 'curved') {
      archY = Math.sin(t * Math.PI) * 0.055;
      const baseTaper = 1 - 0.08 * Math.pow(t, 2);
      const swell = tipSwellFactor(t, 0.075, 0.25);
      rxScale = baseTaper * swell * rootCollar;
      ryScale = baseTaper * swell * rootCollar;
    } else if (shape === 'straight') {
      const baseTaper = 1 - 0.05 * Math.pow(t, 2);
      const swell = tipSwellFactor(t, 0.065, 0.22);
      rxScale = baseTaper * swell * rootCollar;
      ryScale = baseTaper * swell * rootCollar;
    } else if (shape === 'thick') {
      archY = Math.sin(t * Math.PI) * 0.032;
      const midSwell = 1.24 + 0.07 * Math.sin(t * Math.PI);
      const swell = tipSwellFactor(t, 0.055, 0.2);
      rxScale = midSwell * swell * rootCollar;
      ryScale = midSwell * swell * rootCollar;
      zScale = 0.94;
    } else if (shape === 'tapered') {
      archY = Math.sin(t * Math.PI) * 0.04;
      const taper = 1.12 - 0.34 * Math.pow(t, 1.35);
      const swell = tipSwellFactor(t, 0.05, 0.18);
      rxScale = taper * swell * rootCollar;
      ryScale = taper * swell * rootCollar;
    } else if (shape === 'bulbed') {
      archY = Math.sin(t * Math.PI) * 0.042;
      const swell = tipSwellFactor(t, 0.12, 0.36);
      rxScale = swell * rootCollar;
      ryScale = swell * rootCollar;
    } else if (shape === 'long') {
      archY = Math.sin(t * Math.PI) * 0.068;
      const taper = 0.96 - 0.08 * Math.pow(t, 2);
      const swell = tipSwellFactor(t, 0.07, 0.24);
      rxScale = taper * swell * rootCollar;
      ryScale = taper * swell * rootCollar;
      zScale = 1.25;
    }

    // Gentle dorsal crest along the swollen coronal rim
    const dorsalCrest =
      by > 0 ? 0.018 * Math.exp(-Math.pow((t - 0.79) / 0.1, 2)) * (by / 0.155) : 0;

    pos.setXYZ(i, bx * rxScale, by * ryScale + archY + dorsalCrest, bz * zScale);
  }

  pos.needsUpdate = true;
  geometry.computeVertexNormals();
}

function createBulgeGeometry(): THREE.BufferGeometry {
  const r = 0.24;
  const geo = new THREE.SphereGeometry(r, 28, 22);
  const pos = geo.attributes.position;

  for (let i = 0; i < pos.count; i++) {
    const bx = pos.getX(i);
    const by = pos.getY(i);
    const bz = pos.getZ(i);

    const nx = bx / r;
    const ny = by / r;
    const nz = bz / r;

    // Anatomical front pouch nestled cleanly at waistband/fly seam without rear overhang
    const widthProfile =
      0.9 +
      0.16 * Math.exp(-Math.pow((ny + 0.06) / 0.52, 2)) -
      0.22 * Math.max(0, -ny);
    const sideTuck = 1 - 0.16 * Math.max(0, nz) * Math.pow(nx, 2);
    const topTuck = 1 - 0.56 * Math.pow(Math.max(0, ny), 1.35);
    const lowerCup = 1 + 0.22 * Math.exp(-Math.pow((ny + 0.22) / 0.44, 2));
    const crease =
      -0.014 *
      Math.exp(-Math.pow(nx / 0.16, 2)) *
      Math.max(0, ny + 0.22) *
      Math.max(0, nz);

    const finalX = bx * widthProfile * sideTuck;
    const finalY = by * 1.42 - 0.04;
    const finalZ = (nz > 0 ? bz * 1.14 * topTuck * lowerCup : bz * 0.24) + crease;

    pos.setXYZ(i, finalX, finalY, finalZ);
  }

  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

function buildCucumberRig(
  cucumberMaterial: THREE.MeshStandardMaterial,
  stemMaterial: THREE.MeshStandardMaterial,
  bulgeMaterial: THREE.MeshStandardMaterial,
  attachOutline: (mesh: THREE.Mesh, thickness?: number) => THREE.Mesh,
  initialShape: CucumberShape,
  colorMode: StudioConfig['cucumberColorMode']
): CucumberRigHandle {
  const anchorGroup = new THREE.Group();
  const swingGroup = new THREE.Group();
  anchorGroup.add(swingGroup);

  const meshGroup = new THREE.Group();
  swingGroup.add(meshGroup);

  // Un-morphed capsule extending from root z=0 outward to z=+0.92
  const geo = new THREE.CapsuleGeometry(0.155, 0.62, 20, 32);
  geo.rotateX(Math.PI / 2);
  geo.translate(0, 0, 0.46);
  const basePositions = new Float32Array(geo.attributes.position.array);
  sculptCucumberShape(geo, basePositions, initialShape);

  const cucumberMesh = new THREE.Mesh(geo, cucumberMaterial);
  cucumberMesh.castShadow = true;
  cucumberMesh.receiveShadow = true;
  cucumberMesh.userData.propSide = 'cucumber';
  meshGroup.add(cucumberMesh);
  const outlineMesh = attachOutline(cucumberMesh, 0.022);

  // Small botanical stem nub at root (visible only in green botanical mode)
  const calyxMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.055, 0.085, 0.06, 12),
    stemMaterial
  );
  calyxMesh.rotation.x = Math.PI / 2;
  calyxMesh.position.set(0, 0, 0.02);
  calyxMesh.visible = colorMode === 'green';
  meshGroup.add(calyxMesh);

  const hitProxy = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.24, 0.7, 6, 10),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  hitProxy.rotation.x = Math.PI / 2;
  hitProxy.position.set(0, 0, 0.46);
  hitProxy.layers.set(1);
  hitProxy.userData.propSide = 'cucumber';
  meshGroup.add(hitProxy);

  // Clothed fabric bulge mounted on swingGroup (replaces exposed shaft when wearing bottoms)
  const bulgeGroup = new THREE.Group();
  bulgeGroup.position.set(0, 0.02, 0.04);
  bulgeGroup.visible = false;
  swingGroup.add(bulgeGroup);

  const bulgeMesh = new THREE.Mesh(createBulgeGeometry(), bulgeMaterial);
  bulgeMesh.castShadow = true;
  bulgeMesh.receiveShadow = true;
  bulgeMesh.userData.propSide = 'cucumber';
  bulgeGroup.add(bulgeMesh);
  const bulgeOutlineMesh = attachOutline(bulgeMesh, 0.02);

  const bulgeHitProxy = new THREE.Mesh(
    new THREE.SphereGeometry(0.32, 12, 10),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  bulgeHitProxy.position.set(0, -0.04, 0.08);
  bulgeHitProxy.layers.set(1);
  bulgeHitProxy.userData.propSide = 'cucumber';
  bulgeGroup.add(bulgeHitProxy);

  const gizmoGroup = new THREE.Group();
  const anchorDot = new THREE.Mesh(
    new THREE.SphereGeometry(0.048, 12, 10),
    new THREE.MeshBasicMaterial({
      color: 0xf59e0b,
      transparent: true,
      opacity: 0.95,
      depthTest: false,
    })
  );
  anchorDot.renderOrder = 10;
  gizmoGroup.add(anchorDot);

  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(0.13, 0.018, 10, 24),
    new THREE.MeshBasicMaterial({
      color: 0x10b981,
      transparent: true,
      opacity: 0.85,
      depthTest: false,
    })
  );
  ring.renderOrder = 9;
  gizmoGroup.add(ring);

  const coneGeo = new THREE.ConeGeometry(1, 1, 20, 1, true);
  coneGeo.translate(0, -0.5, 0);
  coneGeo.rotateX(-Math.PI / 2);
  const coneMesh = new THREE.Mesh(
    coneGeo,
    new THREE.MeshBasicMaterial({
      color: 0x10b981,
      wireframe: true,
      transparent: true,
      opacity: 0.45,
    })
  );
  coneMesh.renderOrder = 9;
  gizmoGroup.add(coneMesh);
  anchorGroup.add(gizmoGroup);

  const tetherGeo = new THREE.BufferGeometry().setFromPoints([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0, 0, 0),
  ]);
  const tetherLine = new THREE.Line(
    tetherGeo,
    new THREE.LineBasicMaterial({
      color: 0xf59e0b,
      transparent: true,
      opacity: 0.95,
      depthTest: false,
    })
  );
  tetherLine.renderOrder = 11;
  anchorGroup.add(tetherLine);

  const axisGeo = new THREE.BufferGeometry().setFromPoints([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0, 0, 1.05),
    new THREE.Vector3(0, 0.14, 1.05),
  ]);
  const axisNeedle = new THREE.Line(
    axisGeo,
    new THREE.LineBasicMaterial({
      color: 0x06b6d4,
      transparent: true,
      opacity: 0.95,
      depthTest: false,
    })
  );
  axisNeedle.renderOrder = 11;
  meshGroup.add(axisNeedle);

  return {
    anchorGroup,
    swingGroup,
    meshGroup,
    cucumberMesh,
    basePositions,
    outlineMesh,
    calyxMesh,
    bulgeGroup,
    bulgeMesh,
    bulgeOutlineMesh,
    bulgeHitProxy,
    gizmoGroup,
    coneMesh,
    tetherLine,
    axisNeedle,
    hitProxy,
  };
}

function createAccessoryReliefGroup(
  img: HTMLImageElement,
  targetSize: number,
  depth: number,
  maxAnisotropy: number,
  options: { faceBackward?: boolean; layerCount?: number } = {}
): THREE.Group {
  const group = new THREE.Group();
  const analyzed = analyzeImageCanvas(img);
  const b = analyzed.bounds;

  const cropCanvas = document.createElement('canvas');
  cropCanvas.width = b.w;
  cropCanvas.height = b.h;
  const ctx = cropCanvas.getContext('2d')!;
  ctx.drawImage(analyzed.canvas, b.x, b.y, b.w, b.h, 0, 0, b.w, b.h);

  const tex = new THREE.CanvasTexture(cropCanvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.userData.isAccessoryTexture = true;
  tex.needsUpdate = true;

  const aspect = b.w / Math.max(1, b.h);
  const planeW = aspect >= 1 ? targetSize : targetSize * aspect;
  const planeH = aspect >= 1 ? targetSize / aspect : targetSize;

  const frontMat = new THREE.MeshStandardMaterial({
    map: tex,
    alphaTest: 0.25,
    transparent: false,
    side: THREE.DoubleSide,
    roughness: 0.62,
    metalness: 0.08,
  });

  const rimMat = new THREE.MeshStandardMaterial({
    map: tex,
    color: new THREE.Color(analyzed.dominantHex).multiplyScalar(0.84),
    alphaTest: 0.35,
    transparent: false,
    side: THREE.DoubleSide,
    roughness: 0.72,
    metalness: 0.06,
  });

  const planeGeo = new THREE.PlaneGeometry(planeW, planeH);
  const layers = Math.max(2, options.layerCount ?? 5);
  for (let i = 0; i < layers; i++) {
    const t = i / (layers - 1) - 0.5;
    const isOuter = i === 0 || i === layers - 1;
    const mesh = new THREE.Mesh(planeGeo, isOuter ? frontMat : rimMat);
    mesh.position.z = t * depth;
    mesh.castShadow = i === layers - 1;
    mesh.receiveShadow = true;
    group.add(mesh);
  }

  if (options.faceBackward) {
    group.rotation.y = Math.PI;
  }

  return group;
}

function createSubRegionTexture(
  analyzedCanvas: HTMLCanvasElement,
  sx: number,
  sy: number,
  sw: number,
  sh: number,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = Math.max(8, Math.round(sw));
  c.height = Math.max(8, Math.round(sh));
  const ctx = c.getContext('2d')!;
  ctx.drawImage(analyzedCanvas, sx, sy, sw, sh, 0, 0, c.width, c.height);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.userData.isAccessoryTexture = true;
  tex.needsUpdate = true;
  return tex;
}

function hashString(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function makeSeededRng(seed: number): () => number {
  let s = seed || 123456789;
  return () => {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function rgbToHex(r: number, g: number, b: number): string {
  const toHex = (n: number) =>
    Math.max(0, Math.min(255, Math.round(n)))
      .toString(16)
      .padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

interface AnalyzedHairProfile {
  baseHex: string;
  shadowHex: string;
  highlightHex: string;
  puffiness: number;
  bottomDrop: number;
  spikiness: number;
}

function analyzeHairThumbnail(
  analyzedCanvas: HTMLCanvasElement,
  bounds: { x: number; y: number; w: number; h: number },
  fallbackHex: string
): AnalyzedHairProfile {
  const ctx = analyzedCanvas.getContext('2d');
  if (!ctx) {
    return {
      baseHex: fallbackHex,
      shadowHex: fallbackHex,
      highlightHex: fallbackHex,
      puffiness: 0.65,
      bottomDrop: 0.45,
      spikiness: 0.6,
    };
  }

  const w = analyzedCanvas.width;
  const h = analyzedCanvas.height;
  const data = ctx.getImageData(0, 0, w, h).data;

  const samples: Array<{ luma: number; r: number; g: number; b: number }> = [];
  let sidePixels = 0;
  let totalOpaque = 0;
  let lowerPixels = 0;
  let edgeTransitions = 0;

  const x0 = Math.max(0, Math.floor(bounds.x));
  const y0 = Math.max(0, Math.floor(bounds.y));
  const x1 = Math.min(w - 1, Math.ceil(bounds.x + bounds.w));
  const y1 = Math.min(h - 1, Math.ceil(bounds.y + bounds.h));
  const bw = Math.max(1, x1 - x0);
  const bh = Math.max(1, y1 - y0);

  for (let y = y0; y <= y1; y += 2) {
    let prevOpaque = false;
    for (let x = x0; x <= x1; x += 2) {
      const idx = (y * w + x) * 4;
      const a = data[idx + 3];
      const isOpaque = a >= 220;
      if (y < y0 + bh * 0.42 && isOpaque !== prevOpaque) {
        edgeTransitions++;
      }
      prevOpaque = isOpaque;
      if (!isOpaque) continue;

      totalOpaque++;
      const nx = (x - x0) / bw;
      const ny = (y - y0) / bh;
      if (nx < 0.22 || nx > 0.78) sidePixels++;
      if (ny > 0.72) lowerPixels++;

      if (ny >= 0.08 && ny <= 0.72 && nx >= 0.14 && nx <= 0.86) {
        const r = data[idx];
        const g = data[idx + 1];
        const b = data[idx + 2];
        const luma = 0.299 * r + 0.587 * g + 0.114 * b;
        samples.push({ luma, r, g, b });
      }
    }
  }

  samples.sort((a, b) => a.luma - b.luma);
  let baseHex = fallbackHex;
  let shadowHex = fallbackHex;
  let highlightHex = fallbackHex;

  if (samples.length >= 12) {
    // Use 30th percentile for rich true pigment (avoids washed-out specular rim highlights)
    const p12 = samples[Math.floor(samples.length * 0.12)];
    const p32 = samples[Math.floor(samples.length * 0.32)];
    const p72 = samples[Math.floor(samples.length * 0.72)];
    shadowHex = rgbToHex(p12.r * 0.85, p12.g * 0.85, p12.b * 0.85);
    baseHex = rgbToHex(p32.r, p32.g, p32.b);
    highlightHex = rgbToHex(
      Math.min(240, p72.r * 1.08 + 8),
      Math.min(240, p72.g * 1.08 + 8),
      Math.min(240, p72.b * 1.08 + 8)
    );
  }

  const sideRatio = totalOpaque > 0 ? sidePixels / totalOpaque : 0.28;
  const lowerRatio = totalOpaque > 0 ? lowerPixels / totalOpaque : 0.18;
  const aspect = bw / bh;

  const puffiness = THREE.MathUtils.clamp((sideRatio * 2.2 + Math.max(0, aspect - 0.9) * 0.6), 0.35, 1.0);
  const bottomDrop = THREE.MathUtils.clamp(lowerRatio * 2.4 + (1 / Math.max(0.65, aspect) - 0.8) * 0.45, 0.25, 1.0);
  const spikiness = THREE.MathUtils.clamp(edgeTransitions / Math.max(20, bh * 0.45), 0.35, 1.0);

  return { baseHex, shadowHex, highlightHex, puffiness, bottomDrop, spikiness };
}

function createHairStrandTexture(
  profile: AnalyzedHairProfile,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, profile.shadowHex);
  grad.addColorStop(0.55, profile.baseHex);
  grad.addColorStop(1, profile.highlightHex);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  // Crisp vertical lock/dread ribbing
  for (let x = 0; x < 256; x += 6) {
    ctx.fillStyle = (x / 6) % 2 === 0 ? profile.shadowHex : profile.highlightHex;
    ctx.globalAlpha = (x / 6) % 2 === 0 ? 0.32 : 0.14;
    ctx.fillRect(x, 0, 2, 256);
  }
  // Subtle horizontal dread twist notches
  ctx.globalAlpha = 0.16;
  ctx.fillStyle = profile.shadowHex;
  for (let y = 12; y < 256; y += 22) {
    ctx.fillRect(0, y, 256, 2);
  }
  ctx.globalAlpha = 1;

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAnisotropy;
  tex.userData.isAccessoryTexture = true;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Builds a volumetric 3D sculpted hair wrap (contoured scalp cap + 3D curved hair locks/dreads)
 * covering crown, hairline, sides, and back while keeping the eyes & face 100% unobstructed.
 */
function createSculptedHairAccessoryGroup(
  img: HTMLImageElement,
  maxAnisotropy: number,
  hairIndex: number,
  seedName = 'hair'
): THREE.Group {
  const group = new THREE.Group();
  const analyzed = analyzeImageCanvas(img);
  const profile = analyzeHairThumbnail(analyzed.canvas, analyzed.bounds, analyzed.dominantHex);
  const strandTex = createHairStrandTexture(profile, maxAnisotropy);
  const rng = makeSeededRng(hashString(`${seedName}:${hairIndex}`));

  const hairMat = new THREE.MeshStandardMaterial({
    map: strandTex,
    roughness: 0.84,
    metalness: 0.04,
  });

  // 1. Contoured 3D Scalp Shell centered at headMesh center (0, 0.64, 0)
  // Covers top (y: 0.94..1.30), back (z: -0.70..+0.05), and sides cleanly,
  // while recessing behind the face window (y < 0.94 && z > 0.25) so eyes/nose stay completely clear.
  const shellGeo = new THREE.SphereGeometry(0.66, 26, 18);
  const pos = shellGeo.attributes.position;
  const volBoost = 0.04 + profile.puffiness * 0.08;
  for (let i = 0; i < pos.count; i++) {
    let lx = pos.getX(i);
    let ly = pos.getY(i);
    let lz = pos.getZ(i);

    const worldY = 0.66 + ly;
    // Tuck only the lower front face window behind the face plane (z=0.58)
    if (lz > 0.14 && worldY < 0.96) {
      const faceWeight =
        smoothstep(0.96, 0.72, worldY) *
        smoothstep(0.54, 0.20, Math.abs(lx)) *
        smoothstep(0.14, 0.42, lz);
      lz = THREE.MathUtils.lerp(lz, 0.22, faceWeight);
      ly = THREE.MathUtils.lerp(ly, Math.max(ly, -0.2), faceWeight * 0.4);
    }

    // Organic sculpted hair ridge displacement
    const lockWave =
      1 +
      (0.05 + profile.spikiness * 0.04) *
        Math.sin(lx * 13 + lz * 9) *
        Math.cos(ly * 11 - lx * 7);
    lx *= (1.06 + volBoost) * lockWave;
    ly *= (0.98 + volBoost * 0.65) * lockWave;
    lz *= (1.03 + volBoost) * lockWave;

    pos.setXYZ(i, lx, ly, lz);
  }
  pos.needsUpdate = true;
  shellGeo.computeVertexNormals();

  const scalpShell = new THREE.Mesh(shellGeo, hairMat);
  scalpShell.position.set(0, 0.66 + hairIndex * 0.015, -0.02);
  scalpShell.castShadow = true;
  scalpShell.receiveShadow = true;
  group.add(scalpShell);

  // Helper to spawn a 3D curved, tapered hair lock / dreadlock mesh rooted at `origin` pointing along `dir`
  const addCurvedLock = (
    origin: THREE.Vector3,
    dir: THREE.Vector3,
    length: number,
    baseRadius: number,
    tipRadius: number,
    droopAmount: number
  ) => {
    const lockGeo = new THREE.CylinderGeometry(tipRadius, baseRadius, length, 7, 4);
    // Shift base of cylinder to y = 0, tip to y = length
    lockGeo.translate(0, length * 0.5, 0);
    const lpos = lockGeo.attributes.position;
    for (let i = 0; i < lpos.count; i++) {
      const py = lpos.getY(i);
      const t = py / Math.max(1e-4, length);
      // Natural downward gravity arch & slight organic dread twist along the strand
      const arch = droopAmount * t * t;
      const twist = Math.sin(t * Math.PI * 1.4) * baseRadius * 0.25;
      lpos.setXYZ(i, lpos.getX(i) + twist, py, lpos.getZ(i) + arch);
    }
    lpos.needsUpdate = true;
    lockGeo.computeVertexNormals();

    const lockMesh = new THREE.Mesh(lockGeo, hairMat);
    lockMesh.position.copy(origin);
    lockMesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
    lockMesh.castShadow = true;
    lockMesh.receiveShadow = true;
    group.add(lockMesh);
  };

  // 2. Crown / Top 3D Locks (fluffy top silhouette)
  const crownCount = 16;
  for (let i = 0; i < crownCount; i++) {
    const angle = (i / crownCount) * Math.PI * 2 + (rng() - 0.5) * 0.25;
    const ringR = 0.16 + rng() * 0.34;
    const ox = Math.cos(angle) * ringR;
    const oz = Math.sin(angle) * ringR - 0.04;
    const oy = 1.14 + (1 - ringR) * 0.14;
    const outX = Math.cos(angle) * (0.45 + rng() * 0.45);
    const outZ = Math.sin(angle) * (0.45 + rng() * 0.45) - 0.08;
    const dir = new THREE.Vector3(outX, 0.72 + rng() * 0.45, outZ);
    const len = 0.26 + profile.puffiness * 0.18 + rng() * 0.14;
    const rad = 0.11 + rng() * 0.05;
    addCurvedLock(new THREE.Vector3(ox, oy, oz), dir, len, rad, rad * 0.42, 0.12);
  }

  // 3. Forehead Hairline Bangs (strictly framed above y = 0.96 & flush to hairline so eyes are NEVER blocked)
  const bangCount = 9;
  for (let i = 0; i < bangCount; i++) {
    const t = i / (bangCount - 1) - 0.5; // -0.5 .. +0.5
    const ox = t * 0.96;
    const oy = 1.18 - Math.abs(t) * 0.06;
    const oz = 0.44 - Math.abs(t) * 0.14;
    const dir = new THREE.Vector3(t * 0.65 + (rng() - 0.5) * 0.12, -0.32, 0.36 + rng() * 0.12);
    const len = 0.16 + Math.abs(t) * 0.12 + rng() * 0.04;
    const rad = 0.09 + rng() * 0.025;
    addCurvedLock(new THREE.Vector3(ox, oy, oz), dir, len, rad, rad * 0.48, 0.03);
  }

  // 4. Left & Right Side Curtain Locks (frame outside cheeks |x| > 0.58 cleanly)
  const sidePerSide = 7;
  for (const side of [-1, 1] as const) {
    for (let i = 0; i < sidePerSide; i++) {
      const zFrac = i / (sidePerSide - 1); // 0 front temple .. 1 rear side
      const ox = side * (0.56 + rng() * 0.08);
      const oy = 0.92 + (1 - zFrac) * 0.14;
      const oz = 0.34 - zFrac * 0.78;
      const dir = new THREE.Vector3(side * (0.28 + rng() * 0.22), -0.92, (rng() - 0.5) * 0.22);
      const len = 0.46 + profile.bottomDrop * 0.48 + rng() * 0.16;
      const rad = 0.115 + rng() * 0.035;
      addCurvedLock(new THREE.Vector3(ox, oy, oz), dir, len, rad, rad * 0.5, 0.06);
    }
  }

  // 5. Back Skull Locks (full thick rear hair behind z = -0.55)
  const backCount = 14;
  for (let i = 0; i < backCount; i++) {
    const row = i < 7 ? 0 : 1;
    const colFrac = (i % 7) / 6 - 0.5;
    const ox = colFrac * 1.06 + (rng() - 0.5) * 0.08;
    const oy = row === 0 ? 1.08 : 0.76;
    const oz = row === 0 ? -0.54 : -0.62;
    const dir = new THREE.Vector3(colFrac * 0.28, -0.88, -0.34 - rng() * 0.18);
    const len = 0.52 + profile.bottomDrop * 0.52 + rng() * 0.18;
    const rad = 0.13 + rng() * 0.04;
    addCurvedLock(new THREE.Vector3(ox, oy, oz), dir, len, rad, rad * 0.52, 0.07);
  }

  return group;
}

/**
 * Curved 3D collar cylinder around the neck for neck accessories without a downloadable 3D mesh.
 */
function createCurvedNeckCollarGroup(
  img: HTMLImageElement,
  maxAnisotropy: number
): THREE.Group {
  const group = new THREE.Group();
  const analyzed = analyzeImageCanvas(img);
  const b = analyzed.bounds;

  const frontTex = createSubRegionTexture(
    analyzed.canvas,
    b.x,
    b.y,
    b.w,
    b.h,
    maxAnisotropy
  );

  // Open cylinder rotated so center of texture (u = 0.5) faces +Z (front of neck)
  const bandGeo = new THREE.CylinderGeometry(0.39, 0.44, 0.26, 28, 1, true);
  bandGeo.rotateY(-Math.PI / 2);
  const bandMat = new THREE.MeshStandardMaterial({
    map: frontTex,
    alphaTest: 0.2,
    side: THREE.DoubleSide,
    roughness: 0.58,
    metalness: 0.12,
  });
  const band = new THREE.Mesh(bandGeo, bandMat);
  band.castShadow = true;
  band.receiveShadow = true;
  group.add(band);

  return group;
}

/**
 * Creates a true 3D BufferGeometry mesh from parsed Roblox .mesh data and exact CFrame attachment.
 */
function createTrueRobloxMeshNode(
  asset: RobloxAvatarAsset,
  meshData: RobloxMeshData,
  texImg: HTMLImageElement | null,
  isDirectTex: boolean,
  maxAnisotropy: number
): THREE.Group {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(meshData.positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(meshData.uvs, 2));
  geo.setIndex(meshData.indices);

  let hasNonZeroNormal = false;
  for (let i = 0; i < Math.min(meshData.normals.length, 60); i++) {
    if (Math.abs(meshData.normals[i]) > 1e-4) {
      hasNonZeroNormal = true;
      break;
    }
  }
  if (hasNonZeroNormal && meshData.normals.length === meshData.positions.length) {
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(meshData.normals, 3));
  } else {
    geo.computeVertexNormals();
  }

  if (asset.meshScale) {
    const [sx, sy, sz] = asset.meshScale;
    geo.scale(sx || 1, sy || 1, sz || 1);
  }
  if (asset.meshOffset) {
    const [ox, oy, oz] = asset.meshOffset;
    if (ox || oy || oz) geo.translate(ox, oy, oz);
  }

  // Ensure neck collars clear the 0.30..0.34 radius neck cylinder cleanly
  if (asset.category === 'neckAccessory') {
    geo.scale(1.28, 1.12, 1.28);
  }

  let mat: THREE.MeshStandardMaterial;
  if (texImg && isDirectTex) {
    const tex = new THREE.CanvasTexture(texImg);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = maxAnisotropy;
    tex.userData.isAccessoryTexture = true;
    tex.needsUpdate = true;
    mat = new THREE.MeshStandardMaterial({
      map: tex,
      alphaTest: 0.15,
      side: THREE.DoubleSide,
      roughness: 0.56,
      metalness: 0.08,
    });
  } else if (texImg) {
    const analyzed = analyzeImageCanvas(texImg);
    mat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(analyzed.dominantHex),
      roughness: 0.58,
      metalness: 0.08,
      side: THREE.DoubleSide,
    });
  } else {
    mat = new THREE.MeshStandardMaterial({
      color: 0x334155,
      roughness: 0.6,
      metalness: 0.08,
      side: THREE.DoubleSide,
    });
  }

  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;

  // Apply inverted AttachmentPoint CFrame in Roblox space: Handle = RigAttachment * AttachmentPoint^-1
  // Skip WrapLayer dummy-height offsets (e.g. eyebrows/eyelashes whose MeshPart sits centered at origin)
  const att = asset.attachmentPoint;
  const isWrapFaceFeature =
    asset.category === 'eyebrowAccessory' || asset.category === 'eyelashAccessory';
  if (att && att.rotationMatrix.length === 9 && !isWrapFaceFeature) {
    const m = att.rotationMatrix;
    const [ax, ay, az] = att.position;
    if (Math.hypot(ax, ay, az) < 1.5) {
      const attMat = new THREE.Matrix4().set(
        m[0], m[1], m[2], ax,
        m[3], m[4], m[5], ay,
        m[6], m[7], m[8], az,
        0, 0, 0, 1
      );
      const invMat = attMat.invert();
      mesh.applyMatrix4(invMat);
    }
  }

  const wrapper = new THREE.Group();
  wrapper.add(mesh);
  return wrapper;
}

interface RigAccessoryAnchors {
  headCenterY: number;
  headTopY: number;
  neckPos: [number, number, number];
  bodyFrontPos: [number, number, number];
  bodyBackPos: [number, number, number];
  waistPos: [number, number, number];
  rightShoulderPos: [number, number, number];
  leftShoulderPos: [number, number, number];
  rightGripPos: [number, number, number];
}

const DEFAULT_RIG_ANCHORS: RigAccessoryAnchors = {
  headCenterY: 0.64,
  headTopY: 1.22,
  neckPos: [0, 1.04, 0],
  bodyFrontPos: [0, 0, 0.52],
  bodyBackPos: [0, 0, -0.52],
  waistPos: [0, -0.82, 0],
  rightShoulderPos: [0, 0, 0],
  leftShoulderPos: [0, 0, 0],
  rightGripPos: [0, -0.9, 0],
};

function resolveRobloxMountTarget(
  asset: RobloxAvatarAsset,
  targets: {
    headGroup: THREE.Group;
    torsoGroup: THREE.Group;
    leftShoulder: THREE.Group;
    rightShoulder: THREE.Group;
    leftElbow: THREE.Group;
    rightElbow: THREE.Group;
  },
  anchors: RigAccessoryAnchors = DEFAULT_RIG_ANCHORS
): { parent: THREE.Group; threeRigAttPos: [number, number, number]; handGrip?: boolean } {
  const attName = (asset.attachmentName ?? '').toLowerCase();
  const cat = asset.category;
  const hc = anchors.headCenterY;

  if (cat === 'eyebrowAccessory') {
    return { parent: targets.headGroup, threeRigAttPos: [0, hc + 0.15, 0.59] };
  }
  if (cat === 'eyelashAccessory') {
    return { parent: targets.headGroup, threeRigAttPos: [0, hc + 0.06, 0.59] };
  }
  if (attName.includes('hat') || attName.includes('hair')) {
    return { parent: targets.headGroup, threeRigAttPos: [0, anchors.headTopY, 0] };
  }
  if (attName.includes('facefront')) {
    return { parent: targets.headGroup, threeRigAttPos: [0, hc, 0.58] };
  }
  if (attName.includes('facecenter')) {
    return { parent: targets.headGroup, threeRigAttPos: [0, hc, 0] };
  }
  if (attName.includes('neck')) {
    return { parent: targets.torsoGroup, threeRigAttPos: anchors.neckPos };
  }
  if (attName.includes('bodyfront')) {
    return { parent: targets.torsoGroup, threeRigAttPos: anchors.bodyFrontPos };
  }
  if (attName.includes('bodyback')) {
    return { parent: targets.torsoGroup, threeRigAttPos: anchors.bodyBackPos };
  }
  if (attName.includes('waist')) {
    return { parent: targets.torsoGroup, threeRigAttPos: anchors.waistPos };
  }
  if (attName.includes('rightshoulder') || attName.includes('rightcollar')) {
    // In avatarBuilder, viewer's left (-X) is leftShoulder = Roblox anatomical Right Arm
    return { parent: targets.leftShoulder, threeRigAttPos: anchors.rightShoulderPos };
  }
  if (attName.includes('leftshoulder') || attName.includes('leftcollar')) {
    return { parent: targets.rightShoulder, threeRigAttPos: anchors.leftShoulderPos };
  }
  if (attName.includes('rightgrip') || cat === 'gear') {
    return { parent: targets.leftElbow, threeRigAttPos: anchors.rightGripPos, handGrip: true };
  }

  switch (cat) {
    case 'hat':
    case 'hair':
      return { parent: targets.headGroup, threeRigAttPos: [0, anchors.headTopY, 0] };
    case 'faceAccessory':
      return { parent: targets.headGroup, threeRigAttPos: [0, hc, 0.58] };
    case 'neckAccessory':
      return { parent: targets.torsoGroup, threeRigAttPos: anchors.neckPos };
    case 'frontAccessory':
      return { parent: targets.torsoGroup, threeRigAttPos: anchors.bodyFrontPos };
    case 'backAccessory':
      return { parent: targets.torsoGroup, threeRigAttPos: anchors.bodyBackPos };
    case 'waistAccessory':
      return { parent: targets.torsoGroup, threeRigAttPos: anchors.waistPos };
    case 'shoulderAccessory': {
      const lower = asset.name.toLowerCase();
      return lower.includes('left')
        ? { parent: targets.rightShoulder, threeRigAttPos: anchors.leftShoulderPos }
        : { parent: targets.leftShoulder, threeRigAttPos: anchors.rightShoulderPos };
    }
    default:
      return { parent: targets.torsoGroup, threeRigAttPos: [0, 0, 0] };
  }
}

function attachRobloxAccessories(
  config: StudioConfig,
  robloxImages: RobloxImageCache,
  robloxMeshes: RobloxMeshCache,
  maxAnisotropy: number,
  targets: {
    headGroup: THREE.Group;
    torsoGroup: THREE.Group;
    leftShoulder: THREE.Group;
    rightShoulder: THREE.Group;
    leftElbow: THREE.Group;
    rightElbow: THREE.Group;
  },
  anchors: RigAccessoryAnchors = DEFAULT_RIG_ANCHORS
): { hasGear: boolean } {
  const profile = config.robloxAvatar;
  if (!profile) return { hasGear: false };

  const accessoryAssets = profile.assets.filter((a): a is RobloxAvatarAsset =>
    ACCESSORY_CATEGORIES.includes(a.category)
  );

  let hatIndex = 0;
  let hairIndex = 0;
  let faceAccIndex = 0;
  let neckIndex = 0;
  let shoulderIndex = 0;
  let frontIndex = 0;
  let backIndex = 0;
  let waistIndex = 0;
  let gearIndex = 0;
  let hasGear = false;

  for (const asset of accessoryAssets) {
    if (asset.category === 'gear') hasGear = true;

    const { img, isDirectTexture } = resolveAssetImage(asset, robloxImages);
    const meshData = asset.meshAssetId ? robloxMeshes[asset.meshAssetId] : undefined;

    // Tier 1: True 3D Roblox .mesh + exact AttachmentPoint CFrame
    if (meshData) {
      const mount = resolveRobloxMountTarget(asset, targets, anchors);
      const meshNode = createTrueRobloxMeshNode(
        asset,
        meshData,
        img,
        isDirectTexture,
        maxAnisotropy
      );
      // Place pivot directly at the attachment point in Three.js rig space, then rotate from Roblox (-Z forward) to Three (+Z forward)
      const robloxPivot = new THREE.Group();
      robloxPivot.position.set(...mount.threeRigAttPos);
      robloxPivot.rotation.order = 'YXZ';
      robloxPivot.rotation.y = Math.PI;
      if (mount.handGrip) {
        // Tool Grip tilts local +Y handle upward/forward out of the fist
        robloxPivot.rotation.x = -Math.PI / 2;
      }
      robloxPivot.add(meshNode);
      mount.parent.add(robloxPivot);
      continue;
    }

    // Tier 2: Sculpted 3D thumbnail fallback when 3D mesh is unavailable (e.g. 401 creator UGC)
    if (!img) continue;

    if (asset.category === 'hat') {
      const node = createAccessoryReliefGroup(img, 1.38, 0.18, maxAnisotropy, { layerCount: 4 });
      node.position.set(0, anchors.headTopY + 0.16 + hatIndex * 0.24, 0.04);
      node.rotation.x = -0.14;
      targets.headGroup.add(node);
      hatIndex++;
    } else if (asset.category === 'hair') {
      const node = createSculptedHairAccessoryGroup(img, maxAnisotropy, hairIndex, asset.name);
      node.position.y = anchors.headCenterY - 0.64;
      targets.headGroup.add(node);
      hairIndex++;
    } else if (asset.category === 'faceAccessory') {
      const node = createAccessoryReliefGroup(img, 1.08, 0.06, maxAnisotropy, { layerCount: 3 });
      node.position.set(0, anchors.headCenterY, 0.62 + faceAccIndex * 0.04);
      targets.headGroup.add(node);
      faceAccIndex++;
    } else if (asset.category === 'eyebrowAccessory') {
      const node = createAccessoryReliefGroup(img, 0.88, 0.04, maxAnisotropy, { layerCount: 2 });
      node.position.set(0, anchors.headCenterY + 0.16, 0.60);
      targets.headGroup.add(node);
    } else if (asset.category === 'eyelashAccessory') {
      const node = createAccessoryReliefGroup(img, 0.88, 0.04, maxAnisotropy, { layerCount: 2 });
      node.position.set(0, anchors.headCenterY + 0.06, 0.60);
      targets.headGroup.add(node);
    } else if (asset.category === 'neckAccessory') {
      const node = createCurvedNeckCollarGroup(img, maxAnisotropy);
      node.position.set(
        anchors.neckPos[0],
        anchors.neckPos[1] + neckIndex * 0.05,
        anchors.neckPos[2]
      );
      targets.torsoGroup.add(node);
      neckIndex++;
    } else if (asset.category === 'shoulderAccessory') {
      const lower = asset.name.toLowerCase();
      // viewer's left (-armX) is leftShoulder = Roblox anatomical Right shoulder
      const useViewerRight =
        lower.includes('left') || (!lower.includes('right') && shoulderIndex % 2 === 1);
      const parent = useViewerRight ? targets.rightShoulder : targets.leftShoulder;
      const anchor = useViewerRight ? anchors.leftShoulderPos : anchors.rightShoulderPos;
      const node = createAccessoryReliefGroup(img, 0.82, 0.06, maxAnisotropy, { layerCount: 3 });
      node.position.set(
        anchor[0] + (useViewerRight ? 0.04 : -0.04),
        anchor[1] + 0.06,
        anchor[2] + 0.08
      );
      parent.add(node);
      shoulderIndex++;
    } else if (asset.category === 'frontAccessory') {
      const node = createAccessoryReliefGroup(img, 1.44, 0.08, maxAnisotropy, { layerCount: 3 });
      node.position.set(
        anchors.bodyFrontPos[0],
        anchors.bodyFrontPos[1] + 0.08,
        anchors.bodyFrontPos[2] + 0.04 + frontIndex * 0.05
      );
      targets.torsoGroup.add(node);
      frontIndex++;
    } else if (asset.category === 'backAccessory') {
      const node = createAccessoryReliefGroup(img, 2.05, 0.16, maxAnisotropy, {
        faceBackward: true,
        layerCount: 5,
      });
      node.position.set(
        anchors.bodyBackPos[0],
        anchors.bodyBackPos[1] + 0.18,
        anchors.bodyBackPos[2] - 0.08 - backIndex * 0.08
      );
      targets.torsoGroup.add(node);
      backIndex++;
    } else if (asset.category === 'waistAccessory') {
      const node = createAccessoryReliefGroup(img, 1.38, 0.12, maxAnisotropy, { layerCount: 4 });
      node.position.set(
        anchors.waistPos[0],
        anchors.waistPos[1],
        anchors.bodyFrontPos[2] + 0.05 + waistIndex * 0.05
      );
      targets.torsoGroup.add(node);
      waistIndex++;
    } else if (asset.category === 'gear') {
      const node = createAccessoryReliefGroup(img, 1.25, 0.1, maxAnisotropy, { layerCount: 4 });
      node.position.set(
        anchors.rightGripPos[0],
        anchors.rightGripPos[1] + 0.06,
        anchors.rightGripPos[2] + 0.36 + gearIndex * 0.08
      );
      node.rotation.set(-0.35, -Math.PI / 2, 0);
      targets.leftElbow.add(node);
      gearIndex++;
    }
  }

  return { hasGear };
}

function buildR15BodyGeometry(part: RobloxBodyPartData): THREE.BufferGeometry {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(part.mesh.positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(part.mesh.uvs, 2));
  geo.setIndex(part.mesh.indices);

  let hasNorm = false;
  for (let i = 0; i < Math.min(part.mesh.normals.length, 60); i++) {
    if (Math.abs(part.mesh.normals[i]) > 1e-4) {
      hasNorm = true;
      break;
    }
  }
  if (hasNorm && part.mesh.normals.length === part.mesh.positions.length) {
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(part.mesh.normals, 3));
  } else {
    geo.computeVertexNormals();
  }

  // Rotate from Roblox (-Z Forward) into Three.js (+Z Forward)
  geo.rotateY(Math.PI);
  geo.computeBoundingBox();
  return geo;
}

function flipR15Att(
  part: RobloxBodyPartData | undefined,
  attName: string,
  fallback: [number, number, number] = [0, 0, 0]
): THREE.Vector3 {
  const raw = part?.attachments?.[attName];
  if (!raw) return new THREE.Vector3(...fallback);
  return new THREE.Vector3(-raw[0], raw[1], -raw[2]);
}

function createAvatarHeadMesh(
  config: StudioConfig,
  skinMaterial: THREE.MeshStandardMaterial,
  headFaceMaterials: THREE.MeshStandardMaterial[],
  robloxImages: RobloxImageCache,
  robloxMeshes: RobloxMeshCache,
  maxAnisotropy: number
): THREE.Mesh {
  const dynamicHeadAsset = config.robloxAvatar?.assets.find((a) => a.category === 'dynamicHead');
  const dynMeshData = dynamicHeadAsset?.meshAssetId
    ? robloxMeshes[dynamicHeadAsset.meshAssetId]
    : undefined;

  if (dynMeshData && dynMeshData.positions.length > 0) {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(dynMeshData.positions, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(dynMeshData.uvs, 2));
    geo.setIndex(dynMeshData.indices);

    let hasNorm = false;
    for (let i = 0; i < Math.min(dynMeshData.normals.length, 60); i++) {
      if (Math.abs(dynMeshData.normals[i]) > 1e-4) {
        hasNorm = true;
        break;
      }
    }
    if (hasNorm && dynMeshData.normals.length === dynMeshData.positions.length) {
      geo.setAttribute('normal', new THREE.Float32BufferAttribute(dynMeshData.normals, 3));
    } else {
      geo.computeVertexNormals();
    }

    geo.rotateY(Math.PI);
    geo.computeBoundingBox();
    const bb = geo.boundingBox;
    if (bb) {
      const h = bb.max.y - bb.min.y;
      if (h > 0.1 && (h < 0.85 || h > 1.55)) {
        const s = 1.16 / h;
        geo.scale(s, s, s);
      }
      geo.center();
    }

    const { img: dynTexImg, isDirectTexture } = resolveAssetImage(dynamicHeadAsset, robloxImages);
    if (dynTexImg && isDirectTexture) {
      const c = document.createElement('canvas');
      c.width = Math.max(256, dynTexImg.naturalWidth || 256);
      c.height = Math.max(256, dynTexImg.naturalHeight || 256);
      const ctx = c.getContext('2d')!;
      ctx.fillStyle = config.robloxAvatar?.bodyColors.headColor ?? config.skinTone;
      ctx.fillRect(0, 0, c.width, c.height);
      ctx.drawImage(dynTexImg, 0, 0, c.width, c.height);

      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = maxAnisotropy;
      tex.userData.isAccessoryTexture = true;
      tex.needsUpdate = true;

      return new THREE.Mesh(
        geo,
        new THREE.MeshStandardMaterial({
          map: tex,
          roughness: 0.62,
          metalness: 0.02,
        })
      );
    }

    return new THREE.Mesh(geo, skinMaterial);
  }

  return new THREE.Mesh(createClassicHeadGeometry(), headFaceMaterials);
}

export function createAvatarRig(
  config: StudioConfig,
  textures: AvatarTextureBundle,
  robloxImages: RobloxImageCache = {},
  maxAnisotropy = 4,
  robloxMeshes: RobloxMeshCache = {},
  robloxBodyBundle: RobloxBodyBundle | null = null,
  robloxObjModel: THREE.Group | null = null
): AvatarRigHandles {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const colors = config.robloxAvatar?.bodyColors;
  const skinMaterial = new THREE.MeshStandardMaterial({
    color: new THREE.Color(colors?.headColor ?? config.skinTone),
    roughness: 0.62,
    metalness: 0.02,
  });
  const leftArmSkinMaterial = new THREE.MeshStandardMaterial({
    color: new THREE.Color(colors?.leftArmColor ?? config.skinTone),
    roughness: 0.62,
    metalness: 0.02,
  });
  const rightArmSkinMaterial = new THREE.MeshStandardMaterial({
    color: new THREE.Color(colors?.rightArmColor ?? config.skinTone),
    roughness: 0.62,
    metalness: 0.02,
  });

  const hairColorHex = config.hairColor || (config.hairStyle === 'bacon' ? '#7c4322' : '#241814');
  const hairMaterial = new THREE.MeshStandardMaterial({
    color: new THREE.Color(hairColorHex),
    roughness: 0.68,
    metalness: 0.04,
    side: THREE.DoubleSide,
  });

  const outlineMaterial = new THREE.MeshBasicMaterial({
    color: 0x0f172a,
    side: THREE.BackSide,
  });
  const outlineMeshes: THREE.Mesh[] = [];
  const attachOutline = (mesh: THREE.Mesh, thickness = 0.028): THREE.Mesh => {
    const ol = createOutlineMesh(mesh.geometry, thickness, outlineMaterial);
    ol.visible = config.showOutline;
    mesh.add(ol);
    outlineMeshes.push(ol);
    return ol;
  };

  const skirtMaterial = new THREE.MeshStandardMaterial({
    color: new THREE.Color(config.bottomBgColor || '#18181b'),
    roughness: 0.78,
    metalness: 0.02,
    side: THREE.DoubleSide,
  });

  const headFaceMaterials = [
    skinMaterial,
    skinMaterial,
    skinMaterial,
    skinMaterial,
    new THREE.MeshStandardMaterial({ map: textures.faceTex, roughness: 0.62, metalness: 0.02 }),
    skinMaterial,
  ];

  const hasImportedObjModel = Boolean(robloxObjModel && config.robloxAvatar?.model3d);
  const r15Parts = robloxBodyBundle?.parts;
  const hasOfficialR15Body =
    !hasImportedObjModel &&
    config.bodyType !== 'blocky' &&
    config.bodyType !== 'womanBlocky' &&
    config.bodyType !== 'woman' &&
    Boolean(
      r15Parts?.UpperTorso &&
        r15Parts?.LowerTorso &&
        r15Parts?.LeftUpperArm &&
        r15Parts?.RightUpperArm &&
        r15Parts?.LeftUpperLeg &&
        r15Parts?.RightUpperLeg
    );

  let torsoGroup: THREE.Group;
  let torsoMesh: THREE.Mesh;
  let softBodyTorso: SoftBodyTorsoMeshBundle | undefined;
  let waistBeltMesh: THREE.Mesh;
  let skirtMesh: THREE.Mesh;
  let headGroup: THREE.Group;
  let hairGroup: THREE.Group;
  let leftArm: { shoulder: THREE.Group; elbow: THREE.Group };
  let rightArm: { shoulder: THREE.Group; elbow: THREE.Group };
  let leftLeg: { hip: THREE.Group; knee: THREE.Group };
  let rightLeg: { hip: THREE.Group; knee: THREE.Group };
  let propBounds: AvatarRigHandles['propBounds'];
  let accessoryAnchors: RigAccessoryAnchors = DEFAULT_RIG_ANCHORS;
  let clothingMetrics: ClothingAnchorMetrics = {
    waistY: -0.94,
    waistZ: 0,
    torsoW: 1.92,
    torsoH: 2.0,
    torsoCenterY: 0,
    torsoD: 1.02,
    showChest: config.showChest,
    chestScale: config.scale,
    collarPos: [0, 0.95, 0],
    backNeckPos: [0, 0.85, -0.45],
    chestFrontZ: 0.51,
    headCenterY: 0.64,
    headRadius: 0.58,
    leftHipThighPos: [0, -0.42, 0],
    rightHipThighPos: [0, -0.42, 0],
    thighRadius: 0.55,
    leftKneeFootBottomY: -1.0,
    rightKneeFootBottomY: -1.0,
    leftCalfCenterY: -0.52,
    rightCalfCenterY: -0.52,
    footWidth: 0.96,
    footDepth: 0.98,
    calfRadius: 0.52,
    leftElbowForearmY: -0.45,
    rightElbowForearmY: -0.45,
    forearmRadius: 0.45,
  };

  if (hasImportedObjModel && robloxObjModel) {
    // Official Roblox avatar-3d OBJ+MTL model path
    const objWrapper = new THREE.Group();
    const objClone = robloxObjModel.clone();
    objClone.rotation.y = Math.PI;
    objClone.updateMatrixWorld(true);

    const rawBox = new THREE.Box3().setFromObject(objClone);
    const rawSize = new THREE.Vector3();
    const rawCenter = new THREE.Vector3();
    rawBox.getSize(rawSize);
    rawBox.getCenter(rawCenter);

    const targetHeight = 5.1;
    const normScale = rawSize.y > 0.05 ? targetHeight / rawSize.y : 1;
    objClone.scale.setScalar(normScale);
    objClone.position.set(
      -rawCenter.x * normScale,
      -rawBox.min.y * normScale,
      -rawCenter.z * normScale
    );
    objWrapper.updateMatrixWorld(true);

    const worldTorsoY = targetHeight * 0.58;
    torsoGroup = new THREE.Group();
    torsoGroup.position.set(0, worldTorsoY, 0);
    bodyGroup.add(torsoGroup);

    objClone.position.y -= worldTorsoY;
    objWrapper.add(objClone);
    torsoGroup.add(objWrapper);

    // Measure chest front Z & torso width directly from normalized OBJ vertices
    let chestFrontZ = 0.48;
    let chestHalfW = 0.85;
    let firstMesh: THREE.Mesh | null = null;
    torsoGroup.updateMatrixWorld(true);
    const tmpVec = new THREE.Vector3();
    objClone.traverse((child) => {
      if (child instanceof THREE.Mesh) {
        child.userData.sharedCachedMesh = true;
        if (!firstMesh) firstMesh = child;
        attachOutline(child, 0.022 / normScale);

        const pos = child.geometry.attributes.position;
        if (pos) {
          for (let i = 0; i < pos.count; i += 2) {
            tmpVec.fromBufferAttribute(pos, i).applyMatrix4(child.matrixWorld);
            if (tmpVec.y > 2.55 && tmpVec.y < 3.55 && Math.abs(tmpVec.x) < 1.05) {
              if (tmpVec.z > chestFrontZ && tmpVec.z < 1.2) chestFrontZ = tmpVec.z;
              if (Math.abs(tmpVec.x) > chestHalfW && Math.abs(tmpVec.x) < 1.1) {
                chestHalfW = Math.abs(tmpVec.x);
              }
            }
          }
        }
      }
    });

    torsoMesh = firstMesh ?? new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.1), skinMaterial);
    waistBeltMesh = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.1), skinMaterial);
    waistBeltMesh.visible = false;
    torsoGroup.add(waistBeltMesh);

    skirtMesh = new THREE.Mesh(createSkaterSkirtGeometry(), skirtMaterial);
    skirtMesh.position.set(0, -0.92, 0);
    skirtMesh.visible = false;
    torsoGroup.add(skirtMesh);

    headGroup = new THREE.Group();
    headGroup.position.set(0, 1.0, 0);
    torsoGroup.add(headGroup);
    hairGroup = new THREE.Group();
    headGroup.add(hairGroup);

    const makePivot = (x: number, y: number) => {
      const a = new THREE.Group();
      a.position.set(x, y, 0);
      const b = new THREE.Group();
      a.add(b);
      return { a, b };
    };
    const la = makePivot(-1.3, 0.9);
    const ra = makePivot(1.3, 0.9);
    torsoGroup.add(la.a, ra.a);
    leftArm = { shoulder: la.a, elbow: la.b };
    rightArm = { shoulder: ra.a, elbow: ra.b };

    const ll = makePivot(-0.5, 2.0);
    const rl = makePivot(0.5, 2.0);
    bodyGroup.add(ll.a, rl.a);
    leftLeg = { hip: ll.a, knee: ll.b };
    rightLeg = { hip: rl.a, knee: rl.b };

    const torsoW = THREE.MathUtils.clamp(chestHalfW * 2, 1.25, 2.1);
    const clampedChestZ = THREE.MathUtils.clamp(chestFrontZ, 0.36, 0.72);
    propBounds = {
      torsoW,
      torsoH: 1.9,
      torsoCenterY: 0,
      chestFrontZ: clampedChestZ,
      chestYOffset: -0.02,
      chestXScale: THREE.MathUtils.clamp(torsoW / 1.92, 0.68, 1.12),
      propScaleFactor: THREE.MathUtils.clamp(torsoW / 1.82, 0.8, 1.08),
      pelvisY: -0.94,
      pelvisZ: THREE.MathUtils.clamp(chestFrontZ * 0.84, 0.34, 0.56),
      pelvisBackY: -0.78,
      pelvisBackZ: -THREE.MathUtils.clamp(chestFrontZ * 0.72, 0.28, 0.48),
      worldTorsoY,
    };
    clothingMetrics = {
      ...clothingMetrics,
      waistY: -0.88,
      torsoW,
      torsoH: 1.9,
      torsoCenterY: 0,
      torsoD: clampedChestZ * 1.9,
      collarPos: [0, 0.94, 0],
      backNeckPos: [0, 0.84, -clampedChestZ * 0.88],
      chestFrontZ: clampedChestZ,
    };
  } else if (hasOfficialR15Body && r15Parts) {
    const upperTorsoPart = r15Parts.UpperTorso;
    const lowerTorsoPart = r15Parts.LowerTorso;

    const isSheerLegwear = config.legwear === 'sheerStockings';
    const isSheerInnerTop =
      config.shirtPreset === 'meshTop' || config.shirtPreset === 'sheerBabydoll';
    const isSheerOuter = config.outerwearPreset === 'sheerBabydoll';
    const showLegwearShell = config.legwear !== 'none' || config.bottomPreset === 'shorts';
    const showOuterwearShell = Boolean(
      textures.r15OuterTorsoTex && textures.r15OuterLeftArmTex && textures.r15OuterRightArmTex
    );

    const makeLayerMat = (
      map: THREE.Texture,
      roughness: number,
      layerOrder: number,
      isTranslucent = false,
      alphaCutout = 0.35
    ) =>
      new THREE.MeshStandardMaterial({
        map,
        roughness,
        metalness: 0.02,
        side: THREE.DoubleSide,
        transparent: isTranslucent,
        depthWrite: !isTranslucent,
        alphaTest: isTranslucent ? 0.02 : alphaCutout,
        polygonOffset: true,
        polygonOffsetFactor: -layerOrder,
        polygonOffsetUnits: -layerOrder,
      });

    // Base bare skin underbody materials
    const r15TorsoMat = new THREE.MeshStandardMaterial({
      map: textures.r15TorsoTex,
      roughness: 0.68,
      metalness: 0.02,
    });
    // Viewer's Left = Roblox anatomical Right Arm/Leg; Viewer's Right = Roblox anatomical Left Arm/Leg
    const r15ViewerLeftArmMat = new THREE.MeshStandardMaterial({
      map: textures.r15RightArmTex,
      roughness: 0.68,
      metalness: 0.02,
    });
    const r15ViewerRightArmMat = new THREE.MeshStandardMaterial({
      map: textures.r15LeftArmTex,
      roughness: 0.68,
      metalness: 0.02,
    });
    const r15ViewerLeftLegMat = new THREE.MeshStandardMaterial({
      map: textures.r15RightLegTex,
      roughness: 0.68,
      metalness: 0.02,
    });
    const r15ViewerRightLegMat = new THREE.MeshStandardMaterial({
      map: textures.r15LeftLegTex,
      roughness: 0.68,
      metalness: 0.02,
    });

    // Layered clothing materials (Layer 1 Legwear -> Layer 2 Base Top -> Layer 3 Bottoms -> Layer 4 Outerwear)
    const r15ViewerLeftLegwearMat = makeLayerMat(
      textures.r15LegwearRightLegTex,
      0.82,
      1,
      isSheerLegwear,
      0.25
    );
    const r15ViewerRightLegwearMat = makeLayerMat(
      textures.r15LegwearLeftLegTex,
      0.82,
      1,
      isSheerLegwear,
      0.25
    );
    const r15TopTorsoMat = makeLayerMat(
      textures.r15TopTorsoTex,
      isSheerInnerTop ? 0.62 : 0.84,
      2,
      isSheerInnerTop,
      0.35
    );
    const r15TopViewerLeftArmMat = makeLayerMat(
      textures.r15TopRightArmTex,
      isSheerInnerTop ? 0.62 : 0.82,
      2,
      isSheerInnerTop,
      0.35
    );
    const r15TopViewerRightArmMat = makeLayerMat(
      textures.r15TopLeftArmTex,
      isSheerInnerTop ? 0.62 : 0.82,
      2,
      isSheerInnerTop,
      0.35
    );
    const r15BottomsPelvisMat = makeLayerMat(textures.r15BottomsPelvisTex, 0.85, 3, false, 0.35);
    const r15ViewerLeftBottomsMat = makeLayerMat(
      textures.r15BottomsRightLegTex,
      0.85,
      3,
      false,
      0.35
    );
    const r15ViewerRightBottomsMat = makeLayerMat(
      textures.r15BottomsLeftLegTex,
      0.85,
      3,
      false,
      0.35
    );
    const r15OuterTorsoMat = showOuterwearShell
      ? makeLayerMat(textures.r15OuterTorsoTex!, isSheerOuter ? 0.56 : 0.86, 4, isSheerOuter, 0.35)
      : null;
    const r15OuterViewerLeftArmMat = showOuterwearShell
      ? makeLayerMat(textures.r15OuterRightArmTex!, isSheerOuter ? 0.56 : 0.84, 4, isSheerOuter, 0.35)
      : null;
    const r15OuterViewerRightArmMat = showOuterwearShell
      ? makeLayerMat(textures.r15OuterLeftArmTex!, isSheerOuter ? 0.56 : 0.84, 4, isSheerOuter, 0.35)
      : null;

    const addR15Shell = (
      parent: THREE.Object3D,
      baseMesh: THREE.Mesh,
      sourceGeo: THREE.BufferGeometry,
      offset: number,
      mat: THREE.Material,
      renderOrder: number,
      clampBottom = false,
      castShadow = true
    ) => {
      const shell = new THREE.Mesh(createInflatedShellGeometry(sourceGeo, offset, clampBottom), mat);
      shell.position.copy(baseMesh.position);
      shell.renderOrder = renderOrder;
      shell.castShadow = castShadow;
      shell.receiveShadow = true;
      parent.add(shell);
    };

    const upperWaistAtt = flipR15Att(upperTorsoPart, 'WaistRigAttachment');
    const lowerWaistAtt = flipR15Att(lowerTorsoPart, 'WaistRigAttachment');
    const lowerTorsoOffset = upperWaistAtt.clone().sub(lowerWaistAtt);

    const buildR15LegChain = (
      sideName: 'Left' | 'Right',
      legMat: THREE.MeshStandardMaterial,
      legwearMat: THREE.MeshStandardMaterial,
      bottomsMat: THREE.MeshStandardMaterial
    ) => {
      const upperLegPart = r15Parts[`${sideName}UpperLeg`];
      const lowerLegPart = r15Parts[`${sideName}LowerLeg`];
      const footPart = r15Parts[`${sideName}Foot`];

      const torsoHipAtt = flipR15Att(lowerTorsoPart, `${sideName}HipRigAttachment`);
      const legHipAtt = flipR15Att(upperLegPart, `${sideName}HipRigAttachment`);
      const legKneeAtt = flipR15Att(upperLegPart, `${sideName}KneeRigAttachment`);

      const hip = new THREE.Group();
      hip.position.copy(lowerTorsoOffset).add(torsoHipAtt);

      const upperGeo = buildR15BodyGeometry(upperLegPart);
      const upperMesh = new THREE.Mesh(upperGeo, legMat);
      upperMesh.position.copy(legHipAtt).multiplyScalar(-1);
      upperMesh.castShadow = true;
      upperMesh.receiveShadow = true;
      hip.add(upperMesh);
      attachOutline(upperMesh, 0.024);

      if (showLegwearShell) {
        addR15Shell(hip, upperMesh, upperGeo, 0.02, legwearMat, 1, false, !isSheerLegwear);
      }
      addR15Shell(hip, upperMesh, upperGeo, 0.052, bottomsMat, 3, false, true);

      const knee = new THREE.Group();
      knee.position.copy(legKneeAtt).sub(legHipAtt);
      hip.add(knee);

      let lowestY = knee.position.y;
      let lowestInKnee = -0.75;
      let calfCenterInKnee = -0.38;
      let footW = 0.78;
      let footD = 0.9;
      let calfR = 0.36;
      const upperLegSize = upperLegPart.size ?? [0.82, 1.0, 0.82];
      const thighRadius = Math.max(0.32, upperLegSize[0] * 0.52);

      if (lowerLegPart) {
        const lowerKneeAtt = flipR15Att(lowerLegPart, `${sideName}KneeRigAttachment`);
        const lowerAnkleAtt = flipR15Att(lowerLegPart, `${sideName}AnkleRigAttachment`);
        const lowerLegSize = lowerLegPart.size ?? [0.72, 0.9, 0.74];
        calfR = Math.max(0.3, lowerLegSize[0] * 0.48);

        const lowerGeo = buildR15BodyGeometry(lowerLegPart);
        const lowerMesh = new THREE.Mesh(lowerGeo, legMat);
        lowerMesh.position.copy(lowerKneeAtt).multiplyScalar(-1);
        lowerMesh.castShadow = true;
        lowerMesh.receiveShadow = true;
        knee.add(lowerMesh);
        attachOutline(lowerMesh, 0.024);

        if (showLegwearShell) {
          addR15Shell(knee, lowerMesh, lowerGeo, 0.02, legwearMat, 1, false, !isSheerLegwear);
        }
        addR15Shell(knee, lowerMesh, lowerGeo, 0.052, bottomsMat, 3, false, true);

        const lowerBoxMinY = lowerGeo.boundingBox?.min.y ?? -0.5;
        calfCenterInKnee = lowerMesh.position.y;
        lowestInKnee = lowerMesh.position.y + lowerBoxMinY;
        lowestY = Math.min(lowestY, knee.position.y + lowestInKnee);

        if (footPart) {
          const footAnkleAtt = flipR15Att(footPart, `${sideName}AnkleRigAttachment`);
          const footGeo = buildR15BodyGeometry(footPart);
          const footMesh = new THREE.Mesh(footGeo, legMat);
          footMesh.position
            .copy(lowerAnkleAtt)
            .sub(lowerKneeAtt)
            .sub(footAnkleAtt);
          footMesh.castShadow = true;
          footMesh.receiveShadow = true;
          knee.add(footMesh);
          attachOutline(footMesh, 0.024);

          if (showLegwearShell) {
            addR15Shell(knee, footMesh, footGeo, 0.02, legwearMat, 1, true, !isSheerLegwear);
          }
          addR15Shell(knee, footMesh, footGeo, 0.052, bottomsMat, 3, true, true);

          const footMinY = footGeo.boundingBox?.min.y ?? -0.25;
          const fSize = footPart.size ?? [0.76, 0.32, 0.88];
          footW = fSize[0];
          footD = fSize[2];
          lowestInKnee = Math.min(lowestInKnee, footMesh.position.y + footMinY);
          lowestY = Math.min(lowestY, knee.position.y + lowestInKnee);
        }
      }

      const restMinY = hip.position.y + lowestY;
      return {
        hip,
        knee,
        restMinY,
        lowestInKnee,
        calfCenterInKnee,
        footW,
        footD,
        calfR,
        thighPosY: -legHipAtt.y - upperLegSize[1] * 0.14,
        thighRadius,
      };
    };

    // Viewer's Left = Roblox Right leg; Viewer's Right = Roblox Left leg
    const viewerLeftLegBuilt = buildR15LegChain(
      'Right',
      r15ViewerLeftLegMat,
      r15ViewerLeftLegwearMat,
      r15ViewerLeftBottomsMat
    );
    const viewerRightLegBuilt = buildR15LegChain(
      'Left',
      r15ViewerRightLegMat,
      r15ViewerRightLegwearMat,
      r15ViewerRightBottomsMat
    );

    const minFootRelativeY = Math.min(viewerLeftLegBuilt.restMinY, viewerRightLegBuilt.restMinY);
    const worldTorsoY = -minFootRelativeY;

    viewerLeftLegBuilt.hip.position.y += worldTorsoY;
    viewerRightLegBuilt.hip.position.y += worldTorsoY;
    bodyGroup.add(viewerLeftLegBuilt.hip);
    bodyGroup.add(viewerRightLegBuilt.hip);
    leftLeg = { hip: viewerLeftLegBuilt.hip, knee: viewerLeftLegBuilt.knee };
    rightLeg = { hip: viewerRightLegBuilt.hip, knee: viewerRightLegBuilt.knee };

    torsoGroup = new THREE.Group();
    torsoGroup.position.set(0, worldTorsoY, 0);
    bodyGroup.add(torsoGroup);

    const upperTorsoGeo = buildR15BodyGeometry(upperTorsoPart);
    torsoMesh = new THREE.Mesh(upperTorsoGeo, r15TorsoMat);
    torsoMesh.castShadow = true;
    torsoMesh.receiveShadow = true;
    torsoGroup.add(torsoMesh);
    attachOutline(torsoMesh, 0.025);

    addR15Shell(
      torsoGroup,
      torsoMesh,
      upperTorsoGeo,
      0.036,
      r15TopTorsoMat,
      2,
      false,
      !isSheerInnerTop
    );
    if (r15OuterTorsoMat) {
      addR15Shell(
        torsoGroup,
        torsoMesh,
        upperTorsoGeo,
        0.072,
        r15OuterTorsoMat,
        4,
        false,
        !isSheerOuter
      );
    }

    const lowerTorsoGeo = buildR15BodyGeometry(lowerTorsoPart);
    const lowerTorsoMesh = new THREE.Mesh(lowerTorsoGeo, r15TorsoMat);
    lowerTorsoMesh.position.copy(lowerTorsoOffset);
    lowerTorsoMesh.castShadow = true;
    lowerTorsoMesh.receiveShadow = true;
    torsoGroup.add(lowerTorsoMesh);
    attachOutline(lowerTorsoMesh, 0.025);

    addR15Shell(
      torsoGroup,
      lowerTorsoMesh,
      lowerTorsoGeo,
      0.052,
      r15BottomsPelvisMat,
      3,
      false,
      true
    );

    waistBeltMesh = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.1), skinMaterial);
    waistBeltMesh.visible = false;
    torsoGroup.add(waistBeltMesh);

    const lowerSize = lowerTorsoPart.size ?? [1.32, 0.42, 0.72];
    const upperSize = upperTorsoPart.size ?? [1.3, 1.7, 0.84];
    const upperBbox = upperTorsoGeo.boundingBox;
    const lowerBbox = lowerTorsoGeo.boundingBox;

    // Measure actual chest front Z & width around chest region (y: -0.25 .. +0.45)
    const utPos = upperTorsoGeo.attributes.position;
    let chestFrontZ = upperBbox?.max.z ?? upperSize[2] * 0.5;
    let chestHalfW = upperSize[0] * 0.5;
    let sampledChestZ = 0;
    let sampledChestW = 0;
    for (let i = 0; i < utPos.count; i++) {
      const vx = utPos.getX(i);
      const vy = utPos.getY(i);
      const vz = utPos.getZ(i);
      if (vy > -0.22 && vy < 0.44) {
        if (vz > sampledChestZ) sampledChestZ = vz;
        if (Math.abs(vx) > sampledChestW) sampledChestW = Math.abs(vx);
      }
    }
    if (sampledChestZ > 0.15) chestFrontZ = sampledChestZ;
    if (sampledChestW > 0.3) chestHalfW = sampledChestW;

    const torsoW = chestHalfW * 2;
    const lowerMinY = lowerTorsoOffset.y + (lowerBbox?.min.y ?? -lowerSize[1] * 0.5);
    const upperMaxY = upperBbox?.max.y ?? upperSize[1] * 0.5;
    const torsoH = Math.max(1.4, upperMaxY - lowerMinY);

    skirtMesh = new THREE.Mesh(createSkaterSkirtGeometry(), skirtMaterial);
    skirtMesh.position.set(0, lowerTorsoOffset.y + (lowerSize[1] * 0.32), lowerTorsoOffset.z);
    skirtMesh.visible = false;
    torsoGroup.add(skirtMesh);

    // Head mounted cleanly on NeckRigAttachment
    const neckAtt = flipR15Att(upperTorsoPart, 'NeckRigAttachment', [0, 0.75, 0]);
    headGroup = new THREE.Group();
    headGroup.position.copy(neckAtt);
    torsoGroup.add(headGroup);

    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.31, 0.22, 18), skinMaterial);
    neck.position.set(0, 0.05, 0);
    headGroup.add(neck);

    const headCenterY = 0.60;
    const headMesh = createAvatarHeadMesh(
      config,
      skinMaterial,
      headFaceMaterials,
      robloxImages,
      robloxMeshes,
      maxAnisotropy
    );
    headMesh.position.set(0, headCenterY, 0);
    headMesh.castShadow = true;
    headMesh.receiveShadow = true;
    headGroup.add(headMesh);
    attachOutline(headMesh, 0.026);

    hairGroup = buildHairMeshGroup(
      config.hairStyle,
      hairMaterial,
      config.accessoryColor,
      attachOutline
    );
    hairGroup.position.set(0, headCenterY, 0);
    headGroup.add(hairGroup);

    const buildR15ArmChain = (
      sideName: 'Left' | 'Right',
      armMat: THREE.MeshStandardMaterial,
      topArmMat: THREE.MeshStandardMaterial,
      outerArmMat: THREE.MeshStandardMaterial | null
    ) => {
      const upperArmPart = r15Parts[`${sideName}UpperArm`];
      const lowerArmPart = r15Parts[`${sideName}LowerArm`];
      const handPart = r15Parts[`${sideName}Hand`];

      const torsoShoulderAtt = flipR15Att(upperTorsoPart, `${sideName}ShoulderRigAttachment`);
      const armShoulderAtt = flipR15Att(upperArmPart, `${sideName}ShoulderRigAttachment`);
      const armElbowAtt = flipR15Att(upperArmPart, `${sideName}ElbowRigAttachment`);

      const shoulder = new THREE.Group();
      shoulder.position.copy(torsoShoulderAtt);
      torsoGroup.add(shoulder);

      const upperGeo = buildR15BodyGeometry(upperArmPart);
      const upperMesh = new THREE.Mesh(upperGeo, armMat);
      upperMesh.position.copy(armShoulderAtt).multiplyScalar(-1);
      upperMesh.castShadow = true;
      upperMesh.receiveShadow = true;
      shoulder.add(upperMesh);
      attachOutline(upperMesh, 0.024);

      addR15Shell(shoulder, upperMesh, upperGeo, 0.036, topArmMat, 2, false, !isSheerInnerTop);
      if (outerArmMat) {
        addR15Shell(shoulder, upperMesh, upperGeo, 0.072, outerArmMat, 4, false, !isSheerOuter);
      }

      const elbow = new THREE.Group();
      elbow.position.copy(armElbowAtt).sub(armShoulderAtt);
      shoulder.add(elbow);

      let gripInElbow: [number, number, number] = [0, -0.7, 0];
      if (lowerArmPart) {
        const lowerElbowAtt = flipR15Att(lowerArmPart, `${sideName}ElbowRigAttachment`);
        const lowerWristAtt = flipR15Att(lowerArmPart, `${sideName}WristRigAttachment`);

        const lowerGeo = buildR15BodyGeometry(lowerArmPart);
        const lowerMesh = new THREE.Mesh(lowerGeo, armMat);
        lowerMesh.position.copy(lowerElbowAtt).multiplyScalar(-1);
        lowerMesh.castShadow = true;
        lowerMesh.receiveShadow = true;
        elbow.add(lowerMesh);
        attachOutline(lowerMesh, 0.024);

        addR15Shell(elbow, lowerMesh, lowerGeo, 0.036, topArmMat, 2, false, !isSheerInnerTop);
        if (outerArmMat) {
          addR15Shell(elbow, lowerMesh, lowerGeo, 0.072, outerArmMat, 4, false, !isSheerOuter);
        }

        if (handPart) {
          const handWristAtt = flipR15Att(handPart, `${sideName}WristRigAttachment`);
          const handGripAtt = flipR15Att(handPart, `${sideName}GripAttachment`, [0, -0.1, 0.25]);
          const handOffset = lowerWristAtt.clone().sub(lowerElbowAtt).sub(handWristAtt);

          const handGeo = buildR15BodyGeometry(handPart);
          const handMesh = new THREE.Mesh(handGeo, armMat);
          handMesh.position.copy(handOffset);
          handMesh.castShadow = true;
          handMesh.receiveShadow = true;
          elbow.add(handMesh);
          attachOutline(handMesh, 0.022);

          gripInElbow = [
            handOffset.x + handGripAtt.x,
            handOffset.y + handGripAtt.y,
            handOffset.z + handGripAtt.z,
          ];
        }
      }

      const shoulderAccAtt = flipR15Att(upperArmPart, `${sideName}ShoulderAttachment`, [0, 0.3, 0]);
      const shoulderAccInShoulder: [number, number, number] = [
        shoulderAccAtt.x - armShoulderAtt.x,
        shoulderAccAtt.y - armShoulderAtt.y,
        shoulderAccAtt.z - armShoulderAtt.z,
      ];

      return { shoulder, elbow, gripInElbow, shoulderAccInShoulder };
    };

    // Viewer's Left = Roblox Right Arm; Viewer's Right = Roblox Left Arm
    const viewerLeftArmBuilt = buildR15ArmChain(
      'Right',
      r15ViewerLeftArmMat,
      r15TopViewerLeftArmMat,
      r15OuterViewerLeftArmMat
    );
    const viewerRightArmBuilt = buildR15ArmChain(
      'Left',
      r15ViewerRightArmMat,
      r15TopViewerRightArmMat,
      r15OuterViewerRightArmMat
    );
    leftArm = { shoulder: viewerLeftArmBuilt.shoulder, elbow: viewerLeftArmBuilt.elbow };
    rightArm = { shoulder: viewerRightArmBuilt.shoulder, elbow: viewerRightArmBuilt.elbow };

    const bodyFrontAtt = flipR15Att(upperTorsoPart, 'BodyFrontAttachment', [0, -0.1, chestFrontZ]);
    const bodyBackAtt = flipR15Att(upperTorsoPart, 'BodyBackAttachment', [0, -0.1, -chestFrontZ]);
    const waistCenterAtt = flipR15Att(lowerTorsoPart, 'WaistCenterAttachment', [0, 0, 0]);

    accessoryAnchors = {
      headCenterY,
      headTopY: headCenterY + 0.58,
      neckPos: [neckAtt.x, neckAtt.y, neckAtt.z],
      bodyFrontPos: [bodyFrontAtt.x, bodyFrontAtt.y, bodyFrontAtt.z],
      bodyBackPos: [bodyBackAtt.x, bodyBackAtt.y, bodyBackAtt.z],
      waistPos: [
        lowerTorsoOffset.x + waistCenterAtt.x,
        lowerTorsoOffset.y + waistCenterAtt.y,
        lowerTorsoOffset.z + waistCenterAtt.z,
      ],
      rightShoulderPos: viewerLeftArmBuilt.shoulderAccInShoulder,
      leftShoulderPos: viewerRightArmBuilt.shoulderAccInShoulder,
      rightGripPos: viewerLeftArmBuilt.gripInElbow,
    };

    const torsoCenterY = (upperMaxY + lowerMinY) * 0.5;
    propBounds = {
      torsoW,
      torsoH,
      torsoCenterY,
      chestFrontZ,
      chestYOffset: torsoCenterY + 0.04,
      chestXScale: THREE.MathUtils.clamp(torsoW / 1.92, 0.65, 1.15),
      propScaleFactor: THREE.MathUtils.clamp(torsoW / 1.82, 0.78, 1.08),
      pelvisY: lowerMinY + 0.02,
      pelvisZ: lowerTorsoOffset.z + lowerSize[2] * 0.45,
      pelvisBackY: lowerTorsoOffset.y - lowerSize[1] * 0.14,
      pelvisBackZ: lowerTorsoOffset.z - lowerSize[2] * 0.34,
      worldTorsoY,
    };

    clothingMetrics = {
      waistY: lowerTorsoOffset.y + lowerSize[1] * 0.34,
      waistZ: lowerTorsoOffset.z,
      torsoW: lowerSize[0],
      torsoH,
      torsoCenterY,
      torsoD: lowerSize[2],
      showChest: config.showChest,
      chestScale: config.scale,
      collarPos: [neckAtt.x, neckAtt.y + 0.02, neckAtt.z],
      backNeckPos: [neckAtt.x, neckAtt.y - 0.06, -chestFrontZ * 0.85],
      chestFrontZ,
      headCenterY,
      headRadius: 0.56,
      leftHipThighPos: [0, viewerLeftLegBuilt.thighPosY, 0],
      rightHipThighPos: [0, viewerRightLegBuilt.thighPosY, 0],
      thighRadius: viewerLeftLegBuilt.thighRadius,
      leftKneeFootBottomY: viewerLeftLegBuilt.lowestInKnee,
      rightKneeFootBottomY: viewerRightLegBuilt.lowestInKnee,
      leftCalfCenterY: viewerLeftLegBuilt.calfCenterInKnee,
      rightCalfCenterY: viewerRightLegBuilt.calfCenterInKnee,
      footWidth: (viewerLeftLegBuilt.footW + viewerRightLegBuilt.footW) * 0.5,
      footDepth: (viewerLeftLegBuilt.footD + viewerRightLegBuilt.footD) * 0.5,
      calfRadius: (viewerLeftLegBuilt.calfR + viewerRightLegBuilt.calfR) * 0.5,
      leftElbowForearmY: -0.34,
      rightElbowForearmY: -0.34,
      forearmRadius: config.bodyType === 'woman' ? 0.34 : 0.4,
    };
  } else {
    // Classic Roblox Blocky / Woman Blocky Body (or fallback while official R15 bundle loads)
    const fallbackType: BodyType = config.bodyType;
    const isSheerLegwear = config.legwear === 'sheerStockings';
    const isSheerInnerTop =
      config.shirtPreset === 'meshTop' || config.shirtPreset === 'sheerBabydoll';
    const isSheerOuter = config.outerwearPreset === 'sheerBabydoll';
    const showLegwearShell = config.legwear !== 'none' || config.bottomPreset === 'shorts';
    const showOuterwearShell = Boolean(textures.outerFrontTex);

    const makeHiddenMat = () => new THREE.MeshBasicMaterial({ visible: false });
    const makeClothFaceMat = (
      map: THREE.Texture,
      roughness: number,
      layerOrder: number,
      isTranslucent = false,
      alphaCutout = 0.35
    ) =>
      new THREE.MeshStandardMaterial({
        map,
        roughness,
        metalness: 0.02,
        side: THREE.DoubleSide,
        transparent: isTranslucent,
        depthWrite: !isTranslucent,
        alphaTest: isTranslucent ? 0.02 : alphaCutout,
        polygonOffset: true,
        polygonOffsetFactor: -layerOrder,
        polygonOffsetUnits: -layerOrder,
      });

    // Base bare skin underbody materials
    const torsoSkinFrontMat = new THREE.MeshStandardMaterial({
      map: textures.skinTorsoFrontTex,
      roughness: 0.68,
      metalness: 0.02,
    });
    const torsoSkinBackMat = new THREE.MeshStandardMaterial({
      map: textures.skinTorsoBackTex,
      roughness: 0.68,
      metalness: 0.02,
    });
    const torsoSkinMaterials = [
      torsoSkinBackMat,
      torsoSkinBackMat,
      torsoSkinBackMat,
      torsoSkinBackMat,
      torsoSkinFrontMat,
      torsoSkinBackMat,
    ];

    const leftArmSkinTexMat = new THREE.MeshStandardMaterial({
      map: textures.skinLeftArmTex,
      roughness: 0.68,
      metalness: 0.02,
    });
    const rightArmSkinTexMat = new THREE.MeshStandardMaterial({
      map: textures.skinRightArmTex,
      roughness: 0.68,
      metalness: 0.02,
    });
    const leftLegSkinMat = new THREE.MeshStandardMaterial({
      map: textures.skinLeftLegTex,
      roughness: 0.68,
      metalness: 0.02,
    });
    const rightLegSkinMat = new THREE.MeshStandardMaterial({
      map: textures.skinRightLegTex,
      roughness: 0.68,
      metalness: 0.02,
    });

    // Layer 2: Base Top materials (+0.036)
    const buildTopFaceArray = (
      sideR: THREE.Texture,
      sideL: THREE.Texture,
      top: THREE.Texture,
      front: THREE.Texture,
      back: THREE.Texture,
      layerOrder: number,
      isTranslucent: boolean
    ) => {
      const r = isTranslucent ? 0.6 : 0.84;
      return [
        makeClothFaceMat(sideR, r, layerOrder, isTranslucent, 0.35),
        makeClothFaceMat(sideL, r, layerOrder, isTranslucent, 0.35),
        makeClothFaceMat(top, r, layerOrder, isTranslucent, 0.35),
        makeHiddenMat(),
        makeClothFaceMat(front, r, layerOrder, isTranslucent, 0.35),
        makeClothFaceMat(back, r, layerOrder, isTranslucent, 0.35),
      ];
    };

    const buildArmClothArray = (
      sleeve: THREE.Texture,
      sleeveTop: THREE.Texture,
      layerOrder: number,
      isTranslucent: boolean
    ) => {
      const r = isTranslucent ? 0.6 : 0.82;
      const sideMat = makeClothFaceMat(sleeve, r, layerOrder, isTranslucent, 0.35);
      const topMat = makeClothFaceMat(sleeveTop, r, layerOrder, isTranslucent, 0.35);
      return [sideMat, sideMat, topMat, makeHiddenMat(), sideMat, sideMat];
    };

    const buildLegClothArray = (
      tex: THREE.Texture,
      layerOrder: number,
      isTranslucent: boolean,
      alphaCutout: number
    ) => {
      const sideMat = makeClothFaceMat(tex, 0.85, layerOrder, isTranslucent, alphaCutout);
      return [sideMat, sideMat, makeHiddenMat(), makeHiddenMat(), sideMat, sideMat];
    };

    const baseTopTorsoMaterials = buildTopFaceArray(
      textures.torsoSideRightTex,
      textures.torsoSideLeftTex,
      textures.torsoTopTex,
      textures.torsoFrontTex,
      textures.torsoBackTex,
      2,
      isSheerInnerTop
    );
    const leftBaseSleeveMaterials = buildArmClothArray(
      textures.sleeveTex,
      textures.sleeveTopTex,
      2,
      isSheerInnerTop
    );
    const rightBaseSleeveMaterials = buildArmClothArray(
      textures.rightSleeveTex,
      textures.rightSleeveTopTex,
      2,
      isSheerInnerTop
    );

    const outerTorsoMaterials =
      showOuterwearShell && textures.outerFrontTex
        ? buildTopFaceArray(
            textures.outerSideRightTex!,
            textures.outerSideLeftTex!,
            textures.outerTopTex!,
            textures.outerFrontTex,
            textures.outerBackTex!,
            4,
            isSheerOuter
          )
        : null;
    const leftOuterSleeveMaterials =
      showOuterwearShell && textures.outerSleeveTex
        ? buildArmClothArray(
            textures.outerSleeveTex,
            textures.outerSleeveTopTex!,
            4,
            isSheerOuter
          )
        : null;
    const rightOuterSleeveMaterials =
      showOuterwearShell && textures.outerRightSleeveTex
        ? buildArmClothArray(
            textures.outerRightSleeveTex,
            textures.outerRightSleeveTopTex!,
            4,
            isSheerOuter
          )
        : null;

    const leftLegwearMaterials = buildLegClothArray(
      textures.legwearLeftTex,
      1,
      isSheerLegwear,
      0.25
    );
    const rightLegwearMaterials = buildLegClothArray(
      textures.legwearRightTex,
      1,
      isSheerLegwear,
      0.25
    );
    const leftPantsMaterials = buildLegClothArray(textures.pantsTex, 3, false, 0.35);
    const rightPantsMaterials = buildLegClothArray(textures.rightPantsTex, 3, false, 0.35);

    torsoGroup = new THREE.Group();
    torsoGroup.position.set(0, 2.98, 0);
    bodyGroup.add(torsoGroup);

    const torsoGeo = createTorsoGeometry(fallbackType, config);
    torsoMesh = new THREE.Mesh(torsoGeo, torsoSkinMaterials);
    torsoMesh.castShadow = true;
    torsoMesh.receiveShadow = true;
    torsoGroup.add(torsoMesh);
    const torsoOutline = attachOutline(torsoMesh, 0.028);

    const torsoTopShell = new THREE.Mesh(
      createInflatedShellGeometry(torsoGeo, 0.034, false),
      baseTopTorsoMaterials
    );
    torsoTopShell.renderOrder = 2;
    torsoTopShell.castShadow = !isSheerInnerTop;
    torsoTopShell.receiveShadow = true;
    torsoGroup.add(torsoTopShell);

    let torsoOuterShell: THREE.Mesh | null = null;
    if (outerTorsoMaterials) {
      torsoOuterShell = new THREE.Mesh(
        createInflatedShellGeometry(torsoGeo, 0.070, false),
        outerTorsoMaterials
      );
      torsoOuterShell.renderOrder = 4;
      torsoOuterShell.castShadow = !isSheerOuter;
      torsoOuterShell.receiveShadow = true;
      torsoGroup.add(torsoOuterShell);
    }

    const basePositionsTorso = new Float32Array(torsoGeo.attributes.position.array);
    const basePositionsTop = new Float32Array(torsoTopShell.geometry.attributes.position.array);
    const basePositionsOuter = torsoOuterShell
      ? new Float32Array(torsoOuterShell.geometry.attributes.position.array)
      : null;
    const basePositionsOutline = torsoOutline
      ? new Float32Array(torsoOutline.geometry.attributes.position.array)
      : null;

    softBodyTorso = {
      torsoMesh,
      torsoTopShell,
      torsoOuterShell,
      torsoOutlineMesh: torsoOutline ?? null,
      basePositionsTorso,
      basePositionsTop,
      basePositionsOuter,
      basePositionsOutline,
    };

    waistBeltMesh = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.1), skinMaterial);
    waistBeltMesh.visible = false;
    torsoGroup.add(waistBeltMesh);

    skirtMesh = new THREE.Mesh(createSkaterSkirtGeometry(), skirtMaterial);
    skirtMesh.position.set(0, -0.96, 0);
    skirtMesh.visible = false;
    torsoGroup.add(skirtMesh);

    headGroup = new THREE.Group();
    headGroup.position.set(0, 1.0, 0);
    torsoGroup.add(headGroup);

    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 0.24, 18), skinMaterial);
    neck.position.set(0, 0.06, 0);
    headGroup.add(neck);

    const headMesh = createAvatarHeadMesh(
      config,
      skinMaterial,
      headFaceMaterials,
      robloxImages,
      robloxMeshes,
      maxAnisotropy
    );
    headMesh.position.set(0, 0.64, 0);
    headMesh.castShadow = true;
    headMesh.receiveShadow = true;
    headGroup.add(headMesh);
    attachOutline(headMesh, 0.026);

    hairGroup = buildHairMeshGroup(
      config.hairStyle,
      hairMaterial,
      config.accessoryColor,
      attachOutline
    );
    hairGroup.position.set(0, 0.64, 0);
    headGroup.add(hairGroup);

    const armGeo = createArmGeometry(fallbackType);
    const armX =
      fallbackType === 'woman'
        ? 1.38
        : fallbackType === 'womanBlocky'
          ? 1.44
          : fallbackType === 'man'
            ? 1.48
            : 1.51;
    const armTilt =
      fallbackType === 'blocky' || fallbackType === 'womanBlocky' ? 0.015 : 0.028;

    const buildUnifiedArm = (
      xPos: number,
      tiltZ: number,
      skinMat: THREE.MeshStandardMaterial,
      baseMats: THREE.Material[],
      outerMats: THREE.Material[] | null
    ) => {
      const shoulder = new THREE.Group();
      shoulder.position.set(xPos, 0.96, 0);
      torsoGroup.add(shoulder);

      const armMesh = new THREE.Mesh(armGeo, skinMat);
      armMesh.position.set(0, -0.94, 0);
      armMesh.rotation.z = tiltZ;
      armMesh.castShadow = true;
      armMesh.receiveShadow = true;
      shoulder.add(armMesh);
      attachOutline(armMesh, 0.026);

      const armBaseShell = new THREE.Mesh(
        createInflatedShellGeometry(armGeo, 0.036, false),
        baseMats
      );
      armBaseShell.position.copy(armMesh.position);
      armBaseShell.rotation.z = tiltZ;
      armBaseShell.renderOrder = 2;
      armBaseShell.castShadow = !isSheerInnerTop;
      armBaseShell.receiveShadow = true;
      shoulder.add(armBaseShell);

      if (outerMats) {
        const armOuterShell = new THREE.Mesh(
          createInflatedShellGeometry(armGeo, 0.072, false),
          outerMats
        );
        armOuterShell.position.copy(armMesh.position);
        armOuterShell.rotation.z = tiltZ;
        armOuterShell.renderOrder = 4;
        armOuterShell.castShadow = !isSheerOuter;
        armOuterShell.receiveShadow = true;
        shoulder.add(armOuterShell);
      }

      const elbow = new THREE.Group();
      elbow.position.set(0, -0.98, 0);
      shoulder.add(elbow);

      return { shoulder, elbow };
    };

    leftArm = buildUnifiedArm(
      -armX,
      -armTilt,
      leftArmSkinTexMat,
      leftBaseSleeveMaterials,
      leftOuterSleeveMaterials
    );
    rightArm = buildUnifiedArm(
      armX,
      armTilt,
      rightArmSkinTexMat,
      rightBaseSleeveMaterials,
      rightOuterSleeveMaterials
    );

    const legX = fallbackType === 'woman' ? 0.52 : 0.5;
    const buildLeg = (
      xPos: number,
      side: -1 | 1,
      skinMat: THREE.MeshStandardMaterial,
      legwearMats: THREE.Material[],
      bottomsMats: THREE.Material[]
    ) => {
      const hip = new THREE.Group();
      hip.position.set(xPos, 2.0, 0);
      bodyGroup.add(hip);

      const legGeo = createLegGeometry(fallbackType, side);
      const legMesh = new THREE.Mesh(legGeo, skinMat);
      legMesh.position.set(0, -1.0, 0);
      legMesh.castShadow = true;
      legMesh.receiveShadow = true;
      hip.add(legMesh);
      attachOutline(legMesh, 0.028);

      if (showLegwearShell) {
        const legwearShell = new THREE.Mesh(
          createInflatedShellGeometry(legGeo, 0.02, true),
          legwearMats
        );
        legwearShell.position.copy(legMesh.position);
        legwearShell.renderOrder = 1;
        legwearShell.castShadow = !isSheerLegwear;
        legwearShell.receiveShadow = true;
        hip.add(legwearShell);
      }

      const bottomsShell = new THREE.Mesh(
        createInflatedShellGeometry(legGeo, 0.052, true),
        bottomsMats
      );
      bottomsShell.position.copy(legMesh.position);
      bottomsShell.renderOrder = 3;
      bottomsShell.castShadow = true;
      bottomsShell.receiveShadow = true;
      hip.add(bottomsShell);

      const knee = new THREE.Group();
      knee.position.set(0, -1.0, 0);
      hip.add(knee);

      return { hip, knee };
    };

    leftLeg = buildLeg(-legX, -1, leftLegSkinMat, leftLegwearMaterials, leftPantsMaterials);
    rightLeg = buildLeg(legX, 1, rightLegSkinMat, rightLegwearMaterials, rightPantsMaterials);

    const torsoW = fallbackType === 'blocky' ? 2.0 : fallbackType === 'man' ? 2.04 : 1.92;
    const chestFrontZ = fallbackType === 'blocky' ? 0.5 : fallbackType === 'man' ? 0.54 : 0.51;
    const pelvisZ = fallbackType === 'man' ? 0.45 : fallbackType === 'blocky' ? 0.43 : 0.42;

    propBounds = {
      torsoW,
      torsoH: 2.0,
      torsoCenterY: 0,
      chestFrontZ,
      chestYOffset: 0,
      chestXScale: 1.0,
      propScaleFactor: 1.0,
      pelvisY: -0.96,
      pelvisZ,
      pelvisBackY: -0.8,
      pelvisBackZ: -(fallbackType === 'man' ? 0.36 : 0.35),
      worldTorsoY: 2.98,
    };

    const legHalfW = fallbackType === 'woman' ? 0.58 : 0.5;
    clothingMetrics = {
      waistY: -0.94,
      waistZ: 0,
      torsoW,
      torsoH: 2.0,
      torsoCenterY: 0,
      torsoD: chestFrontZ * 2,
      showChest: config.showChest,
      chestScale: config.scale,
      collarPos: [0, 1.04, 0],
      backNeckPos: [0, 0.94, -chestFrontZ * 0.85],
      chestFrontZ,
      headCenterY: 0.64,
      headRadius: 0.58,
      leftHipThighPos: [0, -0.44, 0],
      rightHipThighPos: [0, -0.44, 0],
      thighRadius: legHalfW,
      leftKneeFootBottomY: -1.0,
      rightKneeFootBottomY: -1.0,
      leftCalfCenterY: -0.5,
      rightCalfCenterY: -0.5,
      footWidth: legHalfW * 1.95,
      footDepth: legHalfW * 2.0,
      calfRadius: legHalfW * 0.94,
      leftElbowForearmY: -0.42,
      rightElbowForearmY: -0.42,
      forearmRadius: fallbackType === 'woman' ? 0.46 : 0.5,
    };
  }

  // Attach all equipped Roblox accessories (Hat, Hair, Face/Neck/Shoulder/Front/Back/Waist, Gear)
  // Skip when the official Roblox 3D OBJ+MTL model is active (accessories are baked into it).
  const { hasGear } = hasImportedObjModel
    ? { hasGear: false }
    : attachRobloxAccessories(
        config,
        robloxImages,
        robloxMeshes,
        maxAnisotropy,
        {
          headGroup,
          torsoGroup,
          leftShoulder: leftArm.shoulder,
          rightShoulder: rightArm.shoulder,
          leftElbow: leftArm.elbow,
          rightElbow: rightArm.elbow,
        },
        accessoryAnchors
      );

  // Apply Roblox avatar proportions gently while keeping feet grounded at y = 0
  if (!hasImportedObjModel && config.robloxAvatar?.scales) {
    const sc = config.robloxAvatar.scales;
    const hScale = THREE.MathUtils.clamp(sc.height, 0.88, 1.15);
    const wScale = THREE.MathUtils.clamp(sc.width, 0.85, 1.18);
    const dScale = THREE.MathUtils.clamp(sc.depth, 0.85, 1.18);
    const headScale = THREE.MathUtils.clamp(sc.head, 0.88, 1.15);
    bodyGroup.scale.set(wScale, hScale, dScale);
    headGroup.scale.setScalar(headScale);
  }

  // Build modular 3D clothing, footwear, and accessories anchored accurately on torso/limbs/head
  const clothing3D = buildClothing3DRig(
    config,
    {
      torsoGroup,
      headGroup,
      leftShoulder: leftArm.shoulder,
      rightShoulder: rightArm.shoulder,
      leftElbow: leftArm.elbow,
      rightElbow: rightArm.elbow,
      leftHip: leftLeg.hip,
      rightHip: rightLeg.hip,
      leftKnee: leftLeg.knee,
      rightKnee: rightLeg.knee,
    },
    clothingMetrics,
    outlineMaterial
  );
  outlineMeshes.push(...clothing3D.outlineMeshes);

  // Chest physics props (Bare Skin / Melon base + layered Base Top & Outerwear shells)
  const finish = getFinishProperties(config.finish);
  const propMaterial = new THREE.MeshPhysicalMaterial({
    map: config.propMode === 'shirtSync' ? null : textures.melonRindTex,
    color:
      config.propMode === 'shirtSync'
        ? new THREE.Color(colors?.torsoColor ?? config.skinTone)
        : new THREE.Color(0xffffff),
    roughness: finish.roughness,
    metalness: finish.metalness,
    clearcoat: finish.clearcoat,
    clearcoatRoughness: finish.clearcoatRoughness,
    sheen: finish.sheen,
    sheenColor: new THREE.Color(0xffffff),
    envMapIntensity: 1.05,
  });

  const isInnerTopTranslucent =
    config.shirtPreset === 'meshTop' || config.shirtPreset === 'sheerBabydoll';
  const propClothInnerMaterial = new THREE.MeshPhysicalMaterial({
    map: textures.torsoFrontTex,
    roughness: finish.roughness,
    metalness: finish.metalness,
    clearcoat: finish.clearcoat,
    clearcoatRoughness: finish.clearcoatRoughness,
    sheen: finish.sheen,
    sheenColor: new THREE.Color(0xffffff),
    envMapIntensity: 1.05,
    side: THREE.DoubleSide,
    transparent: isInnerTopTranslucent,
    depthWrite: !isInnerTopTranslucent,
    alphaTest: isInnerTopTranslucent ? 0.02 : 0.35,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });

  const isOuterTranslucent = config.outerwearPreset === 'sheerBabydoll';
  const propClothOuterMaterial = new THREE.MeshPhysicalMaterial({
    map: textures.outerFrontTex,
    roughness: finish.roughness,
    metalness: finish.metalness,
    clearcoat: finish.clearcoat,
    clearcoatRoughness: finish.clearcoatRoughness,
    sheen: finish.sheen,
    sheenColor: new THREE.Color(0xffffff),
    envMapIntensity: 1.05,
    side: THREE.DoubleSide,
    transparent: isOuterTranslucent,
    depthWrite: !isOuterTranslucent,
    alphaTest: isOuterTranslucent ? 0.02 : 0.35,
    polygonOffset: true,
    polygonOffsetFactor: -4,
    polygonOffsetUnits: -4,
  });

  const stemMaterial = new THREE.MeshStandardMaterial({
    color: 0x48662a,
    roughness: 0.72,
    metalness: 0.02,
  });

  const leftProp = buildPropSide(
    'left',
    propMaterial,
    propClothInnerMaterial,
    propClothOuterMaterial,
    stemMaterial
  );
  const rightProp = buildPropSide(
    'right',
    propMaterial,
    propClothInnerMaterial,
    propClothOuterMaterial,
    stemMaterial
  );
  torsoGroup.add(leftProp.anchorGroup);
  torsoGroup.add(rightProp.anchorGroup);

  // Rear 3D Ass Props (Bare Skin base + layered Bottoms cloth shell)
  const assMaterial = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(colors?.torsoColor ?? config.skinTone),
    roughness: finish.roughness,
    metalness: finish.metalness,
    clearcoat: finish.clearcoat,
    clearcoatRoughness: finish.clearcoatRoughness,
    sheen: finish.sheen,
    sheenColor: new THREE.Color(0xffffff),
    envMapIntensity: 1.05,
  });
  const assClothLeftMaterial = new THREE.MeshPhysicalMaterial({
    map: textures.pantsTex,
    roughness: 0.84,
    metalness: 0.02,
    side: THREE.DoubleSide,
    alphaTest: 0.35,
    polygonOffset: true,
    polygonOffsetFactor: -3,
    polygonOffsetUnits: -3,
  });
  const assClothRightMaterial = new THREE.MeshPhysicalMaterial({
    map: textures.rightPantsTex,
    roughness: 0.84,
    metalness: 0.02,
    side: THREE.DoubleSide,
    alphaTest: 0.35,
    polygonOffset: true,
    polygonOffsetFactor: -3,
    polygonOffsetUnits: -3,
  });
  const assLeft = buildAssSide('left', assMaterial, assClothLeftMaterial);
  const assRight = buildAssSide('right', assMaterial, assClothRightMaterial);
  torsoGroup.add(assLeft.anchorGroup);
  torsoGroup.add(assRight.anchorGroup);

  if (softBodyTorso && config.propMode === 'shirtSync') {
    leftProp.anchorGroup.visible = false;
    rightProp.anchorGroup.visible = false;
    assLeft.anchorGroup.visible = false;
    assRight.anchorGroup.visible = false;
  }

  const cucumberMaterial = new THREE.MeshStandardMaterial({
    map:
      config.cucumberColorMode === 'green'
        ? textures.cucumberTex
        : textures.cucumberSkinTex,
    bumpMap: textures.cucumberBumpTex,
    bumpScale: config.cucumberColorMode === 'green' ? 0.032 : 0.018,
    color: new THREE.Color(0xffffff),
    roughness: config.cucumberColorMode === 'green' ? 0.44 : 0.56,
    metalness: config.cucumberColorMode === 'green' ? 0.04 : 0.02,
  });
  const bulgeMaterial = new THREE.MeshStandardMaterial({
    map: textures.bulgeFabricTex,
    roughness: 0.85,
    metalness: 0.02,
  });
  const cucumberProp = buildCucumberRig(
    cucumberMaterial,
    stemMaterial,
    bulgeMaterial,
    attachOutline,
    config.cucumberShape,
    config.cucumberColorMode
  );
  torsoGroup.add(cucumberProp.anchorGroup);

  const dispose = () => {
    const disposedTextures = new Set<THREE.Texture>();
    root.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh || (obj as THREE.Line).isLine) {
        const renderable = obj as THREE.Mesh | THREE.Line;
        if (renderable.userData?.sharedCachedMesh) return;
        renderable.geometry.dispose();
        const mats = Array.isArray(renderable.material)
          ? renderable.material
          : [renderable.material];
        for (const m of mats) {
          const stdMat = m as THREE.MeshStandardMaterial;
          if (
            stdMat.map &&
            stdMat.map.userData?.isAccessoryTexture &&
            !disposedTextures.has(stdMat.map)
          ) {
            disposedTextures.add(stdMat.map);
            stdMat.map.dispose();
          }
          m.dispose();
        }
      }
    });
  };

  return {
    root,
    bodyGroup,
    torsoGroup,
    torsoMesh,
    softBodyTorso,
    waistBeltMesh,
    headGroup,
    hairGroup,
    leftShoulder: leftArm.shoulder,
    leftElbow: leftArm.elbow,
    rightShoulder: rightArm.shoulder,
    rightElbow: rightArm.elbow,
    leftHip: leftLeg.hip,
    leftKnee: leftLeg.knee,
    rightHip: rightLeg.hip,
    rightKnee: rightLeg.knee,
    leftProp,
    rightProp,
    assLeft,
    assRight,
    cucumberProp,
    skirtMesh,
    skirtMaterial,
    propMaterial,
    propClothInnerMaterial,
    propClothOuterMaterial,
    assMaterial,
    assClothLeftMaterial,
    assClothRightMaterial,
    stemMaterial,
    skinMaterial,
    cucumberMaterial,
    bulgeMaterial,
    clothing3D,
    outlineMeshes,
    hasGear,
    propBounds,
    dispose,
  };
}
