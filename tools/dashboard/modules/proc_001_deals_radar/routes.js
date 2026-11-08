/**
 * Moduł API: proc_001_deals_radar
 * Odpowiada za integrację z PostgreSQL (deals_radar), LM Studio oraz webhookami n8n.
 */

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
  if (url.includes('lowcygier.pl')) return 'lowcy_gier';
  if (url.includes('pepper.pl/grupa/gry')) return 'pepper_gry';
  if (url.includes('pepper.pl/grupa/elektronika')) return 'pepper_elektronika';
  if (url.includes('pepper.pl/grupa/komputery')) return 'pepper_komputery';
  if (url.includes('pepper.pl/grupa/oprogramowanie')) return 'pepper_software';
  if (url.includes('pepper.pl')) return 'pepper';
  if (url.includes('mydealz.de')) return 'mydealz_elektronik';
  if (url.includes('reddit.com/r/buildapcsales')) return 'reddit_buildapcsales';
  if (url.includes('reddit.com/r/homelabsales')) return 'reddit_homelabsales';
  if (url.includes('reddit.com')) return 'reddit';
  if (url.includes('producthunt.com')) return 'producthunt_tech';
  if (url.includes('ycombinator.com')) return 'hackernews_show';
  return 'other';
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

const DEFAULT_CATEGORIES = [
  { id: 'ai_services', label: 'Usługi & Modele AI', icon: '🤖', color: 'purple', min_score: 80, telegram_enabled: true, is_system: true, description: 'Subskrypcje LLM, kredyty chmurowe API, asystenci kodowania' },
  { id: 'hardware_it', label: 'Sprzęt & Komponenty IT', icon: '💻', color: 'blue', min_score: 95, telegram_enabled: true, is_system: true, description: 'GPU, CPU, RAM, dyski SSD/NVMe, laptopy, monitory' },
  { id: 'gaming', label: 'Gry & Konsole', icon: '🎮', color: 'pink', min_score: 85, telegram_enabled: true, is_system: true, description: 'Konsole, pady, gry cyfrowe (Steam, GOG, Epic)' },
  { id: 'electronics_rtv', label: 'Elektronika & RTV', icon: '📺', color: 'amber', min_score: 85, telegram_enabled: false, is_system: true, description: 'Smartfony, smartwatche, telewizory, słuchawki' },
  { id: 'appliances_agd', label: 'Sprzęt Domowy / AGD', icon: '☕', color: 'orange', min_score: 85, telegram_enabled: false, is_system: true, description: 'Ekspresy do kawy, roboty sprzątające, sprzęt domowy' },
  { id: 'other', label: 'Pozostałe / Inne', icon: '📦', color: 'slate', min_score: 90, telegram_enabled: false, is_system: true, description: 'Odzież, akcesoria, dom, pozostały asortyment' }
];

const DEFAULT_FEEDS = [
  { id: 'pepper_elektronika', name: 'Pepper Elektronika', region: 'Polska (PLN)', url: 'https://www.pepper.pl/rss/grupa/elektronika', icon: '📱', interval_minutes: 15, group: 'fast', enabled: true },
  { id: 'pepper_komputery', name: 'Pepper Komputery', region: 'Polska (PLN)', url: 'https://www.pepper.pl/rss/grupa/komputery', icon: '💻', interval_minutes: 15, group: 'fast', enabled: true },
  { id: 'pepper_software', name: 'Pepper Oprogramowanie', region: 'Polska (PLN)', url: 'https://www.pepper.pl/rss/grupa/oprogramowanie', icon: '📦', interval_minutes: 15, group: 'fast', enabled: true },
  { id: 'mydealz_elektronik', name: 'MyDealz Elektronik', region: 'Niemcy (EUR)', url: 'https://www.mydealz.de/rss/gruppe/elektronik', icon: '🇩🇪', interval_minutes: 15, group: 'fast', enabled: true },
  { id: 'reddit_buildapcsales', name: 'Reddit r/buildapcsales', region: 'Global / USA (USD)', url: 'https://www.reddit.com/r/buildapcsales/new.rss', icon: '👾', interval_minutes: 15, group: 'fast', enabled: true },
  { id: 'reddit_homelabsales', name: 'Reddit r/homelabsales', region: 'Global / Homelab', url: 'https://www.reddit.com/r/homelabsales/new.rss', icon: '🖥️', interval_minutes: 60, group: 'slow', enabled: true },
  { id: 'producthunt_tech', name: 'Product Hunt Tech', region: 'Global (AI / SaaS)', url: 'https://www.producthunt.com/feed', icon: '🚀', interval_minutes: 60, group: 'slow', enabled: true },
  { id: 'hackernews_show', name: 'Hacker News Show HN', region: 'Global (Dev / Cloud)', url: 'https://news.ycombinator.com/showrss', icon: '🔶', interval_minutes: 60, group: 'slow', enabled: true },
  { id: 'lowcy_gier', name: 'Łowcy Gier', region: 'Polska (PLN)', url: 'https://lowcygier.pl/feed/', icon: '🎮', interval_minutes: 15, group: 'fast', enabled: true },
  { id: 'pepper_gry', name: 'Pepper Gry', region: 'Polska (PLN)', url: 'https://www.pepper.pl/rss/grupa/gry', icon: '🎲', interval_minutes: 15, group: 'fast', enabled: true }
];

function buildDynamicSystemPrompt(categories = []) {
  let catLines = '';
  let enumValues = '';

  if (Array.isArray(categories) && categories.length > 0) {
    catLines = categories.map((cat, idx) => {
      const desc = (cat.description || cat.label || '').slice(0, 300);
      return `${idx + 1}. "${cat.id}" (${cat.label}):\n   - ZAKRES / ASORTYMENT: ${desc}`;
    }).join('\n');
    enumValues = categories.map(c => `"${c.id}"`).join(' | ');
  } else {
    catLines = `1. "ai_services" (Usługi & Modele AI): Subskrypcje LLM, kredyty chmurowe API, asystenci kodowania.\n2. "hardware_it" (Sprzęt & Komponenty IT): GPU, CPU, RAM, dyski SSD/NVMe, laptopy, monitory.\n3. "gaming" (Gry & Konsole): Konsole, pady, gry cyfrowe (Steam, GOG, Epic).\n4. "electronics_rtv" (Elektronika & RTV): Smartfony, smartwatche, telewizory, słuchawki.\n5. "appliances_agd" (Sprzęt Domowy / AGD): Ekspresy do kawy, roboty sprzątające, sprzęt domowy.\n6. "other" (Pozostałe / Inne): Pozostały asortyment.`;
    enumValues = `"ai_services" | "hardware_it" | "gaming" | "electronics_rtv" | "appliances_agd" | "other"`;
  }

  return `Jesteś rygorystycznym analitykiem okazji zakupowych dla radaru technologicznego (Deals Radar).
Twój cel: wyłapywanie wartościowych okazji oraz autentycznych, spektakularnych błędów cenowych (price error) na dowolny asortyment.

RYGORYSTYCZNA KATEGORYZACJA DOMENOWA (pole "category"):
Przypisz ofertę do DOKŁADNIE JEDNEJ z poniższych kategorii, bazując na jej asortymencie:
${catLines}

ZASADY PUNKTACJI DEAL_SCORE (1-100) I TYPU:
- KATEGORIE DOCELOWE / AKTYWNE (np. usługi AI, sprzęt IT, gaming, narzędzia, odzież, żywność itp.):
  - 80-100: Rewelacyjna okazja (>40-50% realnego rabatu, darmowy dostęp długoterminowy, błąd cenowy lub spektakularna oferta).
  - 50-79: Dobra, solidna przecena handlowa na wartościowy asortyment.
  - 1-49: Słaba oferta, przestarzały sprzęt/towar, znikomy rabat lub spam.
- SPEKTAKULARNE BŁĘDY CENOWE (price_error na dowolny asortyment):
  - Ewidentne pomyłki sklepu (obniżka >80% lub cena bliska 0 zł) otrzymują deal_score >= 80 oraz is_price_error = true.
- KATEGORIE OGÓLNE OGRANICZONE DO BŁĘDÓW CENOWYCH ("electronics_rtv", "appliances_agd", "other"):
  - Zwykłe promocje (rabat 10-40% na pralkę, telewizor czy hotel) to ZAWSZE deal_score: 1-5 oraz deal_type: "irrelevant".

EKSTRAKCJA DANYCH TRANSAKCYJNYCH:
- promo_price: Wykryta cena promocyjna z walutą (np. "219 zł", "£11.49", "0 zł") lub null.
- regular_price: Wykryta cena wyjściowa/przekreślona lub rynkowa (np. "399 zł") lub null.
- discount_pct: Obliczona lub podana wartość % rabatu (liczba całkowita 0-100) lub null.
- coupon_code: Wykryty kod rabatowy do wpisania w koszyku (np. "BLACKWEEK") lub null jeśli brak.
- merchant: Wykryty sklep/platforma (np. "Allegro", "Amazon", "AliExpress", "Humble Bundle") lub null.
- requirements: Lista warunków koniecznych (np. ["Wymaga Allegro Smart", "Start o 19:00", "Tylko dla nowych"]) lub [].
- verdict_rationale: 1 zwięzłe zdanie uzasadniające przyznany score i typ.

Zwróć WYŁĄCZNIE poprawny obiekt JSON:
{
  "category": ${enumValues},
  "deal_score": number,
  "deal_type": "price_error" | "hardware_discount" | "cloud_credit" | "bundle" | "partnership" | "irrelevant" | "other",
  "is_price_error": boolean,
  "sentiment": "positive" | "neutral" | "negative",
  "summary_pl": "zwięzłe, merytoryczne podsumowanie po polsku (1-2 zdania)",
  "key_factors": ["czynnik 1", "czynnik 2"],
  "estimated_risk": "low" | "medium" | "high",
  "promo_price": string | null,
  "regular_price": string | null,
  "discount_pct": number | null,
  "coupon_code": string | null,
  "merchant": string | null,
  "requirements": string[],
  "verdict_rationale": "krótkie uzasadnienie decyzji modelu"
}`;
}

async function evaluateDealWithLLM(deal, pool, lmStudioUrl) {
  const rawPayload = typeof deal.raw_payload === 'string' ? JSON.parse(deal.raw_payload) : (deal.raw_payload || {});
  const description = (rawPayload.description || rawPayload.selftext || '').slice(0, 3000);
  
  // Pobierz dynamiczną konfigurację kategorii z PostgreSQL
  let categories = [];
  try {
    const catRes = await pool.query("SELECT value FROM system_settings WHERE key = 'CATEGORIES_CONFIG'");
    if (catRes.rows.length > 0 && catRes.rows[0].value) {
      categories = JSON.parse(catRes.rows[0].value);
    }
  } catch (err) {
    console.warn('[Evaluate] Błąd wczytywania CATEGORIES_CONFIG:', err.message);
  }

  const systemPrompt = buildDynamicSystemPrompt(categories);
  const userPrompt = `Przeanalizuj ofertę:\nŹródło: ${deal.source}\nTytuł: ${deal.title}\nOpis:\n${description}`;

  const res = await fetch(`${lmStudioUrl}/v1/chat/completions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: process.env.LM_STUDIO_MODEL || 'google/gemma-4-e4b',
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt }
      ],
      temperature: 0.0
    }),
    signal: AbortSignal.timeout(120000)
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
    extracted.promo_price = extracted.promo_price || null;
    extracted.regular_price = extracted.regular_price || null;
    extracted.discount_pct = (typeof extracted.discount_pct === 'number' && !isNaN(extracted.discount_pct)) ? Math.round(extracted.discount_pct) : null;
    extracted.coupon_code = extracted.coupon_code || null;
    extracted.merchant = extracted.merchant || null;
    extracted.requirements = Array.isArray(extracted.requirements) ? extracted.requirements : [];
    extracted.verdict_rationale = extracted.verdict_rationale || '';
  } catch (err) {
    extracted = {
      category: 'error',
      deal_score: 0,
      deal_type: 'eval_error',
      sentiment: 'neutral',
      summary_pl: 'Błąd automatycznej oceny LLM - wymagana ponowna analiza.',
      key_factors: ['Wymagana ponowna ocena / Błąd modelu: ' + (err.message || 'Parser error')],
      is_price_error: false,
      estimated_risk: 'high',
      eval_error: true,
      promo_price: null,
      regular_price: null,
      discount_pct: null,
      coupon_code: null,
      merchant: null,
      requirements: [],
      verdict_rationale: 'Błąd parsowania lub timeout modelu LLM'
    };
  }

  const isEvalError = extracted.eval_error || extracted.deal_type === 'eval_error';
  let score = isEvalError ? 0 : Math.max(1, Math.min(100, parseInt(extracted.deal_score) || 50));
  let dealType = isEvalError ? 'eval_error' : (extracted.deal_type || 'other');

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

module.exports = async function register(router, context) {
  const { pool, env } = context;
  const n8nBaseUrl = env.N8N_BASE_URL || 'http://localhost:5678';
  const lmStudioUrl = env.LM_STUDIO_URL || 'http://localhost:1234';

  // Inicjalizacja kolumn i tabel jeśli nie istnieją
  try {
    await pool.query(`
      ALTER TABLE deals ADD COLUMN IF NOT EXISTS telegram_sent BOOLEAN DEFAULT FALSE;
      CREATE TABLE IF NOT EXISTS system_settings (
        key VARCHAR(50) PRIMARY KEY,
        value TEXT
      );
    `);
    if (env.TELEGRAM_CHAT_ID) {
      await pool.query(`
        INSERT INTO system_settings (key, value)
        VALUES ('TELEGRAM_CHAT_ID', $1)
        ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value;
      `, [env.TELEGRAM_CHAT_ID]);
    }
  } catch (err) {
    console.warn('[WARN] [proc_001_deals_radar] Inicjalizacja system_settings:', err.message);
  }

  // Funkcja pomocnicza rejestrująca trasę modularną oraz alias kompatybilności wstecznej
  function mapRoute(method, relativePath, handler) {
    const fullPath = `/api/proc_001_deals_radar${relativePath}`;
    const aliasPath = `/api${relativePath}`;
    router.add(method, fullPath, handler);
    router.add(method, aliasPath, handler);
  }

  async function getCategoriesConfig() {
    try {
      const res = await pool.query("SELECT value FROM system_settings WHERE key = 'CATEGORIES_CONFIG'");
      if (res.rows.length > 0 && res.rows[0].value) {
        return JSON.parse(res.rows[0].value);
      }
    } catch (e) {
      // fallback
    }
    return DEFAULT_CATEGORIES;
  }

  async function getFeedsConfig() {
    try {
      const res = await pool.query("SELECT value FROM system_settings WHERE key = 'FEEDS_CONFIG'");
      if (res.rows.length > 0 && res.rows[0].value) {
        return JSON.parse(res.rows[0].value);
      }
    } catch (e) {
      // fallback
    }
    return DEFAULT_FEEDS;
  }

  // 1. STATYSTYKI
  mapRoute('GET', '/stats', async (req, res) => {
    const q = `
      SELECT 
        count(*) as total,
        count(*) FILTER (WHERE status = 'NEW') as new,
        count(*) FILTER (WHERE status = 'EVALUATED') as evaluated,
        count(*) FILTER (WHERE status = 'NOTIFIED') as notified,
        count(*) FILTER (WHERE status = 'NOTIFIED' AND telegram_sent = true) as telegram_notified,
        count(*) FILTER (WHERE status = 'NOTIFIED' AND (telegram_sent = false OR telegram_sent IS NULL)) as digest_notified,
        count(*) FILTER (WHERE status = 'NOTIFIED' AND (telegram_sent = false OR telegram_sent IS NULL)) as planka_notified,
        count(*) FILTER (WHERE status = 'IGNORED') as ignored,
        count(*) FILTER (WHERE deal_type = 'eval_error' OR extracted_data->>'eval_error' = 'true' OR extracted_data->'key_factors' ? 'Parser fallback triggered' OR extracted_data->>'summary_pl' LIKE '%Błąd automatycznej oceny%') as eval_errors
      FROM deals;
    `;
    const result = await pool.query(q);
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify(result.rows[0]));
  });

  // 2. STATYSTYKI KOLEJKI (Dla Kafelka w Hubie)
  mapRoute('GET', '/queue-stats', async (req, res) => {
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
  });

  // 3. LISTA OFERT ZE STRONICOWANIEM, WYSZUKIWANIEM I SORTOWANIEM
  mapRoute('GET', '/deals', async (req, res) => {
    const parsedUrl = new URL(req.url, `http://${req.headers.host}`);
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
      if (status === 'EVAL_ERROR') {
        conditions.push(`(deal_type = 'eval_error' OR extracted_data->>'eval_error' = 'true' OR extracted_data->'key_factors' ? 'Parser fallback triggered' OR extracted_data->>'summary_pl' LIKE '%Błąd automatycznej oceny%')`);
      } else if (status === 'NOTIFIED_TG') {
        conditions.push(`status = 'NOTIFIED' AND telegram_sent = true`);
      } else if (status === 'NOTIFIED_DIGEST' || status === 'NOTIFIED_PL') {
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
    const countRes = await pool.query(`SELECT count(*) as total FROM deals ${whereClause}`, values);
    const total = parseInt(countRes.rows[0].total);
    const totalPages = Math.ceil(total / limit) || 1;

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
      pagination: { total, page, limit, totalPages }
    }));
  });

  // 4. NATYCHMIASTOWA INGESTIA
  mapRoute('POST', '/actions/ingest', async (req, res) => {
    const configuredFeeds = await getFeedsConfig();
    const activeFeeds = configuredFeeds.filter(f => f.enabled !== false);

    const browserHeaders = {
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36'
    };

    let totalInserted = 0;
    for (const s of activeFeeds) {
      try {
        const fetchRes = await fetch(s.url, { headers: browserHeaders, signal: AbortSignal.timeout(10000) });
        if (!fetchRes.ok) continue;
        const xmlText = await fetchRes.text();
        const items = parseRssItems(xmlText);

        for (const item of items) {
          const canonUrl = normalizeUrl(item.link);
          if (!canonUrl) continue;
          const srcName = s.id || detectSource(canonUrl);

          const insertRes = await pool.query(`
            INSERT INTO deals (canonical_url_hash, source, title, url, raw_payload, status)
            VALUES (encode(sha256($1::bytea), 'hex'), $2, $3, $1, $4, 'NEW')
            ON CONFLICT (canonical_url_hash) DO NOTHING
            RETURNING id;
          `, [canonUrl, srcName, item.title, JSON.stringify(item)]);

          if (insertRes.rowCount > 0) totalInserted++;
        }
      } catch (e) {
        console.error(`Błąd pobierania ${s.url}:`, e.message);
      }
    }

    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({ success: true, inserted: totalInserted, active_sources: activeFeeds.length }));
  });

  // 5. ZLECENIE OCENY JEDNEJ OFERTY W N8N (WORKFLOW B)
  mapRoute('POST', '/actions/evaluate/:id', async (req, res, params) => {
    const id = parseInt(params.id);
    const dealRes = await pool.query('SELECT * FROM deals WHERE id = $1', [id]);
    if (dealRes.rows.length === 0) {
      res.writeHead(404, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Nie znaleziono oferty' }));
      return;
    }

    await pool.query("UPDATE deals SET status = 'NEW', deal_score = NULL, deal_type = NULL, telegram_sent = FALSE, evaluated_at = NULL WHERE id = $1", [id]);
    
    let n8nMsg = 'Workflow B started';
    try {
      const n8nRes = await fetch(`${n8nBaseUrl}/webhook/trigger-evaluator`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id })
      });
      const n8nData = await n8nRes.json();
      n8nMsg = n8nData.message || 'Workflow B started';
    } catch (err) {
      console.error('Błąd wywołania n8n Workflow B:', err.message);
    }

    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({ success: true, message: n8nMsg, deal_id: id }));
  });

  // 6. MASOWE ZLECENIE OCENY WYBRANYCH OFERT W N8N
  mapRoute('POST', '/actions/bulk-evaluate', async (req, res) => {
    const body = await readJsonBody(req);
    const ids = Array.isArray(body.ids) ? body.ids : [];
    
    if (ids.length > 0) {
      await pool.query("UPDATE deals SET status = 'NEW', deal_score = NULL, deal_type = NULL, telegram_sent = FALSE, evaluated_at = NULL WHERE id = ANY($1)", [ids]);
    }

    let n8nMsg = 'Workflow B started';
    try {
      const n8nRes = await fetch(`${n8nBaseUrl}/webhook/trigger-evaluator`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ids })
      });
      const n8nData = await n8nRes.json();
      n8nMsg = n8nData.message || 'Workflow B started';
    } catch (err) {
      console.error('Błąd wywołania n8n Workflow B:', err.message);
    }

    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({ success: true, count: ids.length, message: n8nMsg }));
  });

  // 7. MASOWA ZMIANA STATUSU
  mapRoute('POST', '/actions/bulk-status', async (req, res) => {
    const body = await readJsonBody(req);
    const ids = Array.isArray(body.ids) ? body.ids : [];
    const newStatus = body.status || 'IGNORED';

    if (ids.length > 0) {
      await pool.query('UPDATE deals SET status = $1 WHERE id = ANY($2)', [newStatus, ids]);
    }

    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({ success: true, count: ids.length, status: newStatus }));
  });

  // 8. OCENA PARTII KOLEJNYCH OFERT W N8N (WORKFLOW B)
  mapRoute('POST', '/actions/evaluate-batch', async (req, res) => {
    let n8nMsg = 'Workflow B started';
    try {
      const n8nRes = await fetch(`${n8nBaseUrl}/webhook/trigger-evaluator`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({})
      });
      const n8nData = await n8nRes.json();
      n8nMsg = n8nData.message || 'Workflow B started';
    } catch (err) {
      console.error('Błąd wywołania n8n Workflow B:', err.message);
    }

    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({ success: true, message: n8nMsg }));
  });

  // 9. WYZWOLENIE ROUTERA POWIADOMIEŃ W N8N (WORKFLOW C)
  mapRoute('POST', '/actions/route', async (req, res) => {
    let n8nMsg = 'Triggered';
    try {
      const n8nRes = await fetch(`${n8nBaseUrl}/webhook/trigger-router`, {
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
  });

  // 10. WYZWOLENIE WORKFLOW D (QUEUE DRAINER)
  mapRoute('POST', '/actions/drain-queue', async (req, res) => {
    let n8nMsg = 'Triggered';
    try {
      const n8nRes = await fetch(`${n8nBaseUrl}/webhook/trigger-drainer`, {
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
  });

  // =========================================================================
  // ETAP 2: HITL (HUMAN-IN-THE-LOOP) & AKCJE OPERATORSKIE
  // =========================================================================
  // POMOCNICZE: FORMATOWANIE WIADOMOŚCI TELEGRAM (HTML + PLAIN FALLBACK)
  // =========================================================================

  function escapeHtml(str) {
    if (!str) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  const DEAL_TYPE_LABELS = {
    price_error: 'Błąd Cenowy',
    hardware_discount: 'Przecena Sprzętowa',
    subscription_deal: 'Subskrypcja / AI',
    gaming_deal: 'Okazja Gamingowa',
    rtv_agd_deal: 'Elektronika / AGD',
    hot_deal: 'Gorąca Okazja',
    normal_deal: 'Promocja'
  };

  function formatDealType(dealType) {
    if (!dealType) return 'Promocja';
    return DEAL_TYPE_LABELS[dealType] || dealType.replace(/_/g, ' ');
  }

  function formatTelegramMessageHtml(deal, ext, categories = []) {
    const isError = Boolean(ext.is_price_error || deal.deal_type === 'price_error');
    const categoryKey = ext.category || 'other';

    const catObj = categories.find(c => c.id === categoryKey);
    const catIcon = catObj?.icon || (isError ? '🚨' : '🔥');
    const catLabel = catObj?.label ? `[${catObj.label.toUpperCase()}]` : `[${categoryKey.toUpperCase()}]`;
    const catTag = `${catIcon} ${catLabel}`;

    const header = isError ? `🚨 <b>${escapeHtml(catTag)} - PILNA ANOMALIA</b>` : `🔥 <b>${escapeHtml(catTag)}</b>`;
    const title = escapeHtml(deal.title || 'Brak tytułu');
    const summary = escapeHtml(ext.summary_pl || 'Brak szczegółowego opisu.');
    const score = deal.deal_score ?? ext.deal_score ?? 0;
    const typeLabel = escapeHtml(formatDealType(deal.deal_type));
    
    let priceLine = '';
    if (ext.promo_price) {
      priceLine = `💰 <b>Cena:</b> ${escapeHtml(ext.promo_price)}`;
      if (ext.regular_price) priceLine += ` (zamiast ${escapeHtml(ext.regular_price)})`;
      if (ext.discount_pct) priceLine += ` [ -${escapeHtml(ext.discount_pct)}% ]`;
      priceLine += '\n';
    }
    
    let couponLine = '';
    if (ext.coupon_code) {
      couponLine = `🎟️ <b>Kod:</b> <code>${escapeHtml(ext.coupon_code)}</code>\n`;
    }
    
    let merchantLine = '';
    if (ext.merchant) {
      merchantLine = `🏪 <b>Sklep:</b> ${escapeHtml(ext.merchant)}\n`;
    }

    const safeUrl = deal.url ? deal.url.replace(/"/g, '%22') : '';
    const linkLine = safeUrl ? `🔗 <b>Link:</b> <a href="${safeUrl}">${escapeHtml(deal.url)}</a>` : '';

    return `${header}\n\n<b>${title}</b>\n\n📊 <b>Score:</b> ${score}/100\n🏷️ <b>Kategoria:</b> ${escapeHtml(catTag)}\n🏷️ <b>Typ:</b> ${typeLabel}\n${priceLine}${couponLine}${merchantLine}\n📝 <b>Podsumowanie:</b>\n${summary}\n\n${linkLine}`.trim();
  }

  function formatTelegramMessagePlain(deal, ext, categories = []) {
    const isError = Boolean(ext.is_price_error || deal.deal_type === 'price_error');
    const categoryKey = ext.category || 'other';

    const catObj = categories.find(c => c.id === categoryKey);
    const catIcon = catObj?.icon || (isError ? '🚨' : '🔥');
    const catLabel = catObj?.label ? `[${catObj.label.toUpperCase()}]` : `[${categoryKey.toUpperCase()}]`;
    const catTag = `${catIcon} ${catLabel}`;

    const header = isError ? `🚨 ${catTag} - PILNA ANOMALIA` : `🔥 ${catTag}`;
    const title = deal.title || 'Brak tytułu';
    const summary = ext.summary_pl || 'Brak szczegółowego opisu.';
    const score = deal.deal_score ?? ext.deal_score ?? 0;
    const typeLabel = formatDealType(deal.deal_type);
    
    let priceLine = '';
    if (ext.promo_price) {
      priceLine = `💰 Cena: ${ext.promo_price}`;
      if (ext.regular_price) priceLine += ` (zamiast ${ext.regular_price})`;
      if (ext.discount_pct) priceLine += ` [ -${ext.discount_pct}% ]`;
      priceLine += '\n';
    }
    
    let couponLine = '';
    if (ext.coupon_code) {
      couponLine = `🎟️ Kod: ${ext.coupon_code}\n`;
    }
    
    let merchantLine = '';
    if (ext.merchant) {
      merchantLine = `🏪 Sklep: ${ext.merchant}\n`;
    }

    const linkLine = deal.url ? `🔗 Link: ${deal.url}` : '';

    return `${header}\n\n${title}\n\n📊 Score: ${score}/100\n🏷️ Kategoria: ${catTag}\n🏷️ Typ: ${typeLabel}\n${priceLine}${couponLine}${merchantLine}\n📝 Podsumowanie:\n${summary}\n\n${linkLine}`.trim();
  }

  // Wsteczna kompatybilność
  function formatTelegramMessage(deal, ext, categories = []) {
    return formatTelegramMessagePlain(deal, ext, categories);
  }

  async function getTelegramConfig() {
    let botToken = env.TELEGRAM_BOT_TOKEN || process.env.TELEGRAM_BOT_TOKEN || null;
    let chatId = env.TELEGRAM_CHAT_ID || process.env.TELEGRAM_CHAT_ID || null;

    try {
      const settingsRes = await pool.query("SELECT key, value FROM system_settings WHERE key IN ('TELEGRAM_BOT_TOKEN', 'TELEGRAM_CHAT_ID')");
      for (const r of settingsRes.rows) {
        if (r.key === 'TELEGRAM_BOT_TOKEN' && r.value) botToken = r.value;
        if (r.key === 'TELEGRAM_CHAT_ID' && r.value) chatId = r.value;
      }
    } catch (e) {
      // Ignoruj błędy jeśli tabela jeszcze nie istnieje
    }

    return { botToken, chatId };
  }

  // 11. HITL: RĘCZNA KOREKTA OCENY OFERTY (MANUAL OVERRIDE)
  const updateDealHandler = async (req, res, params) => {
    try {
      const id = parseInt(params.id);
      const body = await readJsonBody(req);

      const dealRes = await pool.query('SELECT * FROM deals WHERE id = $1', [id]);
      if (dealRes.rows.length === 0) {
        res.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ error: 'Nie znaleziono oferty o podanym ID' }));
        return;
      }

      const deal = dealRes.rows[0];
      let extracted = typeof deal.extracted_data === 'string' ? JSON.parse(deal.extracted_data) : (deal.extracted_data || {});

      if (body.deal_score !== undefined) {
        const score = Math.max(1, Math.min(100, parseInt(body.deal_score) || 1));
        deal.deal_score = score;
        extracted.deal_score = score;
      }
      if (body.category !== undefined) {
        extracted.category = body.category;
      }
      if (body.deal_type !== undefined) {
        deal.deal_type = body.deal_type;
        extracted.deal_type = body.deal_type;
      }
      if (body.is_price_error !== undefined) {
        extracted.is_price_error = Boolean(body.is_price_error);
      }
      if (body.status !== undefined) {
        deal.status = body.status;
      }
      if (body.summary_pl !== undefined) {
        extracted.summary_pl = String(body.summary_pl).trim();
      }
      if (body.promo_price !== undefined) {
        extracted.promo_price = body.promo_price ? String(body.promo_price).trim() : null;
      }
      if (body.regular_price !== undefined) {
        extracted.regular_price = body.regular_price ? String(body.regular_price).trim() : null;
      }
      if (body.discount_pct !== undefined) {
        extracted.discount_pct = (body.discount_pct !== null && body.discount_pct !== '') ? parseInt(body.discount_pct) : null;
      }
      if (body.coupon_code !== undefined) {
        extracted.coupon_code = body.coupon_code ? String(body.coupon_code).trim() : null;
      }
      if (body.merchant !== undefined) {
        extracted.merchant = body.merchant ? String(body.merchant).trim() : null;
      }
      if (body.verdict_rationale !== undefined) {
        extracted.verdict_rationale = String(body.verdict_rationale).trim();
      }

      // Oznacz flagę ręcznej korekty (HITL)
      extracted.manual_override = true;
      extracted.override_at = new Date().toISOString();

      const updateRes = await pool.query(`
        UPDATE deals 
        SET deal_score = $1, 
            deal_type = $2, 
            extracted_data = $3, 
            status = $4, 
            evaluated_at = COALESCE(evaluated_at, NOW()) 
        WHERE id = $5 
        RETURNING id, source, title, url, status, deal_score, deal_type, extracted_data, created_at, evaluated_at, telegram_sent;
      `, [deal.deal_score, deal.deal_type, JSON.stringify(extracted), deal.status, id]);

      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ 
        success: true, 
        message: 'Ocena oferty została pomyślnie zaktualizowana (HITL)', 
        deal: updateRes.rows[0] 
      }));
    } catch (err) {
      console.error('Błąd aktualizacji oferty:', err);
      res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ error: err.message }));
    }
  };

  mapRoute('PUT', '/deals/:id', updateDealHandler);
  mapRoute('POST', '/deals/:id/update', updateDealHandler);

  // 12. PODGLĄD FORMATKI ALERTU TELEGRAM
  mapRoute('GET', '/deals/:id/telegram-preview', async (req, res, params) => {
    try {
      const id = parseInt(params.id);
      const dealRes = await pool.query('SELECT * FROM deals WHERE id = $1', [id]);
      if (dealRes.rows.length === 0) {
        res.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ error: 'Nie znaleziono oferty' }));
        return;
      }
      const deal = dealRes.rows[0];
      const ext = typeof deal.extracted_data === 'string' ? JSON.parse(deal.extracted_data) : (deal.extracted_data || {});
      const categories = await getCategoriesConfig();
      const plainMessage = formatTelegramMessagePlain(deal, ext, categories);
      const htmlMessage = formatTelegramMessageHtml(deal, ext, categories);

      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ success: true, message: plainMessage, html: htmlMessage }));
    } catch (err) {
      res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ error: err.message }));
    }
  });

  // 13. WYMUSZENIE WYSYŁKI ALERTU NA TELEGRAM (FORCE PUSH Z AUTO-FALLBACKIEM)
  const notifyTelegramHandler = async (req, res, params) => {
    try {
      const id = parseInt(params.id);
      const dealRes = await pool.query('SELECT * FROM deals WHERE id = $1', [id]);
      if (dealRes.rows.length === 0) {
        res.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ error: 'Nie znaleziono oferty o podanym ID' }));
        return;
      }

      const deal = dealRes.rows[0];
      const ext = typeof deal.extracted_data === 'string' ? JSON.parse(deal.extracted_data) : (deal.extracted_data || {});
      const categories = await getCategoriesConfig();
      const htmlMessage = formatTelegramMessageHtml(deal, ext, categories);
      const plainMessage = formatTelegramMessagePlain(deal, ext, categories);

      const { botToken, chatId } = await getTelegramConfig();

      if (!botToken || !chatId) {
        res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ 
          success: false, 
          error: 'Brak skonfigurowanego tokenu Telegram (TELEGRAM_BOT_TOKEN) lub Chat ID (TELEGRAM_CHAT_ID). Skonfiguruj je w zakładce Ustawienia lub w pliku .env.',
          telegram_message: plainMessage
        }));
        return;
      }

      // Próba 1: Wysyłka sformatowanego HTML
      let tgRes = await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chat_id: chatId,
          text: htmlMessage,
          parse_mode: 'HTML',
          disable_web_page_preview: false
        }),
        signal: AbortSignal.timeout(10000)
      });

      let tgData = await tgRes.json();

      // Próba 2: Fallback na Plain Text jeśli Telegram zgłosi błąd parsowania encji
      if (!tgRes.ok || !tgData.ok) {
        console.warn('Ostrzeżenie: Telegram odrzucił format HTML (' + (tgData.description || tgRes.status) + '), próba wysyłki w trybie czystego tekstu...');
        tgRes = await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            chat_id: chatId,
            text: plainMessage,
            disable_web_page_preview: false
          }),
          signal: AbortSignal.timeout(10000)
        });
        tgData = await tgRes.json();
      }

      if (!tgRes.ok || !tgData.ok) {
        throw new Error(tgData.description || `Błąd HTTP ${tgRes.status} z API Telegrama`);
      }

      await pool.query(`
        UPDATE deals 
        SET telegram_sent = TRUE, status = 'NOTIFIED', notified_at = NOW() 
        WHERE id = $1
      `, [id]);

      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({
        success: true,
        message: 'Powiadomienie zostało pomyślnie wysłane na kanał Telegram!',
        telegram_message: plainMessage
      }));
    } catch (err) {
      console.error('Błąd wysyłki Telegram:', err);
      res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ error: 'Błąd wysyłki Telegram: ' + err.message }));
    }
  };

  mapRoute('POST', '/deals/:id/notify-telegram', notifyTelegramHandler);
  mapRoute('POST', '/actions/notify-telegram/:id', notifyTelegramHandler);

  // 14. POBIERANIE I ZAPIS USTAWIEŃ TELEGRAMA
  mapRoute('GET', '/settings', async (req, res) => {
    try {
      const { botToken, chatId } = await getTelegramConfig();
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({
        telegram_chat_id: chatId || '',
        telegram_bot_token_configured: Boolean(botToken),
        n8n_base_url: n8nBaseUrl,
        lm_studio_url: lmStudioUrl
      }));
    } catch (err) {
      res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ error: err.message }));
    }
  });

  mapRoute('POST', '/settings', async (req, res) => {
    try {
      const body = await readJsonBody(req);
      if (body.telegram_chat_id !== undefined) {
        await pool.query(`
          INSERT INTO system_settings (key, value) VALUES ('TELEGRAM_CHAT_ID', $1)
          ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value;
        `, [body.telegram_chat_id.trim()]);
      }
      if (body.telegram_bot_token && body.telegram_bot_token.trim()) {
        await pool.query(`
          INSERT INTO system_settings (key, value) VALUES ('TELEGRAM_BOT_TOKEN', $1)
          ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value;
        `, [body.telegram_bot_token.trim()]);
      }
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ success: true, message: 'Ustawienia zostały pomyślnie zapisane.' }));
    } catch (err) {
      res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ error: err.message }));
    }
  });

  // 15. TEST INTEGRACJI TELEGRAMA
  mapRoute('POST', '/settings/test-telegram', async (req, res) => {
    try {
      const { botToken, chatId } = await getTelegramConfig();
      if (!botToken || !chatId) {
        res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ success: false, error: 'Brak skonfigurowanego tokenu bota lub Chat ID.' }));
        return;
      }
      const testMsg = `🧪 *[DEALS RADAR] Test Połączenia z Panelem Operatorskim*\n\nData testu: ${new Date().toLocaleString('pl-PL')}\nStatus integracji: *Działa prawidłowo!* ✅`;
      const tgRes = await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chat_id: chatId,
          text: testMsg,
          parse_mode: 'Markdown'
        }),
        signal: AbortSignal.timeout(10000)
      });
      const tgData = await tgRes.json();
      if (!tgRes.ok || !tgData.ok) {
        throw new Error(tgData.description || `HTTP ${tgRes.status}`);
      }
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ success: true, message: 'Wiadomość testowa została pomyślnie wysłana na Telegram!' }));
    } catch (err) {
      res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ error: 'Błąd testu Telegrama: ' + err.message }));
    }
  });

  // =========================================================================
  // ETAP 3: PIPELINE CONTROL & DIRECT HEALTHCHECKS
  // =========================================================================

  // 16. MACIERZ ZDROWIA USŁUG I INTEGRACJI (HEALTH MATRIX)
  mapRoute('GET', '/health-matrix', async (req, res) => {
    const results = {
      timestamp: new Date().toISOString(),
      services: {
        postgres: { name: 'PostgreSQL Database', ok: false, latencyMs: 0, details: null },
        n8n: { name: 'n8n Automation Engine', ok: false, latencyMs: 0, details: null },
        llm: { name: 'LM Studio (LLM Inference)', ok: false, latencyMs: 0, details: null },
        telegram: { name: 'Telegram Bot API', ok: false, latencyMs: 0, details: null }
      }
    };

    // 1. Sprawdzenie PostgreSQL
    try {
      const pStart = Date.now();
      const pRes = await pool.query('SELECT 1 as ping, current_database() as db_name, version() as pg_version');
      results.services.postgres.latencyMs = Date.now() - pStart;
      results.services.postgres.ok = true;
      results.services.postgres.details = {
        database: pRes.rows[0].db_name,
        connected: true
      };
    } catch (err) {
      results.services.postgres.ok = false;
      results.services.postgres.details = { error: err.message };
    }

    // 2. Sprawdzenie n8n (/healthz)
    try {
      const nStart = Date.now();
      const nRes = await fetch(`${n8nBaseUrl}/healthz`, { signal: AbortSignal.timeout(4000) });
      results.services.n8n.latencyMs = Date.now() - nStart;
      results.services.n8n.ok = nRes.ok;
      results.services.n8n.details = {
        status: nRes.status,
        url: n8nBaseUrl
      };
    } catch (err) {
      results.services.n8n.ok = false;
      results.services.n8n.details = { error: err.message, url: n8nBaseUrl };
    }

    // 3. Sprawdzenie LM Studio (/v1/models)
    try {
      let targetLmUrl = lmStudioUrl;
      if (env.PG_HOST === 'host.docker.internal' && targetLmUrl.includes('localhost')) {
        targetLmUrl = targetLmUrl.replace('localhost', 'host.docker.internal');
      }
      const lStart = Date.now();
      const lRes = await fetch(`${targetLmUrl}/v1/models`, { signal: AbortSignal.timeout(4000) });
      results.services.llm.latencyMs = Date.now() - lStart;
      if (lRes.ok) {
        const lData = await lRes.json();
        const models = Array.isArray(lData.data) ? lData.data.map(m => m.id) : [];
        results.services.llm.ok = true;
        results.services.llm.details = {
          modelsCount: models.length,
          primaryModel: models[0] || 'Domyślny model',
          url: targetLmUrl
        };
      } else {
        results.services.llm.ok = false;
        results.services.llm.details = { status: lRes.status, url: targetLmUrl };
      }
    } catch (err) {
      results.services.llm.ok = false;
      results.services.llm.details = { error: err.message, url: lmStudioUrl };
    }

    // 4. Sprawdzenie Telegram Bot API
    try {
      const { botToken, chatId } = await getTelegramConfig();
      if (!botToken) {
        results.services.telegram.ok = false;
        results.services.telegram.details = {
          configured: false,
          message: 'Brak tokenu bota w system_settings'
        };
      } else {
        const tStart = Date.now();
        const tRes = await fetch(`https://api.telegram.org/bot${botToken}/getMe`, { signal: AbortSignal.timeout(5000) });
        results.services.telegram.latencyMs = Date.now() - tStart;
        if (tRes.ok) {
          const tData = await tRes.json();
          results.services.telegram.ok = tData.ok;
          results.services.telegram.details = {
            configured: true,
            chatIdConfigured: Boolean(chatId),
            username: tData.result ? ('@' + tData.result.username) : 'Bot'
          };
        } else {
          results.services.telegram.ok = false;
          results.services.telegram.details = { configured: true, error: 'Nieprawidłowy token bota' };
        }
      }
    } catch (err) {
      results.services.telegram.ok = false;
      results.services.telegram.details = { error: err.message };
    }

    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify(results));
  });

  // 17. RESETOWANIE OFERT Z BŁĘDAMI AI Z POWROTEM DO BUFORA NEW
  mapRoute('POST', '/actions/reset-errors', async (req, res) => {
    try {
      const resetRes = await pool.query(`
        UPDATE deals 
        SET status = 'NEW', 
            deal_score = NULL, 
            deal_type = NULL, 
            evaluated_at = NULL, 
            telegram_sent = FALSE 
        WHERE deal_type = 'eval_error' 
           OR extracted_data->>'eval_error' = 'true' 
           OR extracted_data->'key_factors' ? 'Parser fallback triggered'
           OR extracted_data->>'summary_pl' LIKE '%Błąd automatycznej oceny%'
        RETURNING id;
      `);

      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({
        success: true,
        count: resetRes.rowCount,
        message: `Pomyślnie zresetowano ${resetRes.rowCount} ofert z błędami do bufora NEW`
      }));
    } catch (err) {
      res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ error: err.message }));
    }
  });

  // 18. OSTATNIA AKTYWNOŚĆ PIPELINE (LIVE AUDIT FEED)
  mapRoute('GET', '/activity', async (req, res) => {
    try {
      const q = `
        SELECT id, title, source, status, deal_score, deal_type, telegram_sent, created_at, evaluated_at, notified_at
        FROM deals
        WHERE evaluated_at IS NOT NULL OR notified_at IS NOT NULL
        ORDER BY COALESCE(notified_at, evaluated_at) DESC
        LIMIT 8;
      `;
      const result = await pool.query(q);
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ success: true, activity: result.rows }));
    } catch (err) {
      res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ error: err.message }));
    }
  });

  // =========================================================================
  // ZARZĄDZANIE KATEGORIAMI I ŹRÓDŁAMI FEEDU RSS
  // =========================================================================

  // 19. POBIERANIE ZDEFINIOWANYCH KATEGORII
  mapRoute('GET', '/categories', async (req, res) => {
    try {
      const categories = await getCategoriesConfig();
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify(categories));
    } catch (err) {
      res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ error: err.message }));
    }
  });

  // 20. ZAPIS KATEGORII I PROGÓW ALERTÓW TELEGRAM
  mapRoute('POST', '/categories', async (req, res) => {
    try {
      const body = await readJsonBody(req);
      if (!Array.isArray(body)) {
        res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ error: 'Oczekiwano tablicy kategorii' }));
        return;
      }
      await pool.query(`
        INSERT INTO system_settings (key, value) VALUES ('CATEGORIES_CONFIG', $1)
        ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value;
      `, [JSON.stringify(body)]);

      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ success: true, message: 'Kategorie i reguły alertów zostały pomyślnie zapisane.' }));
    } catch (err) {
      res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ error: err.message }));
    }
  });

  // 21. POBIERANIE MONITOROWANYCH ŹRÓDEŁ FEEDÓW ZE STATYSTYKAMI
  mapRoute('GET', '/feeds', async (req, res) => {
    try {
      const feeds = await getFeedsConfig();
      const statsRes = await pool.query('SELECT source, count(*)::int as count, max(created_at) as last_seen FROM deals GROUP BY source;');
      const statsMap = {};
      for (const r of statsRes.rows) {
        statsMap[r.source] = { count: r.count, last_seen: r.last_seen };
      }
      const enriched = feeds.map(f => ({
        ...f,
        deals_count: statsMap[f.id]?.count || 0,
        last_seen: statsMap[f.id]?.last_seen || null
      }));

      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify(enriched));
    } catch (err) {
      res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ error: err.message }));
    }
  });

  // 22. ZAPIS STANU ŹRÓDEŁ FEEDÓW RSS (WŁĄCZ / WYŁĄCZ)
  mapRoute('POST', '/feeds', async (req, res) => {
    try {
      const body = await readJsonBody(req);
      if (!Array.isArray(body)) {
        res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ error: 'Oczekiwano tablicy feedów' }));
        return;
      }
      await pool.query(`
        INSERT INTO system_settings (key, value) VALUES ('FEEDS_CONFIG', $1)
        ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value;
      `, [JSON.stringify(body)]);

      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ success: true, message: 'Konfiguracja źródeł RSS została pomyślnie zapisana.' }));
    } catch (err) {
      res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ error: err.message }));
    }
  });

  // 23. CZYSZCZENIE RETENCYJNE BAZY (RETENTION CLEANUP)
  mapRoute('POST', '/actions/cleanup', async (req, res) => {
    try {
      const q = `
        WITH deleted_ignored AS (
          DELETE FROM deals
          WHERE (status = 'IGNORED' OR (status = 'EVALUATED' AND deal_score < 50))
            AND created_at < NOW() - INTERVAL '7 days'
          RETURNING id
        ),
        deleted_notified AS (
          DELETE FROM deals
          WHERE status = 'NOTIFIED'
            AND created_at < NOW() - INTERVAL '30 days'
          RETURNING id
        )
        SELECT 
          (SELECT count(*) FROM deleted_ignored) as deleted_ignored_count,
          (SELECT count(*) FROM deleted_notified) as deleted_notified_count;
      `;
      const result = await pool.query(q);
      const row = result.rows[0] || {};
      const ignoredCount = parseInt(row.deleted_ignored_count) || 0;
      const notifiedCount = parseInt(row.deleted_notified_count) || 0;
      const total = ignoredCount + notifiedCount;

      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({
        success: true,
        deleted_ignored: ignoredCount,
        deleted_notified: notifiedCount,
        total_deleted: total,
        message: `Wyczyszczono łącznie ${total} starych ofert (${ignoredCount} zignorowanych > 7 dni, ${notifiedCount} powiadomionych > 30 dni).`
      }));
    } catch (err) {
      res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ error: err.message }));
    }
  });

  // 24. POBIERANIE REGUŁ PRE-FILTERINGU & WYKLUCZEŃ
  mapRoute('GET', '/rules', async (req, res) => {
    try {
      const resDb = await pool.query("SELECT value FROM system_settings WHERE key = 'RULES_CONFIG'");
      let rules = {};
      if (resDb.rows.length > 0 && resDb.rows[0].value) {
        rules = JSON.parse(resDb.rows[0].value);
      }
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify(rules));
    } catch (err) {
      res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ error: err.message }));
    }
  });

  // 25. ZAPIS REGUŁ PRE-FILTERINGU & WYKLUCZEŃ
  mapRoute('POST', '/rules', async (req, res) => {
    try {
      const body = await readJsonBody(req);
      await pool.query(`
        INSERT INTO system_settings (key, value) VALUES ('RULES_CONFIG', $1)
        ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value;
      `, [JSON.stringify(body)]);

      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ success: true, message: 'Reguły pre-filteringu zostały pomyślnie zapisane.' }));
    } catch (err) {
      res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ error: err.message }));
    }
  });
};

