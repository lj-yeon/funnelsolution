CREATE TABLE IF NOT EXISTS ad_performance.tiktok_daily_perform (
    account_id VARCHAR(50) NOT NULL,
    account_name TEXT,
    ad_id VARCHAR(50) NOT NULL,
    ad_code TEXT,
    date DATE NOT NULL,
    campaign_id VARCHAR(50),
    campaign_name TEXT,
    adgroup_id VARCHAR(50),
    ad_name TEXT,
    impressions BIGINT DEFAULT 0,
    clicks BIGINT DEFAULT 0,
    ctr NUMERIC(10, 4),
    spend NUMERIC(15, 4),
    cpc NUMERIC(15, 4),
    cpm NUMERIC(15, 4),
    conversion BIGINT DEFAULT 0,
    conversion_rate NUMERIC(10, 4),
    cost_per_conversion NUMERIC(15, 4),
    video_play_actions BIGINT DEFAULT 0,
    video_watched_2s BIGINT DEFAULT 0,
    video_watched_6s BIGINT DEFAULT 0,
    video_views_p25 BIGINT DEFAULT 0,
    video_views_p50 BIGINT DEFAULT 0,
    video_views_p75 BIGINT DEFAULT 0,
    video_views_p100 BIGINT DEFAULT 0,
    follows BIGINT DEFAULT 0,
    likes BIGINT DEFAULT 0,
    comments BIGINT DEFAULT 0,
    shares BIGINT DEFAULT 0,
    reach BIGINT DEFAULT 0,
    frequency NUMERIC(10, 4),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT tiktok_daily_perform_pkey PRIMARY KEY (account_id, ad_id, date)
);

CREATE INDEX IF NOT EXISTS idx_tiktok_daily_perform_date ON ad_performance.tiktok_daily_perform(date);
CREATE INDEX IF NOT EXISTS idx_tiktok_daily_perform_account ON ad_performance.tiktok_daily_perform(account_id);
