import { Lock, RotateCw } from 'lucide-react';

/**
 * Logo delineado en neón cian -> violeta -> magenta fiel al mockup de Inicio.
 */
export function CronoBeatLogo({ size = 'hero' }: { size?: 'hero' | 'compact' }) {
  if (size === 'compact') {
    return (
      <span className="cronobeat-pill-logo">
        <span>CRONOBEAT</span>
      </span>
    );
  }

  return (
    <svg
      className="cronobeat-svg-logo"
      viewBox="0 0 360 66"
      role="img"
      aria-label="CRONOBEAT"
    >
      <defs>
        <linearGradient id="cb-logo-grad" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#00f0ff" />
          <stop offset="48%" stopColor="#c084fc" />
          <stop offset="100%" stopColor="#ff2e93" />
        </linearGradient>
        <filter id="cb-neon-glow" x="-15%" y="-30%" width="130%" height="160%">
          <feGaussianBlur stdDeviation="3.2" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>
      <text
        x="180"
        y="46"
        textAnchor="middle"
        fill="none"
        stroke="url(#cb-logo-grad)"
        strokeWidth="2.4"
        fontSize="44"
        fontWeight="900"
        letterSpacing="3"
        fontFamily="'Segoe UI', system-ui, -apple-system, sans-serif"
        filter="url(#cb-neon-glow)"
      >
        CRONOBEAT
      </text>
      <text
        x="180"
        y="46"
        textAnchor="middle"
        fill="rgba(6, 6, 18, 0.35)"
        stroke="#f8fafc"
        strokeWidth="0.65"
        strokeOpacity="0.6"
        fontSize="44"
        fontWeight="900"
        letterSpacing="3"
        fontFamily="'Segoe UI', system-ui, -apple-system, sans-serif"
      >
        CRONOBEAT
      </text>
    </svg>
  );
}

/**
 * Vinilo de trazos neón con ondas de sonido radiales y laterales para la Home.
 */
export function HomeHeroVinyl() {
  // Generamos barras laterales simétricas para las ondas de audio
  const bars = [10, 18, 12, 26, 36, 22, 42, 30, 18, 14, 9];

  return (
    <div className="hero-vinyl-wrap">
      <svg
        viewBox="0 0 360 156"
        className="hero-vinyl-svg"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="hv-ring-grad" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#00f0ff" />
            <stop offset="52%" stopColor="#a855f7" />
            <stop offset="100%" stopColor="#ff2e93" />
          </linearGradient>
          <linearGradient id="hv-left-wave" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#00f0ff" stopOpacity="0.08" />
            <stop offset="100%" stopColor="#00f0ff" stopOpacity="0.65" />
          </linearGradient>
          <linearGradient id="hv-right-wave" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#ff2e93" stopOpacity="0.65" />
            <stop offset="100%" stopColor="#ff2e93" stopOpacity="0.08" />
          </linearGradient>
          <filter id="hv-glow" x="-25%" y="-25%" width="150%" height="150%">
            <feGaussianBlur stdDeviation="3" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        {/* Arcos de ondas concéntricas */}
        {[66, 78, 92, 106].map((r, i) => (
          <g key={r} opacity={0.42 - i * 0.08}>
            <path
              d={`M ${180 - r * 0.72} ${78 - r * 0.69} A ${r} ${r} 0 0 0 ${180 - r * 0.72} ${78 + r * 0.69}`}
              fill="none"
              stroke="#00f0ff"
              strokeWidth="1.6"
              strokeLinecap="round"
            />
            <path
              d={`M ${180 + r * 0.72} ${78 - r * 0.69} A ${r} ${r} 0 0 1 ${180 + r * 0.72} ${78 + r * 0.69}`}
              fill="none"
              stroke="#ff2e93"
              strokeWidth="1.6"
              strokeLinecap="round"
            />
          </g>
        ))}

        {/* Barras de ecualizador laterales */}
        {bars.map((h, i) => {
          const lx = 18 + i * 7.5;
          const rx = 342 - i * 7.5;
          return (
            <g key={i}>
              <line
                x1={lx}
                y1={78 - h / 2}
                x2={lx}
                y2={78 + h / 2}
                stroke="url(#hv-left-wave)"
                strokeWidth="2.4"
                strokeLinecap="round"
              />
              <line
                x1={rx}
                y1={78 - h / 2}
                x2={rx}
                y2={78 + h / 2}
                stroke="url(#hv-right-wave)"
                strokeWidth="2.4"
                strokeLinecap="round"
              />
            </g>
          );
        })}

        {/* Vinilo principal de trazos neón */}
        <g filter="url(#hv-glow)" className="hero-vinyl-spin">
          <circle cx="180" cy="78" r="54" fill="rgba(8, 10, 26, 0.78)" stroke="url(#hv-ring-grad)" strokeWidth="3" />
          {[46, 40, 34, 28].map((r) => (
            <g key={r}>
              <path
                d={`M ${180 - r * 0.7} ${78 - r * 0.71} A ${r} ${r} 0 0 0 ${180 - r * 0.7} ${78 + r * 0.71}`}
                fill="none"
                stroke="#00f0ff"
                strokeWidth="2.1"
                strokeLinecap="round"
                opacity="0.82"
              />
              <path
                d={`M ${180 + r * 0.7} ${78 - r * 0.71} A ${r} ${r} 0 0 1 ${180 + r * 0.7} ${78 + r * 0.71}`}
                fill="none"
                stroke="#ff2e93"
                strokeWidth="2.1"
                strokeLinecap="round"
                opacity="0.82"
              />
            </g>
          ))}
          <circle cx="180" cy="78" r="19" fill="rgba(12, 12, 28, 0.9)" stroke="#fbbf24" strokeWidth="3" />
          <circle cx="180" cy="78" r="7.5" fill="#060612" stroke="#ff2e93" strokeWidth="2.2" />
        </g>
      </svg>
    </div>
  );
}

/**
 * Vinilo realista con surcos, ecualizador circular animado y candado neón anti-spoiler.
 */
export function ListeningVinylStage({ isPlaying }: { isPlaying: boolean }) {
  const totalBars = 64;
  const radius = 84;
  const cx = 135;
  const cy = 135;

  const eqBars = Array.from({ length: totalBars }, (_, i) => {
    const angle = (i / totalBars) * Math.PI * 2 - Math.PI / 2;
    const isLeft = Math.cos(angle) < 0;
    // Forma estética de picos en los diagonales como en el mockup
    const waveShape =
      Math.pow(Math.abs(Math.sin(angle * 2)), 1.5) * 26 +
      (i % 3 === 0 ? 10 : 4);
    const barLen = isPlaying ? waveShape : waveShape * 0.7;

    const x1 = cx + Math.cos(angle) * radius;
    const y1 = cy + Math.sin(angle) * radius;
    const x2 = cx + Math.cos(angle) * (radius + barLen);
    const y2 = cy + Math.sin(angle) * (radius + barLen);

    return { i, x1, y1, x2, y2, color: isLeft ? '#00f0ff' : '#ff2e93' };
  });

  return (
    <div className={`listen-stage ${isPlaying ? 'playing' : ''}`}>
      <svg viewBox="0 0 270 270" className="listen-eq-svg" aria-hidden="true">
        <defs>
          <filter id="eq-glow" x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur stdDeviation="2.6" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>
        <circle
          cx={cx}
          cy={cy}
          r={radius + 32}
          fill="none"
          stroke="rgba(139, 92, 246, 0.2)"
          strokeWidth="1"
        />
        <g filter="url(#eq-glow)" className="eq-ring-group">
          {eqBars.map((b) => (
            <line
              key={b.i}
              x1={b.x1}
              y1={b.y1}
              x2={b.x2}
              y2={b.y2}
              stroke={b.color}
              strokeWidth="2.8"
              strokeLinecap="round"
              opacity={isPlaying ? 0.96 : 0.78}
            />
          ))}
        </g>
      </svg>

      <div className={`listen-vinyl-disc ${isPlaying ? 'spinning' : ''}`}>
        <div className="listen-vinyl-center">
          <div className="listen-eq-mini left">
            <span />
            <span />
            <span />
          </div>
          <Lock size={28} strokeWidth={2.3} className="listen-lock-icon" />
          <div className="listen-eq-mini right">
            <span />
            <span />
            <span />
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * Icono neón de girar móvil boca abajo.
 */
export function FlipPhoneIcon() {
  return (
    <div className="flip-phone-badge" aria-hidden="true">
      <RotateCw size={22} />
    </div>
  );
}

/**
 * Medio vinilo que asoma por el borde derecho de cada tarjeta de la timeline.
 */
export function HalfVinyl({ accent }: { accent: 'cyan' | 'violet' | 'pink' }) {
  return (
    <div className={`half-vinyl half-vinyl-${accent}`} aria-hidden="true">
      <div className="half-vinyl-label">
        <div className="half-vinyl-hole" />
      </div>
    </div>
  );
}
