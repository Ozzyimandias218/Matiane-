import React, { useEffect, useState } from 'react';
import { getUi } from '../data/i18n';
import { MONARCHS } from '../data/monarchs';
import { formatCountdown } from '../game/daily';
import { buildShareText, getChronicleRank } from '../game/scoring';
import { useReducedMotion, useSpringValue } from '../game/springs';
import { CachedMonarchWiki, DailyRecord, Language } from '../types/game';
import { renderShareResultCardBlob } from '../utils/shareCardCanvas';
import { soundFx } from '../utils/sound';
import { AudioControls } from './AudioControls';
import { BolnisiEmblem } from './PixelArt';
import {
  PixelCalendar,
  PixelCards,
  PixelCheck,
  PixelCoin,
  PixelCrown,
  PixelDownload,
  PixelFlame,
  PixelMap,
  PixelReplay,
  PixelShare,
  PixelShield,
} from './PixelIcons';
import { PixelTooltip } from './PixelTooltip';
import { ScenicBackdrop } from './ScenicBackdrop';

export type ResultRunMode = 'daily' | 'practice' | 'archive';

interface ResultScreenProps {
  record: DailyRecord;
  wikiCache: Record<string, CachedMonarchWiki>;
  runMode: ResultRunMode;
  dailyStreak: number;
  msUntilReset: number;
  language: Language;
  muted: boolean;
  musicVolume: number;
  sfxVolume: number;
  unlockedKingsCount: number;
  onToggleLanguage: (lang: Language) => void;
  onToggleMute: () => void;
  onChangeMusicVolume: (vol: number) => void;
  onChangeSfxVolume: (vol: number) => void;
  onUnlockAudio: () => void;
  onStartPractice: () => void;
  onBackToTitle: () => void;
  onOpenArchive: () => void;
  onOpenKingCards: () => void;
  onOpenGeorgiaMap: () => void;
}

const RESULT_LANDMARK =
  MONARCHS.find((m) => m.id === 'david_iv')?.landmark ?? MONARCHS[0].landmark;

export const ResultScreen: React.FC<ResultScreenProps> = ({
  record,
  wikiCache,
  runMode,
  dailyStreak,
  msUntilReset,
  language,
  muted,
  musicVolume,
  sfxVolume,
  unlockedKingsCount,
  onToggleLanguage,
  onToggleMute,
  onChangeMusicVolume,
  onChangeSfxVolume,
  onUnlockAudio,
  onStartPractice,
  onBackToTitle,
  onOpenArchive,
  onOpenKingCards,
  onOpenGeorgiaMap,
}) => {
  const ui = getUi(language);
  const reduced = useReducedMotion();
  const [sharedStatus, setSharedStatus] = useState<'idle' | 'shared' | 'copied'>('idle');
  const [sharingBusy, setSharingBusy] = useState(false);
  const [entered, setEntered] = useState(false);

  useEffect(() => {
    setEntered(true);
    soundFx.setScene('results');
  }, []);

  const entranceSpring = useSpringValue(entered ? 1 : 0, 0);
  const scale = reduced ? 1 : 0.97 + 0.03 * entranceSpring;
  const opacity = Math.max(0, Math.min(1, entranceSpring));

  const rankTitle = getChronicleRank(record.correctCount, record.totalScore, language);

  const copyPlainText = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
    }
    setSharedStatus('copied');
    window.setTimeout(() => setSharedStatus('idle'), 2400);
  };

  const handleShare = async () => {
    if (sharingBusy) return;
    onUnlockAudio();
    soundFx.playPress();
    setSharingBusy(true);

    const shareUrl = typeof window !== 'undefined' ? window.location.origin : '';
    const text = buildShareText({
      dateKey: record.dateKey,
      totalScore: record.totalScore,
      correctCount: record.correctCount,
      streak: dailyStreak,
      results: record.results,
      language,
      shareUrl,
    });
    const title = language === 'ka' ? 'მატიანე' : 'Chronicle';

    try {
      const nav = typeof navigator !== 'undefined' ? navigator : undefined;
      if (nav && typeof nav.share === 'function') {
        const blob = await renderShareResultCardBlob({
          record,
          language,
          streak: dailyStreak,
          isArchive: runMode === 'archive',
        });

        if (blob && typeof File === 'function') {
          const cardFile = new File([blob], `chronicle-${record.dateKey}.png`, {
            type: 'image/png',
          });
          if (typeof nav.canShare === 'function' && nav.canShare({ files: [cardFile] })) {
            await nav.share({ title, text, files: [cardFile] });
            setSharedStatus('shared');
            window.setTimeout(() => setSharedStatus('idle'), 2400);
            return;
          }
        }

        await nav.share({ title, text, url: shareUrl || undefined });
        setSharedStatus('shared');
        window.setTimeout(() => setSharedStatus('idle'), 2400);
        return;
      }

      await copyPlainText(text);
    } catch (err) {
      // Ignore intentional user cancel in native Web Share sheet; otherwise fallback to clipboard copy
      const errName = (err as Error)?.name;
      if (errName !== 'AbortError') {
        await copyPlainText(text);
      }
    } finally {
      setSharingBusy(false);
    }
  };

  const handleDownloadCard = async () => {
    if (sharingBusy) return;
    onUnlockAudio();
    soundFx.playPress();
    setSharingBusy(true);
    try {
      const blob = await renderShareResultCardBlob({
        record,
        language,
        streak: dailyStreak,
        isArchive: runMode === 'archive',
      });
      if (!blob) return;
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `chronicle-${record.dateKey}.png`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.setTimeout(() => URL.revokeObjectURL(url), 4000);
    } finally {
      setSharingBusy(false);
    }
  };

  const headerTag =
    runMode === 'practice'
      ? ui.practiceTag
      : runMode === 'archive'
        ? `${ui.archiveTag} · ${record.dateKey}`
        : `${ui.dailyTag} · ${record.dateKey}`;

  return (
    <div className="min-h-screen relative bg-[#17112b] text-[#f8f1e2] overflow-x-hidden flex flex-col">
      <ScenicBackdrop
        lighting="golden"
        landmark={RESULT_LANDMARK}
        className="fixed inset-0 w-full h-full object-cover"
      />

      {/* Unboxed top corner HUD */}
      <header className="relative z-40 hud-top-scrim w-full px-4 sm:px-7 pt-3 pb-5 flex items-center justify-between gap-4">
        <div className="flex items-center gap-2 text-xs sm:text-sm text-[#efe3c8] font-mono-num drop-shadow-[0_2px_0_#0c0916]">
          <PixelCrown className="w-4 h-4 shrink-0" state="lit" />
          <span>{headerTag}</span>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => {
              onUnlockAudio();
              soundFx.playPress();
              onToggleLanguage(language === 'ka' ? 'en' : 'ka');
            }}
            className="px-2 py-1 text-xs font-bold text-[#f0be52] hover:text-[#f8f1e2] min-h-[36px] cursor-pointer drop-shadow-[0_2px_0_#0c0916] transition-transform active:scale-[0.97]"
          >
            {language === 'ka' ? 'EN' : 'ქართ'}
          </button>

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

      <div
        className="relative z-10 w-full max-w-3xl mx-auto px-4 sm:px-6 lg:pr-[176px] xl:pr-6 pb-8 flex flex-col gap-5"
        style={{ transform: `scale(${scale})`, opacity, transformOrigin: 'top center' }}
      >
        {/* Panel Style 1: Illuminated Chronicle Manuscript Summary */}
        <section className="artifact-manuscript p-5 sm:p-7 flex flex-col gap-5">
          <div className="flex items-center gap-4">
            <BolnisiEmblem className="w-12 h-12 shrink-0" />
            <div>
              <div className="text-xs text-[#8c1d32] font-bold">{rankTitle}</div>
              <h1
                className={`text-xl sm:text-3xl font-extrabold text-[#231814] ${
                  language === 'en' ? 'font-pixel tracking-wide' : 'font-ka-serif'
                }`}
              >
                {runMode === 'practice' ? ui.practiceFinalTitle : ui.finalTitle}
              </h1>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-4 py-4 border-y-2 border-[#dfd3b8]">
            <div>
              <div className="text-[11px] sm:text-xs text-[#6e657a] font-semibold flex items-center gap-1">
                <PixelCoin className="w-3.5 h-3.5" />
                <span>{ui.totalScore}</span>
              </div>
              <div
                data-testid="final-score"
                className="text-xl sm:text-3xl font-extrabold text-[#8c1d32] font-mono-num"
              >
                {record.totalScore.toLocaleString('en-US')}
              </div>
            </div>
            <div>
              <div className="text-[11px] sm:text-xs text-[#6e657a] font-semibold">
                {ui.accuracyLabel}
              </div>
              <div className="text-xl sm:text-3xl font-extrabold text-[#231814] font-mono-num">
                {record.correctCount}/{record.results.length}
              </div>
            </div>
            <div>
              <div className="text-[11px] sm:text-xs text-[#6e657a] font-semibold flex items-center gap-1">
                <PixelFlame className="w-3.5 h-3.5" />
                <span>{ui.maxComboLabel}</span>
              </div>
              <div className="text-xl sm:text-3xl font-extrabold text-[#231814] font-mono-num">
                {record.maxCombo}x
              </div>
            </div>
          </div>

          {/* 7-Stop Hand-Drawn Pixel Shield Summary Grid + Share & Download PNG */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex flex-col gap-2">
              <div
                data-testid="emoji-grid"
                className="flex items-center gap-2"
                aria-label="Chronicle run outcome shields"
              >
                {record.results.map((r) => {
                  const tone = r.isPerfect ? 'gold' : r.isCorrect ? 'jade' : 'wine';
                  return (
                    <PixelTooltip
                      key={r.questionId}
                      content={`${r.monarchName[language]} (+${r.pointsEarned})`}
                    >
                      <span className="inline-flex">
                        <PixelShield className="w-6 h-6 sm:w-7 sm:h-7" tone={tone} />
                      </span>
                    </PixelTooltip>
                  );
                })}
              </div>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#3e3554] font-mono-num">
                <span>
                  {ui.streakLabel}: <strong className="text-[#8c1d32]">{dailyStreak}</strong>
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  {ui.nextResetLabel}:{' '}
                  <strong className="text-[#231814]">{formatCountdown(msUntilReset)}</strong>
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={sharingBusy}
                data-testid="share-result-btn"
                onClick={handleShare}
                className="px-btn bg-[#8c1d32] text-[#f8f1e2] font-extrabold px-4 py-3 text-sm min-h-[46px] inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap disabled:opacity-60"
              >
                {sharedStatus !== 'idle' ? (
                  <PixelCheck className="w-4 h-4" />
                ) : (
                  <PixelShare className="w-4 h-4" />
                )}
                <span>
                  {sharedStatus === 'shared'
                    ? ui.sharedOk
                    : sharedStatus === 'copied'
                      ? ui.copied
                      : ui.shareResult}
                </span>
              </button>

              <button
                type="button"
                disabled={sharingBusy}
                data-testid="download-card-btn"
                onClick={handleDownloadCard}
                className="px-btn bg-[#261e40] text-[#f0be52] font-bold px-4 py-3 text-xs sm:text-sm min-h-[46px] inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap disabled:opacity-60"
              >
                <PixelDownload className="w-4 h-4" />
                <span>{ui.downloadCard}</span>
              </button>
            </div>
          </div>
        </section>

        {/* Panel Style 2: Grounded 9-Slice Stone Chronicle Roster */}
        <section className="px-frame p-5 sm:p-6 flex flex-col gap-4" data-testid="todays-kings">
          <h2 className="text-base sm:text-lg font-bold text-[#f0be52]">{ui.todaysKingsTitle}</h2>

          <div className="divide-y-2 divide-[#3e3554]">
            {record.results.map((r, idx) => {
              const cached = wikiCache[r.monarchId];
              const wikiUrl =
                language === 'ka'
                  ? cached?.ka?.url ?? r.wikipediaKaUrl
                  : cached?.en?.url ?? r.wikipediaEnUrl;

              return (
                <div
                  key={r.questionId}
                  className="py-3.5 first:pt-0 last:pb-0 flex flex-col gap-1.5"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div className="flex items-start gap-3 min-w-0">
                      <PixelShield
                        className="w-5 h-5 mt-0.5 shrink-0"
                        tone={r.isPerfect ? 'gold' : r.isCorrect ? 'jade' : 'wine'}
                      />
                      <div className="min-w-0">
                        <div className="text-sm font-bold text-[#f8f1e2]">
                          {idx + 1}. {r.monarchName[language]}{' '}
                          <span className="text-xs font-mono-num text-[#f0be52]">
                            ({r.reignLabel[language]})
                          </span>
                        </div>
                        <div className="text-xs text-[#a69ea8] flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                          <span>
                            {r.landmarkName[language]}
                            {r.isEraLandmark ? ` (${ui.eraLandmarkBadge})` : ''}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{r.factionName[language]}</span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-4 pl-8 sm:pl-0 shrink-0">
                      <span className="text-sm font-bold font-mono-num text-[#f0be52]">
                        +{r.pointsEarned}
                      </span>
                      <a
                        href={wikiUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-xs font-semibold text-[#efe3c8] underline hover:text-[#f0be52]"
                      >
                        Wikipedia
                      </a>
                    </div>
                  </div>

                  <p className="text-xs text-[#efe3c8]/85 pl-8 leading-relaxed">
                    {r.summary[language]}
                  </p>
                </div>
              );
            })}
          </div>
        </section>

        {/* Bottom Actions + Collection / Archive / Map Shortcuts */}
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                soundFx.playPress();
                onBackToTitle();
              }}
              className="px-btn bg-[#261e40] text-[#f8f1e2] font-semibold px-4 py-3 text-sm min-h-[46px] cursor-pointer"
            >
              {ui.backToTitle}
            </button>

            <button
              type="button"
              onClick={() => {
                soundFx.playPress();
                onOpenArchive();
              }}
              className="px-btn bg-[#261e40] text-[#efe3c8] font-bold px-3.5 py-3 text-xs min-h-[46px] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <PixelCalendar className="w-4 h-4" />
              <span>{ui.archiveBtn}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                soundFx.playPress();
                onOpenKingCards();
              }}
              className="px-btn bg-[#261e40] text-[#efe3c8] font-bold px-3.5 py-3 text-xs min-h-[46px] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <PixelCards className="w-4 h-4" />
              <span>{ui.kingCardsBtn(unlockedKingsCount, MONARCHS.length)}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                soundFx.playPress();
                onOpenGeorgiaMap();
              }}
              className="px-btn bg-[#261e40] text-[#efe3c8] font-bold px-3.5 py-3 text-xs min-h-[46px] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <PixelMap className="w-4 h-4" />
              <span>{ui.mapBtn}</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              onUnlockAudio();
              onStartPractice();
            }}
            className="px-btn bg-[#8c1d32] text-[#f8f1e2] font-bold px-5 py-3 text-sm min-h-[46px] inline-flex items-center gap-2 cursor-pointer"
          >
            <PixelReplay className="w-4 h-4" />
            <span>{ui.playPractice}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
