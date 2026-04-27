CREATE TABLE IF NOT EXISTS ad_performance.meta_daily_perform (
    account_id VARCHAR(50) NOT NULL,
    account_name TEXT,
    ad_id VARCHAR(50) NOT NULL,
    ad_code TEXT,
    date DATE NOT NULL,
    campaign_id VARCHAR(50),
    campaign_name TEXT,
    adset_id VARCHAR(50),
    adset_name TEXT,
    impressions BIGINT DEFAULT 0,
    clicks BIGINT DEFAULT 0,
    ctr NUMERIC(10, 4),
    spend NUMERIC(15, 4),
    cpc NUMERIC(15, 4),
    cpm NUMERIC(15, 4),
    reach BIGINT DEFAULT 0,
    frequency NUMERIC(10, 4),
    actions JSONB,
    conversions JSONB,
    cost_per_action_type JSONB,
    action_values JSONB,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT meta_daily_perform_pkey PRIMARY KEY (account_id, ad_id, date)
);

CREATE INDEX IF NOT EXISTS idx_meta_daily_perform_date ON ad_performance.meta_daily_perform(date);
CREATE INDEX IF NOT EXISTS idx_meta_daily_perform_account ON ad_performance.meta_daily_perform(account_id);
