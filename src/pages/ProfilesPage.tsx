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
  const [ageGroup, setAgeGroup] = useState<PlayerProfile['ageGroup']>('adulto');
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
      ageGroup,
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

      <div className="card">
        <h3>Crear nuevo perfil</h3>
        <label>
          Nombre (ej. Manolo, Tía Rosa, Peque)
          <input
            type="text"
            placeholder="Nombre del jugador..."
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </label>

        <label>
          Franja de edad
          <select
            value={ageGroup}
            onChange={(e) =>
              setAgeGroup(e.target.value as PlayerProfile['ageGroup'])
            }
          >
            <option value="peque">Peque (infantil / Disney)</option>
            <option value="joven">Joven (15-30)</option>
            <option value="adulto">Adulto (30-60)</option>
            <option value="veterano">Veterano (60+)</option>
          </select>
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

        <button className="btn-primary" onClick={handleAdd} disabled={!name.trim()}>
          <Plus size={18} /> Guardar perfil
        </button>
      </div>

      <div className="col">
        <h3>Perfiles de familia y amigos</h3>
        {profiles.map((p) => (
          <div key={p.id} className="card">
            <div className="row-between">
              <div className="row">
                <User size={18} color="#38bdf8" />
                <strong>{p.name}</strong>
                <span className="badge">{p.ageGroup}</span>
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
    </div>
  );
}
