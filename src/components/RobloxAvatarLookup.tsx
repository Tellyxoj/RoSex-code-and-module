import { FormEvent, useState } from 'react';
import { RobloxAvatarProfile } from '../types/studio';
import { getRobloxUrlProxySrc } from '../utils/robloxAssets';

interface RobloxAvatarLookupProps {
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
  activeProfile,
  onApplyAvatar,
  onClearAvatar,
}: RobloxAvatarLookupProps) {
  const [username, setUsername] = useState('');
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);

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
      setStatus(`Applied @${profile.user.username} to 3D rig.`);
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
    <details className="pointer-events-auto mt-1 rounded-md border border-slate-200 bg-white/95 shadow-xs">
      <summary className="flex cursor-pointer items-center justify-between gap-2 px-2.5 py-1 text-[10px] font-medium text-slate-700">
        <span>
          {activeProfile
            ? `Roblox Avatar: @${activeProfile.user.username} (${visibleAssets.length} items)`
            : 'Import Roblox avatar by username'}
        </span>
        {activeProfile && (
          <span className="rounded bg-emerald-50 px-1.5 py-0.5 text-[9px] font-semibold text-emerald-700">
            Active · {activeProfile.model3d ? '3D OBJ' : activeProfile.playerAvatarType}
          </span>
        )}
      </summary>

      <div className="space-y-2 border-t border-slate-100 p-2">
        <form onSubmit={lookup} className="flex gap-1">
          <input
            aria-label="Roblox username"
            value={username}
            onChange={(event) => setUsername(event.target.value)}
            placeholder="Roblox username (e.g. Builderman, Shedletsky)"
            autoCapitalize="none"
            autoComplete="off"
            className="min-w-0 flex-1 rounded border border-slate-200 bg-white px-2 py-1 text-[10px] text-slate-900 focus:border-emerald-700 focus:outline-none"
          />
          <button
            type="submit"
            disabled={busy || !username.trim()}
            className="rounded bg-emerald-700 px-2 py-1 text-[10px] font-medium text-white hover:bg-emerald-800 disabled:opacity-50 cursor-pointer"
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
              className="rounded border border-slate-200 bg-white px-2 py-1 text-[10px] font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              Clear
            </button>
          )}
        </form>

        {status && (
          <p role="status" className="text-[10px] text-slate-600">
            {status}
          </p>
        )}

        {activeProfile && (
          <div className="flex gap-2.5 rounded border border-slate-100 bg-slate-50/70 p-1.5">
            {activeProfile.thumbnail && (
              <img
                src={getRobloxUrlProxySrc(activeProfile.thumbnail) ?? activeProfile.thumbnail}
                alt={`${activeProfile.user.username}'s 2D Roblox preview`}
                className="h-20 w-20 shrink-0 rounded border border-slate-200 bg-white object-contain"
              />
            )}
            <div className="min-w-0 flex-1 space-y-1 text-[10px] text-slate-700">
              <div className="flex flex-wrap items-center justify-between gap-1">
                <div className="truncate font-semibold text-slate-900">
                  {activeProfile.user.displayName} (@{activeProfile.user.username})
                </div>
                <div className="flex items-center gap-0.5" title="Roblox Body Colors">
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

              <div className="text-[9px] text-slate-500">
                ID: {activeProfile.user.id} · {activeProfile.playerAvatarType} ·{' '}
                {visibleAssets.length} equipped assets ·{' '}
                {activeProfile.model3d
                  ? 'Official 3D OBJ+MTL loaded'
                  : '3D Rig + Mesh Reconstruction'}
              </div>

              <div className="max-h-24 space-y-0.5 overflow-y-auto pr-1">
                {visibleAssets.map((asset, index) => {
                  const thumbSrc = getRobloxUrlProxySrc(asset.thumbnailUrl);
                  return (
                    <div
                      key={`${asset.id}-${index}`}
                      className="flex items-center gap-1.5 rounded bg-white px-1.5 py-0.5 text-[9px] border border-slate-100"
                    >
                      {thumbSrc && (
                        <img
                          src={thumbSrc}
                          alt={asset.name}
                          className="h-4 w-4 shrink-0 rounded-xs object-contain"
                        />
                      )}
                      <span className="shrink-0 rounded bg-slate-100 px-1 py-0.2 font-medium text-slate-600">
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
    </details>
  );
}
