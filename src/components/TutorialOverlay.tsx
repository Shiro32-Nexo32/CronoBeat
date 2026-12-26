import { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  Coins,
  Lock,
  Pause,
  Play,
  SkipForward,
  Sparkles,
  Trophy,
  Users,
  Volume2,
  X,
} from 'lucide-react';
import { CronoBeatLogo, HalfVinyl, ListeningVinylStage } from './NeonArtwork';

interface TutorialStep {
  id: string;
  badge: string;
  title: string;
  speech: string;
}

const STEPS: TutorialStep[] = [
  {
    id: 'welcome',
    badge: 'PASO 1 DE 6 · BIENVENIDA',
    title: '¡Bienvenido a CronoBeat!',
    speech:
      'Bienvenido a CronoBeat, el juego musical para jugar toda la familia desde un solo móvil. El objetivo es muy sencillo: ser el primero en construir una línea temporal con diez canciones ordenadas por su año de lanzamiento.',
  },
  {
    id: 'profiles',
    badge: 'PASO 2 DE 6 · PERFILES Y EQUIPOS',
    title: 'Algoritmo 70/30 adaptado a todos',
    speech:
      'Antes de empezar puedes crear perfiles con las décadas y estilos de cada persona, desde los peques hasta los abuelos. El algoritmo elige un setenta por ciento de música afín y un treinta por ciento sorpresa. Si jugáis en equipos, rota estilos para que todos participen.',
  },
  {
    id: 'listening',
    badge: 'PASO 3 DE 6 · ESCUCHA OCULTA',
    title: 'Gira el móvil boca abajo y escucha',
    speech:
      'En tu turno la canción sale oculta para que hasta el dueño del móvil pueda jugar. Gira el teléfono boca abajo o pulsa reproducir y la canción arrancará directamente por su estribillo. Tienes dos escuchas, puedes pausar para comentar, o gastar una ficha si prefieres cambiar de canción.',
  },
  {
    id: 'guess',
    badge: 'PASO 4 DE 6 · ¿LA SABES?',
    title: 'Adivina título o artista antes de colocar',
    speech:
      'Cuando acabes de escuchar, di en voz alta el título o el artista y pulsa comprobar canción. El año seguirá oculto. Solo si aciertas el título o el artista podrás colocarla en tu línea temporal, y si aciertas los dos, ganas una ficha extra.',
  },
  {
    id: 'timeline',
    badge: 'PASO 5 DE 6 · LÍNEA TEMPORAL',
    title: 'Coloca la canción en su año',
    speech:
      'Ahora elige en qué hueco de tu línea temporal encaja la canción: antes, entre medias o después de las cartas que ya tienes. Si coincide exactamente el mismo año que una carta vecina, cuenta como acierto a cualquiera de los dos lados.',
  },
  {
    id: 'betting',
    badge: 'PASO 6 DE 6 · APUESTAS Y VICTORIA',
    title: '¡Apuestas CronoBeat y a ganar!',
    speech:
      'Antes de revelar el año, cada equipo rival decide si quiere apostar una ficha en otro hueco libre. Si el jugador activo falla y un rival acierta, le roba la carta. Todos empezáis con tres fichas, y con tres fichas también puedes comprar una carta gratis. El primero en llegar a diez cartas gana. ¡A jugar!',
  },
];

function splitIntoSentences(text: string): string[] {
  return text
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

interface TutorialOverlayProps {
  onClose: () => void;
}

export function TutorialOverlay({ onClose }: TutorialOverlayProps) {
  const [stepIdx, setStepIdx] = useState(0);
  const [paused, setPaused] = useState(false);
  const [voiceName, setVoiceName] = useState<string>('Voz TTS Español');
  const pickedVoiceRef = useRef<SpeechSynthesisVoice | null>(null);
  const activeUtterRef = useRef<SpeechSynthesisUtterance | null>(null);
  const timerRef = useRef<number | null>(null);

  const step = STEPS[stepIdx];

  useEffect(() => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;

    const pickRandomSpanishVoice = () => {
      const voices = window.speechSynthesis.getVoices();
      const spanish = voices.filter((v) =>
        v.lang.toLowerCase().startsWith('es')
      );
      if (spanish.length > 0 && !pickedVoiceRef.current) {
        const chosen = spanish[Math.floor(Math.random() * spanish.length)];
        pickedVoiceRef.current = chosen;
        setVoiceName(chosen.name.replace(/Microsoft |Google /g, ''));
      }
    };

    pickRandomSpanishVoice();
    window.speechSynthesis.onvoiceschanged = pickRandomSpanishVoice;

    return () => {
      window.speechSynthesis.onvoiceschanged = null;
      window.speechSynthesis.cancel();
    };
  }, []);

  // Reproducir frase a frase para evitar el corte de 15s de Chrome y nunca saltar antes de terminar
  useEffect(() => {
    if (timerRef.current !== null) {
      globalThis.clearTimeout(timerRef.current);
      timerRef.current = null;
    }

    let cancelled = false;

    if (paused) {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
      activeUtterRef.current = null;
      return;
    }

    const advanceToNext = () => {
      if (cancelled) return;
      setStepIdx((prev) => {
        if (prev + 1 < STEPS.length) return prev + 1;
        onClose();
        return prev;
      });
    };

    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      const sentences = splitIntoSentences(step.speech);

      const speakSentence = (idx: number) => {
        if (cancelled) return;
        if (idx >= sentences.length) {
          timerRef.current = globalThis.setTimeout(
            advanceToNext,
            1100
          ) as unknown as number;
          return;
        }

        const utter = new SpeechSynthesisUtterance(sentences[idx]);
        activeUtterRef.current = utter;
        utter.lang = pickedVoiceRef.current?.lang || 'es-ES';
        if (pickedVoiceRef.current) {
          utter.voice = pickedVoiceRef.current;
        }
        utter.rate = 1.0;
        utter.pitch = 1.0;

        utter.onend = () => {
          if (cancelled) return;
          speakSentence(idx + 1);
        };

        utter.onerror = (ev) => {
          if (cancelled) return;
          // Si fue cancelación manual (al pausar o salir), no avanzar
          if (ev.error === 'canceled' || ev.error === 'interrupted') return;
          timerRef.current = globalThis.setTimeout(
            () => speakSentence(idx + 1),
            4500
          ) as unknown as number;
        };

        window.speechSynthesis.speak(utter);
      };

      // Pequeña pausa tras cancel() para que Chrome no trague la primera frase
      timerRef.current = globalThis.setTimeout(
        () => speakSentence(0),
        120
      ) as unknown as number;
    } else {
      // Fallback generoso si el dispositivo no tiene speechSynthesis
      const readMs = Math.max(9000, step.speech.length * 75);
      timerRef.current = globalThis.setTimeout(
        advanceToNext,
        readMs
      ) as unknown as number;
    }

    return () => {
      cancelled = true;
      if (timerRef.current !== null) {
        globalThis.clearTimeout(timerRef.current);
        timerRef.current = null;
      }
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
      activeUtterRef.current = null;
    };
  }, [stepIdx, paused, step.speech, onClose]);

  const handleClose = () => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    onClose();
  };

  const renderVisualPreview = () => {
    switch (step.id) {
      case 'welcome':
        return (
          <div className="tut-preview-box" style={{ textAlign: 'center' }}>
            <CronoBeatLogo size="compact" />
            <div style={{ marginTop: 10 }}>
              <Trophy size={44} color="#fbbf24" />
            </div>
            <strong style={{ fontSize: '1.05rem' }}>605 Temazos · 10 Cartas para ganar</strong>
            <span className="muted">1 solo móvil · 0 € · Sin cuentas obligatorias</span>
          </div>
        );

      case 'profiles':
        return (
          <div className="tut-preview-box">
            <div className="row" style={{ justifyContent: 'center' }}>
              <span className="chip active"><Users size={13} /> Manolo (72) · Clásicos</span>
              <span className="chip active"><Users size={13} /> Alex · Rock / RAC105</span>
              <span className="chip active"><Users size={13} /> Leo · Peques / Disney</span>
            </div>
            <div className="row" style={{ justifyContent: 'center', marginTop: 6 }}>
              <span className="badge badge-cyan">70% Tus estilos</span>
              <span className="badge badge-violet">30% Sorpresa</span>
            </div>
          </div>
        );

      case 'listening':
        return (
          <div className="tut-preview-box" style={{ padding: '6px 10px' }}>
            <div style={{ transform: 'scale(0.68)', margin: '-36px 0' }}>
              <ListeningVinylStage isPlaying={!paused} />
            </div>
            <span className="badge badge-cyan">Estribillo automático (~58s) · 2 escuchas</span>
          </div>
        );

      case 'guess':
        return (
          <div className="tut-preview-box col" style={{ gap: 8 }}>
            <span className="badge badge-violet" style={{ alignSelf: 'center' }}>AÑO OCULTO · ????</span>
            <strong style={{ textAlign: 'center', fontSize: '1.1rem' }}>Bohemian Rhapsody — Queen</strong>
            <div className="badge badge-green" style={{ justifyContent: 'center', padding: '7px 10px' }}>
              <Sparkles size={14} /> ¡Título + Artista adivinados! (+1 Ficha)
            </div>
            <div className="badge badge-cyan" style={{ justifyContent: 'center', padding: '7px 10px' }}>
              <CheckCircle2 size={14} /> ¡Canción Adivinada!
            </div>
          </div>
        );

      case 'timeline':
        return (
          <div className="tut-preview-box col" style={{ gap: 8 }}>
            <div className="tl-card tl-card-cyan">
              <span className="tl-year tl-year-cyan">1976</span>
              <div className="tl-meta"><strong>Dancing Queen</strong> <span>— ABBA</span></div>
              <HalfVinyl accent="cyan" />
            </div>
            <div className="tl-slot selected" style={{ padding: '8px 10px' }}>
              <span className="row" style={{ gap: 6 }}><Lock size={13} /> TU ELECCIÓN (1976 – 1995)</span>
            </div>
            <div className="tl-card tl-card-violet">
              <span className="tl-year tl-year-violet">1995</span>
              <div className="tl-meta"><strong>Wonderwall</strong> <span>— Oasis</span></div>
              <HalfVinyl accent="violet" />
            </div>
          </div>
        );

      case 'betting':
      default:
        return (
          <div className="tut-preview-box col" style={{ gap: 8, textAlign: 'center' }}>
            <div className="row" style={{ justifyContent: 'center' }}>
              <img
                src="/cronobeat-token.jpg"
                alt="Ficha CronoBeat"
                className="neon-token-img"
                style={{ width: 42, height: 42 }}
              />
              <span className="badge badge-gold"><Coins size={13} /> 3 Fichas iniciales</span>
            </div>
            <div className="tl-slot bet-taken" style={{ padding: '9px 10px' }}>
              <span className="row" style={{ gap: 6 }}>
                <img
                  src="/cronobeat-token.jpg"
                  alt=""
                  className="neon-token-img"
                  style={{ width: 20, height: 20 }}
                />
                APUESTA DE EQUIPO RIVAL (-1 Ficha)
              </span>
            </div>
          </div>
        );
    }
  };

  return (
    <div className="tut-backdrop" role="dialog" aria-modal="true" aria-label="Tutorial guiado">
      <div className="tut-modal">
        <div className="row-between">
          <span className="badge badge-cyan">
            <Volume2 size={13} /> {voiceName}
          </span>
          <button className="btn-sm" onClick={handleClose} aria-label="Salir del tutorial">
            <X size={15} /> Salir
          </button>
        </div>

        <div className="tut-progress">
          {STEPS.map((s, i) => (
            <span
              key={s.id}
              className={`tut-prog-seg ${i < stepIdx ? 'done' : i === stepIdx ? 'current' : ''}`}
            />
          ))}
        </div>

        <span className="muted" style={{ fontSize: '0.75rem', fontWeight: 800, letterSpacing: '0.08em' }}>
          {step.badge}
        </span>
        <h2 className="betting-title" style={{ fontSize: '1.35rem', textAlign: 'left' }}>
          {step.title}
        </h2>

        {renderVisualPreview()}

        <p className="tut-caption">{step.speech}</p>

        <div className="grid-2">
          <button
            className="btn-pill"
            onClick={() => setPaused((p) => !p)}
          >
            {paused ? <Play size={16} /> : <Pause size={16} />}
            {paused ? 'Reanudar' : 'Pausar'}
          </button>

          <button
            className="btn-primary btn-pill"
            onClick={() => {
              if (stepIdx + 1 < STEPS.length) {
                setStepIdx(stepIdx + 1);
              } else {
                handleClose();
              }
            }}
          >
            <SkipForward size={16} />
            {stepIdx + 1 < STEPS.length ? 'Siguiente' : '¡Entendido!'}
          </button>
        </div>
      </div>
    </div>
  );
}
