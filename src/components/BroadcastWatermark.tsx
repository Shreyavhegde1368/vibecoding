import React from 'react';

export const BroadcastWatermark: React.FC = () => {
  return (
    <div className="pointer-events-none absolute top-3 sm:top-4 left-3 sm:left-6 z-20 flex items-center gap-2 sm:gap-3">
      <div className="bg-red-600 border-2 border-black text-white px-2.5 sm:px-3 py-1 rounded-full font-black text-[10px] sm:text-xs tracking-wider flex items-center gap-1.5 shadow-md whitespace-nowrap shrink-0">
        <span className="w-2 h-2 sm:w-2.5 sm:h-2.5 rounded-full bg-white" />
        <span>REC • SBS ON AIR</span>
      </div>
      <div className="bg-amber-400 border-2 border-black text-neutral-900 font-kr px-2.5 sm:px-3 py-0.5 sm:py-1 rounded-lg text-xs sm:text-sm font-bold shadow-md transform -rotate-2 whitespace-nowrap shrink-0">
        런닝맨: 장애물 서바이벌 🏃‍♂️
      </div>
    </div>
  );
};
