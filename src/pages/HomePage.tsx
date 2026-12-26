import { GraduationCap, Library, Play, RotateCcw, Settings, Users } from 'lucide-react';
import { AppSettings, GameState } from '../types/game';
import { CronoBeatLogo, HomeHeroVinyl } from '../components/NeonArtwork';

interface HomePageProps {
  profilesCount: number;
  catalogCount: number;
  settings: AppSettings;
  savedGame: GameState | null;
  onContinueGame: () => void;
  onNavigate: (page: 'setup' | 'profiles' | 'catalog' | 'settings') => void;
  onStartTutorial: () => void;
}

export function HomePage({
  profilesCount,
  catalogCount,
  settings,
  savedGame,
  onContinueGame,
  onNavigate,
  onStartTutorial,
}: HomePageProps) {
  const engineLabel =
    settings.audioEngine === 'spotify'
      ? 'Spotify (2º plano)'
      : settings.audioEngine === 'youtube'
        ? 'YouTube (Audio oculto)'
        : 'Sin música';

  const savedActiveName =
    savedGame?.participants[savedGame.activeIndex]?.name ?? '';

  return (
    <div className="home-screen">
      <div className="home-hero">
        <HomeHeroVinyl />
        <CronoBeatLogo size="hero" />
        <p className="home-subtitle">Música en familia · 1 solo móvil</p>
      </div>

      <div className="home-status-row">
        <span className="home-status-pill">
          <span className="status-dot status-dot-cyan" />
          {engineLabel}
        </span>
        <span className="home-status-pill">
          <span className="status-dot status-dot-violet" />
          {settings.useFaceDownSensor ? 'Giro mesa ON' : 'Botón Reproducir'}
        </span>
      </div>

      {savedGame && (
        <button
          className="btn-success btn-pill btn-lg"
          onClick={onContinueGame}
        >
          <RotateCcw size={20} />
          CONTINUAR PARTIDA (Turno #{savedGame.turnNumber} · {savedActiveName})
        </button>
      )}

      <button
        className="home-cta-btn"
        onClick={() => onNavigate(profilesCount === 0 ? 'profiles' : 'setup')}
      >
        <Play size={22} fill="currentColor" />{' '}
        {profilesCount === 0 ? 'CREAR PERFILES PARA JUGAR' : 'NUEVA PARTIDA'}
      </button>

      {profilesCount === 0 && (
        <div
          className="card-subtle"
          style={{
            borderColor: 'rgba(0, 240, 255, 0.55)',
            textAlign: 'center',
            color: '#cffafe',
            fontSize: '0.88rem',
          }}
        >
          Antes de comenzar, crea los perfiles de quienes jugarán en{' '}
          <strong>Perfiles</strong>.
        </div>
      )}

      <div className="grid-2">
        <button
          className="home-tile home-tile-cyan"
          onClick={() => onNavigate('profiles')}
        >
          <Users size={30} color="#00f0ff" strokeWidth={1.8} />
          <span>Perfiles ({profilesCount})</span>
        </button>

        <button
          className="home-tile home-tile-pink"
          onClick={() => onNavigate('catalog')}
        >
          <Library size={30} color="#ff2e93" strokeWidth={1.8} />
          <span>Catálogo ({catalogCount})</span>
        </button>
      </div>

      <div className="grid-2">
        <button
          className="home-settings-bar"
          style={{ borderColor: 'rgba(0, 240, 255, 0.5)' }}
          onClick={onStartTutorial}
        >
          <GraduationCap size={20} color="#00f0ff" />
          <span>Tutorial (Voz)</span>
        </button>

        <button
          className="home-settings-bar"
          onClick={() => onNavigate('settings')}
        >
          <Settings size={20} color="#fbbf24" />
          <span>Ajustes</span>
        </button>
      </div>
    </div>
  );
}
