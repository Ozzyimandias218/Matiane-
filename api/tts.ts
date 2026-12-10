import type { IncomingMessage, ServerResponse } from 'node:http';
import { synthesizeGeorgianQuote } from '../server/omnivoiceAdapter.ts';
import { validateTtsParams } from '../server/ttsRequest.ts';

type VercelRequest = IncomingMessage & {
  query?: Record<string, string | string[] | undefined>;
  body?: unknown;
};

type VercelResponse = ServerResponse & {
  status?: (code: number) => VercelResponse;
  json?: (body: unknown) => void;
  send?: (body: unknown) => void;
};

function sendJson(res: VercelResponse, statusCode: number, body: unknown): void {
  if (typeof res.status === 'function') {
    const nextRes = res.status(statusCode);
    if (typeof nextRes.json === 'function') {
      nextRes.json(body);
      return;
    }
  }
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(body));
}

function sendBuffer(res: VercelResponse, statusCode: number, data: Buffer): void {
  if (typeof res.status === 'function') {
    const nextRes = res.status(statusCode);
    if (typeof nextRes.send === 'function') {
      nextRes.send(data);
      return;
    }
  }
  res.statusCode = statusCode;
  res.end(data);
}

async function readRawBody(req: VercelRequest): Promise<Record<string, unknown>> {
  if (req.body && typeof req.body === 'object' && !Buffer.isBuffer(req.body)) {
    return req.body as Record<string, unknown>;
  }
  if (typeof req.body === 'string') {
    try {
      const parsed = JSON.parse(req.body) as unknown;
      return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : {};
    } catch {
      return {};
    }
  }
  if (Buffer.isBuffer(req.body)) {
    try {
      const parsed = JSON.parse(req.body.toString('utf8')) as unknown;
      return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : {};
    } catch {
      return {};
    }
  }

  const chunks: Buffer[] = [];
  let total = 0;
  for await (const chunk of req) {
    const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    total += buf.length;
    if (total > 16 * 1024) {
      throw new Error('Payload too large');
    }
    chunks.push(buf);
  }
  if (chunks.length === 0) return {};
  try {
    const parsed = JSON.parse(Buffer.concat(chunks).toString('utf8')) as unknown;
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

export default async function handler(req: VercelRequest, res: VercelResponse): Promise<void> {
  const method = (req.method || 'GET').toUpperCase();
  if (method !== 'GET' && method !== 'POST') {
    res.setHeader('Allow', 'GET, POST');
    sendJson(res, 405, { error: 'Method not allowed' });
    return;
  }

  let rawText: unknown;
  let rawDateKey: unknown;

  if (method === 'POST') {
    try {
      const body = await readRawBody(req);
      rawText = body.text;
      rawDateKey = body.dateKey;
    } catch {
      sendJson(res, 413, { error: 'Payload too large' });
      return;
    }
  } else if (req.query && ('text' in req.query || 'dateKey' in req.query)) {
    rawText = Array.isArray(req.query.text) ? req.query.text[0] : req.query.text;
    rawDateKey = Array.isArray(req.query.dateKey) ? req.query.dateKey[0] : req.query.dateKey;
  } else if (req.url) {
    const url = new URL(req.url, 'http://localhost');
    rawText = url.searchParams.get('text') ?? undefined;
    rawDateKey = url.searchParams.get('dateKey') ?? undefined;
  }

  const validated = validateTtsParams(rawText, rawDateKey);
  if (!validated.ok) {
    sendJson(res, 400, { error: validated.error });
    return;
  }

  try {
    const result = await synthesizeGeorgianQuote({
      text: validated.text,
      dateKey: validated.dateKey,
    });

    res.setHeader('Content-Type', result.contentType);
    res.setHeader('Content-Length', String(result.audio.length));
    res.setHeader('Cache-Control', 'public, max-age=86400, stale-while-revalidate=3600');
    res.setHeader('X-TTS-Provider', result.provider);
    res.setHeader('X-TTS-Cache-Hash', result.cacheHash);
    sendBuffer(res, 200, result.audio);
  } catch {
    sendJson(res, 503, {
      error: 'tts_unavailable',
      fallback: 'speechSynthesis',
    });
  }
}
