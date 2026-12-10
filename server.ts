import 'dotenv/config';
import express from 'express';
import fs from 'node:fs/promises';
import path from 'node:path';
import { getDailyChronicleQuote, getGeorgiaDateInfo } from './src/game/daily.ts';
import { resolveKingPortraitSource } from './server/kingPortraitService.ts';
import { synthesizeGeorgianQuote } from './server/omnivoiceAdapter.ts';
import { validateTtsParams } from './server/ttsRequest.ts';

const PORT = Number(process.env.PORT || 3000);
const HOST = '0.0.0.0';

async function prewarmDailyQuote(dateKey: string): Promise<void> {
  if (!process.env.HF_TOKEN) return;
  try {
    const quote = getDailyChronicleQuote(dateKey);
    const res = await synthesizeGeorgianQuote({
      text: quote.quote.ka,
      dateKey,
    });
    console.log(
      `[TTS] Daily quote ready for ${dateKey} (${res.provider}, ${res.cached ? 'disk-cache' : 'generated'})`
    );
  } catch (err) {
    console.warn(`[TTS] Midnight prewarm deferred for ${dateKey}:`, (err as Error)?.message ?? err);
  }
}

function scheduleGeorgiaMidnightJob(): void {
  const info = getGeorgiaDateInfo();
  const waitMs = Math.max(5000, info.msUntilReset + 2000);
  const timer = setTimeout(() => {
    const rolled = getGeorgiaDateInfo();
    void prewarmDailyQuote(rolled.dateKey);
    scheduleGeorgiaMidnightJob();
  }, waitMs);
  timer.unref();
}

async function startServer(): Promise<void> {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '16kb' }));

  app.get('/api/health', (_req, res) => {
    const info = getGeorgiaDateInfo();
    res.json({
      ok: true,
      dateKey: info.dateKey,
      hasToken: Boolean(process.env.HF_TOKEN),
    });
  });

  const handleTtsRequest = async (
    rawText: unknown,
    rawDateKey: unknown,
    res: express.Response
  ) => {
    const validated = validateTtsParams(rawText, rawDateKey);
    if (!validated.ok) {
      res.status(400).json({ error: validated.error });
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
      res.status(200).send(result.audio);
    } catch {
      res.status(503).json({
        error: 'tts_unavailable',
        fallback: 'speechSynthesis',
      });
    }
  };

  app.get('/api/tts', async (req, res) => {
    await handleTtsRequest(req.query.text, req.query.dateKey, res);
  });

  app.post('/api/tts', async (req, res) => {
    await handleTtsRequest(req.body?.text, req.body?.dateKey, res);
  });

  app.get('/api/king-portrait', async (req, res) => {
    const rawId = typeof req.query.id === 'string' ? req.query.id : '';
    if (!rawId || !/^[a-z0-9_]{2,48}$/i.test(rawId)) {
      res.status(400).json({ error: 'Invalid monarch id' });
      return;
    }

    try {
      const result = await resolveKingPortraitSource(rawId);
      if (!result) {
        res.status(404).json({ error: 'Monarch not found' });
        return;
      }
      res.setHeader('Cache-Control', 'public, max-age=86400, stale-while-revalidate=3600');
      res.status(200).json(result);
    } catch {
      res.status(500).json({ error: 'Failed to resolve monarch portrait source' });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir, { index: false }));
    app.get('*', async (_req, res) => {
      try {
        const html = await fs.readFile(path.join(distDir, 'index.html'), 'utf8');
        res.status(200).setHeader('Content-Type', 'text/html').send(html);
      } catch {
        res.status(404).send('Not found');
      }
    });
  }

  app.listen(PORT, HOST, () => {
    console.log(`Chronicle (მატიანე) listening on http://${HOST}:${PORT}`);
    const nowInfo = getGeorgiaDateInfo();
    void prewarmDailyQuote(nowInfo.dateKey);
    scheduleGeorgiaMidnightJob();
  });
}

void startServer();
