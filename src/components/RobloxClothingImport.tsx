import { useState } from 'react';

type OutfitAsset = { id: number; name?: string; assetType?: { id?: number; name?: string } };

export function RobloxClothingImport({ onImport }: { onImport: (file: File) => void }) {
  const [id, setId] = useState('');
  const [assets, setAssets] = useState<OutfitAsset[]>([]);
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);

  async function resolveOutfit() {
    const outfitId = id.trim();
    if (!/^\d+$/.test(outfitId)) { setStatus('Enter a numeric Roblox outfit ID.'); return; }
    setBusy(true); setStatus('Looking up outfit…'); setAssets([]);
    try {
      const response = await fetch(`https://avatar.roblox.com/v1/outfits/${outfitId}/details`);
      if (!response.ok) throw new Error('Roblox did not return this outfit. Check the ID and try again.');
      const data = await response.json();
      const found = (data.assets || []) as OutfitAsset[];
      setAssets(found);
      setStatus(found.length ? 'Outfit found. Choose a classic shirt to import.' : 'No clothing assets were returned for this outfit.');
    } catch (error) {
      setStatus(error instanceof Error ? error.message : 'Could not load outfit. Roblox may block this request from the browser.');
    } finally { setBusy(false); }
  }

  async function importClassicShirt(assetId: number) {
    setBusy(true); setStatus('Loading classic shirt texture…');
    try {
      const response = await fetch(`https://assetdelivery.roblox.com/v1/asset/?id=${assetId}`);
      if (!response.ok) throw new Error('Could not fetch that asset. Check that it is a classic Shirt asset.');
      const xml = await response.text();
      const textureId = xml.match(/<url>\s*https?:\/\/www\.roblox\.com\/asset\/\?id=(\d+)\s*<\/url>/i)?.[1]
        || xml.match(/<url>\s*https?:\/\/assetdelivery\.roblox\.com\/v1\/asset\/?\?id=(\d+)\s*<\/url>/i)?.[1];
      if (!textureId) throw new Error('This is not a classic Shirt asset with a readable texture. Layered clothing and pants are not supported by this renderer.');
      const imageResponse = await fetch(`https://assetdelivery.roblox.com/v1/asset/?id=${textureId}`);
      if (!imageResponse.ok) throw new Error('Roblox did not provide the shirt image.');
      const blob = await imageResponse.blob();
      if (!blob.type.startsWith('image/')) throw new Error('The asset response was not an image.');
      onImport(new File([blob], `roblox-shirt-${assetId}.png`, { type: blob.type }));
      setStatus('Classic shirt texture loaded.');
    } catch (error) {
      setStatus(error instanceof Error ? error.message : 'Import failed. Roblox may block asset requests from the browser.');
    } finally { setBusy(false); }
  }

  return <section className="mt-2 rounded border border-slate-200 bg-slate-50 p-2 space-y-1.5">
    <div className="text-[10px] font-semibold text-slate-700">Roblox clothing IDs</div>
    <div className="flex gap-1">
      <input aria-label="Roblox outfit ID" value={id} onChange={e => setId(e.target.value)} placeholder="Outfit ID or classic shirt ID" className="min-w-0 flex-1 rounded border border-slate-200 bg-white px-2 py-1 text-[10px]" />
      <button type="button" disabled={busy} onClick={resolveOutfit} className="rounded bg-slate-800 px-2 py-1 text-[10px] text-white disabled:opacity-50">Find outfit</button>
    </div>
    <div className="text-[9px] text-slate-500">Outfit IDs list classic clothing items. For a single classic Shirt ID, use “Import shirt ID”.</div>
    <button type="button" disabled={busy || !/^\d+$/.test(id.trim())} onClick={() => importClassicShirt(Number(id.trim()))} className="rounded border border-slate-200 bg-white px-2 py-1 text-[10px] text-slate-700 disabled:opacity-50">Import shirt ID</button>
    {assets.length > 0 && <div className="space-y-1">
      {assets.map(asset => <div key={asset.id} className="flex items-center justify-between gap-2 rounded bg-white px-2 py-1 text-[10px]">
        <span className="min-w-0 truncate">{asset.name || asset.assetType?.name || 'Asset'} · {asset.id}</span>
        <button type="button" disabled={busy || !/shirt/i.test(asset.assetType?.name || '')} onClick={() => importClassicShirt(asset.id)} className="shrink-0 rounded bg-emerald-700 px-2 py-0.5 text-white disabled:opacity-40">Use shirt</button>
      </div>)}
    </div>}
    {status && <p role="status" className="text-[10px] text-slate-600">{status}</p>}
  </section>;
}
