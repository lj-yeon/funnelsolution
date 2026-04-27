const {
  getTmStats,
  getFinanceStats,
  getAdSpendingStats,
  getMediaPerformanceStats,
  getEventStats,
  getAllHospitalCohorts,
} = require("./helperController");

const log = (message, userId = null) => {
  const now = new Date().toISOString().replace('T', ' ').substring(0, 19);
  const userInfo = userId ? ` [user:${userId}]` : '';
  console.log(`[${now}] [mainReport]${userInfo} ${message}`);
};

// ==================== 공통 유틸리티 함수들 ====================

/**
 * 요청 파라미터 검증 및 정제
 */
function validateAndSanitizeParams(params) {
  const { hospital_name_id, startDate, endDate, date_field } = params;

  const parsedHospitalId = parseInt(hospital_name_id, 10);
  if (!parsedHospitalId || !startDate || !endDate || !date_field) {
    return {
      isValid: false,
      error: "필수 파라미터가 누락되었습니다."
    };
  }

  return {
    isValid: true,
    sanitized: {
      ...params,
      hospital_name_id: parsedHospitalId,
      startDate: startDate?.split("T")[0],
      endDate: endDate?.split("T")[0]
    }
  };
}

/**
 * 매출 관련 계산식들을 통합한 함수
 */
function calculateRevenueMetrics({
  tmStats,
  financeStats,
  adSpendingStats,
  date_field  // 날짜 기준 추가
}) {
  const {
    total_payment,
    pending_reservation_count,
    promise_fulfillment_rate,
    consult_consent_rate,
    new_customer_unit_price,
    first_reservation_rate,
    customer_count,
    reservation_count,
    again_count,
    customer_count_for_budget,        // 예산 계산용: 접수일 기준 DB 수량
    first_reservation_rate_for_budget // 예산 계산용: 접수일 기준 예약률
  } = tmStats;

  const { targetRevenue, dbAdBudget, depositAmount } = financeStats;
  const totalAdSpend = adSpendingStats.total_ad_spend;


  // 1. 방문 대기자 기반 예상 매출
  const expectedFromPending = Math.floor(
    (pending_reservation_count *
      promise_fulfillment_rate *
      consult_consent_rate *
      new_customer_unit_price) /
      10000
  );

  // 2. DB 단가 계산 (제로 디비전 방지) - 예산 계산용 접수일 기준 사용
  const dbUnitPrice = customer_count_for_budget > 0 ? Math.round(totalAdSpend / customer_count_for_budget) : 0;

  // 3. 광고 기반 예상 매출 계산 - 예산 계산용 접수일 기준 예약률 사용
  const adsDenom = Math.floor(
    (first_reservation_rate_for_budget *
      promise_fulfillment_rate *
      consult_consent_rate *
      new_customer_unit_price) /
      1000000
  );

  const adsNumer = dbUnitPrice > 0 ? (dbAdBudget - totalAdSpend) / dbUnitPrice : 0;
  const expectedFromAds = adsDenom > 0 && adsNumer > 0 ? adsNumer * adsDenom : 0;

  // 4. 최종 예상 매출 (확정 매출 + 대기 매출 + 추가 발생 매출)
  const finalExpectedRevenue = total_payment + expectedFromPending + expectedFromAds;

  // 5. 목표 달성률
  const targetRate = targetRevenue > 0 ? Number((total_payment / targetRevenue) * 100) : 0;

  // 6. 마감 ROAS
  const endROAS = depositAmount > 0 ? finalExpectedRevenue / depositAmount : 0;

  return {
    expectedFromPending,
    expectedFromAds,
    finalExpectedRevenue,
    targetRate,
    endROAS,
    dbUnitPrice,
    reservation_again_count: reservation_count + again_count
  };
}

// ==================== 컨트롤러 함수들 ====================

/**
 * 메인 리포트 검색 (대시보드 종합 데이터)
 */
async function getMainReportSearch(req, res) {
  log('API 호출: POST /search', req.userId);
  try {
    // 1. 계산식: 파라미터 검증 및 정제
    const validation = validateAndSanitizeParams(req.body);
    if (!validation.isValid) {
      return res.status(400).json({
        success: false,
        data: null,
        msg: validation.error
      });
    }

    const { hospital_name_id, startDate, endDate, date_field, main_media, sub_media, cohort } = validation.sanitized;

    // 2. 호출: 모든 통계 데이터 병렬 조회
    const [tmStats, financeStats, adSpendingStats, mediaStats, eventStats] = await Promise.all([
      getTmStats({ hospital_name_id, startDate, endDate, date_field, cohort }),
      getFinanceStats({ hospital_name_id, startDate }),
      getAdSpendingStats({ hospital_name_id, startDate, endDate }),
      getMediaPerformanceStats({ hospital_name_id, startDate, endDate, date_field, main_media, sub_media }),
      getEventStats({ hospital_name_id, startDate, endDate, date_field })
    ]);

    // 3. 계산식: 매출 관련 메트릭 계산
    const revenueMetrics = calculateRevenueMetrics({ tmStats, financeStats, adSpendingStats, date_field });

    return res.status(200).json({
      success: true,
      data: {
        tmStats,
        ...revenueMetrics,
        adSpendingStats,
        financeStats,
        mediaStats,
        eventStats
      },
      msg: "메인 리포트 검색을 성공적으로 조회했습니다."
    });
  } catch (err) {
    console.error("📛 getMainReportSearch error:", err);
    return res.status(500).json({
      success: false,
      data: null,
      msg: "메인 리포트 검색 중 오류가 발생했습니다."
    });
  }
}

/**
 * 매체별 성과 리포트 (단일 조회)
 */
async function getMediaPerformanceReport(req, res) {
  log('API 호출: POST /media', req.userId);
  try {
    // 1. 계산식: 파라미터 검증 및 정제
    const validation = validateAndSanitizeParams(req.body);
    if (!validation.isValid) {
      return res.status(400).json({
        success: false,
        data: null,
        msg: validation.error
      });
    }

    const { hospital_name_id, startDate, endDate, date_field, main_media, sub_media } = validation.sanitized;

    // 2. 호출: 매체 성과 관련 데이터만 조회
    const [financeStats, adSpendingStats, mediaStats] = await Promise.all([
      getFinanceStats({ hospital_name_id, startDate }),
      getAdSpendingStats({ hospital_name_id, startDate, endDate }),
      getMediaPerformanceStats({ hospital_name_id, startDate, endDate, date_field, main_media, sub_media })
    ]);

    return res.status(200).json({
      success: true,
      data: {
        adSpendingStats,
        financeStats,
        mediaStats
      },
      msg: "매체 성과 리포트를 성공적으로 조회했습니다."
    });
  } catch (err) {
    console.error("📛 getMediaPerformanceReport error:", err);
    return res.status(500).json({
      success: false,
      data: null,
      msg: "매체 성과 리포트 조회 중 오류가 발생했습니다."
    });
  }
}

/**
 * 기간별 비교 리포트
 */
async function getComparisonReport(req, res) {
  log('API 호출: POST /compare', req.userId);
  try {
    let { hospital_name_id, startDate, endDate, compStartDate, compEndDate, date_field, cohort } = req.body;

    hospital_name_id = parseInt(hospital_name_id, 10);
    if (!hospital_name_id || !startDate || !endDate || !compStartDate || !compEndDate || !date_field) {
      return res.status(400).json({
        success: false,
        data: null,
        msg: "필수 파라미터가 누락되었습니다."
      });
    }

    // 날짜 정제: Date 객체나 ISO 형식이 들어오면 YYYY-MM-DD 형식으로 변환
    startDate = startDate?.split("T")[0];
    endDate = endDate?.split("T")[0];
    compStartDate = compStartDate?.split("T")[0];
    compEndDate = compEndDate?.split("T")[0];

    // 1. 계산식: 공통 계산 함수 정의
    const calculatePeriodData = async (startD, endD, c) => {
      const [tmStats, financeStats, adSpendingStats] = await Promise.all([
        getTmStats({ hospital_name_id, startDate: startD, endDate: endD, date_field, cohort: c }),
        getFinanceStats({ hospital_name_id, startDate: startD }),
        getAdSpendingStats({ hospital_name_id, startDate: startD, endDate: endD })
      ]);

      const revenueMetrics = calculateRevenueMetrics({ tmStats, financeStats, adSpendingStats, date_field });

      return {
        tmStats,
        financeStats,
        adSpendingStats,
        ...revenueMetrics
      };
    };

    // 2. 호출: 기본 기간과 비교 기간 데이터 병렬 조회
    const [baseData, compareData] = await Promise.all([
      calculatePeriodData(startDate, endDate, cohort),
      calculatePeriodData(compStartDate, compEndDate, 0) // 비교에는 cohort 의미 없음
    ]);

    return res.status(200).json({
      success: true,
      data: {
        period: {
          base: { startDate, endDate },
          compare: { startDate: compStartDate, endDate: compEndDate }
        },
        base: baseData,
        compare: compareData
      },
      msg: "비교 리포트를 성공적으로 조회했습니다."
    });
  } catch (err) {
    console.error("📛 getComparisonReport error:", err);
    return res.status(500).json({
      success: false,
      data: null,
      msg: "비교 리포트 조회 중 오류가 발생했습니다."
    });
  }
}

/**
 * 병원 코호트 목록 조회
 */
async function getHospitalCohorts(req, res) {
  try {
    // 1. 호출: 코호트 데이터 조회
    const data = await getAllHospitalCohorts();

    return res.status(200).json({
      success: true,
      data,
      msg: "병원 코호트 목록을 성공적으로 조회했습니다."
    });
  } catch (err) {
    console.error("📛 getHospitalCohorts error:", err);
    return res.status(500).json({
      success: false,
      data: null,
      msg: "병원 코호트 목록 조회 중 오류가 발생했습니다."
    });
  }
}

module.exports = {
  getMainReportSearch,
  getMediaPerformanceReport,
  getComparisonReport,
  getHospitalCohorts
};