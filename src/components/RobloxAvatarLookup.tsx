import { FormEvent, useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { RobloxAvatarProfile } from '../types/studio';
import { getRobloxUrlProxySrc } from '../utils/robloxAssets';

interface RobloxAvatarLookupProps {
  isOpen: boolean;
  onClose: () => void;
  activeProfile: RobloxAvatarProfile | null;
  onApplyAvatar: (profile: RobloxAvatarProfile) => void;
  onClearAvatar: () => void;
}

const CATEGORY_LABELS: Record<string, string> = {
  face: 'Face',
  dynamicHead: 'Head',
  shirt: 'Shirt',
  tshirt: 'T-Shirt',
  pants: 'Pants',
  layeredTop: 'Top',
  layeredBottom: 'Bottom',
  hat: 'Hat',
  hair: 'Hair',
  faceAccessory: 'Face Acc.',
  eyebrowAccessory: 'Brows',
  eyelashAccessory: 'Lashes',
  neckAccessory: 'Neck',
  shoulderAccessory: 'Shoulder',
  frontAccessory: 'Front',
  backAccessory: 'Back',
  waistAccessory: 'Waist',
  gear: 'Gear',
  bodyPart: 'Body',
};

export function RobloxAvatarLookup({
  isOpen,
  onClose,
  activeProfile,
  onApplyAvatar,
  onClearAvatar,
}: RobloxAvatarLookupProps) {
  const [username, setUsername] = useState('');
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (isOpen) {
      inputRef.current?.focus();
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  async function lookup(event: FormEvent) {
    event.preventDefault();
    const value = username.trim();
    if (!value) return;
    setBusy(true);
    setStatus('Loading Roblox avatar, clothes, face & accessories…');
    try {
      const response = await fetch(`/api/roblox-avatar?username=${encodeURIComponent(value)}`);
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Could not load this Roblox avatar.');
      const profile = data as RobloxAvatarProfile;
      onApplyAvatar(profile);
      setStatus(`Applied @${profile.user.username} to the 3D rig.`);
    } catch (error) {
      setStatus(error instanceof Error ? error.message : 'Roblox avatar lookup failed.');
    } finally {
      setBusy(false);
    }
  }

  const visibleAssets = (activeProfile?.assets ?? []).filter(
    (a) => a.category !== 'animation' && a.category !== 'other'
  );

  return (
    <div
      role="dialog"
      aria-label="Import Roblox Avatar"
      className="pointer-events-auto mt-1.5 rounded-lg border border-slate-200 bg-white shadow-lg overflow-hidden"
    >
      <div className="flex items-center justify-between gap-2 px-3 py-2 border-b border-slate-100 bg-slate-50">
        <div className="min-w-0">
          <h2 className="text-[11px] font-semibold text-slate-900">
            Import Roblox Avatar
          </h2>
          <p className="text-[10px] text-slate-500">
            Load an avatar by username with its clothes, face, hair, and accessories.
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close Roblox import"
          className="p-1 text-slate-400 hover:text-slate-700 rounded hover:bg-slate-200/70 transition-colors cursor-pointer shrink-0"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="space-y-2.5 p-3">
        <form onSubmit={lookup} className="flex gap-1.5">
          <input
            ref={inputRef}
            aria-label="Roblox username"
            value={username}
            onChange={(event) => setUsername(event.target.value)}
            placeholder="Enter Roblox username (e.g. Builderman)"
            autoCapitalize="none"
            autoComplete="off"
            className="min-w-0 flex-1 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] text-slate-900 placeholder:text-slate-400 focus:border-emerald-700 focus:outline-none"
          />
          <button
            type="submit"
            disabled={busy || !username.trim()}
            className="rounded-md bg-emerald-700 px-3 py-1.5 text-[11px] font-medium text-white hover:bg-emerald-800 disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
          >
            {busy ? 'Loading…' : 'Load Avatar'}
          </button>
          {activeProfile && (
            <button
              type="button"
              onClick={() => {
                onClearAvatar();
                setStatus('Cleared Roblox avatar.');
              }}
              className="rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer"
            >
              Clear
            </button>
          )}
        </form>

        {status && (
          <p role="status" className="text-[11px] text-slate-600">
            {status}
          </p>
        )}

        {activeProfile && (
          <div className="flex gap-3 rounded-md border border-slate-200 bg-slate-50/70 p-2">
            {activeProfile.thumbnail && (
              <img
                src={getRobloxUrlProxySrc(activeProfile.thumbnail) ?? activeProfile.thumbnail}
                alt={`${activeProfile.user.username}'s 2D Roblox preview`}
                className="h-20 w-20 shrink-0 rounded border border-slate-200 bg-white object-contain"
              />
            )}
            <div className="min-w-0 flex-1 space-y-1.5 text-[11px] text-slate-700">
              <div className="flex flex-wrap items-center justify-between gap-1.5">
                <div className="truncate font-semibold text-slate-900">
                  {activeProfile.user.displayName} (@{activeProfile.user.username})
                </div>
                <div className="flex items-center gap-1" title="Roblox Body Colors">
                  {[
                    activeProfile.bodyColors.headColor,
                    activeProfile.bodyColors.torsoColor,
                    activeProfile.bodyColors.leftArmColor,
                    activeProfile.bodyColors.leftLegColor,
                  ].map((hex, i) => (
                    <span
                      key={`${hex}-${i}`}
                      className="h-2.5 w-2.5 rounded-xs border border-slate-300"
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                </div>
              </div>

              <div className="text-[10px] text-slate-500">
                {activeProfile.playerAvatarType} · {visibleAssets.length} items ·{' '}
                {activeProfile.model3d ? 'Official 3D Model' : '3D Rig Reconstruction'}
              </div>

              <div className="max-h-24 space-y-1 overflow-y-auto pr-1">
                {visibleAssets.map((asset, index) => {
                  const thumbSrc = getRobloxUrlProxySrc(asset.thumbnailUrl);
                  return (
                    <div
                      key={`${asset.id}-${index}`}
                      className="flex items-center gap-1.5 rounded bg-white px-2 py-0.5 text-[10px] border border-slate-100"
                    >
                      {thumbSrc && (
                        <img
                          src={thumbSrc}
                          alt={asset.name}
                          className="h-4 w-4 shrink-0 rounded-xs object-contain"
                        />
                      )}
                      <span className="shrink-0 rounded bg-slate-100 px-1.5 py-0.2 font-medium text-slate-600">
                        {CATEGORY_LABELS[asset.category] ?? asset.assetTypeName}
                      </span>
                      <span className="min-w-0 truncate text-slate-800">{asset.name}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
