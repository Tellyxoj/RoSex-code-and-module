export type RigType = 'r15' | 'r6';
export type BodyType = 'woman' | 'blocky' | 'man';
export type PropMode = 'shirtSync' | 'classicMelon';
export type PropShape = 'sphere' | 'oval' | 'teardrop' | 'wide' | 'pointed' | 'plump';
export type FinishType = 'fabric' | 'smooth' | 'glossy' | 'chrome';
export type MotionMode = 'idle' | 'walk' | 'sprint' | 'bounce' | 'pose';
export type IdleBehavior = 'auto' | 'breathing' | 'lookAround' | 'stretch' | 'liftDrop';
export type CameraPreset = 'threeQuarter' | 'front' | 'side' | 'closeup';
export type ShirtPresetId =
  | 'cutoutHoodie'
  | 'stripedCropHoodie'
  | 'heart'
  | 'cropTop'
  | 'dress'
  | 'jacket'
  | 'tankTop'
  | 'flannel'
  | 'stripes'
  | 'hoodie'
  | 'custom'
  | 'roblox';
export type BottomPresetId =
  | 'dolphinShorts'
  | 'pleatedSkirt'
  | 'pants'
  | 'sweats'
  | 'shorts'
  | 'roblox';
export type ShirtUploadMode = 'auto' | 'uvTemplate' | 'chestGraphic';
export type HairStyle = 'bacon' | 'bob' | 'none';
export type MelonTint = 'classic' | 'crimson' | 'golden';
export type ChestPresetId =
  | 'maxRealism'
  | 'jigglyRealism'
  | 'bigJiggly'
  | 'smallPerky'
  | 'oldSaggy'
  | 'custom';
export type CucumberShape = 'curved' | 'straight' | 'thick' | 'tapered' | 'bulbed' | 'long';
export type CucumberColorMode = 'skin' | 'green';
export type CucumberIdleMode = 'twitch' | 'sway' | 'bob' | 'pulse' | 'tremble' | 'still';
export type BaseplateTheme = 'classicGrey' | 'classicGreen' | 'darkSlate';

export type RobloxAssetCategory =
  | 'face'
  | 'dynamicHead'
  | 'shirt'
  | 'tshirt'
  | 'pants'
  | 'hat'
  | 'hair'
  | 'faceAccessory'
  | 'neckAccessory'
  | 'shoulderAccessory'
  | 'frontAccessory'
  | 'backAccessory'
  | 'waistAccessory'
  | 'eyebrowAccessory'
  | 'eyelashAccessory'
  | 'layeredTop'
  | 'layeredBottom'
  | 'gear'
  | 'bodyPart'
  | 'animation'
  | 'other';

export interface RobloxCFrameData {
  position: [number, number, number];
  rotationMatrix: number[];
}

export interface RobloxAvatarAsset {
  id: number;
  name: string;
  assetTypeId: number;
  assetTypeName: string;
  category: RobloxAssetCategory;
  thumbnailUrl: string | null;
  textureAssetId: number | null;
  meshAssetId?: number | null;
  attachmentName?: string | null;
  attachmentPoint?: RobloxCFrameData | null;
  meshScale?: [number, number, number] | null;
  meshOffset?: [number, number, number] | null;
}

export interface RobloxBodyColors {
  headColor: string;
  torsoColor: string;
  leftArmColor: string;
  rightArmColor: string;
  leftLegColor: string;
  rightLegColor: string;
}

export interface RobloxAvatarScales {
  height: number;
  width: number;
  head: number;
  depth: number;
  proportion: number;
  bodyType: number;
}

export interface Roblox3DModelDescriptor {
  objUrl: string;
  mtlUrl: string | null;
  textureUrls: string[];
  aabb: {
    min: [number, number, number];
    max: [number, number, number];
  } | null;
}

export interface RobloxAvatarProfile {
  user: { id: number; username: string; displayName: string };
  playerAvatarType: 'R6' | 'R15';
  bodyColors: RobloxBodyColors;
  scales: RobloxAvatarScales;
  thumbnail: string | null;
  headshot: string | null;
  model3d?: Roblox3DModelDescriptor | null;
  model3dStatus?: 'loaded' | 'auth_required' | 'unavailable';
  authConfigured?: boolean;
  assets: RobloxAvatarAsset[];
}

export interface RobloxBodyMeshData {
  positions: number[];
  normals: number[];
  uvs: number[];
  indices: number[];
}

export interface RobloxBodyPartData {
  meshId: number;
  mesh: RobloxBodyMeshData;
  size: [number, number, number] | null;
  attachments: Record<string, [number, number, number]>;
}

export interface RobloxBodyBundle {
  key: string;
  parts: Record<string, RobloxBodyPartData>;
}

export interface PlayerInputState {
  moveX: number; // -1 (left) to +1 (right)
  moveZ: number; // -1 (backward) to +1 (forward)
  isSprinting: boolean;
  jumpTriggered: boolean;
  resetSpawnTriggered: boolean;
}

export interface StudioConfig {
  // Avatar & Camera
  rigType: RigType;
  bodyType: BodyType;
  skinTone: string;
  hairStyle: HairStyle;
  showOutline: boolean;
  motionMode: MotionMode;
  idleBehavior: IdleBehavior;
  poseSeed: number;
  cameraPreset: CameraPreset;
  robloxAvatar: RobloxAvatarProfile | null;

  // Baseplate & Locomotion
  showBaseplate: boolean;
  baseplateTheme: BaseplateTheme;

  // Clothes & UV Projection
  propMode: PropMode;
  shirtPreset: ShirtPresetId;
  shirtBgColor: string;
  bottomPreset: BottomPresetId;
  bottomBgColor: string;
  shirtGraphicText: string;
  customShirtUrl: string | null;
  customShirtName: string | null;
  shirtUploadMode: ShirtUploadMode;
  cropToChest: boolean;
  wrapSides: boolean;

  // Chest Preset, Geometry & Material
  showChest: boolean;
  chestPreset: ChestPresetId;
  shape: PropShape;
  scale: number;
  sag: number;
  finish: FinishType;
  melonTint: MelonTint;
  addStripes: boolean;
  addStem: boolean;

  // Attachment Offsets
  offsetX: number;
  offsetY: number;
  offsetZ: number;

  // Center-Rigged Jiggle & BallSocket Physics
  upperAngle: number;
  twistLimit: number;
  damping: number;
  gravity: number;
  jiggle: number;
  showGizmos: boolean;

  // Cucumber Body Part (below torso between legs)
  showCucumber: boolean;
  cucumberScale: number;
  cucumberLength: number;
  cucumberThickness: number;
  cucumberPitch: number;
  cucumberShape: CucumberShape;
  cucumberColorMode: CucumberColorMode;
  cucumberIdleMode: CucumberIdleMode;
  cucumberIdleSpeed: number;
}

export interface SavedConfigPreset {
  id: string;
  name: string;
  savedAt: number;
  thumbnail?: string;
  config: StudioConfig;
}

export interface ChestPresetDefinition {
  id: Exclude<ChestPresetId, 'custom'>;
  label: string;
  patch: Pick<
    StudioConfig,
    | 'shape'
    | 'scale'
    | 'sag'
    | 'offsetX'
    | 'offsetY'
    | 'offsetZ'
    | 'upperAngle'
    | 'twistLimit'
    | 'damping'
    | 'gravity'
    | 'jiggle'
  >;
}

export const CHEST_PRESETS: ChestPresetDefinition[] = [
  {
    id: 'maxRealism',
    label: 'Max Realism',
    patch: {
      shape: 'teardrop',
      scale: 1.04,
      sag: 0.28,
      offsetX: 0.49,
      offsetY: 0.2,
      offsetZ: -0.6,
      upperAngle: 32,
      twistLimit: 22,
      damping: 0.95,
      gravity: 1.15,
      jiggle: 1.3,
    },
  },
  {
    id: 'jigglyRealism',
    label: 'Jiggly Realism',
    patch: {
      shape: 'teardrop',
      scale: 1.12,
      sag: 0.34,
      offsetX: 0.5,
      offsetY: 0.18,
      offsetZ: -0.62,
      upperAngle: 42,
      twistLimit: 32,
      damping: 0.5,
      gravity: 1.1,
      jiggle: 2.1,
    },
  },
  {
    id: 'bigJiggly',
    label: 'Big & Jiggly',
    patch: {
      shape: 'plump',
      scale: 1.48,
      sag: 0.42,
      offsetX: 0.56,
      offsetY: 0.14,
      offsetZ: -0.68,
      upperAngle: 56,
      twistLimit: 42,
      damping: 0.35,
      gravity: 1.25,
      jiggle: 2.8,
    },
  },
  {
    id: 'smallPerky',
    label: 'Small & Perky',
    patch: {
      shape: 'pointed',
      scale: 0.78,
      sag: 0.0,
      offsetX: 0.46,
      offsetY: 0.34,
      offsetZ: -0.56,
      upperAngle: 20,
      twistLimit: 12,
      damping: 1.5,
      gravity: 0.7,
      jiggle: 0.7,
    },
  },
  {
    id: 'oldSaggy',
    label: 'Old & Saggy',
    patch: {
      shape: 'oval',
      scale: 1.16,
      sag: 0.88,
      offsetX: 0.53,
      offsetY: -0.06,
      offsetZ: -0.58,
      upperAngle: 62,
      twistLimit: 48,
      damping: 0.45,
      gravity: 1.85,
      jiggle: 1.9,
    },
  },
];

export const DEFAULT_STUDIO_CONFIG: StudioConfig = {
  rigType: 'r15',
  bodyType: 'woman',
  skinTone: '#935d3b',
  hairStyle: 'bacon',
  showOutline: true,
  motionMode: 'idle',
  idleBehavior: 'auto',
  poseSeed: 1,
  cameraPreset: 'threeQuarter',
  robloxAvatar: null,

  showBaseplate: true,
  baseplateTheme: 'classicGrey',

  propMode: 'shirtSync',
  shirtPreset: 'cutoutHoodie',
  shirtBgColor: '#18181b',
  bottomPreset: 'dolphinShorts',
  bottomBgColor: '#18181b',
  shirtGraphicText: 'I ❤️',
  customShirtUrl: null,
  customShirtName: null,
  shirtUploadMode: 'auto',
  cropToChest: true,
  wrapSides: true,

  showChest: true,
  chestPreset: 'maxRealism',
  shape: 'teardrop',
  scale: 1.04,
  sag: 0.28,
  finish: 'fabric',
  melonTint: 'classic',
  addStripes: true,
  addStem: true,

  offsetX: 0.49,
  offsetY: 0.2,
  offsetZ: -0.6,

  upperAngle: 32,
  twistLimit: 22,
  damping: 0.95,
  gravity: 1.15,
  jiggle: 1.3,
  showGizmos: false,

  showCucumber: true,
  cucumberScale: 1.0,
  cucumberLength: 1.0,
  cucumberThickness: 1.0,
  cucumberPitch: 38,
  cucumberShape: 'curved',
  cucumberColorMode: 'skin',
  cucumberIdleMode: 'twitch',
  cucumberIdleSpeed: 1.0,
};

export const SKIN_TONES = [
  { id: 'mocha', label: 'Warm Brown', hex: '#935d3b' },
  { id: 'tan', label: 'Golden Tan', hex: '#d49b6a' },
  { id: 'peach', label: 'Warm Light', hex: '#f1c9a5' },
  { id: 'umber', label: 'Deep Umber', hex: '#683f27' },
  { id: 'classic', label: 'Classic Yellow', hex: '#facc15' },
] as const;

export const SHIRT_PRESETS: Array<{
  id: Exclude<ShirtPresetId, 'custom' | 'roblox'>;
  label: string;
  defaultBg: string;
  category: 'female' | 'male' | 'unisex';
}> = [
  { id: 'cutoutHoodie', label: 'Cutout Shrug Hoodie (Img 1)', defaultBg: '#18181b', category: 'female' },
  { id: 'stripedCropHoodie', label: 'Striped Sleeve Crop (Img 2)', defaultBg: '#18181b', category: 'female' },
  { id: 'cropTop', label: 'Female Crop Top', defaultBg: '#f472b6', category: 'female' },
  { id: 'dress', label: 'Female Evening Dress', defaultBg: '#8b5cf6', category: 'female' },
  { id: 'heart', label: 'Female Split Tee', defaultBg: '#f8fafc', category: 'female' },
  { id: 'tankTop', label: 'Male Athletic Tank', defaultBg: '#3b82f6', category: 'male' },
  { id: 'hoodie', label: 'Male Street Hoodie', defaultBg: '#334155', category: 'male' },
  { id: 'jacket', label: 'Male Leather Jacket', defaultBg: '#1d4ed8', category: 'male' },
  { id: 'flannel', label: 'Unisex Crimson Flannel', defaultBg: '#b91c1c', category: 'unisex' },
  { id: 'stripes', label: 'Unisex Varsity Knit', defaultBg: '#0f766e', category: 'unisex' },
];

export const BOTTOM_PRESETS: Array<{
  id: Exclude<BottomPresetId, 'roblox'>;
  label: string;
  defaultBg: string;
  category: 'female' | 'male' | 'unisex';
}> = [
  { id: 'dolphinShorts', label: 'Dolphin Shorts & Athletic Socks (Img 1)', defaultBg: '#18181b', category: 'female' },
  { id: 'pleatedSkirt', label: 'Pleated Skirt & Striped Socks (Img 2)', defaultBg: '#18181b', category: 'female' },
  { id: 'pants', label: 'Classic Denim Jeans', defaultBg: '#334155', category: 'unisex' },
  { id: 'sweats', label: 'Jogger Sweatpants', defaultBg: '#1e293b', category: 'male' },
  { id: 'shorts', label: 'Athletic Shorts', defaultBg: '#2563eb', category: 'unisex' },
];

export const CAMERA_PRESETS: Array<{ id: CameraPreset; label: string }> = [
  { id: 'threeQuarter', label: '3/4 Studio' },
  { id: 'front', label: 'Front' },
  { id: 'side', label: 'Side Profile' },
  { id: 'closeup', label: 'Chest Close-Up' },
];
