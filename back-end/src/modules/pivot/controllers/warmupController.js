// modules/pivot/controllers/warmupController.js
//
// [역할] 피봇 테이블 Supabase 캐시 일괄 warmup 엔드포인트
// 초기 캐시 생성 또는 전체 재생성 시 사용.
// 월 단위로 쪼개서 getSupabaseRows를 반복 호출하므로 타임아웃 위험을 줄인다.

const pool = require('../../../lib/supabase');
const { getSupabaseRows } = require('../lib/supabaseCache');

const log = (message, userId = null) => {
  const now = new Date().toISOString().replace('T', ' ').substring(0, 19);
  const userInfo = userId ? ` [user:${userId}]` : '';
  console.log(`[${now}] [pivot/warmup]${userInfo} ${message}`);
};

/**
 * startDate ~ endDate를 월 단위로 쪼개서 { monthStart, monthEnd } 배열 반환.
 */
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

const warmupCache = async (req, res) => {
  try {
    const { role, userId } = req;

    if (role !== 1 && role !== 2) {
      return res.status(403).json({ success: false, data: null, msg: '접근 권한이 없습니다.' });
    }

    log('warmup 시작', userId);

    // 1) Supabase 3개 테이블에서 가장 이른 날짜 조회
    //    이유: 각 테이블별로 데이터 시작일이 다를 수 있으므로 셋 중 가장 오래된 날짜를 기준으로 삼는다.
    const minDateQuery = `
      SELECT MIN(min_date) AS earliest FROM (
        SELECT MIN(date) AS min_date FROM ad_performance.meta_daily_perform
        UNION ALL
        SELECT MIN(date) AS min_date FROM ad_performance.google_daily_perform
        UNION ALL
        SELECT MIN(date) AS min_date FROM ad_performance.tiktok_daily_perform
      ) t
    `;
    const minResult = await pool.query(minDateQuery);
    const earliest = minResult.rows[0] ? minResult.rows[0].earliest : null;

    if (!earliest) {
      log('Supabase에 데이터가 없음', userId);
      return res.json({
        success: true,
        data: { monthsProcessed: 0, startDate: null, endDate: null },
        msg: 'Supabase에 데이터가 없습니다.',
      });
    }

    // 2) 가장 이른 날짜부터 오늘(KST)까지 월 단위로 순회
    const startDateStr = earliest instanceof Date
      ? earliest.toISOString().substring(0, 10)
      : String(earliest).substring(0, 10);

    const now = new Date();
    const kstNow = new Date(now.getTime() + 9 * 60 * 60 * 1000);
    const endDateStr = kstNow.toISOString().substring(0, 10);

    log(`warmup 범위: ${startDateStr} ~ ${endDateStr}`, userId);

    // 3) 월 단위로 getSupabaseRows 호출
    //    월별로 쪼개는 이유: Supabase 전체 범위 한 번에 쿼리 시 타임아웃 위험
    const months = getMonthRanges(startDateStr, endDateStr);
    let monthsProcessed = 0;

    for (const { monthStart, monthEnd } of months) {
      log(`월 처리 중: ${monthStart} ~ ${monthEnd}`, userId);
      await getSupabaseRows(pool, monthStart, monthEnd);
      monthsProcessed++;
      log(`월 완료: ${monthStart} ~ ${monthEnd} (${monthsProcessed}/${months.length})`, userId);
    }

    log(`warmup 완료: ${monthsProcessed}개월 처리`, userId);

    return res.json({
      success: true,
      data: {
        startDate: startDateStr,
        endDate: endDateStr,
        monthsProcessed,
      },
      msg: `${monthsProcessed}개월 캐시 생성 완료 (${startDateStr} ~ ${endDateStr})`,
    });
  } catch (error) {
    console.error('[pivot/warmup] 오류:', error);
    return res.status(500).json({
      success: false,
      data: null,
      msg: '캐시 warmup 중 오류가 발생했습니다.',
    });
  }
};

module.exports = { warmupCache };
