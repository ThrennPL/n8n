/**
 * Lekki serwer mocków API dla środowiska testowego n8n.
 * Uruchamia się lokalnie (domyślnie port 8089) i zwraca zamrożone odpowiedzi
 * z katalogu processes/<proces>/04_development/mocks/ bez odpytywania zewnętrznych serwisów.
 */

const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = process.env.MOCK_SERVER_PORT || 8089;
const REPO_ROOT = path.resolve(__dirname, '../..');

const server = http.createServer((req, res) => {
  console.log(`[MOCK SERVER] ${req.method} ${req.url}`);

  // Domyślny health check
  if (req.url === '/health') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ status: 'ok', mock_server: 'running' }));
    return;
  }

  // Wyszukiwanie pliku mocka na podstawie URL, np. /api/gus/123 -> mocks/gus_123.json
  const cleanUrl = req.url.replace(/^\//, '').replace(/[\/\?&=]/g, '_');
  const mockFilename = `${cleanUrl}.json`;

  // Szukanie w processes/*/04_development/mocks/
  const processesDir = path.join(REPO_ROOT, 'processes');
  let mockPath = null;

  if (fs.existsSync(processesDir)) {
    const processes = fs.readdirSync(processesDir);
    for (const p of processes) {
      const candidate = path.join(processesDir, p, '04_development', 'mocks', mockFilename);
      if (fs.existsSync(candidate)) {
        mockPath = candidate;
        break;
      }
    }
  }

  if (mockPath) {
    const mockContent = fs.readFileSync(mockPath, 'utf8');
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(mockContent);
  } else {
    // Odpowiedź domyślna w razie braku dedykowanego pliku
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({
      mock_default: true,
      url: req.url,
      method: req.method,
      timestamp: new Date().toISOString()
    }));
  }
});

server.listen(PORT, () => {
  console.log(`[MOCK SERVER] Uruchomiono na porcie ${PORT} (http://localhost:${PORT})`);
});

