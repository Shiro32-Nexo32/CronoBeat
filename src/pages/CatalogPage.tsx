import { useState } from 'react';
import {
  ArrowLeft,
  Download,
  Plus,
  RotateCcw,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  ALL_MUSIC_TAGS,
  AppSettings,
  MUSIC_TAG_LABELS,
  MusicTag,
  Song,
} from '../types/game';
import {
  exportCatalogToJson,
  extractSpotifyId,
  extractYouTubeId,
  parseImportedSongs,
} from '../engine/catalogImport';
import {
  fetchMySpotifyPlaylists,
  importSpotifyPlaylistAsSongs,
  SpotifyPlaylistSummary,
} from '../audio/spotifyProvider';

interface CatalogPageProps {
  catalog: Song[];
  settings: AppSettings;
  onSaveCatalog: (next: Song[]) => void;
  onResetCatalog: () => void;
  onBack: () => void;
}

export function CatalogPage({
  catalog,
  settings,
  onSaveCatalog,
  onResetCatalog,
  onBack,
}: CatalogPageProps) {
  const [search, setSearch] = useState('');
  const [tab, setTab] = useState<'list' | 'add' | 'import' | 'spotify'>('list');

  // Formulario manual
  const [title, setTitle] = useState('');
  const [artist, setArtist] = useState('');
  const [year, setYear] = useState('2005');
  const [spotifyRaw, setSpotifyRaw] = useState('');
  const [youtubeRaw, setYoutubeRaw] = useState('');
  const [tags, setTags] = useState<MusicTag[]>(['espanolitos']);

  // Importador CSV/JSON
  const [importText, setImportText] = useState('');
  const [importFeedback, setImportFeedback] = useState<string | null>(null);

  // Importador Playlists Spotify
  const [playlists, setPlaylists] = useState<SpotifyPlaylistSummary[]>([]);
  const [spTags, setSpTags] = useState<MusicTag[]>(['rac105']);
  const [spStatus, setSpStatus] = useState<string | null>(null);

  const filtered = catalog.filter((s) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      s.title.toLowerCase().includes(q) ||
      s.artist.toLowerCase().includes(q) ||
      String(s.year).includes(q) ||
      s.tags.some((t) => MUSIC_TAG_LABELS[t].toLowerCase().includes(q))
    );
  });

  const handleAddManual = () => {
    const y = Number(year);
    if (!title.trim() || !artist.trim() || !Number.isFinite(y)) return;
    const newSong: Song = {
      id: `manual-${Date.now()}`,
      title: title.trim(),
      artist: artist.trim(),
      year: y,
      tags: tags.length > 0 ? tags : ['internacional'],
      spotifyId: extractSpotifyId(spotifyRaw),
      youtubeId: extractYouTubeId(youtubeRaw),
    };
    onSaveCatalog([newSong, ...catalog]);
    setTitle('');
    setArtist('');
    setSpotifyRaw('');
    setYoutubeRaw('');
    setTab('list');
  };

  const handleImportBulk = () => {
    const { songs, errors } = parseImportedSongs(importText);
    if (songs.length > 0) {
      onSaveCatalog([...songs, ...catalog]);
      setImportText('');
    }
    setImportFeedback(
      `Importadas ${songs.length} canciones.${
        errors.length > 0 ? ` Errores (${errors.length}): ${errors[0]}` : ''
      }`
    );
  };

  const handleExport = () => {
    const blob = new Blob([exportCatalogToJson(catalog)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'cronobeat-catalogo.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleLoadSpotifyPlaylists = async () => {
    setSpStatus('Cargando tus playlists de Spotify...');
    try {
      const list = await fetchMySpotifyPlaylists(settings.spotifyClientId);
      setPlaylists(list);
      setSpStatus(`Encontradas ${list.length} playlists.`);
    } catch (err) {
      setSpStatus(err instanceof Error ? err.message : 'Error con Spotify.');
    }
  };

  const handleImportPlaylist = async (pl: SpotifyPlaylistSummary) => {
    setSpStatus(`Importando "${pl.name}"...`);
    try {
      const imported = await importSpotifyPlaylistAsSongs(
        pl.id,
        settings.spotifyClientId,
        spTags
      );
      const existingIds = new Set(catalog.map((s) => s.spotifyId).filter(Boolean));
      const fresh = imported.filter((s) => !existingIds.has(s.spotifyId));
      onSaveCatalog([...fresh, ...catalog]);
      setSpStatus(
        `¡Añadidas ${fresh.length} canciones nuevas desde "${pl.name}"!`
      );
    } catch (err) {
      setSpStatus(err instanceof Error ? err.message : 'Error al importar.');
    }
  };

  return (
    <div className="col" style={{ gap: 12 }}>
      <div className="topbar">
        <button className="btn-sm" onClick={onBack}>
          <ArrowLeft size={16} /> Volver
        </button>
        <h1>Catálogo ({catalog.length})</h1>
        <button className="btn-sm" onClick={handleExport} title="Exportar JSON">
          <Download size={15} />
        </button>
      </div>

      <div className="row">
        <button
          className={`btn-sm ${tab === 'list' ? 'btn-primary' : ''}`}
          onClick={() => setTab('list')}
        >
          Lista
        </button>
        <button
          className={`btn-sm ${tab === 'add' ? 'btn-primary' : ''}`}
          onClick={() => setTab('add')}
        >
          <Plus size={14} /> Añadir
        </button>
        <button
          className={`btn-sm ${tab === 'import' ? 'btn-primary' : ''}`}
          onClick={() => setTab('import')}
        >
          <Upload size={14} /> CSV/JSON
        </button>
        <button
          className={`btn-sm ${tab === 'spotify' ? 'btn-spotify' : ''}`}
          onClick={() => setTab('spotify')}
        >
          Spotify Playlists
        </button>
      </div>

      {tab === 'list' && (
        <div className="col">
          <div className="row">
            <input
              type="text"
              placeholder="Buscar canción, artista, año o etiqueta..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <button
              className="btn-sm"
              onClick={onResetCatalog}
              title="Restaurar catálogo inicial"
            >
              <RotateCcw size={14} />
            </button>
          </div>
          {filtered.slice(0, 80).map((song) => (
            <div key={song.id} className="timeline-card">
              <span className="timeline-year">{song.year}</span>
              <div style={{ flex: 1 }}>
                <strong>{song.title}</strong>
                <div className="muted">{song.artist}</div>
                <div className="row" style={{ marginTop: 4 }}>
                  {song.tags.map((t) => (
                    <span key={t} className="badge">
                      {MUSIC_TAG_LABELS[t]}
                    </span>
                  ))}
                </div>
              </div>
              <button
                className="btn-danger btn-sm"
                onClick={() =>
                  onSaveCatalog(catalog.filter((s) => s.id !== song.id))
                }
              >
                <Trash2 size={14} />
              </button>
            </div>
          ))}
        </div>
      )}

      {tab === 'add' && (
        <div className="card">
          <h3>Añadir canción manualmente</h3>
          <label>
            Título
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </label>
          <label>
            Artista
            <input
              type="text"
              value={artist}
              onChange={(e) => setArtist(e.target.value)}
            />
          </label>
          <label>
            Año de lanzamiento
            <input
              type="number"
              value={year}
              onChange={(e) => setYear(e.target.value)}
            />
          </label>
          <label>
            Enlace o ID de Spotify (opcional)
            <input
              type="text"
              placeholder="https://open.spotify.com/track/..."
              value={spotifyRaw}
              onChange={(e) => setSpotifyRaw(e.target.value)}
            />
          </label>
          <label>
            Enlace o ID de YouTube (opcional)
            <input
              type="text"
              placeholder="https://youtu.be/..."
              value={youtubeRaw}
              onChange={(e) => setYoutubeRaw(e.target.value)}
            />
          </label>
          <div className="row">
            {ALL_MUSIC_TAGS.map((t) => (
              <button
                key={t}
                type="button"
                className={`chip ${tags.includes(t) ? 'active' : ''}`}
                onClick={() =>
                  setTags((prev) =>
                    prev.includes(t)
                      ? prev.filter((x) => x !== t)
                      : [...prev, t]
                  )
                }
              >
                {MUSIC_TAG_LABELS[t]}
              </button>
            ))}
          </div>
          <button className="btn-primary" onClick={handleAddManual}>
            Guardar canción
          </button>
        </div>
      )}

      {tab === 'import' && (
        <div className="card">
          <h3>Importar masivamente (CSV o JSON)</h3>
          <p className="muted">
            Pega líneas CSV con formato:
            <br />
            <code>titulo,artista,año,tags(con |),spotifyUrl,youtubeUrl</code>
          </p>
          <textarea
            rows={7}
            placeholder="Boig per tu,Sau,1990,rac105|rock,https://open.spotify.com/track/...,https://youtu.be/..."
            value={importText}
            onChange={(e) => setImportText(e.target.value)}
          />
          {importFeedback && <div className="badge badge-green">{importFeedback}</div>}
          <button className="btn-primary" onClick={handleImportBulk}>
            <Upload size={16} /> Importar canciones
          </button>
        </div>
      )}

      {tab === 'spotify' && (
        <div className="card">
          <h3>Importar tus playlists de Spotify</h3>
          <p className="muted">
            Conecta tu cuenta de Spotify en Ajustes, elige las etiquetas a
            asignar y carga tus playlists (hasta 100 canciones por playlist).
          </p>
          <div className="row">
            {ALL_MUSIC_TAGS.map((t) => (
              <button
                key={t}
                type="button"
                className={`chip ${spTags.includes(t) ? 'active' : ''}`}
                onClick={() =>
                  setSpTags((prev) =>
                    prev.includes(t)
                      ? prev.filter((x) => x !== t)
                      : [...prev, t]
                  )
                }
              >
                {MUSIC_TAG_LABELS[t]}
              </button>
            ))}
          </div>
          <button className="btn-spotify" onClick={handleLoadSpotifyPlaylists}>
            Cargar mis playlists de Spotify
          </button>
          {spStatus && <p className="muted">{spStatus}</p>}
          {playlists.map((pl) => (
            <div key={pl.id} className="row-between card-subtle">
              <div>
                <strong>{pl.name}</strong>
                <div className="muted">{pl.tracksTotal} canciones</div>
              </div>
              <button
                className="btn-sm btn-primary"
                onClick={() => handleImportPlaylist(pl)}
              >
                Importar
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
