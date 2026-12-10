import test from 'node:test';
import assert from 'node:assert/strict';
import { MONARCHS } from '../data/monarchs';
import {
  DAILY_QUESTION_COUNT,
  formatCountdown,
  getArchiveDateKeys,
  getCycleSchedule,
  getDailyQuestions,
  getGeorgiaDateInfo,
  getPreviousGeorgiaDateKey,
  LAUNCH_DATE_KEY,
} from './daily';
import {
  buildEmojiGrid,
  buildShareText,
  evaluateMcqAnswer,
  evaluateYearAnswer,
  getComboMultiplier,
} from './scoring';
import { isReusableCommonsLicense } from '../utils/commonsMedia';
import { deriveBaselineTraits } from '../utils/portraitTraitsFallback';
import { GEORGIA_LANDMARK_PINS, GEORGIA_REGIONS } from '../data/georgiaMapData';
import { QuestionResult } from '../types/game';

test('monarch pool has >= 40 unique Georgian monarchs including core rulers', () => {
  assert.ok(MONARCHS.length >= 40, `Expected >= 40 monarchs, got ${MONARCHS.length}`);
  const ids = new Set(MONARCHS.map((m) => m.id));
  assert.equal(ids.size, MONARCHS.length, 'Monarch IDs must be unique');

  const requiredIds = [
    'pharnavaz_i',
    'mirian_iii',
    'vakhtang_i',
    'bagrat_iii',
    'david_iv',
    'queen_tamar',
    'george_v',
    'erekle_ii',
    'george_xii',
  ];
  for (const req of requiredIds) {
    assert.ok(ids.has(req), `Missing required monarch ${req}`);
  }

  for (const m of MONARCHS) {
    assert.ok(m.name.ka.length > 0 && m.name.en.length > 0, `${m.id} needs bilingual name`);
    assert.ok(m.wikiEnTitle.length > 0 && m.wikiKaTitle.length > 0, `${m.id} needs wiki titles`);
    assert.ok(m.landmark.name.ka.length > 0 && m.landmark.name.en.length > 0, `${m.id} landmark name`);
    assert.ok(m.enemy.factionName.ka.length > 0 && m.enemy.factionName.en.length > 0, `${m.id} enemy`);
    assert.equal(m.achievementDistractors.length, 3, `${m.id} must have 3 distractors`);
  }
});

test('Georgia time (UTC+4) rolls over at 20:00 UTC', () => {
  const beforeMidnightTbilisi = Date.UTC(2026, 4, 1, 19, 59, 59);
  const afterMidnightTbilisi = Date.UTC(2026, 4, 1, 20, 0, 0);

  const infoBefore = getGeorgiaDateInfo(beforeMidnightTbilisi);
  const infoAfter = getGeorgiaDateInfo(afterMidnightTbilisi);

  assert.equal(infoBefore.dateKey, '2026-05-01');
  assert.equal(infoBefore.msUntilReset, 1000);
  assert.equal(infoAfter.dateKey, '2026-05-02');
  assert.equal(infoAfter.msUntilReset, 24 * 3600 * 1000);
  assert.equal(getPreviousGeorgiaDateKey('2026-05-02'), '2026-05-01');
  assert.equal(formatCountdown(3661_000), '01:01:01');
});

test('cycle schedule uses entire pool without repeats until full cycle completes', () => {
  const daysPerCycle = Math.floor(MONARCHS.length / DAILY_QUESTION_COUNT);
  const schedule = getCycleSchedule(0, MONARCHS);
  assert.equal(schedule.length, daysPerCycle);

  const seenIds = new Set<string>();
  for (const day of schedule) {
    assert.equal(day.length, DAILY_QUESTION_COUNT);
    for (const m of day) {
      assert.ok(!seenIds.has(m.id), `Monarch ${m.id} repeated inside cycle 0`);
      seenIds.add(m.id);
    }
  }
  assert.equal(seenIds.size, daysPerCycle * DAILY_QUESTION_COUNT);
});

test('daily questions satisfy chronology, >=3 centuries, pre-1000 and post-1400 across 60 days', () => {
  const baseUtc = Date.UTC(2026, 0, 1, 12, 0, 0);

  for (let offset = 0; offset < 60; offset++) {
    const info = getGeorgiaDateInfo(baseUtc + offset * 24 * 3600 * 1000);
    const qsA = getDailyQuestions(info.dateKey);
    const qsB = getDailyQuestions(info.dateKey);

    assert.deepEqual(
      qsA.map((q) => q.id),
      qsB.map((q) => q.id)
    );
    assert.equal(qsA.length, 7);

    for (let i = 1; i < qsA.length; i++) {
      assert.ok(
        qsA[i].monarch.startYear >= qsA[i - 1].monarch.startYear,
        `Out of chronological order on ${info.dateKey}`
      );
    }

    assert.ok(qsA.some((q) => q.monarch.isPre1000), `Missing pre-1000 on ${info.dateKey}`);
    assert.ok(qsA.some((q) => q.monarch.isPost1400), `Missing post-1400 on ${info.dateKey}`);
    const span = qsA[qsA.length - 1].monarch.startYear - qsA[0].monarch.startYear;
    assert.ok(span >= 300, `Span ${span} < 300 years on ${info.dateKey}`);

    for (const q of qsA) {
      assert.ok(q.wikipediaEnUrl.startsWith('https://en.wikipedia.org/wiki/'));
      assert.ok(q.wikipediaKaUrl.startsWith('https://ka.wikipedia.org/wiki/'));
      if (q.type === 'mcq') {
        assert.equal(q.options?.length, 4);
        assert.ok(q.options?.some((o) => o.id === q.correctOptionId));
      } else {
        assert.equal(typeof q.correctYear, 'number');
      }
    }
  }
});

test('scoring awards speed + year proximity + combo and builds 7-square share text', () => {
  assert.equal(getComboMultiplier(1), 1.0);
  assert.equal(getComboMultiplier(3), 1.4);
  assert.equal(getComboMultiplier(6), 2.0);

  const sampleDaily = getDailyQuestions('2026-05-01');
  const mcqQ = sampleDaily.find((q) => q.type === 'mcq') ?? sampleDaily[0];
  if (mcqQ.type === 'mcq' && mcqQ.correctOptionId) {
    const win = evaluateMcqAnswer({
      question: mcqQ,
      selectedOptionId: mcqQ.correctOptionId,
      timeRemainingSec: 20,
      currentCombo: 1,
    });
    assert.equal(win.isCorrect, true);
    assert.equal(win.isPerfect, true);
    assert.equal(win.nextCombo, 2);
    assert.ok(win.pointsEarned > 1000);
  }

  const yearQ = sampleDaily.find((q) => q.type === 'year');
  if (yearQ && typeof yearQ.correctYear === 'number') {
    const exact = evaluateYearAnswer({
      question: yearQ,
      guessedYear: yearQ.correctYear,
      timeRemainingSec: 25,
      currentCombo: 0,
      timedOut: false,
    });
    const offBy10 = evaluateYearAnswer({
      question: yearQ,
      guessedYear: yearQ.correctYear - 10,
      timeRemainingSec: 25,
      currentCombo: 0,
      timedOut: false,
    });
    assert.equal(exact.isPerfect, true);
    assert.ok(exact.pointsEarned > offBy10.pointsEarned);
  }

  const fakeResults: QuestionResult[] = [
    { isPerfect: true, isCorrect: true },
    { isPerfect: false, isCorrect: true },
    { isPerfect: false, isCorrect: false },
  ] as unknown as QuestionResult[];
  assert.equal(buildEmojiGrid(fakeResults), '🟩🟩🟥');
  const share = buildShareText({
    dateKey: '2026-05-01',
    totalScore: 5400,
    correctCount: 2,
    streak: 3,
    results: fakeResults,
    language: 'en',
    shareUrl: 'https://sakartvelo.example.com',
  });
  assert.ok(share.includes('Chronicle'));
  assert.ok(share.includes('🟩🟩🟥'));
  assert.ok(share.includes('https://sakartvelo.example.com'));
});

test('archive date generator spans LAUNCH_DATE_KEY through todayDateKey', () => {
  const days = getArchiveDateKeys('2026-12-05');
  assert.deepEqual(days, ['2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05']);
  assert.deepEqual(getArchiveDateKeys(LAUNCH_DATE_KEY), [LAUNCH_DATE_KEY]);
  assert.deepEqual(getArchiveDateKeys('2026-11-30'), []);
});

test('Commons license allowlist accepts reusable CC/PD licenses and rejects restricted assets', () => {
  assert.equal(isReusableCommonsLicense('CC BY-SA 4.0'), true);
  assert.equal(isReusableCommonsLicense('CC0'), true);
  assert.equal(isReusableCommonsLicense('Public domain'), true);
  assert.equal(isReusableCommonsLicense('Fair use'), false);
  assert.equal(isReusableCommonsLicense('CC BY-NC 4.0'), false);
  assert.equal(isReusableCommonsLicense('All rights reserved'), false);
  assert.equal(isReusableCommonsLicense(''), false);
});

test('Georgia map covers all 30 unique monarch landmarks and includes Abkhazia & Tskhinvali Region', () => {
  const pinTitles = new Set(GEORGIA_LANDMARK_PINS.map((p) => p.wikiEnTitle));
  for (const m of MONARCHS) {
    assert.ok(
      pinTitles.has(m.landmark.wikiEnTitle),
      `Missing Georgia map pin for landmark ${m.landmark.wikiEnTitle} (${m.id})`
    );
  }
  const regionIds = new Set(GEORGIA_REGIONS.map((r) => r.id));
  assert.ok(regionIds.has('abkhazia'), 'Map must include Abkhazia');
  assert.ok(regionIds.has('tskhinvali_region'), 'Map must include Tskhinvali Region');
});

test('deriveBaselineTraits classifies iconic Georgian monarchs accurately', () => {
  const byId = new Map(MONARCHS.map((m) => [m.id, m]));
  const vakhtang = deriveBaselineTraits(byId.get('vakhtang_i')!);
  assert.equal(vakhtang.headgear, 'wolf_helmet');
  assert.equal(vakhtang.isFemale, false);

  const tamar = deriveBaselineTraits(byId.get('queen_tamar')!);
  assert.equal(tamar.headgear, 'royal_veil');
  assert.equal(tamar.isFemale, true);
  assert.equal(tamar.beard, 'none');

  const pharnavaz = deriveBaselineTraits(byId.get('pharnavaz_i')!);
  assert.equal(pharnavaz.headgear, 'diadem');

  const erekle = deriveBaselineTraits(byId.get('erekle_ii')!);
  assert.equal(erekle.headgear, 'chokha_crown');
  assert.equal(erekle.beard, 'mustache');
});


