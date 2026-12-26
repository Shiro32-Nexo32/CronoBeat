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
        reject(new Error('No se pudo inicializar YouTube IFrame API.'));
        return;
      }
      const player = new window.YT.Player(containerId, {
        height: '1',
        width: '1',
        playerVars: {
          autoplay: 0,
          controls: 0,
          modestbranding: 1,
          rel: 0,
          playsinline: 1,
          origin: window.location.origin,
        },
        events: {
          onReady: () => {
            playerInstance = player;
            resolve(player);
          },
          onStateChange: (e) => {
            // 1 = PLAYING. Forzamos el salto al estribillo y verificamos 650ms después
            // por si YouTube resetea el vídeo a 0:00 tras el buffer inicial.
            if (e.data === 1 && pendingChorusSeek) {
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
          },
          onError: (e) => {
            cuedVideoId = null;
            pendingChorusSeek = false;
            if (e.data === 101 || e.data === 150) {
              lastErrorHandler?.(
                'Este vídeo de YouTube tiene bloqueada la reproducción embebida. Usa "Cambiar" o prueba otra canción.'
              );
            } else {
              lastErrorHandler?.(
                `No se pudo cargar este audio de YouTube (código ${e.data}).`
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
        reject(new Error('Sin conexión para cargar el reproductor de YouTube.'));
      };
      document.head.appendChild(script);
    }
  });

  return readyPromise;
}

/**
 * Precarga ("cue") el vídeo en la zona del estribillo (campana de Gauss)
 * en cuanto se elige la canción para que arranque al instante.
 */
export async function preloadYouTubeAudio(youtubeId: string): Promise<void> {
  try {
    const player = await loadYouTubePlayer();
    if (cuedVideoId !== youtubeId) {
      cuedStartSec = sampleChorusStartSecond();
      player.cueVideoById({ videoId: youtubeId, startSeconds: cuedStartSec });
      cuedVideoId = youtubeId;
    }
  } catch {
    // silencioso en precarga
  }
}

export async function playYouTubeAudio(
  youtubeId: string,
  options?: { restart?: boolean; onError?: (msg: string) => void }
): Promise<void> {
  lastErrorHandler = options?.onError ?? null;
  const player = await loadYouTubePlayer();

  if (cuedVideoId === youtubeId) {
    if (options?.restart) {
      pendingChorusSeek = true;
      player.seekTo(cuedStartSec, true);
    } else {
      pendingChorusSeek = false;
    }
    player.playVideo();
  } else {
    cuedVideoId = youtubeId;
    cuedStartSec = sampleChorusStartSecond();
    pendingChorusSeek = true;
    player.loadVideoById({ videoId: youtubeId, startSeconds: cuedStartSec });
    player.playVideo();
  }
}

export function pauseYouTubeAudio(): void {
  try {
    playerInstance?.pauseVideo();
  } catch {
    // ignorar si aún no está montado
  }
}

export function resetYouTubeCue(): void {
  cuedVideoId = null;
  pendingChorusSeek = false;
  try {
    playerInstance?.stopVideo();
  } catch {
    // ignorar
  }
}

export function getYouTubeExternalUrl(youtubeId?: string): string | null {
  return youtubeId ? `https://www.youtube.com/watch?v=${youtubeId}` : null;
}
