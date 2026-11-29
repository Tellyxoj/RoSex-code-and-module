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
  PlayerInputState,
  RobloxBodyBundle,
  StudioConfig,
} from '../types/studio';
import {
  AvatarRigHandles,
  createAvatarRig,
  createOutlineGeometry,
  sculptChestPropSag,
  sculptCucumberShape,
} from '../utils/avatarBuilder';
import { BaseplateHandles, buildBaseplate } from '../utils/baseplateBuilder';
import {
  applyChestProjectedUVs,
  applySphericalUVs,
  AvatarTextureBundle,
  createAvatarTextureBundle,
} from '../utils/shirtTextures';
import { RobloxImageCache, RobloxMeshCache } from '../utils/robloxAssets';

export interface StudioViewportHandle {
  kickPhysics: () => void;
  resetPhysics: () => void;
  resetPlayerToSpawn: () => void;
  captureSnapshot: () => string | null;
  captureThumbnail: () => string | null;
}

interface StudioViewportProps {
  config: StudioConfig;
  loadedShirtImage: HTMLImageElement | null;
  robloxImages: RobloxImageCache;
  robloxMeshes?: RobloxMeshCache;
  robloxBodyBundle?: RobloxBodyBundle | null;
  robloxObjModel?: THREE.Group | null;
  onDropImageFile: (file: File) => void;
  playerInputRef?: React.MutableRefObject<PlayerInputState>;
}

interface PendulumState {
  thetaX: number; // pitch (forward/back swing)
  thetaZ: number; // roll (side swing)
  twistY: number; // axial twist
  omegaX: number;
  omegaZ: number;
  omegaY: number;
  dispX: number; // 3D elastic center displacement
  dispY: number;
  dispZ: number;
  velX: number;
  velY: number;
  velZ: number;
}

const _camTargetPos = new THREE.Vector3();
const _camLookTarget = new THREE.Vector3();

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

function getCameraPresetTargets(preset: StudioConfig['cameraPreset']): {
  pos: [number, number, number];
  look: [number, number, number];
} {
  switch (preset) {
    case 'front':
      return { pos: [0, 3.1, 7.2], look: [0, 2.75, 0] };
    case 'side':
      return { pos: [7.0, 3.05, 0.45], look: [0, 2.75, 0.25] };
    case 'closeup':
      return { pos: [0.65, 3.35, 3.7], look: [0, 3.15, 0.6] };
    case 'threeQuarter':
    default:
      return { pos: [3.2, 3.6, 6.4], look: [0, 2.7, 0.15] };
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

export const StudioViewport = forwardRef<StudioViewportHandle, StudioViewportProps>(
  (
    {
      config,
      loadedShirtImage,
      robloxImages,
      robloxMeshes = {},
      robloxBodyBundle = null,
      robloxObjModel = null,
      onDropImageFile,
      playerInputRef,
    },
    ref
  ) => {
    const mountRef = useRef<HTMLDivElement | null>(null);
    const configRef = useRef<StudioConfig>(config);
    configRef.current = config;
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

    const [webglUnavailable, setWebglUnavailable] = useState(false);
    const [contextLost, setContextLost] = useState(false);
    const [dragHoveringFile, setDragHoveringFile] = useState(false);

    const rigRef = useRef<AvatarRigHandles | null>(null);
    const texturesRef = useRef<AvatarTextureBundle | null>(null);
    const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
    const composerRef = useRef<EffectComposer | null>(null);
    const sceneRef = useRef<THREE.Scene | null>(null);
    const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
    const controlsRef = useRef<OrbitControls | null>(null);
    const baseplateRef = useRef<BaseplateHandles | null>(null);
    const stageGroupRef = useRef<THREE.Group | null>(null);
    const camTransitionActiveRef = useRef(false);
    const lastCamPresetRef = useRef<StudioConfig['cameraPreset']>(config.cameraPreset);
    const lastCucumberShapeRef = useRef<CucumberShape>(config.cucumberShape);

    const playerStateRef = useRef({
      pos: new THREE.Vector3(0, 0.04, 0),
      velY: 0,
      rotY: 0,
      isGrounded: true,
      moveSpeed: 0,
      stridePhase: 0,
    });
    const prevPlayerPosRef = useRef({ x: 0, y: 0.04, z: 0 });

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
      cucumber: PendulumState;
    }>({
      left: { ...createEmptyPendulumState(), thetaX: 0.04, thetaZ: -0.02 },
      right: { ...createEmptyPendulumState(), thetaX: 0.04, thetaZ: 0.02 },
      cucumber: { ...createEmptyPendulumState(), thetaX: 0.05 },
    });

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
        scene.add(nextRig.root);
      }

      const activeRig = rigRef.current!;
      const activeBundle = texturesRef.current!;
      const pb = activeRig.propBounds;

      // Update center-rigged prop scale, offsets, stem visibility, gizmos, and UV chest projection
      const shapeScaleX = nextConfig.shape === 'oval' ? 0.9 : 1.0;
      const shapeScaleY = nextConfig.shape === 'oval' ? 1.16 : 1.0;
      const shapeScaleZ = nextConfig.shape === 'oval' ? 0.9 : 1.0;
      const yBias = nextConfig.rigType === 'r15' ? -0.04 : 0;
      const attachY = nextConfig.offsetY + yBias + pb.chestYOffset;
      const attachZ = -nextConfig.offsetZ + (pb.chestFrontZ - 0.5);
      const centerOffsetY = attachY;
      const torsoW = pb.torsoW;
      const torsoH = pb.torsoH;
      const propBaseScale = nextConfig.scale * pb.propScaleFactor;

      activeRig.waistBeltMesh.visible = false;
      activeRig.skirtMesh.visible = nextConfig.bottomPreset === 'pleatedSkirt';
      activeRig.skirtMaterial.color.set(nextConfig.bottomBgColor || '#18181b');
      for (const ol of activeRig.outlineMeshes) {
        ol.visible = nextConfig.showOutline;
      }
      activeRig.propMaterial.map =
        nextConfig.propMode === 'shirtSync'
          ? activeBundle.torsoFrontTex
          : activeBundle.melonRindTex;
      applyMaterialFinish(activeRig.propMaterial, nextConfig.finish);

      const coneRad = Math.tan(THREE.MathUtils.degToRad(nextConfig.upperAngle)) * 0.85;

      const updateSide = (side: 'left' | 'right') => {
        const prop = side === 'left' ? activeRig.leftProp : activeRig.rightProp;
        const xSign = side === 'left' ? -1 : 1;
        const xOff = xSign * nextConfig.offsetX * pb.chestXScale;

        prop.anchorGroup.visible = nextConfig.showChest;
        prop.anchorGroup.position.set(xOff, attachY, attachZ);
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

        prop.stemGroup.visible = nextConfig.propMode === 'classicMelon' && nextConfig.addStem;
        prop.stemGroup.position.set(0, 0.48, 0);
        prop.stemGroup.scale.set(1 / shapeScaleX, 1 / shapeScaleY, 1 / shapeScaleZ);
        prop.stemGroup.rotation.set(0, 0, -0.15);

        prop.gizmoGroup.visible = nextConfig.showGizmos && nextConfig.showChest;
        prop.tetherLine.visible = nextConfig.showGizmos && nextConfig.showChest;
        prop.axisNeedle.visible = nextConfig.showGizmos && nextConfig.showChest;
        prop.coneMesh.scale.set(coneRad, 0.85, coneRad);

        sculptChestPropSag(
          prop.melonMesh.geometry,
          prop.basePositions,
          nextConfig.sag,
          nextConfig.shape
        );

        if (nextConfig.propMode === 'shirtSync') {
          applyChestProjectedUVs(prop.melonMesh.geometry, {
            centerOffsetX: xOff,
            centerOffsetY,
            torsoW,
            torsoH,
            radius: 0.5,
            scaleX: propBaseScale * shapeScaleX,
            scaleY: propBaseScale * shapeScaleY,
            cropToChest: nextConfig.cropToChest,
            wrapSides: nextConfig.wrapSides,
          });
        } else {
          applySphericalUVs(prop.melonMesh.geometry);
        }
      };

      updateSide('left');
      updateSide('right');

      // Update cucumber body part below torso between the legs
      const cucumberPitchRad = THREE.MathUtils.degToRad(nextConfig.cucumberPitch);
      activeRig.cucumberProp.anchorGroup.visible = nextConfig.showCucumber;
      activeRig.cucumberProp.anchorGroup.position.set(0, pb.pelvisY, pb.pelvisZ);
      activeRig.cucumberProp.meshGroup.rotation.x = cucumberPitchRad;
      const girthScale = nextConfig.cucumberScale * nextConfig.cucumberThickness;
      const lenScale = nextConfig.cucumberScale * nextConfig.cucumberLength;
      activeRig.cucumberProp.meshGroup.scale.set(girthScale, girthScale, lenScale);
      activeRig.cucumberProp.calyxMesh.visible = nextConfig.cucumberColorMode === 'green';

      if (nextConfig.cucumberColorMode === 'skin') {
        activeRig.cucumberMaterial.map = null;
        activeRig.cucumberMaterial.color.set(nextConfig.skinTone);
        activeRig.cucumberMaterial.roughness = 0.62;
        activeRig.cucumberMaterial.metalness = 0.02;
      } else {
        activeRig.cucumberMaterial.map = activeBundle.cucumberTex;
        activeRig.cucumberMaterial.color.setHex(0xffffff);
        activeRig.cucumberMaterial.roughness = 0.45;
        activeRig.cucumberMaterial.metalness = 0.04;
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
        activeRig.cucumberProp.outlineMesh.geometry = createOutlineGeometry(
          activeRig.cucumberProp.cucumberMesh.geometry,
          0.022
        );
      }

      activeRig.cucumberProp.gizmoGroup.visible =
        nextConfig.showGizmos && nextConfig.showCucumber;
      activeRig.cucumberProp.gizmoGroup.rotation.x = cucumberPitchRad;
      activeRig.cucumberProp.tetherLine.visible =
        nextConfig.showGizmos && nextConfig.showCucumber;
      activeRig.cucumberProp.axisNeedle.visible =
        nextConfig.showGizmos && nextConfig.showCucumber;
      activeRig.cucumberProp.coneMesh.scale.set(coneRad * 0.75, 0.7, coneRad * 0.75);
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
      },
      resetPhysics: () => {
        physicsRef.current = {
          left: createEmptyPendulumState(),
          right: createEmptyPendulumState(),
          cucumber: createEmptyPendulumState(),
        };
      },
      resetPlayerToSpawn: () => {
        playerStateRef.current.pos.set(0, 0.04, 0);
        playerStateRef.current.velY = 0;
        playerStateRef.current.rotY = 0;
        playerStateRef.current.isGrounded = true;
        playerStateRef.current.moveSpeed = 0;
        prevPlayerPosRef.current = { x: 0, y: 0.04, z: 0 };
        const camera = cameraRef.current;
        const controls = controlsRef.current;
        if (camera && controls) {
          camera.position.set(0, 3.6, 7.2);
          controls.target.set(0, 2.7, 0);
          controls.update();
        }
      },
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
      renderer.toneMappingExposure = 1.08;
      renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
      renderer.shadowMap.enabled = !isSoftwareGl;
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
      const bgHex = 0xe8edf3;
      scene.background = new THREE.Color(bgHex);
      scene.fog = new THREE.FogExp2(bgHex, 0.022);

      const pmremGenerator = new THREE.PMREMGenerator(renderer);
      const envTex = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
      scene.environment = envTex;
      pmremGenerator.dispose();

      const camera = new THREE.PerspectiveCamera(
        42,
        (mount.clientWidth || 1) / Math.max(1, mount.clientHeight || 1),
        0.1,
        100
      );
      cameraRef.current = camera;
      const initialCam = getCameraPresetTargets(configRef.current.cameraPreset);
      camera.position.set(...initialCam.pos);

      const controls = new OrbitControls(camera, renderer.domElement);
      controlsRef.current = controls;
      controls.target.set(...initialCam.look);
      controls.enableDamping = !isSoftwareGl;
      controls.dampingFactor = 0.07;
      controls.minDistance = 2.8;
      controls.maxDistance = 12.5;
      controls.minPolarAngle = 0.25;
      controls.maxPolarAngle = Math.PI * 0.51;
      controls.addEventListener('start', () => {
        camTransitionActiveRef.current = false;
      });

      // Balanced 3-point studio lighting rig
      const hemi = new THREE.HemisphereLight(0xdbeafe, 0x94a3b8, 0.72);
      scene.add(hemi);

      const keyLight = new THREE.DirectionalLight(0xfff7ed, 1.55);
      keyLight.position.set(5.5, 9.5, 6.5);
      keyLight.castShadow = !isSoftwareGl;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.camera.near = 1;
      keyLight.shadow.camera.far = 26;
      keyLight.shadow.camera.left = -24;
      keyLight.shadow.camera.right = 24;
      keyLight.shadow.camera.top = 26;
      keyLight.shadow.camera.bottom = -24;
      keyLight.shadow.camera.near = 1;
      keyLight.shadow.camera.far = 60;
      keyLight.shadow.bias = -0.0005;
      keyLight.shadow.normalBias = 0.02;
      scene.add(keyLight);

      const rimLight = new THREE.DirectionalLight(0xbfdbfe, 0.72);
      rimLight.position.set(-5.0, 5.5, -5.5);
      scene.add(rimLight);

      // Grounded studio turntable & floor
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

      // Roblox Studded Baseplate & Obstacles
      const maxAniso = renderer.capabilities.getMaxAnisotropy();
      const baseplate = buildBaseplate(configRef.current.baseplateTheme, maxAniso);
      scene.add(baseplate.group);
      baseplateRef.current = baseplate;
      baseplate.group.visible = configRef.current.showBaseplate;
      stageGroup.visible = !configRef.current.showBaseplate;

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
      contactShadow.position.set(0, 0.005, 0);
      scene.add(contactShadow);

      // Build initial avatar rig
      syncRigProperties(
        configRef.current,
        loadedImageRef.current,
        true,
        robloxImagesRef.current,
        robloxMeshesRef.current,
        robloxBodyBundleRef.current
      );

      // Post-processing pipeline with optimized clipped + downscaled GTAO ambient occlusion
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
      gtaoPass.setSceneClipBox(
        new THREE.Box3(new THREE.Vector3(-2.4, -0.1, -1.8), new THREE.Vector3(2.4, 5.8, 2.0))
      );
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

      const outputPass = new OutputPass();
      composer.addPass(outputPass);

      if (!isSoftwareGl) {
        renderer.compile(scene, camera);
      }

      // Raycasting drag-to-swing interaction on layer 1 hit proxies
      const raycaster = new THREE.Raycaster();
      raycaster.layers.set(1);
      const pointerNdc = new THREE.Vector2();
      let activeDragSide: 'left' | 'right' | 'cucumber' | null = null;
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
        if (activeRig.leftProp.anchorGroup.visible) {
          targets.push(activeRig.leftProp.hitProxy);
        }
        if (activeRig.rightProp.anchorGroup.visible) {
          targets.push(activeRig.rightProp.hitProxy);
        }
        if (activeRig.cucumberProp.anchorGroup.visible) {
          targets.push(activeRig.cucumberProp.hitProxy);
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
          const hitSide = hits[0].object.userData.propSide as 'left' | 'right' | 'cucumber';
          activeDragSide = hitSide;
          lastPointerX = e.clientX;
          lastPointerY = e.clientY;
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
          const j = Math.max(0.5, configRef.current.jiggle);
          state.omegaZ += dx * 0.38 * j;
          state.omegaX += dy * 0.38 * j;
          state.omegaY += dx * 0.2 * j;
          state.velX += dx * 0.045 * j;
          state.velY -= dy * 0.055 * j;
          state.velZ += Math.hypot(dx, dy) * 0.025 * j;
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
      let prevTorsoY = 3.0;
      let prevTorsoX = 0;
      let prevTorsoVelY = 0;
      let prevTorsoVelX = 0;

      let prevTorsoPitch = 0;
      let prevTorsoPitchVel = 0;

      const stepPendulum = (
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

        // Coupled rotational jiggle + restoring spring
        const torqueX = -gScale * Math.sin(state.thetaX) - accelY * (0.72 * j) - accelPitch * (0.35 * j);
        const torqueZ = -gScale * Math.sin(state.thetaZ) - accelX * (0.78 * j);
        const torqueY = -(14 + 4 * j) * state.twistY - torsoYawVel * (0.95 * j);

        state.omegaX += (torqueX - damping * state.omegaX) * dt;
        state.omegaZ += (torqueZ - damping * state.omegaZ) * dt;
        state.omegaY += (torqueY - (damping + 0.9) * state.omegaY) * dt;

        state.thetaX += state.omegaX * dt;
        state.thetaZ += state.omegaZ * dt;
        state.twistY += state.omegaY * dt;

        // 3D elastic center spring displacement
        const springK = 145 + 65 * j;
        const linDamp = 1.6 + cfg.damping * 2.1;
        const forceX = -springK * state.dispX - accelX * (0.042 * j);
        const forceY =
          -springK * 0.88 * state.dispY -
          accelY * (0.056 * j) -
          (cfg.gravity - 1.0) * 1.1;
        const forceZ =
          -springK * 1.12 * state.dispZ -
          accelPitch * (0.042 * j) +
          Math.abs(accelY) * (0.014 * j);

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
          const nx = state.dispX / dispMag;
          const ny = state.dispY / dispMag;
          const nz = state.dispZ / dispMag;
          state.dispX *= inv;
          state.dispY *= inv;
          state.dispZ *= inv;
          const radialV = state.velX * nx + state.velY * ny + state.velZ * nz;
          if (radialV > 0) {
            state.velX -= 1.45 * radialV * nx;
            state.velY -= 1.45 * radialV * ny;
            state.velZ -= 1.45 * radialV * nz;
          }
        }

        // BallSocket UpperAngle cone limit enforcement
        const coneAngle = Math.hypot(state.thetaX, state.thetaZ);
        if (coneAngle > coneLimit && coneAngle > 1e-5) {
          const nx = state.thetaX / coneAngle;
          const nz = state.thetaZ / coneAngle;
          state.thetaX = nx * coneLimit;
          state.thetaZ = nz * coneLimit;
          const radialVel = state.omegaX * nx + state.omegaZ * nz;
          if (radialVel > 0) {
            state.omegaX -= 1.38 * radialVel * nx;
            state.omegaZ -= 1.38 * radialVel * nz;
          }
        }

        // Twist limit clamp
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

      const tick = () => {
        if (disposed) return;
        const now = performance.now();
        const dt = Math.min(0.05, Math.max(0.001, (now - prevTime) / 1000));
        prevTime = now;
        simTime += dt;

        const cfg = configRef.current;
        const rig = rigRef.current;

        // Smooth camera preset damping
        if (camTransitionActiveRef.current) {
          const targets = getCameraPresetTargets(cfg.cameraPreset);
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

        if (rig) {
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
          let armRaiseOut = 0;
          let kneeBendL = 0;
          let kneeBendR = 0;
          let elbowBend = cfg.rigType === 'r15' ? -0.14 : 0;

          if (cfg.motionMode === 'idle') {
            bodyY = Math.sin(simTime * 2.1) * 0.03;
            torsoPitch = Math.sin(simTime * 2.1) * 0.015;
            armSwingL = Math.sin(simTime * 2.1) * 0.05;
            armSwingR = Math.sin(simTime * 2.1) * 0.05;

            let behavior = cfg.idleBehavior;
            let phaseT = simTime;
            if (behavior === 'auto') {
              const cycle = simTime % 17.5;
              if (cycle < 3.5) {
                behavior = 'breathing';
              } else if (cycle < 8.5) {
                behavior = 'lookAround';
                phaseT = cycle - 3.5;
              } else if (cycle < 13.0) {
                behavior = 'stretch';
                phaseT = cycle - 8.5;
              } else {
                behavior = 'liftDrop';
                phaseT = cycle - 13.0;
              }
            }

            if (behavior === 'lookAround') {
              const envelope =
                cfg.idleBehavior === 'auto'
                  ? Math.sin(THREE.MathUtils.clamp(phaseT / 5.0, 0, 1) * Math.PI)
                  : 1;
              const scan = Math.sin(phaseT * 1.45);
              headYaw = scan * 0.44 * envelope;
              headPitch = Math.sin(phaseT * 2.9) * 0.08 * envelope;
              headRoll = Math.sin(phaseT * 1.45) * 0.06 * envelope;
              torsoYaw = scan * 0.14 * envelope;
              torsoSwayX = Math.sin(phaseT * 0.9) * 0.04 * envelope;
            } else if (behavior === 'stretch') {
              const stretchWave =
                cfg.idleBehavior === 'auto'
                  ? Math.sin(THREE.MathUtils.clamp(phaseT / 4.5, 0, 1) * Math.PI)
                  : Math.max(0, Math.sin(simTime * 1.4));
              const lift = Math.pow(Math.max(0, stretchWave), 0.78);
              bodyY += lift * 0.09;
              torsoPitch = -lift * 0.16;
              headPitch = -lift * 0.22;
              armSwingL = lift * 2.15;
              armSwingR = -lift * 2.15;
              armRaiseOut = lift * 0.45;
              elbowBend = cfg.rigType === 'r15' ? -0.35 * lift : 0;
            } else if (behavior === 'liftDrop') {
              // Periodic smooth posture/heel lift followed by a quick natural gravity drop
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
              armRaiseOut = liftAmt * 0.14;
              if (cfg.rigType === 'r15') {
                kneeBendL = liftAmt * 0.08;
                kneeBendR = liftAmt * 0.08;
              }
            }

            // Cucumber idle animation behaviors
            if (cfg.showCucumber && cfg.cucumberIdleMode !== 'still') {
              const j = Math.max(0.55, cfg.jiggle);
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
              elbowBend = -0.25;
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
              elbowBend = -0.68;
            }
          } else if (cfg.motionMode === 'bounce') {
            const p = simTime * 4.4;
            const hop = Math.max(0, Math.sin(p));
            bodyY = Math.pow(hop, 0.72) * 0.78;
            torsoPitch = Math.cos(p) * 0.12;
            armSwingL = -hop * 0.45;
            armSwingR = hop * 0.45;
            if (cfg.rigType === 'r15') {
              kneeBendL = hop * 0.35;
              kneeBendR = hop * 0.35;
              elbowBend = -0.4;
            }
          } else if (cfg.motionMode === 'pose') {
            if (cfg.poseSeed !== lastSeenPoseSeed) {
              lastSeenPoseSeed = cfg.poseSeed;
              const j = Math.max(0.5, cfg.jiggle);
              physicsRef.current.left.omegaX += 3.5 * j;
              physicsRef.current.right.omegaX += 3.5 * j;
              physicsRef.current.cucumber.omegaX += 3.2 * j;
            }
            const target = computeRandomPose(cfg.poseSeed, cfg.rigType === 'r15');
            const lambda = 9.0;
            poseBlend.bodyY = THREE.MathUtils.damp(poseBlend.bodyY, target.bodyY, lambda, dt);
            poseBlend.torsoSwayX = THREE.MathUtils.damp(poseBlend.torsoSwayX, target.torsoSwayX, lambda, dt);
            poseBlend.torsoYaw = THREE.MathUtils.damp(poseBlend.torsoYaw, target.torsoYaw, lambda, dt);
            poseBlend.torsoPitch = THREE.MathUtils.damp(poseBlend.torsoPitch, target.torsoPitch, lambda, dt);
            poseBlend.headPitch = THREE.MathUtils.damp(poseBlend.headPitch, target.headPitch, lambda, dt);
            poseBlend.headYaw = THREE.MathUtils.damp(poseBlend.headYaw, target.headYaw, lambda, dt);
            poseBlend.headRoll = THREE.MathUtils.damp(poseBlend.headRoll, target.headRoll, lambda, dt);
            poseBlend.legSwing = THREE.MathUtils.damp(poseBlend.legSwing, target.legSwing, lambda, dt);
            poseBlend.armSwingL = THREE.MathUtils.damp(poseBlend.armSwingL, target.armSwingL, lambda, dt);
            poseBlend.armSwingR = THREE.MathUtils.damp(poseBlend.armSwingR, target.armSwingR, lambda, dt);
            poseBlend.armRaiseOut = THREE.MathUtils.damp(poseBlend.armRaiseOut, target.armRaiseOut, lambda, dt);
            poseBlend.kneeBendL = THREE.MathUtils.damp(poseBlend.kneeBendL, target.kneeBendL, lambda, dt);
            poseBlend.kneeBendR = THREE.MathUtils.damp(poseBlend.kneeBendR, target.kneeBendR, lambda, dt);
            poseBlend.elbowBend = THREE.MathUtils.damp(poseBlend.elbowBend, target.elbowBend, lambda, dt);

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
            armRaiseOut = poseBlend.armRaiseOut;
            kneeBendL = poseBlend.kneeBendL;
            kneeBendR = poseBlend.kneeBendR;
            elbowBend = poseBlend.elbowBend;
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
            rig.hasGear && cfg.motionMode === 'idle' && cfg.idleBehavior !== 'stretch'
              ? -Math.max(0.55, armSwingL + 0.55)
              : -armSwingL,
            0,
            -armRaiseOut
          );
          rig.rightShoulder.rotation.set(armSwingR, 0, armRaiseOut);
          rig.leftElbow.rotation.x = elbowBend;
          rig.rightElbow.rotation.x = elbowBend;

          // Keep contact shadow anchored & subtly scaled by jump height
          const shadowScale = THREE.MathUtils.clamp(1 - bodyY * 0.35, 0.65, 1.0);
          contactShadow.scale.set(shadowScale, shadowScale, 1);

          // Compute torso linear & pitch acceleration for center jiggle coupling
          const worldTorsoY = rig.propBounds.worldTorsoY + bodyY;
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

          const yawVel = torsoYaw * 2.5;
          stepPendulum(physicsRef.current.left, dt, accelX, accelY, accelPitch, yawVel, cfg);
          stepPendulum(
            physicsRef.current.right,
            dt,
            accelX,
            accelY * 1.05,
            accelPitch,
            -yawVel,
            cfg
          );

          stepPendulum(
            physicsRef.current.cucumber,
            dt,
            accelX * 0.85,
            accelY * 1.1,
            accelPitch,
            yawVel * 0.7,
            cfg
          );

          const applyPropTransform = (
            swingGroup: THREE.Group,
            tetherLine: THREE.Line,
            st: PendulumState,
            stretchAmount = 1.0
          ) => {
            swingGroup.position.set(st.dispX, st.dispY, st.dispZ);
            swingGroup.rotation.set(st.thetaX, st.twistY, st.thetaZ);
            const stretchY = THREE.MathUtils.clamp(
              1 + (st.velY * 0.024 - st.dispY * 0.45) * Math.min(1.8, cfg.jiggle) * stretchAmount,
              0.84,
              1.18
            );
            const squashXZ = 1 / Math.sqrt(stretchY);
            swingGroup.scale.set(squashXZ, stretchY, squashXZ);

            if (cfg.showGizmos && tetherLine.visible) {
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
            rig.cucumberProp.swingGroup,
            rig.cucumberProp.tetherLine,
            physicsRef.current.cucumber,
            0.45
          );
        }

        composer.render();

        if (isSoftwareGl) afterDraw(tick);
        else frameId = requestAnimationFrame(tick);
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
          rigRef.current.dispose();
          rigRef.current = null;
        }
        if (texturesRef.current) {
          texturesRef.current.dispose();
          texturesRef.current = null;
        }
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

    // Sync avatar textures / rig geometry / props when structural or texture parameters change
    useEffect(() => {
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
      config.skinTone,
      config.hairStyle,
      config.shirtPreset,
      config.shirtBgColor,
      config.bottomPreset,
      config.bottomBgColor,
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
      config.showCucumber,
      config.cucumberScale,
      config.cucumberLength,
      config.cucumberThickness,
      config.cucumberPitch,
      config.cucumberShape,
      config.cucumberColorMode,
    ]);

    return (
      <div
        className="relative w-full h-full select-none overflow-hidden bg-[#e8edf3]"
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
          <div className="pointer-events-none absolute inset-6 border-2 border-dashed border-emerald-700 rounded-2xl bg-white/80 flex items-center justify-center z-20">
            <div className="text-center space-y-1">
              <p className="text-base font-semibold text-slate-900">
                Drop Shirt PNG or UV Template
              </p>
              <p className="text-xs text-slate-600">
                Applies immediately to the 3D avatar and chest-projected spheres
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
