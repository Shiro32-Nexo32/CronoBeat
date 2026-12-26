import { useState } from 'react';
import { ArrowLeft, Play, Plus, Trash2, Users } from 'lucide-react';
import {
  AppSettings,
  DEFAULT_MATCH_CONFIG,
  MatchConfig,
  Participant,
  PlayerProfile,
  SelectionMode,
} from '../types/game';

interface DraftParticipant {
  id: string;
  name: string;
  customName: boolean;
  memberIds: string[];
}

interface MatchSetupPageProps {
  profiles: PlayerProfile[];
  settings: AppSettings;
  onStartMatch: (
    participants: Omit<Participant, 'timeline' | 'tokens' | 'recentTags'>[],
    config: MatchConfig
  ) => void;
  onBack: () => void;
}

export function MatchSetupPage({
  profiles,
  settings,
  onStartMatch,
  onBack,
}: MatchSetupPageProps) {
  const [drafts, setDrafts] = useState<DraftParticipant[]>(() =>
    profiles.slice(0, 2).map((p, idx) => ({
      id: `team-${idx + 1}`,
      name: p.name,
      customName: false,
      memberIds: [p.id],
    }))
  );

  const [config, setConfig] = useState<MatchConfig>({
    ...DEFAULT_MATCH_CONFIG,
    maxListens: settings.maxListens,
    clipDurationSec: settings.clipDurationSec,
    useFaceDownSensor: settings.useFaceDownSensor,
  });

  const addDraftTeam = () => {
    const nextIdx = drafts.length + 1;
    setDrafts([
      ...drafts,
      {
        id: `team-${Date.now()}`,
        name: `Equipo ${nextIdx}`,
        customName: false,
        memberIds: [],
      },
    ]);
  };

  const removeDraftTeam = (id: string) => {
    setDrafts(drafts.filter((d) => d.id !== id));
  };

  const toggleMember = (teamId: string, profileId: string) => {
    // Impedir que una persona esté en 2 equipos a la vez
    const assignedElsewhere = drafts.some(
      (t) => t.id !== teamId && t.memberIds.includes(profileId)
    );
    if (assignedElsewhere) return;

    setDrafts((prev) =>
      prev.map((team) => {
        if (team.id !== teamId) return team;
        const exists = team.memberIds.includes(profileId);
        const nextMembers = exists
          ? team.memberIds.filter((id) => id !== profileId)
          : [...team.memberIds, profileId];

        // Solo sugerimos nombre automático si el usuario NO ha escrito uno personalizado
        let nextName = team.name;
        if (!team.customName && nextMembers.length === 1) {
          nextName =
            profiles.find((p) => p.id === nextMembers[0])?.name ?? team.name;
        }

        return { ...team, memberIds: nextMembers, name: nextName };
      })
    );
  };

  const renameTeam = (teamId: string, name: string) => {
    setDrafts((prev) =>
      prev.map((team) =>
        team.id === teamId ? { ...team, name, customName: true } : team
      )
    );
  };

  const validDrafts = drafts.filter(
    (d) => d.name.trim().length > 0 && d.memberIds.length > 0
  );

  const handleLaunch = () => {
    const resolved = validDrafts.map((d) => ({
      id: d.id,
      name: d.name.trim(),
      members: d.memberIds
        .map((id) => profiles.find((p) => p.id === id))
        .filter((p): p is PlayerProfile => Boolean(p)),
    }));
    onStartMatch(resolved, config);
  };

  return (
    <div className="col" style={{ gap: 14 }}>
      <div className="topbar">
        <button className="btn-sm" onClick={onBack}>
          <ArrowLeft size={16} /> Volver
        </button>
        <h1>Configurar Partida</h1>
        <span className="badge">{validDrafts.length} jug.</span>
      </div>

      <div className="card">
        <div className="row-between">
          <h3>Jugadores / Equipos</h3>
          <button className="btn-sm btn-primary" onClick={addDraftTeam}>
            <Plus size={14} /> Añadir equipo
          </button>
        </div>
        <p className="muted">
          Pon el nombre que quieras al equipo (incluso si juega 1 persona). Cada
          perfil solo puede pertenecer a un equipo.
        </p>

        {drafts.map((team) => (
          <div key={team.id} className="card-subtle col">
            <div className="row-between">
              <input
                type="text"
                value={team.name}
                onChange={(e) => renameTeam(team.id, e.target.value)}
                placeholder="Nombre del equipo o jugador (ej. Paconi)"
              />
              {drafts.length > 1 && (
                <button
                  className="btn-danger btn-sm"
                  onClick={() => removeDraftTeam(team.id)}
                >
                  <Trash2 size={14} />
                </button>
              )}
            </div>
            <div className="row">
              {profiles.map((prof) => {
                const selected = team.memberIds.includes(prof.id);
                const otherTeam = drafts.find(
                  (t) => t.id !== team.id && t.memberIds.includes(prof.id)
                );
                return (
                  <button
                    key={prof.id}
                    type="button"
                    disabled={Boolean(otherTeam)}
                    className={`chip ${selected ? 'active' : ''}`}
                    onClick={() => toggleMember(team.id, prof.id)}
                    title={
                      otherTeam
                        ? `Ya está en ${otherTeam.name}`
                        : `Añadir a ${team.name}`
                    }
                  >
                    <Users size={13} /> {prof.name}
                    {otherTeam ? ` (${otherTeam.name})` : ''}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      <div className="card">
        <h3>Algoritmo y Reglas de Partida</h3>

        <label>
          Modo de selección de canciones
          <select
            value={config.selectionMode}
            onChange={(e) =>
              setConfig({
                ...config,
                selectionMode: e.target.value as SelectionMode,
              })
            }
          >
            <option value="fair">
              Justo 70/30 (70% gustos/etiquetas del equipo + 30% aleatorio)
            </option>
            <option value="mix">
              Mix Familiar (todo el catálogo mezclado con rotación)
            </option>
            <option value="troll">
              Modo Troleo (70% FUERA de tu zona de confort)
            </option>
          </select>
        </label>

        <div className="grid-2">
          <label>
            Cartas para ganar
            <input
              type="number"
              min={3}
              max={15}
              value={config.cardsToWin}
              onChange={(e) =>
                setConfig({
                  ...config,
                  cardsToWin: Math.max(3, Number(e.target.value) || 10),
                })
              }
            />
          </label>

          <label>
            Fichas iniciales
            <input
              type="number"
              min={0}
              max={5}
              value={config.initialTokens}
              onChange={(e) =>
                setConfig({
                  ...config,
                  initialTokens: Math.max(
                    0,
                    Math.min(5, Number(e.target.value) || 0)
                  ),
                })
              }
            />
          </label>
        </div>

        <div className="grid-2">
          <label>
            Escuchas por turno
            <input
              type="number"
              min={1}
              max={5}
              value={config.maxListens}
              onChange={(e) =>
                setConfig({
                  ...config,
                  maxListens: Math.max(1, Number(e.target.value) || 2),
                })
              }
            />
          </label>

          <label>
            Máx. fichas por jugador
            <input
              type="number"
              min={1}
              max={10}
              value={config.maxTokens}
              onChange={(e) =>
                setConfig({
                  ...config,
                  maxTokens: Math.max(1, Number(e.target.value) || 5),
                })
              }
            />
          </label>
        </div>
      </div>

      <button
        className="btn-success btn-pill btn-lg"
        disabled={validDrafts.length < 1}
        onClick={handleLaunch}
      >
        <Play size={20} fill="currentColor" /> ¡Empezar Partida!
      </button>
    </div>
  );
}
