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
  AESTHETIC_OUTFITS,
  ASS_SHAPE_OPTIONS,
  AssClothMode,
  AssShape,
  BodyType,
  BOTTOM_PRESETS,
  CAMERA_PRESETS,
  CHEST_PRESETS,
  ChestPresetId,
  ChokerStyle,
  CucumberBulgeMode,
  CucumberColorMode,
  CucumberIdleMode,
  CucumberShape,
  doesBottomCoverThighs,
  FEMALE_FACE_OPTIONS,
  FemaleFaceStyle,
  FinishType,
  FOOTWEAR_OPTIONS,
  FootwearId,
  HAIR_COLOR_SWATCHES,
  HAIR_STYLE_OPTIONS,
  HairStyle,
  HeadAccessoryStyle,
  IdleBehavior,
  isCucumberBulgeActive,
  LEGWEAR_OPTIONS,
  LegwearId,
  MelonTint,
  MotionMode,
  OUTERWEAR_PRESETS,
  OuterwearPresetId,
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

type DockTab = 'outfits' | 'body' | 'breasts' | 'ass' | 'cucumber' | 'saved';
type OutfitSubTab = 'sets' | 'topBottom' | 'extras';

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
  { id: 'plump', label: 'Plump Natural' },
  { id: 'teardrop', label: 'Teardrop' },
  { id: 'sphere', label: 'Round' },
  { id: 'oval', label: 'Oval' },
  { id: 'wide', label: 'Wide' },
  { id: 'pointed', label: 'Perky' },
];

const IDLE_BEHAVIORS: Array<{ id: IdleBehavior; label: string }> = [
  { id: 'auto', label: 'Auto Cycle (All)' },
  { id: 'clothAuto', label: 'Clothes Fiddle Cycle' },
  { id: 'adjustHem', label: 'Tug Skirt / Hem' },
  { id: 'pullSleeves', label: 'Fiddle Sleeves' },
  { id: 'adjustStrap', label: 'Fix Strap / Collar' },
  { id: 'tuckHair', label: 'Adjust Hair / Clips' },
  { id: 'checkSocks', label: 'Fix Thigh-Highs' },
  { id: 'breathing', label: 'Calm Breathing' },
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
  const [activeTab, setActiveTab] = useState<DockTab>('outfits');
  const [outfitSubTab, setOutfitSubTab] = useState<OutfitSubTab>('sets');
  const [presetNameInput, setPresetNameInput] = useState('');
  const uvPreviewRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = uvPreviewRef.current;
    if (
      !canvas ||
      activeTab !== 'outfits' ||
      outfitSubTab !== 'topBottom' ||
      config.propMode !== 'shirtSync'
    ) {
      return;
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const atlas = buildShirtAtlasCanvas(config, loadedShirtImage, robloxImages, {
      transparentSkin: true,
    });
    const scale = atlas.width / ROBLOX_SHIRT_UV.width;
    const box = ROBLOX_SHIRT_UV.torsoFront;
    const W = canvas.width;
    const H = canvas.height;

    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = config.robloxAvatar?.bodyColors.torsoColor ?? config.skinTone;
    ctx.fillRect(0, 0, W, H);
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

    if (config.outerwearPreset !== 'none') {
      const outerAtlas = buildShirtAtlasCanvas(config, loadedShirtImage, robloxImages, {
        transparentSkin: true,
        overridePreset: config.outerwearPreset,
        overrideBgColor: config.outerwearBgColor,
        openFrontCutout: true,
      });
      ctx.drawImage(
        outerAtlas,
        box.x * scale,
        box.y * scale,
        box.w * scale,
        box.h * scale,
        0,
        0,
        W,
        H
      );
    }

    if (config.cropToChest && config.showChest) {
      const torsoW =
        config.bodyType === 'blocky' ? 2.0 : config.bodyType === 'man' ? 2.04 : 1.92;
      const torsoH = 2.0;
      const centerY = config.offsetY - config.sag * 0.1;
      const shapeX = config.shape === 'oval' ? 0.9 : 1.0;
      const shapeY = config.shape === 'oval' ? 1.16 : 1.0;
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
  }, [activeTab, outfitSubTab, config, loadedShirtImage, robloxImages]);

  const activeOutfit = AESTHETIC_OUTFITS.find(
    (outfit) =>
      config.shirtPreset === outfit.patch.shirtPreset &&
      config.bottomPreset === outfit.patch.bottomPreset &&
      (outfit.patch.outerwearPreset === undefined ||
        config.outerwearPreset === outfit.patch.outerwearPreset) &&
      (outfit.patch.legwear === undefined || config.legwear === outfit.patch.legwear)
  );

  return (
    <div
      className={`fixed bottom-2.5 left-1/2 -translate-x-1/2 z-20 w-[min(640px,95vw)] transition-transform duration-200 ease-out pointer-events-none ${
        collapsed ? 'translate-y-[calc(100%-26px)]' : 'translate-y-0'
      }`}
    >
      <div className="flex justify-center">
        <button
          type="button"
          onClick={onToggleCollapse}
          className="pointer-events-auto inline-flex items-center gap-1 px-3 py-1 text-[11px] font-medium text-slate-700 bg-white border border-b-0 border-slate-200 rounded-t-md hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer shadow-xs"
        >
          {collapsed ? (
            <>
              <ChevronUp className="w-3 h-3" />
              <span>Controls (H)</span>
            </>
          ) : (
            <>
              <ChevronDown className="w-3 h-3" />
              <span>Hide (H)</span>
            </>
          )}
        </button>
      </div>

      <section className="pointer-events-auto bg-white border border-slate-200 rounded-lg shadow-lg overflow-hidden">
        {/* Main Navigation Tabs + Quick Actions */}
        <div className="px-2.5 py-1.5 border-b border-slate-200 flex items-center justify-between gap-2 bg-slate-50">
          <div className="flex items-center gap-0.5 p-0.5 bg-slate-200/75 rounded-md overflow-x-auto">
            {(
              [
                ['outfits', 'Outfits'],
                ['body', 'Body & Pose'],
                ['breasts', 'Breasts'],
                ['ass', 'Ass'],
                ['cucumber', 'Cucumber'],
                ['saved', `Saved${savedPresets.length ? ` (${savedPresets.length})` : ''}`],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setActiveTab(id)}
                className={`px-2.5 py-1 text-[11px] font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activeTab === id
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={onKickPhysics}
              title="Trigger bounce impulse (Space)"
              className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium text-white bg-emerald-700 hover:bg-emerald-800 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Zap className="w-3 h-3" />
              <span>Bounce</span>
            </button>
            <button
              type="button"
              onClick={onResetDefaults}
              title="Reset all settings to defaults"
              className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-slate-600 hover:text-slate-900 border border-slate-200 bg-white rounded-md hover:bg-slate-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              <span className="hidden sm:inline">Reset</span>
            </button>
          </div>
        </div>

        <div className="p-3">
          {/* OUTFITS TAB */}
          {activeTab === 'outfits' && (
            <div className="space-y-2.5">
              {/* Sub-navigation inside Outfits */}
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-0.5 p-0.5 bg-slate-100 rounded-md border border-slate-200/70">
                  {(
                    [
                      ['sets', 'Quick Sets'],
                      ['topBottom', 'Top & Bottom'],
                      ['extras', 'Socks, Shoes & Accs'],
                    ] as Array<[OutfitSubTab, string]>
                  ).map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setOutfitSubTab(id)}
                      className={`px-2.5 py-1 text-[11px] font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        outfitSubTab === id
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={onUploadClick}
                  title="Upload a custom shirt PNG or Roblox 585×559 UV template"
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Upload className="w-3 h-3" />
                  <span>Upload PNG</span>
                </button>
              </div>

              {outfitSubTab === 'sets' && (
                <div className="space-y-2.5">
                  <div className="flex flex-wrap gap-1.5">
                    {AESTHETIC_OUTFITS.map((outfit) => {
                      const isActive = activeOutfit?.id === outfit.id;
                      return (
                        <button
                          key={outfit.id}
                          type="button"
                          onClick={() => onBatchUpdate(outfit.patch)}
                          title={outfit.summary}
                          className={`px-2.5 py-1 text-[11px] font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                            isActive
                              ? 'bg-slate-900 text-white border-slate-900 shadow-xs'
                              : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50 hover:text-slate-900'
                          }`}
                        >
                          {outfit.label}
                        </button>
                      );
                    })}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
                    <span className="text-[11px] text-slate-500 truncate">
                      {activeOutfit
                        ? activeOutfit.summary
                        : 'Custom mix — edit pieces in Top & Bottom or Socks, Shoes & Accs.'}
                    </span>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <span className="text-[11px] text-slate-600 font-medium">Chest Surface:</span>
                      <div className="flex items-center p-0.5 bg-slate-100 rounded-md border border-slate-200/70">
                        {(
                          [
                            ['shirtSync', 'Match Clothes'],
                            ['classicMelon', 'Melon'],
                          ] as Array<[PropMode, string]>
                        ).map(([id, label]) => (
                          <button
                            key={id}
                            type="button"
                            onClick={() => onUpdate('propMode', id)}
                            className={`px-2 py-0.5 text-[10px] font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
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
                </div>
              )}

              {outfitSubTab === 'topBottom' && (
                <div className="flex gap-3 items-start">
                  <div className="flex-1 min-w-0 space-y-2.5">
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      <div className="space-y-1">
                        <div className="flex items-center justify-between">
                          <label
                            htmlFor="shirt-preset"
                            className="text-[11px] font-medium text-slate-700"
                          >
                            Base Top / Lingerie
                          </label>
                          <input
                            type="color"
                            aria-label="Top Color"
                            value={config.shirtBgColor}
                            onChange={(e) => onUpdate('shirtBgColor', e.target.value)}
                            className="h-4 w-6 p-0 bg-white border border-slate-200 rounded cursor-pointer"
                            title="Base Top Fabric Color"
                          />
                        </div>
                        <select
                          id="shirt-preset"
                          value={config.shirtPreset}
                          onChange={(e) => {
                            const val = e.target.value as StudioConfig['shirtPreset'];
                            const match = SHIRT_PRESETS.find((p) => p.id === val);
                            if (match) {
                              onBatchUpdate({
                                shirtPreset: val,
                                shirtBgColor: match.defaultBg,
                              });
                            } else {
                              onUpdate('shirtPreset', val);
                            }
                          }}
                          className="w-full px-2 py-1 text-[11px] bg-white border border-slate-200 rounded-md text-slate-900 focus:outline-none focus:border-emerald-700"
                        >
                          <optgroup label="Wardrobe Staples">
                            {SHIRT_PRESETS.filter((p) => p.category === 'staples').map((p) => (
                              <option key={p.id} value={p.id}>
                                {p.label}
                              </option>
                            ))}
                          </optgroup>
                          <optgroup label="Lingerie">
                            {SHIRT_PRESETS.filter((p) => p.category === 'lingerie').map((p) => (
                              <option key={p.id} value={p.id}>
                                {p.label}
                              </option>
                            ))}
                          </optgroup>
                          <optgroup label="Featured & Fitted">
                            {SHIRT_PRESETS.filter((p) => p.category === 'female').map((p) => (
                              <option key={p.id} value={p.id}>
                                {p.label}
                              </option>
                            ))}
                          </optgroup>
                          <optgroup label="Classic & Unisex">
                            {SHIRT_PRESETS.filter(
                              (p) => p.category === 'male' || p.category === 'unisex'
                            ).map((p) => (
                              <option key={p.id} value={p.id}>
                                {p.label}
                              </option>
                            ))}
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
                      </div>

                      <div className="space-y-1">
                        <div className="flex items-center justify-between">
                          <label
                            htmlFor="outerwear-preset"
                            className="text-[11px] font-medium text-slate-700"
                          >
                            Outerwear Layer
                          </label>
                          <input
                            type="color"
                            aria-label="Outerwear Color"
                            disabled={config.outerwearPreset === 'none'}
                            value={config.outerwearBgColor}
                            onChange={(e) => onUpdate('outerwearBgColor', e.target.value)}
                            className="h-4 w-6 p-0 bg-white border border-slate-200 rounded cursor-pointer disabled:opacity-40"
                            title="Outerwear Fabric Color"
                          />
                        </div>
                        <select
                          id="outerwear-preset"
                          value={config.outerwearPreset}
                          onChange={(e) => {
                            const val = e.target.value as OuterwearPresetId;
                            const match = OUTERWEAR_PRESETS.find((p) => p.id === val);
                            if (match && val !== 'none') {
                              onBatchUpdate({
                                outerwearPreset: val,
                                outerwearBgColor: match.defaultBg,
                              });
                            } else {
                              onUpdate('outerwearPreset', val);
                            }
                          }}
                          className="w-full px-2 py-1 text-[11px] bg-white border border-slate-200 rounded-md text-slate-900 focus:outline-none focus:border-emerald-700"
                        >
                          {OUTERWEAR_PRESETS.map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.label}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="space-y-1">
                        <div className="flex items-center justify-between">
                          <label
                            htmlFor="bottom-preset"
                            className="text-[11px] font-medium text-slate-700"
                          >
                            Bottoms
                          </label>
                          <input
                            type="color"
                            aria-label="Bottoms Color"
                            value={config.bottomBgColor}
                            onChange={(e) => onUpdate('bottomBgColor', e.target.value)}
                            className="h-4 w-6 p-0 bg-white border border-slate-200 rounded cursor-pointer"
                            title="Bottoms Fabric Color"
                          />
                        </div>
                        <select
                          id="bottom-preset"
                          value={config.bottomPreset}
                          onChange={(e) => {
                            const val = e.target.value as StudioConfig['bottomPreset'];
                            const match = BOTTOM_PRESETS.find((p) => p.id === val);
                            if (match) {
                              onBatchUpdate({
                                bottomPreset: val,
                                bottomBgColor: match.defaultBg,
                              });
                            } else {
                              onUpdate('bottomPreset', val);
                            }
                          }}
                          className="w-full px-2 py-1 text-[11px] bg-white border border-slate-200 rounded-md text-slate-900 focus:outline-none focus:border-emerald-700"
                        >
                          <optgroup label="3D Skirts">
                            {BOTTOM_PRESETS.filter((p) => p.category === 'skirts').map((p) => (
                              <option key={p.id} value={p.id}>
                                {p.label}
                              </option>
                            ))}
                          </optgroup>
                          <optgroup label="Shorts, Jeans & Pants">
                            {BOTTOM_PRESETS.filter((p) => p.category === 'pants').map((p) => (
                              <option key={p.id} value={p.id}>
                                {p.label}
                              </option>
                            ))}
                          </optgroup>
                          <optgroup label="Lingerie Bottoms">
                            {BOTTOM_PRESETS.filter((p) => p.category === 'lingerie').map((p) => (
                              <option key={p.id} value={p.id}>
                                {p.label}
                              </option>
                            ))}
                          </optgroup>
                          {config.robloxAvatar && (
                            <option value="roblox">
                              Roblox (@{config.robloxAvatar.user.username})
                            </option>
                          )}
                        </select>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-slate-100">
                      <div className="flex items-center gap-3">
                        <label className="inline-flex items-center gap-1.5 text-[11px] text-slate-700 cursor-pointer whitespace-nowrap">
                          <input
                            type="checkbox"
                            disabled={config.propMode !== 'shirtSync'}
                            checked={config.cropToChest}
                            onChange={(e) => onUpdate('cropToChest', e.target.checked)}
                            className="h-3.5 w-3.5 rounded border-slate-300 text-emerald-700 focus:ring-emerald-700 disabled:opacity-50"
                          />
                          <span>Match Chest UV</span>
                        </label>
                        <label className="inline-flex items-center gap-1.5 text-[11px] text-slate-600 cursor-pointer whitespace-nowrap">
                          <input
                            type="checkbox"
                            disabled={config.propMode !== 'shirtSync' || !config.cropToChest}
                            checked={config.wrapSides}
                            onChange={(e) => onUpdate('wrapSides', e.target.checked)}
                            className="h-3.5 w-3.5 rounded border-slate-300 text-emerald-700 focus:ring-emerald-700 disabled:opacity-50"
                          />
                          <span>Wrap Sides</span>
                        </label>
                      </div>

                      {(config.shirtPreset === 'heart' || config.shirtPreset === 'graphicTee') && (
                        <input
                          type="text"
                          aria-label="Chest Graphic Text"
                          maxLength={14}
                          value={config.shirtGraphicText}
                          onChange={(e) => onUpdate('shirtGraphicText', e.target.value)}
                          placeholder={config.shirtPreset === 'graphicTee' ? 'NIGHTWAVE' : 'I ❤️'}
                          className="w-32 px-2 py-1 text-[11px] bg-white border border-slate-200 rounded-md text-slate-900 focus:outline-none focus:border-emerald-700"
                        />
                      )}

                      {config.shirtPreset === 'custom' && (
                        <select
                          aria-label="Uploaded Texture Format"
                          value={config.shirtUploadMode}
                          onChange={(e) =>
                            onUpdate('shirtUploadMode', e.target.value as ShirtUploadMode)
                          }
                          className="px-2 py-1 text-[11px] bg-white border border-slate-200 rounded-md text-slate-900 focus:outline-none focus:border-emerald-700"
                        >
                          <option value="auto">Auto Detect</option>
                          <option value="uvTemplate">585×559 UV</option>
                          <option value="chestGraphic">Chest Graphic</option>
                        </select>
                      )}
                    </div>
                  </div>

                  {config.propMode === 'shirtSync' && (
                    <canvas
                      ref={uvPreviewRef}
                      width={56}
                      height={56}
                      title="Chest UV Alignment Map"
                      className="hidden sm:block shrink-0 rounded-md border border-slate-200 bg-slate-100"
                    />
                  )}
                </div>
              )}

              {outfitSubTab === 'extras' && (
                <div className="space-y-2.5">
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    <div className="space-y-1">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-medium text-slate-700">Legwear</span>
                        <input
                          type="color"
                          aria-label="Legwear Color"
                          disabled={config.legwear === 'none'}
                          value={config.legwearColor}
                          onChange={(e) => onUpdate('legwearColor', e.target.value)}
                          className="h-4 w-5 p-0 bg-white border border-slate-200 rounded cursor-pointer disabled:opacity-40"
                        />
                      </div>
                      <select
                        aria-label="Legwear"
                        value={config.legwear}
                        onChange={(e) => {
                          const val = e.target.value as LegwearId;
                          const match = LEGWEAR_OPTIONS.find((l) => l.id === val);
                          if (match && val !== 'none') {
                            onBatchUpdate({ legwear: val, legwearColor: match.defaultColor });
                          } else {
                            onUpdate('legwear', val);
                          }
                        }}
                        className="w-full px-2 py-1 text-[11px] bg-white border border-slate-200 rounded-md text-slate-900 focus:outline-none focus:border-emerald-700"
                      >
                        {LEGWEAR_OPTIONS.map((item) => (
                          <option key={item.id} value={item.id}>
                            {item.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="space-y-1">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-medium text-slate-700">Footwear</span>
                        <input
                          type="color"
                          aria-label="Footwear Color"
                          disabled={config.footwear === 'none'}
                          value={config.footwearColor}
                          onChange={(e) => onUpdate('footwearColor', e.target.value)}
                          className="h-4 w-5 p-0 bg-white border border-slate-200 rounded cursor-pointer disabled:opacity-40"
                        />
                      </div>
                      <select
                        aria-label="Footwear"
                        value={config.footwear}
                        onChange={(e) => {
                          const val = e.target.value as FootwearId;
                          const match = FOOTWEAR_OPTIONS.find((f) => f.id === val);
                          if (match && val !== 'none') {
                            onBatchUpdate({ footwear: val, footwearColor: match.defaultColor });
                          } else {
                            onUpdate('footwear', val);
                          }
                        }}
                        className="w-full px-2 py-1 text-[11px] bg-white border border-slate-200 rounded-md text-slate-900 focus:outline-none focus:border-emerald-700"
                      >
                        {FOOTWEAR_OPTIONS.map((item) => (
                          <option key={item.id} value={item.id}>
                            {item.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="space-y-1">
                      <span className="block text-[11px] font-medium text-slate-700">Choker</span>
                      <select
                        aria-label="Choker Style"
                        value={config.chokerStyle}
                        onChange={(e) => onUpdate('chokerStyle', e.target.value as ChokerStyle)}
                        className="w-full px-2 py-1 text-[11px] bg-white border border-slate-200 rounded-md text-slate-900 focus:outline-none focus:border-emerald-700"
                      >
                        <option value="none">None</option>
                        <option value="ribbon">Ribbon Bow</option>
                        <option value="leatherSpiked">Spiked Leather</option>
                        <option value="silverChain">Silver Chain</option>
                      </select>
                    </div>

                    <div className="space-y-1">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-medium text-slate-700">Head Acc.</span>
                        <input
                          type="color"
                          aria-label="Accessory Color"
                          value={config.accessoryColor}
                          onChange={(e) => onUpdate('accessoryColor', e.target.value)}
                          className="h-4 w-5 p-0 bg-white border border-slate-200 rounded cursor-pointer"
                          title="Accessory Accent Color"
                        />
                      </div>
                      <select
                        aria-label="Head Accessory"
                        value={config.headAccessory}
                        onChange={(e) =>
                          onUpdate('headAccessory', e.target.value as HeadAccessoryStyle)
                        }
                        className="w-full px-2 py-1 text-[11px] bg-white border border-slate-200 rounded-md text-slate-900 focus:outline-none focus:border-emerald-700"
                      >
                        <option value="none">None</option>
                        <option value="catEars">Cat-Ear Headband</option>
                        <option value="hairBows">Hair Bows</option>
                        <option value="hairClips">Hair Clips</option>
                      </select>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-4 pt-1.5 border-t border-slate-100">
                    <label className="inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-700 cursor-pointer whitespace-nowrap">
                      <input
                        type="checkbox"
                        checked={config.armWarmers}
                        onChange={(e) => onUpdate('armWarmers', e.target.checked)}
                        className="h-3.5 w-3.5 rounded border-slate-300 text-emerald-700 focus:ring-emerald-700"
                      />
                      <span>Arm Warmers</span>
                    </label>
                    <label className="inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-700 cursor-pointer whitespace-nowrap">
                      <input
                        type="checkbox"
                        checked={config.thighGarters}
                        onChange={(e) => onUpdate('thighGarters', e.target.checked)}
                        className="h-3.5 w-3.5 rounded border-slate-300 text-emerald-700 focus:ring-emerald-700"
                      />
                      <span>Thigh Garters</span>
                    </label>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* BODY & POSE TAB */}
          {activeTab === 'body' && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {/* Group 1: Body & Rig */}
              <div className="space-y-2">
                <span className="block text-[11px] font-semibold text-slate-700">Body & Rig</span>
                <div className="grid grid-cols-2 gap-0.5 p-0.5 bg-slate-100 rounded-md border border-slate-200/70">
                  {(
                    [
                      ['woman', 'Woman'],
                      ['womanBlocky', 'Woman Blocky'],
                      ['man', 'Man'],
                      ['blocky', 'Blocky'],
                    ] as Array<[BodyType, string]>
                  ).map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => onUpdate('bodyType', id)}
                      className={`px-1.5 py-1 text-[11px] font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
                        config.bodyType === id
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-0.5 p-0.5 bg-slate-100 rounded-md border border-slate-200/70">
                    {(['r15', 'r6'] as RigType[]).map((rig) => (
                      <button
                        key={rig}
                        type="button"
                        onClick={() => onUpdate('rigType', rig)}
                        className={`px-2 py-0.5 text-[10px] font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
                          config.rigType === rig
                            ? 'bg-white text-slate-900 shadow-xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {rig.toUpperCase()}
                      </button>
                    ))}
                  </div>
                  <label className="inline-flex items-center gap-1.5 text-[11px] text-slate-700 cursor-pointer whitespace-nowrap">
                    <input
                      type="checkbox"
                      checked={config.showOutline}
                      onChange={(e) => onUpdate('showOutline', e.target.checked)}
                      className="h-3.5 w-3.5 rounded border-slate-300 text-emerald-700"
                    />
                    <span>Outlines</span>
                  </label>
                </div>

                <div className="flex items-center gap-1.5">
                  <span className="text-[10px] font-medium text-slate-600 whitespace-nowrap">
                    Face
                  </span>
                  <select
                    aria-label="Face Style"
                    value={config.femaleFace}
                    onChange={(e) =>
                      onUpdate('femaleFace', e.target.value as FemaleFaceStyle)
                    }
                    className="flex-1 min-w-0 px-2 py-1 text-[11px] bg-white border border-slate-200 rounded-md text-slate-900 focus:outline-none focus:border-emerald-700"
                  >
                    {FEMALE_FACE_OPTIONS.map((opt) => (
                      <option key={opt.id} value={opt.id}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Group 2: Animation & Pose */}
              <div className="space-y-2">
                <span className="block text-[11px] font-semibold text-slate-700">
                  Animation & Pose
                </span>
                <div className="grid grid-cols-5 gap-0.5 p-0.5 bg-slate-100 rounded-md border border-slate-200/70">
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
                      className={`px-1 py-1 text-[10px] font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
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
                    className="w-full inline-flex items-center justify-center gap-1.5 px-2.5 py-1 text-[11px] font-medium text-white bg-emerald-700 hover:bg-emerald-800 rounded-md transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <Dices className="w-3.5 h-3.5" />
                    <span>New Random Pose</span>
                  </button>
                ) : (
                  <div className="flex items-center gap-1.5">
                    <select
                      aria-label="Idle Animation"
                      disabled={config.motionMode !== 'idle'}
                      value={config.idleBehavior}
                      onChange={(e) => onUpdate('idleBehavior', e.target.value as IdleBehavior)}
                      className="flex-1 min-w-0 px-2 py-1 text-[11px] bg-white border border-slate-200 rounded-md text-slate-900 focus:outline-none focus:border-emerald-700 disabled:opacity-50"
                    >
                      {IDLE_BEHAVIORS.map((item) => (
                        <option key={item.id} value={item.id}>
                          {item.label}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={onRandomizePose}
                      title="Randomize Pose"
                      className="inline-flex items-center justify-center px-2 py-1 text-[11px] font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-md transition-colors shrink-0 cursor-pointer"
                    >
                      <Dices className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>

              {/* Group 3: Hair, Skin & Camera */}
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold text-slate-700">Hair & Camera</span>
                  <div className="flex items-center gap-1">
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

                <div className="flex items-center gap-1.5">
                  <select
                    aria-label="Hair Style"
                    value={config.hairStyle}
                    onChange={(e) => onUpdate('hairStyle', e.target.value as HairStyle)}
                    className="flex-1 min-w-0 px-2 py-1 text-[11px] bg-white border border-slate-200 rounded-md text-slate-900 focus:outline-none focus:border-emerald-700"
                  >
                    {HAIR_STYLE_OPTIONS.map((opt) => (
                      <option key={opt.id} value={opt.id}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                  <input
                    type="color"
                    aria-label="Hair Color"
                    disabled={config.hairStyle === 'none'}
                    value={config.hairColor}
                    onChange={(e) => onUpdate('hairColor', e.target.value)}
                    title="Custom Hair Color"
                    className="h-6 w-7 p-0.5 bg-white border border-slate-200 rounded cursor-pointer disabled:opacity-40 shrink-0"
                  />
                </div>

                {config.hairStyle !== 'none' && (
                  <div className="flex items-center gap-1">
                    {HAIR_COLOR_SWATCHES.map((sw) => (
                      <button
                        key={sw.id}
                        type="button"
                        title={sw.label}
                        onClick={() => onUpdate('hairColor', sw.hex)}
                        style={{ backgroundColor: sw.hex }}
                        className={`w-3.5 h-3.5 rounded-full border cursor-pointer transition-transform ${
                          config.hairColor.toLowerCase() === sw.hex.toLowerCase()
                            ? 'border-emerald-700 ring-1 ring-emerald-700 scale-110'
                            : 'border-slate-300'
                        }`}
                      />
                    ))}
                  </div>
                )}

                <div className="grid grid-cols-4 gap-1">
                  {CAMERA_PRESETS.map((cam) => (
                    <button
                      key={cam.id}
                      type="button"
                      onClick={() => onUpdate('cameraPreset', cam.id)}
                      className={`px-1 py-1 text-[10px] font-medium rounded border transition-colors whitespace-nowrap cursor-pointer ${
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
            </div>
          )}

          {/* BREASTS TAB */}
          {activeTab === 'breasts' && (
            <div className="space-y-2.5">
              {/* Top Strip: Show toggle, Presets, Guides */}
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-100">
                <label className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-800 cursor-pointer whitespace-nowrap shrink-0">
                  <input
                    type="checkbox"
                    checked={config.showChest}
                    onChange={(e) => onUpdate('showChest', e.target.checked)}
                    className="h-3.5 w-3.5 rounded border-slate-300 text-emerald-700 focus:ring-emerald-700"
                  />
                  <span>Show Breasts</span>
                </label>

                <div className="flex flex-wrap items-center gap-1">
                  {CHEST_PRESETS.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      disabled={!config.showChest}
                      onClick={() => onApplyChestPreset(preset.id)}
                      className={`px-2 py-0.5 text-[10px] font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-40 ${
                        config.chestPreset === preset.id && config.showChest
                          ? 'bg-emerald-700 text-white border-emerald-700'
                          : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>

                <label className="inline-flex items-center gap-1 text-[11px] text-slate-600 cursor-pointer whitespace-nowrap shrink-0">
                  <input
                    type="checkbox"
                    checked={config.showGizmos}
                    onChange={(e) => onUpdate('showGizmos', e.target.checked)}
                    className="h-3.5 w-3.5 rounded border-slate-300 text-amber-600 focus:ring-amber-600"
                  />
                  <Crosshair className="w-3 h-3 text-slate-500" />
                  <span>Guides</span>
                </label>
              </div>

              {/* Shape & Fit */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-x-3 gap-y-2 items-end">
                <div className="space-y-1">
                  <span className="block text-[10px] font-medium text-slate-600">Shape</span>
                  <select
                    aria-label="Chest Shape"
                    disabled={!config.showChest}
                    value={config.shape}
                    onChange={(e) => onUpdate('shape', e.target.value as PropShape)}
                    className="w-full px-2 py-1 text-[11px] bg-white border border-slate-200 rounded-md text-slate-900 focus:outline-none focus:border-emerald-700 disabled:opacity-40"
                  >
                    {SHAPE_OPTIONS.map((opt) => (
                      <option key={opt.id} value={opt.id}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1">
                  <span className="block text-[10px] font-medium text-slate-600">Finish</span>
                  <select
                    aria-label="Finish"
                    disabled={!config.showChest}
                    value={config.finish}
                    onChange={(e) => onUpdate('finish', e.target.value as FinishType)}
                    className="w-full px-2 py-1 text-[11px] bg-white border border-slate-200 rounded-md text-slate-900 focus:outline-none focus:border-emerald-700 disabled:opacity-40"
                  >
                    <option value="fabric">Soft Fabric</option>
                    <option value="smooth">Smooth Skin</option>
                    <option value="glossy">Glossy</option>
                    <option value="chrome">Metallic</option>
                  </select>
                </div>

                <div>
                  <div className="flex justify-between text-[10px] text-slate-600 mb-0.5">
                    <span>Size</span>
                    <span className="font-mono">{config.scale.toFixed(2)}×</span>
                  </div>
                  <input
                    aria-label="Size"
                    disabled={!config.showChest}
                    type="range"
                    min={0.65}
                    max={1.75}
                    step={0.05}
                    value={config.scale}
                    onChange={(e) => onUpdate('scale', parseFloat(e.target.value))}
                    className="w-full h-1.5 accent-emerald-700 cursor-pointer disabled:opacity-40"
                  />
                </div>

                <div>
                  <div className="flex justify-between text-[10px] text-slate-600 mb-0.5">
                    <span>Natural Sag</span>
                    <span className="font-mono">{Math.round(config.sag * 100)}%</span>
                  </div>
                  <input
                    aria-label="Sag"
                    disabled={!config.showChest}
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={config.sag}
                    onChange={(e) => onUpdate('sag', parseFloat(e.target.value))}
                    className="w-full h-1.5 accent-emerald-700 cursor-pointer disabled:opacity-40"
                  />
                </div>
              </div>

              {/* Placement + Physics */}
              <div className="grid grid-cols-4 sm:grid-cols-8 gap-2 pt-2 border-t border-slate-100">
                <div>
                  <div className="flex justify-between text-[10px] text-slate-600 mb-0.5">
                    <span>Width</span>
                    <span className="font-mono">{config.offsetX.toFixed(2)}</span>
                  </div>
                  <input
                    aria-label="Spacing X"
                    disabled={!config.showChest}
                    type="range"
                    min={0.3}
                    max={0.95}
                    step={0.02}
                    value={config.offsetX}
                    onChange={(e) => onUpdate('offsetX', parseFloat(e.target.value))}
                    className="w-full h-1.5 accent-emerald-700 cursor-pointer disabled:opacity-40"
                  />
                </div>

                <div>
                  <div className="flex justify-between text-[10px] text-slate-600 mb-0.5">
                    <span>Height</span>
                    <span className="font-mono">{config.offsetY.toFixed(2)}</span>
                  </div>
                  <input
                    aria-label="Height Y"
                    disabled={!config.showChest}
                    type="range"
                    min={-0.25}
                    max={0.75}
                    step={0.02}
                    value={config.offsetY}
                    onChange={(e) => onUpdate('offsetY', parseFloat(e.target.value))}
                    className="w-full h-1.5 accent-emerald-700 cursor-pointer disabled:opacity-40"
                  />
                </div>

                <div>
                  <div className="flex justify-between text-[10px] text-slate-600 mb-0.5">
                    <span>Depth</span>
                    <span className="font-mono">{Math.abs(config.offsetZ).toFixed(2)}</span>
                  </div>
                  <input
                    aria-label="Forward Z"
                    disabled={!config.showChest}
                    type="range"
                    min={-1.05}
                    max={-0.42}
                    step={0.02}
                    value={config.offsetZ}
                    onChange={(e) => onUpdate('offsetZ', parseFloat(e.target.value))}
                    className="w-full h-1.5 accent-emerald-700 cursor-pointer disabled:opacity-40"
                  />
                </div>

                <div>
                  <div className="flex justify-between text-[10px] text-slate-600 mb-0.5">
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
                    className="w-full h-1.5 accent-emerald-700 cursor-pointer"
                  />
                </div>

                <div>
                  <div className="flex justify-between text-[10px] text-slate-600 mb-0.5">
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
                    className="w-full h-1.5 accent-emerald-700 cursor-pointer"
                  />
                </div>

                <div>
                  <div className="flex justify-between text-[10px] text-slate-600 mb-0.5">
                    <span>Twist</span>
                    <span className="font-mono">{config.twistLimit}°</span>
                  </div>
                  <input
                    aria-label="Twist Limit"
                    type="range"
                    min={0}
                    max={60}
                    step={1}
                    value={config.twistLimit}
                    onChange={(e) => onUpdate('twistLimit', parseInt(e.target.value, 10))}
                    className="w-full h-1.5 accent-emerald-700 cursor-pointer"
                  />
                </div>

                <div>
                  <div className="flex justify-between text-[10px] text-slate-600 mb-0.5">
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
                    className="w-full h-1.5 accent-emerald-700 cursor-pointer"
                  />
                </div>

                <div>
                  <div className="flex justify-between text-[10px] text-slate-600 mb-0.5">
                    <span>Gravity</span>
                    <span className="font-mono">{config.gravity.toFixed(1)}</span>
                  </div>
                  <input
                    aria-label="Gravity"
                    type="range"
                    min={0.4}
                    max={2.2}
                    step={0.1}
                    value={config.gravity}
                    onChange={(e) => onUpdate('gravity', parseFloat(e.target.value))}
                    className="w-full h-1.5 accent-emerald-700 cursor-pointer"
                  />
                </div>
              </div>

              {config.propMode === 'classicMelon' && (
                <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-slate-100">
                  <span className="text-[11px] font-medium text-slate-600">Melon Rind:</span>
                  <select
                    aria-label="Melon Rind"
                    value={config.melonTint}
                    onChange={(e) => onUpdate('melonTint', e.target.value as MelonTint)}
                    className="px-2 py-0.5 text-[11px] bg-white border border-slate-200 rounded text-slate-900"
                  >
                    <option value="classic">Green</option>
                    <option value="crimson">Forest</option>
                    <option value="golden">Gold</option>
                  </select>
                  <label className="inline-flex items-center gap-1 text-[11px] text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={config.addStripes}
                      onChange={(e) => onUpdate('addStripes', e.target.checked)}
                      className="h-3.5 w-3.5 rounded border-slate-300 text-emerald-700"
                    />
                    <span>Stripes</span>
                  </label>
                  <label className="inline-flex items-center gap-1 text-[11px] text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={config.addStem}
                      onChange={(e) => onUpdate('addStem', e.target.checked)}
                      className="h-3.5 w-3.5 rounded border-slate-300 text-emerald-700"
                    />
                    <span>Stem</span>
                  </label>
                </div>
              )}
            </div>
          )}

          {/* ASS TAB */}
          {activeTab === 'ass' && (
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-100">
                <div className="flex flex-wrap items-center gap-3">
                  <label className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-800 cursor-pointer whitespace-nowrap">
                    <input
                      type="checkbox"
                      checked={config.showAss}
                      onChange={(e) => onUpdate('showAss', e.target.checked)}
                      className="h-3.5 w-3.5 rounded border-slate-300 text-emerald-700 focus:ring-emerald-700"
                    />
                    <span>Show Ass</span>
                  </label>

                  <div className="flex items-center gap-1.5">
                    <span className="text-[11px] font-medium text-slate-600">Clothing Wrap:</span>
                    <div className="flex items-center gap-0.5 p-0.5 bg-slate-100 rounded-md border border-slate-200/70">
                      {(
                        [
                          ['matchBottoms', 'Match Bottoms'],
                          ['bare', 'Bare Skin'],
                        ] as Array<[AssClothMode, string]>
                      ).map(([id, label]) => (
                        <button
                          key={id}
                          type="button"
                          disabled={!config.showAss}
                          onClick={() => onUpdate('assClothMode', id)}
                          className={`px-2 py-0.5 text-[10px] font-medium rounded transition-colors whitespace-nowrap cursor-pointer disabled:opacity-40 ${
                            config.assClothMode === id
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

                <span className="text-[10px] text-slate-500 whitespace-nowrap">
                  {!config.showAss
                    ? 'Hidden'
                    : config.assClothMode === 'matchBottoms'
                      ? 'Wrapped in active bottoms · Drag to jiggle'
                      : 'Bare skin · Drag to jiggle'}
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 items-end">
                <div className="space-y-1">
                  <span className="block text-[10px] font-medium text-slate-600">Shape</span>
                  <select
                    aria-label="Ass Shape"
                    disabled={!config.showAss}
                    value={config.assShape}
                    onChange={(e) => onUpdate('assShape', e.target.value as AssShape)}
                    className="w-full px-2 py-1 text-[11px] bg-white border border-slate-200 rounded-md text-slate-900 focus:outline-none focus:border-emerald-700 disabled:opacity-40"
                  >
                    {ASS_SHAPE_OPTIONS.map((opt) => (
                      <option key={opt.id} value={opt.id}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <div className="flex justify-between text-[10px] text-slate-600 mb-0.5">
                    <span>Size</span>
                    <span className="font-mono">{config.assScale.toFixed(2)}×</span>
                  </div>
                  <input
                    aria-label="Ass Size"
                    disabled={!config.showAss}
                    type="range"
                    min={0.65}
                    max={1.75}
                    step={0.05}
                    value={config.assScale}
                    onChange={(e) => onUpdate('assScale', parseFloat(e.target.value))}
                    className="w-full h-1.5 accent-emerald-700 cursor-pointer disabled:opacity-40"
                  />
                </div>

                <div>
                  <div className="flex justify-between text-[10px] text-slate-600 mb-0.5">
                    <span>Soft Sag</span>
                    <span className="font-mono">{Math.round(config.assSag * 100)}%</span>
                  </div>
                  <input
                    aria-label="Ass Sag"
                    disabled={!config.showAss}
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={config.assSag}
                    onChange={(e) => onUpdate('assSag', parseFloat(e.target.value))}
                    className="w-full h-1.5 accent-emerald-700 cursor-pointer disabled:opacity-40"
                  />
                </div>

                <div>
                  <div className="flex justify-between text-[10px] text-slate-600 mb-0.5">
                    <span>Jiggle</span>
                    <span className="font-mono">{config.assJiggle.toFixed(1)}×</span>
                  </div>
                  <input
                    aria-label="Ass Jiggle"
                    disabled={!config.showAss}
                    type="range"
                    min={0.3}
                    max={3.0}
                    step={0.1}
                    value={config.assJiggle}
                    onChange={(e) => onUpdate('assJiggle', parseFloat(e.target.value))}
                    className="w-full h-1.5 accent-emerald-700 cursor-pointer disabled:opacity-40"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3 pt-2 border-t border-slate-100">
                <div>
                  <div className="flex justify-between text-[10px] text-slate-600 mb-0.5">
                    <span>Width</span>
                    <span className="font-mono">{config.assOffsetX.toFixed(2)}</span>
                  </div>
                  <input
                    aria-label="Ass Width"
                    disabled={!config.showAss}
                    type="range"
                    min={0.26}
                    max={0.62}
                    step={0.02}
                    value={config.assOffsetX}
                    onChange={(e) => onUpdate('assOffsetX', parseFloat(e.target.value))}
                    className="w-full h-1.5 accent-emerald-700 cursor-pointer disabled:opacity-40"
                  />
                </div>

                <div>
                  <div className="flex justify-between text-[10px] text-slate-600 mb-0.5">
                    <span>Height</span>
                    <span className="font-mono">{config.assOffsetY.toFixed(2)}</span>
                  </div>
                  <input
                    aria-label="Ass Height"
                    disabled={!config.showAss}
                    type="range"
                    min={-0.25}
                    max={0.35}
                    step={0.02}
                    value={config.assOffsetY}
                    onChange={(e) => onUpdate('assOffsetY', parseFloat(e.target.value))}
                    className="w-full h-1.5 accent-emerald-700 cursor-pointer disabled:opacity-40"
                  />
                </div>

                <div>
                  <div className="flex justify-between text-[10px] text-slate-600 mb-0.5">
                    <span>Back Depth</span>
                    <span className="font-mono">{config.assOffsetZ.toFixed(2)}</span>
                  </div>
                  <input
                    aria-label="Ass Back Depth"
                    disabled={!config.showAss}
                    type="range"
                    min={-0.24}
                    max={0.24}
                    step={0.02}
                    value={config.assOffsetZ}
                    onChange={(e) => onUpdate('assOffsetZ', parseFloat(e.target.value))}
                    className="w-full h-1.5 accent-emerald-700 cursor-pointer disabled:opacity-40"
                  />
                </div>
              </div>
            </div>
          )}

          {/* CUCUMBER TAB */}
          {activeTab === 'cucumber' && (() => {
            const bulgeActive = isCucumberBulgeActive(config);
            const thighsCovered = doesBottomCoverThighs(config);
            return (
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-100">
                  <div className="flex flex-wrap items-center gap-3">
                    <label className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-800 cursor-pointer whitespace-nowrap">
                      <input
                        type="checkbox"
                        checked={config.showCucumber}
                        onChange={(e) => onUpdate('showCucumber', e.target.checked)}
                        className="h-3.5 w-3.5 rounded border-slate-300 text-emerald-700 focus:ring-emerald-700"
                      />
                      <span>Show Cucumber</span>
                    </label>

                    <div className="flex items-center gap-1.5">
                      <span className="text-[11px] font-medium text-slate-600">Under Clothes:</span>
                      <div className="flex items-center gap-0.5 p-0.5 bg-slate-100 rounded-md border border-slate-200/70">
                        {(
                          [
                            ['auto', 'Auto Swap'],
                            ['bulge', 'Clothed Bulge'],
                            ['exposed', 'Always Bare'],
                          ] as Array<[CucumberBulgeMode, string]>
                        ).map(([id, label]) => (
                          <button
                            key={id}
                            type="button"
                            disabled={!config.showCucumber}
                            onClick={() => onUpdate('cucumberBulgeMode', id)}
                            className={`px-2 py-0.5 text-[10px] font-medium rounded transition-colors whitespace-nowrap cursor-pointer disabled:opacity-40 ${
                              config.cucumberBulgeMode === id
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

                  <span className="text-[10px] text-slate-500 whitespace-nowrap">
                    {!config.showCucumber
                      ? 'Hidden'
                      : bulgeActive
                        ? thighsCovered && config.cucumberBulgeMode === 'auto'
                          ? 'Showing clothed bulge under bottoms'
                          : 'Clothed fabric bulge'
                        : 'Bare textured mode'}
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 items-end">
                  <div className="space-y-1">
                    <span className="block text-[10px] font-medium text-slate-600">Appearance</span>
                    <div className="flex items-center gap-0.5 p-0.5 bg-slate-100 rounded-md border border-slate-200/70">
                      {(
                        [
                          ['skin', 'Skin'],
                          ['green', 'Green'],
                        ] as Array<[CucumberColorMode, string]>
                      ).map(([id, label]) => (
                        <button
                          key={id}
                          type="button"
                          disabled={!config.showCucumber || bulgeActive}
                          onClick={() => onUpdate('cucumberColorMode', id)}
                          className={`flex-1 px-2 py-1 text-[10px] font-medium rounded transition-colors whitespace-nowrap cursor-pointer disabled:opacity-40 ${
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

                  <div className="space-y-1">
                    <span className="block text-[10px] font-medium text-slate-600">Shape</span>
                    <select
                      aria-label="Cucumber Shape"
                      disabled={!config.showCucumber || bulgeActive}
                      value={config.cucumberShape}
                      onChange={(e) => onUpdate('cucumberShape', e.target.value as CucumberShape)}
                      className="w-full px-2 py-1 text-[11px] bg-white border border-slate-200 rounded-md text-slate-900 focus:outline-none focus:border-emerald-700 disabled:opacity-40"
                    >
                      {CUCUMBER_SHAPES.map((opt) => (
                        <option key={opt.id} value={opt.id}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1">
                    <span className="block text-[10px] font-medium text-slate-600">Idle Motion</span>
                    <select
                      aria-label="Cucumber Idle Animation"
                      disabled={!config.showCucumber}
                      value={config.cucumberIdleMode}
                      onChange={(e) =>
                        onUpdate('cucumberIdleMode', e.target.value as CucumberIdleMode)
                      }
                      className="w-full px-2 py-1 text-[11px] bg-white border border-slate-200 rounded-md text-slate-900 focus:outline-none focus:border-emerald-700 disabled:opacity-40"
                    >
                      {CUCUMBER_IDLE_MODES.map((opt) => (
                        <option key={opt.id} value={opt.id}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <div className="flex justify-between text-[10px] text-slate-600 mb-0.5">
                      <span>Idle Speed</span>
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
                      className="w-full h-1.5 accent-emerald-700 cursor-pointer disabled:opacity-40"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 border-t border-slate-100">
                  <div>
                    <div className="flex justify-between text-[10px] text-slate-600 mb-0.5">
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
                      className="w-full h-1.5 accent-emerald-700 cursor-pointer disabled:opacity-40"
                    />
                  </div>

                  <div>
                    <div className="flex justify-between text-[10px] text-slate-600 mb-0.5">
                      <span>Length</span>
                      <span className="font-mono">{config.cucumberLength.toFixed(1)}×</span>
                    </div>
                    <input
                      aria-label="Cucumber Length"
                      type="range"
                      disabled={!config.showCucumber || bulgeActive}
                      min={0.6}
                      max={1.6}
                      step={0.05}
                      value={config.cucumberLength}
                      onChange={(e) => onUpdate('cucumberLength', parseFloat(e.target.value))}
                      className="w-full h-1.5 accent-emerald-700 cursor-pointer disabled:opacity-40"
                    />
                  </div>

                  <div>
                    <div className="flex justify-between text-[10px] text-slate-600 mb-0.5">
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
                      className="w-full h-1.5 accent-emerald-700 cursor-pointer disabled:opacity-40"
                    />
                  </div>

                  <div>
                    <div className="flex justify-between text-[10px] text-slate-600 mb-0.5">
                      <span>Tilt Angle</span>
                      <span className="font-mono">{config.cucumberPitch}°</span>
                    </div>
                    <input
                      aria-label="Cucumber Tilt"
                      type="range"
                      disabled={!config.showCucumber || bulgeActive}
                      min={-20}
                      max={75}
                      step={1}
                      value={config.cucumberPitch}
                      onChange={(e) => onUpdate('cucumberPitch', parseInt(e.target.value, 10))}
                      className="w-full h-1.5 accent-emerald-700 cursor-pointer disabled:opacity-40"
                    />
                  </div>
                </div>
              </div>
            );
          })()}

          {/* SAVED SETUPS TAB */}
          {activeTab === 'saved' && (
            <div className="space-y-2.5">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  onSavePreset(presetNameInput);
                  setPresetNameInput('');
                }}
                className="flex items-center gap-2"
              >
                <input
                  type="text"
                  maxLength={32}
                  aria-label="Setup name"
                  value={presetNameInput}
                  onChange={(e) => setPresetNameInput(e.target.value)}
                  placeholder="Name this setup (e.g. Pastel Skirt Look)"
                  className="flex-1 min-w-0 px-2.5 py-1.5 text-[11px] bg-white border border-slate-200 rounded-md text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-emerald-700"
                />
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-medium text-white bg-emerald-700 hover:bg-emerald-800 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <BookmarkPlus className="w-3.5 h-3.5" />
                  <span>Save Setup</span>
                </button>
              </form>

              {savedPresets.length === 0 ? (
                <p className="py-3 text-center text-[11px] text-slate-500">
                  No saved setups yet. Save your current outfit, body, and physics configuration above.
                </p>
              ) : (
                <div className="max-h-[120px] overflow-y-auto divide-y divide-slate-100 border border-slate-200 rounded-md bg-slate-50/50">
                  {savedPresets.map((preset) => {
                    const isActive = activePresetId === preset.id;
                    const bodyLabel =
                      preset.config.bodyType === 'woman'
                        ? 'Woman'
                        : preset.config.bodyType === 'womanBlocky'
                          ? 'Woman Blocky'
                          : preset.config.bodyType === 'man'
                            ? 'Man'
                            : 'Blocky';
                    const chestLabel = preset.config.showChest
                      ? `${preset.config.shape} ${preset.config.scale.toFixed(1)}×`
                      : 'Chest Off';

                    return (
                      <div
                        key={preset.id}
                        className={`flex items-center justify-between gap-2 px-2.5 py-1.5 ${
                          isActive ? 'bg-emerald-50/80' : 'hover:bg-white'
                        }`}
                      >
                        <div className="min-w-0 flex items-center gap-2.5">
                          {preset.thumbnail ? (
                            <img
                              src={preset.thumbnail}
                              alt={`${preset.name} preview`}
                              className="w-9 h-9 rounded border border-slate-200 object-cover bg-slate-100 shrink-0"
                            />
                          ) : (
                            <div
                              title={`${bodyLabel} avatar preview`}
                              className="w-9 h-9 rounded border border-slate-200 bg-slate-100 flex flex-col items-center justify-center gap-0.5 shrink-0"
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
                            <span className="text-[11px] font-semibold text-slate-800 truncate">
                              {preset.name}
                            </span>
                            <span className="text-[10px] text-slate-500 tabular-nums truncate">
                              {bodyLabel} · {preset.config.rigType.toUpperCase()} · {chestLabel} ·
                              Jiggle {preset.config.jiggle.toFixed(1)}×
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => onLoadPreset(preset.id)}
                            title="Load setup"
                            className="inline-flex items-center gap-1 px-2 py-1 text-[10px] font-medium text-emerald-800 bg-white border border-emerald-200 hover:bg-emerald-50 rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            <FolderOpen className="w-3 h-3" />
                            <span>Load</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => onOverwritePreset(preset.id)}
                            title="Update setup with current settings"
                            className="inline-flex items-center gap-1 px-2 py-1 text-[10px] font-medium text-slate-600 bg-white border border-slate-200 hover:bg-slate-100 rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            <RefreshCw className="w-3 h-3" />
                            <span>Update</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeletePreset(preset.id)}
                            title="Delete setup"
                            aria-label={`Delete ${preset.name}`}
                            className="inline-flex items-center justify-center p-1 text-slate-400 hover:text-rose-600 rounded transition-colors shrink-0 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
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
