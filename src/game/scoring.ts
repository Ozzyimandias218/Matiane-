import { GeneratedQuestion, Language, QuestionResult } from '../types/game';

export const QUESTION_TIME_SEC = 25;
export const YEAR_WIN_TOLERANCE = 35;

export function getComboMultiplier(consecutiveCorrect: number): number {
  if (consecutiveCorrect <= 1) return 1.0;
  if (consecutiveCorrect === 2) return 1.2;
  if (consecutiveCorrect === 3) return 1.4;
  if (consecutiveCorrect === 4) return 1.6;
  if (consecutiveCorrect === 5) return 1.8;
  return 2.0;
}

function clampTime(sec: number): number {
  return Math.max(0, Math.min(QUESTION_TIME_SEC, sec));
}

export interface McqEvalResult {
  isCorrect: boolean;
  isPerfect: boolean;
  pointsEarned: number;
  nextCombo: number;
  multiplierUsed: number;
}

export function evaluateMcqAnswer(params: {
  question: GeneratedQuestion;
  selectedOptionId: string | null;
  timeRemainingSec: number;
  currentCombo: number;
}): McqEvalResult {
  const { question, selectedOptionId, timeRemainingSec, currentCombo } = params;
  const clampedTime = clampTime(timeRemainingSec);
  const isCorrect =
    selectedOptionId !== null &&
    Boolean(question.correctOptionId) &&
    selectedOptionId === question.correctOptionId;

  if (!isCorrect) {
    return {
      isCorrect: false,
      isPerfect: false,
      pointsEarned: 0,
      nextCombo: 0,
      multiplierUsed: 1.0,
    };
  }

  const nextCombo = currentCombo + 1;
  const multiplierUsed = getComboMultiplier(nextCombo);
  const basePoints = 500;
  const speedBonus = Math.round((clampedTime / QUESTION_TIME_SEC) * 500);
  const pointsEarned = Math.round((basePoints + speedBonus) * multiplierUsed);
  const isPerfect = clampedTime >= 18;

  return {
    isCorrect: true,
    isPerfect,
    pointsEarned,
    nextCombo,
    multiplierUsed,
  };
}

export interface YearEvalResult {
  isCorrect: boolean;
  isPerfect: boolean;
  yearDiff: number;
  pointsEarned: number;
  nextCombo: number;
  multiplierUsed: number;
}

export function evaluateYearAnswer(params: {
  question: GeneratedQuestion;
  guessedYear: number;
  timeRemainingSec: number;
  currentCombo: number;
  timedOut: boolean;
}): YearEvalResult {
  const { question, guessedYear, timeRemainingSec, currentCombo, timedOut } = params;
  const targetYear = question.correctYear ?? question.monarch.startYear;
  const clampedTime = clampTime(timeRemainingSec);
  const yearDiff = Math.abs(Math.round(guessedYear) - targetYear);

  if (timedOut) {
    return {
      isCorrect: false,
      isPerfect: false,
      yearDiff,
      pointsEarned: 0,
      nextCombo: 0,
      multiplierUsed: 1.0,
    };
  }

  const isPerfect = yearDiff === 0;
  const isCorrect = yearDiff <= YEAR_WIN_TOLERANCE;

  let accuracyBase = 0;
  if (yearDiff === 0) {
    accuracyBase = 1000;
  } else if (yearDiff <= 5) {
    accuracyBase = 880 - yearDiff * 24;
  } else if (yearDiff <= 15) {
    accuracyBase = 760 - (yearDiff - 5) * 18;
  } else if (yearDiff <= YEAR_WIN_TOLERANCE) {
    accuracyBase = 580 - (yearDiff - 15) * 10;
  } else if (yearDiff <= 80) {
    accuracyBase = Math.max(40, Math.round(220 - (yearDiff - YEAR_WIN_TOLERANCE) * 4));
  }

  if (!isCorrect) {
    return {
      isCorrect: false,
      isPerfect: false,
      yearDiff,
      pointsEarned: accuracyBase,
      nextCombo: 0,
      multiplierUsed: 1.0,
    };
  }

  const nextCombo = currentCombo + 1;
  const multiplierUsed = getComboMultiplier(nextCombo);
  const speedBonus = Math.round((clampedTime / QUESTION_TIME_SEC) * 500);
  const pointsEarned = Math.round((accuracyBase + speedBonus) * multiplierUsed);

  return {
    isCorrect: true,
    isPerfect,
    yearDiff,
    pointsEarned,
    nextCombo,
    multiplierUsed,
  };
}

export function buildEmojiGrid(results: readonly QuestionResult[]): string {
  return results.map((r) => (r.isCorrect ? '🟩' : '🟥')).join('');
}

export function buildShareText(params: {
  dateKey: string;
  totalScore: number;
  correctCount: number;
  streak: number;
  results: readonly QuestionResult[];
  language: Language;
  shareUrl?: string;
}): string {
  const { dateKey, totalScore, correctCount, streak, results, language, shareUrl } = params;
  const grid = buildEmojiGrid(results);
  const formattedScore = totalScore.toLocaleString('en-US');
  const linkLine = shareUrl ? `\n${shareUrl}` : '';

  if (language === 'ka') {
    return [
      `მატიანე · ${dateKey}`,
      `ქულა: ${formattedScore} · ${correctCount}/${results.length} · სერია: ${streak}`,
      grid,
    ].join('\n') + linkLine;
  }

  return [
    `Chronicle · ${dateKey}`,
    `Score: ${formattedScore} · ${correctCount}/${results.length} · Streak: ${streak}`,
    grid,
  ].join('\n') + linkLine;
}

export function getChronicleRank(
  correctCount: number,
  totalScore: number,
  language: Language
): string {
  if (correctCount === 7 && totalScore >= 9500) {
    return language === 'ka' ? 'მემატიანე დიდი' : 'Grand Chronicler';
  }
  if (correctCount >= 6) {
    return language === 'ka' ? 'სამეფო მწიგნობარი' : 'Royal Scribe';
  }
  if (correctCount >= 4) {
    return language === 'ka' ? 'ქართლის მოგზაური' : 'Chronicler of Kartli';
  }
  if (correctCount >= 2) {
    return language === 'ka' ? 'მაძიებელი მგზავრი' : 'Wandering Scholar';
  }
  return language === 'ka' ? 'დამწყები მკითხველი' : 'Novice Traveler';
}
