import React from 'react';
import { JERSEY_PRESETS, JerseyPreset, PlayerConfig } from '../types/game';

interface StartModalProps {
  config: PlayerConfig;
  onChangeConfig: (next: PlayerConfig) => void;
  onStart: () => void;
}

export const StartModal: React.FC<StartModalProps> = ({
  config,
  onChangeConfig,
  onStart,
}) => {
  const handleSelectSwatch = (preset: JerseyPreset) => {
    onChangeConfig({
      ...config,
      colorHex: preset.colorHex,
      number: preset.number,
      koreanLabel: preset.koreanName,
    });
  };

  const handleNameChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value;
    onChangeConfig({
      ...config,
      name: raw,
    });
  };

  const displayTag = config.name.trim() || config.koreanLabel || 'Runner';

  return (
    <div className="absolute inset-0 z-30 flex items-center justify-center p-4 bg-black/45">
      <div className="bg-white border-4 border-black rounded-3xl max-w-md w-full p-5 sm:p-6 shadow-[10px_10px_0px_#000] flex flex-col items-center text-center relative">
        {/* Top Variety Tag Decor */}
        <div className="bg-yellow-400 border-2 border-black px-5 py-1 rounded-full font-kr text-xs font-black shadow-md tracking-wider -mt-9 mb-3 whitespace-nowrap">
          ★ SBS 일요일이 좋다 레전드 에피소드 ★
        </div>

        <div className="mb-1">
          <h1 className="font-bungee text-3xl sm:text-4xl leading-tight text-stroke-3 text-white tracking-tight">
            RUNNING MAN
          </h1>
          <h2 className="font-kr text-xl sm:text-2xl text-emerald-600 font-black tracking-tight -mt-0.5">
            장애물 서바이벌 레이스
          </h2>
          <p className="text-xs text-slate-600 font-semibold mt-1.5 leading-relaxed">
            Dodge giant pendulums, conquer the mud hill, cross the sunken pool &amp; rip rival name-tags!
          </p>
        </div>

        {/* Athletic Jersey Selector */}
        <div className="w-full bg-slate-50 border-2 border-black rounded-2xl p-4 my-4 flex flex-col items-center">
          <div className="text-[11px] uppercase font-extrabold text-slate-500 tracking-wider mb-2.5">
            CUSTOMIZE YOUR ATHLETIC JERSEY
          </div>

          {/* Live Jersey Preview */}
          <div className="relative w-28 h-24 mb-3 flex items-center justify-center">
            <div
              className="w-24 h-22 rounded-2xl border-4 border-black shadow-md flex flex-col items-center justify-center text-white relative transition-colors duration-150"
              style={{ backgroundColor: config.colorHex }}
            >
              {/* Velcro Name-Tag on Back preview */}
              <div className="w-20 h-8 bg-white border-2 border-black rounded px-1 flex items-center justify-center text-neutral-900 font-kr font-black text-xs shadow-inner truncate">
                <span className="truncate">{displayTag}</span>
              </div>
              <div className="font-bungee text-xs text-yellow-200 mt-1 font-bold">
                #{config.number}
              </div>
            </div>
          </div>

          {/* Color Swatches */}
          <div className="flex items-center justify-center gap-2.5 mb-3">
            {JERSEY_PRESETS.map((preset) => {
              const isSelected = config.colorHex.toLowerCase() === preset.colorHex.toLowerCase();
              return (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => handleSelectSwatch(preset)}
                  title={`${preset.label} (#${preset.number})`}
                  aria-label={`Select ${preset.label} jersey`}
                  className={`w-8 h-8 rounded-full ${preset.bgClass} border-2 border-white shadow hover:scale-110 transition-transform cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-black ${
                    isSelected ? 'ring-4 ring-black scale-105' : ''
                  }`}
                />
              );
            })}
          </div>

          {/* Name Input */}
          <div className="flex items-center w-full gap-2">
            <input
              type="text"
              maxLength={12}
              value={config.name}
              onChange={handleNameChange}
              placeholder="Enter runner name"
              aria-label="Runner name"
              className="w-full px-3 py-1.5 border-2 border-black rounded-xl text-center font-bold text-sm text-slate-900 bg-white focus:outline-none focus:ring-2 focus:ring-yellow-400"
            />
          </div>
        </div>

        {/* Play Button */}
        <button
          type="button"
          onClick={onStart}
          className="w-full bg-gradient-to-r from-emerald-500 to-green-600 hover:from-emerald-400 hover:to-green-500 text-white font-bungee text-lg sm:text-xl py-3.5 rounded-2xl border-4 border-black shadow-[4px_4px_0px_#000] active:translate-x-1 active:translate-y-1 active:shadow-none transition-all flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
        >
          <span>ENTER THE GAUNTLET!</span>
          <span aria-hidden="true">🏃💨</span>
        </button>

        <div className="mt-3 text-[11px] text-slate-500 font-semibold">
          6 Rivals Running • 4 Zones • Touch Joystick &amp; Keys • Procedural Web Audio
        </div>
      </div>
    </div>
  );
};
