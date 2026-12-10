export const DISPLAY_NAME_MIN_LEN = 3;
export const DISPLAY_NAME_MAX_LEN = 16;
export const MAX_DAILY_SCORE = 13000;

// Synced verbatim with firebase-blueprint.json & firestore.rules
export const DISPLAY_NAME_PATTERN = /^[\u10A0-\u10FFa-zA-Z0-9 ._\-'’]+$/;

export interface LeaderboardEntry {
  userId: string;
  name: string;
  score: number;
  finishedAtMs: number;
}

export type DisplayNameErrorCode =
  | 'empty'
  | 'too_short'
  | 'too_long'
  | 'invalid_chars'
  | 'profanity';

export interface DisplayNameValidation {
  valid: boolean;
  normalized: string;
  error?: DisplayNameErrorCode;
}

// Normalized lowercase profanity word roots (English, Georgian Mkhedruli, and Latinized Georgian)
const EN_BLOCKED_TERMS: readonly string[] = [
  'fuck',
  'shit',
  'bitch',
  'asshole',
  'bastard',
  'cunt',
  'dick',
  'cock',
  'pussy',
  'whore',
  'slut',
  'nigger',
  'nigga',
  'faggot',
  'retard',
  'nazi',
  'hitler',
];

const KA_BLOCKED_TERMS: readonly string[] = [
  'ყლე',
  'მუტელ',
  'შეჩემ',
  'ბოზ',
  'დედამოტყ',
  'მოტყ',
  'ტყნ',
  'პიდარ',
  'ნაბოზ',
  'დედაშენ',
  'მძღნერ',
  'ყლის',
  'ჩემისა',
  'yle',
  'mutel',
  'bozi',
  'naboz',
  'shechema',
  'dedamot',
  'pidar',
];

function foldAsciiLeet(input: string): string {
  return input
    .toLowerCase()
    .replace(/0/g, 'o')
    .replace(/1/g, 'i')
    .replace(/3/g, 'e')
    .replace(/4/g, 'a')
    .replace(/5/g, 's')
    .replace(/7/g, 't')
    .replace(/\$/g, 's')
    .replace(/@/g, 'a');
}

function squashText(input: string): string {
  return input.replace(/[\s._\-'’]+/g, '').replace(/(.)\1{2,}/g, '$1$1');
}

export function containsProfanity(rawName: string): boolean {
  const trimmed = rawName.trim();
  if (!trimmed) return false;

  const lowerKa = trimmed.toLowerCase();
  const compactKa = squashText(lowerKa);
  for (const term of KA_BLOCKED_TERMS) {
    if (lowerKa.includes(term) || compactKa.includes(term)) {
      return true;
    }
  }

  const folded = foldAsciiLeet(trimmed);
  const compactAscii = squashText(folded);
  for (const term of EN_BLOCKED_TERMS) {
    if (folded.includes(term) || compactAscii.includes(term)) {
      return true;
    }
  }

  return false;
}

export function validateDisplayName(rawInput: string): DisplayNameValidation {
  const normalized = rawInput.trim().replace(/\s+/g, ' ');
  if (normalized.length === 0) {
    return { valid: false, normalized, error: 'empty' };
  }
  if (normalized.length < DISPLAY_NAME_MIN_LEN) {
    return { valid: false, normalized, error: 'too_short' };
  }
  if (normalized.length > DISPLAY_NAME_MAX_LEN) {
    return { valid: false, normalized, error: 'too_long' };
  }
  if (!DISPLAY_NAME_PATTERN.test(normalized)) {
    return { valid: false, normalized, error: 'invalid_chars' };
  }
  if (containsProfanity(normalized)) {
    return { valid: false, normalized, error: 'profanity' };
  }
  return { valid: true, normalized };
}

/**
 * Deterministic ordering matching Firestore query:
 * score descending, then finishedAt ascending (earlier finisher wins ties),
 * then userId ascending as a total deterministic tie-breaker so rows never jitter.
 */
export function sortLeaderboardEntries(
  entries: readonly LeaderboardEntry[]
): LeaderboardEntry[] {
  return [...entries].sort(
    (a, b) =>
      b.score - a.score ||
      a.finishedAtMs - b.finishedAtMs ||
      a.userId.localeCompare(b.userId)
  );
}

export function clampDailyScore(score: number): number {
  if (!Number.isFinite(score)) return 0;
  return Math.max(0, Math.min(MAX_DAILY_SCORE, Math.round(score)));
}

export function canRenameToday(
  renamedDateKey: string | null | undefined,
  todayDateKey: string
): boolean {
  if (!renamedDateKey) return true;
  return renamedDateKey !== todayDateKey;
}

export function detectFlashingRowIds(
  prevTop: readonly LeaderboardEntry[],
  nextTop: readonly LeaderboardEntry[]
): Set<string> {
  const prevById = new Map(prevTop.map((item) => [item.userId, item]));
  const flashIds = new Set<string>();
  for (const row of nextTop) {
    const prev = prevById.get(row.userId);
    if (!prev || row.score > prev.score) {
      flashIds.add(row.userId);
    }
  }
  return flashIds;
}

export interface PlayerOutsideTopSummary {
  rank: number;
  entry: LeaderboardEntry;
}

export function buildOutsideTopRow(params: {
  topEntries: readonly LeaderboardEntry[];
  currentUserId: string | null;
  myEntry: LeaderboardEntry | null;
  higherScoreCount: number | null;
}): PlayerOutsideTopSummary | null {
  const { topEntries, currentUserId, myEntry, higherScoreCount } = params;
  if (!currentUserId || !myEntry) return null;
  if (topEntries.some((e) => e.userId === currentUserId)) return null;

  const computedRank =
    typeof higherScoreCount === 'number' && higherScoreCount >= topEntries.length
      ? higherScoreCount + 1
      : topEntries.length + 1;

  return {
    rank: computedRank,
    entry: myEntry,
  };
}

export const MAX_ROOM_MEMBERS = 50;
export const MIN_RARITY_ATTEMPTS = 20;
export const ROOM_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function normalizeRoomCode(raw: string): string {
  return raw.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
}

export function isValidRoomCode(code: string): boolean {
  return /^[A-Z0-9]{6}$/.test(code);
}

export function generateRoomCode(): string {
  let out = '';
  for (let i = 0; i < 6; i++) {
    const idx = Math.floor(Math.random() * ROOM_CODE_ALPHABET.length);
    out += ROOM_CODE_ALPHABET[idx];
  }
  return out;
}

export function extractRoomCodeFromSearch(search: string): string | null {
  try {
    const params = new URLSearchParams(search);
    const raw = params.get('room');
    if (!raw) return null;
    const normalized = normalizeRoomCode(raw);
    return isValidRoomCode(normalized) ? normalized : null;
  } catch {
    return null;
  }
}

export interface QuestionRarityStat {
  attempts: number;
  correctCount: number;
}

export interface FormattedRarity {
  visible: boolean;
  percentCorrect: number;
  attempts: number;
}

export function formatQuestionRarity(
  stat: QuestionRarityStat | null | undefined
): FormattedRarity {
  if (!stat || !Number.isFinite(stat.attempts) || stat.attempts < MIN_RARITY_ATTEMPTS) {
    return {
      visible: false,
      percentCorrect: 0,
      attempts: stat?.attempts ?? 0,
    };
  }
  const safeAttempts = Math.max(1, Math.round(stat.attempts));
  const safeCorrect = Math.max(0, Math.min(safeAttempts, Math.round(stat.correctCount)));
  return {
    visible: true,
    percentCorrect: Math.round((safeCorrect / safeAttempts) * 100),
    attempts: safeAttempts,
  };
}

