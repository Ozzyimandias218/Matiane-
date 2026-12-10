import { getDailyChronicleQuote, getGeorgiaDateInfo } from '../src/game/daily.ts';

const DATE_KEY_RE = /^\d{4}-\d{2}-\d{2}$/;
const GEORGIAN_CHAR_RE = /[\u10A0-\u10FF]/;

export type TtsValidationResult =
  | {
      ok: true;
      text: string;
      dateKey: string;
    }
  | {
      ok: false;
      error: string;
    };

export function validateTtsParams(
  rawText: unknown,
  rawDateKey: unknown
): TtsValidationResult {
  const georgiaNow = getGeorgiaDateInfo();
  const dateKey =
    typeof rawDateKey === 'string' && DATE_KEY_RE.test(rawDateKey.trim())
      ? rawDateKey.trim()
      : georgiaNow.dateKey;

  if (!rawText || (typeof rawText === 'string' && rawText.trim() === 'daily')) {
    const dailyQuote = getDailyChronicleQuote(dateKey);
    return { ok: true, text: dailyQuote.quote.ka, dateKey };
  }

  if (typeof rawText !== 'string') {
    return { ok: false, error: 'Missing text parameter' };
  }

  const trimmed = rawText.trim();
  if (trimmed.length === 0 || trimmed.length > 480) {
    return { ok: false, error: 'Text length out of bounds (1-480 chars)' };
  }

  if (!GEORGIAN_CHAR_RE.test(trimmed)) {
    return { ok: false, error: 'Text must contain Georgian characters' };
  }

  return { ok: true, text: trimmed, dateKey };
}
