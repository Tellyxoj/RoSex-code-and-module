import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import zlib from 'zlib';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function getRobloxCookieValue(): string | null {
  const raw = (process.env.ROBLOX_COOKIE || process.env.ROBLOSECURITY || '').trim();
  if (!raw) return null;
  return raw.replace(/^\.ROBLOSECURITY=/i, '').trim() || null;
}

function getRobloxAuthHeaders(includeCookie = true): Record<string, string> {
  const headers: Record<string, string> = {
    'User-Agent': 'Roblox/WinInet',
  };
  if (includeCookie) {
    const cookie = getRobloxCookieValue();
    if (cookie) {
      headers.Cookie = `.ROBLOSECURITY=${cookie}`;
    }
  }
  return headers;
}

function decompressRbxmChunk(payload: Buffer, compLen: number, uncompLen: number): Buffer | null {
  if (compLen === 0) return payload;
  if (
    payload.length >= 4 &&
    payload[0] === 0x28 &&
    payload[1] === 0xb5 &&
    payload[2] === 0x2f &&
    payload[3] === 0xfd
  ) {
    try {
      const zstdFn = (zlib as unknown as { zstdDecompressSync?: (b: Buffer) => Buffer }).zstdDecompressSync;
      if (typeof zstdFn === 'function') {
        const out = zstdFn(payload);
        return out.length > 2_000_000 ? out.subarray(0, 2_000_000) : out;
      }
    } catch {
      return null;
    }
    return null;
  }
  return lz4Decompress(payload, uncompLen);
}

async function fetchRobloxAssetBuffer(
  assetId: number,
  signal?: AbortSignal
): Promise<Buffer | null> {
  const primary = await fetch(`https://assetdelivery.roblox.com/v1/asset/?id=${assetId}`, {
    headers: getRobloxAuthHeaders(true),
    signal,
  });
  if (primary.ok) {
    return Buffer.from(await primary.arrayBuffer());
  }

  const apiKey = (process.env.ROBLOX_API_KEY || '').trim();
  if ((primary.status === 401 || primary.status === 403) && apiKey) {
    const openCloud = await fetch(
      `https://apis.roblox.com/asset-delivery-api/v1/assetId/${assetId}`,
      {
        headers: { 'x-api-key': apiKey },
        signal,
      }
    );
    if (openCloud.ok) {
      const json = (await openCloud.json()) as { location?: string };
      if (json.location && isAllowedRobloxImageUrl(json.location)) {
        const cdnRes = await fetch(json.location, { signal });
        if (cdnRes.ok) {
          return Buffer.from(await cdnRes.arrayBuffer());
        }
      }
    }
  }

  return null;
}

type RobloxAssetCategory =
  | 'face'
  | 'dynamicHead'
  | 'shirt'
  | 'tshirt'
  | 'pants'
  | 'hat'
  | 'hair'
  | 'faceAccessory'
  | 'neckAccessory'
  | 'shoulderAccessory'
  | 'frontAccessory'
  | 'backAccessory'
  | 'waistAccessory'
  | 'eyebrowAccessory'
  | 'eyelashAccessory'
  | 'layeredTop'
  | 'layeredBottom'
  | 'gear'
  | 'bodyPart'
  | 'animation'
  | 'other';

function categorizeRobloxAsset(typeId: number, typeName: string): RobloxAssetCategory {
  const name = typeName.toLowerCase();
  if (typeId === 18 || name === 'face') return 'face';
  if (typeId === 79 || name === 'dynamichead') return 'dynamicHead';
  if (typeId === 11 || name === 'shirt') return 'shirt';
  if (typeId === 2 || name === 'tshirt') return 'tshirt';
  if (typeId === 12 || name === 'pants') return 'pants';
  if (typeId === 8 || name === 'hat') return 'hat';
  if (typeId === 41 || name === 'hairaccessory') return 'hair';
  if (typeId === 42 || name === 'faceaccessory') return 'faceAccessory';
  if (typeId === 43 || name === 'neckaccessory') return 'neckAccessory';
  if (typeId === 44 || name === 'shoulderaccessory') return 'shoulderAccessory';
  if (typeId === 45 || name === 'frontaccessory') return 'frontAccessory';
  if (typeId === 46 || name === 'backaccessory') return 'backAccessory';
  if (typeId === 47 || name === 'waistaccessory') return 'waistAccessory';
  if (typeId === 76 || name === 'eyebrowaccessory') return 'eyebrowAccessory';
  if (typeId === 77 || name === 'eyelashaccessory') return 'eyelashAccessory';
  if (
    typeId === 64 ||
    typeId === 67 ||
    typeId === 68 ||
    name === 'shirtaccessory' ||
    name === 'jacketaccessory' ||
    name === 'sweateraccessory'
  ) {
    return 'layeredTop';
  }
  if (
    typeId === 65 ||
    typeId === 69 ||
    typeId === 72 ||
    name === 'pantsaccessory' ||
    name === 'shortsaccessory' ||
    name === 'dressskirtaccessory'
  ) {
    return 'layeredBottom';
  }
  if (typeId === 19 || name === 'gear') return 'gear';
  if (
    (typeId >= 27 && typeId <= 31) ||
    typeId === 17 ||
    name === 'torso' ||
    name === 'leftarm' ||
    name === 'rightarm' ||
    name === 'leftleg' ||
    name === 'rightleg' ||
    name === 'head'
  ) {
    return 'bodyPart';
  }
  if (typeId >= 48 && typeId <= 56) return 'animation';
  if (typeId === 61 || typeId === 78 || name.includes('animation')) return 'animation';
  return 'other';
}

function normalizeHex(raw: unknown, fallback = 'F5CD30'): string {
  if (typeof raw !== 'string') return `#${fallback}`;
  const clean = raw.replace('#', '').trim();
  if (/^[0-9a-fA-F]{6}$/.test(clean)) return `#${clean}`;
  return `#${fallback}`;
}

interface RobloxCFrameData {
  position: [number, number, number];
  rotationMatrix: number[];
}

interface ResolvedAssetMetadata {
  textureAssetId: number | null;
  meshAssetId: number | null;
  attachmentName: string | null;
  attachmentPoint: RobloxCFrameData | null;
  meshScale: [number, number, number] | null;
  meshOffset: [number, number, number] | null;
}

interface ParsedRobloxMesh {
  positions: number[];
  normals: number[];
  uvs: number[];
  indices: number[];
}

const IDENTITY_MAT3 = [1, 0, 0, 0, 1, 0, 0, 0, 1];
const meshCache = new Map<number, ParsedRobloxMesh | null>();

function extractRobloxAssetId(raw: string | null | undefined): number | null {
  if (!raw) return null;
  const match =
    raw.match(/rbxassetid:\/\/(\d+)/i) ||
    raw.match(/[?&]id=(\d+)/i) ||
    raw.match(/^(\d{4,20})$/);
  if (!match?.[1]) return null;
  const n = Number(match[1]);
  return Number.isFinite(n) && n > 0 ? n : null;
}

function lz4Decompress(src: Buffer, dstLen: number): Buffer {
  const dst = Buffer.alloc(dstLen);
  let sp = 0;
  let dp = 0;
  while (sp < src.length && dp < dstLen) {
    const token = src[sp++];
    let litLen = token >> 4;
    if (litLen === 15) {
      let s = 255;
      while (s === 255 && sp < src.length) {
        s = src[sp++];
        litLen += s;
      }
    }
    const litCopy = Math.min(litLen, src.length - sp, dstLen - dp);
    if (litCopy > 0) {
      src.copy(dst, dp, sp, sp + litCopy);
      sp += litCopy;
      dp += litCopy;
    }
    if (sp >= src.length || dp >= dstLen) break;
    if (sp + 2 > src.length) break;
    const offset = src.readUInt16LE(sp);
    sp += 2;
    if (offset === 0 || offset > dp) break;
    let matchLen = (token & 0x0f) + 4;
    if ((token & 0x0f) === 15) {
      let s = 255;
      while (s === 255 && sp < src.length) {
        s = src[sp++];
        matchLen += s;
      }
    }
    for (let i = 0; i < matchLen && dp < dstLen; i++) {
      dst[dp] = dst[dp - offset];
      dp++;
    }
  }
  return dst;
}

function readRbxmFloatArray(buf: Buffer, off: number, count: number): number[] {
  const out: number[] = [];
  if (off + count * 4 > buf.length) return out;
  const scratch = Buffer.allocUnsafe(4);
  for (let i = 0; i < count; i++) {
    const raw =
      ((buf[off + i] << 24) |
        (buf[off + count + i] << 16) |
        (buf[off + 2 * count + i] << 8) |
        buf[off + 3 * count + i]) >>>
      0;
    const unrotated = ((raw >>> 1) | (raw << 31)) >>> 0;
    scratch.writeUInt32BE(unrotated, 0);
    const val = scratch.readFloatBE(0);
    out.push(Number.isFinite(val) ? val : 0);
  }
  return out;
}

function readRbxmIntArray(buf: Buffer, off: number, count: number): number[] {
  const out: number[] = [];
  if (off + count * 4 > buf.length) return out;
  let prev = 0;
  for (let i = 0; i < count; i++) {
    const raw =
      ((buf[off + i] << 24) |
        (buf[off + count + i] << 16) |
        (buf[off + 2 * count + i] << 8) |
        buf[off + 3 * count + i]) >>>
      0;
    const signed = (raw >>> 1) ^ -(raw & 1);
    prev += signed;
    out.push(prev);
  }
  return out;
}

function readRbxmStringArray(buf: Buffer, count: number): string[] {
  const out: string[] = [];
  let p = 0;
  for (let i = 0; i < count && p + 4 <= buf.length; i++) {
    const len = buf.readUInt32LE(p);
    p += 4;
    if (len > buf.length - p) break;
    out.push(buf.subarray(p, p + len).toString('utf8'));
    p += len;
  }
  return out;
}

function orientIdToMatrix(orientId: number): number[] {
  if (orientId <= 0 || orientId > 36) return [...IDENTITY_MAT3];
  const normals: Array<[number, number, number]> = [
    [1, 0, 0],
    [0, 1, 0],
    [0, 0, 1],
    [-1, 0, 0],
    [0, -1, 0],
    [0, 0, -1],
  ];
  const id = orientId - 1;
  const xIdx = Math.floor(id / 6);
  const yIdx = id % 6;
  const c0 = normals[xIdx];
  const c1 = normals[yIdx];
  if (!c0 || !c1) return [...IDENTITY_MAT3];
  const c2: [number, number, number] = [
    c0[1] * c1[2] - c0[2] * c1[1],
    c0[2] * c1[0] - c0[0] * c1[2],
    c0[0] * c1[1] - c0[1] * c1[0],
  ];
  return [c0[0], c1[0], c2[0], c0[1], c1[1], c2[1], c0[2], c1[2], c2[2]];
}

function parseRbxmCFrameArray(buf: Buffer, count: number): RobloxCFrameData[] {
  let p = 0;
  const rots: number[][] = [];
  for (let i = 0; i < count && p < buf.length; i++) {
    const orient = buf[p++];
    if (orient === 0) {
      if (p + 36 > buf.length) {
        rots.push([...IDENTITY_MAT3]);
      } else {
        const mat: number[] = [];
        for (let k = 0; k < 9; k++) {
          const f = buf.readFloatLE(p);
          mat.push(Number.isFinite(f) ? f : IDENTITY_MAT3[k]);
          p += 4;
        }
        rots.push(mat);
      }
    } else {
      rots.push(orientIdToMatrix(orient));
    }
  }
  const xs = readRbxmFloatArray(buf, p, count);
  const ys = readRbxmFloatArray(buf, p + 4 * count, count);
  const zs = readRbxmFloatArray(buf, p + 8 * count, count);
  const out: RobloxCFrameData[] = [];
  for (let i = 0; i < count; i++) {
    out.push({
      position: [xs[i] ?? 0, ys[i] ?? 0, zs[i] ?? 0],
      rotationMatrix: rots[i] ?? [...IDENTITY_MAT3],
    });
  }
  return out;
}

function parseRbxmAssetMetadata(buf: Buffer): ResolvedAssetMetadata | null {
  if (buf.length < 32 || buf.subarray(0, 8).toString('ascii') !== '<roblox!') {
    return null;
  }

  const instMeta = new Map<number, { className: string; count: number }>();
  const propStrings = new Map<string, string[]>();
  const propVec3s = new Map<string, Array<[number, number, number]>>();
  const propCFrames = new Map<string, RobloxCFrameData[]>();

  let off = 32;
  while (off + 16 <= buf.length) {
    const chunkName = buf.subarray(off, off + 4).toString('ascii');
    const compLen = buf.readUInt32LE(off + 4);
    const uncompLen = buf.readUInt32LE(off + 8);
    const payloadLen = compLen === 0 ? uncompLen : compLen;
    if (off + 16 + payloadLen > buf.length) break;
    const payload = buf.subarray(off + 16, off + 16 + payloadLen);
    off += 16 + payloadLen;
    if (chunkName === 'END\0') break;
    if (uncompLen > 2_000_000) continue;

    const raw = decompressRbxmChunk(payload, compLen, uncompLen);
    if (!raw) continue;

    if (chunkName === 'INST' && raw.length >= 13) {
      const typeId = raw.readUInt32LE(0);
      const cnameLen = raw.readUInt32LE(4);
      if (8 + cnameLen + 5 <= raw.length) {
        const className = raw.subarray(8, 8 + cnameLen).toString('utf8');
        const count = raw.readUInt32LE(8 + cnameLen + 1);
        instMeta.set(typeId, { className, count });
      }
    } else if (chunkName === 'PROP' && raw.length >= 10) {
      const typeId = raw.readUInt32LE(0);
      const pnameLen = raw.readUInt32LE(4);
      if (8 + pnameLen + 1 <= raw.length) {
        const propName = raw.subarray(8, 8 + pnameLen).toString('utf8');
        const dtype = raw[8 + pnameLen];
        const data = raw.subarray(9 + pnameLen);
        const meta = instMeta.get(typeId);
        const count = meta?.count ?? 1;
        const key = `${meta?.className ?? 'Unknown'}.${propName}`;

        if (
          dtype === 1 &&
          (propName === 'Name' ||
            propName === 'MeshId' ||
            propName === 'MeshID' ||
            propName === 'TextureId' ||
            propName === 'TextureID' ||
            propName === 'Texture' ||
            propName === 'ColorMap' ||
            propName === 'ShirtTemplate' ||
            propName === 'PantsTemplate' ||
            propName === 'Graphic')
        ) {
          propStrings.set(key, readRbxmStringArray(data, count));
        } else if (
          dtype === 14 &&
          (propName === 'Offset' || propName === 'Scale' || propName === 'Size' || propName === 'size')
        ) {
          const xs = readRbxmFloatArray(data, 0, count);
          const ys = readRbxmFloatArray(data, 4 * count, count);
          const zs = readRbxmFloatArray(data, 8 * count, count);
          const vecs: Array<[number, number, number]> = [];
          for (let i = 0; i < count; i++) {
            vecs.push([xs[i] ?? 0, ys[i] ?? 0, zs[i] ?? 0]);
          }
          propVec3s.set(key, vecs);
        } else if (
          dtype === 16 &&
          (propName === 'AttachmentPoint' || propName === 'CFrame' || propName === 'Grip')
        ) {
          propCFrames.set(key, parseRbxmCFrameArray(data, count));
        }
      }
    }
  }

  let meshAssetId: number | null = null;
  let textureAssetId: number | null = null;

  for (const key of [
    'SpecialMesh.MeshId',
    'MeshPart.MeshId',
    'MeshPart.MeshID',
    'BlockMesh.MeshId',
    'FileMesh.MeshId',
  ]) {
    const vals = propStrings.get(key) ?? [];
    for (const v of vals) {
      const id = extractRobloxAssetId(v);
      if (id) {
        meshAssetId = id;
        break;
      }
    }
    if (meshAssetId) break;
  }

  for (const key of [
    'SpecialMesh.TextureId',
    'MeshPart.TextureID',
    'MeshPart.TextureId',
    'SurfaceAppearance.ColorMap',
    'Decal.Texture',
    'Shirt.ShirtTemplate',
    'Pants.PantsTemplate',
    'ShirtGraphic.Graphic',
  ]) {
    const vals = propStrings.get(key) ?? [];
    for (const v of vals) {
      const id = extractRobloxAssetId(v);
      if (id) {
        textureAssetId = id;
        break;
      }
    }
    if (textureAssetId) break;
  }

  const attNames = propStrings.get('Attachment.Name') ?? [];
  const attCFrames = propCFrames.get('Attachment.CFrame') ?? [];
  const knownRigAttIdx = attNames.findIndex((n) =>
    /^(Hat|Hair|FaceFront|FaceCenter|Neck|LeftShoulder|RightShoulder|LeftCollar|RightCollar|BodyFront|BodyBack|Waist|RightGrip)/i.test(
      n
    )
  );
  const chosenAttIdx = knownRigAttIdx >= 0 ? knownRigAttIdx : attNames.length > 0 ? 0 : -1;

  const attachmentName = chosenAttIdx >= 0 ? attNames[chosenAttIdx] : null;
  const attachmentPoint =
    (chosenAttIdx >= 0 ? attCFrames[chosenAttIdx] : null) ??
    propCFrames.get('Accessory.AttachmentPoint')?.[0] ??
    propCFrames.get('Hat.AttachmentPoint')?.[0] ??
    propCFrames.get('Tool.Grip')?.[0] ??
    null;

  const meshScale = propVec3s.get('SpecialMesh.Scale')?.[0] ?? null;
  const meshOffset = propVec3s.get('SpecialMesh.Offset')?.[0] ?? null;

  return {
    textureAssetId,
    meshAssetId,
    attachmentName,
    attachmentPoint,
    meshScale,
    meshOffset,
  };
}

function parseXmlCFrame(block: string): RobloxCFrameData | null {
  const num = (tag: string, fallback = 0) => {
    const m = block.match(new RegExp(`<${tag}>\\s*([-+0-9.eE]+)\\s*</${tag}>`, 'i'));
    if (!m?.[1]) return fallback;
    const n = Number(m[1]);
    return Number.isFinite(n) ? n : fallback;
  };
  return {
    position: [num('X', 0), num('Y', 0), num('Z', 0)],
    rotationMatrix: [
      num('R00', 1),
      num('R01', 0),
      num('R02', 0),
      num('R10', 0),
      num('R11', 1),
      num('R12', 0),
      num('R20', 0),
      num('R21', 0),
      num('R22', 1),
    ],
  };
}

function parseXmlAssetMetadata(text: string): ResolvedAssetMetadata | null {
  if (!text.trim().startsWith('<roblox')) return null;

  const meshMatch = text.match(/<Content\s+name="MeshId">\s*<url>(.*?)<\/url>\s*<\/Content>/is);
  const texMatch =
    text.match(/<Content\s+name="TextureI[dD]">\s*<url>(.*?)<\/url>\s*<\/Content>/is) ||
    text.match(/<Content\s+name="(?:Texture|ShirtTemplate|PantsTemplate|Graphic)">\s*<url>(.*?)<\/url>\s*<\/Content>/is);

  const gripMatch = text.match(/<CoordinateFrame\s+name="Grip">([\s\S]*?)<\/CoordinateFrame>/i);
  const attMatch = text.match(
    /<CoordinateFrame\s+name="AttachmentPoint">([\s\S]*?)<\/CoordinateFrame>/i
  );

  const scaleMatch = text.match(/<Vector3\s+name="Scale">([\s\S]*?)<\/Vector3>/i);
  const offsetMatch = text.match(/<Vector3\s+name="Offset">([\s\S]*?)<\/Vector3>/i);
  const parseVec3 = (block: string | undefined): [number, number, number] | null => {
    if (!block) return null;
    const x = Number(block.match(/<X>\s*([-+0-9.eE]+)\s*<\/X>/i)?.[1] ?? 0);
    const y = Number(block.match(/<Y>\s*([-+0-9.eE]+)\s*<\/Y>/i)?.[1] ?? 0);
    const z = Number(block.match(/<Z>\s*([-+0-9.eE]+)\s*<\/Z>/i)?.[1] ?? 0);
    return [
      Number.isFinite(x) ? x : 0,
      Number.isFinite(y) ? y : 0,
      Number.isFinite(z) ? z : 0,
    ];
  };

  const attachmentPoint = gripMatch?.[1]
    ? parseXmlCFrame(gripMatch[1])
    : attMatch?.[1]
      ? parseXmlCFrame(attMatch[1])
      : null;

  const attachmentName = gripMatch ? 'RightGripAttachment' : null;

  return {
    textureAssetId: extractRobloxAssetId(texMatch?.[1]),
    meshAssetId: extractRobloxAssetId(meshMatch?.[1]),
    attachmentName,
    attachmentPoint,
    meshScale: parseVec3(scaleMatch?.[1]),
    meshOffset: parseVec3(offsetMatch?.[1]),
  };
}

async function resolveAssetMetadata(assetId: number): Promise<ResolvedAssetMetadata | null> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 5000);
  try {
    const buf = await fetchRobloxAssetBuffer(assetId, controller.signal);
    if (!buf) return null;
    if (buf.subarray(0, 8).toString('ascii') === '<roblox!') {
      return parseRbxmAssetMetadata(buf);
    }
    const text = buf.toString('utf8');
    if (text.trim().startsWith('<roblox')) {
      return parseXmlAssetMetadata(text);
    }
    return null;
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

function parseRobloxMesh(buf: Buffer): ParsedRobloxMesh | null {
  const nl = buf.indexOf(10);
  if (nl < 0 || nl > 32) return null;
  const verStr = buf.subarray(0, nl).toString('utf8').trim();
  const off = nl + 1;

  if (verStr.startsWith('version 1.')) {
    const rest = buf.subarray(off).toString('utf8').trim().split(/\r?\n/);
    if (rest.length < 2) return null;
    const numFaces = parseInt(rest[0], 10);
    if (!Number.isFinite(numFaces) || numFaces <= 0) return null;
    const vecs = rest[1].match(/\[([^\]]+)\]/g);
    if (!vecs || vecs.length < numFaces * 9) return null;
    const scale = verStr === 'version 1.00' ? 0.5 : 1.0;
    const positions: number[] = [];
    const normals: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];
    for (let i = 0; i < numFaces * 3; i++) {
      const p = vecs[i * 3].slice(1, -1).split(',').map(Number);
      const n = vecs[i * 3 + 1].slice(1, -1).split(',').map(Number);
      const t = vecs[i * 3 + 2].slice(1, -1).split(',').map(Number);
      positions.push((p[0] || 0) * scale, (p[1] || 0) * scale, (p[2] || 0) * scale);
      normals.push(n[0] || 0, n[1] || 0, n[2] || 0);
      uvs.push(t[0] || 0, 1 - (t[1] || 0));
      indices.push(i);
    }
    return { positions, normals, uvs, indices };
  }

  if (off + 16 > buf.length) return null;
  const sizeofHeader = buf.readUInt16LE(off);
  let sizeofVertex = 40;
  let sizeofFace = 12;
  let numVerts = 0;
  let numFaces = 0;
  let numLODs = 0;
  let numBones = 0;

  if (verStr.startsWith('version 2.')) {
    sizeofVertex = buf[off + 2] || 40;
    sizeofFace = buf[off + 3] || 12;
    numVerts = buf.readUInt32LE(off + 4);
    numFaces = buf.readUInt32LE(off + 8);
  } else if (verStr.startsWith('version 3.')) {
    sizeofVertex = buf[off + 2] || 40;
    sizeofFace = buf[off + 3] || 12;
    numLODs = buf.readUInt16LE(off + 6);
    numVerts = buf.readUInt32LE(off + 8);
    numFaces = buf.readUInt32LE(off + 12);
  } else if (verStr.startsWith('version 4.') || verStr.startsWith('version 5.')) {
    numVerts = buf.readUInt32LE(off + 4);
    numFaces = buf.readUInt32LE(off + 8);
    numLODs = buf.readUInt16LE(off + 12);
    numBones = buf.readUInt16LE(off + 14);
    sizeofVertex = 40;
    sizeofFace = 12;
  } else {
    return null;
  }

  if (numVerts <= 0 || numVerts > 120_000 || numFaces <= 0 || numFaces > 200_000) {
    return null;
  }

  const vStart = off + sizeofHeader;
  const envelopeSize = numBones > 0 ? numVerts * 8 : 0;
  const fStart = vStart + numVerts * sizeofVertex + envelopeSize;
  if (fStart + numFaces * sizeofFace > buf.length) return null;

  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  for (let i = 0; i < numVerts; i++) {
    const p = vStart + i * sizeofVertex;
    positions.push(buf.readFloatLE(p), buf.readFloatLE(p + 4), buf.readFloatLE(p + 8));
    normals.push(buf.readFloatLE(p + 12), buf.readFloatLE(p + 16), buf.readFloatLE(p + 20));
    uvs.push(buf.readFloatLE(p + 24), 1 - buf.readFloatLE(p + 28));
  }

  let drawFaces = numFaces;
  const lodArrStart = fStart + numFaces * sizeofFace;
  if (numLODs >= 2 && lodArrStart + 8 <= buf.length) {
    const lod0 = buf.readUInt32LE(lodArrStart);
    const lod1 = buf.readUInt32LE(lodArrStart + 4);
    if (lod1 > lod0 && lod1 <= numFaces) {
      drawFaces = lod1 - lod0;
    }
  }

  const indices: number[] = [];
  for (let i = 0; i < drawFaces * 3; i++) {
    const vi = buf.readUInt32LE(fStart + i * 4);
    indices.push(vi < numVerts ? vi : 0);
  }

  return { positions, normals, uvs, indices };
}

interface ParsedBodyPartMeta {
  partName: string;
  meshAssetId: number;
  size: [number, number, number] | null;
  attachments: Record<string, [number, number, number]>;
}

const R15_PART_NAMES = new Set([
  'UpperTorso',
  'LowerTorso',
  'LeftUpperArm',
  'LeftLowerArm',
  'LeftHand',
  'RightUpperArm',
  'RightLowerArm',
  'RightHand',
  'LeftUpperLeg',
  'LeftLowerLeg',
  'LeftFoot',
  'RightUpperLeg',
  'RightLowerLeg',
  'RightFoot',
]);

function parseRbxmBodyParts(buf: Buffer): ParsedBodyPartMeta[] {
  if (buf.length < 32 || buf.subarray(0, 8).toString('ascii') !== '<roblox!') {
    return [];
  }

  interface ObjNode {
    cname: string;
    ref: number;
    parentRef?: number;
    props: Record<string, unknown>;
  }
  const objs = new Map<number, ObjNode>();
  const inst = new Map<number, { cname: string; count: number; refs: number[] }>();
  const parentLinks: Array<{ child: number; parent: number }> = [];

  let off = 32;
  while (off + 16 <= buf.length) {
    const chunkName = buf.subarray(off, off + 4).toString('ascii');
    const compLen = buf.readUInt32LE(off + 4);
    const uncompLen = buf.readUInt32LE(off + 8);
    const payloadLen = compLen === 0 ? uncompLen : compLen;
    if (off + 16 + payloadLen > buf.length) break;
    const payload = buf.subarray(off + 16, off + 16 + payloadLen);
    off += 16 + payloadLen;
    if (chunkName === 'END\0') break;
    if (uncompLen > 2_000_000) continue;
    const raw = decompressRbxmChunk(payload, compLen, uncompLen);
    if (!raw) continue;

    if (chunkName === 'INST' && raw.length >= 13) {
      const typeId = raw.readUInt32LE(0);
      const cnameLen = raw.readUInt32LE(4);
      if (8 + cnameLen + 5 <= raw.length) {
        const cname = raw.subarray(8, 8 + cnameLen).toString('utf8');
        const count = raw.readUInt32LE(8 + cnameLen + 1);
        const refs = readRbxmIntArray(raw, 8 + cnameLen + 5, count);
        inst.set(typeId, { cname, count, refs });
        for (const r of refs) {
          objs.set(r, { cname, ref: r, props: {} });
        }
      }
    } else if (chunkName === 'PROP' && raw.length >= 10) {
      const typeId = raw.readUInt32LE(0);
      const pnameLen = raw.readUInt32LE(4);
      if (8 + pnameLen + 1 <= raw.length) {
        const propName = raw.subarray(8, 8 + pnameLen).toString('utf8');
        const dtype = raw[8 + pnameLen];
        const data = raw.subarray(9 + pnameLen);
        const m = inst.get(typeId);
        if (!m) continue;
        if (
          dtype === 1 &&
          (propName === 'Name' || propName === 'MeshId' || propName === 'MeshID')
        ) {
          const strs = readRbxmStringArray(data, m.count);
          m.refs.forEach((r, i) => {
            const node = objs.get(r);
            if (node && i < strs.length) node.props[propName] = strs[i];
          });
        } else if (dtype === 14 && (propName === 'size' || propName === 'Size')) {
          const xs = readRbxmFloatArray(data, 0, m.count);
          const ys = readRbxmFloatArray(data, 4 * m.count, m.count);
          const zs = readRbxmFloatArray(data, 8 * m.count, m.count);
          m.refs.forEach((r, i) => {
            const node = objs.get(r);
            if (node && i < xs.length) {
              node.props.size = [xs[i] ?? 0, ys[i] ?? 0, zs[i] ?? 0];
            }
          });
        } else if (dtype === 16 && propName === 'CFrame') {
          const cfs = parseRbxmCFrameArray(data, m.count);
          m.refs.forEach((r, i) => {
            const node = objs.get(r);
            if (node && i < cfs.length) node.props.CFrame = cfs[i];
          });
        }
      }
    } else if (chunkName === 'PRNT' && raw.length >= 5) {
      const count = raw.readUInt32LE(1);
      const childs = readRbxmIntArray(raw, 5, count);
      const parents = readRbxmIntArray(raw, 5 + 4 * count, count);
      for (let i = 0; i < count; i++) {
        parentLinks.push({ child: childs[i], parent: parents[i] });
        const ch = objs.get(childs[i]);
        if (ch) ch.parentRef = parents[i];
      }
    }
  }

  // Group Attachments by parent MeshPart ref
  const attsByParent = new Map<number, Record<string, [number, number, number]>>();
  for (const link of parentLinks) {
    const ch = objs.get(link.child);
    const pa = objs.get(link.parent);
    if (ch?.cname === 'Attachment' && pa?.cname === 'MeshPart') {
      const attName = typeof ch.props.Name === 'string' ? ch.props.Name : '';
      const cf = ch.props.CFrame as RobloxCFrameData | undefined;
      if (attName && cf) {
        let map = attsByParent.get(pa.ref);
        if (!map) {
          map = {};
          attsByParent.set(pa.ref, map);
        }
        map[attName] = cf.position;
      }
    }
  }

  // Prefer R15ArtistIntent parts; fallback to first occurrence of each R15 part name
  const chosen = new Map<string, ParsedBodyPartMeta>();
  for (const node of objs.values()) {
    if (node.cname !== 'MeshPart') continue;
    const partName = typeof node.props.Name === 'string' ? node.props.Name : '';
    if (!R15_PART_NAMES.has(partName)) continue;
    const meshId = extractRobloxAssetId(
      (node.props.MeshId as string | undefined) || (node.props.MeshID as string | undefined)
    );
    if (!meshId) continue;

    const parentFolder =
      node.parentRef != null ? (objs.get(node.parentRef)?.props.Name as string | undefined) : '';
    const isArtistIntent = parentFolder === 'R15ArtistIntent';
    if (!chosen.has(partName) || isArtistIntent) {
      chosen.set(partName, {
        partName,
        meshAssetId: meshId,
        size: (node.props.size as [number, number, number] | undefined) ?? null,
        attachments: attsByParent.get(node.ref) ?? {},
      });
    }
  }

  return Array.from(chosen.values());
}

async function fetchAndParseRobloxMesh(meshId: number): Promise<ParsedRobloxMesh | null> {
  if (meshCache.has(meshId)) {
    return meshCache.get(meshId) ?? null;
  }
  try {
    const buf = await fetchRobloxAssetBuffer(meshId);
    if (!buf) {
      if (meshCache.size > 150) meshCache.clear();
      meshCache.set(meshId, null);
      return null;
    }
    const parsed = parseRobloxMesh(buf);
    if (meshCache.size > 150) meshCache.clear();
    meshCache.set(meshId, parsed);
    return parsed;
  } catch {
    return null;
  }
}

interface ResolvedBodyPartPayload {
  meshId: number;
  mesh: ParsedRobloxMesh;
  size: [number, number, number] | null;
  attachments: Record<string, [number, number, number]>;
}

const OFFICIAL_ROBLOX_BODY_ASSETS: Record<'woman' | 'man', number[]> = {
  woman: [86499666, 86499698, 86499716, 86499753, 86499793],
  man: [86500008, 86500036, 86500054, 86500064, 86500078],
};

const bodyBundleCache = new Map<string, Record<string, ResolvedBodyPartPayload>>();

async function resolveBodyBundleParts(
  assetIds: number[]
): Promise<Record<string, ResolvedBodyPartPayload>> {
  const sortedIds = Array.from(new Set(assetIds.filter((n) => Number.isFinite(n) && n > 0))).sort(
    (a, b) => a - b
  );
  const key = sortedIds.join(',');
  const cached = bodyBundleCache.get(key);
  if (cached) return cached;

  const partMetas: ParsedBodyPartMeta[] = [];
  await Promise.all(
    sortedIds.map(async (assetId) => {
      try {
        const buf = await fetchRobloxAssetBuffer(assetId);
        if (!buf) return;
        const parsed = parseRbxmBodyParts(buf);
        partMetas.push(...parsed);
      } catch {
        // Ignore single bodyPart failure
      }
    })
  );

  const parts: Record<string, ResolvedBodyPartPayload> = {};
  await Promise.all(
    partMetas.map(async (meta) => {
      const mesh = await fetchAndParseRobloxMesh(meta.meshAssetId);
      if (mesh) {
        parts[meta.partName] = {
          meshId: meta.meshAssetId,
          mesh,
          size: meta.size,
          attachments: meta.attachments,
        };
      }
    })
  );

  if (Object.keys(parts).length >= 10) {
    if (bodyBundleCache.size > 30) bodyBundleCache.clear();
    bodyBundleCache.set(key, parts);
  }
  return parts;
}

async function fetchAssetThumbnails(assetIds: number[]): Promise<Map<number, string>> {
  const map = new Map<number, string>();
  const unique = Array.from(new Set(assetIds.filter((id) => Number.isFinite(id) && id > 0)));
  for (let i = 0; i < unique.length; i += 50) {
    const batch = unique.slice(i, i + 50);
    try {
      const url = `https://thumbnails.roblox.com/v1/assets?assetIds=${batch.join(',')}&size=420x420&format=Png&isCircular=false`;
      const res = await fetch(url);
      if (!res.ok) continue;
      const json = (await res.json()) as {
        data?: Array<{ targetId?: number; state?: string; imageUrl?: string }>;
      };
      for (const item of json.data ?? []) {
        if (item.targetId && item.imageUrl && item.state === 'Completed') {
          map.set(item.targetId, item.imageUrl);
        }
      }
    } catch {
      // Ignore individual thumbnail batch failure
    }
  }
  return map;
}

function isAllowedRobloxImageUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    return (
      host === 'rbxcdn.com' ||
      host.endsWith('.rbxcdn.com') ||
      host === 'roblox.com' ||
      host.endsWith('.roblox.com')
    );
  } catch {
    return false;
  }
}

function detectImageMime(buf: Buffer, upstreamType: string | null): string {
  if (upstreamType && upstreamType.startsWith('image/')) return upstreamType;
  if (buf.length >= 4 && buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) {
    return 'image/png';
  }
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return 'image/jpeg';
  }
  if (buf.length >= 4 && buf.toString('ascii', 0, 4) === 'RIFF') {
    return 'image/webp';
  }
  return 'image/png';
}

interface ResolvedAvatar3DModel {
  status: 'loaded' | 'auth_required' | 'unavailable';
  model3d: {
    objUrl: string;
    mtlUrl: string | null;
    textureUrls: string[];
    aabb: {
      min: [number, number, number];
      max: [number, number, number];
    } | null;
  } | null;
}

function getRobloxCdnUrlFromHashOrUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (/^https:\/\//i.test(trimmed)) {
    return isAllowedRobloxImageUrl(trimmed) ? trimmed : null;
  }
  if (!/^[a-fA-F0-9]{16,128}$/.test(trimmed)) return null;
  let i = 31;
  for (let idx = 0; idx < trimmed.length; idx++) {
    i ^= trimmed.charCodeAt(idx);
  }
  return `https://t${i % 8}.rbxcdn.com/${trimmed}`;
}

function buildRobloxCdnProxyUrl(raw: string, rewriteMtl = false): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const suffix = rewriteMtl ? '&rewriteMtl=1' : '';
  if (/^[a-fA-F0-9]{16,128}$/.test(trimmed)) {
    return `/api/roblox-cdn?hash=${encodeURIComponent(trimmed)}${suffix}`;
  }
  if (isAllowedRobloxImageUrl(trimmed)) {
    return `/api/roblox-cdn?url=${encodeURIComponent(trimmed)}${suffix}`;
  }
  return null;
}

async function resolveRobloxAvatar3DModel(userId: number): Promise<ResolvedAvatar3DModel> {
  const headers = getRobloxAuthHeaders(true);
  const endpoint = `https://thumbnails.roblox.com/v1/users/avatar-3d?userId=${userId}`;
  try {
    let manifestUrl: string | null = null;
    for (let attempt = 0; attempt < 3; attempt++) {
      const res = await fetch(endpoint, { headers });
      if (res.status === 401 || res.status === 403) {
        return { status: 'auth_required', model3d: null };
      }
      if (!res.ok) {
        return { status: 'unavailable', model3d: null };
      }
      const payload = (await res.json()) as {
        state?: string;
        imageUrl?: string | null;
      };
      // IMPORTANT: avatar-3d `imageUrl` is a JSON 3D model manifest URL, NOT a 2D image thumbnail
      if (payload.state === 'Completed' && payload.imageUrl && isAllowedRobloxImageUrl(payload.imageUrl)) {
        manifestUrl = payload.imageUrl;
        break;
      }
      if (payload.state === 'Pending') {
        await new Promise((r) => setTimeout(r, 350));
        continue;
      }
      break;
    }

    if (!manifestUrl) {
      return { status: 'unavailable', model3d: null };
    }

    const manifestRes = await fetch(manifestUrl, { headers });
    if (!manifestRes.ok) {
      return { status: 'unavailable', model3d: null };
    }
    const contentType = manifestRes.headers.get('content-type') || '';
    const rawText = await manifestRes.text();
    if (contentType.startsWith('image/') || !rawText.trim().startsWith('{')) {
      return { status: 'unavailable', model3d: null };
    }

    const manifest = JSON.parse(rawText) as {
      obj?: string;
      mtl?: string;
      textures?: string[];
      aabb?: {
        min?: { x?: number; y?: number; z?: number };
        max?: { x?: number; y?: number; z?: number };
      };
    };

    const objUrl = manifest.obj ? buildRobloxCdnProxyUrl(manifest.obj, false) : null;
    if (!objUrl) {
      return { status: 'unavailable', model3d: null };
    }
    const mtlUrl = manifest.mtl ? buildRobloxCdnProxyUrl(manifest.mtl, true) : null;
    const textureUrls = Array.isArray(manifest.textures)
      ? manifest.textures
          .map((t) => buildRobloxCdnProxyUrl(String(t), false))
          .filter((u): u is string => Boolean(u))
      : [];

    const min = manifest.aabb?.min;
    const max = manifest.aabb?.max;
    const aabb =
      min && max
        ? {
            min: [Number(min.x) || 0, Number(min.y) || 0, Number(min.z) || 0] as [number, number, number],
            max: [Number(max.x) || 0, Number(max.y) || 0, Number(max.z) || 0] as [number, number, number],
          }
        : null;

    return {
      status: 'loaded',
      model3d: { objUrl, mtlUrl, textureUrls, aabb },
    };
  } catch {
    return { status: 'unavailable', model3d: null };
  }
}

async function startServer() {
  const app = express();
  const port = Number(process.env.PORT) || 3000;

  app.get('/api/roblox-image', async (req, res) => {
    const assetIdParam = typeof req.query.assetId === 'string' ? req.query.assetId.trim() : '';
    const urlParam = typeof req.query.url === 'string' ? req.query.url.trim() : '';

    try {
      let buf: Buffer | null = null;
      let upstreamType: string | null = null;

      if (assetIdParam) {
        if (!/^\d{1,20}$/.test(assetIdParam)) {
          return res.status(400).json({ error: 'Invalid assetId.' });
        }
        buf = await fetchRobloxAssetBuffer(Number(assetIdParam));
        if (!buf) {
          return res.status(404).json({ error: 'Failed to fetch Roblox image.' });
        }
      } else if (urlParam) {
        if (!isAllowedRobloxImageUrl(urlParam)) {
          return res.status(400).json({ error: 'Disallowed image URL host.' });
        }
        const upstream = await fetch(urlParam, { headers: getRobloxAuthHeaders(false) });
        if (!upstream.ok) {
          return res.status(upstream.status).json({ error: 'Failed to fetch Roblox image.' });
        }
        upstreamType = upstream.headers.get('content-type');
        buf = Buffer.from(await upstream.arrayBuffer());
      } else {
        return res.status(400).json({ error: 'Provide assetId or url.' });
      }

      const mime = detectImageMime(buf, upstreamType);
      res.setHeader('Content-Type', mime);
      res.setHeader('Access-Control-Allow-Origin', '*');
      res.setHeader('Cache-Control', 'public, max-age=3600');
      return res.send(buf);
    } catch {
      return res.status(502).json({ error: 'Roblox image proxy failed.' });
    }
  });

  app.get('/api/roblox-cdn', async (req, res) => {
    const hashParam = typeof req.query.hash === 'string' ? req.query.hash.trim() : '';
    const urlParam = typeof req.query.url === 'string' ? req.query.url.trim() : '';
    const rewriteMtl = req.query.rewriteMtl === '1';

    let targetUrl: string | null = null;
    if (hashParam) {
      targetUrl = getRobloxCdnUrlFromHashOrUrl(hashParam);
    } else if (urlParam) {
      targetUrl = isAllowedRobloxImageUrl(urlParam) ? urlParam : null;
    }

    if (!targetUrl) {
      return res.status(400).json({ error: 'Provide valid Roblox CDN hash or url.' });
    }

    try {
      const upstream = await fetch(targetUrl, { headers: getRobloxAuthHeaders(true) });
      if (!upstream.ok) {
        return res.status(upstream.status).json({ error: 'Failed to fetch Roblox CDN asset.' });
      }
      const buf = Buffer.from(await upstream.arrayBuffer());
      if (rewriteMtl) {
        const rawMtl = buf.toString('utf8');
        const rewritten = rawMtl.replace(
          /^(\s*(?:map_Kd|map_Ka|map_Ks|map_d|map_Bump|bump)\s+)(.+)$/gim,
          (_m, prefix: string, ref: string) => {
            const cleanRef = ref.trim().replace(/^["']|["']$/g, '');
            const proxied = buildRobloxCdnProxyUrl(cleanRef, false);
            return proxied ? `${prefix}${proxied}` : `${prefix}${ref}`;
          }
        );
        res.setHeader('Content-Type', 'text/plain; charset=utf-8');
        res.setHeader('Cache-Control', 'public, max-age=3600');
        return res.send(rewritten);
      }

      const ct = upstream.headers.get('content-type') || detectImageMime(buf, null);
      res.setHeader('Content-Type', ct);
      res.setHeader('Cache-Control', 'public, max-age=3600');
      return res.send(buf);
    } catch {
      return res.status(502).json({ error: 'Roblox CDN proxy failed.' });
    }
  });

  app.get('/api/roblox-mesh', async (req, res) => {
    const meshIdParam = typeof req.query.meshId === 'string' ? req.query.meshId.trim() : '';
    if (!/^\d{1,20}$/.test(meshIdParam)) {
      return res.status(400).json({ error: 'Invalid meshId.' });
    }
    const meshId = Number(meshIdParam);
    const parsed = await fetchAndParseRobloxMesh(meshId);
    if (!parsed) {
      return res.status(404).json({ error: 'Roblox mesh unavailable.' });
    }
    res.setHeader('Cache-Control', 'public, max-age=3600');
    return res.json(parsed);
  });

  app.get('/api/roblox-body', async (req, res) => {
    const preset = typeof req.query.preset === 'string' ? req.query.preset.trim().toLowerCase() : '';
    const assetIdsParam = typeof req.query.assetIds === 'string' ? req.query.assetIds.trim() : '';

    let assetIds: number[] = [];
    if (preset === 'woman' || preset === 'man') {
      assetIds = OFFICIAL_ROBLOX_BODY_ASSETS[preset];
    } else if (assetIdsParam) {
      assetIds = assetIdsParam
        .split(',')
        .map((s) => Number(s.trim()))
        .filter((n) => Number.isFinite(n) && n > 0)
        .slice(0, 12);
    }

    if (assetIds.length === 0) {
      return res.status(400).json({ error: 'Provide preset=woman|man or assetIds.' });
    }

    try {
      const parts = await resolveBodyBundleParts(assetIds);
      res.setHeader('Cache-Control', 'public, max-age=3600');
      return res.json({ parts });
    } catch {
      return res.status(502).json({ error: 'Failed to resolve Roblox body meshes.' });
    }
  });

  app.get('/api/roblox-avatar', async (req, res) => {
    const rawUsername = typeof req.query.username === 'string' ? req.query.username : '';
    const username = rawUsername.trim();
    if (!username || username.length > 20 || !/^[A-Za-z0-9_]+$/.test(username)) {
      return res.status(400).json({ error: 'Enter a valid Roblox username.' });
    }

    try {
      const lookup = await fetch('https://users.roblox.com/v1/usernames/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ usernames: [username], excludeBannedUsers: false }),
      });
      if (!lookup.ok) {
        throw new Error('Roblox username lookup is temporarily unavailable.');
      }

      const lookupData = (await lookup.json()) as {
        data?: Array<{ id: number; name: string; displayName: string }>;
      };
      const user = lookupData.data?.[0];
      if (!user) {
        return res.status(404).json({ error: 'Roblox username not found.' });
      }

      const [avatarV4Res, thumbRes, headshotRes, avatar3dResult] = await Promise.all([
        fetch(`https://avatar.roblox.com/v4/avatar/users/${user.id}`, {
          headers: getRobloxAuthHeaders(true),
        }),
        fetch(
          `https://thumbnails.roblox.com/v1/users/avatar?userIds=${user.id}&size=420x420&format=Png&isCircular=false`
        ),
        fetch(
          `https://thumbnails.roblox.com/v1/users/avatar-headshot?userIds=${user.id}&size=420x420&format=Png&isCircular=false`
        ),
        resolveRobloxAvatar3DModel(user.id),
      ]);

      if (!avatarV4Res.ok) {
        throw new Error("Could not retrieve this user's avatar configuration.");
      }

      const rawAvatar = (await avatarV4Res.json()) as {
        avatarModel?: {
          scales?: Record<string, number>;
          playerAvatarType?: string;
          bodyColors?: Record<string, string>;
          assets?: Array<{
            id: number;
            name?: string;
            assetType?: { id?: number; name?: string };
          }>;
        };
        scales?: Record<string, number>;
        playerAvatarType?: string;
        bodyColors?: Record<string, string>;
        assets?: Array<{
          id: number;
          name?: string;
          assetType?: { id?: number; name?: string };
        }>;
      };

      const model = rawAvatar.avatarModel ?? rawAvatar;
      const rawAssets = Array.isArray(model.assets) ? model.assets : [];

      const categorized = rawAssets.map((asset) => {
        const assetTypeId = asset.assetType?.id ?? 0;
        const assetTypeName = asset.assetType?.name ?? 'Asset';
        const category = categorizeRobloxAsset(assetTypeId, assetTypeName);
        return {
          id: asset.id,
          name: asset.name ?? assetTypeName,
          assetTypeId,
          assetTypeName,
          category,
        };
      });

      const thumbTargetIds = categorized
        .filter((a) => a.category !== 'animation')
        .map((a) => a.id);

      const metadataTargetAssets = categorized.filter(
        (a) => a.category !== 'animation' && a.category !== 'bodyPart' && a.category !== 'other'
      );

      const [assetThumbMap, metadataPairs, thumbData, headshotData] = await Promise.all([
        fetchAssetThumbnails(thumbTargetIds),
        Promise.all(
          metadataTargetAssets.map(async (asset) => ({
            id: asset.id,
            meta: await resolveAssetMetadata(asset.id),
          }))
        ),
        thumbRes.ok
          ? ((await thumbRes.json()) as { data?: Array<{ imageUrl?: string }> })
          : Promise.resolve(null),
        headshotRes.ok
          ? ((await headshotRes.json()) as { data?: Array<{ imageUrl?: string }> })
          : Promise.resolve(null),
      ]);

      const metaMap = new Map<number, ResolvedAssetMetadata | null>(
        metadataPairs.map((pair) => [pair.id, pair.meta])
      );

      const enrichedAssets = categorized.map((asset) => {
        const meta = metaMap.get(asset.id);
        return {
          ...asset,
          thumbnailUrl: assetThumbMap.get(asset.id) ?? null,
          textureAssetId: meta?.textureAssetId ?? null,
          meshAssetId: meta?.meshAssetId ?? null,
          attachmentName: meta?.attachmentName ?? null,
          attachmentPoint: meta?.attachmentPoint ?? null,
          meshScale: meta?.meshScale ?? null,
          meshOffset: meta?.meshOffset ?? null,
        };
      });

      const rawColors = model.bodyColors ?? {};
      const bodyColors = {
        headColor: normalizeHex(rawColors.headColor, 'F5CD30'),
        torsoColor: normalizeHex(rawColors.torsoColor, 'F5CD30'),
        leftArmColor: normalizeHex(rawColors.leftArmColor, 'F5CD30'),
        rightArmColor: normalizeHex(rawColors.rightArmColor, 'F5CD30'),
        leftLegColor: normalizeHex(rawColors.leftLegColor, 'F5CD30'),
        rightLegColor: normalizeHex(rawColors.rightLegColor, 'F5CD30'),
      };

      const rawScales = model.scales ?? {};
      const scales = {
        height: typeof rawScales.height === 'number' ? rawScales.height : 1,
        width: typeof rawScales.width === 'number' ? rawScales.width : 1,
        head: typeof rawScales.head === 'number' ? rawScales.head : 1,
        depth: typeof rawScales.depth === 'number' ? rawScales.depth : 1,
        proportion: typeof rawScales.proportion === 'number' ? rawScales.proportion : 0,
        bodyType: typeof rawScales.bodyType === 'number' ? rawScales.bodyType : 0,
      };

      return res.json({
        user: { id: user.id, username: user.name, displayName: user.displayName },
        playerAvatarType: model.playerAvatarType === 'R6' ? 'R6' : 'R15',
        bodyColors,
        scales,
        thumbnail: thumbData?.data?.[0]?.imageUrl ?? null,
        headshot: headshotData?.data?.[0]?.imageUrl ?? null,
        model3d: avatar3dResult.model3d,
        model3dStatus: avatar3dResult.status,
        authConfigured: Boolean(getRobloxCookieValue() || process.env.ROBLOX_API_KEY),
        assets: enrichedAssets,
      });
    } catch (error) {
      return res.status(502).json({
        error: error instanceof Error ? error.message : 'Roblox avatar lookup failed.',
      });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexPath = path.join(distDir, 'index.html');
      if (fs.existsSync(indexPath)) {
        res.sendFile(indexPath);
      } else {
        res.status(404).send('Build output not found. Run npm run build first.');
      }
    });
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
