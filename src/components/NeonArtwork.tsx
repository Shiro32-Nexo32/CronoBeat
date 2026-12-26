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

function describeArc(
  cx: number,
  cy: number,
  r: number,
  startDeg: number,
  endDeg: number
): string {
  const rad = (d: number) => ((d - 90) * Math.PI) / 180;
  const x1 = cx + r * Math.cos(rad(startDeg));
  const y1 = cy + r * Math.sin(rad(startDeg));
  const x2 = cx + r * Math.cos(rad(endDeg));
  const y2 = cy + r * Math.sin(rad(endDeg));
  const large = endDeg - startDeg > 180 ? 1 : 0;
  return `M ${x1.toFixed(2)} ${y1.toFixed(2)} A ${r} ${r} 0 ${large} 1 ${x2.toFixed(2)} ${y2.toFixed(2)}`;
}

/**
 * Vinilo fiel al mockup neón: surcos concéntricos claros de disco real con reflejos
 * diagonales ligeramente asimétricos y ondas exteriores lentas expandiéndose hacia afuera.
 */
export function HomeHeroVinyl() {
  const leftBars = [8, 21, 13, 31, 19, 39, 25, 14, 28, 11];
  const rightBars = [14, 29, 17, 36, 22, 12, 33, 24, 15, 9];

  // Surcos base completos muy sutiles para que siempre se lea como vinilo real
  const baseRings = [46, 41, 36, 31, 26];

  // Reflejos de luz sobre los surcos (diagonales tipo vinilo, con longitudes ligeramente distintas)
  const sheenArcs: { r: number; from: number; to: number; color: string; w: number }[] = [
    { r: 46, from: 258, to: 342, color: '#00f0ff', w: 2.0 },
    { r: 41, from: 266, to: 336, color: '#00f0ff', w: 1.8 },
    { r: 36, from: 272, to: 344, color: '#38bdf8', w: 1.6 },
    { r: 31, from: 280, to: 332, color: '#00f0ff', w: 1.5 },

    { r: 46, from: 82, to: 164, color: '#ff2e93', w: 2.0 },
    { r: 41, from: 92, to: 170, color: '#ff2e93', w: 1.8 },
    { r: 36, from: 86, to: 156, color: '#f472b6', w: 1.6 },
    { r: 31, from: 98, to: 152, color: '#ff2e93', w: 1.5 },
  ];

  const ripples = [0, 1, 2, 3];

  return (
    <div className="hero-vinyl-wrap">
      <svg
        viewBox="0 0 360 156"
        className="hero-vinyl-svg"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="hv-ring-grad" x1="10%" y1="0%" x2="90%" y2="100%">
            <stop offset="0%" stopColor="#00f0ff" />
            <stop offset="52%" stopColor="#a855f7" />
            <stop offset="100%" stopColor="#ff2e93" />
          </linearGradient>
          <linearGradient id="hv-left-wave" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#00f0ff" stopOpacity="0.06" />
            <stop offset="100%" stopColor="#00f0ff" stopOpacity="0.58" />
          </linearGradient>
          <linearGradient id="hv-right-wave" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#ff2e93" stopOpacity="0.58" />
            <stop offset="100%" stopColor="#ff2e93" stopOpacity="0.06" />
          </linearGradient>
          <filter id="hv-glow" x="-25%" y="-25%" width="150%" height="150%">
            <feGaussianBlur stdDeviation="2.6" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        {/* Ondas exteriores lentas viajando suavemente hacia afuera */}
        {ripples.map((idx) => (
          <g
            key={idx}
            className="sound-ripple-out"
            style={{ animationDelay: `${-idx * 1.6}s` }}
          >
            <path
              d={describeArc(180, 78, 58, 224, 316)}
              fill="none"
              stroke="#00f0ff"
              strokeWidth="1.8"
              strokeLinecap="round"
            />
            <path
              d={describeArc(180, 78, 58, 44, 136)}
              fill="none"
              stroke="#ff2e93"
              strokeWidth="1.8"
              strokeLinecap="round"
            />
          </g>
        ))}

        {/* Barras laterales */}
        {leftBars.map((h, i) => {
          const lx = 18 + i * 7.8;
          return (
            <line
              key={`l-${i}`}
              x1={lx}
              y1={78 - h / 2}
              x2={lx}
              y2={78 + h / 2}
              stroke="url(#hv-left-wave)"
              strokeWidth="2.2"
              strokeLinecap="round"
            />
          );
        })}
        {rightBars.map((h, i) => {
          const rx = 342 - i * 7.8;
          return (
            <line
              key={`r-${i}`}
              x1={rx}
              y1={78 - h / 2}
              x2={rx}
              y2={78 + h / 2}
              stroke="url(#hv-right-wave)"
              strokeWidth="2.2"
              strokeLinecap="round"
            />
          );
        })}

        {/* Vinilo principal */}
        <g filter="url(#hv-glow)" className="hero-vinyl-spin">
          <circle
            cx="180"
            cy="78"
            r="53"
            fill="rgba(7, 9, 24, 0.9)"
            stroke="url(#hv-ring-grad)"
            strokeWidth="2.8"
          />
          {/* Surcos completos finos de vinilo */}
          {baseRings.map((r) => (
            <circle
              key={r}
              cx="180"
              cy="78"
              r={r}
              fill="none"
              stroke="url(#hv-ring-grad)"
              strokeWidth="0.9"
              opacity="0.22"
            />
          ))}
          {/* Reflejos diagonales en los surcos */}
          {sheenArcs.map((g, i) => (
            <path
              key={i}
              d={describeArc(180, 78, g.r, g.from, g.to)}
              fill="none"
              stroke={g.color}
              strokeWidth={g.w}
              strokeLinecap="round"
              opacity="0.86"
            />
          ))}
          {/* Etiqueta dorada central */}
          <circle
            cx="180"
            cy="78"
            r="18.5"
            fill="rgba(10, 11, 26, 0.96)"
            stroke="#fbbf24"
            strokeWidth="2.6"
          />
          <circle
            cx="180"
            cy="78"
            r="6.8"
            fill="#060612"
            stroke="#ff2e93"
            strokeWidth="2.1"
          />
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
