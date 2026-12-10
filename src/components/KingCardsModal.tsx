import React, { useEffect, useMemo, useState } from 'react';
import { getUi } from '../data/i18n';
import { MONARCHS } from '../data/monarchs';
import { useReducedMotion, useSpringValue } from '../game/springs';
import { Language } from '../types/game';
import {
  CachedPixelPortrait,
  getImmediateFallbackPortrait,
  getOrGenerateKingPortrait,
} from '../utils/kingPortraits';
import { soundFx } from '../utils/sound';
import { LandmarkPreview } from './LandmarkPreview';
import { PixelCards, PixelCross, PixelCrown } from './PixelIcons';

interface KingCardsModalProps {
  open: boolean;
  unlockedKingIds: string[];
  recentUnlockIds: string[];
  language: Language;
  onClose: () => void;
}

export const KingCardsModal: React.FC<KingCardsModalProps> = ({
  open,
  unlockedKingIds,
  recentUnlockIds,
  language,
  onClose,
}) => {
  const ui = getUi(language);
  const reduced = useReducedMotion();
  const spring = useSpringValue(open ? 1 : 0, 0);
  const [filter, setFilter] = useState<'all' | 'unlocked'>('all');
  const [portraits, setPortraits] = useState<Record<string, CachedPixelPortrait>>({});

  const unlockedSet = useMemo(() => new Set(unlockedKingIds), [unlockedKingIds]);
  const recentSet = useMemo(() => new Set(recentUnlockIds), [recentUnlockIds]);

  const sortedMonarchs = useMemo(
    () => [...MONARCHS].sort((a, b) => a.startYear - b.startYear),
    []
  );

  const visibleMonarchs = useMemo(
    () =>
      filter === 'unlocked'
        ? sortedMonarchs.filter((m) => unlockedSet.has(m.id))
        : sortedMonarchs,
    [filter, sortedMonarchs, unlockedSet]
  );

  // Immediately hydrate cached/fallback portraits & gently resolve Wikipedia/Google photo sources (2 concurrent)
  useEffect(() => {
    if (!open || unlockedKingIds.length === 0) return;
    const unlockedMonarchs = sortedMonarchs.filter((m) => unlockedSet.has(m.id));
    if (unlockedMonarchs.length === 0) return;

    const initialMap: Record<string, CachedPixelPortrait> = {};
    for (const m of unlockedMonarchs) {
      initialMap[m.id] = getImmediateFallbackPortrait(m);
    }
    setPortraits((prev) => ({ ...initialMap, ...prev }));

    const controller = new AbortController();
    let nextIdx = 0;

    const worker = async () => {
      while (!controller.signal.aborted && nextIdx < unlockedMonarchs.length) {
        const idx = nextIdx++;
        const monarch = unlockedMonarchs[idx];
        if (!monarch) continue;
        const resolved = await getOrGenerateKingPortrait(monarch, controller.signal);
        if (!controller.signal.aborted) {
          setPortraits((prev) => ({ ...prev, [monarch.id]: resolved }));
        }
      }
    };

    void Promise.all([worker(), worker()]);
    return () => controller.abort();
  }, [open, unlockedKingIds, sortedMonarchs, unlockedSet]);

  if (!open) return null;

  const scale = reduced ? 1 : 0.96 + 0.04 * spring;
  const opacity = Math.max(0, Math.min(1, spring));

  return (
    <div
      className="fixed inset-0 z-50 bg-[#0c0916]/85 flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label={ui.kingCardsTitle}
      data-testid="king-cards-modal"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          soundFx.playPress();
          onClose();
        }
      }}
    >
      <div
        className="artifact-manuscript w-full max-w-4xl max-h-[90vh] p-4 sm:p-6 flex flex-col gap-4 my-auto"
        style={{ transform: `scale(${scale})`, opacity, transformOrigin: 'center center' }}
      >
        {/* Header + Counter */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b-2 border-[#dfd3b8] pb-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <PixelCards className="w-6 h-6 shrink-0" />
            <div>
              <h2
                className={`text-lg sm:text-xl font-extrabold text-[#8c1d32] ${
                  language === 'en' ? 'font-pixel' : 'font-ka-serif'
                }`}
              >
                {ui.kingCardsTitle}
              </h2>
              <div
                data-testid="king-cards-counter"
                className="text-xs font-extrabold font-mono-num text-[#3e3554]"
              >
                {ui.kingCardsProgress(unlockedSet.size, MONARCHS.length)}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="px-frame p-0.5 flex items-center gap-0.5">
              <button
                type="button"
                onClick={() => {
                  soundFx.playPress();
                  setFilter('all');
                }}
                className={`px-2.5 py-1 text-[11px] font-bold cursor-pointer ${
                  filter === 'all' ? 'bg-[#8c1d32] text-[#f8f1e2]' : 'text-[#efe3c8]'
                }`}
              >
                {language === 'ka' ? `ყველა (${MONARCHS.length})` : `All (${MONARCHS.length})`}
              </button>
              <button
                type="button"
                onClick={() => {
                  soundFx.playPress();
                  setFilter('unlocked');
                }}
                className={`px-2.5 py-1 text-[11px] font-bold cursor-pointer ${
                  filter === 'unlocked' ? 'bg-[#3b8558] text-[#f8f1e2]' : 'text-[#efe3c8]'
                }`}
              >
                {language === 'ka'
                  ? `გახსნილი (${unlockedSet.size})`
                  : `Unlocked (${unlockedSet.size})`}
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                soundFx.playPress();
                onClose();
              }}
              data-testid="king-cards-close-btn"
              className="px-btn bg-[#261e40] text-[#f8f1e2] p-2 min-w-[38px] min-h-[38px] flex items-center justify-center cursor-pointer"
              aria-label={ui.closeBtn}
            >
              <PixelCross className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Cards Grid */}
        <div className="overflow-y-auto pr-1 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {visibleMonarchs.length === 0 ? (
            <div className="col-span-full py-12 text-center text-sm font-bold text-[#3e3554]">
              {ui.kingCardsLockedLabel}
            </div>
          ) : (
            visibleMonarchs.map((m) => {
              const unlocked = unlockedSet.has(m.id);
              const isRecent = recentSet.has(m.id);
              const portrait = unlocked ? portraits[m.id] ?? getImmediateFallbackPortrait(m) : null;
              const googleRef = portrait?.googleSources?.[0];

              return (
                <article
                  key={m.id}
                  data-testid={`king-card-${m.id}`}
                  className={`px-frame p-3 flex flex-col gap-2 transition-transform ${
                    unlocked ? 'bg-[#17112b]' : 'bg-[#0c0916]/90 opacity-75'
                  } ${isRecent && !reduced ? 'anim-gold-flash' : ''}`}
                >
                  {unlocked && portrait ? (
                    <div className="flex items-stretch gap-2 h-24">
                      {/* Game-style Pixel-Art Monarch Portrait (Wikipedia / Google grounded) */}
                      <div className="relative w-24 h-24 shrink-0 border-2 border-[#0c0916] bg-[#17112b] overflow-hidden">
                        <img
                          src={portrait.pixelDataUrl}
                          alt={m.name[language]}
                          referrerPolicy="no-referrer"
                          data-testid={`king-portrait-${m.id}`}
                          className="w-full h-full object-cover block"
                          style={{ imageRendering: 'pixelated' }}
                        />
                        {isRecent && (
                          <span className="absolute top-0.5 left-0.5 bg-[#f0be52] text-[#0c0916] border border-[#0c0916] px-1 py-0.5 text-[8px] leading-none font-extrabold">
                            {ui.kingCardJustUnlocked}
                          </span>
                        )}
                      </div>

                      {/* Era Landmark Pixel Illustration */}
                      <div className="relative flex-1 h-24 border-2 border-[#0c0916] overflow-hidden">
                        <LandmarkPreview
                          type={m.landmark.type}
                          palette={m.landmark.palette}
                          className="w-full h-full block"
                        />
                      </div>
                    </div>
                  ) : (
                    <div className="relative border-2 border-[#0c0916] overflow-hidden">
                      <div className="w-full h-24 bg-[#261e40] flex flex-col items-center justify-center gap-1 px-2 text-center">
                        <PixelCrown className="w-5 h-5 opacity-45" state="upcoming" />
                        <span className="text-[10px] font-bold text-[#a69ea8]">
                          {ui.kingCardsLockedLabel}
                        </span>
                      </div>
                    </div>
                  )}

                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="text-xs sm:text-sm font-extrabold text-[#f8f1e2] truncate">
                        {unlocked ? m.name[language] : '???'}
                      </h3>
                      <div className="text-[11px] font-mono-num text-[#f0be52]">
                        {m.reignLabel[language]}
                      </div>
                    </div>
                    {unlocked && (
                      <PixelCrown className="w-4 h-4 shrink-0" state="perfect" />
                    )}
                  </div>

                  {unlocked && portrait ? (
                    <>
                      <div className="text-[10px] font-bold text-[#a69ea8] truncate">
                        {m.landmark.name[language]}
                      </div>
                      <p className="text-[11px] text-[#efe3c8]/90 font-ka-serif leading-snug line-clamp-3">
                        {m.summary[language]}
                      </p>
                      <div className="mt-auto pt-1.5 border-t border-[#3e3554] flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10px] text-[#a69ea8]">
                        <span>{ui.portraitSourceLabel}</span>
                        <a
                          href={
                            portrait.commonsFilePageUrl ||
                            (language === 'ka'
                              ? `https://ka.wikipedia.org/wiki/${encodeURIComponent(m.wikiKaTitle)}`
                              : portrait.wikipediaUrl)
                          }
                          target="_blank"
                          rel="noopener noreferrer"
                          className="underline text-[#efe3c8] hover:text-[#f0be52]"
                        >
                          {ui.portraitSourceWiki}
                        </a>
                        <a
                          href={
                            googleRef?.url ||
                            `https://www.google.com/search?tbm=isch&q=${encodeURIComponent(
                              `${m.name[language]} ${language === 'ka' ? 'მეფე პორტრეტი' : 'Georgia monarch portrait'}`
                            )}`
                          }
                          target="_blank"
                          rel="noopener noreferrer"
                          className="underline text-[#efe3c8] hover:text-[#f0be52]"
                        >
                          {ui.portraitSourceGoogle}
                        </a>
                      </div>
                    </>
                  ) : (
                    <div className="text-[10px] text-[#6e657a] font-ka">
                      {m.periodLabel[language]}
                    </div>
                  )}
                </article>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
