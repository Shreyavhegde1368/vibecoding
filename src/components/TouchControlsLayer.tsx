import React, { useEffect, useRef, useState } from 'react';

interface TouchControlsLayerProps {
  ripReady: boolean;
  onJoystickMove: (dx: number, dy: number, active: boolean) => void;
  onJump: () => void;
  onSlide: () => void;
  onRip: () => void;
}

export const TouchControlsLayer: React.FC<TouchControlsLayerProps> = ({
  ripReady,
  onJoystickMove,
  onJump,
  onSlide,
  onRip,
}) => {
  const baseRef = useRef<HTMLDivElement | null>(null);
  const activeTouchIdRef = useRef<number | 'mouse' | null>(null);
  const [thumbOffset, setThumbOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });

  useEffect(() => {
    const computeVector = (clientX: number, clientY: number) => {
      const base = baseRef.current;
      if (!base) return;
      const rect = base.getBoundingClientRect();
      const maxRadius = rect.width * 0.38;
      const centerX = rect.left + rect.width / 2;
      const centerY = rect.top + rect.height / 2;

      let diffX = clientX - centerX;
      let diffY = clientY - centerY;
      const dist = Math.hypot(diffX, diffY);

      if (dist > maxRadius && dist > 0) {
        diffX = (diffX / dist) * maxRadius;
        diffY = (diffY / dist) * maxRadius;
      }

      setThumbOffset({ x: diffX, y: diffY });

      let normX = maxRadius > 0 ? diffX / maxRadius : 0;
      let normY = maxRadius > 0 ? diffY / maxRadius : 0;
      if (Math.abs(normX) < 0.12) normX = 0;
      if (Math.abs(normY) < 0.12) normY = 0;

      onJoystickMove(normX, normY, normX !== 0 || normY !== 0);
    };

    const reset = () => {
      activeTouchIdRef.current = null;
      setThumbOffset({ x: 0, y: 0 });
      onJoystickMove(0, 0, false);
    };

    const handleTouchMove = (e: TouchEvent) => {
      if (activeTouchIdRef.current === null || activeTouchIdRef.current === 'mouse') return;
      e.preventDefault();
      for (let i = 0; i < e.changedTouches.length; i++) {
        if (e.changedTouches[i].identifier === activeTouchIdRef.current) {
          computeVector(e.changedTouches[i].clientX, e.changedTouches[i].clientY);
          break;
        }
      }
    };

    const handleTouchEnd = (e: TouchEvent) => {
      if (activeTouchIdRef.current === null || activeTouchIdRef.current === 'mouse') return;
      for (let i = 0; i < e.changedTouches.length; i++) {
        if (e.changedTouches[i].identifier === activeTouchIdRef.current) {
          reset();
          break;
        }
      }
    };

    const handleMouseMove = (e: MouseEvent) => {
      if (activeTouchIdRef.current === 'mouse') {
        computeVector(e.clientX, e.clientY);
      }
    };

    const handleMouseUp = () => {
      if (activeTouchIdRef.current === 'mouse') {
        reset();
      }
    };

    window.addEventListener('touchmove', handleTouchMove, { passive: false });
    window.addEventListener('touchend', handleTouchEnd, { passive: false });
    window.addEventListener('touchcancel', handleTouchEnd, { passive: false });
    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);

    return () => {
      window.removeEventListener('touchmove', handleTouchMove);
      window.removeEventListener('touchend', handleTouchEnd);
      window.removeEventListener('touchcancel', handleTouchEnd);
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };
  }, [onJoystickMove]);

  const startJoystick = (clientX: number, clientY: number, id: number | 'mouse') => {
    activeTouchIdRef.current = id;
    const base = baseRef.current;
    if (!base) return;
    const rect = base.getBoundingClientRect();
    const maxRadius = rect.width * 0.38;
    const centerX = rect.left + rect.width / 2;
    const centerY = rect.top + rect.height / 2;

    let diffX = clientX - centerX;
    let diffY = clientY - centerY;
    const dist = Math.hypot(diffX, diffY);
    if (dist > maxRadius && dist > 0) {
      diffX = (diffX / dist) * maxRadius;
      diffY = (diffY / dist) * maxRadius;
    }
    setThumbOffset({ x: diffX, y: diffY });
    let normX = maxRadius > 0 ? diffX / maxRadius : 0;
    let normY = maxRadius > 0 ? diffY / maxRadius : 0;
    if (Math.abs(normX) < 0.12) normX = 0;
    if (Math.abs(normY) < 0.12) normY = 0;
    onJoystickMove(normX, normY, normX !== 0 || normY !== 0);
  };

  return (
    <div className="absolute inset-0 z-25 pointer-events-none select-none">
      {/* Virtual Joystick Zone (Bottom-Left) */}
      <div
        onTouchStart={(e) => {
          e.preventDefault();
          const t = e.changedTouches[0];
          if (t) startJoystick(t.clientX, t.clientY, t.identifier);
        }}
        onMouseDown={(e) => {
          e.preventDefault();
          startJoystick(e.clientX, e.clientY, 'mouse');
        }}
        className="pointer-events-auto absolute bottom-4 sm:bottom-8 left-4 sm:left-8 w-36 h-36 sm:w-44 sm:h-44 flex items-center justify-center touch-none cursor-grab active:cursor-grabbing"
      >
        <div
          ref={baseRef}
          className="relative w-32 h-32 sm:w-40 sm:h-40 rounded-full bg-slate-900/45 border-4 border-white/80 shadow-[0_4px_16px_rgba(0,0,0,0.4)] flex items-center justify-center"
        >
          <span className="absolute top-2 text-[10px] text-white/75 font-bungee">▲</span>
          <span className="absolute bottom-2 text-[10px] text-white/75 font-bungee">▼</span>
          <span className="absolute left-2 text-[10px] text-white/75 font-bungee">◀</span>
          <span className="absolute right-2 text-[10px] text-white/75 font-bungee">▶</span>

          <div
            className="w-14 h-14 sm:w-16 sm:h-16 rounded-full bg-gradient-to-tr from-yellow-400 to-amber-300 border-3 border-black shadow-[0_2px_8px_rgba(0,0,0,0.5)] flex items-center justify-center transition-transform duration-75"
            style={{
              transform: `translate(${thumbOffset.x}px, ${thumbOffset.y}px)`,
            }}
          >
            <div className="w-6 h-6 rounded-full bg-black/20 border border-white/40" />
          </div>
        </div>
      </div>

      {/* Action Buttons Cluster (Bottom-Right) */}
      <div className="pointer-events-auto absolute bottom-4 sm:bottom-8 right-4 sm:right-8 flex flex-col items-end gap-3 sm:gap-4 touch-none">
        <button
          type="button"
          onTouchStart={(e) => {
            e.preventDefault();
            onRip();
          }}
          onMouseDown={(e) => {
            e.preventDefault();
            onRip();
          }}
          className={`touch-btn-press relative bg-gradient-to-r from-red-600 via-rose-600 to-pink-600 text-white font-bungee text-xs sm:text-sm px-4 sm:px-5 py-2.5 sm:py-3.5 rounded-2xl border-3 border-black shadow-[0_4px_12px_rgba(239,68,68,0.5)] flex items-center gap-2 active:scale-90 transition-transform duration-75 cursor-pointer whitespace-nowrap ${
            ripReady ? 'rip-ready-glow' : ''
          }`}
        >
          <span className="text-base sm:text-xl">🏷️</span>
          <span className="tracking-wide">RIP TAG!</span>
          <span className="text-[9px] bg-black/40 px-1.5 py-0.5 rounded font-mono text-yellow-300">
            [E]
          </span>
        </button>

        <div className="flex items-center gap-3 sm:gap-4">
          <button
            type="button"
            onTouchStart={(e) => {
              e.preventDefault();
              onSlide();
            }}
            onMouseDown={(e) => {
              e.preventDefault();
              onSlide();
            }}
            className="touch-btn-press w-16 h-16 sm:w-20 sm:h-20 rounded-full bg-gradient-to-tr from-blue-500 to-cyan-400 text-white font-bungee text-[11px] sm:text-xs border-3 border-black shadow-[0_4px_10px_rgba(0,0,0,0.3)] flex flex-col items-center justify-center leading-tight active:scale-90 transition-transform cursor-pointer"
          >
            <span className="text-base sm:text-xl -mb-0.5">⛷️</span>
            <span>SLIDE</span>
            <span className="text-[8px] opacity-85">[C]</span>
          </button>

          <button
            type="button"
            onTouchStart={(e) => {
              e.preventDefault();
              onJump();
            }}
            onMouseDown={(e) => {
              e.preventDefault();
              onJump();
            }}
            className="touch-btn-press w-18 h-18 sm:w-22 sm:h-22 rounded-full bg-gradient-to-tr from-emerald-500 to-lime-400 text-white font-bungee text-xs sm:text-sm border-4 border-black shadow-[0_6px_14px_rgba(0,0,0,0.35)] flex flex-col items-center justify-center leading-tight active:scale-90 transition-transform cursor-pointer"
          >
            <span className="text-xl sm:text-2xl -mb-0.5">🦘</span>
            <span>JUMP</span>
            <span className="text-[9px] opacity-90">[SPACE]</span>
          </button>
        </div>
      </div>
    </div>
  );
};
