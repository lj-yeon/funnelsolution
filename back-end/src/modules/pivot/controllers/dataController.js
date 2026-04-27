// modules/pivot/controllers/dataController.js
const prisma = require('../../../lib/prisma');
const pool = require('../../../lib/supabase');

// Supabase 광고 성과 데이터는 캐시를 통해 가져온다.
// 이유: Supabase 직접 조회는 응답이 느리고, D-2 이전 데이터는 이후 변경되지 않으므로
//       날짜별 JSON 파일 캐싱으로 응답 속도를 개선한다. (피봇 전용 캐시)
const { getSupabaseRows, getAdCodeMapping } = require('../lib/supabaseCache');

const log = (message, userId = null) => {
  const now = new Date().toISOString().replace('T', ' ').substring(0, 19);
  const userInfo = userId ? ` [user:${userId}]` : '';
  console.log(`[${now}] [pivot/data]${userInfo} ${message}`);
};

const getPivotData = async (req, res) => {
  try {
    const { role, userId } = req;

    if (role !== 1 && role !== 2) {
      return res.status(403).json({ success: false, data: null, msg: '접근 권한이 없습니다.' });
    }

    // 프론트엔드: startDate/endDate, 백엔드: start_date/end_date 둘 다 허용
    const start_date = req.body.start_date || req.body.startDate;
    const end_date   = req.body.end_date   || req.body.endDate;

    log(`데이터 조회 시작 (start_date: ${start_date}, end_date: ${end_date})`, userId);

    // ===== MySQL 쿼리 =====
    let mysqlQuery;
    let mysqlParams = [];

    const mysqlBase = `
      SELECT
        DATE(c.date) AS date,
        IFNULL(hn.public_name, hn.name) AS hospital_name,
        ac.name AS account_name,
        ucs.ad_title,
        ucs.source_link,
        ucs.url_code,
        ucs.id AS url_code_setting_id,
        COALESCE(u_marketer.name, ucs.marketer) AS marketer,
        COALESCE(u_creator.name, ucs.creator) AS creator,
        COALESCE(co_ct.name, ucs.content_type) AS content_type,
        COALESCE(co_r.name, ucs.region) AS region,
        CAST(ucs.event_name_id AS UNSIGNED) AS event_name_id_num,
        en.name AS event_name,
        COUNT(CASE WHEN c.data_status = 1 THEN 1 END) AS db_valid,
        COUNT(CASE WHEN c.data_status IN (0, 1) THEN 1 END) AS db_total,
        COUNT(CASE WHEN c.data_status = 0 THEN 1 END) AS db_duplicate,
        COUNT(CASE WHEN t.call_history IN ('예약', '재예약') THEN 1 END) AS reservation,
        COUNT(CASE WHEN t.visit_status IN ('결제', '상담') THEN 1 END) AS visit,
        COUNT(CASE WHEN t.visit_status = '결제' THEN 1 END) AS consultation,
        COALESCE(SUM(CASE WHEN t.visit_status = '결제' THEN t.total_payment END), 0) AS payment_amount,
        COUNT(CASE WHEN t.call_history = '무효디비' THEN 1 END) AS db_invalid,
        COUNT(CASE WHEN t.call_history IN ('예약', '재예약') AND t.reservation_date < NOW() AND t.visit_status IN ('결제', '상담') THEN 1 END) AS promise_visit,
        COUNT(CASE WHEN t.call_history IN ('예약', '재예약') AND t.reservation_date < NOW() THEN 1 END) AS promise_reservation
      FROM customer_db c
      LEFT JOIN url_code_setting ucs ON c.url_code_setting_id = ucs.id
      LEFT JOIN hospital_name hn ON ucs.hospital_name_id = hn.id
      LEFT JOIN advertising_company ac ON ucs.advertising_company_id = ac.id
      LEFT JOIN event_name en ON CAST(ucs.event_name_id AS UNSIGNED) = en.id
      LEFT JOIN code_option co_r ON co_r.type = 'region' AND co_r.id = CAST(ucs.region AS UNSIGNED)
      LEFT JOIN code_option co_ct ON co_ct.type = 'content_type' AND co_ct.id = CAST(ucs.content_type AS UNSIGNED)
      LEFT JOIN user u_marketer ON u_marketer.user_id = CAST(ucs.marketer AS UNSIGNED)
      LEFT JOIN user u_creator ON u_creator.user_id = CAST(ucs.creator AS UNSIGNED)
      LEFT JOIN tm t ON t.customer_id = c.id
      WHERE c.data_status IN (0, 1)
    `;

    if (start_date && end_date) {
      mysqlQuery = mysqlBase + `
        AND DATE(c.date) BETWEEN ? AND ?
        GROUP BY
          DATE(c.date),
          ucs.id, hn.id, ac.id, en.id
      `;
      mysqlParams = [start_date, end_date];
    } else {
      mysqlQuery = mysqlBase + `
        GROUP BY
          DATE(c.date),
          ucs.id, hn.id, ac.id, en.id
      `;
    }

    // ===== ad_spending MySQL 쿼리 =====
    // url_code_setting_id + spend_date 단위로 집계하여, customer_db 행이 없는 날짜의
    // ad_spend도 누락 없이 포함할 수 있도록 한다.
    const adSpendingQuery = start_date && end_date
      ? `SELECT url_code_setting_id, DATE(spend_date) AS spend_date, SUM(ad_spend) AS ad_spend
         FROM ad_spending
         WHERE spend_date BETWEEN ? AND ?
         GROUP BY url_code_setting_id, DATE(spend_date)`
      : `SELECT url_code_setting_id, DATE(spend_date) AS spend_date, SUM(ad_spend) AS ad_spend
         FROM ad_spending
         GROUP BY url_code_setting_id, DATE(spend_date)`;
    const adSpendingParams = start_date && end_date ? [start_date, end_date] : [];

    // ===== 병렬 실행 =====
    // Supabase 데이터는 캐시를 통해 가져온다.
    // start_date/end_date가 없는 전체 조회의 경우 getSupabaseRows는 빈 배열을 반환한다.
    // 이유: 전체 조회는 날짜 범위가 없어 캐시 효과가 없고, 운영상 거의 사용되지 않으므로
    //       Supabase 직접 조회 없이 빈 배열로 처리하여 성능 예측을 단순화한다.
    const [mysqlRows, supabaseRows, adSpendingRows] = await Promise.all([
      prisma.$queryRawUnsafe(mysqlQuery, ...mysqlParams),
      getSupabaseRows(pool, start_date, end_date),
      prisma.$queryRawUnsafe(adSpendingQuery, ...adSpendingParams),
    ]);

    // ad_code 정적 매핑 - 실패해도 API 동작에 영향 없음
    let adCodeMap = new Map();
    try {
      adCodeMap = await getAdCodeMapping();
    } catch (e) {
      // 실패 시 빈 Map 유지 (fallback 없이 기존 동작)
    }

    // ===== Supabase Map 구성: key = `${ad_code}_${date}` =====
    // supabaseRows는 이미 배열이므로 .rows 접근 불필요
    const supabaseMap = new Map();
    for (const row of supabaseRows) {
      const dateStr = row.date instanceof Date
        ? row.date.toISOString().substring(0, 10)
        : String(row.date).substring(0, 10);
      const key = `${row.ad_code}_${dateStr}`;
      if (!supabaseMap.has(key)) {
        supabaseMap.set(key, {
          impressions: Number(row.impressions) || 0,
          clicks: Number(row.clicks) || 0,
          ad_spend_platform: Number(row.ad_spend_platform) || 0,
          campaign_name: row.campaign_name || null,
          ad_group_name: row.ad_group_name || null,
          account_name: row.account_name || null,
          platform: row.platform || null,
        });
      } else {
        const existing = supabaseMap.get(key);
        supabaseMap.set(key, {
          impressions: existing.impressions + (Number(row.impressions) || 0),
          clicks: existing.clicks + (Number(row.clicks) || 0),
          ad_spend_platform: existing.ad_spend_platform + (Number(row.ad_spend_platform) || 0),
          campaign_name: existing.campaign_name || row.campaign_name || null,
          ad_group_name: existing.ad_group_name || row.ad_group_name || null,
          account_name: existing.account_name || row.account_name || null,
          platform: existing.platform || row.platform || null,
        });
      }
    }

    // ===== 오늘(KST) url_code별 노출수 맵 구성 (운영상태 계산용) =====
    const todayKST = new Date(Date.now() + 9 * 60 * 60 * 1000).toISOString().substring(0, 10);
    const isTodayInRange = start_date && end_date && start_date <= todayKST && todayKST <= end_date;
    let todaySupabaseRows;
    if (isTodayInRange) {
      todaySupabaseRows = supabaseRows.filter(r => {
        const d = r.date instanceof Date ? r.date.toISOString().substring(0, 10) : String(r.date).substring(0, 10);
        return d === todayKST;
      });
    } else {
      todaySupabaseRows = await getSupabaseRows(pool, todayKST, todayKST);
    }
    const todayImpressionsMap = {};
    for (const row of todaySupabaseRows) {
      if (!row.ad_code) continue;
      todayImpressionsMap[row.ad_code] = (todayImpressionsMap[row.ad_code] || 0) + (Number(row.impressions) || 0);
    }

    // ===== ad_spending Map 구성: key = `${url_code_setting_id}_${spend_date}` =====
    // 날짜 단위로 키를 구성하여, customer_db 행이 없는 날짜도 ad_spend를 추적할 수 있도록 한다.
    const adSpendingMap = new Map();
    for (const row of adSpendingRows) {
      if (row.url_code_setting_id == null) continue;
      const ucsKey = String(Number(row.url_code_setting_id));
      const dateKey = row.spend_date instanceof Date
        ? row.spend_date.toISOString().substring(0, 10)
        : String(row.spend_date).substring(0, 10);
      const key = `${ucsKey}_${dateKey}`;
      adSpendingMap.set(key, (adSpendingMap.get(key) || 0) + (Number(row.ad_spend) || 0));
    }

    // ===== MySQL rows와 병합 =====
    // customer_db에 존재하는 행에 대해 날짜 단위 adSpendingMap 키로 ad_spend를 조회한다.
    // adSpendAssigned Set은 더 이상 필요하지 않다 (날짜 단위 키로 중복 없이 매칭).
    const consumedAdSpendKeys = new Set(
      mysqlRows.map((row) => {
        const ucsKey = String(Number(row.url_code_setting_id));
        const dateStr = row.date instanceof Date
          ? row.date.toISOString().substring(0, 10)
          : String(row.date).substring(0, 10);
        return `${ucsKey}_${dateStr}`;
      })
    );

    const mergedRows = mysqlRows.map((row) => {
      const dateStr = row.date instanceof Date
        ? row.date.toISOString().substring(0, 10)
        : String(row.date).substring(0, 10);

      const supabaseKey = `${row.ad_title}_${dateStr}`;
      const supabaseData = supabaseMap.get(supabaseKey) || {
        impressions: 0,
        clicks: 0,
        ad_spend_platform: 0,
        campaign_name: null,
        ad_group_name: null,
        account_name: null,
        platform: null,
      };

      const ucsKey = String(Number(row.url_code_setting_id));
      const adSpendKey = `${ucsKey}_${dateStr}`;
      const adSpend = adSpendingMap.get(adSpendKey) || 0;

      return {
        date: dateStr,
        hospital_name: row.hospital_name || null,
        account_name: row.account_name || null,
        ad_title: row.ad_title || null,
        source_link: row.source_link || null,
        url_code: row.url_code || null,
        marketer: row.marketer || null,
        creator: row.creator || null,
        content_type: row.content_type || null,
        region: row.region || null,
        event_name_id_num: row.event_name_id_num !== null ? Number(row.event_name_id_num) : null,
        event_name: row.event_name || null,
        db_valid: Number(row.db_valid) || 0,
        db_total: Number(row.db_total) || 0,
        db_duplicate: Number(row.db_duplicate) || 0,
        reservation: Number(row.reservation) || 0,
        visit: Number(row.visit) || 0,
        consultation: Number(row.consultation) || 0,
        payment_amount: Number(row.payment_amount) || 0,
        db_invalid: Number(row.db_invalid) || 0,
        promise_visit: Number(row.promise_visit) || 0,
        promise_reservation: Number(row.promise_reservation) || 0,
        impressions: supabaseData.impressions,
        clicks: supabaseData.clicks,
        ad_spend_platform: supabaseData.ad_spend_platform,
        campaign_name: supabaseData.campaign_name || adCodeMap.get(row.ad_title)?.campaign_name || null,
        ad_group_name: supabaseData.ad_group_name || adCodeMap.get(row.ad_title)?.ad_group_name || null,
        // 광고플랫폼: MySQL advertising_company.name이 정확한 플랫폼명(GDN(1), 메타, 틱톡 등)을 가짐
        // Supabase platform('meta'/'google'/'tiktok')은 fallback으로만 사용
        platform: row.account_name || supabaseData.platform || null,
        // 계정명: Supabase account_name이 실제 API 계정명(E계정, D계정 등)을 가짐
        account_name: supabaseData.account_name || null,
        ad_spend: adSpend,
      };
    });

    // ===== customer_db 행이 없는 UCS+날짜 조합의 ad_spend 보충 =====
    // adSpendingMap에는 있지만 mysqlRows에 없는 (UCS ID, 날짜) 쌍을 찾아 빈 행으로 추가한다.
    // 이유: ad_spending 레코드는 있지만 해당 기간에 customer_db 행이 없는 UCS의 광고비가
    //       누락되지 않도록 보장한다.
    const missingEntries = []; // { ucsId, dateStr, adSpend }
    for (const [key, amount] of adSpendingMap) {
      if (!consumedAdSpendKeys.has(key)) {
        // key 형식: "${ucsId}_${YYYY-MM-DD}" → 첫 번째 _ 기준으로만 분리
        const underscoreIdx = key.indexOf('_');
        const ucsId = key.substring(0, underscoreIdx);
        const dateStr = key.substring(underscoreIdx + 1);
        missingEntries.push({ ucsId, dateStr, adSpend: amount });
      }
    }

    if (missingEntries.length > 0) {
      const missingUcsIds = [...new Set(missingEntries.map(e => Number(e.ucsId)))];
      const placeholders = missingUcsIds.map(() => '?').join(',');
      const missingUcsQuery = `
        SELECT ucs.id, ucs.ad_title, ucs.url_code,
               COALESCE(u_marketer.name, ucs.marketer) AS marketer,
               COALESCE(u_creator.name, ucs.creator) AS creator,
               COALESCE(co_ct.name, ucs.content_type) AS content_type,
               COALESCE(co_r.name, ucs.region) AS region,
               CAST(ucs.event_name_id AS UNSIGNED) AS event_name_id_num,
               IFNULL(hn.public_name, hn.name) AS hospital_name,
               ac.name AS account_name,
               en.name AS event_name
        FROM url_code_setting ucs
        LEFT JOIN hospital_name hn ON ucs.hospital_name_id = hn.id
        LEFT JOIN advertising_company ac ON ucs.advertising_company_id = ac.id
        LEFT JOIN event_name en ON CAST(ucs.event_name_id AS UNSIGNED) = en.id
        LEFT JOIN code_option co_r ON co_r.type = 'region' AND co_r.id = CAST(ucs.region AS UNSIGNED)
        LEFT JOIN code_option co_ct ON co_ct.type = 'content_type' AND co_ct.id = CAST(ucs.content_type AS UNSIGNED)
        LEFT JOIN user u_marketer ON u_marketer.user_id = CAST(ucs.marketer AS UNSIGNED)
        LEFT JOIN user u_creator ON u_creator.user_id = CAST(ucs.creator AS UNSIGNED)
        WHERE ucs.id IN (${placeholders})
      `;
      const missingUcsRows = await prisma.$queryRawUnsafe(missingUcsQuery, ...missingUcsIds);
      const missingUcsMap = new Map(missingUcsRows.map(r => [String(Number(r.id)), r]));

      for (const { ucsId, dateStr, adSpend } of missingEntries) {
        const ucs = missingUcsMap.get(ucsId) || {};
        const supabaseKey = `${ucs.ad_title || ''}_${dateStr}`;
        const supabaseData = supabaseMap.get(supabaseKey) || {
          impressions: 0,
          clicks: 0,
          ad_spend_platform: 0,
          campaign_name: null,
          ad_group_name: null,
          account_name: null,
          platform: null,
        };
        mergedRows.push({
          date: dateStr,
          hospital_name: ucs.hospital_name || null,
          account_name: ucs.account_name || null,
          ad_title: ucs.ad_title || null,
          source_link: ucs.source_link || null,
          url_code: ucs.url_code || null,
          marketer: ucs.marketer || null,
          creator: ucs.creator || null,
          content_type: ucs.content_type || null,
          region: ucs.region || null,
          event_name_id_num: ucs.event_name_id_num !== null ? Number(ucs.event_name_id_num) : null,
          event_name: ucs.event_name || null,
          db_valid: 0,
          db_total: 0,
          db_duplicate: 0,
          reservation: 0,
          visit: 0,
          consultation: 0,
          payment_amount: 0,
          db_invalid: 0,
          promise_visit: 0,
          promise_reservation: 0,
          impressions: supabaseData.impressions,
          clicks: supabaseData.clicks,
          ad_spend_platform: supabaseData.ad_spend_platform,
          campaign_name: supabaseData.campaign_name || adCodeMap.get(ucs.ad_title)?.campaign_name || null,
          ad_group_name: supabaseData.ad_group_name || adCodeMap.get(ucs.ad_title)?.ad_group_name || null,
          platform: ucs.account_name || supabaseData.platform || null,
          account_name: supabaseData.account_name || null,
          ad_spend: adSpend,
        });
      }
    }

    // ===== Supabase에만 있는 (ad_code + 날짜) 조합 보충 =====
    // customer_db와 ad_spending 모두에 없지만 Supabase에 노출수/클릭수가 있는 행을
    // 빈 행(db=0, ad_spend=0)으로 추가하여 피봇 합계에서 누락 방지
    const consumedSupabaseKeys = new Set(
      mergedRows.map(row => `${row.ad_title || ''}_${row.date}`)
    );

    const missingSbEntries = [];
    for (const [key, data] of supabaseMap) {
      if (!consumedSupabaseKeys.has(key) && (data.impressions > 0 || data.clicks > 0)) {
        // key = "ad_code_YYYY-MM-DD" → 날짜는 마지막 10자 (ad_code에 _ 포함 가능)
        const dateStr = key.slice(-10);
        const adCode = key.slice(0, -11);
        missingSbEntries.push({ adCode, dateStr, ...data });
      }
    }

    if (missingSbEntries.length > 0) {
      const missingSbAdCodes = [...new Set(missingSbEntries.map(e => e.adCode))];
      const sbPlaceholders = missingSbAdCodes.map(() => '?').join(',');
      const missingSbUcsQuery = `
        SELECT ucs.id, ucs.ad_title, ucs.url_code,
               COALESCE(u_marketer.name, ucs.marketer) AS marketer,
               COALESCE(u_creator.name, ucs.creator) AS creator,
               COALESCE(co_ct.name, ucs.content_type) AS content_type,
               COALESCE(co_r.name, ucs.region) AS region,
               CAST(ucs.event_name_id AS UNSIGNED) AS event_name_id_num,
               IFNULL(hn.public_name, hn.name) AS hospital_name,
               ac.name AS account_name,
               en.name AS event_name,
               ucs.source_link
        FROM url_code_setting ucs
        LEFT JOIN hospital_name hn ON ucs.hospital_name_id = hn.id
        LEFT JOIN advertising_company ac ON ucs.advertising_company_id = ac.id
        LEFT JOIN event_name en ON CAST(ucs.event_name_id AS UNSIGNED) = en.id
        LEFT JOIN code_option co_r ON co_r.type = 'region' AND co_r.id = CAST(ucs.region AS UNSIGNED)
        LEFT JOIN code_option co_ct ON co_ct.type = 'content_type' AND co_ct.id = CAST(ucs.content_type AS UNSIGNED)
        LEFT JOIN user u_marketer ON u_marketer.user_id = CAST(ucs.marketer AS UNSIGNED)
        LEFT JOIN user u_creator ON u_creator.user_id = CAST(ucs.creator AS UNSIGNED)
        WHERE ucs.ad_title IN (${sbPlaceholders})
      `;
      const missingSbUcsRows = await prisma.$queryRawUnsafe(missingSbUcsQuery, ...missingSbAdCodes);
      const missingSbUcsMap = new Map(missingSbUcsRows.map(r => [r.ad_title, r]));

      for (const entry of missingSbEntries) {
        const ucs = missingSbUcsMap.get(entry.adCode) || {};
        mergedRows.push({
          date: entry.dateStr,
          hospital_name: ucs.hospital_name || null,
          account_name: ucs.account_name || null,
          ad_title: entry.adCode,
          source_link: ucs.source_link || null,
          url_code: ucs.url_code || null,
          marketer: ucs.marketer || null,
          creator: ucs.creator || null,
          content_type: ucs.content_type || null,
          region: ucs.region || null,
          event_name_id_num: ucs.event_name_id_num !== null ? Number(ucs.event_name_id_num) : null,
          event_name: ucs.event_name || null,
          db_valid: 0,
          db_total: 0,
          db_duplicate: 0,
          reservation: 0,
          visit: 0,
          consultation: 0,
          payment_amount: 0,
          db_invalid: 0,
          promise_visit: 0,
          promise_reservation: 0,
          impressions: entry.impressions,
          clicks: entry.clicks,
          ad_spend_platform: entry.ad_spend_platform,
          campaign_name: entry.campaign_name || adCodeMap.get(entry.adCode)?.campaign_name || null,
          ad_group_name: entry.ad_group_name || adCodeMap.get(entry.adCode)?.ad_group_name || null,
          platform: ucs.account_name || entry.platform || null,
          account_name: entry.account_name || null,
          ad_spend: 0,
        });
      }
    }

    log(`데이터 조회 완료: ${mergedRows.length}건`, userId);

    return res.json({
      success: true,
      data: mergedRows,
      todayImpressionsMap,
      msg: `${mergedRows.length}개 데이터 조회 완료`,
    });
  } catch (error) {
    console.error('[pivot/data] 오류:', error);
    return res.status(500).json({
      success: false,
      data: null,
      msg: '데이터 조회 중 오류가 발생했습니다.',
    });
  }
};

module.exports = { getPivotData };
