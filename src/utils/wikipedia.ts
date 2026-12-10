import { CachedMonarchWiki, GeneratedQuestion, WikiSummaryEntry } from '../types/game';

const WIKI_CACHE_KEY = 'sakartvelo_wiki_cache_v2';

interface StoredWikiCache {
  dateKey: string;
  entries: Record<string, CachedMonarchWiki>;
}

interface WikiRestResponse {
  title?: string;
  extract?: string;
  content_urls?: {
    desktop?: {
      page?: string;
    };
  };
}

function loadTodayWikiCache(dateKey: string): Record<string, CachedMonarchWiki> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(WIKI_CACHE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Partial<StoredWikiCache>;
    if (parsed.dateKey !== dateKey || !parsed.entries) return {};
    return parsed.entries;
  } catch {
    return {};
  }
}

function saveTodayWikiCache(dateKey: string, entries: Record<string, CachedMonarchWiki>): void {
  if (typeof window === 'undefined') return;
  try {
    const payload: StoredWikiCache = { dateKey, entries };
    window.localStorage.setItem(WIKI_CACHE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore storage quota errors safely
  }
}

async function fetchSummary(lang: 'en' | 'ka', title: string): Promise<WikiSummaryEntry | undefined> {
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 4000);
  try {
    const host = lang === 'ka' ? 'ka.wikipedia.org' : 'en.wikipedia.org';
    const res = await fetch(
      `https://${host}/api/rest_v1/page/summary/${encodeURIComponent(title)}`,
      {
        signal: controller.signal,
        headers: { Accept: 'application/json' },
      }
    );
    if (!res.ok) return undefined;
    const data = (await res.json()) as WikiRestResponse;
    const url =
      data.content_urls?.desktop?.page ??
      `https://${host}/wiki/${encodeURIComponent(title)}`;
    return {
      title: data.title ?? title.replaceAll('_', ' '),
      extract: data.extract ?? '',
      url,
    };
  } catch {
    return undefined;
  } finally {
    window.clearTimeout(timeout);
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

/**
 * Fetches Wikipedia REST API summaries (en + ka) for the day's 7 monarchs gently
 * (sequentially with small delay to avoid rate limits), caches in localStorage
 * for the day, and falls back silently to bundled pool data on error/offline.
 */
export async function prefetchDailyWikipediaData(
  dateKey: string,
  questions: readonly GeneratedQuestion[],
  signal?: AbortSignal
): Promise<Record<string, CachedMonarchWiki>> {
  const cache = loadTodayWikiCache(dateKey);
  const missing = questions.filter((q) => !cache[q.monarch.id]);

  if (missing.length === 0) {
    return cache;
  }

  for (const q of missing) {
    if (signal?.aborted) break;
    const [en, ka] = await Promise.all([
      fetchSummary('en', q.monarch.wikiEnTitle),
      fetchSummary('ka', q.monarch.wikiKaTitle),
    ]);
    cache[q.monarch.id] = { en, ka };
    saveTodayWikiCache(dateKey, cache);
    await sleep(120);
  }

  return cache;
}
