import { MONARCHS } from '../data/monarchs.ts';
import type {
  GeneratedQuestion,
  LocalizedText,
  McqOption,
  Monarch,
  QuestionFocus,
} from '../types/game.ts';

export const GEORGIA_OFFSET_MS = 4 * 60 * 60 * 1000;
export const DAILY_QUESTION_COUNT = 7;
export const LAUNCH_DATE_KEY = '2026-12-01';

export function getArchiveDateKeys(todayDateKey: string): string[] {
  const [ly, lm, ld] = LAUNCH_DATE_KEY.split('-').map(Number);
  const [ty, tm, td] = todayDateKey.split('-').map(Number);
  if (!ly || !lm || !ld || !ty || !tm || !td) return [];
  const startUtc = Date.UTC(ly, lm - 1, ld);
  const endUtc = Date.UTC(ty, tm - 1, td);
  if (endUtc < startUtc) return [];

  const keys: string[] = [];
  for (let ms = startUtc; ms <= endUtc; ms += 24 * 60 * 60 * 1000) {
    const dt = new Date(ms);
    const y = dt.getUTCFullYear();
    const m = String(dt.getUTCMonth() + 1).padStart(2, '0');
    const d = String(dt.getUTCDate()).padStart(2, '0');
    keys.push(`${y}-${m}-${d}`);
  }
  return keys;
}

export interface GeorgiaDateInfo {
  dateKey: string;
  dayIndex: number; // Days since Unix epoch in Georgia time (UTC+4)
  year: number;
  month: number;
  day: number;
  msUntilReset: number;
}

export function getGeorgiaDateInfo(nowMs: number = Date.now()): GeorgiaDateInfo {
  const tbilisiMs = nowMs + GEORGIA_OFFSET_MS;
  const tbilisi = new Date(tbilisiMs);
  const year = tbilisi.getUTCFullYear();
  const month = tbilisi.getUTCMonth() + 1;
  const day = tbilisi.getUTCDate();
  const dateKey = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;

  const hours = tbilisi.getUTCHours();
  const minutes = tbilisi.getUTCMinutes();
  const seconds = tbilisi.getUTCSeconds();
  const ms = tbilisi.getUTCMilliseconds();

  const elapsedMs = ((hours * 3600 + minutes * 60 + seconds) * 1000) + ms;
  const dayMs = 24 * 60 * 60 * 1000;
  const msUntilReset = Math.max(0, dayMs - elapsedMs);
  const dayIndex = Math.floor(tbilisiMs / dayMs);

  return { dateKey, dayIndex, year, month, day, msUntilReset };
}

export function getDayIndexFromDateKey(dateKey: string): number {
  const [y, m, d] = dateKey.split('-').map(Number);
  return Math.floor(Date.UTC(y, m - 1, d) / (24 * 60 * 60 * 1000));
}

export function getPreviousGeorgiaDateKey(dateKey: string): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  const utcMidnight = Date.UTC(y, m - 1, d);
  const prev = new Date(utcMidnight - 24 * 60 * 60 * 1000);
  const py = prev.getUTCFullYear();
  const pm = String(prev.getUTCMonth() + 1).padStart(2, '0');
  const pd = String(prev.getUTCDate()).padStart(2, '0');
  return `${py}-${pm}-${pd}`;
}

export function formatCountdown(ms: number): string {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

function fnv1aHash(str: string): number {
  let hash = 2166136261;
  for (let i = 0; i < str.length; i++) {
    hash ^= str.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

export function createSeededRng(seedString: string): () => number {
  let state = fnv1aHash(seedString) || 1;
  return () => {
    state |= 0;
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function deterministicShuffle<T>(items: readonly T[], rng: () => number): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/**
 * Generates an entire non-repeating cycle schedule of daily 7-monarch sets.
 * With 63 monarchs (9 * 7), each 9-day cycle uses every single monarch once
 * with zero repeats, while guaranteeing every day contains >= 1 pre-1000 AD
 * monarch, >= 1 post-1400 AD monarch, and >= 3 centuries span.
 */
export function getCycleSchedule(
  cycleIndex: number,
  monarchs: readonly Monarch[] = MONARCHS
): Monarch[][] {
  const daysPerCycle = Math.max(1, Math.floor(monarchs.length / DAILY_QUESTION_COUNT));
  const rng = createSeededRng(`sakartvelo-cycle-${cycleIndex}`);

  const pre1000Pool = deterministicShuffle(
    monarchs.filter((m) => m.isPre1000),
    rng
  );
  const post1400Pool = deterministicShuffle(
    monarchs.filter((m) => m.isPost1400),
    rng
  );
  const middlePool = monarchs.filter((m) => !m.isPre1000 && !m.isPost1400);

  const usedIds = new Set<string>();
  const dayBuckets: Monarch[][] = Array.from({ length: daysPerCycle }, () => []);

  // Deal 1 pre-1000 AD and 1 post-1400 AD monarch to each day in the cycle
  for (let d = 0; d < daysPerCycle; d++) {
    const pre = pre1000Pool[d % pre1000Pool.length];
    if (pre && !usedIds.has(pre.id)) {
      dayBuckets[d].push(pre);
      usedIds.add(pre.id);
    }
    const post = post1400Pool[d % post1400Pool.length];
    if (post && !usedIds.has(post.id)) {
      dayBuckets[d].push(post);
      usedIds.add(post.id);
    }
  }

  // Deal the remaining monarchs from this cycle evenly across the days
  const leftoverPool = deterministicShuffle(
    [
      ...pre1000Pool.filter((m) => !usedIds.has(m.id)),
      ...post1400Pool.filter((m) => !usedIds.has(m.id)),
      ...middlePool.filter((m) => !usedIds.has(m.id)),
    ],
    rng
  );

  let cursor = 0;
  for (let d = 0; d < daysPerCycle; d++) {
    while (dayBuckets[d].length < DAILY_QUESTION_COUNT && cursor < leftoverPool.length) {
      dayBuckets[d].push(leftoverPool[cursor]);
      usedIds.add(leftoverPool[cursor].id);
      cursor += 1;
    }
    // Safety net if a small custom test pool was passed
    if (dayBuckets[d].length < DAILY_QUESTION_COUNT) {
      const extras = deterministicShuffle(
        monarchs.filter((m) => !dayBuckets[d].some((existing) => existing.id === m.id)),
        rng
      );
      for (const extra of extras) {
        if (dayBuckets[d].length >= DAILY_QUESTION_COUNT) break;
        dayBuckets[d].push(extra);
      }
    }
    dayBuckets[d].sort((a, b) => a.startYear - b.startYear || a.endYear - b.endYear);
  }

  return dayBuckets;
}

export function getWikipediaUrls(monarch: Monarch): { enUrl: string; kaUrl: string } {
  return {
    enUrl: `https://en.wikipedia.org/wiki/${encodeURIComponent(monarch.wikiEnTitle)}`,
    kaUrl: `https://ka.wikipedia.org/wiki/${encodeURIComponent(monarch.wikiKaTitle)}`,
  };
}

function buildUniqueDistractors(
  correctLabel: LocalizedText,
  candidatePool: readonly LocalizedText[],
  rng: () => number
): LocalizedText[] {
  const seenEn = new Set([correctLabel.en.toLowerCase()]);
  const seenKa = new Set([correctLabel.ka.toLowerCase()]);
  const shuffled = deterministicShuffle(candidatePool, rng);
  const picked: LocalizedText[] = [];

  for (const item of shuffled) {
    const enKey = item.en.toLowerCase();
    const kaKey = item.ka.toLowerCase();
    if (!seenEn.has(enKey) && !seenKa.has(kaKey)) {
      seenEn.add(enKey);
      seenKa.add(kaKey);
      picked.push(item);
      if (picked.length === 3) break;
    }
  }
  return picked;
}

function makeMcqOptions(
  prefix: string,
  correct: LocalizedText,
  distractors: readonly LocalizedText[],
  rng: () => number
): { options: McqOption[]; correctOptionId: string } {
  const raw: McqOption[] = [
    { id: `${prefix}-correct`, label: correct },
    ...distractors.slice(0, 3).map((label, i) => ({
      id: `${prefix}-d${i + 1}`,
      label,
    })),
  ];
  return {
    options: deterministicShuffle(raw, rng),
    correctOptionId: `${prefix}-correct`,
  };
}

export function buildQuestionForMonarch(params: {
  monarch: Monarch;
  allMonarchs: readonly Monarch[];
  focus: QuestionFocus;
  seedKey: string;
}): GeneratedQuestion {
  const { monarch, allMonarchs, focus, seedKey } = params;
  const rng = createSeededRng(`${seedKey}-${monarch.id}-${focus}`);
  const { enUrl, kaUrl } = getWikipediaUrls(monarch);

  if (focus === 'year' && typeof monarch.milestoneYear === 'number' && monarch.milestonePrompt) {
    const minYear = monarch.milestoneYear < 0 ? -400 : Math.max(1, monarch.milestoneYear - 350);
    const maxYear = Math.min(2026, Math.max(monarch.milestoneYear + 250, 1850));
    return {
      id: `${seedKey}-${monarch.id}-year`,
      monarch,
      focus: 'year',
      type: 'year',
      prompt: monarch.milestonePrompt,
      correctYear: monarch.milestoneYear,
      minYear: monarch.milestoneYear < 1000 ? 1 : minYear,
      maxYear,
      summary: monarch.summary,
      wikipediaEnUrl: enUrl,
      wikipediaKaUrl: kaUrl,
    };
  }

  if (focus === 'landmark') {
    const landmarkPool = allMonarchs.map((m) => m.landmark.name);
    const distractors = buildUniqueDistractors(monarch.landmark.name, landmarkPool, rng);
    const { options, correctOptionId } = makeMcqOptions(
      `${seedKey}-${monarch.id}-lm`,
      monarch.landmark.name,
      distractors,
      rng
    );
    return {
      id: `${seedKey}-${monarch.id}-landmark`,
      monarch,
      focus: 'landmark',
      type: 'mcq',
      prompt: {
        ka: `რომელი ისტორიული ძეგლი ან სიმაგრე უკავშირდება ${monarch.name.ka}-ის ეპოქას?`,
        en: `Which historic Georgian landmark or stronghold is linked with the reign of ${monarch.name.en}?`,
      },
      options,
      correctOptionId,
      summary: monarch.summary,
      wikipediaEnUrl: enUrl,
      wikipediaKaUrl: kaUrl,
    };
  }

  if (focus === 'enemy') {
    const enemyPool = allMonarchs.map((m) => m.enemy.factionName);
    const distractors = buildUniqueDistractors(monarch.enemy.factionName, enemyPool, rng);
    const { options, correctOptionId } = makeMcqOptions(
      `${seedKey}-${monarch.id}-en`,
      monarch.enemy.factionName,
      distractors,
      rng
    );
    return {
      id: `${seedKey}-${monarch.id}-enemy`,
      monarch,
      focus: 'enemy',
      type: 'mcq',
      prompt: {
        ka: `რომელი მთავარი მოწინააღმდეგის წინააღმდეგ უწევდა ბრძოლა ${monarch.name.ka}-ს?`,
        en: `Which principal adversary did ${monarch.name.en} confront during their reign?`,
      },
      options,
      correctOptionId,
      summary: monarch.summary,
      wikipediaEnUrl: enUrl,
      wikipediaKaUrl: kaUrl,
    };
  }

  // Default: 'achievement' verified MCQ
  const { options, correctOptionId } = makeMcqOptions(
    `${seedKey}-${monarch.id}-ach`,
    monarch.achievementAnswer,
    monarch.achievementDistractors,
    rng
  );

  return {
    id: `${seedKey}-${monarch.id}-achievement`,
    monarch,
    focus: 'achievement',
    type: 'mcq',
    prompt: monarch.achievementPrompt,
    options,
    correctOptionId,
    summary: monarch.summary,
    wikipediaEnUrl: enUrl,
    wikipediaKaUrl: kaUrl,
  };
}

function buildQuestionsFromMonarchList(
  selectedMonarchs: readonly Monarch[],
  allMonarchs: readonly Monarch[],
  seedKey: string
): GeneratedQuestion[] {
  const rng = createSeededRng(`${seedKey}-focuses`);
  let yearCount = 0;

  return selectedMonarchs.map((monarch, idx) => {
    const hasYear =
      typeof monarch.milestoneYear === 'number' &&
      monarch.milestoneYear > 0 &&
      Boolean(monarch.milestonePrompt);

    let focus: QuestionFocus = 'achievement';
    const roll = rng();

    if (hasYear && yearCount < 2 && idx >= 1 && roll < 0.65) {
      focus = 'year';
      yearCount += 1;
    } else if (roll < 0.24) {
      focus = 'landmark';
    } else if (roll < 0.44) {
      focus = 'enemy';
    } else {
      focus = 'achievement';
    }

    return buildQuestionForMonarch({
      monarch,
      allMonarchs,
      focus,
      seedKey,
    });
  });
}

export function getDailyQuestions(
  dateKey: string,
  monarchs: readonly Monarch[] = MONARCHS
): GeneratedQuestion[] {
  const dayIndex = getDayIndexFromDateKey(dateKey);
  const daysPerCycle = Math.max(1, Math.floor(monarchs.length / DAILY_QUESTION_COUNT));
  const cycleIndex = Math.floor(dayIndex / daysPerCycle);
  const slotInCycle = ((dayIndex % daysPerCycle) + daysPerCycle) % daysPerCycle;

  const schedule = getCycleSchedule(cycleIndex, monarchs);
  const todaysMonarchs = schedule[slotInCycle];
  return buildQuestionsFromMonarchList(todaysMonarchs, monarchs, `daily-${dateKey}`);
}

export function getPracticeQuestions(
  seedSalt: string,
  monarchs: readonly Monarch[] = MONARCHS
): GeneratedQuestion[] {
  const rng = createSeededRng(`practice-${seedSalt}`);
  const prePool = deterministicShuffle(monarchs.filter((m) => m.isPre1000), rng);
  const postPool = deterministicShuffle(monarchs.filter((m) => m.isPost1400), rng);

  const pickedPre = prePool[0];
  const pickedPost = postPool[0];
  const used = new Set([pickedPre?.id, pickedPost?.id]);
  const remaining = deterministicShuffle(
    monarchs.filter((m) => !used.has(m.id)),
    rng
  );

  const selected = [pickedPre, pickedPost, ...remaining.slice(0, DAILY_QUESTION_COUNT - 2)]
    .filter((m): m is Monarch => Boolean(m))
    .sort((a, b) => a.startYear - b.startYear || a.endYear - b.endYear);

  return buildQuestionsFromMonarchList(selected, monarchs, `practice-${seedSalt}`);
}

export interface DailyChronicleQuote {
  dateKey: string;
  monarchId: string;
  monarchName: LocalizedText;
  reignLabel: LocalizedText;
  quote: LocalizedText;
  wikipediaKaUrl: string;
  wikipediaEnUrl: string;
}

export function getDailyChronicleQuote(
  dateKey: string,
  monarchs: readonly Monarch[] = MONARCHS
): DailyChronicleQuote {
  const daily = getDailyQuestions(dateKey, monarchs);
  const idx = fnv1aHash(`daily-quote-${dateKey}`) % Math.max(1, daily.length);
  const chosen = daily[idx] ?? daily[0];
  return {
    dateKey,
    monarchId: chosen.monarch.id,
    monarchName: chosen.monarch.name,
    reignLabel: chosen.monarch.reignLabel,
    quote: chosen.monarch.summary,
    wikipediaKaUrl: chosen.wikipediaKaUrl,
    wikipediaEnUrl: chosen.wikipediaEnUrl,
  };
}

