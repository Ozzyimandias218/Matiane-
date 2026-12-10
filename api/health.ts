import type { IncomingMessage, ServerResponse } from 'node:http';
import { getGeorgiaDateInfo } from '../src/game/daily.ts';

type VercelRequest = IncomingMessage & {
  query?: Record<string, string | string[] | undefined>;
};

type VercelResponse = ServerResponse & {
  status?: (code: number) => VercelResponse;
  json?: (body: unknown) => void;
};

export default function handler(_req: VercelRequest, res: VercelResponse): void {
  const info = getGeorgiaDateInfo();
  const payload = {
    ok: true,
    dateKey: info.dateKey,
    hasToken: Boolean(process.env.HF_TOKEN),
  };

  res.setHeader('Cache-Control', 'no-store');
  if (typeof res.status === 'function') {
    const nextRes = res.status(200);
    if (typeof nextRes.json === 'function') {
      nextRes.json(payload);
      return;
    }
  }

  res.statusCode = 200;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(payload));
}
