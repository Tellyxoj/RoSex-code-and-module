import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import {
  CucumberShape,
  FinishType,
  GameSettings,
  isCucumberBulgeActive,
  PlayerInputState,
  RobloxBodyBundle,
  StudioConfig,
  TimeOfDay,
} from '../types/studio';
import {
  AvatarRigHandles,
  createAvatarRig,
  createCucumberOutlineGeometry,
  createInflatedShellGeometry,
  createNpcParkVisitors,
  createOverheadNametag,
  createTorsoGeometry,
  createTorsoOutlineGeometry,
  deformTorsoSoftBody,
  pushGeometryAlongNormals,
  sculptAssCheekShape,
  sculptChestPropSag,
  sculptCucumberShape,
} from '../utils/avatarBuilder';
import { BaseplateHandles, buildBaseplate } from '../utils/baseplateBuilder';
import {
  applyAssProjectedUVs,
  applyChestProjectedUVs,
  applySphericalUVs,
  AvatarTextureBundle,
  createAvatarTextureBundle,
} from '../utils/shirtTextures';
import { updateClothingDynamics } from '../utils/clothingBuilder';
import { RobloxImageCache, RobloxMeshCache } from '../utils/robloxAssets';
import {
  disposeAudioEngine,
  playFootstep,
  playJump,
  updateWeatherAmbience,
} from '../utils/soundEngine';

export interface StudioViewportHandle {
  kickPhysics: () => void;
  resetPhysics: () => void;
  resetPlayerToSpawn: () => void;
  captureSnapshot: () => string | null;
  captureThumbnail: () => string | null;
}

interface StudioViewportProps {
  config: StudioConfig;
  gameSettings: GameSettings;
  loadedShirtImage: HTMLImageElement | null;
  robloxImages: RobloxImageCache;
  robloxMeshes?: RobloxMeshCache;
  robloxBodyBundle?: RobloxBodyBundle | null;
  robloxObjModel?: THREE.Group | null;
  onDropImageFile: (file: File) => void;
  playerInputRef?: React.MutableRefObject<PlayerInputState>;
  onStatsUpdate?: (fps: number, pos: { x: number; y: number; z: number }) => void;
}

interface PendulumState {
  thetaX: number;
  thetaZ: number;
  twistY: number;
  omegaX: number;
  omegaZ: number;
  omegaY: number;
  dispX: number;
  dispY: number;
  dispZ: number;
  velX: number;
  velY: number;
  velZ: number;
}

const _camTargetPos = new THREE.Vector3();
const _camLookTarget = new THREE.Vector3();
const _camFwd = new THREE.Vector3();
const _camRight = new THREE.Vector3();
const _moveVec = new THREE.Vector3();
const _deltaPos = new THREE.Vector3();
const _skyColor = new THREE.Color();
const _fogColor = new THREE.Color();
const _hemiSky = new THREE.Color();
const _hemiGround = new THREE.Color();
const _keyColor = new THREE.Color();
const _rimColor = new THREE.Color();
const _outlineTint = new THREE.Color();

interface RandomPoseTargets {
  bodyY: number;
  torsoSwayX: number;
  torsoYaw: number;
  torsoPitch: number;
  headPitch: number;
  headYaw: number;
  headRoll: number;
  legSwing: number;
  armSwingL: number;
  armSwingR: number;
  armRaiseOut: number;
  kneeBendL: number;
  kneeBendR: number;
  elbowBend: number;
}

function computeRandomPose(seed: number, isR15: boolean): RandomPoseTargets {
  const hash = (salt: number) => {
    const s = Math.sin(seed * 127.1 + salt * 311.7) * 43758.5453123;
    return s - Math.floor(s);
  };
  const range = (salt: number, min: number, max: number) => min + hash(salt) * (max - min);
  return {
    bodyY: range(1, -0.04, 0.14),
    torsoSwayX: range(2, -0.08, 0.08),
    torsoYaw: range(3, -0.45, 0.45),
    torsoPitch: range(4, -0.16, 0.22),
    headPitch: range(5, -0.25, 0.22),
    headYaw: range(6, -0.58, 0.58),
    headRoll: range(7, -0.22, 0.22),
    legSwing: range(8, -0.48, 0.48),
    armSwingL: range(9, -0.7, 1.85),
    armSwingR: range(10, -1.85, 0.7),
    armRaiseOut: range(11, 0.12, 0.58),
    kneeBendL: isR15 ? range(12, 0.0, 0.62) : 0,
    kneeBendR: isR15 ? range(13, 0.0, 0.62) : 0,
    elbowBend: isR15 ? range(14, -0.82, -0.08) : 0,
  };
}

function detectSoftwareWebGL(): boolean {
  try {
    const probeCanvas = document.createElement('canvas');
    const gl = probeCanvas.getContext('webgl2') || probeCanvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function getCameraPresetTargets(
  preset: StudioConfig['cameraPreset'],
  anchor: THREE.Vector3
): {
  pos: [number, number, number];
  look: [number, number, number];
} {
  const ax = anchor.x;
  const ay = anchor.y;
  const az = anchor.z;
  switch (preset) {
    case 'front':
      return { pos: [ax, ay + 3.1, az + 7.2], look: [ax, ay + 2.75, az] };
    case 'side':
      return { pos: [ax + 7.0, ay + 3.05, az + 0.45], look: [ax, ay + 2.75, az + 0.25] };
    case 'closeup':
      return { pos: [ax + 0.65, ay + 3.35, az + 3.7], look: [ax, ay + 3.15, az + 0.6] };
    case 'threeQuarter':
    default:
      return { pos: [ax + 3.2, ay + 3.7, az + 6.8], look: [ax, ay + 2.7, az + 0.15] };
  }
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(128, 128, 12, 128, 128, 122);
  grad.addColorStop(0, 'rgba(2, 6, 23, 0.55)');
  grad.addColorStop(0.55, 'rgba(2, 6, 23, 0.22)');
  grad.addColorStop(1, 'rgba(2, 6, 23, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

function applyMaterialFinish(mat: THREE.MeshPhysicalMaterial, finish: FinishType) {
  switch (finish) {
    case 'fabric':
      mat.roughness = 0.84;
      mat.metalness = 0.0;
      mat.clearcoat = 0.0;
      mat.clearcoatRoughness = 0.6;
      mat.sheen = 0.55;
      break;
    case 'smooth':
      mat.roughness = 0.42;
      mat.metalness = 0.04;
      mat.clearcoat = 0.25;
      mat.clearcoatRoughness = 0.28;
      mat.sheen = 0.0;
      break;
    case 'glossy':
      mat.roughness = 0.14;
      mat.metalness = 0.05;
      mat.clearcoat = 1.0;
      mat.clearcoatRoughness = 0.08;
      mat.sheen = 0.0;
      break;
    case 'chrome':
      mat.roughness = 0.22;
      mat.metalness = 0.72;
      mat.clearcoat = 0.4;
      mat.clearcoatRoughness = 0.15;
      mat.sheen = 0.0;
      break;
  }
  mat.needsUpdate = true;
}

const SKY_PRESETS: Record<
  TimeOfDay,
  {
    sky: number;
    hemiSky: number;
    hemiGround: number;
    hemiInt: number;
    keyCol: number;
    keyInt: number;
    rimCol: number;
    rimInt: number;
    sunPos: [number, number, number];
    dayFactor: number;
    isNight: boolean;
  }
> = {
  morning: {
    sky: 0xfde2c8,
    hemiSky: 0xfef3c7,
    hemiGround: 0x94a3b8,
    hemiInt: 0.78,
    keyCol: 0xffedd5,
    keyInt: 1.35,
    rimCol: 0xfdba74,
    rimInt: 0.65,
    sunPos: [14, 10, 8],
    dayFactor: 0.75,
    isNight: false,
  },
  day: {
    sky: 0xcbe4f9,
    hemiSky: 0xe0f2fe,
    hemiGround: 0x64748b,
    hemiInt: 0.85,
    keyCol: 0xfff9eb,
    keyInt: 1.6,
    rimCol: 0xbfdbfe,
    rimInt: 0.68,
    sunPos: [10, 18, 12],
    dayFactor: 1.0,
    isNight: false,
  },
  sunset: {
    sky: 0x7c4a6b,
    hemiSky: 0xfb923c,
    hemiGround: 0x3b2f4a,
    hemiInt: 0.68,
    keyCol: 0xfb7185,
    keyInt: 1.25,
    rimCol: 0xfdba74,
    rimInt: 0.82,
    sunPos: [-16, 7.5, 10],
    dayFactor: 0.32,
    isNight: false,
  },
  night: {
    sky: 0x0f172a,
    hemiSky: 0x3b4d7a,
    hemiGround: 0x0f172a,
    hemiInt: 0.55,
    keyCol: 0x93c5fd,
    keyInt: 0.82,
    rimCol: 0x818cf8,
    rimInt: 0.65,
    sunPos: [-9, 16, -11],
    dayFactor: 0.0,
    isNight: true,
  },
};

export const StudioViewport = forwardRef<StudioViewportHandle, StudioViewportProps>(
  (
    {
      config,
      gameSettings,
      loadedShirtImage,
      robloxImages,
      robloxMeshes = {},
      robloxBodyBundle = null,
      robloxObjModel = null,
      onDropImageFile,
      playerInputRef,
      onStatsUpdate,
    },
    ref
  ) => {
    const mountRef = useRef<HTMLDivElement | null>(null);
    const configRef = useRef<StudioConfig>(config);
    configRef.current = config;
    const gameSettingsRef = useRef<GameSettings>(gameSettings);
    gameSettingsRef.current = gameSettings;
    const loadedImageRef = useRef<HTMLImageElement | null>(loadedShirtImage);
    loadedImageRef.current = loadedShirtImage;
    const robloxImagesRef = useRef<RobloxImageCache>(robloxImages);
    robloxImagesRef.current = robloxImages;
    const robloxMeshesRef = useRef<RobloxMeshCache>(robloxMeshes);
    robloxMeshesRef.current = robloxMeshes;
    const robloxBodyBundleRef = useRef<RobloxBodyBundle | null>(robloxBodyBundle);
    robloxBodyBundleRef.current = robloxBodyBundle;
    const robloxObjModelRef = useRef<THREE.Group | null>(robloxObjModel);
    robloxObjModelRef.current = robloxObjModel;
    const onStatsUpdateRef = useRef(onStatsUpdate);
    onStatsUpdateRef.current = onStatsUpdate;

    const [webglUnavailable, setWebglUnavailable] = useState(false);
    const [contextLost, setContextLost] = useState(false);
    const [dragHoveringFile, setDragHoveringFile] = useState(false);

    const rigRef = useRef<AvatarRigHandles | null>(null);
    const texturesRef = useRef<AvatarTextureBundle | null>(null);
    const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
    const composerRef = useRef<EffectComposer | null>(null);
    const gtaoPassRef = useRef<GTAOPass | null>(null);
    const keyLightRef = useRef<THREE.DirectionalLight | null>(null);
    const sceneRef = useRef<THREE.Scene | null>(null);
    const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
    const controlsRef = useRef<OrbitControls | null>(null);
    const baseplateRef = useRef<BaseplateHandles | null>(null);
    const stageGroupRef = useRef<THREE.Group | null>(null);
    const playerNametagRef = useRef<ReturnType<typeof createOverheadNametag> | null>(null);
    const isSoftwareGlRef = useRef(false);

    const camTransitionActiveRef = useRef(false);
    const lastCamPresetRef = useRef<StudioConfig['cameraPreset']>(config.cameraPreset);
    const lastCucumberShapeRef = useRef<CucumberShape>(config.cucumberShape);
    const didInitialRigSyncRef = useRef(false);

    const playerStateRef = useRef({
      pos: new THREE.Vector3(0, 0.1, 0),
      velY: 0,
      rotY: 0,
      isGrounded: true,
      moveSpeed: 0,
      stridePhase: 0,
      lastStepIndex: 0,
    });
    const lastTorsoSculptHashRef = useRef('');

    const createEmptyPendulumState = (): PendulumState => ({
      thetaX: 0,
      thetaZ: 0,
      twistY: 0,
      omegaX: 0,
      omegaZ: 0,
      omegaY: 0,
      dispX: 0,
      dispY: 0,
      dispZ: 0,
      velX: 0,
      velY: 0,
      velZ: 0,
    });

    const physicsRef = useRef<{
      left: PendulumState;
      right: PendulumState;
      assLeft: PendulumState;
      assRight: PendulumState;
      cucumber: PendulumState;
    }>({
      left: { ...createEmptyPendulumState(), thetaX: 0.04, thetaZ: -0.02 },
      right: { ...createEmptyPendulumState(), thetaX: 0.04, thetaZ: 0.02 },
      assLeft: { ...createEmptyPendulumState(), thetaX: -0.02, thetaZ: -0.01 },
      assRight: { ...createEmptyPendulumState(), thetaX: -0.02, thetaZ: 0.01 },
      cucumber: { ...createEmptyPendulumState(), thetaX: 0.05 },
    });

    const applyOutlineSettings = (
      rig: AvatarRigHandles,
      cfg: StudioConfig,
      gs: GameSettings
    ) => {
      const enabled = cfg.showOutline && gs.outlineMode !== 'none';
      const thicknessScale = 1 + (gs.outlineThickness - 5) * 0.006;
      for (const ol of rig.outlineMeshes) {
        ol.visible = enabled;
        ol.scale.setScalar(thicknessScale);
      }
      if (rig.cucumberProp) {
        const bulgeActive = isCucumberBulgeActive(cfg);
        rig.cucumberProp.outlineMesh.visible = enabled && cfg.showCucumber && !bulgeActive;
        rig.cucumberProp.bulgeOutlineMesh.visible = enabled && cfg.showCucumber && bulgeActive;
      }

      if (gs.outlineMode === 'color') {
        _outlineTint.set(gs.outlineColor || '#ec4899');
        _outlineTint.multiplyScalar(THREE.MathUtils.clamp(gs.outlineBrightness, 0.4, 1.6));
        rig.outlineMaterial.color.copy(_outlineTint);
      } else {
        const b = THREE.MathUtils.clamp(gs.outlineBrightness, 0.4, 1.6);
        rig.outlineMaterial.color.setRGB(0.06 * b, 0.09 * b, 0.16 * b);
      }
    };

    const syncRigProperties = (
      nextConfig: StudioConfig,
      nextImage: HTMLImageElement | null,
      rebuildAvatar: boolean,
      nextRobloxImages: RobloxImageCache = robloxImagesRef.current,
      nextRobloxMeshes: RobloxMeshCache = robloxMeshesRef.current,
      nextBodyBundle: RobloxBodyBundle | null = robloxBodyBundleRef.current,
      nextObjModel: THREE.Group | null = robloxObjModelRef.current
    ) => {
      const rig = rigRef.current;
      const renderer = rendererRef.current;
      const scene = sceneRef.current;
      if (!renderer || !scene) return;

      const maxAniso = renderer.capabilities.getMaxAnisotropy();

      if (rebuildAvatar || !rig || !texturesRef.current) {
        if (rigRef.current) {
          if (playerNametagRef.current) {
            rigRef.current.root.remove(playerNametagRef.current.sprite);
          }
          scene.remove(rigRef.current.root);
          rigRef.current.dispose();
        }
        if (texturesRef.current) {
          texturesRef.current.dispose();
        }
        const nextBundle = createAvatarTextureBundle(
          nextConfig,
          nextImage,
          maxAniso,
          nextRobloxImages
        );
        const nextRig = createAvatarRig(
          nextConfig,
          nextBundle,
          nextRobloxImages,
          maxAniso,
          nextRobloxMeshes,
          nextBodyBundle,
          nextObjModel
        );
        texturesRef.current = nextBundle;
        rigRef.current = nextRig;
        nextRig.root.position.copy(playerStateRef.current.pos);
        nextRig.root.rotation.y = playerStateRef.current.rotY;
        if (playerNametagRef.current) {
          playerNametagRef.current.sprite.position.set(0, 5.55, 0);
          nextRig.root.add(playerNametagRef.current.sprite);
        }
        scene.add(nextRig.root);
      }

      const activeRig = rigRef.current!;
      const activeBundle = texturesRef.current!;
      const pb = activeRig.propBounds;

      const shapeScaleX = nextConfig.shape === 'oval' ? 0.9 : 1.0;
      const shapeScaleY = nextConfig.shape === 'oval' ? 1.16 : 1.0;
      const shapeScaleZ = nextConfig.shape === 'oval' ? 0.9 : 1.0;
      const attachY = nextConfig.offsetY + pb.chestYOffset;
      const attachZ = -nextConfig.offsetZ - 0.6 + (pb.chestFrontZ - 0.12);
      const centerOffsetY = attachY;
      const torsoW = pb.torsoW;
      const torsoH = pb.torsoH;
      const propBaseScale = nextConfig.scale * pb.propScaleFactor;

      activeRig.waistBeltMesh.visible = false;
      activeRig.skirtMesh.visible = false;
      applyOutlineSettings(activeRig, nextConfig, gameSettingsRef.current);

      const isShirtSync = nextConfig.propMode === 'shirtSync';

      const sculptHash = `${nextConfig.bodyType}_${nextConfig.scale}_${nextConfig.sag}_${nextConfig.shape}_${nextConfig.offsetX}_${nextConfig.offsetY}_${nextConfig.offsetZ}_${nextConfig.showChest}_${nextConfig.showAss}_${nextConfig.assScale}_${nextConfig.assSag}_${nextConfig.assShape}_${nextConfig.assOffsetX}_${nextConfig.assOffsetY}_${nextConfig.assOffsetZ}_${nextConfig.showCucumber}_${nextConfig.cucumberBulgeMode}_${nextConfig.cucumberScale}_${nextConfig.cucumberThickness}_${nextConfig.bottomPreset}`;
      if (rebuildAvatar) {
        lastTorsoSculptHashRef.current = sculptHash;
      } else if (activeRig.softBodyTorso) {
        if (lastTorsoSculptHashRef.current !== sculptHash) {
          lastTorsoSculptHashRef.current = sculptHash;
          const newTorsoGeo = createTorsoGeometry(nextConfig.bodyType, nextConfig);
          activeRig.torsoMesh.geometry.dispose();
          activeRig.torsoMesh.geometry = newTorsoGeo;
          activeRig.softBodyTorso.basePositionsTorso = new Float32Array(
            newTorsoGeo.attributes.position.array
          );

          if (activeRig.softBodyTorso.torsoBottomsShell) {
            const newBottomsGeo = createInflatedShellGeometry(newTorsoGeo, 0.026, false);
            activeRig.softBodyTorso.torsoBottomsShell.geometry.dispose();
            activeRig.softBodyTorso.torsoBottomsShell.geometry = newBottomsGeo;
            activeRig.softBodyTorso.basePositionsBottoms = new Float32Array(
              newBottomsGeo.attributes.position.array
            );
          }

          const newTopGeo = createInflatedShellGeometry(newTorsoGeo, 0.042, false);
          activeRig.softBodyTorso.torsoTopShell.geometry.dispose();
          activeRig.softBodyTorso.torsoTopShell.geometry = newTopGeo;
          activeRig.softBodyTorso.basePositionsTop = new Float32Array(
            newTopGeo.attributes.position.array
          );

          if (activeRig.softBodyTorso.torsoOuterShell) {
            const newOuterGeo = createInflatedShellGeometry(newTorsoGeo, 0.072, false);
            activeRig.softBodyTorso.torsoOuterShell.geometry.dispose();
            activeRig.softBodyTorso.torsoOuterShell.geometry = newOuterGeo;
            activeRig.softBodyTorso.basePositionsOuter = new Float32Array(
              newOuterGeo.attributes.position.array
            );
          }

          if (activeRig.softBodyTorso.torsoOutlineMesh) {
            const newOutlineGeo = createTorsoOutlineGeometry(newTorsoGeo, 0.028);
            activeRig.softBodyTorso.torsoOutlineMesh.geometry.dispose();
            activeRig.softBodyTorso.torsoOutlineMesh.geometry = newOutlineGeo;
            activeRig.softBodyTorso.basePositionsOutline = new Float32Array(
              newOutlineGeo.attributes.position.array
            );
          }
        }
      }

      if (activeRig.softBodyTorso?.torsoBottomsShell) {
        const showTorsoBottoms = nextConfig.assClothMode === 'matchBottoms';
        activeRig.softBodyTorso.torsoBottomsShell.visible = showTorsoBottoms;
        activeRig.softBodyTorso.torsoBottomsShell.castShadow = showTorsoBottoms;
      }

      const isInnerSheer = nextConfig.shirtPreset === 'meshTop';
      const hasOuterLayer = Boolean(activeBundle.outerFrontTex);
      const torsoSkinHex = nextConfig.robloxAvatar?.bodyColors.torsoColor ?? nextConfig.skinTone;

      if (isShirtSync) {
        activeRig.propMaterial.map = null;
        activeRig.propMaterial.color.set(torsoSkinHex);
      } else {
        activeRig.propMaterial.map = activeBundle.melonRindTex;
        activeRig.propMaterial.color.setHex(0xffffff);
      }
      applyMaterialFinish(activeRig.propMaterial, nextConfig.finish);

      activeRig.propClothInnerMaterial.map = activeBundle.torsoFrontTex;
      activeRig.propClothInnerMaterial.transparent = isInnerSheer;
      activeRig.propClothInnerMaterial.depthWrite = !isInnerSheer;
      activeRig.propClothInnerMaterial.alphaTest = isInnerSheer ? 0.02 : 0.35;
      applyMaterialFinish(activeRig.propClothInnerMaterial, nextConfig.finish);

      activeRig.propClothOuterMaterial.map = activeBundle.outerFrontTex;
      activeRig.propClothOuterMaterial.transparent = false;
      activeRig.propClothOuterMaterial.depthWrite = true;
      activeRig.propClothOuterMaterial.alphaTest = 0.35;
      applyMaterialFinish(activeRig.propClothOuterMaterial, nextConfig.finish);

      const coneRad = Math.tan(THREE.MathUtils.degToRad(nextConfig.upperAngle)) * 0.85;

      const updateSide = (side: 'left' | 'right') => {
        const prop = side === 'left' ? activeRig.leftProp : activeRig.rightProp;
        const xSign = side === 'left' ? -1 : 1;
        const xOff = xSign * nextConfig.offsetX * pb.chestXScale;

        const hideSeparateChestMeshes = Boolean(activeRig.softBodyTorso && isShirtSync);
        prop.anchorGroup.visible = nextConfig.showChest;
        if (hideSeparateChestMeshes) {
          prop.anchorGroup.position.set(
            xSign * (0.38 + nextConfig.offsetX * 0.14),
            -0.06 + nextConfig.offsetY * 0.2,
            pb.chestFrontZ + 0.18
          );
        } else {
          prop.anchorGroup.position.set(xOff, attachY, attachZ);
        }
        prop.anchorGroup.rotation.y = xSign * 0.085;
        prop.melonMesh.visible = !hideSeparateChestMeshes;
        prop.melonMesh.position.set(0, 0, 0);
        prop.hitProxy.position.set(0, 0, 0);
        prop.hitProxy.scale.set(
          propBaseScale * shapeScaleX,
          propBaseScale * shapeScaleY,
          propBaseScale * shapeScaleZ
        );
        prop.melonMesh.scale.set(
          propBaseScale * shapeScaleX,
          propBaseScale * shapeScaleY,
          propBaseScale * shapeScaleZ
        );

        prop.clothInnerMesh.visible = isShirtSync && !hideSeparateChestMeshes;
        prop.clothInnerMesh.castShadow = !isInnerSheer;
        prop.clothInnerMesh.scale.copy(prop.melonMesh.scale);

        prop.clothOuterMesh.visible = isShirtSync && hasOuterLayer && !hideSeparateChestMeshes;
        prop.clothOuterMesh.castShadow = true;
        prop.clothOuterMesh.scale.copy(prop.melonMesh.scale);

        prop.stemGroup.visible =
          nextConfig.propMode === 'classicMelon' && nextConfig.addStem && !hideSeparateChestMeshes;
        prop.stemGroup.position.set(0, 0.48, 0);
        prop.stemGroup.scale.set(1 / shapeScaleX, 1 / shapeScaleY, 1 / shapeScaleZ);
        prop.stemGroup.rotation.set(0, 0, -0.15);

        prop.gizmoGroup.visible =
          nextConfig.showGizmos && nextConfig.showChest && !hideSeparateChestMeshes;
        prop.tetherLine.visible =
          nextConfig.showGizmos && nextConfig.showChest && !hideSeparateChestMeshes;
        prop.axisNeedle.visible =
          nextConfig.showGizmos && nextConfig.showChest && !hideSeparateChestMeshes;
        prop.coneMesh.scale.set(coneRad, 0.85, coneRad);

        sculptChestPropSag(
          prop.melonMesh.geometry,
          prop.basePositions,
          nextConfig.sag,
          nextConfig.shape,
          side
        );

        if (isShirtSync) {
          const uvOpts = {
            centerOffsetX: xOff,
            centerOffsetY,
            torsoW,
            torsoH,
            torsoCenterY: pb.torsoCenterY,
            radius: 0.5,
            scaleX: propBaseScale * shapeScaleX,
            scaleY: propBaseScale * shapeScaleY,
            cropToChest: nextConfig.cropToChest,
            wrapSides: nextConfig.wrapSides,
          };

          sculptChestPropSag(
            prop.clothInnerMesh.geometry,
            prop.clothInnerBasePositions,
            nextConfig.sag,
            nextConfig.shape,
            side
          );
          pushGeometryAlongNormals(prop.clothInnerMesh.geometry, 0.014, false);
          applyChestProjectedUVs(prop.clothInnerMesh.geometry, uvOpts);

          if (hasOuterLayer) {
            sculptChestPropSag(
              prop.clothOuterMesh.geometry,
              prop.clothOuterBasePositions,
              nextConfig.sag,
              nextConfig.shape,
              side
            );
            pushGeometryAlongNormals(prop.clothOuterMesh.geometry, 0.03, false);
            applyChestProjectedUVs(prop.clothOuterMesh.geometry, uvOpts);
          }
        } else {
          applySphericalUVs(prop.melonMesh.geometry);
        }
      };

      updateSide('left');
      updateSide('right');

      // Rear glute contour
      activeRig.assMaterial.color.set(torsoSkinHex);
      applyMaterialFinish(activeRig.assMaterial, nextConfig.finish);
      activeRig.assClothLeftMaterial.map = activeBundle.pantsTex;
      activeRig.assClothLeftMaterial.needsUpdate = true;
      activeRig.assClothRightMaterial.map = activeBundle.rightPantsTex;
      activeRig.assClothRightMaterial.needsUpdate = true;

      const assBaseScale = nextConfig.assScale * pb.propScaleFactor;
      const assAttachY = pb.pelvisBackY + nextConfig.assOffsetY;
      const assAttachZ = pb.pelvisBackZ - nextConfig.assOffsetZ;
      const showAssCloth = nextConfig.assClothMode === 'matchBottoms';

      const updateAssSide = (side: 'left' | 'right') => {
        const ass = side === 'left' ? activeRig.assLeft : activeRig.assRight;
        const xSign = side === 'left' ? -1 : 1;
        const xOff = xSign * nextConfig.assOffsetX * pb.chestXScale;

        const hideSeparateAssMeshes = Boolean(activeRig.softBodyTorso && isShirtSync);
        ass.anchorGroup.visible = nextConfig.showAss;
        if (hideSeparateAssMeshes) {
          ass.anchorGroup.position.set(
            xSign * (0.39 + nextConfig.assOffsetX * 0.15),
            -0.68 + nextConfig.assOffsetY * 0.15,
            -pb.chestFrontZ - 0.1
          );
        } else {
          ass.anchorGroup.position.set(xOff, assAttachY, assAttachZ);
        }
        ass.anchorGroup.rotation.y = -xSign * 0.075;
        ass.cheekMesh.visible = !hideSeparateAssMeshes;
        ass.cheekMesh.scale.setScalar(assBaseScale);
        ass.hitProxy.scale.setScalar(assBaseScale);

        sculptAssCheekShape(
          ass.cheekMesh.geometry,
          ass.basePositions,
          nextConfig.assSag,
          nextConfig.assShape,
          side
        );

        ass.clothMesh.visible = showAssCloth && !hideSeparateAssMeshes;
        ass.clothMesh.scale.copy(ass.cheekMesh.scale);
        if (showAssCloth && !hideSeparateAssMeshes) {
          sculptAssCheekShape(
            ass.clothMesh.geometry,
            ass.clothBasePositions,
            nextConfig.assSag,
            nextConfig.assShape,
            side
          );
          pushGeometryAlongNormals(ass.clothMesh.geometry, 0.016, false);
          applyAssProjectedUVs(ass.clothMesh.geometry, {
            side,
            bottomPreset: nextConfig.bottomPreset,
          });
        }
      };

      updateAssSide('left');
      updateAssSide('right');

      // Clothed Front Contour
      const bulgeActive = isCucumberBulgeActive(nextConfig);
      const cucumberPitchRad = THREE.MathUtils.degToRad(nextConfig.cucumberPitch);
      activeRig.cucumberProp.anchorGroup.visible = nextConfig.showCucumber;
      activeRig.cucumberProp.anchorGroup.position.set(
        0,
        pb.pelvisY + (bulgeActive ? 0.02 : 0.05),
        pb.pelvisZ - (bulgeActive ? 0.02 : 0.1)
      );

      activeRig.cucumberProp.meshGroup.visible = nextConfig.showCucumber && !bulgeActive;
      activeRig.cucumberProp.meshGroup.rotation.x = cucumberPitchRad;
      const girthScale = nextConfig.cucumberScale * nextConfig.cucumberThickness;
      const lenScale = nextConfig.cucumberScale * nextConfig.cucumberLength;
      activeRig.cucumberProp.meshGroup.scale.set(girthScale, girthScale, lenScale);
      activeRig.cucumberProp.calyxMesh.visible =
        nextConfig.cucumberColorMode === 'green' && !bulgeActive;

      activeRig.cucumberProp.bulgeGroup.visible = nextConfig.showCucumber && bulgeActive;
      activeRig.cucumberProp.bulgeGroup.position.set(0, 0.01, -0.02);
      const bulgeWidth =
        THREE.MathUtils.clamp(0.76 + 0.32 * nextConfig.cucumberScale, 0.68, 1.32) *
        THREE.MathUtils.clamp(0.78 + 0.26 * nextConfig.cucumberThickness, 0.72, 1.28);
      const bulgeDepth = THREE.MathUtils.clamp(
        0.76 + 0.34 * nextConfig.cucumberScale,
        0.68,
        1.35
      );
      activeRig.cucumberProp.bulgeGroup.scale.set(bulgeWidth, bulgeDepth, bulgeDepth);

      activeRig.bulgeMaterial.map = activeBundle.bulgeFabricTex;
      activeRig.bulgeMaterial.needsUpdate = true;

      if (nextConfig.cucumberColorMode === 'skin') {
        activeRig.cucumberMaterial.map = activeBundle.cucumberSkinTex;
        activeRig.cucumberMaterial.bumpMap = activeBundle.cucumberSkinBumpTex;
        activeRig.cucumberMaterial.bumpScale = 0.018;
        activeRig.cucumberMaterial.color.setHex(0xffffff);
        activeRig.cucumberMaterial.roughness = 0.48;
        activeRig.cucumberMaterial.metalness = 0.01;
        activeRig.cucumberMaterial.clearcoat = 0.14;
        activeRig.cucumberMaterial.clearcoatRoughness = 0.42;
        activeRig.cucumberMaterial.sheen = 0.25;
      } else {
        activeRig.cucumberMaterial.map = activeBundle.cucumberTex;
        activeRig.cucumberMaterial.bumpMap = activeBundle.cucumberBumpTex;
        activeRig.cucumberMaterial.bumpScale = 0.032;
        activeRig.cucumberMaterial.color.setHex(0xffffff);
        activeRig.cucumberMaterial.roughness = 0.44;
        activeRig.cucumberMaterial.metalness = 0.04;
        activeRig.cucumberMaterial.clearcoat = 0.08;
        activeRig.cucumberMaterial.clearcoatRoughness = 0.4;
        activeRig.cucumberMaterial.sheen = 0.0;
      }
      activeRig.cucumberMaterial.needsUpdate = true;

      if (rebuildAvatar || lastCucumberShapeRef.current !== nextConfig.cucumberShape) {
        lastCucumberShapeRef.current = nextConfig.cucumberShape;
        sculptCucumberShape(
          activeRig.cucumberProp.cucumberMesh.geometry,
          activeRig.cucumberProp.basePositions,
          nextConfig.cucumberShape
        );
        activeRig.cucumberProp.outlineMesh.geometry.dispose();
        activeRig.cucumberProp.outlineMesh.geometry = createCucumberOutlineGeometry(
          activeRig.cucumberProp.cucumberMesh.geometry,
          0.02
        );
      }

      applyOutlineSettings(activeRig, nextConfig, gameSettingsRef.current);

      activeRig.cucumberProp.gizmoGroup.visible =
        nextConfig.showGizmos && nextConfig.showCucumber;
      activeRig.cucumberProp.gizmoGroup.rotation.x = bulgeActive ? 0 : cucumberPitchRad;
      activeRig.cucumberProp.tetherLine.visible =
        nextConfig.showGizmos && nextConfig.showCucumber;
      activeRig.cucumberProp.axisNeedle.visible =
        nextConfig.showGizmos && nextConfig.showCucumber && !bulgeActive;
      activeRig.cucumberProp.coneMesh.scale.set(coneRad * 0.75, 0.7, coneRad * 0.75);
    };

    const doRespawn = () => {
      const pState = playerStateRef.current;
      const startY = configRef.current.showBaseplate ? 0.1 : 0.0;
      pState.pos.set(0, startY, 0);
      pState.velY = 0;
      pState.rotY = 0;
      pState.isGrounded = true;
      pState.moveSpeed = 0;
      if (rigRef.current) {
        rigRef.current.root.position.copy(pState.pos);
        rigRef.current.root.rotation.y = 0;
      }
      const camera = cameraRef.current;
      const controls = controlsRef.current;
      if (camera && controls) {
        const targets = getCameraPresetTargets(configRef.current.cameraPreset, pState.pos);
        camera.position.set(...targets.pos);
        controls.target.set(...targets.look);
        controls.update();
      }
    };

    useImperativeHandle(ref, () => ({
      kickPhysics: () => {
        const p = physicsRef.current;
        const j = Math.max(0.6, configRef.current.jiggle);
        p.left.omegaX += 7.5 * j;
        p.left.omegaZ -= 4.2 * j;
        p.left.omegaY += 2.6 * j;
        p.left.velY += 3.8 * j;
        p.left.velZ += 2.4 * j;
        p.left.velX -= 1.1 * j;

        p.right.omegaX += 8.2 * j;
        p.right.omegaZ += 4.4 * j;
        p.right.omegaY -= 2.6 * j;
        p.right.velY += 4.1 * j;
        p.right.velZ += 2.6 * j;
        p.right.velX += 1.1 * j;

        p.cucumber.omegaX += 8.8 * j;
        p.cucumber.omegaZ += 3.2 * j;
        p.cucumber.velY += 3.2 * j;
        p.cucumber.velZ += 2.2 * j;

        const aj = Math.max(0.6, configRef.current.assJiggle);
        p.assLeft.omegaX -= 7.2 * aj;
        p.assLeft.omegaZ -= 3.8 * aj;
        p.assLeft.velY += 4.0 * aj;
        p.assLeft.velZ -= 2.4 * aj;

        p.assRight.omegaX -= 7.8 * aj;
        p.assRight.omegaZ += 3.8 * aj;
        p.assRight.velY += 4.2 * aj;
        p.assRight.velZ -= 2.5 * aj;
      },
      resetPhysics: () => {
        physicsRef.current = {
          left: createEmptyPendulumState(),
          right: createEmptyPendulumState(),
          assLeft: createEmptyPendulumState(),
          assRight: createEmptyPendulumState(),
          cucumber: createEmptyPendulumState(),
        };
      },
      resetPlayerToSpawn: doRespawn,
      captureSnapshot: () => {
        const renderer = rendererRef.current;
        const composer = composerRef.current;
        const scene = sceneRef.current;
        const camera = cameraRef.current;
        if (!renderer || !scene || !camera) return null;
        if (composer) composer.render();
        else renderer.render(scene, camera);
        try {
          return renderer.domElement.toDataURL('image/png');
        } catch {
          return null;
        }
      },
      captureThumbnail: () => {
        const renderer = rendererRef.current;
        const composer = composerRef.current;
        const scene = sceneRef.current;
        const camera = cameraRef.current;
        if (!renderer || !scene || !camera) return null;
        if (composer) composer.render();
        else renderer.render(scene, camera);
        try {
          const src = renderer.domElement;
          const size = 96;
          const thumb = document.createElement('canvas');
          thumb.width = size;
          thumb.height = size;
          const ctx = thumb.getContext('2d');
          if (!ctx) return null;
          const minSide = Math.min(src.width, src.height);
          const sx = Math.max(0, Math.floor((src.width - minSide) * 0.5));
          const sy = Math.max(0, Math.floor((src.height - minSide) * 0.42));
          ctx.drawImage(src, sx, sy, minSide, minSide, 0, 0, size, size);
          return thumb.toDataURL('image/jpeg', 0.78);
        } catch {
          return null;
        }
      },
    }));

    // Main WebGL initialization (runs once)
    useEffect(() => {
      const mount = mountRef.current;
      if (!mount) return;

      const isSoftwareGl = detectSoftwareWebGL();
      isSoftwareGlRef.current = isSoftwareGl;
      let renderer: THREE.WebGLRenderer;
      try {
        renderer = new THREE.WebGLRenderer({
          antialias: !isSoftwareGl,
          powerPreference: 'high-performance',
        });
      } catch {
        setWebglUnavailable(true);
        return;
      }

      rendererRef.current = renderer;
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.06;

      const computeTargetPr = () => {
        if (isSoftwareGl) return 1;
        const dpr = window.devicePixelRatio || 1;
        switch (gameSettingsRef.current.renderScale) {
          case 'eco':
            return 0.75;
          case 'crisp':
            return Math.min(dpr, 2);
          case 'standard':
          default:
            return Math.min(dpr, 1.25);
        }
      };

      renderer.setPixelRatio(computeTargetPr());
      renderer.shadowMap.enabled = !isSoftwareGl && gameSettingsRef.current.shadows;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      renderer.setSize(mount.clientWidth || 1, mount.clientHeight || 1);
      renderer.domElement.style.display = 'block';
      renderer.domElement.style.width = '100%';
      renderer.domElement.style.height = '100%';
      mount.appendChild(renderer.domElement);

      const handleContextLost = (e: Event) => {
        e.preventDefault();
        setContextLost(true);
      };
      const handleContextRestored = () => {
        setContextLost(false);
      };
      renderer.domElement.addEventListener('webglcontextlost', handleContextLost);
      renderer.domElement.addEventListener('webglcontextrestored', handleContextRestored);

      const scene = new THREE.Scene();
      sceneRef.current = scene;
      const bgHex = 0xcbe4f9;
      scene.background = new THREE.Color(bgHex);
      const sceneFog = new THREE.FogExp2(bgHex, 0.0085);
      scene.fog = sceneFog;

      const pmremGenerator = new THREE.PMREMGenerator(renderer);
      const envTex = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
      scene.environment = envTex;
      pmremGenerator.dispose();

      const camera = new THREE.PerspectiveCamera(
        46,
        (mount.clientWidth || 1) / Math.max(1, mount.clientHeight || 1),
        0.1,
        240
      );
      cameraRef.current = camera;
      const initialCam = getCameraPresetTargets(
        configRef.current.cameraPreset,
        playerStateRef.current.pos
      );
      camera.position.set(...initialCam.pos);

      const controls = new OrbitControls(camera, renderer.domElement);
      controlsRef.current = controls;
      controls.target.set(...initialCam.look);
      controls.enableDamping = !isSoftwareGl;
      controls.dampingFactor = 0.08;
      controls.minDistance = 2.8;
      controls.maxDistance = gameSettingsRef.current.cameraDistance;
      controls.rotateSpeed = gameSettingsRef.current.cameraSensitivity;
      controls.minPolarAngle = 0.22;
      controls.maxPolarAngle = Math.PI * 0.49;
      controls.addEventListener('start', () => {
        camTransitionActiveRef.current = false;
      });

      // Sky & sunlight rig
      const hemi = new THREE.HemisphereLight(0xe0f2fe, 0x64748b, 0.85);
      scene.add(hemi);

      const keyLight = new THREE.DirectionalLight(0xfff9eb, 1.6);
      keyLight.position.set(10, 18, 12);
      keyLight.castShadow = !isSoftwareGl && gameSettingsRef.current.shadows;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.camera.near = 1;
      keyLight.shadow.camera.far = 65;
      keyLight.shadow.camera.left = -26;
      keyLight.shadow.camera.right = 26;
      keyLight.shadow.camera.top = 26;
      keyLight.shadow.camera.bottom = -26;
      keyLight.shadow.bias = -0.0005;
      keyLight.shadow.normalBias = 0.02;
      scene.add(keyLight);
      scene.add(keyLight.target);
      keyLightRef.current = keyLight;

      const rimLight = new THREE.DirectionalLight(0xbfdbfe, 0.68);
      rimLight.position.set(-8, 10, -10);
      scene.add(rimLight);

      // Studio turntable fallback when baseplate is toggled off
      const stageGroup = new THREE.Group();
      scene.add(stageGroup);
      stageGroupRef.current = stageGroup;

      const floor = new THREE.Mesh(
        new THREE.CircleGeometry(36, 48),
        new THREE.MeshStandardMaterial({ color: 0xdce3ec, roughness: 0.92, metalness: 0.02 })
      );
      floor.rotation.x = -Math.PI / 2;
      floor.position.y = -0.14;
      floor.receiveShadow = true;
      stageGroup.add(floor);

      const plinth = new THREE.Mesh(
        new THREE.CylinderGeometry(2.35, 2.52, 0.14, 48),
        new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.65, metalness: 0.12 })
      );
      plinth.position.y = -0.07;
      plinth.receiveShadow = true;
      stageGroup.add(plinth);

      const trimRing = new THREE.Mesh(
        new THREE.TorusGeometry(2.36, 0.025, 12, 64),
        new THREE.MeshStandardMaterial({ color: 0x047857, roughness: 0.3, metalness: 0.65 })
      );
      trimRing.rotation.x = Math.PI / 2;
      trimRing.position.y = 0.002;
      stageGroup.add(trimRing);

      // Courtyard Park Baseplate
      const maxAniso = renderer.capabilities.getMaxAnisotropy();
      const baseplate = buildBaseplate(configRef.current.baseplateTheme, maxAniso);
      scene.add(baseplate.group);
      baseplateRef.current = baseplate;
      baseplate.group.visible = configRef.current.showBaseplate;
      stageGroup.visible = !configRef.current.showBaseplate;

      // NPC Park Visitors
      const npcBundle = createNpcParkVisitors();
      scene.add(npcBundle.group);

      // Player Overhead Nametag
      const playerNametag = createOverheadNametag(
        gameSettingsRef.current.displayName,
        `${gameSettingsRef.current.identityTag} · ${gameSettingsRef.current.styleBadge}`,
        '#ec4899'
      );
      playerNametagRef.current = playerNametag;

      // Procedural Weather Particle Group (centered around player XZ)
      const weatherGroup = new THREE.Group();
      scene.add(weatherGroup);

      const RAIN_COUNT = 260;
      const rainPositions = new Float32Array(RAIN_COUNT * 6);
      for (let i = 0; i < RAIN_COUNT; i++) {
        const rx = (Math.random() - 0.5) * 44;
        const ry = Math.random() * 20;
        const rz = (Math.random() - 0.5) * 44;
        rainPositions[i * 6] = rx;
        rainPositions[i * 6 + 1] = ry;
        rainPositions[i * 6 + 2] = rz;
        rainPositions[i * 6 + 3] = rx - 0.14;
        rainPositions[i * 6 + 4] = ry - 0.9;
        rainPositions[i * 6 + 5] = rz;
      }
      const rainGeo = new THREE.BufferGeometry();
      rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPositions, 3));
      const rainMat = new THREE.LineBasicMaterial({
        color: 0xcbe4ff,
        transparent: true,
        opacity: 0.52,
      });
      const rainLines = new THREE.LineSegments(rainGeo, rainMat);
      rainLines.visible = false;
      weatherGroup.add(rainLines);

      const SNOW_COUNT = 240;
      const snowPositions = new Float32Array(SNOW_COUNT * 3);
      for (let i = 0; i < SNOW_COUNT; i++) {
        snowPositions[i * 3] = (Math.random() - 0.5) * 44;
        snowPositions[i * 3 + 1] = Math.random() * 20;
        snowPositions[i * 3 + 2] = (Math.random() - 0.5) * 44;
      }
      const snowGeo = new THREE.BufferGeometry();
      snowGeo.setAttribute('position', new THREE.BufferAttribute(snowPositions, 3));
      const snowMat = new THREE.PointsMaterial({
        color: 0xf8fafc,
        size: 0.24,
        transparent: true,
        opacity: 0.85,
      });
      const snowPoints = new THREE.Points(snowGeo, snowMat);
      snowPoints.visible = false;
      weatherGroup.add(snowPoints);

      const shadowTex = createContactShadowTexture();
      const contactShadow = new THREE.Mesh(
        new THREE.CircleGeometry(1.75, 24),
        new THREE.MeshBasicMaterial({
          map: shadowTex,
          transparent: true,
          depthWrite: false,
          opacity: 0.45,
        })
      );
      contactShadow.rotation.x = -Math.PI / 2;
      contactShadow.position.set(0, 0.105, 0);
      scene.add(contactShadow);

      // Build initial avatar rig (mark synced so reactive useEffect doesn't double-build)
      syncRigProperties(
        configRef.current,
        loadedImageRef.current,
        true,
        robloxImagesRef.current,
        robloxMeshesRef.current,
        robloxBodyBundleRef.current,
        robloxObjModelRef.current
      );
      didInitialRigSyncRef.current = true;

      // Post-processing pipeline
      const initW = Math.max(1, mount.clientWidth);
      const initH = Math.max(1, mount.clientHeight);
      const pr = renderer.getPixelRatio();
      const aoScale = isSoftwareGl ? 0.45 : 0.6;
      const aoW = Math.max(256, Math.round(initW * pr * aoScale));
      const aoH = Math.max(256, Math.round(initH * pr * aoScale));

      const composerTarget = new THREE.WebGLRenderTarget(
        Math.round(initW * pr),
        Math.round(initH * pr),
        {
          type: THREE.HalfFloatType,
          samples: isSoftwareGl ? 0 : 4,
        }
      );
      const composer = new EffectComposer(renderer, composerTarget);
      composer.setPixelRatio(pr);
      composer.setSize(initW, initH);
      composerRef.current = composer;

      const renderPass = new RenderPass(scene, camera);
      composer.addPass(renderPass);

      const gtaoPass = new GTAOPass(scene, camera, aoW, aoH);
      gtaoPass.output = GTAOPass.OUTPUT.Default;
      gtaoPass.blendIntensity = 0.85;
      gtaoPass.enabled = gameSettingsRef.current.ambientOcclusion;
      const gtaoBox = new THREE.Box3(
        new THREE.Vector3(-3.2, -0.2, -3.2),
        new THREE.Vector3(3.2, 6.2, 3.2)
      );
      gtaoPass.setSceneClipBox(gtaoBox);
      gtaoPass.updateGtaoMaterial({
        radius: 0.36,
        distanceExponent: 1.6,
        thickness: 1.15,
        scale: 1.15,
        samples: isSoftwareGl ? 6 : 10,
        distanceFallOff: 0.85,
        screenSpaceRadius: false,
      });
      gtaoPass.updatePdMaterial({
        lumaPhi: 10,
        depthPhi: 2.2,
        normalPhi: 3.2,
        radius: 5,
        radiusExponent: 1.8,
        rings: isSoftwareGl ? 1 : 2,
        samples: isSoftwareGl ? 6 : 10,
      });
      composer.addPass(gtaoPass);
      gtaoPassRef.current = gtaoPass;

      const outputPass = new OutputPass();
      composer.addPass(outputPass);

      if (!isSoftwareGl) {
        renderer.compile(scene, camera);
      }

      // Raycasting drag-to-swing interaction on layer 1 hit proxies
      const raycaster = new THREE.Raycaster();
      raycaster.layers.set(1);
      const pointerNdc = new THREE.Vector2();
      let activeDragSide: 'left' | 'right' | 'cucumber' | 'assLeft' | 'assRight' | null = null;
      let lastPointerX = 0;
      let lastPointerY = 0;
      let lastHoverCheck = 0;

      const updatePointerNdc = (e: PointerEvent) => {
        const rect = renderer.domElement.getBoundingClientRect();
        pointerNdc.x = ((e.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
        pointerNdc.y = -((e.clientY - rect.top) / Math.max(1, rect.height)) * 2 + 1;
      };

      const getHitTargets = (activeRig: AvatarRigHandles) => {
        const targets: THREE.Object3D[] = [];
        if (activeRig.leftProp.anchorGroup.visible) targets.push(activeRig.leftProp.hitProxy);
        if (activeRig.rightProp.anchorGroup.visible) targets.push(activeRig.rightProp.hitProxy);
        if (activeRig.assLeft.anchorGroup.visible) targets.push(activeRig.assLeft.hitProxy);
        if (activeRig.assRight.anchorGroup.visible) targets.push(activeRig.assRight.hitProxy);
        if (activeRig.cucumberProp.anchorGroup.visible) {
          targets.push(
            activeRig.cucumberProp.bulgeGroup.visible
              ? activeRig.cucumberProp.bulgeHitProxy
              : activeRig.cucumberProp.hitProxy
          );
        }
        return targets;
      };

      const onPointerDown = (e: PointerEvent) => {
        const activeRig = rigRef.current;
        if (!activeRig) return;
        updatePointerNdc(e);
        raycaster.setFromCamera(pointerNdc, camera);
        const hits = raycaster.intersectObjects(getHitTargets(activeRig), false);
        if (hits.length > 0) {
          const hitSide = hits[0].object.userData.propSide as
            | 'left'
            | 'right'
            | 'cucumber'
            | 'assLeft'
            | 'assRight';
          activeDragSide = hitSide;
          lastPointerX = e.clientX;
          lastPointerY = e.clientY;
          const tapState = physicsRef.current[hitSide];
          const isAssTap = hitSide === 'assLeft' || hitSide === 'assRight';
          const jTap = Math.max(
            0.6,
            isAssTap ? configRef.current.assJiggle : configRef.current.jiggle
          );
          tapState.velY += 1.45 * jTap;
          tapState.velZ += (isAssTap ? 0.9 : -0.8) * jTap;
          tapState.omegaX += (isAssTap ? -4.2 : 4.2) * jTap;
          controls.enabled = false;
          renderer.domElement.style.cursor = 'grabbing';
          try {
            renderer.domElement.setPointerCapture(e.pointerId);
          } catch {
            // Safari / fallback safe
          }
        }
      };

      const onPointerMove = (e: PointerEvent) => {
        const activeRig = rigRef.current;
        if (!activeRig) return;

        if (activeDragSide) {
          const dx = e.clientX - lastPointerX;
          const dy = e.clientY - lastPointerY;
          lastPointerX = e.clientX;
          lastPointerY = e.clientY;

          const state = physicsRef.current[activeDragSide];
          const isAssDrag = activeDragSide === 'assLeft' || activeDragSide === 'assRight';
          const j = Math.max(
            0.5,
            isAssDrag ? configRef.current.assJiggle : configRef.current.jiggle
          );
          state.omegaZ += dx * 0.38 * j;
          state.omegaX += dy * 0.38 * j;
          state.omegaY += dx * 0.2 * j;
          state.velX += dx * 0.045 * j;
          state.velY -= dy * 0.055 * j;
          state.velZ += Math.hypot(dx, dy) * (isAssDrag ? -0.025 : 0.025) * j;
          return;
        }

        const now = performance.now();
        if (now - lastHoverCheck < 45) return;
        lastHoverCheck = now;
        updatePointerNdc(e);
        raycaster.setFromCamera(pointerNdc, camera);
        const hits = raycaster.intersectObjects(getHitTargets(activeRig), false);
        renderer.domElement.style.cursor = hits.length > 0 ? 'grab' : 'default';
      };

      const onPointerUp = (e: PointerEvent) => {
        if (activeDragSide) {
          activeDragSide = null;
          controls.enabled = true;
          renderer.domElement.style.cursor = 'grab';
          try {
            if (renderer.domElement.hasPointerCapture(e.pointerId)) {
              renderer.domElement.releasePointerCapture(e.pointerId);
            }
          } catch {
            // Safe ignore
          }
        }
      };

      renderer.domElement.addEventListener('pointerdown', onPointerDown);
      renderer.domElement.addEventListener('pointermove', onPointerMove);
      window.addEventListener('pointerup', onPointerUp);

      const handleResize = () => {
        if (!mount) return;
        const w = Math.max(1, mount.clientWidth);
        const h = Math.max(1, mount.clientHeight);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
        composer.setSize(w, h);
        const curPr = renderer.getPixelRatio();
        gtaoPass.setSize(
          Math.max(256, Math.round(w * curPr * aoScale)),
          Math.max(256, Math.round(h * curPr * aoScale))
        );
      };
      const resizeObserver = new ResizeObserver(handleResize);
      resizeObserver.observe(mount);

      // Physics + animation loop
      let frameId = 0;
      let disposed = false;
      let simTime = 0;
      let prevTime = performance.now();
      let lastRenderTime = prevTime;
      let statsFrames = 0;
      let statsLastUpdate = prevTime;

      let prevTorsoY = 3.0;
      let prevTorsoX = 0;
      let prevTorsoVelY = 0;
      let prevTorsoVelX = 0;
      let prevTorsoPitch = 0;
      let prevTorsoPitchVel = 0;

      const stepSoftBodyTissue = (
        state: PendulumState,
        dt: number,
        accelX: number,
        accelY: number,
        accelPitch: number,
        torsoYawVel: number,
        cfg: StudioConfig,
        sideFactor = 1.0,
        jiggleOverride?: number,
        isGlute = false
      ) => {
        const j = jiggleOverride ?? cfg.jiggle;
        const scale = isGlute ? (cfg.assScale ?? 1.0) : (cfg.scale ?? 1.0);
        const sag = isGlute ? (cfg.assSag ?? 0) : (cfg.sag ?? 0);
        const grav = cfg.gravity ?? 1.0;

        const mass = (isGlute ? 0.38 : 0.44) * Math.pow(Math.max(0.35, scale), 2.2);
        const freqHz = isGlute ? 3.0 : 2.5;
        const omega0 = 2 * Math.PI * freqHz;
        const kLinear = mass * omega0 * omega0 * (0.72 + 0.36 * (1 / Math.max(0.5, j)));
        const zeta = THREE.MathUtils.clamp(0.18 + cfg.damping * 0.18, 0.14, 0.46);
        const cLinear = 2 * zeta * Math.sqrt(mass * kLinear);

        const restSag = (0.038 * grav + 0.028 * sag) * scale;
        const deltaSagY = state.dispY - -restSag;

        const kAsymmetricY =
          deltaSagY > 0
            ? kLinear * (1 + 1.8 * Math.min(2.0, deltaSagY / Math.max(0.04, scale)))
            : kLinear * (1 - 0.36 * Math.min(1.0, Math.abs(deltaSagY) / Math.max(0.04, scale)));

        const forceX = -kLinear * state.dispX - accelX * (mass * 1.25 * j);
        const forceY = -kAsymmetricY * deltaSagY - accelY * (mass * 1.55 * j);
        const forceZ = -kLinear * 1.1 * state.dispZ - accelPitch * (mass * 0.95 * j);

        const aX = (forceX - cLinear * state.velX) / mass;
        const aY = (forceY - cLinear * state.velY) / mass;
        const aZ = (forceZ - cLinear * state.velZ) / mass;

        state.velX += aX * dt;
        state.velY += aY * dt;
        state.velZ += aZ * dt;

        state.dispX += state.velX * dt;
        state.dispY += state.velY * dt;
        state.dispZ += state.velZ * dt;

        const rotInertia = mass * 0.075;
        const rotK = rotInertia * Math.pow(2 * Math.PI * 2.4, 2);
        const rotDamp = 2 * zeta * Math.sqrt(rotInertia * rotK);

        const torqueX = -rotK * state.thetaX - accelY * (0.58 * j) - accelPitch * (0.45 * j);
        const torqueZ = -rotK * state.thetaZ - accelX * (0.64 * j * sideFactor);
        const torqueY = -(rotK * 0.6) * state.twistY - torsoYawVel * (0.42 * j);

        state.omegaX += ((torqueX - rotDamp * state.omegaX) / rotInertia) * dt;
        state.omegaZ += ((torqueZ - rotDamp * state.omegaZ) / rotInertia) * dt;
        state.omegaY += ((torqueY - (rotDamp + 0.4) * state.omegaY) / rotInertia) * dt;

        state.thetaX += state.omegaX * dt;
        state.thetaZ += state.omegaZ * dt;
        state.twistY += state.omegaY * dt;

        const maxDisp = Math.min(0.28, 0.14 + 0.09 * j) * scale;
        const dispMag = Math.hypot(state.dispX, state.dispY + restSag, state.dispZ);
        if (dispMag > maxDisp && dispMag > 1e-5) {
          const ratio = maxDisp / dispMag;
          state.dispX *= ratio;
          state.dispY = -restSag + (state.dispY + restSag) * ratio;
          state.dispZ *= ratio;
          state.velX *= 0.65;
          state.velY *= 0.65;
          state.velZ *= 0.65;
        }

        const coneLimit = THREE.MathUtils.degToRad(cfg.upperAngle);
        const coneAngle = Math.hypot(state.thetaX, state.thetaZ);
        if (coneAngle > coneLimit && coneAngle > 1e-5) {
          const ratio = coneLimit / coneAngle;
          state.thetaX *= ratio;
          state.thetaZ *= ratio;
          state.omegaX *= 0.6;
          state.omegaZ *= 0.6;
        }

        if (isGlute && state.dispZ > 0.01 * scale) {
          state.dispZ = 0.01 * scale;
          if (state.velZ > 0) state.velZ *= -0.35;
        }
      };

      const stepCucumber = (
        state: PendulumState,
        dt: number,
        accelX: number,
        accelY: number,
        accelPitch: number,
        torsoYawVel: number,
        cfg: StudioConfig
      ) => {
        const coneLimit = THREE.MathUtils.degToRad(cfg.upperAngle);
        const twistLimit = THREE.MathUtils.degToRad(cfg.twistLimit);
        const j = cfg.jiggle;
        const gScale = 20 * cfg.gravity + 14 * j;
        const damping = 0.85 + cfg.damping * 1.45;

        const torqueX =
          -gScale * Math.sin(state.thetaX) - accelY * (0.72 * j) - accelPitch * (0.35 * j);
        const torqueZ = -gScale * Math.sin(state.thetaZ) - accelX * (0.78 * j);
        const torqueY = -(14 + 4 * j) * state.twistY - torsoYawVel * (0.95 * j);

        state.omegaX += (torqueX - damping * state.omegaX) * dt;
        state.omegaZ += (torqueZ - damping * state.omegaZ) * dt;
        state.omegaY += (torqueY - (damping + 0.9) * state.omegaY) * dt;

        state.thetaX += state.omegaX * dt;
        state.thetaZ += state.omegaZ * dt;
        state.twistY += state.omegaY * dt;

        const springK = 145 + 65 * j;
        const linDamp = 1.6 + cfg.damping * 2.1;
        const forceX = -springK * state.dispX - accelX * (0.042 * j);
        const forceY =
          -springK * 0.88 * state.dispY - accelY * (0.056 * j) - (cfg.gravity - 1.0) * 1.1;
        const forceZ =
          -springK * 1.12 * state.dispZ - accelPitch * (0.042 * j) + Math.abs(accelY) * (0.014 * j);

        state.velX += (forceX - linDamp * state.velX) * dt;
        state.velY += (forceY - linDamp * state.velY) * dt;
        state.velZ += (forceZ - linDamp * state.velZ) * dt;

        state.dispX += state.velX * dt;
        state.dispY += state.velY * dt;
        state.dispZ += state.velZ * dt;

        const maxDisp = 0.14 + 0.14 * j;
        const dispMag = Math.hypot(state.dispX, state.dispY, state.dispZ);
        if (dispMag > maxDisp && dispMag > 1e-5) {
          const inv = maxDisp / dispMag;
          state.dispX *= inv;
          state.dispY *= inv;
          state.dispZ *= inv;
        }

        const coneAngle = Math.hypot(state.thetaX, state.thetaZ);
        if (coneAngle > coneLimit && coneAngle > 1e-5) {
          const inv = coneLimit / coneAngle;
          state.thetaX *= inv;
          state.thetaZ *= inv;
        }

        if (state.twistY > twistLimit) {
          state.twistY = twistLimit;
          if (state.omegaY > 0) state.omegaY *= -0.35;
        } else if (state.twistY < -twistLimit) {
          state.twistY = -twistLimit;
          if (state.omegaY < 0) state.omegaY *= -0.35;
        }
      };

      const afterDraw = (cb: () => void) => {
        const gl = renderer.getContext() as WebGL2RenderingContext;
        if (!gl || typeof gl.fenceSync !== 'function') {
          frameId = window.setTimeout(cb, 80);
          return;
        }
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          if (disposed) return;
          const status = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.ALREADY_SIGNALED;
          if (status === gl.UNSIGNALED) {
            frameId = window.setTimeout(poll, 5);
          } else {
            if (sync) gl.deleteSync(sync);
            frameId = window.setTimeout(cb, 80);
          }
        };
        frameId = window.setTimeout(poll, 5);
      };

      let nextCucumberTwitch = 1.2;
      let lastSeenPoseSeed = configRef.current.poseSeed;
      const poseBlend: RandomPoseTargets = {
        bodyY: 0,
        torsoSwayX: 0,
        torsoYaw: 0,
        torsoPitch: 0,
        headPitch: 0,
        headYaw: 0,
        headRoll: 0,
        legSwing: 0,
        armSwingL: 0,
        armSwingR: 0,
        armRaiseOut: 0,
        kneeBendL: 0,
        kneeBendR: 0,
        elbowBend: 0,
      };

      const scheduleNext = () => {
        if (isSoftwareGl) afterDraw(tick);
        else frameId = requestAnimationFrame(tick);
      };

      const tick = () => {
        if (disposed) return;
        const now = performance.now();
        const gs = gameSettingsRef.current;

        // Optional 30 FPS throttle when not software GL
        if (!isSoftwareGl && gs.targetFps === 30 && now - lastRenderTime < 31) {
          frameId = requestAnimationFrame(tick);
          return;
        }
        lastRenderTime = now;

        const dt = Math.min(0.05, Math.max(0.001, (now - prevTime) / 1000));
        prevTime = now;
        simTime += dt;

        const cfg = configRef.current;
        const rig = rigRef.current;
        const pState = playerStateRef.current;

        // 1. Live World Sky & Weather Atmosphere
        const skyBase = SKY_PRESETS[gs.timeOfDay] ?? SKY_PRESETS.day;
        let dayFactor = skyBase.dayFactor;
        let isNight = skyBase.isNight;

        if (gs.dayNightCycle) {
          const cycleAngle = (simTime * 0.08) % (Math.PI * 2);
          dayFactor = THREE.MathUtils.clamp(0.5 + 0.5 * Math.sin(cycleAngle), 0, 1);
          isNight = dayFactor < 0.25;
          _skyColor
            .setHex(0x0f172a)
            .lerp(new THREE.Color(0xfde2c8), THREE.MathUtils.clamp(dayFactor * 1.8, 0, 1))
            .lerp(new THREE.Color(0xcbe4f9), THREE.MathUtils.clamp((dayFactor - 0.35) * 1.6, 0, 1));
          _hemiSky.setHex(0x3b4d7a).lerp(new THREE.Color(0xe0f2fe), dayFactor);
          _hemiGround.setHex(0x0f172a).lerp(new THREE.Color(0x64748b), dayFactor);
          _keyColor.setHex(0x93c5fd).lerp(new THREE.Color(0xfff9eb), dayFactor);
          _rimColor.setHex(0x818cf8).lerp(new THREE.Color(0xbfdbfe), dayFactor);
          hemi.intensity = THREE.MathUtils.lerp(0.55, 0.88, dayFactor);
          keyLight.intensity = THREE.MathUtils.lerp(0.8, 1.6, dayFactor);
          rimLight.intensity = 0.65;
        } else {
          _skyColor.setHex(skyBase.sky);
          _hemiSky.setHex(skyBase.hemiSky);
          _hemiGround.setHex(skyBase.hemiGround);
          _keyColor.setHex(skyBase.keyCol);
          _rimColor.setHex(skyBase.rimCol);
          hemi.intensity = skyBase.hemiInt;
          keyLight.intensity = skyBase.keyInt;
          rimLight.intensity = skyBase.rimInt;
        }

        // Weather tint & fog density
        let targetFogDensity = 0.0075;
        if (gs.weather === 'rain') {
          _fogColor.copy(_skyColor).lerp(new THREE.Color(0x64748b), 0.45);
          _skyColor.copy(_fogColor);
          targetFogDensity = 0.015;
          keyLight.intensity *= 0.72;
        } else if (gs.weather === 'storm') {
          _fogColor.copy(_skyColor).lerp(new THREE.Color(0x1e293b), 0.65);
          _skyColor.copy(_fogColor);
          targetFogDensity = 0.022;
          const flash = Math.sin(simTime * 11.7) * Math.sin(simTime * 3.1) > 0.96 ? 1.8 : 0;
          keyLight.intensity = keyLight.intensity * 0.55 + flash;
        } else if (gs.weather === 'snow') {
          _fogColor.copy(_skyColor).lerp(new THREE.Color(0xe2e8f0), 0.5);
          _skyColor.copy(_fogColor);
          targetFogDensity = 0.014;
        } else if (gs.weather === 'fog') {
          _fogColor.copy(_skyColor).lerp(new THREE.Color(0xcbd5e1), 0.62);
          _skyColor.copy(_fogColor);
          targetFogDensity = 0.032;
        } else {
          _fogColor.copy(_skyColor);
        }

        (scene.background as THREE.Color).copy(_skyColor);
        sceneFog.color.copy(_fogColor);
        sceneFog.density = cfg.showBaseplate ? targetFogDensity : 0.01;
        hemi.color.copy(_hemiSky);
        hemi.groundColor.copy(_hemiGround);
        keyLight.color.copy(_keyColor);
        rimLight.color.copy(_rimColor);

        baseplate.updateAtmosphere(dayFactor, isNight, simTime);
        baseplate.bouncePadLight.intensity = THREE.MathUtils.damp(
          baseplate.bouncePadLight.intensity,
          1.5,
          4.5,
          dt
        );
        updateWeatherAmbience(gs.weather, gs);

        // Weather particle update around player XZ
        const showWeatherParticles = gs.weatherEffects && cfg.showBaseplate;
        const showRain = showWeatherParticles && (gs.weather === 'rain' || gs.weather === 'storm');
        const showSnow = showWeatherParticles && gs.weather === 'snow';
        rainLines.visible = showRain;
        snowPoints.visible = showSnow;
        weatherGroup.position.set(pState.pos.x, 0, pState.pos.z);

        if (showRain) {
          const posAttr = rainGeo.getAttribute('position') as THREE.BufferAttribute;
          const arr = posAttr.array as Float32Array;
          const fallSpeed = gs.weather === 'storm' ? 34 : 24;
          for (let i = 0; i < RAIN_COUNT; i++) {
            const idx = i * 6;
            arr[idx + 1] -= fallSpeed * dt;
            arr[idx + 4] -= fallSpeed * dt;
            if (arr[idx + 1] < 0) {
              const ny = 18 + Math.random() * 4;
              arr[idx + 1] = ny;
              arr[idx + 4] = ny - 0.9;
            }
          }
          posAttr.needsUpdate = true;
        }
        if (showSnow) {
          const posAttr = snowGeo.getAttribute('position') as THREE.BufferAttribute;
          const arr = posAttr.array as Float32Array;
          for (let i = 0; i < SNOW_COUNT; i++) {
            const idx = i * 3;
            arr[idx + 1] -= 3.2 * dt;
            arr[idx] += Math.sin(simTime * 1.4 + i) * 0.45 * dt;
            if (arr[idx + 1] < 0) {
              arr[idx + 1] = 18 + Math.random() * 4;
            }
          }
          posAttr.needsUpdate = true;
        }

        // 2. Player Locomotion & Courtyard Collision Physics
        let isMovingOnFoot = false;
        const input = playerInputRef?.current;
        if (input && input.resetSpawnTriggered) {
          input.resetSpawnTriggered = false;
          doRespawn();
        }

        const prevPlayerX = pState.pos.x;
        const prevPlayerY = pState.pos.y;
        const prevPlayerZ = pState.pos.z;

        if (cfg.showBaseplate && input) {
          const inputMag = Math.hypot(input.moveX, input.moveZ);
          camera.getWorldDirection(_camFwd);
          _camFwd.y = 0;
          if (_camFwd.lengthSq() < 1e-5) _camFwd.set(0, 0, -1);
          _camFwd.normalize();
          _camRight.set(-_camFwd.z, 0, _camFwd.x);

          if (inputMag > 0.03) {
            isMovingOnFoot = true;
            _moveVec
              .set(0, 0, 0)
              .addScaledVector(_camRight, input.moveX)
              .addScaledVector(_camFwd, input.moveZ);
            if (_moveVec.lengthSq() > 1e-5) _moveVec.normalize();

            const speed =
              gs.walkSpeed * (input.isSprinting ? gs.sprintMultiplier : 1.0) * Math.min(1, inputMag);
            pState.moveSpeed = THREE.MathUtils.damp(pState.moveSpeed, speed, 14, dt);

            const nextX = pState.pos.x + _moveVec.x * pState.moveSpeed * dt;
            const nextZ = pState.pos.z + _moveVec.z * pState.moveSpeed * dt;
            const [resolvedX, resolvedZ] = baseplate.resolveHorizontalCollision(
              nextX,
              nextZ,
              pState.pos.y,
              0.72
            );

            // Auto-jump over gentle curb / terrace steps when enabled
            if (gs.autoJump && pState.isGrounded) {
              const aheadTerrain = baseplate.getTerrainHeight(resolvedX, resolvedZ);
              const heightDelta = aheadTerrain.height - pState.pos.y;
              if (heightDelta > 0.45 && heightDelta <= 1.85) {
                pState.velY = 12.2;
                pState.isGrounded = false;
                playJump(gs);
              }
            }

            pState.pos.x = resolvedX;
            pState.pos.z = resolvedZ;

            const desiredYaw =
              gs.shiftLock || input.shiftLock
                ? Math.atan2(_camFwd.x, _camFwd.z)
                : Math.atan2(_moveVec.x, _moveVec.z);
            let diff = desiredYaw - pState.rotY;
            while (diff > Math.PI) diff -= Math.PI * 2;
            while (diff < -Math.PI) diff += Math.PI * 2;
            pState.rotY += diff * Math.min(1, 12 * dt);
          } else {
            pState.moveSpeed = THREE.MathUtils.damp(pState.moveSpeed, 0, 14, dt);
            if (gs.shiftLock || input.shiftLock) {
              const desiredYaw = Math.atan2(_camFwd.x, _camFwd.z);
              let diff = desiredYaw - pState.rotY;
              while (diff > Math.PI) diff -= Math.PI * 2;
              while (diff < -Math.PI) diff += Math.PI * 2;
              pState.rotY += diff * Math.min(1, 10 * dt);
            }
          }

          // Jump trigger
          if (input.jumpTriggered) {
            input.jumpTriggered = false;
            if (pState.isGrounded) {
              pState.velY = 14.5;
              pState.isGrounded = false;
              playJump(gs);
              const j = Math.max(0.6, cfg.jiggle);
              physicsRef.current.left.velY += 2.6 * j;
              physicsRef.current.right.velY += 2.6 * j;
            }
          }

          // Vertical gravity & ground landing
          pState.velY -= 36.0 * dt;
          pState.pos.y += pState.velY * dt;

          const terrain = baseplate.getTerrainHeight(pState.pos.x, pState.pos.z);
          if (pState.pos.y <= terrain.height) {
            const impactSpeed = Math.abs(pState.velY);
            pState.pos.y = terrain.height;

            if (terrain.isBouncePad) {
              pState.velY = 26.0;
              pState.isGrounded = false;
              baseplate.pulseBounce();
              playJump(gs, true);
              const j = Math.max(0.7, cfg.jiggle);
              physicsRef.current.left.velY += 4.2 * j;
              physicsRef.current.right.velY += 4.2 * j;
              physicsRef.current.assLeft.velY += 3.8 * j;
              physicsRef.current.assRight.velY += 3.8 * j;
            } else {
              if (!pState.isGrounded && impactSpeed > 7.5) {
                playFootstep(terrain.surface, gs);
              }
              pState.velY = 0;
              pState.isGrounded = true;
            }
          } else if (pState.pos.y > terrain.height + 0.08) {
            pState.isGrounded = false;
          }

          if (pState.pos.y < -15) {
            doRespawn();
          }

          // Footstep audio cadence & stride phase
          if (isMovingOnFoot && pState.isGrounded) {
            pState.stridePhase += pState.moveSpeed * dt * 0.72;
            const stepIndex = Math.floor(pState.stridePhase / Math.PI);
            if (stepIndex !== pState.lastStepIndex) {
              pState.lastStepIndex = stepIndex;
              playFootstep(terrain.surface, gs);
            }
          }
        } else {
          pState.pos.set(0, 0, 0);
          pState.velY = 0;
          pState.isGrounded = true;
          pState.moveSpeed = 0;
        }

        // Translate camera & OrbitControls along player movement delta
        _deltaPos.set(
          pState.pos.x - prevPlayerX,
          pState.pos.y - prevPlayerY,
          pState.pos.z - prevPlayerZ
        );
        if (_deltaPos.lengthSq() > 1e-8) {
          camera.position.add(_deltaPos);
          controls.target.add(_deltaPos);
        }

        // Sync OrbitControls responsiveness & zoom limits from GameSettings
        controls.maxDistance = gs.cameraDistance;
        controls.rotateSpeed = gs.cameraSensitivity;

        // Smooth camera preset damping (relative to playerStateRef.current.pos)
        if (camTransitionActiveRef.current) {
          const targets = getCameraPresetTargets(cfg.cameraPreset, pState.pos);
          _camTargetPos.set(...targets.pos);
          _camLookTarget.set(...targets.look);
          const alpha = 1 - Math.exp(-6.5 * dt);
          camera.position.lerp(_camTargetPos, alpha);
          controls.target.lerp(_camLookTarget, alpha);
          if (
            camera.position.distanceTo(_camTargetPos) < 0.02 &&
            controls.target.distanceTo(_camLookTarget) < 0.02
          ) {
            camTransitionActiveRef.current = false;
          }
        }
        controls.update();

        // Keep directional shadow frustum & GTAO clip box centered on the player
        keyLight.target.position.copy(pState.pos);
        keyLight.position.set(
          pState.pos.x + skyBase.sunPos[0],
          pState.pos.y + skyBase.sunPos[1],
          pState.pos.z + skyBase.sunPos[2]
        );
        gtaoBox.min.set(pState.pos.x - 3.2, pState.pos.y - 0.3, pState.pos.z - 3.2);
        gtaoBox.max.set(pState.pos.x + 3.2, pState.pos.y + 6.2, pState.pos.z + 3.2);
        gtaoPass.setSceneClipBox(gtaoBox);

        // Animate NPC park visitors
        npcBundle.group.visible = cfg.showBaseplate && gs.showOtherPlayers;
        if (npcBundle.group.visible) {
          for (const npc of npcBundle.visitors) {
            const angle = simTime * npc.speed + npc.phaseOffset;
            const nx = npc.homePos.x + Math.cos(angle) * npc.walkRadius;
            const nz = npc.homePos.z + Math.sin(angle) * npc.walkRadius;
            const dx = -Math.sin(angle);
            const dz = Math.cos(angle);
            const ground = baseplate.getTerrainHeight(nx, nz);
            npc.group.position.set(nx, ground.height, nz);
            npc.group.rotation.y = Math.atan2(dx, dz);
            const stride = Math.sin(simTime * 4.8 + npc.phaseOffset);
            npc.leftHip.rotation.x = stride * 0.45;
            npc.rightHip.rotation.x = -stride * 0.45;
            npc.leftShoulder.rotation.x = -stride * 0.36;
            npc.rightShoulder.rotation.x = stride * 0.36;
            npc.headGroup.rotation.y = Math.sin(simTime * 0.9 + npc.phaseOffset) * 0.18;
            npc.nametag.sprite.visible = gs.showNametags;
          }
        }

        // Update player overhead nametag
        if (playerNametagRef.current) {
          const subtitle = gs.showTagInWorld ? `${gs.identityTag} · ${gs.styleBadge}` : '';
          playerNametagRef.current.update(gs.displayName || 'Player', subtitle, '#ec4899');
          playerNametagRef.current.sprite.visible = cfg.showBaseplate && gs.showNametags;
        }

        if (rig) {
          rig.root.position.copy(pState.pos);
          rig.root.rotation.y = pState.rotY;

          // Character motion kinematics
          let bodyY = 0;
          let torsoSwayX = 0;
          let torsoYaw = 0;
          let torsoPitch = 0;
          let headPitch = 0;
          let headYaw = 0;
          let headRoll = 0;
          let legSwing = 0;
          let armSwingL = 0;
          let armSwingR = 0;
          let armRaiseOutL = 0;
          let armRaiseOutR = 0;
          let shoulderYawL = 0;
          let shoulderYawR = 0;
          let kneeBendL = 0;
          let kneeBendR = 0;
          let elbowBendL = cfg.rigType === 'r15' ? -0.14 : 0;
          let elbowBendR = cfg.rigType === 'r15' ? -0.14 : 0;
          let clothTugPulse = 0;
          let sleeveFiddlePulse = 0;
          let strapTouchPulse = 0;
          let hairTuckPulse = 0;

          if (cfg.showBaseplate && !pState.isGrounded) {
            // Mid-air jump pose
            const rise = THREE.MathUtils.clamp(pState.velY / 14, -0.6, 1.0);
            torsoPitch = -rise * 0.08;
            armSwingL = 0.65 + rise * 0.45;
            armSwingR = -0.65 - rise * 0.45;
            armRaiseOutL = 0.32;
            armRaiseOutR = 0.32;
            legSwing = 0.25 * rise;
            if (cfg.rigType === 'r15') {
              kneeBendL = 0.48;
              kneeBendR = 0.28;
              elbowBendL = -0.42;
              elbowBendR = -0.42;
            }
          } else if (cfg.showBaseplate && isMovingOnFoot) {
            // Walk style gait selection when moving through the park
            const p = pState.stridePhase;
            const isFast = pState.moveSpeed > gs.walkSpeed * 1.25;
            const style = gs.walkStyle;

            if (style === 'walk1') {
              // Runway
              bodyY = Math.abs(Math.sin(p)) * (isFast ? 0.22 : 0.14);
              torsoSwayX = Math.sin(p) * 0.12;
              torsoYaw = Math.sin(p) * 0.18;
              torsoPitch = isFast ? 0.12 : 0.04;
              legSwing = Math.sin(p) * (isFast ? 0.85 : 0.58);
              armSwingL = Math.sin(p) * 0.42;
              armSwingR = Math.sin(p) * 0.42;
              armRaiseOutL = 0.12;
              armRaiseOutR = 0.12;
            } else if (style === 'walk2') {
              // Athletic
              bodyY = Math.abs(Math.sin(p)) * (isFast ? 0.26 : 0.16);
              torsoSwayX = Math.sin(p) * 0.06;
              torsoYaw = Math.sin(p) * 0.14;
              torsoPitch = isFast ? 0.2 : 0.1;
              legSwing = Math.sin(p) * (isFast ? 0.94 : 0.68);
              armSwingL = Math.sin(p) * 0.85;
              armSwingR = Math.sin(p) * 0.85;
              elbowBendL = cfg.rigType === 'r15' ? -0.78 : 0;
              elbowBendR = elbowBendL;
            } else if (style === 'walk3') {
              // Relaxed stroll
              bodyY = Math.abs(Math.sin(p)) * 0.09;
              torsoSwayX = Math.sin(p) * 0.05;
              torsoYaw = Math.sin(p) * 0.07;
              torsoPitch = 0.03;
              legSwing = Math.sin(p) * (isFast ? 0.72 : 0.46);
              armSwingL = Math.sin(p) * 0.34;
              armSwingR = Math.sin(p) * 0.34;
              headRoll = Math.sin(p) * 0.04;
            } else if (style === 'walk4') {
              // Energetic strut
              bodyY = Math.abs(Math.sin(p)) * (isFast ? 0.3 : 0.2);
              torsoSwayX = Math.sin(p) * 0.1;
              torsoYaw = Math.sin(p) * 0.16;
              torsoPitch = isFast ? 0.14 : 0.07;
              legSwing = Math.sin(p) * (isFast ? 0.92 : 0.65);
              armSwingL = Math.sin(p) * 0.75;
              armSwingR = Math.sin(p) * 0.75;
              armRaiseOutL = 0.18;
              armRaiseOutR = 0.18;
            } else {
              // Classic
              bodyY = Math.abs(Math.sin(p)) * (isFast ? 0.24 : 0.14);
              torsoSwayX = Math.sin(p) * (isFast ? 0.1 : 0.07);
              torsoYaw = Math.sin(p) * (isFast ? 0.14 : 0.09);
              torsoPitch = isFast ? 0.14 : 0.06;
              legSwing = Math.sin(p) * (isFast ? 0.88 : 0.56);
              armSwingL = Math.sin(p) * (isFast ? 0.8 : 0.48);
              armSwingR = Math.sin(p) * (isFast ? 0.8 : 0.48);
              if (cfg.rigType === 'r15' && isFast) {
                elbowBendL = -0.58;
                elbowBendR = -0.58;
              }
            }
            if (cfg.rigType === 'r15') {
              kneeBendL = Math.max(0, -Math.cos(p)) * (isFast ? 0.88 : 0.55);
              kneeBendR = Math.max(0, Math.cos(p)) * (isFast ? 0.88 : 0.55);
            }
          } else if (cfg.motionMode === 'idle') {
            bodyY = Math.sin(simTime * 2.1) * 0.042;
            torsoSwayX = Math.sin(simTime * 1.15) * 0.022;
            torsoPitch = Math.sin(simTime * 2.1) * 0.024;
            armSwingL = Math.sin(simTime * 2.1) * 0.055;
            armSwingR = Math.sin(simTime * 2.1) * 0.055;

            let behavior = cfg.idleBehavior;
            let phaseT = simTime;
            let segDuration = 4.5;
            const isCycled = behavior === 'auto' || behavior === 'clothAuto';

            if (behavior === 'auto') {
              const cycle = simTime % 28.0;
              if (cycle < 3.0) {
                behavior = 'breathing';
                phaseT = cycle;
                segDuration = 3.0;
              } else if (cycle < 7.2) {
                behavior = 'adjustHem';
                phaseT = cycle - 3.0;
                segDuration = 4.2;
              } else if (cycle < 11.7) {
                behavior = 'lookAround';
                phaseT = cycle - 7.2;
                segDuration = 4.5;
              } else if (cycle < 15.9) {
                behavior = 'pullSleeves';
                phaseT = cycle - 11.7;
                segDuration = 4.2;
              } else if (cycle < 19.9) {
                behavior = 'stretch';
                phaseT = cycle - 15.9;
                segDuration = 4.0;
              } else if (cycle < 24.1) {
                behavior = 'tuckHair';
                phaseT = cycle - 19.9;
                segDuration = 4.2;
              } else {
                behavior = 'liftDrop';
                phaseT = cycle - 24.1;
                segDuration = 3.9;
              }
            } else if (behavior === 'clothAuto') {
              const cycle = simTime % 18.0;
              segDuration = 4.5;
              if (cycle < 4.5) {
                behavior = 'adjustHem';
                phaseT = cycle;
              } else if (cycle < 9.0) {
                behavior = 'pullSleeves';
                phaseT = cycle - 4.5;
              } else if (cycle < 13.5) {
                behavior = 'adjustStrap';
                phaseT = cycle - 9.0;
              } else {
                behavior = 'tuckHair';
                phaseT = cycle - 13.5;
              }
            }

            const clothEnv = isCycled
              ? Math.sin(THREE.MathUtils.clamp(phaseT / segDuration, 0, 1) * Math.PI)
              : 0.5 + 0.5 * Math.sin(simTime * 1.45);
            const smoothEnv = Math.pow(Math.max(0, clothEnv), 0.72);

            if (behavior === 'lookAround') {
              const envelope = isCycled
                ? Math.sin(THREE.MathUtils.clamp(phaseT / segDuration, 0, 1) * Math.PI)
                : 1;
              const scan = Math.sin(phaseT * 1.45);
              headYaw = scan * 0.44 * envelope;
              headPitch = Math.sin(phaseT * 2.9) * 0.08 * envelope;
              headRoll = Math.sin(phaseT * 1.45) * 0.06 * envelope;
              torsoYaw = scan * 0.14 * envelope;
              torsoSwayX = Math.sin(phaseT * 0.9) * 0.04 * envelope;
            } else if (behavior === 'stretch') {
              const stretchWave = isCycled
                ? Math.sin(THREE.MathUtils.clamp(phaseT / segDuration, 0, 1) * Math.PI)
                : Math.max(0, Math.sin(simTime * 1.4));
              const lift = Math.pow(Math.max(0, stretchWave), 0.78);
              bodyY += lift * 0.09;
              torsoPitch = -lift * 0.16;
              headPitch = -lift * 0.22;
              armSwingL = lift * 2.15;
              armSwingR = -lift * 2.15;
              armRaiseOutL = lift * 0.45;
              armRaiseOutR = lift * 0.45;
              elbowBendL = cfg.rigType === 'r15' ? -0.35 * lift : 0;
              elbowBendR = elbowBendL;
            } else if (behavior === 'liftDrop') {
              const subCycle = phaseT % 2.2;
              let liftAmt = 0;
              if (subCycle < 0.75) {
                const u = subCycle / 0.75;
                liftAmt = u * u * (3 - 2 * u);
              } else if (subCycle < 1.0) {
                const u = 1 - (subCycle - 0.75) / 0.25;
                liftAmt = u * u;
              }
              bodyY += liftAmt * 0.22;
              torsoPitch = -liftAmt * 0.09;
              headPitch = liftAmt * 0.05;
              armRaiseOutL = liftAmt * 0.14;
              armRaiseOutR = liftAmt * 0.14;
              if (cfg.rigType === 'r15') {
                kneeBendL = liftAmt * 0.08;
                kneeBendR = liftAmt * 0.08;
              }
            } else if (behavior === 'adjustHem') {
              const tug = Math.max(0, Math.sin(phaseT * 4.4)) * smoothEnv;
              torsoPitch = 0.09 * smoothEnv + tug * 0.03;
              headPitch = 0.16 * smoothEnv;
              torsoSwayX = Math.sin(phaseT * 1.8) * 0.03 * smoothEnv;
              armSwingL = (0.44 - tug * 0.14) * smoothEnv;
              armSwingR = -(0.44 - tug * 0.14) * smoothEnv;
              armRaiseOutL = -0.18 * smoothEnv;
              armRaiseOutR = -0.18 * smoothEnv;
              elbowBendL = -(0.56 + tug * 0.22) * smoothEnv;
              elbowBendR = -(0.56 + tug * 0.22) * smoothEnv;
              clothTugPulse = tug;
            } else if (behavior === 'pullSleeves') {
              const pull = (0.5 + 0.5 * Math.sin(phaseT * 4.2)) * smoothEnv;
              torsoYaw = 0.12 * smoothEnv;
              headYaw = 0.22 * smoothEnv;
              headPitch = 0.15 * smoothEnv;
              armSwingL = 0.48 * smoothEnv;
              armRaiseOutL = -0.14 * smoothEnv;
              elbowBendL = -0.62 * smoothEnv;
              armSwingR = -(0.68 + pull * 0.16) * smoothEnv;
              armRaiseOutR = -(0.46 + pull * 0.08) * smoothEnv;
              shoulderYawR = 0.35 * smoothEnv;
              elbowBendR = -(0.88 + pull * 0.22) * smoothEnv;
              sleeveFiddlePulse = pull;
            } else if (behavior === 'adjustStrap') {
              const fiddle = (0.5 + 0.5 * Math.sin(phaseT * 4.0)) * smoothEnv;
              headPitch = 0.1 * smoothEnv;
              headYaw = 0.14 * smoothEnv;
              headRoll = 0.1 * smoothEnv;
              armSwingL = (0.98 + fiddle * 0.12) * smoothEnv;
              armRaiseOutL = -0.28 * smoothEnv;
              shoulderYawL = -0.22 * smoothEnv;
              elbowBendL = -(1.18 + fiddle * 0.18) * smoothEnv;
              armSwingR = -0.14 * smoothEnv;
              strapTouchPulse = fiddle;
            } else if (behavior === 'tuckHair') {
              const pat = (0.5 + 0.5 * Math.sin(phaseT * 3.6)) * smoothEnv;
              headRoll = -0.16 * smoothEnv;
              headYaw = -0.18 * smoothEnv;
              armSwingR = -(1.38 + pat * 0.16) * smoothEnv;
              armRaiseOutR = (0.24 - pat * 0.06) * smoothEnv;
              elbowBendR = -(1.28 + pat * 0.16) * smoothEnv;
              hairTuckPulse = pat;
            } else if (behavior === 'checkSocks') {
              const smoothWave = Math.sin(phaseT * 2.2) * 0.5 + 0.5;
              const e = Math.pow(smoothWave, 0.8);
              torsoPitch = 0.18 * e;
              headPitch = 0.24 * e;
              legSwing = 0.42 * e;
              kneeBendL = cfg.rigType === 'r15' ? 0.65 * e : 0;
              armSwingL = 0.68 * e;
              armSwingR = -0.68 * e;
              armRaiseOutL = -0.14 * e;
              armRaiseOutR = -0.14 * e;
              elbowBendL = -0.45 * e;
              elbowBendR = -0.45 * e;
            }

            if (cfg.showCucumber && cfg.cucumberIdleMode !== 'still') {
              const bulgeDamp = isCucumberBulgeActive(cfg) ? 0.25 : 1.0;
              const j = Math.max(0.55, cfg.jiggle) * bulgeDamp;
              const spd = cfg.cucumberIdleSpeed;
              const cuk = physicsRef.current.cucumber;

              if (cfg.cucumberIdleMode === 'twitch') {
                if (simTime >= nextCucumberTwitch) {
                  const sideImpulse = Math.sin(simTime * 19.3) * 3.8 * j;
                  cuk.omegaX += 5.4 * j;
                  cuk.omegaZ += sideImpulse;
                  cuk.velY += 2.3 * j;
                  cuk.velZ += 1.6 * j;
                  const baseDelay = 1.35 + (Math.sin(simTime * 7.7) + 1) * 0.85;
                  nextCucumberTwitch = simTime + baseDelay / Math.max(0.4, spd);
                }
              } else if (cfg.cucumberIdleMode === 'sway') {
                const wave = Math.sin(simTime * 2.6 * spd);
                const pitchWave = Math.cos(simTime * 5.2 * spd);
                cuk.omegaZ += wave * 11.5 * j * dt;
                cuk.omegaX += pitchWave * 3.8 * j * dt;
                cuk.omegaY += Math.sin(simTime * 2.6 * spd) * 4.5 * j * dt;
              } else if (cfg.cucumberIdleMode === 'bob') {
                const bounceWave = Math.sin(simTime * 4.2 * spd);
                cuk.omegaX += bounceWave * 14.0 * j * dt;
                cuk.velY += bounceWave * 4.4 * j * dt;
              } else if (cfg.cucumberIdleMode === 'pulse') {
                const beat = Math.pow(Math.max(0, Math.sin(simTime * 3.4 * spd)), 3);
                cuk.velZ += beat * 7.2 * j * dt;
                cuk.velY += beat * 3.2 * j * dt;
                cuk.omegaX += beat * 9.5 * j * dt;
              } else if (cfg.cucumberIdleMode === 'tremble') {
                const s1 = Math.sin(simTime * 24.0 * spd);
                const s2 = Math.cos(simTime * 19.0 * spd);
                cuk.omegaX += s1 * 18.0 * j * dt;
                cuk.omegaZ += s2 * 14.5 * j * dt;
                cuk.velX += s2 * 2.4 * j * dt;
                cuk.velY += s1 * 2.4 * j * dt;
              }
            }
          } else if (cfg.motionMode === 'walk') {
            const p = simTime * 6.2;
            bodyY = Math.abs(Math.sin(p)) * 0.14;
            torsoSwayX = Math.sin(p) * 0.07;
            torsoYaw = Math.sin(p) * 0.09;
            torsoPitch = 0.06;
            legSwing = Math.sin(p) * 0.56;
            armSwingL = Math.sin(p) * 0.48;
            armSwingR = Math.sin(p) * 0.48;
            if (cfg.rigType === 'r15') {
              kneeBendL = Math.max(0, -Math.cos(p)) * 0.55;
              kneeBendR = Math.max(0, Math.cos(p)) * 0.55;
              elbowBendL = -0.25;
              elbowBendR = -0.25;
            }
          } else if (cfg.motionMode === 'sprint') {
            const p = simTime * 10.6;
            bodyY = Math.abs(Math.sin(p)) * 0.28;
            torsoSwayX = Math.sin(p) * 0.11;
            torsoYaw = Math.sin(p) * 0.16;
            torsoPitch = 0.16;
            legSwing = Math.sin(p) * 0.92;
            armSwingL = Math.sin(p) * 0.85;
            armSwingR = Math.sin(p) * 0.85;
            if (cfg.rigType === 'r15') {
              kneeBendL = Math.max(0, -Math.cos(p)) * 0.95;
              kneeBendR = Math.max(0, Math.cos(p)) * 0.95;
              elbowBendL = -0.68;
              elbowBendR = -0.68;
            }
          } else if (cfg.motionMode === 'bounce') {
            const p = simTime * 4.4;
            const hop = Math.max(0, Math.sin(p));
            bodyY = (hop > 0 ? hop * (1.42 - 0.42 * hop) : 0) * 0.78;
            torsoPitch = Math.cos(p) * 0.12;
            armSwingL = -hop * 0.45;
            armSwingR = hop * 0.45;
            if (cfg.rigType === 'r15') {
              kneeBendL = hop * 0.35;
              kneeBendR = hop * 0.35;
              elbowBendL = -0.4;
              elbowBendR = -0.4;
            }
          } else if (cfg.motionMode === 'pose') {
            if (cfg.poseSeed !== lastSeenPoseSeed) {
              lastSeenPoseSeed = cfg.poseSeed;
              const j = Math.max(0.5, cfg.jiggle);
              const aj = Math.max(0.5, cfg.assJiggle);
              physicsRef.current.left.omegaX += 3.5 * j;
              physicsRef.current.right.omegaX += 3.5 * j;
              physicsRef.current.assLeft.omegaX -= 3.2 * aj;
              physicsRef.current.assRight.omegaX -= 3.2 * aj;
              physicsRef.current.cucumber.omegaX += 3.2 * j;
            }
            const target = computeRandomPose(cfg.poseSeed, cfg.rigType === 'r15');
            const lambda = 9.0;
            poseBlend.bodyY = THREE.MathUtils.damp(poseBlend.bodyY, target.bodyY, lambda, dt);
            poseBlend.torsoSwayX = THREE.MathUtils.damp(
              poseBlend.torsoSwayX,
              target.torsoSwayX,
              lambda,
              dt
            );
            poseBlend.torsoYaw = THREE.MathUtils.damp(poseBlend.torsoYaw, target.torsoYaw, lambda, dt);
            poseBlend.torsoPitch = THREE.MathUtils.damp(
              poseBlend.torsoPitch,
              target.torsoPitch,
              lambda,
              dt
            );
            poseBlend.headPitch = THREE.MathUtils.damp(
              poseBlend.headPitch,
              target.headPitch,
              lambda,
              dt
            );
            poseBlend.headYaw = THREE.MathUtils.damp(poseBlend.headYaw, target.headYaw, lambda, dt);
            poseBlend.headRoll = THREE.MathUtils.damp(poseBlend.headRoll, target.headRoll, lambda, dt);
            poseBlend.legSwing = THREE.MathUtils.damp(poseBlend.legSwing, target.legSwing, lambda, dt);
            poseBlend.armSwingL = THREE.MathUtils.damp(
              poseBlend.armSwingL,
              target.armSwingL,
              lambda,
              dt
            );
            poseBlend.armSwingR = THREE.MathUtils.damp(
              poseBlend.armSwingR,
              target.armSwingR,
              lambda,
              dt
            );
            poseBlend.armRaiseOut = THREE.MathUtils.damp(
              poseBlend.armRaiseOut,
              target.armRaiseOut,
              lambda,
              dt
            );
            poseBlend.kneeBendL = THREE.MathUtils.damp(
              poseBlend.kneeBendL,
              target.kneeBendL,
              lambda,
              dt
            );
            poseBlend.kneeBendR = THREE.MathUtils.damp(
              poseBlend.kneeBendR,
              target.kneeBendR,
              lambda,
              dt
            );
            poseBlend.elbowBend = THREE.MathUtils.damp(
              poseBlend.elbowBend,
              target.elbowBend,
              lambda,
              dt
            );

            const breathe = Math.sin(simTime * 2.1) * 0.015;
            bodyY = poseBlend.bodyY + breathe;
            torsoSwayX = poseBlend.torsoSwayX;
            torsoYaw = poseBlend.torsoYaw;
            torsoPitch = poseBlend.torsoPitch + breathe * 0.6;
            headPitch = poseBlend.headPitch;
            headYaw = poseBlend.headYaw;
            headRoll = poseBlend.headRoll;
            legSwing = poseBlend.legSwing;
            armSwingL = poseBlend.armSwingL;
            armSwingR = poseBlend.armSwingR;
            armRaiseOutL = poseBlend.armRaiseOut;
            armRaiseOutR = poseBlend.armRaiseOut;
            kneeBendL = poseBlend.kneeBendL;
            kneeBendR = poseBlend.kneeBendR;
            elbowBendL = poseBlend.elbowBend;
            elbowBendR = poseBlend.elbowBend;
          }

          rig.bodyGroup.position.y = bodyY;
          rig.torsoGroup.position.x = torsoSwayX;
          rig.torsoGroup.rotation.set(torsoPitch, torsoYaw, -torsoSwayX * 0.35);
          rig.headGroup.rotation.set(
            -torsoPitch * 0.45 + headPitch,
            -torsoYaw * 0.5 + headYaw,
            headRoll
          );

          rig.leftHip.rotation.x = legSwing;
          rig.rightHip.rotation.x = -legSwing;
          rig.leftKnee.rotation.x = kneeBendL;
          rig.rightKnee.rotation.x = kneeBendR;

          rig.leftShoulder.rotation.set(
            rig.hasGear && !isMovingOnFoot && cfg.motionMode === 'idle' && cfg.idleBehavior !== 'stretch'
              ? -Math.max(0.55, armSwingL + 0.55)
              : -armSwingL,
            shoulderYawL,
            -armRaiseOutL
          );
          rig.rightShoulder.rotation.set(armSwingR, shoulderYawR, armRaiseOutR);
          rig.leftElbow.rotation.x = elbowBendL;
          rig.rightElbow.rotation.x = elbowBendR;

          // Keep contact shadow anchored to current terrain underneath player
          const curTerrain = cfg.showBaseplate
            ? baseplate.getTerrainHeight(pState.pos.x, pState.pos.z).height
            : 0;
          const heightAboveGround = Math.max(0, pState.pos.y - curTerrain);
          contactShadow.position.set(pState.pos.x, curTerrain + 0.015, pState.pos.z);
          const shadowScale = THREE.MathUtils.clamp(
            1 - (bodyY + heightAboveGround) * 0.12,
            0.45,
            1.0
          );
          contactShadow.scale.set(shadowScale, shadowScale, 1);

          // Torso linear + vertical locomotion acceleration for soft-body jiggle coupling
          const worldTorsoY = rig.propBounds.worldTorsoY + pState.pos.y + bodyY;
          const velY = (worldTorsoY - prevTorsoY) / dt;
          const velX = (torsoSwayX - prevTorsoX) / dt;
          const pitchVel = (torsoPitch - prevTorsoPitch) / dt;
          const accelY = (velY - prevTorsoVelY) / dt;
          const accelX = (velX - prevTorsoVelX) / dt;
          const accelPitch = (pitchVel - prevTorsoPitchVel) / dt;
          prevTorsoY = worldTorsoY;
          prevTorsoX = torsoSwayX;
          prevTorsoPitch = torsoPitch;
          prevTorsoVelY = velY;
          prevTorsoVelX = velX;
          prevTorsoPitchVel = pitchVel;

          const clampedAccelX = Math.tanh(accelX / 42) * 42;
          const clampedAccelY = Math.tanh(accelY / 42) * 42;
          const clampedAccelPitch = Math.tanh(accelPitch / 42) * 42;
          const idleTissueWave =
            !isMovingOnFoot && cfg.motionMode === 'idle'
              ? Math.sin(simTime * 2.1) * 2.2 * cfg.jiggle
              : 0;

          const yawVel = torsoYaw * 2.5;
          stepSoftBodyTissue(
            physicsRef.current.left,
            dt,
            clampedAccelX,
            clampedAccelY + idleTissueWave,
            clampedAccelPitch,
            yawVel,
            cfg,
            -1.0
          );
          stepSoftBodyTissue(
            physicsRef.current.right,
            dt,
            clampedAccelX,
            (clampedAccelY + idleTissueWave) * 1.05,
            clampedAccelPitch,
            -yawVel,
            cfg,
            1.0
          );

          stepCucumber(
            physicsRef.current.cucumber,
            dt,
            accelX * 0.85,
            accelY * 1.1,
            accelPitch,
            yawVel * 0.7,
            cfg
          );
          stepSoftBodyTissue(
            physicsRef.current.assLeft,
            dt,
            clampedAccelX,
            clampedAccelY,
            -clampedAccelPitch * 0.9,
            -yawVel * 0.85,
            cfg,
            -1.0,
            cfg.assJiggle,
            true
          );
          stepSoftBodyTissue(
            physicsRef.current.assRight,
            dt,
            clampedAccelX,
            clampedAccelY * 1.05,
            -clampedAccelPitch * 0.9,
            yawVel * 0.85,
            cfg,
            1.0,
            cfg.assJiggle,
            true
          );

          const applyPropTransform = (
            swingGroup: THREE.Group,
            tetherLine: THREE.Line | null,
            st: PendulumState,
            stretchAmount = 1.0,
            jiggleFactor = cfg.jiggle
          ) => {
            swingGroup.position.set(st.dispX, st.dispY, st.dispZ);
            swingGroup.rotation.set(st.thetaX, st.twistY, st.thetaZ);
            const stretchY = THREE.MathUtils.clamp(
              1 +
                (st.velY * 0.024 - st.dispY * 0.45) *
                  Math.min(1.8, jiggleFactor) *
                  stretchAmount,
              0.84,
              1.18
            );
            const squashXZ = 1 / Math.sqrt(stretchY);
            swingGroup.scale.set(squashXZ, stretchY, squashXZ);

            if (cfg.showGizmos && tetherLine && tetherLine.visible) {
              const posAttr = tetherLine.geometry.attributes.position as THREE.BufferAttribute;
              posAttr.setXYZ(1, st.dispX, st.dispY, st.dispZ);
              posAttr.needsUpdate = true;
            }
          };

          applyPropTransform(
            rig.leftProp.swingGroup,
            rig.leftProp.tetherLine,
            physicsRef.current.left
          );
          applyPropTransform(
            rig.rightProp.swingGroup,
            rig.rightProp.tetherLine,
            physicsRef.current.right
          );
          applyPropTransform(
            rig.assLeft.swingGroup,
            null,
            physicsRef.current.assLeft,
            0.78,
            cfg.assJiggle
          );
          applyPropTransform(
            rig.assRight.swingGroup,
            null,
            physicsRef.current.assRight,
            0.78,
            cfg.assJiggle
          );
          applyPropTransform(
            rig.cucumberProp.swingGroup,
            rig.cucumberProp.tetherLine,
            physicsRef.current.cucumber,
            isCucumberBulgeActive(cfg) ? 0.22 : 0.45
          );

          const restSagL = (0.038 * cfg.gravity + 0.028 * cfg.sag) * cfg.scale;
          const squashYL = THREE.MathUtils.clamp(
            1 +
              (physicsRef.current.left.velY * 0.02 +
                (physicsRef.current.left.dispY + restSagL) * 0.45),
            0.86,
            1.14
          );
          const squashXZL = 1 / Math.sqrt(squashYL);

          const squashYR = THREE.MathUtils.clamp(
            1 +
              (physicsRef.current.right.velY * 0.02 +
                (physicsRef.current.right.dispY + restSagL) * 0.45),
            0.86,
            1.14
          );
          const squashXZR = 1 / Math.sqrt(squashYR);

          const breatheAmt = Math.sin(simTime * 2.1);

          if (rig.softBodyTorso) {
            deformTorsoSoftBody(rig.softBodyTorso, {
              time: simTime,
              dt,
              leftDispX: physicsRef.current.left.dispX,
              leftDispY: physicsRef.current.left.dispY,
              leftDispZ: physicsRef.current.left.dispZ,
              leftThetaX: physicsRef.current.left.thetaX,
              leftThetaZ: physicsRef.current.left.thetaZ,
              leftSquashXZ: squashXZL,
              leftSquashY: squashYL,
              rightDispX: physicsRef.current.right.dispX,
              rightDispY: physicsRef.current.right.dispY,
              rightDispZ: physicsRef.current.right.dispZ,
              rightThetaX: physicsRef.current.right.thetaX,
              rightThetaZ: physicsRef.current.right.thetaZ,
              rightSquashXZ: squashXZR,
              rightSquashY: squashYR,
              assLeftDispY: physicsRef.current.assLeft.dispY,
              assLeftDispZ: physicsRef.current.assLeft.dispZ,
              assRightDispY: physicsRef.current.assRight.dispY,
              assRightDispZ: physicsRef.current.assRight.dispZ,
              breatheAmt,
              chestScale: cfg.scale,
              showChest: cfg.showChest,
              chestPeakX: 0.38 + cfg.offsetX * 0.14,
              chestPeakY: -0.06 + cfg.offsetY * 0.2,
              showAss: cfg.showAss,
              assScale: cfg.assScale,
              assPeakX: 0.39 + cfg.assOffsetX * 0.15,
              assPeakY: -0.68 + cfg.assOffsetY * 0.15,
            });
          }

          const clothSpeed = isMovingOnFoot
            ? Math.min(4.6, pState.moveSpeed * 0.28)
            : cfg.motionMode === 'sprint'
              ? 4.2
              : cfg.motionMode === 'walk'
                ? 2.2
                : cfg.motionMode === 'bounce'
                  ? 1.6
                  : 0.15;
          updateClothingDynamics(rig.clothing3D, {
            time: simTime,
            dt,
            moveSpeed: clothSpeed,
            velY,
            torsoSwayX,
            torsoPitch,
            torsoYaw,
            headPitch,
            headRoll,
            leftLegSwing: legSwing,
            rightLegSwing: -legSwing,
            clothTugPulse,
            sleeveFiddlePulse,
            strapTouchPulse,
            hairTuckPulse,
            bulgeTentOffset: isCucumberBulgeActive(cfg)
              ? THREE.MathUtils.clamp(
                  0.08 * cfg.cucumberScale * cfg.cucumberThickness,
                  0.05,
                  0.16
                )
              : 0,
            assTentOffset: cfg.showAss
              ? THREE.MathUtils.clamp(
                  0.16 * cfg.assScale +
                    Math.max(0, cfg.assOffsetZ) * 0.4 -
                    physicsRef.current.assLeft.dispZ * 0.35,
                  0.06,
                  0.42
                )
              : 0,
          });
        }

        composer.render();

        // Update FPS / coordinates HUD every 350ms if listener registered
        statsFrames++;
        if (now - statsLastUpdate >= 350) {
          const fps = Math.round((statsFrames * 1000) / (now - statsLastUpdate));
          statsFrames = 0;
          statsLastUpdate = now;
          onStatsUpdateRef.current?.(fps, {
            x: pState.pos.x,
            y: pState.pos.y,
            z: pState.pos.z,
          });
        }

        scheduleNext();
      };

      frameId = requestAnimationFrame(tick);

      return () => {
        disposed = true;
        cancelAnimationFrame(frameId);
        window.clearTimeout(frameId);
        resizeObserver.disconnect();
        renderer.domElement.removeEventListener('pointerdown', onPointerDown);
        renderer.domElement.removeEventListener('pointermove', onPointerMove);
        window.removeEventListener('pointerup', onPointerUp);
        renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
        renderer.domElement.removeEventListener('webglcontextrestored', handleContextRestored);
        controls.dispose();
        composerRef.current = null;
        renderPass.dispose();
        gtaoPass.dispose();
        gtaoPass.gtaoMaterial.dispose();
        gtaoPass.blendMaterial.dispose();
        outputPass.dispose();
        composer.dispose();
        if (rigRef.current) {
          if (playerNametagRef.current) {
            rigRef.current.root.remove(playerNametagRef.current.sprite);
          }
          rigRef.current.dispose();
          rigRef.current = null;
        }
        if (playerNametagRef.current) {
          playerNametagRef.current.dispose();
          playerNametagRef.current = null;
        }
        if (texturesRef.current) {
          texturesRef.current.dispose();
          texturesRef.current = null;
        }
        if (baseplateRef.current) {
          scene.remove(baseplateRef.current.group);
          baseplateRef.current.dispose();
          baseplateRef.current = null;
        }
        npcBundle.dispose();
        rainGeo.dispose();
        rainMat.dispose();
        snowGeo.dispose();
        snowMat.dispose();
        disposeAudioEngine();
        envTex.dispose();
        shadowTex.dispose();
        stageGroup.traverse((obj) => {
          if ((obj as THREE.Mesh).isMesh) {
            const m = obj as THREE.Mesh;
            m.geometry.dispose();
            if (Array.isArray(m.material)) m.material.forEach((mm) => mm.dispose());
            else m.material.dispose();
          }
        });
        renderer.dispose();
        if (renderer.domElement.parentNode === mount) {
          mount.removeChild(renderer.domElement);
        }
        rendererRef.current = null;
      };
    }, []);

    // React to camera preset changes smoothly
    useEffect(() => {
      if (lastCamPresetRef.current !== config.cameraPreset) {
        lastCamPresetRef.current = config.cameraPreset;
        camTransitionActiveRef.current = true;
      }
    }, [config.cameraPreset]);

    // React to Baseplate visibility & theme changes
    useEffect(() => {
      if (baseplateRef.current && stageGroupRef.current) {
        baseplateRef.current.group.visible = config.showBaseplate;
        stageGroupRef.current.visible = !config.showBaseplate;
        if (!config.showBaseplate) {
          playerStateRef.current.pos.set(0, 0, 0);
        } else if (playerStateRef.current.pos.lengthSq() < 0.01) {
          playerStateRef.current.pos.set(0, 0.1, 0);
        }
      }
    }, [config.showBaseplate]);

    useEffect(() => {
      baseplateRef.current?.updateTheme(config.baseplateTheme);
    }, [config.baseplateTheme]);

    // React to Graphics, Shadow, GTAO, and Outline settings immediately
    useEffect(() => {
      const renderer = rendererRef.current;
      const composer = composerRef.current;
      const gtaoPass = gtaoPassRef.current;
      const keyLight = keyLightRef.current;
      const mount = mountRef.current;

      if (renderer && composer && mount) {
        const isSw = isSoftwareGlRef.current;
        const dpr = window.devicePixelRatio || 1;
        const nextPr = isSw
          ? 1
          : gameSettings.renderScale === 'eco'
            ? 0.75
            : gameSettings.renderScale === 'crisp'
              ? Math.min(dpr, 2)
              : Math.min(dpr, 1.25);

        renderer.setPixelRatio(nextPr);
        composer.setPixelRatio(nextPr);
        const w = Math.max(1, mount.clientWidth);
        const h = Math.max(1, mount.clientHeight);
        const aoScale = isSw ? 0.45 : 0.6;
        gtaoPass?.setSize(
          Math.max(256, Math.round(w * nextPr * aoScale)),
          Math.max(256, Math.round(h * nextPr * aoScale))
        );

        renderer.shadowMap.enabled = !isSw && gameSettings.shadows;
        if (keyLight) {
          keyLight.castShadow = !isSw && gameSettings.shadows;
        }
      }
      if (gtaoPass) {
        gtaoPass.enabled = gameSettings.ambientOcclusion;
      }
      if (rigRef.current) {
        applyOutlineSettings(rigRef.current, configRef.current, gameSettings);
      }
    }, [
      gameSettings.renderScale,
      gameSettings.shadows,
      gameSettings.ambientOcclusion,
      gameSettings.outlineMode,
      gameSettings.outlineColor,
      gameSettings.outlineBrightness,
      gameSettings.outlineThickness,
    ]);

    // Sync avatar textures / rig geometry / props when structural or texture parameters change
    useEffect(() => {
      if (!didInitialRigSyncRef.current) return;
      syncRigProperties(
        config,
        loadedShirtImage,
        true,
        robloxImages,
        robloxMeshes,
        robloxBodyBundle,
        robloxObjModel
      );
    }, [
      config.rigType,
      config.bodyType,
      config.showChest,
      config.skinTone,
      config.femaleFace,
      config.hairStyle,
      config.hairColor,
      config.shirtPreset,
      config.shirtBgColor,
      config.outerwearPreset,
      config.outerwearBgColor,
      config.bottomPreset,
      config.bottomBgColor,
      config.legwear,
      config.legwearColor,
      config.footwear,
      config.footwearColor,
      config.chokerStyle,
      config.headAccessory,
      config.armWarmers,
      config.thighGarters,
      config.accessoryColor,
      config.shirtGraphicText,
      config.customShirtUrl,
      config.shirtUploadMode,
      config.melonTint,
      config.addStripes,
      config.robloxAvatar,
      loadedShirtImage,
      robloxImages,
      robloxMeshes,
      robloxBodyBundle,
      robloxObjModel,
    ]);

    // Lightweight UV / offset / finish sync without rebuilding meshes
    useEffect(() => {
      if (!didInitialRigSyncRef.current) return;
      syncRigProperties(config, loadedShirtImage, false);
    }, [
      config.showChest,
      config.propMode,
      config.shape,
      config.scale,
      config.sag,
      config.finish,
      config.addStem,
      config.cropToChest,
      config.wrapSides,
      config.offsetX,
      config.offsetY,
      config.offsetZ,
      config.upperAngle,
      config.showGizmos,
      config.showOutline,
      config.showAss,
      config.assShape,
      config.assClothMode,
      config.assScale,
      config.assSag,
      config.assOffsetX,
      config.assOffsetY,
      config.assOffsetZ,
      config.showCucumber,
      config.cucumberScale,
      config.cucumberLength,
      config.cucumberThickness,
      config.cucumberPitch,
      config.cucumberShape,
      config.cucumberColorMode,
      config.cucumberBulgeMode,
    ]);

    return (
      <div
        className="relative w-full h-full select-none overflow-hidden bg-[#cbe4f9]"
        onDragOver={(e) => {
          e.preventDefault();
          setDragHoveringFile(true);
        }}
        onDragLeave={() => setDragHoveringFile(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragHoveringFile(false);
          const file = e.dataTransfer.files?.[0];
          if (file && file.type.startsWith('image/')) {
            onDropImageFile(file);
          }
        }}
      >
        <div ref={mountRef} className="w-full h-full" />

        {dragHoveringFile && (
          <div className="pointer-events-none absolute inset-6 border-2 border-dashed border-emerald-700 rounded-2xl bg-white/85 flex items-center justify-center z-20">
            <div className="text-center space-y-1">
              <p className="text-base font-semibold text-slate-900">
                Drop Shirt PNG or UV Template
              </p>
              <p className="text-xs text-slate-600">
                Applies immediately to the 3D avatar and chest-projected meshes
              </p>
            </div>
          </div>
        )}

        {(webglUnavailable || contextLost) && (
          <div className="absolute inset-0 bg-slate-100 flex items-center justify-center p-8 z-30">
            <div className="max-w-md bg-white border border-slate-200 rounded-xl p-6 text-center space-y-2">
              <h2 className="text-base font-semibold text-slate-900">
                {contextLost ? '3D Graphics Context Paused' : 'WebGL 3D Viewport Unavailable'}
              </h2>
              <p className="text-xs text-slate-600 leading-relaxed">
                {contextLost
                  ? 'Your browser temporarily reclaimed GPU memory. Restore the tab or reload to resume live 3D rendering.'
                  : 'Hardware or software WebGL acceleration is disabled in this browser context.'}
              </p>
            </div>
          </div>
        )}
      </div>
    );
  }
);

StudioViewport.displayName = 'StudioViewport';
