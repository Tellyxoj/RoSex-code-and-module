import { useCallback, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import {
  Camera,
  Check,
  Globe,
  MessageSquare,
  Redo2,
  RotateCcw,
  Settings,
  Shirt,
  Undo2,
  UserRound,
  Zap,
} from 'lucide-react';
import { ControlDock } from './components/ControlDock';
import { StudioViewport, StudioViewportHandle } from './components/StudioViewport';
import { RobloxAvatarLookup } from './components/RobloxAvatarLookup';
import { MobileControls } from './components/MobileControls';
import { SettingsModal } from './components/SettingsModal';
import { WorldSkyPopover } from './components/WorldSkyPopover';
import { ParkChatBox } from './components/ParkChatBox';
import {
  ChatMessage,
  CHEST_PRESETS,
  ChestPresetId,
  DEFAULT_GAME_SETTINGS,
  DEFAULT_STUDIO_CONFIG,
  GameSettings,
  PlayerInputState,
  RobloxAvatarProfile,
  RobloxBodyBundle,
  sanitizeGameSettings,
  sanitizeStudioConfig,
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
import { playUiClick, playVoiceChime, unlockAudio } from './utils/soundEngine';

const PRESETS_STORAGE_KEY = 'proprig3d.savedPresets.v1';
const SETTINGS_STORAGE_KEY = 'proprig3d.gameSettings.v1';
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

const MILD_FILTER_WORDS = ['damn', 'hell', 'crap', 'fuck', 'shit', 'bitch', 'asshole'];

function filterChatText(text: string, enabled: boolean): string {
  if (!enabled) return text;
  let out = text;
  for (const word of MILD_FILTER_WORDS) {
    const re = new RegExp(`\\b${word}\\b`, 'gi');
    out = out.replace(re, '*'.repeat(word.length));
  }
  return out;
}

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

function loadSavedGameSettings(): GameSettings {
  try {
    const raw = window.localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return DEFAULT_GAME_SETTINGS;
    return sanitizeGameSettings(JSON.parse(raw));
  } catch {
    return DEFAULT_GAME_SETTINGS;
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

  const [gameSettings, setGameSettings] = useState<GameSettings>(loadSavedGameSettings);
  const [savedPresets, setSavedPresets] = useState<SavedConfigPreset[]>(loadSavedPresets);
  const [activePresetId, setActivePresetId] = useState<string | null>(null);
  const [dockCollapsed, setDockCollapsed] = useState(true);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [worldSkyOpen, setWorldSkyOpen] = useState(false);
  const [robloxOpen, setRobloxOpen] = useState(false);
  const [loadedShirtImage, setLoadedShirtImage] = useState<HTMLImageElement | null>(null);
  const [robloxImages, setRobloxImages] = useState<RobloxImageCache>({});
  const [robloxMeshes, setRobloxMeshes] = useState<RobloxMeshCache>({});
  const [robloxBodyBundle, setRobloxBodyBundle] = useState<RobloxBodyBundle | null>(null);
  const [robloxObjModel, setRobloxObjModel] = useState<THREE.Group | null>(null);
  const [snapshotSaved, setSnapshotSaved] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [stats, setStats] = useState<{ fps: number; x: number; y: number; z: number }>({
    fps: 60,
    x: 0,
    y: 0.1,
    z: 0,
  });

  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([
    {
      id: 'sys-welcome',
      sender: 'System',
      text: 'Welcome to Courtyard Park! Walk with WASD/joystick, Space to jump, or open Customize & Settings above.',
      isSystem: true,
      timestamp: Date.now(),
    },
  ]);

  const playerInputRef = useRef<PlayerInputState>({
    moveX: 0,
    moveZ: 0,
    isSprinting: false,
    jumpTriggered: false,
    resetSpawnTriggered: false,
    shiftLock: DEFAULT_GAME_SETTINGS.shiftLock,
  });

  const viewportRef = useRef<StudioViewportHandle | null>(null);
  const headerRef = useRef<HTMLElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const activeObjectUrlRef = useRef<string | null>(null);
  const lastEditMetaRef = useRef<{ key: string; time: number }>({ key: '', time: 0 });

  // Unlock WebAudio on first user gesture
  useEffect(() => {
    const handleGesture = () => unlockAudio();
    window.addEventListener('pointerdown', handleGesture, { once: true });
    window.addEventListener('keydown', handleGesture, { once: true });
    return () => {
      window.removeEventListener('pointerdown', handleGesture);
      window.removeEventListener('keydown', handleGesture);
    };
  }, []);

  // Persist GameSettings
  useEffect(() => {
    try {
      window.localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(gameSettings));
    } catch {
      // Ignore storage quota errors
    }
  }, [gameSettings]);

  // Close top popovers when clicking outside header
  useEffect(() => {
    if (!robloxOpen && !worldSkyOpen) return;
    const onPointerDown = (e: PointerEvent) => {
      if (headerRef.current && !headerRef.current.contains(e.target as Node)) {
        setRobloxOpen(false);
        setWorldSkyOpen(false);
      }
    };
    window.addEventListener('pointerdown', onPointerDown);
    return () => window.removeEventListener('pointerdown', onPointerDown);
  }, [robloxOpen, worldSkyOpen]);

  const updateGameSetting = useCallback(
    <K extends keyof GameSettings>(key: K, value: GameSettings[K]) => {
      setGameSettings((prev) => ({ ...prev, [key]: value }));
    },
    []
  );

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
      customBodyIds.length > 0
        ? loadRobloxBodyBundle({ assetIds: customBodyIds })
        : Promise.resolve(null),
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
      // Ignore storage errors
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
      const merged = sanitizeStudioConfig(found.config);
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

  // Global keyboard shortcuts (Space reserved for jumping in MobileControls)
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
      } else if (e.key === 'g' || e.key === 'G') {
        setSettingsOpen((prev) => !prev);
      } else if (e.key === 'b' || e.key === 'B') {
        viewportRef.current?.kickPhysics();
      } else if (e.key === 'Escape') {
        setSettingsOpen(false);
        setWorldSkyOpen(false);
        setRobloxOpen(false);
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
    anchor.download = `courtyard-park-${config.rigType}.png`;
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

  const handleSendChat = useCallback(
    (rawText: string) => {
      const clean = filterChatText(rawText, gameSettings.profanityFilter);
      const userMsg: ChatMessage = {
        id: `msg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        sender: gameSettings.displayName || 'Player',
        badge: gameSettings.styleBadge,
        text: clean,
        timestamp: Date.now(),
      };
      setChatMessages((prev) => [...prev.slice(-28), userMsg]);
      playVoiceChime(gameSettings);

      if (gameSettings.showOtherPlayers && /\b(hi|hello|hey|park|nice)\b/i.test(clean)) {
        window.setTimeout(() => {
          setChatMessages((prev) => [
            ...prev.slice(-28),
            {
              id: `npc-${Date.now()}`,
              sender: 'Maya',
              badge: 'Stylist',
              text: 'Welcome to the courtyard! Check out the fountain or jump pad!',
              timestamp: Date.now(),
            },
          ]);
        }, 650);
      }
    },
    [gameSettings]
  );

  const handleStatsUpdate = useCallback(
    (fps: number, pos: { x: number; y: number; z: number }) => {
      setStats({ fps, x: pos.x, y: pos.y, z: pos.z });
    },
    []
  );

  const iconBtnClass = (active = false) =>
    `inline-flex items-center justify-center w-8 h-8 rounded-lg border transition-colors cursor-pointer shrink-0 ${
      active
        ? 'bg-pink-500 text-white border-pink-400 shadow-sm'
        : 'bg-[#1c1b2e] text-slate-200 border-[#312f4b] hover:bg-[#272540] hover:text-white'
    }`;

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-[#cbe4f9] text-slate-100">
      {/* Full-screen 3D WebGL Viewport */}
      <StudioViewport
        ref={viewportRef}
        config={config}
        gameSettings={gameSettings}
        loadedShirtImage={loadedShirtImage}
        robloxImages={robloxImages}
        robloxMeshes={robloxMeshes}
        robloxBodyBundle={robloxBodyBundle}
        robloxObjModel={robloxObjModel}
        onDropImageFile={handleLoadShirtFile}
        playerInputRef={playerInputRef}
        onStatsUpdate={handleStatsUpdate}
      />

      {/* Top-Left Compact Park Chat */}
      <ParkChatBox
        visible={gameSettings.showChat}
        chatEnabled={gameSettings.chatEnabled}
        messages={chatMessages}
        onSendMessage={handleSendChat}
      />

      {/* Top-Right Optional FPS & Park Coordinates HUD */}
      {gameSettings.showStats && (
        <div className="pointer-events-none fixed top-14 right-3 z-20 px-2.5 py-1.5 rounded-lg bg-[#141322]/90 border border-[#2d2b44] text-[10px] font-mono text-slate-200 shadow-md">
          <div>
            <span className="text-pink-300 font-bold">{stats.fps}</span> FPS · X:{' '}
            {stats.x.toFixed(1)} Y: {stats.y.toFixed(1)} Z: {stats.z.toFixed(1)}
          </div>
        </div>
      )}

      {/* Clean Top Bar: Icon Cluster + Quick Actions */}
      <header
        ref={headerRef}
        className="fixed top-2.5 left-1/2 -translate-x-1/2 z-30 w-[min(700px,96vw)] pointer-events-none"
      >
        <div className="pointer-events-auto flex items-center justify-between gap-1.5 px-2.5 py-1.5 bg-[#141322]/95 border border-[#2d2b44] rounded-xl shadow-xl">
          {/* Left Game Utility Icon Buttons */}
          <div className="flex items-center gap-1.5 overflow-x-auto">
            <button
              type="button"
              onClick={() => {
                updateGameSetting('showChat', !gameSettings.showChat);
                playUiClick(gameSettings);
              }}
              title="Toggle Park Chat"
              aria-label="Toggle Park Chat"
              className={iconBtnClass(gameSettings.showChat)}
            >
              <MessageSquare className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => {
                setWorldSkyOpen(false);
                setRobloxOpen(false);
                setSettingsOpen((prev) => !prev);
                playUiClick(gameSettings);
              }}
              title="Settings (G)"
              aria-label="Open Settings"
              className={iconBtnClass(settingsOpen)}
            >
              <Settings className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => {
                setRobloxOpen(false);
                setWorldSkyOpen((prev) => !prev);
                playUiClick(gameSettings);
              }}
              title="Sky, Time of Day & Weather"
              aria-label="Sky and Weather"
              className={iconBtnClass(worldSkyOpen)}
            >
              <Globe className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => {
                setDockCollapsed((prev) => !prev);
                playUiClick(gameSettings);
              }}
              title="Customize Avatar & Outfits (H)"
              aria-label="Customize Avatar"
              className={iconBtnClass(!dockCollapsed)}
            >
              <Shirt className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => {
                setWorldSkyOpen(false);
                setRobloxOpen((prev) => !prev);
                playUiClick(gameSettings);
              }}
              title="Import Roblox Avatar"
              aria-label="Import Roblox Avatar"
              className={`inline-flex items-center gap-1 h-8 px-2.5 text-[11px] font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                robloxOpen || config.robloxAvatar
                  ? 'bg-pink-500 text-white border-pink-400'
                  : 'bg-[#1c1b2e] text-slate-200 border-[#312f4b] hover:bg-[#272540]'
              }`}
            >
              <UserRound className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">
                {config.robloxAvatar ? `@${config.robloxAvatar.user.username}` : 'Roblox'}
              </span>
            </button>
          </div>

          {/* Right Action Cluster */}
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => viewportRef.current?.resetPlayerToSpawn()}
              title="Respawn at Plaza (R)"
              aria-label="Respawn at Plaza"
              className={iconBtnClass(false)}
            >
              <RotateCcw className="w-3.5 h-3.5 text-sky-400" />
            </button>

            <button
              type="button"
              onClick={() => viewportRef.current?.kickPhysics()}
              title="Bounce Physics (B)"
              className="hidden sm:inline-flex items-center gap-1 h-8 px-2.5 text-[11px] font-medium text-white bg-[#1c1b2e] hover:bg-[#272540] border border-[#312f4b] rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              <Zap className="w-3.5 h-3.5 text-amber-400" />
              <span>Bounce</span>
            </button>

            <button
              type="button"
              onClick={handleUndo}
              disabled={!canUndo}
              title="Undo (Ctrl+Z)"
              aria-label="Undo configuration change"
              className="inline-flex items-center justify-center w-8 h-8 text-slate-200 bg-[#1c1b2e] border border-[#312f4b] rounded-lg hover:bg-[#272540] transition-colors cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
            >
              <Undo2 className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              onClick={handleRedo}
              disabled={!canRedo}
              title="Redo (Ctrl+Shift+Z)"
              aria-label="Redo configuration change"
              className="inline-flex items-center justify-center w-8 h-8 text-slate-200 bg-[#1c1b2e] border border-[#312f4b] rounded-lg hover:bg-[#272540] transition-colors cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
            >
              <Redo2 className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              onClick={handleSnapshot}
              className="inline-flex items-center gap-1 h-8 px-2.5 text-[11px] font-semibold text-white bg-emerald-600 hover:bg-emerald-500 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {snapshotSaved ? (
                <Check className="w-3.5 h-3.5" />
              ) : (
                <Camera className="w-3.5 h-3.5" />
              )}
              <span>{snapshotSaved ? 'Saved' : 'Snap'}</span>
            </button>
          </div>
        </div>

        {uploadError && (
          <div className="pointer-events-auto mt-1.5 mx-auto max-w-sm px-3 py-1.5 bg-[#161524] border border-rose-500/50 rounded-md text-[11px] text-rose-300 text-center shadow-md">
            {uploadError}
          </div>
        )}

        <WorldSkyPopover
          isOpen={worldSkyOpen}
          settings={gameSettings}
          onUpdate={updateGameSetting}
        />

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

      {/* Mobile & Desktop Player Movement Controls */}
      {config.showBaseplate && (
        <MobileControls
          inputRef={playerInputRef}
          settings={gameSettings}
          onResetSpawn={() => viewportRef.current?.resetPlayerToSpawn()}
          onToggleShiftLock={() =>
            updateGameSetting('shiftLock', !gameSettings.shiftLock)
          }
        />
      )}

      {/* Gear Settings Modal */}
      <SettingsModal
        isOpen={settingsOpen}
        settings={gameSettings}
        onUpdate={updateGameSetting}
        onResetSettings={() => setGameSettings(DEFAULT_GAME_SETTINGS)}
        onClose={() => setSettingsOpen(false)}
        onOpenAvatarDock={() => setDockCollapsed(false)}
        onOpenRobloxImport={() => setRobloxOpen(true)}
        onRespawn={() => viewportRef.current?.resetPlayerToSpawn()}
        onResetAvatar={handleResetDefaults}
      />

      {/* Collapsible Bottom Customization Dock */}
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
