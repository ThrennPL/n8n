-- Inicjalizacja bazy danych PostgreSQL dla procesu Deals Radar (proc_001_deals_radar)
-- Zgodnie z ADR-05 i Step Spec (kroki A.3, B.1, B.3, C.1, C.3)

CREATE TABLE IF NOT EXISTS deals (
    id SERIAL PRIMARY KEY,
    canonical_url_hash VARCHAR(64) UNIQUE NOT NULL, -- SHA-256 canonical_url
    source VARCHAR(50) NOT NULL,                    -- 'pepper', 'reddit'
    title TEXT NOT NULL,
    url TEXT NOT NULL,
    status VARCHAR(20) DEFAULT 'NEW',              -- 'NEW', 'EVALUATED', 'NOTIFIED', 'IGNORED'
    deal_score INT,                                 -- 1 - 100
    deal_type VARCHAR(50),                          -- 'price_error', 'bundle', 'cloud_credit', 'other'
    extracted_data JSONB,                           -- Pełna struktura z modelu LLM
    raw_payload JSONB,                              -- Surowy post ze źródła
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    evaluated_at TIMESTAMP WITH TIME ZONE,
    notified_at TIMESTAMP WITH TIME ZONE,
    telegram_sent BOOLEAN DEFAULT FALSE
);

CREATE INDEX IF NOT EXISTS idx_deals_hash ON deals(canonical_url_hash);
CREATE INDEX IF NOT EXISTS idx_deals_status ON deals(status);
CREATE INDEX IF NOT EXISTS idx_deals_score ON deals(deal_score);

-- Tabela konfiguracji systemowej (np. dynamiczny identyfikator czatu Telegram bez hardcodowania sekretów)
CREATE TABLE IF NOT EXISTS system_settings (
    key VARCHAR(50) PRIMARY KEY,
    value TEXT
);


