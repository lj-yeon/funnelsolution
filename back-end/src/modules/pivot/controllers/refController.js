// modules/pivot/controllers/refController.js
const prisma = require('../../../lib/prisma');
const pool = require('../../../lib/supabase');
const { getSupabaseRows } = require('../lib/supabaseCache');

const log = (message, userId = null) => {
  const now = new Date().toISOString().replace('T', ' ').substring(0, 19);
  const userInfo = userId ? ` [user:${userId}]` : '';
  console.log(`[${now}] [pivot/ref]${userInfo} ${message}`);
};

// REF 구간 정의
const REF_PERIODS = [
  {
    key: 'today',
    mysqlCondition: `DATE(c.date) = CURDATE()`,
    supabaseCondition: `date = CURRENT_DATE`,
    adSpendCondition: `spend_date = CURDATE()`,
  },
  {
    key: 'yesterday',
    mysqlCondition: `DATE(c.date) = DATE_SUB(CURDATE(), INTERVAL 1 DAY)`,
    supabaseCondition: `date = CURRENT_DATE - INTERVAL '1 day'`,
    adSpendCondition: `spend_date = DATE_SUB(CURDATE(), INTERVAL 1 DAY)`,
  },
  {
    key: 'last3d',
    mysqlCondition: `DATE(c.date) BETWEEN DATE_SUB(CURDATE(), INTERVAL 3 DAY) AND DATE_SUB(CURDATE(), INTERVAL 1 DAY)`,
    supabaseCondition: `date BETWEEN CURRENT_DATE - INTERVAL '3 days' AND CURRENT_DATE - INTERVAL '1 day'`,
    adSpendCondition: `spend_date BETWEEN DATE_SUB(CURDATE(), INTERVAL 3 DAY) AND DATE_SUB(CURDATE(), INTERVAL 1 DAY)`,
  },
  {
    key: 'last7d',
    mysqlCondition: `DATE(c.date) BETWEEN DATE_SUB(CURDATE(), INTERVAL 7 DAY) AND DATE_SUB(CURDATE(), INTERVAL 1 DAY)`,
    supabaseCondition: `date BETWEEN CURRENT_DATE - INTERVAL '7 days' AND CURRENT_DATE - INTERVAL '1 day'`,
    adSpendCondition: `spend_date BETWEEN DATE_SUB(CURDATE(), INTERVAL 7 DAY) AND DATE_SUB(CURDATE(), INTERVAL 1 DAY)`,
  },
  {
    key: 'last14d',
    mysqlCondition: `DATE(c.date) BETWEEN DATE_SUB(CURDATE(), INTERVAL 14 DAY) AND DATE_SUB(CURDATE(), INTERVAL 1 DAY)`,
    supabaseCondition: `date BETWEEN CURRENT_DATE - INTERVAL '14 days' AND CURRENT_DATE - INTERVAL '1 day'`,
    adSpendCondition: `spend_date BETWEEN DATE_SUB(CURDATE(), INTERVAL 14 DAY) AND DATE_SUB(CURDATE(), INTERVAL 1 DAY)`,
  },
  {
    key: 'last30d',
    mysqlCondition: `DATE(c.date) BETWEEN DATE_SUB(CURDATE(), INTERVAL 30 DAY) AND DATE_SUB(CURDATE(), INTERVAL 1 DAY)`,
    supabaseCondition: `date BETWEEN CURRENT_DATE - INTERVAL '30 days' AND CURRENT_DATE - INTERVAL '1 day'`,
    adSpendCondition: `spend_date BETWEEN DATE_SUB(CURDATE(), INTERVAL 30 DAY) AND DATE_SUB(CURDATE(), INTERVAL 1 DAY)`,
  },
  {
    key: 'all',
    mysqlCondition: null,
    supabaseCondition: null,
    adSpendCondition: null,
  },
];

/**
 * 캐시된 Supabase 행을 날짜 범위로 필터 후 ad_code별 합산
 */
function aggregateSupabaseByAdCode(cachedRows, startDate, endDate) {
  const filtered = (!startDate || !endDate)
    ? cachedRows
    : cachedRows.filter(r => {
        const d = String(r.date).substring(0, 10);
        return d >= startDate && d <= endDate;
      });
  const supMap = new Map();
  for (const row of filtered) {
    if (!row.ad_code) continue;
    const existing = supMap.get(row.ad_code);
    if (existing) {
      existing.impressions += Number(row.impressions) || 0;
      existing.clicks += Number(row.clicks) || 0;
    } else {
      supMap.set(row.ad_code, {
        ad_code: row.ad_code,
        impressions: Number(row.impressions) || 0,
        clicks: Number(row.clicks) || 0,
      });
    }
  }
  return Array.from(supMap.values());
}

/**
 * 한 구간에 대한 url_code별 집계 데이터 조회
 * cachedSupabaseRows: 사전 로드된 캐시 데이터 (메인 피봇과 동일 소스)
 * periodDateRange: { start, end } 또는 null (전체)
 */
const fetchPeriodData = async (period, cachedSupabaseRows, periodDateRange) => {
  const { key, mysqlCondition, adSpendCondition } = period;

  // MySQL: db_valid, db_total per url_code
  const mysqlWhere = mysqlCondition
    ? `WHERE c.data_status IN (0, 1) AND ${mysqlCondition}`
    : `WHERE c.data_status IN (0, 1)`;

  const mysqlQuery = `
    SELECT
      ucs.url_code,
      ucs.ad_title,
      COUNT(CASE WHEN c.data_status = 1 THEN 1 END) AS db_valid,
      COUNT(CASE WHEN c.data_status IN (0, 1) THEN 1 END) AS db_total
    FROM customer_db c
    LEFT JOIN url_code_setting ucs ON c.url_code_setting_id = ucs.id
    ${mysqlWhere}
    GROUP BY ucs.url_code, ucs.ad_title
  `;

  // MySQL: ad_spend per url_code_setting (url_code 조인)
  const adSpendWhere = adSpendCondition ? `WHERE ${adSpendCondition}` : '';
  const adSpendQuery = `
    SELECT
      ucs.url_code,
      SUM(ads.ad_spend) AS ad_spend
    FROM ad_spending ads
    LEFT JOIN url_code_setting ucs ON ads.url_code_setting_id = ucs.id
    ${adSpendWhere}
    GROUP BY ucs.url_code
  `;

  const [mysqlRows, adSpendRows] = await Promise.all([
    prisma.$queryRawUnsafe(mysqlQuery),
    prisma.$queryRawUnsafe(adSpendQuery),
  ]);

  // Supabase: 캐시 데이터에서 기간별 필터 + ad_code별 합산 (직접 조회 X)
  const supabaseRows = periodDateRange
    ? aggregateSupabaseByAdCode(cachedSupabaseRows, periodDateRange.start, periodDateRange.end)
    : aggregateSupabaseByAdCode(cachedSupabaseRows, null, null);

  return { key, mysqlRows, supabaseRows, adSpendRows };
};


const getRefData = async (req, res) => {
  try {
    const { role, userId } = req;

    if (role !== 1 && role !== 2) {
      return res.status(403).json({ success: false, data: null, msg: '접근 권한이 없습니다.' });
    }

    log('REF 데이터 조회 시작', userId);

    // KST 날짜 계산
    const nowKST = new Date(Date.now() + 9 * 60 * 60 * 1000);
    const fmtDate = (d) => d.toISOString().substring(0, 10);
    const subDays = (days) => fmtDate(new Date(nowKST.getTime() - days * 86400000));
    const todayKST = fmtDate(nowKST);
    const yesterdayKST = subDays(1);

    // 기간별 날짜 범위
    const periodDateRanges = {
      today:     { start: todayKST, end: todayKST },
      yesterday: { start: yesterdayKST, end: yesterdayKST },
      last3d:    { start: subDays(3), end: yesterdayKST },
      last7d:    { start: subDays(7), end: yesterdayKST },
      last14d:   { start: subDays(14), end: yesterdayKST },
      last30d:   { start: subDays(30), end: yesterdayKST },
      all:       null,
    };

    // Supabase 캐시 1회 조회 (30일 + 오늘 → 모든 기간 커버)
    // 메인 피봇과 동일한 getSupabaseRows 사용 → 데이터 정합성 보장
    const cachedSupabaseRows = await getSupabaseRows(pool, subDays(30), todayKST);
    log(`Supabase 캐시 로드 완료: ${cachedSupabaseRows.length}건`);

    // 7개 구간 MySQL 병렬 실행 + 캐시 데이터 기간별 필터
    const periodResults = await Promise.all(
      REF_PERIODS.map(p => fetchPeriodData(p, cachedSupabaseRows, periodDateRanges[p.key]))
    );

    // url_code별 결과 집계
    const refMap = {};

    for (const { key, mysqlRows, supabaseRows, adSpendRows } of periodResults) {
      // Supabase Map: ad_code -> { impressions, clicks }
      const supMap = new Map();
      for (const row of supabaseRows) {
        supMap.set(row.ad_code, {
          impressions: Number(row.impressions) || 0,
          clicks: Number(row.clicks) || 0,
        });
      }

      // ad_spend Map: url_code -> ad_spend
      const spendMap = new Map();
      for (const row of adSpendRows) {
        if (row.url_code) {
          spendMap.set(row.url_code, Number(row.ad_spend) || 0);
        }
      }

      // customer_db 기반 url_code 처리
      const processedUrlCodes = new Set();
      for (const row of mysqlRows) {
        const urlCode = row.url_code;
        if (!urlCode) continue;

        if (!refMap[urlCode]) {
          refMap[urlCode] = {};
        }
        processedUrlCodes.add(urlCode);

        const adTitle = row.ad_title;
        const supData = supMap.get(adTitle) || { impressions: 0, clicks: 0 };
        const adSpend = spendMap.get(urlCode) || 0;

        refMap[urlCode][`ref_${key}_ad_spend`]    = adSpend;
        refMap[urlCode][`ref_${key}_clicks`]      = Number(supData.clicks) || 0;
        refMap[urlCode][`ref_${key}_impressions`] = Number(supData.impressions) || 0;
        refMap[urlCode][`ref_${key}_db_valid`]    = Number(row.db_valid) || 0;
        refMap[urlCode][`ref_${key}_db_total`]    = Number(row.db_total) || 0;
      }

      // Supabase에만 있는 ad_code 보충 (customer_db에 없지만 노출수/클릭수 존재)
      // ad_code → url_code 매핑이 필요하므로 url_code_setting 조회
      if (supMap.size > 0) {
        const unprocessedAdCodes = [];
        for (const [adCode] of supMap) {
          // adCode = ad_title, processedUrlCodes에 없는 것만 처리
          let found = false;
          for (const row of mysqlRows) {
            if (row.ad_title === adCode) { found = true; break; }
          }
          if (!found) unprocessedAdCodes.push(adCode);
        }

        if (unprocessedAdCodes.length > 0) {
          const sbPlaceholders = unprocessedAdCodes.map(() => '?').join(',');
          const sbUcsRows = await prisma.$queryRawUnsafe(
            `SELECT url_code, ad_title FROM url_code_setting WHERE ad_title IN (${sbPlaceholders})`,
            ...unprocessedAdCodes
          );

          for (const ucs of sbUcsRows) {
            const urlCode = ucs.url_code;
            if (!urlCode || processedUrlCodes.has(urlCode)) continue;

            if (!refMap[urlCode]) refMap[urlCode] = {};
            const supData = supMap.get(ucs.ad_title) || { impressions: 0, clicks: 0 };
            const adSpend = spendMap.get(urlCode) || 0;

            refMap[urlCode][`ref_${key}_ad_spend`]    = adSpend;
            refMap[urlCode][`ref_${key}_clicks`]      = Number(supData.clicks) || 0;
            refMap[urlCode][`ref_${key}_impressions`] = Number(supData.impressions) || 0;
            refMap[urlCode][`ref_${key}_db_valid`]    = 0;
            refMap[urlCode][`ref_${key}_db_total`]    = 0;
          }
        }
      }
    }

    log(`REF 데이터 조회 완료: ${Object.keys(refMap).length}개 url_code`, userId);

    return res.json({
      success: true,
      data: refMap,
      msg: `${Object.keys(refMap).length}개 url_code REF 데이터 조회 완료`,
    });
  } catch (error) {
    console.error('[pivot/ref] 오류:', error);
    return res.status(500).json({
      success: false,
      data: null,
      msg: 'REF 데이터 조회 중 오류가 발생했습니다.',
    });
  }
};

module.exports = { getRefData };
