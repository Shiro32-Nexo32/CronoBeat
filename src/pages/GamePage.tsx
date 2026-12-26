import { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import {
  Award,
  CheckCircle2,
  Coins,
  ExternalLink,
  Headphones,
  Lock,
  Music,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Timer,
  Trophy,
  XCircle,
} from 'lucide-react';
import { AppSettings, GameState, MatchConfig, Participant, Song } from '../types/game';
import { createInitialGameState, gameReducer } from '../engine/gameReducer';
import { canPlaceBet } from '../engine/rules';
import {
  playSongWithSettings,
  preloadSongWithSettings,
  stopPlaybackWithSettings,
} from '../audio/audioController';
import { getSpotifyExternalUrl } from '../audio/spotifyProvider';
import { getYouTubeExternalUrl } from '../audio/youtubeProvider';
import { useFaceDownSensor } from '../hooks/useFaceDownSensor';
import { clearActiveGame, saveActiveGame } from '../storage/localStore';
import {
  CronoBeatLogo,
  FlipPhoneIcon,
  HalfVinyl,
  ListeningVinylStage,
} from '../components/NeonArtwork';

interface GamePageProps {
  participants: Omit<Participant, 'timeline' | 'tokens' | 'recentTags'>[];
  config: MatchConfig;
  catalog: Song[];
  settings: AppSettings;
  resumedState?: GameState | null;
  onExitGame: (cancelled: boolean) => void;
}

const ACCENTS = ['cyan', 'violet', 'pink'] as const;

function NeonTokenBadge({ size = 26 }: { size?: number }) {
  return (
    <img
      src="/cronobeat-token.jpg"
      alt="Ficha CronoBeat"
      className="neon-token-img"
      style={{ width: size, height: size }}
    />
  );
}

export function GamePage({
  participants,
  config,
  catalog,
  settings,
  resumedState,
  onExitGame,
}: GamePageProps) {
  const [state, dispatch] = useReducer(
    gameReducer,
    undefined,
    () =>
      resumedState ??
      createInitialGameState({
        config,
        participants,
        catalog,
        audioEngine: settings.audioEngine,
      })
  );

  const [isPlaying, setIsPlaying] = useState(false);
  const [isLoadingAudio, setIsLoadingAudio] = useState(false);
  const [isPausedMidClip, setIsPausedMidClip] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState<number | null>(null);
  const [audioError, setAudioError] = useState<string | null>(null);
  const clipTimerRef = useRef<number | null>(null);
  const listenCountedRef = useRef(false);

  const active = state.participants[state.activeIndex];
  const currentBettingParticipant =
    state.phase === 'BETTING' && state.bettingCursor < state.bettingQueue.length
      ? state.participants.find(
          (p) => p.id === state.bettingQueue[state.bettingCursor]
        ) ?? null
      : null;

  // Guardar la partida automáticamente en cada cambio para no perderla si sales de la app
  useEffect(() => {
    if (state.phase === 'VICTORY') {
      clearActiveGame();
    } else {
      saveActiveGame(state);
    }
  }, [state]);

  // Precargar canción en cuanto se elige
  useEffect(() => {
    if (state.phase === 'LISTENING' && state.currentSong) {
      void preloadSongWithSettings(state.currentSong, settings);
    }
  }, [state.phase, state.currentSong, settings]);

  const clearTimer = useCallback(() => {
    if (clipTimerRef.current !== null) {
      window.clearInterval(clipTimerRef.current);
      clipTimerRef.current = null;
    }
  }, []);

  const pauseAudioOnly = useCallback(async () => {
    clearTimer();
    setIsPlaying(false);
    setIsLoadingAudio(false);
    setIsPausedMidClip(true);
    await stopPlaybackWithSettings(settings, false);
  }, [settings, clearTimer]);

  const stopAudio = useCallback(
    async (clearBuffer = false) => {
      clearTimer();
      setIsPlaying(false);
      setIsLoadingAudio(false);
      setIsPausedMidClip(false);
      setSecondsLeft(null);
      listenCountedRef.current = false;
      await stopPlaybackWithSettings(settings, clearBuffer);
    },
    [settings, clearTimer]
  );

  useEffect(() => {
    return () => {
      void stopPlaybackWithSettings(settings, true);
      clearTimer();
    };
  }, [settings, clearTimer]);

  const startCountdown = useCallback(
    (initialSeconds: number) => {
      clearTimer();
      if (initialSeconds <= 0) return;
      let remaining = initialSeconds;
      setSecondsLeft(remaining);
      clipTimerRef.current = window.setInterval(() => {
        remaining -= 1;
        if (remaining <= 0) {
          void stopAudio(false);
        } else {
          setSecondsLeft(remaining);
        }
      }, 1000);
    },
    [clearTimer, stopAudio]
  );

  const triggerPlayCurrentSong = useCallback(async () => {
    if (!state.currentSong || state.phase !== 'LISTENING') return;
    if (isPlaying || isLoadingAudio) return;

    // Reanudar desde pausa SIN gastar escucha extra
    if (isPausedMidClip) {
      setAudioError(null);
      setIsLoadingAudio(true);
      try {
        await playSongWithSettings(state.currentSong, settings, {
          restart: false,
          onPlaying: () => {
            setIsLoadingAudio(false);
            setIsPlaying(true);
            setIsPausedMidClip(false);
            if (secondsLeft !== null && secondsLeft > 0) {
              startCountdown(secondsLeft);
            }
          },
          onError: (msg) => {
            clearTimer();
            setIsLoadingAudio(false);
            setIsPlaying(false);
            setIsPausedMidClip(false);
            setSecondsLeft(null);
            setAudioError(msg);
          },
        });
      } catch (err) {
        setIsLoadingAudio(false);
        setAudioError(
          err instanceof Error ? err.message : 'No se pudo reanudar la canción.'
        );
      }
      return;
    }

    if (state.listensUsed >= state.config.maxListens) return;

    setAudioError(null);
    setIsLoadingAudio(true);
    listenCountedRef.current = false;

    try {
      await playSongWithSettings(state.currentSong, settings, {
        restart: true,
        // Solo contamos la escucha y arrancamos la barra de segundos cuando REALMENTE suena
        onPlaying: () => {
          setIsLoadingAudio(false);
          setIsPlaying(true);
          setIsPausedMidClip(false);
          if (!listenCountedRef.current) {
            listenCountedRef.current = true;
            dispatch({ type: 'INCREMENT_LISTEN' });
          }
          if (state.config.clipDurationSec > 0) {
            startCountdown(state.config.clipDurationSec);
          }
        },
        onError: (msg) => {
          clearTimer();
          setIsLoadingAudio(false);
          setIsPlaying(false);
          setIsPausedMidClip(false);
          setSecondsLeft(null);
          listenCountedRef.current = false;
          setAudioError(msg);
        },
      });
    } catch (err) {
      setIsLoadingAudio(false);
      setAudioError(
        err instanceof Error ? err.message : 'No se pudo reproducir la canción.'
      );
    }
  }, [
    state.currentSong,
    state.phase,
    state.listensUsed,
    state.config.maxListens,
    state.config.clipDurationSec,
    isPlaying,
    isLoadingAudio,
    isPausedMidClip,
    secondsLeft,
    settings,
    startCountdown,
    clearTimer,
  ]);

  const { isFaceDown, sensorSupported } = useFaceDownSensor({
    enabled:
      state.phase === 'LISTENING' &&
      state.config.useFaceDownSensor &&
      !isPlaying &&
      !isLoadingAudio &&
      state.listensUsed < state.config.maxListens,
    onFaceDownTriggered: () => {
      void triggerPlayCurrentSong();
    },
  });

  const handleAbandon = async () => {
    const confirmed = window.confirm(
      '¿Seguro que quieres abandonar esta partida? Se cancelará el progreso actual.'
    );
    if (!confirmed) return;
    await stopAudio(true);
    clearActiveGame();
    onExitGame(true);
  };

  const handleFinishToHome = async () => {
    await stopAudio(true);
    clearActiveGame();
    onExitGame(false);
  };

  const renderHud = () => (
    <div className="hud-frame">
      <div className="hud-brand-bar">CRONOBEAT</div>
      <div className="hud-body">
        <span className="hud-turn-text">
          TURNO #{state.turnNumber} · {active.name}
        </span>
        <div className="row" style={{ flexWrap: 'nowrap', gap: 6 }}>
          <span className="badge badge-green">
            <Music size={12} /> {active.timeline.length}/{state.config.cardsToWin}
          </span>
          <span className="badge badge-gold">
            <NeonTokenBadge size={16} /> {active.tokens}
          </span>
          <button
            className="btn-danger btn-sm"
            onClick={() => void handleAbandon()}
            title="Abandonar y cancelar partida"
          >
            Abandonar
          </button>
        </div>
      </div>
    </div>
  );

  const renderTimelineCard = (song: Song, idx: number) => {
    const accent = ACCENTS[idx % ACCENTS.length];
    return (
      <div key={song.id} className={`tl-card tl-card-${accent}`}>
        <span className={`tl-year tl-year-${accent}`}>{song.year}</span>
        <div className="tl-meta">
          <strong>{song.title}</strong> <span>— {song.artist}</span>
        </div>
        <HalfVinyl accent={accent} />
      </div>
    );
  };

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = String(sec % 60).padStart(2, '0');
    return `${m}:${s}`;
  };

  // --- FASE VICTORIA ---
  if (state.phase === 'VICTORY') {
    const sorted = [...state.participants].sort(
      (a, b) => b.timeline.length - a.timeline.length
    );
    const champ =
      state.participants.find((p) => p.id === state.matchWinnerId) ?? sorted[0];

    return (
      <div className="col" style={{ gap: 14 }}>
        <div className="card card-hero" style={{ textAlign: 'center', padding: 26 }}>
          <div style={{ display: 'flex', justifyContent: 'center' }}>
            <Trophy size={58} color="#fbbf24" />
          </div>
          <CronoBeatLogo size="compact" />
          <h2>¡Victoria para {champ.name}!</h2>
          <p className="muted">
            Ha completado {champ.timeline.length} cartas en su línea temporal.
          </p>
        </div>

        <div className="card">
          <h3>Clasificación final</h3>
          {sorted.map((p, i) => (
            <div key={p.id} className="row-between card-subtle">
              <strong>
                #{i + 1} {p.name}
              </strong>
              <div className="row">
                <span className="badge badge-green">
                  {p.timeline.length} cartas
                </span>
                <span className="badge badge-gold">
                  <NeonTokenBadge size={16} /> {p.tokens}
                </span>
              </div>
            </div>
          ))}
        </div>

        <button className="btn-primary btn-pill btn-lg" onClick={handleFinishToHome}>
          <RotateCcw size={18} /> Volver al menú principal
        </button>
      </div>
    );
  }

  // --- FASE 2: LISTENING ---
  if (state.phase === 'LISTENING') {
    return (
      <div className="col" style={{ gap: 12 }}>
        {renderHud()}

        <div className="listening-screen">
          <ListeningVinylStage isPlaying={isPlaying} />

          <h2 className="listen-title">CANCIÓN OCULTA</h2>

          {(active.lossStreak ?? 0) >= 2 && (
            <span className="badge badge-gold">
              <Sparkles size={12} /> ¡Canción garantizada de vuestros gustos!
            </span>
          )}

          <div className="row" style={{ justifyContent: 'center', flexWrap: 'nowrap' }}>
            <span className="badge badge-cyan timer-pill">
              <Headphones size={13} /> {state.listensUsed} / {state.config.maxListens}
            </span>
            <span className="badge badge-violet timer-pill">
              <Timer size={13} />{' '}
              {secondsLeft !== null
                ? formatTimer(secondsLeft)
                : state.config.clipDurationSec > 0
                  ? formatTimer(state.config.clipDurationSec)
                  : '∞'}
            </span>
          </div>

          {state.config.useFaceDownSensor && (
            <div className="flip-card">
              <FlipPhoneIcon />
              <div style={{ flex: 1 }}>
                <strong style={{ fontSize: '0.96rem' }}>
                  {isFaceDown
                    ? '¡Móvil boca abajo detectado!'
                    : 'Gira el móvil boca abajo para reproducir'}
                </strong>
                {!sensorSupported && (
                  <div className="muted" style={{ fontSize: '0.78rem' }}>
                    O pulsa el botón de abajo
                  </div>
                )}
              </div>
            </div>
          )}

          {audioError && (
            <div
              className="card-subtle col"
              style={{ borderColor: '#ff3b6b', color: '#fecdd3', width: '100%' }}
            >
              <span>{audioError}</span>
              <button
                className="btn-warning btn-pill btn-sm"
                onClick={async () => {
                  setAudioError(null);
                  await stopAudio(true);
                  dispatch({
                    type: 'SKIP_SONG_FREE',
                    catalog,
                    audioEngine: settings.audioEngine,
                  });
                }}
              >
                <RefreshCw size={14} /> Cambiar canción (gratis)
              </button>
            </div>
          )}

          {!isPlaying ? (
            <button
              className="btn-cyan-pink btn-lg"
              disabled={
                isLoadingAudio ||
                (!isPausedMidClip && state.listensUsed >= state.config.maxListens)
              }
              onClick={() => void triggerPlayCurrentSong()}
            >
              <Play size={20} fill="currentColor" />
              {isLoadingAudio
                ? 'CARGANDO AUDIO...'
                : isPausedMidClip
                  ? 'REANUDAR MÚSICA'
                  : state.listensUsed === 0
                    ? 'REPRODUCIR (1ª ESCUCHA)'
                    : state.listensUsed < state.config.maxListens
                      ? `REPRODUCIR (${state.listensUsed + 1}ª ESCUCHA)`
                      : 'SIN ESCUCHAS RESTANTES'}
            </button>
          ) : (
            <button
              className="btn-danger btn-lg"
              onClick={() => void pauseAudioOnly()}
            >
              <Pause size={20} /> PAUSAR MÚSICA
            </button>
          )}

          <div className="listen-bottom-grid">
            <button
              className="btn-warning btn-pill"
              disabled={active.tokens < 1}
              onClick={async () => {
                setAudioError(null);
                await stopAudio(true);
                dispatch({
                  type: 'SKIP_SONG_WITH_TOKEN',
                  catalog,
                  audioEngine: settings.audioEngine,
                });
              }}
            >
              <RefreshCw size={15} /> Cambiar (-1 Ficha)
            </button>

            <button
              className="btn-success btn-pill"
              onClick={async () => {
                await stopAudio(true);
                dispatch({ type: 'GO_TO_GUESS_CHECK' });
              }}
            >
              Comprobar canción →
            </button>
          </div>
        </div>
      </div>
    );
  }

  // --- FASE 2.5: GUESS_CHECK ---
  if (state.phase === 'GUESS_CHECK' && state.currentSong) {
    return (
      <div className="col" style={{ gap: 14 }}>
        {renderHud()}

        <div className="card card-hero" style={{ textAlign: 'center', padding: '24px 18px' }}>
          <span className="badge badge-violet" style={{ alignSelf: 'center' }}>
            AÑO OCULTO · ????
          </span>
          <h2 style={{ fontSize: '1.65rem', marginTop: 6 }}>
            {state.currentSong.title}
          </h2>
          <p style={{ fontSize: '1.1rem', color: '#67e8f9', fontWeight: 700 }}>
            {state.currentSong.artist}
          </p>
          <p className="muted" style={{ marginTop: 4 }}>
            ¿{active.name} ha acertado en voz alta el título o el artista?
          </p>
        </div>

        <button
          className="btn-success btn-pill btn-lg"
          onClick={() =>
            dispatch({ type: 'CONFIRM_SONG_GUESSED', bonusBoth: true })
          }
        >
          <Sparkles size={20} /> ¡Título + Artista adivinados! (+1 Ficha)
        </button>

        <button
          className="btn-cyan-pink btn-pill btn-lg"
          onClick={() =>
            dispatch({ type: 'CONFIRM_SONG_GUESSED', bonusBoth: false })
          }
        >
          <CheckCircle2 size={20} /> ¡Canción Adivinada! (Título o Artista)
        </button>

        <button
          className="btn-danger btn-pill btn-lg"
          onClick={() => dispatch({ type: 'FAIL_SONG_GUESS' })}
        >
          <XCircle size={20} /> ¡Esta no me la sabía!
        </button>
      </div>
    );
  }

  // --- FASE 4: BETTING ---
  if (state.phase === 'BETTING' && state.activeGapIndex !== null) {
    return (
      <div className="col" style={{ gap: 14 }}>
        <div className="row-between">
          <CronoBeatLogo size="compact" />
          <button
            className="btn-danger btn-sm"
            onClick={() => void handleAbandon()}
          >
            Abandonar
          </button>
        </div>

        <div className="betting-header">
          <h2 className="betting-title">¡APUESTAS CRONOBEAT!</h2>
          <div className="betting-hud-bar">
            <span className="badge badge-cyan">
              <span className="status-dot status-dot-cyan" />
              Turno: {active.name}
            </span>
            {currentBettingParticipant && (
              <span className="badge badge-gold">
                <NeonTokenBadge size={16} /> {currentBettingParticipant.tokens}{' '}
                {currentBettingParticipant.tokens === 1 ? 'Ficha' : 'Fichas'}
              </span>
            )}
          </div>
        </div>

        {currentBettingParticipant && !state.bettingPickingGap && (
          <div className="card card-hero" style={{ textAlign: 'center' }}>
            <div style={{ display: 'flex', justifyContent: 'center' }}>
              <NeonTokenBadge size={44} />
            </div>
            <h3>
              {currentBettingParticipant.name.toUpperCase()}, ¿QUIERES APOSTAR POR
              OTRA FECHA?
            </h3>
            <p className="muted">
              Apostar cuesta <strong>1 ficha</strong> (tienes{' '}
              {currentBettingParticipant.tokens}).
            </p>
            <div className="grid-2" style={{ marginTop: 4 }}>
              <button
                className="btn-warning btn-pill"
                onClick={() => dispatch({ type: 'BETTING_CHOOSE_YES' })}
              >
                <Coins size={16} /> SÍ (-1 Ficha)
              </button>
              <button
                className="btn-pill"
                onClick={() => dispatch({ type: 'BETTING_CHOOSE_NO' })}
              >
                NO, pasar →
              </button>
            </div>
          </div>
        )}

        {currentBettingParticipant && state.bettingPickingGap && (
          <div className="card-subtle" style={{ textAlign: 'center', borderColor: '#fbbf24' }}>
            <strong style={{ color: '#fde68a' }}>
              {currentBettingParticipant.name}, toca un hueco libre para colocar tu
              ficha (-1 ficha)
            </strong>
          </div>
        )}

        <div className="timeline-spine">
          {Array.from({ length: active.timeline.length + 1 }).map((_, idx) => {
            const isActivePick = idx === state.activeGapIndex;
            const betHere = state.bets.find((b) => b.gapIndex === idx);
            const betOwner = betHere
              ? state.participants.find((p) => p.id === betHere.challengerId)
              : null;

            const allowed =
              state.bettingPickingGap &&
              currentBettingParticipant &&
              canPlaceBet({
                activeParticipantId: active.id,
                challenger: currentBettingParticipant,
                activeGapIndex: state.activeGapIndex!,
                existingBets: state.bets,
                desiredGapIndex: idx,
                timelineLength: active.timeline.length,
              }).ok;

            const rangeLabel =
              idx === 0
                ? `Antes de ${active.timeline[0].year}`
                : idx === active.timeline.length
                  ? `Después de ${active.timeline[active.timeline.length - 1].year}`
                  : `${active.timeline[idx - 1].year} – ${active.timeline[idx].year}`;

            return (
              <div key={idx} className="col" style={{ gap: 10 }}>
                <button
                  className={`tl-slot ${
                    isActivePick ? 'selected' : betHere ? 'bet-taken' : ''
                  }`}
                  disabled={!allowed}
                  onClick={() => {
                    if (currentBettingParticipant) {
                      dispatch({
                        type: 'PLACE_BET',
                        challengerId: currentBettingParticipant.id,
                        gapIndex: idx,
                      });
                    }
                  }}
                >
                  {isActivePick ? (
                    <>
                      <span className="row" style={{ gap: 6 }}>
                        <Lock size={15} /> ELECCIÓN DE {active.name.toUpperCase()}
                      </span>
                      <small>({rangeLabel})</small>
                    </>
                  ) : betOwner ? (
                    <>
                      <span className="row" style={{ gap: 8 }}>
                        <NeonTokenBadge size={24} />
                        APUESTA DE {betOwner.name.toUpperCase()}
                      </span>
                      <small>({rangeLabel})</small>
                    </>
                  ) : (
                    <>
                      <span>
                        {state.bettingPickingGap
                          ? '+ COLOCAR MI FICHA AQUÍ (-1 Ficha)'
                          : 'Hueco libre'}
                      </span>
                      <small>({rangeLabel})</small>
                    </>
                  )}
                </button>

                {idx < active.timeline.length &&
                  renderTimelineCard(active.timeline[idx], idx)}
              </div>
            );
          })}
        </div>

        {state.bettingPickingGap && (
          <button
            className="btn-sm"
            style={{ alignSelf: 'center' }}
            onClick={() => dispatch({ type: 'BETTING_CHOOSE_NO' })}
          >
            Cancelar apuesta y pasar →
          </button>
        )}
      </div>
    );
  }

  // --- RESTANTES FASES (TURN_INTRO, TIMELINE_PLACEMENT, REVEAL) ---
  return (
    <div className="col" style={{ gap: 14 }}>
      {renderHud()}

      {state.phase === 'TURN_INTRO' && (
        <div className="col" style={{ gap: 14 }}>
          <div className="card card-hero" style={{ textAlign: 'center' }}>
            <h2>Turno de {active.name}</h2>
            {(active.lossStreak ?? 0) >= 2 && (
              <span className="badge badge-gold" style={{ alignSelf: 'center' }}>
                <Sparkles size={12} /> 2 fallos seguidos → próxima canción de sus gustos
              </span>
            )}
            <p className="muted">
              Cuando estéis listos, sacamos la siguiente canción adaptada a este
              perfil/equipo (70/30).
            </p>
            <button
              className="btn-primary btn-pill btn-lg"
              onClick={() =>
                dispatch({
                  type: 'START_LISTENING',
                  catalog,
                  audioEngine: settings.audioEngine,
                })
              }
            >
              <Music size={20} /> SACAR CANCIÓN OCULTA
            </button>

            {active.tokens >= 3 && (
              <button
                className="btn-warning btn-pill"
                onClick={() =>
                  dispatch({
                    type: 'BUY_FREE_CARD',
                    catalog,
                    audioEngine: settings.audioEngine,
                  })
                }
              >
                <Coins size={18} /> Comprar carta gratis (-3 fichas)
              </button>
            )}
          </div>

          <div className="col" style={{ gap: 8 }}>
            <h3 style={{ paddingLeft: 4 }}>Línea temporal de {active.name}</h3>
            <div className="timeline-spine">
              {active.timeline.map((song, idx) => renderTimelineCard(song, idx))}
            </div>
          </div>
        </div>
      )}

      {state.phase === 'TIMELINE_PLACEMENT' && (
        <div className="col" style={{ gap: 14 }}>
          <div style={{ textAlign: 'center' }}>
            <h2 className="betting-title">¿DE QUÉ AÑO ES?</h2>
            <p className="muted">
              {state.currentSong?.title} — {state.currentSong?.artist}
            </p>
            {state.titleArtistBonusAwarded && (
              <span className="badge badge-gold" style={{ marginTop: 6 }}>
                <NeonTokenBadge size={15} /> ¡+1 Ficha extra por acertar ambos!
              </span>
            )}
          </div>

          <div className="timeline-spine">
            {active.timeline.map((song, idx) => {
              const rangeLabel =
                idx === 0
                  ? `Antes de ${song.year}`
                  : `${active.timeline[idx - 1].year} – ${song.year}`;

              return (
                <div key={song.id} className="col" style={{ gap: 10 }}>
                  <button
                    className={`tl-slot ${
                      state.activeGapIndex === idx ? 'selected' : ''
                    }`}
                    onClick={() =>
                      dispatch({ type: 'SELECT_ACTIVE_GAP', gapIndex: idx })
                    }
                  >
                    <span>
                      {state.activeGapIndex === idx
                        ? `🔒 ELECCIÓN DE ${active.name.toUpperCase()}`
                        : '+ COLOCAR AQUÍ'}
                    </span>
                    <small>({rangeLabel})</small>
                  </button>
                  {renderTimelineCard(song, idx)}
                </div>
              );
            })}

            <button
              className={`tl-slot ${
                state.activeGapIndex === active.timeline.length ? 'selected' : ''
              }`}
              onClick={() =>
                dispatch({
                  type: 'SELECT_ACTIVE_GAP',
                  gapIndex: active.timeline.length,
                })
              }
            >
              <span>
                {state.activeGapIndex === active.timeline.length
                  ? `🔒 ELECCIÓN DE ${active.name.toUpperCase()}`
                  : '+ COLOCAR AQUÍ'}
              </span>
              <small>
                (Después de {active.timeline[active.timeline.length - 1]?.year})
              </small>
            </button>
          </div>

          <button
            className="btn-primary btn-pill btn-lg"
            disabled={state.activeGapIndex === null}
            onClick={() => dispatch({ type: 'CONFIRM_PLACEMENT' })}
          >
            Confirmar fecha →
          </button>
        </div>
      )}

      {state.phase === 'REVEAL' && state.resolution && (
        <div className="col" style={{ gap: 12 }}>
          <div className="card card-hero" style={{ textAlign: 'center' }}>
            <span className="muted">EL AÑO ERA</span>
            <div className="reveal-year">{state.resolution.song.year}</div>
            <h2>{state.resolution.song.title}</h2>
            <p className="muted" style={{ fontSize: '1.05rem' }}>
              {state.resolution.song.artist}
            </p>

            <div className="row" style={{ justifyContent: 'center', marginTop: 6 }}>
              {getYouTubeExternalUrl(state.resolution.song.youtubeId) && (
                <a
                  className="btn btn-youtube btn-sm"
                  href={getYouTubeExternalUrl(state.resolution.song.youtubeId)!}
                  target="_blank"
                  rel="noreferrer"
                >
                  <ExternalLink size={14} /> Abrir en YouTube
                </a>
              )}
              {getSpotifyExternalUrl(state.resolution.song.spotifyId) && (
                <a
                  className="btn btn-spotify btn-sm"
                  href={getSpotifyExternalUrl(state.resolution.song.spotifyId)!}
                  target="_blank"
                  rel="noreferrer"
                >
                  <ExternalLink size={14} /> Abrir en Spotify
                </a>
              )}
            </div>
          </div>

          <div className="card">
            {state.resolution.failedGuess ? (
              <div className="row" style={{ color: '#fda4af' }}>
                <XCircle size={24} />
                <strong>
                  No se adivinó título ni artista. La carta se descarta.
                </strong>
              </div>
            ) : state.resolution.activeCorrect ? (
              <div className="row" style={{ color: '#86efac' }}>
                <CheckCircle2 size={24} />
                <strong>
                  ¡ACIERTO! {active.name} añade la carta a su línea temporal.
                </strong>
              </div>
            ) : state.resolution.stolenByChallenger ? (
              <div className="row" style={{ color: '#fde68a' }}>
                <Award size={24} />
                <strong>
                  ¡ROBO CRONOBEAT! {active.name} falló el año y{' '}
                  {
                    state.participants.find(
                      (p) => p.id === state.resolution?.winnerId
                    )?.name
                  }{' '}
                  se queda la carta.
                </strong>
              </div>
            ) : (
              <div className="row" style={{ color: '#fda4af' }}>
                <XCircle size={24} />
                <strong>
                  Nadie acertó el año exacto. La carta se descarta.
                </strong>
              </div>
            )}
          </div>

          <button
            className="btn-primary btn-pill btn-lg"
            onClick={() => dispatch({ type: 'NEXT_TURN' })}
          >
            {state.matchWinnerId ? 'Ver ganador 🏆' : 'SIGUIENTE TURNO →'}
          </button>
        </div>
      )}
    </div>
  );
}
