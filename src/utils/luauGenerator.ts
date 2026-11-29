import { MelonTint, WatermelonConfig } from '../types/watermelon';

const TINT_RGB: Record<MelonTint, { base: [number, number, number]; stripe: [number, number, number] }> = {
  classic: {
    base: [46, 152, 54],
    stripe: [20, 82, 26],
  },
  crimson: {
    base: [38, 128, 48],
    stripe: [14, 58, 22],
  },
  golden: {
    base: [188, 174, 42],
    stripe: [110, 102, 22],
  },
};

function fmtNum(n: number): string {
  return Number.isInteger(n) ? String(n) : n.toFixed(2).replace(/0$/, '');
}

export function generateWatermelonLuau(config: WatermelonConfig): string {
  const lines: string[] = [];
  const c = config.includeComments;
  const typed = config.strictTypes;
  const folderName = config.folderName.trim() || 'WatermelonProps';
  const colors = TINT_RGB[config.tint];
  const isOval = config.shape === 'oval';
  // Never attach SpecialMesh when copyShirtTexture is enabled:
  // SpecialMesh.TextureId with transparent ShirtTemplate margins makes Ball parts invisible,
  // and SpecialMesh blocks Decal rendering. Plain Ball Parts always render solid 3D spheres + Decals.
  const useSpecialMesh = isOval && !config.copyShirtTexture;
  const showStripes = config.addStripes && !(config.copyShirtTexture && config.hideMelonDetailOnShirt);
  const showStem = config.addStem && !(config.copyShirtTexture && config.hideMelonDetailOnShirt);
  const pivotY = useSpecialMesh ? fmtNum(config.scale * 0.48) : fmtNum(config.scale * 0.44);

  if (typed) {
    lines.push('--!strict');
  }

  if (c) {
    lines.push(`-- ${folderName} | ${config.deploymentMode === 'server' ? 'ServerScriptService' : 'Client / Delta Compatible'}`);
    if (config.copyShirtTexture) {
      lines.push('-- Finds character Shirt, extracts ShirtTemplate asset ID, applies Decals onto solid 3D spheres, and crops the chest region');
    } else {
      lines.push('-- Improved physics rig attachment with pre-snapped CFrame, axis alignment, and orphan cleanup');
    }
  }
  lines.push('');

  lines.push('local Players = game:GetService("Players")');
  if (config.copyShirtTexture && config.shirtCropToChest) {
    lines.push('local AssetService = game:GetService("AssetService")');
  }
  if (config.deploymentMode === 'client' && config.enableKeybindToggle) {
    lines.push('local UserInputService = game:GetService("UserInputService")');
  }
  lines.push('');

  if (config.deploymentMode === 'client' && config.cleanPreviousRun) {
    if (c) {
      lines.push('-- Clean up any previous execution so re-running never duplicates listeners');
    }
    lines.push('local sharedEnv = (type(getgenv) == "function" and getgenv()) or _G');
    lines.push('if type(sharedEnv._WatermelonPropsCleanup) == "function" then');
    lines.push('\tpcall(sharedEnv._WatermelonPropsCleanup)');
    lines.push('end');
    lines.push('');
  }

  if (typed) {
    lines.push('type Side = "Left" | "Right"');
    lines.push('type MelonEntry = { part: BasePart, side: Side, centerOffset: Vector3 }');
    lines.push('');
  }

  lines.push('local CONFIG = {');
  lines.push(`\tFolderName = "${folderName}",`);
  lines.push(`\tMelonSize = Vector3.new(${fmtNum(config.scale)}, ${fmtNum(config.scale)}, ${fmtNum(config.scale)}),`);
  if (useSpecialMesh) {
    lines.push('\tMeshScale = Vector3.new(0.9, 1.16, 0.9),');
  }
  lines.push(`\tBaseColor = Color3.fromRGB(${colors.base.join(', ')}),`);
  lines.push(`\tStripeColor = Color3.fromRGB(${colors.stripe.join(', ')}),`);
  lines.push(`\tMaterial = Enum.Material.${config.material},`);
  lines.push(`\tOffsetX = ${fmtNum(config.offsetX)},`);
  lines.push(`\tOffsetY = ${fmtNum(config.offsetY)},`);
  lines.push(`\tOffsetZ = ${fmtNum(config.offsetZ)},`);
  lines.push(`\tR15HeightBias = ${config.r15HeightCompensation ? '-0.12' : '0'},`);
  lines.push(`\tUpperAngle = ${fmtNum(config.upperAngle)},`);
  lines.push(`\tTwistLimit = ${fmtNum(config.twistLimit)},`);
  lines.push(`\tMaxFrictionTorque = ${fmtNum(config.frictionTorque)},`);
  lines.push(`\tDensity = ${fmtNum(config.density)},`);
  lines.push(`\tWaitTimeout = ${fmtNum(config.waitTimeout)},`);
  if (config.deploymentMode === 'client' && config.enableKeybindToggle) {
    lines.push(`\tToggleKey = Enum.KeyCode.${config.toggleKey},`);
  }
  lines.push('}');
  lines.push('');

  if (config.copyShirtTexture && config.shirtCropToChest) {
    if (c) {
      lines.push('-- Standard Roblox Classic Shirt template dimensions (585x559) and Torso Front UV box');
    }
    lines.push('local SHIRT_UV = {');
    lines.push('\tTemplateW = 585,');
    lines.push('\tTemplateH = 559,');
    lines.push('\tFrontX = 231,');
    lines.push('\tFrontY = 74,');
    lines.push('\tFrontW = 128,');
    lines.push('\tFrontH = 128,');
    lines.push('}');
    lines.push('');
  }

  if (config.deploymentMode === 'client' && config.enableKeybindToggle) {
    lines.push('local isVisible = true');
  }
  if (config.deploymentMode === 'client' && config.cleanPreviousRun) {
    lines.push('local globalConnections = {}');
  }
  if (config.copyShirtTexture && config.liveShirtSync) {
    lines.push(
      typed
        ? 'local characterConnections: { [Model]: { RBXScriptConnection } } = {}'
        : 'local characterConnections = {}'
    );
  }
  lines.push('');

  if (config.copyShirtTexture && config.liveShirtSync) {
    lines.push(
      typed
        ? 'local function disconnectCharacterListeners(character: Model)'
        : 'local function disconnectCharacterListeners(character)'
    );
    lines.push('\tlocal conns = characterConnections[character]');
    lines.push('\tif conns then');
    lines.push('\t\tfor _, conn in ipairs(conns) do');
    lines.push('\t\t\tconn:Disconnect()');
    lines.push('\t\tend');
    lines.push('\t\tcharacterConnections[character] = nil');
    lines.push('\tend');
    lines.push('end');
    lines.push('');
  }

  // Cleanup helper
  if (c) {
    lines.push('-- Remove previous props folder and any orphaned torso attachments');
  }
  lines.push(
    typed
      ? 'local function cleanupProps(character: Model, torso: BasePart?)'
      : 'local function cleanupProps(character, torso)'
  );
  if (config.copyShirtTexture && config.liveShirtSync) {
    lines.push('\tdisconnectCharacterListeners(character)');
  }
  lines.push('\tlocal existing = character:FindFirstChild(CONFIG.FolderName)');
  lines.push('\tif existing then');
  lines.push('\t\texisting:Destroy()');
  lines.push('\tend');
  if (config.cleanOrphanAttachments) {
    lines.push('');
    lines.push('\tif torso then');
    lines.push('\t\tfor _, child in ipairs(torso:GetChildren()) do');
    lines.push('\t\t\tif child:IsA("Attachment") and (child.Name == "LeftMelonAtt" or child.Name == "RightMelonAtt") then');
    lines.push('\t\t\t\tchild:Destroy()');
    lines.push('\t\t\tend');
    lines.push('\t\tend');
    lines.push('\tend');
  }
  lines.push('end');
  lines.push('');

  // Torso resolver
  if (c) {
    lines.push('-- Safely wait for the character rig to finish spawning');
  }
  lines.push(
    typed
      ? 'local function resolveTorso(character: Model): (BasePart?, boolean)'
      : 'local function resolveTorso(character)'
  );
  lines.push(
    typed
      ? '\tlocal humanoid = character:WaitForChild("Humanoid", CONFIG.WaitTimeout) :: Humanoid?'
      : '\tlocal humanoid = character:WaitForChild("Humanoid", CONFIG.WaitTimeout)'
  );
  lines.push('\tif not humanoid or not humanoid:IsA("Humanoid") or not character.Parent then');
  lines.push('\t\treturn nil, false');
  lines.push('\tend');
  lines.push('');

  if (config.rigSupport === 'both') {
    lines.push('\tlocal isR15 = humanoid.RigType == Enum.HumanoidRigType.R15');
    lines.push('\tlocal torsoName = isR15 and "UpperTorso" or "Torso"');
    lines.push(
      typed
        ? '\tlocal torso = character:WaitForChild(torsoName, CONFIG.WaitTimeout) :: BasePart?'
        : '\tlocal torso = character:WaitForChild(torsoName, CONFIG.WaitTimeout)'
    );
    lines.push('\tif not torso or not torso:IsA("BasePart") then');
    lines.push('\t\treturn nil, false');
    lines.push('\tend');
    lines.push('\treturn torso, isR15');
  } else if (config.rigSupport === 'r15') {
    lines.push('\tif humanoid.RigType ~= Enum.HumanoidRigType.R15 then');
    lines.push('\t\treturn nil, false');
    lines.push('\tend');
    lines.push(
      typed
        ? '\tlocal torso = character:WaitForChild("UpperTorso", CONFIG.WaitTimeout) :: BasePart?'
        : '\tlocal torso = character:WaitForChild("UpperTorso", CONFIG.WaitTimeout)'
    );
    lines.push('\tif not torso or not torso:IsA("BasePart") then');
    lines.push('\t\treturn nil, false');
    lines.push('\tend');
    lines.push('\treturn torso, true');
  } else {
    lines.push('\tif humanoid.RigType ~= Enum.HumanoidRigType.R6 then');
    lines.push('\t\treturn nil, false');
    lines.push('\tend');
    lines.push(
      typed
        ? '\tlocal torso = character:WaitForChild("Torso", CONFIG.WaitTimeout) :: BasePart?'
        : '\tlocal torso = character:WaitForChild("Torso", CONFIG.WaitTimeout)'
    );
    lines.push('\tif not torso or not torso:IsA("BasePart") then');
    lines.push('\t\treturn nil, false');
    lines.push('\tend');
    lines.push('\treturn torso, false');
  }
  lines.push('end');
  lines.push('');

  // Avatar Shirt resolver & projection
  if (config.copyShirtTexture) {
    if (c) {
      lines.push('-- Extract numeric asset ID from ShirtTemplate and return clean rbxassetid:// URI');
    }
    lines.push(
      typed
        ? 'local function extractShirtAssetUrl(rawTemplate: string): string'
        : 'local function extractShirtAssetUrl(rawTemplate)'
    );
    lines.push('\tif type(rawTemplate) ~= "string" or rawTemplate == "" then');
    lines.push('\t\treturn ""');
    lines.push('\tend');
    lines.push('\tif string.sub(rawTemplate, 1, 11) == "rbxthumb://" then');
    lines.push('\t\treturn rawTemplate');
    lines.push('\tend');
    lines.push('\tlocal assetId = string.match(rawTemplate, "%d+")');
    lines.push('\tif assetId then');
    lines.push('\t\treturn "rbxassetid://" .. assetId');
    lines.push('\tend');
    lines.push('\treturn rawTemplate');
    lines.push('end');
    lines.push('');

    if (c) {
      lines.push('-- Find the Shirt object inside the character and resolve texture + base color');
    }
    lines.push(
      typed
        ? 'local function resolveAvatarShirt(character: Model, torso: BasePart): (string, Color3, Color3)'
        : 'local function resolveAvatarShirt(character, torso)'
    );
    lines.push('\tlocal bodyColors = character:FindFirstChildOfClass("BodyColors")');
    if (config.shirtFallbackToTorso) {
      lines.push('\tlocal baseColor = (bodyColors and bodyColors.TorsoColor3) or torso.Color');
    } else {
      lines.push('\tlocal baseColor = (bodyColors and bodyColors.TorsoColor3) or Color3.fromRGB(230, 230, 230)');
    }
    lines.push('');
    lines.push('\tlocal shirt = character:FindFirstChildOfClass("Shirt")');
    lines.push('\tif shirt and shirt.ShirtTemplate ~= "" then');
    lines.push('\t\treturn extractShirtAssetUrl(shirt.ShirtTemplate), shirt.Color3, baseColor');
    lines.push('\tend');
    lines.push('');
    if (config.shirtFallbackToTorso) {
      lines.push('\tif torso:IsA("MeshPart") and torso.TextureID ~= "" then');
      lines.push('\t\treturn extractShirtAssetUrl(torso.TextureID), Color3.new(1, 1, 1), baseColor');
      lines.push('\tend');
      lines.push('');
      lines.push('\tlocal tshirt = character:FindFirstChildOfClass("ShirtGraphic")');
      lines.push('\tif tshirt and tshirt.Graphic ~= "" then');
      lines.push('\t\treturn extractShirtAssetUrl(tshirt.Graphic), tshirt.Color3, baseColor');
      lines.push('\tend');
      lines.push('');
    }
    lines.push('\treturn "", Color3.new(1, 1, 1), baseColor');
    lines.push('end');
    lines.push('');

    if (c) {
      lines.push('-- Apply a native Decal directly onto the Ball Part so the sphere stays 100% solid and curved');
    }
    lines.push(
      typed
        ? 'local function upsertBallDecal(parentPart: BasePart, name: string, face: Enum.NormalId, textureUrl: string, color: Color3): Decal?'
        : 'local function upsertBallDecal(parentPart, name, face, textureUrl, color)'
    );
    lines.push('\tlocal existing = parentPart:FindFirstChild(name)');
    lines.push('\tif textureUrl == "" then');
    lines.push('\t\tif existing then');
    lines.push('\t\t\texisting:Destroy()');
    lines.push('\t\tend');
    lines.push('\t\treturn nil');
    lines.push('\tend');
    lines.push('');
    lines.push('\tlocal decal');
    lines.push('\tif existing and existing:IsA("Decal") then');
    lines.push('\t\tdecal = existing');
    lines.push('\telse');
    lines.push('\t\tdecal = Instance.new("Decal")');
    lines.push('\tend');
    lines.push('\tdecal.Name = name');
    lines.push('\tdecal.Face = face');
    lines.push('\tdecal.Texture = textureUrl');
    lines.push('\tdecal.Color3 = color');
    lines.push('\tdecal.Parent = parentPart');
    lines.push('\treturn decal');
    lines.push('end');
    lines.push('');

    if (config.shirtCropToChest) {
      if (c) {
        lines.push('-- Try EditableImage crop directly on the Decal; if asset permissions block it, use a centered chest-slice SurfaceGui over the solid Decal ball');
      }
      lines.push(
        typed
          ? 'local function tryEditableChestCrop(decals: { Decal }, textureUrl: string, pxStart: number, pyStart: number, pxCropW: number, pxCropH: number): boolean'
          : 'local function tryEditableChestCrop(decals, textureUrl, pxStart, pyStart, pxCropW, pxCropH)'
      );
      lines.push('\tif #decals == 0 or textureUrl == "" then');
      lines.push('\t\treturn false');
      lines.push('\tend');
      lines.push('\tlocal ok, srcImage = pcall(function()');
      lines.push('\t\treturn AssetService:CreateEditableImageAsync(Content.fromUri(textureUrl))');
      lines.push('\tend)');
      lines.push('\tif not ok or not srcImage then');
      lines.push('\t\treturn false');
      lines.push('\tend');
      lines.push('');
      lines.push('\tlocal cropOk, result = pcall(function()');
      lines.push('\t\tlocal w = math.max(2, math.floor(pxCropW))');
      lines.push('\t\tlocal h = math.max(2, math.floor(pxCropH))');
      lines.push('\t\tlocal sx = math.clamp(math.floor(pxStart), 0, math.max(0, srcImage.Size.X - w))');
      lines.push('\t\tlocal sy = math.clamp(math.floor(pyStart), 0, math.max(0, srcImage.Size.Y - h))');
      lines.push('\t\tlocal pixels = srcImage:ReadPixelsBuffer(Vector2.new(sx, sy), Vector2.new(w, h))');
      lines.push('\t\tlocal cropped = AssetService:CreateEditableImage({ Size = Vector2.new(w, h) })');
      lines.push('\t\tcropped:WritePixelsBuffer(Vector2.zero, Vector2.new(w, h), pixels)');
      lines.push('\t\tlocal croppedContent = Content.fromObject(cropped)');
      lines.push('\t\tfor _, decal in ipairs(decals) do');
      lines.push('\t\t\tdecal.TextureContent = croppedContent');
      lines.push('\t\tend');
      lines.push('\t\treturn true');
      lines.push('\tend)');
      lines.push('\tpcall(function()');
      lines.push('\t\tsrcImage:Destroy()');
      lines.push('\tend)');
      lines.push('\treturn cropOk and result == true');
      lines.push('end');
      lines.push('');

      lines.push(
        typed
          ? 'local function upsertChestSliceGui(parentPart: BasePart, textureUrl: string, color: Color3, rectOffset: Vector2, rectSize: Vector2)'
          : 'local function upsertChestSliceGui(parentPart, textureUrl, color, rectOffset, rectSize)'
      );
      lines.push('\tlocal existing = parentPart:FindFirstChild("ShirtChestSliceGui")');
      lines.push('\tif textureUrl == "" then');
      lines.push('\t\tif existing then');
      lines.push('\t\t\texisting:Destroy()');
      lines.push('\t\tend');
      lines.push('\t\treturn');
      lines.push('\tend');
      lines.push('');
      lines.push('\tlocal gui');
      lines.push('\tif existing and existing:IsA("SurfaceGui") then');
      lines.push('\t\tgui = existing');
      lines.push('\telse');
      lines.push('\t\tgui = Instance.new("SurfaceGui")');
      lines.push('\t\tgui.Name = "ShirtChestSliceGui"');
      lines.push('\t\tgui.Face = Enum.NormalId.Front');
      lines.push('\t\tgui.SizingMode = Enum.SurfaceGuiSizingMode.PixelsPerStud');
      lines.push('\t\tgui.PixelsPerStud = 128');
      lines.push('\t\tgui.LightInfluence = 1');
      lines.push('\t\tgui.ClipsDescendants = true');
      lines.push('\t\tgui.ZOffset = 0');
      lines.push('');
      lines.push('\t\tlocal img = Instance.new("ImageLabel")');
      lines.push('\t\timg.Name = "ShirtCrop"');
      lines.push('\t\timg.AnchorPoint = Vector2.new(0.5, 0.5)');
      lines.push('\t\timg.Position = UDim2.fromScale(0.5, 0.5)');
      lines.push('\t\timg.Size = UDim2.fromScale(0.76, 0.76)');
      lines.push('\t\timg.BackgroundTransparency = 1');
      lines.push('\t\timg.BorderSizePixel = 0');
      lines.push('\t\timg.ScaleType = Enum.ScaleType.Stretch');
      lines.push('\t\timg.Parent = gui');
      lines.push('');
      lines.push('\t\tlocal corner = Instance.new("UICorner")');
      lines.push('\t\tcorner.CornerRadius = UDim.new(0.5, 0)');
      lines.push('\t\tcorner.Parent = img');
      lines.push('\t\tgui.Parent = parentPart');
      lines.push('\tend');
      lines.push('');
      lines.push('\tlocal img = gui:FindFirstChild("ShirtCrop")');
      lines.push('\tif img and img:IsA("ImageLabel") then');
      lines.push('\t\timg.Image = textureUrl');
      lines.push('\t\timg.ImageColor3 = color');
      lines.push('\t\timg.ImageRectOffset = rectOffset');
      lines.push('\t\timg.ImageRectSize = rectSize');
      lines.push('\tend');
      lines.push('end');
      lines.push('');

      lines.push(
        typed
          ? 'local function applyShirtAppearance(character: Model, torso: BasePart, entries: { MelonEntry })'
          : 'local function applyShirtAppearance(character, torso, entries)'
      );
      lines.push('\tlocal textureUrl, tintColor, baseColor = resolveAvatarShirt(character, torso)');
      lines.push('\tlocal torsoW = math.max(0.5, torso.Size.X)');
      lines.push('\tlocal torsoH = math.max(0.5, torso.Size.Y)');
      lines.push('\tlocal pxPerStudX = SHIRT_UV.FrontW / torsoW');
      lines.push('\tlocal pxPerStudY = SHIRT_UV.FrontH / torsoH');
      lines.push('');
      lines.push('\tfor _, entry in ipairs(entries) do');
      lines.push('\t\tlocal melon = entry.part');
      lines.push('\t\tmelon.Color = baseColor');
      lines.push('');
      if (c) {
        lines.push('\t\t-- Always apply Decals onto the Ball Part so the 3D sphere stays solid and textured');
      }
      lines.push(typed ? '\t\tlocal decals: { Decal } = {}' : '\t\tlocal decals = {}');
      lines.push('\t\tlocal frontDecal = upsertBallDecal(melon, "ShirtDecal_Front", Enum.NormalId.Front, textureUrl, tintColor)');
      lines.push('\t\tif frontDecal then');
      lines.push('\t\t\ttable.insert(decals, frontDecal)');
      lines.push('\t\tend');
      if (config.shirtWrapSides) {
        lines.push('\t\tlocal wrapFaces = { Enum.NormalId.Back, Enum.NormalId.Left, Enum.NormalId.Right }');
        lines.push('\t\tfor _, face in ipairs(wrapFaces) do');
        lines.push('\t\t\tlocal sideDecal = upsertBallDecal(melon, "ShirtDecal_" .. face.Name, face, textureUrl, tintColor)');
        lines.push('\t\t\tif sideDecal then');
        lines.push('\t\t\t\ttable.insert(decals, sideDecal)');
        lines.push('\t\t\tend');
        lines.push('\t\tend');
      }
      lines.push('');
      if (c) {
        lines.push('\t\t-- Compute exact pixel slice of Torso Front UV behind this melon');
      }
      lines.push('\t\tlocal leftEdgeX = entry.centerOffset.X + melon.Size.X * 0.5');
      lines.push('\t\tlocal topEdgeY = entry.centerOffset.Y + melon.Size.Y * 0.5');
      lines.push('\t\tlocal uTorso = (torsoW * 0.5 - leftEdgeX) / torsoW');
      lines.push('\t\tlocal vTorso = (torsoH * 0.5 - topEdgeY) / torsoH');
      lines.push('\t\tlocal pxStart = math.clamp(SHIRT_UV.FrontX + uTorso * SHIRT_UV.FrontW, 0, SHIRT_UV.TemplateW - 2)');
      lines.push('\t\tlocal pyStart = math.clamp(SHIRT_UV.FrontY + vTorso * SHIRT_UV.FrontH, 0, SHIRT_UV.TemplateH - 2)');
      lines.push('\t\tlocal pxCropW = math.clamp(melon.Size.X * pxPerStudX, 2, SHIRT_UV.TemplateW - pxStart)');
      lines.push('\t\tlocal pxCropH = math.clamp(melon.Size.Y * pxPerStudY, 2, SHIRT_UV.TemplateH - pyStart)');
      lines.push('');
      lines.push('\t\tlocal croppedOnDecal = tryEditableChestCrop(decals, textureUrl, pxStart, pyStart, pxCropW, pxCropH)');
      lines.push('\t\tif croppedOnDecal then');
      lines.push('\t\t\tlocal oldGui = melon:FindFirstChild("ShirtChestSliceGui")');
      lines.push('\t\t\tif oldGui then');
      lines.push('\t\t\t\toldGui:Destroy()');
      lines.push('\t\t\tend');
      lines.push('\t\telse');
      lines.push('\t\t\tupsertChestSliceGui(melon, textureUrl, tintColor, Vector2.new(pxStart, pyStart), Vector2.new(pxCropW, pxCropH))');
      lines.push('\t\tend');
      lines.push('\tend');
      lines.push('end');
      lines.push('');
    } else {
      lines.push(
        typed
          ? 'local function applyShirtAppearance(character: Model, torso: BasePart, entries: { MelonEntry })'
          : 'local function applyShirtAppearance(character, torso, entries)'
      );
      lines.push('\tlocal textureUrl, tintColor, baseColor = resolveAvatarShirt(character, torso)');
      lines.push('\tlocal faces = ' + (config.shirtWrapSides
        ? '{ Enum.NormalId.Front, Enum.NormalId.Back, Enum.NormalId.Left, Enum.NormalId.Right }'
        : '{ Enum.NormalId.Front }'));
      lines.push('');
      lines.push('\tfor _, entry in ipairs(entries) do');
      lines.push('\t\tlocal melon = entry.part');
      lines.push('\t\tmelon.Color = baseColor');
      lines.push('');
      lines.push('\t\tfor _, face in ipairs(faces) do');
      lines.push('\t\t\tupsertBallDecal(melon, "ShirtDecal_" .. face.Name, face, textureUrl, tintColor)');
      lines.push('\t\tend');
      lines.push('\tend');
      lines.push('end');
      lines.push('');
    }
  }

  // Visual detail builder (stripes + stem)
  if (showStripes || showStem) {
    if (c) {
      lines.push('-- Attach non-physical welded decorative details to the melon');
    }
    lines.push(
      typed
        ? 'local function weldDetail(parentMelon: BasePart, detail: BasePart, relativeCFrame: CFrame)'
        : 'local function weldDetail(parentMelon, detail, relativeCFrame)'
    );
    lines.push('\tdetail.CanCollide = false');
    lines.push('\tpcall(function()');
    lines.push('\t\tdetail.CanTouch = false');
    lines.push('\t\tdetail.CanQuery = false');
    lines.push('\tend)');
    lines.push('\tdetail.Massless = true');
    lines.push('\tdetail.CFrame = parentMelon.CFrame * relativeCFrame');
    lines.push('\tdetail.Parent = parentMelon');
    lines.push('');
    lines.push('\tlocal weld = Instance.new("WeldConstraint")');
    lines.push('\tweld.Part0 = parentMelon');
    lines.push('\tweld.Part1 = detail');
    lines.push('\tweld.Parent = detail');
    lines.push('end');
    lines.push('');
  }

  // Create melon helper
  lines.push(
    typed
      ? 'local function createMelon(folder: Folder, torso: BasePart, side: Side, isR15: boolean): (BasePart, Vector3)'
      : 'local function createMelon(folder, torso, side, isR15)'
  );
  lines.push('\tlocal xSign = (side == "Left") and -1 or 1');
  lines.push('\tlocal yPos = CONFIG.OffsetY + (isR15 and CONFIG.R15HeightBias or 0)');
  lines.push('\tlocal attachOffset = Vector3.new(xSign * CONFIG.OffsetX, yPos, CONFIG.OffsetZ)');
  lines.push(`\tlocal pivotOffset = Vector3.new(0, -${pivotY}, 0)`);
  lines.push('\tlocal centerOffset = attachOffset + pivotOffset');
  lines.push('');
  lines.push('\tlocal melon = Instance.new("Part")');
  lines.push('\tmelon.Name = side .. "Watermelon"');
  lines.push('\tmelon.Shape = Enum.PartType.Ball');
  lines.push('\tmelon.Size = CONFIG.MelonSize');
  lines.push(
    config.copyShirtTexture
      ? '\tmelon.Color = torso.Color'
      : '\tmelon.Color = CONFIG.BaseColor'
  );
  lines.push('\tmelon.Material = CONFIG.Material');
  lines.push('\tmelon.CanCollide = false');

  if (config.disableQueriesAndTouch) {
    lines.push('\tpcall(function()');
    lines.push('\t\tmelon.CanTouch = false');
    lines.push('\t\tmelon.CanQuery = false');
    lines.push('\tend)');
  }

  if (config.useCustomDensity) {
    if (c) {
      lines.push('\t-- Low density with Massless = false keeps BallSocketConstraint solver stable');
    }
    lines.push('\tmelon.Massless = false');
    lines.push('\tmelon.CustomPhysicalProperties = PhysicalProperties.new(CONFIG.Density, 0.2, 0, 1, 1)');
  } else {
    lines.push('\tmelon.Massless = true');
  }

  if (config.preSnapCFrame) {
    if (c) {
      lines.push('\t-- Pre-snap CFrame before constraining to eliminate spawn impulse');
    }
    lines.push('\tmelon.CFrame = torso.CFrame * CFrame.new(centerOffset)');
  }

  if (useSpecialMesh) {
    lines.push('');
    lines.push('\tlocal mesh = Instance.new("SpecialMesh")');
    lines.push('\tmesh.MeshType = Enum.MeshType.Sphere');
    lines.push('\tmesh.Scale = CONFIG.MeshScale');
    lines.push('\tmesh.Parent = melon');
  }

  lines.push('\tmelon.Parent = folder');

  if (showStripes) {
    lines.push('');
    if (c) {
      lines.push('\t-- Longitudinal dark rind stripes');
    }
    lines.push('\tfor i = 0, 2 do');
    lines.push('\t\tlocal stripe = Instance.new("Part")');
    lines.push('\t\tstripe.Name = "RindStripe"');
    lines.push('\t\tstripe.Shape = Enum.PartType.Ball');
    lines.push('\t\tstripe.Size = CONFIG.MelonSize * Vector3.new(0.26, 1.005, 1.015)');
    lines.push('\t\tstripe.Color = CONFIG.StripeColor');
    lines.push('\t\tstripe.Material = CONFIG.Material');
    if (useSpecialMesh) {
      lines.push('\t\tlocal stripeMesh = Instance.new("SpecialMesh")');
      lines.push('\t\tstripeMesh.MeshType = Enum.MeshType.Sphere');
      lines.push('\t\tstripeMesh.Scale = CONFIG.MeshScale');
      lines.push('\t\tstripeMesh.Parent = stripe');
    }
    lines.push('\t\tweldDetail(melon, stripe, CFrame.Angles(0, math.rad(i * 60), 0))');
    lines.push('\tend');
  }

  if (showStem) {
    lines.push('');
    if (c) {
      lines.push('\t-- Top vine stem nub');
    }
    lines.push('\tlocal stem = Instance.new("Part")');
    lines.push('\tstem.Name = "Stem"');
    lines.push('\tstem.Shape = Enum.PartType.Cylinder');
    lines.push('\tstem.Size = Vector3.new(0.18, 0.1, 0.1) * (CONFIG.MelonSize.Y / 1.15)');
    lines.push('\tstem.Color = Color3.fromRGB(72, 102, 42)');
    lines.push('\tstem.Material = Enum.Material.SmoothPlastic');
    const stemOffset = useSpecialMesh ? fmtNum(config.scale * 0.58) : fmtNum(config.scale * 0.5);
    lines.push(`\tweldDetail(melon, stem, CFrame.new(0, ${stemOffset}, 0) * CFrame.Angles(0, 0, math.rad(82)))`);
  }

  lines.push('');
  if (c) {
    lines.push('\t-- Rotate attachments -90 deg on Z so cone limits point straight down along gravity');
  }
  lines.push('\tlocal torsoAtt = Instance.new("Attachment")');
  lines.push('\ttorsoAtt.Name = side .. "MelonAtt"');
  lines.push('\ttorsoAtt.CFrame = CFrame.new(attachOffset) * CFrame.Angles(0, 0, -math.pi / 2)');
  lines.push('\ttorsoAtt.Parent = torso');
  lines.push('');
  lines.push('\tlocal melonAtt = Instance.new("Attachment")');
  lines.push('\tmelonAtt.Name = "AnchorAtt"');
  lines.push(`\tmelonAtt.CFrame = CFrame.new(0, ${pivotY}, 0) * CFrame.Angles(0, 0, -math.pi / 2)`);
  lines.push('\tmelonAtt.Parent = melon');
  lines.push('');
  lines.push('\tlocal socket = Instance.new("BallSocketConstraint")');
  lines.push('\tsocket.Name = side .. "MelonSocket"');
  lines.push('\tsocket.Attachment0 = torsoAtt');
  lines.push('\tsocket.Attachment1 = melonAtt');
  lines.push('\tsocket.LimitsEnabled = true');
  lines.push('\tsocket.UpperAngle = CONFIG.UpperAngle');
  lines.push('\tsocket.TwistLimitsEnabled = true');
  lines.push('\tsocket.TwistLowerAngle = -CONFIG.TwistLimit');
  lines.push('\tsocket.TwistUpperAngle = CONFIG.TwistLimit');
  lines.push('\tsocket.Restitution = 0');
  if (config.frictionTorque > 0) {
    lines.push('\tsocket.MaxFrictionTorque = CONFIG.MaxFrictionTorque');
  }
  lines.push('\tsocket.Parent = folder');
  lines.push('');
  lines.push('\treturn melon, centerOffset');
  lines.push('end');
  lines.push('');

  // Main build function
  lines.push(
    typed
      ? 'local function setupCharacter(character: Model)'
      : 'local function setupCharacter(character)'
  );
  lines.push('\tlocal torso, isR15 = resolveTorso(character)');
  lines.push('\tif not torso then');
  lines.push('\t\treturn');
  lines.push('\tend');
  lines.push('');
  lines.push('\tcleanupProps(character, torso)');
  lines.push('');
  lines.push('\tlocal folder = Instance.new("Folder")');
  lines.push('\tfolder.Name = CONFIG.FolderName');
  lines.push('\tfolder.Parent = character');
  lines.push('');
  lines.push('\tlocal leftMelon, leftCenter = createMelon(folder, torso, "Left", isR15)');
  lines.push('\tlocal rightMelon, rightCenter = createMelon(folder, torso, "Right", isR15)');

  if (config.copyShirtTexture) {
    lines.push(
      typed
        ? '\tlocal entries: { MelonEntry } = {'
        : '\tlocal entries = {'
    );
    lines.push('\t\t{ part = leftMelon, side = "Left", centerOffset = leftCenter },');
    lines.push('\t\t{ part = rightMelon, side = "Right", centerOffset = rightCenter },');
    lines.push('\t}');
    lines.push('\tapplyShirtAppearance(character, torso, entries)');

    if (config.liveShirtSync) {
      lines.push('');
      if (c) {
        lines.push('\t-- Re-sync chest slice texture automatically if the avatar changes shirts');
      }
      lines.push(
        typed
          ? '\tlocal conns: { RBXScriptConnection } = {}'
          : '\tlocal conns = {}'
      );
      lines.push(
        typed
          ? '\tlocal function bindShirtWatch(inst: Instance)'
          : '\tlocal function bindShirtWatch(inst)'
      );
      lines.push('\t\tif inst:IsA("Shirt") then');
      lines.push('\t\t\ttable.insert(conns, inst:GetPropertyChangedSignal("ShirtTemplate"):Connect(function()');
      lines.push('\t\t\t\tapplyShirtAppearance(character, torso, entries)');
      lines.push('\t\t\tend))');
      lines.push('\t\t\ttable.insert(conns, inst:GetPropertyChangedSignal("Color3"):Connect(function()');
      lines.push('\t\t\t\tapplyShirtAppearance(character, torso, entries)');
      lines.push('\t\t\tend))');
      lines.push('\t\telseif inst:IsA("ShirtGraphic") then');
      lines.push('\t\t\ttable.insert(conns, inst:GetPropertyChangedSignal("Graphic"):Connect(function()');
      lines.push('\t\t\t\tapplyShirtAppearance(character, torso, entries)');
      lines.push('\t\t\tend))');
      lines.push('\t\telseif inst:IsA("BodyColors") then');
      lines.push('\t\t\ttable.insert(conns, inst:GetPropertyChangedSignal("TorsoColor3"):Connect(function()');
      lines.push('\t\t\t\tapplyShirtAppearance(character, torso, entries)');
      lines.push('\t\t\tend))');
      lines.push('\t\tend');
      lines.push('\tend');
      lines.push('');
      lines.push('\tfor _, child in ipairs(character:GetChildren()) do');
      lines.push('\t\tbindShirtWatch(child)');
      lines.push('\tend');
      lines.push('');
      lines.push('\ttable.insert(conns, character.ChildAdded:Connect(function(child)');
      lines.push('\t\tbindShirtWatch(child)');
      lines.push('\t\tapplyShirtAppearance(character, torso, entries)');
      lines.push('\tend))');
      lines.push('\ttable.insert(conns, character.ChildRemoved:Connect(function(child)');
      lines.push('\t\tif child:IsA("Shirt") or child:IsA("ShirtGraphic") or child:IsA("BodyColors") then');
      lines.push('\t\t\tapplyShirtAppearance(character, torso, entries)');
      lines.push('\t\tend');
      lines.push('\tend))');
      lines.push('\ttable.insert(conns, torso:GetPropertyChangedSignal("Color"):Connect(function()');
      lines.push('\t\tapplyShirtAppearance(character, torso, entries)');
      lines.push('\tend))');
      if (config.shirtFallbackToTorso) {
        lines.push('\tif torso:IsA("MeshPart") then');
        lines.push('\t\ttable.insert(conns, torso:GetPropertyChangedSignal("TextureID"):Connect(function()');
        lines.push('\t\t\tapplyShirtAppearance(character, torso, entries)');
        lines.push('\t\tend))');
        lines.push('\tend');
      }
      lines.push('\ttable.insert(conns, character.AncestryChanged:Connect(function(_, parent)');
      lines.push('\t\tif not parent then');
      lines.push('\t\t\tdisconnectCharacterListeners(character)');
      lines.push('\t\tend');
      lines.push('\tend))');
      lines.push('\tcharacterConnections[character] = conns');
    }
  }

  if (config.deploymentMode === 'client' && config.enableKeybindToggle) {
    lines.push('');
    lines.push('\tlocal alphaMod = isVisible and 0 or 1');
    lines.push('\tfor _, desc in ipairs(folder:GetDescendants()) do');
    lines.push('\t\tif desc:IsA("BasePart") then');
    lines.push('\t\t\tdesc.LocalTransparencyModifier = alphaMod');
    lines.push('\t\telseif desc:IsA("SurfaceGui") then');
    lines.push('\t\t\tdesc.Enabled = isVisible');
    lines.push('\t\tend');
    lines.push('\tend');
  }

  lines.push('end');
  lines.push('');

  if (config.deploymentMode === 'client') {
    lines.push('local player = Players.LocalPlayer');
    lines.push('if not player then');
    lines.push('\tPlayers:GetPropertyChangedSignal("LocalPlayer"):Wait()');
    lines.push('\tplayer = Players.LocalPlayer');
    lines.push('end');
    lines.push('');
    lines.push('if player.Character then');
    lines.push('\ttask.spawn(setupCharacter, player.Character)');
    lines.push('end');
    lines.push('');
    if (config.cleanPreviousRun) {
      lines.push('table.insert(globalConnections, player.CharacterAdded:Connect(setupCharacter))');
    } else {
      lines.push('player.CharacterAdded:Connect(setupCharacter)');
    }

    if (config.enableKeybindToggle) {
      lines.push('');
      const inputBlock = [
        typed
          ? 'UserInputService.InputBegan:Connect(function(input: InputObject, gameProcessed: boolean)'
          : 'UserInputService.InputBegan:Connect(function(input, gameProcessed)',
        '\tif gameProcessed or input.KeyCode ~= CONFIG.ToggleKey then',
        '\t\treturn',
        '\tend',
        '\tisVisible = not isVisible',
        '',
        '\tlocal character = player.Character',
        '\tlocal folder = character and character:FindFirstChild(CONFIG.FolderName) or nil',
        '\tif not folder then',
        '\t\treturn',
        '\tend',
        '',
        '\tlocal alphaMod = isVisible and 0 or 1',
        '\tfor _, desc in ipairs(folder:GetDescendants()) do',
        '\t\tif desc:IsA("BasePart") then',
        '\t\t\tdesc.LocalTransparencyModifier = alphaMod',
        '\t\telseif desc:IsA("SurfaceGui") then',
        '\t\t\tdesc.Enabled = isVisible',
        '\t\tend',
        '\tend',
        'end)',
      ];
      if (config.cleanPreviousRun) {
        lines.push(`table.insert(globalConnections, ${inputBlock[0]}`);
        lines.push(...inputBlock.slice(1, -1));
        lines.push('end))');
      } else {
        lines.push(...inputBlock);
      }
    }

    if (config.cleanPreviousRun) {
      lines.push('');
      lines.push('sharedEnv._WatermelonPropsCleanup = function()');
      lines.push('\tfor _, conn in ipairs(globalConnections) do');
      lines.push('\t\tconn:Disconnect()');
      lines.push('\tend');
      lines.push('\ttable.clear(globalConnections)');
      if (config.copyShirtTexture && config.liveShirtSync) {
        lines.push('\tfor char in pairs(characterConnections) do');
        lines.push('\t\tdisconnectCharacterListeners(char)');
        lines.push('\tend');
      }
      lines.push('\tif player and player.Character then');
      lines.push('\t\tlocal char = player.Character');
      lines.push('\t\tlocal torso = char:FindFirstChild("Torso") or char:FindFirstChild("UpperTorso")');
      lines.push('\t\tcleanupProps(char, (torso and torso:IsA("BasePart")) and torso or nil)');
      lines.push('\tend');
      lines.push('end');
    }
  } else {
    lines.push(
      typed
        ? 'local function bindPlayer(player: Player)'
        : 'local function bindPlayer(player)'
    );
    lines.push('\tif player.Character then');
    lines.push('\t\ttask.spawn(setupCharacter, player.Character)');
    lines.push('\tend');
    lines.push('\tplayer.CharacterAdded:Connect(setupCharacter)');
    lines.push('end');
    lines.push('');
    lines.push('for _, player in ipairs(Players:GetPlayers()) do');
    lines.push('\tbindPlayer(player)');
    lines.push('end');
    lines.push('');
    lines.push('Players.PlayerAdded:Connect(bindPlayer)');
  }

  return lines.join('\n');
}
