// adSync - adcost 동기화 컨트롤러
// Supabase 3개 플랫폼 광고비 데이터를 MySQL ad_spending 테이블로 동기화합니다.

const prisma = require('../../../lib/prisma');
const pool = require('../../../lib/supabase');

const log = (msg) => console.log(`[${new Date().toISOString().replace('T', ' ').substring(0, 19)}] [adSync] ${msg}`);

/**
 * Supabase 3개 플랫폼에서 ad_code별 총 광고비를 합산하여 반환합니다.
 * @param {string} date - YYYY-MM-DD
 * @returns {Promise<Array<{ad_code: string, total_spend: number}>>}
 */
async function fetchSupabaseAdcost(date) {
  const sql = `
    SELECT ad_code, SUM(total_spend) as total_spend
    FROM (
      SELECT ad_code, SUM(spend) as total_spend FROM ad_performance.meta_daily_perform
      WHERE date = $1 AND ad_code IS NOT NULL AND ad_code != '' GROUP BY ad_code
      UNION ALL
      SELECT ad_code, SUM(cost) as total_spend FROM ad_performance.google_daily_perform
      WHERE date = $1 AND ad_code IS NOT NULL AND ad_code != '' GROUP BY ad_code
      UNION ALL
      SELECT ad_code, SUM(spend) as total_spend FROM ad_performance.tiktok_daily_perform
      WHERE date = $1 AND ad_code IS NOT NULL AND ad_code != '' GROUP BY ad_code
    ) combined
    GROUP BY ad_code
  `;
  const result = await pool.query(sql, [date]);
  return result.rows;
}

/**
 * MySQL에서 ad_code(ad_title) → url_code_setting 매핑 정보를 조회합니다.
 * @param {string[]} adCodes
 * @returns {Promise<Map<string, {id: number, hospital_name_id: number, hospital_display_name: string}>>}
 */
async function fetchMysqlMappings(adCodes) {
  if (adCodes.length === 0) return new Map();

  // Prisma tagged template은 IN 절 배열을 직접 지원하지 않으므로
  // $queryRawUnsafe로 placeholders를 동적으로 구성하되 값은 별도 파라미터로 전달합니다.
  const placeholders = adCodes.map((_, i) => `?`).join(', ');
  const rows = await prisma.$queryRawUnsafe(
    `SELECT ucs.id, ucs.ad_title, ucs.hospital_name_id,
            IFNULL(hn.public_name, hn.name) AS hospital_display_name
     FROM url_code_setting ucs
     LEFT JOIN hospital_name hn ON ucs.hospital_name_id = hn.id
     WHERE ucs.ad_title IN (${placeholders})`,
    ...adCodes
  );

  // ad_title 기준 Map으로 변환 (중복 시 첫 번째 행 사용)
  const mappingMap = new Map();
  for (const row of rows) {
    if (!mappingMap.has(row.ad_title)) {
      mappingMap.set(row.ad_title, {
        id: row.id,
        hospital_name_id: row.hospital_name_id,
        hospital_display_name: row.hospital_display_name,
      });
    }
  }
  return mappingMap;
}

/**
 * 지정 날짜의 자동 동기화 행(user_id=85)을 ad_spending에서 삭제하고
 * ad_sync_unmapped에서도 해당 날짜 행을 삭제합니다.
 * @param {string} date - YYYY-MM-DD
 */
async function deleteForDate(date) {
  await prisma.$executeRaw`DELETE FROM ad_spending WHERE user_id = 85 AND spend_date = ${date}`;
  await prisma.$executeRaw`DELETE FROM ad_sync_unmapped WHERE date = ${date}`;
}

/**
 * ad_spending에 매핑된 행을 INSERT합니다.
 * @param {Array} matchedRows
 */
async function insertMatched(matchedRows) {
  for (const row of matchedRows) {
    await prisma.$executeRaw`
      INSERT INTO ad_spending
        (user_id, url_code_setting_id, ad_spend, spend_date, hospital_name_id, hospital_display_name)
      VALUES
        (85, ${row.url_code_setting_id}, ${row.ad_spend}, ${row.spend_date}, ${row.hospital_name_id}, ${row.hospital_display_name})
    `;
  }
}

/**
 * ad_sync_unmapped에 미매핑 행을 INSERT합니다.
 * @param {Array} unmatchedRows
 * @param {string} date - YYYY-MM-DD
 */
async function insertUnmatched(unmatchedRows, date) {
  for (const row of unmatchedRows) {
    await prisma.$executeRaw`
      INSERT INTO ad_sync_unmapped (ad_code, spend, platform, date)
      VALUES (${row.ad_code}, ${row.spend}, 'mixed', ${date})
    `;
  }
}

/**
 * adcost 동기화 메인 함수: Supabase → MySQL
 * @param {string} date - YYYY-MM-DD
 * @returns {Promise<{matched: number, unmatched: number, date: string}>}
 */
async function runAdcostSync(date) {
  log(`adcost sync 시작 (date: ${date})`);

  // 1. Supabase에서 ad_code별 광고비 합산 조회
  const supabaseRows = await fetchSupabaseAdcost(date);
  log(`Supabase 조회 완료: ${supabaseRows.length}건`);

  if (supabaseRows.length === 0) {
    log(`Supabase 데이터 없음 (date: ${date}), 동기화 건너뜀`);
    return { matched: 0, unmatched: 0, date };
  }

  // 2. MySQL 매핑 조회
  const adCodes = supabaseRows.map((r) => r.ad_code);
  const mappingMap = await fetchMysqlMappings(adCodes);
  log(`MySQL 매핑 조회 완료: ${mappingMap.size}개 매핑 발견`);

  // 3. 매핑/미매핑 분류
  const matchedRows = [];
  const unmatchedRows = [];

  for (const row of supabaseRows) {
    const mapping = mappingMap.get(row.ad_code);
    const spend = Math.round(Number(row.total_spend));

    if (mapping) {
      matchedRows.push({
        url_code_setting_id: mapping.id,
        hospital_name_id: mapping.hospital_name_id,
        hospital_display_name: mapping.hospital_display_name,
        ad_spend: spend,
        spend_date: date,
      });
    } else {
      unmatchedRows.push({
        ad_code: row.ad_code,
        spend,
      });
    }
  }

  // 4. DELETE → INSERT (기존 자동 동기화 행 교체)
  await deleteForDate(date);
  log(`DELETE 완료: ad_spending user_id=85 / ad_sync_unmapped (date: ${date})`);

  await insertMatched(matchedRows);
  await insertUnmatched(unmatchedRows, date);

  log(`완료: 매핑 ${matchedRows.length}건 / 미매핑 ${unmatchedRows.length}건 (date: ${date})`);

  return {
    matched: matchedRows.length,
    unmatched: unmatchedRows.length,
    date,
  };
}

/**
 * POST /ad-sync/run Express 핸들러
 */
const postAdcostSync = async (req, res) => {
  const { role } = req;
  if (role !== 1 && role !== 2) {
    return res.status(403).json({ success: false, msg: '접근 권한이 없습니다.' });
  }

  // 날짜: body에서 받거나 오늘 KST 기본값
  let date = req.body && req.body.date;
  if (!date) {
    const now = new Date(Date.now() + 9 * 60 * 60 * 1000);
    date = now.toISOString().substring(0, 10);
  }

  try {
    const result = await runAdcostSync(date);
    return res.json({ success: true, data: result });
  } catch (err) {
    log(`postAdcostSync 실패: ${err.message}`);
    return res.status(500).json({ success: false, msg: `adcost 동기화 실패: ${err.message}` });
  }
};

module.exports = { runAdcostSync, postAdcostSync };
