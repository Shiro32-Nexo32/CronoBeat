import { AppSettings, Song } from '../types/game';
import { pauseSpotifyPlayback, playSpotifyTrack } from './spotifyProvider';
import {
  pauseYouTubeAudio,
  playYouTubeAudio,
  preloadYouTubeAudio,
  resetYouTubeCue,
} from './youtubeProvider';

let demoAudioCtx: AudioContext | null = null;

function playDemoBeep(): void {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;
    demoAudioCtx = demoAudioCtx ?? new AudioCtx();
    const osc = demoAudioCtx.createOscillator();
    const gain = demoAudioCtx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(523.25, demoAudioCtx.currentTime);
    gain.gain.setValueAtTime(0.08, demoAudioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, demoAudioCtx.currentTime + 0.35);
    osc.connect(gain);
    gain.connect(demoAudioCtx.destination);
    osc.start();
    osc.stop(demoAudioCtx.currentTime + 0.35);
  } catch {
    // ignorar si el navegador bloquea AudioContext
  }
}

export async function preloadSongWithSettings(
  song: Song,
  settings: AppSettings
): Promise<void> {
  if (settings.audioEngine === 'youtube' && song.youtubeId) {
    await preloadYouTubeAudio(song.youtubeId);
  }
}

export async function playSongWithSettings(
  song: Song,
  settings: AppSettings,
  options?: {
    restart?: boolean;
    onPlaying?: () => void;
    onError?: (msg: string) => void;
  }
): Promise<void> {
  if (settings.audioEngine === 'spotify') {
    if (!song.spotifyId) {
      throw new Error('Esta canción no tiene enlace de Spotify.');
    }
    await playSpotifyTrack(song.spotifyId, settings.spotifyClientId);
    options?.onPlaying?.();
    return;
  }

  if (settings.audioEngine === 'youtube') {
    if (!song.youtubeId) {
      throw new Error('Esta canción no tiene enlace de YouTube.');
    }
    await playYouTubeAudio(song.youtubeId, options);
    return;
  }

  playDemoBeep();
  options?.onPlaying?.();
}

export async function stopPlaybackWithSettings(
  settings: AppSettings,
  clearBuffer = false
): Promise<void> {
  if (settings.audioEngine === 'spotify') {
    await pauseSpotifyPlayback(settings.spotifyClientId);
  } else if (settings.audioEngine === 'youtube') {
    if (clearBuffer) {
      resetYouTubeCue();
    } else {
      pauseYouTubeAudio();
    }
  }
}
