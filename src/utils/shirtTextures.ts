import * as THREE from 'three';
import {
  BottomPresetId,
  FemaleFaceStyle,
  LegwearId,
  MelonTint,
  OuterwearPresetId,
  ShirtPresetId,
  StudioConfig,
} from '../types/studio';
import {
  analyzeImageCanvas,
  getRobloxUrlProxySrc,
  resolveAssetImage,
  RobloxImageCache,
  sampleRegionColor,
} from './robloxAssets';

export const ROBLOX_SHIRT_UV = {
  width: 585,
  height: 559,
  torsoFront: { x: 231, y: 74, w: 128, h: 128 },
  torsoBack: { x: 427, y: 74, w: 128, h: 128 },
  torsoLeft: { x: 165, y: 74, w: 64, h: 128 },
  torsoRight: { x: 361, y: 74, w: 64, h: 128 },
  torsoTop: { x: 231, y: 8, w: 128, h: 64 },
  torsoBottom: { x: 231, y: 204, w: 128, h: 64 },
  rightArmFront: { x: 217, y: 355, w: 64, h: 128 },
  leftArmFront: { x: 308, y: 355, w: 64, h: 128 },
} as const;

export interface AvatarTextureBundle {
  atlasCanvas: HTMLCanvasElement;
  torsoFrontCanvas: HTMLCanvasElement;
  // Base Top RGBA textures (transparent wherever skin shows beneath)
  torsoFrontTex: THREE.CanvasTexture;
  torsoBackTex: THREE.CanvasTexture;
  torsoSideLeftTex: THREE.CanvasTexture;
  torsoSideRightTex: THREE.CanvasTexture;
  torsoTopTex: THREE.CanvasTexture;
  sleeveTex: THREE.CanvasTexture;
  rightSleeveTex: THREE.CanvasTexture;
  sleeveTopTex: THREE.CanvasTexture;
  rightSleeveTopTex: THREE.CanvasTexture;
  // Outerwear RGBA textures (transparent V-openings / cutouts when outerwearPreset !== 'none')
  outerFrontTex: THREE.CanvasTexture | null;
  outerBackTex: THREE.CanvasTexture | null;
  outerSideLeftTex: THREE.CanvasTexture | null;
  outerSideRightTex: THREE.CanvasTexture | null;
  outerTopTex: THREE.CanvasTexture | null;
  outerSleeveTex: THREE.CanvasTexture | null;
  outerRightSleeveTex: THREE.CanvasTexture | null;
  outerSleeveTopTex: THREE.CanvasTexture | null;
  outerRightSleeveTopTex: THREE.CanvasTexture | null;
  // Bottoms & Legwear RGBA textures
  pantsTex: THREE.CanvasTexture;
  rightPantsTex: THREE.CanvasTexture;
  torsoBottomsFrontTex: THREE.CanvasTexture;
  torsoBottomsBackTex: THREE.CanvasTexture;
  torsoBottomsSideTex: THREE.CanvasTexture;
  torsoBottomsBottomTex: THREE.CanvasTexture;
  legwearLeftTex: THREE.CanvasTexture;
  legwearRightTex: THREE.CanvasTexture;
  // Bare Skin underbody textures
  skinTorsoFrontTex: THREE.CanvasTexture;
  skinTorsoBackTex: THREE.CanvasTexture;
  skinLeftArmTex: THREE.CanvasTexture;
  skinRightArmTex: THREE.CanvasTexture;
  skinLeftLegTex: THREE.CanvasTexture;
  skinRightLegTex: THREE.CanvasTexture;
  // R15 UV textures (Bare skin + separate layered RGBA shells)
  r15TorsoTex: THREE.CanvasTexture;
  r15LeftArmTex: THREE.CanvasTexture;
  r15RightArmTex: THREE.CanvasTexture;
  r15LeftLegTex: THREE.CanvasTexture;
  r15RightLegTex: THREE.CanvasTexture;
  r15TopTorsoTex: THREE.CanvasTexture;
  r15TopLeftArmTex: THREE.CanvasTexture;
  r15TopRightArmTex: THREE.CanvasTexture;
  r15OuterTorsoTex: THREE.CanvasTexture | null;
  r15OuterLeftArmTex: THREE.CanvasTexture | null;
  r15OuterRightArmTex: THREE.CanvasTexture | null;
  r15BottomsPelvisTex: THREE.CanvasTexture;
  r15BottomsLeftLegTex: THREE.CanvasTexture;
  r15BottomsRightLegTex: THREE.CanvasTexture;
  r15LegwearLeftLegTex: THREE.CanvasTexture;
  r15LegwearRightLegTex: THREE.CanvasTexture;
  // Head & Props
  faceTex: THREE.CanvasTexture;
  melonRindTex: THREE.CanvasTexture;
  cucumberTex: THREE.CanvasTexture;
  cucumberSkinTex: THREE.CanvasTexture;
  cucumberBumpTex: THREE.CanvasTexture;
  cucumberSkinBumpTex: THREE.CanvasTexture;
  bulgeFabricTex: THREE.CanvasTexture;
  dispose: () => void;
}

function drawWovenNoise(ctx: CanvasRenderingContext2D, w: number, h: number, alpha = 0.04) {
  ctx.save();
  ctx.fillStyle = `rgba(0,0,0,${alpha})`;
  for (let y = 0; y < h; y += 3) {
    ctx.fillRect(0, y, w, 1);
  }
  ctx.fillStyle = `rgba(255,255,255,${alpha * 0.7})`;
  for (let x = 0; x < w; x += 4) {
    ctx.fillRect(x, 0, 1, h);
  }
  ctx.restore();
}

function drawNeckCollar(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  skinTone: string,
  ribColor: string,
  transparentSkin = false,
  radiusMul = 0.19
) {
  ctx.save();
  if (transparentSkin) {
    ctx.globalCompositeOperation = 'destination-out';
    ctx.beginPath();
    ctx.arc(x + w * 0.5, y, w * radiusMul, 0, Math.PI);
    ctx.closePath();
    ctx.fillStyle = '#000000';
    ctx.fill();
    ctx.globalCompositeOperation = 'source-over';
  } else {
    ctx.beginPath();
    ctx.arc(x + w * 0.5, y, w * radiusMul, 0, Math.PI);
    ctx.closePath();
    ctx.fillStyle = skinTone;
    ctx.fill();
  }
  ctx.beginPath();
  ctx.arc(x + w * 0.5, y, w * radiusMul, 0, Math.PI);
  ctx.lineWidth = Math.max(2, w * 0.028);
  ctx.strokeStyle = ribColor;
  ctx.stroke();
  ctx.restore();
}

function drawSplitGraphic(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  text: string,
  inkColor: string
) {
  const clean = (text || 'I ❤️').trim();
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // Detect if text contains a heart emoji/symbol so we can render a crisp vector heart
  const hasHeart = clean.includes('❤️') || clean.includes('❤') || clean.includes('♥');
  if (hasHeart && clean.length <= 5) {
    const labelLeft = clean.replace(/[❤️❤♥]/gu, '').trim() || 'I';
    ctx.fillStyle = inkColor;
    ctx.font = `800 ${Math.round(w * 0.31)}px "Outfit", "Plus Jakarta Sans", sans-serif`;
    ctx.fillText(labelLeft, x + w * 0.28, y + h * 0.48);

    // Crisp vector heart on right chest
    const hx = x + w * 0.7;
    const hy = y + h * 0.49;
    const hs = w * 0.17;
    ctx.beginPath();
    ctx.moveTo(hx, hy + hs * 0.72);
    ctx.bezierCurveTo(hx - hs * 1.35, hy - hs * 0.12, hx - hs * 0.65, hy - hs * 1.05, hx, hy - hs * 0.34);
    ctx.bezierCurveTo(hx + hs * 0.65, hy - hs * 1.05, hx + hs * 1.35, hy - hs * 0.12, hx, hy + hs * 0.72);
    ctx.closePath();
    ctx.fillStyle = '#e11d48';
    ctx.fill();
  } else {
    const fontSize = clean.length > 7 ? Math.round(w * 0.16) : Math.round(w * 0.23);
    ctx.fillStyle = inkColor;
    ctx.font = `800 ${fontSize}px "Outfit", "Plus Jakarta Sans", sans-serif`;
    ctx.fillText(clean, x + w * 0.5, y + h * 0.48, w * 0.88);
  }
  ctx.restore();
}

function isDarkColor(hex: string): boolean {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return false;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return 0.299 * r + 0.587 * g + 0.114 * b < 135;
}

function drawSatinBow(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  size: number,
  color: string
) {
  ctx.save();
  ctx.fillStyle = color;
  ctx.strokeStyle = 'rgba(0,0,0,0.28)';
  ctx.lineWidth = Math.max(1.2, size * 0.08);
  // Left & right ribbon loops
  ctx.beginPath();
  ctx.ellipse(cx - size * 0.55, cy, size * 0.55, size * 0.34, -0.25, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(cx + size * 0.55, cy, size * 0.55, size * 0.34, 0.25, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // Tails
  ctx.lineWidth = Math.max(2, size * 0.22);
  ctx.lineCap = 'round';
  ctx.strokeStyle = color;
  ctx.beginPath();
  ctx.moveTo(cx - size * 0.12, cy + size * 0.12);
  ctx.lineTo(cx - size * 0.45, cy + size * 0.92);
  ctx.moveTo(cx + size * 0.12, cy + size * 0.12);
  ctx.lineTo(cx + size * 0.45, cy + size * 0.92);
  ctx.stroke();
  // Center knot
  ctx.beginPath();
  ctx.arc(cx, cy, size * 0.22, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();
  ctx.restore();
}

function drawScallopLaceEdge(
  ctx: CanvasRenderingContext2D,
  x0: number,
  x1: number,
  y: number,
  radius: number,
  color: string,
  downward = true
) {
  ctx.save();
  ctx.fillStyle = color;
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.6;
  const step = Math.max(6, radius * 1.8);
  for (let x = x0 + radius; x <= x1 - radius; x += step) {
    ctx.beginPath();
    ctx.arc(x, y, radius, downward ? 0 : Math.PI, downward ? Math.PI : Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(x, y, radius * 0.5, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

function drawKnitCablePattern(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  darkBase: boolean
) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  const hi = darkBase ? 'rgba(255,255,255,0.09)' : 'rgba(255,255,255,0.34)';
  const lo = darkBase ? 'rgba(0,0,0,0.28)' : 'rgba(15,23,42,0.12)';
  const colW = 24;
  for (let cx = x + 12; cx < x + w; cx += colW) {
    ctx.strokeStyle = lo;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cx - colW * 0.45, y);
    ctx.lineTo(cx - colW * 0.45, y + h);
    ctx.stroke();

    ctx.strokeStyle = hi;
    ctx.lineWidth = 2.5;
    for (let cy = y + 8; cy < y + h; cy += 14) {
      ctx.beginPath();
      ctx.moveTo(cx - 6, cy - 4);
      ctx.lineTo(cx, cy + 3);
      ctx.lineTo(cx + 6, cy - 4);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawFishnetGrid(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  meshColor: string,
  cellSize = 18,
  lineWidth = 1.9
) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  ctx.strokeStyle = meshColor;
  ctx.lineWidth = lineWidth;
  for (let d = -h; d < w + h; d += cellSize) {
    ctx.beginPath();
    ctx.moveTo(x + d, y);
    ctx.lineTo(x + d + h, y + h);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(x + d, y + h);
    ctx.lineTo(x + d + h, y);
    ctx.stroke();
  }
  ctx.restore();
}

export function isUvTemplateDimensions(w: number, h: number): boolean {
  const ratio = w / Math.max(1, h);
  return (w === 585 && h === 559) || Math.abs(ratio - 585 / 559) < 0.04;
}

export interface ShirtAtlasOptions {
  transparentSkin?: boolean;
  overridePreset?: ShirtPresetId;
  overrideBgColor?: string;
  openFrontCutout?: boolean;
}

export function buildShirtAtlasCanvas(
  config: StudioConfig,
  loadedImage: HTMLImageElement | null,
  robloxImages: RobloxImageCache = {},
  options: ShirtAtlasOptions = {}
): HTMLCanvasElement {
  const transparentSkin = Boolean(options.transparentSkin);
  const openFrontCutout = Boolean(options.openFrontCutout);
  const activePreset = options.overridePreset ?? config.shirtPreset;
  const activeBgColor = options.overrideBgColor ?? config.shirtBgColor;

  // 2x Roblox Classic Shirt UV Atlas (1170 x 1118) for sharp WebGL mipmaps
  const scale = 2;
  const W = ROBLOX_SHIRT_UV.width * scale;
  const H = ROBLOX_SHIRT_UV.height * scale;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, W, H);

  const uv = ROBLOX_SHIRT_UV;
  const torsoSkin = config.robloxAvatar?.bodyColors.torsoColor ?? config.skinTone;
  const leftArmSkin = config.robloxAvatar?.bodyColors.leftArmColor ?? config.skinTone;
  const rightArmSkin = config.robloxAvatar?.bodyColors.rightArmColor ?? config.skinTone;

  const fillUvBox = (box: { x: number; y: number; w: number; h: number }, color: string) => {
    ctx.fillStyle = color;
    ctx.fillRect(box.x * scale, box.y * scale, box.w * scale, box.h * scale);
  };
  const fillSkinOrClearRect = (x: number, y: number, w: number, h: number, skin = torsoSkin) => {
    if (transparentSkin) {
      ctx.clearRect(x, y, w, h);
    } else {
      ctx.fillStyle = skin;
      ctx.fillRect(x, y, w, h);
    }
  };
  const fillSkinOrClearUv = (
    box: { x: number; y: number; w: number; h: number },
    skin = torsoSkin
  ) => {
    fillSkinOrClearRect(box.x * scale, box.y * scale, box.w * scale, box.h * scale, skin);
  };
  const punchTransparentRect = (x: number, y: number, w: number, h: number) => {
    if (transparentSkin) {
      ctx.clearRect(x, y, w, h);
    } else {
      ctx.fillStyle = torsoSkin;
      ctx.fillRect(x, y, w, h);
    }
  };
  const fillShortSleeve = (
    box: { x: number; y: number; w: number; h: number },
    sleeveColor: string,
    armSkin = config.skinTone
  ) => {
    const x = box.x * scale;
    const y = box.y * scale;
    const w = box.w * scale;
    const h = box.h * scale;
    const cuffY = y + h * 0.37;
    if (transparentSkin) {
      ctx.clearRect(x, y, w, h);
    } else {
      ctx.fillStyle = armSkin;
      ctx.fillRect(x, y, w, h);
    }
    ctx.fillStyle = sleeveColor;
    ctx.fillRect(x, y, w, cuffY - y);
    ctx.fillStyle = isDarkColor(sleeveColor) ? 'rgba(255,255,255,0.16)' : 'rgba(15,23,42,0.12)';
    ctx.fillRect(x, cuffY - 4, w, 4);
    if (!transparentSkin) {
      ctx.fillStyle = 'rgba(0,0,0,0.08)';
      ctx.fillRect(x, cuffY, w, 3);
    }
  };
  const fillLongSleeve = (
    box: { x: number; y: number; w: number; h: number },
    sleeveColor: string,
    doubleStripes = false
  ) => {
    const x = box.x * scale;
    const y = box.y * scale;
    const w = box.w * scale;
    const h = box.h * scale;
    ctx.fillStyle = sleeveColor;
    ctx.fillRect(x, y, w, h);
    if (doubleStripes) {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(x, y + h * 0.38, w, 14);
      ctx.fillRect(x, y + h * 0.49, w, 14);
    }
    ctx.fillStyle = isDarkColor(sleeveColor) ? 'rgba(255,255,255,0.18)' : 'rgba(15,23,42,0.14)';
    ctx.fillRect(x, y + h - 14, w, 14);
  };

  if (activePreset === 'none') {
    if (!transparentSkin) {
      fillUvBox(uv.torsoFront, torsoSkin);
      fillUvBox(uv.torsoBack, torsoSkin);
      fillUvBox(uv.torsoLeft, torsoSkin);
      fillUvBox(uv.torsoRight, torsoSkin);
      fillUvBox(uv.torsoTop, torsoSkin);
      fillUvBox(uv.torsoBottom, torsoSkin);
      fillUvBox(uv.rightArmFront, rightArmSkin);
      fillUvBox(uv.leftArmFront, leftArmSkin);
    }
    // Roblox-ToS compliant modest charcoal athletic bandeau basewear
    const baseHex = '#27272a';
    const fx0 = uv.torsoFront.x * scale;
    const fy0 = uv.torsoFront.y * scale;
    const fw0 = uv.torsoFront.w * scale;
    const fh0 = uv.torsoFront.h * scale;
    const bx0 = uv.torsoBack.x * scale;
    const by0 = uv.torsoBack.y * scale;
    ctx.fillStyle = baseHex;
    ctx.fillRect(fx0, fy0 + fh0 * 0.25, fw0, fh0 * 0.31);
    ctx.fillRect(bx0, by0 + fh0 * 0.25, fw0, fh0 * 0.31);
    ctx.fillRect(uv.torsoLeft.x * scale, uv.torsoLeft.y * scale + fh0 * 0.25, uv.torsoLeft.w * scale, fh0 * 0.31);
    ctx.fillRect(uv.torsoRight.x * scale, uv.torsoRight.y * scale + fh0 * 0.25, uv.torsoRight.w * scale, fh0 * 0.31);
    ctx.fillRect(fx0 + fw0 * 0.22, fy0, 10, fh0 * 0.26);
    ctx.fillRect(fx0 + fw0 * 0.74, fy0, 10, fh0 * 0.26);
    ctx.fillRect(bx0 + fw0 * 0.22, by0, 10, fh0 * 0.26);
    ctx.fillRect(bx0 + fw0 * 0.74, by0, 10, fh0 * 0.26);
    return canvas;
  }

  if (activePreset === 'roblox' && config.robloxAvatar) {
    if (!transparentSkin) {
      fillUvBox(uv.torsoFront, torsoSkin);
      fillUvBox(uv.torsoBack, torsoSkin);
      fillUvBox(uv.torsoLeft, torsoSkin);
      fillUvBox(uv.torsoRight, torsoSkin);
      fillUvBox(uv.torsoTop, torsoSkin);
      fillUvBox(uv.torsoBottom, torsoSkin);
      fillUvBox(uv.rightArmFront, rightArmSkin);
      fillUvBox(uv.leftArmFront, leftArmSkin);
    }

    const topAsset =
      config.robloxAvatar.assets.find((a) => a.category === 'shirt') ||
      config.robloxAvatar.assets.find((a) => a.category === 'layeredTop');
    const tshirtAsset = config.robloxAvatar.assets.find((a) => a.category === 'tshirt');

    const { img: shirtImg, isDirectTexture } = resolveAssetImage(topAsset, robloxImages);
    if (shirtImg) {
      if (isDirectTexture || isUvTemplateDimensions(shirtImg.naturalWidth, shirtImg.naturalHeight)) {
        ctx.drawImage(shirtImg, 0, 0, W, H);
      } else {
        const analyzed = analyzeImageCanvas(shirtImg);
        const b = analyzed.bounds;
        const torsoFabric = sampleRegionColor(
          analyzed.canvas,
          b.x + b.w * 0.34,
          b.y + b.h * 0.33,
          b.w * 0.30,
          b.h * 0.22,
          analyzed.dominantHex
        );
        const leftSleeveSample = sampleRegionColor(
          analyzed.canvas,
          b.x + b.w * 0.10,
          b.y + b.h * 0.35,
          b.w * 0.10,
          b.h * 0.18,
          torsoFabric
        );
        const rightSleeveSample = sampleRegionColor(
          analyzed.canvas,
          b.x + b.w * 0.74,
          b.y + b.h * 0.35,
          b.w * 0.10,
          b.h * 0.18,
          torsoFabric
        );

        const isDummyGrey = (hex: string) => {
          const clean = hex.replace('#', '');
          const r = parseInt(clean.slice(0, 2), 16) || 0;
          const g = parseInt(clean.slice(2, 4), 16) || 0;
          const bl = parseInt(clean.slice(4, 6), 16) || 0;
          const max = Math.max(r, g, bl);
          const min = Math.min(r, g, bl);
          const luma = 0.299 * r + 0.587 * g + 0.114 * bl;
          return max - min < 12 && luma > 158 && luma < 205;
        };

        const torsoIsDummyGrey = isDummyGrey(torsoFabric);
        const leftSleeveBare = !torsoIsDummyGrey && isDummyGrey(leftSleeveSample);
        const rightSleeveBare = !torsoIsDummyGrey && isDummyGrey(rightSleeveSample);

        fillUvBox(uv.torsoFront, torsoFabric);
        fillUvBox(uv.torsoBack, torsoFabric);
        fillUvBox(uv.torsoLeft, torsoFabric);
        fillUvBox(uv.torsoRight, torsoFabric);
        fillUvBox(uv.torsoTop, torsoFabric);
        fillUvBox(uv.torsoBottom, torsoFabric);

        if (leftSleeveBare) {
          fillSkinOrClearUv(uv.leftArmFront, leftArmSkin);
        } else {
          fillLongSleeve(uv.leftArmFront, leftSleeveSample, false);
          ctx.drawImage(
            analyzed.canvas,
            b.x + b.w * 0.08,
            b.y + b.h * 0.31,
            b.w * 0.14,
            b.h * 0.26,
            uv.leftArmFront.x * scale,
            uv.leftArmFront.y * scale,
            uv.leftArmFront.w * scale,
            uv.leftArmFront.h * scale
          );
        }

        if (rightSleeveBare) {
          fillSkinOrClearUv(uv.rightArmFront, rightArmSkin);
        } else {
          fillLongSleeve(uv.rightArmFront, rightSleeveSample, false);
          ctx.drawImage(
            analyzed.canvas,
            b.x + b.w * 0.72,
            b.y + b.h * 0.31,
            b.w * 0.14,
            b.h * 0.26,
            uv.rightArmFront.x * scale,
            uv.rightArmFront.y * scale,
            uv.rightArmFront.w * scale,
            uv.rightArmFront.h * scale
          );
        }

        const fx = uv.torsoFront.x * scale;
        const fy = uv.torsoFront.y * scale;
        const fw = uv.torsoFront.w * scale;
        const fh = uv.torsoFront.h * scale;
        ctx.drawImage(
          analyzed.canvas,
          b.x + b.w * 0.30,
          b.y + b.h * 0.29,
          b.w * 0.36,
          b.h * 0.29,
          fx,
          fy,
          fw,
          fh
        );
        drawWovenNoise(ctx, W, H, 0.025);
        drawNeckCollar(
          ctx,
          fx,
          fy,
          fw,
          fh,
          torsoSkin,
          isDarkColor(torsoFabric) ? 'rgba(255,255,255,0.16)' : 'rgba(15,23,42,0.14)',
          transparentSkin
        );
      }
    }

    const { img: tshirtImg } = resolveAssetImage(tshirtAsset, robloxImages);
    if (tshirtImg) {
      const fx = uv.torsoFront.x * scale;
      const fy = uv.torsoFront.y * scale;
      const fw = uv.torsoFront.w * scale;
      const fh = uv.torsoFront.h * scale;
      ctx.drawImage(tshirtImg, fx + fw * 0.14, fy + fh * 0.14, fw * 0.72, fh * 0.72);
    }

    return canvas;
  }

  if (activePreset === 'custom' && loadedImage) {
    const useTemplate =
      config.shirtUploadMode === 'uvTemplate' ||
      (config.shirtUploadMode === 'auto' &&
        isUvTemplateDimensions(loadedImage.naturalWidth, loadedImage.naturalHeight));

    if (useTemplate) {
      if (!transparentSkin) {
        fillUvBox(uv.torsoFront, config.skinTone);
        fillUvBox(uv.torsoBack, config.skinTone);
        fillUvBox(uv.torsoLeft, config.skinTone);
        fillUvBox(uv.torsoRight, config.skinTone);
        fillUvBox(uv.torsoTop, config.skinTone);
        fillUvBox(uv.torsoBottom, config.skinTone);
        fillUvBox(uv.rightArmFront, config.skinTone);
        fillUvBox(uv.leftArmFront, config.skinTone);
      }
      ctx.drawImage(loadedImage, 0, 0, W, H);
      return canvas;
    }

    const base = activeBgColor || '#f8fafc';
    const ribColor = isDarkColor(base) ? 'rgba(255,255,255,0.22)' : 'rgba(15,23,42,0.18)';
    fillUvBox(uv.torsoFront, base);
    fillUvBox(uv.torsoBack, base);
    fillUvBox(uv.torsoLeft, base);
    fillUvBox(uv.torsoRight, base);
    fillUvBox(uv.torsoTop, base);
    fillUvBox(uv.torsoBottom, base);
    fillShortSleeve(uv.rightArmFront, base, rightArmSkin);
    fillShortSleeve(uv.leftArmFront, base, leftArmSkin);

    const fx = uv.torsoFront.x * scale;
    const fy = uv.torsoFront.y * scale;
    const fw = uv.torsoFront.w * scale;
    const fh = uv.torsoFront.h * scale;
    const imgAspect = loadedImage.naturalWidth / Math.max(1, loadedImage.naturalHeight);
    let drawW = fw;
    let drawH = fw / imgAspect;
    if (drawH > fh) {
      drawH = fh;
      drawW = fh * imgAspect;
    }
    ctx.drawImage(loadedImage, fx + (fw - drawW) * 0.5, fy + (fh - drawH) * 0.5, drawW, drawH);
    drawWovenNoise(ctx, W, H, 0.03);
    drawNeckCollar(ctx, fx, fy, fw, fh, config.skinTone, ribColor, transparentSkin);
    return canvas;
  }

  // Procedural Presets
  const fx = uv.torsoFront.x * scale;
  const fy = uv.torsoFront.y * scale;
  const fw = uv.torsoFront.w * scale;
  const fh = uv.torsoFront.h * scale;
  const bx = uv.torsoBack.x * scale;
  const by = uv.torsoBack.y * scale;

  if (activePreset === 'oversizedHoodie') {
    const base = activeBgColor || '#fbcfe8';
    const dark = isDarkColor(base);
    const ribShade = dark ? 'rgba(255,255,255,0.14)' : 'rgba(15,23,42,0.12)';
    const pocketShade = dark ? 'rgba(255,255,255,0.06)' : 'rgba(15,23,42,0.08)';
    fillUvBox(uv.torsoFront, base);
    fillUvBox(uv.torsoBack, base);
    fillUvBox(uv.torsoLeft, base);
    fillUvBox(uv.torsoRight, base);
    fillUvBox(uv.torsoTop, base);
    fillUvBox(uv.torsoBottom, base);
    fillLongSleeve(uv.rightArmFront, base, false);
    fillLongSleeve(uv.leftArmFront, base, false);

    ctx.fillStyle = pocketShade;
    ctx.beginPath();
    ctx.roundRect(fx + fw * 0.2, fy + fh * 0.58, fw * 0.6, fh * 0.3, 14);
    ctx.fill();
    ctx.strokeStyle = ribShade;
    ctx.lineWidth = 2.5;
    ctx.stroke();

    ctx.fillStyle = ribShade;
    ctx.fillRect(fx, fy + fh * 0.89, fw, fh * 0.11);
    ctx.fillRect(bx, by + fh * 0.89, fw, fh * 0.11);

    ctx.strokeStyle = dark ? '#f8fafc' : '#ffffff';
    ctx.lineWidth = 4.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(fx + fw * 0.43, fy + fh * 0.16);
    ctx.quadraticCurveTo(fx + fw * 0.41, fy + fh * 0.32, fx + fw * 0.42, fy + fh * 0.46);
    ctx.moveTo(fx + fw * 0.57, fy + fh * 0.16);
    ctx.quadraticCurveTo(fx + fw * 0.59, fy + fh * 0.32, fx + fw * 0.58, fy + fh * 0.46);
    ctx.stroke();

    drawWovenNoise(ctx, W, H, 0.035);
    drawNeckCollar(
      ctx,
      fx,
      fy,
      fw,
      fh,
      config.skinTone,
      ribShade,
      transparentSkin,
      openFrontCutout ? 0.24 : 0.19
    );
    return canvas;
  }

  if (activePreset === 'graphicTee') {
    const base = activeBgColor || '#18181b';
    const dark = isDarkColor(base);
    const ink = dark ? '#f8fafc' : '#0f172a';
    const accent = dark ? '#f43f5e' : '#7c3aed';
    fillUvBox(uv.torsoFront, base);
    fillUvBox(uv.torsoBack, base);
    fillUvBox(uv.torsoLeft, base);
    fillUvBox(uv.torsoRight, base);
    fillUvBox(uv.torsoTop, base);
    fillUvBox(uv.torsoBottom, base);
    fillShortSleeve(uv.rightArmFront, base, rightArmSkin);
    fillShortSleeve(uv.leftArmFront, base, leftArmSkin);

    const cx = fx + fw * 0.5;
    const cy = fy + fh * 0.44;
    ctx.save();
    ctx.strokeStyle = accent;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(cx, cy, fw * 0.25, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = ink;
    ctx.beginPath();
    for (let p = 0; p < 8; p++) {
      const ang = (p * Math.PI) / 4 - Math.PI / 2;
      const rad = p % 2 === 0 ? fw * 0.2 : fw * 0.07;
      const px = cx + Math.cos(ang) * rad;
      const py = cy + Math.sin(ang) * rad;
      if (p === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = ink;
    ctx.font = `800 ${Math.round(fw * 0.11)}px "Outfit", sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText(
      (config.shirtGraphicText || 'NIGHTWAVE').toUpperCase(),
      cx,
      fy + fh * 0.78,
      fw * 0.84
    );
    ctx.restore();

    drawWovenNoise(ctx, W, H, 0.035);
    drawNeckCollar(
      ctx,
      fx,
      fy,
      fw,
      fh,
      config.skinTone,
      dark ? 'rgba(255,255,255,0.22)' : 'rgba(15,23,42,0.18)',
      transparentSkin
    );
    return canvas;
  }

  if (activePreset === 'knitCardigan') {
    const outer = activeBgColor || '#e9d5ff';
    const dark = isDarkColor(outer);
    const innerTee = dark ? '#e2e8f0' : '#ffffff';
    const innerEdge = dark ? 'rgba(255,255,255,0.18)' : 'rgba(15,23,42,0.14)';
    fillUvBox(uv.torsoFront, outer);
    fillUvBox(uv.torsoBack, outer);
    fillUvBox(uv.torsoLeft, outer);
    fillUvBox(uv.torsoRight, outer);
    fillUvBox(uv.torsoTop, outer);
    fillUvBox(uv.torsoBottom, outer);
    fillLongSleeve(uv.rightArmFront, outer, false);
    fillLongSleeve(uv.leftArmFront, outer, false);

    drawKnitCablePattern(ctx, fx, fy, fw, fh, dark);
    drawKnitCablePattern(ctx, bx, by, fw, fh, dark);
    drawKnitCablePattern(
      ctx,
      uv.rightArmFront.x * scale,
      uv.rightArmFront.y * scale,
      uv.rightArmFront.w * scale,
      uv.rightArmFront.h * scale,
      dark
    );
    drawKnitCablePattern(
      ctx,
      uv.leftArmFront.x * scale,
      uv.leftArmFront.y * scale,
      uv.leftArmFront.w * scale,
      uv.leftArmFront.h * scale,
      dark
    );

    // Open V-front: punch true transparent opening when stacked as Outerwear over Base Top
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(fx + fw * 0.28, fy);
    ctx.lineTo(fx + fw * 0.72, fy);
    ctx.lineTo(fx + fw * 0.56, fy + fh * 0.65);
    ctx.lineTo(fx + fw * 0.56, fy + fh);
    ctx.lineTo(fx + fw * 0.44, fy + fh);
    ctx.lineTo(fx + fw * 0.44, fy + fh * 0.65);
    ctx.closePath();
    if (openFrontCutout && transparentSkin) {
      ctx.globalCompositeOperation = 'destination-out';
      ctx.fillStyle = '#000000';
      ctx.fill();
      ctx.globalCompositeOperation = 'source-over';
    } else {
      ctx.fillStyle = innerTee;
      ctx.fill();
    }
    ctx.restore();

    ctx.strokeStyle = innerEdge;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(fx + fw * 0.28, fy);
    ctx.lineTo(fx + fw * 0.44, fy + fh * 0.65);
    ctx.lineTo(fx + fw * 0.44, fy + fh);
    ctx.moveTo(fx + fw * 0.72, fy);
    ctx.lineTo(fx + fw * 0.56, fy + fh * 0.65);
    ctx.lineTo(fx + fw * 0.56, fy + fh);
    ctx.stroke();

    ctx.fillStyle = '#78350f';
    for (let b = 0; b < 3; b++) {
      ctx.beginPath();
      ctx.arc(fx + fw * 0.4, fy + fh * (0.67 + b * 0.13), 4.5, 0, Math.PI * 2);
      ctx.fill();
    }

    drawNeckCollar(ctx, fx, fy, fw, fh, config.skinTone, innerEdge, transparentSkin);
    return canvas;
  }

  if (activePreset === 'oversizedSweater') {
    const base = activeBgColor || '#94a3b8';
    const dark = isDarkColor(base);
    const rib = dark ? 'rgba(255,255,255,0.16)' : 'rgba(15,23,42,0.14)';
    fillUvBox(uv.torsoFront, base);
    fillUvBox(uv.torsoBack, base);
    fillUvBox(uv.torsoLeft, base);
    fillUvBox(uv.torsoRight, base);
    fillUvBox(uv.torsoTop, base);
    fillUvBox(uv.torsoBottom, base);
    fillLongSleeve(uv.rightArmFront, base, false);
    fillLongSleeve(uv.leftArmFront, base, false);

    drawKnitCablePattern(ctx, fx, fy, fw, fh, dark);
    drawKnitCablePattern(ctx, bx, by, fw, fh, dark);
    drawKnitCablePattern(
      ctx,
      uv.rightArmFront.x * scale,
      uv.rightArmFront.y * scale,
      uv.rightArmFront.w * scale,
      uv.rightArmFront.h * scale,
      dark
    );
    drawKnitCablePattern(
      ctx,
      uv.leftArmFront.x * scale,
      uv.leftArmFront.y * scale,
      uv.leftArmFront.w * scale,
      uv.leftArmFront.h * scale,
      dark
    );

    ctx.fillStyle = rib;
    ctx.fillRect(fx, fy + fh * 0.88, fw, fh * 0.12);
    ctx.fillRect(bx, by + fh * 0.88, fw, fh * 0.12);
    drawNeckCollar(
      ctx,
      fx,
      fy,
      fw,
      fh,
      config.skinTone,
      rib,
      transparentSkin,
      openFrontCutout ? 0.24 : 0.19
    );
    return canvas;
  }

  if (activePreset === 'camisole') {
    const base = activeBgColor || '#f472b6';
    const laceCol = isDarkColor(base) ? 'rgba(255,255,255,0.38)' : 'rgba(255,255,255,0.85)';
    if (!transparentSkin) {
      fillUvBox(uv.torsoFront, config.skinTone);
      fillUvBox(uv.torsoBack, config.skinTone);
      fillUvBox(uv.torsoLeft, config.skinTone);
      fillUvBox(uv.torsoRight, config.skinTone);
      fillUvBox(uv.torsoTop, config.skinTone);
      fillUvBox(uv.torsoBottom, config.skinTone);
      fillUvBox(uv.rightArmFront, rightArmSkin);
      fillUvBox(uv.leftArmFront, leftArmSkin);
    }

    const camiBot = fy + fh * 0.76;
    ctx.fillStyle = base;
    ctx.beginPath();
    ctx.moveTo(fx, fy + fh * 0.25);
    ctx.quadraticCurveTo(fx + fw * 0.25, fy + fh * 0.18, fx + fw * 0.5, fy + fh * 0.27);
    ctx.quadraticCurveTo(fx + fw * 0.75, fy + fh * 0.18, fx + fw, fy + fh * 0.25);
    ctx.lineTo(fx + fw, camiBot);
    ctx.lineTo(fx, camiBot);
    ctx.closePath();
    ctx.fill();

    ctx.fillRect(bx, by + fh * 0.24, fw, fh * 0.52);
    ctx.fillRect(
      uv.torsoLeft.x * scale,
      uv.torsoLeft.y * scale + fh * 0.24,
      uv.torsoLeft.w * scale,
      fh * 0.52
    );
    ctx.fillRect(
      uv.torsoRight.x * scale,
      uv.torsoRight.y * scale + fh * 0.24,
      uv.torsoRight.w * scale,
      fh * 0.52
    );

    ctx.fillStyle = base;
    ctx.fillRect(fx + fw * 0.22, fy, 10, fh * 0.23);
    ctx.fillRect(fx + fw * 0.74, fy, 10, fh * 0.23);
    ctx.fillRect(bx + fw * 0.22, by, 10, fh * 0.27);
    ctx.fillRect(bx + fw * 0.74, by, 10, fh * 0.27);

    drawScallopLaceEdge(ctx, fx, fx + fw, fy + fh * 0.23, 5.5, laceCol, false);
    drawScallopLaceEdge(ctx, fx, fx + fw, camiBot, 5.5, laceCol, true);
    drawSatinBow(ctx, fx + fw * 0.5, fy + fh * 0.28, 12, '#ffffff');
    drawWovenNoise(ctx, W, H, 0.025);
    return canvas;
  }

  if (activePreset === 'meshTop') {
    const base = activeBgColor || '#09090b';
    if (!transparentSkin) {
      fillUvBox(uv.torsoFront, config.skinTone);
      fillUvBox(uv.torsoBack, config.skinTone);
      fillUvBox(uv.torsoLeft, config.skinTone);
      fillUvBox(uv.torsoRight, config.skinTone);
      fillUvBox(uv.torsoTop, config.skinTone);
      fillUvBox(uv.torsoBottom, config.skinTone);
      fillUvBox(uv.rightArmFront, rightArmSkin);
      fillUvBox(uv.leftArmFront, leftArmSkin);
    }

    drawFishnetGrid(ctx, fx, fy, fw, fh * 0.68, base, 16, 2.2);
    drawFishnetGrid(ctx, bx, by, fw, fh * 0.68, base, 16, 2.2);
    drawFishnetGrid(
      ctx,
      uv.torsoLeft.x * scale,
      uv.torsoLeft.y * scale,
      uv.torsoLeft.w * scale,
      fh * 0.68,
      base,
      16,
      2.2
    );
    drawFishnetGrid(
      ctx,
      uv.torsoRight.x * scale,
      uv.torsoRight.y * scale,
      uv.torsoRight.w * scale,
      fh * 0.68,
      base,
      16,
      2.2
    );
    drawFishnetGrid(
      ctx,
      uv.rightArmFront.x * scale,
      uv.rightArmFront.y * scale,
      uv.rightArmFront.w * scale,
      uv.rightArmFront.h * scale,
      base,
      16,
      2.2
    );
    drawFishnetGrid(
      ctx,
      uv.leftArmFront.x * scale,
      uv.leftArmFront.y * scale,
      uv.leftArmFront.w * scale,
      uv.leftArmFront.h * scale,
      base,
      16,
      2.2
    );

    ctx.fillStyle = base;
    ctx.fillRect(fx, fy + fh * 0.28, fw, fh * 0.28);
    ctx.fillRect(bx, by + fh * 0.28, fw, fh * 0.28);
    ctx.fillRect(
      uv.torsoLeft.x * scale,
      uv.torsoLeft.y * scale + fh * 0.28,
      uv.torsoLeft.w * scale,
      fh * 0.28
    );
    ctx.fillRect(
      uv.torsoRight.x * scale,
      uv.torsoRight.y * scale + fh * 0.28,
      uv.torsoRight.w * scale,
      fh * 0.28
    );
    drawNeckCollar(ctx, fx, fy, fw, fh, config.skinTone, base, transparentSkin);
    return canvas;
  }



  if (activePreset === 'cutoutHoodie') {
    const base = activeBgColor || '#18181b';
    fillUvBox(uv.torsoFront, base);
    fillUvBox(uv.torsoBack, base);
    fillUvBox(uv.torsoLeft, base);
    fillUvBox(uv.torsoRight, base);
    fillUvBox(uv.torsoTop, base);
    punchTransparentRect(
      uv.torsoBottom.x * scale,
      uv.torsoBottom.y * scale,
      uv.torsoBottom.w * scale,
      uv.torsoBottom.h * scale
    );
    fillLongSleeve(uv.rightArmFront, base, false);
    fillLongSleeve(uv.leftArmFront, base, false);

    // Bare midriff / belly across front, back, and sides (Y = 0.64 to 1.0)
    punchTransparentRect(fx, fy + fh * 0.64, fw, fh * 0.36);
    punchTransparentRect(bx, by + fh * 0.64, fw, fh * 0.36);
    punchTransparentRect(
      uv.torsoLeft.x * scale,
      uv.torsoLeft.y * scale + fh * 0.64,
      uv.torsoLeft.w * scale,
      fh * 0.36
    );
    punchTransparentRect(
      uv.torsoRight.x * scale,
      uv.torsoRight.y * scale + fh * 0.64,
      uv.torsoRight.w * scale,
      fh * 0.36
    );

    const cutX = fx + fw * 0.18;
    const cutY = fy + fh * 0.16;
    const cutW = fw * 0.64;
    const cutH = fh * 0.31;
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(cutX, cutY, cutW, cutH, [cutH * 0.45, cutH * 0.45, cutH * 0.3, cutH * 0.3]);
    if (transparentSkin) {
      ctx.globalCompositeOperation = 'destination-out';
      ctx.fillStyle = '#000000';
      ctx.fill();
      ctx.globalCompositeOperation = 'source-over';
    } else {
      ctx.fillStyle = config.skinTone;
      ctx.fill();
      ctx.strokeStyle = 'rgba(0, 0, 0, 0.22)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(fx + fw * 0.5, cutY + cutH * 0.32);
      ctx.lineTo(fx + fw * 0.5, cutY + cutH * 0.94);
      ctx.stroke();
    }
    ctx.restore();

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.roundRect(cutX, cutY, cutW, cutH, [cutH * 0.45, cutH * 0.45, cutH * 0.3, cutH * 0.3]);
    ctx.stroke();

    ctx.fillStyle = 'rgba(255, 255, 255, 0.1)';
    ctx.fillRect(fx, fy + fh * 0.62, fw, 4);
    ctx.fillRect(bx, by + fh * 0.62, fw, 4);

    if (!transparentSkin) {
      ctx.fillStyle = 'rgba(0, 0, 0, 0.16)';
      ctx.beginPath();
      ctx.ellipse(fx + fw * 0.5, fy + fh * 0.82, 3.5, 5.5, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    drawWovenNoise(ctx, W, H, 0.03);
    drawNeckCollar(
      ctx,
      fx,
      fy,
      fw,
      fh,
      config.skinTone,
      'rgba(255,255,255,0.22)',
      transparentSkin
    );
    return canvas;
  }

  if (activePreset === 'stripedCropHoodie') {
    const base = activeBgColor || '#18181b';
    fillUvBox(uv.torsoFront, base);
    fillUvBox(uv.torsoBack, base);
    fillUvBox(uv.torsoLeft, base);
    fillUvBox(uv.torsoRight, base);
    fillUvBox(uv.torsoTop, base);
    punchTransparentRect(
      uv.torsoBottom.x * scale,
      uv.torsoBottom.y * scale,
      uv.torsoBottom.w * scale,
      uv.torsoBottom.h * scale
    );
    fillLongSleeve(uv.rightArmFront, base, true);
    fillLongSleeve(uv.leftArmFront, base, true);

    punchTransparentRect(fx, fy + fh * 0.62, fw, fh * 0.38);
    punchTransparentRect(bx, by + fh * 0.62, fw, fh * 0.38);
    punchTransparentRect(
      uv.torsoLeft.x * scale,
      uv.torsoLeft.y * scale + fh * 0.62,
      uv.torsoLeft.w * scale,
      fh * 0.38
    );
    punchTransparentRect(
      uv.torsoRight.x * scale,
      uv.torsoRight.y * scale + fh * 0.62,
      uv.torsoRight.w * scale,
      fh * 0.38
    );

    ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
    ctx.fillRect(fx, fy + fh * 0.59, fw, 5);
    ctx.fillRect(bx, by + fh * 0.59, fw, 5);

    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(fx + fw * 0.43, fy + fh * 0.16);
    ctx.quadraticCurveTo(fx + fw * 0.41, fy + fh * 0.32, fx + fw * 0.43, fy + fh * 0.48);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(fx + fw * 0.57, fy + fh * 0.16);
    ctx.quadraticCurveTo(fx + fw * 0.59, fy + fh * 0.32, fx + fw * 0.57, fy + fh * 0.48);
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(fx + fw * 0.5, fy + fh * 0.2, 5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(fx + fw * 0.41, fy + fh * 0.48, 4, 9);
    ctx.fillRect(fx + fw * 0.55, fy + fh * 0.48, 4, 9);

    if (!transparentSkin) {
      ctx.fillStyle = 'rgba(0, 0, 0, 0.16)';
      ctx.beginPath();
      ctx.ellipse(fx + fw * 0.5, fy + fh * 0.82, 3.5, 5.5, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    drawWovenNoise(ctx, W, H, 0.03);
    drawNeckCollar(ctx, fx, fy, fw, fh, config.skinTone, '#18181b', transparentSkin);
    return canvas;
  }

  if (activePreset === 'cropTop') {
    const base = activeBgColor || '#f472b6';
    fillUvBox(uv.torsoFront, base);
    fillUvBox(uv.torsoBack, base);
    fillUvBox(uv.torsoLeft, base);
    fillUvBox(uv.torsoRight, base);
    fillUvBox(uv.torsoTop, base);
    punchTransparentRect(
      uv.torsoBottom.x * scale,
      uv.torsoBottom.y * scale,
      uv.torsoBottom.w * scale,
      uv.torsoBottom.h * scale
    );
    fillShortSleeve(uv.rightArmFront, base, rightArmSkin);
    fillShortSleeve(uv.leftArmFront, base, leftArmSkin);

    punchTransparentRect(fx, fy + fh * 0.72, fw, fh * 0.28);
    punchTransparentRect(bx, by + fh * 0.72, fw, fh * 0.28);
    punchTransparentRect(
      uv.torsoLeft.x * scale,
      uv.torsoLeft.y * scale + fh * 0.72,
      uv.torsoLeft.w * scale,
      fh * 0.28
    );
    punchTransparentRect(
      uv.torsoRight.x * scale,
      uv.torsoRight.y * scale + fh * 0.72,
      uv.torsoRight.w * scale,
      fh * 0.28
    );

    drawWovenNoise(ctx, W, H, 0.03);
    drawNeckCollar(ctx, fx, fy, fw, fh, config.skinTone, '#ffffff', transparentSkin);
    return canvas;
  }

  if (activePreset === 'dress') {
    const base = activeBgColor || '#8b5cf6';
    fillUvBox(uv.torsoFront, base);
    fillUvBox(uv.torsoBack, base);
    fillUvBox(uv.torsoLeft, base);
    fillUvBox(uv.torsoRight, base);
    fillUvBox(uv.torsoTop, base);
    fillUvBox(uv.torsoBottom, base);
    fillSkinOrClearUv(uv.rightArmFront, rightArmSkin);
    fillSkinOrClearUv(uv.leftArmFront, leftArmSkin);

    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(fx, fy + fh * 0.78, fw, 10);
    ctx.fillRect(bx, by + fh * 0.78, fw, 10);

    drawWovenNoise(ctx, W, H, 0.03);
    drawNeckCollar(ctx, fx, fy, fw, fh, config.skinTone, '#f59e0b', transparentSkin);
    return canvas;
  }

  if (activePreset === 'tankTop') {
    const base = activeBgColor || '#3b82f6';
    fillUvBox(uv.torsoFront, base);
    fillUvBox(uv.torsoBack, base);
    fillUvBox(uv.torsoLeft, base);
    fillUvBox(uv.torsoRight, base);
    fillUvBox(uv.torsoTop, base);
    fillUvBox(uv.torsoBottom, base);
    fillSkinOrClearUv(uv.rightArmFront, rightArmSkin);
    fillSkinOrClearUv(uv.leftArmFront, leftArmSkin);

    punchTransparentRect(fx + fw * 0.22, fy, fw * 0.56, fh * 0.24);
    punchTransparentRect(bx + fw * 0.22, by, fw * 0.56, fh * 0.24);

    drawWovenNoise(ctx, W, H, 0.03);
    return canvas;
  }

  if (activePreset === 'hoodie') {
    const base = activeBgColor || '#334155';
    fillUvBox(uv.torsoFront, base);
    fillUvBox(uv.torsoBack, base);
    fillUvBox(uv.torsoLeft, base);
    fillUvBox(uv.torsoRight, base);
    fillUvBox(uv.torsoTop, base);
    fillUvBox(uv.torsoBottom, base);
    fillUvBox(uv.rightArmFront, base);
    fillUvBox(uv.leftArmFront, base);

    ctx.fillStyle = '#1e293b';
    ctx.fillRect(fx + fw * 0.22, fy + fh * 0.62, fw * 0.56, fh * 0.32);
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(fx + fw * 0.42, fy + fh * 0.16);
    ctx.lineTo(fx + fw * 0.45, fy + fh * 0.48);
    ctx.moveTo(fx + fw * 0.58, fy + fh * 0.16);
    ctx.lineTo(fx + fw * 0.55, fy + fh * 0.48);
    ctx.stroke();

    drawWovenNoise(ctx, W, H, 0.03);
    drawNeckCollar(ctx, fx, fy, fw, fh, config.skinTone, '#1e293b', transparentSkin);
    return canvas;
  }

  if (activePreset === 'jacket') {
    const innerTee = activeBgColor || '#1d4ed8';
    const jacketBlack = openFrontCutout && activeBgColor ? activeBgColor : '#18181b';
    const lapelDark = isDarkColor(jacketBlack) ? '#27272a' : 'rgba(15,23,42,0.28)';
    fillUvBox(uv.torsoFront, jacketBlack);
    fillUvBox(uv.torsoBack, jacketBlack);
    fillUvBox(uv.torsoLeft, jacketBlack);
    fillUvBox(uv.torsoRight, jacketBlack);
    fillUvBox(uv.torsoTop, jacketBlack);
    fillUvBox(uv.torsoBottom, jacketBlack);
    fillUvBox(uv.rightArmFront, jacketBlack);
    fillUvBox(uv.leftArmFront, jacketBlack);

    const innerW = fw * 0.44;
    const innerX = fx + (fw - innerW) * 0.5;
    if (openFrontCutout && transparentSkin) {
      ctx.clearRect(innerX, fy, innerW, fh);
    } else {
      ctx.fillStyle = innerTee;
      ctx.fillRect(innerX, fy, innerW, fh);
      ctx.fillStyle = 'rgba(255,255,255,0.22)';
      ctx.beginPath();
      ctx.arc(fx + fw * 0.5, fy + fh * 0.46, fw * 0.11, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.fillStyle = lapelDark;
    ctx.fillRect(innerX - 7, fy, 7, fh);
    ctx.fillRect(innerX + innerW, fy, 7, fh);
    ctx.fillStyle = '#52525b';
    for (let zy = fy + 16; zy < fy + fh; zy += 12) {
      ctx.fillRect(innerX - 4, zy, 3, 5);
      ctx.fillRect(innerX + innerW + 1, zy, 3, 5);
    }

    drawWovenNoise(ctx, W, H, 0.035);
    drawNeckCollar(ctx, fx, fy, fw, fh, config.skinTone, '#3f3f46', transparentSkin);
    return canvas;
  }

  if (activePreset === 'flannel') {
    const baseRed = activeBgColor || '#b91c1c';
    const paintPlaid = (x: number, y: number, w: number, h: number) => {
      ctx.save();
      ctx.beginPath();
      ctx.rect(x, y, w, h);
      ctx.clip();
      ctx.fillStyle = baseRed;
      ctx.fillRect(x, y, w, h);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.48)';
      for (let gx = x; gx < x + w; gx += 42) {
        ctx.fillRect(gx, y, 16, h);
      }
      for (let gy = y; gy < y + h; gy += 42) {
        ctx.fillRect(x, gy, w, 16);
      }
      ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
      for (let gx = x + 22; gx < x + w; gx += 42) {
        ctx.fillRect(gx, y, 3, h);
      }
      for (let gy = y + 22; gy < y + h; gy += 42) {
        ctx.fillRect(x, gy, w, 3);
      }
      ctx.restore();
    };

    paintPlaid(fx, fy, fw, fh);
    paintPlaid(bx, by, fw, fh);
    paintPlaid(
      uv.torsoLeft.x * scale,
      uv.torsoLeft.y * scale,
      uv.torsoLeft.w * scale,
      uv.torsoLeft.h * scale
    );
    paintPlaid(
      uv.torsoRight.x * scale,
      uv.torsoRight.y * scale,
      uv.torsoRight.w * scale,
      uv.torsoRight.h * scale
    );
    paintPlaid(
      uv.torsoTop.x * scale,
      uv.torsoTop.y * scale,
      uv.torsoTop.w * scale,
      uv.torsoTop.h * scale
    );
    paintPlaid(
      uv.torsoBottom.x * scale,
      uv.torsoBottom.y * scale,
      uv.torsoBottom.w * scale,
      uv.torsoBottom.h * scale
    );
    paintPlaid(
      uv.rightArmFront.x * scale,
      uv.rightArmFront.y * scale,
      uv.rightArmFront.w * scale,
      uv.rightArmFront.h * scale
    );
    paintPlaid(
      uv.leftArmFront.x * scale,
      uv.leftArmFront.y * scale,
      uv.leftArmFront.w * scale,
      uv.leftArmFront.h * scale
    );

    if (openFrontCutout && transparentSkin) {
      // Unbuttoned open flannel revealing base top underneath
      const openW = fw * 0.34;
      const openX = fx + (fw - openW) * 0.5;
      ctx.clearRect(openX, fy, openW, fh);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.55)';
      ctx.fillRect(openX - 7, fy, 7, fh);
      ctx.fillRect(openX + openW, fy, 7, fh);
      ctx.fillStyle = '#e2e8f0';
      for (let k = 0; k < 5; k++) {
        ctx.beginPath();
        ctx.arc(openX - 4, fy + fh * (0.2 + k * 0.17), 3.5, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      ctx.fillStyle = 'rgba(15, 23, 42, 0.55)';
      ctx.fillRect(fx + fw * 0.47, fy, fw * 0.06, fh);
      ctx.fillStyle = '#e2e8f0';
      for (let k = 0; k < 5; k++) {
        ctx.beginPath();
        ctx.arc(fx + fw * 0.5, fy + fh * (0.2 + k * 0.17), 4.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    drawWovenNoise(ctx, W, H, 0.04);
    drawNeckCollar(ctx, fx, fy, fw, fh, config.skinTone, '#1e293b', transparentSkin);
    return canvas;
  }

  if (activePreset === 'stripes') {
    const base = activeBgColor || '#0f766e';
    const paintStripes = (x: number, y: number, w: number, h: number) => {
      ctx.save();
      ctx.beginPath();
      ctx.rect(x, y, w, h);
      ctx.clip();
      ctx.fillStyle = base;
      ctx.fillRect(x, y, w, h);
      ctx.fillStyle = '#f8fafc';
      for (let sy = y + 24; sy < y + h; sy += 44) {
        ctx.fillRect(x, sy, w, 14);
      }
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(x, y + h * 0.42, w, 12);
      ctx.restore();
    };

    paintStripes(fx, fy, fw, fh);
    paintStripes(bx, by, fw, fh);
    paintStripes(
      uv.torsoLeft.x * scale,
      uv.torsoLeft.y * scale,
      uv.torsoLeft.w * scale,
      uv.torsoLeft.h * scale
    );
    paintStripes(
      uv.torsoRight.x * scale,
      uv.torsoRight.y * scale,
      uv.torsoRight.w * scale,
      uv.torsoRight.h * scale
    );
    fillUvBox(uv.torsoTop, base);
    fillUvBox(uv.torsoBottom, base);
    fillShortSleeve(uv.rightArmFront, base, rightArmSkin);
    fillShortSleeve(uv.leftArmFront, base, leftArmSkin);
    drawWovenNoise(ctx, W, H, 0.03);
    drawNeckCollar(ctx, fx, fy, fw, fh, config.skinTone, '#f8fafc', transparentSkin);
    return canvas;
  }

  // Default: "I ❤️" Split Graphic Tee
  const base = activeBgColor || '#f8fafc';
  const darkBase = isDarkColor(base);
  const ink = darkBase ? '#f8fafc' : '#0f172a';
  const rib = darkBase ? 'rgba(255,255,255,0.22)' : '#cbd5e1';

  fillUvBox(uv.torsoFront, base);
  fillUvBox(uv.torsoBack, base);
  fillUvBox(uv.torsoLeft, base);
  fillUvBox(uv.torsoRight, base);
  fillUvBox(uv.torsoTop, base);
  fillUvBox(uv.torsoBottom, base);
  fillShortSleeve(uv.rightArmFront, base, rightArmSkin);
  fillShortSleeve(uv.leftArmFront, base, leftArmSkin);

  ctx.fillStyle = darkBase ? 'rgba(0,0,0,0.2)' : 'rgba(15,23,42,0.06)';
  ctx.fillRect(fx, fy, 5, fh);
  ctx.fillRect(fx + fw - 5, fy, 5, fh);

  drawSplitGraphic(ctx, fx, fy, fw, fh, config.shirtGraphicText, ink);
  drawWovenNoise(ctx, W, H, 0.03);
  drawNeckCollar(ctx, fx, fy, fw, fh, config.skinTone, rib, transparentSkin);
  return canvas;
}

function cropUvCanvas(
  atlas: HTMLCanvasElement,
  box: { x: number; y: number; w: number; h: number },
  outW = 512,
  outH = 512
): HTMLCanvasElement {
  const scale = atlas.width / ROBLOX_SHIRT_UV.width;
  const c = document.createElement('canvas');
  c.width = outW;
  c.height = outH;
  const ctx = c.getContext('2d')!;
  ctx.drawImage(
    atlas,
    box.x * scale,
    box.y * scale,
    box.w * scale,
    box.h * scale,
    0,
    0,
    outW,
    outH
  );
  return c;
}

function createCanvasTex(
  canvas: HTMLCanvasElement,
  maxAnisotropy: number,
  clamp = true
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.wrapS = clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  tex.wrapT = clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  tex.needsUpdate = true;
  return tex;
}

function applyLegwearLayer(
  ctx: CanvasRenderingContext2D,
  legwear: LegwearId,
  legwearColor: string,
  startY: number
) {
  if (legwear === 'none') return;
  const baseCol = legwearColor || '#18181b';
  const dark = isDarkColor(baseCol);
  const sockStartY = Math.max(startY, 108);

  if (legwear === 'thighHighSolid') {
    ctx.fillStyle = baseCol;
    ctx.fillRect(0, sockStartY, 256, 256 - sockStartY);
    ctx.fillStyle = dark ? 'rgba(255,255,255,0.16)' : 'rgba(15,23,42,0.14)';
    ctx.fillRect(0, sockStartY, 256, 6);
    for (let x = 0; x < 256; x += 5) {
      ctx.fillStyle = dark ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.035)';
      ctx.fillRect(x, sockStartY + 8, 1, 256 - sockStartY - 8);
    }
    return;
  }

  if (legwear === 'thighHighStriped') {
    ctx.fillStyle = baseCol;
    ctx.fillRect(0, sockStartY, 256, 256 - sockStartY);
    ctx.fillStyle = dark ? 'rgba(255,255,255,0.16)' : 'rgba(0,0,0,0.16)';
    ctx.fillRect(0, sockStartY, 256, 5);

    const stripeCol = dark ? '#ffffff' : '#18181b';
    ctx.fillStyle = stripeCol;
    ctx.fillRect(0, sockStartY + 10, 256, 6);
    ctx.fillRect(0, sockStartY + 21, 256, 6);
    ctx.fillRect(0, sockStartY + 32, 256, 6);
    return;
  }

  if (legwear === 'fishnets') {
    const netStart = Math.max(startY, 44);
    drawFishnetGrid(ctx, 0, netStart, 256, 256 - netStart, baseCol, 15, 2.1);
    // Elastic lace thigh/waist trim
    ctx.fillStyle = baseCol;
    ctx.fillRect(0, netStart, 256, 5);
    return;
  }

  if (legwear === 'sheerStockings') {
    const weltY = Math.max(startY + 6, 86);
    ctx.save();
    ctx.globalAlpha = 0.62;
    ctx.fillStyle = baseCol;
    ctx.fillRect(0, weltY, 256, 256 - weltY);
    ctx.restore();

    // Lace stay-up welt band
    ctx.fillStyle = baseCol;
    ctx.fillRect(0, weltY - 8, 256, 10);
    drawScallopLaceEdge(ctx, 0, 256, weltY - 8, 5, baseCol, false);
    return;
  }

  if (legwear === 'legWarmers') {
    // Cozy ribbed knit cuffs starting below knee (Y = 148..256)
    ctx.fillStyle = baseCol;
    ctx.fillRect(0, 148, 256, 108);
    ctx.fillStyle = dark ? 'rgba(255,255,255,0.12)' : 'rgba(15,23,42,0.09)';
    for (let x = 4; x < 256; x += 8) {
      ctx.fillRect(x, 148, 2, 108);
    }
    ctx.fillStyle = dark ? 'rgba(255,255,255,0.2)' : 'rgba(15,23,42,0.14)';
    ctx.fillRect(0, 148, 256, 6);
  }
}

function buildLegwearLayerCanvas(
  legwear: LegwearId,
  legwearColor: string,
  bottomPreset: BottomPresetId
): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 256, 256);

  if (legwear !== 'none') {
    const startY =
      bottomPreset === 'pleatedSkirt' ||
      bottomPreset === 'tennisSkirt' ||
      bottomPreset === 'tulleSkirt'
        ? 88
        : bottomPreset === 'shorts'
          ? 114
          : 108;
    applyLegwearLayer(ctx, legwear, legwearColor, startY);
  } else if (bottomPreset === 'shorts') {
    // Classic athletic tube socks under shorts when Bare Legs is chosen
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 215, 256, 41);
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(0, 222, 256, 4);
  }
  return c;
}

function buildPantsTexture(
  bottomPreset: BottomPresetId,
  skinTone: string,
  bottomColor: string,
  maxAnisotropy: number,
  config?: StudioConfig,
  robloxImages: RobloxImageCache = {},
  side: 'left' | 'right' = 'left',
  transparentSkin = true
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  const legwear = config?.legwear ?? 'none';
  const legwearColor = config?.legwearColor ?? '#18181b';

  const paintBareOrClear = (y: number, h: number) => {
    if (transparentSkin) {
      ctx.clearRect(0, y, 256, h);
    } else {
      ctx.fillStyle = skinTone;
      ctx.fillRect(0, y, 256, h);
    }
  };

  if (bottomPreset === 'none') {
    // Modest charcoal athletic base shorts so legs & pelvis remain Roblox-ToS compliant
    ctx.fillStyle = '#27272a';
    ctx.fillRect(0, 0, 256, 48);
    paintBareOrClear(48, 208);
    if (!transparentSkin && legwear !== 'none') {
      applyLegwearLayer(ctx, legwear, legwearColor, 76);
    }
    return createCanvasTex(c, maxAnisotropy);
  }

  if (bottomPreset === 'roblox' && config?.robloxAvatar) {
    const legSkin =
      side === 'left'
        ? config.robloxAvatar.bodyColors.leftLegColor
        : config.robloxAvatar.bodyColors.rightLegColor;
    if (transparentSkin) {
      ctx.clearRect(0, 0, 256, 256);
    } else {
      ctx.fillStyle = legSkin;
      ctx.fillRect(0, 0, 256, 256);
    }

    const pantsAsset =
      config.robloxAvatar.assets.find((a) => a.category === 'pants') ||
      config.robloxAvatar.assets.find((a) => a.category === 'layeredBottom');
    const { img: pantsImg, isDirectTexture } = resolveAssetImage(pantsAsset, robloxImages);

    if (pantsImg) {
      if (isDirectTexture || isUvTemplateDimensions(pantsImg.naturalWidth, pantsImg.naturalHeight)) {
        const sxRatio = pantsImg.naturalWidth / ROBLOX_SHIRT_UV.width;
        const syRatio = pantsImg.naturalHeight / ROBLOX_SHIRT_UV.height;
        const legBox =
          side === 'left' ? ROBLOX_SHIRT_UV.leftArmFront : ROBLOX_SHIRT_UV.rightArmFront;
        ctx.drawImage(
          pantsImg,
          legBox.x * sxRatio,
          legBox.y * syRatio,
          legBox.w * sxRatio,
          legBox.h * syRatio,
          0,
          0,
          256,
          256
        );
      } else {
        const analyzed = analyzeImageCanvas(pantsImg);
        const b = analyzed.bounds;
        const upperColor = sampleRegionColor(
          analyzed.canvas,
          b.x + b.w * 0.31,
          b.y + b.h * 0.63,
          b.w * 0.32,
          b.h * 0.12,
          analyzed.dominantHex
        );
        const lowerColor = sampleRegionColor(
          analyzed.canvas,
          b.x + b.w * 0.35,
          b.y + b.h * 0.78,
          b.w * 0.28,
          b.h * 0.12,
          upperColor
        );

        ctx.fillStyle = upperColor;
        ctx.fillRect(0, 0, 256, 178);
        ctx.fillStyle = lowerColor;
        ctx.fillRect(0, 178, 256, 78);

        const legSrcX = side === 'left' ? b.x + b.w * 0.29 : b.x + b.w * 0.47;
        ctx.drawImage(
          analyzed.canvas,
          legSrcX,
          b.y + b.h * 0.625,
          b.w * 0.15,
          b.h * 0.315,
          0,
          0,
          256,
          256
        );
        drawWovenNoise(ctx, 256, 256, 0.03);
      }
    }

    return createCanvasTex(c, maxAnisotropy);
  }

  const skipWaistDuplication = Boolean(config && config.bodyType !== 'man');

  if (bottomPreset === 'dolphinShorts') {
    const baseShorts = bottomColor || '#18181b';
    const trimCol = isDarkColor(baseShorts) ? '#ffffff' : '#0f172a';
    ctx.fillStyle = baseShorts;
    ctx.fillRect(0, 0, 256, 76);

    if (!skipWaistDuplication) {
      ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
      ctx.fillRect(0, 0, 256, 14);
      ctx.fillStyle = trimCol;
      ctx.fillRect(124, 4, 8, 4);
      ctx.fillRect(122, 8, 4, 9);
      ctx.fillRect(130, 8, 4, 9);
    }

    ctx.fillStyle = trimCol;
    ctx.fillRect(0, 72, 256, 4);
    ctx.lineWidth = 4;
    ctx.strokeStyle = trimCol;
    ctx.beginPath();
    ctx.arc(32, 74, 18, Math.PI, Math.PI * 2);
    ctx.arc(224, 74, 18, Math.PI, Math.PI * 2);
    ctx.stroke();

    paintBareOrClear(76, 180);
    if (!transparentSkin) {
      ctx.fillStyle = 'rgba(0, 0, 0, 0.12)';
      ctx.fillRect(0, 76, 256, 6);
      applyLegwearLayer(ctx, legwear, legwearColor, 108);
    }
    return createCanvasTex(c, maxAnisotropy);
  }

  if (
    bottomPreset === 'pleatedSkirt' ||
    bottomPreset === 'tennisSkirt' ||
    bottomPreset === 'tulleSkirt'
  ) {
    // Under-skirt safety bloomers (Y = 0..48) in matching/neutral tone
    const bloomerCol = bottomPreset === 'tennisSkirt' ? bottomColor || '#f8fafc' : '#18181b';
    ctx.fillStyle = bloomerCol;
    ctx.fillRect(0, 0, 256, 48);

    paintBareOrClear(48, 208);
    if (!transparentSkin) {
      ctx.fillStyle = 'rgba(0, 0, 0, 0.14)';
      ctx.fillRect(0, 48, 256, 8);
      applyLegwearLayer(ctx, legwear, legwearColor, 88);
    }
    return createCanvasTex(c, maxAnisotropy);
  }



  if (bottomPreset === 'momJeans') {
    const denim = bottomColor || '#60a5fa';
    ctx.fillStyle = denim;
    ctx.fillRect(0, 0, 256, 256);

    const wash = ctx.createRadialGradient(128, 112, 16, 128, 118, 96);
    wash.addColorStop(0, 'rgba(255,255,255,0.22)');
    wash.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = wash;
    ctx.fillRect(0, 24, 256, 200);

    ctx.fillStyle = 'rgba(15,23,42,0.22)';
    ctx.fillRect(0, 0, 256, 22);
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 2.2;
    ctx.setLineDash([6, 4]);
    ctx.beginPath();
    ctx.moveTo(0, 22);
    ctx.lineTo(256, 22);
    ctx.moveTo(128, 22);
    ctx.lineTo(128, 64);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(36, 26, 44, 0.1 * Math.PI, 0.52 * Math.PI);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(220, 26, 44, 0.48 * Math.PI, 0.9 * Math.PI);
    ctx.stroke();

    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.fillRect(0, 226, 256, 30);
    ctx.fillStyle = 'rgba(15,23,42,0.24)';
    ctx.fillRect(0, 224, 256, 4);

    return createCanvasTex(c, maxAnisotropy);
  }

  if (bottomPreset === 'wideLegPants') {
    const baseColor = bottomColor || '#334155';
    ctx.fillStyle = baseColor;
    ctx.fillRect(0, 0, 256, 256);

    ctx.fillStyle = 'rgba(0,0,0,0.24)';
    ctx.fillRect(0, 0, 256, 20);
    ctx.fillStyle = 'rgba(255,255,255,0.06)';
    ctx.fillRect(74, 20, 5, 220);
    ctx.fillRect(178, 20, 5, 220);
    ctx.fillStyle = 'rgba(0,0,0,0.16)';
    ctx.fillRect(80, 20, 3, 220);
    ctx.fillRect(184, 20, 3, 220);
    ctx.fillRect(0, 240, 256, 16);
    drawWovenNoise(ctx, 256, 256, 0.03);
    return createCanvasTex(c, maxAnisotropy);
  }

  if (bottomPreset === 'sweats') {
    const baseColor = bottomColor || '#1e293b';
    ctx.fillStyle = baseColor;
    ctx.fillRect(0, 0, 256, 256);

    ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
    ctx.fillRect(0, 0, 256, 18);
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(8, 0, 6, 236);
    ctx.fillRect(242, 0, 6, 236);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
    ctx.fillRect(0, 236, 256, 20);

    return createCanvasTex(c, maxAnisotropy);
  }

  if (bottomPreset === 'shorts') {
    const baseColor = bottomColor || '#2563eb';
    ctx.fillStyle = baseColor;
    ctx.fillRect(0, 0, 256, 100);
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.fillRect(0, 0, 256, 16);
    ctx.fillRect(0, 94, 256, 6);

    paintBareOrClear(100, 156);
    if (!transparentSkin) {
      if (legwear === 'none') {
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(0, 215, 256, 41);
        ctx.fillStyle = '#ef4444';
        ctx.fillRect(0, 222, 256, 4);
      } else {
        applyLegwearLayer(ctx, legwear, legwearColor, 114);
      }
    }

    return createCanvasTex(c, maxAnisotropy);
  }

  // Default: Classic Denim Jeans
  ctx.fillStyle = bottomColor || '#334155';
  ctx.fillRect(0, 0, 256, 256);

  ctx.strokeStyle = 'rgba(255,255,255,0.03)';
  ctx.lineWidth = 1.5;
  for (let i = -256; i < 256; i += 6) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + 256, 256);
    ctx.stroke();
  }

  ctx.fillStyle = 'rgba(15,23,42,0.28)';
  ctx.fillRect(0, 0, 256, 18);
  ctx.fillRect(0, 236, 256, 20);
  ctx.fillStyle = 'rgba(255,255,255,0.06)';
  ctx.beginPath();
  ctx.ellipse(128, 128, 74, 86, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = 'rgba(15,23,42,0.35)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(36, 24, 48, 0.1 * Math.PI, 0.55 * Math.PI);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(220, 24, 48, 0.45 * Math.PI, 0.9 * Math.PI);
  ctx.stroke();

  return createCanvasTex(c, maxAnisotropy);
}

function drawFeatheredFaceFromHeadRender(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement
) {
  const analyzed = analyzeImageCanvas(img);
  const b = analyzed.bounds;
  const cropW = Math.max(16, Math.round(b.w * 0.62));
  const cropH = Math.max(16, Math.round(b.h * 0.62));
  const cropX = Math.round(b.x + b.w * 0.19);
  const cropY = Math.round(b.y + b.h * 0.22);

  const tmp = document.createElement('canvas');
  tmp.width = 256;
  tmp.height = 256;
  const tctx = tmp.getContext('2d')!;
  tctx.drawImage(analyzed.canvas, cropX, cropY, cropW, cropH, 16, 16, 224, 224);

  const imgData = tctx.getImageData(0, 0, 256, 256);
  const d = imgData.data;

  // Auto-detect dummy head / skin base color from forehead & cheek bands of the rendered thumbnail itself
  // (DynamicHead thumbnails use a shaded #8a..#a8 grey dummy head regardless of avatar bodyColors.headColor)
  const samplePatch = (x0: number, y0: number, x1: number, y1: number) => {
    let rs = 0;
    let gs = 0;
    let bs = 0;
    let cnt = 0;
    for (let y = y0; y < y1; y++) {
      for (let x = x0; x < x1; x++) {
        const idx = (y * 256 + x) * 4;
        if (d[idx + 3] > 200) {
          rs += d[idx];
          gs += d[idx + 1];
          bs += d[idx + 2];
          cnt++;
        }
      }
    }
    return cnt > 0 ? [rs / cnt, gs / cnt, bs / cnt] : null;
  };

  const forehead = samplePatch(96, 36, 160, 66);
  const leftCheek = samplePatch(34, 108, 62, 152);
  const rightCheek = samplePatch(194, 108, 222, 152);
  const refs = [forehead, leftCheek, rightCheek].filter(
    (v): v is [number, number, number] => v !== null
  );
  const refLuma =
    refs.length > 0
      ? refs.reduce((acc, c) => acc + 0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2], 0) / refs.length
      : 135;

  for (let y = 0; y < 256; y++) {
    for (let x = 0; x < 256; x++) {
      const i = (y * 256 + x) * 4;
      const a = d[i + 3];
      if (a === 0) continue;

      const r = d[i];
      const g = d[i + 1];
      const bl = d[i + 2];
      const luma = 0.299 * r + 0.587 * g + 0.114 * bl;
      const chroma = Math.max(r, g, bl) - Math.min(r, g, bl);

      let minDist = 999;
      for (const ref of refs) {
        const dist = Math.hypot(r - ref[0], g - ref[1], bl - ref[2]);
        if (dist < minDist) minDist = dist;
      }

      const dx = (x - 128) / 98;
      const dy = (y - 132) / 92;
      const radial = Math.hypot(dx, dy);

      const isNeutralMannequinShade = chroma < 16 && luma > refLuma - 30 && luma < refLuma + 85;
      if (radial > 0.94 || minDist < 34 || isNeutralMannequinShade) {
        d[i + 3] = 0;
      } else if (minDist < 58) {
        d[i + 3] = Math.round(a * ((minDist - 34) / 24));
      } else if (radial > 0.76) {
        d[i + 3] = Math.round(a * (1 - (radial - 0.76) / 0.18));
      }
    }
  }
  tctx.putImageData(imgData, 0, 0);
  ctx.drawImage(tmp, 0, 0);
}

function hasTransparentDecalMargins(img: HTMLImageElement): boolean {
  const w = Math.max(1, img.naturalWidth || img.width);
  const h = Math.max(1, img.naturalHeight || img.height);
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  if (!ctx) return false;
  ctx.drawImage(img, 0, 0, w, h);
  const corners = [
    ctx.getImageData(2, 2, 1, 1).data[3],
    ctx.getImageData(Math.max(0, w - 3), 2, 1, 1).data[3],
    ctx.getImageData(2, Math.max(0, h - 3), 1, 1).data[3],
    ctx.getImageData(Math.max(0, w - 3), Math.max(0, h - 3), 1, 1).data[3],
  ];
  return corners.filter((a) => a < 24).length >= 3;
}

function buildFaceTexture(
  skinTone: string,
  _bodyType: StudioConfig['bodyType'],
  maxAnisotropy: number,
  config?: StudioConfig,
  robloxImages: RobloxImageCache = {}
): THREE.CanvasTexture {
  const SIZE = 512;
  const c = document.createElement('canvas');
  c.width = SIZE;
  c.height = SIZE;
  const ctx = c.getContext('2d')!;
  const headColor = config?.robloxAvatar?.bodyColors.headColor ?? skinTone;
  ctx.fillStyle = headColor;
  ctx.fillRect(0, 0, SIZE, SIZE);

  if (config?.robloxAvatar) {
    const faceAsset = config.robloxAvatar.assets.find((a) => a.category === 'face');
    const dynamicHeadAsset = config.robloxAvatar.assets.find((a) => a.category === 'dynamicHead');
    const { img: faceImg, isDirectTexture } = resolveAssetImage(faceAsset, robloxImages);

    if (faceImg) {
      if (isDirectTexture) {
        ctx.drawImage(faceImg, 36, 44, 440, 424);
      } else {
        const analyzed = analyzeImageCanvas(faceImg);
        const b = analyzed.bounds;
        ctx.drawImage(analyzed.canvas, b.x, b.y, b.w, b.h, 56, 68, 400, 380);
      }
      return createCanvasTex(c, maxAnisotropy);
    }

    const { img: dynImg, isDirectTexture: isDynDirect } = resolveAssetImage(
      dynamicHeadAsset,
      robloxImages
    );
    if (dynImg && isDynDirect && hasTransparentDecalMargins(dynImg)) {
      const analyzed = analyzeImageCanvas(dynImg);
      const b = analyzed.bounds;
      const aspect = b.w / Math.max(1, b.h);
      const targetW = 384;
      const targetH = Math.min(364, targetW / Math.max(0.4, aspect));
      const dx = (SIZE - targetW) * 0.5;
      const dy = (SIZE - targetH) * 0.52;
      ctx.drawImage(analyzed.canvas, b.x, b.y, b.w, b.h, dx, dy, targetW, targetH);
      return createCanvasTex(c, maxAnisotropy);
    }

    const headshotSrc = getRobloxUrlProxySrc(config.robloxAvatar.headshot);
    const headshotImg = headshotSrc ? robloxImages[headshotSrc] : null;
    const dynThumbSrc = dynamicHeadAsset?.thumbnailUrl
      ? getRobloxUrlProxySrc(dynamicHeadAsset.thumbnailUrl)
      : null;
    const dynThumbImg = dynThumbSrc ? robloxImages[dynThumbSrc] : null;
    const headRenderImg = dynThumbImg || headshotImg || dynImg;
    if (headRenderImg) {
      ctx.save();
      ctx.scale(2, 2);
      drawFeatheredFaceFromHeadRender(ctx, headRenderImg);
      ctx.restore();
      return createCanvasTex(c, maxAnisotropy);
    }
  }

  const faceStyle: FemaleFaceStyle = config?.femaleFace ?? 'sweet';
  const cxLeft = 162;
  const cxRight = 350;
  const eyeY = 278;
  const mouthY = 386;

  const drawHatchBlush = (cx: number, cy: number, side: -1 | 1, count = 6, color = 'rgba(224, 108, 144, 0.72)') => {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = 4.2;
    ctx.lineCap = 'round';
    for (let i = 0; i < count; i++) {
      const t = i / Math.max(1, count - 1) - 0.5;
      const x = cx + t * 56;
      const tilt = side === -1 ? -10 : -7;
      ctx.beginPath();
      ctx.moveTo(x - tilt * 0.5, cy - 14);
      ctx.lineTo(x + tilt * 0.5, cy + 14);
      ctx.stroke();
    }
    ctx.restore();
  };

  const drawSoftBlush = (cx: number, cy: number, rx: number, ry: number, color: string) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(1, ry / rx);
    const g = ctx.createRadialGradient(0, 0, rx * 0.12, 0, 0, rx);
    g.addColorStop(0, color);
    g.addColorStop(1, 'rgba(244, 114, 182, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, rx, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };

  if (faceStyle === 'classicSmile') {
    // Classic iconic Roblox :) face
    ctx.fillStyle = '#111827';
    ctx.beginPath();
    ctx.ellipse(186, 266, 20, 38, 0, 0, Math.PI * 2);
    ctx.ellipse(326, 266, 20, 38, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#111827';
    ctx.lineWidth = 14;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(256, 304, 72, 0.23 * Math.PI, 0.77 * Math.PI);
    ctx.stroke();

    return createCanvasTex(c, maxAnisotropy);
  }

  if (faceStyle === 'kawaii') {
    // IMG_5143: Big tall glossy dark eyes, outer corner lashes, hatch blush + :D open mouth
    drawSoftBlush(148, 344, 52, 30, 'rgba(244, 114, 182, 0.32)');
    drawSoftBlush(364, 344, 52, 30, 'rgba(244, 114, 182, 0.32)');
    drawHatchBlush(150, 356, -1, 6, 'rgba(225, 112, 148, 0.52)');
    drawHatchBlush(362, 356, 1, 6, 'rgba(225, 112, 148, 0.52)');
    drawHatchBlush(256, 326, -1, 6, 'rgba(218, 108, 138, 0.58)');

    for (const side of [-1, 1] as const) {
      const cx = side === -1 ? cxLeft : cxRight;
      ctx.save();
      // Sclera & bold dark rim
      ctx.beginPath();
      ctx.ellipse(cx, eyeY, 47, 60, side * -0.05, 0, Math.PI * 2);
      ctx.fillStyle = '#f8fafc';
      ctx.fill();
      ctx.lineWidth = 7.5;
      ctx.strokeStyle = '#241b1b';
      ctx.stroke();

      ctx.clip();
      // Large dark iris offset slightly inward
      const irisCx = cx - side * 5;
      ctx.beginPath();
      ctx.ellipse(irisCx, eyeY + 2, 36, 48, 0, 0, Math.PI * 2);
      const ig = ctx.createLinearGradient(irisCx, eyeY - 46, irisCx, eyeY + 50);
      ig.addColorStop(0, '#120d10');
      ig.addColorStop(0.62, '#1f1318');
      ig.addColorStop(1, '#582e3d');
      ctx.fillStyle = ig;
      ctx.fill();

      // Bottom inner crescent highlight
      ctx.fillStyle = 'rgba(196, 132, 152, 0.42)';
      ctx.beginPath();
      ctx.ellipse(irisCx, eyeY + 34, 22, 10, 0, 0, Math.PI * 2);
      ctx.fill();

      // Signature kawaii notched left white crescent
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(irisCx - 30, eyeY - 18);
      ctx.quadraticCurveTo(irisCx - 42, eyeY + 4, irisCx - 24, eyeY + 36);
      ctx.quadraticCurveTo(irisCx - 10, eyeY + 26, irisCx - 16, eyeY + 6);
      ctx.lineTo(irisCx - 2, eyeY + 2);
      ctx.lineTo(irisCx - 14, eyeY - 8);
      ctx.quadraticCurveTo(irisCx - 16, eyeY - 24, irisCx - 30, eyeY - 18);
      ctx.fill();

      // Glossy round catchlights
      ctx.beginPath();
      ctx.arc(irisCx + 2, eyeY - 22, 10.5, 0, Math.PI * 2);
      ctx.arc(irisCx + 15, eyeY - 14, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // 3 Cute outer eyelashes
      ctx.strokeStyle = '#181111';
      ctx.lineWidth = 6.5;
      ctx.lineCap = 'round';
      for (const [dx0, dy0, dx1, dy1] of [
        [34, -42, 46, -56],
        [42, -28, 57, -38],
        [46, -12, 60, -17],
      ]) {
        ctx.beginPath();
        ctx.moveTo(cx + side * dx0, eyeY + dy0);
        ctx.quadraticCurveTo(
          cx + side * ((dx0 + dx1) * 0.55),
          eyeY + (dy0 + dy1) * 0.5 + 3,
          cx + side * dx1,
          eyeY + dy1
        );
        ctx.stroke();
      }
    }

    // Open :D happy mouth
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(222, mouthY - 8);
    ctx.quadraticCurveTo(256, mouthY - 2, 290, mouthY - 8);
    ctx.quadraticCurveTo(286, mouthY + 34, 256, mouthY + 34);
    ctx.quadraticCurveTo(226, mouthY + 34, 222, mouthY - 8);
    ctx.closePath();
    ctx.fillStyle = '#c05c76';
    ctx.fill();
    ctx.lineWidth = 4.5;
    ctx.strokeStyle = '#7c2b43';
    ctx.stroke();
    ctx.clip();

    ctx.fillStyle = '#8b2f49';
    ctx.beginPath();
    ctx.ellipse(256, mouthY - 6, 40, 15, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    return createCanvasTex(c, maxAnisotropy);
  }

  if (faceStyle === 'catSmile') {
    // IMG_5145: Bold rounded shaded anime eyes, round cheek blush, wavy :3 mouth
    drawSoftBlush(158, 344, 40, 34, 'rgba(196, 114, 118, 0.36)');
    drawSoftBlush(354, 344, 40, 34, 'rgba(196, 114, 118, 0.36)');

    for (const side of [-1, 1] as const) {
      const cx = side === -1 ? cxLeft : cxRight;
      ctx.save();
      // Eye shape with slight inner rounding
      ctx.beginPath();
      ctx.ellipse(cx, eyeY, 54, 54, 0, 0, Math.PI * 2);
      ctx.fillStyle = '#f8fafc';
      ctx.fill();
      ctx.clip();

      // Cool grey top eyelid shade
      ctx.fillStyle = '#b4b8bf';
      ctx.beginPath();
      ctx.ellipse(cx, eyeY - 26, 62, 42, 0, 0, Math.PI * 2);
      ctx.fill();

      // Inner shaded iris
      const irisCx = cx - side * 14;
      const irisCy = eyeY + 8;
      ctx.beginPath();
      ctx.ellipse(irisCx, irisCy, 25, 34, 0, 0, Math.PI * 2);
      const ig = ctx.createLinearGradient(irisCx, irisCy - 32, irisCx, irisCy + 34);
      ig.addColorStop(0, '#52525b');
      ig.addColorStop(0.55, '#71717a');
      ig.addColorStop(1, '#d4d4d8');
      ctx.fillStyle = ig;
      ctx.fill();
      ctx.lineWidth = 5;
      ctx.strokeStyle = '#18181b';
      ctx.stroke();

      // Pupil + soft inner shine
      ctx.fillStyle = '#3f3f46';
      ctx.beginPath();
      ctx.ellipse(irisCx, irisCy - 4, 13, 18, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(irisCx - 16, irisCy - 8, 12, 0, Math.PI * 2);
      ctx.arc(irisCx - 5, irisCy + 19, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Thick bold black upper arch + winged corner lash
      ctx.fillStyle = '#141416';
      ctx.beginPath();
      ctx.moveTo(cx - side * 46, eyeY - 28);
      ctx.quadraticCurveTo(cx + side * 4, eyeY - 76, cx + side * 56, eyeY + 18);
      ctx.lineTo(cx + side * 72, eyeY + 26);
      ctx.lineTo(cx + side * 48, eyeY + 38);
      ctx.quadraticCurveTo(cx + side * 42, eyeY - 42, cx - side * 46, eyeY - 12);
      ctx.closePath();
      ctx.fill();
    }

    // Wavy :3 cat mouth
    ctx.strokeStyle = '#141416';
    ctx.lineWidth = 7.5;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(202, mouthY - 10);
    ctx.quadraticCurveTo(228, mouthY + 12, 256, mouthY - 8);
    ctx.quadraticCurveTo(284, mouthY + 12, 310, mouthY - 10);
    ctx.stroke();

    return createCanvasTex(c, maxAnisotropy);
  }

  if (faceStyle === 'aquaPop') {
    // IMG_5146: Thick outlined anime eyes with bright aqua-teal crescent + subtle brows & cute smile
    for (const side of [-1, 1] as const) {
      const cx = side === -1 ? cxLeft : cxRight;
      // Tiny high curved eyebrow
      ctx.strokeStyle = '#18181b';
      ctx.lineWidth = 5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(cx - 22, eyeY - 84);
      ctx.quadraticCurveTo(cx, eyeY - 94, cx + 22, eyeY - 84);
      ctx.stroke();

      ctx.save();
      ctx.beginPath();
      ctx.ellipse(cx, eyeY + 6, 52, 54, 0, 0, Math.PI * 2);
      ctx.fillStyle = '#e5e7eb';
      ctx.fill();
      ctx.lineWidth = 7;
      ctx.strokeStyle = '#14171c';
      ctx.stroke();
      ctx.clip();

      // Thick dark navy iris
      const irisCx = cx - side * 4;
      ctx.fillStyle = '#141b24';
      ctx.beginPath();
      ctx.ellipse(irisCx, eyeY + 10, 40, 44, 0, 0, Math.PI * 2);
      ctx.fill();

      // Bright aqua lower crescent
      ctx.fillStyle = '#4eaeb0';
      ctx.beginPath();
      ctx.arc(irisCx, eyeY + 16, 30, 0.1 * Math.PI, 0.9 * Math.PI);
      ctx.fill();
      ctx.fillStyle = '#141b24';
      ctx.beginPath();
      ctx.ellipse(irisCx, eyeY + 10, 22, 21, 0, 0, Math.PI * 2);
      ctx.fill();

      // Big crisp soft-white top catchlight
      ctx.fillStyle = '#d1d5db';
      ctx.beginPath();
      ctx.ellipse(irisCx - 2, eyeY - 8, 22, 20, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Spiky outer eyelashes
      ctx.strokeStyle = '#14171c';
      ctx.lineWidth = 6;
      ctx.lineCap = 'round';
      for (const [dx0, dy0, dx1, dy1] of [
        [34, -34, 48, -46],
        [45, -16, 62, -20],
        [49, 4, 68, 8],
        [40, 32, 54, 44],
        [24, 46, 30, 58],
      ]) {
        ctx.beginPath();
        ctx.moveTo(cx + side * dx0, eyeY + 6 + dy0);
        ctx.lineTo(cx + side * dx1, eyeY + 6 + dy1);
        ctx.stroke();
      }
    }

    // Dainty small smile + lower lip hint
    ctx.fillStyle = 'rgba(205, 118, 92, 0.55)';
    ctx.beginPath();
    ctx.ellipse(256, mouthY + 8, 18, 6, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#14171c';
    ctx.lineWidth = 6.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(232, mouthY - 4);
    ctx.quadraticCurveTo(256, mouthY + 12, 280, mouthY - 4);
    ctx.stroke();

    return createCanvasTex(c, maxAnisotropy);
  }

  if (faceStyle === 'happyBlush') {
    // IMG_5147: > < closed happy eyes + hatch blush + wide :D mouth
    drawHatchBlush(150, 342, -1, 6, 'rgba(220, 108, 148, 0.85)');
    drawHatchBlush(362, 342, 1, 6, 'rgba(220, 108, 148, 0.85)');

    for (const side of [-1, 1] as const) {
      const cx = side === -1 ? 156 : 356;
      // High thin curved eyebrow
      ctx.strokeStyle = '#18181b';
      ctx.lineWidth = 5.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(cx - side * 52, 212);
      ctx.quadraticCurveTo(cx - side * 4, 174, cx + side * 48, 190);
      ctx.stroke();

      // Chunky curved happy closed eye + outer lashes
      ctx.fillStyle = '#141416';
      ctx.beginPath();
      ctx.moveTo(cx - side * 46, eyeY - 12);
      ctx.quadraticCurveTo(cx + side * 8, eyeY - 56, cx + side * 58, eyeY - 10);
      ctx.lineTo(cx + side * 74, eyeY - 12);
      ctx.lineTo(cx + side * 58, eyeY + 2);
      ctx.lineTo(cx + side * 70, eyeY + 14);
      ctx.lineTo(cx + side * 42, eyeY + 14);
      ctx.quadraticCurveTo(cx + side * 6, eyeY - 18, cx - side * 40, eyeY + 4);
      ctx.closePath();
      ctx.fill();
    }

    // Wide cheerful :D mouth
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(192, mouthY - 12);
    ctx.quadraticCurveTo(256, mouthY - 18, 320, mouthY - 12);
    ctx.quadraticCurveTo(324, mouthY + 62, 256, mouthY + 62);
    ctx.quadraticCurveTo(188, mouthY + 62, 192, mouthY - 12);
    ctx.closePath();
    ctx.fillStyle = '#c86a84';
    ctx.fill();
    ctx.lineWidth = 6;
    ctx.strokeStyle = '#993855';
    ctx.stroke();
    ctx.clip();

    ctx.fillStyle = '#963552';
    ctx.beginPath();
    ctx.ellipse(256, mouthY - 8, 72, 22, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    return createCanvasTex(c, maxAnisotropy);
  }

  if (faceStyle === 'sleek') {
    // Sleek 2D anime face with flat heavy upper lashes & confident smirk
    for (const side of [-1, 1] as const) {
      const cx = side === -1 ? cxLeft : cxRight;
      ctx.strokeStyle = '#111827';
      ctx.lineWidth = 6.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(cx - side * 38, eyeY - 46);
      ctx.lineTo(cx + side * 42, eyeY - 36);
      ctx.stroke();

      ctx.save();
      ctx.beginPath();
      ctx.moveTo(cx - 44, eyeY - 8);
      ctx.lineTo(cx + 44, eyeY - 8);
      ctx.quadraticCurveTo(cx + 38, eyeY + 24, cx, eyeY + 24);
      ctx.quadraticCurveTo(cx - 38, eyeY + 24, cx - 44, eyeY - 8);
      ctx.closePath();
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.clip();

      ctx.fillStyle = '#111827';
      ctx.beginPath();
      ctx.ellipse(cx + side * 2, eyeY + 4, 22, 24, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(cx + side * 2 - 7, eyeY + 2, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Thick sleek flat top lid + sharp lashes
      ctx.fillStyle = '#09090b';
      ctx.beginPath();
      ctx.moveTo(cx - side * 46, eyeY - 12);
      ctx.lineTo(cx + side * 56, eyeY - 10);
      ctx.lineTo(cx + side * 44, eyeY + 2);
      ctx.lineTo(cx - side * 44, eyeY + 1);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = '#09090b';
      ctx.lineWidth = 4.5;
      ctx.lineCap = 'round';
      for (const [dx0, dy0, dx1, dy1] of [
        [46, -8, 62, -16],
        [42, -2, 58, -4],
      ]) {
        ctx.beginPath();
        ctx.moveTo(cx + side * dx0, eyeY + dy0);
        ctx.lineTo(cx + side * dx1, eyeY + dy1);
        ctx.stroke();
      }
    }

    // Crooked confident grin
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(212, mouthY + 8);
    ctx.quadraticCurveTo(256, mouthY - 8, 296, mouthY - 4);
    ctx.quadraticCurveTo(288, mouthY + 20, 212, mouthY + 12);
    ctx.closePath();
    ctx.fillStyle = '#f8fafc';
    ctx.fill();
    ctx.lineWidth = 5.5;
    ctx.strokeStyle = '#09090b';
    ctx.stroke();
    ctx.restore();

    return createCanvasTex(c, maxAnisotropy);
  }

  if (faceStyle === 'baddie') {
    // IMG_5144: Feathered brows, winged lashes, freckles, plump glossy two-tone lips
    drawSoftBlush(150, 326, 66, 36, 'rgba(210, 96, 86, 0.24)');
    drawSoftBlush(362, 326, 66, 36, 'rgba(210, 96, 86, 0.24)');

    // Nose & upper cheek freckles
    ctx.fillStyle = 'rgba(104, 46, 22, 0.45)';
    for (const [fx, fy, r] of [
      [234, 306, 2.2],
      [248, 314, 2.5],
      [264, 312, 2.1],
      [278, 304, 2.4],
      [220, 322, 2.0],
      [292, 320, 2.2],
      [152, 330, 2.0],
      [168, 336, 1.8],
      [344, 336, 1.8],
      [360, 328, 2.0],
    ]) {
      ctx.beginPath();
      ctx.arc(fx, fy, r, 0, Math.PI * 2);
      ctx.fill();
    }

    for (const side of [-1, 1] as const) {
      const cx = side === -1 ? cxLeft : cxRight;

      // Sculpted feathered brow
      ctx.save();
      ctx.fillStyle = '#18100d';
      ctx.beginPath();
      ctx.moveTo(cx - side * 48, eyeY - 56);
      ctx.quadraticCurveTo(cx + side * 6, eyeY - 76, cx + side * 58, eyeY - 52);
      ctx.quadraticCurveTo(cx + side * 4, eyeY - 62, cx - side * 46, eyeY - 46);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // Warm brown crease eyeshadow
      ctx.fillStyle = 'rgba(92, 46, 36, 0.24)';
      ctx.beginPath();
      ctx.ellipse(cx, eyeY - 12, 50, 22, side * -0.1, Math.PI, Math.PI * 2);
      ctx.fill();

      // Almond sclera + rich brown iris
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(cx - side * 44, eyeY + 4);
      ctx.quadraticCurveTo(cx, eyeY - 26, cx + side * 48, eyeY - 4);
      ctx.quadraticCurveTo(cx, eyeY + 26, cx - side * 44, eyeY + 4);
      ctx.closePath();
      ctx.fillStyle = '#f1f5f9';
      ctx.fill();
      ctx.clip();

      const irisGrad = ctx.createLinearGradient(cx, eyeY - 22, cx, eyeY + 22);
      irisGrad.addColorStop(0, '#140c0a');
      irisGrad.addColorStop(0.55, '#3b2219');
      irisGrad.addColorStop(1, '#714a3b');
      ctx.fillStyle = irisGrad;
      ctx.beginPath();
      ctx.arc(cx, eyeY + 2, 22, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#09090b';
      ctx.beginPath();
      ctx.arc(cx, eyeY + 1, 10, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(cx - 5, eyeY - 6, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Sharp winged liner + fanned upper & lower lashes
      ctx.fillStyle = '#09090b';
      ctx.beginPath();
      ctx.moveTo(cx - side * 46, eyeY + 4);
      ctx.quadraticCurveTo(cx, eyeY - 28, cx + side * 48, eyeY - 8);
      ctx.lineTo(cx + side * 74, eyeY - 22);
      ctx.lineTo(cx + side * 48, eyeY);
      ctx.quadraticCurveTo(cx, eyeY - 15, cx - side * 44, eyeY + 6);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = '#09090b';
      ctx.lineWidth = 3.2;
      ctx.lineCap = 'round';
      for (let i = -3; i <= 4; i++) {
        const t = i / 4;
        const bx = cx + side * (t * 38);
        const by = eyeY - 12 - (1 - t * t) * 8;
        ctx.beginPath();
        ctx.moveTo(bx, by);
        ctx.quadraticCurveTo(bx + side * (8 + i * 2), by - 14, bx + side * (16 + i * 3), by - 24);
        ctx.stroke();
      }
      ctx.lineWidth = 2.2;
      for (let i = -2; i <= 2; i++) {
        const bx = cx + side * (i * 14);
        const by = eyeY + 16;
        ctx.beginPath();
        ctx.moveTo(bx, by);
        ctx.lineTo(bx + side * i * 2.5, by + 11);
        ctx.stroke();
      }
    }

    // Plump glossy two-tone lips
    ctx.save();
    ctx.fillStyle = '#8b4144';
    ctx.beginPath();
    ctx.moveTo(214, mouthY);
    ctx.quadraticCurveTo(240, mouthY - 22, 256, mouthY - 14);
    ctx.quadraticCurveTo(272, mouthY - 22, 298, mouthY);
    ctx.quadraticCurveTo(256, mouthY + 6, 214, mouthY);
    ctx.fill();

    ctx.fillStyle = '#a45354';
    ctx.beginPath();
    ctx.moveTo(216, mouthY);
    ctx.quadraticCurveTo(256, mouthY + 34, 296, mouthY);
    ctx.quadraticCurveTo(256, mouthY + 6, 216, mouthY);
    ctx.fill();

    ctx.strokeStyle = '#2a0d0e';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(208, mouthY);
    ctx.quadraticCurveTo(240, mouthY + 4, 256, mouthY + 8);
    ctx.quadraticCurveTo(272, mouthY + 4, 304, mouthY);
    ctx.stroke();

    ctx.fillStyle = 'rgba(255, 255, 255, 0.52)';
    ctx.beginPath();
    ctx.ellipse(256, mouthY + 14, 15, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    return createCanvasTex(c, maxAnisotropy);
  }

  // 'sweet' (Classic Woman) & 'wink' (Classic Wink) — IMG_5142 classic Roblox eyes & lips
  if (faceStyle === 'wink') {
    drawSoftBlush(154, 344, 48, 26, 'rgba(244, 114, 182, 0.28)');
    drawSoftBlush(358, 344, 48, 26, 'rgba(244, 114, 182, 0.28)');
  }

  for (const side of [-1, 1] as const) {
    const cx = side === -1 ? cxLeft : cxRight;
    const isWinking = faceStyle === 'wink' && side === 1;

    // Classic arched Roblox Woman eyebrow
    ctx.strokeStyle = '#18181b';
    ctx.lineWidth = 6.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx - side * 40, eyeY - 46);
    ctx.quadraticCurveTo(cx + side * 4, eyeY - 68, cx + side * 44, eyeY - (isWinking ? 52 : 44));
    ctx.stroke();

    if (isWinking) {
      ctx.strokeStyle = '#09090b';
      ctx.lineWidth = 9;
      ctx.beginPath();
      ctx.moveTo(cx - 38, eyeY + 4);
      ctx.quadraticCurveTo(cx - 2, eyeY - 24, cx + 38, eyeY + 6);
      ctx.stroke();

      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(cx + 30, eyeY);
      ctx.lineTo(cx + 48, eyeY - 12);
      ctx.moveTo(cx + 36, eyeY + 8);
      ctx.lineTo(cx + 52, eyeY + 4);
      ctx.stroke();
      continue;
    }

    // Crisp almond Roblox Woman eye
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(cx - side * 44, eyeY + 6);
    ctx.quadraticCurveTo(cx, eyeY - 36, cx + side * 46, eyeY - 2);
    ctx.quadraticCurveTo(cx, eyeY + 34, cx - side * 44, eyeY + 6);
    ctx.closePath();
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.lineWidth = 7;
    ctx.strokeStyle = '#0f172a';
    ctx.stroke();
    ctx.clip();

    // Rich dark pupil/iris with crisp white catchlight
    ctx.fillStyle = '#1e1b18';
    ctx.beginPath();
    ctx.arc(cx, eyeY + 2, 23, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#09090b';
    ctx.beginPath();
    ctx.arc(cx, eyeY + 2, 12, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(cx - 8, eyeY - 7, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Crisp upper lash line + outer wing
    ctx.strokeStyle = '#09090b';
    ctx.lineWidth = 8.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx - side * 44, eyeY + 4);
    ctx.quadraticCurveTo(cx, eyeY - 36, cx + side * 52, eyeY - 6);
    ctx.stroke();
  }

  if (faceStyle === 'wink') {
    // Cheeky smirk + soft rosy tint
    ctx.fillStyle = 'rgba(225, 29, 72, 0.42)';
    ctx.beginPath();
    ctx.ellipse(256, mouthY + 6, 26, 9, -0.08, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 6.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(218, mouthY + 4);
    ctx.quadraticCurveTo(258, mouthY + 18, 294, mouthY - 8);
    ctx.stroke();
  } else {
    // Classic Roblox Woman coral-peach lips + dark smile curve
    ctx.fillStyle = '#e07a72';
    ctx.beginPath();
    ctx.moveTo(218, mouthY);
    ctx.quadraticCurveTo(240, mouthY - 14, 256, mouthY - 8);
    ctx.quadraticCurveTo(272, mouthY - 14, 294, mouthY);
    ctx.quadraticCurveTo(256, mouthY + 24, 218, mouthY);
    ctx.fill();

    ctx.strokeStyle = '#111827';
    ctx.lineWidth = 5.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(212, mouthY - 2);
    ctx.quadraticCurveTo(256, mouthY + 12, 300, mouthY - 2);
    ctx.stroke();
  }

  return createCanvasTex(c, maxAnisotropy);
}

export function buildMelonRindTexture(
  tint: MelonTint,
  addStripes: boolean,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const palette: Record<MelonTint, { base: string; stripe: string; light: string }> = {
    classic: { base: '#2e9836', stripe: '#14521a', light: '#56c45f' },
    crimson: { base: '#268030', stripe: '#0e3a16', light: '#44a84e' },
    golden: { base: '#bcae2a', stripe: '#6e6616', light: '#e2d452' },
  };
  const colors = palette[tint];
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, colors.light);
  grad.addColorStop(0.5, colors.base);
  grad.addColorStop(1, colors.stripe);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 256);

  if (addStripes) {
    const stripeCount = 8;
    for (let s = 0; s < stripeCount; s++) {
      const cx = ((s + 0.5) / stripeCount) * 512;
      ctx.beginPath();
      for (let y = 0; y <= 256; y += 8) {
        const wave = Math.sin(y * 0.14 + s * 1.4) * 6 + Math.sin(y * 0.31) * 3;
        const halfW = (Math.sin((y / 256) * Math.PI) * 16 + 4) + wave * 0.4;
        if (y === 0) ctx.moveTo(cx - halfW, y);
        else ctx.lineTo(cx - halfW, y);
      }
      for (let y = 256; y >= 0; y -= 8) {
        const wave = Math.sin(y * 0.14 + s * 1.4) * 6 + Math.sin(y * 0.31) * 3;
        const halfW = (Math.sin((y / 256) * Math.PI) * 16 + 4) - wave * 0.4;
        ctx.lineTo(cx + halfW, y);
      }
      ctx.closePath();
      ctx.fillStyle = colors.stripe;
      ctx.fill();
    }
  }

  return createCanvasTex(c, maxAnisotropy, false);
}

export function buildCucumberTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const W = 512;
  const H = 512;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;

  // Vertical gradient from blossom tip (y=0, v=1) down to stem root (y=H, v=0)
  const vGrad = ctx.createLinearGradient(0, 0, 0, H);
  vGrad.addColorStop(0, '#41a14a');
  vGrad.addColorStop(0.16, '#2d8437');
  vGrad.addColorStop(0.45, '#25702f');
  vGrad.addColorStop(0.85, '#1d5b24');
  vGrad.addColorStop(1, '#14441a');
  ctx.fillStyle = vGrad;
  ctx.fillRect(0, 0, W, H);

  // Seamless longitudinal botanical cucumber ribs (wrap cleanly at u=0 and u=1)
  const ribCount = 10;
  for (let x = 0; x < W; x += 2) {
    const u = x / W;
    const primary = Math.sin(u * Math.PI * 2 * ribCount);
    const secondary = Math.sin(u * Math.PI * 2 * (ribCount * 2) + 0.8) * 0.4;
    const wave = primary + secondary;
    if (wave > 0.15) {
      ctx.fillStyle = `rgba(167, 243, 208, ${Math.min(0.22, wave * 0.13)})`;
      ctx.fillRect(x, 0, 2, H);
    } else if (wave < -0.15) {
      ctx.fillStyle = `rgba(6, 36, 12, ${Math.min(0.28, -wave * 0.18)})`;
      ctx.fillRect(x, 0, 2, H);
    }
  }

  // Subtle organic mottled bands and faint tip blossom gradient at y=0..120
  const tipTint = ctx.createLinearGradient(0, 0, 0, 128);
  tipTint.addColorStop(0, 'rgba(190, 242, 100, 0.24)');
  tipTint.addColorStop(0.55, 'rgba(134, 239, 172, 0.10)');
  tipTint.addColorStop(1, 'rgba(134, 239, 172, 0)');
  ctx.fillStyle = tipTint;
  ctx.fillRect(0, 0, W, 128);

  // Subtle neck constriction shadow band around coronal swell (v ~ 0.65 -> y ~ 179)
  const neckShade = ctx.createLinearGradient(0, 152, 0, 204);
  neckShade.addColorStop(0, 'rgba(5, 32, 10, 0)');
  neckShade.addColorStop(0.5, 'rgba(5, 32, 10, 0.22)');
  neckShade.addColorStop(1, 'rgba(5, 32, 10, 0)');
  ctx.fillStyle = neckShade;
  ctx.fillRect(0, 152, W, 52);

  // Organic fine vertical striations
  for (let i = 0; i < 160; i++) {
    const sx = ((i * 89 + 17) % W);
    const sy = ((i * 151) % (H - 40)) + 16;
    const sh = 18 + (i % 5) * 14;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(187, 247, 208, 0.09)' : 'rgba(8, 42, 14, 0.12)';
    ctx.fillRect(sx, sy, 2, sh);
  }

  // Deterministic raised cucumber tubercles/bumps with soft shadow + pale highlight
  for (let i = 0; i < 240; i++) {
    const sx = ((i * 131 + 29) % (W - 12)) + 6;
    const sy = ((i * 227 + 19) % (H - 24)) + 12;
    const r = 2.0 + (i % 4) * 0.9;
    ctx.fillStyle = 'rgba(6, 36, 12, 0.36)';
    ctx.beginPath();
    ctx.arc(sx, sy + 1.8, r * 1.12, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = 'rgba(167, 243, 208, 0.38)';
    ctx.beginPath();
    ctx.arc(sx, sy, r * 0.72, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = 'rgba(236, 253, 245, 0.45)';
    ctx.beginPath();
    ctx.arc(sx - r * 0.18, sy - r * 0.22, r * 0.3, 0, Math.PI * 2);
    ctx.fill();
  }

  // Subtle blossom-end scar dot at the tip apex (y=0..18)
  ctx.fillStyle = 'rgba(20, 62, 24, 0.45)';
  ctx.fillRect(0, 0, W, 14);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.needsUpdate = true;
  return tex;
}

export function buildCucumberSkinTexture(
  skinTone: string,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const W = 512;
  const H = 512;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;

  const base = new THREE.Color(skinTone || '#935d3b');
  const hsl = { h: 0, s: 0, l: 0 };
  base.getHSL(hsl);

  // Subtle natural shaft warmth & anatomical glans flush blended harmoniously with torso skinTone
  const shaftMid = new THREE.Color().setHSL(
    hsl.h,
    Math.min(1, hsl.s * 1.05 + 0.015),
    Math.max(0.08, hsl.l * 0.96)
  );
  const sulcusCol = new THREE.Color().setHSL(
    (hsl.h + 0.97) % 1,
    Math.min(1, hsl.s * 1.14 + 0.04),
    Math.max(0.07, hsl.l * 0.80)
  );
  const glansCol = new THREE.Color().setHSL(
    (hsl.h + 0.955) % 1,
    Math.min(0.82, hsl.s * 1.24 + 0.12),
    THREE.MathUtils.clamp(hsl.l * 0.88 + 0.03, 0.14, 0.72)
  );
  const highlightCol = new THREE.Color().setHSL(
    hsl.h,
    Math.max(0.08, hsl.s * 0.86),
    Math.min(0.94, hsl.l * 1.14 + 0.04)
  );

  // Smooth vertical anatomical shading:
  // y=0 is UV v=1 (tip apex), y=H is UV v=0 (root flush against torso skin -> exact `base` skinTone!)
  const vGrad = ctx.createLinearGradient(0, 0, 0, H);
  vGrad.addColorStop(0.0, `#${glansCol.getHexString()}`);
  vGrad.addColorStop(0.20, `#${glansCol.getHexString()}`);
  vGrad.addColorStop(0.28, `#${sulcusCol.getHexString()}`);
  vGrad.addColorStop(0.36, `#${shaftMid.getHexString()}`);
  vGrad.addColorStop(0.76, `#${base.getHexString()}`);
  vGrad.addColorStop(1.0, `#${base.getHexString()}`);
  ctx.fillStyle = vGrad;
  ctx.fillRect(0, 0, W, H);

  // Soft coronal ridge highlight & neck groove shadow (matches geometry t=0.80 / t=0.69 -> y ~ 102 / 158)
  const hr = Math.round(highlightCol.r * 255);
  const hg = Math.round(highlightCol.g * 255);
  const hb = Math.round(highlightCol.b * 255);
  const sr = Math.round(sulcusCol.r * 255);
  const sg = Math.round(sulcusCol.g * 255);
  const sb = Math.round(sulcusCol.b * 255);

  const rimGrad = ctx.createLinearGradient(0, 62, 0, 186);
  rimGrad.addColorStop(0.0, 'rgba(255, 255, 255, 0)');
  rimGrad.addColorStop(0.32, `rgba(${hr}, ${hg}, ${hb}, 0.16)`);
  rimGrad.addColorStop(0.54, 'rgba(0, 0, 0, 0)');
  rimGrad.addColorStop(0.78, `rgba(${sr}, ${sg}, ${sb}, 0.24)`);
  rimGrad.addColorStop(1.0, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = rimGrad;
  ctx.fillRect(0, 62, W, 124);

  // Subtle dorsal vein & delicate organic branching tones (x = W * 0.5 = dorsal ridge)
  ctx.save();
  ctx.filter = 'blur(2.4px)';
  ctx.strokeStyle = `rgba(${sr}, ${sg}, ${sb}, 0.16)`;
  ctx.lineWidth = 4.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(W * 0.5, 165);
  ctx.bezierCurveTo(W * 0.48, 250, W * 0.525, 340, W * 0.495, 445);
  ctx.stroke();

  ctx.lineWidth = 2.6;
  ctx.strokeStyle = `rgba(${sr}, ${sg}, ${sb}, 0.12)`;
  ctx.beginPath();
  ctx.moveTo(W * 0.49, 240);
  ctx.quadraticCurveTo(W * 0.42, 275, W * 0.37, 315);
  ctx.moveTo(W * 0.51, 305);
  ctx.quadraticCurveTo(W * 0.58, 340, W * 0.62, 380);
  ctx.stroke();

  // Subtle ventral raphe seam on u=0 / u=1 edges
  ctx.strokeStyle = `rgba(${sr}, ${sg}, ${sb}, 0.14)`;
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.moveTo(2, 145);
  ctx.lineTo(2, 468);
  ctx.moveTo(W - 2, 145);
  ctx.lineTo(W - 2, 468);
  ctx.stroke();
  ctx.restore();

  // Subtle meatus cleft hint at apex (y=0..24, dorsal/ventral center)
  ctx.fillStyle = `rgba(${sr}, ${sg}, ${sb}, 0.28)`;
  ctx.fillRect(W * 0.5 - 3, 0, 6, 18);

  // Fine organic skin micro-texture fading cleanly near the root seam (y > 430)
  for (let i = 0; i < 360; i++) {
    const px = (i * 173 + 41) % W;
    const py = (i * 251 + 13) % 445;
    const rad = 0.9 + (i % 3) * 0.55;
    ctx.fillStyle =
      i % 3 === 0
        ? `rgba(${hr}, ${hg}, ${hb}, 0.06)`
        : `rgba(${sr}, ${sg}, ${sb}, 0.065)`;
    ctx.beginPath();
    ctx.arc(px, py, rad, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.needsUpdate = true;
  return tex;
}

export function buildCucumberSkinBumpTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const W = 512;
  const H = 512;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, W, H);

  // Smooth coronal rim ridge & sulcus groove height (t ~ 0.80 / 0.70 -> y ~ 102 / 154)
  const rimBump = ctx.createLinearGradient(0, 66, 0, 184);
  rimBump.addColorStop(0.0, 'rgba(190,190,190,0.12)');
  rimBump.addColorStop(0.32, 'rgba(225,225,225,0.34)');
  rimBump.addColorStop(0.55, 'rgba(128,128,128,0)');
  rimBump.addColorStop(0.78, 'rgba(60,60,60,0.36)');
  rimBump.addColorStop(1.0, 'rgba(128,128,128,0)');
  ctx.fillStyle = rimBump;
  ctx.fillRect(0, 66, W, 118);

  // Subtle dorsal vein relief fading cleanly before root (y > 440)
  ctx.save();
  ctx.filter = 'blur(2.5px)';
  ctx.strokeStyle = 'rgba(210, 210, 210, 0.28)';
  ctx.lineWidth = 4.2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(W * 0.5, 175);
  ctx.bezierCurveTo(W * 0.48, 250, W * 0.525, 340, W * 0.495, 435);
  ctx.stroke();

  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(W * 0.49, 240);
  ctx.quadraticCurveTo(W * 0.42, 275, W * 0.37, 315);
  ctx.moveTo(W * 0.51, 305);
  ctx.quadraticCurveTo(W * 0.58, 340, W * 0.62, 380);
  ctx.stroke();
  ctx.restore();

  // Subtle fine skin pores
  for (let i = 0; i < 240; i++) {
    const px = (i * 197 + 31) % W;
    const py = (i * 223 + 17) % 445;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(165,165,165,0.14)' : 'rgba(95,95,95,0.14)';
    ctx.beginPath();
    ctx.arc(px, py, 1.3 + (i % 3) * 0.45, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.NoColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.needsUpdate = true;
  return tex;
}

export function buildCucumberBumpTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const W = 512;
  const H = 512;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, W, H);

  // Subtle longitudinal ribbing height for botanical cucumber mode
  for (let x = 0; x < W; x += 2) {
    const u = x / W;
    const rib = Math.sin(u * Math.PI * 2 * 10) * 16 + Math.sin(u * Math.PI * 2 * 4 + 0.5) * 10;
    const v = Math.max(85, Math.min(175, Math.round(128 + rib)));
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.fillRect(x, 0, 2, H);
  }

  // Tactile organic micro-bumps along botanical cucumber shaft
  for (let i = 0; i < 240; i++) {
    const sx = ((i * 131 + 29) % (W - 12)) + 6;
    const sy = ((i * 227 + 19) % (H - 24)) + 12;
    const r = 2.0 + (i % 4) * 0.9;
    ctx.fillStyle = 'rgba(225, 225, 225, 0.32)';
    ctx.beginPath();
    ctx.arc(sx, sy, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.NoColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.needsUpdate = true;
  return tex;
}

export function buildTorsoBottomsFaceTextures(
  config: StudioConfig,
  pantsTex: THREE.CanvasTexture,
  maxAnisotropy: number
): {
  frontTex: THREE.CanvasTexture;
  backTex: THREE.CanvasTexture;
  sideTex: THREE.CanvasTexture;
  bottomTex: THREE.CanvasTexture;
} {
  const W = 256;
  const H = 256;

  const makeFace = () => {
    const c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    const ctx = c.getContext('2d')!;
    ctx.clearRect(0, 0, W, H);
    return { c, ctx };
  };

  const front = makeFace();
  const back = makeFace();
  const side = makeFace();
  const bottom = makeFace();

  const isAthleticBase = config.bottomPreset === 'none';

  if (isAthleticBase) {
    const topY = 186;
    for (const { ctx } of [front, back, side]) {
      ctx.fillStyle = '#27272a';
      ctx.fillRect(0, topY, W, H - topY);
      ctx.fillStyle = 'rgba(255,255,255,0.12)';
      ctx.fillRect(0, topY, W, 8);
    }
    bottom.ctx.fillStyle = '#27272a';
    bottom.ctx.fillRect(0, 0, W, H);
  } else {
    const preset = config.bottomPreset;
    const baseCol = config.bottomBgColor || '#18181b';
    const dark = isDarkColor(baseCol);

    if (preset === 'roblox') {
      const pantsCanvas = pantsTex.image as HTMLCanvasElement;
      const srcH = Math.min(64, pantsCanvas.height);
      const topY = 178;
      for (const { ctx } of [front, back, side]) {
        ctx.drawImage(pantsCanvas, 0, 0, pantsCanvas.width, srcH, 0, topY, W, H - topY);
        drawWovenNoise(ctx, W, H, 0.03);
      }
      bottom.ctx.drawImage(pantsCanvas, 0, 0, pantsCanvas.width, srcH, 0, 0, W, H);
    } else if (
      preset === 'pleatedSkirt' ||
      preset === 'tennisSkirt' ||
      preset === 'tulleSkirt'
    ) {
      // Under-skirt safety bloomers wrapping lower pelvis & cheeks smoothly
      const bloomerCol = preset === 'tennisSkirt' ? baseCol : '#18181b';
      const topY = 182;
      for (const { ctx } of [front, back, side]) {
        ctx.fillStyle = bloomerCol;
        ctx.fillRect(0, topY, W, H - topY);
        ctx.fillStyle = 'rgba(0,0,0,0.18)';
        ctx.fillRect(0, topY, W, 10);
        drawWovenNoise(ctx, W, H, 0.03);
      }
      bottom.ctx.fillStyle = bloomerCol;
      bottom.ctx.fillRect(0, 0, W, H);
    } else if (preset === 'dolphinShorts') {
      const trimCol = dark ? '#ffffff' : '#0f172a';
      const topY = 176;
      for (const { ctx } of [front, back, side]) {
        ctx.fillStyle = baseCol;
        ctx.fillRect(0, topY, W, H - topY);
        ctx.fillStyle = 'rgba(0,0,0,0.22)';
        ctx.fillRect(0, topY, W, 14);
        drawWovenNoise(ctx, W, H, 0.03);
      }
      // Front drawstring detail
      front.ctx.fillStyle = trimCol;
      front.ctx.fillRect(124, topY + 5, 8, 4);
      front.ctx.fillRect(122, topY + 9, 4, 10);
      front.ctx.fillRect(130, topY + 9, 4, 10);
      // Side white piping
      side.ctx.fillStyle = trimCol;
      side.ctx.fillRect(125, topY + 14, 6, H - topY - 14);
      bottom.ctx.fillStyle = baseCol;
      bottom.ctx.fillRect(0, 0, W, H);
    } else {
      // momJeans, wideLegPants, sweats, pants, shorts
      const topY = preset === 'momJeans' ? 164 : preset === 'shorts' ? 180 : 170;
      const isJeans = preset === 'momJeans' || preset === 'pants';
      const stitchCol = preset === 'momJeans' ? '#fbbf24' : 'rgba(15,23,42,0.4)';

      for (const { ctx } of [front, back, side]) {
        ctx.fillStyle = baseCol;
        ctx.fillRect(0, topY, W, H - topY);
        ctx.fillStyle = 'rgba(15,23,42,0.22)';
        ctx.fillRect(0, topY, W, 16);
        drawWovenNoise(ctx, W, H, 0.035);
      }
      bottom.ctx.fillStyle = baseCol;
      bottom.ctx.fillRect(0, 0, W, H);

      if (isJeans) {
        front.ctx.strokeStyle = stitchCol;
        front.ctx.lineWidth = 2.4;
        front.ctx.setLineDash(preset === 'momJeans' ? [6, 4] : []);
        front.ctx.beginPath();
        front.ctx.moveTo(0, topY + 17);
        front.ctx.lineTo(W, topY + 17);
        front.ctx.moveTo(128, topY + 17);
        front.ctx.lineTo(128, topY + 58);
        front.ctx.stroke();
        front.ctx.setLineDash([]);

        // Jeans button at waist
        front.ctx.fillStyle = '#e2e8f0';
        front.ctx.beginPath();
        front.ctx.arc(128, topY + 8, 5.5, 0, Math.PI * 2);
        front.ctx.fill();

        // Back denim pockets centered cleanly on sculpted glutes
        back.ctx.strokeStyle = stitchCol;
        back.ctx.lineWidth = 2.2;
        back.ctx.setLineDash(preset === 'momJeans' ? [5, 3] : []);
        for (const px of [54, 152]) {
          const py = topY + 26;
          back.ctx.fillStyle = 'rgba(0,0,0,0.08)';
          back.ctx.beginPath();
          back.ctx.moveTo(px, py);
          back.ctx.lineTo(px + 50, py);
          back.ctx.lineTo(px + 46, py + 34);
          back.ctx.lineTo(px + 25, py + 44);
          back.ctx.lineTo(px + 4, py + 34);
          back.ctx.closePath();
          back.ctx.fill();
          back.ctx.stroke();
        }
        back.ctx.setLineDash([]);
      } else if (preset === 'sweats') {
        side.ctx.fillStyle = '#f8fafc';
        side.ctx.fillRect(122, topY, 12, H - topY);
        front.ctx.fillStyle = '#f8fafc';
        front.ctx.fillRect(122, topY + 8, 4, 18);
        front.ctx.fillRect(130, topY + 8, 4, 18);
      }
    }
  }

  return {
    frontTex: createCanvasTex(front.c, maxAnisotropy, true),
    backTex: createCanvasTex(back.c, maxAnisotropy, true),
    sideTex: createCanvasTex(side.c, maxAnisotropy, true),
    bottomTex: createCanvasTex(bottom.c, maxAnisotropy, true),
  };
}

export function buildBulgeFabricTexture(
  config: StudioConfig,
  pantsTex: THREE.CanvasTexture,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  const baseCol = config.bottomBgColor || '#18181b';
  const dark = isDarkColor(baseCol);

  if (config.bottomPreset === 'none') {
    ctx.fillStyle = '#27272a';
    ctx.fillRect(0, 0, 256, 256);
    drawWovenNoise(ctx, 256, 256, 0.04);
  } else if (
    config.bottomPreset === 'pleatedSkirt' ||
    config.bottomPreset === 'tennisSkirt' ||
    config.bottomPreset === 'tulleSkirt'
  ) {
    // Match under-skirt bloomers / skirt shade
    const bloomerCol = config.bottomPreset === 'tennisSkirt' ? baseCol : '#18181b';
    ctx.fillStyle = bloomerCol;
    ctx.fillRect(0, 0, 256, 256);
    drawWovenNoise(ctx, 256, 256, 0.04);
  } else if (config.bottomPreset === 'dolphinShorts') {
    const trimCol = dark ? '#ffffff' : '#0f172a';
    ctx.fillStyle = baseCol;
    ctx.fillRect(0, 0, 256, 256);
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.fillRect(0, 0, 256, 22);
    ctx.strokeStyle = trimCol;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(28, 18);
    ctx.quadraticCurveTo(36, 178, 128, 224);
    ctx.moveTo(228, 18);
    ctx.quadraticCurveTo(220, 178, 128, 224);
    ctx.stroke();
    drawWovenNoise(ctx, 256, 256, 0.035);
  } else {
    const pantsCanvas = pantsTex.image as HTMLCanvasElement;
    // Sample upper pelvic fabric band from active bottoms (below waistband, above leg graphics/socks)
    const srcY = config.bottomPreset === 'roblox' ? 16 : 22;
    const srcH = Math.min(44, Math.max(16, pantsCanvas.height - srcY));
    ctx.drawImage(pantsCanvas, 20, srcY, Math.max(32, pantsCanvas.width - 40), srcH, 0, 0, 256, 256);
    drawWovenNoise(ctx, 256, 256, 0.035);
  }

  // Soft fabric drape highlight & realistic tailored center fly seam
  const drape = ctx.createRadialGradient(128, 122, 16, 128, 128, 128);
  drape.addColorStop(0, 'rgba(255, 255, 255, 0.12)');
  drape.addColorStop(0.65, 'rgba(255, 255, 255, 0.02)');
  drape.addColorStop(1, 'rgba(0, 0, 0, 0.24)');
  ctx.fillStyle = drape;
  ctx.fillRect(0, 0, 256, 256);

  if (config.bottomPreset === 'momJeans' || config.bottomPreset === 'pants') {
    ctx.strokeStyle = config.bottomPreset === 'momJeans' ? '#fbbf24' : 'rgba(15,23,42,0.38)';
    ctx.lineWidth = 2.6;
    ctx.setLineDash(config.bottomPreset === 'momJeans' ? [6, 4] : []);
    ctx.beginPath();
    ctx.moveTo(128, 10);
    ctx.lineTo(128, 124);
    ctx.quadraticCurveTo(128, 148, 104, 158);
    ctx.stroke();
    ctx.setLineDash([]);
  } else {
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.18)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(128, 18);
    ctx.lineTo(128, 134);
    ctx.stroke();
  }

  return createCanvasTex(c, maxAnisotropy, true);
}

export function createAvatarTextureBundle(
  config: StudioConfig,
  loadedImage: HTMLImageElement | null,
  maxAnisotropy: number,
  robloxImages: RobloxImageCache = {}
): AvatarTextureBundle {
  const uv = ROBLOX_SHIRT_UV;
  const torsoSkin = config.robloxAvatar?.bodyColors.torsoColor ?? config.skinTone;
  const leftArmSkin = config.robloxAvatar?.bodyColors.leftArmColor ?? config.skinTone;
  const rightArmSkin = config.robloxAvatar?.bodyColors.rightArmColor ?? config.skinTone;
  const leftLegSkin = config.robloxAvatar?.bodyColors.leftLegColor ?? config.skinTone;
  const rightLegSkin = config.robloxAvatar?.bodyColors.rightLegColor ?? config.skinTone;

  // Base Top atlas (transparent RGBA background so bare skin & cleavage underneath are real 3D skin)
  const atlasCanvas = buildShirtAtlasCanvas(config, loadedImage, robloxImages, {
    transparentSkin: true,
  });
  const torsoFrontCanvas = cropUvCanvas(atlasCanvas, uv.torsoFront, 512, 512);
  const torsoBackCanvas = cropUvCanvas(atlasCanvas, uv.torsoBack, 512, 512);
  const torsoLeftCanvas = cropUvCanvas(atlasCanvas, uv.torsoLeft, 256, 512);
  const torsoRightCanvas = cropUvCanvas(atlasCanvas, uv.torsoRight, 256, 512);
  const torsoTopCanvas = cropUvCanvas(atlasCanvas, uv.torsoTop, 512, 256);
  const sleeveCanvas = cropUvCanvas(atlasCanvas, uv.leftArmFront, 256, 512);
  const rightSleeveCanvas = cropUvCanvas(atlasCanvas, uv.rightArmFront, 256, 512);
  const sleeveTopCanvas = cropUvCanvas(
    atlasCanvas,
    { x: uv.leftArmFront.x, y: uv.leftArmFront.y, w: uv.leftArmFront.w, h: 16 },
    128,
    128
  );
  const rightSleeveTopCanvas = cropUvCanvas(
    atlasCanvas,
    { x: uv.rightArmFront.x, y: uv.rightArmFront.y, w: uv.rightArmFront.w, h: 16 },
    128,
    128
  );

  const torsoFrontTex = createCanvasTex(torsoFrontCanvas, maxAnisotropy, true);
  const torsoBackTex = createCanvasTex(torsoBackCanvas, maxAnisotropy, true);
  const torsoSideLeftTex = createCanvasTex(torsoLeftCanvas, maxAnisotropy, true);
  const torsoSideRightTex = createCanvasTex(torsoRightCanvas, maxAnisotropy, true);
  const torsoTopTex = createCanvasTex(torsoTopCanvas, maxAnisotropy, true);
  const sleeveTex = createCanvasTex(sleeveCanvas, maxAnisotropy, true);
  const rightSleeveTex = createCanvasTex(rightSleeveCanvas, maxAnisotropy, true);
  const sleeveTopTex = createCanvasTex(sleeveTopCanvas, maxAnisotropy, true);
  const rightSleeveTopTex = createCanvasTex(rightSleeveTopCanvas, maxAnisotropy, true);

  // Outerwear RGBA textures (when stacked outerwearPreset !== 'none')
  const hasOuterwear = config.outerwearPreset && config.outerwearPreset !== 'none';
  let outerFrontTex: THREE.CanvasTexture | null = null;
  let outerBackTex: THREE.CanvasTexture | null = null;
  let outerSideLeftTex: THREE.CanvasTexture | null = null;
  let outerSideRightTex: THREE.CanvasTexture | null = null;
  let outerTopTex: THREE.CanvasTexture | null = null;
  let outerSleeveTex: THREE.CanvasTexture | null = null;
  let outerRightSleeveTex: THREE.CanvasTexture | null = null;
  let outerSleeveTopTex: THREE.CanvasTexture | null = null;
  let outerRightSleeveTopTex: THREE.CanvasTexture | null = null;
  let r15OuterTorsoTex: THREE.CanvasTexture | null = null;
  let r15OuterLeftArmTex: THREE.CanvasTexture | null = null;
  let r15OuterRightArmTex: THREE.CanvasTexture | null = null;

  const buildR15LimbCanvas = (
    stripCanvas: HTMLCanvasElement,
    bottomFillColor: string | null,
    sampleBottomStrip: boolean,
    transparentBg = false
  ) => {
    const lc = document.createElement('canvas');
    lc.width = 512;
    lc.height = 512;
    const lctx = lc.getContext('2d')!;
    if (transparentBg) {
      lctx.clearRect(0, 0, 512, 512);
    } else {
      lctx.fillStyle = bottomFillColor ?? torsoSkin;
      lctx.fillRect(0, 0, 512, 512);
    }
    for (let col = 0; col < 4; col++) {
      const dx = col * 128;
      lctx.drawImage(stripCanvas, 0, 0, stripCanvas.width, 14, dx, 0, 128, 56);
      lctx.drawImage(stripCanvas, 0, 0, stripCanvas.width, stripCanvas.height, dx, 56, 128, 328);
      if (sampleBottomStrip) {
        const sh = Math.max(8, Math.round(stripCanvas.height * 0.16));
        lctx.drawImage(
          stripCanvas,
          0,
          stripCanvas.height - sh,
          stripCanvas.width,
          sh,
          dx,
          384,
          128,
          128
        );
      } else if (!transparentBg && bottomFillColor) {
        lctx.fillStyle = bottomFillColor;
        lctx.fillRect(dx, 384, 128, 128);
      }
    }
    return lc;
  };

  const buildR15TorsoLayerCanvas = (
    frontC: HTMLCanvasElement,
    leftC: HTMLCanvasElement,
    backC: HTMLCanvasElement,
    rightC: HTMLCanvasElement,
    topC: HTMLCanvasElement,
    pelvisBandSource: HTMLCanvasElement | null,
    transparentBg: boolean
  ) => {
    const tc = document.createElement('canvas');
    tc.width = 512;
    tc.height = 512;
    const tctx = tc.getContext('2d')!;
    if (transparentBg) tctx.clearRect(0, 0, 512, 512);
    else {
      tctx.fillStyle = torsoSkin;
      tctx.fillRect(0, 0, 512, 512);
    }

    tctx.drawImage(frontC, 0, 138, 171, 241);
    tctx.drawImage(leftC, 171, 138, 85, 241);
    tctx.drawImage(backC, 256, 138, 171, 241);
    tctx.drawImage(rightC, 427, 138, 85, 241);

    tctx.drawImage(topC, 0, 0, 171, 138);
    tctx.drawImage(leftC, 0, 0, leftC.width, 16, 171, 0, 85, 138);
    tctx.drawImage(backC, 0, 0, backC.width, 16, 256, 0, 171, 138);
    tctx.drawImage(rightC, 0, 0, rightC.width, 16, 427, 0, 85, 138);

    if (pelvisBandSource) {
      tctx.drawImage(pelvisBandSource, 0, 0, pelvisBandSource.width, 28, 0, 379, 512, 133);
    }
    return tc;
  };

  if (hasOuterwear) {
    const outerAtlas = buildShirtAtlasCanvas(config, loadedImage, robloxImages, {
      transparentSkin: true,
      overridePreset: config.outerwearPreset as OuterwearPresetId as ShirtPresetId,
      overrideBgColor: config.outerwearBgColor,
      openFrontCutout: true,
    });
    const oFrontC = cropUvCanvas(outerAtlas, uv.torsoFront, 512, 512);
    const oBackC = cropUvCanvas(outerAtlas, uv.torsoBack, 512, 512);
    const oLeftC = cropUvCanvas(outerAtlas, uv.torsoLeft, 256, 512);
    const oRightC = cropUvCanvas(outerAtlas, uv.torsoRight, 256, 512);
    const oTopC = cropUvCanvas(outerAtlas, uv.torsoTop, 512, 256);
    const oSleeveC = cropUvCanvas(outerAtlas, uv.leftArmFront, 256, 512);
    const oRightSleeveC = cropUvCanvas(outerAtlas, uv.rightArmFront, 256, 512);
    const oSleeveTopC = cropUvCanvas(
      outerAtlas,
      { x: uv.leftArmFront.x, y: uv.leftArmFront.y, w: uv.leftArmFront.w, h: 16 },
      128,
      128
    );
    const oRightSleeveTopC = cropUvCanvas(
      outerAtlas,
      { x: uv.rightArmFront.x, y: uv.rightArmFront.y, w: uv.rightArmFront.w, h: 16 },
      128,
      128
    );

    outerFrontTex = createCanvasTex(oFrontC, maxAnisotropy, true);
    outerBackTex = createCanvasTex(oBackC, maxAnisotropy, true);
    outerSideLeftTex = createCanvasTex(oLeftC, maxAnisotropy, true);
    outerSideRightTex = createCanvasTex(oRightC, maxAnisotropy, true);
    outerTopTex = createCanvasTex(oTopC, maxAnisotropy, true);
    outerSleeveTex = createCanvasTex(oSleeveC, maxAnisotropy, true);
    outerRightSleeveTex = createCanvasTex(oRightSleeveC, maxAnisotropy, true);
    outerSleeveTopTex = createCanvasTex(oSleeveTopC, maxAnisotropy, true);
    outerRightSleeveTopTex = createCanvasTex(oRightSleeveTopC, maxAnisotropy, true);

    r15OuterTorsoTex = createCanvasTex(
      buildR15TorsoLayerCanvas(oFrontC, oLeftC, oBackC, oRightC, oTopC, null, true),
      maxAnisotropy,
      true
    );
    r15OuterLeftArmTex = createCanvasTex(
      buildR15LimbCanvas(oSleeveC, null, false, true),
      maxAnisotropy,
      true
    );
    r15OuterRightArmTex = createCanvasTex(
      buildR15LimbCanvas(oRightSleeveC, null, false, true),
      maxAnisotropy,
      true
    );
  }

  // Bottoms RGBA textures (transparent wherever lower leg/thigh is bare)
  const pantsTex = buildPantsTexture(
    config.bottomPreset,
    config.skinTone,
    config.bottomBgColor,
    maxAnisotropy,
    config,
    robloxImages,
    'left',
    true
  );
  const rightPantsTex = buildPantsTexture(
    config.bottomPreset,
    config.skinTone,
    config.bottomBgColor,
    maxAnisotropy,
    config,
    robloxImages,
    'right',
    true
  );

  // Legwear RGBA textures (socks/fishnets/stockings/leg warmers)
  const legwearLeftCanvas = buildLegwearLayerCanvas(
    config.legwear,
    config.legwearColor,
    config.bottomPreset
  );
  const legwearRightCanvas = buildLegwearLayerCanvas(
    config.legwear,
    config.legwearColor,
    config.bottomPreset
  );
  const legwearLeftTex = createCanvasTex(legwearLeftCanvas, maxAnisotropy, true);
  const legwearRightTex = createCanvasTex(legwearRightCanvas, maxAnisotropy, true);

  // Bare Skin underbody textures (clean skin + subtle navel + body shading)
  const makeSolidSkinTex = (hex: string, withNavel = false) => {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = hex;
    ctx.fillRect(0, 0, 256, 256);
    if (withNavel) {
      ctx.fillStyle = 'rgba(0, 0, 0, 0.16)';
      ctx.beginPath();
      ctx.ellipse(128, 210, 3.5, 5.5, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    return createCanvasTex(c, maxAnisotropy, true);
  };
  const skinTorsoFrontTex = makeSolidSkinTex(torsoSkin, true);
  const skinTorsoBackTex = makeSolidSkinTex(torsoSkin, false);
  const skinLeftArmTex = makeSolidSkinTex(leftArmSkin, false);
  const skinRightArmTex = makeSolidSkinTex(rightArmSkin, false);
  const skinLeftLegTex = makeSolidSkinTex(leftLegSkin, false);
  const skinRightLegTex = makeSolidSkinTex(rightLegSkin, false);

  // R15 Bare Skin textures (so inner R15 avatar body is clean skin beneath physical 3D clothing shells)
  const r15SkinTorsoC = document.createElement('canvas');
  r15SkinTorsoC.width = 512;
  r15SkinTorsoC.height = 512;
  const r15SkinCtx = r15SkinTorsoC.getContext('2d')!;
  r15SkinCtx.fillStyle = torsoSkin;
  r15SkinCtx.fillRect(0, 0, 512, 512);
  r15SkinCtx.fillStyle = 'rgba(0, 0, 0, 0.15)';
  r15SkinCtx.beginPath();
  r15SkinCtx.ellipse(85.5, 336, 3.2, 5.0, 0, 0, Math.PI * 2);
  r15SkinCtx.fill();

  const r15TorsoTex = createCanvasTex(r15SkinTorsoC, maxAnisotropy, true);
  const r15LeftArmTex = makeSolidSkinTex(leftArmSkin, false);
  const r15RightArmTex = makeSolidSkinTex(rightArmSkin, false);
  const r15LeftLegTex = makeSolidSkinTex(leftLegSkin, false);
  const r15RightLegTex = makeSolidSkinTex(rightLegSkin, false);

  // R15 Transparent Cloth Layer textures
  const r15TopTorsoTex = createCanvasTex(
    buildR15TorsoLayerCanvas(
      torsoFrontCanvas,
      torsoLeftCanvas,
      torsoBackCanvas,
      torsoRightCanvas,
      torsoTopCanvas,
      null,
      true
    ),
    maxAnisotropy,
    true
  );
  const r15TopLeftArmTex = createCanvasTex(
    buildR15LimbCanvas(sleeveCanvas, null, false, true),
    maxAnisotropy,
    true
  );
  const r15TopRightArmTex = createCanvasTex(
    buildR15LimbCanvas(rightSleeveCanvas, null, false, true),
    maxAnisotropy,
    true
  );

  const pantsCanvasImg = pantsTex.image as HTMLCanvasElement;
  const r15PelvisCanvas = document.createElement('canvas');
  r15PelvisCanvas.width = 512;
  r15PelvisCanvas.height = 512;
  const pCtx = r15PelvisCanvas.getContext('2d')!;
  pCtx.clearRect(0, 0, 512, 512);
  pCtx.drawImage(pantsCanvasImg, 0, 0, pantsCanvasImg.width, 32, 0, 379, 512, 133);
  const r15BottomsPelvisTex = createCanvasTex(r15PelvisCanvas, maxAnisotropy, true);

  const r15BottomsLeftLegTex = createCanvasTex(
    buildR15LimbCanvas(pantsCanvasImg, null, true, true),
    maxAnisotropy,
    true
  );
  const r15BottomsRightLegTex = createCanvasTex(
    buildR15LimbCanvas(rightPantsTex.image as HTMLCanvasElement, null, true, true),
    maxAnisotropy,
    true
  );
  const r15LegwearLeftLegTex = createCanvasTex(
    buildR15LimbCanvas(legwearLeftCanvas, null, true, true),
    maxAnisotropy,
    true
  );
  const r15LegwearRightLegTex = createCanvasTex(
    buildR15LimbCanvas(legwearRightCanvas, null, true, true),
    maxAnisotropy,
    true
  );

  const faceTex = buildFaceTexture(
    config.skinTone,
    config.bodyType,
    maxAnisotropy,
    config,
    robloxImages
  );
  const melonRindTex = buildMelonRindTexture(config.melonTint, config.addStripes, maxAnisotropy);
  const cucumberTex = buildCucumberTexture(maxAnisotropy);
  const cucumberSkinTex = buildCucumberSkinTexture(torsoSkin, maxAnisotropy);
  const cucumberBumpTex = buildCucumberBumpTexture(maxAnisotropy);
  const cucumberSkinBumpTex = buildCucumberSkinBumpTexture(maxAnisotropy);
  const bulgeFabricTex = buildBulgeFabricTexture(config, pantsTex, maxAnisotropy);
  const torsoBottomsFaces = buildTorsoBottomsFaceTextures(config, pantsTex, maxAnisotropy);

  return {
    atlasCanvas,
    torsoFrontCanvas,
    torsoFrontTex,
    torsoBackTex,
    torsoSideLeftTex,
    torsoSideRightTex,
    torsoTopTex,
    sleeveTex,
    rightSleeveTex,
    sleeveTopTex,
    rightSleeveTopTex,
    outerFrontTex,
    outerBackTex,
    outerSideLeftTex,
    outerSideRightTex,
    outerTopTex,
    outerSleeveTex,
    outerRightSleeveTex,
    outerSleeveTopTex,
    outerRightSleeveTopTex,
    pantsTex,
    rightPantsTex,
    torsoBottomsFrontTex: torsoBottomsFaces.frontTex,
    torsoBottomsBackTex: torsoBottomsFaces.backTex,
    torsoBottomsSideTex: torsoBottomsFaces.sideTex,
    torsoBottomsBottomTex: torsoBottomsFaces.bottomTex,
    legwearLeftTex,
    legwearRightTex,
    skinTorsoFrontTex,
    skinTorsoBackTex,
    skinLeftArmTex,
    skinRightArmTex,
    skinLeftLegTex,
    skinRightLegTex,
    r15TorsoTex,
    r15LeftArmTex,
    r15RightArmTex,
    r15LeftLegTex,
    r15RightLegTex,
    r15TopTorsoTex,
    r15TopLeftArmTex,
    r15TopRightArmTex,
    r15OuterTorsoTex,
    r15OuterLeftArmTex,
    r15OuterRightArmTex,
    r15BottomsPelvisTex,
    r15BottomsLeftLegTex,
    r15BottomsRightLegTex,
    r15LegwearLeftLegTex,
    r15LegwearRightLegTex,
    faceTex,
    melonRindTex,
    cucumberTex,
    cucumberSkinTex,
    cucumberBumpTex,
    cucumberSkinBumpTex,
    bulgeFabricTex,
    dispose: () => {
      torsoFrontTex.dispose();
      torsoBackTex.dispose();
      torsoSideLeftTex.dispose();
      torsoSideRightTex.dispose();
      torsoTopTex.dispose();
      sleeveTex.dispose();
      rightSleeveTex.dispose();
      sleeveTopTex.dispose();
      rightSleeveTopTex.dispose();
      outerFrontTex?.dispose();
      outerBackTex?.dispose();
      outerSideLeftTex?.dispose();
      outerSideRightTex?.dispose();
      outerTopTex?.dispose();
      outerSleeveTex?.dispose();
      outerRightSleeveTex?.dispose();
      outerSleeveTopTex?.dispose();
      outerRightSleeveTopTex?.dispose();
      pantsTex.dispose();
      rightPantsTex.dispose();
      torsoBottomsFaces.frontTex.dispose();
      torsoBottomsFaces.backTex.dispose();
      torsoBottomsFaces.sideTex.dispose();
      torsoBottomsFaces.bottomTex.dispose();
      legwearLeftTex.dispose();
      legwearRightTex.dispose();
      skinTorsoFrontTex.dispose();
      skinTorsoBackTex.dispose();
      skinLeftArmTex.dispose();
      skinRightArmTex.dispose();
      skinLeftLegTex.dispose();
      skinRightLegTex.dispose();
      r15TorsoTex.dispose();
      r15LeftArmTex.dispose();
      r15RightArmTex.dispose();
      r15LeftLegTex.dispose();
      r15RightLegTex.dispose();
      r15TopTorsoTex.dispose();
      r15TopLeftArmTex.dispose();
      r15TopRightArmTex.dispose();
      r15OuterTorsoTex?.dispose();
      r15OuterLeftArmTex?.dispose();
      r15OuterRightArmTex?.dispose();
      r15BottomsPelvisTex.dispose();
      r15BottomsLeftLegTex.dispose();
      r15BottomsRightLegTex.dispose();
      r15LegwearLeftLegTex.dispose();
      r15LegwearRightLegTex.dispose();
      faceTex.dispose();
      melonRindTex.dispose();
      cucumberTex.dispose();
      cucumberSkinTex.dispose();
      cucumberBumpTex.dispose();
      cucumberSkinBumpTex.dispose();
      bulgeFabricTex.dispose();
    },
  };
}

/**
 * Re-projects a sphere/oval geometry's UV coordinates onto the Torso Front texture plane.
 * When `cropToChest` is enabled, each sphere samples ONLY the exact chest slice behind it
 * based on (centerOffsetX, centerOffsetY) relative to the torso size.
 * The rear hemisphere blends smoothly to the outer shirt edge fabric so no text ever mirrors backwards.
 */
export function applyChestProjectedUVs(
  geometry: THREE.BufferGeometry,
  options: {
    centerOffsetX: number;
    centerOffsetY: number;
    torsoCenterY?: number;
    torsoW: number;
    torsoH: number;
    radius: number;
    scaleX: number;
    scaleY: number;
    cropToChest: boolean;
    wrapSides: boolean;
  }
) {
  const pos = geometry.attributes.position;
  const uv = geometry.attributes.uv;
  if (!pos || !uv) return;

  const {
    centerOffsetX,
    centerOffsetY,
    torsoCenterY = 0,
    torsoW,
    torsoH,
    radius,
    scaleX,
    scaleY,
    cropToChest,
    wrapSides,
  } = options;

  const safeRadius = Math.max(0.05, radius);
  const edgeU = centerOffsetX < 0 ? 0.04 : 0.96;

  for (let i = 0; i < pos.count; i++) {
    const px = pos.getX(i) * scaleX;
    const py = pos.getY(i) * scaleY;
    const pz = pos.getZ(i);

    let u: number;
    let v: number;

    if (cropToChest) {
      u = 0.5 + (centerOffsetX + px) / torsoW;
      v = 0.5 + (centerOffsetY - torsoCenterY + py) / torsoH;
    } else {
      u = 0.5 + px / (2 * safeRadius * scaleX);
      v = 0.5 + py / (2 * safeRadius * scaleY);
    }

    u = THREE.MathUtils.clamp(u, 0.01, 0.99);
    v = THREE.MathUtils.clamp(v, 0.01, 0.99);

    if (pz < -0.05) {
      const backDepth = THREE.MathUtils.clamp(-pz / safeRadius, 0, 1);
      // Only blend the deep buried rear hemisphere inside the ribcage; keep all visible sides
      // and underbust aligned strictly to the garment slice beneath.
      if (wrapSides && backDepth > 0.58) {
        u = THREE.MathUtils.lerp(u, edgeU, THREE.MathUtils.smoothstep(backDepth, 0.58, 0.96) * 0.55);
      } else if (!wrapSides && backDepth > 0.45) {
        u = THREE.MathUtils.lerp(u, edgeU, THREE.MathUtils.smoothstep(backDepth, 0.45, 0.94) * 0.85);
      }
    }

    uv.setXY(i, u, v);
  }

  uv.needsUpdate = true;
}

/**
 * Restores standard spherical UVs for Classic Watermelon mode.
 */
export function applySphericalUVs(geometry: THREE.BufferGeometry) {
  const pos = geometry.attributes.position;
  const uv = geometry.attributes.uv;
  if (!pos || !uv) return;

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const r = Math.hypot(x, y, z) || 1;
    const theta = Math.acos(THREE.MathUtils.clamp(y / r, -1, 1));
    const phi = Math.atan2(z, x);
    const u = (phi + Math.PI) / (2 * Math.PI);
    const v = 1 - theta / Math.PI;
    uv.setXY(i, u, v);
  }
  uv.needsUpdate = true;
}

/**
 * Projects UV coordinates of a rear ass cheek cloth shell onto the upper pelvis/hip slice
 * of the active bottoms texture (`pantsTex` / `rightPantsTex`) so jeans, dolphin shorts,
 * safety bloomers, and lace briefs wrap cleanly and reveal bare skin underneath when cheeky.
 */
export function applyAssProjectedUVs(
  geometry: THREE.BufferGeometry,
  options: {
    side: 'left' | 'right';
    bottomPreset: BottomPresetId;
  }
) {
  const pos = geometry.attributes.position;
  const uv = geometry.attributes.uv;
  if (!pos || !uv) return;

  const { side, bottomPreset } = options;
  const isSkirt =
    bottomPreset === 'tennisSkirt' ||
    bottomPreset === 'pleatedSkirt' ||
    bottomPreset === 'tulleSkirt';
  const isDolphin = bottomPreset === 'dolphinShorts';

  const vLow = isSkirt ? 0.72 : isDolphin ? 0.64 : 0.62;
  const vHigh = isSkirt ? 0.98 : isDolphin ? 0.92 : 0.89;

  for (let i = 0; i < pos.count; i++) {
    const px = pos.getX(i);
    const py = pos.getY(i);

    const nx = THREE.MathUtils.clamp(px / 0.48, -1, 1);
    const ny = THREE.MathUtils.clamp(py / 0.48, -1, 1);
    const tOut = side === 'left' ? (1 - nx) * 0.5 : (1 + nx) * 0.5;
    const tUp = (ny + 1) * 0.5;

    let u: number;
    if (isDolphin) {
      u = side === 'left' ? THREE.MathUtils.lerp(0.45, 0.08, tOut) : THREE.MathUtils.lerp(0.55, 0.92, tOut);
    } else {
      u = side === 'left' ? THREE.MathUtils.lerp(0.42, 0.18, tOut) : THREE.MathUtils.lerp(0.58, 0.82, tOut);
    }
    const v = THREE.MathUtils.lerp(vLow, vHigh, tUp);

    uv.setXY(i, THREE.MathUtils.clamp(u, 0.01, 0.99), THREE.MathUtils.clamp(v, 0.01, 0.99));
  }

  uv.needsUpdate = true;
}
