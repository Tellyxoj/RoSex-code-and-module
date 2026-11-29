export type DeploymentMode = 'client' | 'server';
export type RigSupport = 'both' | 'r15' | 'r6';
export type MelonShape = 'oval' | 'sphere';
export type MelonTint = 'classic' | 'crimson' | 'golden';
export type MaterialOption = 'SmoothPlastic' | 'Plastic' | 'Glass';
export type PreviewShirtStyle = 'heart' | 'jacket' | 'flannel' | 'stripes';

export interface WatermelonConfig {
  deploymentMode: DeploymentMode;
  rigSupport: RigSupport;
  folderName: string;
  includeComments: boolean;
  strictTypes: boolean;

  // Avatar Shirt Texture
  copyShirtTexture: boolean;
  shirtCropToChest: boolean;
  shirtWrapSides: boolean;
  liveShirtSync: boolean;
  shirtFallbackToTorso: boolean;
  hideMelonDetailOnShirt: boolean;
  previewShirtStyle: PreviewShirtStyle;

  // Geometry & Visuals
  shape: MelonShape;
  scale: number;
  tint: MelonTint;
  material: MaterialOption;
  addStripes: boolean;
  addStem: boolean;

  // Placement & Rig Offsets
  offsetX: number;
  offsetY: number;
  offsetZ: number;
  r15HeightCompensation: boolean;
  preSnapCFrame: boolean;

  // Physics & Constraints
  upperAngle: number;
  twistLimit: number;
  frictionTorque: number;
  useCustomDensity: boolean;
  density: number;
  disableQueriesAndTouch: boolean;

  // Lifecycle & Controls
  waitTimeout: number;
  cleanOrphanAttachments: boolean;
  cleanPreviousRun: boolean;
  enableKeybindToggle: boolean;
  toggleKey: 'M' | 'G' | 'H' | 'K';
}

export interface PresetConfig {
  id: string;
  label: string;
  description: string;
  patch: Partial<WatermelonConfig>;
}

export interface ImprovementItem {
  id: string;
  category: 'Physics' | 'Lifecycle' | 'Visuals' | 'Architecture';
  title: string;
  originalIssue: string;
  improvement: string;
}

export const DEFAULT_CONFIG: WatermelonConfig = {
  deploymentMode: 'client',
  rigSupport: 'both',
  folderName: 'WatermelonProps',
  includeComments: true,
  strictTypes: false,

  copyShirtTexture: true,
  shirtCropToChest: true,
  shirtWrapSides: true,
  liveShirtSync: true,
  shirtFallbackToTorso: true,
  hideMelonDetailOnShirt: true,
  previewShirtStyle: 'heart',

  shape: 'sphere',
  scale: 1.15,
  tint: 'classic',
  material: 'SmoothPlastic',
  addStripes: true,
  addStem: true,

  offsetX: 0.56,
  offsetY: 0.35,
  offsetZ: -0.72,
  r15HeightCompensation: true,
  preSnapCFrame: true,

  upperAngle: 35,
  twistLimit: 25,
  frictionTorque: 1.2,
  useCustomDensity: true,
  density: 0.25,
  disableQueriesAndTouch: true,

  waitTimeout: 8,
  cleanOrphanAttachments: true,
  cleanPreviousRun: true,
  enableKeybindToggle: false,
  toggleKey: 'M',
};

export const PRESETS: PresetConfig[] = [
  {
    id: 'shirtMatch',
    label: 'Chest Slice Sync',
    description: 'Crops the exact chest region of the avatar ShirtTemplate onto each sphere.',
    patch: {
      copyShirtTexture: true,
      shirtCropToChest: true,
      shirtWrapSides: true,
      liveShirtSync: true,
      shirtFallbackToTorso: true,
      hideMelonDetailOnShirt: true,
      shape: 'sphere',
      scale: 1.15,
      upperAngle: 35,
      frictionTorque: 1.2,
    },
  },
  {
    id: 'classicMelon',
    label: 'Classic Watermelon',
    description: 'Striped green watermelon rind with stem nub and damped swing.',
    patch: {
      copyShirtTexture: false,
      shape: 'oval',
      scale: 1.15,
      addStripes: true,
      addStem: true,
      upperAngle: 35,
      frictionTorque: 1.2,
    },
  },
  {
    id: 'bouncy',
    label: 'Loose & Bouncy',
    description: 'Wider swing cone and lower friction torque for exaggerated motion.',
    patch: {
      upperAngle: 60,
      twistLimit: 40,
      frictionTorque: 0.25,
      useCustomDensity: true,
      density: 0.15,
    },
  },
  {
    id: 'serverReady',
    label: 'Multiplayer Server',
    description: 'ServerScriptService version replicating chest-cropped shirt props to all players.',
    patch: {
      deploymentMode: 'server',
      rigSupport: 'both',
      copyShirtTexture: true,
      shirtCropToChest: true,
      liveShirtSync: true,
      enableKeybindToggle: false,
    },
  },
];

export const ORIGINAL_SCRIPT = `local Players = game:GetService("Players")
local player = Players.LocalPlayer

local function createWatermelons(character)
    if not character then return end

    -- Support both R6 and R15
    local torso = character:FindFirstChild("Torso") or character:FindFirstChild("UpperTorso")
    if not torso then return end

    -- Clean up old props
    local old = character:FindFirstChild("WatermelonProps")
    if old then old:Destroy() end

    local folder = Instance.new("Folder")
    folder.Name = "WatermelonProps"
    folder.Parent = character

    local function createMelon(side)
        local melon = Instance.new("Part")
        melon.Name = side .. "Watermelon"
        melon.Shape = Enum.PartType.Ball
        melon.Size = Vector3.new(1.15, 1.15, 1.15)
        melon.Color = Color3.fromRGB(35, 145, 45)
        melon.Material = Enum.Material.SmoothPlastic
        melon.CanCollide = false
        melon.Massless = true
        melon.Parent = folder

        -- Attachment on torso
        local torsoAtt = Instance.new("Attachment")
        torsoAtt.Name = side .. "MelonAtt"
        torsoAtt.Position = Vector3.new(
            side == "Left" and -0.55 or 0.55,
            0.4,
            -0.7
        )
        torsoAtt.Parent = torso

        -- Attachment on melon
        local melonAtt = Instance.new("Attachment")
        melonAtt.Position = Vector3.new(0, 0.5, 0)
        melonAtt.Parent = melon

        -- Physics connection
        local socket = Instance.new("BallSocketConstraint")
        socket.Attachment0 = torsoAtt
        socket.Attachment1 = melonAtt
        socket.LimitsEnabled = true
        socket.UpperAngle = 35
        socket.TwistLimitsEnabled = true
        socket.TwistLowerAngle = -25
        socket.TwistUpperAngle = 25
        socket.Parent = folder

        return melon
    end

    createMelon("Left")
    createMelon("Right")

    print("Watermelons loaded")
end

-- Current character
if player.Character then
    task.spawn(createWatermelons, player.Character)
end

-- On respawn
player.CharacterAdded:Connect(createWatermelons)`;

export const IMPROVEMENTS_LIST: ImprovementItem[] = [
  {
    id: 'shirt-chest-crop',
    category: 'Visuals',
    title: 'Chest-Region UV Crop & Decal / Texture Projection',
    originalIssue:
      'Applying a raw ShirtTemplate displays the entire 585x559 UV sheet (arms, back, margins) identically on both spheres.',
    improvement:
      'Extracts the ShirtTemplate asset ID from the character Shirt object and computes StudsPerTileU/V and OffsetStudsU/V from each watermelon’s torso coordinates so Left and Right spheres each grab only the chest slice directly behind them.',
  },
  {
    id: 'cframe-presnap',
    category: 'Physics',
    title: 'Pre-Snap CFrame Before Constraint Parenting',
    originalIssue:
      'Parts spawn at world origin (0, 0, 0) before the BallSocketConstraint pulls them to the torso, creating a violent impulse on character spawn.',
    improvement:
      'Calculates the exact world CFrame relative to the torso and sets melon.CFrame before parenting the constraint, eliminating spawn fling.',
  },
  {
    id: 'axis-alignment',
    category: 'Physics',
    title: 'Vertical Cone Axis Alignment & Damping',
    originalIssue:
      'Default Attachment.Axis points along +X, tilting the BallSocket cone 90 degrees sideways, and zero friction torque causes endless jittering.',
    improvement:
      'Rotates both Attachment CFrames by -90 degrees on Z so the swing cone aligns vertically with gravity, and adds configurable MaxFrictionTorque.',
  },
  {
    id: 'massless-fix',
    category: 'Physics',
    title: 'Low-Density PhysicalProperties Instead of Massless',
    originalIssue:
      'Setting Massless = true on constraint-linked dynamic Parts can cause solver instability because the body has zero inertia tensor.',
    improvement:
      'Keeps Massless = false with low custom density (0.25) so physics swings cleanly without weighing down movement, while disabling CanTouch and CanQuery.',
  },
  {
    id: 'wait-race',
    category: 'Lifecycle',
    title: 'Race-Safe Rig Wait & RigType Detection',
    originalIssue:
      'Immediate FindFirstChild("Torso") silently returns nil when CharacterAdded fires before rig parts finish loading.',
    improvement:
      'Waits safely for Humanoid and Torso/UpperTorso with a bounded timeout and adjusts Y-offset automatically between R6 and R15.',
  },
  {
    id: 'orphan-cleanup',
    category: 'Lifecycle',
    title: 'Orphan Attachment & Connection Cleanup',
    originalIssue:
      'Destroying WatermelonProps leaves LeftMelonAtt and RightMelonAtt behind on the torso, accumulating duplicates on re-runs.',
    improvement:
      'Cleans up both the prop folder and any existing torso attachments before building, and disconnects shirt listeners cleanly on character removal.',
  },
  {
    id: 'server-option',
    category: 'Architecture',
    title: 'Optional Server Replication & Keybind Toggle',
    originalIssue:
      'LocalScript only shows props to the local player with no way to toggle visibility.',
    improvement:
      'Supports both LocalScript (with an optional UserInputService keybind toggle) and ServerScriptService replication for all players.',
  },
];
