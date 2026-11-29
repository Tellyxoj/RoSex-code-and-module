import { useEffect, useRef, useState } from 'react';
import { Move, Play, RotateCcw, Zap } from 'lucide-react';
import { MelonTint, PreviewShirtStyle, WatermelonConfig } from '../types/watermelon';

interface PhysicsPreviewProps {
  config: WatermelonConfig;
  onChangeShirtStyle?: (style: PreviewShirtStyle) => void;
}

type ViewAngle = 'front' | 'side';

interface PendulumState {
  angle: number;
  angularVel: number;
}

const TINT_HEX: Record<MelonTint, { base: string; highlight: string; stripe: string }> = {
  classic: { base: '#2e9836', highlight: '#52b859', stripe: '#14521a' },
  crimson: { base: '#268030', highlight: '#42a34d', stripe: '#0e3a16' },
  golden: { base: '#bcae2a', highlight: '#dbd053', stripe: '#6e6616' },
};

const SHIRT_THEMES: Record<
  PreviewShirtStyle,
  {
    label: string;
    base: string;
    accent: string;
    secondary: string;
    pattern: 'heart' | 'jacket' | 'flannel' | 'stripes';
  }
> = {
  heart: {
    label: 'I Heart Shirt',
    base: '#171717',
    accent: '#dc2626',
    secondary: '#f8fafc',
    pattern: 'heart',
  },
  jacket: {
    label: 'Bacon Jacket',
    base: '#2b2f3a',
    accent: '#4b5563',
    secondary: '#d1d5db',
    pattern: 'jacket',
  },
  flannel: {
    label: 'Red Flannel',
    base: '#991b1b',
    accent: '#450a0a',
    secondary: '#fca5a5',
    pattern: 'flannel',
  },
  stripes: {
    label: 'Racing Stripe',
    base: '#1e3a8a',
    accent: '#f8fafc',
    secondary: '#60a5fa',
    pattern: 'stripes',
  },
};

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.max(0, Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2));
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

export function PhysicsPreview({ config, onChangeShirtStyle }: PhysicsPreviewProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [viewAngle, setViewAngle] = useState<ViewAngle>('front');
  const [rigPreview, setRigPreview] = useState<'r15' | 'r6'>(
    config.rigSupport === 'r6' ? 'r6' : 'r15'
  );
  const [showConeGuides, setShowConeGuides] = useState(true);

  const simRef = useRef({
    torsoX: 0,
    torsoY: 0,
    torsoVx: 0,
    torsoVy: 0,
    targetX: 0,
    targetY: 0,
    dragging: false,
    sprintTimer: 0,
    jumpTimer: 0,
    left: { angle: 0.08, angularVel: 0 } as PendulumState,
    right: { angle: -0.08, angularVel: 0 } as PendulumState,
    prevTorsoVx: 0,
    prevTorsoVy: 0,
  });

  useEffect(() => {
    if (config.rigSupport === 'r6') setRigPreview('r6');
    if (config.rigSupport === 'r15') setRigPreview('r15');
  }, [config.rigSupport]);

  const triggerJump = () => {
    const s = simRef.current;
    s.torsoVy = -420;
    s.jumpTimer = 0.65;
    s.left.angularVel += (Math.random() - 0.5) * 1.5 - 1.2;
    s.right.angularVel += (Math.random() - 0.5) * 1.5 + 1.2;
  };

  const triggerSprint = () => {
    const s = simRef.current;
    s.sprintTimer = s.sprintTimer > 0 ? 0 : 3.2;
  };

  const resetPose = () => {
    const s = simRef.current;
    s.torsoX = 0;
    s.torsoY = 0;
    s.torsoVx = 0;
    s.torsoVy = 0;
    s.targetX = 0;
    s.targetY = 0;
    s.sprintTimer = 0;
    s.jumpTimer = 0;
    s.left = { angle: 0, angularVel: 0 };
    s.right = { angle: 0, angularVel: 0 };
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let rafId = 0;
    let lastTime = performance.now();

    const shirtTheme = SHIRT_THEMES[config.previewShirtStyle];

    const drawHeartShape = (cx: number, cy: number, size: number) => {
      ctx.beginPath();
      const topCurveHeight = size * 0.3;
      ctx.moveTo(cx, cy + topCurveHeight);
      ctx.bezierCurveTo(cx, cy, cx - size / 2, cy, cx - size / 2, cy + topCurveHeight);
      ctx.bezierCurveTo(
        cx - size / 2,
        cy + (size + topCurveHeight) / 2,
        cx,
        cy + (size + topCurveHeight) / 1.4,
        cx,
        cy + size
      );
      ctx.bezierCurveTo(
        cx,
        cy + (size + topCurveHeight) / 1.4,
        cx + size / 2,
        cy + (size + topCurveHeight) / 2,
        cx + size / 2,
        cy + topCurveHeight
      );
      ctx.bezierCurveTo(cx + size / 2, cy, cx, cy, cx, cy + topCurveHeight);
      ctx.closePath();
      ctx.fill();
    };

    // Paints the full chest shirt coordinates centered at (torsoCenterX, torsoCenterY)
    const paintChestShirtInTorsoCoords = (
      torsoCenterX: number,
      torsoCenterY: number,
      halfW: number,
      halfH: number
    ) => {
      ctx.fillStyle = shirtTheme.base;
      ctx.fillRect(torsoCenterX - halfW * 2, torsoCenterY - halfH * 2, halfW * 4, halfH * 4);

      if (shirtTheme.pattern === 'heart') {
        // White "I" on viewer-left half of chest
        ctx.fillStyle = shirtTheme.secondary;
        const iW = halfW * 0.22;
        const iH = halfH * 0.56;
        drawRoundedRect(
          ctx,
          torsoCenterX - halfW * 0.56 - iW / 2,
          torsoCenterY - halfH * 0.52,
          iW,
          iH,
          2
        );
        ctx.fill();

        // Red heart on viewer-right half of chest
        ctx.fillStyle = shirtTheme.accent;
        drawHeartShape(torsoCenterX + halfW * 0.34, torsoCenterY - halfH * 0.58, halfH * 0.62);

        // Lower chest emblem
        ctx.fillStyle = shirtTheme.accent;
        drawRoundedRect(
          ctx,
          torsoCenterX - halfW * 0.34,
          torsoCenterY + halfH * 0.14,
          halfW * 0.68,
          halfH * 0.54,
          5
        );
        ctx.fill();
        ctx.fillStyle = shirtTheme.secondary;
        ctx.beginPath();
        ctx.arc(torsoCenterX, torsoCenterY + halfH * 0.41, halfW * 0.16, 0, Math.PI * 2);
        ctx.fill();
      } else if (shirtTheme.pattern === 'jacket') {
        ctx.fillStyle = shirtTheme.secondary;
        ctx.fillRect(torsoCenterX - halfW * 0.24, torsoCenterY - halfH, halfW * 0.48, halfH * 2);
        ctx.fillStyle = shirtTheme.accent;
        ctx.fillRect(torsoCenterX - halfW * 0.3, torsoCenterY - halfH, halfW * 0.09, halfH * 2);
        ctx.fillRect(torsoCenterX + halfW * 0.21, torsoCenterY - halfH, halfW * 0.09, halfH * 2);
      } else if (shirtTheme.pattern === 'flannel') {
        ctx.fillStyle = shirtTheme.accent;
        for (let gx = -halfW * 1.5; gx <= halfW * 1.5; gx += 14) {
          ctx.fillRect(torsoCenterX + gx, torsoCenterY - halfH * 1.5, 5, halfH * 3);
        }
        ctx.globalAlpha = 0.55;
        for (let gy = -halfH * 1.5; gy <= halfH * 1.5; gy += 14) {
          ctx.fillRect(torsoCenterX - halfW * 1.5, torsoCenterY + gy, halfW * 3, 5);
        }
        ctx.globalAlpha = 1;
      } else if (shirtTheme.pattern === 'stripes') {
        ctx.fillStyle = shirtTheme.accent;
        ctx.fillRect(torsoCenterX - halfW * 0.16, torsoCenterY - halfH, halfW * 0.32, halfH * 2);
        ctx.fillStyle = shirtTheme.secondary;
        ctx.fillRect(torsoCenterX - halfW * 0.32, torsoCenterY - halfH, halfW * 0.08, halfH * 2);
        ctx.fillRect(torsoCenterX + halfW * 0.24, torsoCenterY - halfH, halfW * 0.08, halfH * 2);
      }
    };

    const drawMelon = (
      x: number,
      y: number,
      angle: number,
      radiusPx: number,
      isOval: boolean,
      torsoCenterX: number,
      torsoCenterY: number,
      torsoHalfW: number,
      torsoHalfH: number,
      melonOffsetXFromTorsoCenter: number,
      melonOffsetYFromTorsoCenter: number,
      isSideView: boolean
    ) => {
      const palette = TINT_HEX[config.tint];
      const safeRadius = Math.max(4, radiusPx);
      const rx = Math.max(4, isOval && !config.copyShirtTexture ? safeRadius * 0.9 : safeRadius);
      const ry = Math.max(4, isOval && !config.copyShirtTexture ? safeRadius * 1.16 : safeRadius);
      const showStripes =
        config.addStripes && !(config.copyShirtTexture && config.hideMelonDetailOnShirt);
      const showStem =
        config.addStem && !(config.copyShirtTexture && config.hideMelonDetailOnShirt);

      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle);

      const pivotDist = ry * 0.72;
      ctx.translate(0, pivotDist);

      // Subtle shadow
      ctx.fillStyle = 'rgba(15, 23, 42, 0.16)';
      ctx.beginPath();
      ctx.ellipse(2, 4, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();

      if (config.copyShirtTexture) {
        ctx.save();
        ctx.beginPath();
        ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
        ctx.clip();

        if (isSideView) {
          // Side view shows wrapped side fabric (or full front decal if crop disabled)
          ctx.fillStyle = shirtTheme.base;
          ctx.fillRect(-rx, -ry, rx * 2, ry * 2);
          if (config.shirtWrapSides) {
            ctx.fillStyle = shirtTheme.accent;
            ctx.globalAlpha = 0.22;
            ctx.fillRect(-rx, -ry * 0.2, rx * 2, ry * 0.14);
            ctx.globalAlpha = 1;
          }
        } else if (config.shirtCropToChest) {
          // Draw the exact portion of the torso chest UV located behind this sphere!
          // Offset from melon center back to torso center in local melon space:
          paintChestShirtInTorsoCoords(
            -melonOffsetXFromTorsoCenter,
            -melonOffsetYFromTorsoCenter,
            torsoHalfW,
            torsoHalfH
          );
        } else {
          // Uncropped Decal fallback: miniaturized full chest texture on each melon
          paintChestShirtInTorsoCoords(0, 0, rx * 0.85, ry * 0.85);
        }

        const shade = ctx.createRadialGradient(-rx * 0.32, -ry * 0.32, rx * 0.1, 0, 0, ry * 1.1);
        shade.addColorStop(0, 'rgba(255,255,255,0.2)');
        shade.addColorStop(0.6, 'rgba(0,0,0,0.02)');
        shade.addColorStop(1, 'rgba(0,0,0,0.36)');
        ctx.fillStyle = shade;
        ctx.fillRect(-rx, -ry, rx * 2, ry * 2);
        ctx.restore();
      } else {
        const grad = ctx.createRadialGradient(-rx * 0.3, -ry * 0.3, rx * 0.12, 0, 0, ry * 1.1);
        grad.addColorStop(0, palette.highlight);
        grad.addColorStop(0.55, palette.base);
        grad.addColorStop(1, palette.stripe);

        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      if (showStripes) {
        ctx.save();
        ctx.beginPath();
        ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
        ctx.clip();

        ctx.strokeStyle = palette.stripe;
        ctx.lineCap = 'round';
        ctx.globalAlpha = 0.78;
        [-0.55, 0, 0.55].forEach((curve) => {
          ctx.lineWidth = Math.max(2, rx * 0.17);
          ctx.beginPath();
          ctx.moveTo(0, -ry * 1.05);
          ctx.quadraticCurveTo(rx * curve * 1.5, 0, 0, ry * 1.05);
          ctx.stroke();
        });
        ctx.restore();
      }

      if (config.material !== 'Plastic') {
        ctx.fillStyle =
          config.material === 'Glass'
            ? 'rgba(255,255,255,0.32)'
            : 'rgba(255,255,255,0.16)';
        ctx.beginPath();
        ctx.ellipse(-rx * 0.34, -ry * 0.32, rx * 0.16, ry * 0.3, -0.35, 0, Math.PI * 2);
        ctx.fill();
      }

      if (showStem) {
        ctx.fillStyle = '#48662a';
        drawRoundedRect(ctx, -rx * 0.1, -ry - 6, rx * 0.2, 8, 2);
        ctx.fill();
      }

      ctx.strokeStyle = 'rgba(15, 23, 42, 0.32)';
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
      ctx.stroke();

      ctx.restore();
    };

    const stepAndRender = (now: number) => {
      const dt = Math.min(0.032, (now - lastTime) / 1000);
      lastTime = now;

      const dpr = window.devicePixelRatio || 1;
      const rect = canvas.getBoundingClientRect();
      const width = Math.max(320, rect.width);
      const height = Math.max(260, rect.height);

      if (canvas.width !== Math.round(width * dpr) || canvas.height !== Math.round(height * dpr)) {
        canvas.width = Math.round(width * dpr);
        canvas.height = Math.round(height * dpr);
      }

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);

      const s = simRef.current;

      if (!prefersReducedMotion) {
        if (s.sprintTimer > 0 && !s.dragging) {
          s.sprintTimer = Math.max(0, s.sprintTimer - dt);
          const phase = now * 0.011;
          s.targetX = Math.sin(phase) * 44;
          s.targetY = -Math.abs(Math.sin(phase * 2)) * 16;
        } else if (!s.dragging && s.jumpTimer <= 0) {
          s.targetX = 0;
          s.targetY = 0;
        }

        if (s.jumpTimer > 0) {
          s.jumpTimer = Math.max(0, s.jumpTimer - dt);
          s.torsoVy += 1350 * dt;
          s.torsoY += s.torsoVy * dt;
          if (s.torsoY >= 0) {
            s.torsoY = 0;
            s.torsoVy = 0;
            s.jumpTimer = 0;
          }
        } else {
          const k = s.dragging ? 260 : 95;
          const damp = s.dragging ? 22 : 14;
          const ax = (s.targetX - s.torsoX) * k - s.torsoVx * damp;
          const ay = (s.targetY - s.torsoY) * k - s.torsoVy * damp;
          s.torsoVx += ax * dt;
          s.torsoVy += ay * dt;
          s.torsoX += s.torsoVx * dt;
          s.torsoY += s.torsoVy * dt;
        }

        const torsoAx = (s.torsoVx - s.prevTorsoVx) / Math.max(0.008, dt);
        const torsoAy = (s.torsoVy - s.prevTorsoVy) / Math.max(0.008, dt);
        s.prevTorsoVx = s.torsoVx;
        s.prevTorsoVy = s.torsoVy;

        const maxAngleRad = (config.upperAngle * Math.PI) / 180;
        const damping = 1.2 + config.frictionTorque * 2.1;
        const gravity = 980;
        const lengthPx = Math.max(24, config.scale * 34);

        const updatePendulum = (p: PendulumState, sideBias: number) => {
          const effectiveG = Math.max(120, gravity - torsoAy * 0.45);
          const angularAcc =
            (-effectiveG / lengthPx) * Math.sin(p.angle) -
            (torsoAx / lengthPx) * Math.cos(p.angle) * 0.32 -
            p.angularVel * damping;
          p.angularVel += angularAcc * dt;
          p.angle += p.angularVel * dt;

          if (p.angle > maxAngleRad) {
            p.angle = maxAngleRad;
            p.angularVel = Math.min(0, -p.angularVel * 0.15);
          } else if (p.angle < -maxAngleRad) {
            p.angle = -maxAngleRad;
            p.angularVel = Math.max(0, -p.angularVel * 0.15);
          }

          if (Math.abs(s.torsoVx) < 5 && Math.abs(p.angularVel) < 0.05) {
            p.angle += (sideBias * 0.04 - p.angle) * dt * 2;
          }
        };

        updatePendulum(s.left, -1);
        updatePendulum(s.right, 1);
      }

      // Studio grid
      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = 1;
      const gridStep = 28;
      for (let gx = (width / 2) % gridStep; gx < width; gx += gridStep) {
        ctx.beginPath();
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx, height);
        ctx.stroke();
      }
      for (let gy = (height / 2) % gridStep; gy < height; gy += gridStep) {
        ctx.beginPath();
        ctx.moveTo(0, gy);
        ctx.lineTo(width, gy);
        ctx.stroke();
      }

      const floorY = height - 34;
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(24, floorY);
      ctx.lineTo(width - 24, floorY);
      ctx.stroke();

      const stud = 44;
      const centerX = width / 2 + s.torsoX;
      const centerY = height * 0.46 + s.torsoY;

      const isR15 = rigPreview === 'r15';
      const torsoW = viewAngle === 'front' ? 2.0 * stud : 1.05 * stud;
      const torsoH = (isR15 ? 1.65 : 2.0) * stud;
      const headSize = 1.15 * stud;
      const armW = (viewAngle === 'front' ? 0.92 : 0.95) * stud;
      const armH = (isR15 ? 1.85 : 2.0) * stud;
      const legH = 1.9 * stud;

      // Legs
      ctx.fillStyle = '#334155';
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 1.5;
      const legTop = centerY + torsoH / 2 + (isR15 ? 4 : 0);
      if (viewAngle === 'front') {
        drawRoundedRect(ctx, centerX - torsoW / 2 + 2, legTop, torsoW / 2 - 4, legH, 5);
        ctx.fill();
        ctx.stroke();
        drawRoundedRect(ctx, centerX + 2, legTop, torsoW / 2 - 4, legH, 5);
        ctx.fill();
        ctx.stroke();
      } else {
        drawRoundedRect(ctx, centerX - torsoW / 2 + 2, legTop, torsoW - 4, legH, 5);
        ctx.fill();
        ctx.stroke();
      }

      if (viewAngle === 'front') {
        const drawArm = (ax: number) => {
          ctx.fillStyle = shirtTheme.base;
          drawRoundedRect(ctx, ax, centerY - torsoH / 2, armW, armH * 0.58, 5);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#e8cbb0';
          drawRoundedRect(
            ctx,
            ax,
            centerY - torsoH / 2 + armH * 0.56,
            armW,
            armH * 0.44,
            5
          );
          ctx.fill();
          ctx.stroke();
        };
        drawArm(centerX - torsoW / 2 - armW - 4);
        drawArm(centerX + torsoW / 2 + 4);
      }

      // Torso wearing shirt pattern
      ctx.save();
      drawRoundedRect(ctx, centerX - torsoW / 2, centerY - torsoH / 2, torsoW, torsoH, 6);
      ctx.clip();
      if (viewAngle === 'front') {
        paintChestShirtInTorsoCoords(centerX, centerY, torsoW / 2, torsoH / 2);
      } else {
        ctx.fillStyle = shirtTheme.base;
        ctx.fillRect(centerX - torsoW / 2, centerY - torsoH / 2, torsoW, torsoH);
      }
      ctx.restore();

      drawRoundedRect(ctx, centerX - torsoW / 2, centerY - torsoH / 2, torsoW, torsoH, 6);
      ctx.strokeStyle = '#1e293b';
      ctx.stroke();

      // Head
      ctx.fillStyle = '#e8cbb0';
      drawRoundedRect(
        ctx,
        centerX - headSize / 2,
        centerY - torsoH / 2 - headSize - 6,
        headSize,
        headSize,
        12
      );
      ctx.fill();
      ctx.stroke();

      if (viewAngle === 'side') {
        ctx.fillStyle = '#0f172a';
        ctx.beginPath();
        ctx.arc(centerX - headSize * 0.25, centerY - torsoH / 2 - headSize * 0.6, 3.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = shirtTheme.base;
        drawRoundedRect(ctx, centerX - armW / 2, centerY - torsoH / 2 + 2, armW, armH * 0.58, 5);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#e8cbb0';
        drawRoundedRect(ctx, centerX - armW / 2, centerY - torsoH / 2 + armH * 0.58, armW, armH * 0.42, 5);
        ctx.fill();
        ctx.stroke();
      }

      const yBias = isR15 && config.r15HeightCompensation ? -0.12 : 0;
      const attachOffsetY = -(config.offsetY + yBias) * stud;
      const radiusPx = Math.max(8, (Math.max(0.4, config.scale) * stud) / 2);
      const isOval = config.shape === 'oval';

      const drawAttachmentNode = (
        ax: number,
        ay: number,
        angle: number,
        offsetXFromTorso: number
      ) => {
        if (showConeGuides) {
          const maxRad = (Math.max(1, config.upperAngle) * Math.PI) / 180;
          const coneR = Math.max(8, radiusPx * 1.8);
          ctx.save();
          ctx.translate(ax, ay);
          ctx.fillStyle = 'rgba(21, 128, 61, 0.1)';
          ctx.strokeStyle = 'rgba(21, 128, 61, 0.45)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.arc(0, 0, coneR, Math.PI / 2 - maxRad, Math.PI / 2 + maxRad);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        }

        const pivotDist = (isOval && !config.copyShirtTexture ? radiusPx * 1.16 : radiusPx) * 0.72;
        drawMelon(
          ax,
          ay,
          angle,
          radiusPx,
          isOval,
          centerX,
          centerY,
          torsoW / 2,
          torsoH / 2,
          offsetXFromTorso,
          attachOffsetY + pivotDist,
          viewAngle === 'side'
        );

        ctx.fillStyle = '#f8fafc';
        ctx.strokeStyle = '#15803d';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(ax, ay, 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      };

      if (viewAngle === 'front') {
        const leftOffsetPx = -config.offsetX * stud;
        const rightOffsetPx = config.offsetX * stud;
        const attachY = centerY + attachOffsetY;

        drawAttachmentNode(centerX + leftOffsetPx, attachY, s.left.angle, leftOffsetPx);
        drawAttachmentNode(centerX + rightOffsetPx, attachY, s.right.angle, rightOffsetPx);
      } else {
        const attachX = centerX + config.offsetZ * stud;
        const attachY = centerY + attachOffsetY;
        drawAttachmentNode(attachX, attachY, s.left.angle, 0);
      }

      rafId = requestAnimationFrame(stepAndRender);
    };

    rafId = requestAnimationFrame(stepAndRender);
    return () => cancelAnimationFrame(rafId);
  }, [config, rigPreview, viewAngle, showConeGuides]);

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    try {
      canvas.setPointerCapture(e.pointerId);
    } catch {
      // Ignore synthetic or expired pointer capture errors on WebKit
    }
    simRef.current.dragging = true;
    simRef.current.sprintTimer = 0;
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!simRef.current.dragging) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const dx = e.clientX - (rect.left + rect.width / 2);
    const dy = e.clientY - (rect.top + rect.height * 0.46);
    simRef.current.targetX = Math.max(-130, Math.min(130, dx));
    simRef.current.targetY = Math.max(-90, Math.min(80, dy));
  };

  const handlePointerUp = () => {
    simRef.current.dragging = false;
    simRef.current.targetX = 0;
    simRef.current.targetY = 0;
  };

  return (
    <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
      <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            Interactive Rig &amp; Chest-Slice Shirt Preview
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            {config.copyShirtTexture && config.shirtCropToChest
              ? 'Each sphere crops only the shirt chest slice directly behind its torso position'
              : config.copyShirtTexture
              ? 'Melons copy the full ShirtTemplate Decal onto their front face'
              : 'Drag the character torso or trigger movement to test cone limits and damping'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {config.copyShirtTexture && onChangeShirtStyle && (
            <select
              aria-label="Preview avatar shirt"
              value={config.previewShirtStyle}
              onChange={(e) => onChangeShirtStyle(e.target.value as PreviewShirtStyle)}
              className="px-2.5 py-1.5 text-xs font-medium bg-slate-100 border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:border-emerald-700 cursor-pointer"
            >
              {(Object.keys(SHIRT_THEMES) as PreviewShirtStyle[]).map((key) => (
                <option key={key} value={key}>
                  Shirt: {SHIRT_THEMES[key].label}
                </option>
              ))}
            </select>
          )}

          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            <button
              type="button"
              onClick={() => setViewAngle('front')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                viewAngle === 'front'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Front View
            </button>
            <button
              type="button"
              onClick={() => setViewAngle('side')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                viewAngle === 'side'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Side View
            </button>
          </div>

          {config.rigSupport === 'both' && (
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
              <button
                type="button"
                onClick={() => setRigPreview('r15')}
                className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  rigPreview === 'r15'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                R15
              </button>
              <button
                type="button"
                onClick={() => setRigPreview('r6')}
                className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  rigPreview === 'r6'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                R6
              </button>
            </div>
          )}
        </div>
      </div>

      <div className="relative bg-slate-50">
        <canvas
          ref={canvasRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          className="w-full h-[300px] block touch-none cursor-grab active:cursor-grabbing"
          aria-label="Interactive Roblox character watermelon physics preview"
        />
      </div>

      <div className="px-5 py-3 bg-white border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={triggerJump}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Zap className="w-3.5 h-3.5" />
            <span>Simulate Jump</span>
          </button>
          <button
            type="button"
            onClick={triggerSprint}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Play className="w-3.5 h-3.5" />
            <span>Simulate Sprint</span>
          </button>
          <button
            type="button"
            onClick={resetPose}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Settle</span>
          </button>
        </div>

        <div className="flex items-center gap-4 text-xs text-slate-600">
          <label className="inline-flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={showConeGuides}
              onChange={(e) => setShowConeGuides(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-emerald-700 focus:ring-emerald-700"
            />
            <span>Show angle cone ({config.upperAngle}°)</span>
          </label>
          <span className="hidden sm:inline-flex items-center gap-1 text-slate-400">
            <Move className="w-3.5 h-3.5" />
            <span>Drag rig</span>
          </span>
        </div>
      </div>
    </div>
  );
}
