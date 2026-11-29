import * as THREE from 'three';
import { MTLLoader } from 'three/examples/jsm/loaders/MTLLoader.js';
import { OBJLoader } from 'three/examples/jsm/loaders/OBJLoader.js';
import {
  BodyType,
  Roblox3DModelDescriptor,
  RobloxAssetCategory,
  RobloxAvatarAsset,
  RobloxAvatarProfile,
  RobloxBodyBundle,
  RobloxBodyPartData,
  StudioConfig,
} from '../types/studio';

export const ACCESSORY_CATEGORIES: RobloxAssetCategory[] = [
  'hat',
  'hair',
  'faceAccessory',
  'eyebrowAccessory',
  'eyelashAccessory',
  'neckAccessory',
  'shoulderAccessory',
  'frontAccessory',
  'backAccessory',
  'waistAccessory',
  'gear',
];

export type RobloxImageCache = Record<string, HTMLImageElement>;

export interface RobloxMeshData {
  positions: number[];
  normals: number[];
  uvs: number[];
  indices: number[];
}

export type RobloxMeshCache = Record<number, RobloxMeshData>;

const inFlightLoads = new Map<string, Promise<HTMLImageElement | null>>();
const completedLoads = new Map<string, HTMLImageElement>();
const inFlightMeshes = new Map<number, Promise<RobloxMeshData | null>>();
const completedMeshes = new Map<number, RobloxMeshData>();
const inFlightBodyBundles = new Map<string, Promise<RobloxBodyBundle | null>>();
const completedBodyBundles = new Map<string, RobloxBodyBundle>();
const inFlight3DModels = new Map<string, Promise<THREE.Group | null>>();
const completed3DModels = new Map<string, THREE.Group>();

export async function loadRobloxAvatar3DModel(
  model3d: Roblox3DModelDescriptor | null | undefined
): Promise<THREE.Group | null> {
  if (!model3d?.objUrl) return null;
  const key = model3d.objUrl;
  const cached = completed3DModels.get(key);
  if (cached) return cached;

  const existing = inFlight3DModels.get(key);
  if (existing) return existing;

  const promise = (async (): Promise<THREE.Group | null> => {
    try {
      const objLoader = new OBJLoader();
      if (model3d.mtlUrl) {
        try {
          const mtlRes = await fetch(model3d.mtlUrl);
          if (mtlRes.ok) {
            const mtlText = await mtlRes.text();
            const mtlLoader = new MTLLoader();
            const materials = mtlLoader.parse(mtlText, '');
            materials.preload();
            objLoader.setMaterials(materials);
          }
        } catch {
          // Continue with OBJ load and fallback texture if MTL fails
        }
      }

      const objRes = await fetch(model3d.objUrl);
      if (!objRes.ok) return null;
      const objText = await objRes.text();
      if (!objText || objText.trim().startsWith('<') || objText.trim().startsWith('{')) {
        return null;
      }

      const group = objLoader.parse(objText);
      let fallbackTex: THREE.Texture | null = null;
      const hasAnyMap = (() => {
        let found = false;
        group.traverse((child) => {
          if (child instanceof THREE.Mesh) {
            const mats = Array.isArray(child.material) ? child.material : [child.material];
            for (const m of mats) {
              if (m && 'map' in m && m.map) {
                found = true;
                m.map.colorSpace = THREE.SRGBColorSpace;
                m.map.needsUpdate = true;
              }
            }
          }
        });
        return found;
      })();

      if (!hasAnyMap && model3d.textureUrls.length > 0) {
        const img = await loadProxiedImage(model3d.textureUrls[0]);
        if (img) {
          fallbackTex = new THREE.Texture(img);
          fallbackTex.colorSpace = THREE.SRGBColorSpace;
          fallbackTex.needsUpdate = true;
        }
      }

      group.traverse((child) => {
        if (child instanceof THREE.Mesh) {
          child.castShadow = true;
          child.receiveShadow = true;
          const mats = Array.isArray(child.material) ? child.material : [child.material];
          for (const m of mats) {
            if (m && m instanceof THREE.MeshStandardMaterial) {
              m.roughness = 0.78;
              m.metalness = 0.04;
              if (!m.map && fallbackTex) {
                m.map = fallbackTex;
                m.needsUpdate = true;
              }
            } else if (m && m instanceof THREE.MeshPhongMaterial) {
              if (!m.map && fallbackTex) {
                m.map = fallbackTex;
                m.needsUpdate = true;
              }
            }
          }
        }
      });

      completed3DModels.set(key, group);
      return group;
    } catch {
      return null;
    } finally {
      inFlight3DModels.delete(key);
    }
  })();

  inFlight3DModels.set(key, promise);
  return promise;
}

export function getRobloxBodyBundleKey(opts: {
  preset?: 'woman' | 'man';
  assetIds?: number[];
}): string | null {
  if (opts.assetIds && opts.assetIds.length > 0) {
    const clean = Array.from(new Set(opts.assetIds.filter((n) => Number.isFinite(n) && n > 0))).sort(
      (a, b) => a - b
    );
    if (clean.length > 0) return `assets:${clean.join(',')}`;
  }
  if (opts.preset === 'woman' || opts.preset === 'man') {
    return `preset:${opts.preset}`;
  }
  return null;
}

export function loadRobloxBodyBundle(opts: {
  preset?: 'woman' | 'man';
  assetIds?: number[];
}): Promise<RobloxBodyBundle | null> {
  const key = getRobloxBodyBundleKey(opts);
  if (!key) return Promise.resolve(null);

  const cached = completedBodyBundles.get(key);
  if (cached) return Promise.resolve(cached);

  const existing = inFlightBodyBundles.get(key);
  if (existing) return existing;

  const query = key.startsWith('assets:')
    ? `assetIds=${encodeURIComponent(key.slice('assets:'.length))}`
    : `preset=${encodeURIComponent(key.slice('preset:'.length))}`;

  const promise = fetch(`/api/roblox-body?${query}`)
    .then(async (res) => {
      if (!res.ok) return null;
      const json = (await res.json()) as {
        parts?: Record<string, RobloxBodyPartData>;
      };
      if (!json?.parts || Object.keys(json.parts).length < 4) return null;
      const bundle: RobloxBodyBundle = { key, parts: json.parts };
      completedBodyBundles.set(key, bundle);
      return bundle;
    })
    .catch(() => null)
    .finally(() => {
      inFlightBodyBundles.delete(key);
    });

  inFlightBodyBundles.set(key, promise);
  return promise;
}

export function getRobloxAssetTextureSrc(asset: RobloxAvatarAsset): string | null {
  if (asset.textureAssetId) {
    return `/api/roblox-image?assetId=${asset.textureAssetId}`;
  }
  if (asset.thumbnailUrl) {
    return `/api/roblox-image?url=${encodeURIComponent(asset.thumbnailUrl)}`;
  }
  return null;
}

export function getRobloxUrlProxySrc(url: string | null | undefined): string | null {
  if (!url) return null;
  return `/api/roblox-image?url=${encodeURIComponent(url)}`;
}

export function loadProxiedImage(src: string): Promise<HTMLImageElement | null> {
  const cached = completedLoads.get(src);
  if (cached) return Promise.resolve(cached);

  const existing = inFlightLoads.get(src);
  if (existing) return existing;

  const promise = new Promise<HTMLImageElement | null>((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      completedLoads.set(src, img);
      inFlightLoads.delete(src);
      resolve(img);
    };
    img.onerror = () => {
      inFlightLoads.delete(src);
      resolve(null);
    };
    img.src = src;
  });

  inFlightLoads.set(src, promise);
  return promise;
}

export function loadRobloxMesh(meshId: number): Promise<RobloxMeshData | null> {
  const cached = completedMeshes.get(meshId);
  if (cached) return Promise.resolve(cached);

  const existing = inFlightMeshes.get(meshId);
  if (existing) return existing;

  const promise = fetch(`/api/roblox-mesh?meshId=${meshId}`)
    .then(async (res) => {
      if (!res.ok) return null;
      const data = (await res.json()) as RobloxMeshData;
      if (
        !data ||
        !Array.isArray(data.positions) ||
        !Array.isArray(data.indices) ||
        data.positions.length === 0
      ) {
        return null;
      }
      completedMeshes.set(meshId, data);
      return data;
    })
    .catch(() => null)
    .finally(() => {
      inFlightMeshes.delete(meshId);
    });

  inFlightMeshes.set(meshId, promise);
  return promise;
}

export function collectProfileImageUrls(profile: RobloxAvatarProfile): string[] {
  const urls = new Set<string>();
  const headshotSrc = getRobloxUrlProxySrc(profile.headshot);
  if (headshotSrc) urls.add(headshotSrc);

  for (const asset of profile.assets) {
    if (asset.textureAssetId) {
      urls.add(`/api/roblox-image?assetId=${asset.textureAssetId}`);
    }
    if (asset.thumbnailUrl) {
      urls.add(`/api/roblox-image?url=${encodeURIComponent(asset.thumbnailUrl)}`);
    }
  }
  return Array.from(urls);
}

export async function preloadRobloxProfileImages(
  profile: RobloxAvatarProfile
): Promise<RobloxImageCache> {
  const urls = collectProfileImageUrls(profile);
  const entries = await Promise.all(
    urls.map(async (url) => {
      const img = await loadProxiedImage(url);
      return [url, img] as const;
    })
  );
  const result: RobloxImageCache = {};
  for (const [url, img] of entries) {
    if (img) result[url] = img;
  }
  return result;
}

export async function preloadRobloxProfileMeshes(
  profile: RobloxAvatarProfile
): Promise<RobloxMeshCache> {
  const meshIds = Array.from(
    new Set(
      profile.assets
        .map((a) => a.meshAssetId)
        .filter((id): id is number => typeof id === 'number' && id > 0)
    )
  );
  const entries = await Promise.all(
    meshIds.map(async (meshId) => {
      const data = await loadRobloxMesh(meshId);
      return [meshId, data] as const;
    })
  );
  const result: RobloxMeshCache = {};
  for (const [meshId, data] of entries) {
    if (data) result[meshId] = data;
  }
  return result;
}

export function resolveAssetImage(
  asset: RobloxAvatarAsset | undefined,
  cache: RobloxImageCache
): { img: HTMLImageElement | null; isDirectTexture: boolean } {
  if (!asset) return { img: null, isDirectTexture: false };
  if (asset.textureAssetId) {
    const directSrc = `/api/roblox-image?assetId=${asset.textureAssetId}`;
    if (cache[directSrc]) return { img: cache[directSrc], isDirectTexture: true };
  }
  if (asset.thumbnailUrl) {
    const thumbSrc = `/api/roblox-image?url=${encodeURIComponent(asset.thumbnailUrl)}`;
    if (cache[thumbSrc]) return { img: cache[thumbSrc], isDirectTexture: false };
  }
  return { img: null, isDirectTexture: false };
}

export function inferBodyTypeFromProfile(
  profile: RobloxAvatarProfile,
  _fallback: BodyType
): BodyType {
  const bodyAssets = profile.assets.filter(
    (a) => a.category === 'bodyPart' && !a.assetTypeName.toLowerCase().includes('head')
  );
  const bodyNames = bodyAssets.map((a) => a.name.toLowerCase()).join(' ');
  if (/\b(woman|girl|female)\b/.test(bodyNames)) return 'woman';
  if (/\b(man|boy|male|2\.0|robloxian)\b/.test(bodyNames)) return 'man';
  if (bodyAssets.length >= 2) return 'man';
  if (profile.scales.width < 0.92 && profile.scales.proportion > 0.35) return 'woman';
  return 'blocky';
}

export function buildConfigPatchForRobloxAvatar(
  profile: RobloxAvatarProfile,
  currentConfig: StudioConfig
): Partial<StudioConfig> {
  const hasTop = profile.assets.some(
    (a) => a.category === 'shirt' || a.category === 'tshirt' || a.category === 'layeredTop'
  );
  const hasBottom = profile.assets.some(
    (a) => a.category === 'pants' || a.category === 'layeredBottom'
  );
  const hasHeadgear = profile.assets.some(
    (a) => a.category === 'hair' || a.category === 'hat'
  );

  return {
    robloxAvatar: profile,
    rigType: profile.playerAvatarType === 'R6' ? 'r6' : 'r15',
    bodyType: inferBodyTypeFromProfile(profile, currentConfig.bodyType),
    skinTone: profile.bodyColors.headColor,
    hairStyle: hasHeadgear ? 'none' : currentConfig.hairStyle,
    shirtPreset: hasTop ? 'roblox' : currentConfig.shirtPreset,
    bottomPreset: hasBottom ? 'roblox' : currentConfig.bottomPreset,
    propMode: 'shirtSync',
  };
}

export interface OpaqueBounds {
  x: number;
  y: number;
  w: number;
  h: number;
}

export function analyzeImageCanvas(img: HTMLImageElement): {
  canvas: HTMLCanvasElement;
  bounds: OpaqueBounds;
  dominantHex: string;
} {
  const w = Math.max(1, img.naturalWidth || img.width);
  const h = Math.max(1, img.naturalHeight || img.height);
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  ctx.drawImage(img, 0, 0, w, h);

  const data = ctx.getImageData(0, 0, w, h).data;
  let minX = w;
  let minY = h;
  let maxX = 0;
  let maxY = 0;

  let rSum = 0;
  let gSum = 0;
  let bSum = 0;
  let count = 0;

  for (let y = 0; y < h; y += 2) {
    for (let x = 0; x < w; x += 2) {
      const idx = (y * w + x) * 4;
      const a = data[idx + 3];
      if (a > 24) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;

        const r = data[idx];
        const g = data[idx + 1];
        const b = data[idx + 2];
        // Bias away from mannequin grey/black outline if we have richer pixels
        rSum += r;
        gSum += g;
        bSum += b;
        count++;
      }
    }
  }

  if (maxX <= minX || maxY <= minY) {
    return {
      canvas: c,
      bounds: { x: 0, y: 0, w, h },
      dominantHex: '#334155',
    };
  }

  const avgR = count > 0 ? Math.round(rSum / count) : 51;
  const avgG = count > 0 ? Math.round(gSum / count) : 65;
  const avgB = count > 0 ? Math.round(bSum / count) : 85;
  const toHex = (n: number) => n.toString(16).padStart(2, '0');

  return {
    canvas: c,
    bounds: {
      x: minX,
      y: minY,
      w: Math.max(2, maxX - minX + 1),
      h: Math.max(2, maxY - minY + 1),
    },
    dominantHex: `#${toHex(avgR)}${toHex(avgG)}${toHex(avgB)}`,
  };
}

export function sampleRegionColor(
  canvas: HTMLCanvasElement,
  rx: number,
  ry: number,
  rw: number,
  rh: number,
  fallbackHex: string
): string {
  const ctx = canvas.getContext('2d');
  if (!ctx) return fallbackHex;
  const sx = Math.max(0, Math.floor(rx));
  const sy = Math.max(0, Math.floor(ry));
  const sw = Math.max(1, Math.min(canvas.width - sx, Math.floor(rw)));
  const sh = Math.max(1, Math.min(canvas.height - sy, Math.floor(rh)));
  const data = ctx.getImageData(sx, sy, sw, sh).data;
  let rSum = 0;
  let gSum = 0;
  let bSum = 0;
  let count = 0;
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] > 60) {
      rSum += data[i];
      gSum += data[i + 1];
      bSum += data[i + 2];
      count++;
    }
  }
  if (count < 4) return fallbackHex;
  const toHex = (n: number) => Math.round(n).toString(16).padStart(2, '0');
  return `#${toHex(rSum / count)}${toHex(gSum / count)}${toHex(bSum / count)}`;
}
