import { useEffect, useRef, useState } from 'react';
import { CronoBeatLogo } from './NeonArtwork';

interface SplashIntroProps {
  onFinish: () => void;
}

/**
 * Sonido corto de apertura tipo sintetizador + destello neón (100% offline con Web Audio API).
 */
function playIntroChime() {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    if (ctx.state === 'suspended') {
      void ctx.resume().catch(() => {});
    }

    const now = ctx.currentTime + 0.02;

    // 1. Sub-whoosh cálido cuando se parte el disco
    const whoosh = ctx.createOscillator();
    const wGain = ctx.createGain();
    whoosh.type = 'triangle';
    whoosh.frequency.setValueAtTime(110, now);
    whoosh.frequency.exponentialRampToValueAtTime(340, now + 0.24);
    whoosh.frequency.exponentialRampToValueAtTime(75, now + 0.65);
    wGain.gain.setValueAtTime(0.0001, now);
    wGain.gain.linearRampToValueAtTime(0.14, now + 0.12);
    wGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.68);
    whoosh.connect(wGain);
    wGain.connect(ctx.destination);
    whoosh.start(now);
    whoosh.stop(now + 0.72);

    // 2. Acorde brillante ascendente cuando emergen las letras CRONOBEAT
    const notes = [523.25, 659.25, 783.99, 1046.5]; // C5 - E5 - G5 - C6
    notes.forEach((freq, i) => {
      const t = now + 0.08 + i * 0.055;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = i === 3 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(i === 3 ? 0.075 : 0.055, t + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.0006, t + 0.95);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 1.0);
    });
  } catch {
    // Silencioso si el navegador bloquea autoplay sin interacción previa
  }
}

function VinylHalfSvg({ side }: { side: 'left' | 'right' }) {
  const clipId = side === 'left' ? 'sp-clip-left' : 'sp-clip-right';
  const strokeGrad = side === 'left' ? 'sp-grad-left' : 'sp-grad-right';

  return (
    <svg viewBox="0 0 220 220" className={`splash-half splash-half-${side}`} aria-hidden="true">
      <defs>
        <clipPath id={clipId}>
          {side === 'left' ? (
            <rect x="0" y="0" width="110" height="220" />
          ) : (
            <rect x="110" y="0" width="110" height="220" />
          )}
        </clipPath>
        <linearGradient id={strokeGrad} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor={side === 'left' ? '#00f0ff' : '#a855f7'} />
          <stop offset="100%" stopColor={side === 'left' ? '#a855f7' : '#ff2e93'} />
        </linearGradient>
      </defs>

      <g clipPath={`url(#${clipId})`}>
        {/* Cuerpo del vinilo */}
        <circle
          cx="110"
          cy="110"
          r="92"
          fill="#0c0f26"
          stroke={`url(#${strokeGrad})`}
          strokeWidth="5"
        />
        {/* Surcos sutiles */}
        {[80, 70, 60, 50].map((r) => (
          <circle
            key={r}
            cx="110"
            cy="110"
            r={r}
            fill="none"
            stroke={side === 'left' ? '#00f0ff' : '#ff2e93'}
            strokeWidth="1.4"
            opacity="0.28"
          />
        ))}
        {/* Etiqueta dorada central */}
        <circle
          cx="110"
          cy="110"
          r="33"
          fill="#070716"
          stroke="#fbbf24"
          strokeWidth="4.5"
        />
        {/* Agujero central magenta */}
        <circle
          cx="110"
          cy="110"
          r="12"
          fill="#050511"
          stroke="#ff2e93"
          strokeWidth="3.5"
        />
        {/* Borde luminoso justo en la línea de corte */}
        <line
          x1="110"
          y1="16"
          x2="110"
          y2="204"
          stroke={side === 'left' ? '#00f0ff' : '#ff2e93'}
          strokeWidth="2.5"
          opacity="0.9"
        />
      </g>
    </svg>
  );
}

/**
 * Pantalla de introducción animada al abrir CronoBeat:
 * El vinilo gira -> línea láser de corte -> se abre en 2 mitades -> emergen las letras CRONOBEAT con sonido neón.
 */
export function SplashIntro({ onFinish }: SplashIntroProps) {
  const [stage, setStage] = useState<'spin' | 'split' | 'exit'>('spin');
  const finishedRef = useRef(false);

  useEffect(() => {
    const tSplit = window.setTimeout(() => {
      setStage('split');
      playIntroChime();
    }, 800);

    const tExit = window.setTimeout(() => {
      setStage('exit');
    }, 2450);

    const tDone = window.setTimeout(() => {
      if (!finishedRef.current) {
        finishedRef.current = true;
        onFinish();
      }
    }, 2950);

    return () => {
      window.clearTimeout(tSplit);
      window.clearTimeout(tExit);
      window.clearTimeout(tDone);
    };
  }, [onFinish]);

  const handleSkip = () => {
    if (!finishedRef.current) {
      finishedRef.current = true;
      onFinish();
    }
  };

  return (
    <div
      className={`splash-overlay stage-${stage}`}
      onClick={handleSkip}
      role="presentation"
    >
      <div className="splash-center">
        {/* Destello interior al abrirse el disco */}
        <div className="splash-burst" />

        {/* Línea láser de corte vertical */}
        <div className="splash-seam" />

        {/* Mitades del vinilo */}
        <div className="splash-disc-wrap">
          <VinylHalfSvg side="left" />
          <VinylHalfSvg side="right" />
        </div>

        {/* Letras CRONOBEAT emergiendo desde el interior del disco */}
        <div className="splash-logo-reveal">
          <CronoBeatLogo size="hero" />
          <span className="splash-tagline">Música en familia · 1 solo móvil</span>
        </div>
      </div>

      <span className="splash-skip-hint">Toca para saltar</span>
    </div>
  );
}
