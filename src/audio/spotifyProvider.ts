import { MusicTag, Song } from '../types/game';
import {
  loadSpotifyAuth,
  saveSpotifyAuth,
  SpotifyAuthData,
} from '../storage/localStore';

const VERIFIER_KEY = 'cronobeat_spotify_pkce_verifier';
const SCOPES = [
  'user-modify-playback-state',
  'user-read-playback-state',
  'playlist-read-private',
].join(' ');

function randomString(length: number): string {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  const values = crypto.getRandomValues(new Uint8Array(length));
  return Array.from(values, (v) => chars[v % chars.length]).join('');
}

async function sha256Base64Url(plain: string): Promise<string> {
  const data = new TextEncoder().encode(plain);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return btoa(String.fromCharCode(...new Uint8Array(digest)))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

export function getSpotifyRedirectUri(): string {
  return `${window.location.origin}${window.location.pathname}`;
}

export async function startSpotifyLogin(clientId: string): Promise<void> {
  const verifier = randomString(64);
  localStorage.setItem(VERIFIER_KEY, verifier);
  const challenge = await sha256Base64Url(verifier);

  const params = new URLSearchParams({
    client_id: clientId.trim(),
    response_type: 'code',
    redirect_uri: getSpotifyRedirectUri(),
    code_challenge_method: 'S256',
    code_challenge: challenge,
    scope: SCOPES,
  });

  window.location.href = `https://accounts.spotify.com/authorize?${params.toString()}`;
}

export async function handleSpotifyCallbackIfPresent(
  clientId: string
): Promise<boolean> {
  const url = new URL(window.location.href);
  const code = url.searchParams.get('code');
  if (!code || !clientId.trim()) return false;

  const verifier = localStorage.getItem(VERIFIER_KEY);
  if (!verifier) return false;

  const body = new URLSearchParams({
    client_id: clientId.trim(),
    grant_type: 'authorization_code',
    code,
    redirect_uri: getSpotifyRedirectUri(),
    code_verifier: verifier,
  });

  const res = await fetch('https://accounts.spotify.com/api/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: body.toString(),
  });

  if (!res.ok) {
    throw new Error('No se pudo completar la autenticación con Spotify.');
  }

  const data = await res.json();
  const auth: SpotifyAuthData = {
    accessToken: data.access_token,
    expiresAt: Date.now() + (data.expires_in ?? 3600) * 1000 - 60_000,
    refreshToken: data.refresh_token,
  };
  saveSpotifyAuth(auth);
  localStorage.removeItem(VERIFIER_KEY);

  // Limpiar ?code= de la URL
  url.searchParams.delete('code');
  url.searchParams.delete('state');
  window.history.replaceState({}, document.title, url.toString());
  return true;
}

export async function getValidSpotifyToken(
  clientId: string
): Promise<string | null> {
  const auth = loadSpotifyAuth();
  if (!auth) return null;
  if (Date.now() < auth.expiresAt) return auth.accessToken;

  if (!auth.refreshToken || !clientId.trim()) {
    saveSpotifyAuth(null);
    return null;
  }

  const body = new URLSearchParams({
    client_id: clientId.trim(),
    grant_type: 'refresh_token',
    refresh_token: auth.refreshToken,
  });

  const res = await fetch('https://accounts.spotify.com/api/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: body.toString(),
  });

  if (!res.ok) {
    saveSpotifyAuth(null);
    return null;
  }

  const data = await res.json();
  const refreshed: SpotifyAuthData = {
    accessToken: data.access_token,
    expiresAt: Date.now() + (data.expires_in ?? 3600) * 1000 - 60_000,
    refreshToken: data.refresh_token ?? auth.refreshToken,
  };
  saveSpotifyAuth(refreshed);
  return refreshed.accessToken;
}

export async function playSpotifyTrack(
  spotifyId: string,
  clientId: string
): Promise<void> {
  const token = await getValidSpotifyToken(clientId);
  if (!token) {
    throw new Error('Inicia sesión con Spotify en Ajustes primero.');
  }

  const res = await fetch('https://api.spotify.com/v1/me/player/play', {
    method: 'PUT',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      uris: [`spotify:track:${spotifyId}`],
      position_ms: 0,
    }),
  });

  if (res.status === 404) {
    throw new Error(
      'No hay ningún dispositivo Spotify activo. Abre la app de Spotify en tu móvil, reproduce 1 segundo cualquier canción y vuelve aquí.'
    );
  }
  if (res.status === 403) {
    throw new Error(
      'Spotify requiere cuenta Premium para controlar la reproducción remota (o cambia a YouTube en Ajustes).'
    );
  }
  if (!res.ok && res.status !== 204) {
    throw new Error(`Error de Spotify (${res.status}).`);
  }
}

export async function pauseSpotifyPlayback(clientId: string): Promise<void> {
  const token = await getValidSpotifyToken(clientId);
  if (!token) return;
  await fetch('https://api.spotify.com/v1/me/player/pause', {
    method: 'PUT',
    headers: { Authorization: `Bearer ${token}` },
  }).catch(() => {});
}

export interface SpotifyPlaylistSummary {
  id: string;
  name: string;
  tracksTotal: number;
}

export async function fetchMySpotifyPlaylists(
  clientId: string
): Promise<SpotifyPlaylistSummary[]> {
  const token = await getValidSpotifyToken(clientId);
  if (!token) throw new Error('Debes conectar tu cuenta de Spotify en Ajustes.');

  const res = await fetch('https://api.spotify.com/v1/me/playlists?limit=30', {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) throw new Error(`Error al leer tus playlists (${res.status}).`);

  const data = await res.json();
  return (data.items ?? []).map((item: { id: string; name: string; tracks?: { total: number } }) => ({
    id: item.id,
    name: item.name,
    tracksTotal: item.tracks?.total ?? 0,
  }));
}

export async function importSpotifyPlaylistAsSongs(
  playlistId: string,
  clientId: string,
  assignedTags: MusicTag[]
): Promise<Song[]> {
  const token = await getValidSpotifyToken(clientId);
  if (!token) throw new Error('Debes conectar tu cuenta de Spotify en Ajustes.');

  const res = await fetch(
    `https://api.spotify.com/v1/playlists/${encodeURIComponent(playlistId)}/tracks?limit=100`,
    {
      headers: { Authorization: `Bearer ${token}` },
    }
  );
  if (!res.ok) {
    throw new Error(
      'No se pudieron importar las pistas. Recuerda que Spotify solo permite importar playlists de tu propia cuenta.'
    );
  }

  const data = await res.json();
  const songs: Song[] = [];

  for (const item of data.items ?? []) {
    const track = item.track;
    if (!track || !track.id || !track.name) continue;
    const releaseDate: string = track.album?.release_date ?? '';
    const year = Number(releaseDate.slice(0, 4));
    if (!Number.isFinite(year) || year < 1900) continue;

    const artist =
      Array.isArray(track.artists) && track.artists.length > 0
        ? track.artists.map((a: { name: string }) => a.name).join(', ')
        : 'Desconocido';

    songs.push({
      id: `sp-${track.id}`,
      title: track.name,
      artist,
      year,
      tags: assignedTags.length > 0 ? assignedTags : ['internacional'],
      spotifyId: track.id,
    });
  }

  return songs;
}

export function getSpotifyExternalUrl(spotifyId?: string): string | null {
  return spotifyId ? `https://open.spotify.com/track/${spotifyId}` : null;
}
