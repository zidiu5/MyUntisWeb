import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD =
  process.env.NODE_ENV === 'production' || process.argv.includes('--prod');

function parseCookieHeader(header?: string): Map<string, string> {
  const jar = new Map<string, string>();
  if (!header) return jar;
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx > 0) {
      const k = part.slice(0, idx).trim();
      const v = part.slice(idx + 1).trim();
      if (k) jar.set(k, v);
    }
  }
  return jar;
}

function getSetCookies(headers: Headers): string[] {
  const h = headers as Headers & { getSetCookie?: () => string[] };
  if (typeof h.getSetCookie === 'function') {
    return h.getSetCookie();
  }
  const single = headers.get('set-cookie');
  return single ? [single] : [];
}

function mergeUntisCookies(
  existingCookieStr: string | undefined,
  sessionId: string | undefined,
  school: string | undefined,
  upstreamHeaders?: Headers,
): string {
  const jar = parseCookieHeader(existingCookieStr);
  if (sessionId && sessionId.trim() && !jar.has('JSESSIONID')) {
    jar.set('JSESSIONID', sessionId.trim());
  }
  if (upstreamHeaders) {
    for (const sc of getSetCookies(upstreamHeaders)) {
      const pair = sc.split(';')[0];
      const idx = pair.indexOf('=');
      if (idx > 0) {
        const k = pair.slice(0, idx).trim();
        const v = pair.slice(idx + 1).trim();
        if (k && v && v !== '""') {
          jar.set(k, v);
        }
      }
    }
  }
  if (school && school.trim() && !jar.has('schoolname')) {
    const encoded = Buffer.from(school.trim(), 'utf8').toString('base64');
    jar.set('schoolname', `"_${encoded}"`);
  }
  return Array.from(jar.entries())
    .map(([k, v]) => `${k}=${v}`)
    .join('; ');
}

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
      const { server, school, sessionId, cookies, payload } = req.body || {};
      const origin = typeof server === 'string' ? normalizeUntisOrigin(server) : null;
      if (!origin || typeof school !== 'string' || !school.trim() || !payload) {
        res.status(400).json({ error: { message: 'Ungültige Anfrageparameter' } });
        return;
      }
      const url = `${origin}/WebUntis/jsonrpc.do?school=${encodeURIComponent(school.trim())}`;
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      const cookieHeader = mergeUntisCookies(
        typeof cookies === 'string' ? cookies : undefined,
        typeof sessionId === 'string' ? sessionId : undefined,
        school,
      );
      if (cookieHeader) {
        headers['Cookie'] = cookieHeader;
      }
      const upstream = await fetch(url, {
        method: 'POST',
        headers,
        body: JSON.stringify(payload),
      });
      const text = await upstream.text();
      const updatedCookies = mergeUntisCookies(
        cookieHeader,
        typeof sessionId === 'string' ? sessionId : undefined,
        school,
        upstream.headers,
      );
      if (updatedCookies) {
        res.setHeader('X-Untis-Cookies', updatedCookies);
      }
      res.status(upstream.status).type('application/json').send(text);
    } catch (err: any) {
      res.status(502).json({ error: { message: err?.message || 'Untis-Server nicht erreichbar' } });
    }
  });

  // ── Untis REST API Proxy ─────────────────────────────────────
  app.post('/api/untis/rest', async (req, res) => {
    try {
      const {
        server,
        path: apiPath,
        sessionId,
        cookies,
        school,
        bearerToken,
        rawText,
      } = req.body || {};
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
      const headers: Record<string, string> = {
        Accept: rawText ? 'text/plain, */*' : 'application/json, text/plain, */*',
        'X-Requested-With': 'XMLHttpRequest',
      };
      const cookieHeader = mergeUntisCookies(
        typeof cookies === 'string' ? cookies : undefined,
        typeof sessionId === 'string' ? sessionId : undefined,
        typeof school === 'string' ? school : undefined,
      );
      if (cookieHeader) {
        headers['Cookie'] = cookieHeader;
      }
      if (typeof bearerToken === 'string' && bearerToken.trim()) {
        headers['Authorization'] = `Bearer ${bearerToken.trim()}`;
      }
      const upstream = await fetch(`${origin}${apiPath}`, { method: 'GET', headers });
      const text = await upstream.text();
      const updatedCookies = mergeUntisCookies(
        cookieHeader,
        typeof sessionId === 'string' ? sessionId : undefined,
        typeof school === 'string' ? school : undefined,
        upstream.headers,
      );
      if (updatedCookies) {
        res.setHeader('X-Untis-Cookies', updatedCookies);
      }

      const ct = upstream.headers.get('content-type') || '';
      if (!rawText && (ct.includes('text/html') || text.trimStart().startsWith('<'))) {
        res.status(401).json({ error: 'Nicht autorisiert (WebUntis Session ungültig)' });
        return;
      }

      if (rawText) {
        res.status(upstream.status).type('text/plain').send(text);
      } else {
        res.status(upstream.status).type(ct || 'application/json').send(text);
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
      const buf = Buffer.from(await upstream.arrayBuffer());
      const contentType = upstream.headers.get('content-type') || 'application/octet-stream';
      const contentDisposition = upstream.headers.get('content-disposition');
      if (contentDisposition) {
        res.setHeader('Content-Disposition', contentDisposition);
      }
      res.status(upstream.status).type(contentType).send(buf);
    } catch (err: any) {
      res.status(502).json({ error: 'board_unavailable', message: err?.message });
    }
  });

  // ── Android APK Download ────────────────────────────────────
  const DEFAULT_APK_URL =
    'https://github.com/zidiu5/MyUntis/releases/download/latest/MyUntis.apk';

  const resolveApkSource = () => {
    const candidates = [
      path.resolve(__dirname, 'public', 'myuntis.apk'),
      path.resolve(__dirname, 'dist', 'myuntis.apk'),
    ];
    for (const filePath of candidates) {
      if (fs.existsSync(filePath)) {
        return { available: true as const, kind: 'file' as const, target: filePath };
      }
    }
    const externalUrl = (process.env.APK_DOWNLOAD_URL || DEFAULT_APK_URL).trim();
    if (externalUrl && /^https?:\/\//i.test(externalUrl)) {
      return { available: true as const, kind: 'redirect' as const, target: externalUrl };
    }
    return { available: false as const };
  };

  app.get('/api/apk-status', (_req, res) => {
    const source = resolveApkSource();
    res.json({ available: source.available, downloadUrl: source.available ? '/api/download-apk' : null });
  });

  app.get('/api/download-apk', async (_req, res) => {
    const source = resolveApkSource();
    if (!source.available) {
      res.status(404).json({ error: 'apk_not_configured' });
      return;
    }
    if (source.kind === 'file') {
      res.setHeader('Content-Type', 'application/vnd.android.package-archive');
      res.download(source.target, 'MyUntis.apk');
      return;
    }
    try {
      const headRes = await fetch(source.target, { method: 'HEAD', redirect: 'manual' });
      const resolvedLocation = headRes.headers.get('location');
      res.redirect(302, resolvedLocation || source.target);
    } catch {
      res.redirect(302, source.target);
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
