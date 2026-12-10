import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { Client } from '@gradio/client';

export interface VoiceDesignSettings {
  language: 'Georgian';
  gender: 'Auto' | 'Male / 男' | 'Female / 女';
  age:
    | 'Auto'
    | 'Child / 儿童'
    | 'Teenager / 少年'
    | 'Young Adult / 青年'
    | 'Middle-aged / 中年'
    | 'Elderly / 老年';
  pitch:
    | 'Auto'
    | 'Very Low Pitch / 极低音调'
    | 'Low Pitch / 低音调'
    | 'Moderate Pitch / 中音调'
    | 'High Pitch / 高音调'
    | 'Very High Pitch / 极高音调';
  style: 'Auto' | 'Whisper / 耳语';
  englishAccent: 'Auto';
  chineseDialect: 'Auto';
  speed: number;
  steps: number;
  guidanceScale: number;
  denoise: boolean;
  preprocessPrompt: boolean;
  postprocessOutput: boolean;
}

export const DEFAULT_VOICE_DESIGN: VoiceDesignSettings = {
  language: 'Georgian',
  gender: 'Male / 男',
  age: 'Middle-aged / 中年',
  pitch: 'Moderate Pitch / 中音调',
  style: 'Auto',
  englishAccent: 'Auto',
  chineseDialect: 'Auto',
  speed: 0.96,
  steps: 32,
  guidanceScale: 2,
  denoise: true,
  preprocessPrompt: true,
  postprocessOutput: true,
};

export interface OmniVoiceDesignInputs {
  text: string;
  lang: 'Georgian';
  ns: number;
  gs: number;
  dn: boolean;
  sp: number;
  du: number | null;
  pp: boolean;
  po: boolean;
  param_9: VoiceDesignSettings['gender'];
  param_10: VoiceDesignSettings['age'];
  param_11: VoiceDesignSettings['pitch'];
  param_12: VoiceDesignSettings['style'];
  param_13: VoiceDesignSettings['englishAccent'];
  param_14: VoiceDesignSettings['chineseDialect'];
}

export interface GradioFileData {
  path?: string | null;
  url?: string | null;
  size?: number | null;
  orig_name?: string | null;
  mime_type?: string | null;
}

export interface TtsSynthesisResult {
  audio: Buffer;
  contentType: string;
  provider: 'omnivoice' | 'fallback';
  modelId: string;
  cacheHash: string;
  cached: boolean;
}

export interface AudioValidationResult {
  valid: boolean;
  reason?: string;
  contentType?: string;
  durationSec?: number;
  rms?: number;
}

interface CacheMetaRecord {
  hash: string;
  dateKey: string;
  provider: 'omnivoice' | 'fallback';
  modelId: string;
  contentType: string;
  createdAt: string;
}

export const OMNIVOICE_ENDPOINT = '/_design_fn' as const;
const DEFAULT_SPACE = 'k2-fsa/OmniVoice';
const DEFAULT_FALLBACK_MODEL = 'facebook/mms-tts-kat';

const GEORGIAN_ONES = [
  'ნული',
  'ერთი',
  'ორი',
  'სამი',
  'ოთხი',
  'ხუთი',
  'ექვსი',
  'შვიდი',
  'რვა',
  'ცხრა',
  'ათი',
  'თერთმეტი',
  'თორმეტი',
  'ცამეტი',
  'თოთხმეტი',
  'თხუთმეტი',
  'თექვსმეტი',
  'ჩვიდმეტი',
  'თვრამეტი',
  'ცხრამეტი',
];

const GEORGIAN_TWENTIES: Record<number, string> = {
  20: 'ოცი',
  40: 'ორმოცი',
  60: 'სამოცი',
  80: 'ოთხმოცი',
};

const GEORGIAN_TWENTY_PREFIX: Record<number, string> = {
  20: 'ოცდა',
  40: 'ორმოცდა',
  60: 'სამოცდა',
  80: 'ოთხმოცდა',
};

const GEORGIAN_HUNDREDS: Record<number, string> = {
  100: 'ას',
  200: 'ორას',
  300: 'სამას',
  400: 'ოთხას',
  500: 'ხუთას',
  600: 'ექვსას',
  700: 'შვიდას',
  800: 'რვაას',
  900: 'ცხრაას',
};

const ROMAN_ORDINALS_STEM: Record<string, string> = {
  I: 'პირველ',
  II: 'მეორ',
  III: 'მესამ',
  IV: 'მეოთხ',
  V: 'მეხუთ',
  VI: 'მეექვს',
  VII: 'მეშვიდ',
  VIII: 'მერვ',
  IX: 'მეცხრ',
  X: 'მეათ',
  XI: 'მეთერთმეტ',
  XII: 'მეთორმეტ',
};

export function numberToGeorgianWords(n: number): string {
  if (!Number.isFinite(n) || n < 0 || n > 9999) {
    return String(n);
  }
  const intVal = Math.floor(n);
  if (intVal < 20) return GEORGIAN_ONES[intVal];
  if (intVal < 100) {
    const base = Math.floor(intVal / 20) * 20;
    const rem = intVal % 20;
    if (rem === 0) return GEORGIAN_TWENTIES[base];
    return `${GEORGIAN_TWENTY_PREFIX[base]}${GEORGIAN_ONES[rem]}`;
  }
  if (intVal < 1000) {
    const h = Math.floor(intVal / 100) * 100;
    const rem = intVal % 100;
    if (rem === 0) return `${GEORGIAN_HUNDREDS[h]}ი`;
    return `${GEORGIAN_HUNDREDS[h]} ${numberToGeorgianWords(rem)}`;
  }
  const th = Math.floor(intVal / 1000);
  const rem = intVal % 1000;
  const thWord = th === 1 ? 'ათას' : `${numberToGeorgianWords(th)} ათას`;
  if (rem === 0) return `${thWord}ი`;
  return `${thWord} ${numberToGeorgianWords(rem)}`;
}

/**
 * Normalizes Georgian historical text cleanly for Georgian TTS pronunciation
 * (expands Roman monarch numerals and Arabic year numerals into Georgian words).
 */
export function normalizeGeorgianForTts(rawText: string): string {
  let out = rawText.trim();

  // Expand slash year pairs like 326/337
  out = out.replace(/(\d{1,4})\s*\/\s*(\d{1,4})/g, (_m, a, b) => {
    return `${numberToGeorgianWords(Number(a))} ან ${numberToGeorgianWords(Number(b))}`;
  });

  // Expand Roman numerals with Georgian suffixes (e.g., I-მა, II-მ, IV-ის, V)
  out = out.replace(
    /(?<![A-Za-z])(XII|XI|X|IX|VIII|VII|VI|IV|V|III|II|I)(?:-([ა-ჰ]{1,4}))?(?![A-Za-z])/g,
    (_m, roman: string, suffix?: string) => {
      const stem = ROMAN_ORDINALS_STEM[roman];
      if (!stem) return _m;
      if (!suffix) {
        return roman === 'I' ? 'პირველი' : `${stem}ე`;
      }
      if (roman === 'I') {
        return `პირველ${suffix}`;
      }
      if (suffix === 'მ') {
        return `${stem}ემ`;
      }
      if (suffix === 'ს') {
        return `${stem}ეს`;
      }
      return `${stem}ე${suffix}`;
    }
  );

  // Expand standalone integers up to 4 digits
  out = out.replace(/\b(\d{1,4})\b/g, (_m, digits: string) => {
    return numberToGeorgianWords(Number(digits));
  });

  // Clean decorative quotes & parentheses for smooth narration cadence
  out = out
    .replace(/[„“«»"()]/g, ' ')
    .replace(/წწ\./g, 'წლებში')
    .replace(/\s+/g, ' ')
    .trim();

  return out;
}

/**
 * Maps strictly to k2-fsa/OmniVoice's `/_design_fn` endpoint parameters.
 * No voice cloning / no real-person reference audio is ever sent.
 */
export function buildOmniVoiceDesignPayload(
  georgianText: string,
  voice: VoiceDesignSettings = DEFAULT_VOICE_DESIGN
): OmniVoiceDesignInputs {
  return {
    text: normalizeGeorgianForTts(georgianText),
    lang: voice.language,
    ns: voice.steps,
    gs: voice.guidanceScale,
    dn: voice.denoise,
    sp: voice.speed,
    du: null,
    pp: voice.preprocessPrompt,
    po: voice.postprocessOutput,
    param_9: voice.gender,
    param_10: voice.age,
    param_11: voice.pitch,
    param_12: voice.style,
    param_13: voice.englishAccent,
    param_14: voice.chineseDialect,
  };
}

export function extractOmniVoiceAudioUrl(
  predictResult: { data?: unknown },
  allowedOriginHost?: string
): { url: string; mimeType?: string } {
  const data = Array.isArray(predictResult?.data) ? predictResult.data : [];
  const fileData = (data[0] ?? null) as GradioFileData | null;
  const statusText = typeof data[1] === 'string' ? data[1] : '';

  if (statusText && /error|fail|invalid/i.test(statusText)) {
    throw new Error(`OmniVoice returned error status: ${statusText}`);
  }

  const rawUrl = fileData?.url;
  if (!rawUrl || typeof rawUrl !== 'string') {
    throw new Error('OmniVoice response missing audio FileData URL');
  }

  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new Error('OmniVoice returned malformed audio URL');
  }

  if (parsed.protocol !== 'https:') {
    throw new Error('OmniVoice returned non-HTTPS audio URL');
  }

  const hostOk =
    parsed.hostname.endsWith('.hf.space') ||
    parsed.hostname === 'huggingface.co' ||
    (allowedOriginHost ? parsed.hostname === allowedOriginHost : false);

  if (!hostOk) {
    throw new Error(`Untrusted OmniVoice audio host: ${parsed.hostname}`);
  }

  return {
    url: parsed.toString(),
    mimeType: typeof fileData?.mime_type === 'string' ? fileData.mime_type : undefined,
  };
}

export function computeTtsCacheHash(
  text: string,
  voice: VoiceDesignSettings = DEFAULT_VOICE_DESIGN,
  spaceId: string = process.env.OMNIVOICE_SPACE || DEFAULT_SPACE
): string {
  const canonical = JSON.stringify({
    text: text.trim(),
    spaceId: spaceId.trim(),
    voice: {
      language: voice.language,
      gender: voice.gender,
      age: voice.age,
      pitch: voice.pitch,
      style: voice.style,
      speed: voice.speed,
      steps: voice.steps,
      guidanceScale: voice.guidanceScale,
      denoise: voice.denoise,
    },
  });
  return crypto.createHash('sha256').update(canonical, 'utf8').digest('hex');
}

export function detectAudioContentType(buf: Buffer): string | null {
  if (buf.length < 12) return null;
  if (buf.subarray(0, 4).toString('ascii') === 'RIFF' && buf.subarray(8, 12).toString('ascii') === 'WAVE') {
    return 'audio/wav';
  }
  if (buf.subarray(0, 4).toString('ascii') === 'fLaC') {
    return 'audio/flac';
  }
  if (buf.subarray(0, 4).toString('ascii') === 'OggS') {
    return 'audio/ogg';
  }
  if (
    buf.subarray(0, 3).toString('ascii') === 'ID3' ||
    (buf[0] === 0xff && (buf[1] & 0xe0) === 0xe0)
  ) {
    return 'audio/mpeg';
  }
  return null;
}

/**
 * Validates synthesized audio bytes (container header, duration bounds, non-silence)
 * so corrupted/silent output cleanly triggers switching to HF_FALLBACK_MODEL.
 */
export function validateAudioOutput(buf: Buffer, sourceText: string): AudioValidationResult {
  if (!buf || buf.length < 4096) {
    return { valid: false, reason: `Audio too small (${buf?.length ?? 0} bytes)` };
  }

  const contentType = detectAudioContentType(buf);
  if (!contentType) {
    return { valid: false, reason: 'Unrecognized audio header' };
  }

  if (contentType === 'audio/wav' && buf.length >= 44) {
    const byteRate = buf.readUInt32LE(28);
    const bitsPerSample = buf.readUInt16LE(34);
    const dataBytes = buf.length - 44;
    if (byteRate <= 0 || dataBytes <= 0) {
      return { valid: false, reason: 'Invalid WAV header byte rate' };
    }
    const durationSec = dataBytes / byteRate;
    const minReasonableSec = Math.max(0.55, Math.min(2.2, sourceText.trim().length * 0.025));
    const maxReasonableSec = Math.max(18, sourceText.trim().length * 0.55);

    if (durationSec < minReasonableSec || durationSec > maxReasonableSec) {
      return {
        valid: false,
        reason: `Suspicious WAV duration (${durationSec.toFixed(2)}s)`,
        contentType,
        durationSec,
      };
    }

    if (bitsPerSample === 16) {
      let sumSq = 0;
      const sampleCount = Math.floor(dataBytes / 2);
      for (let i = 44; i + 1 < buf.length; i += 2) {
        const sample = buf.readInt16LE(i) / 32768;
        sumSq += sample * sample;
      }
      const rms = Math.sqrt(sumSq / Math.max(1, sampleCount));
      if (rms < 0.004) {
        return {
          valid: false,
          reason: `Silent WAV output (rms=${rms.toFixed(5)})`,
          contentType,
          durationSec,
          rms,
        };
      }
      return { valid: true, contentType, durationSec, rms };
    }

    return { valid: true, contentType, durationSec };
  }

  return { valid: true, contentType };
}

function getCacheFilePaths(baseDir: string, hash: string): { audioPath: string; metaPath: string } {
  if (!/^[a-f0-9]{64}$/.test(hash)) {
    throw new Error('Invalid cache hash key');
  }
  const resolvedBase = path.resolve(baseDir);
  const audioPath = path.resolve(resolvedBase, `${hash}.audio`);
  const metaPath = path.resolve(resolvedBase, `${hash}.json`);
  if (!audioPath.startsWith(resolvedBase + path.sep) || !metaPath.startsWith(resolvedBase + path.sep)) {
    throw new Error('Cache path escaped base directory');
  }
  return { audioPath, metaPath };
}

export function selectExpiredCacheMetas(
  metas: readonly CacheMetaRecord[],
  activeDateKey: string,
  keepDays: number = 2
): string[] {
  const [y, m, d] = activeDateKey.split('-').map(Number);
  if (!y || !m || !d) return [];
  const keepSet = new Set<string>();
  const baseUtc = Date.UTC(y, m - 1, d);
  for (let i = 0; i < keepDays; i++) {
    const dt = new Date(baseUtc - i * 86400 * 1000);
    const key = `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}-${String(dt.getUTCDate()).padStart(2, '0')}`;
    keepSet.add(key);
  }
  return metas.filter((meta) => !keepSet.has(meta.dateKey)).map((meta) => meta.hash);
}

async function synthesizeViaOmniVoice(params: {
  text: string;
  spaceId: string;
  hfToken?: string;
  voice: VoiceDesignSettings;
}): Promise<{ audio: Buffer; contentType: string; modelId: string }> {
  const { text, spaceId, hfToken, voice } = params;
  const clientOptions =
    hfToken && hfToken.startsWith('hf_') ? { token: hfToken as `hf_${string}` } : undefined;
  const client = await Client.connect(spaceId, clientOptions);
  const payload = buildOmniVoiceDesignPayload(text, voice);

  const prediction = await Promise.race([
    client.predict(OMNIVOICE_ENDPOINT, payload as unknown as Record<string, unknown>),
    new Promise<never>((_, reject) =>
      setTimeout(() => reject(new Error('OmniVoice generation timed out')), 35000)
    ),
  ]);

  let spaceHost: string | undefined;
  try {
    if (spaceId.startsWith('https://')) {
      spaceHost = new URL(spaceId).hostname;
    }
  } catch {
    spaceHost = undefined;
  }

  const { url, mimeType } = extractOmniVoiceAudioUrl(prediction, spaceHost);
  const headers: Record<string, string> = {};
  if (hfToken) {
    headers.Authorization = `Bearer ${hfToken}`;
  }

  const resp = await fetch(url, {
    headers,
    signal: AbortSignal.timeout(20000),
  });
  if (!resp.ok) {
    throw new Error(`Failed downloading OmniVoice audio (${resp.status})`);
  }
  const audio = Buffer.from(await resp.arrayBuffer());
  const validation = validateAudioOutput(audio, payload.text);
  if (!validation.valid) {
    throw new Error(`OmniVoice audio failed quality check: ${validation.reason}`);
  }

  return {
    audio,
    contentType: validation.contentType ?? mimeType ?? 'audio/wav',
    modelId: spaceId,
  };
}

async function synthesizeViaFallbackModel(params: {
  text: string;
  fallbackModel: string;
  hfToken?: string;
}): Promise<{ audio: Buffer; contentType: string; modelId: string }> {
  const { text, fallbackModel, hfToken } = params;
  if (!hfToken) {
    throw new Error('HF_TOKEN missing for fallback model');
  }
  const cleanModelPath = fallbackModel
    .split('/')
    .map((seg) => encodeURIComponent(seg.trim()))
    .join('/');
  const endpoint = `https://router.huggingface.co/hf-inference/models/${cleanModelPath}`;
  const normalized = normalizeGeorgianForTts(text);

  const resp = await fetch(endpoint, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${hfToken}`,
      'Content-Type': 'application/json',
      Accept: 'audio/flac, audio/wav, audio/ogg, audio/mpeg',
    },
    body: JSON.stringify({ inputs: normalized }),
    signal: AbortSignal.timeout(25000),
  });

  if (!resp.ok) {
    throw new Error(`Fallback model returned HTTP ${resp.status}`);
  }

  const audio = Buffer.from(await resp.arrayBuffer());
  const validation = validateAudioOutput(audio, normalized);
  if (!validation.valid) {
    throw new Error(`Fallback audio failed validation: ${validation.reason}`);
  }

  return {
    audio,
    contentType: validation.contentType ?? resp.headers.get('content-type') ?? 'audio/flac',
    modelId: fallbackModel,
  };
}

const inFlightRequests = new Map<string, Promise<TtsSynthesisResult>>();

export async function synthesizeGeorgianQuote(params: {
  text: string;
  dateKey: string;
  cacheDir?: string;
  spaceId?: string;
  fallbackModel?: string;
  hfToken?: string;
  voice?: VoiceDesignSettings;
  forceFallback?: boolean;
}): Promise<TtsSynthesisResult> {
  const cleanText = params.text.trim();
  const spaceId = (params.spaceId || process.env.OMNIVOICE_SPACE || DEFAULT_SPACE).trim();
  const fallbackModel = (
    params.fallbackModel ||
    process.env.HF_FALLBACK_MODEL ||
    DEFAULT_FALLBACK_MODEL
  ).trim();
  const hfToken = (params.hfToken ?? process.env.HF_TOKEN ?? '').trim() || undefined;
  const voice = params.voice ?? DEFAULT_VOICE_DESIGN;
  const isServerless = Boolean(
    process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME || process.env.LAMBDA_TASK_ROOT
  );
  const defaultCacheDir = isServerless
    ? path.join(os.tmpdir(), 'sakartvelo-tts-cache')
    : path.resolve(process.cwd(), '.cache', 'tts');
  const cacheDir = params.cacheDir || defaultCacheDir;
  const cacheHash = computeTtsCacheHash(cleanText, voice, spaceId);

  const { audioPath, metaPath } = getCacheFilePaths(cacheDir, cacheHash);

  // 1. Check daily disk cache first (same audio served to every player)
  try {
    const [audio, metaRaw] = await Promise.all([
      fs.readFile(audioPath),
      fs.readFile(metaPath, 'utf8'),
    ]);
    const meta = JSON.parse(metaRaw) as CacheMetaRecord;
    if (audio.length > 0 && meta.hash === cacheHash) {
      return {
        audio,
        contentType: meta.contentType,
        provider: meta.provider,
        modelId: meta.modelId,
        cacheHash,
        cached: true,
      };
    }
  } catch {
    // Cache miss — generate once below
  }

  // 2. Coalesce concurrent cold-cache requests for the same quote
  const existing = inFlightRequests.get(cacheHash);
  if (existing) {
    return existing;
  }

  const job = (async (): Promise<TtsSynthesisResult> => {
    let result: { audio: Buffer; contentType: string; provider: 'omnivoice' | 'fallback'; modelId: string };

    const preferFallback =
      params.forceFallback === true || process.env.OMNIVOICE_FORCE_FALLBACK === 'true';

    if (!preferFallback) {
      try {
        const primary = await synthesizeViaOmniVoice({
          text: cleanText,
          spaceId,
          hfToken,
          voice,
        });
        result = { ...primary, provider: 'omnivoice' };
      } catch (primaryErr) {
        console.warn(
          `[TTS] OmniVoice (${spaceId}) unavailable (${(primaryErr as Error)?.message ?? 'error'}); trying fallback ${fallbackModel}.`
        );
        const fb = await synthesizeViaFallbackModel({
          text: cleanText,
          fallbackModel,
          hfToken,
        });
        result = { ...fb, provider: 'fallback' };
      }
    } else {
      const fb = await synthesizeViaFallbackModel({
        text: cleanText,
        fallbackModel,
        hfToken,
      });
      result = { ...fb, provider: 'fallback' };
    }

    try {
      await fs.mkdir(path.resolve(cacheDir), { recursive: true });
      const meta: CacheMetaRecord = {
        hash: cacheHash,
        dateKey: params.dateKey,
        provider: result.provider,
        modelId: result.modelId,
        contentType: result.contentType,
        createdAt: new Date().toISOString(),
      };
      await Promise.all([
        fs.writeFile(audioPath, result.audio),
        fs.writeFile(metaPath, JSON.stringify(meta)),
      ]);

      // Prune older server disk caches quietly (keep last 2 Georgia dates)
      void pruneServerTtsCache(cacheDir, params.dateKey).catch(() => {});
    } catch (cacheErr) {
      console.warn('[TTS] Disk cache write skipped:', (cacheErr as Error)?.message ?? cacheErr);
    }

    return {
      audio: result.audio,
      contentType: result.contentType,
      provider: result.provider,
      modelId: result.modelId,
      cacheHash,
      cached: false,
    };
  })();

  inFlightRequests.set(cacheHash, job);
  try {
    return await job;
  } finally {
    inFlightRequests.delete(cacheHash);
  }
}

export async function pruneServerTtsCache(cacheDir: string, activeDateKey: string): Promise<number> {
  const resolvedBase = path.resolve(cacheDir);
  let files: string[];
  try {
    files = await fs.readdir(resolvedBase);
  } catch {
    return 0;
  }

  const metas: CacheMetaRecord[] = [];
  for (const file of files) {
    if (!file.endsWith('.json')) continue;
    try {
      const raw = await fs.readFile(path.join(resolvedBase, file), 'utf8');
      const parsed = JSON.parse(raw) as CacheMetaRecord;
      if (parsed && typeof parsed.hash === 'string' && typeof parsed.dateKey === 'string') {
        metas.push(parsed);
      }
    } catch {
      // Ignore corrupt meta entry
    }
  }

  const expiredHashes = selectExpiredCacheMetas(metas, activeDateKey, 2);
  let removed = 0;
  for (const hash of expiredHashes) {
    try {
      const { audioPath, metaPath } = getCacheFilePaths(resolvedBase, hash);
      await Promise.allSettled([fs.unlink(audioPath), fs.unlink(metaPath)]);
      removed += 1;
    } catch {
      // Ignore invalid filename
    }
  }
  return removed;
}
