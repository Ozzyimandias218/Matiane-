import React from 'react';
import { LandmarkPalette, LandmarkType } from '../types/game';

interface LandmarkPreviewProps {
  type: LandmarkType;
  palette: LandmarkPalette;
  className?: string;
}

export const LandmarkPreview: React.FC<LandmarkPreviewProps> = ({
  type,
  palette: p,
  className = 'w-full h-24',
}) => {
  const renderStructure = () => {
    switch (type) {
      case 'cruciform_cathedral':
        return (
          <g>
            <rect x="8" y="142" width="152" height="4" fill="#0c0916" opacity="0.45" />
            <rect x="12" y="122" width="144" height="20" fill={p.stoneShadow} />
            <rect x="34" y="94" width="100" height="48" fill={p.stone} />
            <polygon points="34,94 52,82 68,94" fill={p.roof} />
            <polygon points="100,94 116,82 134,94" fill={p.roof} />
            <rect x="54" y="76" width="60" height="66" fill={p.stoneHighlight} />
            <rect x="58" y="80" width="52" height="62" fill={p.stone} />
            <rect x="70" y="50" width="28" height="28" fill={p.stoneHighlight} />
            <polygon points="84,26 64,50 104,50" fill={p.roof} />
            <rect x="83" y="14" width="2" height="12" fill={p.accent} />
            <rect x="80" y="18" width="8" height="2" fill={p.accent} />
            <rect x="81" y="58" width="6" height="10" fill={p.accent} opacity="0.9" />
            <rect x="79" y="116" width="10" height="26" fill="#231814" />
          </g>
        );
      case 'domed_church':
        return (
          <g>
            <rect x="14" y="142" width="140" height="4" fill="#0c0916" opacity="0.45" />
            <rect x="22" y="126" width="124" height="16" fill={p.stoneShadow} />
            <rect x="44" y="88" width="80" height="44" fill={p.stone} />
            <polygon points="44,88 84,70 124,88" fill={p.roof} />
            <rect x="70" y="48" width="28" height="24" fill={p.stoneHighlight} />
            <polygon points="84,26 65,48 103,48" fill={p.roof} />
            <rect x="83" y="16" width="2" height="10" fill={p.accent} />
            <rect x="80" y="19" width="8" height="2" fill={p.accent} />
            <rect x="82" y="54" width="4" height="11" fill={p.accent} opacity="0.85" />
            <rect x="78" y="106" width="12" height="36" fill="#231814" />
          </g>
        );
      case 'hilltop_fortress':
        return (
          <g>
            <polygon points="4,144 26,108 144,104 166,144" fill={p.stoneShadow} />
            <rect x="26" y="88" width="116" height="42" fill={p.stone} />
            <rect x="44" y="70" width="80" height="24" fill={p.stoneHighlight} />
            <rect x="20" y="68" width="22" height="66" fill={p.stoneHighlight} />
            <rect x="126" y="68" width="22" height="66" fill={p.stone} />
            {[20, 28, 36, 126, 134, 142].map((cx) => (
              <rect key={cx} x={cx} y="63" width="5" height="5" fill={p.stoneHighlight} />
            ))}
            {[56, 68, 80, 92, 104].map((cx) => (
              <rect key={cx} x={cx} y="59" width="6" height="5" fill={p.roof} />
            ))}
            <rect x="29" y="78" width="4" height="7" fill={p.accent} />
            <rect x="135" y="78" width="4" height="7" fill={p.accent} />
            <rect x="75" y="106" width="18" height="34" fill="#231814" />
          </g>
        );
      case 'mountain_tower':
        return (
          <g>
            <polygon points="8,144 42,104 102,100 158,144" fill={p.stoneShadow} />
            <polygon points="44,122 50,40 72,40 78,122" fill={p.stoneHighlight} />
            <polygon points="61,40 72,40 78,122 61,122" fill={p.stone} />
            <polygon points="61,20 48,34 74,34" fill={p.roof} />
            <rect x="86" y="80" width="46" height="36" fill={p.stone} />
            <rect x="100" y="62" width="18" height="20" fill={p.stoneHighlight} />
            <polygon points="109,46 97,62 121,62" fill={p.roof} />
            <rect x="108" y="38" width="2" height="8" fill={p.accent} />
            <rect x="58" y="54" width="5" height="8" fill={p.accent} />
            <rect x="104" y="94" width="9" height="22" fill="#231814" />
          </g>
        );
      case 'cave_monastery':
        return (
          <g>
            <polygon points="6,144 16,66 74,52 142,58 164,78 166,144" fill={p.stone} />
            <polygon points="16,66 74,52 142,58 142,76 16,80" fill={p.stoneHighlight} />
            {[28, 48, 68, 88, 108, 128].map((cx, i) => (
              <g key={cx}>
                <rect x={cx} y="78" width="12" height="14" fill="#231814" />
                <rect x={cx + 3} y="83" width="6" height="5" fill={p.accent} opacity={i % 2 === 0 ? 0.85 : 0.4} />
              </g>
            ))}
            <rect x="74" y="94" width="22" height="50" fill={p.stoneHighlight} />
            <rect x="78" y="100" width="14" height="14" fill="#231814" />
            <polygon points="85,82 73,94 97,94" fill={p.roof} />
            <rect x="84" y="74" width="2" height="8" fill={p.accent} />
          </g>
        );
      case 'royal_palace':
        return (
          <g>
            <rect x="12" y="108" width="144" height="36" fill={p.stoneShadow} />
            <rect x="8" y="88" width="18" height="56" fill={p.stone} />
            <rect x="142" y="88" width="18" height="56" fill={p.stone} />
            <polygon points="17,76 6,88 28,88" fill={p.roof} />
            <polygon points="151,76 140,88 162,88" fill={p.roof} />
            <rect x="34" y="74" width="100" height="70" fill={p.stoneHighlight} />
            <polygon points="30,74 84,52 138,74" fill={p.roof} />
            <rect x="42" y="94" width="84" height="8" fill="#593524" />
            {[48, 68, 88, 108].map((ax) => (
              <g key={ax}>
                <rect x={ax} y="80" width="10" height="10" fill={p.accent} opacity="0.85" />
                <rect x={ax} y="108" width="10" height="16" fill="#231814" />
              </g>
            ))}
            <rect x="75" y="114" width="18" height="28" fill="#231814" />
          </g>
        );
    }
  };

  return (
    <svg
      viewBox="0 0 168 156"
      shapeRendering="crispEdges"
      preserveAspectRatio="xMidYMax slice"
      className={className}
      aria-hidden="true"
    >
      {/* Twilight sky backdrop & distant hills */}
      <rect width="168" height="156" fill="#261e40" />
      <rect y="0" width="168" height="56" fill="#17112b" />
      <rect x="16" y="18" width="2" height="2" fill="#f0be52" opacity="0.7" />
      <rect x="142" y="24" width="2" height="2" fill="#efe3c8" opacity="0.6" />
      <polygon points="0,136 44,98 92,126 134,94 168,128 168,156 0,156" fill="#3e3554" />
      <rect y="142" width="168" height="14" fill="#231814" />
      {renderStructure()}
    </svg>
  );
};
