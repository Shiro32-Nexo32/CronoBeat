import { useEffect, useState } from 'react';
import { Download, Volume2, VolumeX, X } from 'lucide-react';
import {
  AppSettings,
  GameState,
  MatchConfig,
  Participant,
  PlayerProfile,
  Song,
} from './types/game';
import {
  clearActiveGame,
  loadActiveGame,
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
import {
  checkForAppUpdate,
  installAppUpdate,
  UpdateInfo,
} from './services/updater';
import { TutorialOverlay } from './components/TutorialOverlay';
import { SplashIntro } from './components/SplashIntro';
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
  const [showSplash, setShowSplash] = useState(true);
  const [showTutorial, setShowTutorial] = useState(false);
  const [jazzMuted, setJazzMutedState] = useState(() => getJazzMuted());
  const [updateInfo, setUpdateInfo] = useState<UpdateInfo | null>(null);
  const [updateDismissed, setUpdateDismissed] = useState(false);
  const [updateProgress, setUpdateProgress] = useState<number | null>(null);
  const [updateError, setUpdateError] = useState<string | null>(null);

  const handleInstallUpdate = async (url: string) => {
    setUpdateError(null);
    setUpdateProgress(0);
    try {
      await installAppUpdate(url, (pct) => setUpdateProgress(pct));
    } catch (err) {
      setUpdateError(
        err instanceof Error ? err.message : 'No se pudo descargar la actualización.'
      );
      setUpdateProgress(null);
    }
  };

  useEffect(() => {
    checkForAppUpdate().then((info) => {
      if (info?.hasUpdate) setUpdateInfo(info);
    });
  }, []);

  const [savedGame, setSavedGame] = useState<GameState | null>(() =>
    loadActiveGame()
  );
  const [resumedGame, setResumedGame] = useState<GameState | null>(null);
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
  const shouldPlayJazz = (route === 'home' || route === 'setup') && !showTutorial && !showSplash;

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
    clearActiveGame();
    setSavedGame(null);
    setResumedGame(null);
    setActiveMatch({ participants, config });
    setRoute('game');
  };

  const handleContinueMatch = () => {
    const existing = loadActiveGame();
    if (!existing) {
      setSavedGame(null);
      return;
    }
    stopJazzAmbient();
    setResumedGame(existing);
    setActiveMatch({
      participants: existing.participants.map(({ id, name, members }) => ({
        id,
        name,
        members,
      })),
      config: existing.config,
    });
    setRoute('game');
  };

  const handleExitGame = (cancelled: boolean) => {
    if (cancelled) {
      clearActiveGame();
      setSavedGame(null);
    } else {
      setSavedGame(loadActiveGame());
    }
    setResumedGame(null);
    setActiveMatch(null);
    setRoute('home');
  };

  return (
    <main className="app-shell">
      {updateInfo?.hasUpdate && !updateDismissed && (
        <div className="update-banner" role="status">
          <div className="col" style={{ gap: 2, flex: 1 }}>
            <strong>🚀 Nueva actualización v{updateInfo.latestVersion}</strong>
            <span className="muted" style={{ fontSize: '0.78rem' }}>
              {updateError
                ? updateError
                : updateProgress !== null
                  ? updateProgress >= 100
                    ? 'Abriendo instalador para actualizar encima...'
                    : `Descargando actualización: ${updateProgress}%`
                  : 'Se instala encima sin perder tus perfiles'}
            </span>
          </div>
          <button
            className="btn-primary btn-sm"
            disabled={updateProgress !== null && updateProgress < 100}
            onClick={() => void handleInstallUpdate(updateInfo.downloadUrl)}
          >
            <Download size={14} />{' '}
            {updateProgress !== null && updateProgress < 100
              ? `${updateProgress}%`
              : 'Actualizar'}
          </button>
          <button
            className="btn-sm"
            onClick={() => setUpdateDismissed(true)}
            aria-label="Cerrar aviso"
          >
            <X size={14} />
          </button>
        </div>
      )}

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
          savedGame={savedGame}
          onContinueGame={handleContinueMatch}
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
          resumedState={resumedGame}
          onExitGame={handleExitGame}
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
          onReplayIntro={() => setShowSplash(true)}
          onBack={() => setRoute('home')}
        />
      )}

      {showTutorial && (
        <TutorialOverlay onClose={() => setShowTutorial(false)} />
      )}

      {showSplash && (
        <SplashIntro onFinish={() => setShowSplash(false)} />
      )}
    </main>
  );
}
