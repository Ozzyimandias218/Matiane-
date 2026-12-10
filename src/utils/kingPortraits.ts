import { deriveBaselineTraits } from './portraitTraitsFallback';
import type {
  Monarch,
  MonarchPortraitServerResult,
  MonarchPortraitTraits,
} from '../types/game';

const PORTRAIT_CACHE_KEY = 'sakartvelo_king_portraits_v4';
const CACHE_TTL_MS = 14 * 24 * 60 * 60 * 1000;
const PIXEL_GRID = 36;
const OUTPUT_SIZE = 144; // 4x nearest-neighbor integer upscale

export interface CachedPixelPortrait {
  monarchId: string;
  pixelDataUrl: string;
  sourceKind: MonarchPortraitServerResult['sourceKind'];
  wikipediaUrl: string;
  commonsFilePageUrl?: string;
  author?: string;
  licenseName?: string;
  googleSources: MonarchPortraitServerResult['googleSources'];
  cachedAt: number;
}

const memoryPortraitCache = new Map<string, CachedPixelPortrait>();
const inflightPortraitTasks = new Map<string, Promise<CachedPixelPortrait>>();

/**
 * Curated 28-color Georgian Royal Pixel-Art Palette aligned with the game's
 * 16-color core (obsidian, indigo, crimson, royal gold, parchment, warm fresco tones).
 */
const ROYAL_PIXEL_PALETTE: ReadonlyArray<readonly [number, number, number]> = [
  [12, 9, 22],     // #0c0916 obsidian ink
  [23, 17, 43],    // #17112b deep night
  [38, 30, 64],    // #261e40 dark plum/indigo
  [62, 53, 84],    // #3e3554 slate violet
  [90, 75, 110],   // #5a4b6e royal shadow
  [35, 24, 20],    // #231814 espresso hair/ink
  [79, 42, 29],    // #4f2a1d dark umber
  [122, 68, 45],   // #7a442d warm chestnut
  [168, 104, 72],  // #a86848 fresco shadow skin
  [207, 142, 103], // #cf8e67 warm midtone skin
  [239, 195, 164], // #efc3a4 bright skin highlight
  [94, 20, 34],    // #5e1422 deep burgundy
  [140, 29, 50],   // #8c1d32 Georgian crimson
  [196, 43, 72],   // #c42b48 bright ruby
  [133, 90, 28],   // #855a1c bronze/dark gold
  [212, 146, 42],  // #d4922a antique gold
  [240, 190, 82],  // #f0be52 bright crown gold
  [250, 226, 156], // #fae29c sunlit gold
  [92, 82, 74],    // #5c524a aged stone
  [138, 125, 112], // #8a7d70 warm stone/silver
  [199, 189, 176], // #c7bdb0 silver highlight
  [239, 227, 200], // #efe3c8 aged parchment
  [248, 241, 226], // #f8f1e2 ivory highlight
  [47, 110, 73],   // #2f6e49 deep emerald
  [59, 133, 88],   // #3b8558 emerald accent
  [36, 54, 89],    // #243659 deep lapis
  [60, 88, 133],   // #3c5885 Byzantine blue
  [107, 138, 184], // #6b8ab8 sky lapis
];

const BAYER_2X2 = [
  [-1.5, 0.5],
  [1.5, -0.5],
];

function clampByte(n: number): number {
  return Math.max(0, Math.min(255, Math.round(n)));
}

function nearestPaletteColor(r: number, g: number, b: number): readonly [number, number, number] {
  let best = ROYAL_PIXEL_PALETTE[0];
  let bestDist = Infinity;

  for (let i = 0; i < ROYAL_PIXEL_PALETTE.length; i++) {
    const [pr, pg, pb] = ROYAL_PIXEL_PALETTE[i];
    const rMean = (r + pr) * 0.5;
    const dr = r - pr;
    const dg = g - pg;
    const db = b - pb;
    const dist =
      (2 + rMean / 256) * dr * dr +
      4 * dg * dg +
      (2 + (255 - rMean) / 256) * db * db;
    if (dist < bestDist) {
      bestDist = dist;
      best = ROYAL_PIXEL_PALETTE[i];
    }
  }
  return best;
}

function hashMonarchSeed(id: string): number {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) {
    h ^= id.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function readLocalCache(): Record<string, CachedPixelPortrait> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(PORTRAIT_CACHE_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as Record<string, CachedPixelPortrait>;
  } catch {
    return {};
  }
}

function writeLocalCache(map: Record<string, CachedPixelPortrait>): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(PORTRAIT_CACHE_KEY, JSON.stringify(map));
  } catch {
    // Trim oldest entries if storage quota is tight
    try {
      const entries = Object.entries(map).sort((a, b) => a[1].cachedAt - b[1].cachedAt);
      const trimmed = Object.fromEntries(entries.slice(Math.max(0, entries.length - 32)));
      window.localStorage.setItem(PORTRAIT_CACHE_KEY, JSON.stringify(trimmed));
    } catch {
      // Ignore quota failures safely
    }
  }
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.referrerPolicy = 'no-referrer';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Portrait image failed to load'));
    img.src = src;
  });
}

function applyPixelFrame(ctx: CanvasRenderingContext2D, size: number): void {
  // 1px outer obsidian border
  ctx.fillStyle = '#0c0916';
  ctx.fillRect(0, 0, size, 1);
  ctx.fillRect(0, size - 1, size, 1);
  ctx.fillRect(0, 0, 1, size);
  ctx.fillRect(size - 1, 0, 1, size);

  // Corner royal gold brackets
  ctx.fillStyle = '#f0be52';
  ctx.fillRect(1, 1, 2, 1);
  ctx.fillRect(1, 1, 1, 2);
  ctx.fillRect(size - 3, 1, 2, 1);
  ctx.fillRect(size - 2, 1, 1, 2);
  ctx.fillRect(1, size - 2, 2, 1);
  ctx.fillRect(1, size - 3, 1, 2);
  ctx.fillRect(size - 3, size - 2, 2, 1);
  ctx.fillRect(size - 2, size - 3, 1, 2);
}

function upscalePixelGrid(smallCanvas: HTMLCanvasElement): string {
  const out = document.createElement('canvas');
  out.width = OUTPUT_SIZE;
  out.height = OUTPUT_SIZE;
  const octx = out.getContext('2d');
  if (!octx) return smallCanvas.toDataURL('image/png');
  octx.imageSmoothingEnabled = false;
  octx.drawImage(smallCanvas, 0, 0, OUTPUT_SIZE, OUTPUT_SIZE);
  return out.toDataURL('image/png');
}

/**
 * Converts a historical monarch photograph / fresco / painting (already fetched server-side
 * as a base64 data URL) into a 36x36 -> 144x144 16-bit pixel-art portrait matching the game's
 * royal palette, contrast, and stepped frame.
 */
export async function pixelizePortraitPhoto(photoDataUrl: string): Promise<string> {
  const img = await loadImageElement(photoDataUrl);
  const nw = img.naturalWidth || 120;
  const nh = img.naturalHeight || 120;

  // Smart portrait-bust crop biased upward so crowns, halos, and faces stay centered
  let side = Math.min(nw, nh);
  let sx = 0;
  let sy = 0;
  if (nh > nw) {
    side = nw;
    sx = 0;
    sy = Math.floor((nh - side) * 0.14);
  } else if (nw > nh) {
    side = nh;
    sx = Math.floor((nw - side) * 0.5);
    sy = 0;
  }

  const work = document.createElement('canvas');
  work.width = PIXEL_GRID;
  work.height = PIXEL_GRID;
  const wctx = work.getContext('2d');
  if (!wctx) {
    throw new Error('2D canvas unavailable');
  }

  wctx.imageSmoothingEnabled = true;
  wctx.imageSmoothingQuality = 'medium';
  wctx.drawImage(img, sx, sy, side, side, 0, 0, PIXEL_GRID, PIXEL_GRID);

  const imgData = wctx.getImageData(0, 0, PIXEL_GRID, PIXEL_GRID);
  const px = imgData.data;

  // Inspect outer four corners to detect bright paper/cutout backgrounds
  const cornerIdx = [
    0,
    (PIXEL_GRID - 1) * 4,
    (PIXEL_GRID - 1) * PIXEL_GRID * 4,
    (PIXEL_GRID * PIXEL_GRID - 1) * 4,
  ];
  let brightCorners = 0;
  for (const idx of cornerIdx) {
    const r = px[idx];
    const g = px[idx + 1];
    const b = px[idx + 2];
    const a = px[idx + 3];
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    if (a < 80 || ((r + g + b) / 3 > 186 && max - min < 42)) {
      brightCorners++;
    }
  }

  // Flood-fill uniform bright white/cream/transparent margins with obsidian tapestry backdrop
  const replacedBg = new Uint8Array(PIXEL_GRID * PIXEL_GRID);
  if (brightCorners >= 2) {
    const queue: number[] = [
      0,
      PIXEL_GRID - 1,
      (PIXEL_GRID - 1) * PIXEL_GRID,
      PIXEL_GRID * PIXEL_GRID - 1,
    ];
    const isLightMargin = (i: number) => {
      const o = i * 4;
      const r = px[o];
      const g = px[o + 1];
      const b = px[o + 2];
      const a = px[o + 3];
      if (a < 90) return true;
      const avg = (r + g + b) / 3;
      return avg > 186 && Math.max(r, g, b) - Math.min(r, g, b) < 42;
    };

    while (queue.length > 0) {
      const idx = queue.pop()!;
      if (replacedBg[idx] || !isLightMargin(idx)) continue;
      replacedBg[idx] = 1;
      const x = idx % PIXEL_GRID;
      const y = Math.floor(idx / PIXEL_GRID);
      if (x > 0) queue.push(idx - 1);
      if (x < PIXEL_GRID - 1) queue.push(idx + 1);
      if (y > 0) queue.push(idx - PIXEL_GRID);
      if (y < PIXEL_GRID - 1) queue.push(idx + PIXEL_GRID);
    }
  }

  // Quantize foreground pixels with contrast stretch + 2x2 Bayer ordered dithering
  for (let y = 0; y < PIXEL_GRID; y++) {
    for (let x = 0; x < PIXEL_GRID; x++) {
      const idx = y * PIXEL_GRID + x;
      const o = idx * 4;

      if (replacedBg[idx] || px[o + 3] < 90) {
        // Subtle pixel tapestry pattern in obsidian/indigo
        const isStripe = x % 6 === 0 && (x + y) % 2 === 0;
        px[o] = isStripe ? 38 : 23;
        px[o + 1] = isStripe ? 30 : 17;
        px[o + 2] = isStripe ? 64 : 43;
        px[o + 3] = 255;
        continue;
      }

      // Gentle contrast & warmth boost so aged medieval frescoes pop cleanly
      const sr = (px[o] - 128) * 1.24 + 131;
      const sg = (px[o + 1] - 128) * 1.22 + 128;
      const sb = (px[o + 2] - 128) * 1.2 + 124;

      const dither = BAYER_2X2[y & 1][x & 1] * 6;
      const [pr, pg, pb] = nearestPaletteColor(
        clampByte(sr + dither),
        clampByte(sg + dither),
        clampByte(sb + dither)
      );

      px[o] = pr;
      px[o + 1] = pg;
      px[o + 2] = pb;
      px[o + 3] = 255;
    }
  }

  wctx.putImageData(imgData, 0, 0);
  applyPixelFrame(wctx, PIXEL_GRID);
  return upscalePixelGrid(work);
}

/**
 * Deterministic 16-bit Pixel-Art Monarch Bust synthesized directly in the game palette
 * for ancient kings without surviving frescoes/paintings or while offline.
 */
export function renderFallbackPixelMonarchDataUrl(
  monarch: Monarch,
  traitsInput?: MonarchPortraitTraits
): string {
  const traits = traitsInput ?? deriveBaselineTraits(monarch);
  const seed = hashMonarchSeed(monarch.id);

  const canvas = document.createElement('canvas');
  canvas.width = PIXEL_GRID;
  canvas.height = PIXEL_GRID;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  // Tapestry night backdrop
  ctx.fillStyle = '#17112b';
  ctx.fillRect(0, 0, PIXEL_GRID, PIXEL_GRID);
  ctx.fillStyle = '#261e40';
  for (let x = 3; x < PIXEL_GRID - 3; x += 6) {
    ctx.fillRect(x, 2, 1, PIXEL_GRID - 4);
  }

  // Sacred golden halo for medieval/Bagrationi monarchs or female rulers
  if (
    traits.headgear === 'fresco_halo' ||
    traits.headgear === 'byzantine_crown' ||
    traits.headgear === 'royal_veil'
  ) {
    ctx.fillStyle = '#d4922a';
    ctx.fillRect(10, 4, 16, 15);
    ctx.fillStyle = '#f0be52';
    ctx.fillRect(11, 5, 14, 13);
    ctx.fillStyle = '#261e40';
    ctx.fillRect(12, 6, 12, 11);
  }

  // Royal robe & shoulders
  ctx.fillStyle = traits.robePrimary;
  ctx.fillRect(6, 25, 24, 10);
  ctx.fillRect(8, 23, 20, 3);
  // Cloak shadow folds
  ctx.fillStyle = '#0c0916';
  ctx.fillRect(6, 25, 2, 10);
  ctx.fillRect(28, 25, 2, 10);
  // Decorative golden loros / collar
  ctx.fillStyle = traits.robeAccent;
  ctx.fillRect(12, 23, 12, 2);
  ctx.fillRect(16, 25, 4, 10);
  ctx.fillStyle = '#f8f1e2';
  ctx.fillRect(17, 26, 2, 1);
  ctx.fillRect(17, 30, 2, 1);

  // Neck
  ctx.fillStyle = '#a86848';
  ctx.fillRect(15, 20, 6, 4);

  // Hair behind ears / under crown
  const isElder = seed % 4 === 0;
  const hairColor = isElder ? '#8a7d70' : '#231814';
  ctx.fillStyle = hairColor;
  ctx.fillRect(11, 10, 14, 10);

  // Face oval
  ctx.fillStyle = '#efc3a4';
  ctx.fillRect(13, 11, 10, 9);
  ctx.fillRect(14, 20, 8, 1);
  // Subtle cheekbone shadow
  ctx.fillStyle = '#cf8e67';
  ctx.fillRect(13, 12, 1, 7);
  ctx.fillRect(22, 12, 1, 7);

  // Eyes & eyebrows
  ctx.fillStyle = '#231814';
  ctx.fillRect(14, 13, 3, 1);
  ctx.fillRect(19, 13, 3, 1);
  ctx.fillStyle = '#0c0916';
  ctx.fillRect(15, 15, 1, 1);
  ctx.fillRect(20, 15, 1, 1);

  // Nose & mouth
  ctx.fillStyle = '#a86848';
  ctx.fillRect(17, 15, 2, 2);
  ctx.fillStyle = '#7a442d';
  ctx.fillRect(16, 18, 4, 1);

  // Facial hair according to Google/Wikipedia historical traits
  if (!traits.isFemale) {
    ctx.fillStyle = hairColor;
    if (traits.beard === 'full') {
      ctx.fillRect(13, 17, 10, 3);
      ctx.fillRect(14, 20, 8, 2);
      ctx.fillRect(16, 22, 4, 1);
      ctx.fillStyle = '#7a442d';
      ctx.fillRect(16, 18, 4, 1);
    } else if (traits.beard === 'short') {
      ctx.fillRect(14, 19, 8, 2);
      ctx.fillRect(15, 17, 6, 1);
    } else if (traits.beard === 'mustache') {
      ctx.fillRect(15, 17, 6, 1);
    }
  }

  // Headgear per era & ruler
  if (traits.headgear === 'wolf_helmet') {
    // Vakhtang I Gorgasali steel helmet with golden wolf-head crest
    ctx.fillStyle = '#8a7d70';
    ctx.fillRect(12, 8, 12, 5);
    ctx.fillRect(11, 12, 2, 5);
    ctx.fillRect(23, 12, 2, 5);
    ctx.fillStyle = '#f0be52';
    ctx.fillRect(16, 4, 4, 4);
    ctx.fillRect(15, 5, 6, 2);
    ctx.fillStyle = '#c42b48';
    ctx.fillRect(17, 6, 2, 1);
  } else if (traits.headgear === 'royal_veil') {
    // Queen Tamar / Queen Rusudan golden-trimmed royal wimple & Byzantine pendilia
    ctx.fillStyle = '#f8f1e2';
    ctx.fillRect(11, 11, 2, 11);
    ctx.fillRect(23, 11, 2, 11);
    ctx.fillStyle = '#f0be52';
    ctx.fillRect(12, 8, 12, 3);
    ctx.fillRect(14, 6, 2, 2);
    ctx.fillRect(17, 5, 2, 3);
    ctx.fillRect(20, 6, 2, 2);
    ctx.fillStyle = '#c42b48';
    ctx.fillRect(17, 9, 2, 1);
  } else if (traits.headgear === 'diadem') {
    // Hellenistic Iberian royal gold fillet/diadem
    ctx.fillStyle = '#f0be52';
    ctx.fillRect(12, 10, 12, 2);
    ctx.fillStyle = '#c42b48';
    ctx.fillRect(17, 9, 2, 2);
  } else if (traits.headgear === 'chokha_crown') {
    // Later Kartli-Kakheti / Imereti royal velvet crown
    ctx.fillStyle = '#8c1d32';
    ctx.fillRect(13, 7, 10, 3);
    ctx.fillStyle = '#f0be52';
    ctx.fillRect(12, 9, 12, 2);
    ctx.fillRect(17, 5, 2, 2);
    ctx.fillStyle = '#f8f1e2';
    ctx.fillRect(14, 9, 1, 1);
    ctx.fillRect(21, 9, 1, 1);
  } else {
    // Medieval Georgian/Byzantine stemma crown
    ctx.fillStyle = '#d4922a';
    ctx.fillRect(12, 8, 12, 3);
    ctx.fillStyle = '#f0be52';
    ctx.fillRect(13, 7, 2, 2);
    ctx.fillRect(17, 6, 2, 3);
    ctx.fillRect(21, 7, 2, 2);
    ctx.fillStyle = '#c42b48';
    ctx.fillRect(17, 9, 2, 1);
    ctx.fillStyle = '#3b8558';
    ctx.fillRect(14, 9, 1, 1);
    ctx.fillRect(21, 9, 1, 1);
  }

  applyPixelFrame(ctx, PIXEL_GRID);
  return upscalePixelGrid(canvas);
}

export function getImmediateFallbackPortrait(monarch: Monarch): CachedPixelPortrait {
  const mem = memoryPortraitCache.get(monarch.id);
  if (mem) return mem;

  const local = readLocalCache()[monarch.id];
  if (local && Date.now() - local.cachedAt < CACHE_TTL_MS) {
    memoryPortraitCache.set(monarch.id, local);
    return local;
  }

  return {
    monarchId: monarch.id,
    pixelDataUrl: renderFallbackPixelMonarchDataUrl(monarch),
    sourceKind: 'historical-pixel',
    wikipediaUrl: `https://en.wikipedia.org/wiki/${encodeURIComponent(monarch.wikiEnTitle)}`,
    googleSources: [],
    cachedAt: 0,
  };
}

/**
 * Fetches historical photo/grounding metadata for an unlocked monarch from `/api/king-portrait`
 * (sourced from Wikipedia, Wikimedia Commons, and Google Search grounding), renders it in the
 * game's 16-bit pixel-art style on Canvas, and caches permanently in localStorage.
 */
export async function getOrGenerateKingPortrait(
  monarch: Monarch,
  signal?: AbortSignal
): Promise<CachedPixelPortrait> {
  const mem = memoryPortraitCache.get(monarch.id);
  if (mem && Date.now() - mem.cachedAt < CACHE_TTL_MS && mem.cachedAt > 0) {
    return mem;
  }

  const localMap = readLocalCache();
  const cached = localMap[monarch.id];
  if (cached && Date.now() - cached.cachedAt < CACHE_TTL_MS && cached.cachedAt > 0) {
    memoryPortraitCache.set(monarch.id, cached);
    return cached;
  }

  const inflight = inflightPortraitTasks.get(monarch.id);
  if (inflight) return inflight;

  const task = (async (): Promise<CachedPixelPortrait> => {
    const fallbackTraits: MonarchPortraitTraits = deriveBaselineTraits(monarch);
    try {
      const res = await fetch(`/api/king-portrait?id=${encodeURIComponent(monarch.id)}&v=3`, {
        signal,
      });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      const data = (await res.json()) as MonarchPortraitServerResult;
      let pixelDataUrl = '';
      if (data.photoDataUrl) {
        try {
          pixelDataUrl = await pixelizePortraitPhoto(data.photoDataUrl);
        } catch {
          pixelDataUrl = '';
        }
      }
      if (!pixelDataUrl) {
        pixelDataUrl = renderFallbackPixelMonarchDataUrl(monarch, data.traits ?? fallbackTraits);
      }

      const entry: CachedPixelPortrait = {
        monarchId: monarch.id,
        pixelDataUrl,
        sourceKind: data.sourceKind,
        wikipediaUrl: data.wikipediaUrl,
        commonsFilePageUrl: data.commonsFilePageUrl,
        author: data.author,
        licenseName: data.licenseName,
        googleSources: data.googleSources ?? [],
        cachedAt: Date.now(),
      };

      memoryPortraitCache.set(monarch.id, entry);
      const latestMap = readLocalCache();
      latestMap[monarch.id] = entry;
      writeLocalCache(latestMap);
      return entry;
    } catch {
      const offlineEntry: CachedPixelPortrait = {
        monarchId: monarch.id,
        pixelDataUrl: renderFallbackPixelMonarchDataUrl(monarch, fallbackTraits),
        sourceKind: 'historical-pixel',
        wikipediaUrl: `https://en.wikipedia.org/wiki/${encodeURIComponent(monarch.wikiEnTitle)}`,
        googleSources: [],
        cachedAt: 0,
      };
      memoryPortraitCache.set(monarch.id, offlineEntry);
      return offlineEntry;
    }
  })();

  inflightPortraitTasks.set(monarch.id, task);
  try {
    return await task;
  } finally {
    inflightPortraitTasks.delete(monarch.id);
  }
}
