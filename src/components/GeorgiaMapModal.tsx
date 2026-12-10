import React, { useMemo, useState } from 'react';
import {
  ABKHAZIA_INTERNAL_BORDER_POINTS,
  GEORGIA_LANDMARK_PINS,
  GEORGIA_MAIN_OUTLINE_POINTS,
  GEORGIA_REGIONS,
  GeorgiaLandmarkPin,
  TAO_KLARJETI_BORDER_POINTS,
  TSKHINVALI_REGION_POLYGON_POINTS,
} from '../data/georgiaMapData';
import { getUi } from '../data/i18n';
import { MONARCHS } from '../data/monarchs';
import { useReducedMotion, useSpringValue } from '../game/springs';
import { Language } from '../types/game';
import { soundFx } from '../utils/sound';
import { LandmarkPreview } from './LandmarkPreview';
import { PixelCross, PixelMap } from './PixelIcons';

interface GeorgiaMapModalProps {
  open: boolean;
  unlockedKingIds: string[];
  language: Language;
  onClose: () => void;
}

export const GeorgiaMapModal: React.FC<GeorgiaMapModalProps> = ({
  open,
  unlockedKingIds,
  language,
  onClose,
}) => {
  const ui = getUi(language);
  const reduced = useReducedMotion();
  const spring = useSpringValue(open ? 1 : 0, 0);

  const unlockedSet = useMemo(() => new Set(unlockedKingIds), [unlockedKingIds]);

  const unlockedLandmarkSet = useMemo(() => {
    const visited = new Set<string>();
    for (const m of MONARCHS) {
      if (unlockedSet.has(m.id)) {
        visited.add(m.landmark.wikiEnTitle);
      }
    }
    return visited;
  }, [unlockedSet]);

  const [selectedPin, setSelectedPin] = useState<GeorgiaLandmarkPin | null>(
    () =>
      GEORGIA_LANDMARK_PINS.find((p) => unlockedLandmarkSet.has(p.wikiEnTitle)) ??
      GEORGIA_LANDMARK_PINS[0] ??
      null
  );

  if (!open) return null;

  const scale = reduced ? 1 : 0.96 + 0.04 * spring;
  const opacity = Math.max(0, Math.min(1, spring));

  const selectedMonarchs = selectedPin
    ? MONARCHS.filter((m) => m.landmark.wikiEnTitle === selectedPin.wikiEnTitle)
    : [];
  const selectedSampleMonarch = selectedMonarchs[0] ?? MONARCHS[0];
  const selectedRegion = selectedPin
    ? GEORGIA_REGIONS.find((r) => r.id === selectedPin.regionId)
    : null;
  const isSelectedVisited = selectedPin
    ? unlockedLandmarkSet.has(selectedPin.wikiEnTitle)
    : false;

  return (
    <div
      className="fixed inset-0 z-50 bg-[#0c0916]/85 flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label={ui.mapTitle}
      data-testid="georgia-map-modal"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          soundFx.playPress();
          onClose();
        }
      }}
    >
      <div
        className="artifact-manuscript w-full max-w-4xl max-h-[92vh] p-4 sm:p-6 flex flex-col gap-3.5 my-auto"
        style={{ transform: `scale(${scale})`, opacity, transformOrigin: 'center center' }}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b-2 border-[#dfd3b8] pb-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <PixelMap className="w-6 h-6 shrink-0" />
            <div className="min-w-0">
              <h2
                className={`text-lg sm:text-xl font-extrabold text-[#8c1d32] ${
                  language === 'en' ? 'font-pixel' : 'font-ka-serif'
                }`}
              >
                {ui.mapTitle}
              </h2>
              <p className="text-[11px] sm:text-xs text-[#3e3554] mt-0.5 leading-snug">
                {ui.mapSubtitle}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              soundFx.playPress();
              onClose();
            }}
            data-testid="georgia-map-close-btn"
            className="px-btn bg-[#261e40] text-[#f8f1e2] p-2 min-w-[38px] min-h-[38px] flex items-center justify-center cursor-pointer shrink-0"
            aria-label={ui.closeBtn}
          >
            <PixelCross className="w-4 h-4" />
          </button>
        </div>

        {/* Counter Strip */}
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-[#231814]">
          <span className="font-mono-num">
            {ui.mapDiscoveredCount(unlockedLandmarkSet.size, GEORGIA_LANDMARK_PINS.length)}
          </span>
          <div className="flex items-center gap-3 text-[11px]">
            <span className="inline-flex items-center gap-1">
              <span className="w-2.5 h-2.5 bg-[#f0be52] border border-[#0c0916] inline-block" />
              {ui.mapVisitedBadge}
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2.5 h-2.5 bg-[#6e657a] border border-[#0c0916] inline-block" />
              {ui.mapUnvisitedBadge}
            </span>
          </div>
        </div>

        {/* Pixel-Art Map of Georgia (with Abkhazia & Tskhinvali Region inside borders) */}
        <div className="px-frame p-2 bg-[#17112b] overflow-hidden">
          <svg
            viewBox="0 0 600 340"
            shapeRendering="crispEdges"
            className="w-full h-auto max-h-[360px] select-none"
            data-testid="georgia-map-svg"
          >
            {/* Sea & Sky Backdrop */}
            <rect width="600" height="340" fill="#17112b" />
            <polygon
              points="0,0 156,0 156,144 134,218 112,248 112,340 0,340"
              fill="#1f1d45"
            />
            {/* Pixel waves in Black Sea */}
            {[86, 128, 174, 214].map((wy) => (
              <rect key={wy} x="22" y={wy} width="26" height="2" fill="#3e3554" />
            ))}
            <text
              x="44"
              y="156"
              fill="#a69ea8"
              fontSize="10"
              fontWeight="bold"
              className="font-ka"
            >
              {language === 'ka' ? 'შავი ზღვა' : 'Black Sea'}
            </text>

            {/* Historic Tao-Klarjeti Southern Callout Box */}
            <polygon
              points={TAO_KLARJETI_BORDER_POINTS}
              fill="#261e40"
              stroke="#6e657a"
              strokeWidth="2"
              strokeDasharray="4 3"
            />

            {/* Main Internationally Recognized Territory of Georgia (incl. Abkhazia & Tskhinvali) */}
            <polygon
              points={GEORGIA_MAIN_OUTLINE_POINTS}
              fill="#3b8558"
              stroke="#0c0916"
              strokeWidth="4"
            />
            <polygon
              points={GEORGIA_MAIN_OUTLINE_POINTS}
              fill="none"
              stroke="#f0be52"
              strokeWidth="1.5"
            />

            {/* Tskhinvali Region Internal Administrative Polygon */}
            <polygon
              points={TSKHINVALI_REGION_POLYGON_POINTS}
              fill="#2f6e49"
              stroke="#efe3c8"
              strokeWidth="1.5"
              strokeDasharray="3 3"
            />

            {/* Abkhazia Internal Regional Boundary */}
            <polyline
              points={ABKHAZIA_INTERNAL_BORDER_POINTS}
              fill="none"
              stroke="#efe3c8"
              strokeWidth="1.5"
              strokeDasharray="3 3"
            />

            {/* Greater Caucasus Stepped Ridge Accent Pixels */}
            {[116, 178, 224, 276, 336, 386, 442].map((mx, i) => (
              <polygon
                key={mx}
                points={`${mx},${84 + (i % 2) * 8} ${mx + 8},${74 + (i % 2) * 8} ${mx + 16},${84 + (i % 2) * 8}`}
                fill="#efe3c8"
                opacity="0.35"
              />
            ))}

            {/* Bilingual Region Labels (including Abkhazia and Tskhinvali Region) */}
            {GEORGIA_REGIONS.map((region) => (
              <text
                key={region.id}
                x={region.x}
                y={region.y}
                textAnchor="middle"
                fill={region.isOutsideModernBorder ? '#a69ea8' : '#f8f1e2'}
                fontSize={region.id === 'abkhazia' || region.id === 'tskhinvali_region' ? '9.5' : '8.5'}
                fontWeight="bold"
                className="font-ka pointer-events-none"
                style={{ textShadow: '1px 1px 0 #0c0916' }}
              >
                {region.label[language]}
              </text>
            ))}

            {/* All 30 Monument Pins */}
            {GEORGIA_LANDMARK_PINS.map((pin) => {
              const visited = unlockedLandmarkSet.has(pin.wikiEnTitle);
              const isSelected = selectedPin?.wikiEnTitle === pin.wikiEnTitle;
              return (
                <g
                  key={pin.wikiEnTitle}
                  transform={`translate(${pin.x}, ${pin.y})`}
                  className="cursor-pointer"
                  onClick={() => {
                    soundFx.playPress();
                    setSelectedPin(pin);
                  }}
                >
                  {isSelected && (
                    <rect
                      x="-7"
                      y="-7"
                      width="14"
                      height="14"
                      fill="none"
                      stroke="#f8f1e2"
                      strokeWidth="2"
                    />
                  )}
                  <rect
                    x="-5"
                    y="-5"
                    width="10"
                    height="10"
                    fill="#0c0916"
                  />
                  <rect
                    x="-3"
                    y="-3"
                    width="6"
                    height="6"
                    fill={visited ? '#f0be52' : '#6e657a'}
                  />
                  {visited && (
                    <rect x="-1" y="-1" width="2" height="2" fill="#8c1d32" />
                  )}
                </g>
              );
            })}
          </svg>
        </div>

        {/* Selected Monument Inspector Strip */}
        {selectedPin ? (
          <div
            data-testid="map-pin-inspector"
            className="px-frame p-3 flex items-center gap-3 bg-[#17112b] text-[#f8f1e2]"
          >
            <div className="w-24 h-16 shrink-0 border-2 border-[#0c0916] overflow-hidden">
              <LandmarkPreview
                type={selectedPin.type}
                palette={selectedSampleMonarch.landmark.palette}
                className="w-full h-full block"
              />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm font-extrabold text-[#f0be52]">
                  {selectedPin.name[language]}
                </span>
                <span
                  className={`px-1.5 py-0.5 text-[10px] font-bold border border-[#0c0916] ${
                    isSelectedVisited
                      ? 'bg-[#3b8558] text-[#f8f1e2]'
                      : 'bg-[#261e40] text-[#a69ea8]'
                  }`}
                >
                  {isSelectedVisited ? ui.mapVisitedBadge : ui.mapUnvisitedBadge}
                </span>
              </div>
              {selectedRegion && (
                <div className="text-xs font-semibold text-[#efe3c8] mt-0.5">
                  {selectedRegion.label[language]}
                </div>
              )}
              <div className="text-[11px] text-[#a69ea8] truncate mt-0.5">
                {selectedMonarchs
                  .map((m) => (unlockedSet.has(m.id) ? m.name[language] : '???'))
                  .join(' · ')}
              </div>
            </div>
          </div>
        ) : (
          <div className="text-xs text-[#3e3554] font-semibold">{ui.mapPickPrompt}</div>
        )}
      </div>
    </div>
  );
};
