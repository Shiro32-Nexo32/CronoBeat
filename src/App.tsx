import { useEffect, useState } from 'react';
import { Volume2, VolumeX } from 'lucide-react';
import {
  AppSettings,
  MatchConfig,
  Participant,
  PlayerProfile,
  Song,
} from './types/game';
import {
  loadCatalog,
  loadProfiles,
  loadSettings,
  resetCatalogToStarter,
  saveCatalog,
  saveProfiles,
  saveSettings,
} from './storage/localStore';
import { handleSpotifyCallbackIfPresent } from './audio/spotifyProvider';
import {
  getJazzMuted,
  setJazzMuted,
  startJazzAmbient,
  stopJazzAmbient,
} from './audio/jazzAmbient';
import { TutorialOverlay } from './components/TutorialOverlay';
import { HomePage } from './pages/HomePage';
import { ProfilesPage } from './pages/ProfilesPage';
import { MatchSetupPage } from './pages/MatchSetupPage';
import { GamePage } from './pages/GamePage';
import { CatalogPage } from './pages/CatalogPage';
import { SettingsPage } from './pages/SettingsPage';

type Route = 'home' | 'profiles' | 'setup' | 'game' | 'catalog' | 'settings';

export default function App() {
  const [route, setRoute] = useState<Route>('home');
  const [profiles, setProfiles] = useState<PlayerProfile[]>(() => loadProfiles());
  const [catalog, setCatalog] = useState<Song[]>(() => loadCatalog());
  const [settings, setSettings] = useState<AppSettings>(() => loadSettings());
  const [showTutorial, setShowTutorial] = useState(false);
  const [jazzMuted, setJazzMutedState] = useState(() => getJazzMuted());

  const [activeMatch, setActiveMatch] = useState<{
    participants: Omit<Participant, 'timeline' | 'tokens' | 'recentTags'>[];
    config: MatchConfig;
  } | null>(null);

  useEffect(() => {
    if (settings.spotifyClientId) {
      handleSpotifyCallbackIfPresent(settings.spotifyClientId)
        .then((handled) => {
          if (handled) setRoute('settings');
        })
        .catch(() => {});
    }
  }, [settings.spotifyClientId]);

  // Música Jazz tranquila de fondo en Home y Configurar Partida (se pausa al jugar o en Tutorial)
  const shouldPlayJazz = (route === 'home' || route === 'setup') && !showTutorial;

  useEffect(() => {
    if (!shouldPlayJazz) {
      stopJazzAmbient();
      return;
    }

    startJazzAmbient();
    const unlockOnGesture = () => {
      if (shouldPlayJazz) startJazzAmbient();
    };
    window.addEventListener('pointerdown', unlockOnGesture, { once: true });
    return () => {
      window.removeEventListener('pointerdown', unlockOnGesture);
    };
  }, [shouldPlayJazz]);

  const toggleJazzMute = () => {
    const next = !jazzMuted;
    setJazzMutedState(next);
    setJazzMuted(next);
    if (!next && shouldPlayJazz) startJazzAmbient();
  };

  const handleSaveProfiles = (next: PlayerProfile[]) => {
    setProfiles(next);
    saveProfiles(next);
  };

  const handleSaveCatalog = (next: Song[]) => {
    setCatalog(next);
    saveCatalog(next);
  };

  const handleResetCatalog = () => {
    setCatalog(resetCatalogToStarter());
  };

  const handleSaveSettings = (next: AppSettings) => {
    setSettings(next);
    saveSettings(next);
  };

  const handleStartMatch = (
    participants: Omit<Participant, 'timeline' | 'tokens' | 'recentTags'>[],
    config: MatchConfig
  ) => {
    stopJazzAmbient();
    setActiveMatch({ participants, config });
    setRoute('game');
  };

  return (
    <main className="app-shell">
      {shouldPlayJazz && (
        <div className="jazz-bar">
          <button
            className="btn-sm jazz-pill"
            onClick={toggleJazzMute}
            title={jazzMuted ? 'Activar Jazz de fondo' : 'Silenciar Jazz de fondo'}
          >
            {jazzMuted ? <VolumeX size={14} /> : <Volume2 size={14} color="#00f0ff" />}
            <span>{jazzMuted ? 'Jazz OFF' : 'Jazz ON'}</span>
          </button>
        </div>
      )}

      {route === 'home' && (
        <HomePage
          profilesCount={profiles.length}
          catalogCount={catalog.length}
          settings={settings}
          onNavigate={(r) => setRoute(r)}
          onStartTutorial={() => setShowTutorial(true)}
        />
      )}

      {route === 'profiles' && (
        <ProfilesPage
          profiles={profiles}
          onSaveProfiles={handleSaveProfiles}
          onBack={() => setRoute('home')}
        />
      )}

      {route === 'setup' && (
        <MatchSetupPage
          profiles={profiles}
          settings={settings}
          onStartMatch={handleStartMatch}
          onBack={() => setRoute('home')}
        />
      )}

      {route === 'game' && activeMatch && (
        <GamePage
          participants={activeMatch.participants}
          config={activeMatch.config}
          catalog={catalog}
          settings={settings}
          onExitGame={() => setRoute('home')}
        />
      )}

      {route === 'catalog' && (
        <CatalogPage
          catalog={catalog}
          settings={settings}
          onSaveCatalog={handleSaveCatalog}
          onResetCatalog={handleResetCatalog}
          onBack={() => setRoute('home')}
        />
      )}

      {route === 'settings' && (
        <SettingsPage
          settings={settings}
          onSaveSettings={handleSaveSettings}
          onBack={() => setRoute('home')}
        />
      )}

      {showTutorial && (
        <TutorialOverlay onClose={() => setShowTutorial(false)} />
      )}
    </main>
  );
}
