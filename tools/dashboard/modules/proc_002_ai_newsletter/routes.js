/**
 * Moduł API: proc_002_ai_newsletter (v1.1.0)
 * Integracja z PostgreSQL: artykuły, wydania, feedy RSS oraz taksonomia.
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

async function checkFeedHealth(feedUrl) {
  const startTime = Date.now();
  let httpStatus = 0;
  let responseTimeMs = 0;
  let lastError = null;
  let isXml = false;
  let itemCount = 0;

  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 8000);

    const res = await fetch(feedUrl, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36 AI-Newsletter-Bot/1.0',
        'Accept': 'application/rss+xml, application/atom+xml, application/xml, text/xml, */*'
      }
    });
    clearTimeout(timeoutId);

    responseTimeMs = Date.now() - startTime;
    httpStatus = res.status;

    if (!res.ok) {
      lastError = `HTTP ${res.status} ${res.statusText || 'Error'}`;
    } else {
      const text = await res.text();
      const isXmlContent = text.includes('<rss') || text.includes('<feed') || text.includes('<channel') || text.includes('<?xml');
      if (!isXmlContent) {
        lastError = 'Brak znaczników XML/RSS/Atom w odpowiedzi';
      } else {
        isXml = true;
        const items = text.match(/<item[\s>]/gi) || text.match(/<entry[\s>]/gi) || [];
        itemCount = items.length;
      }
    }
  } catch (err) {
    responseTimeMs = Date.now() - startTime;
    if (err.name === 'AbortError') {
      lastError = 'Timeout (przekroczono 8s)';
    } else {
      lastError = err.message || 'Błąd połączenia sieciowego';
    }
    httpStatus = 0;
  }

  return {
    httpStatus,
    responseTimeMs,
    lastError,
    isXml,
    itemCount
  };
}

module.exports = function registerRoutes(router, context) {
  const { pool, env } = context;
  const n8nBaseUrl = (env && env.N8N_BASE_URL) || process.env.N8N_BASE_URL || 'http://localhost:5678';

  const mapRoute = (method, subPath, handler) => {
    const fullPath = `/api/proc_002_ai_newsletter${subPath}`;
    if (method === 'GET') router.get(fullPath, handler);
    if (method === 'POST') router.post(fullPath, handler);
    if (method === 'DELETE' && router.delete) router.delete(fullPath, handler);
  };

  // 1. STATYSTYKI MODUŁU
  mapRoute('GET', '/stats', async (req, res) => {
    try {
      const q = `
        SELECT 
          COUNT(*) as total,
          COUNT(*) FILTER (WHERE status = 'COLLECTED') as collected,
          COUNT(*) FILTER (WHERE status = 'APPROVED') as approved,
          COUNT(*) FILTER (WHERE status = 'REJECTED') as rejected,
          COUNT(*) FILTER (WHERE status = 'SENT') as sent,
          COUNT(*) FILTER (WHERE created_at >= NOW() - INTERVAL '7 days') as this_week
        FROM newsletter_articles;
      `;
      const result = await pool.query(q);
      const row = result.rows[0];

      const feedsQ = `SELECT COUNT(*) as total_feeds, COUNT(*) FILTER (WHERE is_active = TRUE) as active_feeds FROM newsletter_feeds;`;
      const feedsRes = await pool.query(feedsQ);
      const feedsRow = feedsRes.rows[0];

      const subQ = `SELECT COUNT(*) as total_subscribers, COUNT(*) FILTER (WHERE is_active = TRUE) as active_subscribers FROM newsletter_subscribers;`;
      const subRes = await pool.query(subQ);
      const subRow = subRes.rows[0] || {};

      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({
        total: parseInt(row.total || 0),
        collected: parseInt(row.collected || 0),
        approved: parseInt(row.approved || 0),
        rejected: parseInt(row.rejected || 0),
        sent: parseInt(row.sent || 0),
        this_week: parseInt(row.this_week || 0),
        total_feeds: parseInt(feedsRow.total_feeds || 0),
        active_feeds: parseInt(feedsRow.active_feeds || 0),
        total_subscribers: parseInt(subRow.total_subscribers || 0),
        active_subscribers: parseInt(subRow.active_subscribers || 0)
      }));
    } catch (err) {
      res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ error: err.message }));
    }
  });

  // 1b. INTELIGENTNY WSKAŹNIK GOTOWOŚCI WYDANIA (EARLY DISPATCH ALERT)
  mapRoute('GET', '/readiness', async (req, res) => {
    try {
      const q = `
        SELECT 
          COUNT(*) as approved_count,
          COUNT(DISTINCT feed_name) as sources_count,
          COUNT(*) FILTER (WHERE relevance_score = 10) as top_score_count
        FROM newsletter_articles 
        WHERE status = 'APPROVED' AND sent_at IS NULL;
      `;
      const articlesRes = await pool.query(q);
      const row = articlesRes.rows[0];

      const approvedCount = parseInt(row.approved_count || 0);
      const sourcesCount = parseInt(row.sources_count || 0);
      const topScoreCount = parseInt(row.top_score_count || 0);

      // Ostatnia wysyłka
      const lastEdRes = await pool.query(`
        SELECT id, subject, sent_at, articles_count 
        FROM newsletter_editions 
        ORDER BY sent_at DESC LIMIT 1;
      `);
      const lastEdition = lastEdRes.rows[0] || null;

      // Zakres dat i rozkład źródeł dla puli artykułów kwalifikujących się do wydania (top 40)
      const spanRes = await pool.query(`
        WITH pool AS (
          SELECT * FROM newsletter_articles 
          WHERE status = 'APPROVED' AND sent_at IS NULL
          ORDER BY relevance_score DESC, created_at DESC 
          LIMIT 40
        )
        SELECT 
          MIN(published_at) as oldest_pub, 
          MAX(published_at) as newest_pub,
          COUNT(DISTINCT feed_name) as pool_sources
        FROM pool;
      `);
      const spanRow = spanRes.rows[0] || {};

      const sourcesRes = await pool.query(`
        WITH pool AS (
          SELECT * FROM newsletter_articles 
          WHERE status = 'APPROVED' AND sent_at IS NULL
          ORDER BY relevance_score DESC, created_at DESC 
          LIMIT 40
        )
        SELECT feed_name, COUNT(*) as count
        FROM pool
        GROUP BY feed_name
        ORDER BY count DESC
        LIMIT 4;
      `);
      const topSourcesBreakdown = sourcesRes.rows.map(r => `${r.feed_name} (${r.count})`).join(', ');

      let dateSpanLabel = 'Brak danych';
      let daysSpan = 0;
      let oldestAgeDays = 0;

      if (spanRow.oldest_pub && spanRow.newest_pub) {
        const d1 = new Date(spanRow.oldest_pub);
        const d2 = new Date(spanRow.newest_pub);
        dateSpanLabel = `${d1.toLocaleDateString('pl-PL')} – ${d2.toLocaleDateString('pl-PL')}`;
        daysSpan = Math.max(1, Math.round((d2.getTime() - d1.getTime()) / (1000 * 60 * 60 * 24)));
        oldestAgeDays = Math.round((Date.now() - d1.getTime()) / (1000 * 60 * 60 * 24));
      }

      let hoursSinceLastEdition = null;
      if (lastEdition && lastEdition.sent_at) {
        hoursSinceLastEdition = Math.round((Date.now() - new Date(lastEdition.sent_at).getTime()) / (1000 * 60 * 60));
      }

      const TARGET_COUNT = 15;
      const MIN_READY_COUNT = 12;
      const MIN_SOURCES = 3;
      const COOLDOWN_HOURS = 48;

      const percentage = Math.min(100, Math.round((approvedCount / TARGET_COUNT) * 100));
      const cooldownSatisfied = hoursSinceLastEdition === null || hoursSinceLastEdition >= COOLDOWN_HOURS;
      const countSatisfied = approvedCount >= MIN_READY_COUNT;
      const sourcesSatisfied = sourcesCount >= MIN_SOURCES;

      const isReadyForEarlyDispatch = countSatisfied && sourcesSatisfied && (cooldownSatisfied || topScoreCount >= 3);

      let status = 'COLLECTING';
      let message = '';

      if (isReadyForEarlyDispatch) {
        status = 'READY';
        message = `Zgromadzono wystarczającą masę krytyczną (${approvedCount} artykułów z ${sourcesCount} źródeł). Rekomendowana wcześniejsza wysyłka!`;
      } else if (!cooldownSatisfied) {
        status = 'COOLDOWN';
        message = `Niedawno wysłano wydanie (${hoursSinceLastEdition}h temu). Oczekiwanie na upływ bufora ${COOLDOWN_HOURS}h.`;
      } else if (!sourcesSatisfied && approvedCount >= MIN_READY_COUNT) {
        status = 'NEED_DIVERSITY';
        message = `Jest wystarczająco artykułów (${approvedCount}), ale pochodzą tylko z ${sourcesCount} źródeł (wymagane min. ${MIN_SOURCES}).`;
      } else {
        const missing = Math.max(0, MIN_READY_COUNT - approvedCount);
        message = `Gotowość wydania: ${percentage}%. Do rekomendacji wcześniejszego wydania brakuje jeszcze ${missing} zatwierdzonych artykułów.`;
      }

      // A. Alert ryzyka przedawnienia (Freshness / Aging warning)
      let agingWarning = null;
      if (oldestAgeDays >= 4 && spanRow.oldest_pub) {
        const d1Formatted = new Date(spanRow.oldest_pub).toLocaleDateString('pl-PL');
        agingWarning = `Najstarszy artykuł w puli ma ${oldestAgeDays} dni (z ${d1Formatted}). Warto wkrótce nadać wydanie, zanim materiały stracą świeżość.`;
      }

      // B. Alert równowagi źródeł (Source Diversity / Cap warning)
      let dominantFeedWarning = null;
      const allSources = sourcesRes.rows;
      const totalPoolItems = allSources.reduce((acc, r) => acc + parseInt(r.count), 0);
      if (allSources.length > 0 && totalPoolItems >= 10) {
        const topFeed = allSources[0];
        const topCount = parseInt(topFeed.count);
        const sharePct = Math.round((topCount / totalPoolItems) * 100);
        if (sharePct > 40) {
          dominantFeedWarning = `W puli dominuje ${topFeed.feed_name} (${sharePct}% puli, ${topCount} z ${totalPoolItems}). Zgodnie z regułą dywersyfikacji Gemini wybierze z niego max 12 pozycji. Zatwierdź kilka artykułów z innych feedów, aby zrównoważyć wydanie.`;
        }
      }

      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({
        approved_count: approvedCount,
        sources_count: sourcesCount,
        top_score_count: topScoreCount,
        target_count: TARGET_COUNT,
        min_ready_count: MIN_READY_COUNT,
        min_sources: MIN_SOURCES,
        percentage,
        is_ready_for_early_dispatch: isReadyForEarlyDispatch,
        status,
        message,
        date_span_label: dateSpanLabel,
        days_span: daysSpan,
        oldest_age_days: oldestAgeDays,
        top_sources_breakdown: topSourcesBreakdown,
        aging_warning: agingWarning,
        dominant_feed_warning: dominantFeedWarning,
        last_edition: lastEdition,
        hours_since_last_edition: hoursSinceLastEdition
      }));
    } catch (err) {
      res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ error: err.message }));
    }
  });

  // 2. LISTA ARTYKUŁÓW (z filtrowaniem po źródle, kategorii, tytule, statusie, dacie, score oraz ze stronicowaniem)
  mapRoute('GET', '/articles', async (req, res) => {
    try {
      const parsedUrl = new URL(req.url, 'http://localhost');
      const status = parsedUrl.searchParams.get('status');
      const minScore = parsedUrl.searchParams.get('min_score');
      const feed = parsedUrl.searchParams.get('feed');
      const category = parsedUrl.searchParams.get('category');
      const search = parsedUrl.searchParams.get('search') || parsedUrl.searchParams.get('q');
      const datePreset = parsedUrl.searchParams.get('date_preset');
      const dateFrom = parsedUrl.searchParams.get('date_from');
      const dateTo = parsedUrl.searchParams.get('date_to');

      const page = Math.max(1, parseInt(parsedUrl.searchParams.get('page') || '1'));
      const limit = Math.min(500, Math.max(1, parseInt(parsedUrl.searchParams.get('limit') || '50')));
      const offset = (page - 1) * limit;

      let whereClause = 'WHERE 1=1';
      const params = [];

      if (status && status !== 'ALL') {
        params.push(status);
        whereClause += ` AND status = $${params.length}`;
      }
      if (minScore) {
        params.push(parseInt(minScore));
        whereClause += ` AND relevance_score >= $${params.length}`;
      }
      if (feed && feed.trim()) {
        params.push(feed.trim());
        whereClause += ` AND feed_name = $${params.length}`;
      }
      if (category && category.trim()) {
        params.push(category.trim());
        whereClause += ` AND category = $${params.length}`;
      }
      if (search && search.trim()) {
        params.push(`%${search.trim()}%`);
        whereClause += ` AND (title ILIKE $${params.length} OR content ILIKE $${params.length})`;
      }

      // Filtrowanie po dacie (preset lub data od/do)
      if (datePreset === '24h') {
        whereClause += ` AND published_at >= NOW() - INTERVAL '24 hours'`;
      } else if (datePreset === '3d') {
        whereClause += ` AND published_at >= NOW() - INTERVAL '3 days'`;
      } else if (datePreset === '7d') {
        whereClause += ` AND published_at >= NOW() - INTERVAL '7 days'`;
      } else if (datePreset === '14d') {
        whereClause += ` AND published_at >= NOW() - INTERVAL '14 days'`;
      } else if (datePreset === '30d') {
        whereClause += ` AND published_at >= NOW() - INTERVAL '30 days'`;
      }

      if (dateFrom && dateFrom.trim()) {
        params.push(dateFrom.trim());
        whereClause += ` AND published_at >= $${params.length}::timestamptz`;
      }
      if (dateTo && dateTo.trim()) {
        params.push(`${dateTo.trim()} 23:59:59`);
        whereClause += ` AND published_at <= $${params.length}::timestamptz`;
      }

      // 1. Zlicz całkowitą liczbę rekordów spełniających filtry
      const countQuery = `SELECT COUNT(*)::int as total FROM newsletter_articles ${whereClause};`;
      const countRes = await pool.query(countQuery, params);
      const total = parseInt(countRes.rows[0].total || 0);

      // 2. Pobierz stronę wyników
      const dataParams = [...params];
      const dataQuery = `
        SELECT * FROM newsletter_articles 
        ${whereClause} 
        ORDER BY relevance_score DESC NULLS LAST, created_at DESC 
        LIMIT $${dataParams.length + 1} OFFSET $${dataParams.length + 2};
      `;
      dataParams.push(limit, offset);

      const result = await pool.query(dataQuery, dataParams);
      const totalPages = Math.max(1, Math.ceil(total / limit));

      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({
        items: result.rows,
        total,
        page,
        limit,
        total_pages: totalPages
      }));
    } catch (err) {
      res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ error: err.message }));
    }
  });

  // 2b. OPCJE FILTRÓW (unikalne źródła i kategorie)
  mapRoute('GET', '/filter-options', async (req, res) => {
    try {
      const feedsRes = await pool.query(`
        SELECT DISTINCT feed_name 
        FROM newsletter_articles 
        WHERE feed_name IS NOT NULL AND feed_name != '' 
        ORDER BY feed_name ASC;
      `);
      const catsRes = await pool.query(`
        SELECT DISTINCT category 
        FROM newsletter_articles 
        WHERE category IS NOT NULL AND category != '' 
        ORDER BY category ASC;
      `);
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({
        feeds: feedsRes.rows.map(r => r.feed_name),
        categories: catsRes.rows.map(r => r.category)
      }));
    } catch (err) {
      res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ error: err.message }));
    }
  });

  // 3a. MASOWA ZMIANA STATUSU ARTYKUŁÓW (BL-05)
  mapRoute('POST', '/articles/bulk-status', async (req, res) => {
    try {
      const body = await readJsonBody(req);
      const { ids, status } = body;
      const newStatus = (status || '').toUpperCase();

      const allowed = ['COLLECTED', 'APPROVED', 'REJECTED', 'SENT'];
      if (!allowed.includes(newStatus)) {
        res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ error: 'Nieprawidłowy status. Dozwolone: ' + allowed.join(', ') }));
        return;
      }

      if (!Array.isArray(ids) || ids.length === 0) {
        res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ error: 'Wymagana niepusta tablica identyfikatorów (ids)' }));
        return;
      }

      const numericIds = ids.map(x => parseInt(x)).filter(x => !isNaN(x));
      if (numericIds.length === 0) {
        res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ error: 'Brak poprawnych numerycznych identyfikatorów artykułów' }));
        return;
      }

      const q = 'UPDATE newsletter_articles SET status = $1 WHERE id = ANY($2) RETURNING id;';
      const result = await pool.query(q, [newStatus, numericIds]);

      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({
        success: true,
        updated_count: result.rowCount,
        ids: result.rows.map(r => r.id),
        status: newStatus
      }));
    } catch (err) {
      res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ error: err.message }));
    }
  });

  // 3. ZMIANA STATUSU ARTYKUŁU
  mapRoute('POST', '/articles/:id/status', async (req, res, params) => {
    try {
      const id = parseInt(params.id);
      const body = await readJsonBody(req);
      const newStatus = (body.status || '').toUpperCase();

      const allowed = ['COLLECTED', 'APPROVED', 'REJECTED', 'SENT'];
      if (!allowed.includes(newStatus)) {
        res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ error: 'Nieprawidłowy status. Dozwolone: ' + allowed.join(', ') }));
        return;
      }

      const q = 'UPDATE newsletter_articles SET status = $1 WHERE id = $2 RETURNING *;';
      const result = await pool.query(q, [newStatus, id]);

      if (result.rowCount === 0) {
        res.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ error: 'Nie odnaleziono artykułu' }));
        return;
      }

      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ success: true, article: result.rows[0] }));
    } catch (err) {
      res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ error: err.message }));
    }
  });

  // 4. POBRANIE KATEGORII I TAKSONOMII
  mapRoute('GET', '/categories', async (req, res) => {
    try {
      const q = `
        SELECT c.*, COUNT(f.id) as feed_count 
        FROM newsletter_categories c
        LEFT JOIN newsletter_feeds f ON f.category_id = c.id
        GROUP BY c.id
        ORDER BY c.name ASC;
      `;
      const result = await pool.query(q);
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify(result.rows));
    } catch (err) {
      res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ error: err.message }));
    }
  });

  // 5. AKTUALIZACJA / DODANIE KATEGORII
  mapRoute('POST', '/categories', async (req, res) => {
    try {
      const body = await readJsonBody(req);
      const { id, name, interests, is_active } = body;

      if (!name || !interests) {
        res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ error: 'Pola name oraz interests są wymagane' }));
        return;
      }

      let result;
      if (id) {
        const q = 'UPDATE newsletter_categories SET name = $1, interests = $2, is_active = $3 WHERE id = $4 RETURNING *;';
        result = await pool.query(q, [name.trim(), interests.trim(), is_active !== false, parseInt(id)]);
      } else {
        const q = 'INSERT INTO newsletter_categories (name, interests, is_active) VALUES ($1, $2, $3) RETURNING *;';
        result = await pool.query(q, [name.trim(), interests.trim(), is_active !== false]);
      }

      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ success: true, category: result.rows[0] }));
    } catch (err) {
      res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ error: err.message }));
    }
  });

  // 6. POBRANIE LISTY FEEDÓW
  mapRoute('GET', '/feeds', async (req, res) => {
    try {
      const q = `
        SELECT f.*, c.name as category_name, c.interests
        FROM newsletter_feeds f
        JOIN newsletter_categories c ON f.category_id = c.id
        ORDER BY f.is_active DESC, f.feed_name ASC;
      `;
      const result = await pool.query(q);
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify(result.rows));
    } catch (err) {
      res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ error: err.message }));
    }
  });

  // 7. DODANIE NOWEGO FEEDA
  mapRoute('POST', '/feeds', async (req, res) => {
    try {
      const body = await readJsonBody(req);
      const { feed_name, feed_url, category_id } = body;

      if (!feed_name || !feed_url || !category_id) {
        res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ error: 'Wymagane pola: feed_name, feed_url, category_id' }));
        return;
      }

      const q = `
        INSERT INTO newsletter_feeds (feed_name, feed_url, category_id, is_active)
        VALUES ($1, $2, $3, TRUE)
        ON CONFLICT (feed_url) DO UPDATE SET feed_name = EXCLUDED.feed_name, category_id = EXCLUDED.category_id, is_active = TRUE
        RETURNING *;
      `;
      const result = await pool.query(q, [feed_name.trim(), feed_url.trim(), parseInt(category_id)]);

      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ success: true, feed: result.rows[0] }));
    } catch (err) {
      res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ error: err.message }));
    }
  });

  // 8. PRZEŁĄCZENIE AKTYWNOŚCI FEEDA (TOGGLE ON/OFF)
  mapRoute('POST', '/feeds/:id/toggle', async (req, res, params) => {
    try {
      const id = parseInt(params.id);
      const q = 'UPDATE newsletter_feeds SET is_active = NOT is_active WHERE id = $1 RETURNING *;';
      const result = await pool.query(q, [id]);

      if (result.rowCount === 0) {
        res.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ error: 'Nie odnaleziono feeda' }));
        return;
      }

      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ success: true, feed: result.rows[0] }));
    } catch (err) {
      res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ error: err.message }));
    }
  });

  // 9. USUNIĘCIE FEEDA
  mapRoute('POST', '/feeds/:id/delete', async (req, res, params) => {
    try {
      const id = parseInt(params.id);
      await pool.query('DELETE FROM newsletter_feeds WHERE id = $1;', [id]);
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ success: true, message: 'Usunięto feed' }));
    } catch (err) {
      res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ error: err.message }));
    }
  });

  // 9a. DIAGNOSTYKA I HEALTHCHECK WSZYSTKICH FEEDÓW
  mapRoute('POST', '/feeds/test-all', async (req, res) => {
    try {
      const feedsRes = await pool.query('SELECT * FROM newsletter_feeds ORDER BY is_active DESC, feed_name ASC;');
      const feeds = feedsRes.rows;

      const checks = await Promise.allSettled(feeds.map(async (f) => {
        const result = await checkFeedHealth(f.feed_url);
        const updateQ = `
          UPDATE newsletter_feeds 
          SET last_fetched_at = NOW(), 
              last_error = $1, 
              http_status = $2, 
              response_time_ms = $3 
          WHERE id = $4 
          RETURNING *;
        `;
        const updated = await pool.query(updateQ, [result.lastError, result.httpStatus, result.responseTimeMs, f.id]);
        return {
          id: f.id,
          feed_name: f.feed_name,
          feed_url: f.feed_url,
          feed: updated.rows[0],
          check: result
        };
      }));

      const processed = checks.map((c, i) => {
        if (c.status === 'fulfilled') return c.value;
        return {
          id: feeds[i].id,
          feed_name: feeds[i].feed_name,
          error: c.reason ? c.reason.message : 'Nieoczekiwany błąd'
        };
      });

      const healthyCount = processed.filter(p => p.check && p.check.httpStatus === 200 && p.check.isXml).length;

      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({
        success: true,
        total: feeds.length,
        healthy: healthyCount,
        unhealthy: feeds.length - healthyCount,
        results: processed
      }));
    } catch (err) {
      res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ error: err.message }));
    }
  });

  // 9b. DIAGNOSTYKA POJEDYNCZEGO FEEDA
  mapRoute('POST', '/feeds/:id/test', async (req, res, params) => {
    try {
      const id = parseInt(params.id);
      const feedRes = await pool.query('SELECT * FROM newsletter_feeds WHERE id = $1;', [id]);
      if (feedRes.rowCount === 0) {
        res.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ error: 'Nie odnaleziono feeda' }));
        return;
      }
      const feed = feedRes.rows[0];
      const result = await checkFeedHealth(feed.feed_url);

      const updateQ = `
        UPDATE newsletter_feeds 
        SET last_fetched_at = NOW(), 
            last_error = $1, 
            http_status = $2, 
            response_time_ms = $3 
        WHERE id = $4 
        RETURNING *;
      `;
      const updateRes = await pool.query(updateQ, [result.lastError, result.httpStatus, result.responseTimeMs, id]);

      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ 
        success: true, 
        feed: updateRes.rows[0],
        check: result
      }));
    } catch (err) {
      res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ error: err.message }));
    }
  });

  // 10. ANALITYKA EFEKTYWNOŚCI ŹRÓDEŁ (BL-07)
  mapRoute('GET', '/analytics/sources', async (req, res) => {
    try {
      const q = `
        SELECT 
          f.id,
          f.feed_name,
          f.feed_url,
          f.is_active,
          c.name as category_name,
          COUNT(a.id)::int as total_collected,
          COUNT(a.id) FILTER (WHERE a.status IN ('APPROVED', 'SENT'))::int as approved_count,
          COUNT(a.id) FILTER (WHERE a.status = 'REJECTED')::int as rejected_count,
          COUNT(a.id) FILTER (WHERE a.status = 'COLLECTED')::int as pending_count,
          COUNT(a.id) FILTER (WHERE a.relevance_score >= 9)::int as top_tier_count,
          ROUND(COALESCE(AVG(a.relevance_score), 0), 1)::float as avg_score,
          MAX(a.created_at) as last_article_at
        FROM newsletter_feeds f
        LEFT JOIN newsletter_categories c ON f.category_id = c.id
        LEFT JOIN newsletter_articles a ON a.feed_name = f.feed_name
        GROUP BY f.id, f.feed_name, f.feed_url, f.is_active, c.name
        ORDER BY approved_count DESC, total_collected DESC;
      `;
      const result = await pool.query(q);

      const sources = result.rows.map(row => {
        const total = row.total_collected;
        const approved = row.approved_count;
        const rejected = row.rejected_count;
        const decided = approved + rejected;
        const acceptanceRate = decided > 0 ? Math.round((approved / decided) * 100) : 0;
        const collectionYield = total > 0 ? Math.round((approved / total) * 100) : 0;

        let rating = 'insufficient_data';
        let ratingLabel = 'Zbyt mało danych';
        let badgeColor = 'slate';

        if (total >= 5) {
          if (acceptanceRate >= 50 || row.avg_score >= 6.5) {
            rating = 'high';
            ratingLabel = 'Wysoka efektywność';
            badgeColor = 'emerald';
          } else if (acceptanceRate >= 20 || row.avg_score >= 4.5) {
            rating = 'moderate';
            ratingLabel = 'Umiarkowana';
            badgeColor = 'amber';
          } else {
            rating = 'low';
            ratingLabel = 'Niski ROI / Szum';
            badgeColor = 'rose';
          }
        }

        return {
          id: row.id,
          feed_name: row.feed_name,
          feed_url: row.feed_url,
          category_name: row.category_name || 'Brak',
          is_active: row.is_active,
          total_collected: total,
          approved_count: approved,
          rejected_count: rejected,
          pending_count: row.pending_count,
          top_tier_count: row.top_tier_count,
          avg_score: row.avg_score,
          acceptance_rate: acceptanceRate,
          collection_yield: collectionYield,
          rating,
          rating_label: ratingLabel,
          badge_color: badgeColor,
          last_article_at: row.last_article_at
        };
      });

      const totalAll = sources.reduce((sum, s) => sum + s.total_collected, 0);
      const approvedAll = sources.reduce((sum, s) => sum + s.approved_count, 0);
      const rejectedAll = sources.reduce((sum, s) => sum + s.rejected_count, 0);
      const globalDecided = approvedAll + rejectedAll;
      const globalAcceptanceRate = globalDecided > 0 ? Math.round((approvedAll / globalDecided) * 100) : 0;

      const qualifiedSources = sources.filter(s => s.total_collected >= 10);
      const topLeader = [...qualifiedSources].sort((a, b) => b.acceptance_rate - a.acceptance_rate || b.avg_score - a.avg_score)[0] || null;
      const topNoisy = [...qualifiedSources].sort((a, b) => a.acceptance_rate - b.acceptance_rate || a.avg_score - b.avg_score)[0] || null;

      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({
        summary: {
          total_articles: totalAll,
          total_approved: approvedAll,
          total_rejected: rejectedAll,
          global_acceptance_rate: globalAcceptanceRate,
          top_leader: topLeader ? { feed_name: topLeader.feed_name, rate: topLeader.acceptance_rate, score: topLeader.avg_score } : null,
          top_noisy: topNoisy ? { feed_name: topNoisy.feed_name, rate: topNoisy.acceptance_rate, rejected: topNoisy.rejected_count } : null
        },
        sources
      }));
    } catch (err) {
      res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ error: err.message }));
    }
  });

  // 9b. POBRANIE LISTY SUBSKRYBENTÓW
  mapRoute('GET', '/subscribers', async (req, res) => {
    try {
      const q = 'SELECT * FROM newsletter_subscribers ORDER BY is_active DESC, created_at ASC;';
      const result = await pool.query(q);
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify(result.rows));
    } catch (err) {
      res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ error: err.message }));
    }
  });

  // 9c. DODANIE / AKTUALIZACJA SUBSKRYBENTA
  mapRoute('POST', '/subscribers', async (req, res) => {
    try {
      const body = await readJsonBody(req);
      const email = (body.email || '').trim().toLowerCase();
      const name = (body.name || '').trim();

      if (!email || !email.includes('@') || !email.includes('.')) {
        res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ error: 'Podaj poprawny adres e-mail' }));
        return;
      }

      const q = `
        INSERT INTO newsletter_subscribers (email, name, is_active)
        VALUES ($1, $2, TRUE)
        ON CONFLICT (email) DO UPDATE SET name = EXCLUDED.name, is_active = TRUE
        RETURNING *;
      `;
      const result = await pool.query(q, [email, name || email.split('@')[0]]);
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ success: true, subscriber: result.rows[0] }));
    } catch (err) {
      res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ error: err.message }));
    }
  });

  // 9d. TOGGLE AKTYWNOŚCI SUBSKRYBENTA
  mapRoute('POST', '/subscribers/:id/toggle', async (req, res, params) => {
    try {
      const id = parseInt(params.id);
      const q = 'UPDATE newsletter_subscribers SET is_active = NOT is_active WHERE id = $1 RETURNING *;';
      const result = await pool.query(q, [id]);

      if (result.rowCount === 0) {
        res.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ error: 'Nie odnaleziono subskrybenta' }));
        return;
      }

      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ success: true, subscriber: result.rows[0] }));
    } catch (err) {
      res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ error: err.message }));
    }
  });

  // 9e. USUNIĘCIE SUBSKRYBENTA
  mapRoute('POST', '/subscribers/:id/delete', async (req, res, params) => {
    try {
      const id = parseInt(params.id);
      await pool.query('DELETE FROM newsletter_subscribers WHERE id = $1;', [id]);
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ success: true, message: 'Usunięto subskrybenta' }));
    } catch (err) {
      res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ error: err.message }));
    }
  });

  // 10. GENEROWANIE PODGLĄDU NA ŻYWO (LIVE PREVIEW HTML)
  const handleGeneratePreview = async (req, res) => {
    try {
      const q = `
        SELECT * FROM newsletter_articles 
        WHERE status = 'APPROVED' AND sent_at IS NULL
        ORDER BY relevance_score DESC, created_at DESC 
        LIMIT 20;
      `;
      const result = await pool.query(q);
      const articles = result.rows;

      if (articles.length === 0) {
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({
          html: '<div style="padding: 40px; text-align: center; color: #94a3b8; font-family: sans-serif;">Brak zatwierdzonych artykułów (status = APPROVED). Oznacz wybrane artykuły zielonym ptaszkiem, aby wygenerować wydanie.</div>',
          count: 0
        }));
        return;
      }

      const escapeHtml = (text) => {
        if (!text) return '';
        return String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
      };

      const cleanSummary = (text) => {
        if (!text) return 'Brak streszczenia';
        const stripped = String(text).replace(/<[^>]+>/g, '').replace(/^#+\s+/gm, '').replace(/\{\{.*?\}\}/g, '').trim();
        return escapeHtml(stripped.slice(0, 300));
      };

      let editorialNote = '';
      if (req.method === 'POST') {
        try {
          const body = await readJsonBody(req);
          editorialNote = (body.editorial_note || '').trim();
        } catch (e) {}
      } else {
        try {
          const parsedUrl = new URL(req.url, 'http://localhost');
          editorialNote = (parsedUrl.searchParams.get('editorial_note') || '').trim();
        } catch(e) {}
      }

      let editorialHtml = '';
      if (editorialNote) {
        const formattedNote = escapeHtml(editorialNote).replace(/\n+/g, '<br/>');
        editorialHtml = `
          <div style="background: linear-gradient(135deg, #fefce8 0%, #fef9c3 100%); border: 1px solid #fde047; border-left: 5px solid #eab308; padding: 20px 24px; margin-bottom: 24px; border-radius: 10px;">
            <div style="font-size: 11px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.08em; color: #a16207; margin-bottom: 6px;">
              ✍️ Słowo od Redaktora &bull; Grzegorz Majewski
            </div>
            <p style="margin: 0; font-size: 14px; line-height: 1.65; color: #713f12; font-style: italic;">
              ${formattedNote}
            </p>
          </div>
        `;
      }

      const today = new Date().toLocaleDateString('pl-PL', { year: 'numeric', month: 'long', day: 'numeric' });
      
      const cardsHtml = articles.map((art, idx) => `
        <div style="background-color: #ffffff; border: 1px solid #e2e8f0; border-left: 4px solid #4f46e5; border-radius: 12px; padding: 22px 24px; margin-bottom: 20px; box-shadow: 0 2px 4px -1px rgba(79, 70, 229, 0.04);">
          <div style="font-size: 11px; font-weight: 700; color: #6366f1; text-transform: uppercase; margin-bottom: 4px;">
            ${escapeHtml(art.feed_name || 'Źródło')} &bull; ${escapeHtml(art.category || 'Tech')} (Score: ${art.relevance_score || 'N/A'}/10)
          </div>
          <h3 style="margin: 0 0 8px 0; font-size: 17px; font-weight: 700; color: #0f172a; line-height: 1.45;">
            ${idx + 1}. ${escapeHtml(art.title)}
          </h3>
          <div style="color: #334155; font-size: 14px; line-height: 1.6; margin-bottom: 12px;">
            ${cleanSummary(art.ai_reasoning || art.content)}
          </div>
          <div style="padding-top: 10px; border-top: 1px solid #f1f5f9; font-size: 13px;">
            <a href="${art.link}" target="_blank" style="color: #6366f1; font-weight: 600; text-decoration: none;">
              Zobacz artykuł źródłowy &rarr;
            </a>
          </div>
        </div>
      `).join('');

      const fullHtml = `
<!DOCTYPE html>
<html lang="pl">
<head>
  <meta charset="utf-8">
  <title>AI & Tech Digest</title>
</head>
<body style="margin: 0; padding: 0; background-color: #f8fafc; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;">
  <table width="100%" border="0" cellspacing="0" cellpadding="0" style="background-color: #f8fafc; padding: 36px 12px;">
    <tr>
      <td align="center">
        <table width="100%" border="0" cellspacing="0" cellpadding="0" style="max-width: 680px; background-color: #ffffff; border-radius: 16px; overflow: hidden; box-shadow: 0 10px 25px -5px rgba(15, 23, 42, 0.08);">
          <tr>
            <td style="background: linear-gradient(135deg, #1e1b4b 0%, #312e81 60%, #4338ca 100%); padding: 32px 36px;">
              <div style="display: inline-block; background-color: rgba(99, 102, 241, 0.25); border: 1px solid rgba(199, 210, 254, 0.35); padding: 4px 10px; border-radius: 20px; margin-bottom: 8px;">
                <span style="font-size: 11px; font-weight: 700; letter-spacing: 0.1em; text-transform: uppercase; color: #a5b4fc;">Autonomous AI Digest</span>
              </div>
              <h1 style="margin: 2px 0 0 0; font-size: 25px; font-weight: 800; color: #ffffff; letter-spacing: -0.025em;">
                AI Frontier & Systems Brief
              </h1>
              <div style="font-size: 12px; color: #c7d2fe; margin-top: 6px;">Wydanie z dnia: ${today} &bull; ${articles.length} wyselekcjonowanych tematów</div>
            </td>
          </tr>
          <tr>
            <td style="padding: 32px 36px; background-color: #ffffff;">
              ${editorialHtml}
              <div style="background: linear-gradient(135deg, #f5f3ff 0%, #eef2ff 100%); border: 1px solid #c7d2fe; border-left: 5px solid #6366f1; padding: 20px 24px; margin-bottom: 28px; border-radius: 10px;">
                <div style="font-size: 11px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.08em; color: #4f46e5; margin-bottom: 6px;">
                  ⚡ Executive Synthesis
                </div>
                <p style="margin: 0; font-size: 15px; line-height: 1.65; color: #1e1b4b;">
                  Oto zestawienie najważniejszych wydarzeń architektonicznych, modeli i technologii inżynieryjnych wyselekcjonowanych w tym tygodniu.
                </p>
              </div>
              ${cardsHtml}
            </td>
          </tr>
          <tr>
            <td style="background-color: #0f172a; padding: 24px 36px; text-align: center; border-top: 1px solid #1e293b;">
              <p style="margin: 0; font-size: 12px; color: #94a3b8;">
                AI Frontier & Systems Brief &bull; Grzegorz Majewski
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>
      `;

      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({
        html: fullHtml,
        count: articles.length
      }));
    } catch (err) {
      res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ error: err.message }));
    }
  };

  mapRoute('POST', '/generate-preview', handleGeneratePreview);
  mapRoute('GET', '/generate-preview', handleGeneratePreview);
  mapRoute('POST', '/preview', handleGeneratePreview);
  mapRoute('GET', '/preview', handleGeneratePreview);

  // 11. AKCJA: WYSYŁKA NEWSLETTERA
  mapRoute('POST', '/actions/dispatch', async (req, res) => {
    try {
      const body = await readJsonBody(req);
      const isTest = body.test_mode === true;
      const editorialNote = (body.editorial_note || '').trim();
      const webhookUrl = `${n8nBaseUrl}/webhook/newsletter-dispatch`;
      let n8nResponse = null;

      try {
        const fetchRes = await fetch(webhookUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ 
            test_mode: isTest, 
            editorial_note: editorialNote, 
            timestamp: new Date().toISOString() 
          })
        });
        n8nResponse = await fetchRes.json().catch(() => null);
      } catch (e) {
        console.warn('[NEWSLETTER API] Webhook n8n niedostępny:', e.message);
      }

      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({
        success: true,
        test_mode: isTest,
        message: isTest 
          ? 'Zlecono wysyłkę testową na Twój adres e-mail.' 
          : 'Zlecono wysyłkę produkcyjną wydania do wszystkich subskrybentów.',
        n8n_result: n8nResponse
      }));
    } catch (err) {
      res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ error: err.message }));
    }
  });

  // 11b. AKCJA: ZBIERANIE ARTYKUŁÓW (INGEST)
  mapRoute('POST', '/actions/ingest', async (req, res) => {
    try {
      const webhookUrl = `${n8nBaseUrl}/webhook/newsletter-collect`;
      let n8nResponse = null;

      try {
        const fetchRes = await fetch(webhookUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ 
            triggered_by: 'dashboard_manual', 
            timestamp: new Date().toISOString() 
          })
        });
        n8nResponse = await fetchRes.json().catch(() => null);
      } catch (e) {
        console.warn('[NEWSLETTER API] Webhook n8n ingest niedostępny:', e.message);
      }

      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({
        success: true,
        message: 'Zlecono uruchomienie zbierania dziennego w n8n.',
        n8n_result: n8nResponse
      }));
    } catch (err) {
      res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ error: err.message }));
    }
  });

  // 12. ARCHIWUM WYDAŃ (EDITIONS ARCHIVE)
  mapRoute('GET', '/editions', async (req, res) => {
    try {
      const q = `
        SELECT id, subject, articles_count, recipient_count, sent_at
        FROM newsletter_editions
        ORDER BY sent_at DESC, id DESC;
      `;
      const result = await pool.query(q);
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify(result.rows));
    } catch (err) {
      res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ error: err.message }));
    }
  });

  mapRoute('GET', '/editions/:id', async (req, res, params) => {
    try {
      const id = parseInt(params.id);
      const q = `
        SELECT id, subject, html_body, articles_count, recipient_count, sent_at
        FROM newsletter_editions
        WHERE id = $1;
      `;
      const result = await pool.query(q, [id]);
      if (result.rows.length === 0) {
        res.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ error: 'Nie znaleziono wydania' }));
        return;
      }
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify(result.rows[0]));
    } catch (err) {
      res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ error: err.message }));
    }
  });

  mapRoute('GET', '/editions/:id/download', async (req, res, params) => {
    try {
      const id = parseInt(params.id);
      const q = `SELECT subject, html_body, sent_at FROM newsletter_editions WHERE id = $1;`;
      const result = await pool.query(q, [id]);
      if (result.rows.length === 0) {
        res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('Wydanie nie istnieje');
        return;
      }
      const row = result.rows[0];
      const dateStr = row.sent_at ? new Date(row.sent_at).toISOString().slice(0, 10) : `edition-${id}`;
      const filename = `newsletter-${dateStr}.html`;
      res.writeHead(200, {
        'Content-Type': 'text/html; charset=utf-8',
        'Content-Disposition': `attachment; filename="${filename}"`
      });
      res.end(row.html_body);
    } catch (err) {
      res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Błąd pobierania pliku: ' + err.message);
    }
  });
};
