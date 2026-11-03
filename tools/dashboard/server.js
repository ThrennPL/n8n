const http = require('http');
const fs = require('fs');
const path = require('path');
const { Pool } = require('pg');

// Automatyczne ładowanie pliku .env (brak zewnętrznych zależności)
function loadEnv() {
  const envCandidates = [
    path.resolve(__dirname, '../../.env'),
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

const PORT = process.env.PORT || 8080;
const LM_STUDIO_URL = process.env.LM_STUDIO_URL || 'http://localhost:1234';

if (!process.env.PG_PASSWORD) {
  console.warn('[OSTRZEŻENIE] Zmienna PG_PASSWORD nie jest ustawiona! Upewnij się, że plik .env istnieje w głównym katalogu repozytorium.');
}

const pool = new Pool({
  host: process.env.PG_HOST || 'localhost',
  port: parseInt(process.env.PG_PORT || '5432'),
  database: process.env.PG_DATABASE || 'deals_radar',
  user: process.env.PG_USER || 'n8n_deals',
  password: process.env.PG_PASSWORD || '',
  max: 10
});

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', chunk => { body += chunk; });
    req.on('end', () => {
      try {
        resolve(body ? JSON.parse(body) : {});
      } catch (e) {
        reject(e);
      }
    });
    req.on('error', reject);
  });
}

function normalizeUrl(rawUrl) {
  if (!rawUrl) return '';
  try {
    const parsed = new URL(rawUrl.trim());
    parsed.protocol = 'https:';
    parsed.hash = '';
    const trackingParams = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content', 'ref', 'aff_id', 'fbclid', 'gclid'];
    trackingParams.forEach(p => parsed.searchParams.delete(p));
    let clean = parsed.toString().toLowerCase();
    if (clean.endsWith('/')) clean = clean.slice(0, -1);
    return clean;
  } catch (e) {
    return rawUrl.trim().toLowerCase();
  }
}

function detectSource(url) {
  if (!url) return 'unknown';
  if (url.includes('pepper.pl')) return 'pepper';
  if (url.includes('mydealz.de')) return 'mydealz';
  if (url.includes('hotukdeals.com')) return 'hotukdeals';
  if (url.includes('reddit.com')) return 'reddit';
  return 'other';
}

async function evaluateDealWithLLM(deal) {
  const rawPayload = typeof deal.raw_payload === 'string' ? JSON.parse(deal.raw_payload) : (deal.raw_payload || {});
  const description = (rawPayload.description || rawPayload.selftext || '').slice(0, 3000);
  
  const systemPrompt = `Jesteś rygorystycznym analitykiem okazji zakupowych dla radaru technologicznego (Deals Radar).
Twój cel: wyłapywanie wartościowych okazji z branży TECH/AI oraz autentycznych, spektakularnych błędów cenowych (price error) na dowolny asortyment.

KATEGORYZACJA DOMENOWA (pole "category"):
1. "ai_services" (Target Core): Subskrypcje AI (ChatGPT, Claude, Perplexity), kredyty chmurowe/API (OpenAI, AWS, GCP), narzędzia programistyczne.
2. "hardware_it" (Target Core): Komponenty PC (GPU, CPU, RAM, SSD), laptopy, komputery, monitory, peryferia, sprzęt sieciowy.
3. "gaming" (Target Core): Konsole (PS5, Xbox, Nintendo Switch, Steam Deck), gry wideo, akcesoria gamingowe.
4. "electronics_rtv" (Tylko błędy cenowe): Smartfony, smartwatche, telewizory, sprzęt audio (słuchawki, soundbary).
5. "appliances_agd" (Tylko błędy cenowe): Ekspresy do kawy, roboty sprzątające, małe i duże AGD.
6. "other" (Tylko błędy cenowe): Pozostały asortyment (odzież, obuwie, żywność, narzędzia warsztatowe, zabawki itp.).

ZASADY PUNKTACJI DEAL_SCORE (1-100) I TYPU:
- DLA KATEGORII "electronics_rtv", "appliances_agd", "other":
  - WYŁĄCZNIE ewidentne błędy cenowe (price_error, obniżka >75-90% lub cena bliska 0 zł z powodu pomyłki sklepu) otrzymują deal_score >= 80 oraz is_price_error = true.
  - ZWYKŁE PROMOCJE (np. rabat 10-50% na telewizor, lodówkę czy buty) to ZAWSZE deal_score: 1-5 oraz deal_type: "irrelevant".
- DLA KATEGORII CORE ("ai_services", "hardware_it", "gaming"):
  - 80-100: Rewelacyjna okazja (>50% rabatu, długoterminowe pakiety >6 mies., oficjalne partnerstwa tier-1 lub błąd cenowy).
  - 50-79: Dobra, solidna przecena handlowa na pożądany sprzęt lub narzędzia cyfrowe.
  - 1-49: Słaba oferta, przestarzały sprzęt, mały rabat.

Zwróć WYŁĄCZNIE obiekt JSON w formacie:
{
  "category": "ai_services" | "hardware_it" | "gaming" | "electronics_rtv" | "appliances_agd" | "other",
  "deal_score": number,
  "deal_type": "price_error" | "hardware_discount" | "cloud_credit" | "bundle" | "partnership" | "irrelevant" | "other",
  "is_price_error": boolean,
  "sentiment": "positive" | "neutral" | "negative",
  "summary_pl": "zwięzłe, merytoryczne podsumowanie po polsku (1-2 zdania)",
  "key_factors": ["czynnik 1", "czynnik 2"],
  "estimated_risk": "low" | "medium" | "high"
}`;

  const userPrompt = `Przeanalizuj ofertę:\nŹródło: ${deal.source}\nTytuł: ${deal.title}\nOpis:\n${description}`;

  const res = await fetch(`${LM_STUDIO_URL}/v1/chat/completions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: 'qwen2.5-7b-instruct-1m',
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt }
      ],
      temperature: 0.0
    }),
    signal: AbortSignal.timeout(90000)
  });

  if (!res.ok) {
    throw new Error(`LM Studio HTTP ${res.status}: ${res.statusText}`);
  }

  const jsonRes = await res.json();
  const rawContent = jsonRes.choices[0].message.content;
  
  let extracted = null;
  try {
    const jsonMatch = rawContent.match(/\{[\s\S]*\}/);
    const cleanJson = jsonMatch ? jsonMatch[0] : rawContent.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();
    extracted = JSON.parse(cleanJson);
  } catch (err) {
    extracted = {
      category: 'other',
      deal_score: 50,
      deal_type: 'other',
      sentiment: 'neutral',
      summary_pl: 'Błąd automatycznego parsowania odpowiedzi AI.',
      key_factors: ['Wymagana ręczna weryfikacja'],
      is_price_error: false,
      estimated_risk: 'medium'
    };
  }

  let score = Math.max(1, Math.min(100, parseInt(extracted.deal_score) || 50));
  let dealType = extracted.deal_type || 'other';

  // Guardrail programistyczny: dla kategorii RTV, AGD i other wymagany jest is_price_error
  const offTopicCategories = ['electronics_rtv', 'appliances_agd', 'other', 'off_topic'];
  if (offTopicCategories.includes(extracted.category) && !extracted.is_price_error) {
    score = 1;
    dealType = 'irrelevant';
  }

  await pool.query(
    `UPDATE deals SET deal_score = $1, deal_type = $2, extracted_data = $3, status = 'EVALUATED', evaluated_at = NOW() WHERE id = $4`,
    [score, dealType, JSON.stringify(extracted), deal.id]
  );

  return { id: deal.id, deal_score: score, deal_type: dealType, extracted_data: extracted };
}

function parseRssItems(xmlText) {
  const items = [];
  const itemRegex = /<item[\s\S]*?<\/item>/gi;
  const matches = xmlText.match(itemRegex) || [];

  for (const m of matches) {
    const titleMatch = m.match(/<title>(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?<\/title>/i);
    const linkMatch = m.match(/<link>(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?<\/link>/i);
    const descMatch = m.match(/<description>(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?<\/description>/i);
    const dateMatch = m.match(/<pubDate>([\s\S]*?)<\/pubDate>/i);

    if (titleMatch && linkMatch) {
      items.push({
        title: titleMatch[1].trim(),
        link: linkMatch[1].trim(),
        description: descMatch ? descMatch[1].replace(/<[^>]+>/g, '').trim() : '',
        pubDate: dateMatch ? dateMatch[1].trim() : ''
      });
    }
  }
  return items;
}

const server = http.createServer(async (req, res) => {
  const parsedUrl = new URL(req.url, `http://${req.headers.host}`);
  const pathname = parsedUrl.pathname;
  const method = req.method;

  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return;
  }

  try {
    // 1. STATYSTYKI
    if (method === 'GET' && pathname === '/api/stats') {
      const q = `
        SELECT 
          count(*) as total,
          count(*) FILTER (WHERE status = 'NEW') as new,
          count(*) FILTER (WHERE status = 'EVALUATED') as evaluated,
          count(*) FILTER (WHERE status = 'NOTIFIED') as notified,
          count(*) FILTER (WHERE status = 'NOTIFIED' AND telegram_sent = true) as telegram_notified,
          count(*) FILTER (WHERE status = 'NOTIFIED' AND (telegram_sent = false OR telegram_sent IS NULL)) as planka_notified,
          count(*) FILTER (WHERE status = 'IGNORED') as ignored
        FROM deals;
      `;
      const result = await pool.query(q);
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify(result.rows[0]));
      return;
    }

    // 2. LISTA OFERT ZE STRONICOWANIEM, WYSZUKIWANIEM I SORTOWANIEM
    if (method === 'GET' && pathname === '/api/deals') {
      const status = parsedUrl.searchParams.get('status');
      const source = parsedUrl.searchParams.get('source');
      const minScore = parsedUrl.searchParams.get('min_score');
      const search = parsedUrl.searchParams.get('search');
      const timeRange = parsedUrl.searchParams.get('time_range');
      const category = parsedUrl.searchParams.get('category');
      
      const page = Math.max(1, parseInt(parsedUrl.searchParams.get('page') || '1'));
      const limit = Math.max(1, Math.min(100, parseInt(parsedUrl.searchParams.get('limit') || '25')));
      const offset = (page - 1) * limit;

      let sortBy = 'id';
      const sortParam = parsedUrl.searchParams.get('sort_by');
      if (sortParam === 'score') sortBy = 'deal_score';
      if (sortParam === 'date' || sortParam === 'created_at') sortBy = 'created_at';
      
      const sortOrder = parsedUrl.searchParams.get('sort_order') === 'asc' ? 'ASC' : 'DESC';

      const conditions = [];
      const values = [];

      if (status) {
        if (status === 'NOTIFIED_TG') {
          conditions.push(`status = 'NOTIFIED' AND telegram_sent = true`);
        } else if (status === 'NOTIFIED_PL') {
          conditions.push(`status = 'NOTIFIED' AND (telegram_sent = false OR telegram_sent IS NULL)`);
        } else {
          values.push(status);
          conditions.push(`status = $${values.length}`);
        }
      }
      if (source) {
        values.push(source);
        conditions.push(`source = $${values.length}`);
      }
      if (category) {
        values.push(category);
        conditions.push(`extracted_data->>'category' = $${values.length}`);
      }
      if (timeRange === '24h') {
        conditions.push(`created_at >= NOW() - INTERVAL '24 hours'`);
      } else if (timeRange === '3d') {
        conditions.push(`created_at >= NOW() - INTERVAL '3 days'`);
      } else if (timeRange === '7d') {
        conditions.push(`created_at >= NOW() - INTERVAL '7 days'`);
      }
      if (minScore) {
        values.push(parseInt(minScore));
        conditions.push(`deal_score >= $${values.length}`);
      }
      if (search && search.trim()) {
        values.push(`%${search.trim()}%`);
        conditions.push(`title ILIKE $${values.length}`);
      }

      const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
      
      // Zapytanie zliczające
      const countRes = await pool.query(`SELECT count(*) as total FROM deals ${whereClause}`, values);
      const total = parseInt(countRes.rows[0].total);
      const totalPages = Math.ceil(total / limit) || 1;

      // Zapytanie o dane z LIMIT i OFFSET
      const dataValues = [...values, limit, offset];
      const q = `
        SELECT id, source, title, url, status, deal_score, deal_type, extracted_data, created_at, evaluated_at, telegram_sent 
        FROM deals 
        ${whereClause} 
        ORDER BY ${sortBy} ${sortOrder} NULLS LAST, id DESC
        LIMIT $${dataValues.length - 1} OFFSET $${dataValues.length};
      `;

      const result = await pool.query(q, dataValues);
      
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({
        data: result.rows,
        pagination: {
          total,
          page,
          limit,
          totalPages
        }
      }));
      return;
    }

    // 3. NATYCHMIASTOWA INGESTIA
    if (method === 'POST' && pathname === '/api/actions/ingest') {
      const sources = [
        { url: 'https://www.pepper.pl/rss/nowe' },
        { url: 'https://www.mydealz.de/rss' },
        { url: 'https://www.hotukdeals.com/rss' },
        { url: 'https://www.reddit.com/r/buildapcsales/new.rss' }
      ];

      const browserHeaders = {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36'
      };

      let totalInserted = 0;

      for (const s of sources) {
        try {
          const fetchRes = await fetch(s.url, { headers: browserHeaders, signal: AbortSignal.timeout(10000) });
          if (!fetchRes.ok) continue;
          const xmlText = await fetchRes.text();
          const items = parseRssItems(xmlText);

          for (const item of items) {
            const canonUrl = normalizeUrl(item.link);
            if (!canonUrl) continue;
            const srcName = detectSource(canonUrl);

            const insertRes = await pool.query(`
              INSERT INTO deals (canonical_url_hash, source, title, url, raw_payload, status)
              VALUES (encode(sha256($1::bytea), 'hex'), $2, $3, $1, $4, 'NEW')
              ON CONFLICT (canonical_url_hash) DO NOTHING
              RETURNING id;
            `, [canonUrl, srcName, item.title, JSON.stringify(item)]);

            if (insertRes.rowCount > 0) {
              totalInserted++;
            }
          }
        } catch (e) {
          console.error(`Błąd pobierania ${s.url}:`, e.message);
        }
      }

      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ success: true, inserted: totalInserted }));
      return;
    }

    // 4. OCENA JEDNEJ OFERTY PRZEZ LM STUDIO
    if (method === 'POST' && pathname.startsWith('/api/actions/evaluate/')) {
      const id = parseInt(pathname.split('/').pop());
      const dealRes = await pool.query('SELECT * FROM deals WHERE id = $1', [id]);
      if (dealRes.rows.length === 0) {
        res.writeHead(404, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'Nie znaleziono oferty' }));
        return;
      }

      const evalResult = await evaluateDealWithLLM(dealRes.rows[0]);
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify(evalResult));
      return;
    }

    // 5. MASOWA OCENA WYBRANYCH ID
    if (method === 'POST' && pathname === '/api/actions/bulk-evaluate') {
      const body = await readJsonBody(req);
      const ids = Array.isArray(body.ids) ? body.ids : [];
      
      let processed = 0;
      for (const id of ids) {
        try {
          const dealRes = await pool.query('SELECT * FROM deals WHERE id = $1', [id]);
          if (dealRes.rows.length > 0) {
            await evaluateDealWithLLM(dealRes.rows[0]);
            processed++;
          }
        } catch (e) {
          console.error(`Błąd bulk eval dla ID ${id}:`, e.message);
        }
      }

      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ success: true, processed }));
      return;
    }

    // 6. MASOWA ZMIANA STATUSU (np. IGNORED / NEW)
    if (method === 'POST' && pathname === '/api/actions/bulk-status') {
      const body = await readJsonBody(req);
      const ids = Array.isArray(body.ids) ? body.ids : [];
      const newStatus = body.status || 'IGNORED';

      if (ids.length > 0) {
        await pool.query('UPDATE deals SET status = $1 WHERE id = ANY($2)', [newStatus, ids]);
      }

      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ success: true, count: ids.length, status: newStatus }));
      return;
    }

    // 7. OCENA PARTII KOLEJNYCH 10 NOWYCH OFERT (Najnowsze najpierw)
    if (method === 'POST' && pathname === '/api/actions/evaluate-batch') {
      const dealsRes = await pool.query("SELECT * FROM deals WHERE status = 'NEW' ORDER BY created_at DESC LIMIT 10");
      let count = 0;
      for (const d of dealsRes.rows) {
        try {
          await evaluateDealWithLLM(d);
          count++;
        } catch (e) {
          console.error(`Błąd oceny oferty #${d.id}:`, e.message);
        }
      }

      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ success: true, processed: count }));
      return;
    }

    // 8. WYZWOLENIE ROUTERA POWIADOMIEŃ W N8N (WORKFLOW C)
    if (method === 'POST' && pathname === '/api/actions/route') {
      let n8nMsg = 'Triggered';
      try {
        const n8nRes = await fetch('http://127.0.0.1:5678/webhook/trigger-router', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({})
        });
        const n8nData = await n8nRes.json();
        n8nMsg = n8nData.message || 'OK';
      } catch (err) {
        console.error('Błąd wywołania routera n8n:', err.message);
      }

      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ success: true, message: n8nMsg }));
      return;
    }

    // 9. WYZWOLENIE WORKFLOW D (QUEUE DRAINER)
    if (method === 'POST' && pathname === '/api/actions/drain-queue') {
      let n8nMsg = 'Triggered';
      try {
        const n8nRes = await fetch('http://127.0.0.1:5678/webhook/trigger-drainer', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({})
        });
        const n8nData = await n8nRes.json();
        n8nMsg = n8nData.message || 'Workflow was started';
      } catch (err) {
        console.error('Błąd wywołania drainera n8n:', err.message);
      }

      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ success: true, message: n8nMsg }));
      return;
    }

    // 10. POBRANIE STATYSTYK KOLEJKI
    if (method === 'GET' && pathname === '/api/queue-stats') {
      const statsRes = await pool.query(`
        SELECT status, count(*)::int as count 
        FROM deals 
        GROUP BY status;
      `);
      const counts = { NEW: 0, EVALUATED: 0, NOTIFIED: 0, IGNORED: 0 };
      for (const row of statsRes.rows) {
        counts[row.status] = row.count;
      }
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify(counts));
      return;
    }

    // 11. SERWOWANIE PLIKÓW STATYCZNYCH
    let filePath = path.join(__dirname, 'public', pathname === '/' ? 'index.html' : pathname);
    if (!fs.existsSync(filePath)) {
      filePath = path.join(__dirname, 'public', 'index.html');
    }

    const ext = path.extname(filePath);
    const contentTypeMap = {
      '.html': 'text/html; charset=utf-8',
      '.css': 'text/css',
      '.js': 'application/javascript',
      '.json': 'application/json',
      '.png': 'image/png'
    };

    const content = fs.readFileSync(filePath);
    res.writeHead(200, { 'Content-Type': contentTypeMap[ext] || 'text/plain' });
    res.end(content);

  } catch (error) {
    console.error('Server error:', error);
    res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({ error: error.message }));
  }
});

async function initDbSettings() {
  try {
    await pool.query(`
      ALTER TABLE deals ADD COLUMN IF NOT EXISTS telegram_sent BOOLEAN DEFAULT FALSE;
      CREATE TABLE IF NOT EXISTS system_settings (
        key VARCHAR(50) PRIMARY KEY,
        value TEXT
      );
    `);
    if (process.env.TELEGRAM_CHAT_ID) {
      await pool.query(`
        INSERT INTO system_settings (key, value)
        VALUES ('TELEGRAM_CHAT_ID', $1)
        ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value;
      `, [process.env.TELEGRAM_CHAT_ID]);
      console.log(`[INIT] Zsynchronizowano TELEGRAM_CHAT_ID (${process.env.TELEGRAM_CHAT_ID}) z system_settings.`);
    }
  } catch (err) {
    console.warn('[WARN] Nie udało się zainicjalizować system_settings:', err.message);
  }
}

server.listen(PORT, async () => {
  await initDbSettings();
  console.log(`==========================================================`);
  console.log(` [DEALS RADAR DASHBOARD] Serwer aktywny na http://localhost:${PORT}`);
  console.log(`==========================================================`);
});
