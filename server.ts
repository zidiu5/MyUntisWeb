import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD =
  process.env.NODE_ENV === 'production' || process.argv.includes('--prod');

function normalizeUntisOrigin(server: string): string | null {
  const cleaned = server
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, '')
    .split('/')[0]
    .replace(/\.webuntis\.com$/, '');
  if (!cleaned || !/^[a-z0-9-]+(\.[a-z0-9-]+)*$/.test(cleaned)) {
    return null;
  }
  return `https://${cleaned}.webuntis.com`;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '2mb' }));

  // ── Untis School Search Proxy ────────────────────────────────
  app.post('/api/untis/school-search', async (req, res) => {
    try {
      const search = typeof req.body?.search === 'string' ? req.body.search.trim() : '';
      if (search.length < 2) {
        res.json({ result: { schools: [] } });
        return;
      }
      const upstream = await fetch('https://mobile.webuntis.com/ms/schoolquery2', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: 'myuntis-web',
          method: 'searchSchool',
          params: [{ search }],
          jsonrpc: '2.0',
        }),
      });
      const text = await upstream.text();
      res.status(upstream.status).type('application/json').send(text);
    } catch (err: any) {
      res.status(502).json({ error: { message: err?.message || 'Schulsuche nicht erreichbar' } });
    }
  });

  // ── Untis JSON-RPC Proxy ─────────────────────────────────────
  app.post('/api/untis/rpc', async (req, res) => {
    try {
      const { server, school, sessionId, payload } = req.body || {};
      const origin = typeof server === 'string' ? normalizeUntisOrigin(server) : null;
      if (!origin || typeof school !== 'string' || !school.trim() || !payload) {
        res.status(400).json({ error: { message: 'Ungültige Anfrageparameter' } });
        return;
      }
      const url = `${origin}/WebUntis/jsonrpc.do?school=${encodeURIComponent(school.trim())}`;
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (typeof sessionId === 'string' && sessionId.trim()) {
        headers['Cookie'] = `JSESSIONID=${sessionId.trim()}`;
      }
      const upstream = await fetch(url, {
        method: 'POST',
        headers,
        body: JSON.stringify(payload),
      });
      const text = await upstream.text();
      res.status(upstream.status).type('application/json').send(text);
    } catch (err: any) {
      res.status(502).json({ error: { message: err?.message || 'Untis-Server nicht erreichbar' } });
    }
  });

  // ── Untis REST API Proxy ─────────────────────────────────────
  app.post('/api/untis/rest', async (req, res) => {
    try {
      const { server, path: apiPath, sessionId, bearerToken, rawText } = req.body || {};
      const origin = typeof server === 'string' ? normalizeUntisOrigin(server) : null;
      if (
        !origin ||
        typeof apiPath !== 'string' ||
        !apiPath.startsWith('/WebUntis/api/') ||
        apiPath.includes('..') ||
        apiPath.includes('@')
      ) {
        res.status(400).json({ error: 'Ungültiger API-Pfad' });
        return;
      }
      const headers: Record<string, string> = {};
      if (typeof bearerToken === 'string' && bearerToken.trim()) {
        headers['Authorization'] = `Bearer ${bearerToken.trim()}`;
      } else if (typeof sessionId === 'string' && sessionId.trim()) {
        headers['Cookie'] = `JSESSIONID=${sessionId.trim()}`;
      }
      const upstream = await fetch(`${origin}${apiPath}`, { method: 'GET', headers });
      const text = await upstream.text();
      if (rawText) {
        res.status(upstream.status).type('text/plain').send(text);
      } else {
        res.status(upstream.status).type(upstream.headers.get('content-type') || 'application/json').send(text);
      }
    } catch (err: any) {
      res.status(502).json({ error: err?.message || 'Untis-REST-API nicht erreichbar' });
    }
  });

  // ── Mensa API Proxy ──────────────────────────────────────────
  app.get('/api/mensa', async (_req, res) => {
    try {
      const upstream = await fetch('https://api.zidiu1.com/api/read/mensa_plaene.json', {
        headers: {
          'X-API-Key': 'i1FoznAJYqjaj6pm-m1F5VBSgN0_73i3FHNs9wboMwE',
        },
      });
      const text = await upstream.text();
      res.status(upstream.status).type('application/json').send(text);
    } catch (err: any) {
      res.status(502).json({ error: err?.message || 'Mensaplan nicht erreichbar' });
    }
  });

  // ── Schwarzes Brett Proxy ────────────────────────────────────
  app.post('/api/board/proxy', async (req, res) => {
    try {
      const { method = 'GET', path: boardPath, authorization, untisHost, body } = req.body || {};
      if (
        typeof boardPath !== 'string' ||
        !boardPath.startsWith('/api/v1/') ||
        boardPath.includes('..') ||
        boardPath.includes('@')
      ) {
        res.status(400).json({ error: 'bad_request' });
        return;
      }
      const allowedMethod = ['GET', 'POST', 'PATCH', 'DELETE'].includes(String(method).toUpperCase())
        ? String(method).toUpperCase()
        : 'GET';
      const headers: Record<string, string> = {};
      if (typeof authorization === 'string' && authorization) {
        headers['Authorization'] = authorization;
      }
      if (typeof untisHost === 'string' && untisHost) {
        headers['X-Untis-Host'] = untisHost;
      }
      if (body !== undefined && allowedMethod !== 'GET' && allowedMethod !== 'DELETE') {
        headers['Content-Type'] = 'application/json';
      }
      const upstream = await fetch(`https://board.zidiu1.com${boardPath}`, {
        method: allowedMethod,
        headers,
        body: body !== undefined && allowedMethod !== 'GET' && allowedMethod !== 'DELETE' ? JSON.stringify(body) : undefined,
      });
      const text = await upstream.text();
      res.status(upstream.status).type(upstream.headers.get('content-type') || 'application/json').send(text);
    } catch (err: any) {
      res.status(502).json({ error: 'board_unavailable', message: err?.message });
    }
  });

  // ── Frontend Serving (Vite Dev Middleware or Static Dist) ────
  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('/{*splat}', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`MyUntis server listening on http://localhost:${PORT}`);
  });
}

startServer();
