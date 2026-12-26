import { useState } from 'react';
import { ArrowLeft, CheckCircle2, Plus, Sparkles, Trash2, User } from 'lucide-react';
import {
  ALL_MUSIC_TAGS,
  DECADES,
  MUSIC_TAG_LABELS,
  MusicTag,
  PlayerProfile,
} from '../types/game';

interface ProfilesPageProps {
  profiles: PlayerProfile[];
  onSaveProfiles: (next: PlayerProfile[]) => void;
  onBack: () => void;
}

export function ProfilesPage({
  profiles,
  onSaveProfiles,
  onBack,
}: ProfilesPageProps) {
  const [name, setName] = useState('');
  const [favoriteTags, setFavoriteTags] = useState<MusicTag[]>([]);
  const [favoriteDecades, setFavoriteDecades] = useState<number[]>([]);
  const [savedToast, setSavedToast] = useState<string | null>(null);

  const allTagsSelected = favoriteTags.length === ALL_MUSIC_TAGS.length;
  const allDecadesSelected = favoriteDecades.length === DECADES.length;

  const toggleAllTags = () => {
    setFavoriteTags(allTagsSelected ? [] : [...ALL_MUSIC_TAGS]);
  };

  const toggleAllDecades = () => {
    setFavoriteDecades(allDecadesSelected ? [] : [...DECADES]);
  };

  const toggleTag = (tag: MusicTag) => {
    setFavoriteTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  };

  const toggleDecade = (dec: number) => {
    setFavoriteDecades((prev) =>
      prev.includes(dec) ? prev.filter((d) => d !== dec) : [...prev, dec]
    );
  };

  const handleAdd = () => {
    if (!name.trim()) return;
    const savedName = name.trim();
    const newProfile: PlayerProfile = {
      id: `prof-${Date.now()}`,
      name: savedName,
      favoriteTags: favoriteTags.length > 0 ? favoriteTags : [...ALL_MUSIC_TAGS],
      favoriteDecades,
    };
    onSaveProfiles([...profiles, newProfile]);

    // Reseteo limpio para el siguiente jugador al que se le pase el móvil
    setName('');
    setFavoriteTags([]);
    setFavoriteDecades([]);
    setSavedToast(`¡Perfil "${savedName}" guardado! Listo para el siguiente.`);
    window.setTimeout(() => setSavedToast(null), 3000);
  };

  const handleDelete = (id: string) => {
    onSaveProfiles(profiles.filter((p) => p.id !== id));
  };

  return (
    <div className="col" style={{ gap: 14 }}>
      <div className="topbar">
        <button className="btn-sm" onClick={onBack}>
          <ArrowLeft size={16} /> Volver
        </button>
        <h1>Perfiles Guardados</h1>
        <span className="badge">{profiles.length}</span>
      </div>

      {profiles.length === 0 && (
        <div
          className="card-subtle"
          style={{
            borderColor: 'rgba(0, 240, 255, 0.55)',
            textAlign: 'center',
            color: '#cffafe',
          }}
        >
          <strong>Antes de comenzar, crea los perfiles de quienes jugarán.</strong>
          <div className="muted" style={{ marginTop: 4 }}>
            Se quedarán guardados en el móvil para todas las partidas.
          </div>
        </div>
      )}

      {savedToast && (
        <div
          className="card-subtle row"
          style={{ borderColor: '#22c55e', color: '#bbf7d0' }}
        >
          <CheckCircle2 size={18} />
          <strong>{savedToast}</strong>
        </div>
      )}

      <div className="card">
        <h3>Crear nuevo perfil</h3>
        <label>
          Nombre del jugador
          <input
            type="text"
            placeholder="Ej. Manolo, Laura, Leo..."
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </label>

        <div className="col">
          <span className="muted">Estilos musicales favoritos:</span>
          <div className="row">
            <button
              type="button"
              className={`chip ${allTagsSelected ? 'active' : ''}`}
              style={{ borderColor: '#fbbf24' }}
              onClick={toggleAllTags}
            >
              <Sparkles size={13} /> TODOS
            </button>
            {ALL_MUSIC_TAGS.map((tag) => (
              <button
                key={tag}
                type="button"
                className={`chip ${favoriteTags.includes(tag) ? 'active' : ''}`}
                onClick={() => toggleTag(tag)}
              >
                {MUSIC_TAG_LABELS[tag]}
              </button>
            ))}
          </div>
        </div>

        <div className="col">
          <span className="muted">Décadas favoritas (opcional):</span>
          <div className="row">
            <button
              type="button"
              className={`chip ${allDecadesSelected ? 'active' : ''}`}
              style={{ borderColor: '#fbbf24' }}
              onClick={toggleAllDecades}
            >
              <Sparkles size={13} /> TODAS
            </button>
            {DECADES.map((dec) => (
              <button
                key={dec}
                type="button"
                className={`chip ${favoriteDecades.includes(dec) ? 'active' : ''}`}
                onClick={() => toggleDecade(dec)}
              >
                {dec}s
              </button>
            ))}
          </div>
        </div>

        <button
          className="btn-primary btn-pill"
          onClick={handleAdd}
          disabled={!name.trim()}
        >
          <Plus size={18} /> Guardar perfil
        </button>
      </div>

      {profiles.length > 0 && (
        <div className="col">
          <h3>Perfiles creados</h3>
          {profiles.map((p) => (
            <div key={p.id} className="card">
              <div className="row-between">
                <div className="row">
                  <User size={18} color="#00f0ff" />
                  <strong>{p.name}</strong>
                </div>
                <button
                  className="btn-danger btn-sm"
                  onClick={() => handleDelete(p.id)}
                  title="Eliminar perfil"
                >
                  <Trash2 size={14} />
                </button>
              </div>
              <div className="row">
                {p.favoriteTags.length === ALL_MUSIC_TAGS.length ? (
                  <span className="badge badge-cyan">✨ TODOS los estilos</span>
                ) : (
                  p.favoriteTags.map((t) => (
                    <span key={t} className="badge">
                      {MUSIC_TAG_LABELS[t]}
                    </span>
                  ))
                )}
                {p.favoriteDecades.map((d) => (
                  <span key={d} className="badge badge-gold">
                    {d}s
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
