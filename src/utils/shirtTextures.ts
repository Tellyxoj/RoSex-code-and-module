import * as THREE from 'three';
import { BottomPresetId, MelonTint, StudioConfig } from '../types/studio';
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
  torsoFrontTex: THREE.CanvasTexture;
  torsoBackTex: THREE.CanvasTexture;
  torsoSideLeftTex: THREE.CanvasTexture;
  torsoSideRightTex: THREE.CanvasTexture;
  torsoTopTex: THREE.CanvasTexture;
  sleeveTex: THREE.CanvasTexture;
  rightSleeveTex: THREE.CanvasTexture;
  sleeveTopTex: THREE.CanvasTexture;
  rightSleeveTopTex: THREE.CanvasTexture;
  pantsTex: THREE.CanvasTexture;
  rightPantsTex: THREE.CanvasTexture;
  r15TorsoTex: THREE.CanvasTexture;
  r15LeftArmTex: THREE.CanvasTexture;
  r15RightArmTex: THREE.CanvasTexture;
  r15LeftLegTex: THREE.CanvasTexture;
  r15RightLegTex: THREE.CanvasTexture;
  faceTex: THREE.CanvasTexture;
  melonRindTex: THREE.CanvasTexture;
  cucumberTex: THREE.CanvasTexture;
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
  ribColor: string
) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(x + w * 0.5, y, w * 0.19, 0, Math.PI);
  ctx.closePath();
  ctx.fillStyle = skinTone;
  ctx.fill();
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

export function isUvTemplateDimensions(w: number, h: number): boolean {
  const ratio = w / Math.max(1, h);
  return (w === 585 && h === 559) || Math.abs(ratio - 585 / 559) < 0.04;
}

export function buildShirtAtlasCanvas(
  config: StudioConfig,
  loadedImage: HTMLImageElement | null,
  robloxImages: RobloxImageCache = {}
): HTMLCanvasElement {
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
    ctx.fillStyle = armSkin;
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = sleeveColor;
    ctx.fillRect(x, y, w, cuffY - y);
    ctx.fillStyle = isDarkColor(sleeveColor) ? 'rgba(255,255,255,0.16)' : 'rgba(15,23,42,0.12)';
    ctx.fillRect(x, cuffY - 4, w, 4);
    ctx.fillStyle = 'rgba(0,0,0,0.08)';
    ctx.fillRect(x, cuffY, w, 3);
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
      // Bold double white athletic stripes on each sleeve (Image 2)
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(x, y + h * 0.38, w, 14);
      ctx.fillRect(x, y + h * 0.49, w, 14);
    }
    // Wrist cuff
    ctx.fillStyle = isDarkColor(sleeveColor) ? 'rgba(255,255,255,0.18)' : 'rgba(15,23,42,0.14)';
    ctx.fillRect(x, y + h - 14, w, 14);
  };

  if (config.shirtPreset === 'roblox' && config.robloxAvatar) {
    fillUvBox(uv.torsoFront, torsoSkin);
    fillUvBox(uv.torsoBack, torsoSkin);
    fillUvBox(uv.torsoLeft, torsoSkin);
    fillUvBox(uv.torsoRight, torsoSkin);
    fillUvBox(uv.torsoTop, torsoSkin);
    fillUvBox(uv.torsoBottom, torsoSkin);
    fillUvBox(uv.rightArmFront, rightArmSkin);
    fillUvBox(uv.leftArmFront, leftArmSkin);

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
        // Roblox 420x420 clothing mannequin torso sits at x: 0.30..0.66, y: 0.28..0.58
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
          fillUvBox(uv.leftArmFront, leftArmSkin);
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
          fillUvBox(uv.rightArmFront, rightArmSkin);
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

        // Project clean torso front region without dummy neck, arms, or legs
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
          isDarkColor(torsoFabric) ? 'rgba(255,255,255,0.16)' : 'rgba(15,23,42,0.14)'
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

  if (config.shirtPreset === 'custom' && loadedImage) {
    const useTemplate =
      config.shirtUploadMode === 'uvTemplate' ||
      (config.shirtUploadMode === 'auto' &&
        isUvTemplateDimensions(loadedImage.naturalWidth, loadedImage.naturalHeight));

    if (useTemplate) {
      // Paint skin base behind transparent margins first so avatar torso never shows holes
      fillUvBox(uv.torsoFront, config.skinTone);
      fillUvBox(uv.torsoBack, config.skinTone);
      fillUvBox(uv.torsoLeft, config.skinTone);
      fillUvBox(uv.torsoRight, config.skinTone);
      fillUvBox(uv.torsoTop, config.skinTone);
      fillUvBox(uv.torsoBottom, config.skinTone);
      fillUvBox(uv.rightArmFront, config.skinTone);
      fillUvBox(uv.leftArmFront, config.skinTone);
      ctx.drawImage(loadedImage, 0, 0, W, H);
      return canvas;
    }

    // Standard chest graphic / image mapped over a clean shirt base
    const base = config.shirtBgColor || '#f8fafc';
    const ribColor = isDarkColor(base) ? 'rgba(255,255,255,0.22)' : 'rgba(15,23,42,0.18)';
    fillUvBox(uv.torsoFront, base);
    fillUvBox(uv.torsoBack, base);
    fillUvBox(uv.torsoLeft, base);
    fillUvBox(uv.torsoRight, base);
    fillUvBox(uv.torsoTop, base);
    fillUvBox(uv.torsoBottom, base);
    fillShortSleeve(uv.rightArmFront, base);
    fillShortSleeve(uv.leftArmFront, base);

    const fx = uv.torsoFront.x * scale;
    const fy = uv.torsoFront.y * scale;
    const fw = uv.torsoFront.w * scale;
    const fh = uv.torsoFront.h * scale;
    // Cover/contain fit inside torso front
    const imgAspect = loadedImage.naturalWidth / Math.max(1, loadedImage.naturalHeight);
    let drawW = fw;
    let drawH = fw / imgAspect;
    if (drawH > fh) {
      drawH = fh;
      drawW = fh * imgAspect;
    }
    ctx.drawImage(loadedImage, fx + (fw - drawW) * 0.5, fy + (fh - drawH) * 0.5, drawW, drawH);
    drawWovenNoise(ctx, W, H, 0.03);
    drawNeckCollar(ctx, fx, fy, fw, fh, config.skinTone, ribColor);
    return canvas;
  }

  // Procedural Presets
  const fx = uv.torsoFront.x * scale;
  const fy = uv.torsoFront.y * scale;
  const fw = uv.torsoFront.w * scale;
  const fh = uv.torsoFront.h * scale;
  const bx = uv.torsoBack.x * scale;
  const by = uv.torsoBack.y * scale;

  if (config.shirtPreset === 'cutoutHoodie') {
    const base = config.shirtBgColor || '#18181b';
    fillUvBox(uv.torsoFront, base);
    fillUvBox(uv.torsoBack, base);
    fillUvBox(uv.torsoLeft, base);
    fillUvBox(uv.torsoRight, base);
    fillUvBox(uv.torsoTop, base);
    fillUvBox(uv.torsoBottom, config.skinTone);
    fillLongSleeve(uv.rightArmFront, base, false);
    fillLongSleeve(uv.leftArmFront, base, false);

    // Bare midriff / belly across front, back, and sides (Y = 0.64 to 1.0)
    ctx.fillStyle = config.skinTone;
    ctx.fillRect(fx, fy + fh * 0.64, fw, fh * 0.36);
    ctx.fillRect(bx, by + fh * 0.64, fw, fh * 0.36);
    ctx.fillRect(uv.torsoLeft.x * scale, uv.torsoLeft.y * scale + fh * 0.64, uv.torsoLeft.w * scale, fh * 0.36);
    ctx.fillRect(uv.torsoRight.x * scale, uv.torsoRight.y * scale + fh * 0.64, uv.torsoRight.w * scale, fh * 0.36);

    // Front: Wide chest cutout / keyhole window exposing skin & cleavage (Y = 0.16 to 0.46)
    const cutX = fx + fw * 0.16;
    const cutY = fy + fh * 0.16;
    const cutW = fw * 0.68;
    const cutH = fh * 0.30;
    ctx.fillStyle = config.skinTone;
    ctx.beginPath();
    ctx.roundRect(cutX, cutY, cutW, cutH, [cutH * 0.45, cutH * 0.45, cutH * 0.28, cutH * 0.28]);
    ctx.fill();

    // Subtle cleavage line
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.2)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(fx + fw * 0.5, cutY + cutH * 0.35);
    ctx.lineTo(fx + fw * 0.5, cutY + cutH * 0.94);
    ctx.stroke();

    // Stitched piping / trim around the cutout window
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.roundRect(cutX, cutY, cutW, cutH, [cutH * 0.45, cutH * 0.45, cutH * 0.28, cutH * 0.28]);
    ctx.stroke();

    // Underbust band fabric hem (Y = 0.46 to 0.64) in base black with subtle rib highlight
    ctx.fillStyle = 'rgba(255, 255, 255, 0.1)';
    ctx.fillRect(fx, fy + fh * 0.62, fw, 4);
    ctx.fillRect(bx, by + fh * 0.62, fw, 4);

    // Subtle navel indentation on midriff
    ctx.fillStyle = 'rgba(0, 0, 0, 0.16)';
    ctx.beginPath();
    ctx.ellipse(fx + fw * 0.5, fy + fh * 0.82, 3.5, 5.5, 0, 0, Math.PI * 2);
    ctx.fill();

    drawWovenNoise(ctx, W, H, 0.03);
    drawNeckCollar(ctx, fx, fy, fw, fh, config.skinTone, 'rgba(255,255,255,0.22)');
    return canvas;
  }

  if (config.shirtPreset === 'stripedCropHoodie') {
    const base = config.shirtBgColor || '#18181b';
    fillUvBox(uv.torsoFront, base);
    fillUvBox(uv.torsoBack, base);
    fillUvBox(uv.torsoLeft, base);
    fillUvBox(uv.torsoRight, base);
    fillUvBox(uv.torsoTop, base);
    fillUvBox(uv.torsoBottom, config.skinTone);
    fillLongSleeve(uv.rightArmFront, base, true);
    fillLongSleeve(uv.leftArmFront, base, true);

    // Bare midriff / belly across front, back, and sides (Y = 0.62 to 1.0)
    ctx.fillStyle = config.skinTone;
    ctx.fillRect(fx, fy + fh * 0.62, fw, fh * 0.38);
    ctx.fillRect(bx, by + fh * 0.62, fw, fh * 0.38);
    ctx.fillRect(uv.torsoLeft.x * scale, uv.torsoLeft.y * scale + fh * 0.62, uv.torsoLeft.w * scale, fh * 0.38);
    ctx.fillRect(uv.torsoRight.x * scale, uv.torsoRight.y * scale + fh * 0.62, uv.torsoRight.w * scale, fh * 0.38);

    // Cropped hoodie lower elastic hem
    ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
    ctx.fillRect(fx, fy + fh * 0.59, fw, 5);
    ctx.fillRect(bx, by + fh * 0.59, fw, 5);

    // White drawstring cords hanging from collar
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

    // Center drawstring bow knot
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(fx + fw * 0.5, fy + fh * 0.20, 5, 0, Math.PI * 2);
    ctx.fill();

    // Metal aglets at tips
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(fx + fw * 0.41, fy + fh * 0.48, 4, 9);
    ctx.fillRect(fx + fw * 0.55, fy + fh * 0.48, 4, 9);

    // Navel on midriff
    ctx.fillStyle = 'rgba(0, 0, 0, 0.16)';
    ctx.beginPath();
    ctx.ellipse(fx + fw * 0.5, fy + fh * 0.82, 3.5, 5.5, 0, 0, Math.PI * 2);
    ctx.fill();

    drawWovenNoise(ctx, W, H, 0.03);
    drawNeckCollar(ctx, fx, fy, fw, fh, config.skinTone, '#18181b');
    return canvas;
  }

  if (config.shirtPreset === 'cropTop') {
    const base = config.shirtBgColor || '#f472b6';
    fillUvBox(uv.torsoFront, base);
    fillUvBox(uv.torsoBack, base);
    fillUvBox(uv.torsoLeft, base);
    fillUvBox(uv.torsoRight, base);
    fillUvBox(uv.torsoTop, base);
    fillUvBox(uv.torsoBottom, base);
    fillShortSleeve(uv.rightArmFront, base);
    fillShortSleeve(uv.leftArmFront, base);

    ctx.fillStyle = config.skinTone;
    ctx.fillRect(fx, fy + fh * 0.72, fw, fh * 0.28);
    ctx.fillRect(bx, by + fh * 0.72, fw, fh * 0.28);

    drawWovenNoise(ctx, W, H, 0.03);
    drawNeckCollar(ctx, fx, fy, fw, fh, config.skinTone, '#ffffff');
    return canvas;
  }

  if (config.shirtPreset === 'dress') {
    const base = config.shirtBgColor || '#8b5cf6';
    fillUvBox(uv.torsoFront, base);
    fillUvBox(uv.torsoBack, base);
    fillUvBox(uv.torsoLeft, base);
    fillUvBox(uv.torsoRight, base);
    fillUvBox(uv.torsoTop, base);
    fillUvBox(uv.torsoBottom, base);
    fillUvBox(uv.rightArmFront, config.skinTone);
    fillUvBox(uv.leftArmFront, config.skinTone);

    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(fx, fy + fh * 0.78, fw, 10);
    ctx.fillRect(bx, by + fh * 0.78, fw, 10);

    drawWovenNoise(ctx, W, H, 0.03);
    drawNeckCollar(ctx, fx, fy, fw, fh, config.skinTone, '#f59e0b');
    return canvas;
  }

  if (config.shirtPreset === 'tankTop') {
    const base = config.shirtBgColor || '#3b82f6';
    fillUvBox(uv.torsoFront, base);
    fillUvBox(uv.torsoBack, base);
    fillUvBox(uv.torsoLeft, base);
    fillUvBox(uv.torsoRight, base);
    fillUvBox(uv.torsoTop, base);
    fillUvBox(uv.torsoBottom, base);
    fillUvBox(uv.rightArmFront, config.skinTone);
    fillUvBox(uv.leftArmFront, config.skinTone);

    ctx.fillStyle = config.skinTone;
    ctx.fillRect(fx + fw * 0.22, fy, fw * 0.56, fh * 0.24);
    ctx.fillRect(bx + fw * 0.22, by, fw * 0.56, fh * 0.24);

    drawWovenNoise(ctx, W, H, 0.03);
    return canvas;
  }

  if (config.shirtPreset === 'hoodie') {
    const base = config.shirtBgColor || '#334155';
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
    drawNeckCollar(ctx, fx, fy, fw, fh, config.skinTone, '#1e293b');
    return canvas;
  }

  if (config.shirtPreset === 'jacket') {
    const innerTee = config.shirtBgColor || '#1d4ed8';
    const jacketBlack = '#18181b';
    const lapelDark = '#27272a';
    fillUvBox(uv.torsoFront, jacketBlack);
    fillUvBox(uv.torsoBack, jacketBlack);
    fillUvBox(uv.torsoLeft, jacketBlack);
    fillUvBox(uv.torsoRight, jacketBlack);
    fillUvBox(uv.torsoTop, jacketBlack);
    fillUvBox(uv.torsoBottom, jacketBlack);
    fillUvBox(uv.rightArmFront, jacketBlack);
    fillUvBox(uv.leftArmFront, jacketBlack);

    // Center open inner tee strip (exactly matching Bacon Hair jacket silhouette)
    const innerW = fw * 0.44;
    const innerX = fx + (fw - innerW) * 0.5;
    ctx.fillStyle = innerTee;
    ctx.fillRect(innerX, fy, innerW, fh);

    // Subtle graphic emblem on inner tee
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.beginPath();
    ctx.arc(fx + fw * 0.5, fy + fh * 0.46, fw * 0.11, 0, Math.PI * 2);
    ctx.fill();

    // Jacket lapel seams & zipper teeth
    ctx.fillStyle = lapelDark;
    ctx.fillRect(innerX - 7, fy, 7, fh);
    ctx.fillRect(innerX + innerW, fy, 7, fh);
    ctx.fillStyle = '#52525b';
    for (let zy = fy + 16; zy < fy + fh; zy += 12) {
      ctx.fillRect(innerX - 4, zy, 3, 5);
      ctx.fillRect(innerX + innerW + 1, zy, 3, 5);
    }

    drawWovenNoise(ctx, W, H, 0.035);
    drawNeckCollar(ctx, fx, fy, fw, fh, config.skinTone, '#3f3f46');
    return canvas;
  }

  if (config.shirtPreset === 'flannel') {
    const baseRed = config.shirtBgColor || '#b91c1c';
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
    paintPlaid(uv.torsoLeft.x * scale, uv.torsoLeft.y * scale, uv.torsoLeft.w * scale, uv.torsoLeft.h * scale);
    paintPlaid(uv.torsoRight.x * scale, uv.torsoRight.y * scale, uv.torsoRight.w * scale, uv.torsoRight.h * scale);
    paintPlaid(uv.torsoTop.x * scale, uv.torsoTop.y * scale, uv.torsoTop.w * scale, uv.torsoTop.h * scale);
    paintPlaid(uv.torsoBottom.x * scale, uv.torsoBottom.y * scale, uv.torsoBottom.w * scale, uv.torsoBottom.h * scale);
    paintPlaid(uv.rightArmFront.x * scale, uv.rightArmFront.y * scale, uv.rightArmFront.w * scale, uv.rightArmFront.h * scale);
    paintPlaid(uv.leftArmFront.x * scale, uv.leftArmFront.y * scale, uv.leftArmFront.w * scale, uv.leftArmFront.h * scale);

    // Center button placket & pocket flaps
    ctx.fillStyle = 'rgba(15, 23, 42, 0.55)';
    ctx.fillRect(fx + fw * 0.47, fy, fw * 0.06, fh);
    ctx.fillStyle = '#e2e8f0';
    for (let k = 0; k < 5; k++) {
      ctx.beginPath();
      ctx.arc(fx + fw * 0.5, fy + fh * (0.2 + k * 0.17), 4.5, 0, Math.PI * 2);
      ctx.fill();
    }
    drawWovenNoise(ctx, W, H, 0.04);
    drawNeckCollar(ctx, fx, fy, fw, fh, config.skinTone, '#1e293b');
    return canvas;
  }

  if (config.shirtPreset === 'stripes') {
    const base = config.shirtBgColor || '#0f766e';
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
    paintStripes(uv.torsoLeft.x * scale, uv.torsoLeft.y * scale, uv.torsoLeft.w * scale, uv.torsoLeft.h * scale);
    paintStripes(uv.torsoRight.x * scale, uv.torsoRight.y * scale, uv.torsoRight.w * scale, uv.torsoRight.h * scale);
    fillUvBox(uv.torsoTop, base);
    fillUvBox(uv.torsoBottom, base);
    fillShortSleeve(uv.rightArmFront, base);
    fillShortSleeve(uv.leftArmFront, base);
    drawWovenNoise(ctx, W, H, 0.03);
    drawNeckCollar(ctx, fx, fy, fw, fh, config.skinTone, '#f8fafc');
    return canvas;
  }

  // Default: "I ❤️" Split Graphic Tee
  const base = config.shirtBgColor || '#f8fafc';
  const darkBase = isDarkColor(base);
  const ink = darkBase ? '#f8fafc' : '#0f172a';
  const rib = darkBase ? 'rgba(255,255,255,0.22)' : '#cbd5e1';

  fillUvBox(uv.torsoFront, base);
  fillUvBox(uv.torsoBack, base);
  fillUvBox(uv.torsoLeft, base);
  fillUvBox(uv.torsoRight, base);
  fillUvBox(uv.torsoTop, base);
  fillUvBox(uv.torsoBottom, base);
  fillShortSleeve(uv.rightArmFront, base);
  fillShortSleeve(uv.leftArmFront, base);

  // Subtle side shadow seams
  ctx.fillStyle = darkBase ? 'rgba(0,0,0,0.2)' : 'rgba(15,23,42,0.06)';
  ctx.fillRect(fx, fy, 5, fh);
  ctx.fillRect(fx + fw - 5, fy, 5, fh);

  drawSplitGraphic(ctx, fx, fy, fw, fh, config.shirtGraphicText, ink);
  drawWovenNoise(ctx, W, H, 0.03);
  drawNeckCollar(ctx, fx, fy, fw, fh, config.skinTone, rib);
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

function buildPantsTexture(
  bottomPreset: BottomPresetId,
  skinTone: string,
  bottomColor: string,
  maxAnisotropy: number,
  config?: StudioConfig,
  robloxImages: RobloxImageCache = {},
  side: 'left' | 'right' = 'left'
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;

  if (bottomPreset === 'roblox' && config?.robloxAvatar) {
    const legSkin =
      side === 'left'
        ? config.robloxAvatar.bodyColors.leftLegColor
        : config.robloxAvatar.bodyColors.rightLegColor;
    ctx.fillStyle = legSkin;
    ctx.fillRect(0, 0, 256, 256);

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
        // On Roblox 420x420 clothing mannequin thumbnails, y=0.28..0.59 is bare grey mannequin torso;
        // actual legs/pants span y=0.60..0.95!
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

        // Fill base trousers & ankle zones first so edges never show bare dummy grey
        ctx.fillStyle = upperColor;
        ctx.fillRect(0, 0, 256, 178);
        ctx.fillStyle = lowerColor;
        ctx.fillRect(0, 178, 256, 78);

        // Project left or right leg front strip cleanly (excluding mannequin torso above y=0.62)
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

  if (bottomPreset === 'dolphinShorts') {
    const baseShorts = bottomColor || '#18181b';
    // 1. Shorts (Y = 0 to 76)
    ctx.fillStyle = baseShorts;
    ctx.fillRect(0, 0, 256, 76);

    // Elastic waistband (Y = 0 to 14)
    ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
    ctx.fillRect(0, 0, 256, 14);
    // Drawstring bow at front center waistband
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(124, 4, 8, 4);
    ctx.fillRect(122, 8, 4, 9);
    ctx.fillRect(130, 8, 4, 9);

    // Dolphin shorts curved white piping along the bottom and side slits:
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 72, 256, 4);
    // Upward side notch curves (dolphin piping)
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(32, 74, 18, Math.PI, Math.PI * 2);
    ctx.arc(224, 74, 18, Math.PI, Math.PI * 2);
    ctx.stroke();

    // 2. Bare thigh skin (Y = 76 to 134)
    ctx.fillStyle = skinTone;
    ctx.fillRect(0, 76, 256, 58);
    // Soft shadow under shorts hem
    ctx.fillStyle = 'rgba(0, 0, 0, 0.12)';
    ctx.fillRect(0, 76, 256, 6);

    // 3. Black athletic thigh-high socks with triple white stripes (Y = 134 to 256)
    ctx.fillStyle = '#18181b';
    ctx.fillRect(0, 134, 256, 122);

    // Sock elastic top cuff
    ctx.fillStyle = '#27272a';
    ctx.fillRect(0, 134, 256, 5);

    // Triple crisp white athletic stripes (matching IMG_5073)
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 142, 256, 6);
    ctx.fillRect(0, 152, 256, 6);
    ctx.fillRect(0, 162, 256, 6);

    // Subtle knit texture down the sock
    ctx.fillStyle = 'rgba(255, 255, 255, 0.025)';
    for (let x = 0; x < 256; x += 4) {
      ctx.fillRect(x, 170, 1, 86);
    }

    return createCanvasTex(c, maxAnisotropy);
  }

  if (bottomPreset === 'pleatedSkirt') {
    // Under skirt safety shorts / bloomers (Y = 0 to 48)
    ctx.fillStyle = '#18181b';
    ctx.fillRect(0, 0, 256, 48);

    // Bare thigh skin (Y = 48 to 105)
    ctx.fillStyle = skinTone;
    ctx.fillRect(0, 48, 256, 57);
    // Soft shadow under skirt
    ctx.fillStyle = 'rgba(0, 0, 0, 0.15)';
    ctx.fillRect(0, 48, 256, 8);

    // Alternating black and white horizontal striped thigh-high stockings (Y = 105 to 256, matching IMG_5072)
    const stripeH = 12;
    let isWhite = false;
    for (let y = 105; y < 256; y += stripeH) {
      const h = Math.min(stripeH, 256 - y);
      ctx.fillStyle = isWhite ? '#ffffff' : '#18181b';
      ctx.fillRect(0, y, 256, h);
      isWhite = !isWhite;
    }

    // Sock top elastic band
    ctx.fillStyle = '#18181b';
    ctx.fillRect(0, 105, 256, 4);

    return createCanvasTex(c, maxAnisotropy);
  }

  if (bottomPreset === 'sweats') {
    const baseColor = bottomColor || '#1e293b';
    ctx.fillStyle = baseColor;
    ctx.fillRect(0, 0, 256, 256);

    // Waistband
    ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
    ctx.fillRect(0, 0, 256, 18);
    // White side athletic stripes
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(8, 0, 6, 236);
    ctx.fillRect(242, 0, 6, 236);
    // Ribbed ankle cuff
    ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
    ctx.fillRect(0, 236, 256, 20);

    return createCanvasTex(c, maxAnisotropy);
  }

  if (bottomPreset === 'shorts') {
    const baseColor = bottomColor || '#2563eb';
    // Shorts
    ctx.fillStyle = baseColor;
    ctx.fillRect(0, 0, 256, 100);
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.fillRect(0, 0, 256, 16);
    ctx.fillRect(0, 94, 256, 6);

    // Bare legs
    ctx.fillStyle = skinTone;
    ctx.fillRect(0, 100, 256, 115);

    // White crew socks
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 215, 256, 41);
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(0, 222, 256, 4);

    return createCanvasTex(c, maxAnisotropy);
  }

  // Default: Classic Denim Jeans
  ctx.fillStyle = bottomColor || '#334155';
  ctx.fillRect(0, 0, 256, 256);

  // Subtle denim diagonal weave
  ctx.strokeStyle = 'rgba(255,255,255,0.03)';
  ctx.lineWidth = 1.5;
  for (let i = -256; i < 256; i += 6) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + 256, 256);
    ctx.stroke();
  }

  // Waistband + soft vertical knee highlight + subtle hem
  ctx.fillStyle = 'rgba(15,23,42,0.28)';
  ctx.fillRect(0, 0, 256, 18);
  ctx.fillRect(0, 236, 256, 20);
  ctx.fillStyle = 'rgba(255,255,255,0.06)';
  ctx.beginPath();
  ctx.ellipse(128, 128, 74, 86, 0, 0, Math.PI * 2);
  ctx.fill();

  // Subtle pocket curve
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
  bodyType: StudioConfig['bodyType'],
  maxAnisotropy: number,
  config?: StudioConfig,
  robloxImages: RobloxImageCache = {}
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  const headColor = config?.robloxAvatar?.bodyColors.headColor ?? skinTone;
  ctx.fillStyle = headColor;
  ctx.fillRect(0, 0, 256, 256);

  if (config?.robloxAvatar) {
    const faceAsset = config.robloxAvatar.assets.find((a) => a.category === 'face');
    const dynamicHeadAsset = config.robloxAvatar.assets.find((a) => a.category === 'dynamicHead');
    const { img: faceImg, isDirectTexture } = resolveAssetImage(faceAsset, robloxImages);

    if (faceImg) {
      if (isDirectTexture) {
        ctx.drawImage(faceImg, 18, 22, 220, 212);
      } else {
        const analyzed = analyzeImageCanvas(faceImg);
        const b = analyzed.bounds;
        ctx.drawImage(analyzed.canvas, b.x, b.y, b.w, b.h, 28, 34, 200, 190);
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
      const targetW = 192;
      const targetH = Math.min(182, targetW / Math.max(0.4, aspect));
      const dx = (256 - targetW) * 0.5;
      const dy = (256 - targetH) * 0.52;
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
      drawFeatheredFaceFromHeadRender(ctx, headRenderImg);
      return createCanvasTex(c, maxAnisotropy);
    }
  }

  const isWoman = bodyType === 'woman';

  // Subtle warm cheek blush (softer and wider for woman)
  ctx.fillStyle = isWoman ? 'rgba(244, 114, 182, 0.22)' : 'rgba(244, 114, 182, 0.14)';
  ctx.beginPath();
  ctx.ellipse(isWoman ? 68 : 72, isWoman ? 154 : 152, isWoman ? 26 : 22, isWoman ? 15 : 12, 0, 0, Math.PI * 2);
  ctx.ellipse(isWoman ? 188 : 184, isWoman ? 154 : 152, isWoman ? 26 : 22, isWoman ? 15 : 12, 0, 0, Math.PI * 2);
  ctx.fill();

  if (isWoman) {
    // Elegant arched feminine eyebrows + subtle upper eyelashes
    ctx.strokeStyle = '#18181b';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(88, 96, 16, 1.1 * Math.PI, 1.9 * Math.PI);
    ctx.arc(168, 96, 16, 1.1 * Math.PI, 1.9 * Math.PI);
    ctx.stroke();

    // Long upper eyelashes
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(72, 112);
    ctx.lineTo(66, 106);
    ctx.moveTo(104, 112);
    ctx.lineTo(110, 106);
    ctx.moveTo(152, 112);
    ctx.lineTo(146, 106);
    ctx.moveTo(184, 112);
    ctx.lineTo(190, 106);
    ctx.stroke();
  }

  // Crisp eyes + specular catchlights
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.ellipse(88, 116, isWoman ? 10.5 : 12, isWoman ? 16 : 18, 0, 0, Math.PI * 2);
  ctx.ellipse(168, 116, isWoman ? 10.5 : 12, isWoman ? 16 : 18, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(84, 110, isWoman ? 4.5 : 4.2, 0, Math.PI * 2);
  ctx.arc(164, 110, isWoman ? 4.5 : 4.2, 0, Math.PI * 2);
  ctx.fill();

  if (isWoman) {
    // Gentle pink tinted lips
    ctx.fillStyle = '#f43f5e';
    ctx.beginPath();
    ctx.ellipse(128, 142, 16, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fda4af';
    ctx.beginPath();
    ctx.ellipse(128, 140, 12, 4, 0, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Friendly smile
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(128, 134, 34, 0.24 * Math.PI, 0.76 * Math.PI);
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
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 256, 0);
  grad.addColorStop(0, '#1e5b27');
  grad.addColorStop(0.5, '#2f7f38');
  grad.addColorStop(1, '#1a4f21');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  // Subtle longitudinal cucumber ribs
  for (let i = 0; i < 10; i++) {
    const x = (i / 10) * 256;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(134, 239, 172, 0.14)' : 'rgba(10, 40, 16, 0.22)';
    ctx.fillRect(x, 0, 10, 256);
  }

  // Deterministic cucumber bumps/speckles
  for (let i = 0; i < 95; i++) {
    const sx = ((i * 73) % 244) + 6;
    const sy = ((i * 137) % 244) + 6;
    const r = (i % 3) + 1.5;
    ctx.fillStyle = 'rgba(10, 42, 16, 0.36)';
    ctx.beginPath();
    ctx.arc(sx, sy + 1, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(167, 243, 208, 0.42)';
    ctx.beginPath();
    ctx.arc(sx, sy, r * 0.78, 0, Math.PI * 2);
    ctx.fill();
  }

  return createCanvasTex(c, maxAnisotropy, false);
}

export function createAvatarTextureBundle(
  config: StudioConfig,
  loadedImage: HTMLImageElement | null,
  maxAnisotropy: number,
  robloxImages: RobloxImageCache = {}
): AvatarTextureBundle {
  const atlasCanvas = buildShirtAtlasCanvas(config, loadedImage, robloxImages);
  const uv = ROBLOX_SHIRT_UV;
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
  const pantsTex = buildPantsTexture(
    config.bottomPreset,
    config.skinTone,
    config.bottomBgColor,
    maxAnisotropy,
    config,
    robloxImages,
    'left'
  );
  const rightPantsTex = buildPantsTexture(
    config.bottomPreset,
    config.skinTone,
    config.bottomBgColor,
    maxAnisotropy,
    config,
    robloxImages,
    'right'
  );

  // Build R15 composite body textures matching Roblox official Woman/Man UV layout
  const r15TorsoCanvas = document.createElement('canvas');
  r15TorsoCanvas.width = 512;
  r15TorsoCanvas.height = 512;
  const r15TCtx = r15TorsoCanvas.getContext('2d')!;
  const torsoSkin = config.robloxAvatar?.bodyColors.torsoColor ?? config.skinTone;
  r15TCtx.fillStyle = torsoSkin;
  r15TCtx.fillRect(0, 0, 512, 512);

  // Horizontal columns: Front [0..171], Left [171..256], Back [256..427], Right [427..512]
  // Vertical body band: V=0.26..0.73 -> y=138..379 (h=241)
  r15TCtx.drawImage(torsoFrontCanvas, 0, 138, 171, 241);
  r15TCtx.drawImage(torsoLeftCanvas, 171, 138, 85, 241);
  r15TCtx.drawImage(torsoBackCanvas, 256, 138, 171, 241);
  r15TCtx.drawImage(torsoRightCanvas, 427, 138, 85, 241);

  // UpperTorso top shoulder/collar cap (V=0.73..1.00 -> y=0..138)
  r15TCtx.drawImage(torsoTopCanvas, 0, 0, 171, 138);
  r15TCtx.drawImage(torsoLeftCanvas, 0, 0, torsoLeftCanvas.width, 16, 171, 0, 85, 138);
  r15TCtx.drawImage(torsoBackCanvas, 0, 0, torsoBackCanvas.width, 16, 256, 0, 171, 138);
  r15TCtx.drawImage(torsoRightCanvas, 0, 0, torsoRightCanvas.width, 16, 427, 0, 85, 138);

  // LowerTorso pelvis/bottom cap (V=0.00..0.26 -> y=379..512): match pants top waistband
  const pantsCanvasImg = pantsTex.image as HTMLCanvasElement;
  r15TCtx.drawImage(pantsCanvasImg, 0, 0, pantsCanvasImg.width, 28, 0, 379, 512, 133);

  const buildR15LimbCanvas = (
    stripCanvas: HTMLCanvasElement,
    bottomFillColor: string | null,
    sampleBottomStrip: boolean
  ) => {
    const lc = document.createElement('canvas');
    lc.width = 512;
    lc.height = 512;
    const lctx = lc.getContext('2d')!;
    lctx.fillStyle = bottomFillColor ?? torsoSkin;
    lctx.fillRect(0, 0, 512, 512);
    for (let col = 0; col < 4; col++) {
      const dx = col * 128;
      // Top cap (V=0.89..1.00 -> y=0..56)
      lctx.drawImage(stripCanvas, 0, 0, stripCanvas.width, 14, dx, 0, 128, 56);
      // Upper + Lower limb (V=0.25..0.89 -> y=56..384)
      lctx.drawImage(stripCanvas, 0, 0, stripCanvas.width, stripCanvas.height, dx, 56, 128, 328);
      // Hand/Foot zone (V=0.00..0.25 -> y=384..512)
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
      } else if (bottomFillColor) {
        lctx.fillStyle = bottomFillColor;
        lctx.fillRect(dx, 384, 128, 128);
      }
    }
    return lc;
  };

  const leftArmSkinColor = config.robloxAvatar?.bodyColors.leftArmColor ?? config.skinTone;
  const rightArmSkinColor = config.robloxAvatar?.bodyColors.rightArmColor ?? config.skinTone;

  const r15TorsoTex = createCanvasTex(r15TorsoCanvas, maxAnisotropy, true);
  const r15LeftArmTex = createCanvasTex(
    buildR15LimbCanvas(sleeveCanvas, leftArmSkinColor, false),
    maxAnisotropy,
    true
  );
  const r15RightArmTex = createCanvasTex(
    buildR15LimbCanvas(rightSleeveCanvas, rightArmSkinColor, false),
    maxAnisotropy,
    true
  );
  const r15LeftLegTex = createCanvasTex(
    buildR15LimbCanvas(pantsCanvasImg, null, true),
    maxAnisotropy,
    true
  );
  const r15RightLegTex = createCanvasTex(
    buildR15LimbCanvas(rightPantsTex.image as HTMLCanvasElement, null, true),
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
    pantsTex,
    rightPantsTex,
    r15TorsoTex,
    r15LeftArmTex,
    r15RightArmTex,
    r15LeftLegTex,
    r15RightLegTex,
    faceTex,
    melonRindTex,
    cucumberTex,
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
      pantsTex.dispose();
      rightPantsTex.dispose();
      r15TorsoTex.dispose();
      r15LeftArmTex.dispose();
      r15RightArmTex.dispose();
      r15LeftLegTex.dispose();
      r15RightLegTex.dispose();
      faceTex.dispose();
      melonRindTex.dispose();
      cucumberTex.dispose();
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
      v = 0.5 + (centerOffsetY + py) / torsoH;
    } else {
      u = 0.5 + px / (2 * safeRadius * scaleX);
      v = 0.5 + py / (2 * safeRadius * scaleY);
    }

    u = THREE.MathUtils.clamp(u, 0.01, 0.99);
    v = THREE.MathUtils.clamp(v, 0.01, 0.99);

    if (pz < 0) {
      const backDepth = THREE.MathUtils.clamp(-pz / safeRadius, 0, 1);
      if (wrapSides) {
        // Blend smoothly toward the side fabric seam so rows/stripes wrap cleanly without backwards chest text
        u = THREE.MathUtils.lerp(u, edgeU, THREE.MathUtils.smoothstep(backDepth, 0.1, 0.75));
      } else {
        // Clamp strictly to corner base shirt color on rear face
        u = edgeU;
        v = 0.96;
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
