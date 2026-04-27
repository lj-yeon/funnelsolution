-- Google Ads 일간 성과 통합 테이블 (광고 + 에셋그룹)
CREATE TABLE IF NOT EXISTS ad_performance.google_daily_perform (
    account_id VARCHAR(20) NOT NULL,
    account_name TEXT,
    ad_id VARCHAR(50) NOT NULL,
    ad_code TEXT,
    date DATE NOT NULL,
    campaign_id VARCHAR(50),
    campaign_name TEXT,

    -- Basic metrics
    impressions BIGINT DEFAULT 0,
    clicks BIGINT DEFAULT 0,
    interactions BIGINT DEFAULT 0,
    conversions NUMERIC(15, 2) DEFAULT 0,
    cost NUMERIC(15, 2) DEFAULT 0,

    -- Rate metrics
    ctr NUMERIC(10, 4) DEFAULT 0,
    interaction_rate NUMERIC(10, 4) DEFAULT 0,
    engagement_rate NUMERIC(10, 4) DEFAULT 0,
    conversions_from_interactions_rate NUMERIC(10, 4) DEFAULT 0,
    all_conversions_from_interactions_rate NUMERIC(10, 4) DEFAULT 0,

    -- Cost metrics
    average_cpc NUMERIC(15, 2) DEFAULT 0,
    cost_per_conversion NUMERIC(15, 2) DEFAULT 0,

    -- Conversion metrics
    conversions_value NUMERIC(15, 2) DEFAULT 0,
    value_per_conversion NUMERIC(15, 2) DEFAULT 0,
    all_conversions NUMERIC(15, 2) DEFAULT 0,
    all_conversions_value NUMERIC(15, 2) DEFAULT 0,
    cross_device_conversions NUMERIC(15, 2) DEFAULT 0,
    view_through_conversions NUMERIC(15, 2) DEFAULT 0,

    -- Engagement metrics
    engagements BIGINT DEFAULT 0,

    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT google_daily_perform_pkey PRIMARY KEY (account_id, ad_id, date)
);

-- 인덱스 생성
CREATE INDEX IF NOT EXISTS idx_google_daily_perform_date ON ad_performance.google_daily_perform(date);
CREATE INDEX IF NOT EXISTS idx_google_daily_perform_account ON ad_performance.google_daily_perform(account_id);

COMMENT ON TABLE ad_performance.google_daily_perform IS 'Google Ads 일간 성과 데이터 (광고 + 에셋그룹 통합)';
COMMENT ON COLUMN ad_performance.google_daily_perform.account_id IS 'Google Ads Customer ID (10자리)';
COMMENT ON COLUMN ad_performance.google_daily_perform.ad_id IS '광고 ID 또는 에셋그룹 ID';
COMMENT ON COLUMN ad_performance.google_daily_perform.ad_code IS '광고 이름 또는 에셋그룹 이름';
COMMENT ON COLUMN ad_performance.google_daily_perform.date IS '데이터 날짜';
