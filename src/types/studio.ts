export type RigType = 'r15' | 'r6';
export type BodyType = 'woman' | 'womanBlocky' | 'blocky' | 'man';
export type PropMode = 'shirtSync' | 'classicMelon';
export type PropShape = 'sphere' | 'oval' | 'teardrop' | 'wide' | 'pointed' | 'plump';
export type FinishType = 'fabric' | 'smooth' | 'glossy' | 'chrome';
export type MotionMode = 'idle' | 'walk' | 'sprint' | 'bounce' | 'pose';
export type IdleBehavior =
  | 'auto'
  | 'clothAuto'
  | 'breathing'
  | 'lookAround'
  | 'stretch'
  | 'liftDrop'
  | 'adjustHem'
  | 'pullSleeves'
  | 'adjustStrap'
  | 'tuckHair'
  | 'checkSocks';
export type CameraPreset = 'threeQuarter' | 'front' | 'side' | 'closeup';
export type ShirtPresetId =
  | 'none'
  | 'oversizedHoodie'
  | 'graphicTee'
  | 'knitCardigan'
  | 'oversizedSweater'
  | 'camisole'
  | 'cutoutHoodie'
  | 'stripedCropHoodie'
  | 'cropTop'
  | 'dress'
  | 'heart'
  | 'tankTop'
  | 'flannel'
  | 'stripes'
  | 'hoodie'
  | 'jacket'
  | 'meshTop'
  | 'custom'
  | 'roblox';
export type OuterwearPresetId =
  | 'none'
  | 'knitCardigan'
  | 'jacket'
  | 'flannel'
  | 'oversizedHoodie'
  | 'cutoutHoodie'
  | 'oversizedSweater';
export type BottomPresetId =
  | 'none'
  | 'tennisSkirt'
  | 'pleatedSkirt'
  | 'tulleSkirt'
  | 'dolphinShorts'
  | 'momJeans'
  | 'wideLegPants'
  | 'pants'
  | 'sweats'
  | 'shorts'
  | 'roblox';
export type LegwearId =
  | 'none'
  | 'thighHighSolid'
  | 'thighHighStriped'
  | 'fishnets'
  | 'sheerStockings'
  | 'legWarmers';
export type FootwearId = 'none' | 'platformBoots' | 'maryJanes' | 'canvasSneakers';
export type ChokerStyle = 'none' | 'ribbon' | 'leatherSpiked' | 'silverChain';
export type HeadAccessoryStyle = 'none' | 'hairBows' | 'hairClips' | 'catEars';
export type AestheticPresetId =
  | 'pastelSoft'
  | 'gothAlt'
  | 'androCasual'
  | 'kawaiiAnime'
  | 'parkCasual'
  | 'cozyTrack'
  | 'sunsetDress'
  | 'dolphinSet'
  | 'skaterSet'
  | 'athleticBase';
export type ShirtUploadMode = 'auto' | 'uvTemplate' | 'chestGraphic';
export type FemaleFaceStyle =
  | 'sweet'
  | 'kawaii'
  | 'baddie'
  | 'catSmile'
  | 'aquaPop'
  | 'happyBlush'
  | 'wink'
  | 'sleek'
  | 'classicSmile';
export type HairStyle =
  | 'longWaves'
  | 'wolfCut'
  | 'twinTails'
  | 'messyBun'
  | 'bob'
  | 'bacon'
  | 'none';
export type MelonTint = 'classic' | 'crimson' | 'golden';
export type ChestPresetId =
  | 'maxRealism'
  | 'jigglyRealism'
  | 'bigJiggly'
  | 'smallPerky'
  | 'oldSaggy'
  | 'custom';
export type AssShape = 'peach' | 'round' | 'heart' | 'wide' | 'perky';
export type AssClothMode = 'matchBottoms' | 'bare';
export type CucumberShape = 'curved' | 'straight' | 'thick' | 'tapered' | 'bulbed' | 'long';
export type CucumberColorMode = 'skin' | 'green';
export type CucumberIdleMode = 'twitch' | 'sway' | 'bob' | 'pulse' | 'tremble' | 'still';
export type CucumberBulgeMode = 'auto' | 'bulge';
export type BaseplateTheme = 'classicGrey' | 'classicGreen' | 'darkSlate';

// World, Gameplay & Settings types
export type TimeOfDay = 'morning' | 'day' | 'sunset' | 'night';
export type WeatherMode = 'clear' | 'rain' | 'storm' | 'snow' | 'fog';
export type WalkStyle = 'classic' | 'walk1' | 'walk2' | 'walk3' | 'walk4';
export type VoiceStyle = 'auto' | 'classic' | 'soft' | 'bright' | 'deep' | 'silent';
export type OutlineMode = 'black' | 'color' | 'none';
export type IdentityTag = 'Female' | 'Male' | 'Non-Binary' | 'Other';
export type StyleBadge = 'Explorer' | 'Creator' | 'Chill' | 'Social' | 'Stylist';
export type ChatAvatarMode = 'robloxFace' | 'profileBadge';
export type MovementKeysMode = 'both' | 'wasd' | 'arrows';
export type RenderScaleMode = 'eco' | 'standard' | 'crisp';
export type MobileControlsMode = 'auto' | 'on' | 'off';

export interface GameSettings {
  // You
  displayName: string;
  identityTag: IdentityTag;
  styleBadge: StyleBadge;
  showTagInWorld: boolean;
  chatAvatarMode: ChatAvatarMode;
  walkStyle: WalkStyle;
  voiceStyle: VoiceStyle;
  voicePitch: number;

  // Privacy
  showOtherPlayers: boolean;
  showNametags: boolean;
  chatEnabled: boolean;
  profanityFilter: boolean;

  // Controls
  walkSpeed: number;
  sprintMultiplier: number;
  cameraSensitivity: number;
  cameraDistance: number;
  cameraFov: number;
  shiftLock: boolean;
  autoJump: boolean;

  // Keys
  movementKeys: MovementKeysMode;

  // Sound
  masterVolume: number;
  sfxFootsteps: boolean;
  sfxUi: boolean;
  ambientAudio: boolean;

  // Graphics & FPS
  targetFps: 0 | 30 | 60;
  renderScale: RenderScaleMode;
  shadows: boolean;
  ambientOcclusion: boolean;
  weatherEffects: boolean;

  // Look & Effects / World
  outlineMode: OutlineMode;
  outlineColor: string;
  outlineBrightness: number;
  outlineThickness: number;
  timeOfDay: TimeOfDay;
  dayNightCycle: boolean;
  weather: WeatherMode;

  // Interface
  mobileControlsMode: MobileControlsMode;
  showChat: boolean;
  showStats: boolean;
  showKeyHints: boolean;
}

export type RoomId = 'park' | 'comfy' | 'penthouse' | 'hotspring' | 'dressing' | 'cafe';

export interface RoomDefinition {
  id: RoomId;
  name: string;
  tag: string;
  description: string;
  pos: [number, number, number];
  look: [number, number, number];
  theme: string;
}

export const ROOMS_CATALOG: RoomDefinition[] = [
  {
    id: 'comfy',
    name: 'Comfy Suite',
    tag: 'Bedroom',
    description: 'Plush king-size canopy bed, warm bedside lamps, and cozy velvet lounge.',
    pos: [95, 0.1, 0],
    look: [95, 1.4, 0],
    theme: 'Warm Ambient',
  },
  {
    id: 'park',
    name: 'Courtyard Park',
    tag: 'Outdoor',
    description: 'Central compass plaza, stone fountain, timber pergola & terrace hill.',
    pos: [0, 0.1, 0],
    look: [0, 1.4, 0],
    theme: 'Sunny Plaza',
  },
  {
    id: 'dressing',
    name: 'Dressing Studio',
    tag: 'Wardrobe',
    description: 'Fashion runway pedestal with glowing LED rim, spotlights & vanity mirrors.',
    pos: [0, 0.1, -95],
    look: [0, 1.4, -95],
    theme: 'Glamour Studio',
  },
  {
    id: 'penthouse',
    name: 'Skyline Penthouse',
    tag: 'Lounge',
    description: 'High-rise luxury lounge with modern fireplace, sectional sofa & skyline view.',
    pos: [0, 0.1, 95],
    look: [0, 1.4, 95],
    theme: 'Night City',
  },
  {
    id: 'hotspring',
    name: 'Zen Hot Spring',
    tag: 'Onsen',
    description: 'Traditional Japanese cedar decking, cherry blossom planter & steaming pool.',
    pos: [-95, 0.1, 0],
    look: [-95, 1.4, 0],
    theme: 'Peaceful Zen',
  },
  {
    id: 'cafe',
    name: 'Cozy Cafe',
    tag: 'Social',
    description: 'Intimate coffee bistro with warm timber booths, brick arches & pendant lamps.',
    pos: [65, 0.1, 65],
    look: [65, 1.4, 65],
    theme: 'Bistro Vibe',
  },
];

export const DEFAULT_GAME_SETTINGS: GameSettings = {
  displayName: 'Player',
  identityTag: 'Female',
  styleBadge: 'Explorer',
  showTagInWorld: true,
  chatAvatarMode: 'robloxFace',
  walkStyle: 'classic',
  voiceStyle: 'auto',
  voicePitch: 1.0,

  showOtherPlayers: true,
  showNametags: true,
  chatEnabled: true,
  profanityFilter: true,

  walkSpeed: 12,
  sprintMultiplier: 1.65,
  cameraSensitivity: 1.0,
  cameraDistance: 7.4,
  cameraFov: 55,
  shiftLock: false,
  autoJump: true,

  movementKeys: 'both',

  masterVolume: 0.55,
  sfxFootsteps: true,
  sfxUi: true,
  ambientAudio: true,

  targetFps: 60,
  renderScale: 'standard',
  shadows: true,
  ambientOcclusion: true,
  weatherEffects: true,

  outlineMode: 'black',
  outlineColor: '#ec4899',
  outlineBrightness: 1.0,
  outlineThickness: 5,
  timeOfDay: 'day',
  dayNightCycle: false,
  weather: 'clear',

  mobileControlsMode: 'auto',
  showChat: true,
  showStats: false,
  showKeyHints: true,
};

export interface ChatMessage {
  id: string;
  sender: string;
  badge?: string;
  text: string;
  isSystem?: boolean;
  timestamp: number;
}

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
  shiftLock: boolean;
}

export interface StudioConfig {
  // Avatar & Camera
  rigType: RigType;
  bodyType: BodyType;
  skinTone: string;
  femaleFace: FemaleFaceStyle;
  hairStyle: HairStyle;
  hairColor: string;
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
  outerwearPreset: OuterwearPresetId;
  outerwearBgColor: string;
  bottomPreset: BottomPresetId;
  bottomBgColor: string;
  legwear: LegwearId;
  legwearColor: string;
  footwear: FootwearId;
  footwearColor: string;
  chokerStyle: ChokerStyle;
  headAccessory: HeadAccessoryStyle;
  armWarmers: boolean;
  thighGarters: boolean;
  accessoryColor: string;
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

  // Rear Glute Contour (anchored on back pelvis)
  showAss: boolean;
  assShape: AssShape;
  assClothMode: AssClothMode;
  assScale: number;
  assSag: number;
  assOffsetX: number;
  assOffsetY: number;
  assOffsetZ: number;
  assJiggle: number;
  thighScale: number;

  // Front Silhouette Contour (clothed pouch/tailored fit)
  showCucumber: boolean;
  cucumberScale: number;
  cucumberLength: number;
  cucumberThickness: number;
  cucumberPitch: number;
  cucumberShape: CucumberShape;
  cucumberColorMode: CucumberColorMode;
  cucumberIdleMode: CucumberIdleMode;
  cucumberIdleSpeed: number;
  cucumberBulgeMode: CucumberBulgeMode;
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
      shape: 'plump',
      scale: 1.04,
      sag: 0.28,
      offsetX: 0.47,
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
    label: 'Soft Bounce',
    patch: {
      shape: 'teardrop',
      scale: 1.12,
      sag: 0.34,
      offsetX: 0.48,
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
    label: 'Full Volume',
    patch: {
      shape: 'plump',
      scale: 1.48,
      sag: 0.42,
      offsetX: 0.54,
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
    label: 'Petite Fit',
    patch: {
      shape: 'pointed',
      scale: 0.78,
      sag: 0.0,
      offsetX: 0.45,
      offsetY: 0.32,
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
    label: 'Relaxed Drape',
    patch: {
      shape: 'oval',
      scale: 1.16,
      sag: 0.88,
      offsetX: 0.51,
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
  femaleFace: 'sweet',
  hairStyle: 'longWaves',
  hairColor: '#241814',
  showOutline: true,
  motionMode: 'idle',
  idleBehavior: 'auto',
  poseSeed: 1,
  cameraPreset: 'threeQuarter',
  robloxAvatar: null,

  showBaseplate: true,
  baseplateTheme: 'classicGreen',

  propMode: 'shirtSync',
  shirtPreset: 'cutoutHoodie',
  shirtBgColor: '#18181b',
  outerwearPreset: 'none',
  outerwearBgColor: '#e9d5ff',
  bottomPreset: 'dolphinShorts',
  bottomBgColor: '#18181b',
  legwear: 'thighHighStriped',
  legwearColor: '#18181b',
  footwear: 'platformBoots',
  footwearColor: '#18181b',
  chokerStyle: 'none',
  headAccessory: 'none',
  armWarmers: false,
  thighGarters: false,
  accessoryColor: '#f472b6',
  shirtGraphicText: 'I ❤️',
  customShirtUrl: null,
  customShirtName: null,
  shirtUploadMode: 'auto',
  cropToChest: true,
  wrapSides: true,

  showChest: true,
  chestPreset: 'maxRealism',
  shape: 'plump',
  scale: 1.04,
  sag: 0.28,
  finish: 'fabric',
  melonTint: 'classic',
  addStripes: true,
  addStem: true,

  offsetX: 0.47,
  offsetY: 0.2,
  offsetZ: -0.6,

  upperAngle: 32,
  twistLimit: 22,
  damping: 0.95,
  gravity: 1.15,
  jiggle: 1.3,
  showGizmos: false,

  showAss: true,
  assShape: 'peach',
  assClothMode: 'matchBottoms',
  assScale: 1.06,
  assSag: 0.22,
  assOffsetX: 0.39,
  assOffsetY: 0.0,
  assOffsetZ: 0.0,
  assJiggle: 1.3,
  thighScale: 1.15,

  showCucumber: true,
  cucumberScale: 1.0,
  cucumberLength: 1.0,
  cucumberThickness: 1.0,
  cucumberPitch: 38,
  cucumberShape: 'curved',
  cucumberColorMode: 'skin',
  cucumberIdleMode: 'still',
  cucumberIdleSpeed: 1.0,
  cucumberBulgeMode: 'bulge',
};

const VALID_SHIRT_PRESETS = new Set<ShirtPresetId>([
  'none',
  'oversizedHoodie',
  'graphicTee',
  'knitCardigan',
  'oversizedSweater',
  'camisole',
  'cutoutHoodie',
  'stripedCropHoodie',
  'cropTop',
  'dress',
  'heart',
  'tankTop',
  'flannel',
  'stripes',
  'hoodie',
  'jacket',
  'meshTop',
  'custom',
  'roblox',
]);

const VALID_OUTERWEAR_PRESETS = new Set<OuterwearPresetId>([
  'none',
  'knitCardigan',
  'jacket',
  'flannel',
  'oversizedHoodie',
  'cutoutHoodie',
  'oversizedSweater',
]);

const VALID_BOTTOM_PRESETS = new Set<BottomPresetId>([
  'none',
  'tennisSkirt',
  'pleatedSkirt',
  'tulleSkirt',
  'dolphinShorts',
  'momJeans',
  'wideLegPants',
  'pants',
  'sweats',
  'shorts',
  'roblox',
]);

export function sanitizeStudioConfig(raw: Partial<StudioConfig> | null | undefined): StudioConfig {
  const merged: StudioConfig = {
    ...DEFAULT_STUDIO_CONFIG,
    ...(raw || {}),
  };

  if (!VALID_SHIRT_PRESETS.has(merged.shirtPreset)) {
    merged.shirtPreset = DEFAULT_STUDIO_CONFIG.shirtPreset;
  }
  if (!VALID_OUTERWEAR_PRESETS.has(merged.outerwearPreset)) {
    merged.outerwearPreset = 'none';
  }
  if (!VALID_BOTTOM_PRESETS.has(merged.bottomPreset)) {
    merged.bottomPreset = DEFAULT_STUDIO_CONFIG.bottomPreset;
  }
  if (merged.cucumberBulgeMode !== 'auto' && merged.cucumberBulgeMode !== 'bulge') {
    merged.cucumberBulgeMode = 'bulge';
  }
  if (merged.assClothMode !== 'matchBottoms') {
    merged.assClothMode = 'matchBottoms';
  }

  return merged;
}

export function sanitizeGameSettings(raw: Partial<GameSettings> | null | undefined): GameSettings {
  return {
    ...DEFAULT_GAME_SETTINGS,
    ...(raw || {}),
  };
}

export function doesBottomCoverThighs(
  config: Pick<StudioConfig, 'bottomPreset' | 'robloxAvatar'>
): boolean {
  if (config.bottomPreset === 'roblox') {
    if (!config.robloxAvatar) return false;
    return config.robloxAvatar.assets.some(
      (a) => a.category === 'pants' || a.category === 'layeredBottom'
    );
  }
  return config.bottomPreset !== 'none';
}

export function isCucumberBulgeActive(
  config: Pick<StudioConfig, 'showCucumber' | 'cucumberBulgeMode' | 'bottomPreset' | 'robloxAvatar'>
): boolean {
  if (!config.showCucumber) return false;
  // Always render clothed tailored pouch/bulge contour for Roblox ToS compliance
  return true;
}

export const SKIN_TONES = [
  { id: 'mocha', label: 'Warm Brown', hex: '#935d3b' },
  { id: 'tan', label: 'Golden Tan', hex: '#d49b6a' },
  { id: 'peach', label: 'Warm Light', hex: '#f1c9a5' },
  { id: 'umber', label: 'Deep Umber', hex: '#683f27' },
  { id: 'classic', label: 'Classic Yellow', hex: '#facc15' },
] as const;

export const FEMALE_FACE_OPTIONS: Array<{ id: FemaleFaceStyle; label: string }> = [
  { id: 'sweet', label: 'Classic Woman' },
  { id: 'kawaii', label: 'Kawaii Sparkle' },
  { id: 'baddie', label: 'Baddie Makeup' },
  { id: 'catSmile', label: 'Cozy :3 Blush' },
  { id: 'aquaPop', label: 'Aqua Anime' },
  { id: 'happyBlush', label: 'Happy > < Blush' },
  { id: 'wink', label: 'Classic Wink' },
  { id: 'sleek', label: 'Sleek 2D Smirk' },
  { id: 'classicSmile', label: 'Roblox Smile :)' },
];

export const HAIR_STYLE_OPTIONS: Array<{ id: HairStyle; label: string }> = [
  { id: 'longWaves', label: 'Long Layered Waves' },
  { id: 'wolfCut', label: 'Fluffy Wolf Cut' },
  { id: 'twinTails', label: 'Twin Tails & Bangs' },
  { id: 'messyBun', label: 'High Messy Bun' },
  { id: 'bob', label: 'Sleek Chin Bob' },
  { id: 'bacon', label: 'Textured Spiky Locks' },
  { id: 'none', label: 'None (Bald)' },
];

export const HAIR_COLOR_SWATCHES = [
  { id: 'espresso', label: 'Espresso', hex: '#241814' },
  { id: 'jetBlack', label: 'Jet Black', hex: '#141418' },
  { id: 'chestnut', label: 'Chestnut', hex: '#7c4322' },
  { id: 'honeyBlonde', label: 'Honey Blonde', hex: '#e4b464' },
  { id: 'rosePink', label: 'Pastel Rose', hex: '#f48fb1' },
  { id: 'lavender', label: 'Lavender', hex: '#c084fc' },
  { id: 'silver', label: 'Silver Ash', hex: '#cbd5e1' },
  { id: 'crimson', label: 'Crimson', hex: '#991b1b' },
] as const;

export const ASS_SHAPE_OPTIONS: Array<{ id: AssShape; label: string }> = [
  { id: 'peach', label: 'Peach Natural' },
  { id: 'round', label: 'Round Plump' },
  { id: 'heart', label: 'Heart Shelf' },
  { id: 'wide', label: 'Wide Hip' },
  { id: 'perky', label: 'Tight Perky' },
];

export const SHIRT_PRESETS: Array<{
  id: Exclude<ShirtPresetId, 'none' | 'custom' | 'roblox'>;
  label: string;
  defaultBg: string;
  category: 'staples' | 'female' | 'male' | 'unisex';
}> = [
  { id: 'oversizedHoodie', label: 'Oversized Plush Hoodie', defaultBg: '#fbcfe8', category: 'staples' },
  { id: 'graphicTee', label: 'Oversized Graphic / Band Tee', defaultBg: '#18181b', category: 'staples' },
  { id: 'knitCardigan', label: 'Oversized Knit Cardigan', defaultBg: '#e9d5ff', category: 'staples' },
  { id: 'oversizedSweater', label: 'Oversized Knit Sweater', defaultBg: '#94a3b8', category: 'staples' },
  { id: 'camisole', label: 'Fitted Lace-Trim Camisole', defaultBg: '#f472b6', category: 'staples' },
  { id: 'meshTop', label: 'Goth Layered Mesh Top', defaultBg: '#09090b', category: 'staples' },
  { id: 'cutoutHoodie', label: 'Cutout Shrug Hoodie', defaultBg: '#18181b', category: 'female' },
  { id: 'stripedCropHoodie', label: 'Striped Sleeve Crop Hoodie', defaultBg: '#18181b', category: 'female' },
  { id: 'cropTop', label: 'Fitted Crop Top', defaultBg: '#f472b6', category: 'female' },
  { id: 'dress', label: 'Evening Dress', defaultBg: '#8b5cf6', category: 'female' },
  { id: 'heart', label: 'Split Graphic Tee', defaultBg: '#f8fafc', category: 'female' },
  { id: 'tankTop', label: 'Athletic Tank', defaultBg: '#3b82f6', category: 'male' },
  { id: 'hoodie', label: 'Street Hoodie', defaultBg: '#334155', category: 'male' },
  { id: 'jacket', label: 'Leather Jacket', defaultBg: '#1d4ed8', category: 'male' },
  { id: 'flannel', label: 'Crimson Flannel Plaid', defaultBg: '#b91c1c', category: 'unisex' },
  { id: 'stripes', label: 'Varsity Knit Stripes', defaultBg: '#0f766e', category: 'unisex' },
];

export const OUTERWEAR_PRESETS: Array<{
  id: OuterwearPresetId;
  label: string;
  defaultBg: string;
}> = [
  { id: 'none', label: 'None (Base Top Only)', defaultBg: '#e9d5ff' },
  { id: 'knitCardigan', label: 'Open Knit Cardigan', defaultBg: '#e9d5ff' },
  { id: 'jacket', label: 'Open Leather Jacket', defaultBg: '#18181b' },
  { id: 'flannel', label: 'Open Crimson Flannel', defaultBg: '#b91c1c' },
  { id: 'oversizedHoodie', label: 'Oversized Plush Hoodie', defaultBg: '#fbcfe8' },
  { id: 'cutoutHoodie', label: 'Cutout Shrug Hoodie', defaultBg: '#18181b' },
  { id: 'oversizedSweater', label: 'Oversized Knit Sweater', defaultBg: '#94a3b8' },
];

export const BOTTOM_PRESETS: Array<{
  id: Exclude<BottomPresetId, 'none' | 'roblox'>;
  label: string;
  defaultBg: string;
  category: 'skirts' | 'pants';
}> = [
  { id: 'tennisSkirt', label: 'High-Waisted Tennis Skirt', defaultBg: '#f8fafc', category: 'skirts' },
  { id: 'pleatedSkirt', label: 'Pleated Mini Skirt', defaultBg: '#18181b', category: 'skirts' },
  { id: 'tulleSkirt', label: 'Layered Kawaii Tulle Skirt', defaultBg: '#e9d5ff', category: 'skirts' },
  { id: 'dolphinShorts', label: 'Dolphin Shorts', defaultBg: '#18181b', category: 'pants' },
  { id: 'momJeans', label: 'High-Waisted Mom Jeans', defaultBg: '#60a5fa', category: 'pants' },
  { id: 'wideLegPants', label: 'Wide-Leg Relaxed Pants', defaultBg: '#334155', category: 'pants' },
  { id: 'pants', label: 'Classic Denim Jeans', defaultBg: '#334155', category: 'pants' },
  { id: 'sweats', label: 'Jogger Sweatpants', defaultBg: '#1e293b', category: 'pants' },
  { id: 'shorts', label: 'Athletic Shorts', defaultBg: '#2563eb', category: 'pants' },
];

export const LEGWEAR_OPTIONS: Array<{ id: LegwearId; label: string; defaultColor: string }> = [
  { id: 'none', label: 'Bare Legs', defaultColor: '#ffffff' },
  { id: 'thighHighSolid', label: 'Thigh-High Socks (Solid)', defaultColor: '#ffffff' },
  { id: 'thighHighStriped', label: 'Thigh-High Socks (Striped)', defaultColor: '#18181b' },
  { id: 'fishnets', label: 'Fishnet Tights', defaultColor: '#18181b' },
  { id: 'sheerStockings', label: 'Sheer Stockings', defaultColor: '#18181b' },
  { id: 'legWarmers', label: 'Knit Leg Warmers', defaultColor: '#f8fafc' },
];

export const FOOTWEAR_OPTIONS: Array<{ id: FootwearId; label: string; defaultColor: string }> = [
  { id: 'none', label: 'Bare / Socks Only', defaultColor: '#18181b' },
  { id: 'platformBoots', label: 'Chunky Platform Boots', defaultColor: '#18181b' },
  { id: 'maryJanes', label: 'Mary Janes', defaultColor: '#18181b' },
  { id: 'canvasSneakers', label: 'Canvas Sneakers', defaultColor: '#18181b' },
];

export const AESTHETIC_OUTFITS: Array<{
  id: AestheticPresetId;
  label: string;
  summary: string;
  patch: Partial<StudioConfig>;
}> = [
  {
    id: 'pastelSoft',
    label: 'Pastel / Soft',
    summary: 'Open pastel cardigan over white camisole, tennis skirt, thigh-highs & bows',
    patch: {
      shirtPreset: 'camisole',
      shirtBgColor: '#ffffff',
      outerwearPreset: 'knitCardigan',
      outerwearBgColor: '#fbcfe8',
      bottomPreset: 'tennisSkirt',
      bottomBgColor: '#f8fafc',
      legwear: 'thighHighSolid',
      legwearColor: '#ffffff',
      footwear: 'maryJanes',
      footwearColor: '#18181b',
      chokerStyle: 'ribbon',
      headAccessory: 'hairBows',
      armWarmers: true,
      thighGarters: false,
      accessoryColor: '#f9a8d4',
      cropToChest: true,
    },
  },
  {
    id: 'gothAlt',
    label: 'Goth / Alt',
    summary: 'Open leather jacket over band tee, pleated mini skirt, fishnets & platforms',
    patch: {
      shirtPreset: 'graphicTee',
      shirtBgColor: '#09090b',
      outerwearPreset: 'jacket',
      outerwearBgColor: '#18181b',
      bottomPreset: 'pleatedSkirt',
      bottomBgColor: '#09090b',
      legwear: 'fishnets',
      legwearColor: '#18181b',
      footwear: 'platformBoots',
      footwearColor: '#09090b',
      chokerStyle: 'leatherSpiked',
      headAccessory: 'hairClips',
      armWarmers: true,
      thighGarters: true,
      accessoryColor: '#18181b',
      cropToChest: true,
    },
  },
  {
    id: 'androCasual',
    label: 'Andro-Casual',
    summary: 'Oversized knit sweater layered over tee, wide-leg pants, chain & sneakers',
    patch: {
      shirtPreset: 'oversizedSweater',
      shirtBgColor: '#64748b',
      outerwearPreset: 'none',
      bottomPreset: 'wideLegPants',
      bottomBgColor: '#1e293b',
      legwear: 'none',
      legwearColor: '#ffffff',
      footwear: 'canvasSneakers',
      footwearColor: '#18181b',
      chokerStyle: 'silverChain',
      headAccessory: 'none',
      armWarmers: false,
      thighGarters: false,
      accessoryColor: '#cbd5e1',
      cropToChest: true,
    },
  },
  {
    id: 'kawaiiAnime',
    label: 'Kawaii / Anime',
    summary: 'Fitted camisole, layered lavender tulle skirt, cat ears, striped socks & Mary Janes',
    patch: {
      shirtPreset: 'camisole',
      shirtBgColor: '#f472b6',
      outerwearPreset: 'none',
      bottomPreset: 'tulleSkirt',
      bottomBgColor: '#e9d5ff',
      legwear: 'thighHighStriped',
      legwearColor: '#f472b6',
      footwear: 'maryJanes',
      footwearColor: '#18181b',
      chokerStyle: 'ribbon',
      headAccessory: 'catEars',
      armWarmers: true,
      thighGarters: false,
      accessoryColor: '#f472b6',
      cropToChest: true,
    },
  },
  {
    id: 'parkCasual',
    label: 'Park Casual',
    summary: 'Open crimson flannel over graphic tee, high-waisted mom jeans & canvas sneakers',
    patch: {
      shirtPreset: 'graphicTee',
      shirtBgColor: '#18181b',
      outerwearPreset: 'flannel',
      outerwearBgColor: '#b91c1c',
      bottomPreset: 'momJeans',
      bottomBgColor: '#60a5fa',
      legwear: 'none',
      legwearColor: '#ffffff',
      footwear: 'canvasSneakers',
      footwearColor: '#18181b',
      chokerStyle: 'none',
      headAccessory: 'hairClips',
      armWarmers: false,
      thighGarters: false,
      accessoryColor: '#ef4444',
      cropToChest: true,
    },
  },
  {
    id: 'cozyTrack',
    label: 'Cozy Lounge',
    summary: 'Oversized plush pastel hoodie, jogger sweatpants, leg warmers & sneakers',
    patch: {
      shirtPreset: 'oversizedHoodie',
      shirtBgColor: '#fbcfe8',
      outerwearPreset: 'none',
      bottomPreset: 'sweats',
      bottomBgColor: '#1e293b',
      legwear: 'legWarmers',
      legwearColor: '#f8fafc',
      footwear: 'canvasSneakers',
      footwearColor: '#f8fafc',
      chokerStyle: 'none',
      headAccessory: 'hairBows',
      armWarmers: false,
      thighGarters: false,
      accessoryColor: '#f472b6',
      cropToChest: true,
    },
  },
  {
    id: 'sunsetDress',
    label: 'Evening Dress',
    summary: 'Fitted violet evening dress, sheer stockings, ribbon choker & Mary Janes',
    patch: {
      shirtPreset: 'dress',
      shirtBgColor: '#8b5cf6',
      outerwearPreset: 'none',
      bottomPreset: 'pleatedSkirt',
      bottomBgColor: '#4c1d95',
      legwear: 'sheerStockings',
      legwearColor: '#18181b',
      footwear: 'maryJanes',
      footwearColor: '#18181b',
      chokerStyle: 'ribbon',
      headAccessory: 'hairBows',
      armWarmers: false,
      thighGarters: false,
      accessoryColor: '#c4b5fd',
      cropToChest: true,
    },
  },
  {
    id: 'dolphinSet',
    label: 'Dolphin Set',
    summary: 'Cutout shrug hoodie, dolphin shorts, striped thigh-highs & platform boots',
    patch: {
      shirtPreset: 'cutoutHoodie',
      shirtBgColor: '#18181b',
      outerwearPreset: 'none',
      bottomPreset: 'dolphinShorts',
      bottomBgColor: '#18181b',
      legwear: 'thighHighStriped',
      legwearColor: '#18181b',
      footwear: 'platformBoots',
      footwearColor: '#18181b',
      chokerStyle: 'none',
      headAccessory: 'none',
      armWarmers: false,
      thighGarters: false,
      cropToChest: true,
    },
  },
  {
    id: 'skaterSet',
    label: 'Skater Set',
    summary: 'Striped sleeve crop hoodie, pleated skater skirt, striped socks & sneakers',
    patch: {
      shirtPreset: 'stripedCropHoodie',
      shirtBgColor: '#18181b',
      outerwearPreset: 'none',
      bottomPreset: 'pleatedSkirt',
      bottomBgColor: '#18181b',
      legwear: 'thighHighStriped',
      legwearColor: '#18181b',
      footwear: 'canvasSneakers',
      footwearColor: '#18181b',
      chokerStyle: 'none',
      headAccessory: 'none',
      armWarmers: false,
      thighGarters: false,
      cropToChest: true,
    },
  },
  {
    id: 'athleticBase',
    label: 'Athletic Base',
    summary: 'Modest fitted athletic basewear & shorts with full soft-body movement',
    patch: {
      shirtPreset: 'none',
      outerwearPreset: 'none',
      bottomPreset: 'none',
      legwear: 'none',
      footwear: 'none',
      chokerStyle: 'none',
      headAccessory: 'none',
      armWarmers: false,
      thighGarters: false,
      propMode: 'shirtSync',
    },
  },
];

export const CAMERA_PRESETS: Array<{ id: CameraPreset; label: string }> = [
  { id: 'threeQuarter', label: '3/4 Park' },
  { id: 'front', label: 'Front' },
  { id: 'side', label: 'Side Profile' },
  { id: 'closeup', label: 'Close-Up' },
];
