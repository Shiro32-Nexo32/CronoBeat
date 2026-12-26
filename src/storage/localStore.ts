import { AppSettings, DEFAULT_SETTINGS, PlayerProfile, Song } from '../types/game';
import { STARTER_CATALOG } from '../data/starterCatalog';

const KEYS = {
  PROFILES: 'cronobeat_profiles_v2',
  CATALOG: 'cronobeat_catalog_v3',
  SETTINGS: 'hitster_familiar_settings_v1',
  SPOTIFY_AUTH: 'hitster_familiar_spotify_auth_v1',
};

const DEFAULT_PROFILES: PlayerProfile[] = [];

function safeRead<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function safeWrite<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignorar cuota llena en modo privado
  }
}

export function loadProfiles(): PlayerProfile[] {
  return safeRead<PlayerProfile[]>(KEYS.PROFILES, DEFAULT_PROFILES);
}

export function saveProfiles(profiles: PlayerProfile[]): void {
  safeWrite(KEYS.PROFILES, profiles);
}

export function loadCatalog(): Song[] {
  const saved = safeRead<Song[] | null>(KEYS.CATALOG, null);
  if (!saved || saved.length === 0) {
    return STARTER_CATALOG;
  }
  return saved;
}

export function saveCatalog(songs: Song[]): void {
  safeWrite(KEYS.CATALOG, songs);
}

export function resetCatalogToStarter(): Song[] {
  saveCatalog(STARTER_CATALOG);
  return STARTER_CATALOG;
}

export function loadSettings(): AppSettings {
  return {
    ...DEFAULT_SETTINGS,
    ...safeRead<Partial<AppSettings>>(KEYS.SETTINGS, {}),
  };
}

export function saveSettings(settings: AppSettings): void {
  safeWrite(KEYS.SETTINGS, settings);
}

export interface SpotifyAuthData {
  accessToken: string;
  expiresAt: number;
  refreshToken?: string;
}

export function loadSpotifyAuth(): SpotifyAuthData | null {
  return safeRead<SpotifyAuthData | null>(KEYS.SPOTIFY_AUTH, null);
}

export function saveSpotifyAuth(auth: SpotifyAuthData | null): void {
  if (!auth) {
    localStorage.removeItem(KEYS.SPOTIFY_AUTH);
  } else {
    safeWrite(KEYS.SPOTIFY_AUTH, auth);
  }
}
