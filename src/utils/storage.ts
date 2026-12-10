import { getPreviousGeorgiaDateKey } from '../game/daily';
import { ArchiveRecordSummary, DailyRecord, Language, StoredState } from '../types/game';

const STORAGE_KEY = 'sakartvelo_timetravel_v2';

const DEFAULT_STATE: StoredState = {
  language: 'ka',
  muted: false,
  musicVolume: 0.35,
  sfxVolume: 0.75,
  dailyStreak: 0,
  lastCompletedDateKey: null,
  bestScore: 0,
  todayRecord: null,
  archiveRecords: {},
  unlockedKingIds: [],
  currentRoomCode: '',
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
    const musicVolume =
      typeof parsed.musicVolume === 'number' && Number.isFinite(parsed.musicVolume)
        ? Math.max(0, Math.min(1, parsed.musicVolume))
        : 0.35;
    const sfxVolume =
      typeof parsed.sfxVolume === 'number' && Number.isFinite(parsed.sfxVolume)
        ? Math.max(0, Math.min(1, parsed.sfxVolume))
        : 0.75;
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

    const archiveRecords =
      parsed.archiveRecords && typeof parsed.archiveRecords === 'object'
        ? parsed.archiveRecords
        : {};

    const unlockedKingIds = Array.isArray(parsed.unlockedKingIds)
      ? Array.from(
          new Set(parsed.unlockedKingIds.filter((x): x is string => typeof x === 'string'))
        )
      : [];

    const currentRoomCode =
      typeof parsed.currentRoomCode === 'string' && /^[A-Z0-9]{6}$/.test(parsed.currentRoomCode)
        ? parsed.currentRoomCode
        : '';

    return {
      language,
      muted,
      musicVolume,
      sfxVolume,
      dailyStreak,
      lastCompletedDateKey,
      bestScore,
      todayRecord,
      archiveRecords,
      unlockedKingIds,
      currentRoomCode,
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

/**
 * Saves an archive day replay purely in localStorage — never modifies dailyStreak or best daily score.
 */
export function recordArchiveCompletion(
  prevState: StoredState,
  record: DailyRecord
): StoredState {
  const existing = prevState.archiveRecords[record.dateKey];
  const summary: ArchiveRecordSummary = {
    dateKey: record.dateKey,
    totalScore: Math.max(existing?.totalScore ?? 0, record.totalScore),
    correctCount: Math.max(existing?.correctCount ?? 0, record.correctCount),
    completedAt: record.completedAt,
  };
  const updated: StoredState = {
    ...prevState,
    archiveRecords: {
      ...prevState.archiveRecords,
      [record.dateKey]: summary,
    },
  };
  saveStoredState(updated);
  return updated;
}

export function unlockMonarchCardLocal(
  prevState: StoredState,
  monarchId: string
): { nextState: StoredState; newlyUnlocked: boolean } {
  if (prevState.unlockedKingIds.includes(monarchId)) {
    return { nextState: prevState, newlyUnlocked: false };
  }
  const updated: StoredState = {
    ...prevState,
    unlockedKingIds: [...prevState.unlockedKingIds, monarchId],
  };
  saveStoredState(updated);
  return { nextState: updated, newlyUnlocked: true };
}
