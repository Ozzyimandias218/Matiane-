export const TTS_CACHE_PREFIX = 'sakartvelo-tts-v1-';

export function buildTtsCacheName(dateKey: string): string {
  return `${TTS_CACHE_PREFIX}${dateKey}`;
}

export function buildTtsRequestUrl(dateKey: string, text: string): string {
  const params = new URLSearchParams({
    dateKey,
    text,
  });
  return `/api/tts?${params.toString()}`;
}

/**
 * Computes which Cache API bucket names should be deleted so ONLY the last
 * `keepDays` (default 2) Georgia-time dates are retained client-side.
 */
export function selectCacheNamesToPrune(
  allCacheNames: readonly string[],
  activeDateKey: string,
  keepDays: number = 2
): string[] {
  const ttsCaches = allCacheNames.filter((name) => name.startsWith(TTS_CACHE_PREFIX));
  const [y, m, d] = activeDateKey.split('-').map(Number);
  if (!y || !m || !d) return [];

  const keepSet = new Set<string>();
  const baseUtc = Date.UTC(y, m - 1, d);
  for (let i = 0; i < keepDays; i++) {
    const dt = new Date(baseUtc - i * 86400 * 1000);
    const key = `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}-${String(dt.getUTCDate()).padStart(2, '0')}`;
    keepSet.add(buildTtsCacheName(key));
  }

  return ttsCaches.filter((name) => !keepSet.has(name));
}

export async function pruneTtsBrowserCaches(activeDateKey: string): Promise<void> {
  if (typeof window === 'undefined' || !('caches' in window)) return;
  try {
    const names = await window.caches.keys();
    const expired = selectCacheNamesToPrune(names, activeDateKey, 2);
    await Promise.all(expired.map((name) => window.caches.delete(name)));
  } catch {
    // Ignore storage quota or restricted iframe cache errors cleanly
  }
}

export async function getCachedOrFetchTtsAudio(params: {
  dateKey: string;
  text: string;
  signal?: AbortSignal;
}): Promise<{ blob: Blob; fromCache: boolean }> {
  const { dateKey, text, signal } = params;
  const requestUrl = buildTtsRequestUrl(dateKey, text);
  const cacheName = buildTtsCacheName(dateKey);
  const hasCacheApi = typeof window !== 'undefined' && 'caches' in window;

  if (hasCacheApi) {
    void pruneTtsBrowserCaches(dateKey);
    try {
      const cache = await window.caches.open(cacheName);
      const cachedResp = await cache.match(requestUrl);
      if (cachedResp && cachedResp.ok) {
        const ct = cachedResp.headers.get('content-type') || '';
        if (ct.startsWith('audio/')) {
          const blob = await cachedResp.blob();
          if (blob.size > 512) {
            return { blob, fromCache: true };
          }
        }
      }
    } catch {
      // Proceed to network request
    }
  }

  const resp = await fetch(requestUrl, {
    method: 'GET',
    signal,
  });

  if (!resp.ok) {
    throw new Error(`TTS endpoint status ${resp.status}`);
  }

  const ct = resp.headers.get('content-type') || '';
  if (!ct.startsWith('audio/')) {
    throw new Error('TTS response was not audio');
  }

  if (hasCacheApi) {
    try {
      const cache = await window.caches.open(cacheName);
      await cache.put(requestUrl, resp.clone());
    } catch {
      // Cache write failure shouldn't block playback
    }
  }

  const blob = await resp.blob();
  if (blob.size < 512) {
    throw new Error('TTS audio blob empty');
  }
  return { blob, fromCache: false };
}

/**
 * Checks if browser speechSynthesis has an installed Georgian (`ka` / `ka-GE`) voice.
 */
export async function findGeorgianSpeechVoice(): Promise<SpeechSynthesisVoice | null> {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    return null;
  }
  const synth = window.speechSynthesis;
  const pickKa = (voices: SpeechSynthesisVoice[]) =>
    voices.find((v) => v.lang.toLowerCase().startsWith('ka')) ?? null;

  const immediate = pickKa(synth.getVoices());
  if (immediate) return immediate;

  return new Promise<SpeechSynthesisVoice | null>((resolve) => {
    let settled = false;
    const finish = (voice: SpeechSynthesisVoice | null) => {
      if (settled) return;
      settled = true;
      synth.removeEventListener?.('voiceschanged', onVoices);
      resolve(voice);
    };
    const onVoices = () => finish(pickKa(synth.getVoices()));
    synth.addEventListener?.('voiceschanged', onVoices);
    window.setTimeout(() => finish(pickKa(synth.getVoices())), 180);
  });
}
