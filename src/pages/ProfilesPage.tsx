import { useState } from 'react';
import { ArrowLeft, Plus, Trash2, User } from 'lucide-react';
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
  const [favoriteTags, setFavoriteTags] = useState<MusicTag[]>(['rock']);
  const [favoriteDecades, setFavoriteDecades] = useState<number[]>([1990, 2000]);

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
    const newProfile: PlayerProfile = {
      id: `prof-${Date.now()}`,
      name: name.trim(),
      favoriteTags: favoriteTags.length > 0 ? favoriteTags : ['internacional'],
      favoriteDecades,
    };
    onSaveProfiles([...profiles, newProfile]);
    setName('');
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
          <span className="muted">Décadas favoritas:</span>
          <div className="row">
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
                {p.favoriteTags.map((t) => (
                  <span key={t} className="badge">
                    {MUSIC_TAG_LABELS[t]}
                  </span>
                ))}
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
