import { useCallback, useEffect, useRef, useState } from 'react';
import { BroadcastWatermark } from './components/BroadcastWatermark';
import { HudOverlay } from './components/HudOverlay';
import { StartModal } from './components/StartModal';
import { TouchControlsLayer } from './components/TouchControlsLayer';
import { VictoryModal } from './components/VictoryModal';
import { GauntletEngine } from './game/GauntletEngine';
import {
  GamePhase,
  HudState,
  JERSEY_PRESETS,
  PlayerConfig,
  VarietyBannerData,
  VictoryData,
} from './types/game';

const INITIAL_HUD: HudState = {
  rank: 1,
  rankFormatted: '1st',
  totalContestants: 7,
  tagsRipped: 0,
  coinsCollected: 0,
  formattedTime: '00:00.0',
  progressPct: 3,
  zoneLabel: 'ZONE 1: PENDULUM SWEEPERS',
  checkpointIndex: 1,
  nearbyRipTarget: null,
};

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<GauntletEngine | null>(null);
  const bannerTimerRef = useRef<number | null>(null);

  const [gamePhase, setGamePhase] = useState<GamePhase>('MENU');
  const [playerConfig, setPlayerConfig] = useState<PlayerConfig>({
    name: JERSEY_PRESETS[0].defaultName,
    koreanLabel: JERSEY_PRESETS[0].koreanName,
    colorHex: JERSEY_PRESETS[0].colorHex,
    number: JERSEY_PRESETS[0].number,
  });
  const [hud, setHud] = useState<HudState>(INITIAL_HUD);
  const [banner, setBanner] = useState<VarietyBannerData | null>(null);
  const [victory, setVictory] = useState<VictoryData | null>(null);
  const [touchControlsVisible, setTouchControlsVisible] = useState<boolean>(false);
  const [audioEnabled, setAudioEnabled] = useState<boolean>(true);
  const [contextLost, setContextLost] = useState<boolean>(false);

  const handleBanner = useCallback((nextBanner: VarietyBannerData) => {
    setBanner(nextBanner);
    if (bannerTimerRef.current !== null) {
      window.clearTimeout(bannerTimerRef.current);
    }
    bannerTimerRef.current = window.setTimeout(() => {
      setBanner(null);
    }, 3200);
  }, []);

  // Initialize Three.js WebGL engine once inside isolated container
  useEffect(() => {
    const mountEl = canvasMountRef.current;
    if (!mountEl) return;

    const engine = new GauntletEngine(
      mountEl,
      {
        name: JERSEY_PRESETS[0].defaultName,
        koreanLabel: JERSEY_PRESETS[0].koreanName,
        colorHex: JERSEY_PRESETS[0].colorHex,
        number: JERSEY_PRESETS[0].number,
      },
      {
        onHudUpdate: (nextHud) => setHud(nextHud),
        onBanner: handleBanner,
        onFinish: (victoryData) => {
          setVictory(victoryData);
          setGamePhase('FINISHED');
        },
        onContextLost: (lost) => setContextLost(lost),
      }
    );
    engineRef.current = engine;

    return () => {
      if (bannerTimerRef.current !== null) {
        window.clearTimeout(bannerTimerRef.current);
      }
      engine.dispose();
      engineRef.current = null;
    };
  }, [handleBanner]);

  const handleChangeConfig = (next: PlayerConfig) => {
    setPlayerConfig(next);
    engineRef.current?.updatePlayerPreview({
      ...next,
      name: next.name.trim() || 'Runner',
    });
  };

  const handleStartGame = () => {
    const normalizedConfig: PlayerConfig = {
      ...playerConfig,
      name: playerConfig.name.trim() || 'Runner',
    };
    setPlayerConfig(normalizedConfig);

    // Auto-detect mobile / touch capability or compact viewport
    const isTouchDevice =
      'ontouchstart' in window || navigator.maxTouchPoints > 0 || window.innerWidth < 1024;
    if (isTouchDevice) {
      setTouchControlsVisible(true);
    }

    setVictory(null);
    setGamePhase('PLAYING');
    engineRef.current?.startGame(normalizedConfig);
  };

  const handlePlayAgain = () => {
    setVictory(null);
    setGamePhase('PLAYING');
    engineRef.current?.startGame(playerConfig);
  };

  const handleBackToMenu = () => {
    setVictory(null);
    setBanner(null);
    setGamePhase('MENU');
    engineRef.current?.returnToMenu();
  };

  const handleToggleTouch = () => {
    setTouchControlsVisible((prev) => !prev);
  };

  const handleToggleAudio = () => {
    if (!engineRef.current) return;
    const enabled = engineRef.current.audio.toggle();
    setAudioEnabled(enabled);
  };

  const handleRespawn = () => {
    engineRef.current?.respawnPlayer();
  };

  const handleJoystickMove = useCallback((dx: number, dy: number, active: boolean) => {
    engineRef.current?.setTouchDirectional(dx, dy, active);
  }, []);

  const handleTouchJump = useCallback(() => {
    engineRef.current?.triggerTouchJump();
  }, []);

  const handleTouchSlide = useCallback(() => {
    engineRef.current?.triggerTouchSlide();
  }, []);

  const handleTouchRip = useCallback(() => {
    engineRef.current?.attemptRipNameTag();
  }, []);

  return (
    <main className="relative w-full h-full overflow-hidden bg-sky-300 select-none">
      {/* Isolated 3D WebGL Canvas Mount */}
      <div
        ref={canvasMountRef}
        className="absolute inset-0 z-10 w-full h-full"
        aria-label="Running Man 3D Obstacle Gauntlet Arena"
      />

      {/* WebGL Context Lost Fallback */}
      {contextLost && (
        <div className="absolute inset-0 z-40 flex items-center justify-center bg-sky-900/90 text-white p-6 text-center">
          <div className="bg-slate-900 border-4 border-yellow-400 rounded-2xl p-6 max-w-sm">
            <h2 className="font-bungee text-xl text-yellow-400 mb-2">3D VIEWPORT PAUSED</h2>
            <p className="text-sm text-slate-200">
              WebGL graphics context was interrupted. Restoring arena view automatically...
            </p>
          </div>
        </div>
      )}

      {/* Broadcast Variety Overlay */}
      <BroadcastWatermark />

      {/* Active Gameplay HUD */}
      {gamePhase === 'PLAYING' && (
        <HudOverlay
          hud={hud}
          banner={banner}
          touchControlsVisible={touchControlsVisible}
          audioEnabled={audioEnabled}
          onToggleTouch={handleToggleTouch}
          onToggleAudio={handleToggleAudio}
          onRespawn={handleRespawn}
        />
      )}

      {/* On-Screen Mobile Touch Controls */}
      {gamePhase === 'PLAYING' && touchControlsVisible && (
        <TouchControlsLayer
          ripReady={Boolean(hud.nearbyRipTarget)}
          onJoystickMove={handleJoystickMove}
          onJump={handleTouchJump}
          onSlide={handleTouchSlide}
          onRip={handleTouchRip}
        />
      )}

      {/* Start Menu / Jersey Customizer Modal */}
      {gamePhase === 'MENU' && (
        <StartModal
          config={playerConfig}
          onChangeConfig={handleChangeConfig}
          onStart={handleStartGame}
        />
      )}

      {/* Victory Podium Modal */}
      {gamePhase === 'FINISHED' && victory && (
        <VictoryModal
          victory={victory}
          onPlayAgain={handlePlayAgain}
          onBackToMenu={handleBackToMenu}
        />
      )}
    </main>
  );
}
