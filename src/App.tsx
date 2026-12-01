import { useCallback, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { Camera, Check, Redo2, Undo2, UserRound } from 'lucide-react';
import { ControlDock } from './components/ControlDock';
import { StudioViewport, StudioViewportHandle } from './components/StudioViewport';
import { RobloxAvatarLookup } from './components/RobloxAvatarLookup';
import {
  CHEST_PRESETS,
  ChestPresetId,
  DEFAULT_STUDIO_CONFIG,
  RobloxAvatarProfile,
  RobloxBodyBundle,
  SavedConfigPreset,
  StudioConfig,
} from './types/studio';
import {
  buildConfigPatchForRobloxAvatar,
  loadRobloxAvatar3DModel,
  loadRobloxBodyBundle,
  preloadRobloxProfileImages,
  preloadRobloxProfileMeshes,
  RobloxImageCache,
  RobloxMeshCache,
} from './utils/robloxAssets';

const PRESETS_STORAGE_KEY = 'proprig3d.savedPresets.v1';
const MAX_HISTORY = 30;
const COALESCE_WINDOW_MS = 400;

interface ConfigHistoryState {
  past: StudioConfig[];
  present: StudioConfig;
  future: StudioConfig[];
}

const PRESET_CONTROLLED_KEYS = new Set<keyof StudioConfig>([
  'shape',
  'scale',
  'sag',
  'offsetX',
  'offsetY',
  'offsetZ',
  'upperAngle',
  'twistLimit',
  'damping',
  'gravity',
  'jiggle',
]);

function loadSavedPresets(): SavedConfigPreset[] {
  try {
    const raw = window.localStorage.getItem(PRESETS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is SavedConfigPreset =>
        Boolean(item) &&
        typeof item.id === 'string' &&
        typeof item.name === 'string' &&
        typeof item.savedAt === 'number' &&
        Boolean(item.config) &&
        typeof item.config === 'object'
    );
  } catch {
    return [];
  }
}

export default function App() {
  const [history, setHistory] = useState<ConfigHistoryState>({
    past: [],
    present: DEFAULT_STUDIO_CONFIG,
    future: [],
  });
  const config = history.present;
  const canUndo = history.past.length > 0;
  const canRedo = history.future.length > 0;

  const [savedPresets, setSavedPresets] = useState<SavedConfigPreset[]>(loadSavedPresets);
  const [activePresetId, setActivePresetId] = useState<string | null>(null);
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [loadedShirtImage, setLoadedShirtImage] = useState<HTMLImageElement | null>(null);
  const [robloxImages, setRobloxImages] = useState<RobloxImageCache>({});
  const [robloxMeshes, setRobloxMeshes] = useState<RobloxMeshCache>({});
  const [robloxBodyBundle, setRobloxBodyBundle] = useState<RobloxBodyBundle | null>(null);
  const [robloxObjModel, setRobloxObjModel] = useState<THREE.Group | null>(null);
  const [snapshotSaved, setSnapshotSaved] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [robloxOpen, setRobloxOpen] = useState(false);

  const viewportRef = useRef<StudioViewportHandle | null>(null);
  const headerRef = useRef<HTMLElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const activeObjectUrlRef = useRef<string | null>(null);
  const lastEditMetaRef = useRef<{ key: string; time: number }>({ key: '', time: 0 });

  useEffect(() => {
    if (!robloxOpen) return;
    const onPointerDown = (e: PointerEvent) => {
      if (headerRef.current && !headerRef.current.contains(e.target as Node)) {
        setRobloxOpen(false);
      }
    };
    window.addEventListener('pointerdown', onPointerDown);
    return () => window.removeEventListener('pointerdown', onPointerDown);
  }, [robloxOpen]);

  const commitConfig = useCallback(
    (updater: (prev: StudioConfig) => StudioConfig, coalesceKey?: string) => {
      const now = Date.now();
      const shouldCoalesce =
        Boolean(coalesceKey) &&
        lastEditMetaRef.current.key === coalesceKey &&
        now - lastEditMetaRef.current.time < COALESCE_WINDOW_MS;

      lastEditMetaRef.current = { key: coalesceKey ?? '', time: now };

      setHistory((prev) => {
        const next = updater(prev.present);
        if (next === prev.present) return prev;
        if (shouldCoalesce && prev.past.length > 0) {
          return {
            past: prev.past,
            present: next,
            future: [],
          };
        }
        return {
          past: [...prev.past.slice(-(MAX_HISTORY - 1)), prev.present],
          present: next,
          future: [],
        };
      });
    },
    []
  );

  const handleUndo = useCallback(() => {
    lastEditMetaRef.current = { key: '', time: 0 };
    setHistory((prev) => {
      if (prev.past.length === 0) return prev;
      const previous = prev.past[prev.past.length - 1];
      return {
        past: prev.past.slice(0, -1),
        present: previous,
        future: [prev.present, ...prev.future].slice(0, MAX_HISTORY),
      };
    });
  }, []);

  const handleRedo = useCallback(() => {
    lastEditMetaRef.current = { key: '', time: 0 };
    setHistory((prev) => {
      if (prev.future.length === 0) return prev;
      const next = prev.future[0];
      return {
        past: [...prev.past, prev.present].slice(-MAX_HISTORY),
        present: next,
        future: prev.future.slice(1),
      };
    });
  }, []);

  const updateConfig = useCallback(
    <K extends keyof StudioConfig>(key: K, value: StudioConfig[K]) => {
      commitConfig(
        (prev) => ({
          ...prev,
          [key]: value,
          ...(PRESET_CONTROLLED_KEYS.has(key) ? { chestPreset: 'custom' as const } : {}),
        }),
        String(key)
      );
    },
    [commitConfig]
  );

  const batchUpdateConfig = useCallback(
    (patch: Partial<StudioConfig>) => {
      commitConfig((prev) => ({
        ...prev,
        ...patch,
      }));
    },
    [commitConfig]
  );

  const applyChestPreset = useCallback(
    (presetId: Exclude<ChestPresetId, 'custom'>) => {
      const found = CHEST_PRESETS.find((p) => p.id === presetId);
      if (!found) return;
      commitConfig((prev) => ({
        ...prev,
        chestPreset: presetId,
        ...found.patch,
      }));
      viewportRef.current?.kickPhysics();
    },
    [commitConfig]
  );

  const handleApplyRobloxAvatar = useCallback(
    (profile: RobloxAvatarProfile) => {
      preloadRobloxProfileImages(profile).then((loaded) => {
        if (Object.keys(loaded).length > 0) {
          setRobloxImages((prev) => ({ ...prev, ...loaded }));
        }
      });
      preloadRobloxProfileMeshes(profile).then((loaded) => {
        if (Object.keys(loaded).length > 0) {
          setRobloxMeshes((prev) => ({ ...prev, ...loaded }));
        }
      });
      if (profile.model3d?.objUrl) {
        loadRobloxAvatar3DModel(profile.model3d).then((objGroup) => {
          if (objGroup) setRobloxObjModel(objGroup);
        });
      } else {
        setRobloxObjModel(null);
      }
      commitConfig((prev) => ({
        ...prev,
        ...buildConfigPatchForRobloxAvatar(profile, prev),
      }));
      viewportRef.current?.kickPhysics();
    },
    [commitConfig]
  );

  const handleClearRobloxAvatar = useCallback(() => {
    setRobloxObjModel(null);
    commitConfig((prev) => ({
      ...prev,
      robloxAvatar: null,
      shirtPreset:
        prev.shirtPreset === 'roblox' ? DEFAULT_STUDIO_CONFIG.shirtPreset : prev.shirtPreset,
      bottomPreset:
        prev.bottomPreset === 'roblox' ? DEFAULT_STUDIO_CONFIG.bottomPreset : prev.bottomPreset,
      skinTone: DEFAULT_STUDIO_CONFIG.skinTone,
      hairStyle:
        prev.hairStyle === 'none' ? DEFAULT_STUDIO_CONFIG.hairStyle : prev.hairStyle,
    }));
  }, [commitConfig]);

  useEffect(() => {
    const profile = config.robloxAvatar;
    if (!profile) {
      setRobloxObjModel(null);
      return;
    }
    let cancelled = false;
    preloadRobloxProfileImages(profile).then((loaded) => {
      if (!cancelled && Object.keys(loaded).length > 0) {
        setRobloxImages((prev) => ({ ...prev, ...loaded }));
      }
    });
    preloadRobloxProfileMeshes(profile).then((loaded) => {
      if (!cancelled && Object.keys(loaded).length > 0) {
        setRobloxMeshes((prev) => ({ ...prev, ...loaded }));
      }
    });
    if (profile.model3d?.objUrl) {
      loadRobloxAvatar3DModel(profile.model3d).then((objGroup) => {
        if (!cancelled) setRobloxObjModel(objGroup);
      });
    } else {
      setRobloxObjModel(null);
    }
    return () => {
      cancelled = true;
    };
  }, [config.robloxAvatar]);

  useEffect(() => {
    const customBodyIds =
      config.robloxAvatar?.assets
        .filter(
          (a) =>
            a.category === 'bodyPart' && !a.assetTypeName.toLowerCase().includes('head')
        )
        .map((a) => a.id) ?? [];

    if (
      (config.bodyType === 'blocky' ||
        config.bodyType === 'womanBlocky' ||
        config.bodyType === 'woman') &&
      customBodyIds.length === 0
    ) {
      setRobloxBodyBundle(null);
      return;
    }

    let cancelled = false;
    const preset: 'woman' | 'man' | undefined =
      config.bodyType === 'woman'
        ? 'woman'
        : config.bodyType === 'man'
          ? 'man'
          : undefined;

    Promise.all([
      customBodyIds.length > 0 ? loadRobloxBodyBundle({ assetIds: customBodyIds }) : Promise.resolve(null),
      preset ? loadRobloxBodyBundle({ preset }) : Promise.resolve(null),
    ]).then(([customBundle, presetBundle]) => {
      if (cancelled) return;
      if (customBundle && Object.keys(customBundle.parts).length >= 10) {
        setRobloxBodyBundle(customBundle);
      } else if (customBundle && presetBundle) {
        setRobloxBodyBundle({
          key: `${presetBundle.key}+${customBundle.key}`,
          parts: { ...presetBundle.parts, ...customBundle.parts },
        });
      } else if (presetBundle) {
        setRobloxBodyBundle(presetBundle);
      } else {
        setRobloxBodyBundle(customBundle ?? null);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [config.bodyType, config.robloxAvatar]);

  useEffect(() => {
    try {
      window.localStorage.setItem(PRESETS_STORAGE_KEY, JSON.stringify(savedPresets));
    } catch {
      // Ignore storage quota or private browsing write errors
    }
  }, [savedPresets]);

  const sanitizeConfigForSave = useCallback((cfg: StudioConfig): StudioConfig => {
    if (cfg.shirtPreset === 'custom' && cfg.customShirtUrl?.startsWith('blob:')) {
      return {
        ...cfg,
        shirtPreset: 'heart',
        customShirtUrl: null,
        customShirtName: null,
      };
    }
    return { ...cfg };
  }, []);

  const handleSavePreset = useCallback(
    (rawName: string) => {
      const trimmed = rawName.trim();
      const name = trimmed || `Setup ${savedPresets.length + 1}`;
      const id =
        typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
          ? crypto.randomUUID()
          : `preset-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

      const thumbnail = viewportRef.current?.captureThumbnail() ?? undefined;
      const nextPreset: SavedConfigPreset = {
        id,
        name,
        savedAt: Date.now(),
        thumbnail,
        config: sanitizeConfigForSave(config),
      };
      setSavedPresets((prev) => [nextPreset, ...prev]);
      setActivePresetId(id);
    },
    [config, sanitizeConfigForSave, savedPresets.length]
  );

  const handleLoadPreset = useCallback(
    (presetId: string) => {
      const found = savedPresets.find((p) => p.id === presetId);
      if (!found) return;
      const merged: StudioConfig = {
        ...DEFAULT_STUDIO_CONFIG,
        ...found.config,
      };
      if (merged.shirtPreset === 'custom' && merged.customShirtUrl?.startsWith('blob:')) {
        if (!loadedShirtImage || merged.customShirtUrl !== activeObjectUrlRef.current) {
          merged.shirtPreset = 'heart';
          merged.customShirtUrl = null;
          merged.customShirtName = null;
        }
      }
      commitConfig(() => merged);
      setActivePresetId(presetId);
      viewportRef.current?.kickPhysics();
    },
    [commitConfig, loadedShirtImage, savedPresets]
  );

  const handleOverwritePreset = useCallback(
    (presetId: string) => {
      const thumbnail = viewportRef.current?.captureThumbnail() ?? undefined;
      setSavedPresets((prev) =>
        prev.map((item) =>
          item.id === presetId
            ? {
                ...item,
                savedAt: Date.now(),
                thumbnail: thumbnail ?? item.thumbnail,
                config: sanitizeConfigForSave(config),
              }
            : item
        )
      );
      setActivePresetId(presetId);
    },
    [config, sanitizeConfigForSave]
  );

  const handleRandomizePose = useCallback(() => {
    commitConfig((prev) => ({
      ...prev,
      motionMode: 'pose',
      poseSeed: prev.poseSeed + 1 + Math.floor(Math.random() * 97),
    }));
  }, [commitConfig]);

  const handleDeletePreset = useCallback((presetId: string) => {
    setSavedPresets((prev) => prev.filter((item) => item.id !== presetId));
    setActivePresetId((curr) => (curr === presetId ? null : curr));
  }, []);

  const handleLoadShirtFile = useCallback(
    (file: File) => {
      setUploadError(null);
      if (!file.type.startsWith('image/')) {
        setUploadError('Please select a PNG, JPG, or WebP image file.');
        return;
      }

      const nextUrl = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        if (activeObjectUrlRef.current) {
          URL.revokeObjectURL(activeObjectUrlRef.current);
        }
        activeObjectUrlRef.current = nextUrl;
        setLoadedShirtImage(img);
        commitConfig((prev) => ({
          ...prev,
          propMode: 'shirtSync',
          shirtPreset: 'custom',
          customShirtUrl: nextUrl,
          customShirtName: file.name,
        }));
      };
      img.onerror = () => {
        URL.revokeObjectURL(nextUrl);
        setUploadError('Could not decode that image file.');
      };
      img.src = nextUrl;
    },
    [commitConfig]
  );

  useEffect(() => {
    return () => {
      if (activeObjectUrlRef.current) {
        URL.revokeObjectURL(activeObjectUrlRef.current);
      }
    };
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select') return;

      if ((e.metaKey || e.ctrlKey) && !e.altKey) {
        const lower = e.key.toLowerCase();
        if (lower === 'z' && !e.shiftKey) {
          e.preventDefault();
          handleUndo();
          return;
        }
        if ((lower === 'z' && e.shiftKey) || lower === 'y') {
          e.preventDefault();
          handleRedo();
          return;
        }
      }

      if (e.key === 'h' || e.key === 'H') {
        setDockCollapsed((prev) => !prev);
      } else if (e.code === 'Space') {
        e.preventDefault();
        viewportRef.current?.kickPhysics();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleRedo, handleUndo]);

  const handleSnapshot = () => {
    const dataUrl = viewportRef.current?.captureSnapshot();
    if (!dataUrl) return;
    const anchor = document.createElement('a');
    anchor.href = dataUrl;
    anchor.download = `proprig-3d-${config.rigType}-${config.propMode}.png`;
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
    setSnapshotSaved(true);
    window.setTimeout(() => setSnapshotSaved(false), 1800);
  };

  const handleResetDefaults = () => {
    commitConfig(() => DEFAULT_STUDIO_CONFIG);
    setLoadedShirtImage(null);
    setActivePresetId(null);
    setUploadError(null);
    if (activeObjectUrlRef.current) {
      URL.revokeObjectURL(activeObjectUrlRef.current);
      activeObjectUrlRef.current = null;
    }
    viewportRef.current?.resetPhysics();
  };

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-[#e8edf3] text-slate-900">
      {/* Full-screen 3D WebGL Viewport */}
      <StudioViewport
        ref={viewportRef}
        config={config}
        loadedShirtImage={loadedShirtImage}
        robloxImages={robloxImages}
        robloxMeshes={robloxMeshes}
        robloxBodyBundle={robloxBodyBundle}
        robloxObjModel={robloxObjModel}
        onDropImageFile={handleLoadShirtFile}
      />

      {/* Clean Single-Row Top Bar */}
      <header
        ref={headerRef}
        className="fixed top-2.5 left-1/2 -translate-x-1/2 z-20 w-[min(640px,94vw)] pointer-events-none"
      >
        <div className="pointer-events-auto flex items-center justify-between gap-2 px-3 py-1.5 bg-white border border-slate-200 rounded-lg shadow-sm">
          <div className="flex items-center gap-2 min-w-0">
            <span
              style={{ fontFamily: '"Outfit", "Plus Jakarta Sans", sans-serif' }}
              className="text-xs font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
            >
              PropRig 3D
            </span>
            <div className="hidden sm:flex items-center gap-1.5 text-[11px] text-slate-500 tabular-nums truncate">
              <span>
                {config.robloxAvatar
                  ? `@${config.robloxAvatar.user.username}`
                  : config.bodyType === 'woman'
                    ? 'Woman'
                    : config.bodyType === 'womanBlocky'
                      ? 'Woman Blocky'
                      : config.bodyType === 'man'
                        ? 'Man'
                        : 'Blocky'}{' '}
                · {config.rigType.toUpperCase()}
              </span>
              <span aria-hidden="true">·</span>
              <span>
                {config.showChest
                  ? CHEST_PRESETS.find((p) => p.id === config.chestPreset)?.label ?? 'Custom'
                  : 'Chest Off'}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setRobloxOpen((prev) => !prev)}
              aria-expanded={robloxOpen}
              title="Import a Roblox avatar by username"
              className={`inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                robloxOpen || config.robloxAvatar
                  ? 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100'
                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
              }`}
            >
              <UserRound className="w-3 h-3" />
              <span>
                {config.robloxAvatar ? `@${config.robloxAvatar.user.username}` : 'Roblox'}
              </span>
            </button>

            <button
              type="button"
              onClick={handleUndo}
              disabled={!canUndo}
              title={`Undo (Ctrl+Z)${canUndo ? ` · ${history.past.length} step${history.past.length === 1 ? '' : 's'}` : ''}`}
              aria-label="Undo configuration change"
              className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <Undo2 className="w-3 h-3" />
              <span className="hidden sm:inline">Undo</span>
            </button>

            <button
              type="button"
              onClick={handleRedo}
              disabled={!canRedo}
              title={`Redo (Ctrl+Shift+Z)${canRedo ? ` · ${history.future.length} step${history.future.length === 1 ? '' : 's'}` : ''}`}
              aria-label="Redo configuration change"
              className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <Redo2 className="w-3 h-3" />
              <span className="hidden sm:inline">Redo</span>
            </button>

            <button
              type="button"
              onClick={handleSnapshot}
              className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium text-white bg-emerald-700 hover:bg-emerald-800 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {snapshotSaved ? (
                <Check className="w-3 h-3" />
              ) : (
                <Camera className="w-3 h-3" />
              )}
              <span>{snapshotSaved ? 'Saved' : 'Snap'}</span>
            </button>
          </div>
        </div>

        {uploadError && (
          <div className="pointer-events-auto mt-1.5 mx-auto max-w-sm px-3 py-1.5 bg-white border border-rose-200 rounded-md text-[11px] text-rose-700 text-center shadow-sm">
            {uploadError}
          </div>
        )}
        <RobloxAvatarLookup
          isOpen={robloxOpen}
          onClose={() => setRobloxOpen(false)}
          activeProfile={config.robloxAvatar}
          onApplyAvatar={handleApplyRobloxAvatar}
          onClearAvatar={handleClearRobloxAvatar}
        />
      </header>

      {/* Hidden File Input for Shirt PNG / 585x559 UV Templates */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) handleLoadShirtFile(file);
          e.target.value = '';
        }}
      />

      {/* Collapsible Bottom Control Dock */}
      <ControlDock
        config={config}
        loadedShirtImage={loadedShirtImage}
        robloxImages={robloxImages}
        savedPresets={savedPresets}
        activePresetId={activePresetId}
        collapsed={dockCollapsed}
        onToggleCollapse={() => setDockCollapsed((prev) => !prev)}
        onUpdate={updateConfig}
        onBatchUpdate={batchUpdateConfig}
        onApplyChestPreset={applyChestPreset}
        onSavePreset={handleSavePreset}
        onLoadPreset={handleLoadPreset}
        onOverwritePreset={handleOverwritePreset}
        onDeletePreset={handleDeletePreset}
        onRandomizePose={handleRandomizePose}
        onUploadClick={() => fileInputRef.current?.click()}
        onKickPhysics={() => viewportRef.current?.kickPhysics()}
        onResetDefaults={handleResetDefaults}
      />
    </div>
  );
}
