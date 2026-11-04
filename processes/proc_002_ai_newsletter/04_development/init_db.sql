-- Inicjalizacja bazy danych PostgreSQL dla procesu Newsletter Technologiczny AI (proc_002_ai_newsletter)
-- Zgodnie z ADR-01 i Step Spec (kroki A.5, B.1, B.2, C.1, C.5)

CREATE TABLE IF NOT EXISTS newsletter_articles (
    id SERIAL PRIMARY KEY,
    link VARCHAR(1024) UNIQUE NOT NULL,
    title VARCHAR(512) NOT NULL,
    content TEXT,
    feed_name VARCHAR(128),
    category VARCHAR(64),
    relevance_score INT CHECK (relevance_score BETWEEN 1 AND 10),
    ai_reasoning TEXT,
    status VARCHAR(32) DEFAULT 'COLLECTED', -- 'COLLECTED', 'APPROVED', 'REJECTED', 'SENT'
    published_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    sent_at TIMESTAMP WITH TIME ZONE
);

CREATE INDEX IF NOT EXISTS idx_newsletter_articles_link ON newsletter_articles(link);
CREATE INDEX IF NOT EXISTS idx_newsletter_articles_status ON newsletter_articles(status);
CREATE INDEX IF NOT EXISTS idx_newsletter_articles_score ON newsletter_articles(relevance_score);
CREATE INDEX IF NOT EXISTS idx_newsletter_articles_sent ON newsletter_articles(sent_at);

CREATE TABLE IF NOT EXISTS newsletter_editions (
    id SERIAL PRIMARY KEY,
    subject VARCHAR(256) NOT NULL,
    html_body TEXT NOT NULL,
    articles_count INT NOT NULL,
    sent_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    recipient_count INT,
    editorial_note TEXT
);

-- Zgodnie z ADR-04: Taksonomia i Źródła
CREATE TABLE IF NOT EXISTS newsletter_categories (
    id SERIAL PRIMARY KEY,
    name VARCHAR(128) NOT NULL UNIQUE,
    interests TEXT NOT NULL,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS newsletter_feeds (
    id SERIAL PRIMARY KEY,
    feed_name VARCHAR(128) NOT NULL,
    feed_url VARCHAR(512) NOT NULL UNIQUE,
    category_id INT REFERENCES newsletter_categories(id) ON DELETE CASCADE,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    last_fetched_at TIMESTAMP WITH TIME ZONE,
    last_error TEXT,
    http_status INTEGER,
    response_time_ms INTEGER,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_newsletter_feeds_active ON newsletter_feeds(is_active);

-- Zgodnie z ADR-06 (BL-02): Subskrybenci
CREATE TABLE IF NOT EXISTS newsletter_subscribers (
    id SERIAL PRIMARY KEY,
    email VARCHAR(255) NOT NULL UNIQUE,
    name VARCHAR(128),
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_newsletter_subscribers_active ON newsletter_subscribers(is_active);

