import React, { useEffect, useState } from 'react';
import { getUi } from '../data/i18n';
import { MONARCHS } from '../data/monarchs';
import { formatCountdown, getDailyChronicleQuote } from '../game/daily';
import { useReducedMotion, useSpringValue } from '../game/springs';
import { Language } from '../types/game';
import { soundFx } from '../utils/sound';
import { AudioControls } from './AudioControls';
import { BolnisiEmblem, TravelerSprite } from './PixelArt';
import {
  PixelCalendar,
  PixelCards,
  PixelCoin,
  PixelCrown,
  PixelFlame,
  PixelMap,
} from './PixelIcons';
import { ScenicBackdrop } from './ScenicBackdrop';
import { VoiceQuotePlayer } from './VoiceQuotePlayer';

interface TitleScreenProps {
  language: Language;
  onToggleLanguage: (lang: Language) => void;
  muted: boolean;
  musicVolume: number;
  sfxVolume: number;
  onToggleMute: () => void;
  onChangeMusicVolume: (vol: number) => void;
  onChangeSfxVolume: (vol: number) => void;
  onUnlockAudio: () => void;
  dateKey: string;
  msUntilReset: number;
  dailyStreak: number;
  bestScore: number;
  hasCompletedToday: boolean;
  unlockedKingsCount: number;
  onStartDaily: () => void;
  onViewTodayResult: () => void;
  onStartPractice: () => void;
  onOpenArchive: () => void;
  onOpenKingCards: () => void;
  onOpenGeorgiaMap: () => void;
}

const TITLE_LANDMARK =
  MONARCHS.find((m) => m.id === 'bagrat_iii')?.landmark ?? MONARCHS[0].landmark;

export const TitleScreen: React.FC<TitleScreenProps> = ({
  language,
  onToggleLanguage,
  muted,
  musicVolume,
  sfxVolume,
  onToggleMute,
  onChangeMusicVolume,
  onChangeSfxVolume,
  onUnlockAudio,
  dateKey,
  msUntilReset,
  dailyStreak,
  bestScore,
  hasCompletedToday,
  unlockedKingsCount,
  onStartDaily,
  onViewTodayResult,
  onStartPractice,
  onOpenArchive,
  onOpenKingCards,
  onOpenGeorgiaMap,
}) => {
  const ui = getUi(language);
  const reduced = useReducedMotion();
  const [entered, setEntered] = useState(false);
  const dailyQuote = getDailyChronicleQuote(dateKey);

  useEffect(() => {
    setEntered(true);
    soundFx.setScene('title');
  }, []);

  const entranceSpring = useSpringValue(entered ? 1 : 0, 0);
  const panelScale = reduced ? 1 : 0.97 + 0.03 * entranceSpring;
  const panelOpacity = Math.max(0, Math.min(1, entranceSpring));

  return (
    <div className="min-h-screen flex flex-col justify-between bg-[#17112b] text-[#f8f1e2] relative overflow-hidden">
      {/* Grounded pixel-art world scene */}
      <ScenicBackdrop
        lighting="golden"
        landmark={TITLE_LANDMARK}
        className="absolute inset-0 w-full h-full object-cover"
      />

      {/* Unboxed top corner HUD over soft sky gradient */}
      <header className="relative z-40 hud-top-scrim w-full px-4 sm:px-7 pt-3 pb-5 flex items-center justify-between gap-4">
        <div className="flex items-center gap-2 text-xs sm:text-sm text-[#efe3c8] font-mono-num drop-shadow-[0_2px_0_#0c0916]">
          <PixelCrown className="w-4 h-4 shrink-0" state="lit" />
          <span>{dateKey}</span>
          <span aria-hidden="true" className="text-[#a69ea8]">·</span>
          <span className="text-[#f0be52]">UTC+4</span>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2" role="group" aria-label="Language">
            <button
              type="button"
              onClick={() => {
                onUnlockAudio();
                soundFx.playPress();
                onToggleLanguage('ka');
              }}
              className={`px-1.5 py-1 text-xs font-bold whitespace-nowrap cursor-pointer min-h-[36px] drop-shadow-[0_2px_0_#0c0916] transition-transform active:scale-[0.97] ${
                language === 'ka'
                  ? 'text-[#f0be52] border-b-2 border-[#f0be52]'
                  : 'text-[#a69ea8] hover:text-[#f8f1e2]'
              }`}
            >
              ქართ
            </button>
            <button
              type="button"
              onClick={() => {
                onUnlockAudio();
                soundFx.playPress();
                onToggleLanguage('en');
              }}
              className={`px-1.5 py-1 text-xs font-bold font-pixel whitespace-nowrap cursor-pointer min-h-[36px] drop-shadow-[0_2px_0_#0c0916] transition-transform active:scale-[0.97] ${
                language === 'en'
                  ? 'text-[#f0be52] border-b-2 border-[#f0be52]'
                  : 'text-[#a69ea8] hover:text-[#f8f1e2]'
              }`}
            >
              EN
            </button>
          </div>

          <AudioControls
            language={language}
            muted={muted}
            musicVolume={musicVolume}
            sfxVolume={sfxVolume}
            onToggleMute={onToggleMute}
            onChangeMusicVolume={onChangeMusicVolume}
            onChangeSfxVolume={onChangeSfxVolume}
            onUnlockAudio={onUnlockAudio}
          />
        </div>
      </header>

      {/* Center Illuminated Manuscript Panel + Grounded Traveler */}
      <main className="relative z-10 w-full max-w-3xl mx-auto px-4 sm:px-6 lg:pr-[176px] xl:pr-6 flex-1 flex flex-col justify-between pt-2 pb-4">
        <div
          className="artifact-manuscript w-full p-5 sm:p-7 flex flex-col gap-4 sm:gap-5"
          style={{
            transform: `scale(${panelScale})`,
            opacity: panelOpacity,
            transformOrigin: 'center center',
          }}
        >
          <div className="flex items-center gap-4 border-b-2 border-[#dfd3b8] pb-4">
            <BolnisiEmblem className="w-12 h-12 sm:w-14 sm:h-14 shrink-0" />
            <div>
              <h1
                className={`text-2xl sm:text-4xl font-extrabold tracking-tight text-[#8c1d32] ${
                  language === 'en' ? 'font-pixel tracking-wider' : 'font-ka-serif'
                }`}
              >
                {ui.brandMain}
              </h1>
              <p className="text-xs sm:text-sm text-[#3e3554] font-semibold mt-0.5">
                {ui.brandSub}
              </p>
            </div>
          </div>

          <p className="text-sm sm:text-base text-[#231814] leading-relaxed font-ka-serif max-w-2xl">
            {ui.tagline}
          </p>

          {/* Daily Georgian Chronicle Quote (transcript always visible + OmniVoice player) */}
          <div
            data-testid="daily-quote-block"
            className="border-t-2 border-[#dfd3b8] pt-3 flex flex-col gap-1.5"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0 flex-1">
                <div className="text-[11px] font-bold text-[#8c1d32] mb-0.5">
                  {ui.dailyQuoteLabel} · {dailyQuote.monarchName[language]} ({dailyQuote.reignLabel[language]})
                </div>
                <p
                  data-testid="daily-quote-ka"
                  className="text-xs sm:text-sm text-[#231814] font-ka-serif leading-relaxed font-semibold"
                >
                  „{dailyQuote.quote.ka}“
                </p>
                {language === 'en' && (
                  <p className="text-[11px] sm:text-xs text-[#3e3554] leading-snug mt-0.5">
                    “{dailyQuote.quote.en}”
                  </p>
                )}
              </div>

              <VoiceQuotePlayer
                text={dailyQuote.quote.ka}
                dateKey={dateKey}
                language={language}
                muted={muted}
                tone="light"
                className="pt-1"
              />
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
            {hasCompletedToday ? (
              <>
                <button
                  type="button"
                  data-start="true"
                  onClick={() => {
                    onUnlockAudio();
                    onViewTodayResult();
                  }}
                  className="px-btn bg-[#8c1d32] text-[#f8f1e2] font-extrabold px-6 py-3.5 text-sm sm:text-base cursor-pointer whitespace-nowrap min-h-[48px] flex-1 sm:flex-initial"
                >
                  {ui.viewTodayResult}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onUnlockAudio();
                    onStartPractice();
                  }}
                  className="px-btn bg-[#261e40] text-[#f8f1e2] font-semibold px-5 py-3.5 text-sm sm:text-base cursor-pointer whitespace-nowrap min-h-[48px]"
                >
                  {ui.practiceMode}
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  data-start="true"
                  onClick={() => {
                    onUnlockAudio();
                    onStartDaily();
                  }}
                  className="px-btn bg-[#8c1d32] text-[#f8f1e2] font-extrabold px-7 py-3.5 text-base cursor-pointer whitespace-nowrap min-h-[48px] flex-1 sm:flex-initial"
                >
                  {ui.startDaily}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onUnlockAudio();
                    onStartPractice();
                  }}
                  className="px-btn bg-[#261e40] text-[#f8f1e2] font-semibold px-5 py-3.5 text-sm cursor-pointer whitespace-nowrap min-h-[48px]"
                >
                  {ui.practiceMode}
                </button>
              </>
            )}
          </div>

          {/* Archive, King Cards Collection, & Map of Georgia */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              data-testid="open-archive-btn"
              onClick={() => {
                onUnlockAudio();
                soundFx.playPress();
                onOpenArchive();
              }}
              className="px-btn bg-[#261e40] text-[#efe3c8] font-bold px-3.5 py-2 text-xs min-h-[38px] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <PixelCalendar className="w-4 h-4 shrink-0" />
              <span>{ui.archiveBtn}</span>
            </button>

            <button
              type="button"
              data-testid="open-king-cards-btn"
              onClick={() => {
                onUnlockAudio();
                soundFx.playPress();
                onOpenKingCards();
              }}
              className="px-btn bg-[#261e40] text-[#efe3c8] font-bold px-3.5 py-2 text-xs min-h-[38px] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <PixelCards className="w-4 h-4 shrink-0" />
              <span>{ui.kingCardsBtn(unlockedKingsCount, MONARCHS.length)}</span>
            </button>

            <button
              type="button"
              data-testid="open-georgia-map-btn"
              onClick={() => {
                onUnlockAudio();
                soundFx.playPress();
                onOpenGeorgiaMap();
              }}
              className="px-btn bg-[#261e40] text-[#efe3c8] font-bold px-3.5 py-2 text-xs min-h-[38px] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <PixelMap className="w-4 h-4 shrink-0" />
              <span>{ui.mapBtn}</span>
            </button>
          </div>

          {/* World-inked chronicle metrics separated by stepped vellum divider */}
          <div className="grid grid-cols-3 gap-3 pt-4 border-t-2 border-[#dfd3b8]">
            <div>
              <div className="text-[11px] sm:text-xs text-[#6e657a] font-semibold mb-0.5 flex items-center gap-1.5">
                <PixelFlame className="w-3.5 h-3.5" />
                <span>{ui.streakLabel}</span>
              </div>
              <div className="text-lg sm:text-xl font-bold text-[#8c1d32] font-mono-num">
                {dailyStreak} {ui.daysUnit}
              </div>
            </div>
            <div>
              <div className="text-[11px] sm:text-xs text-[#6e657a] font-semibold mb-0.5 flex items-center gap-1.5">
                <PixelCoin className="w-3.5 h-3.5" />
                <span>{ui.bestScoreLabel}</span>
              </div>
              <div className="text-lg sm:text-xl font-bold text-[#231814] font-mono-num">
                {bestScore.toLocaleString('en-US')}
              </div>
            </div>
            <div>
              <div className="text-[11px] sm:text-xs text-[#6e657a] font-semibold mb-0.5">
                {ui.nextResetLabel}
              </div>
              <div className="text-lg sm:text-xl font-bold text-[#231814] font-mono-num">
                {formatCountdown(msUntilReset)}
              </div>
            </div>
          </div>
        </div>

        {/* Traveler sprite on road */}
        <div className="w-full flex items-end justify-start px-4 sm:px-8">
          <TravelerSprite className="w-20 h-20 sm:w-24 sm:h-24" />
        </div>
      </main>

      <footer className="relative z-10 w-full px-4 pb-4 text-center text-xs text-[#efe3c8]/90 drop-shadow-[0_2px_0_#0c0916]">
        {ui.kbdHint}
      </footer>
    </div>
  );
};
