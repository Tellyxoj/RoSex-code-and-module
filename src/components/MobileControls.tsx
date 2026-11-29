import { useEffect, useRef, useState } from 'react';
import { ArrowUp, RotateCcw, Zap } from 'lucide-react';
import { PlayerInputState } from '../types/studio';

interface MobileControlsProps {
  inputRef: React.MutableRefObject<PlayerInputState>;
  onResetSpawn?: () => void;
}

export function MobileControls({ inputRef, onResetSpawn }: MobileControlsProps) {
  const [knobOffset, setKnobOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [isJoystickActive, setIsJoystickActive] = useState(false);
  const [isSprinting, setIsSprinting] = useState(false);
  const [jumpActive, setJumpActive] = useState(false);

  const baseRef = useRef<HTMLDivElement | null>(null);
  const activePointerIdRef = useRef<number | null>(null);
  const baseCenterRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });

  const JOYSTICK_MAX_RADIUS = 44;

  // Sync sprint state to inputRef
  const toggleSprint = () => {
    setIsSprinting((prev) => {
      const next = !prev;
      inputRef.current.isSprinting = next;
      return next;
    });
  };

  const triggerJump = () => {
    inputRef.current.jumpTriggered = true;
    setJumpActive(true);
    window.setTimeout(() => setJumpActive(false), 180);
  };

  const handleResetSpawn = () => {
    inputRef.current.resetSpawnTriggered = true;
    if (onResetSpawn) onResetSpawn();
  };

  // Virtual Joystick touch / pointer handlers
  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (!baseRef.current) return;

    const rect = baseRef.current.getBoundingClientRect();
    baseCenterRef.current = {
      x: rect.left + rect.width * 0.5,
      y: rect.top + rect.height * 0.5,
    };
    activePointerIdRef.current = e.pointerId;
    setIsJoystickActive(true);

    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Safe fallback
    }

    updateJoystickPosition(e.clientX, e.clientY);
  };

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (activePointerIdRef.current !== e.pointerId) return;
    e.preventDefault();
    e.stopPropagation();
    updateJoystickPosition(e.clientX, e.clientY);
  };

  const onPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (activePointerIdRef.current !== e.pointerId) return;
    e.preventDefault();
    e.stopPropagation();
    activePointerIdRef.current = null;
    setIsJoystickActive(false);
    setKnobOffset({ x: 0, y: 0 });
    inputRef.current.moveX = 0;
    inputRef.current.moveZ = 0;

    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // Safe
    }
  };

  const updateJoystickPosition = (clientX: number, clientY: number) => {
    const dx = clientX - baseCenterRef.current.x;
    const dy = clientY - baseCenterRef.current.y;
    const dist = Math.hypot(dx, dy);

    let clampedX = dx;
    let clampedY = dy;
    if (dist > JOYSTICK_MAX_RADIUS) {
      clampedX = (dx / dist) * JOYSTICK_MAX_RADIUS;
      clampedY = (dy / dist) * JOYSTICK_MAX_RADIUS;
    }

    setKnobOffset({ x: clampedX, y: clampedY });

    // Normalize to -1 to +1
    // In screen space: +X is right, -Y is up (forward in 3D world Z)
    const normX = clampedX / JOYSTICK_MAX_RADIUS;
    const normZ = -clampedY / JOYSTICK_MAX_RADIUS;

    // Apply small deadzone (0.12)
    const deadzone = 0.12;
    const rawMag = Math.hypot(normX, normZ);
    if (rawMag < deadzone) {
      inputRef.current.moveX = 0;
      inputRef.current.moveZ = 0;
    } else {
      const scale = (rawMag - deadzone) / (1 - deadzone);
      inputRef.current.moveX = (normX / rawMag) * scale;
      inputRef.current.moveZ = (normZ / rawMag) * scale;
    }
  };

  // Keyboard controls for desktop fallback (WASD, Arrows, Space, Shift, R)
  useEffect(() => {
    const keysDown = new Set<string>();

    const updateFromKeys = () => {
      let kx = 0;
      let kz = 0;
      if (keysDown.has('KeyW') || keysDown.has('ArrowUp')) kz += 1;
      if (keysDown.has('KeyS') || keysDown.has('ArrowDown')) kz -= 1;
      if (keysDown.has('KeyA') || keysDown.has('ArrowLeft')) kx -= 1;
      if (keysDown.has('KeyD') || keysDown.has('ArrowRight')) kx += 1;

      // Only override joystick if keys are actively pressed
      if (keysDown.size > 0 && !isJoystickActive) {
        const mag = Math.hypot(kx, kz) || 1;
        inputRef.current.moveX = kx / mag;
        inputRef.current.moveZ = kz / mag;
      } else if (!isJoystickActive) {
        inputRef.current.moveX = 0;
        inputRef.current.moveZ = 0;
      }

      const shiftPressed = keysDown.has('ShiftLeft') || keysDown.has('ShiftRight');
      if (shiftPressed !== isSprinting) {
        setIsSprinting(shiftPressed);
        inputRef.current.isSprinting = shiftPressed;
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      // Ignore if user is typing in an input
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes((e.target as HTMLElement)?.tagName)) {
        return;
      }

      if (e.code === 'Space') {
        e.preventDefault();
        triggerJump();
        return;
      }
      if (e.code === 'KeyR') {
        e.preventDefault();
        handleResetSpawn();
        return;
      }

      if (
        ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ShiftLeft', 'ShiftRight'].includes(
          e.code
        )
      ) {
        keysDown.add(e.code);
        updateFromKeys();
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      if (keysDown.has(e.code)) {
        keysDown.delete(e.code);
        updateFromKeys();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, [isJoystickActive, isSprinting]);

  return (
    <div className="pointer-events-none fixed inset-0 z-25 overflow-hidden select-none">
      {/* Left: Floating Thumb Virtual Joystick */}
      <div className="pointer-events-auto absolute bottom-7 left-6 touch-none">
        <div
          ref={baseRef}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          className={`relative w-26 h-26 rounded-full border-2 transition-colors cursor-pointer flex items-center justify-center ${
            isJoystickActive
              ? 'bg-slate-900/55 border-emerald-400 shadow-[0_0_15px_rgba(16,185,129,0.35)]'
              : 'bg-slate-900/40 border-white/30 shadow-lg'
          }`}
          style={{ touchAction: 'none' }}
          title="Virtual Thumbstick (Drag to Move)"
        >
          {/* Subtle Directional Crosshair Guides */}
          <div className="absolute inset-2 pointer-events-none opacity-40">
            <div className="absolute top-1 left-1/2 -translate-x-1/2 text-[9px] font-bold text-white">▲</div>
            <div className="absolute bottom-1 left-1/2 -translate-x-1/2 text-[9px] font-bold text-white">▼</div>
            <div className="absolute left-1 top-1/2 -translate-y-1/2 text-[9px] font-bold text-white">◀</div>
            <div className="absolute right-1 top-1/2 -translate-y-1/2 text-[9px] font-bold text-white">▶</div>
          </div>

          {/* Draggable Inner Knob */}
          <div
            className={`w-11 h-11 rounded-full border shadow-md transition-shadow flex items-center justify-center pointer-events-none ${
              isJoystickActive
                ? 'bg-emerald-400 border-white shadow-emerald-500/50 scale-105'
                : 'bg-white/90 border-slate-300'
            }`}
            style={{
              transform: `translate(${knobOffset.x}px, ${knobOffset.y}px)`,
              transition: isJoystickActive ? 'none' : 'transform 0.15s ease-out',
            }}
          >
            <div
              className={`w-4 h-4 rounded-full ${
                isJoystickActive ? 'bg-emerald-700' : 'bg-slate-400'
              }`}
            />
          </div>
        </div>
      </div>

      {/* Right: Mobile Action Buttons (Jump, Sprint, Reset Spawn) */}
      <div className="pointer-events-auto absolute bottom-7 right-6 flex flex-col items-end gap-3 touch-none">
        {/* Top Mini Action Bar */}
        <div className="flex items-center gap-2">
          {/* Reset to Spawn button */}
          <button
            type="button"
            onClick={handleResetSpawn}
            title="Teleport to Spawn (R)"
            className="w-9 h-9 rounded-full bg-slate-900/60 hover:bg-slate-900/80 active:scale-90 border border-white/20 text-white flex items-center justify-center shadow-md transition-all cursor-pointer"
          >
            <RotateCcw className="w-4 h-4 text-sky-400" />
          </button>

          {/* Sprint Toggle Button */}
          <button
            type="button"
            onClick={toggleSprint}
            aria-pressed={isSprinting}
            title="Toggle Sprint (Shift)"
            className={`h-9 px-3.5 rounded-full border flex items-center gap-1.5 text-[11px] font-bold tracking-wide shadow-md transition-all cursor-pointer active:scale-95 ${
              isSprinting
                ? 'bg-amber-500 text-slate-950 border-amber-300 shadow-[0_0_12px_rgba(245,158,11,0.5)]'
                : 'bg-slate-900/60 hover:bg-slate-900/80 text-white border-white/20'
            }`}
          >
            <Zap className={`w-3.5 h-3.5 ${isSprinting ? 'fill-slate-950 text-slate-950' : 'text-amber-400'}`} />
            <span>{isSprinting ? 'SPRINT 2X' : 'WALK'}</span>
          </button>
        </div>

        {/* Big Jump Button */}
        <button
          type="button"
          onPointerDown={(e) => {
            e.preventDefault();
            triggerJump();
          }}
          title="Jump (Space)"
          className={`w-16 h-16 rounded-full border-2 flex flex-col items-center justify-center text-white shadow-xl transition-all cursor-pointer active:scale-90 ${
            jumpActive
              ? 'bg-emerald-500 border-white shadow-[0_0_20px_rgba(16,185,129,0.7)] scale-95'
              : 'bg-emerald-600/90 hover:bg-emerald-500/90 border-emerald-300/60 shadow-lg'
          }`}
          style={{ touchAction: 'none' }}
        >
          <ArrowUp className="w-6 h-6 stroke-[3]" />
          <span className="text-[10px] font-black tracking-wider -mt-0.5">JUMP</span>
        </button>
      </div>

      {/* Desktop helper keys hint pill */}
      <div className="hidden lg:flex pointer-events-none absolute bottom-2 left-6 items-center gap-2 text-[10px] text-slate-500 font-mono bg-white/70 backdrop-blur-xs px-2.5 py-1 rounded border border-slate-200 shadow-2xs">
        <span>WASD: Move</span>
        <span>·</span>
        <span>Space: Jump</span>
        <span>·</span>
        <span>Shift: Sprint</span>
        <span>·</span>
        <span>R: Spawn</span>
      </div>
    </div>
  );
}
