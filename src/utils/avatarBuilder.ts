import * as THREE from 'three';
import {
  AssShape,
  BodyType,
  CucumberShape,
  FinishType,
  isCucumberBulgeActive,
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
  torsoBottomsShell?: THREE.Mesh | null;
  torsoOuterShell?: THREE.Mesh | null;
  torsoOutlineMesh?: THREE.Mesh | null;
  basePositionsTorso: Float32Array;
  basePositionsTop: Float32Array;
  basePositionsBottoms?: Float32Array | null;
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
  chestPeakX: number;
  chestPeakY: number;
  showAss: boolean;
  assScale: number;
  assPeakX: number;
  assPeakY: number;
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
  cucumberMaterial: THREE.MeshPhysicalMaterial;
  bulgeMaterial: THREE.MeshStandardMaterial;
  clothing3D: Clothing3DHandles;
  outlineMaterial: THREE.MeshBasicMaterial;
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

  const chestPeakX = 0.38 + breastOffX * 0.14;
  const chestPeakY = -0.06 + breastOffY * 0.20;
  const assPeakX = 0.39 + assOffX * 0.15;
  const assPeakY = -0.68 + assOffY * 0.15;
  const bulgeActive = config ? isCucumberBulgeActive(config) : false;

  for (let i = 0; i < pos.count; i++) {
    const nx = pos.getX(i) / halfW;
    const ny = pos.getY(i) / halfH;
    const nz = pos.getZ(i) / halfD;

    const [rx, ry, rz] = roundNormalizedBox(nx, ny, nz, 0.22, 0.12);

    // Hourglass waist curve and smooth pelvic hip flare
    const waistBell = Math.exp(-Math.pow((ry + 0.30) / 0.40, 2));
    const hipFlare = smoothstep(-0.28, -0.96, ry) * 0.15;
    const shoulderRound = smoothstep(0.68, 1.0, ry) * 0.04;
    const widthFactor = 1.0 - 0.20 * waistBell + hipFlare - shoulderRound;
    const depthBase = 0.98 - 0.14 * waistBell + hipFlare * 0.62;

    let x = rx * halfW * widthFactor;
    let y = ry * halfH;
    let z = rz * halfD * depthBase;

    // 1. Fully Integrated, Rounded Realistic Breasts on Front (+Z face)
    if (breastScale > 0.02 && rz > -0.15 && ry > -0.78 && ry < 0.88) {
      const dyBase = ry - chestPeakY;
      const effectiveDy = dyBase + (dyBase < 0 ? breastSag * 0.14 : -breastSag * 0.05);

      const baseRadiusX =
        breastShape === 'wide' ? 0.56 : breastShape === 'oval' ? 0.48 : 0.52;
      // Subtle teardrop width expansion toward lower pole, smooth upper pole taper
      const lowerFullnessX =
        effectiveDy < 0
          ? 1 + 0.06 * smoothstep(0, -0.42, effectiveDy)
          : 1 - 0.08 * smoothstep(0, 0.58, effectiveDy);
      const radiusX = baseRadiusX * lowerFullnessX;

      const dxL = (x - chestPeakX) / radiusX;
      const dxR = (x + chestPeakX) / radiusX;
      const upperSpan = breastShape === 'oval' ? 0.70 : 0.64;
      const lowerSpan = breastShape === 'oval' ? 0.50 : breastShape === 'plump' ? 0.46 : 0.48;
      const dyUpper = effectiveDy / upperSpan;
      const dyLower = effectiveDy / lowerSpan;
      const dy = effectiveDy >= 0 ? dyUpper : dyLower;

      const distSqL = dxL * dxL + dy * dy;
      const distSqR = dxR * dxR + dy * dy;

      const moundL = Math.max(0, 1 - distSqL);
      const moundR = Math.max(0, 1 - distSqR);

      // Smooth C-infinity cleavage valley across center (x = 0)
      const cleftDist = Math.sqrt(x * x + 0.0036);
      const cleftValley = smoothstep(0.01, 0.25, cleftDist);
      const cleftMod = 0.44 + 0.56 * cleftValley;

      // Sub-1.0 spherical-teardrop dome exponents for broad, lush, non-pointy rounding
      let domePower = 0.60;
      if (breastShape === 'pointed') domePower = 0.90;
      else if (breastShape === 'sphere') domePower = 0.54;
      else if (breastShape === 'plump') domePower = 0.60;
      else if (breastShape === 'teardrop') domePower = 0.66;
      else if (breastShape === 'wide') domePower = 0.58;
      else if (breastShape === 'oval') domePower = 0.64;

      const shapeDome = (m: number) => {
        if (m <= 0) return 0;
        const edgeFeather = smoothstep(0.0, 0.22, m);
        return Math.pow(m, domePower) * (0.24 + 0.76 * edgeFeather);
      };

      const leftVolume = shapeDome(moundL);
      const rightVolume = shapeDome(moundR);
      const combinedVolume = Math.pow(
        Math.pow(leftVolume, 1.35) + Math.pow(rightVolume, 1.35),
        1 / 1.35
      );

      // Gentle upper-chest transition slope + smooth rounded inframammary tuck
      const upperSlopeTaper =
        effectiveDy > 0 ? 1 - 0.14 * smoothstep(0, 0.52, effectiveDy) : 1.0;
      const underbustTuck = effectiveDy < 0 ? smoothstep(-0.56, -0.15, effectiveDy) : 1.0;

      // Full, rounded forward volume matching reference proportions
      const forwardElev =
        combinedVolume * cleftMod * underbustTuck * upperSlopeTaper * (0.58 * breastScale);
      const frontWeight = smoothstep(-0.15, 0.4, rz);
      z += forwardElev * frontWeight + breastOffZ * 0.12 * combinedVolume;
      // Subtle natural teardrop gravity hang on sculpted mass
      y -= combinedVolume * cleftMod * frontWeight * (0.04 + 0.08 * breastSag) * breastScale;
    }

    // 2. Sculpted Pelvic Groin Cradle (when cucumber is shown, for seamless anatomical root blend)
    if (config?.showCucumber && rz > 0.05 && ry < -0.58) {
      const moundEnv =
        smoothstep(-0.58, -0.92, ry) *
        smoothstep(0.08, 0.55, rz) *
        Math.exp(-Math.pow(x / 0.34, 2));
      const cScale = Math.min(1.35, (config.cucumberScale ?? 1) * (config.cucumberThickness ?? 1));
      z += moundEnv * (!bulgeActive ? 0.115 : 0.045) * cScale;
      y -= moundEnv * (!bulgeActive ? 0.035 : 0.015) * cScale;
    }

    // 3. Fully Integrated Realistic Plump Buttocks seated naturally on lower Pelvis (-Z face)
    if (assScale > 0.02 && rz < 0.08 && ry > -1.0 && ry < -0.16) {
      const dyBaseAss = ry - assPeakY;
      const effDyAss = dyBaseAss + (dyBaseAss < 0 ? assSag * 0.12 : -assSag * 0.04);

      // Broader, rounder dual-cheek dome radius
      const dxAssL = (x - assPeakX) / 0.52;
      const dxAssR = (x + assPeakX) / 0.52;
      const dyAss = effDyAss / (effDyAss >= 0 ? 0.46 : 0.38);

      const distSqAssL = dxAssL * dxAssL + dyAss * dyAss;
      const distSqAssR = dxAssR * dxAssR + dyAss * dyAss;

      const moundAssL = Math.max(0, 1 - distSqAssL);
      const moundAssR = Math.max(0, 1 - distSqAssR);

      // Realistic deep central cleft valley between cheeks
      const assCleftValley = smoothstep(0.015, 0.24, Math.sqrt(x * x + 0.002));
      const assCleftMod = 0.35 + 0.65 * assCleftValley;

      // Soft plump spherical dome power (0.58) for lush, realistic curvature
      const domeAssL =
        moundAssL > 0
          ? Math.pow(moundAssL, 0.58) * (0.28 + 0.72 * smoothstep(0.0, 0.25, moundAssL))
          : 0;
      const domeAssR =
        moundAssR > 0
          ? Math.pow(moundAssR, 0.58) * (0.28 + 0.72 * smoothstep(0.0, 0.25, moundAssR))
          : 0;
      const assVolume = Math.pow(Math.pow(domeAssL, 1.35) + Math.pow(domeAssR, 1.35), 1 / 1.35);

      // Smooth lumbar transition at top & natural under-buttock crease into thighs
      const upperLumbarSlope = effDyAss > 0 ? 1 - 0.14 * smoothstep(0, 0.45, effDyAss) : 1.0;
      const underAssTuck = effDyAss < 0 ? smoothstep(-0.42, -0.06, effDyAss) : 1.0;

      // Voluptuous, realistic rear volume
      const rearElev = assVolume * assCleftMod * underAssTuck * upperLumbarSlope * (0.54 * assScale);

      const rearWeight = smoothstep(0.08, -0.38, rz);
      z -= rearElev * rearWeight - assOffZ * 0.14 * assVolume;
      y -= assVolume * assCleftMod * rearWeight * (0.04 + 0.07 * assSag) * assScale;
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
    torsoBottomsShell,
    torsoOuterShell,
    torsoOutlineMesh,
    basePositionsTorso,
    basePositionsTop,
    basePositionsBottoms,
    basePositionsOuter,
    basePositionsOutline,
  } = softBody;

  const posTorso = torsoMesh.geometry.attributes.position as THREE.BufferAttribute;
  const posTop = torsoTopShell.geometry.attributes.position as THREE.BufferAttribute;
  const posBottoms = torsoBottomsShell?.geometry.attributes.position as THREE.BufferAttribute | undefined;
  const posOuter = torsoOuterShell?.geometry.attributes.position as THREE.BufferAttribute | undefined;
  const posOutline = torsoOutlineMesh?.geometry.attributes.position as THREE.BufferAttribute | undefined;

  const count = posTorso.count;
  const chestPeakX = params.chestPeakX;
  const chestPeakY = params.chestPeakY;
  const assPeakX = params.assPeakX;
  const assPeakY = params.assPeakY;

  const showChest = params.showChest && params.chestScale > 0.05;
  const showAss = params.showAss && params.assScale > 0.05;
  const chestScaleSafe = Math.max(0.5, params.chestScale);
  const assScaleSafe = Math.max(0.5, params.assScale);
  const updateTop = torsoTopShell.visible;
  const updateBottoms = Boolean(
    torsoBottomsShell && torsoBottomsShell.visible && posBottoms && basePositionsBottoms
  );
  const updateOuter = Boolean(torsoOuterShell && torsoOuterShell.visible && posOuter && basePositionsOuter);
  const updateOutline = Boolean(torsoOutlineMesh && torsoOutlineMesh.visible && posOutline && basePositionsOutline);

  const sqXZL = THREE.MathUtils.clamp(params.leftSquashXZ - 1, -0.14, 0.14) * 0.30;
  const sqYL = THREE.MathUtils.clamp(params.leftSquashY - 1, -0.14, 0.14) * 0.30;
  const sqXZR = THREE.MathUtils.clamp(params.rightSquashXZ - 1, -0.14, 0.14) * 0.30;
  const sqYR = THREE.MathUtils.clamp(params.rightSquashY - 1, -0.14, 0.14) * 0.30;

  const tiltZL = Math.sin(THREE.MathUtils.clamp(params.leftThetaX, -0.5, 0.5)) * 0.24;
  const rollXL = Math.sin(THREE.MathUtils.clamp(params.leftThetaZ, -0.5, 0.5)) * 0.16;
  const tiltZR = Math.sin(THREE.MathUtils.clamp(params.rightThetaX, -0.5, 0.5)) * 0.24;
  const rollXR = Math.sin(THREE.MathUtils.clamp(params.rightThetaZ, -0.5, 0.5)) * 0.16;

  for (let i = 0; i < count; i++) {
    const idx = i * 3;
    const bx = basePositionsTorso[idx];
    const by = basePositionsTorso[idx + 1];
    const bz = basePositionsTorso[idx + 2];

    let dx = 0;
    let dy = 0;
    let dz = 0;

    // 1. Front Breast Region Soft-Body Deformation with smooth wide-bell mass coupling
    if (showChest && bz > 0.02 && by > -0.84 && by < 0.88) {
      const frontEnv =
        smoothstep(0.04, 0.34, bz) *
        smoothstep(-0.80, -0.44, by) *
        (1 - smoothstep(0.56, 0.86, by));

      if (frontEnv > 1e-4) {
        const leftSideMask = smoothstep(-0.04, 0.16, bx);
        const rightSideMask = smoothstep(0.04, -0.16, bx);

        const dxL = (bx - chestPeakX) / 0.52;
        const dyL = (by - chestPeakY) / 0.52;
        const dzL = (bz - 0.45) / 0.48;
        const distSqL = dxL * dxL + dyL * dyL + dzL * dzL;
        const weightL = Math.exp(-distSqL * 1.15) * leftSideMask * frontEnv;

        const dxR = (bx + chestPeakX) / 0.52;
        const dyR = (by - chestPeakY) / 0.52;
        const dzR = (bz - 0.45) / 0.48;
        const distSqR = dxR * dxR + dyR * dyR + dzR * dzR;
        const weightR = Math.exp(-distSqR * 1.15) * rightSideMask * frontEnv;

        let chestDx = 0;
        let chestDy = 0;
        let chestDz = 0;

        if (weightL > 1e-4) {
          chestDx += (params.leftDispX + dxL * sqXZL + rollXL) * weightL;
          chestDy += (params.leftDispY + dyL * sqYL) * weightL;
          chestDz += (params.leftDispZ + tiltZL) * weightL;
        }

        if (weightR > 1e-4) {
          chestDx += (params.rightDispX + dxR * sqXZR + rollXR) * weightR;
          chestDy += (params.rightDispY + dyR * sqYR) * weightR;
          chestDz += (params.rightDispZ + tiltZR) * weightR;
        }

        const totalChestWeight = Math.min(1.0, weightL + weightR);
        chestDz += params.breatheAmt * totalChestWeight * 0.036;
        chestDy += params.breatheAmt * totalChestWeight * 0.014;

        // Damp lateral movement across cleavage center & prevent x=0 vertex crossover
        const centerLockX = smoothstep(0.03, 0.22, Math.abs(bx));
        chestDx *= centerLockX;
        if (bx > 0.005) {
          chestDx = Math.max(chestDx, 0.004 - bx);
        } else if (bx < -0.005) {
          chestDx = Math.min(chestDx, -0.004 - bx);
        }

        dx += chestDx;
        dy += THREE.MathUtils.clamp(chestDy, -0.18 * chestScaleSafe, 0.13 * chestScaleSafe);
        dz += THREE.MathUtils.clamp(chestDz, -0.04 * chestScaleSafe, 0.13 * chestScaleSafe);
      }
    }

    // 2. Rear Glute Region Soft-Body Deformation (strictly clamped against +Z inward back clipping)
    if (showAss && bz < -0.04 && by > -1.0 && by < -0.10) {
      const rearEnv =
        smoothstep(-0.08, -0.38, bz) *
        smoothstep(-1.0, -0.82, by) *
        (1 - smoothstep(-0.34, -0.10, by));

      if (rearEnv > 1e-4) {
        const leftAssMask = smoothstep(-0.04, 0.14, bx);
        const rightAssMask = smoothstep(0.04, -0.14, bx);

        const dxAssL = (bx - assPeakX) / 0.45;
        const dyAssL = (by - assPeakY) / 0.38;
        const dzAssL = (bz + 0.44) / 0.42;
        const distSqAssL = dxAssL * dxAssL + dyAssL * dyAssL + dzAssL * dzAssL;
        const weightAssL = Math.exp(-distSqAssL * 1.95) * leftAssMask * rearEnv;

        const dxAssR = (bx + assPeakX) / 0.45;
        const dyAssR = (by - assPeakY) / 0.38;
        const dzAssR = (bz + 0.44) / 0.42;
        const distSqAssR = dxAssR * dxAssR + dyAssR * dyAssR + dzAssR * dzAssR;
        const weightAssR = Math.exp(-distSqAssR * 1.95) * rightAssMask * rearEnv;

        let assDy = 0;
        let assDz = 0;
        if (weightAssL > 1e-4) {
          assDy += params.assLeftDispY * weightAssL * 1.15;
          assDz += params.assLeftDispZ * weightAssL * 1.15;
        }
        if (weightAssR > 1e-4) {
          assDy += params.assRightDispY * weightAssR * 1.15;
          assDz += params.assRightDispZ * weightAssR * 1.15;
        }

        dy += THREE.MathUtils.clamp(assDy, -0.22 * assScaleSafe, 0.18 * assScaleSafe);
        dz += THREE.MathUtils.clamp(assDz, -0.20 * assScaleSafe, 0.06 * assScaleSafe);
      }
    }

    // Apply synchronized deformation to torso skin
    posTorso.setXYZ(i, bx + dx, by + dy, bz + dz);

    // Apply synchronized deformation to bottoms pelvis shell (jeans, shorts, bloomers, briefs)
    if (updateBottoms && posBottoms && basePositionsBottoms) {
      posBottoms.setXYZ(
        i,
        basePositionsBottoms[idx] + dx,
        basePositionsBottoms[idx + 1] + dy,
        basePositionsBottoms[idx + 2] + dz
      );
    }

    // Apply synchronized deformation to base top (crop hoodie / camisole / shirt)
    if (updateTop) {
      posTop.setXYZ(
        i,
        basePositionsTop[idx] + dx,
        basePositionsTop[idx + 1] + dy,
        basePositionsTop[idx + 2] + dz
      );
    }

    // Apply synchronized deformation to outerwear shell (jacket / cardigan)
    if (updateOuter && posOuter && basePositionsOuter) {
      posOuter.setXYZ(
        i,
        basePositionsOuter[idx] + dx,
        basePositionsOuter[idx + 1] + dy,
        basePositionsOuter[idx + 2] + dz
      );
    }

    // Apply synchronized deformation to outline mesh
    if (updateOutline && posOutline && basePositionsOutline) {
      posOutline.setXYZ(
        i,
        basePositionsOutline[idx] + dx,
        basePositionsOutline[idx + 1] + dy,
        basePositionsOutline[idx + 2] + dz
      );
    }
  }

  posTorso.needsUpdate = true;
  torsoMesh.geometry.computeVertexNormals();
  if (updateBottoms && posBottoms && torsoBottomsShell) {
    posBottoms.needsUpdate = true;
    torsoBottomsShell.geometry.computeVertexNormals();
  }
  if (updateTop) {
    posTop.needsUpdate = true;
    torsoTopShell.geometry.computeVertexNormals();
  }
  if (updateOuter && posOuter && torsoOuterShell) {
    posOuter.needsUpdate = true;
    torsoOuterShell.geometry.computeVertexNormals();
  }
  if (updateOutline && posOutline) {
    posOutline.needsUpdate = true;
  }
}

function createLegGeometry(bodyType: BodyType, side: -1 | 1): THREE.BufferGeometry {
  if (bodyType === 'blocky') {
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

  if (bodyType === 'womanBlocky') {
    // Stylized Curvy Blocky Leg with beveled hourglass thighs matching reference
    const halfW = 0.52;
    const halfH = 1.0;
    const halfD = 0.52;
    const geo = new THREE.BoxGeometry(halfW * 2, halfH * 2, halfD * 2, 12, 16, 12);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const nx = pos.getX(i) / halfW;
      const ny = pos.getY(i) / halfH;
      const nz = pos.getZ(i) / halfD;
      const [rx, ry, rz] = roundNormalizedBox(nx, ny, nz, 0.22, ny > 0 ? 0.08 : 0.03);

      const thighBell = Math.exp(-Math.pow((ry - 0.32) / 0.58, 2));
      const isOuter = rx * side > 0;
      const outerCurve = isOuter ? 0.18 * thighBell : 0.04 * thighBell;
      const ankleTaper = smoothstep(-0.2, -1.0, ry) * 0.08;
      const widthScale = 0.98 + outerCurve - ankleTaper;
      const depthScale = 0.98 + 0.12 * thighBell - ankleTaper * 0.7;
      const finalY = ny <= -0.999 ? -halfH : ry * halfH;

      pos.setXYZ(i, rx * halfW * widthScale, finalY, rz * halfD * depthScale);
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

  // 'woman': Curvaceous, thick, voluptuous plush thighs
  const halfW = 0.58;
  const halfH = 1.0;
  const halfD = 0.57;
  const geo = new THREE.BoxGeometry(halfW * 2, halfH * 2, halfD * 2, 16, 26, 16);
  const pos = geo.attributes.position;

  for (let i = 0; i < pos.count; i++) {
    const nx = pos.getX(i) / halfW;
    const ny = pos.getY(i) / halfH;
    const nz = pos.getZ(i) / halfD;

    const [rx, ry, rz] = roundNormalizedBox(nx, ny, nz, 0.32, ny > 0 ? 0.12 : 0.05);

    // Sculpted upper thigh curve with smooth feminine hip flare
    const thighCurve = Math.exp(-Math.pow((ry - 0.35) / 0.55, 2));
    const upperThighFullness = Math.exp(-Math.pow((ry - 0.55) / 0.42, 2));
    const hipTuck = smoothstep(0.72, 1.0, ry) * 0.08;
    const ankleTaper = smoothstep(-0.15, -1.0, ry) * 0.10;

    const isOuter = rx * side > 0;
    // Enhanced outer hip-thigh curve for authentic plump silhouette
    const outerFlare = isOuter
      ? 0.28 * thighCurve + 0.12 * upperThighFullness - 0.04 * hipTuck
      : 0.06 * thighCurve;

    // Smooth anterior quad curve on +Z face, and glute-hamstring tuck on -Z
    const quadCurve = rz > 0 ? 0.16 * thighCurve : 0.0;
    const hamstringCurve = rz < 0 ? 0.14 * upperThighFullness : 0.0;

    const widthScale = 0.98 + outerFlare - ankleTaper - hipTuck * 0.05;
    const depthScale = 0.98 + 0.18 * thighCurve + quadCurve + hamstringCurve - ankleTaper * 0.75 - hipTuck * 0.04;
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
 * Builds a clean torso silhouette BackSide outline that smoothly tapers thickness to zero
 * inside concave cleavage, underbust, and glute cleft valleys so dark outline triangles
 * never poke forward through skin or crop-top shells.
 */
export function createTorsoOutlineGeometry(
  sourceGeometry: THREE.BufferGeometry,
  thickness: number
): THREE.BufferGeometry {
  const clone = sourceGeometry.clone();
  if (!clone.attributes.normal) {
    clone.computeVertexNormals();
  }
  const pos = clone.attributes.position;
  const norm = clone.attributes.normal;
  if (!pos || !norm || Math.abs(thickness) < 1e-6) return clone;

  const accum = new Map<string, THREE.Vector3>();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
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

    const frontConcave =
      smoothstep(0.22, 0.44, z) *
      (1 - smoothstep(0.45, 0.78, Math.abs(x))) *
      smoothstep(-0.75, -0.45, y) *
      (1 - smoothstep(0.32, 0.65, y));
    const rearConcave =
      smoothstep(-0.22, -0.44, z) *
      (1 - smoothstep(0.22, 0.45, Math.abs(x))) *
      smoothstep(-0.98, -0.72, y) *
      (1 - smoothstep(-0.15, 0.08, y));

    const mask = Math.max(0, 1 - Math.max(frontConcave, rearConcave));
    const localOffset = thickness * mask;
    pos.setXYZ(
      i,
      x + avg.x * localOffset,
      y + avg.y * localOffset,
      z + avg.z * localOffset
    );
  }

  pos.needsUpdate = true;
  return clone;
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

    // Smooth stretch fabric tension across front cleavage & rear glute cleft so clothing conforms naturally
    let tensionBridgeZ = 0;
    const axSmooth = Math.sqrt(x * x + 0.0036);
    if (offset > 0.01 && axSmooth < 0.22 && z > 0.28 && y > -0.32 && y < 0.40) {
      const cleftCenter = smoothstep(0.22, 0.04, axSmooth);
      const vertSpan = Math.cos(((y - 0.04) / 0.36) * (Math.PI * 0.5));
      tensionBridgeZ = Math.max(0, cleftCenter * vertSpan) * offset * 0.45;
    } else if (offset > 0.01 && axSmooth < 0.18 && z < -0.22 && y < -0.32 && y > -1.0) {
      const rearCleft = smoothstep(0.18, 0.03, axSmooth);
      const rearVert = smoothstep(-1.0, -0.82, y) * (1 - smoothstep(-0.46, -0.30, y));
      tensionBridgeZ = -Math.max(0, rearCleft * rearVert) * offset * 0.42;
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

    // Lush cascading back waves clearing hoodie collar & stopping cleanly above lower back/glutes
    const backCols = [-0.42, -0.21, 0.0, 0.21, 0.42];
    for (let i = 0; i < backCols.length; i++) {
      const bx = backCols[i];
      const depthCurve = Math.abs(bx) < 0.25 ? -0.78 : -0.71;
      const waveOut = i % 2 === 0 ? -0.07 : 0.04;
      addLock(
        [
          [bx * 0.85, 0.46, -0.34],
          [bx, 0.06, depthCurve],
          [bx * 1.1, -0.38, depthCurve - 0.14],
          [bx * 1.15, -0.78, depthCurve + waveOut - 0.06],
          [bx * 1.08, -1.08, depthCurve - 0.04],
        ],
        (t) => 0.175 * (1 - 0.52 * Math.pow(t, 1.35)) + 0.028,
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

    // Layered rear mullet flicks sweeping cleanly over hood collar
    for (const bx of [-0.36, -0.13, 0.13, 0.36]) {
      addLock(
        [
          [bx * 0.85, 0.44, -0.36],
          [bx, 0.05, -0.71],
          [bx * 1.08, -0.36, -0.77],
          [bx * 1.22, -0.72, -0.85],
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

    // 1. Compress forward (+Z) hemisphere cleanly flush to pelvis wall without burying cheeks inside torso
    const wallBlend = smoothstep(-0.14, 0.78, nz);
    bx *= 1 + 0.16 * wallBlend;
    by *= 1 + 0.14 * wallBlend;
    if (bz > -0.02) {
      bz = bz * (1 - 0.82 * wallBlend);
    }
    if (bz > 0.03) {
      bz = 0.03 + (bz - 0.03) * 0.18;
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

/**
 * Creates a seamless anatomical shaft geometry with a flared organic root collar (v=0)
 * tucked into the pubic cradle and a softly contoured rounded dome tip (v=1).
 * UV u=0.5 is dorsal top ridge, u=0/1 is ventral underside.
 */
function createCucumberBaseGeometry(radialSegs = 36, lengthSegs = 44): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const baseRadius = 0.152;
  const totalLen = 0.90;

  for (let j = 0; j <= lengthSegs; j++) {
    const t = j / lengthSegs; // 0 = pelvic root collar, 1 = tip apex
    // Smooth elliptical dome tip over t = 0.88..1.0, plus gentle flared root skirt over t = 0..0.18
    const tipArg = THREE.MathUtils.clamp((t - 0.88) / 0.12, 0, 1);
    const tipDome = t >= 0.88 ? Math.sqrt(Math.max(0.0001, 1 - tipArg * tipArg)) : 1.0;
    const rootSkirt = t < 0.18 ? 1 + 0.62 * Math.pow(1 - t / 0.18, 1.85) : 1.0;
    const r = baseRadius * tipDome * rootSkirt;

    // Slight recession behind z=0 at root so the flared base merges smoothly into the pubic mound
    const zBase = THREE.MathUtils.lerp(-0.05, totalLen, t);

    for (let i = 0; i <= radialSegs; i++) {
      const u = i / radialSegs;
      const theta = u * Math.PI * 2; // 0 = -Y ventral bottom, PI = +Y dorsal top
      const sinT = Math.sin(theta);
      const cosT = -Math.cos(theta);
      // Slight wider oval cross-section near root & subtle dorsal flattening
      const rxMul = t < 0.2 ? 1 + 0.18 * (1 - t / 0.2) : 1.0;
      const px = sinT * r * rxMul;
      const py = cosT * r * (cosT > 0 ? 0.96 : 1.02);
      const pz = zBase - (t < 0.18 ? 0.03 * Math.cos(theta) * (1 - t / 0.18) : 0);

      positions.push(px, py, pz);
      uvs.push(u, t);
    }
  }

  const stride = radialSegs + 1;
  for (let j = 0; j < lengthSegs; j++) {
    for (let i = 0; i < radialSegs; i++) {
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

/**
 * Builds a BackSide silhouette outline for the cucumber whose thickness smoothly fades to 0
 * at the pelvic root collar (t < 0.22) so no cartoon outline ring severs it from the body.
 */
export function createCucumberOutlineGeometry(
  sourceGeometry: THREE.BufferGeometry,
  thickness: number
): THREE.BufferGeometry {
  const clone = sourceGeometry.clone();
  if (!clone.attributes.normal) {
    clone.computeVertexNormals();
  }
  const pos = clone.attributes.position;
  const norm = clone.attributes.normal;
  const uv = clone.attributes.uv;
  if (!pos || !norm || !uv || Math.abs(thickness) < 1e-6) return clone;

  const accum = new Map<string, THREE.Vector3>();
  for (let i = 0; i < pos.count; i++) {
    const key = `${Math.round(pos.getX(i) * 1000)},${Math.round(pos.getY(i) * 1000)},${Math.round(pos.getZ(i) * 1000)}`;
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
    const t = uv.getY(i);
    const rootFade = smoothstep(0.06, 0.24, t);
    const localOffset = thickness * rootFade;
    const key = `${Math.round(x * 1000)},${Math.round(y * 1000)},${Math.round(z * 1000)}`;
    const avg = accum.get(key)!;
    pos.setXYZ(i, x + avg.x * localOffset, y + avg.y * localOffset, z + avg.z * localOffset);
  }

  pos.needsUpdate = true;
  return clone;
}

export function sculptCucumberShape(
  geometry: THREE.BufferGeometry,
  basePositions: Float32Array,
  shape: CucumberShape = 'curved'
) {
  const pos = geometry.attributes.position;
  const uv = geometry.attributes.uv;
  if (!pos || !uv || basePositions.length !== pos.count * 3) return;

  const tipSwellFactor = (t: number, neckDepth: number, swellAmp: number) => {
    const neckPinch = neckDepth * Math.exp(-Math.pow((t - 0.69) / 0.072, 2));
    const tipSwell = swellAmp * Math.exp(-Math.pow((t - 0.80) / 0.095, 2));
    const headTaper = t > 0.85 ? 1 - 0.10 * smoothstep(0.85, 0.99, t) : 1.0;
    return (1 - neckPinch + tipSwell) * headTaper;
  };

  for (let i = 0; i < pos.count; i++) {
    const bx = basePositions[i * 3];
    const by = basePositions[i * 3 + 1];
    const bz = basePositions[i * 3 + 2];

    const t = THREE.MathUtils.clamp(uv.getY(i), 0, 1);
    // Preserve smooth wide pelvic root flare for t < 0.16
    const rootHold = smoothstep(0.0, 0.18, t);
    let rxScale = 1.0;
    let ryScale = 1.0;
    let zScale = 1.0;
    let archY = 0;

    if (shape === 'curved') {
      archY = Math.sin(t * Math.PI * 0.92) * 0.062 * rootHold;
      const baseTaper = 1 - 0.06 * Math.pow(t, 2);
      const swell = tipSwellFactor(t, 0.068, 0.21);
      rxScale = THREE.MathUtils.lerp(1.0, baseTaper * swell, rootHold);
      ryScale = rxScale;
    } else if (shape === 'straight') {
      const baseTaper = 1 - 0.04 * Math.pow(t, 2);
      const swell = tipSwellFactor(t, 0.06, 0.18);
      rxScale = THREE.MathUtils.lerp(1.0, baseTaper * swell, rootHold);
      ryScale = rxScale;
    } else if (shape === 'thick') {
      archY = Math.sin(t * Math.PI * 0.92) * 0.036 * rootHold;
      const midSwell = 1.22 + 0.06 * Math.sin(t * Math.PI);
      const swell = tipSwellFactor(t, 0.055, 0.17);
      rxScale = THREE.MathUtils.lerp(1.08, midSwell * swell, rootHold);
      ryScale = rxScale;
      zScale = 0.95;
    } else if (shape === 'tapered') {
      archY = Math.sin(t * Math.PI * 0.92) * 0.042 * rootHold;
      const taper = 1.10 - 0.30 * Math.pow(t, 1.35);
      const swell = tipSwellFactor(t, 0.05, 0.15);
      rxScale = THREE.MathUtils.lerp(1.05, taper * swell, rootHold);
      ryScale = rxScale;
    } else if (shape === 'bulbed') {
      archY = Math.sin(t * Math.PI * 0.92) * 0.045 * rootHold;
      const swell = tipSwellFactor(t, 0.105, 0.30);
      rxScale = THREE.MathUtils.lerp(1.0, swell, rootHold);
      ryScale = rxScale;
    } else if (shape === 'long') {
      archY = Math.sin(t * Math.PI * 0.92) * 0.072 * rootHold;
      const taper = 0.96 - 0.07 * Math.pow(t, 2);
      const swell = tipSwellFactor(t, 0.065, 0.20);
      rxScale = THREE.MathUtils.lerp(1.0, taper * swell, rootHold);
      ryScale = rxScale;
      zScale = 1.25;
    }

    // Subtle anatomical coronal rim flare (dorsal stronger than ventral frenulum side)
    const dorsalWeight = smoothstep(-0.08, 0.14, by);
    const coronaCrest =
      (0.012 + 0.014 * dorsalWeight) * Math.exp(-Math.pow((t - 0.79) / 0.08, 2));

    pos.setXYZ(
      i,
      bx * rxScale,
      by * ryScale + archY + (by >= 0 ? coronaCrest : -coronaCrest * 0.4),
      bz * zScale
    );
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

    // Anatomical front pouch feathered smoothly back into pelvis so it drapes continuously
    const widthProfile =
      0.92 +
      0.16 * Math.exp(-Math.pow((ny + 0.06) / 0.52, 2)) -
      0.20 * Math.max(0, -ny);
    const sideTuck = 1 - 0.18 * Math.max(0, nz) * Math.pow(nx, 2);
    const topTuck = 1 - 0.62 * Math.pow(Math.max(0, ny), 1.35);
    const lowerCup = 1 + 0.20 * Math.exp(-Math.pow((ny + 0.22) / 0.44, 2));
    const crease =
      -0.012 *
      Math.exp(-Math.pow(nx / 0.16, 2)) *
      Math.max(0, ny + 0.22) *
      Math.max(0, nz);

    const finalX = bx * widthProfile * sideTuck;
    const finalY = by * 1.38 - 0.05;
    const finalZ = (nz > 0 ? bz * 1.06 * topTuck * lowerCup : bz * 0.16) + crease;

    pos.setXYZ(i, finalX, finalY, finalZ);
  }

  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

function buildCucumberRig(
  cucumberMaterial: THREE.MeshPhysicalMaterial,
  stemMaterial: THREE.MeshStandardMaterial,
  bulgeMaterial: THREE.MeshStandardMaterial,
  attachOutline: (mesh: THREE.Mesh, thickness?: number) => THREE.Mesh,
  outlineMaterial: THREE.MeshBasicMaterial,
  showOutline: boolean,
  outlineMeshes: THREE.Mesh[],
  initialShape: CucumberShape,
  colorMode: StudioConfig['cucumberColorMode']
): CucumberRigHandle {
  const anchorGroup = new THREE.Group();
  const swingGroup = new THREE.Group();
  anchorGroup.add(swingGroup);

  const meshGroup = new THREE.Group();
  swingGroup.add(meshGroup);

  // Seamless organic shaft geometry with flared pelvic root skirt & glans contour
  const geo = createCucumberBaseGeometry(36, 44);
  const basePositions = new Float32Array(geo.attributes.position.array);
  sculptCucumberShape(geo, basePositions, initialShape);

  const cucumberMesh = new THREE.Mesh(geo, cucumberMaterial);
  cucumberMesh.castShadow = true;
  cucumberMesh.receiveShadow = true;
  cucumberMesh.userData.propSide = 'cucumber';
  meshGroup.add(cucumberMesh);
  const outlineMesh = new THREE.Mesh(
    createCucumberOutlineGeometry(geo, 0.020),
    outlineMaterial
  );
  outlineMesh.visible = showOutline;
  cucumberMesh.add(outlineMesh);
  outlineMeshes.push(outlineMesh);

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
  hitProxy.position.set(0, 0, 0.44);
  hitProxy.layers.set(1);
  hitProxy.userData.propSide = 'cucumber';
  meshGroup.add(hitProxy);

  // Clothed fabric bulge mounted on swingGroup (replaces exposed shaft when wearing bottoms)
  const bulgeGroup = new THREE.Group();
  bulgeGroup.position.set(0, 0.01, -0.02);
  bulgeGroup.visible = false;
  swingGroup.add(bulgeGroup);

  const bulgeMesh = new THREE.Mesh(createBulgeGeometry(), bulgeMaterial);
  bulgeMesh.castShadow = true;
  bulgeMesh.receiveShadow = true;
  bulgeMesh.userData.propSide = 'cucumber';
  bulgeGroup.add(bulgeMesh);
  const bulgeOutlineMesh = attachOutline(bulgeMesh, 0.018);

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
    const isSheerInnerTop = config.shirtPreset === 'meshTop';
    const isSheerOuter = false;
    const showBaseTopShell = true;
    const showBottomsShell = true;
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
      if (showBottomsShell) {
        addR15Shell(hip, upperMesh, upperGeo, 0.052, bottomsMat, 3, false, true);
      }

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
        if (showBottomsShell) {
          addR15Shell(knee, lowerMesh, lowerGeo, 0.052, bottomsMat, 3, false, true);
        }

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
          if (showBottomsShell) {
            addR15Shell(knee, footMesh, footGeo, 0.052, bottomsMat, 3, true, true);
          }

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

    if (showBaseTopShell) {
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
    }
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

    if (showBottomsShell) {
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
    }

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

      if (showBaseTopShell) {
        addR15Shell(shoulder, upperMesh, upperGeo, 0.036, topArmMat, 2, false, !isSheerInnerTop);
      }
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

        if (showBaseTopShell) {
          addR15Shell(elbow, lowerMesh, lowerGeo, 0.036, topArmMat, 2, false, !isSheerInnerTop);
        }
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
      pelvisBackY: lowerTorsoOffset.y - lowerSize[1] * 0.24,
      pelvisBackZ: lowerTorsoOffset.z - Math.max(lowerSize[2] * 0.46, chestFrontZ * 0.56),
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
    const isSheerInnerTop = config.shirtPreset === 'meshTop';
    const isSheerOuter = false;
    const showBaseTopShell = true;
    const showBottomsShell = true;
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
    const torsoOutline = new THREE.Mesh(
      createTorsoOutlineGeometry(torsoGeo, 0.028),
      outlineMaterial
    );
    torsoOutline.visible = config.showOutline;
    torsoMesh.add(torsoOutline);
    outlineMeshes.push(torsoOutline);

    const bottomsTorsoMaterials = [
      makeClothFaceMat(textures.torsoBottomsSideTex, 0.85, 1, false, 0.28),
      makeClothFaceMat(textures.torsoBottomsSideTex, 0.85, 1, false, 0.28),
      makeHiddenMat(),
      makeClothFaceMat(textures.torsoBottomsBottomTex, 0.85, 1, false, 0.28),
      makeClothFaceMat(textures.torsoBottomsFrontTex, 0.85, 1, false, 0.28),
      makeClothFaceMat(textures.torsoBottomsBackTex, 0.85, 1, false, 0.28),
    ];
    const showTorsoBottoms =
      config.bottomPreset !== 'none' && config.assClothMode === 'matchBottoms';
    const torsoBottomsShell = new THREE.Mesh(
      createInflatedShellGeometry(torsoGeo, 0.026, false),
      bottomsTorsoMaterials
    );
    torsoBottomsShell.visible = showTorsoBottoms;
    torsoBottomsShell.renderOrder = 2;
    torsoBottomsShell.castShadow = showTorsoBottoms;
    torsoBottomsShell.receiveShadow = true;
    torsoGroup.add(torsoBottomsShell);

    const torsoTopShell = new THREE.Mesh(
      createInflatedShellGeometry(torsoGeo, 0.042, false),
      baseTopTorsoMaterials
    );
    torsoTopShell.visible = showBaseTopShell;
    torsoTopShell.renderOrder = 3;
    torsoTopShell.castShadow = showBaseTopShell && !isSheerInnerTop;
    torsoTopShell.receiveShadow = true;
    torsoGroup.add(torsoTopShell);

    let torsoOuterShell: THREE.Mesh | null = null;
    if (outerTorsoMaterials) {
      torsoOuterShell = new THREE.Mesh(
        createInflatedShellGeometry(torsoGeo, 0.072, false),
        outerTorsoMaterials
      );
      torsoOuterShell.renderOrder = 4;
      torsoOuterShell.castShadow = !isSheerOuter;
      torsoOuterShell.receiveShadow = true;
      torsoGroup.add(torsoOuterShell);
    }

    const basePositionsTorso = new Float32Array(torsoGeo.attributes.position.array);
    const basePositionsBottoms = new Float32Array(
      torsoBottomsShell.geometry.attributes.position.array
    );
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
      torsoBottomsShell,
      torsoOuterShell,
      torsoOutlineMesh: torsoOutline ?? null,
      basePositionsTorso,
      basePositionsBottoms,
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

      if (showBaseTopShell) {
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
      }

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

      if (showBottomsShell) {
        const bottomsShell = new THREE.Mesh(
          createInflatedShellGeometry(legGeo, 0.052, true),
          bottomsMats
        );
        bottomsShell.position.copy(legMesh.position);
        bottomsShell.renderOrder = 3;
        bottomsShell.castShadow = true;
        bottomsShell.receiveShadow = true;
        hip.add(bottomsShell);
      }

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
      hasSoftBodyBottoms: true,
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

  const isInnerTopTranslucent = config.shirtPreset === 'meshTop';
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

  const isOuterTranslucent = false;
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

  const cucumberMaterial = new THREE.MeshPhysicalMaterial({
    map:
      config.cucumberColorMode === 'green'
        ? textures.cucumberTex
        : textures.cucumberSkinTex,
    bumpMap:
      config.cucumberColorMode === 'green'
        ? textures.cucumberBumpTex
        : textures.cucumberSkinBumpTex,
    bumpScale: config.cucumberColorMode === 'green' ? 0.032 : 0.018,
    color: new THREE.Color(0xffffff),
    roughness: config.cucumberColorMode === 'green' ? 0.44 : 0.48,
    metalness: config.cucumberColorMode === 'green' ? 0.04 : 0.01,
    clearcoat: config.cucumberColorMode === 'green' ? 0.08 : 0.14,
    clearcoatRoughness: config.cucumberColorMode === 'green' ? 0.4 : 0.42,
    sheen: config.cucumberColorMode === 'green' ? 0.0 : 0.25,
    sheenColor: new THREE.Color(0xffdfd3),
    envMapIntensity: 1.0,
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
    outlineMaterial,
    config.showOutline,
    outlineMeshes,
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
    outlineMaterial,
    outlineMeshes,
    hasGear,
    propBounds,
    dispose,
  };
}

export interface OverheadNametagHandle {
  sprite: THREE.Sprite;
  update: (name: string, subtitle: string, accentHex?: string) => void;
  dispose: () => void;
}

export function createOverheadNametag(
  initialName: string,
  initialSubtitle: string,
  accentHex = '#ec4899'
): OverheadNametagHandle {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 144;
  const ctx = canvas.getContext('2d')!;

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;

  const material = new THREE.SpriteMaterial({
    map: texture,
    transparent: true,
    depthTest: true,
    depthWrite: false,
  });
  const sprite = new THREE.Sprite(material);
  sprite.scale.set(2.9, 0.82, 1);

  let lastKey = '';
  const update = (name: string, subtitle: string, accent = accentHex) => {
    const cleanName = (name || 'Player').trim().slice(0, 22);
    const cleanSub = (subtitle || '').trim().slice(0, 32);
    const key = `${cleanName}|${cleanSub}|${accent}`;
    if (key === lastKey) return;
    lastKey = key;

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Compact dark translucent nameplate
    ctx.fillStyle = 'rgba(15, 16, 28, 0.78)';
    ctx.strokeStyle = accent;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(40, 20, canvas.width - 80, canvas.height - 40, 22);
    ctx.fill();
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#f8fafc';
    ctx.font = '700 34px "Outfit", "Plus Jakarta Sans", sans-serif';
    ctx.fillText(cleanName, canvas.width * 0.5, cleanSub ? 56 : 72, canvas.width - 110);

    if (cleanSub) {
      ctx.fillStyle = '#cbd5e1';
      ctx.font = '600 22px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(cleanSub, canvas.width * 0.5, 96, canvas.width - 110);
    }

    texture.needsUpdate = true;
  };

  update(initialName, initialSubtitle, accentHex);

  return {
    sprite,
    update,
    dispose: () => {
      texture.dispose();
      material.dispose();
    },
  };
}

export interface NpcParkVisitor {
  group: THREE.Group;
  leftShoulder: THREE.Group;
  rightShoulder: THREE.Group;
  leftHip: THREE.Group;
  rightHip: THREE.Group;
  headGroup: THREE.Group;
  nametag: OverheadNametagHandle;
  homePos: THREE.Vector3;
  walkRadius: number;
  phaseOffset: number;
  speed: number;
  isSeated?: boolean;
}

export function createNpcParkVisitors(): {
  group: THREE.Group;
  visitors: NpcParkVisitor[];
  dispose: () => void;
} {
  const group = new THREE.Group();
  const visitors: NpcParkVisitor[] = [];
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];

  const specs = [
    {
      name: 'Maya',
      sub: 'Female · Stylist',
      skin: '#f1c9a5',
      shirt: '#ec4899',
      pants: '#1e293b',
      hair: '#241814',
      accent: '#ec4899',
      x: -11.5,
      y: 0.0,
      z: 3.5,
      radius: 4.5,
      speed: 0.42,
      phase: 0.4,
    },
    {
      name: 'Liam',
      sub: 'Male · Explorer',
      skin: '#d49b6a',
      shirt: '#3b82f6',
      pants: '#334155',
      hair: '#141418',
      accent: '#38bdf8',
      x: 11.0,
      y: 0.0,
      z: -6.0,
      radius: 4.0,
      speed: 0.36,
      phase: 2.1,
    },
    {
      name: 'Sora',
      sub: 'Non-Binary · Chill',
      skin: '#935d3b',
      shirt: '#a855f7',
      pants: '#0f172a',
      hair: '#e4b464',
      accent: '#a855f7',
      x: 0.0,
      y: 0.35,
      z: -23.0,
      radius: 2.6,
      speed: 0.3,
      phase: 4.0,
    },
  ];

  const boxLimb = new THREE.BoxGeometry(0.84, 1.85, 0.84);
  const boxTorso = new THREE.BoxGeometry(1.75, 1.88, 0.92);
  const boxHead = new THREE.BoxGeometry(1.06, 1.06, 1.06);
  const boxHair = new THREE.BoxGeometry(1.18, 0.56, 1.18);
  const boxHairBack = new THREE.BoxGeometry(1.16, 1.15, 0.42);
  geometries.push(boxLimb, boxTorso, boxHead, boxHair, boxHairBack);

  specs.forEach((sp) => {
    const npcRoot = new THREE.Group();
    npcRoot.position.set(sp.x, sp.y, sp.z);

    const skinMat = new THREE.MeshStandardMaterial({ color: sp.skin, roughness: 0.65 });
    const shirtMat = new THREE.MeshStandardMaterial({ color: sp.shirt, roughness: 0.82 });
    const pantsMat = new THREE.MeshStandardMaterial({ color: sp.pants, roughness: 0.85 });
    const hairMat = new THREE.MeshStandardMaterial({ color: sp.hair, roughness: 0.7 });
    materials.push(skinMat, shirtMat, pantsMat, hairMat);

    const leftHip = new THREE.Group();
    leftHip.position.set(-0.46, 1.85, 0);
    const leftLeg = new THREE.Mesh(boxLimb, pantsMat);
    leftLeg.position.y = -0.925;
    leftLeg.castShadow = true;
    leftHip.add(leftLeg);
    npcRoot.add(leftHip);

    const rightHip = new THREE.Group();
    rightHip.position.set(0.46, 1.85, 0);
    const rightLeg = new THREE.Mesh(boxLimb, pantsMat);
    rightLeg.position.y = -0.925;
    rightLeg.castShadow = true;
    rightHip.add(rightLeg);
    npcRoot.add(rightHip);

    const torso = new THREE.Mesh(boxTorso, shirtMat);
    torso.position.set(0, 2.79, 0);
    torso.castShadow = true;
    torso.receiveShadow = true;
    npcRoot.add(torso);

    const leftShoulder = new THREE.Group();
    leftShoulder.position.set(-1.32, 3.68, 0);
    const leftArm = new THREE.Mesh(boxLimb, skinMat);
    leftArm.position.y = -0.925;
    leftArm.castShadow = true;
    leftShoulder.add(leftArm);
    npcRoot.add(leftShoulder);

    const rightShoulder = new THREE.Group();
    rightShoulder.position.set(1.32, 3.68, 0);
    const rightArm = new THREE.Mesh(boxLimb, skinMat);
    rightArm.position.y = -0.925;
    rightArm.castShadow = true;
    rightShoulder.add(rightArm);
    npcRoot.add(rightShoulder);

    const headGroup = new THREE.Group();
    headGroup.position.set(0, 4.26, 0);
    const head = new THREE.Mesh(boxHead, skinMat);
    head.castShadow = true;
    headGroup.add(head);

    const hairTop = new THREE.Mesh(boxHair, hairMat);
    hairTop.position.set(0, 0.36, 0);
    headGroup.add(hairTop);

    const hairBack = new THREE.Mesh(boxHairBack, hairMat);
    hairBack.position.set(0, -0.05, -0.42);
    headGroup.add(hairBack);

    // Simple friendly eyes & smile planes
    const eyeMat = new THREE.MeshBasicMaterial({ color: 0x0f172a });
    materials.push(eyeMat);
    const eyeGeo = new THREE.BoxGeometry(0.14, 0.18, 0.04);
    const smileGeo = new THREE.BoxGeometry(0.3, 0.07, 0.04);
    geometries.push(eyeGeo, smileGeo);
    const eyeL = new THREE.Mesh(eyeGeo, eyeMat);
    eyeL.position.set(-0.2, 0.04, 0.54);
    const eyeR = new THREE.Mesh(eyeGeo, eyeMat);
    eyeR.position.set(0.2, 0.04, 0.54);
    const smile = new THREE.Mesh(smileGeo, eyeMat);
    smile.position.set(0, -0.22, 0.54);
    headGroup.add(eyeL, eyeR, smile);

    npcRoot.add(headGroup);

    const nametag = createOverheadNametag(sp.name, sp.sub, sp.accent);
    nametag.sprite.position.set(0, 5.45, 0);
    npcRoot.add(nametag.sprite);

    group.add(npcRoot);
    visitors.push({
      group: npcRoot,
      leftShoulder,
      rightShoulder,
      leftHip,
      rightHip,
      headGroup,
      nametag,
      homePos: new THREE.Vector3(sp.x, sp.y, sp.z),
      walkRadius: sp.radius,
      phaseOffset: sp.phase,
      speed: sp.speed,
    });
  });

  return {
    group,
    visitors,
    dispose: () => {
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      visitors.forEach((v) => v.nametag.dispose());
    },
  };
}

