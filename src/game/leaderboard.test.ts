import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildOutsideTopRow,
  canRenameToday,
  clampDailyScore,
  containsProfanity,
  detectFlashingRowIds,
  extractRoomCodeFromSearch,
  formatQuestionRarity,
  generateRoomCode,
  isValidRoomCode,
  MAX_DAILY_SCORE,
  normalizeRoomCode,
  sortLeaderboardEntries,
  validateDisplayName,
} from './leaderboard.ts';

test('validateDisplayName enforces 3..16 chars, Georgian/Latin/punctuation, and Georgian+English profanity filter', () => {
  assert.equal(validateDisplayName('თამარ მეფე').valid, true);
  assert.equal(validateDisplayName('Giorgi_V.99').valid, true);
  assert.equal(validateDisplayName("Davit's-1").valid, true);

  assert.equal(validateDisplayName('  ').error, 'empty');
  assert.equal(validateDisplayName('ab').error, 'too_short');
  assert.equal(validateDisplayName('A'.repeat(17)).error, 'too_long');
  assert.equal(validateDisplayName('Bad<script>').error, 'invalid_chars');

  // Profanity in English, leetspeak, and Georgian
  assert.equal(containsProfanity('f.u.c.k.er'), true);
  assert.equal(containsProfanity('sh1tface'), true);
  assert.equal(containsProfanity('ყლეო'), true);
  assert.equal(validateDisplayName('ბოზი123').error, 'profanity');
  assert.equal(validateDisplayName('ფარნავაზ').valid, true);
});

test('sortLeaderboardEntries sorts score descending, breaks ties by earliest finishedAt, and never jitters', () => {
  const unsorted = [
    { userId: 'u3', name: 'C', score: 8200, finishedAtMs: 5000 },
    { userId: 'u1', name: 'A', score: 9100, finishedAtMs: 9000 },
    { userId: 'u2', name: 'B', score: 9100, finishedAtMs: 4000 },
    { userId: 'u4', name: 'D', score: 7400, finishedAtMs: 1000 },
  ];
  const sorted = sortLeaderboardEntries(unsorted);
  assert.deepEqual(
    sorted.map((r) => r.userId),
    ['u2', 'u1', 'u3', 'u4']
  );
});

test('detectFlashingRowIds flags newly entered or score-improved rows only', () => {
  const prev = [
    { userId: 'u1', name: 'A', score: 9000, finishedAtMs: 1000 },
    { userId: 'u2', name: 'B', score: 8000, finishedAtMs: 2000 },
  ];
  const next = [
    { userId: 'u2', name: 'B', score: 8500, finishedAtMs: 2000 },
    { userId: 'u1', name: 'A', score: 9000, finishedAtMs: 1000 },
    { userId: 'u3', name: 'C', score: 7500, finishedAtMs: 3000 },
  ];
  const flash = detectFlashingRowIds(prev, next);
  assert.equal(flash.has('u2'), true);
  assert.equal(flash.has('u3'), true);
  assert.equal(flash.has('u1'), false);
});

test('buildOutsideTopRow shows #rank YOU only when current player is outside top 10', () => {
  const top10 = Array.from({ length: 10 }, (_, i) => ({
    userId: `p${i}`,
    name: `Player${i}`,
    score: 10000 - i * 100,
    finishedAtMs: 1000 + i,
  }));

  const inside = buildOutsideTopRow({
    topEntries: top10,
    currentUserId: 'p3',
    myEntry: top10[3],
    higherScoreCount: 3,
  });
  assert.equal(inside, null);

  const outside = buildOutsideTopRow({
    topEntries: top10,
    currentUserId: 'me',
    myEntry: { userId: 'me', name: 'გიორგი', score: 4200, finishedAtMs: 9999 },
    higherScoreCount: 36,
  });
  assert.deepEqual(outside?.rank, 37);
  assert.equal(outside?.entry.name, 'გიორგი');
});

test('rename daily cooldown and score clamping respect boundaries', () => {
  assert.equal(canRenameToday('', '2026-12-10'), true);
  assert.equal(canRenameToday('2026-12-09', '2026-12-10'), true);
  assert.equal(canRenameToday('2026-12-10', '2026-12-10'), false);

  assert.equal(clampDailyScore(-50), 0);
  assert.equal(clampDailyScore(MAX_DAILY_SCORE + 500), MAX_DAILY_SCORE);
  assert.equal(clampDailyScore(7840.6), 7841);
});

test('friends room code normalization, invite extraction, and 20-attempt rarity threshold', () => {
  const generated = generateRoomCode();
  assert.equal(isValidRoomCode(generated), true);
  assert.equal(normalizeRoomCode('ab-c 1234'), 'ABC123');
  assert.equal(extractRoomCodeFromSearch('?room=tamar7'), 'TAMAR7');
  assert.equal(extractRoomCodeFromSearch('?room=abc'), null);

  assert.equal(formatQuestionRarity(null).visible, false);
  assert.equal(formatQuestionRarity({ attempts: 19, correctCount: 15 }).visible, false);
  const ready = formatQuestionRarity({ attempts: 20, correctCount: 13 });
  assert.equal(ready.visible, true);
  assert.equal(ready.percentCorrect, 65);
});

