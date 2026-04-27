// modules/pivot/lib/supabaseCache.js
//
// [역할] 피봇 테이블 전용 Supabase 광고 성과 데이터 캐시 모듈
// 피봇 페이지는 날짜 범위 조회를 반복하며, Supabase 직접 조회는 응답이 느리다.
// 날짜별 JSON 파일로 캐싱하여 이후 동일 날짜 요청은 파일에서 즉시 반환한다.
// 이 캐시는 피봇 기능에서만 사용하며, 다른 모듈에서는 pool.query를 직접 호출한다.

const fs = require('fs');
const path = require('path');

// 캐시 디렉토리: back-end/cache/supabase/
// __dirname = back-end/src/modules/pivot/lib → 5단계 상위가 back-end/
// 소스 트리 바깥(cache/)에 두는 이유: 배포/재시작 시 소스 변경과 독립적으로 캐시 유지 가능
const CACHE_DIR = path.join(__dirname, '../../../../../cache/supabase');

// ad_code 매핑 캐시 파일
const AD_CODE_MAPPING_FILE = path.join(CACHE_DIR, 'ad_code_mapping.json');

// 날짜 문자열(YYYY-MM-DD)을 받아 캐시 파일 전체 경로 반환
function getCacheFilePath(dateStr) {
  return path.join(CACHE_DIR, `${dateStr}.json`);
}

// 특정 날짜의 캐시 파일이 존재하면 파싱된 배열 반환, 없으면 null 반환
function loadCacheFile(dateStr) {
  const filePath = getCacheFilePath(dateStr);
  try {
    if (fs.existsSync(filePath)) {
      return JSON.parse(fs.readFileSync(filePath, 'utf8'));
    }
  } catch (e) {
    // JSON 손상 등 — null 반환하여 missing으로 처리
  }
  return null;
}

// 날짜별 rows 배열을 JSON 파일로 저장 (이미 존재하면 overwrite)
function saveCacheFile(dateStr, rows) {
  try {
    if (!fs.existsSync(CACHE_DIR)) {
      fs.mkdirSync(CACHE_DIR, { recursive: true });
    }
    fs.writeFileSync(getCacheFilePath(dateStr), JSON.stringify(rows), 'utf8');
  } catch (e) {
    // 디스크 풀/권한 오류 — 무시하고 계속 (캐시 실패 시 다음 요청에서 재시도)
  }
}

// YYYY-MM-DD 문자열을 Date 객체로 변환 (UTC 자정 기준)
function parseDate(dateStr) {
  return new Date(`${dateStr}T00:00:00Z`);
}

// Date 객체를 YYYY-MM-DD 문자열로 변환
function formatDate(date) {
  return date.toISOString().substring(0, 10);
}

// KST 기준 오늘 날짜 문자열 반환
function getTodayKST() {
  return formatDate(new Date(Date.now() + 9 * 60 * 60 * 1000));
}

// startDate부터 endDate까지 날짜 문자열 배열 반환 (양 끝 포함)
function getDateRange(startDate, endDate) {
  const dates = [];
  const current = parseDate(startDate);
  const end = parseDate(endDate);
  while (current <= end) {
    dates.push(formatDate(current));
    current.setUTCDate(current.getUTCDate() + 1);
  }
  return dates;
}

// Date 객체 또는 문자열에서 YYYY-MM-DD 형식의 날짜 문자열 추출
// pg가 DATE 타입을 로컬 시간 기준 Date 객체로 반환하므로
// toISOString()(UTC 기준)을 쓰면 KST 서버에서 하루 밀림 발생
// → getFullYear/getMonth/getDate(로컬 시간) 기준으로 추출
function extractDateStr(dateVal) {
  if (dateVal instanceof Date) {
    const y = dateVal.getFullYear();
    const m = String(dateVal.getMonth() + 1).padStart(2, '0');
    const d = String(dateVal.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }
  return String(dateVal).substring(0, 10);
}

// Supabase에서 지정 날짜 범위의 광고 성과 데이터를 fetch
// meta / google / tiktok 세 테이블을 UNION ALL로 한 번에 조회한다.
async function fetchFromSupabase(pool, fetchStart, fetchEnd) {
  const query = `
    SELECT
      ad_code,
      campaign_name,
      adset_name AS ad_group_name,
      MAX(account_name) AS account_name,
      SUM(impressions) AS impressions,
      SUM(clicks) AS clicks,
      SUM(spend) AS ad_spend_platform,
      'meta' AS platform,
      date
    FROM ad_performance.meta_daily_perform
    WHERE date BETWEEN $1 AND $2
    GROUP BY ad_code, campaign_name, adset_name, date

    UNION ALL

    SELECT
      ad_code,
      campaign_name,
      ad_group_name,
      MAX(account_name) AS account_name,
      SUM(impressions) AS impressions,
      SUM(clicks) AS clicks,
      SUM(cost) AS ad_spend_platform,
      'google' AS platform,
      date
    FROM ad_performance.google_daily_perform
    WHERE date BETWEEN $1 AND $2
    GROUP BY ad_code, campaign_name, ad_group_name, date

    UNION ALL

    SELECT
      ad_code,
      campaign_name,
      adgroup_name AS ad_group_name,
      MAX(account_name) AS account_name,
      SUM(impressions) AS impressions,
      SUM(clicks) AS clicks,
      SUM(spend) AS ad_spend_platform,
      'tiktok' AS platform,
      date
    FROM ad_performance.tiktok_daily_perform
    WHERE date BETWEEN $1 AND $2
    GROUP BY ad_code, campaign_name, adgroup_name, date
  `;
  const result = await pool.query(query, [fetchStart, fetchEnd]);
  return result.rows;
}

// ---------------------------------------------------------------------------
// ad_code 매핑 업데이트: fetch 결과에서 ad_code → campaign_name/ad_group_name 추출
// 기존 매핑 파일에 머지 (기존 매핑 보존, 새 매핑으로 덮어씌움)
// ---------------------------------------------------------------------------
function updateAdCodeMapping(rows) {
  let existing = [];
  try {
    if (fs.existsSync(AD_CODE_MAPPING_FILE)) {
      existing = JSON.parse(fs.readFileSync(AD_CODE_MAPPING_FILE, 'utf8'));
    }
  } catch (e) { /* ignore */ }

  // 기존 매핑 로드
  const map = new Map();
  for (const row of existing) {
    if (row.ad_code && row.campaign_name) {
      map.set(row.ad_code, { ad_code: row.ad_code, campaign_name: row.campaign_name, ad_group_name: row.ad_group_name || null });
    }
  }

  // 새 매핑으로 덮어씌움
  for (const row of rows) {
    if (row.ad_code && row.campaign_name) {
      map.set(row.ad_code, { ad_code: row.ad_code, campaign_name: row.campaign_name, ad_group_name: row.ad_group_name || null });
    }
  }

  if (!fs.existsSync(CACHE_DIR)) fs.mkdirSync(CACHE_DIR, { recursive: true });
  fs.writeFileSync(AD_CODE_MAPPING_FILE, JSON.stringify(Array.from(map.values())), 'utf8');
}

// ---------------------------------------------------------------------------
// fetchedRows를 날짜별로 분류하여 캐시 파일에 저장
// ---------------------------------------------------------------------------
function saveFetchedRows(fetchedRows, fetchStart, fetchEnd) {
  const byDate = new Map();
  for (const row of fetchedRows) {
    const dateStr = extractDateStr(row.date);
    const cacheRow = {
      ad_code: row.ad_code,
      campaign_name: row.campaign_name,
      ad_group_name: row.ad_group_name,
      account_name: row.account_name || null,
      impressions: row.impressions,
      clicks: row.clicks,
      ad_spend_platform: row.ad_spend_platform,
      platform: row.platform,
      date: dateStr,
    };
    if (!byDate.has(dateStr)) byDate.set(dateStr, []);
    byDate.get(dateStr).push(cacheRow);
  }

  const fetchRange = getDateRange(fetchStart, fetchEnd);
  for (const dateStr of fetchRange) {
    saveCacheFile(dateStr, byDate.get(dateStr) || []);
  }
}

/**
 * 피봇 테이블용 Supabase 광고 성과 데이터를 캐시를 통해 반환한다.
 *
 * - 당일(KST) 첫 호출 시: 최근 2일 캐시 파일이 오늘 갱신되지 않았으면 stale 처리 → 재fetch
 * - missing 날짜 발생 시: earliest_missing -2일 버퍼로 Supabase fetch → 캐시 저장 + 매핑 머지
 */
async function getSupabaseRows(pool, startDate, endDate) {
  if (!startDate || !endDate) {
    return [];
  }

  const allDates = getDateRange(startDate, endDate);

  // 어제/오늘은 매 요청마다 항상 Supabase에서 최신 데이터를 가져옴 (캐시 무효화)
  // 그 이전 날짜는 변동이 없으므로 캐시를 영구적으로 사용
  const todayKST = getTodayKST();
  const yesterday = formatDate(new Date(parseDate(todayKST).getTime() - 24 * 60 * 60 * 1000));

  for (const d of allDates) {
    if (d === todayKST || d === yesterday) {
      const filePath = getCacheFilePath(d);
      if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
      }
    }
  }

  // 캐시 파일이 없는 날짜를 탐색 (정렬 보장)
  const missingDates = allDates.filter((d) => loadCacheFile(d) === null).sort();

  if (missingDates.length > 0) {
    const earliestMissing = parseDate(missingDates[0]);
    earliestMissing.setUTCDate(earliestMissing.getUTCDate() - 2);
    const fetchStart = formatDate(earliestMissing);
    const fetchEnd = endDate;

    const fetchedRows = await fetchFromSupabase(pool, fetchStart, fetchEnd);

    // 날짜별 캐시 파일 저장
    saveFetchedRows(fetchedRows, fetchStart, fetchEnd);

    // ad_code 매핑 업데이트
    updateAdCodeMapping(fetchedRows);
  }

  // 전체 요청 범위의 캐시 파일을 읽어 하나의 배열로 합쳐 반환
  const result = [];
  for (const dateStr of allDates) {
    const cached = loadCacheFile(dateStr);
    if (cached) {
      for (const row of cached) {
        result.push(row);
      }
    }
  }
  return result;
}

/**
 * 최신화 시 호출: 해당 날짜 -2일 ~ 해당 날짜 범위를 강제 재fetch하여
 * 캐시 파일 오버라이트 + ad_code 매핑 머지
 */
async function refreshCache(pool, targetDate) {
  const end = parseDate(targetDate);
  const start = parseDate(targetDate);
  start.setUTCDate(start.getUTCDate() - 2);
  const fetchStart = formatDate(start);
  const fetchEnd = formatDate(end);

  const fetchedRows = await fetchFromSupabase(pool, fetchStart, fetchEnd);

  saveFetchedRows(fetchedRows, fetchStart, fetchEnd);
  updateAdCodeMapping(fetchedRows);
}

/**
 * ad_code → campaign_name, ad_group_name 매핑을 파일에서 읽어 반환한다.
 * Supabase 직접 쿼리 없음 — getSupabaseRows/refreshCache에서 매핑이 갱신됨.
 */
async function getAdCodeMapping() {
  try {
    if (fs.existsSync(AD_CODE_MAPPING_FILE)) {
      const rows = JSON.parse(fs.readFileSync(AD_CODE_MAPPING_FILE, 'utf8'));
      const map = new Map();
      for (const row of rows) {
        if (row.ad_code && row.campaign_name && !map.has(row.ad_code)) {
          map.set(row.ad_code, { campaign_name: row.campaign_name, ad_group_name: row.ad_group_name || null });
        }
      }
      return map;
    }
  } catch (e) { /* ignore */ }
  return new Map();
}

module.exports = { getSupabaseRows, getAdCodeMapping, refreshCache };
