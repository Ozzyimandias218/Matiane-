import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { GoogleGenAI, ThinkingLevel } from '@google/genai';
import { MONARCHS } from '../src/data/monarchs.ts';
import { deriveBaselineTraits } from '../src/utils/portraitTraitsFallback.ts';
import type {
  Monarch,
  MonarchBeardStyle,
  MonarchGroundingSource,
  MonarchHeadgear,
  MonarchPortraitServerResult,
  MonarchPortraitTraits,
} from '../src/types/game.ts';

const MONARCH_MAP = new Map<string, Monarch>(MONARCHS.map((m) => [m.id, m]));
const PORTRAIT_CACHE_DIR = path.join(os.tmpdir(), 'sakartvelo-king-portraits-v3');
const CACHE_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const WIKI_USER_AGENT = 'SakartveloTimeTravel/1.0 (https://github.com/sakartvelo-chronicle)';
const MAX_IMAGE_BYTES = 3 * 1024 * 1024;

const memoryCache = new Map<string, { expiresAt: number; data: MonarchPortraitServerResult }>();
const inflightRequests = new Map<string, Promise<MonarchPortraitServerResult>>();

const HARD_EXCLUDE_PATTERN =
  /\.(svg|pdf|ogv|webm|djvu)$|(coat[_\s-]*of[_\s-]*arms|emblem|flag|seal|signature|map[_\s_-]|locator|location|blank|commons-logo|wiki|ambox|icon|diagram|genealogy|family[_\s_-]*tree|street|grave|tomb)/i;
const PLACE_ONLY_PATTERN = /(palace|cathedral|monastery|church|fortress|ruins)/i;
const PORTRAIT_KEYWORD_PATTERN =
  /(portrait|fresco|mural|face|bust|coin|painting|miniature|statue|king|queen|monarch|mepe)/i;
const GROUP_OR_RELIEF_PATTERN = /(georgian[_\s-]*monarchs|relief)/i;

function isRejectedPortraitFilename(fileName: string): boolean {
  if (HARD_EXCLUDE_PATTERN.test(fileName)) return true;
  if (PLACE_ONLY_PATTERN.test(fileName) && !PORTRAIT_KEYWORD_PATTERN.test(fileName)) {
    return true;
  }
  return false;
}

let cachedAiClient: GoogleGenAI | null | undefined;

function getGeminiClient(): GoogleGenAI | null {
  if (cachedAiClient !== undefined) return cachedAiClient;
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    cachedAiClient = null;
    return null;
  }
  cachedAiClient = new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
  return cachedAiClient;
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

function isSafeWikimediaImageUrl(rawUrl: string | undefined): boolean {
  if (!rawUrl) return false;
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:') return false;
    return parsed.hostname === 'upload.wikimedia.org' || parsed.hostname.endsWith('.wikimedia.org');
  } catch {
    return false;
  }
}

interface WikiPageImagesJson {
  query?: {
    pages?: Record<
      string,
      {
        title?: string;
        pageimage?: string;
        thumbnail?: {
          source?: string;
        };
      }
    >;
  };
}

interface CommonsSearchJson {
  query?: {
    search?: Array<{
      title?: string;
    }>;
  };
}

interface CommonsImageInfoJson {
  query?: {
    pages?: Record<
      string,
      {
        imageinfo?: Array<{
          thumburl?: string;
          url?: string;
          descriptionurl?: string;
          extmetadata?: {
            LicenseShortName?: { value?: string };
            Artist?: { value?: string };
          };
        }>;
      }
    >;
  };
}

async function fetchJsonWithTimeout<T>(url: string, timeoutMs = 4500): Promise<T | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        Accept: 'application/json',
        'User-Agent': WIKI_USER_AGENT,
      },
    });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function downloadImageAsDataUrl(url: string): Promise<string | null> {
  if (!isSafeWikimediaImageUrl(url)) return null;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { 'User-Agent': WIKI_USER_AGENT },
    });
    if (!res.ok) return null;
    const rawMime = (res.headers.get('content-type') ?? '').split(';')[0].trim().toLowerCase();
    if (!['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/gif'].includes(rawMime)) {
      return null;
    }
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.length === 0 || buf.length > MAX_IMAGE_BYTES) return null;
    const mime = rawMime === 'image/jpg' ? 'image/jpeg' : rawMime;
    return `data:${mime};base64,${buf.toString('base64')}`;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

interface CandidatePhoto {
  fileName: string;
  thumbUrl: string;
  commonsFilePageUrl?: string;
  author?: string;
  licenseName?: string;
  sourceKind: 'wikipedia' | 'commons';
}

async function findWikipediaPageImage(
  host: 'ka.wikipedia.org' | 'en.wikipedia.org',
  pageTitle: string
): Promise<CandidatePhoto | null> {
  const url =
    `https://${host}/w/api.php?action=query` +
    `&titles=${encodeURIComponent(pageTitle)}` +
    `&prop=pageimages&piprop=name|thumbnail&pithumbsize=320&redirects=1&format=json`;
  const data = await fetchJsonWithTimeout<WikiPageImagesJson>(url);
  const page = data?.query?.pages ? Object.values(data.query.pages)[0] : undefined;
  const fileName = page?.pageimage;
  const thumbUrl = page?.thumbnail?.source;

  if (!fileName || !thumbUrl || isRejectedPortraitFilename(fileName)) {
    return null;
  }

  return {
    fileName,
    thumbUrl,
    sourceKind: 'wikipedia',
  };
}

function scoreCommonsTitle(title: string): number {
  let score = 0;
  if (/\(face\)|face|portrait|fresco|mural|bust|painting|cropped/i.test(title)) score += 3;
  if (/sepia|coin/i.test(title)) score += 1;
  if (GROUP_OR_RELIEF_PATTERN.test(title)) score -= 3;
  return score;
}

async function searchCommonsPortrait(monarch: Monarch): Promise<CandidatePhoto | null> {
  const cleanName = monarch.name.en.replace(/\sof\sGeorgia|\sof\sIberia|\sof\sKartli|\sof\sKakheti|\sof\sImereti/gi, '').trim();
  const queryText = cleanName;
  const searchUrl =
    `https://commons.wikimedia.org/w/api.php?action=query&list=search` +
    `&srnamespace=6&srlimit=10&srsearch=${encodeURIComponent(queryText)}&format=json`;

  const searchJson = await fetchJsonWithTimeout<CommonsSearchJson>(searchUrl);
  const hits = [...(searchJson?.query?.search ?? [])].sort(
    (a, b) => scoreCommonsTitle(b.title ?? '') - scoreCommonsTitle(a.title ?? '')
  );

  for (const hit of hits) {
    const title = hit.title;
    if (!title || isRejectedPortraitFilename(title)) continue;
    // Require the hit file name or snippet to reasonably match a monarch keyword
    const firstWord = cleanName.split(/\s+/)[0]?.toLowerCase() ?? '';
    if (firstWord.length >= 4 && !title.toLowerCase().includes(firstWord)) {
      continue;
    }

    const infoUrl =
      `https://commons.wikimedia.org/w/api.php?action=query` +
      `&titles=${encodeURIComponent(title)}` +
      `&prop=imageinfo&iiprop=url|extmetadata&iiurlwidth=320&format=json`;
    const infoJson = await fetchJsonWithTimeout<CommonsImageInfoJson>(infoUrl);
    const info = infoJson?.query?.pages
      ? Object.values(infoJson.query.pages)[0]?.imageinfo?.[0]
      : undefined;
    const thumbUrl = info?.thumburl || info?.url;
    if (thumbUrl && isSafeWikimediaImageUrl(thumbUrl)) {
      return {
        fileName: title.replace(/^File:/i, ''),
        thumbUrl,
        commonsFilePageUrl: info?.descriptionurl,
        author: stripHtmlTags(info?.extmetadata?.Artist?.value ?? '') || undefined,
        licenseName: stripHtmlTags(info?.extmetadata?.LicenseShortName?.value ?? '') || undefined,
        sourceKind: 'commons',
      };
    }
  }
  return null;
}

async function enrichCommonsAttribution(candidate: CandidatePhoto): Promise<CandidatePhoto> {
  if (candidate.author && candidate.commonsFilePageUrl) return candidate;
  const infoUrl =
    `https://commons.wikimedia.org/w/api.php?action=query` +
    `&titles=${encodeURIComponent(`File:${candidate.fileName}`)}` +
    `&prop=imageinfo&iiprop=url|extmetadata&iiurlwidth=320&format=json`;
  const infoJson = await fetchJsonWithTimeout<CommonsImageInfoJson>(infoUrl, 3500);
  const info = infoJson?.query?.pages
    ? Object.values(infoJson.query.pages)[0]?.imageinfo?.[0]
    : undefined;
  if (!info) return candidate;

  const rawAuthor = stripHtmlTags(info.extmetadata?.Artist?.value ?? '');
  const author = rawAuthor.length > 64 ? `${rawAuthor.slice(0, 61).trimEnd()}…` : rawAuthor;
  const licenseName = stripHtmlTags(info.extmetadata?.LicenseShortName?.value ?? '');

  return {
    ...candidate,
    thumbUrl: candidate.thumbUrl || info.thumburl || info.url || '',
    commonsFilePageUrl:
      info.descriptionurl ||
      `https://commons.wikimedia.org/wiki/File:${encodeURIComponent(candidate.fileName)}`,
    author: author || candidate.author,
    licenseName: licenseName || candidate.licenseName,
  };
}

async function queryGoogleSearchPortraitGrounding(
  monarch: Monarch,
  baseline: MonarchPortraitTraits
): Promise<{
  traits: MonarchPortraitTraits;
  googleSources: MonarchGroundingSource[];
}> {
  const ai = getGeminiClient();
  if (!ai) {
    return { traits: baseline, googleSources: [] };
  }

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents:
        `Using Google Search and Wikipedia for Georgian monarch "${monarch.name.en}" (${monarch.reignLabel.en}), ` +
        `summarize the traditional historical portrait appearance (crown or helmet or veil, beard style, royal robe color) ` +
        `in ONE plain line using exactly this key=value format:\n` +
        `headgear=<byzantine_crown|diadem|wolf_helmet|royal_veil|fresco_halo|chokha_crown> beard=<full|short|mustache|none> robe=<#hex> accent=<#hex>`,
      config: {
        tools: [{ googleSearch: {} }],
        thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL },
      },
    });

    const text = (response.text ?? '').trim();
    const nextTraits: MonarchPortraitTraits = { ...baseline };

    const hgMatch = text.match(
      /headgear=(byzantine_crown|diadem|wolf_helmet|royal_veil|fresco_halo|chokha_crown)/
    );
    if (hgMatch) {
      nextTraits.headgear = hgMatch[1] as MonarchHeadgear;
    }

    const beardMatch = text.match(/beard=(full|short|mustache|none)/);
    if (beardMatch && !baseline.isFemale) {
      nextTraits.beard = beardMatch[1] as MonarchBeardStyle;
    }

    const robeMatch = text.match(/robe=(#[0-9a-fA-F]{6})/);
    if (robeMatch) nextTraits.robePrimary = robeMatch[1];

    const accentMatch = text.match(/accent=(#[0-9a-fA-F]{6})/);
    if (accentMatch) nextTraits.robeAccent = accentMatch[1];

    const chunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks ?? [];
    const googleSources: MonarchGroundingSource[] = [];
    const seenUrls = new Set<string>();

    for (const chunk of chunks) {
      const uri = chunk.web?.uri?.trim();
      const title = chunk.web?.title?.trim();
      if (!uri || !title || seenUrls.has(uri)) continue;
      try {
        const parsed = new URL(uri);
        if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') continue;
        seenUrls.add(uri);
        googleSources.push({ title, url: uri });
        if (googleSources.length >= 3) break;
      } catch {
        // Skip invalid URLs
      }
    }

    return { traits: nextTraits, googleSources };
  } catch (err) {
    console.warn(`[Portrait] Google grounding skipped for ${monarch.id}:`, (err as Error)?.message ?? err);
    return { traits: baseline, googleSources: [] };
  }
}

async function readDiskCache(monarchId: string): Promise<MonarchPortraitServerResult | null> {
  try {
    const filePath = path.join(PORTRAIT_CACHE_DIR, `${monarchId}.json`);
    const stat = await fs.stat(filePath);
    if (Date.now() - stat.mtimeMs > CACHE_TTL_MS) return null;
    const raw = await fs.readFile(filePath, 'utf8');
    return JSON.parse(raw) as MonarchPortraitServerResult;
  } catch {
    return null;
  }
}

async function writeDiskCache(monarchId: string, data: MonarchPortraitServerResult): Promise<void> {
  try {
    await fs.mkdir(PORTRAIT_CACHE_DIR, { recursive: true });
    await fs.writeFile(
      path.join(PORTRAIT_CACHE_DIR, `${monarchId}.json`),
      JSON.stringify(data),
      'utf8'
    );
  } catch {
    // Non-fatal in read-only runtimes
  }
}

export async function resolveKingPortraitSource(
  rawMonarchId: string
): Promise<MonarchPortraitServerResult | null> {
  const monarchId = rawMonarchId.trim();
  const monarch = MONARCH_MAP.get(monarchId);
  if (!monarch) return null;

  const mem = memoryCache.get(monarchId);
  if (mem && mem.expiresAt > Date.now()) {
    return mem.data;
  }

  const disk = await readDiskCache(monarchId);
  if (disk) {
    memoryCache.set(monarchId, { expiresAt: Date.now() + CACHE_TTL_MS, data: disk });
    return disk;
  }

  const existing = inflightRequests.get(monarchId);
  if (existing) return existing;

  const promise = (async (): Promise<MonarchPortraitServerResult> => {
    const baseline = deriveBaselineTraits(monarch);

    // Run Wikipedia/Commons photo lookup alongside free-tier Google Search grounding
    const [kaCandidate, enCandidate, googleGrounding] = await Promise.all([
      findWikipediaPageImage('ka.wikipedia.org', monarch.wikiKaTitle),
      findWikipediaPageImage('en.wikipedia.org', monarch.wikiEnTitle),
      queryGoogleSearchPortraitGrounding(monarch, baseline),
    ]);

    let candidate = kaCandidate ?? enCandidate;
    if (!candidate || GROUP_OR_RELIEF_PATTERN.test(candidate.fileName)) {
      const betterCommons = await searchCommonsPortrait(monarch);
      if (betterCommons && !GROUP_OR_RELIEF_PATTERN.test(betterCommons.fileName)) {
        candidate = betterCommons;
      } else if (!candidate) {
        candidate = betterCommons;
      }
    }

    let photoDataUrl: string | null = null;
    let commonsFilePageUrl: string | undefined;
    let author: string | undefined;
    let licenseName: string | undefined;

    if (candidate) {
      const enriched = await enrichCommonsAttribution(candidate);
      photoDataUrl = await downloadImageAsDataUrl(enriched.thumbUrl);
      commonsFilePageUrl = enriched.commonsFilePageUrl;
      author = enriched.author;
      licenseName = enriched.licenseName;
    }

    const sourceKind: MonarchPortraitServerResult['sourceKind'] = photoDataUrl
      ? googleGrounding.googleSources.length > 0
        ? 'wikipedia+google'
        : candidate?.sourceKind === 'commons'
          ? 'commons'
          : 'wikipedia'
      : 'historical-pixel';

    const result: MonarchPortraitServerResult = {
      monarchId,
      photoDataUrl,
      sourceKind,
      wikipediaUrl: `https://en.wikipedia.org/wiki/${encodeURIComponent(monarch.wikiEnTitle)}`,
      commonsFilePageUrl,
      author,
      licenseName,
      googleSources: googleGrounding.googleSources,
      traits: googleGrounding.traits,
    };

    memoryCache.set(monarchId, { expiresAt: Date.now() + CACHE_TTL_MS, data: result });
    await writeDiskCache(monarchId, result);
    return result;
  })();

  inflightRequests.set(monarchId, promise);
  try {
    return await promise;
  } finally {
    inflightRequests.delete(monarchId);
  }
}
