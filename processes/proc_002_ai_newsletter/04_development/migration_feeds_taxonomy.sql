-- Migracja: Tabele konfiguracji źródeł RSS i taksonomii (proc_002_ai_newsletter v1.1.0)

CREATE TABLE IF NOT EXISTS newsletter_categories (
    id SERIAL PRIMARY KEY,
    name VARCHAR(64) UNIQUE NOT NULL,
    interests TEXT NOT NULL,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS newsletter_feeds (
    id SERIAL PRIMARY KEY,
    category_id INT REFERENCES newsletter_categories(id) ON DELETE CASCADE,
    feed_name VARCHAR(128) NOT NULL,
    feed_url VARCHAR(1024) UNIQUE NOT NULL,
    is_active BOOLEAN DEFAULT TRUE,
    last_fetched_at TIMESTAMP WITH TIME ZONE,
    last_error TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_newsletter_feeds_url ON newsletter_feeds(feed_url);
CREATE INDEX IF NOT EXISTS idx_newsletter_feeds_active ON newsletter_feeds(is_active);

