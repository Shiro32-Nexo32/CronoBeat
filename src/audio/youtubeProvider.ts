import { Capacitor } from '@capacitor/core';

interface YTPlayer {
  cueVideoById(arg: string | { videoId: string; startSeconds?: number }): void;
  loadVideoById(arg: string | { videoId: string; startSeconds?: number }): void;
  playVideo(): void;
  pauseVideo(): void;
  stopVideo(): void;
  seekTo(seconds: number, allowSeekAhead?: boolean): void;
  getCurrentTime(): number;
  getDuration(): number;
}

declare global {
  interface Window {
    YT?: {
      Player: new (
        elementId: string,
        options: {
          height: string;
          width: string;
          playerVars?: Record<string, number | string>;
          events?: {
            onReady?: () => void;
            onStateChange?: (e: { data: number }) => void;
            onError?: (e: { data: number }) => void;
          };
        }
      ) => YTPlayer;
    };
    onYouTubeIframeAPIReady?: () => void;
  }
}

let playerInstance: YTPlayer | null = null;
let readyPromise: Promise<YTPlayer> | null = null;
let cuedVideoId: string | null = null;
let cuedStartSec = 58;
let pendingChorusSeek = false;
let lastErrorHandler: ((msg: string) => void) | null = null;
let lastPlayingHandler: (() => void) | null = null;

function isValidYouTubeId(id?: string): id is string {
  return typeof id === 'string' && /^[a-zA-Z0-9_-]{11}$/.test(id.trim());
}

/**
 * Genera un segundo de inicio con campana de Gauss centrado en ~58s (desviación 10s,
 * acotado entre 42s y 78s) para caer en la parte reconocible / estribillo de la canción.
 */
export function sampleChorusStartSecond(rng: () => number = Math.random): number {
  const u1 = Math.max(1e-7, rng());
  const u2 = rng();
  const z = Math.sqrt(-2.0 * Math.log(u1)) * Math.cos(2.0 * Math.PI * u2);
  const raw = Math.round(58 + z * 10);
  return Math.max(42, Math.min(78, raw));
}

function ensureHiddenContainer(): string {
  const id = 'cronobeat-yt-hidden-player';
  if (!document.getElementById(id)) {
    const el = document.createElement('div');
    el.id = id;
    el.className = 'yt-hidden-host';
    document.body.appendChild(el);
  }
  return id;
}

export function loadYouTubePlayer(): Promise<YTPlayer> {
  if (playerInstance) return Promise.resolve(playerInstance);
  if (readyPromise) return readyPromise;

  readyPromise = new Promise<YTPlayer>((resolve, reject) => {
    const containerId = ensureHiddenContainer();

    const mountPlayer = () => {
      if (!window.YT?.Player) {
        readyPromise = null;
        reject(new Error('No se pudo cargar el reproductor de YouTube.'));
        return;
      }

      // En Android APK (Capacitor WebView) no pasamos `origin` porque `https://localhost`
      // provoca el error código 2 de YouTube en muchos dispositivos.
      const playerVars: Record<string, number | string> = {
        autoplay: 0,
        controls: 0,
        modestbranding: 1,
        rel: 0,
        playsinline: 1,
        iv_load_policy: 3,
        fs: 0,
        disablekb: 1,
      };
      if (!Capacitor.isNativePlatform() && window.location.hostname !== 'localhost') {
        playerVars.origin = window.location.origin;
      }

      const player = new window.YT.Player(containerId, {
        height: '200',
        width: '200',
        playerVars,
        events: {
          onReady: () => {
            playerInstance = player;
            resolve(player);
          },
          onStateChange: (e) => {
            // 1 = PLAYING
            if (e.data === 1) {
              if (pendingChorusSeek) {
                pendingChorusSeek = false;
                const enforceSeek = () => {
                  try {
                    const dur = player.getDuration?.() ?? 0;
                    const target =
                      dur > 20 && cuedStartSec > dur * 0.65
                        ? Math.round(dur * 0.35)
                        : cuedStartSec;
                    const current = player.getCurrentTime?.() ?? 0;
                    if (current < Math.max(18, target - 6)) {
                      player.seekTo(target, true);
                    }
                  } catch {
                    // ignorar
                  }
                };
                enforceSeek();
                window.setTimeout(enforceSeek, 650);
              }
              const cb = lastPlayingHandler;
              lastPlayingHandler = null;
              cb?.();
            }
          },
          onError: (e) => {
            cuedVideoId = null;
            pendingChorusSeek = false;
            lastPlayingHandler = null;
            if (e.data === 101 || e.data === 150) {
              lastErrorHandler?.(
                'Esta canción no deja reproducirse aquí. Cámbiala gratis para probar otra.'
              );
            } else if (e.data === 2) {
              lastErrorHandler?.(
                'El enlace de esta canción ha fallado. Cámbiala gratis y no pierdes escucha.'
              );
            } else {
              lastErrorHandler?.(
                'No se pudo reproducir esta canción ahora mismo. Cámbiala gratis y no pierdes escucha.'
              );
            }
          },
        },
      });
    };

    if (window.YT?.Player) {
      mountPlayer();
      return;
    }

    const prevCallback = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      prevCallback?.();
      mountPlayer();
    };

    if (!document.querySelector('script[src="https://www.youtube.com/iframe_api"]')) {
      const script = document.createElement('script');
      script.src = 'https://www.youtube.com/iframe_api';
      script.async = true;
      script.onerror = () => {
        readyPromise = null;
        reject(new Error('Sin conexión para cargar la música de YouTube.'));
      };
      document.head.appendChild(script);
    }
  });

  return readyPromise;
}

export async function preloadYouTubeAudio(youtubeId: string): Promise<void> {
  if (!isValidYouTubeId(youtubeId)) return;
  try {
    const player = await loadYouTubePlayer();
    if (cuedVideoId !== youtubeId) {
      cuedStartSec = sampleChorusStartSecond();
      player.cueVideoById(youtubeId.trim());
      cuedVideoId = youtubeId;
    }
  } catch {
    // silencioso en precarga
  }
}

export async function playYouTubeAudio(
  youtubeId: string,
  options?: {
    restart?: boolean;
    onPlaying?: () => void;
    onError?: (msg: string) => void;
  }
): Promise<void> {
  if (!isValidYouTubeId(youtubeId)) {
    throw new Error('El enlace de esta canción no es válido. Cámbiala gratis.');
  }

  lastErrorHandler = options?.onError ?? null;
  lastPlayingHandler = options?.onPlaying ?? null;
  const cleanId = youtubeId.trim();
  const player = await loadYouTubePlayer();

  if (cuedVideoId === cleanId) {
    pendingChorusSeek = Boolean(options?.restart);
    player.playVideo();
  } else {
    cuedVideoId = cleanId;
    cuedStartSec = sampleChorusStartSecond();
    pendingChorusSeek = true;
    player.loadVideoById(cleanId);
    player.playVideo();
  }
}

export function pauseYouTubeAudio(): void {
  lastPlayingHandler = null;
  try {
    playerInstance?.pauseVideo();
  } catch {
    // ignorar
  }
}

export function resetYouTubeCue(): void {
  cuedVideoId = null;
  pendingChorusSeek = false;
  lastPlayingHandler = null;
  try {
    playerInstance?.stopVideo();
  } catch {
    // ignorar
  }
}

export function getYouTubeExternalUrl(youtubeId?: string): string | null {
  return youtubeId ? `https://www.youtube.com/watch?v=${youtubeId}` : null;
}
