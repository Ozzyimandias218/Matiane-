import type { IncomingMessage, ServerResponse } from 'node:http';
import { resolveKingPortraitSource } from '../server/kingPortraitService.ts';

type VercelRequest = IncomingMessage & {
  query?: Record<string, string | string[] | undefined>;
};

type VercelResponse = ServerResponse & {
  status?: (code: number) => VercelResponse;
  json?: (body: unknown) => void;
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

export default async function handler(req: VercelRequest, res: VercelResponse): Promise<void> {
  const method = (req.method || 'GET').toUpperCase();
  if (method !== 'GET') {
    res.setHeader('Allow', 'GET');
    sendJson(res, 405, { error: 'Method not allowed' });
    return;
  }

  let monarchId = '';
  if (req.query && 'id' in req.query) {
    const raw = req.query.id;
    monarchId = (Array.isArray(raw) ? raw[0] : raw) ?? '';
  } else if (req.url) {
    const parsed = new URL(req.url, 'http://localhost');
    monarchId = parsed.searchParams.get('id') ?? '';
  }

  if (!monarchId || !/^[a-z0-9_]{2,48}$/i.test(monarchId)) {
    sendJson(res, 400, { error: 'Invalid monarch id' });
    return;
  }

  try {
    const result = await resolveKingPortraitSource(monarchId);
    if (!result) {
      sendJson(res, 404, { error: 'Monarch not found' });
      return;
    }

    res.setHeader('Cache-Control', 'public, max-age=86400, stale-while-revalidate=3600');
    sendJson(res, 200, result);
  } catch {
    sendJson(res, 500, { error: 'Failed to resolve monarch portrait source' });
  }
}
