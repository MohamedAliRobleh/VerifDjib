import http from 'node:http';
import path from 'node:path';
import fs from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { applySecurityHeaders } from '../lib/http.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(__dirname, '..');
const publicDir = path.join(root, 'public');
const apiDir = path.join(root, 'api');
const PORT = process.env.PORT || 3000;

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.webmanifest': 'application/manifest+json',
  '.ico': 'image/x-icon'
};

// Reproduit localement les aides res.status()/res.json()/res.send() fournies
// nativement par les fonctions Node.js de Vercel, pour que api/*.js marche pareil ici.
function enhanceResponse(res) {
  res.status = function (code) {
    res.statusCode = code;
    return res;
  };
  res.json = function (data) {
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.end(JSON.stringify(data));
    return res;
  };
  res.send = function (data) {
    if (!res.getHeader('Content-Type')) {
      res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    }
    res.end(data);
    return res;
  };
  return res;
}

async function readBody(req) {
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  if (chunks.length === 0) return undefined;
  const raw = Buffer.concat(chunks).toString('utf-8');
  const contentType = req.headers['content-type'] || '';
  if (contentType.includes('application/json')) {
    try {
      return JSON.parse(raw);
    } catch {
      return undefined;
    }
  }
  if (contentType.includes('application/x-www-form-urlencoded')) {
    return Object.fromEntries(new URLSearchParams(raw));
  }
  return raw;
}

async function handleApi(req, res, pathname) {
  const moduleName = pathname.replace('/api/', '');
  const modulePath = path.join(apiDir, `${moduleName}.js`);
  try {
    await fs.access(modulePath);
  } catch {
    res.status(404).json({ error: 'Route API introuvable' });
    return;
  }
  const mod = await import(`${pathToFileUrl(modulePath)}?t=${Date.now()}`);
  if (mod.config?.api?.bodyParser !== false) {
    req.body = await readBody(req);
  }
  const url = new URL(req.url, `http://${req.headers.host}`);
  req.query = Object.fromEntries(url.searchParams);
  await mod.default(req, res);
}

function pathToFileUrl(filePath) {
  return `file://${filePath.replace(/\\/g, '/')}`;
}

async function handleStatic(req, res, pathname) {
  applySecurityHeaders(res);
  const filePath = path.join(publicDir, pathname);
  const candidates = [filePath, `${filePath}.html`, path.join(filePath, 'index.html')];
  for (const candidate of candidates) {
    try {
      const stat = await fs.stat(candidate);
      if (stat.isFile()) {
        const content = await fs.readFile(candidate);
        const ext = path.extname(candidate);
        res.setHeader('Content-Type', MIME[ext] || 'application/octet-stream');
        res.end(content);
        return;
      }
    } catch {
      // on tente le candidat suivant
    }
  }
  res.statusCode = 404;
  res.end('Page introuvable');
}

const server = http.createServer(async (req, res) => {
  enhanceResponse(res);
  const url = new URL(req.url, `http://${req.headers.host}`);

  try {
    if (url.pathname.startsWith('/api/')) {
      await handleApi(req, res, url.pathname);
    } else {
      const target = url.pathname === '/' ? '/index.html' : url.pathname;
      await handleStatic(req, res, target);
    }
  } catch (err) {
    console.error('Erreur serveur dev', err);
    res.statusCode = 500;
    res.end('Erreur interne');
  }
});

server.listen(PORT, () => {
  console.log(`VerifDjib (dev) sur http://localhost:${PORT}`);
});
