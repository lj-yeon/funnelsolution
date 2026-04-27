// 임시 warmup 실행 스크립트 (검증용)
require('dotenv').config({ path: require('path').join(__dirname, '../.env') });
const pool = require('../src/lib/supabase');
const { getSupabaseRows } = require('../src/modules/pivot/lib/supabaseCache');

function getMonthRanges(startDate, endDate) {
  const ranges = [];
  const start = new Date(`${startDate}T00:00:00Z`);
  const end = new Date(`${endDate}T00:00:00Z`);
  let cursor = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), 1));
  while (cursor <= end) {
    const year = cursor.getUTCFullYear();
    const month = cursor.getUTCMonth();
    const monthFirst = new Date(Date.UTC(year, month, 1));
    const monthLast = new Date(Date.UTC(year, month + 1, 0));
    const rangeStart = monthFirst < start ? start : monthFirst;
    const rangeEnd = monthLast > end ? end : monthLast;
    ranges.push({
      monthStart: rangeStart.toISOString().substring(0, 10),
      monthEnd: rangeEnd.toISOString().substring(0, 10),
    });
    cursor = new Date(Date.UTC(year, month + 1, 1));
  }
  return ranges;
}

(async () => {
  try {
    console.log('[warmup] 시작');

    const minQuery = `
      SELECT MIN(min_date) AS earliest FROM (
        SELECT MIN(date) AS min_date FROM ad_performance.meta_daily_perform
        UNION ALL
        SELECT MIN(date) AS min_date FROM ad_performance.google_daily_perform
        UNION ALL
        SELECT MIN(date) AS min_date FROM ad_performance.tiktok_daily_perform
      ) t
    `;
    const minResult = await pool.query(minQuery);
    const earliest = minResult.rows[0]?.earliest;
    if (!earliest) { console.log('[warmup] Supabase 데이터 없음'); process.exit(0); }

    const startDateStr = earliest instanceof Date ? earliest.toISOString().substring(0, 10) : String(earliest).substring(0, 10);
    const kstNow = new Date(Date.now() + 9 * 60 * 60 * 1000);
    const endDateStr = kstNow.toISOString().substring(0, 10);

    console.log(`[warmup] 범위: ${startDateStr} ~ ${endDateStr}`);

    const months = getMonthRanges(startDateStr, endDateStr);
    console.log(`[warmup] 총 ${months.length}개월 처리 예정`);

    let i = 0;
    for (const { monthStart, monthEnd } of months) {
      i++;
      const t0 = Date.now();
      const rows = await getSupabaseRows(pool, monthStart, monthEnd);
      const ms = Date.now() - t0;
      console.log(`[warmup] (${i}/${months.length}) ${monthStart} ~ ${monthEnd}: ${rows.length}rows, ${ms}ms`);
    }

    console.log('[warmup] 완료');
    process.exit(0);
  } catch (e) {
    console.error('[warmup] 오류:', e);
    process.exit(1);
  }
})();
