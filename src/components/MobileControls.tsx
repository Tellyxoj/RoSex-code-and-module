import { useEffect, useRef, useState } from 'react';
import { ArrowUp, Lock, RotateCcw, Unlock, Zap } from 'lucide-react';
import { GameSettings, PlayerInputState } from '../types/studio';

interface MobileControlsProps {
  inputRef: React.MutableRefObject<PlayerInputState>;
  settings: GameSettings;
  onResetSpawn?: () => void;
  onToggleShiftLock?: () => void;
}

export function MobileControls({
  inputRef,
  settings,
  onResetSpawn,
  onToggleShiftLock,
}: MobileControlsProps) {
  const [knobOffset, setKnobOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [isJoystickActive, setIsJoystickActive] = useState(false);
  const [isSprinting, setIsSprinting] = useState(false);
  const [jumpActive, setJumpActive] = useState(false);
  const [isAutoTouch, setIsAutoTouch] = useState(() => {
    if (typeof window === 'undefined') return false;
    return window.matchMedia('(pointer: coarse)').matches || window.innerWidth < 1024;
  });

  const baseRef = useRef<HTMLDivElement | null>(null);
  const activePointerIdRef = useRef<number | null>(null);
  const baseCenterRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });

  const isJoystickActiveRef = useRef(false);
  isJoystickActiveRef.current = isJoystickActive;
  const isSprintingRef = useRef(false);
  isSprintingRef.current = isSprinting;
  const settingsRef = useRef(settings);
  settingsRef.current = settings;

  const JOYSTICK_MAX_RADIUS = 44;

  useEffect(() => {
    const updateTouchFlag = () => {
      setIsAutoTouch(
        window.matchMedia('(pointer: coarse)').matches || window.innerWidth < 1024
      );
    };
    window.addEventListener('resize', updateTouchFlag);
    return () => window.removeEventListener('resize', updateTouchFlag);
  }, []);

  // Keep inputRef.current.shiftLock synced with settings.shiftLock
  useEffect(() => {
    inputRef.current.shiftLock = settings.shiftLock;
  }, [inputRef, settings.shiftLock]);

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
    isJoystickActiveRef.current = true;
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
    isJoystickActiveRef.current = false;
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

    const normX = clampedX / JOYSTICK_MAX_RADIUS;
    const normZ = -clampedY / JOYSTICK_MAX_RADIUS;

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

  // Keyboard controls (WASD, Arrows, Space, Shift, R) with stable refs and blur cleanup
  useEffect(() => {
    const keysDown = new Set<string>();

    const updateFromKeys = () => {
      const mode = settingsRef.current.movementKeys;
      const allowWasd = mode === 'both' || mode === 'wasd';
      const allowArrows = mode === 'both' || mode === 'arrows';

      let kx = 0;
      let kz = 0;
      if ((allowWasd && keysDown.has('KeyW')) || (allowArrows && keysDown.has('ArrowUp'))) kz += 1;
      if ((allowWasd && keysDown.has('KeyS')) || (allowArrows && keysDown.has('ArrowDown'))) kz -= 1;
      if ((allowWasd && keysDown.has('KeyA')) || (allowArrows && keysDown.has('ArrowLeft'))) kx -= 1;
      if ((allowWasd && keysDown.has('KeyD')) || (allowArrows && keysDown.has('ArrowRight'))) kx += 1;

      if (!isJoystickActiveRef.current) {
        if (kx !== 0 || kz !== 0) {
          const mag = Math.hypot(kx, kz) || 1;
          inputRef.current.moveX = kx / mag;
          inputRef.current.moveZ = kz / mag;
        } else {
          inputRef.current.moveX = 0;
          inputRef.current.moveZ = 0;
        }
      }

      const shiftPressed = keysDown.has('ShiftLeft') || keysDown.has('ShiftRight');
      if (shiftPressed !== isSprintingRef.current) {
        isSprintingRef.current = shiftPressed;
        setIsSprinting(shiftPressed);
        inputRef.current.isSprinting = shiftPressed;
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag && ['INPUT', 'TEXTAREA', 'SELECT'].includes(tag)) {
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
        [
          'KeyW',
          'KeyA',
          'KeyS',
          'KeyD',
          'ArrowUp',
          'ArrowDown',
          'ArrowLeft',
          'ArrowRight',
          'ShiftLeft',
          'ShiftRight',
        ].includes(e.code)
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

    const handleBlur = () => {
      if (keysDown.size > 0) {
        keysDown.clear();
        updateFromKeys();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    window.addEventListener('blur', handleBlur);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('blur', handleBlur);
    };
  }, [inputRef]);

  const showTouchUi =
    settings.mobileControlsMode === 'on' ||
    (settings.mobileControlsMode === 'auto' && isAutoTouch);

  return (
    <div className="pointer-events-none fixed inset-0 z-25 overflow-hidden select-none">
      {showTouchUi && (
        <>
          {/* Left: Floating Thumb Virtual Joystick */}
          <div className="pointer-events-auto absolute bottom-8 left-5 touch-none">
            <div
              ref={baseRef}
              onPointerDown={onPointerDown}
              onPointerMove={onPointerMove}
              onPointerUp={onPointerUp}
              onPointerCancel={onPointerUp}
              className={`relative w-26 h-26 rounded-full border-2 transition-colors cursor-pointer flex items-center justify-center ${
                isJoystickActive
                  ? 'bg-[#141322]/85 border-pink-400 shadow-[0_0_16px_rgba(236,72,153,0.4)]'
                  : 'bg-[#141322]/70 border-white/25 shadow-lg'
              }`}
              style={{ touchAction: 'none' }}
              title="Virtual Thumbstick (Drag to Move)"
            >
              <div className="absolute inset-2 pointer-events-none opacity-45">
                <div className="absolute top-1 left-1/2 -translate-x-1/2 text-[9px] font-bold text-white">
                  ▲
                </div>
                <div className="absolute bottom-1 left-1/2 -translate-x-1/2 text-[9px] font-bold text-white">
                  ▼
                </div>
                <div className="absolute left-1 top-1/2 -translate-y-1/2 text-[9px] font-bold text-white">
                  ◀
                </div>
                <div className="absolute right-1 top-1/2 -translate-y-1/2 text-[9px] font-bold text-white">
                  ▶
                </div>
              </div>

              <div
                className={`w-11 h-11 rounded-full border shadow-md transition-shadow flex items-center justify-center pointer-events-none ${
                  isJoystickActive
                    ? 'bg-pink-500 border-white scale-105'
                    : 'bg-white/90 border-slate-300'
                }`}
                style={{
                  transform: `translate(${knobOffset.x}px, ${knobOffset.y}px)`,
                  transition: isJoystickActive ? 'none' : 'transform 0.15s ease-out',
                }}
              >
                <div
                  className={`w-4 h-4 rounded-full ${
                    isJoystickActive ? 'bg-pink-200' : 'bg-slate-400'
                  }`}
                />
              </div>
            </div>
          </div>

          {/* Right: Shift-Lock, Sprint, Respawn & Jump */}
          <div className="pointer-events-auto absolute bottom-8 right-5 flex flex-col items-end gap-2.5 touch-none">
            <div className="flex items-center gap-2">
              {onToggleShiftLock && (
                <button
                  type="button"
                  onClick={onToggleShiftLock}
                  aria-pressed={settings.shiftLock}
                  title="Toggle Shift-Lock Camera"
                  className={`w-9 h-9 rounded-full border flex items-center justify-center shadow-md transition-all cursor-pointer ${
                    settings.shiftLock
                      ? 'bg-pink-500 text-white border-pink-300'
                      : 'bg-[#141322]/75 text-white border-white/20 hover:bg-[#1e1c32]'
                  }`}
                >
                  {settings.shiftLock ? (
                    <Lock className="w-4 h-4" />
                  ) : (
                    <Unlock className="w-4 h-4" />
                  )}
                </button>
              )}

              <button
                type="button"
                onClick={handleResetSpawn}
                title="Respawn at Plaza (R)"
                className="w-9 h-9 rounded-full bg-[#141322]/75 hover:bg-[#1e1c32] active:scale-90 border border-white/20 text-white flex items-center justify-center shadow-md transition-all cursor-pointer"
              >
                <RotateCcw className="w-4 h-4 text-sky-400" />
              </button>

              <button
                type="button"
                onClick={toggleSprint}
                aria-pressed={isSprinting}
                title="Toggle Sprint (Shift)"
                className={`h-9 px-3 rounded-full border flex items-center gap-1.5 text-[11px] font-bold tracking-wide shadow-md transition-all cursor-pointer active:scale-95 ${
                  isSprinting
                    ? 'bg-amber-400 text-slate-950 border-amber-200'
                    : 'bg-[#141322]/75 hover:bg-[#1e1c32] text-white border-white/20'
                }`}
              >
                <Zap
                  className={`w-3.5 h-3.5 ${
                    isSprinting ? 'fill-slate-950 text-slate-950' : 'text-amber-400'
                  }`}
                />
                <span>{isSprinting ? 'RUN' : 'WALK'}</span>
              </button>
            </div>

            <button
              type="button"
              onPointerDown={(e) => {
                e.preventDefault();
                triggerJump();
              }}
              title="Jump (Space)"
              className={`w-16 h-16 rounded-full border-2 flex flex-col items-center justify-center text-white shadow-xl transition-all cursor-pointer active:scale-90 ${
                jumpActive
                  ? 'bg-pink-500 border-white scale-95'
                  : 'bg-emerald-600/90 hover:bg-emerald-500 border-emerald-300/60'
              }`}
              style={{ touchAction: 'none' }}
            >
              <ArrowUp className="w-6 h-6 stroke-[3]" />
              <span className="text-[10px] font-black tracking-wider -mt-0.5">JUMP</span>
            </button>
          </div>
        </>
      )}

      {/* Desktop helper keys hint strip (no backdrop-blur over WebGL) */}
      {settings.showKeyHints && (
        <div className="hidden lg:flex pointer-events-none fixed bottom-2.5 left-3 items-center gap-2 text-[10px] text-slate-200 font-mono bg-[#141322]/85 px-2.5 py-1 rounded-md border border-[#2d2b44] shadow-sm">
          <span>
            {settings.movementKeys === 'arrows'
              ? 'Arrows'
              : settings.movementKeys === 'wasd'
                ? 'WASD'
                : 'WASD/Arrows'}
            : Move
          </span>
          <span>·</span>
          <span>Space: Jump</span>
          <span>·</span>
          <span>Shift: Sprint</span>
          <span>·</span>
          <span>R: Spawn</span>
          <span>·</span>
          <span>G: Settings</span>
        </div>
      )}
    </div>
  );
}
