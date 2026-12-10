import { getPreviousGeorgiaDateKey } from '../game/daily';
import { DailyRecord, Language, StoredState } from '../types/game';

const STORAGE_KEY = 'sakartvelo_timetravel_v2';

const DEFAULT_STATE: StoredState = {
  language: 'ka',
  muted: false,
  dailyStreak: 0,
  lastCompletedDateKey: null,
  bestScore: 0,
  todayRecord: null,
};

export function loadStoredState(currentDateKey: string): StoredState {
  if (typeof window === 'undefined') {
    return DEFAULT_STATE;
  }

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_STATE;
    const parsed = JSON.parse(raw) as Partial<StoredState>;

    const language: Language = parsed.language === 'en' ? 'en' : 'ka';
    const muted = Boolean(parsed.muted);
    const bestScore = typeof parsed.bestScore === 'number' ? parsed.bestScore : 0;
    const lastCompletedDateKey =
      typeof parsed.lastCompletedDateKey === 'string' ? parsed.lastCompletedDateKey : null;

    // Validate streak against current Georgia-time date
    const yesterdayKey = getPreviousGeorgiaDateKey(currentDateKey);
    let dailyStreak = typeof parsed.dailyStreak === 'number' ? parsed.dailyStreak : 0;
    if (
      lastCompletedDateKey !== currentDateKey &&
      lastCompletedDateKey !== yesterdayKey
    ) {
      dailyStreak = 0;
    }

    const todayRecord =
      parsed.todayRecord && parsed.todayRecord.dateKey === currentDateKey
        ? parsed.todayRecord
        : null;

    return {
      language,
      muted,
      dailyStreak,
      lastCompletedDateKey,
      bestScore,
      todayRecord,
    };
  } catch {
    return DEFAULT_STATE;
  }
}

export function saveStoredState(state: StoredState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota issues safely
  }
}

export function recordDailyCompletion(
  prevState: StoredState,
  record: DailyRecord
): StoredState {
  // Never double-count the same Georgia-time day
  if (prevState.lastCompletedDateKey === record.dateKey && prevState.todayRecord) {
    return prevState;
  }

  const yesterdayKey = getPreviousGeorgiaDateKey(record.dateKey);
  const nextStreak =
    prevState.lastCompletedDateKey === yesterdayKey ? prevState.dailyStreak + 1 : 1;

  const updated: StoredState = {
    ...prevState,
    dailyStreak: nextStreak,
    lastCompletedDateKey: record.dateKey,
    bestScore: Math.max(prevState.bestScore, record.totalScore),
    todayRecord: record,
  };

  saveStoredState(updated);
  return updated;
}
