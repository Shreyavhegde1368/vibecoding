export type GamePhase = 'MENU' | 'PLAYING' | 'FINISHED';

export interface JerseyPreset {
  colorHex: string;
  label: string;
  defaultName: string;
  koreanName: string;
  number: string;
  bgClass: string;
}

export interface PlayerConfig {
  name: string;
  koreanLabel: string;
  colorHex: string;
  number: string;
}

export interface HudState {
  rank: number;
  rankFormatted: string;
  totalContestants: number;
  tagsRipped: number;
  coinsCollected: number;
  formattedTime: string;
  progressPct: number;
  zoneLabel: string;
  checkpointIndex: number;
  nearbyRipTarget: string | null;
}

export interface VarietyBannerData {
  id: number;
  title: string;
  subtitle: string;
}

export interface VictoryData {
  finalRank: number;
  finalRankFormatted: string;
  clearTime: string;
  tagsRipped: number;
  coinsCollected: number;
  playerName: string;
}

export interface TouchInputState {
  dx: number;
  dy: number;
  active: boolean;
  jumpRequested: boolean;
  slideRequested: boolean;
}

export const JERSEY_PRESETS: JerseyPreset[] = [
  {
    colorHex: '#10b981',
    label: 'Grasshopper',
    defaultName: 'Yoo Jae-suk',
    koreanName: '유재석',
    number: '07',
    bgClass: 'bg-emerald-500',
  },
  {
    colorHex: '#3b82f6',
    label: 'Ace Ji-hyo',
    defaultName: 'Song Ji-hyo',
    koreanName: '송지효',
    number: '02',
    bgClass: 'bg-blue-500',
  },
  {
    colorHex: '#ef4444',
    label: 'Sparta Kook',
    defaultName: 'Kim Jong-kook',
    koreanName: '김종국',
    number: '01',
    bgClass: 'bg-rose-500',
  },
  {
    colorHex: '#f59e0b',
    label: 'Haroro Haha',
    defaultName: 'Haha',
    koreanName: '하하',
    number: '03',
    bgClass: 'bg-amber-500',
  },
  {
    colorHex: '#8b5cf6',
    label: 'Giraffe Kwang-soo',
    defaultName: 'Lee Kwang-soo',
    koreanName: '이광수',
    number: '04',
    bgClass: 'bg-purple-500',
  },
  {
    colorHex: '#ec4899',
    label: 'So-min',
    defaultName: 'Jeon So-min',
    koreanName: '전소민',
    number: '05',
    bgClass: 'bg-pink-500',
  },
];
