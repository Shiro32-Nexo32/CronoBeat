import { ArrowLeft, CheckCircle2, Download, LogIn, LogOut, RefreshCw } from 'lucide-react';
import { AppSettings, AudioEngineType } from '../types/game';
import {
  getSpotifyRedirectUri,
  startSpotifyLogin,
} from '../audio/spotifyProvider';
import { loadSpotifyAuth, saveSpotifyAuth } from '../storage/localStore';
import {
  checkForAppUpdate,
  triggerAppUpdateDownload,
  UpdateInfo,
} from '../services/updater';
import { APP_VERSION } from '../version';
import { useState } from 'react';

interface SettingsPageProps {
  settings: AppSettings;
  onSaveSettings: (next: AppSettings) => void;
  onBack: () => void;
}

export function SettingsPage({
  settings,
  onSaveSettings,
  onBack,
}: SettingsPageProps) {
  const [spotifyConnected, setSpotifyConnected] = useState(
    () => Boolean(loadSpotifyAuth()?.accessToken)
  );
  const [checkingUpdate, setCheckingUpdate] = useState(false);
  const [updateMsg, setUpdateMsg] = useState<string | null>(null);
  const [foundUpdate, setFoundUpdate] = useState<UpdateInfo | null>(null);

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

      <div className="card">
        <h3>Motor de reproducción legal</h3>
        <label>
          ¿Dónde se reproduce la música?
          <select
            value={settings.audioEngine}
            onChange={(e) =>
              update({ audioEngine: e.target.value as AudioEngineType })
            }
          >
            <option value="youtube">
              YouTube (Audio oculto sin login, gratis)
            </option>
            <option value="spotify">
              Spotify Premium (Controla tu app de Spotify en 2º plano)
            </option>
            <option value="demo">
              Modo Demo (Sonido de prueba offline sin cuentas)
            </option>
          </select>
        </label>
      </div>

      <div className="card">
        <h3>Conexión con Spotify (OAuth PKCE, coste 0)</h3>
        <p className="muted">
          Crea gratis una app personal en <code>developer.spotify.com</code>,
          añade esta Redirect URI exacta y pega tu Client ID aquí:
        </p>
        <div className="card-subtle" style={{ fontSize: '0.8rem', wordBreak: 'break-all' }}>
          {getSpotifyRedirectUri()}
        </div>

        <label>
          Spotify Client ID
          <input
            type="text"
            placeholder="Ej. a1b2c3d4e5f6..."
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
            <LogIn size={16} /> Conectar cuenta de Spotify
          </button>
        )}
      </div>

      <div className="card">
        <h3>Sensor y escuchas</h3>

        <label style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <input
            type="checkbox"
            checked={settings.useFaceDownSensor}
            onChange={(e) => update({ useFaceDownSensor: e.target.checked })}
          />
          <span style={{ color: '#f1f5f9' }}>
            Activar sensor "móvil boca abajo" para reproducir
          </span>
        </label>

        <div className="grid-2">
          <label>
            Escuchas por defecto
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
            Duración del clip (seg)
            <select
              value={settings.clipDurationSec}
              onChange={(e) =>
                update({ clipDurationSec: Number(e.target.value) })
              }
            >
              <option value={30}>30 segundos</option>
              <option value={45}>45 segundos</option>
              <option value={60}>60 segundos</option>
              <option value={0}>Canción completa</option>
            </select>
          </label>
        </div>
      </div>
      <div className="card">
        <div className="row-between">
          <h3>Actualizaciones</h3>
          <span className="badge badge-cyan">v{APP_VERSION}</span>
        </div>
        <p className="muted">
          CronoBeat comprueba automáticamente al abrirse si has publicado una
          nueva versión en GitHub.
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
          {foundUpdate?.hasUpdate && (
            <button
              className="btn-primary btn-sm"
              onClick={() => triggerAppUpdateDownload(foundUpdate.downloadUrl)}
            >
              <Download size={14} /> Actualizar a v{foundUpdate.latestVersion}
            </button>
          )}
        </div>
        {updateMsg && <span className="muted">{updateMsg}</span>}
      </div>
    </div>
  );
}
