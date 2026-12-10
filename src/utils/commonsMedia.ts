import { CommonsLandmarkPhoto } from '../types/game';

const COMMONS_CACHE_KEY = 'sakartvelo_commons_photos_v1';
const CACHE_TTL_MS = 7 * 24 * 60 * 60 * 1000;

interface StoredCommonsEntry {
  cachedAt: number;
  photo: CommonsLandmarkPhoto | null;
}

const memoryCache = new Map<string, CommonsLandmarkPhoto | null>();

function readLocalPhotoCache(): Record<string, StoredCommonsEntry> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(COMMONS_CACHE_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as Record<string, StoredCommonsEntry>;
  } catch {
    return {};
  }
}

function writeLocalPhotoCache(map: Record<string, StoredCommonsEntry>): void {
  if (typeof window === 'undefined') return;
  try {
    // Keep cache compact (max 40 landmark entries)
    const keys = Object.keys(map);
    if (keys.length > 40) {
      keys.slice(0, keys.length - 40).forEach((k) => {
        delete map[k];
      });
    }
    window.localStorage.setItem(COMMONS_CACHE_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage quota errors
  }
}

function stripHtmlTags(raw: string): string {
  return raw
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

const ALLOWED_LICENSE_PATTERNS = [
  /^cc[\s-]by/i,
  /^cc0/i,
  /^public\s+domain/i,
  /^pd[\s-]/i,
  /^gfdl/i,
  /creative\s+commons/i,
];

const REJECTED_LICENSE_PATTERNS = [
  /fair\s*use/i,
  /non-free/i,
  /all\s+rights\s+reserved/i,
  /copyrighted\s+free\s+use\s+excluded/i,
  /no\s+commercial/i,
  /-nc/i,
  /-nd/i,
];

export function isReusableCommonsLicense(
  licenseShortName: string | undefined,
  licenseUrl?: string
): boolean {
  const combined = `${licenseShortName ?? ''} ${licenseUrl ?? ''}`.trim();
  if (!combined) return false;
  if (REJECTED_LICENSE_PATTERNS.some((re) => re.test(combined))) {
    return false;
  }
  return ALLOWED_LICENSE_PATTERNS.some((re) => re.test(combined));
}

function isSafeHttpsUrl(rawUrl: string | undefined, allowedHosts: readonly string[]): boolean {
  if (!rawUrl) return false;
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:') return false;
    return allowedHosts.some(
      (host) => parsed.hostname === host || parsed.hostname.endsWith(`.${host}`)
    );
  } catch {
    return false;
  }
}

interface WikiPageImagesResponse {
  query?: {
    pages?: Record<
      string,
      {
        pageimage?: string;
        thumbnail?: {
          source?: string;
        };
      }
    >;
  };
}

interface CommonsImageInfoResponse {
  query?: {
    pages?: Record<
      string,
      {
        title?: string;
        imageinfo?: Array<{
          thumburl?: string;
          url?: string;
          descriptionurl?: string;
          extmetadata?: {
            LicenseShortName?: { value?: string };
            LicenseUrl?: { value?: string };
            Artist?: { value?: string };
          };
        }>;
      }
    >;
  };
}

/**
 * Fetches a small Wikimedia Commons landmark photograph via Wikipedia pageimages + Commons
 * extmetadata API. Rejects and returns null if author or reusable license is missing,
 * or if the asset is not a safe Commons photo.
 */
export async function fetchLandmarkPhotoFromCommons(
  landmarkWikiEnTitle: string,
  signal?: AbortSignal
): Promise<CommonsLandmarkPhoto | null> {
  const key = landmarkWikiEnTitle.trim();
  if (!key) return null;

  if (memoryCache.has(key)) {
    return memoryCache.get(key) ?? null;
  }

  const local = readLocalPhotoCache();
  const cachedEntry = local[key];
  if (cachedEntry && Date.now() - cachedEntry.cachedAt < CACHE_TTL_MS) {
    memoryCache.set(key, cachedEntry.photo);
    return cachedEntry.photo;
  }

  const controller = new AbortController();
  const timeout = typeof window !== 'undefined' ? window.setTimeout(() => controller.abort(), 4500) : 0;
  const onAbort = () => controller.abort();
  signal?.addEventListener('abort', onAbort, { once: true });

  try {
    const pageImgUrl =
      `https://en.wikipedia.org/w/api.php?action=query` +
      `&titles=${encodeURIComponent(key)}` +
      `&prop=pageimages&piprop=name|thumbnail&pithumbsize=320&format=json&origin=*`;

    const pageRes = await fetch(pageImgUrl, { signal: controller.signal });
    if (!pageRes.ok) {
      throw new Error('pageimages lookup failed');
    }

    const pageData = (await pageRes.json()) as WikiPageImagesResponse;
    const pages = pageData.query?.pages ? Object.values(pageData.query.pages) : [];
    const fileName = pages[0]?.pageimage;
    if (!fileName) {
      memoryCache.set(key, null);
      local[key] = { cachedAt: Date.now(), photo: null };
      writeLocalPhotoCache(local);
      return null;
    }

    // Skip vector maps / locator diagrams (.svg) so only genuine landmark photos display
    if (/\.svg$/i.test(fileName)) {
      memoryCache.set(key, null);
      local[key] = { cachedAt: Date.now(), photo: null };
      writeLocalPhotoCache(local);
      return null;
    }

    const commonsUrl =
      `https://commons.wikimedia.org/w/api.php?action=query` +
      `&titles=${encodeURIComponent(`File:${fileName}`)}` +
      `&prop=imageinfo&iiprop=url|extmetadata&iiurlwidth=320&format=json&origin=*`;

    const commonsRes = await fetch(commonsUrl, { signal: controller.signal });
    if (!commonsRes.ok) {
      throw new Error('commons metadata lookup failed');
    }

    const commonsData = (await commonsRes.json()) as CommonsImageInfoResponse;
    const commonsPages = commonsData.query?.pages ? Object.values(commonsData.query.pages) : [];
    const info = commonsPages[0]?.imageinfo?.[0];
    const ext = info?.extmetadata;

    const thumbUrl = info?.thumburl || pages[0]?.thumbnail?.source;
    const filePageUrl =
      info?.descriptionurl || `https://commons.wikimedia.org/wiki/File:${encodeURIComponent(fileName)}`;
    const licenseName = stripHtmlTags(ext?.LicenseShortName?.value ?? '');
    const licenseUrl = ext?.LicenseUrl?.value;
    const rawAuthor = stripHtmlTags(ext?.Artist?.value ?? '');
    const author =
      rawAuthor.length > 64 ? `${rawAuthor.slice(0, 61).trimEnd()}…` : rawAuthor;

    // Enforce author + reusable license + safe HTTPS Wikimedia hosts
    if (
      !author ||
      /unknown|not provided/i.test(author) ||
      !licenseName ||
      !isReusableCommonsLicense(licenseName, licenseUrl) ||
      !isSafeHttpsUrl(thumbUrl, ['upload.wikimedia.org']) ||
      !isSafeHttpsUrl(filePageUrl, ['commons.wikimedia.org', 'en.wikipedia.org'])
    ) {
      memoryCache.set(key, null);
      local[key] = { cachedAt: Date.now(), photo: null };
      writeLocalPhotoCache(local);
      return null;
    }

    const result: CommonsLandmarkPhoto = {
      thumbUrl: thumbUrl!,
      filePageUrl,
      author,
      licenseName,
      title: fileName.replaceAll('_', ' '),
    };

    memoryCache.set(key, result);
    local[key] = { cachedAt: Date.now(), photo: result };
    writeLocalPhotoCache(local);
    return result;
  } catch {
    return null;
  } finally {
    if (timeout) window.clearTimeout(timeout);
    signal?.removeEventListener('abort', onAbort);
  }
}
