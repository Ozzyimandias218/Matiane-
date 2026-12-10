import React, { useCallback, useEffect, useRef, useState } from 'react';
import { getUi } from '../data/i18n';
import { formatQuestionRarity } from '../game/leaderboard';
import {
  evaluateMcqAnswer,
  evaluateYearAnswer,
  getComboMultiplier,
  QUESTION_TIME_SEC,
} from '../game/scoring';
import {
  dampedShakeOffset,
  useReducedMotion,
  useRollingScore,
  useSpringValue,
} from '../game/springs';
import { getQuestionArtifactKind } from '../game/world';
import {
  CachedMonarchWiki,
  CommonsLandmarkPhoto,
  GeneratedQuestion,
  Language,
  QuestionResult,
} from '../types/game';
import { fetchLandmarkPhotoFromCommons } from '../utils/commonsMedia';
import { recordAndFetchQuestionRarity } from '../utils/leaderboardSync';
import { soundFx } from '../utils/sound';
import { AudioControls } from './AudioControls';
import { LandmarkPreview } from './LandmarkPreview';
import {
  PixelArrowLeft,
  PixelCandleTimer,
  PixelCheck,
  PixelCoin,
  PixelCross,
  PixelCrown,
  PixelFlame,
  PixelMinus,
  PixelPlus,
  PixelShield,
} from './PixelIcons';
import { PixelTooltip } from './PixelTooltip';
import { VoiceQuotePlayer } from './VoiceQuotePlayer';
import { WorldCanvas } from './WorldCanvas';

interface BattleStageProps {
  dateKey: string;
  items: GeneratedQuestion[];
  wikiCache: Record<string, CachedMonarchWiki>;
  isPractice: boolean;
  isArchive?: boolean;
  language: Language;
  onToggleLanguage: (lang: Language) => void;
  muted: boolean;
  musicVolume: number;
  sfxVolume: number;
  onToggleMute: () => void;
  onChangeMusicVolume: (vol: number) => void;
  onChangeSfxVolume: (vol: number) => void;
  onUnlockAudio: () => void;
  onEncounterMonarch: (monarchId: string) => void;
  onExitToTitle: () => void;
  onCompleteRun: (results: QuestionResult[], totalScore: number, maxCombo: number) => void;
}

export const BattleStage: React.FC<BattleStageProps> = ({
  dateKey,
  items,
  wikiCache,
  isPractice,
  isArchive = false,
  language,
  onToggleLanguage,
  muted,
  musicVolume,
  sfxVolume,
  onToggleMute,
  onChangeMusicVolume,
  onChangeSfxVolume,
  onUnlockAudio,
  onEncounterMonarch,
  onExitToTitle,
  onCompleteRun,
}) => {
  const ui = getUi(language);
  const reduced = useReducedMotion();

  const [currentIndex, setCurrentIndex] = useState(0);
  const [results, setResults] = useState<QuestionResult[]>([]);
  const [runningScore, setRunningScore] = useState(0);
  const [combo, setCombo] = useState(0);
  const [maxCombo, setMaxCombo] = useState(0);

  const [timeLeft, setTimeLeft] = useState<number>(QUESTION_TIME_SEC);
  const [submittedResult, setSubmittedResult] = useState<QuestionResult | null>(null);
  const [revealOpen, setRevealOpen] = useState(false);
  const [selectedOptionId, setSelectedOptionId] = useState<string | null>(null);
  const [yearInputStr, setYearInputStr] = useState<string>('');
  const [guessedYear, setGuessedYear] = useState<number>(1200);
  const [combatAnim, setCombatAnim] = useState<'idle' | 'hero_win' | 'enemy_hit'>('idle');

  // Post-answer landmark Wikimedia Commons photo + daily rarity stat
  const [commonsPhoto, setCommonsPhoto] = useState<CommonsLandmarkPhoto | null>(null);
  const [photoErrored, setPhotoErrored] = useState(false);
  const [rarityStat, setRarityStat] = useState<{ attempts: number; correctCount: number } | null>(
    null
  );

  // Continuous world camera transition state
  const [isTraveling, setIsTraveling] = useState(false);
  const [travelMode, setTravelMode] = useState<'horse' | 'walk'>('horse');
  const [transitionRequest, setTransitionRequest] = useState<{
    id: number;
    toIndex: number;
    mode: 'horse' | 'walk';
  } | null>(null);
  const [skipSignal, setSkipSignal] = useState(0);
  const [parallaxMouseX, setParallaxMouseX] = useState(0);

  // Spring-driven UI states
  const [panelVisible, setPanelVisible] = useState(false);
  const [captionArrived, setCaptionArrived] = useState(true);
  const [shakeX, setShakeX] = useState(0);
  const [reducedFlash, setReducedFlash] = useState(false);

  const lastTickSecRef = useRef<number>(QUESTION_TIME_SEC);
  const questionStartMsRef = useRef<number>(Date.now());
  const yearInputRef = useRef<HTMLInputElement | null>(null);
  const transitionCounterRef = useRef<number>(0);

  const question = items[currentIndex];
  const monarch = question.monarch;
  const nextQuestion = currentIndex + 1 < items.length ? items[currentIndex + 1] : null;
  const nextMonarch = nextQuestion?.monarch ?? null;

  const cachedWiki = wikiCache[monarch.id];
  const activeWikiUrl =
    language === 'ka'
      ? cachedWiki?.ka?.url ?? question.wikipediaKaUrl
      : cachedWiki?.en?.url ?? question.wikipediaEnUrl;

  const displayedScore = useRollingScore(runningScore);
  const progressSpring = useSpringValue(currentIndex, 0);
  const panelSpring = useSpringValue(panelVisible && !isTraveling ? 1 : 0, 0);
  const captionSpring = useSpringValue(captionArrived && !isTraveling ? 1 : 0, 1);

  // Sync Web Audio polyphony scene level smoothly
  useEffect(() => {
    soundFx.setScene(isTraveling ? 'riding' : 'playing');
  }, [isTraveling]);

  // Initialize question on index change
  useEffect(() => {
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    setTimeLeft(QUESTION_TIME_SEC);
    setSubmittedResult(null);
    setRevealOpen(false);
    setSelectedOptionId(null);
    setCombatAnim('idle');
    setCommonsPhoto(null);
    setPhotoErrored(false);
    setRarityStat(null);
    setIsTraveling(false);
    setPanelVisible(true);
    setCaptionArrived(true);
    lastTickSecRef.current = QUESTION_TIME_SEC;
    questionStartMsRef.current = Date.now();
    if (question.type === 'year') {
      const minY = question.minYear ?? 1;
      const maxY = question.maxYear ?? 2026;
      setGuessedYear(Math.round((minY + maxY) / 2));
      setYearInputStr('');
    }
  }, [currentIndex, question]);

  // Fetch attributed Wikimedia Commons landmark photo strictly after reveal (cached & non-blocking)
  useEffect(() => {
    if (!submittedResult) return;
    const controller = new AbortController();
    fetchLandmarkPhotoFromCommons(monarch.landmark.wikiEnTitle, controller.signal)
      .then((photo) => {
        if (!controller.signal.aborted) {
          setCommonsPhoto(photo);
          setPhotoErrored(false);
        }
      })
      .catch(() => {
        // Fallback smoothly to pixel landmark illustration
      });
    return () => controller.abort();
  }, [submittedResult, monarch.landmark.wikiEnTitle]);

  // Countdown candle timer
  useEffect(() => {
    if (submittedResult || isTraveling) return;

    const interval = window.setInterval(() => {
      const elapsedSec = (Date.now() - questionStartMsRef.current) / 1000;
      const remaining = Math.max(0, QUESTION_TIME_SEC - elapsedSec);
      setTimeLeft(remaining);

      const ceilSec = Math.ceil(remaining);
      if (ceilSec <= 5 && ceilSec >= 1 && ceilSec !== lastTickSecRef.current) {
        lastTickSecRef.current = ceilSec;
        soundFx.playTick();
      }

      if (remaining <= 0) {
        window.clearInterval(interval);
        handleTimeout();
      }
    }, 60);

    return () => window.clearInterval(interval);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentIndex, submittedResult, isTraveling]);

  const triggerWrongShake = () => {
    if (reduced) {
      setReducedFlash(true);
      window.setTimeout(() => setReducedFlash(false), 360);
      return;
    }
    const start = performance.now();
    let raf = 0;
    const step = (now: number) => {
      const elapsed = now - start;
      const offset = dampedShakeOffset(elapsed);
      setShakeX(offset);
      if (elapsed < 350) {
        raf = window.requestAnimationFrame(step);
      } else {
        setShakeX(0);
      }
    };
    raf = window.requestAnimationFrame(step);
  };

  const commitResult = (res: QuestionResult, nextCombo: number) => {
    setSubmittedResult(res);
    window.requestAnimationFrame(() => setRevealOpen(true));
    setRunningScore((prev) => prev + res.pointsEarned);
    setCombo(nextCombo);
    setMaxCombo((prev) => Math.max(prev, nextCombo));
    setResults((prev) => [...prev, res]);

    // Unlock monarch card & Georgia map landmark immediately upon meeting them
    onEncounterMonarch(monarch.id);

    if (res.isCorrect) {
      setCombatAnim('hero_win');
      soundFx.playCorrect();
      soundFx.playSlash();
    } else {
      setCombatAnim('enemy_hit');
      soundFx.playWrong();
      soundFx.playHit();
      triggerWrongShake();
    }

    // Track per-question daily answer stats cleanly via Firestore transaction on today's Daily run
    if (!isPractice && !isArchive) {
      void recordAndFetchQuestionRarity({
        dateKey,
        questionId: question.id,
        isCorrect: res.isCorrect,
      }).then((stat) => {
        if (stat) {
          setRarityStat(stat);
        }
      });
    }
  };

  const resolveActiveYearGuess = () => {
    if (question.type !== 'year') return guessedYear;
    const minY = question.minYear ?? 1;
    const maxY = question.maxYear ?? 2026;
    const trimmed = yearInputStr.trim();
    if (trimmed !== '') {
      const parsed = Number(trimmed);
      if (!Number.isNaN(parsed)) {
        return Math.max(minY, Math.min(maxY, Math.round(parsed)));
      }
    }
    return guessedYear;
  };

  const makeBaseResult = () => ({
    questionId: question.id,
    monarchId: monarch.id,
    monarchName: monarch.name,
    reignLabel: monarch.reignLabel,
    landmarkName: monarch.landmark.name,
    isEraLandmark: Boolean(monarch.landmark.isEraRepresentative),
    factionName: monarch.enemy.factionName,
    summary: question.summary,
    wikipediaEnUrl: cachedWiki?.en?.url ?? question.wikipediaEnUrl,
    wikipediaKaUrl: cachedWiki?.ka?.url ?? question.wikipediaKaUrl,
  });

  const handleTimeout = () => {
    if (submittedResult) return;

    if (question.type === 'mcq') {
      const correctOption = question.options?.find((o) => o.id === question.correctOptionId);
      const res: QuestionResult = {
        ...makeBaseResult(),
        type: 'mcq',
        isCorrect: false,
        isPerfect: false,
        timedOut: true,
        pointsEarned: 0,
        timeRemainingSec: 0,
        comboAtAnswer: 0,
        correctOptionLabel: correctOption?.label,
      };
      commitResult(res, 0);
    } else {
      const activeGuess = resolveActiveYearGuess();
      const targetYear = question.correctYear ?? monarch.startYear;
      const res: QuestionResult = {
        ...makeBaseResult(),
        type: 'year',
        isCorrect: false,
        isPerfect: false,
        timedOut: true,
        pointsEarned: 0,
        timeRemainingSec: 0,
        comboAtAnswer: 0,
        guessedYear: activeGuess,
        correctYear: targetYear,
        yearDiff: Math.abs(activeGuess - targetYear),
      };
      commitResult(res, 0);
    }
  };

  const handleMcqPick = (optionId: string) => {
    if (submittedResult || question.type !== 'mcq' || !question.options) return;
    onUnlockAudio();
    soundFx.playPress();
    setSelectedOptionId(optionId);

    const evalRes = evaluateMcqAnswer({
      question,
      selectedOptionId: optionId,
      timeRemainingSec: timeLeft,
      currentCombo: combo,
    });

    const pickedOption = question.options.find((o) => o.id === optionId);
    const correctOption = question.options.find((o) => o.id === question.correctOptionId);

    const res: QuestionResult = {
      ...makeBaseResult(),
      type: 'mcq',
      isCorrect: evalRes.isCorrect,
      isPerfect: evalRes.isPerfect,
      timedOut: false,
      pointsEarned: evalRes.pointsEarned,
      timeRemainingSec: timeLeft,
      comboAtAnswer: evalRes.nextCombo,
      selectedOptionLabel: pickedOption?.label,
      correctOptionLabel: correctOption?.label,
    };

    commitResult(res, evalRes.nextCombo);
  };

  const handleYearSubmit = () => {
    if (submittedResult || question.type !== 'year') return;
    onUnlockAudio();
    soundFx.playPress();
    const activeGuess = resolveActiveYearGuess();
    setGuessedYear(activeGuess);

    const evalRes = evaluateYearAnswer({
      question,
      guessedYear: activeGuess,
      timeRemainingSec: timeLeft,
      currentCombo: combo,
      timedOut: false,
    });

    const res: QuestionResult = {
      ...makeBaseResult(),
      type: 'year',
      isCorrect: evalRes.isCorrect,
      isPerfect: evalRes.isPerfect,
      timedOut: false,
      pointsEarned: evalRes.pointsEarned,
      timeRemainingSec: timeLeft,
      comboAtAnswer: evalRes.nextCombo,
      guessedYear: activeGuess,
      correctYear: question.correctYear ?? monarch.startYear,
      yearDiff: evalRes.yearDiff,
    };

    commitResult(res, evalRes.nextCombo);
  };

  const handleNext = () => {
    if (!submittedResult) return;
    onUnlockAudio();
    soundFx.playPress();

    if (isTraveling) {
      setSkipSignal((s) => s + 1);
      return;
    }

    if (currentIndex + 1 < items.length) {
      setRevealOpen(false);
      setPanelVisible(false);
      setCaptionArrived(false);
      const mode = submittedResult.isCorrect ? 'horse' : 'walk';
      setTravelMode(mode);
      setIsTraveling(true);
      transitionCounterRef.current += 1;
      setTransitionRequest({
        id: transitionCounterRef.current,
        toIndex: currentIndex + 1,
        mode,
      });
    } else {
      soundFx.playVictory();
      onCompleteRun(results, runningScore, maxCombo);
    }
  };

  const handleTransitionArrived = useCallback((arrivedIndex: number) => {
    setIsTraveling(false);
    setTransitionRequest(null);
    setCurrentIndex(arrivedIndex);
    setCaptionArrived(true);
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const isNumberInput =
        e.target instanceof HTMLInputElement && e.target.type === 'number';

      if (isTraveling) {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          setSkipSignal((s) => s + 1);
        }
        return;
      }

      if (!submittedResult) {
        if (
          question.type === 'mcq' &&
          question.options &&
          !isNumberInput &&
          ['1', '2', '3', '4'].includes(e.key)
        ) {
          const idx = Number(e.key) - 1;
          if (question.options[idx]) {
            e.preventDefault();
            handleMcqPick(question.options[idx].id);
          }
        } else if (question.type === 'year' && e.key === 'Enter') {
          e.preventDefault();
          handleYearSubmit();
        }
      } else if (e.key === 'Enter') {
        e.preventDefault();
        handleNext();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    submittedResult,
    isTraveling,
    question,
    guessedYear,
    yearInputStr,
    timeLeft,
    combo,
    currentIndex,
    results,
    runningScore,
    maxCombo,
  ]);

  const timerCeil = Math.ceil(timeLeft);
  const activeMultiplier = getComboMultiplier(combo + 1);
  const minYear = question.minYear ?? 1;
  const maxYear = question.maxYear ?? 2026;

  const handleSliderOrStepperYear = (newYear: number) => {
    if (question.type !== 'year' || submittedResult) return;
    onUnlockAudio();
    const clamped = Math.max(minYear, Math.min(maxYear, newYear));
    setGuessedYear(clamped);
    setYearInputStr(String(clamped));
  };

  const hideYearCaption = !submittedResult && question.focus === 'year';
  const hideLandmarkCaption = !submittedResult && question.focus === 'landmark';
  const hideEnemyCaption = !submittedResult && question.focus === 'enemy';

  const artifactKind = getQuestionArtifactKind(monarch.startYear);
  const artifactClass =
    artifactKind === 'stone'
      ? 'artifact-stone'
      : artifactKind === 'manuscript'
        ? 'artifact-manuscript'
        : 'artifact-banner';

  const promptText = question.prompt[language];
  const firstLetter = promptText.slice(0, 1);
  const restPrompt = promptText.slice(1);

  const panelScale = reduced ? 1 : 0.97 + 0.03 * panelSpring;
  const panelOpacity = Math.max(0, Math.min(1, panelSpring));
  const captionOffsetY = reduced ? 0 : Math.round((1 - captionSpring) * 14);
  const captionOpacity = Math.max(0, Math.min(1, captionSpring));

  const rarityFormatted = formatQuestionRarity(rarityStat);
  const showCommonsImg = Boolean(commonsPhoto && !photoErrored);

  return (
    <div
      onMouseMove={(e) => {
        const norm = (e.clientX / Math.max(1, window.innerWidth) - 0.5) * 2;
        setParallaxMouseX(norm);
      }}
      className="min-h-screen relative flex flex-col justify-between bg-[#17112b] text-[#f8f1e2] overflow-hidden"
    >
      {/* Unified Continuous 7-Landmark Horizontal World */}
      <WorldCanvas
        items={items}
        currentIndex={currentIndex}
        language={language}
        combatAnim={combatAnim}
        hideEnemyBanner={hideEnemyCaption}
        transitionRequest={transitionRequest}
        skipSignal={skipSignal}
        onTransitionArrived={handleTransitionArrived}
        parallaxMouseX={parallaxMouseX}
      />

      {/* TOP UNBOXED HUD OVER SOFT DARK SKY GRADIENT */}
      <header className="relative z-40 hud-top-scrim w-full px-3 sm:px-6 pt-2 sm:pt-2.5 pb-2 sm:pb-3 flex flex-wrap items-start justify-between gap-2 sm:gap-4">
        <div className="flex items-start gap-2.5 min-w-0">
          <PixelTooltip content={ui.backToTitle}>
            <button
              type="button"
              onClick={() => {
                onUnlockAudio();
                soundFx.playPress();
                onExitToTitle();
              }}
              aria-label={ui.backToTitle}
              className="p-2 text-[#efe3c8] hover:text-[#f0be52] min-w-[38px] min-h-[38px] flex items-center justify-center cursor-pointer shrink-0 drop-shadow-[0_2px_0_#0c0916] transition-transform active:scale-[0.97]"
            >
              <PixelArrowLeft className="w-4 h-4" />
            </button>
          </PixelTooltip>

          <PixelTooltip content={ui.landmarkTooltip}>
            <div
              data-testid="scene-caption"
              className="min-w-0 pt-0.5 drop-shadow-[0_2px_0_#0c0916]"
              style={{
                transform: `translate3d(0, ${captionOffsetY}px, 0)`,
                opacity: captionOpacity,
              }}
            >
              <div className="flex items-center gap-1.5 text-xs sm:text-sm font-bold text-[#f8f1e2] truncate">
                <PixelCrown className="w-4 h-4 shrink-0" state="lit" />
                <span className="truncate">{monarch.name[language]}</span>
                <span aria-hidden="true" className="text-[#a69ea8]">·</span>
                <span className="text-[#f0be52] font-mono-num shrink-0">
                  {hideYearCaption ? ui.hiddenYear : monarch.reignLabel[language]}
                </span>
              </div>
              <div className="text-[11px] sm:text-xs text-[#efe3c8]/90 truncate pl-5">
                {hideLandmarkCaption ? ui.hiddenLandmark : monarch.landmark.name[language]}
                {!hideLandmarkCaption && monarch.landmark.isEraRepresentative
                  ? ` · ${ui.eraLandmarkBadge}`
                  : ''}
                {isArchive ? ` · ${ui.archiveTag} (${dateKey})` : isPractice ? ` · ${ui.practiceTag}` : ''}
              </div>
            </div>
          </PixelTooltip>
        </div>

        {/* Top-Center: 7-Stop Pixel Crowns/Shields Row */}
        <div
          className="order-3 sm:order-2 w-full sm:w-auto flex items-center justify-center pt-1"
          aria-label="Traveler Progress"
          data-testid="era-progress"
        >
          <div className="relative flex items-center gap-1">
            {items.map((item, idx) => {
              const past = results[idx];
              const isCurrent = idx === currentIndex;
              const tone = past
                ? past.isPerfect
                  ? 'gold'
                  : past.isCorrect
                    ? 'jade'
                    : 'wine'
                : isCurrent
                  ? 'gold'
                  : 'stone';

              return (
                <PixelTooltip key={item.id} content={item.monarch.name[language]}>
                  <div
                    className={`relative w-7 h-6 flex items-center justify-center transition-transform ${
                      isCurrent ? 'scale-115' : 'scale-100'
                    }`}
                    title={item.monarch.name[language]}
                  >
                    {isCurrent ? (
                      <PixelCrown className="w-5 h-4 sm:w-6 sm:h-5 drop-shadow-[0_2px_0_#0c0916]" state="lit" />
                    ) : (
                      <PixelShield
                        className="w-4 h-4 sm:w-5 sm:h-5 drop-shadow-[0_2px_0_#0c0916]"
                        tone={tone}
                      />
                    )}
                  </div>
                </PixelTooltip>
              );
            })}
            <div
              aria-hidden="true"
              className="absolute -bottom-1.5 left-[6px] w-4 h-0.5 bg-[#f0be52]"
              style={{
                transform: `translate3d(${Math.round(progressSpring * 32)}px, 0, 0)`,
              }}
            />
          </div>
        </div>

        {/* Top-Right: Language, Audio Mixer, Streak Flame & Rolling Score */}
        <div className="order-2 sm:order-3 flex items-center gap-2.5 sm:gap-3.5 shrink-0 drop-shadow-[0_2px_0_#0c0916]">
          <button
            type="button"
            onClick={() => {
              onUnlockAudio();
              soundFx.playPress();
              onToggleLanguage(language === 'ka' ? 'en' : 'ka');
            }}
            className="px-1.5 py-1 text-xs font-bold text-[#f0be52] hover:text-[#f8f1e2] min-h-[36px] cursor-pointer whitespace-nowrap transition-transform active:scale-[0.97]"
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

          <PixelTooltip content={ui.streakTooltip}>
            <div className="flex items-center gap-1 text-xs sm:text-sm font-bold font-mono-num text-[#f0be52] min-h-[36px]">
              <PixelFlame className="w-4 h-4" />
              <span>{combo}</span>
              <span className="hidden sm:inline text-[#efe3c8]/80 text-xs">
                ({activeMultiplier.toFixed(1)}x)
              </span>
            </div>
          </PixelTooltip>

          <PixelTooltip content={ui.scoreTooltip}>
            <div
              data-testid="running-score"
              className="flex items-center gap-1.5 text-sm sm:text-base font-extrabold font-mono-num text-[#f8f1e2] min-h-[36px]"
            >
              <PixelCoin className="w-4 h-4 shrink-0" />
              <span>
                {displayedScore.toLocaleString('en-US')} {ui.ptsUnit}
              </span>
            </div>
          </PixelTooltip>
        </div>
      </header>

      {/* UPPER SKY ARTIFACT ZONE */}
      <main className="relative z-10 w-full max-w-4xl mx-auto px-4 sm:px-6 lg:pr-[176px] xl:pr-6 flex-1 flex flex-col justify-start pt-0 sm:pt-1 pointer-events-none">
        {!isTraveling ? (
          <div className="w-full flex items-start justify-center gap-3 sm:gap-4 pointer-events-auto">
            <div
              className={`${artifactClass} px-5 sm:px-7 py-3 sm:py-4 max-w-2xl w-full ${
                reducedFlash ? 'anim-reduced-flash' : ''
              }`}
              style={{
                transform: `translate3d(${shakeX}px, 0, 0) scale(${panelScale})`,
                opacity: panelOpacity,
                transformOrigin: 'center center',
              }}
            >
              <h2
                className={`text-sm sm:text-lg leading-relaxed ${
                  artifactKind === 'manuscript'
                    ? 'font-ka-serif font-bold'
                    : artifactKind === 'stone'
                      ? 'font-ka font-extrabold tracking-tight'
                      : 'font-ka font-bold'
                }`}
              >
                {artifactKind === 'manuscript' ? (
                  <>
                    <span
                      aria-hidden="true"
                      className="float-left mr-2 mt-0.5 px-2 py-1 bg-[#8c1d32] text-[#f0be52] border-2 border-[#0c0916] font-extrabold text-xl sm:text-2xl leading-none"
                    >
                      {firstLetter}
                    </span>
                    <span>{promptText.slice(1) ? (firstLetter === promptText[0] ? restPrompt : promptText) : promptText}</span>
                  </>
                ) : (
                  promptText
                )}
              </h2>

              <div className="mt-1.5 pt-1.5 border-t border-current/20 flex items-center justify-between gap-3">
                {language === 'en' ? (
                  <p
                    data-testid="georgian-transcript"
                    className="text-[11px] sm:text-xs font-ka-serif leading-snug opacity-85 flex-1 min-w-0"
                  >
                    {question.prompt.ka}
                  </p>
                ) : (
                  <span className="text-[11px] font-bold opacity-75">
                    {ui.listenGeorgian}
                  </span>
                )}

                <VoiceQuotePlayer
                  text={question.prompt.ka}
                  dateKey={dateKey}
                  language={language}
                  muted={muted}
                  tone={artifactKind === 'banner' ? 'dark' : 'light'}
                />
              </div>
            </div>

            {!submittedResult && (
              <PixelTooltip content={ui.candleTooltip}>
                <div
                  data-testid="timer-display"
                  aria-label={ui.timerSec(timerCeil)}
                  className="flex flex-col items-center shrink-0 pt-1 drop-shadow-[0_2px_0_#0c0916]"
                >
                  <PixelCandleTimer
                    remainingSec={timeLeft}
                    totalSec={QUESTION_TIME_SEC}
                    className="w-8 h-12 sm:w-9 sm:h-14"
                  />
                  <span
                    className={`text-xs font-extrabold font-mono-num -mt-0.5 ${
                      timerCeil <= 8 ? 'text-[#c42b48]' : 'text-[#f0be52]'
                    }`}
                  >
                    {timerCeil}
                  </span>
                </div>
              </PixelTooltip>
            )}
          </div>
        ) : (
          <div className="w-full flex justify-center pointer-events-auto pt-3">
            <button
              type="button"
              onClick={() => setSkipSignal((s) => s + 1)}
              data-testid="horse-ride-banner"
              className="px-4 py-2 text-center cursor-pointer drop-shadow-[0_2px_0_#0c0916] transition-transform active:scale-[0.97]"
            >
              <div className="text-sm sm:text-base font-extrabold text-[#f0be52]">
                {nextMonarch
                  ? travelMode === 'horse'
                    ? ui.ridingToNext(nextMonarch.name[language])
                    : nextMonarch.name[language]
                  : ''}
              </div>
              <div className="text-xs text-[#efe3c8]/90 mt-0.5">{ui.tapToSkipRide}</div>
            </button>
          </div>
        )}
      </main>

      {/* LOWER FOREGROUND ZONE */}
      <section className="relative z-10 w-full max-w-4xl mx-auto px-3 sm:px-6 lg:pr-[176px] xl:pr-6 pb-4 sm:pb-6">
        {isTraveling ? null : !submittedResult ? (
          <div
            style={{
              transform: `translate3d(${shakeX}px, 0, 0) scale(${panelScale})`,
              opacity: panelOpacity,
              transformOrigin: 'bottom center',
            }}
          >
            {question.type === 'year' ? (
              <div className="flex flex-col items-center gap-2.5">
                <div className="flex items-stretch justify-center gap-2">
                  <input
                    ref={yearInputRef}
                    type="number"
                    inputMode="numeric"
                    aria-label={ui.yearSliderHint}
                    min={minYear}
                    max={maxYear}
                    placeholder={ui.yearPlaceholder}
                    value={yearInputStr}
                    onChange={(e) => {
                      onUnlockAudio();
                      const val = e.target.value;
                      setYearInputStr(val);
                      const n = Number(val);
                      if (!Number.isNaN(n) && val.trim() !== '') {
                        setGuessedYear(Math.max(minYear, Math.min(maxYear, Math.round(n))));
                      }
                    }}
                    className="px-frame no-spinner w-36 sm:w-48 h-[48px] sm:h-[52px] px-3 text-center text-lg sm:text-2xl font-bold font-mono-num text-[#f0be52] placeholder:text-[#6e657a] focus:outline-none"
                  />

                  <button
                    type="button"
                    onClick={handleYearSubmit}
                    className="px-btn bg-[#8c1d32] text-[#f8f1e2] font-pixel font-bold px-5 h-[48px] sm:h-[52px] text-sm cursor-pointer whitespace-nowrap"
                  >
                    {ui.goBtn}
                  </button>
                </div>

                <div className="px-frame w-full max-w-2xl px-4 py-2.5 flex flex-col gap-2">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <span
                      data-testid="year-guess-value"
                      className="text-base sm:text-lg font-extrabold text-[#f0be52] font-mono-num"
                    >
                      {yearInputStr.trim() !== '' ? yearInputStr : guessedYear}
                    </span>
                    <div className="flex items-center gap-1 flex-wrap">
                      {[-50, -10, -1, 1, 10, 50].map((delta) => (
                        <button
                          key={delta}
                          type="button"
                          onClick={() => {
                            soundFx.playPress();
                            handleSliderOrStepperYear(guessedYear + delta);
                          }}
                          className="px-btn bg-[#261e40] text-[#f8f1e2] px-2 py-1 text-xs font-bold font-mono-num min-w-[38px] min-h-[32px] flex items-center justify-center gap-0.5 cursor-pointer"
                        >
                          {delta < 0 ? (
                            <PixelMinus className="w-2.5 h-2.5" />
                          ) : (
                            <PixelPlus className="w-2.5 h-2.5" />
                          )}
                          <span>{Math.abs(delta)}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                  <input
                    type="range"
                    aria-label="Year timeline slider"
                    min={minYear}
                    max={maxYear}
                    step={1}
                    value={guessedYear}
                    onChange={(e) => handleSliderOrStepperYear(Number(e.target.value))}
                    className="pixel-slider w-full"
                  />
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {question.options?.map((opt, idx) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => handleMcqPick(opt.id)}
                    className="px-frame px-btn bg-[#17112b] text-left px-4 py-3 min-h-[50px] flex items-center gap-3 cursor-pointer"
                  >
                    <span className="font-mono-num text-xs font-bold px-2 py-0.5 bg-[#261e40] border-2 border-[#0c0916] text-[#f0be52] shrink-0">
                      {idx + 1}
                    </span>
                    <span className="text-sm sm:text-base font-semibold text-[#f8f1e2]">
                      {opt.label[language]}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        ) : (
          /* Post-Answer Parchment Strip Growing Smoothly Up From Ground Line */
          <div
            className="reveal-accordion"
            data-open={revealOpen ? 'true' : 'false'}
            style={{ transform: `translate3d(${shakeX}px, 0, 0)` }}
          >
            <div className="reveal-accordion-inner">
              <div className="px-parchment-strip reveal-content-fade p-4 sm:p-5 flex flex-col gap-3">
                {/* Outcome headline with pixel check or cross */}
                <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-[#dfd3b8] pb-2.5">
                  <div className="flex items-center gap-2 font-extrabold text-sm sm:text-base">
                    {submittedResult.isCorrect ? (
                      <PixelCheck className="w-5 h-5 shrink-0" />
                    ) : (
                      <PixelCross className="w-5 h-5 shrink-0" />
                    )}
                    <span className={submittedResult.isCorrect ? 'text-[#3b8558]' : 'text-[#8c1d32]'}>
                      {submittedResult.isCorrect ? ui.enemyDefeated : ui.enemyStruck}
                    </span>
                    {submittedResult.pointsEarned > 0 && (
                      <span className="font-mono-num text-[#d4922a]">
                        +{submittedResult.pointsEarned}
                      </span>
                    )}
                  </div>

                  <a
                    href={activeWikiUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-xs sm:text-sm font-semibold text-[#8c1d32] underline hover:text-[#231814]"
                  >
                    {ui.sourceWikipedia}
                  </a>
                </div>

                {/* Selected vs Correct highlight for MCQ or Year accuracy */}
                {question.type === 'mcq' && question.options && (
                  <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs sm:text-sm font-bold">
                    {question.options.map((opt) => {
                      const isSelected = selectedOptionId === opt.id;
                      const isRight = opt.id === question.correctOptionId;
                      if (!isSelected && !isRight) return null;
                      return (
                        <div key={opt.id} className="inline-flex items-center gap-1.5">
                          {isRight ? (
                            <PixelCheck className="w-4 h-4 shrink-0" />
                          ) : (
                            <PixelCross className="w-4 h-4 shrink-0" />
                          )}
                          <span className={isRight ? 'text-[#231814]' : 'text-[#8c1d32] line-through'}>
                            {opt.label[language]}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}

                {submittedResult.type === 'year' &&
                  typeof submittedResult.yearDiff === 'number' &&
                  typeof submittedResult.correctYear === 'number' && (
                    <div className="text-xs sm:text-sm font-bold font-mono-num">
                      <span className={submittedResult.isCorrect ? 'text-[#3b8558]' : 'text-[#8c1d32]'}>
                        {submittedResult.yearDiff === 0
                          ? ui.exactYear
                          : `${ui.offByYears(submittedResult.yearDiff)} (${ui.correctAnswerWas(submittedResult.correctYear)})`}
                      </span>
                    </div>
                  )}

                {/* Landmark Photo (Wikimedia Commons w/ verified attribution, pixel fallback) + Fact + Rarity */}
                <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
                  <div className="flex items-start gap-3 flex-1 min-w-0">
                    {/* Framed Landmark Thumbnail */}
                    <div
                      data-testid="reveal-landmark-frame"
                      className="w-20 h-16 sm:w-24 sm:h-20 shrink-0 border-2 border-[#0c0916] bg-[#17112b] overflow-hidden"
                    >
                      {showCommonsImg && commonsPhoto ? (
                        <img
                          src={commonsPhoto.thumbUrl}
                          alt={monarch.landmark.name[language]}
                          loading="lazy"
                          onError={() => setPhotoErrored(true)}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <LandmarkPreview
                          type={monarch.landmark.type}
                          palette={monarch.landmark.palette}
                          className="w-full h-full block"
                        />
                      )}
                    </div>

                    <div className="min-w-0 flex-1 flex flex-col gap-1">
                      <p className="text-xs sm:text-sm text-[#231814] font-ka-serif leading-relaxed">
                        {question.summary[language]}
                      </p>

                      {showCommonsImg && commonsPhoto && (
                        <div
                          data-testid="commons-photo-credit"
                          className="text-[10px] text-[#3e3554] leading-tight truncate"
                        >
                          {ui.commonsCreditLabel} {commonsPhoto.author} · {commonsPhoto.licenseName} ·{' '}
                          <a
                            href={commonsPhoto.filePageUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="underline font-bold hover:text-[#8c1d32]"
                          >
                            Wikimedia Commons
                          </a>
                        </div>
                      )}

                      {rarityFormatted.visible && (
                        <div
                          data-testid="question-rarity-line"
                          className="text-[11px] font-bold text-[#8c1d32] font-mono-num"
                        >
                          {ui.rarityPercentCorrect(rarityFormatted.percentCorrect)}
                        </div>
                      )}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={handleNext}
                    className="px-btn bg-[#8c1d32] text-[#f8f1e2] font-extrabold px-6 py-3 text-sm sm:text-base min-h-[46px] cursor-pointer whitespace-nowrap shrink-0"
                  >
                    {currentIndex + 1 < items.length ? ui.nextQuestion : ui.finishChronicle}
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </section>
    </div>
  );
};
