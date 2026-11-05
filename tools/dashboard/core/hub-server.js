const http = require('http');
const fs = require('fs');
const path = require('path');
const { Pool } = require('pg');
const ModuleLoader = require('./module-loader');

// 1. Automatyczne ładowanie pliku .env (brak zewnętrznych bibliotek)
function loadEnv() {
  const envCandidates = [
    path.resolve(__dirname, '../../../.env'),
    path.resolve(__dirname, '../../.env'),
    path.resolve(__dirname, '../.env'),
    path.resolve(__dirname, '.env')
  ];
  for (const envPath of envCandidates) {
    if (fs.existsSync(envPath)) {
      try {
        const content = fs.readFileSync(envPath, 'utf8');
        for (const line of content.split('\n')) {
          const trimmed = line.trim();
          if (!trimmed || trimmed.startsWith('#')) continue;
          const eqIdx = trimmed.indexOf('=');
          if (eqIdx !== -1) {
            const key = trimmed.slice(0, eqIdx).trim();
            const val = trimmed.slice(eqIdx + 1).trim();
            if (!process.env[key]) {
              process.env[key] = val;
            }
          }
        }
      } catch (e) {
        console.warn(`[WARN] Nie udało się odczytać pliku ${envPath}:`, e.message);
      }
      break;
    }
  }
}
loadEnv();

const PORT = parseInt(process.env.PORT || '8080');

// 2. Konfiguracja puli PostgreSQL
const pool = new Pool({
  host: process.env.PG_HOST || 'localhost',
  port: parseInt(process.env.PG_PORT || '5432'),
  database: process.env.PG_DATABASE || 'deals_radar',
  user: process.env.PG_USER || 'n8n_deals',
  password: process.env.PG_PASSWORD || '',
  max: 10
});

// 3. Lekki Router Vanilla HTTP
class SimpleRouter {
  constructor() {
    this.routes = [];
  }

  get(path, handler) { this.add('GET', path, handler); }
  post(path, handler) { this.add('POST', path, handler); }

  add(method, routePath, handler) {
    if (typeof routePath === 'string') {
      if (routePath.includes(':')) {
        const paramNames = [];
        const regexStr = '^' + routePath.replace(/:([a-zA-Z0-9_]+)/g, (_, name) => {
          paramNames.push(name);
          return '([^/]+)';
        }) + '$';
        this.routes.push({ method, regex: new RegExp(regexStr), paramNames, handler });
      } else {
        this.routes.push({ method, path: routePath, handler });
      }
    } else if (routePath instanceof RegExp) {
      this.routes.push({ method, regex: routePath, handler });
    }
  }

  find(method, pathname) {
    for (const r of this.routes) {
      if (r.method !== method) continue;
      if (r.path && r.path === pathname) {
        return { handler: r.handler, params: {} };
      }
      if (r.regex) {
        const match = pathname.match(r.regex);
        if (match) {
          const params = {};
          if (r.paramNames) {
            r.paramNames.forEach((name, idx) => {
              params[name] = match[idx + 1];
            });
          }
          return { handler: r.handler, params };
        }
      }
    }
    return null;
  }
}

const router = new SimpleRouter();

// 4. Inicjalizacja Modułów
const modulesDir = path.resolve(__dirname, '../modules');
const moduleLoader = new ModuleLoader(modulesDir);

// Rejestracja endpointu listy modułów Huba
router.get('/api/hub/modules', (req, res) => {
  const modules = moduleLoader.getModules().map(m => ({
    id: m.id,
    name: m.name,
    description: m.description,
    icon: m.icon,
    version: m.version,
    route: m.route,
    apiPrefix: m.apiPrefix,
    statusEndpoint: m.statusEndpoint,
    tags: m.tags || []
  }));
  res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(modules));
});

// Pomocnicza funkcja serwowania pliku statycznego
function serveStaticFile(res, filePath) {
  if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    filePath = path.join(filePath, 'index.html');
  }

  if (!fs.existsSync(filePath)) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('404 Not Found');
    return;
  }

  const ext = path.extname(filePath).toLowerCase();
  const contentTypeMap = {
    '.html': 'text/html; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.js': 'application/javascript; charset=utf-8',
    '.json': 'application/json; charset=utf-8',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.svg': 'image/svg+xml',
    '.ico': 'image/x-icon'
  };

  try {
    const content = fs.readFileSync(filePath);
    res.writeHead(200, { 
      'Content-Type': contentTypeMap[ext] || 'text/plain',
      'Cache-Control': 'no-cache, no-store, must-revalidate'
    });
    res.end(content);
  } catch (err) {
    res.writeHead(500, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: err.message }));
  }
}

// 5. Serwer HTTP
const server = http.createServer(async (req, res) => {
  const parsedUrl = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  const pathname = parsedUrl.pathname;
  const method = req.method;

  // Nagłówki CORS
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return;
  }

  try {
    // 1. Sprawdź czy to endpoint zarejestrowany w routerze (API)
    const match = router.find(method, pathname);
    if (match) {
      await match.handler(req, res, match.params);
      return;
    }

    // 2. Serwowanie zasobów modułów (/modules/:moduleId/*)
    if (pathname.startsWith('/modules/')) {
      const parts = pathname.slice('/modules/'.length).split('/');
      const modId = parts[0];
      const relPath = parts.slice(1).join('/') || 'index.html';

      const foundModule = moduleLoader.getModules().find(m => m.id === modId);
      if (foundModule && foundModule.publicDir) {
        const targetPath = path.join(foundModule.publicDir, relPath);
        serveStaticFile(res, targetPath);
        return;
      }
    }

    // 3. Zasoby współdzielone Huba (/css/*, /js/*)
    if (pathname.startsWith('/css/') || pathname.startsWith('/js/')) {
      const coreFilePath = path.join(__dirname, 'public', pathname);
      serveStaticFile(res, coreFilePath);
      return;
    }

    // 4. Strona główna Huba (/)
    if (pathname === '/' || pathname === '/index.html') {
      const hubIndex = path.join(__dirname, 'public', 'index.html');
      serveStaticFile(res, hubIndex);
      return;
    }

    // 5. Fallback 404
    res.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({ error: `Trasa ${method} ${pathname} nie istnieje` }));

  } catch (error) {
    console.error(`[SERVER ERROR] ${method} ${pathname}:`, error);
    res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({ error: error.message }));
  }
});

// Start serwera
async function start() {
  console.log(`[INIT] Uruchamianie Tools Dashboard Hub na porcie ${PORT}...`);
  await moduleLoader.loadModules(router, { pool, env: process.env });

  server.listen(PORT, () => {
    console.log(`==========================================================`);
    console.log(` 🚀 [TOOLS DASHBOARD HUB v2.0.0] Aktywny: http://localhost:${PORT}`);
    console.log(`    - Home / Launcher:       http://localhost:${PORT}/`);
    console.log(`    - Deals Radar (Moduł):   http://localhost:${PORT}/modules/proc_001_deals_radar/`);
    console.log(`    - API Rejestru Modułów:  http://localhost:${PORT}/api/hub/modules`);
    console.log(`==========================================================`);
  });
}

start().catch(err => {
  console.error('[FATAL] Błąd startu Tools Dashboard Hub:', err);
  process.exit(1);
});

