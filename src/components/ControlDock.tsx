import { useEffect, useRef, useState } from 'react';
import {
  BookmarkPlus,
  ChevronDown,
  ChevronUp,
  Crosshair,
  Dices,
  FolderOpen,
  RefreshCw,
  RotateCcw,
  Trash2,
  Upload,
  Zap,
} from 'lucide-react';
import {
  BodyType,
  BOTTOM_PRESETS,
  CAMERA_PRESETS,
  CHEST_PRESETS,
  ChestPresetId,
  CucumberColorMode,
  CucumberIdleMode,
  CucumberShape,
  FinishType,
  HairStyle,
  IdleBehavior,
  MelonTint,
  MotionMode,
  PropMode,
  PropShape,
  RigType,
  SavedConfigPreset,
  SHIRT_PRESETS,
  ShirtUploadMode,
  SKIN_TONES,
  StudioConfig,
} from '../types/studio';
import { buildShirtAtlasCanvas, ROBLOX_SHIRT_UV } from '../utils/shirtTextures';
import { RobloxImageCache } from '../utils/robloxAssets';

type DockTab = 'shirt' | 'avatar' | 'geometry' | 'cucumber' | 'physics' | 'presets';

interface ControlDockProps {
  config: StudioConfig;
  loadedShirtImage: HTMLImageElement | null;
  robloxImages?: RobloxImageCache;
  savedPresets: SavedConfigPreset[];
  activePresetId: string | null;
  collapsed: boolean;
  onToggleCollapse: () => void;
  onUpdate: <K extends keyof StudioConfig>(key: K, value: StudioConfig[K]) => void;
  onBatchUpdate: (patch: Partial<StudioConfig>) => void;
  onApplyChestPreset: (presetId: Exclude<ChestPresetId, 'custom'>) => void;
  onSavePreset: (name: string) => void;
  onLoadPreset: (presetId: string) => void;
  onOverwritePreset: (presetId: string) => void;
  onDeletePreset: (presetId: string) => void;
  onRandomizePose: () => void;
  onUploadClick: () => void;
  onKickPhysics: () => void;
  onResetDefaults: () => void;
}

const SHAPE_OPTIONS: Array<{ id: PropShape; label: string }> = [
  { id: 'sphere', label: 'Sphere' },
  { id: 'oval', label: 'Oval' },
  { id: 'teardrop', label: 'Teardrop' },
  { id: 'wide', label: 'Wide' },
  { id: 'pointed', label: 'Pointed' },
  { id: 'plump', label: 'Plump' },
];

const IDLE_BEHAVIORS: Array<{ id: IdleBehavior; label: string }> = [
  { id: 'auto', label: 'Auto Cycle' },
  { id: 'breathing', label: 'Breathing' },
  { id: 'lookAround', label: 'Look Around' },
  { id: 'stretch', label: 'Stretching' },
  { id: 'liftDrop', label: 'Lift & Drop' },
];

const CUCUMBER_SHAPES: Array<{ id: CucumberShape; label: string }> = [
  { id: 'curved', label: 'Curved' },
  { id: 'straight', label: 'Straight' },
  { id: 'thick', label: 'Thick' },
  { id: 'tapered', label: 'Tapered' },
  { id: 'bulbed', label: 'Bulbed' },
  { id: 'long', label: 'Long' },
];

const CUCUMBER_IDLE_MODES: Array<{ id: CucumberIdleMode; label: string }> = [
  { id: 'twitch', label: 'Twitch' },
  { id: 'sway', label: 'Sway' },
  { id: 'bob', label: 'Bobbing' },
  { id: 'pulse', label: 'Pulse' },
  { id: 'tremble', label: 'Tremble' },
  { id: 'still', label: 'Still' },
];

export function ControlDock({
  config,
  loadedShirtImage,
  robloxImages = {},
  savedPresets,
  activePresetId,
  collapsed,
  onToggleCollapse,
  onUpdate,
  onBatchUpdate,
  onApplyChestPreset,
  onSavePreset,
  onLoadPreset,
  onOverwritePreset,
  onDeletePreset,
  onRandomizePose,
  onUploadClick,
  onKickPhysics,
  onResetDefaults,
}: ControlDockProps) {
  const [activeTab, setActiveTab] = useState<DockTab>('shirt');
  const [presetNameInput, setPresetNameInput] = useState('');
  const uvPreviewRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = uvPreviewRef.current;
    if (!canvas || activeTab !== 'shirt' || config.propMode !== 'shirtSync') return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const atlas = buildShirtAtlasCanvas(config, loadedShirtImage, robloxImages);
    const scale = atlas.width / ROBLOX_SHIRT_UV.width;
    const box = ROBLOX_SHIRT_UV.torsoFront;
    const W = canvas.width;
    const H = canvas.height;

    ctx.clearRect(0, 0, W, H);
    ctx.drawImage(
      atlas,
      box.x * scale,
      box.y * scale,
      box.w * scale,
      box.h * scale,
      0,
      0,
      W,
      H
    );

    if (config.cropToChest && config.showChest) {
      const torsoW =
        config.bodyType === 'blocky' ? 2.0 : config.bodyType === 'man' ? 2.04 : 1.92;
      const torsoH = 2.0;
      const yBias = config.rigType === 'r15' ? -0.04 : 0;
      const centerY = config.offsetY + yBias - config.sag * 0.12;
      const shapeX =
        config.shape === 'oval'
          ? 0.9
          : config.shape === 'wide'
            ? 1.15
            : config.shape === 'plump'
              ? 1.08
              : 1.0;
      const shapeY =
        (config.shape === 'oval' ? 1.16 : config.shape === 'teardrop' ? 1.06 : 1.0) *
        (1 + config.sag * 0.18);
      const rx = ((config.scale * shapeX * 0.5) / torsoW) * W;
      const ry = ((config.scale * shapeY * 0.5) / torsoH) * H;
      const cy = (0.5 - centerY / torsoH) * H;

      ctx.save();
      ctx.strokeStyle = '#047857';
      ctx.lineWidth = 1.25;
      ctx.setLineDash([2.5, 2]);

      for (const xSign of [-1, 1]) {
        const cx = (0.5 + (xSign * config.offsetX) / torsoW) * W;
        ctx.beginPath();
        ctx.ellipse(cx, cy, Math.max(2, rx), Math.max(2, ry), 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }
  }, [activeTab, config, loadedShirtImage, robloxImages]);

  return (
    <div
      className={`fixed bottom-2 left-1/2 -translate-x-1/2 z-20 w-[min(520px,94vw)] transition-transform duration-200 ease-out pointer-events-none ${
        collapsed ? 'translate-y-[calc(100%-22px)]' : 'translate-y-0'
      }`}
    >
      <div className="flex justify-center">
        <button
          type="button"
          onClick={onToggleCollapse}
          className="pointer-events-auto inline-flex items-center gap-1 px-2.5 py-0.5 text-[10px] font-medium text-slate-700 bg-white border border-b-0 border-slate-200 rounded-t hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer shadow-xs"
        >
          {collapsed ? (
            <>
              <ChevronUp className="w-2.5 h-2.5" />
              <span>Choices (H)</span>
            </>
          ) : (
            <>
              <ChevronDown className="w-2.5 h-2.5" />
              <span>Hide (H)</span>
            </>
          )}
        </button>
      </div>

      <section className="pointer-events-auto bg-white/95 border border-slate-200 rounded-md shadow-md overflow-hidden">
        {/* Compact Header */}
        <div className="px-2 py-1 border-b border-slate-200 flex items-center justify-between gap-1.5 bg-slate-50/90">
          <div className="flex items-center gap-0.5 p-0.5 bg-slate-200/70 rounded overflow-x-auto">
            {(
              [
                ['shirt', 'Clothes'],
                ['avatar', 'Avatar'],
                ['geometry', 'Shapes'],
                ['cucumber', 'Cucumber'],
                ['physics', 'Physics'],
                ['presets', `Presets${savedPresets.length ? ` (${savedPresets.length})` : ''}`],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setActiveTab(id)}
                className={`px-2 py-0.5 text-[10px] font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activeTab === id
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => onUpdate('showGizmos', !config.showGizmos)}
              aria-pressed={config.showGizmos}
              title="Toggle Physics Constraints & Attachment Points"
              className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 text-[10px] font-medium rounded border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                config.showGizmos
                  ? 'bg-amber-500 text-white border-amber-600'
                  : 'text-slate-600 hover:text-slate-900 border-slate-200 bg-white hover:bg-slate-50'
              }`}
            >
              <Crosshair className="w-2.5 h-2.5" />
              <span>Debug</span>
            </button>
            <button
              type="button"
              onClick={onKickPhysics}
              className="inline-flex items-center gap-0.5 px-2 py-0.5 text-[10px] font-medium text-white bg-emerald-700 hover:bg-emerald-800 rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Zap className="w-2.5 h-2.5" />
              <span>Bounce</span>
            </button>
            <button
              type="button"
              onClick={onResetDefaults}
              className="inline-flex items-center gap-0.5 px-1.5 py-0.5 text-[10px] font-medium text-slate-600 hover:text-slate-900 border border-slate-200 bg-white rounded hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RotateCcw className="w-2.5 h-2.5" />
              <span>Reset</span>
            </button>
          </div>
        </div>

        {/* Ultra-Compact Breasts Toggle + Presets Strip */}
        <div className="px-2 py-1 border-b border-slate-200 flex items-center justify-between gap-1.5 bg-slate-50/50 overflow-x-auto">
          <label className="inline-flex items-center gap-1 text-[10px] font-semibold text-slate-700 cursor-pointer whitespace-nowrap shrink-0">
            <input
              type="checkbox"
              checked={config.showChest}
              onChange={(e) => onUpdate('showChest', e.target.checked)}
              className="h-3 w-3 rounded border-slate-300 text-emerald-700 focus:ring-emerald-700"
            />
            <span>Breasts</span>
          </label>

          <div className="flex items-center gap-1">
            {CHEST_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                disabled={!config.showChest}
                onClick={() => onApplyChestPreset(preset.id)}
                className={`px-1.5 py-0.5 text-[10px] font-medium rounded border transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-40 ${
                  config.chestPreset === preset.id && config.showChest
                    ? 'bg-emerald-700 text-white border-emerald-700'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                }`}
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>

        <div className="p-2">
          {activeTab === 'shirt' && (
            <div className="space-y-1.5">
              {/* 1-Click Outfits matching user's reference images */}
              <div className="flex flex-wrap items-center gap-1.5 p-1 bg-slate-100/90 rounded text-[10px]">
                <span className="font-semibold text-slate-700 shrink-0">1-Click Sets:</span>
                <button
                  type="button"
                  onClick={() => {
                    onBatchUpdate({
                      shirtPreset: 'cutoutHoodie',
                      shirtBgColor: '#18181b',
                      bottomPreset: 'dolphinShorts',
                      bottomBgColor: '#18181b',
                      cropToChest: true,
                    });
                  }}
                  className={`px-2 py-0.5 rounded font-medium transition-colors cursor-pointer ${
                    config.shirtPreset === 'cutoutHoodie' && config.bottomPreset === 'dolphinShorts'
                      ? 'bg-slate-900 text-white shadow-xs'
                      : 'bg-white text-slate-800 hover:bg-slate-200 border border-slate-200'
                  }`}
                  title="Cutout Crop Shrug Hoodie + Dolphin Shorts + Athletic 3-Stripe Thigh-High Socks (Image 1)"
                >
                  🐬 Dolphin Set (Img 1)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onBatchUpdate({
                      shirtPreset: 'stripedCropHoodie',
                      shirtBgColor: '#18181b',
                      bottomPreset: 'pleatedSkirt',
                      bottomBgColor: '#18181b',
                      cropToChest: true,
                    });
                  }}
                  className={`px-2 py-0.5 rounded font-medium transition-colors cursor-pointer ${
                    config.shirtPreset === 'stripedCropHoodie' && config.bottomPreset === 'pleatedSkirt'
                      ? 'bg-slate-900 text-white shadow-xs'
                      : 'bg-white text-slate-800 hover:bg-slate-200 border border-slate-200'
                  }`}
                  title="Striped Sleeve Cropped Hoodie + 3D Pleated Skater Skirt + Striped Thigh-High Stockings (Image 2)"
                >
                  🖤 Skater Set (Img 2)
                </button>

                <div className="ml-auto flex items-center gap-1">
                  <span className="text-[10px] text-slate-500">Chest UV:</span>
                  <div className="flex items-center p-0.5 bg-slate-200/80 rounded">
                    {(
                      [
                        ['shirtSync', 'Clothes'],
                        ['classicMelon', 'Melon'],
                      ] as Array<[PropMode, string]>
                    ).map(([id, label]) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() => onUpdate('propMode', id)}
                        className={`px-1.5 py-0.5 text-[9px] font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
                          config.propMode === id
                            ? 'bg-white text-slate-900 shadow-xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Top, Bottoms, and Detail controls */}
              <div className="flex gap-2 items-center">
                <div className="flex-1 grid grid-cols-1 sm:grid-cols-3 gap-1.5">
                  {/* Top Preset & Color */}
                  <div className="space-y-0.5">
                    <div className="flex items-center justify-between">
                      <label htmlFor="shirt-preset" className="block text-[10px] font-medium text-slate-600">
                        Top / Shirt
                      </label>
                      <input
                        type="color"
                        aria-label="Shirt Color"
                        value={config.shirtBgColor}
                        onChange={(e) => onUpdate('shirtBgColor', e.target.value)}
                        className="h-4 w-5 p-0 bg-white border border-slate-200 rounded cursor-pointer"
                        title="Top Fabric Color"
                      />
                    </div>
                    <div className="flex items-center gap-1">
                      <select
                        id="shirt-preset"
                        value={config.shirtPreset}
                        onChange={(e) => {
                          const val = e.target.value as StudioConfig['shirtPreset'];
                          onUpdate('shirtPreset', val);
                          const match = SHIRT_PRESETS.find((p) => p.id === val);
                          if (match) onUpdate('shirtBgColor', match.defaultBg);
                        }}
                        className="flex-1 min-w-0 px-1.5 py-0.5 text-[10px] bg-white border border-slate-200 rounded text-slate-900 focus:outline-none focus:border-emerald-700"
                      >
                        <optgroup label="Featured (User Outfits)">
                          <option value="cutoutHoodie">Cutout Shrug Hoodie (Img 1)</option>
                          <option value="stripedCropHoodie">Striped Sleeve Crop (Img 2)</option>
                        </optgroup>
                        <optgroup label="Female Tops">
                          <option value="cropTop">Female Crop Top</option>
                          <option value="dress">Female Evening Dress</option>
                          <option value="heart">Female Split Graphic Tee</option>
                        </optgroup>
                        <optgroup label="Male Tops">
                          <option value="tankTop">Male Athletic Tank</option>
                          <option value="hoodie">Male Street Hoodie</option>
                          <option value="jacket">Male Leather Jacket</option>
                        </optgroup>
                        <optgroup label="Unisex">
                          <option value="flannel">Crimson Flannel Plaid</option>
                          <option value="stripes">Varsity Knit Stripes</option>
                        </optgroup>
                        {config.robloxAvatar && (
                          <option value="roblox">
                            Roblox (@{config.robloxAvatar.user.username})
                          </option>
                        )}
                        {config.customShirtUrl && (
                          <option value="custom">
                            {config.customShirtName || 'Custom Uploaded PNG'}
                          </option>
                        )}
                      </select>
                      <button
                        type="button"
                        onClick={onUploadClick}
                        title="Upload Custom Shirt PNG (Roblox UV Template or Graphic)"
                        className="inline-flex items-center gap-0.5 px-1.5 py-0.5 text-[10px] font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <Upload className="w-2.5 h-2.5" />
                      </button>
                    </div>
                  </div>

                  {/* Bottoms Preset & Color */}
                  <div className="space-y-0.5">
                    <div className="flex items-center justify-between">
                      <label htmlFor="bottom-preset" className="block text-[10px] font-medium text-slate-600">
                        Bottoms & Socks
                      </label>
                      <input
                        type="color"
                        aria-label="Bottoms Color"
                        value={config.bottomBgColor}
                        onChange={(e) => onUpdate('bottomBgColor', e.target.value)}
                        className="h-4 w-5 p-0 bg-white border border-slate-200 rounded cursor-pointer"
                        title="Bottoms / Skirt Fabric Color"
                      />
                    </div>
                    <select
                      id="bottom-preset"
                      value={config.bottomPreset}
                      onChange={(e) => {
                        const val = e.target.value as StudioConfig['bottomPreset'];
                        onUpdate('bottomPreset', val);
                        const match = BOTTOM_PRESETS.find((p) => p.id === val);
                        if (match) onUpdate('bottomBgColor', match.defaultBg);
                      }}
                      className="w-full px-1.5 py-0.5 text-[10px] bg-white border border-slate-200 rounded text-slate-900 focus:outline-none focus:border-emerald-700"
                    >
                      <optgroup label="Featured (User Outfits)">
                        <option value="dolphinShorts">Dolphin Shorts & 3-Stripe Socks (Img 1)</option>
                        <option value="pleatedSkirt">Pleated Skirt & Striped Socks (Img 2)</option>
                      </optgroup>
                      <optgroup label="Standard Bottoms">
                        <option value="pants">Classic Denim Jeans</option>
                        <option value="sweats">Jogger Sweatpants</option>
                        <option value="shorts">Athletic Shorts</option>
                      </optgroup>
                      {config.robloxAvatar && (
                        <option value="roblox">
                          Roblox (@{config.robloxAvatar.user.username})
                        </option>
                      )}
                    </select>
                  </div>

                  {/* Custom Graphic or Detail */}
                  <div className="space-y-0.5">
                    <span className="block text-[10px] font-medium text-slate-600">Detail / Graphic</span>
                    <div className="flex items-center gap-1">
                      {config.shirtPreset === 'heart' ? (
                        <input
                          type="text"
                          aria-label="Chest Graphic Text"
                          maxLength={14}
                          value={config.shirtGraphicText}
                          onChange={(e) => onUpdate('shirtGraphicText', e.target.value)}
                          placeholder="I ❤️"
                          className="flex-1 min-w-0 px-1.5 py-0.5 text-[10px] bg-white border border-slate-200 rounded text-slate-900 focus:outline-none focus:border-emerald-700"
                        />
                      ) : config.shirtPreset === 'custom' ? (
                        <select
                          aria-label="Uploaded Texture Format"
                          value={config.shirtUploadMode}
                          onChange={(e) =>
                            onUpdate('shirtUploadMode', e.target.value as ShirtUploadMode)
                          }
                          className="flex-1 min-w-0 px-1.5 py-0.5 text-[10px] bg-white border border-slate-200 rounded text-slate-900 focus:outline-none focus:border-emerald-700"
                        >
                          <option value="auto">Auto Detect</option>
                          <option value="uvTemplate">585×559 UV</option>
                          <option value="chestGraphic">Chest Graphic</option>
                        </select>
                      ) : (
                        <div className="text-[10px] text-slate-500 py-0.5 truncate">
                          {config.shirtPreset === 'cutoutHoodie'
                            ? 'Cutout cleavage + navel'
                            : config.shirtPreset === 'stripedCropHoodie'
                            ? 'Striped sleeves + drawstrings'
                            : 'Matching trim & seams'}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Checkbox toggles */}
                  <div className="col-span-1 sm:col-span-3 flex items-center gap-4 pt-0.5">
                    <label className="inline-flex items-center gap-1 text-[10px] font-medium text-slate-700 cursor-pointer whitespace-nowrap">
                      <input
                        type="checkbox"
                        disabled={config.propMode !== 'shirtSync'}
                        checked={config.cropToChest}
                        onChange={(e) => onUpdate('cropToChest', e.target.checked)}
                        className="h-3 w-3 rounded border-slate-300 text-emerald-700 focus:ring-emerald-700 disabled:opacity-50"
                      />
                      <span>Chest-slice crop</span>
                    </label>

                    <label className="inline-flex items-center gap-1 text-[10px] text-slate-600 cursor-pointer whitespace-nowrap">
                      <input
                        type="checkbox"
                        disabled={config.propMode !== 'shirtSync' || !config.cropToChest}
                        checked={config.wrapSides}
                        onChange={(e) => onUpdate('wrapSides', e.target.checked)}
                        className="h-3 w-3 rounded border-slate-300 text-emerald-700 focus:ring-emerald-700 disabled:opacity-50"
                      />
                      <span>Wrap sides</span>
                    </label>
                  </div>
                </div>

                {config.propMode === 'shirtSync' && (
                  <canvas
                    ref={uvPreviewRef}
                    width={48}
                    height={48}
                    title="Chest UV Slice Map"
                    className="hidden sm:block shrink-0 rounded border border-slate-200 bg-slate-100"
                  />
                )}
              </div>
            </div>
          )}

          {activeTab === 'avatar' && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <div className="space-y-1">
                <div className="grid grid-cols-3 gap-0.5 p-0.5 bg-slate-100 rounded">
                  {(
                    [
                      ['blocky', 'Blocky'],
                      ['man', 'Man'],
                      ['woman', 'Woman'],
                    ] as Array<[BodyType, string]>
                  ).map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => onUpdate('bodyType', id)}
                      className={`px-1 py-0.5 text-[10px] font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
                        config.bodyType === id
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                <div className="flex items-center justify-between gap-1">
                  <div className="flex items-center gap-0.5 p-0.5 bg-slate-100 rounded">
                    {(['r15', 'r6'] as RigType[]).map((rig) => (
                      <button
                        key={rig}
                        type="button"
                        onClick={() => onUpdate('rigType', rig)}
                        className={`px-1 py-0.5 text-[9px] font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
                          config.rigType === rig
                            ? 'bg-white text-slate-900 shadow-xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {rig.toUpperCase()}
                      </button>
                    ))}
                  </div>
                  <label className="inline-flex items-center gap-0.5 text-[10px] text-slate-700 cursor-pointer whitespace-nowrap">
                    <input
                      type="checkbox"
                      checked={config.showOutline}
                      onChange={(e) => onUpdate('showOutline', e.target.checked)}
                      className="h-3 w-3 rounded border-slate-300 text-emerald-700"
                    />
                    <span>Line</span>
                  </label>
                  <label className="inline-flex items-center gap-0.5 text-[10px] text-slate-700 cursor-pointer whitespace-nowrap">
                    <input
                      type="checkbox"
                      checked={config.showCucumber}
                      onChange={(e) => onUpdate('showCucumber', e.target.checked)}
                      className="h-3 w-3 rounded border-slate-300 text-emerald-700"
                    />
                    <span>Cuke</span>
                  </label>
                </div>
              </div>

              <div className="space-y-1">
                <div className="grid grid-cols-5 gap-0.5 p-0.5 bg-slate-100 rounded">
                  {(
                    [
                      ['idle', 'Idle'],
                      ['walk', 'Walk'],
                      ['sprint', 'Run'],
                      ['bounce', 'Jump'],
                      ['pose', 'Pose'],
                    ] as Array<[MotionMode, string]>
                  ).map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => onUpdate('motionMode', id)}
                      className={`px-1 py-0.5 text-[10px] font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
                        config.motionMode === id
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                {config.motionMode === 'pose' ? (
                  <button
                    type="button"
                    onClick={onRandomizePose}
                    className="w-full inline-flex items-center justify-center gap-1 px-2 py-0.5 text-[10px] font-medium text-white bg-emerald-700 hover:bg-emerald-800 rounded transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <Dices className="w-3 h-3" />
                    <span>Randomize Pose</span>
                  </button>
                ) : (
                  <div className="flex items-center gap-1">
                    <select
                      aria-label="Idle Animation"
                      disabled={config.motionMode !== 'idle'}
                      value={config.idleBehavior}
                      onChange={(e) => onUpdate('idleBehavior', e.target.value as IdleBehavior)}
                      className="flex-1 min-w-0 px-1.5 py-0.5 text-[10px] bg-white border border-slate-200 rounded text-slate-900 focus:outline-none focus:border-emerald-700 disabled:opacity-50"
                    >
                      {IDLE_BEHAVIORS.map((item) => (
                        <option key={item.id} value={item.id}>
                          Idle: {item.label}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={onRandomizePose}
                      title="Randomize Avatar Pose"
                      className="inline-flex items-center justify-center px-1.5 py-0.5 text-[10px] font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded transition-colors shrink-0 cursor-pointer"
                    >
                      <Dices className="w-3 h-3" />
                    </button>
                  </div>
                )}
              </div>

              <div className="space-y-1">
                <select
                  aria-label="Hair Style"
                  value={config.hairStyle}
                  onChange={(e) => onUpdate('hairStyle', e.target.value as HairStyle)}
                  className="w-full px-1.5 py-0.5 text-[10px] bg-white border border-slate-200 rounded text-slate-900 focus:outline-none focus:border-emerald-700"
                >
                  <option value="bacon">Spiky Locks</option>
                  <option value="bob">Sleek Bob</option>
                  <option value="none">Clean Classic</option>
                </select>
                <div className="flex items-center justify-between px-0.5">
                  {SKIN_TONES.map((tone) => (
                    <button
                      key={tone.id}
                      type="button"
                      title={tone.label}
                      onClick={() => onUpdate('skinTone', tone.hex)}
                      style={{ backgroundColor: tone.hex }}
                      className={`w-3.5 h-3.5 rounded-full border cursor-pointer transition-transform ${
                        config.skinTone === tone.hex
                          ? 'border-emerald-700 ring-1 ring-emerald-700 scale-110'
                          : 'border-slate-300'
                      }`}
                    />
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-1">
                {CAMERA_PRESETS.map((cam) => (
                  <button
                    key={cam.id}
                    type="button"
                    onClick={() => onUpdate('cameraPreset', cam.id)}
                    className={`px-1 py-0.5 text-[10px] font-medium rounded border transition-colors whitespace-nowrap cursor-pointer ${
                      config.cameraPreset === cam.id
                        ? 'bg-emerald-700 text-white border-emerald-700'
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    {cam.label === '3/4 Studio'
                      ? '3/4'
                      : cam.label === 'Side Profile'
                        ? 'Side'
                        : cam.label === 'Chest Close-Up'
                          ? 'Close'
                          : cam.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {activeTab === 'geometry' && (
            <div className="space-y-1.5">
              <div className="grid grid-cols-4 sm:grid-cols-7 gap-1.5 items-center">
                <select
                  aria-label="Chest Shape"
                  value={config.shape}
                  onChange={(e) => onUpdate('shape', e.target.value as PropShape)}
                  className="px-1.5 py-0.5 text-[10px] bg-white border border-slate-200 rounded text-slate-900 focus:outline-none focus:border-emerald-700"
                >
                  {SHAPE_OPTIONS.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {opt.label}
                    </option>
                  ))}
                </select>

                <select
                  aria-label="Finish"
                  value={config.finish}
                  onChange={(e) => onUpdate('finish', e.target.value as FinishType)}
                  className="px-1.5 py-0.5 text-[10px] bg-white border border-slate-200 rounded text-slate-900 focus:outline-none focus:border-emerald-700"
                >
                  <option value="fabric">Fabric</option>
                  <option value="smooth">Smooth</option>
                  <option value="glossy">Glossy</option>
                  <option value="chrome">Metal</option>
                </select>

                <div className="space-y-0">
                  <div className="flex justify-between text-[9px] text-slate-600">
                    <span>Scale</span>
                    <span className="font-mono">{config.scale.toFixed(1)}</span>
                  </div>
                  <input
                    aria-label="Scale"
                    type="range"
                    min={0.65}
                    max={1.75}
                    step={0.05}
                    value={config.scale}
                    onChange={(e) => onUpdate('scale', parseFloat(e.target.value))}
                    className="w-full h-1 accent-emerald-700 cursor-pointer"
                  />
                </div>

                <div className="space-y-0">
                  <div className="flex justify-between text-[9px] text-slate-600">
                    <span>Sag</span>
                    <span className="font-mono">{Math.round(config.sag * 100)}%</span>
                  </div>
                  <input
                    aria-label="Sag"
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={config.sag}
                    onChange={(e) => onUpdate('sag', parseFloat(e.target.value))}
                    className="w-full h-1 accent-emerald-700 cursor-pointer"
                  />
                </div>

                <div className="space-y-0">
                  <div className="flex justify-between text-[9px] text-slate-600">
                    <span>X</span>
                    <span className="font-mono">{config.offsetX.toFixed(2)}</span>
                  </div>
                  <input
                    aria-label="Spacing X"
                    type="range"
                    min={0.3}
                    max={0.95}
                    step={0.02}
                    value={config.offsetX}
                    onChange={(e) => onUpdate('offsetX', parseFloat(e.target.value))}
                    className="w-full h-1 accent-emerald-700 cursor-pointer"
                  />
                </div>

                <div className="space-y-0">
                  <div className="flex justify-between text-[9px] text-slate-600">
                    <span>Y</span>
                    <span className="font-mono">{config.offsetY.toFixed(2)}</span>
                  </div>
                  <input
                    aria-label="Height Y"
                    type="range"
                    min={-0.25}
                    max={0.75}
                    step={0.02}
                    value={config.offsetY}
                    onChange={(e) => onUpdate('offsetY', parseFloat(e.target.value))}
                    className="w-full h-1 accent-emerald-700 cursor-pointer"
                  />
                </div>

                <div className="space-y-0">
                  <div className="flex justify-between text-[9px] text-slate-600">
                    <span>Z</span>
                    <span className="font-mono">{Math.abs(config.offsetZ).toFixed(2)}</span>
                  </div>
                  <input
                    aria-label="Forward Z"
                    type="range"
                    min={-1.05}
                    max={-0.42}
                    step={0.02}
                    value={config.offsetZ}
                    onChange={(e) => onUpdate('offsetZ', parseFloat(e.target.value))}
                    className="w-full h-1 accent-emerald-700 cursor-pointer"
                  />
                </div>
              </div>

              {config.propMode === 'classicMelon' && (
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-1 border-t border-slate-100">
                  <select
                    aria-label="Melon Rind"
                    value={config.melonTint}
                    onChange={(e) => onUpdate('melonTint', e.target.value as MelonTint)}
                    className="px-1.5 py-0.5 text-[10px] bg-white border border-slate-200 rounded text-slate-900"
                  >
                    <option value="classic">Green</option>
                    <option value="crimson">Forest</option>
                    <option value="golden">Gold</option>
                  </select>
                  <label className="inline-flex items-center gap-0.5 text-[10px] text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={config.addStripes}
                      onChange={(e) => onUpdate('addStripes', e.target.checked)}
                      className="h-3 w-3 rounded border-slate-300 text-emerald-700"
                    />
                    <span>Stripes</span>
                  </label>
                  <label className="inline-flex items-center gap-0.5 text-[10px] text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={config.addStem}
                      onChange={(e) => onUpdate('addStem', e.target.checked)}
                      className="h-3 w-3 rounded border-slate-300 text-emerald-700"
                    />
                    <span>Stem</span>
                  </label>
                </div>
              )}
            </div>
          )}

          {activeTab === 'cucumber' && (
            <div className="space-y-1.5">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 items-center">
                <div className="flex items-center justify-between gap-1.5">
                  <label className="inline-flex items-center gap-1 text-[10px] font-semibold text-slate-800 cursor-pointer whitespace-nowrap">
                    <input
                      type="checkbox"
                      checked={config.showCucumber}
                      onChange={(e) => onUpdate('showCucumber', e.target.checked)}
                      className="h-3 w-3 rounded border-slate-300 text-emerald-700"
                    />
                    <span>Visible</span>
                  </label>

                  <div className="flex items-center gap-0.5 p-0.5 bg-slate-100 rounded">
                    {(
                      [
                        ['skin', 'Skin'],
                        ['green', 'Green'],
                      ] as Array<[CucumberColorMode, string]>
                    ).map(([id, label]) => (
                      <button
                        key={id}
                        type="button"
                        disabled={!config.showCucumber}
                        onClick={() => onUpdate('cucumberColorMode', id)}
                        className={`px-1.5 py-0.5 text-[9px] font-medium rounded transition-colors whitespace-nowrap cursor-pointer disabled:opacity-40 ${
                          config.cucumberColorMode === id
                            ? 'bg-white text-slate-900 shadow-xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                <select
                  aria-label="Cucumber Shape"
                  disabled={!config.showCucumber}
                  value={config.cucumberShape}
                  onChange={(e) => onUpdate('cucumberShape', e.target.value as CucumberShape)}
                  className="px-1.5 py-0.5 text-[10px] bg-white border border-slate-200 rounded text-slate-900 focus:outline-none focus:border-emerald-700 disabled:opacity-40"
                >
                  {CUCUMBER_SHAPES.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      Shape: {opt.label}
                    </option>
                  ))}
                </select>

                <select
                  aria-label="Cucumber Idle Animation"
                  disabled={!config.showCucumber}
                  value={config.cucumberIdleMode}
                  onChange={(e) =>
                    onUpdate('cucumberIdleMode', e.target.value as CucumberIdleMode)
                  }
                  className="px-1.5 py-0.5 text-[10px] bg-white border border-slate-200 rounded text-slate-900 focus:outline-none focus:border-emerald-700 disabled:opacity-40"
                >
                  {CUCUMBER_IDLE_MODES.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      Idle: {opt.label}
                    </option>
                  ))}
                </select>

                <div className="space-y-0">
                  <div className="flex justify-between text-[9px] text-slate-600">
                    <span>Idle Rate</span>
                    <span className="font-mono">{config.cucumberIdleSpeed.toFixed(1)}×</span>
                  </div>
                  <input
                    aria-label="Cucumber Idle Speed"
                    type="range"
                    disabled={!config.showCucumber || config.cucumberIdleMode === 'still'}
                    min={0.4}
                    max={2.2}
                    step={0.1}
                    value={config.cucumberIdleSpeed}
                    onChange={(e) => onUpdate('cucumberIdleSpeed', parseFloat(e.target.value))}
                    className="w-full h-1 accent-emerald-700 cursor-pointer disabled:opacity-40"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1 border-t border-slate-100">
                <div>
                  <div className="flex justify-between text-[9px] text-slate-600">
                    <span>Size</span>
                    <span className="font-mono">{config.cucumberScale.toFixed(1)}×</span>
                  </div>
                  <input
                    aria-label="Cucumber Size"
                    type="range"
                    disabled={!config.showCucumber}
                    min={0.5}
                    max={1.8}
                    step={0.05}
                    value={config.cucumberScale}
                    onChange={(e) => onUpdate('cucumberScale', parseFloat(e.target.value))}
                    className="w-full h-1 accent-emerald-700 cursor-pointer disabled:opacity-40"
                  />
                </div>

                <div>
                  <div className="flex justify-between text-[9px] text-slate-600">
                    <span>Length</span>
                    <span className="font-mono">{config.cucumberLength.toFixed(1)}×</span>
                  </div>
                  <input
                    aria-label="Cucumber Length"
                    type="range"
                    disabled={!config.showCucumber}
                    min={0.6}
                    max={1.6}
                    step={0.05}
                    value={config.cucumberLength}
                    onChange={(e) => onUpdate('cucumberLength', parseFloat(e.target.value))}
                    className="w-full h-1 accent-emerald-700 cursor-pointer disabled:opacity-40"
                  />
                </div>

                <div>
                  <div className="flex justify-between text-[9px] text-slate-600">
                    <span>Width</span>
                    <span className="font-mono">{config.cucumberThickness.toFixed(1)}×</span>
                  </div>
                  <input
                    aria-label="Cucumber Width"
                    type="range"
                    disabled={!config.showCucumber}
                    min={0.6}
                    max={1.6}
                    step={0.05}
                    value={config.cucumberThickness}
                    onChange={(e) => onUpdate('cucumberThickness', parseFloat(e.target.value))}
                    className="w-full h-1 accent-emerald-700 cursor-pointer disabled:opacity-40"
                  />
                </div>

                <div>
                  <div className="flex justify-between text-[9px] text-slate-600">
                    <span>Tilt</span>
                    <span className="font-mono">{config.cucumberPitch}°</span>
                  </div>
                  <input
                    aria-label="Cucumber Tilt"
                    type="range"
                    disabled={!config.showCucumber}
                    min={-20}
                    max={75}
                    step={1}
                    value={config.cucumberPitch}
                    onChange={(e) => onUpdate('cucumberPitch', parseInt(e.target.value, 10))}
                    className="w-full h-1 accent-emerald-700 cursor-pointer disabled:opacity-40"
                  />
                </div>
              </div>
            </div>
          )}

          {activeTab === 'physics' && (
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 items-center">
              <div>
                <div className="flex justify-between text-[9px] text-slate-600">
                  <span>Jiggle</span>
                  <span className="font-mono">{config.jiggle.toFixed(1)}×</span>
                </div>
                <input
                  aria-label="Jiggle"
                  type="range"
                  min={0.3}
                  max={3.0}
                  step={0.1}
                  value={config.jiggle}
                  onChange={(e) => onUpdate('jiggle', parseFloat(e.target.value))}
                  className="w-full h-1 accent-emerald-700 cursor-pointer"
                />
              </div>

              <div>
                <div className="flex justify-between text-[9px] text-slate-600">
                  <span>Cone</span>
                  <span className="font-mono">{config.upperAngle}°</span>
                </div>
                <input
                  aria-label="Swing Cone"
                  type="range"
                  min={10}
                  max={75}
                  step={1}
                  value={config.upperAngle}
                  onChange={(e) => onUpdate('upperAngle', parseInt(e.target.value, 10))}
                  className="w-full h-1 accent-emerald-700 cursor-pointer"
                />
              </div>

              <div>
                <div className="flex justify-between text-[9px] text-slate-600">
                  <span>Twist</span>
                  <span className="font-mono">±{config.twistLimit}°</span>
                </div>
                <input
                  aria-label="Twist Limit"
                  type="range"
                  min={0}
                  max={60}
                  step={1}
                  value={config.twistLimit}
                  onChange={(e) => onUpdate('twistLimit', parseInt(e.target.value, 10))}
                  className="w-full h-1 accent-emerald-700 cursor-pointer"
                />
              </div>

              <div>
                <div className="flex justify-between text-[9px] text-slate-600">
                  <span>Damp</span>
                  <span className="font-mono">{config.damping.toFixed(1)}</span>
                </div>
                <input
                  aria-label="Damping"
                  type="range"
                  min={0.1}
                  max={4.5}
                  step={0.1}
                  value={config.damping}
                  onChange={(e) => onUpdate('damping', parseFloat(e.target.value))}
                  className="w-full h-1 accent-emerald-700 cursor-pointer"
                />
              </div>

              <div>
                <div className="flex justify-between text-[9px] text-slate-600">
                  <span>Gravity</span>
                  <span className="font-mono">{config.gravity.toFixed(1)}×</span>
                </div>
                <input
                  aria-label="Gravity"
                  type="range"
                  min={0.4}
                  max={2.2}
                  step={0.1}
                  value={config.gravity}
                  onChange={(e) => onUpdate('gravity', parseFloat(e.target.value))}
                  className="w-full h-1 accent-emerald-700 cursor-pointer"
                />
              </div>

              <label className="inline-flex items-center gap-1 text-[10px] text-slate-700 cursor-pointer whitespace-nowrap">
                <input
                  type="checkbox"
                  checked={config.showGizmos}
                  onChange={(e) => onUpdate('showGizmos', e.target.checked)}
                  className="h-3 w-3 rounded border-slate-300 text-emerald-700"
                />
                <span>Constraints</span>
              </label>
            </div>
          )}

          {activeTab === 'presets' && (
            <div className="space-y-1.5">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  onSavePreset(presetNameInput);
                  setPresetNameInput('');
                }}
                className="flex items-center gap-1.5"
              >
                <input
                  type="text"
                  maxLength={32}
                  aria-label="Preset name"
                  value={presetNameInput}
                  onChange={(e) => setPresetNameInput(e.target.value)}
                  placeholder="Preset name (e.g. Studio Bounce)"
                  className="flex-1 min-w-0 px-2 py-0.5 text-[10px] bg-white border border-slate-200 rounded text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-emerald-700"
                />
                <button
                  type="submit"
                  className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-medium text-white bg-emerald-700 hover:bg-emerald-800 rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <BookmarkPlus className="w-2.5 h-2.5" />
                  <span>Save State</span>
                </button>
              </form>

              {savedPresets.length === 0 ? (
                <p className="py-2 text-center text-[10px] text-slate-500">
                  No saved presets yet. Save your current body, chest, and physics setup above.
                </p>
              ) : (
                <div className="max-h-[94px] overflow-y-auto divide-y divide-slate-100 border border-slate-200 rounded bg-slate-50/40">
                  {savedPresets.map((preset) => {
                    const isActive = activePresetId === preset.id;
                    const bodyLabel =
                      preset.config.bodyType === 'woman'
                        ? 'Woman'
                        : preset.config.bodyType === 'man'
                          ? 'Man'
                          : 'Blocky';
                    const chestLabel = preset.config.showChest
                      ? `${preset.config.shape} ${preset.config.scale.toFixed(1)}×`
                      : 'Chest Off';

                    return (
                      <div
                        key={preset.id}
                        className={`flex items-center justify-between gap-2 px-2 py-1 ${
                          isActive ? 'bg-emerald-50/70' : 'hover:bg-white'
                        }`}
                      >
                        <div className="min-w-0 flex items-center gap-2">
                          {preset.thumbnail ? (
                            <img
                              src={preset.thumbnail}
                              alt={`${preset.name} preview`}
                              className="w-8 h-8 rounded border border-slate-200 object-cover bg-slate-100 shrink-0"
                            />
                          ) : (
                            <div
                              title={`${bodyLabel} avatar preview`}
                              className="w-8 h-8 rounded border border-slate-200 bg-slate-100 flex flex-col items-center justify-center gap-0.5 shrink-0"
                            >
                              <span
                                className="w-2.5 h-2.5 rounded-xs border border-slate-300"
                                style={{ backgroundColor: preset.config.skinTone }}
                              />
                              <span
                                className="w-3.5 h-2.5 rounded-xs border border-slate-300"
                                style={{ backgroundColor: preset.config.shirtBgColor }}
                              />
                            </div>
                          )}

                          <div className="min-w-0 flex flex-col">
                            <span className="text-[10px] font-semibold text-slate-800 truncate">
                              {preset.name}
                            </span>
                            <span className="text-[9px] text-slate-500 tabular-nums truncate">
                              {bodyLabel} · {preset.config.rigType.toUpperCase()} · {chestLabel} ·
                              Jiggle {preset.config.jiggle.toFixed(1)}×
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => onLoadPreset(preset.id)}
                            title="Load preset"
                            className="inline-flex items-center gap-0.5 px-1.5 py-0.5 text-[10px] font-medium text-emerald-800 bg-white border border-emerald-200 hover:bg-emerald-50 rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            <FolderOpen className="w-2.5 h-2.5" />
                            <span>Load</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => onOverwritePreset(preset.id)}
                            title="Update preset with current settings"
                            className="inline-flex items-center gap-0.5 px-1.5 py-0.5 text-[10px] font-medium text-slate-600 bg-white border border-slate-200 hover:bg-slate-100 rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            <RefreshCw className="w-2.5 h-2.5" />
                            <span>Update</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeletePreset(preset.id)}
                            title="Delete preset"
                            aria-label={`Delete ${preset.name}`}
                            className="inline-flex items-center justify-center p-0.5 text-slate-400 hover:text-rose-600 rounded transition-colors shrink-0 cursor-pointer"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
