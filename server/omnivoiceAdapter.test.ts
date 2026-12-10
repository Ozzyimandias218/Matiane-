import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {
  buildOmniVoiceDesignPayload,
  computeTtsCacheHash,
  DEFAULT_VOICE_DESIGN,
  extractOmniVoiceAudioUrl,
  normalizeGeorgianForTts,
  pruneServerTtsCache,
  selectExpiredCacheMetas,
  synthesizeGeorgianQuote,
  validateAudioOutput,
} from './omnivoiceAdapter.ts';
import {
  buildTtsCacheName,
  buildTtsRequestUrl,
  selectCacheNamesToPrune,
} from '../src/utils/ttsCache.ts';
import { getDailyChronicleQuote } from '../src/game/daily.ts';

function buildValidTestWav(durationSec = 1.4, amplitude = 0.25): Buffer {
  const sampleRate = 16000;
  const numSamples = Math.floor(sampleRate * durationSec);
  const dataSize = numSamples * 2;
  const buf = Buffer.alloc(44 + dataSize);
  buf.write('RIFF', 0);
  buf.writeUInt32LE(36 + dataSize, 4);
  buf.write('WAVE', 8);
  buf.write('fmt ', 12);
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20); // PCM
  buf.writeUInt16LE(1, 22); // Mono
  buf.writeUInt32LE(sampleRate, 24);
  buf.writeUInt32LE(sampleRate * 2, 28); // ByteRate
  buf.writeUInt16LE(2, 32);
  buf.writeUInt16LE(16, 34);
  buf.write('data', 36);
  buf.writeUInt32LE(dataSize, 40);
  for (let i = 0; i < numSamples; i++) {
    const sample = Math.round(Math.sin((2 * Math.PI * 220 * i) / sampleRate) * amplitude * 32767);
    buf.writeInt16LE(sample, 44 + i * 2);
  }
  return buf;
}

test('normalizeGeorgianForTts converts Roman monarch numerals and year digits cleanly', () => {
  const sample = 'დავით IV აღმაშენებელმა 1121 წელს დიდგორის ბრძოლაში გაიმარჯვა.';
  const normalized = normalizeGeorgianForTts(sample);
  assert.ok(normalized.includes('მეოთხე'), `Expected მეოთხე in: ${normalized}`);
  assert.ok(normalized.includes('ათას ას ოცდაერთი'), `Expected Georgian year words in: ${normalized}`);
  assert.ok(!/\d/.test(normalized), `Expected no raw digits remaining: ${normalized}`);

  const suffixed = normalizeGeorgianForTts('ფარნავაზ I-მა და მირიან III-მ (326/337 წწ.)');
  assert.ok(suffixed.includes('პირველმა'), suffixed);
  assert.ok(suffixed.includes('მესამემ'), suffixed);
});

test('buildOmniVoiceDesignPayload uses exact /_design_fn parameters without cloning fields', () => {
  const payload = buildOmniVoiceDesignPayload('თამარ მეფე', DEFAULT_VOICE_DESIGN);
  assert.equal(payload.lang, 'Georgian');
  assert.equal(payload.param_9, 'Male / 男');
  assert.equal(payload.param_10, 'Middle-aged / 中年');
  assert.equal(payload.param_11, 'Moderate Pitch / 中音调');
  assert.equal(payload.du, null);
  assert.equal('ref_aud' in payload, false);
  assert.equal('ref_text' in payload, false);
});

test('extractOmniVoiceAudioUrl enforces HTTPS + trusted HF hosts', () => {
  const valid = extractOmniVoiceAudioUrl({
    data: [
      {
        url: 'https://k2-fsa-omnivoice.hf.space/gradio_api/file=/tmp/audio.wav',
        mime_type: 'audio/wav',
      },
      'Done.',
    ],
  });
  assert.ok(valid.url.startsWith('https://k2-fsa-omnivoice.hf.space/'));

  assert.throws(() =>
    extractOmniVoiceAudioUrl({
      data: [{ url: 'http://evil.example.com/a.wav' }, 'Done.'],
    })
  );
  assert.throws(() =>
    extractOmniVoiceAudioUrl({
      data: [{ url: 'https://k2-fsa-omnivoice.hf.space/a.wav' }, 'Error: failed'],
    })
  );
});

test('validateAudioOutput distinguishes real spoken WAV from silent/corrupt buffers', () => {
  const goodWav = buildValidTestWav(1.8, 0.25);
  const ok = validateAudioOutput(goodWav, 'დავით აღმაშენებელმა გაიმარჯვა');
  assert.equal(ok.valid, true);
  assert.equal(ok.contentType, 'audio/wav');

  const silentWav = buildValidTestWav(1.8, 0);
  const silent = validateAudioOutput(silentWav, 'დავით აღმაშენებელმა გაიმარჯვა');
  assert.equal(silent.valid, false);

  const garbage = validateAudioOutput(Buffer.from('not-audio-at-all'), 'საქართველო');
  assert.equal(garbage.valid, false);
});

test('cache pruning retains only the last 2 Georgia dates both client-side and server-side', () => {
  const names = [
    buildTtsCacheName('2026-12-08'),
    buildTtsCacheName('2026-12-09'),
    buildTtsCacheName('2026-12-10'),
    'unrelated-cache',
  ];
  const toDelete = selectCacheNamesToPrune(names, '2026-12-10', 2);
  assert.deepEqual(toDelete, ['sakartvelo-tts-v1-2026-12-08']);

  const metas = [
    { hash: 'a'.repeat(64), dateKey: '2026-12-07', provider: 'omnivoice' as const, modelId: 'x', contentType: 'audio/wav', createdAt: '' },
    { hash: 'b'.repeat(64), dateKey: '2026-12-09', provider: 'omnivoice' as const, modelId: 'x', contentType: 'audio/wav', createdAt: '' },
    { hash: 'c'.repeat(64), dateKey: '2026-12-10', provider: 'omnivoice' as const, modelId: 'x', contentType: 'audio/wav', createdAt: '' },
  ];
  assert.deepEqual(selectExpiredCacheMetas(metas, '2026-12-10', 2), ['a'.repeat(64)]);

  const url = buildTtsRequestUrl('2026-12-10', 'საქართველო');
  assert.ok(url.startsWith('/api/tts?'));
});

test('computeTtsCacheHash and daily quote are deterministic per day', () => {
  const q1 = getDailyChronicleQuote('2026-12-10');
  const q2 = getDailyChronicleQuote('2026-12-10');
  assert.equal(q1.quote.ka, q2.quote.ka);

  const h1 = computeTtsCacheHash(q1.quote.ka, DEFAULT_VOICE_DESIGN, 'k2-fsa/OmniVoice');
  const h2 = computeTtsCacheHash(q1.quote.ka, DEFAULT_VOICE_DESIGN, 'k2-fsa/OmniVoice');
  const h3 = computeTtsCacheHash(q1.quote.ka, DEFAULT_VOICE_DESIGN, 'user/OmniVoice');
  assert.equal(h1, h2);
  assert.notEqual(h1, h3);
});

test('synthesizeGeorgianQuote falls back to HF_FALLBACK_MODEL and caches result once per day', async () => {
  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'sakartvelo-tts-test-'));
  const origFetch = globalThis.fetch;
  let fallbackCalls = 0;

  try {
    const sampleWav = buildValidTestWav(2.0, 0.25);
    globalThis.fetch = (async (input: RequestInfo | URL) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url.includes('facebook/mms-tts-kat')) {
        fallbackCalls += 1;
        return new Response(new Uint8Array(sampleWav), {
          status: 200,
          headers: { 'Content-Type': 'audio/wav' },
        });
      }
      throw new Error(`Unexpected fetch URL in fallback test: ${url}`);
    }) as typeof fetch;

    const first = await synthesizeGeorgianQuote({
      text: 'საქართველოს ისტორიული ქრონიკა.',
      dateKey: '2026-12-10',
      cacheDir: tmpDir,
      fallbackModel: 'facebook/mms-tts-kat',
      hfToken: 'hf_test_fake_token',
      forceFallback: true,
    });
    assert.equal(first.provider, 'fallback');
    assert.equal(first.cached, false);
    assert.equal(fallbackCalls, 1);

    // Second request for the same quote serves straight from disk cache with zero model calls
    const second = await synthesizeGeorgianQuote({
      text: 'საქართველოს ისტორიული ქრონიკა.',
      dateKey: '2026-12-10',
      cacheDir: tmpDir,
      fallbackModel: 'facebook/mms-tts-kat',
      hfToken: 'hf_test_fake_token',
      forceFallback: true,
    });
    assert.equal(second.cached, true);
    assert.equal(fallbackCalls, 1);
    assert.equal(second.audio.length, sampleWav.length);

    const pruned = await pruneServerTtsCache(tmpDir, '2026-12-15');
    assert.equal(pruned, 1);
  } finally {
    globalThis.fetch = origFetch;
    await fs.rm(tmpDir, { recursive: true, force: true });
  }
});
