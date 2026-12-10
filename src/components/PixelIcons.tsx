import React from 'react';

interface IconProps {
  className?: string;
}

/** Hand-drawn pixel Crown (progress stop & monarch rank) */
export const PixelCrown: React.FC<IconProps & { state?: 'lit' | 'done' | 'perfect' | 'miss' | 'upcoming' }> = ({
  className = 'w-4 h-4',
  state = 'lit',
}) => {
  const fill =
    state === 'perfect' || state === 'lit'
      ? '#f0be52'
      : state === 'done'
        ? '#64c486'
        : state === 'miss'
          ? '#c42b48'
          : '#6e657a';
  const band =
    state === 'lit'
      ? '#f8f1e2'
      : state === 'perfect'
        ? '#d4922a'
        : state === 'done'
          ? '#3b8558'
          : state === 'miss'
            ? '#8c1d32'
            : '#3e3554';

  return (
    <svg viewBox="0 0 12 10" shapeRendering="crispEdges" className={className} aria-hidden="true">
      <rect x="1" y="2" width="2" height="6" fill={fill} />
      <rect x="5" y="1" width="2" height="7" fill={fill} />
      <rect x="9" y="2" width="2" height="6" fill={fill} />
      <rect x="3" y="4" width="2" height="4" fill={fill} />
      <rect x="7" y="4" width="2" height="4" fill={fill} />
      <rect x="1" y="7" width="10" height="2" fill={band} />
      <rect x="5" y="5" width="2" height="1" fill={state === 'miss' ? '#0c0916' : '#8c1d32'} />
    </svg>
  );
};

/** Hand-drawn pixel Shield (journey stop / result emblem) */
export const PixelShield: React.FC<IconProps & { tone?: 'gold' | 'jade' | 'wine' | 'stone' }> = ({
  className = 'w-4 h-4',
  tone = 'stone',
}) => {
  const outer =
    tone === 'gold'
      ? '#f0be52'
      : tone === 'jade'
        ? '#64c486'
        : tone === 'wine'
          ? '#c42b48'
          : '#6e657a';
  const inner =
    tone === 'gold'
      ? '#d4922a'
      : tone === 'jade'
        ? '#3b8558'
        : tone === 'wine'
          ? '#8c1d32'
          : '#3e3554';

  return (
    <svg viewBox="0 0 12 12" shapeRendering="crispEdges" className={className} aria-hidden="true">
      <rect x="2" y="1" width="8" height="2" fill="#0c0916" />
      <rect x="1" y="2" width="10" height="6" fill="#0c0916" />
      <rect x="2" y="8" width="8" height="2" fill="#0c0916" />
      <rect x="4" y="10" width="4" height="2" fill="#0c0916" />
      <rect x="2" y="2" width="8" height="5" fill={outer} />
      <rect x="3" y="7" width="6" height="2" fill={inner} />
      <rect x="5" y="9" width="2" height="2" fill={inner} />
      <rect x="5" y="3" width="2" height="4" fill="#f8f1e2" opacity="0.85" />
      <rect x="4" y="4" width="4" height="2" fill="#f8f1e2" opacity="0.85" />
    </svg>
  );
};

/** Hand-drawn pixel Flame (streak / combo) */
export const PixelFlame: React.FC<IconProps> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 12 12" shapeRendering="crispEdges" className={className} aria-hidden="true">
    <rect x="5" y="1" width="2" height="2" fill="#f0be52" />
    <rect x="4" y="3" width="4" height="2" fill="#d4922a" />
    <rect x="3" y="5" width="6" height="4" fill="#c42b48" />
    <rect x="4" y="9" width="4" height="2" fill="#8c1d32" />
    <rect x="5" y="5" width="2" height="4" fill="#f8f1e2" />
  </svg>
);

/** Hand-drawn pixel Gold Coin (points counter) */
export const PixelCoin: React.FC<IconProps> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 12 12" shapeRendering="crispEdges" className={className} aria-hidden="true">
    <rect x="3" y="1" width="6" height="10" fill="#0c0916" />
    <rect x="1" y="3" width="10" height="6" fill="#0c0916" />
    <rect x="3" y="2" width="6" height="8" fill="#f0be52" />
    <rect x="2" y="3" width="8" height="6" fill="#f0be52" />
    <rect x="4" y="3" width="4" height="6" fill="#d4922a" />
    <rect x="5" y="4" width="2" height="4" fill="#f8f1e2" />
  </svg>
);

/** Hand-drawn pixel Speaker */
export const PixelSpeaker: React.FC<IconProps & { muted: boolean }> = ({
  className = 'w-4 h-4',
  muted,
}) => (
  <svg viewBox="0 0 12 12" shapeRendering="crispEdges" className={className} aria-hidden="true">
    <rect x="1" y="4" width="2" height="4" fill={muted ? '#6e657a' : '#f0be52'} />
    <rect x="3" y="3" width="2" height="6" fill={muted ? '#6e657a' : '#f0be52'} />
    <rect x="5" y="2" width="2" height="8" fill={muted ? '#a69ea8' : '#f8f1e2'} />
    {muted ? (
      <>
        <rect x="8" y="4" width="1" height="1" fill="#c42b48" />
        <rect x="10" y="4" width="1" height="1" fill="#c42b48" />
        <rect x="9" y="5" width="1" height="2" fill="#c42b48" />
        <rect x="8" y="7" width="1" height="1" fill="#c42b48" />
        <rect x="10" y="7" width="1" height="1" fill="#c42b48" />
      </>
    ) : (
      <>
        <rect x="8" y="4" width="1" height="4" fill="#f0be52" />
        <rect x="10" y="2" width="1" height="8" fill="#f0be52" />
      </>
    )}
  </svg>
);

export const PixelArrowLeft: React.FC<IconProps> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 12 12" shapeRendering="crispEdges" className={className} aria-hidden="true">
    <rect x="5" y="2" width="2" height="2" fill="currentColor" />
    <rect x="3" y="4" width="2" height="2" fill="currentColor" />
    <rect x="1" y="5" width="10" height="2" fill="currentColor" />
    <rect x="3" y="6" width="2" height="2" fill="currentColor" />
    <rect x="5" y="8" width="2" height="2" fill="currentColor" />
  </svg>
);

export const PixelCheck: React.FC<IconProps> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 12 12" shapeRendering="crispEdges" className={className} aria-hidden="true">
    <rect x="1" y="6" width="2" height="2" fill="#3b8558" />
    <rect x="3" y="8" width="2" height="2" fill="#3b8558" />
    <rect x="5" y="6" width="2" height="2" fill="#3b8558" />
    <rect x="7" y="4" width="2" height="2" fill="#64c486" />
    <rect x="9" y="2" width="2" height="2" fill="#64c486" />
  </svg>
);

export const PixelCross: React.FC<IconProps> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 12 12" shapeRendering="crispEdges" className={className} aria-hidden="true">
    <rect x="2" y="2" width="2" height="2" fill="#c42b48" />
    <rect x="8" y="2" width="2" height="2" fill="#c42b48" />
    <rect x="4" y="4" width="4" height="4" fill="#8c1d32" />
    <rect x="5" y="5" width="2" height="2" fill="#c42b48" />
    <rect x="2" y="8" width="2" height="2" fill="#c42b48" />
    <rect x="8" y="8" width="2" height="2" fill="#c42b48" />
  </svg>
);

export const PixelSword: React.FC<IconProps> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 12 12" shapeRendering="crispEdges" className={className} aria-hidden="true">
    <rect x="9" y="1" width="2" height="2" fill="#f8f1e2" />
    <rect x="7" y="3" width="2" height="2" fill="#a69ea8" />
    <rect x="5" y="5" width="2" height="2" fill="#a69ea8" />
    <rect x="3" y="7" width="2" height="2" fill="#f0be52" />
    <rect x="2" y="6" width="1" height="2" fill="#d4922a" />
    <rect x="4" y="8" width="2" height="1" fill="#d4922a" />
    <rect x="1" y="9" width="2" height="2" fill="#8c1d32" />
  </svg>
);

export const PixelScroll: React.FC<IconProps> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 12 12" shapeRendering="crispEdges" className={className} aria-hidden="true">
    <rect x="2" y="1" width="8" height="2" fill="#d4922a" />
    <rect x="3" y="3" width="6" height="6" fill="#efe3c8" />
    <rect x="4" y="4" width="4" height="1" fill="#8c1d32" />
    <rect x="4" y="6" width="4" height="1" fill="#3e3554" />
    <rect x="2" y="9" width="8" height="2" fill="#d4922a" />
  </svg>
);

export const PixelPlus: React.FC<IconProps> = ({ className = 'w-3 h-3' }) => (
  <svg viewBox="0 0 10 10" shapeRendering="crispEdges" className={className} aria-hidden="true">
    <rect x="4" y="1" width="2" height="8" fill="currentColor" />
    <rect x="1" y="4" width="8" height="2" fill="currentColor" />
  </svg>
);

export const PixelMinus: React.FC<IconProps> = ({ className = 'w-3 h-3' }) => (
  <svg viewBox="0 0 10 10" shapeRendering="crispEdges" className={className} aria-hidden="true">
    <rect x="1" y="4" width="8" height="2" fill="currentColor" />
  </svg>
);

export const PixelReplay: React.FC<IconProps> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 12 12" shapeRendering="crispEdges" className={className} aria-hidden="true">
    <rect x="3" y="2" width="6" height="2" fill="currentColor" />
    <rect x="2" y="4" width="2" height="4" fill="currentColor" />
    <rect x="8" y="4" width="2" height="3" fill="currentColor" />
    <rect x="3" y="8" width="5" height="2" fill="currentColor" />
    <rect x="1" y="3" width="3" height="1" fill="currentColor" />
    <rect x="2" y="1" width="2" height="2" fill="currentColor" />
  </svg>
);

/**
 * Diegetic Burning Wax Candle Timer:
 * Melts down continuously as remainingSec approaches 0.
 * Flame shifts to ember crimson in final seconds and puffs smoke when burned out.
 */
export const PixelCandleTimer: React.FC<{
  remainingSec: number;
  totalSec: number;
  className?: string;
}> = ({ remainingSec, totalSec, className = 'w-9 h-14' }) => {
  const ratio = Math.max(0, Math.min(1, remainingSec / Math.max(1, totalSec)));
  const waxHeight = Math.max(2, Math.round(ratio * 16)); // 2..16 px wax
  const waxTop = 22 - waxHeight;
  const isDanger = remainingSec <= 8 && remainingSec > 0;
  const isOut = remainingSec <= 0.05;

  return (
    <svg viewBox="0 0 16 28" shapeRendering="crispEdges" className={className} aria-hidden="true">
      {/* Candle holder brass dish */}
      <rect x="2" y="24" width="12" height="2" fill="#0c0916" />
      <rect x="3" y="22" width="10" height="2" fill="#d4922a" />
      <rect x="4" y="21" width="8" height="1" fill="#f0be52" />

      {/* Melting wax pillar */}
      <rect x="5" y={waxTop} width="6" height={waxHeight} fill="#efe3c8" />
      <rect x="9" y={waxTop} width="2" height={waxHeight} fill="#dfd3b8" />
      {/* Wax drip */}
      {waxHeight > 4 && <rect x="5" y={waxTop + 2} width="1" height="3" fill="#f8f1e2" />}

      {/* Black wick */}
      <rect x="7" y={waxTop - 2} width="2" height="2" fill="#231814" />

      {/* Flame or smoke */}
      {isOut ? (
        <g opacity="0.7">
          <rect x="7" y={waxTop - 5} width="2" height="2" fill="#a69ea8" />
          <rect x="8" y={waxTop - 8} width="2" height="2" fill="#6e657a" />
        </g>
      ) : (
        <g className="anim-candle-flicker" style={{ transformOrigin: `8px ${waxTop - 2}px` }}>
          <rect
            x="6"
            y={waxTop - 6}
            width="4"
            height="4"
            fill={isDanger ? '#c42b48' : '#d4922a'}
          />
          <rect
            x="7"
            y={waxTop - 8}
            width="2"
            height="4"
            fill={isDanger ? '#f0be52' : '#f0be52'}
          />
          <rect x="7" y={waxTop - 5} width="2" height="2" fill="#f8f1e2" />
        </g>
      )}
    </svg>
  );
};

/** Animated Pixel Quill Writing icon for TTS loading state (respects reduced motion) */
export const PixelQuillWriting: React.FC<IconProps & { tone?: 'light' | 'dark' }> = ({
  className = 'w-5 h-5',
  tone = 'light',
}) => {
  const nibColor = tone === 'dark' ? '#f8f1e2' : '#231814';
  const featherLight = '#f0be52';
  const featherMid = '#d4922a';
  const inkColor = tone === 'dark' ? '#f0be52' : '#8c1d32';

  return (
    <svg viewBox="0 0 16 14" shapeRendering="crispEdges" className={className} aria-hidden="true">
      {/* Parchment baseline & stepped ink trail */}
      <rect x="1" y="12" width="14" height="1" fill={nibColor} opacity="0.35" />
      <rect x="2" y="11" width="2" height="1" fill={inkColor} />
      <rect x="5" y="11" width="2" height="1" fill={inkColor} />
      <rect x="8" y="11" width="1" height="1" fill={inkColor} opacity="0.7" />
      {/* Animated writing feather quill */}
      <g className="anim-quill-write">
        <rect x="11" y="1" width="3" height="2" fill={featherLight} />
        <rect x="9" y="3" width="4" height="2" fill={featherLight} />
        <rect x="8" y="5" width="3" height="2" fill={featherMid} />
        <rect x="6" y="7" width="3" height="2" fill={featherMid} />
        <rect x="5" y="9" width="2" height="1" fill={nibColor} />
        <rect x="4" y="10" width="1" height="1" fill={inkColor} />
      </g>
    </svg>
  );
};

/** Pixel-stepped 5-bar audio visualizer driven by Web Audio AnalyserNode */
export const PixelSoundBars: React.FC<{
  levels: readonly number[];
  tone?: 'light' | 'dark';
  className?: string;
}> = ({ levels, tone = 'light', className = 'w-6 h-4' }) => {
  const activeColor = tone === 'dark' ? '#f0be52' : '#8c1d32';
  const peakColor = tone === 'dark' ? '#f8f1e2' : '#d4922a';
  const slots = [0, 1, 2, 3, 4];

  return (
    <svg viewBox="0 0 19 10" shapeRendering="crispEdges" className={className} aria-hidden="true">
      {slots.map((idx) => {
        const raw = levels[idx] ?? 0.25;
        const blocks = Math.max(2, Math.min(9, Math.round(2 + raw * 7)));
        const y = 10 - blocks;
        const x = idx * 4;
        return (
          <g key={idx}>
            <rect x={x} y={y} width="3" height={blocks} fill={activeColor} />
            {blocks >= 6 && <rect x={x} y={y} width="3" height="2" fill={peakColor} />}
          </g>
        );
      })}
    </svg>
  );
};

/** Hand-drawn pixel Medal for Top 3 daily leaderboard ranks */
export const PixelMedal: React.FC<{
  place: 1 | 2 | 3;
  className?: string;
}> = ({ place, className = 'w-3.5 h-3.5' }) => {
  const rim = place === 1 ? '#f0be52' : place === 2 ? '#e2e8f0' : '#d4922a';
  const core = place === 1 ? '#d4922a' : place === 2 ? '#94a3b8' : '#8c4a2e';
  const ribbon = place === 1 ? '#8c1d32' : place === 2 ? '#3b8558' : '#261e40';

  return (
    <svg viewBox="0 0 12 12" shapeRendering="crispEdges" className={className} aria-hidden="true">
      <rect x="3" y="1" width="2" height="3" fill={ribbon} />
      <rect x="7" y="1" width="2" height="3" fill={ribbon} />
      <rect x="3" y="4" width="6" height="7" fill="#0c0916" />
      <rect x="2" y="5" width="8" height="5" fill="#0c0916" />
      <rect x="3" y="5" width="6" height="5" fill={rim} />
      <rect x="4" y="6" width="4" height="3" fill={core} />
      <rect x="5" y="6" width="2" height="2" fill="#f8f1e2" opacity="0.85" />
    </svg>
  );
};

/** Hand-drawn pixel Edit pencil for player display name rename */
export const PixelEdit: React.FC<IconProps> = ({ className = 'w-3 h-3' }) => (
  <svg viewBox="0 0 12 12" shapeRendering="crispEdges" className={className} aria-hidden="true">
    <rect x="8" y="1" width="3" height="3" fill="#f0be52" />
    <rect x="6" y="3" width="3" height="3" fill="#d4922a" />
    <rect x="4" y="5" width="3" height="3" fill="#efe3c8" />
    <rect x="2" y="7" width="3" height="3" fill="#efe3c8" />
    <rect x="1" y="9" width="2" height="2" fill="#8c1d32" />
  </svg>
);

export const PixelCalendar: React.FC<IconProps> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 12 12" shapeRendering="crispEdges" className={className} aria-hidden="true">
    <rect x="3" y="1" width="2" height="2" fill="#f0be52" />
    <rect x="7" y="1" width="2" height="2" fill="#f0be52" />
    <rect x="1" y="2" width="10" height="9" fill="#0c0916" />
    <rect x="2" y="3" width="8" height="2" fill="#8c1d32" />
    <rect x="2" y="5" width="8" height="5" fill="#efe3c8" />
    <rect x="3" y="6" width="2" height="1" fill="#3e3554" />
    <rect x="7" y="6" width="2" height="1" fill="#3e3554" />
    <rect x="3" y="8" width="2" height="1" fill="#3b8558" />
    <rect x="7" y="8" width="2" height="1" fill="#d4922a" />
  </svg>
);

export const PixelCards: React.FC<IconProps> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 12 12" shapeRendering="crispEdges" className={className} aria-hidden="true">
    <rect x="4" y="1" width="6" height="8" fill="#d4922a" />
    <rect x="2" y="3" width="6" height="8" fill="#0c0916" />
    <rect x="3" y="4" width="4" height="6" fill="#efe3c8" />
    <rect x="4" y="5" width="2" height="2" fill="#8c1d32" />
    <rect x="4" y="8" width="2" height="1" fill="#d4922a" />
  </svg>
);

export const PixelMap: React.FC<IconProps> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 12 12" shapeRendering="crispEdges" className={className} aria-hidden="true">
    <rect x="1" y="2" width="10" height="8" fill="#0c0916" />
    <rect x="2" y="3" width="3" height="6" fill="#64c486" />
    <rect x="5" y="4" width="2" height="5" fill="#d4922a" />
    <rect x="7" y="3" width="3" height="6" fill="#efe3c8" />
    <rect x="8" y="4" width="1" height="2" fill="#c42b48" />
  </svg>
);

export const PixelShare: React.FC<IconProps> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 12 12" shapeRendering="crispEdges" className={className} aria-hidden="true">
    <rect x="7" y="1" width="3" height="3" fill="currentColor" />
    <rect x="2" y="5" width="3" height="3" fill="currentColor" />
    <rect x="7" y="8" width="3" height="3" fill="currentColor" />
    <rect x="5" y="4" width="2" height="1" fill="currentColor" />
    <rect x="5" y="7" width="2" height="1" fill="currentColor" />
  </svg>
);

export const PixelDownload: React.FC<IconProps> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 12 12" shapeRendering="crispEdges" className={className} aria-hidden="true">
    <rect x="5" y="1" width="2" height="6" fill="currentColor" />
    <rect x="3" y="5" width="2" height="2" fill="currentColor" />
    <rect x="7" y="5" width="2" height="2" fill="currentColor" />
    <rect x="2" y="9" width="8" height="2" fill="currentColor" />
  </svg>
);

export const PixelUsers: React.FC<IconProps> = ({ className = 'w-3.5 h-3.5' }) => (
  <svg viewBox="0 0 12 12" shapeRendering="crispEdges" className={className} aria-hidden="true">
    <rect x="3" y="2" width="2" height="2" fill="currentColor" />
    <rect x="7" y="2" width="2" height="2" fill="currentColor" />
    <rect x="2" y="5" width="4" height="4" fill="currentColor" />
    <rect x="6" y="6" width="4" height="4" fill="currentColor" opacity="0.8" />
  </svg>
);

export const PixelMusic: React.FC<IconProps> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 12 12" shapeRendering="crispEdges" className={className} aria-hidden="true">
    <rect x="4" y="2" width="6" height="2" fill="#f0be52" />
    <rect x="4" y="4" width="2" height="5" fill="#f0be52" />
    <rect x="8" y="4" width="2" height="4" fill="#f0be52" />
    <rect x="2" y="8" width="3" height="2" fill="#efe3c8" />
    <rect x="6" y="7" width="3" height="2" fill="#efe3c8" />
  </svg>
);



