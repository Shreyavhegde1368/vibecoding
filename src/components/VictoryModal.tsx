import React from 'react';
import { VictoryData } from '../types/game';

interface VictoryModalProps {
  victory: VictoryData;
  onPlayAgain: () => void;
  onBackToMenu: () => void;
}

export const VictoryModal: React.FC<VictoryModalProps> = ({
  victory,
  onPlayAgain,
  onBackToMenu,
}) => {
  const isFirst = victory.finalRank === 1;

  return (
    <div className="absolute inset-0 z-30 flex items-center justify-center p-4 bg-black/55">
      <div className="bg-white border-4 border-black rounded-3xl max-w-md w-full p-6 shadow-[10px_10px_0px_#000] flex flex-col items-center text-center relative comic-pop">
        <div className="bg-yellow-400 border-2 border-black text-black font-bungee text-sm px-6 py-1 rounded-full shadow mb-2 whitespace-nowrap">
          🏆 RACE FINISHED! 🏆
        </div>

        <h2 className="font-bungee text-2xl sm:text-3xl text-slate-800 leading-tight">
          {isFirst
            ? '🏆 1ST PLACE CHAMPION! 🏆'
            : `FINISHED IN ${victory.finalRankFormatted.toUpperCase()} PLACE!`}
        </h2>

        <p className="font-kr text-sm sm:text-base text-emerald-600 font-bold mt-1 mb-4">
          {isFirst
            ? `${victory.playerName} sweeps the Running Man Gauntlet!`
            : `${victory.playerName} conquered all 4 variety stadium zones!`}
        </p>

        {/* Stats Grid */}
        <div className="grid grid-cols-3 gap-2.5 w-full mb-5">
          <div className="bg-slate-50 border-2 border-black p-3 rounded-2xl text-center shadow-sm">
            <div className="text-[10px] font-bold text-slate-500 uppercase">FINAL RANK</div>
            <div className="font-bungee text-2xl text-amber-500 tabular-nums">
              {victory.finalRankFormatted}
            </div>
          </div>

          <div className="bg-slate-50 border-2 border-black p-3 rounded-2xl text-center shadow-sm">
            <div className="text-[10px] font-bold text-slate-500 uppercase">CLEAR TIME</div>
            <div className="font-bungee text-lg text-slate-800 tabular-nums pt-1">
              {victory.clearTime}
            </div>
          </div>

          <div className="bg-slate-50 border-2 border-black p-3 rounded-2xl text-center shadow-sm">
            <div className="text-[10px] font-bold text-slate-500 uppercase">TAGS RIPPED</div>
            <div className="font-bungee text-2xl text-pink-500 tabular-nums">
              {victory.tagsRipped}
            </div>
          </div>
        </div>

        <div className="w-full text-xs font-bold text-amber-700 bg-amber-50 border-2 border-amber-300 rounded-xl py-2 px-3 mb-4">
          R-Coins Collected: <span className="font-bungee text-amber-600 tabular-nums">{victory.coinsCollected}</span>
        </div>

        <div className="flex flex-col w-full gap-2.5">
          <button
            type="button"
            onClick={onPlayAgain}
            className="w-full bg-gradient-to-r from-emerald-500 to-green-600 hover:from-emerald-400 hover:to-green-500 text-white font-bungee text-lg py-3 rounded-2xl border-4 border-black shadow-[4px_4px_0px_#000] active:translate-x-0.5 active:translate-y-0.5 active:shadow-none transition-all cursor-pointer"
          >
            PLAY AGAIN 🔄
          </button>

          <button
            type="button"
            onClick={onBackToMenu}
            className="w-full bg-slate-100 hover:bg-slate-200 text-slate-800 font-bungee text-sm py-2.5 rounded-2xl border-2 border-black transition-colors cursor-pointer"
          >
            CUSTOMIZE JERSEY
          </button>
        </div>
      </div>
    </div>
  );
};
