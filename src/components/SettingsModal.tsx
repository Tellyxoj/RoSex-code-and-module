import { useMemo, useState } from 'react';
import {
  Eye,
  Gamepad2,
  Keyboard,
  Monitor,
  Palette,
  Search,
  Sliders,
  Sparkles,
  User,
  Volume2,
  X,
} from 'lucide-react';
import {
  ChatAvatarMode,
  DEFAULT_GAME_SETTINGS,
  GameSettings,
  IdentityTag,
  MobileControlsMode,
  MovementKeysMode,
  OutlineMode,
  RenderScaleMode,
  StyleBadge,
  TimeOfDay,
  VoiceStyle,
  WalkStyle,
  WeatherMode,
} from '../types/studio';
import { playUiClick, playVoiceChime } from '../utils/soundEngine';

type SettingsTab =
  | 'you'
  | 'privacy'
  | 'controls'
  | 'keys'
  | 'sound'
  | 'graphics'
  | 'look'
  | 'interface'
  | 'avatar';

interface SettingsModalProps {
  isOpen: boolean;
  settings: GameSettings;
  onUpdate: <K extends keyof GameSettings>(key: K, value: GameSettings[K]) => void;
  onResetSettings: () => void;
  onClose: () => void;
  onOpenAvatarDock: () => void;
  onOpenRobloxImport: () => void;
  onRespawn: () => void;
  onResetAvatar: () => void;
}

const OUTLINE_SWATCHES = ['#ec4899', '#38bdf8', '#10b981', '#a855f7', '#f59e0b', '#f8fafc'];

const TABS: Array<{ id: SettingsTab; label: string; icon: typeof User }> = [
  { id: 'you', label: 'You', icon: User },
  { id: 'privacy', label: 'Privacy', icon: Eye },
  { id: 'controls', label: 'Controls', icon: Sliders },
  { id: 'keys', label: 'Keys', icon: Keyboard },
  { id: 'sound', label: 'Sound', icon: Volume2 },
  { id: 'graphics', label: 'Graphics & FPS', icon: Monitor },
  { id: 'look', label: 'Look & Effects', icon: Palette },
  { id: 'interface', label: 'Interface', icon: Gamepad2 },
  { id: 'avatar', label: 'Avatar', icon: Sparkles },
];

export function SettingsModal({
  isOpen,
  settings,
  onUpdate,
  onResetSettings,
  onClose,
  onOpenAvatarDock,
  onOpenRobloxImport,
  onRespawn,
  onResetAvatar,
}: SettingsModalProps) {
  const [activeTab, setActiveTab] = useState<SettingsTab>('you');
  const [searchQuery, setSearchQuery] = useState('');

  const updateAndClick = <K extends keyof GameSettings>(key: K, value: GameSettings[K]) => {
    onUpdate(key, value);
    playUiClick({ ...settings, [key]: value });
  };

  const searchMatches = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return null;
    const index: Array<{ tab: SettingsTab; title: string; keywords: string }> = [
      { tab: 'you', title: 'Identity & Display Name', keywords: 'you name identity tag female male non-binary' },
      { tab: 'you', title: 'Style Badge & Chat Picture', keywords: 'badge chat picture face roblox' },
      { tab: 'you', title: 'Walk Style & Voice Pitch', keywords: 'walk gait stride voice pitch chime' },
      { tab: 'privacy', title: 'Park Visitors & Nametags', keywords: 'privacy visitors npc players nametag overhead' },
      { tab: 'privacy', title: 'Park Chat & Safe Filter', keywords: 'privacy chat profanity filter' },
      { tab: 'controls', title: 'Walk Speed & Sprint Multiplier', keywords: 'controls walk speed sprint fast' },
      { tab: 'controls', title: 'Camera Sensitivity, Distance & Shift Lock', keywords: 'camera sensitivity distance zoom shift lock auto jump' },
      { tab: 'keys', title: 'Movement Keys & Shortcuts', keywords: 'keys wasd arrows space jump bindings' },
      { tab: 'sound', title: 'Volume, Footsteps & Weather Audio', keywords: 'sound volume sfx footsteps ui weather rain' },
      { tab: 'graphics', title: 'Frame Rate (FPS) & Render Scale', keywords: 'fps graphics 30 60 uncapped render scale resolution' },
      { tab: 'graphics', title: 'Dynamic Shadows, AO & Weather Particles', keywords: 'shadows ambient occlusion gtao particles weather' },
      { tab: 'look', title: 'Avatar Outline Mode, Color & Thickness', keywords: 'outline color black thickness brightness look effects' },
      { tab: 'look', title: 'World Time of Day & Weather', keywords: 'sky day night sunset morning rain snow storm fog' },
      { tab: 'interface', title: 'Touch Controls, Chat Box, FPS & Key Hints', keywords: 'interface mobile touch joystick hud stats coords' },
      { tab: 'avatar', title: 'Customize Avatar, Respawn & Reset', keywords: 'avatar outfit body roblox import reset respawn' },
    ];
    return index.filter(
      (item) => item.title.toLowerCase().includes(q) || item.keywords.includes(q)
    );
  }, [searchQuery]);

  if (!isOpen) return null;

  const pillBtn = (active: boolean) =>
    `px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
      active
        ? 'bg-pink-500 text-white border-pink-400 shadow-sm'
        : 'bg-[#211f35] text-slate-300 border-[#312e4b] hover:bg-[#2a2842] hover:text-white'
    }`;

  const toggleRow = (
    label: string,
    hint: string,
    checked: boolean,
    onChange: (next: boolean) => void
  ) => (
    <div className="flex items-center justify-between gap-4 py-2.5 border-b border-[#26243d] last:border-b-0">
      <div>
        <div className="text-xs font-semibold text-slate-100">{label}</div>
        <div className="text-[11px] text-slate-400">{hint}</div>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`relative w-10 h-5.5 rounded-full transition-colors cursor-pointer shrink-0 ${
          checked ? 'bg-pink-500' : 'bg-[#2c2a44]'
        }`}
      >
        <span
          className={`absolute top-0.5 left-0.5 w-4.5 h-4.5 rounded-full bg-white transition-transform ${
            checked ? 'translate-x-4.5' : 'translate-x-0'
          }`}
        />
      </button>
    </div>
  );

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-3 sm:p-6 bg-black/55"
      onPointerDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-label="Settings"
        className="w-[min(780px,96vw)] h-[min(560px,88vh)] bg-[#161524] border border-[#2d2b44] text-slate-100 rounded-2xl shadow-2xl flex flex-col overflow-hidden"
      >
        {/* Top Header + Search */}
        <div className="px-4 py-3 border-b border-[#292740] flex items-center gap-3 bg-[#12111e]">
          <h2 className="text-sm font-bold tracking-tight text-white shrink-0">Settings</h2>
          <div className="relative flex-1">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search settings (fps, camera, chat, outlines, walk...)"
              className="w-full pl-8 pr-3 py-1.5 text-xs bg-[#211f35] border border-[#322f4d] rounded-lg text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-pink-400"
            />
          </div>
          <button
            type="button"
            onClick={() => {
              onResetSettings();
              playUiClick(DEFAULT_GAME_SETTINGS);
            }}
            className="hidden sm:inline-flex px-2.5 py-1.5 text-[11px] font-medium text-slate-300 bg-[#211f35] hover:bg-[#2c2944] border border-[#322f4d] rounded-lg cursor-pointer"
          >
            Reset Defaults
          </button>
          <button
            type="button"
            aria-label="Close Settings"
            onClick={onClose}
            className="w-7 h-7 rounded-lg bg-[#211f35] hover:bg-[#2d2a47] border border-[#322f4d] flex items-center justify-center text-slate-300 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body: Sidebar + Content */}
        <div className="flex-1 min-h-0 flex flex-col sm:flex-row">
          {/* Left Tab Sidebar */}
          <nav className="sm:w-48 shrink-0 border-b sm:border-b-0 sm:border-r border-[#292740] bg-[#131220] p-2 flex sm:flex-col gap-1 overflow-x-auto sm:overflow-y-auto">
            {TABS.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id && !searchMatches;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setActiveTab(tab.id);
                    playUiClick(settings);
                  }}
                  className={`flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    isActive
                      ? 'bg-pink-500 text-white shadow-sm'
                      : 'text-slate-300 hover:bg-[#211f35] hover:text-white'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Right Content Pane */}
          <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-5 space-y-5">
            {searchMatches ? (
              <div className="space-y-3">
                <div className="text-xs font-semibold text-slate-300">
                  Search results for &ldquo;{searchQuery}&rdquo; ({searchMatches.length})
                </div>
                {searchMatches.length === 0 ? (
                  <p className="text-xs text-slate-400">
                    No matching settings found. Try &ldquo;fps&rdquo;, &ldquo;walk&rdquo;, &ldquo;outline&rdquo;, or &ldquo;chat&rdquo;.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 gap-2">
                    {searchMatches.map((m) => (
                      <button
                        key={m.title}
                        type="button"
                        onClick={() => {
                          setActiveTab(m.tab);
                          setSearchQuery('');
                        }}
                        className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-[#211f35] hover:bg-[#2a2744] border border-[#322f4d] text-left cursor-pointer"
                      >
                        <span className="text-xs font-semibold text-white">{m.title}</span>
                        <span className="text-[10px] font-medium px-2 py-0.5 rounded bg-pink-500/20 text-pink-300 uppercase">
                          {TABS.find((t) => t.id === m.tab)?.label}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <>
                {activeTab === 'you' && (
                  <div className="space-y-4">
                    <div>
                      <h3 className="text-sm font-bold text-white">How others see you</h3>
                      <p className="text-[11px] text-slate-400">
                        Shown above your avatar and in Park Chat. Applied immediately.
                      </p>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <label className="space-y-1">
                        <span className="text-[11px] font-medium text-slate-300">Display Name</span>
                        <input
                          type="text"
                          maxLength={20}
                          value={settings.displayName}
                          onChange={(e) => onUpdate('displayName', e.target.value)}
                          className="w-full px-3 py-1.5 text-xs bg-[#211f35] border border-[#322f4d] rounded-lg text-white focus:outline-none focus:border-pink-400"
                        />
                      </label>

                      <div className="space-y-1">
                        <span className="text-[11px] font-medium text-slate-300">Identity</span>
                        <div className="flex flex-wrap gap-1.5">
                          {(['Female', 'Male', 'Non-Binary', 'Other'] as IdentityTag[]).map((tag) => (
                            <button
                              key={tag}
                              type="button"
                              onClick={() => updateAndClick('identityTag', tag)}
                              className={pillBtn(settings.identityTag === tag)}
                            >
                              {tag}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <span className="text-[11px] font-medium text-slate-300">Style Badge</span>
                      <div className="flex flex-wrap gap-1.5">
                        {(['Explorer', 'Creator', 'Chill', 'Social', 'Stylist'] as StyleBadge[]).map(
                          (badge) => (
                            <button
                              key={badge}
                              type="button"
                              onClick={() => updateAndClick('styleBadge', badge)}
                              className={pillBtn(settings.styleBadge === badge)}
                            >
                              {badge}
                            </button>
                          )
                        )}
                      </div>
                    </div>

                    {toggleRow(
                      'Show Identity Tag in World',
                      'Display your badge & tag under your overhead park nametag',
                      settings.showTagInWorld,
                      (v) => updateAndClick('showTagInWorld', v)
                    )}

                    <div className="space-y-1.5 pt-1">
                      <span className="text-[11px] font-medium text-slate-300">Chat Picture</span>
                      <div className="flex gap-2">
                        {(
                          [
                            ['robloxFace', 'Roblox Face'],
                            ['profileBadge', 'Profile Badge'],
                          ] as Array<[ChatAvatarMode, string]>
                        ).map(([id, label]) => (
                          <button
                            key={id}
                            type="button"
                            onClick={() => updateAndClick('chatAvatarMode', id)}
                            className={pillBtn(settings.chatAvatarMode === id)}
                          >
                            {label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="space-y-1.5 pt-1">
                      <span className="text-[11px] font-medium text-slate-300">Walk Style</span>
                      <div className="flex flex-wrap gap-1.5">
                        {(
                          [
                            ['classic', 'Classic'],
                            ['walk1', 'Runway'],
                            ['walk2', 'Athletic'],
                            ['walk3', 'Relaxed'],
                            ['walk4', 'Energetic'],
                          ] as Array<[WalkStyle, string]>
                        ).map(([id, label]) => (
                          <button
                            key={id}
                            type="button"
                            onClick={() => updateAndClick('walkStyle', id)}
                            className={pillBtn(settings.walkStyle === id)}
                          >
                            {label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="space-y-2 pt-2 border-t border-[#26243d]">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-medium text-slate-300">Voice & Chime</span>
                        <button
                          type="button"
                          onClick={() => playVoiceChime(settings)}
                          className="px-2.5 py-1 text-[11px] font-medium bg-[#211f35] hover:bg-[#2c2946] border border-[#322f4d] rounded-md text-pink-300 cursor-pointer"
                        >
                          Test Sound
                        </button>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {(
                          [
                            ['auto', 'Auto'],
                            ['classic', 'Classic'],
                            ['soft', 'Soft'],
                            ['bright', 'Bright'],
                            ['deep', 'Deep'],
                            ['silent', 'Silent'],
                          ] as Array<[VoiceStyle, string]>
                        ).map(([id, label]) => (
                          <button
                            key={id}
                            type="button"
                            onClick={() => updateAndClick('voiceStyle', id)}
                            className={pillBtn(settings.voiceStyle === id)}
                          >
                            {label}
                          </button>
                        ))}
                      </div>
                      <div className="pt-1">
                        <div className="flex justify-between text-[11px] text-slate-300 mb-1">
                          <span>Voice Pitch</span>
                          <span className="font-mono">{settings.voicePitch.toFixed(2)}×</span>
                        </div>
                        <input
                          type="range"
                          min={0.65}
                          max={1.45}
                          step={0.05}
                          value={settings.voicePitch}
                          onChange={(e) => onUpdate('voicePitch', parseFloat(e.target.value))}
                          className="w-full accent-pink-500 cursor-pointer"
                        />
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-2 pt-2 border-t border-[#26243d]">
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onOpenAvatarDock();
                        }}
                        className="px-3 py-1.5 text-xs font-semibold bg-pink-500 hover:bg-pink-600 text-white rounded-lg cursor-pointer"
                      >
                        Customize Avatar
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onOpenRobloxImport();
                        }}
                        className="px-3 py-1.5 text-xs font-medium bg-[#211f35] hover:bg-[#2c2946] border border-[#322f4d] text-slate-200 rounded-lg cursor-pointer"
                      >
                        Import Roblox Avatar
                      </button>
                      <button
                        type="button"
                        onClick={onRespawn}
                        className="px-3 py-1.5 text-xs font-medium bg-[#211f35] hover:bg-[#2c2946] border border-[#322f4d] text-slate-200 rounded-lg cursor-pointer"
                      >
                        Respawn at Plaza
                      </button>
                    </div>
                  </div>
                )}

                {activeTab === 'privacy' && (
                  <div className="space-y-2">
                    <h3 className="text-sm font-bold text-white mb-2">Privacy & Social</h3>
                    {toggleRow(
                      'Show Other Park Visitors',
                      'Display friendly animated visitors strolling through the courtyard park',
                      settings.showOtherPlayers,
                      (v) => updateAndClick('showOtherPlayers', v)
                    )}
                    {toggleRow(
                      'Show Overhead Nametags',
                      'Render floating nameplates above your avatar and park visitors',
                      settings.showNametags,
                      (v) => updateAndClick('showNametags', v)
                    )}
                    {toggleRow(
                      'Enable Park Chat',
                      'Allow reading and sending messages in the Courtyard Park chat box',
                      settings.chatEnabled,
                      (v) => updateAndClick('chatEnabled', v)
                    )}
                    {toggleRow(
                      'Safe Chat Filter',
                      'Automatically mask harsh language in park chat messages',
                      settings.profanityFilter,
                      (v) => updateAndClick('profanityFilter', v)
                    )}
                  </div>
                )}

                {activeTab === 'controls' && (
                  <div className="space-y-4">
                    <h3 className="text-sm font-bold text-white">Movement & Camera Controls</h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <div className="flex justify-between text-xs text-slate-200 mb-1">
                          <span>Walk Speed</span>
                          <span className="font-mono text-pink-300">{settings.walkSpeed} u/s</span>
                        </div>
                        <input
                          type="range"
                          min={6}
                          max={22}
                          step={1}
                          value={settings.walkSpeed}
                          onChange={(e) => onUpdate('walkSpeed', parseFloat(e.target.value))}
                          className="w-full accent-pink-500 cursor-pointer"
                        />
                      </div>
                      <div>
                        <div className="flex justify-between text-xs text-slate-200 mb-1">
                          <span>Sprint Multiplier</span>
                          <span className="font-mono text-pink-300">
                            {settings.sprintMultiplier.toFixed(2)}×
                          </span>
                        </div>
                        <input
                          type="range"
                          min={1.2}
                          max={2.5}
                          step={0.05}
                          value={settings.sprintMultiplier}
                          onChange={(e) => onUpdate('sprintMultiplier', parseFloat(e.target.value))}
                          className="w-full accent-pink-500 cursor-pointer"
                        />
                      </div>
                      <div>
                        <div className="flex justify-between text-xs text-slate-200 mb-1">
                          <span>Camera Sensitivity</span>
                          <span className="font-mono text-pink-300">
                            {settings.cameraSensitivity.toFixed(1)}×
                          </span>
                        </div>
                        <input
                          type="range"
                          min={0.4}
                          max={2.2}
                          step={0.1}
                          value={settings.cameraSensitivity}
                          onChange={(e) => onUpdate('cameraSensitivity', parseFloat(e.target.value))}
                          className="w-full accent-pink-500 cursor-pointer"
                        />
                      </div>
                      <div>
                        <div className="flex justify-between text-xs text-slate-200 mb-1">
                          <span>Camera Max Zoom</span>
                          <span className="font-mono text-pink-300">
                            {settings.cameraDistance.toFixed(1)}m
                          </span>
                        </div>
                        <input
                          type="range"
                          min={5}
                          max={18}
                          step={0.5}
                          value={settings.cameraDistance}
                          onChange={(e) => onUpdate('cameraDistance', parseFloat(e.target.value))}
                          className="w-full accent-pink-500 cursor-pointer"
                        />
                      </div>
                    </div>

                    {toggleRow(
                      'Shift Lock Camera',
                      'Keep character facing forward along camera direction while moving',
                      settings.shiftLock,
                      (v) => updateAndClick('shiftLock', v)
                    )}
                    {toggleRow(
                      'Auto Jump Over Ledges',
                      'Automatically hop onto raised stone steps and garden ledges',
                      settings.autoJump,
                      (v) => updateAndClick('autoJump', v)
                    )}
                  </div>
                )}

                {activeTab === 'keys' && (
                  <div className="space-y-4">
                    <h3 className="text-sm font-bold text-white">Keyboard Bindings</h3>
                    <div className="space-y-1.5">
                      <span className="text-[11px] font-medium text-slate-300">
                        Active Movement Keys
                      </span>
                      <div className="flex flex-wrap gap-2">
                        {(
                          [
                            ['both', 'WASD + Arrow Keys'],
                            ['wasd', 'WASD Only'],
                            ['arrows', 'Arrow Keys Only'],
                          ] as Array<[MovementKeysMode, string]>
                        ).map(([id, label]) => (
                          <button
                            key={id}
                            type="button"
                            onClick={() => updateAndClick('movementKeys', id)}
                            className={pillBtn(settings.movementKeys === id)}
                          >
                            {label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-2">
                      {[
                        ['Move Character', 'W A S D / Arrows'],
                        ['Jump', 'Space'],
                        ['Sprint', 'Left / Right Shift'],
                        ['Respawn at Plaza', 'R'],
                        ['Trigger Physics Bounce', 'B'],
                        ['Toggle Customize Dock', 'H'],
                        ['Open Settings', 'G'],
                        ['Orbit / Zoom Camera', 'Drag / Scroll'],
                      ].map(([action, keyLabel]) => (
                        <div
                          key={action}
                          className="flex items-center justify-between px-3 py-2 rounded-lg bg-[#211f35] border border-[#322f4d]"
                        >
                          <span className="text-xs text-slate-200">{action}</span>
                          <kbd className="px-2 py-0.5 text-[11px] font-mono bg-[#131220] border border-[#3b3859] rounded text-pink-300">
                            {keyLabel}
                          </kbd>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {activeTab === 'sound' && (
                  <div className="space-y-3">
                    <h3 className="text-sm font-bold text-white">Sound & Audio</h3>
                    <div>
                      <div className="flex justify-between text-xs text-slate-200 mb-1">
                        <span>Master Volume</span>
                        <span className="font-mono text-pink-300">
                          {Math.round(settings.masterVolume * 100)}%
                        </span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={1}
                        step={0.05}
                        value={settings.masterVolume}
                        onChange={(e) => onUpdate('masterVolume', parseFloat(e.target.value))}
                        className="w-full accent-pink-500 cursor-pointer"
                      />
                    </div>
                    {toggleRow(
                      'Surface Footsteps & Jump SFX',
                      'Play crisp procedural footsteps matched to grass, stone, and wood decks',
                      settings.sfxFootsteps,
                      (v) => updateAndClick('sfxFootsteps', v)
                    )}
                    {toggleRow(
                      'UI Click Feedback',
                      'Subtle tactile sound when switching settings tabs or toggles',
                      settings.sfxUi,
                      (v) => updateAndClick('sfxUi', v)
                    )}
                    {toggleRow(
                      'Weather Ambience',
                      'Soft ambient rain and wind audio during Rain or Storm weather',
                      settings.ambientAudio,
                      (v) => updateAndClick('ambientAudio', v)
                    )}
                  </div>
                )}

                {activeTab === 'graphics' && (
                  <div className="space-y-4">
                    <h3 className="text-sm font-bold text-white">Graphics & Performance</h3>
                    <div className="space-y-1.5">
                      <span className="text-[11px] font-medium text-slate-300">
                        Frame Rate Target
                      </span>
                      <div className="flex flex-wrap gap-2">
                        {(
                          [
                            [60, '60 FPS'],
                            [30, '30 FPS (Battery)'],
                            [0, 'Uncapped'],
                          ] as Array<[0 | 30 | 60, string]>
                        ).map(([val, label]) => (
                          <button
                            key={val}
                            type="button"
                            onClick={() => updateAndClick('targetFps', val)}
                            className={pillBtn(settings.targetFps === val)}
                          >
                            {label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <span className="text-[11px] font-medium text-slate-300">Render Scale</span>
                      <div className="flex flex-wrap gap-2">
                        {(
                          [
                            ['eco', 'Eco (0.75×)'],
                            ['standard', 'Standard (1.25×)'],
                            ['crisp', 'Crisp (Native HD)'],
                          ] as Array<[RenderScaleMode, string]>
                        ).map(([id, label]) => (
                          <button
                            key={id}
                            type="button"
                            onClick={() => updateAndClick('renderScale', id)}
                            className={pillBtn(settings.renderScale === id)}
                          >
                            {label}
                          </button>
                        ))}
                      </div>
                    </div>

                    {toggleRow(
                      'Dynamic Sun Shadows',
                      'Real-time directional shadows across the park, trees, and avatar',
                      settings.shadows,
                      (v) => updateAndClick('shadows', v)
                    )}
                    {toggleRow(
                      'Ambient Occlusion (GTAO)',
                      'Soft contact shading around limbs, clothing seams, and props',
                      settings.ambientOcclusion,
                      (v) => updateAndClick('ambientOcclusion', v)
                    )}
                    {toggleRow(
                      'Weather Particle Effects',
                      'Render 3D rain streaks and drifting snow particles',
                      settings.weatherEffects,
                      (v) => updateAndClick('weatherEffects', v)
                    )}
                  </div>
                )}

                {activeTab === 'look' && (
                  <div className="space-y-4">
                    <h3 className="text-sm font-bold text-white">Your Outline & World Look</h3>

                    <div className="space-y-2">
                      <span className="text-[11px] font-medium text-slate-300">Your Outline</span>
                      <div className="flex flex-wrap items-center gap-2">
                        {(
                          [
                            ['black', 'Black'],
                            ['color', 'Colour'],
                            ['none', 'None'],
                          ] as Array<[OutlineMode, string]>
                        ).map(([id, label]) => (
                          <button
                            key={id}
                            type="button"
                            onClick={() => updateAndClick('outlineMode', id)}
                            className={pillBtn(settings.outlineMode === id)}
                          >
                            {label}
                          </button>
                        ))}
                      </div>

                      {settings.outlineMode === 'color' && (
                        <div className="flex flex-wrap items-center gap-2 pt-1">
                          {OUTLINE_SWATCHES.map((hex) => (
                            <button
                              key={hex}
                              type="button"
                              aria-label={`Outline color ${hex}`}
                              onClick={() => updateAndClick('outlineColor', hex)}
                              style={{ backgroundColor: hex }}
                              className={`w-6 h-6 rounded-full border-2 cursor-pointer ${
                                settings.outlineColor.toLowerCase() === hex.toLowerCase()
                                  ? 'border-white scale-110'
                                  : 'border-[#322f4d]'
                              }`}
                            />
                          ))}
                          <input
                            type="color"
                            aria-label="Custom Outline Color"
                            value={settings.outlineColor}
                            onChange={(e) => onUpdate('outlineColor', e.target.value)}
                            className="w-7 h-6 p-0 bg-transparent border border-[#322f4d] rounded cursor-pointer"
                          />
                        </div>
                      )}

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                        <div>
                          <div className="flex justify-between text-xs text-slate-200 mb-1">
                            <span>Outline Brightness</span>
                            <span className="font-mono text-pink-300">
                              {Math.round(settings.outlineBrightness * 100)}%
                            </span>
                          </div>
                          <input
                            type="range"
                            min={0.4}
                            max={1.6}
                            step={0.05}
                            disabled={settings.outlineMode === 'none'}
                            value={settings.outlineBrightness}
                            onChange={(e) =>
                              onUpdate('outlineBrightness', parseFloat(e.target.value))
                            }
                            className="w-full accent-pink-500 cursor-pointer disabled:opacity-40"
                          />
                        </div>
                        <div>
                          <div className="flex justify-between text-xs text-slate-200 mb-1">
                            <span>Outline Thickness</span>
                            <span className="font-mono text-pink-300">
                              {settings.outlineThickness}
                            </span>
                          </div>
                          <input
                            type="range"
                            min={1}
                            max={10}
                            step={1}
                            disabled={settings.outlineMode === 'none'}
                            value={settings.outlineThickness}
                            onChange={(e) =>
                              onUpdate('outlineThickness', parseInt(e.target.value, 10))
                            }
                            className="w-full accent-pink-500 cursor-pointer disabled:opacity-40"
                          />
                        </div>
                      </div>
                    </div>

                    <div className="space-y-2 pt-2 border-t border-[#26243d]">
                      <span className="text-[11px] font-medium text-slate-300">Time of Day</span>
                      <div className="flex flex-wrap gap-2">
                        {(
                          [
                            ['morning', 'Morning'],
                            ['day', 'Day'],
                            ['sunset', 'Sunset'],
                            ['night', 'Night'],
                          ] as Array<[TimeOfDay, string]>
                        ).map(([id, label]) => (
                          <button
                            key={id}
                            type="button"
                            onClick={() => updateAndClick('timeOfDay', id)}
                            className={pillBtn(settings.timeOfDay === id)}
                          >
                            {label}
                          </button>
                        ))}
                      </div>
                      {toggleRow(
                        'Automatic Day & Night Cycle',
                        'Continuously transition sky lighting from dawn through starlit night',
                        settings.dayNightCycle,
                        (v) => updateAndClick('dayNightCycle', v)
                      )}
                    </div>

                    <div className="space-y-2 pt-1">
                      <span className="text-[11px] font-medium text-slate-300">Weather</span>
                      <div className="flex flex-wrap gap-2">
                        {(
                          [
                            ['clear', 'Clear'],
                            ['rain', 'Rain'],
                            ['storm', 'Storm'],
                            ['snow', 'Snow'],
                            ['fog', 'Fog'],
                          ] as Array<[WeatherMode, string]>
                        ).map(([id, label]) => (
                          <button
                            key={id}
                            type="button"
                            onClick={() => updateAndClick('weather', id)}
                            className={pillBtn(settings.weather === id)}
                          >
                            {label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                {activeTab === 'interface' && (
                  <div className="space-y-3">
                    <h3 className="text-sm font-bold text-white">Interface & HUD</h3>
                    <div className="space-y-1.5">
                      <span className="text-[11px] font-medium text-slate-300">
                        On-Screen Touch Controls
                      </span>
                      <div className="flex flex-wrap gap-2">
                        {(
                          [
                            ['auto', 'Auto (Touch / Narrow)'],
                            ['on', 'Always Show'],
                            ['off', 'Hidden'],
                          ] as Array<[MobileControlsMode, string]>
                        ).map(([id, label]) => (
                          <button
                            key={id}
                            type="button"
                            onClick={() => updateAndClick('mobileControlsMode', id)}
                            className={pillBtn(settings.mobileControlsMode === id)}
                          >
                            {label}
                          </button>
                        ))}
                      </div>
                    </div>

                    {toggleRow(
                      'Show Park Chat Window',
                      'Keep the top-left courtyard chat panel visible on screen',
                      settings.showChat,
                      (v) => updateAndClick('showChat', v)
                    )}
                    {toggleRow(
                      'Show FPS & Coordinates HUD',
                      'Display live frame rate and park position in the corner',
                      settings.showStats,
                      (v) => updateAndClick('showStats', v)
                    )}
                    {toggleRow(
                      'Show Desktop Key Hints',
                      'Display bottom-left keyboard shortcut hint strip on desktop',
                      settings.showKeyHints,
                      (v) => updateAndClick('showKeyHints', v)
                    )}
                  </div>
                )}

                {activeTab === 'avatar' && (
                  <div className="space-y-4">
                    <div>
                      <h3 className="text-sm font-bold text-white">Avatar & Body Studio</h3>
                      <p className="text-[11px] text-slate-400">
                        Customize outfits, R15/R6 body shape, face, hair, soft-body physics, or load a Roblox account.
                      </p>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onOpenAvatarDock();
                        }}
                        className="p-3.5 rounded-xl bg-pink-500 hover:bg-pink-600 text-left text-white cursor-pointer"
                      >
                        <div className="text-xs font-bold">Open Outfit & Body Dock</div>
                        <div className="text-[11px] text-pink-100 mt-0.5">
                          Edit outfits, faces, hair, soft-body fit & saved setups
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onOpenRobloxImport();
                        }}
                        className="p-3.5 rounded-xl bg-[#211f35] hover:bg-[#2c2946] border border-[#322f4d] text-left cursor-pointer"
                      >
                        <div className="text-xs font-bold text-white">Roblox Avatar Lookup</div>
                        <div className="text-[11px] text-slate-400 mt-0.5">
                          Import clothes, skin tone & accessories by username
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onRespawn();
                          onClose();
                        }}
                        className="p-3.5 rounded-xl bg-[#211f35] hover:bg-[#2c2946] border border-[#322f4d] text-left cursor-pointer"
                      >
                        <div className="text-xs font-bold text-white">Teleport to Spawn Plaza</div>
                        <div className="text-[11px] text-slate-400 mt-0.5">
                          Return your avatar to the central compass pad
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onResetAvatar();
                          onClose();
                        }}
                        className="p-3.5 rounded-xl bg-[#211f35] hover:bg-rose-950/50 border border-[#322f4d] hover:border-rose-500/40 text-left cursor-pointer"
                      >
                        <div className="text-xs font-bold text-rose-300">Reset Avatar Defaults</div>
                        <div className="text-[11px] text-slate-400 mt-0.5">
                          Restore default outfit, body proportions, and physics
                        </div>
                      </button>
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
