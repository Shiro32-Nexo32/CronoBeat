import { ArrowLeft, CheckCircle2, Download, LogIn, LogOut, RefreshCw } from 'lucide-react';
import { AppSettings, AudioEngineType } from '../types/game';
import {
  getSpotifyRedirectUri,
  startSpotifyLogin,
} from '../audio/spotifyProvider';
import { loadSpotifyAuth, saveSpotifyAuth } from '../storage/localStore';
import {
  checkForAppUpdate,
  installAppUpdate,
  UpdateInfo,
} from '../services/updater';
import { APP_VERSION } from '../version';
import { useState } from 'react';

interface SettingsPageProps {
  settings: AppSettings;
  onSaveSettings: (next: AppSettings) => void;
  onReplayIntro: () => void;
  onBack: () => void;
}

export function SettingsPage({
  settings,
  onSaveSettings,
  onReplayIntro,
  onBack,
}: SettingsPageProps) {
  const [spotifyConnected, setSpotifyConnected] = useState(
    () => Boolean(loadSpotifyAuth()?.accessToken)
  );
  const [checkingUpdate, setCheckingUpdate] = useState(false);
  const [updateMsg, setUpdateMsg] = useState<string | null>(null);
  const [foundUpdate, setFoundUpdate] = useState<UpdateInfo | null>(null);
  const [installProgress, setInstallProgress] = useState<number | null>(null);

  const handleInstallNow = async (url: string) => {
    setInstallProgress(0);
    setUpdateMsg('Descargando actualización...');
    try {
      await installAppUpdate(url, (pct) => {
        setInstallProgress(pct);
        setUpdateMsg(
          pct >= 100
            ? 'Abriendo instalador de Android para actualizar encima...'
            : `Descargando actualización: ${pct}%`
        );
      });
    } catch (err) {
      setInstallProgress(null);
      setUpdateMsg(
        err instanceof Error ? err.message : 'Error al instalar la actualización.'
      );
    }
  };

  const handleCheckUpdate = async () => {
    setCheckingUpdate(true);
    setUpdateMsg(null);
    const info = await checkForAppUpdate();
    setCheckingUpdate(false);
    if (!info) {
      setUpdateMsg('No se pudo comprobar ahora mismo (revisa tu conexión).');
      return;
    }
    setFoundUpdate(info);
    setUpdateMsg(
      info.hasUpdate
        ? `¡Nueva versión v${info.latestVersion} disponible!`
        : `Ya tienes la última versión (v${APP_VERSION}).`
    );
  };

  const update = (patch: Partial<AppSettings>) => {
    onSaveSettings({ ...settings, ...patch });
  };

  const handleDisconnectSpotify = () => {
    saveSpotifyAuth(null);
    setSpotifyConnected(false);
  };

  return (
    <div className="col" style={{ gap: 14 }}>
      <div className="topbar">
        <button className="btn-sm" onClick={onBack}>
          <ArrowLeft size={16} /> Volver
        </button>
        <h1>Ajustes</h1>
        <span />
      </div>

      {/* 1. Cómo reproducir y escuchar */}
      <div className="card">
        <h3>Cómo se reproducen las canciones</h3>
        <label>
          Modo de escucha
          <select
            value={settings.useFaceDownSensor ? 'sensor' : 'button'}
            onChange={(e) =>
              update({ useFaceDownSensor: e.target.value === 'sensor' })
            }
          >
            <option value="button">
              Solo botón Reproducir (recomendado, más estable)
            </option>
            <option value="sensor">
              Girar el móvil boca abajo sobre la mesa (experimental)
            </option>
          </select>
        </label>

        <div className="grid-2">
          <label>
            Escuchas por turno
            <input
              type="number"
              min={1}
              max={5}
              value={settings.maxListens}
              onChange={(e) =>
                update({ maxListens: Math.max(1, Number(e.target.value) || 2) })
              }
            />
          </label>

          <label>
            Duración de cada escucha
            <select
              value={settings.clipDurationSec}
              onChange={(e) =>
                update({ clipDurationSec: Number(e.target.value) })
              }
            >
              <option value={30}>30 segundos</option>
              <option value={45}>45 segundos</option>
              <option value={60}>60 segundos</option>
              <option value={0}>Sin límite de tiempo</option>
            </select>
          </label>
        </div>

        <label>
          De dónde sale la música
          <select
            value={settings.audioEngine}
            onChange={(e) =>
              update({ audioEngine: e.target.value as AudioEngineType })
            }
          >
            <option value="youtube">
              YouTube (recomendado, gratis y sin cuenta)
            </option>
            <option value="demo">
              Modo sin música (solo sonidos de prueba)
            </option>
            <option value="spotify">
              Spotify Premium (requiere configurar cuenta abajo)
            </option>
          </select>
        </label>
      </div>

      {/* 2. Actualizaciones */}
      <div className="card">
        <div className="row-between">
          <h3>Actualizaciones</h3>
          <span className="badge badge-cyan">v{APP_VERSION}</span>
        </div>
        <p className="muted">
          La app comprueba sola al abrirse si hay una nueva versión para
          descargarla sin perder tus perfiles ni tu partida.
        </p>
        <div className="row">
          <button
            className="btn-sm"
            disabled={checkingUpdate}
            onClick={() => void handleCheckUpdate()}
          >
            <RefreshCw size={14} />{' '}
            {checkingUpdate ? 'Comprobando...' : 'Buscar actualizaciones'}
          </button>
          <button
            className="btn-sm"
            onClick={onReplayIntro}
          >
            Ver animación de inicio
          </button>
          {foundUpdate?.hasUpdate && (
            <button
              className="btn-primary btn-sm"
              disabled={installProgress !== null && installProgress < 100}
              onClick={() => void handleInstallNow(foundUpdate.downloadUrl)}
            >
              <Download size={14} />{' '}
              {installProgress !== null && installProgress < 100
                ? `${installProgress}%`
                : `Actualizar a v${foundUpdate.latestVersion}`}
            </button>
          )}
        </div>
        {updateMsg && <span className="muted">{updateMsg}</span>}
      </div>

      {/* 3. Spotify al final del todo, plegado y en lenguaje normal */}
      <details className="card">
        <summary style={{ cursor: 'pointer', fontWeight: 700, fontSize: '0.95rem' }}>
          Opción avanzada: usar Spotify Premium
        </summary>
        <div className="col" style={{ marginTop: 12 }}>
          <p className="muted">
            Solo hace falta si prefieres usar tu propia cuenta de Spotify Premium
            en lugar de YouTube. Crea una app gratuita en{' '}
            <strong>developer.spotify.com</strong>, añade esta dirección de
            enlace y pega abajo tu código de aplicación:
          </p>
          <div
            className="card-subtle"
            style={{ fontSize: '0.78rem', wordBreak: 'break-all' }}
          >
            {getSpotifyRedirectUri()}
          </div>

          <label>
            Código de aplicación de Spotify
            <input
              type="text"
              placeholder="Pega aquí tu código..."
              value={settings.spotifyClientId}
              onChange={(e) => update({ spotifyClientId: e.target.value })}
            />
          </label>

          {spotifyConnected ? (
            <div className="row-between">
              <span className="badge badge-green">
                <CheckCircle2 size={14} /> Spotify conectado
              </span>
              <button
                className="btn-danger btn-sm"
                onClick={handleDisconnectSpotify}
              >
                <LogOut size={14} /> Desconectar
              </button>
            </div>
          ) : (
            <button
              className="btn-spotify"
              disabled={!settings.spotifyClientId.trim()}
              onClick={() => void startSpotifyLogin(settings.spotifyClientId)}
            >
              <LogIn size={16} /> Conectar mi cuenta de Spotify
            </button>
          )}
        </div>
      </details>
    </div>
  );
}
