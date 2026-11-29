import React from 'react';
import { HudState, VarietyBannerData } from '../types/game';

interface HudOverlayProps {
  hud: HudState;
  banner: VarietyBannerData | null;
  touchControlsVisible: boolean;
  audioEnabled: boolean;
  onToggleTouch: () => void;
  onToggleAudio: () => void;
  onRespawn: () => void;
}

export const HudOverlay: React.FC<HudOverlayProps> = ({
  hud,
  banner,
  touchControlsVisible,
  audioEnabled,
  onToggleTouch,
  onToggleAudio,
  onRespawn,
}) => {
  return (
    <div className="pointer-events-none absolute inset-0 z-20 flex flex-col justify-between p-3 sm:p-5">
      {/* Top HUD Row (pushed slightly down on <xl so it never overlaps BroadcastWatermark) */}
      <div className="flex flex-wrap items-start justify-between gap-2 w-full max-w-6xl mx-auto mt-9 sm:mt-10 xl:mt-0">
        {/* Left: Player Rank, Ripped Name-tags, R-Coins */}
        <div className="flex items-center gap-1.5 sm:gap-3 flex-wrap">
          <div className="glass-panel px-2.5 sm:px-4 py-1.5 sm:py-2.5 rounded-xl sm:rounded-2xl shadow-xl flex items-center gap-2 sm:gap-3 transform -rotate-1">
            <div className="bg-gradient-to-tr from-amber-500 to-yellow-300 text-black font-bungee text-base sm:text-2xl px-2 sm:px-3 py-1 sm:py-1.5 rounded-lg sm:rounded-xl border-2 border-black shadow tabular-nums">
              {hud.rankFormatted}
            </div>
            <div>
              <div className="text-[9px] sm:text-xs uppercase tracking-wider text-slate-600 font-bold leading-tight">
                RACE POSITION
              </div>
              <div className="text-xs sm:text-lg font-black text-slate-800 leading-tight tabular-nums whitespace-nowrap">
                {hud.rank} / {hud.totalContestants} Contestants
              </div>
            </div>
          </div>

          <div className="glass-panel px-2.5 sm:px-3.5 py-1.5 sm:py-2.5 rounded-xl sm:rounded-2xl shadow-xl flex items-center gap-1.5 sm:gap-2">
            <div className="w-6 h-6 sm:w-8 sm:h-8 rounded-lg bg-pink-500 border-2 border-black flex items-center justify-center text-white font-bungee text-xs sm:text-sm shrink-0">
              🏷️
            </div>
            <div>
              <div className="text-[8px] sm:text-[10px] uppercase font-bold text-slate-500 leading-tight whitespace-nowrap">
                TAGS RIPPED
              </div>
              <div className="text-xs sm:text-base font-extrabold text-pink-700 leading-none tabular-nums whitespace-nowrap">
                {hud.tagsRipped} Ripped
              </div>
            </div>
          </div>

          <div className="glass-panel px-2.5 sm:px-3.5 py-1.5 sm:py-2.5 rounded-xl sm:rounded-2xl shadow-xl flex items-center gap-1.5 sm:gap-2">
            <div className="w-6 h-6 sm:w-8 sm:h-8 rounded-lg bg-yellow-400 border-2 border-black flex items-center justify-center text-black font-bungee text-xs sm:text-base shadow shrink-0">
              R
            </div>
            <div>
              <div className="text-[8px] sm:text-[10px] uppercase font-bold text-slate-500 leading-tight whitespace-nowrap">
                R-COINS
              </div>
              <div className="text-xs sm:text-base font-extrabold text-amber-600 leading-none tabular-nums">
                {hud.coinsCollected}
              </div>
            </div>
          </div>
        </div>

        {/* Center Variety TV Alert Banners (Desktop) */}
        {banner && (
          <div
            key={banner.id}
            className="hidden lg:flex flex-col items-center gap-1.5 pointer-events-none"
          >
            <div className="transform -rotate-1 comic-pop bg-yellow-400 border-4 border-black px-5 py-1.5 rounded-2xl shadow-[4px_4px_0px_#000]">
              <span className="font-bungee text-lg text-black tracking-wide whitespace-nowrap">
                {banner.title}
              </span>
            </div>
            {banner.subtitle && (
              <div className="bg-black/85 text-yellow-300 px-4 py-1 rounded-full text-xs font-bold border border-yellow-400/50 whitespace-nowrap">
                {banner.subtitle}
              </div>
            )}
          </div>
        )}

        {/* Top Right: Timer & Controls */}
        <div className="flex items-center gap-1.5 sm:gap-2 pointer-events-auto ml-auto">
          <div className="glass-panel px-3 sm:px-4 py-1 sm:py-2 rounded-xl sm:rounded-2xl shadow-xl text-right">
            <div className="text-[8px] sm:text-[10px] uppercase font-bold text-slate-500 whitespace-nowrap">
              GAUNTLET TIME
            </div>
            <div className="font-bungee text-sm sm:text-2xl text-slate-800 tracking-wider tabular-nums">
              {hud.formattedTime}
            </div>
          </div>

          <button
            type="button"
            onClick={onToggleTouch}
            title="Toggle On-Screen Touch Controls"
            aria-label="Toggle On-Screen Touch Controls"
            className="glass-panel hover:bg-white text-slate-800 w-10 h-10 sm:w-11 sm:h-11 rounded-xl sm:rounded-2xl flex items-center justify-center border-2 border-black shadow active:scale-95 transition-transform cursor-pointer"
          >
            <span className="text-sm sm:text-base">{touchControlsVisible ? '🎮' : '📱'}</span>
          </button>

          <button
            type="button"
            onClick={onToggleAudio}
            title="Toggle Sound"
            aria-label="Toggle Sound"
            className="glass-panel hover:bg-white text-slate-800 w-10 h-10 sm:w-11 sm:h-11 rounded-xl sm:rounded-2xl flex items-center justify-center border-2 border-black shadow active:scale-95 transition-transform cursor-pointer"
          >
            <span className="text-sm sm:text-base">{audioEnabled ? '🔊' : '🔇'}</span>
          </button>

          <button
            type="button"
            onClick={onRespawn}
            title="Respawn at Checkpoint"
            aria-label="Respawn at Checkpoint"
            className="glass-panel hover:bg-white text-slate-800 w-10 h-10 sm:w-11 sm:h-11 rounded-xl sm:rounded-2xl flex items-center justify-center border-2 border-black shadow active:scale-95 transition-transform cursor-pointer"
          >
            <span className="text-sm sm:text-base">🔄</span>
          </button>
        </div>
      </div>

      {/* Compact Variety Banner (Tablet & Mobile) */}
      {banner && (
        <div
          key={`m-${banner.id}`}
          className="lg:hidden flex flex-col items-center mt-2 pointer-events-none"
        >
          <div className="transform -rotate-1 comic-pop bg-yellow-400 border-2 border-black px-3.5 py-1 rounded-xl shadow-[3px_3px_0px_#000]">
            <span className="font-bungee text-xs sm:text-sm text-black tracking-wide">
              {banner.title}
            </span>
          </div>
        </div>
      )}

      {/* Interactive Mini Name-Tag Rip Prompt (when close to AI) */}
      {hud.nearbyRipTarget && (
        <div className="pointer-events-none absolute bottom-32 sm:bottom-28 left-1/2 -translate-x-1/2 z-20 comic-pop">
          <div className="bg-red-600 border-4 border-black text-white px-4 sm:px-5 py-2 rounded-2xl shadow-[4px_4px_0px_#000] flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-white border-2 border-black flex items-center justify-center font-black text-red-600 font-mono text-base shrink-0">
              E
            </div>
            <div className="text-left leading-tight">
              <div className="font-bungee text-xs sm:text-sm whitespace-nowrap">
                PRESS &apos;E&apos; OR TAP RIP!
              </div>
              <div className="text-[10px] font-bold text-yellow-300 whitespace-nowrap">
                Target: {hud.nearbyRipTarget}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Bottom HUD Row: Progress Bar, Zones & Interactive Controls Guide */}
      <div
        className={`w-full mx-auto flex flex-col items-center gap-2 mb-1 sm:mb-2 ${
          touchControlsVisible ? 'max-w-xs sm:max-w-md' : 'max-w-4xl'
        }`}
      >
        <div className="w-full glass-panel p-2 sm:p-3 rounded-xl sm:rounded-2xl shadow-xl flex flex-col gap-1 sm:gap-1.5">
          <div className="flex justify-between items-center gap-2 text-[10px] sm:text-xs font-bold text-slate-700 px-1">
            <span className="bg-indigo-600 text-white px-2 py-0.5 rounded-md text-[9px] sm:text-[11px] font-black uppercase tracking-wider truncate max-w-[200px] sm:max-w-none">
              {hud.zoneLabel}
            </span>
            <span className="text-slate-600 text-[9px] sm:text-[11px] whitespace-nowrap shrink-0 tabular-nums">
              Checkpoint {hud.checkpointIndex} / 4
            </span>
          </div>

          <div className="relative w-full h-3 sm:h-4 bg-slate-200 rounded-full border-2 border-black overflow-hidden shadow-inner flex items-center">
            <div
              className="h-full bg-gradient-to-r from-emerald-400 via-yellow-400 to-rose-500 transition-all duration-150"
              style={{ width: `${hud.progressPct}%` }}
            />
            <div className="absolute left-1/4 h-full w-0.5 bg-black/40" />
            <div className="absolute left-2/4 h-full w-0.5 bg-black/40" />
            <div className="absolute left-3/4 h-full w-0.5 bg-black/40" />
          </div>
        </div>

        {/* Desktop Controls Reminder */}
        {!touchControlsVisible && (
          <div className="hidden md:flex glass-panel px-5 py-2 rounded-full shadow-lg items-center gap-4 text-xs font-bold text-slate-700 whitespace-nowrap">
            <div className="flex items-center gap-1.5">
              <span className="bg-slate-800 text-white px-2 py-0.5 rounded text-[11px] font-mono border border-black">
                W A S D
              </span>
              <span>Move</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="bg-slate-800 text-white px-2 py-0.5 rounded text-[11px] font-mono border border-black">
                SPACE
              </span>
              <span>Jump</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="bg-slate-800 text-white px-2 py-0.5 rounded text-[11px] font-mono border border-black">
                SHIFT / C
              </span>
              <span>Slide / Dive</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="bg-rose-600 text-white px-2 py-0.5 rounded text-[11px] font-mono border border-black">
                E
              </span>
              <span className="text-rose-700 font-extrabold">RIP NAME-TAG!</span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
