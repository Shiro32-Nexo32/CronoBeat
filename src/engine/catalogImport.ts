import { ALL_MUSIC_TAGS, MusicTag, Song } from '../types/game';

/**
 * Importa canciones desde texto CSV o JSON.
 * Formato CSV soportado (cabecera opcional):
 * title,artist,year,tags,spotifyId,youtubeId
 * donde `tags` usa `|` o `;` como separador (ej: rock|rac105).
 */
export function parseImportedSongs(rawText: string): {
  songs: Song[];
  errors: string[];
} {
  const trimmed = rawText.trim();
  if (!trimmed) return { songs: [], errors: ['El texto está vacío.'] };

  // Intentar JSON primero
  if (trimmed.startsWith('[') || trimmed.startsWith('{')) {
    try {
      const parsed = JSON.parse(trimmed);
      const list = Array.isArray(parsed) ? parsed : [parsed];
      const songs: Song[] = [];
      const errors: string[] = [];

      list.forEach((item, idx) => {
        if (!item || typeof item !== 'object') {
          errors.push(`Elemento #${idx + 1} inválido.`);
          return;
        }
        const title = String(item.title ?? '').trim();
        const artist = String(item.artist ?? '').trim();
        const year = Number(item.year);
        if (!title || !artist || !Number.isFinite(year) || year < 1900 || year > 2100) {
          errors.push(`Fila #${idx + 1}: falta título, artista o año válido.`);
          return;
        }
        const rawTags: string[] = Array.isArray(item.tags)
          ? item.tags.map(String)
          : typeof item.tags === 'string'
            ? item.tags.split(/[|;]/).map((t: string) => t.trim())
            : ['internacional'];

        const validTags = rawTags.filter((t): t is MusicTag =>
          (ALL_MUSIC_TAGS as string[]).includes(t)
        );

        songs.push({
          id: item.id ? String(item.id) : `imp-${Date.now()}-${idx}`,
          title,
          artist,
          year: Math.round(year),
          tags: validTags.length > 0 ? validTags : ['internacional'],
          spotifyId: extractSpotifyId(item.spotifyId ?? item.spotifyUrl),
          youtubeId: extractYouTubeId(item.youtubeId ?? item.youtubeUrl),
        });
      });

      return { songs, errors };
    } catch {
      return { songs: [], errors: ['JSON mal formado.'] };
    }
  }

  // Parseo CSV
  const lines = trimmed.split(/\r?\n/).filter((l) => l.trim().length > 0);
  const songs: Song[] = [];
  const errors: string[] = [];

  lines.forEach((line, idx) => {
    const parts = line.split(',').map((p) => p.trim());
    if (idx === 0 && parts[0].toLowerCase() === 'title') return; // cabecera

    const [title, artist, yearStr, tagsStr = 'internacional', spotifyRaw, youtubeRaw] = parts;
    const year = Number(yearStr);

    if (!title || !artist || !Number.isFinite(year) || year < 1900 || year > 2100) {
      errors.push(`Línea ${idx + 1}: formato inválido (esperado: titulo,artista,año,tags,spotifyId,youtubeId).`);
      return;
    }

    const validTags = tagsStr
      .split(/[|;]/)
      .map((t) => t.trim())
      .filter((t): t is MusicTag => (ALL_MUSIC_TAGS as string[]).includes(t));

    songs.push({
      id: `csv-${Date.now()}-${idx}`,
      title,
      artist,
      year: Math.round(year),
      tags: validTags.length > 0 ? validTags : ['internacional'],
      spotifyId: extractSpotifyId(spotifyRaw),
      youtubeId: extractYouTubeId(youtubeRaw),
    });
  });

  return { songs, errors };
}

export function extractSpotifyId(input?: string): string | undefined {
  if (!input) return undefined;
  const clean = String(input).trim();
  if (!clean) return undefined;
  const urlMatch = clean.match(/track\/([a-zA-Z0-9]{10,})/);
  if (urlMatch) return urlMatch[1];
  const uriMatch = clean.match(/spotify:track:([a-zA-Z0-9]{10,})/);
  if (uriMatch) return uriMatch[1];
  return clean;
}

export function extractYouTubeId(input?: string): string | undefined {
  if (!input) return undefined;
  const clean = String(input).trim();
  if (!clean) return undefined;
  const watchMatch = clean.match(/[?&]v=([a-zA-Z0-9_-]{11})/);
  if (watchMatch) return watchMatch[1];
  const shortMatch = clean.match(/youtu\.be\/([a-zA-Z0-9_-]{11})/);
  if (shortMatch) return shortMatch[1];
  return clean;
}

export function exportCatalogToJson(songs: Song[]): string {
  return JSON.stringify(songs, null, 2);
}
