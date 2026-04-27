const prisma = require("../../../lib/prisma");

const {
  getTmStats,
  getFinanceStats,
  getAdSpendingStats,
} = require("./helperController");

const log = (message, userId = null) => {
  const now = new Date().toISOString().replace('T', ' ').substring(0, 19);
  const userInfo = userId ? ` [user:${userId}]` : '';
  console.log(`[${now}] [mainReport]${userInfo} ${message}`);
};

/**
 * 모든 병원의 최근 기수 데이터 조회
 *
 * date_field = 1 (접수일 기준) 산출 지표:
 * - 병원명
 * - 광고비 (total_ad_spend)
 * - DB 수량 (customer_count)
 * - DB단가 (dbUnitPrice = 광고비 / DB 수량)
 * - 예약률 (first_reservation_rate)
 * - 약속 이행률 (promise_fulfillment_rate)
 * - 상담 동의율 (consult_consent_rate)
 * - 신환 객단가 (new_customer_unit_price)
 * - 내원수 (consultPaidCount - 방문한 고객 수)
 * - 총 진료비 합계 (total_payment)
 * - 예상 매출 (finalExpectedRevenue)
 * - 마감 ROAS (endROAS)
 *
 * date_field = 2 (방문일 기준) 산출 지표:
 * - 병원명
 * - 약속 이행률 (promise_fulfillment_rate)
 * - 상담 동의율 (consult_consent_rate)
 * - 신환 객단가 (new_customer_unit_price)
 * - 내원수 (consultPaidCount - 방문한 고객 수)
 * - 총 진료비 합계 (total_payment)
 * - 예상 매출 (finalExpectedRevenue)
 * - 마감 ROAS (endROAS)
 */
async function getAllHospitalsRecentCohortData(req, res) {
  log('API 호출: POST /all-hospitals', req.userId);
  try {
    const { date_field } = req.body;

    // date_field 검증 (1: 접수일 기준, 2: 방문일 기준)
    if (date_field !== 1 && date_field !== 2) {
      return res.status(400).json({
        success: false,
        data: null,
        msg: "date_field는 1(접수일 기준) 또는 2(방문일 기준)이어야 합니다."
      });
    }

    // 1. 모든 병원 목록 조회 (status가 1인 병원만, 병원 코드 순으로 정렬)
    const hospitals = await prisma.hospital_name.findMany({
      where: {
        status: 1
      },
      select: {
        id: true,
        name: true,
        hospital_code: true,
      },
      orderBy: {
        hospital_code: 'asc'
      }
    });

    if (!hospitals || hospitals.length === 0) {
      return res.status(200).json({
        success: true,
        data: [],
        msg: "등록된 병원이 없습니다."
      });
    }

    // 2. 각 병원의 최근 기수 데이터를 병렬로 조회
    const hospitalDataPromises = hospitals.map(async (hospital) => {
      try {
        const hospital_name_id = hospital.id;
        const hospital_name = hospital.name;

        // 2-1. 해당 병원의 최근 기수(cohort) 조회
        const latestCohort = await prisma.hospital_finance_cohort.findFirst({
          where: {
            hospital_name_id
          },
          orderBy: {
            cohort: 'desc' // 가장 최근 기수
          },
          select: {
            cohort: true,
            start_date: true,
            end_date: true,
            targetRevenue: true,
            dbAdBudget: true,
            depositAmount: true,
          }
        });

        // 최근 기수가 없으면 해당 병원 데이터 스킵
        if (!latestCohort) {
          return null;
        }

        const cohort = latestCohort.cohort;
        const startDate = latestCohort.start_date.toISOString().slice(0, 10);
        const endDate = latestCohort.end_date.toISOString().slice(0, 10);

        // 2-2. 병렬로 통계 데이터 조회
        const [tmStats, adSpendingStats] = await Promise.all([
          getTmStats({
            hospital_name_id,
            startDate,
            endDate,
            date_field, // 파라미터로 받은 date_field 사용
            cohort
          }),
          getAdSpendingStats({
            hospital_name_id,
            startDate,
            endDate
          })
        ]);

        // 2-3. 재무 정보는 이미 latestCohort에서 조회됨
        const financeStats = {
          targetRevenue: latestCohort.targetRevenue ?? 0,
          dbAdBudget: latestCohort.dbAdBudget ?? 0,
          depositAmount: latestCohort.depositAmount ?? 0,
        };

        // 2-4. 계산식 적용
        const {
          total_payment,
          pending_reservation_count,
          promise_fulfillment_rate,
          consult_consent_rate,
          new_customer_unit_price,
          first_reservation_rate,
          customer_count,
          consultPaidCount, // 내원수 (방문한 고객 수)
          reservation_count, // 예약 건수 (예약 + 재예약)
          paid_count, // 결제 수
        } = tmStats;

        const { targetRevenue, dbAdBudget, depositAmount } = financeStats;
        const totalAdSpend = adSpendingStats.total_ad_spend;

        // 공통 계산: 방문 대기자 기반 예상 매출
        const expectedFromPending = Math.floor(
          (pending_reservation_count *
            promise_fulfillment_rate *
            consult_consent_rate *
            new_customer_unit_price) /
            10000
        );

        let finalExpectedRevenue;
        let endROAS;
        let resultData = {
          hospital_name_id,
          hospital_name,
          cohort,
          start_date: startDate,
          end_date: endDate,
          date_field,
          // 공통 지표
          promise_fulfillment_rate, // 약속 이행률
          consult_consent_rate: Number(consult_consent_rate.toFixed(2)), // 상담 동의율
          new_customer_unit_price, // 신환 객단가
          consultPaidCount, // 내원수 (방문한 고객 수)
          total_payment, // 총 진료비 합계
          reservation_count, // 예약 건수 (합계 계산용)
          paid_count, // 결제 수 (합계 계산용)
          depositAmount, // 병원 입금액 (합계 계산용)
        };

        if (date_field === 1) {
          // ===== 접수일 기준 =====
          // DB 단가 계산
          const dbUnitPrice = customer_count > 0
            ? Math.round(totalAdSpend / customer_count)
            : 0;

          // 광고 기반 예상 매출 계산
          const adsDenom = Math.floor(
            (first_reservation_rate *
              promise_fulfillment_rate *
              consult_consent_rate *
              new_customer_unit_price) /
              1000000
          );

          const adsNumer = dbUnitPrice > 0
            ? (dbAdBudget - totalAdSpend) / dbUnitPrice
            : 0;
          const expectedFromAds = adsDenom > 0 && adsNumer > 0
            ? adsNumer * adsDenom
            : 0;

          // 최종 예상 매출
          finalExpectedRevenue = total_payment + expectedFromPending + expectedFromAds;

          // 마감 ROAS
          endROAS = depositAmount > 0
            ? Number((finalExpectedRevenue / depositAmount).toFixed(2))
            : 0;

          // 접수일 기준 전용 지표 추가
          resultData = {
            ...resultData,
            total_ad_spend: totalAdSpend, // 광고비
            customer_count, // DB 수량
            dbUnitPrice, // DB단가
            first_reservation_rate: Number(first_reservation_rate.toFixed(2)), // 예약률
            finalExpectedRevenue: Math.round(finalExpectedRevenue), // 예상 매출
            endROAS, // 마감 ROAS
          };

        } else {
          // ===== 방문일 기준 (date_field === 2) =====
          // 방문일 기준에서는 광고 기반 예상 매출을 계산하지 않음
          // 예상 매출 = 현재 매출 + 방문 대기자 매출
          finalExpectedRevenue = total_payment + expectedFromPending;

          // 마감 ROAS
          endROAS = depositAmount > 0
            ? Number((finalExpectedRevenue / depositAmount).toFixed(2))
            : 0;

          // 방문일 기준 전용 지표 추가
          resultData = {
            ...resultData,
            finalExpectedRevenue: Math.round(finalExpectedRevenue), // 예상 매출
            endROAS, // 마감 ROAS
          };
        }

        // 2-5. 결과 반환
        return resultData;

      } catch (error) {
        console.error(`❌ 병원 ${hospital.name} (ID: ${hospital.id}) 데이터 조회 오류:`, error);
        return null; // 오류 발생 시 null 반환
      }
    });

    // 3. 모든 병원 데이터 수집 (null 제외 및 광고비가 0원인 병원 제외)
    const allHospitalsData = (await Promise.all(hospitalDataPromises))
      .filter(data => {
        if (data === null) return false;
        // 접수일 기준일 때만 광고비 체크 (방문일 기준에는 total_ad_spend 필드가 없음)
        if (date_field === 1) {
          return data.total_ad_spend > 0;
        }
        return true;
      });

    return res.status(200).json({
      success: true,
      data: allHospitalsData,
      msg: "모든 병원의 최근 기수 데이터를 성공적으로 조회했습니다."
    });

  } catch (err) {
    console.error("📛 getAllHospitalsRecentCohortData error:", err);
    return res.status(500).json({
      success: false,
      data: null,
      msg: "모든 병원 데이터 조회 중 오류가 발생했습니다."
    });
  }
}

/**
 * 모든 병원의 사용자 지정 날짜 범위 데이터 조회
 *
 * getAllHospitalsRecentCohortData와 유사하지만,
 * 최신 기수 대신 사용자가 지정한 날짜 범위로 데이터를 집계합니다.
 */
async function getAllHospitalsByDate(req, res) {
  log('API 호출: POST /all-hospitals-by-date', req.userId);
  try {
    const { startDate, endDate, date_field } = req.body;

    // 파라미터 검증
    if (!startDate || !endDate) {
      return res.status(400).json({
        success: false,
        data: null,
        msg: "startDate와 endDate는 필수입니다."
      });
    }

    if (date_field !== 1 && date_field !== 2) {
      return res.status(400).json({
        success: false,
        data: null,
        msg: "date_field는 1(접수일 기준) 또는 2(방문일 기준)이어야 합니다."
      });
    }

    // 날짜 정규화: ISO 형식이나 다른 형식을 YYYY-MM-DD로 변환
    const normalizeDate = (dateStr) => {
      const date = new Date(dateStr);
      const year = date.getFullYear();
      const month = String(date.getMonth() + 1).padStart(2, '0');
      const day = String(date.getDate()).padStart(2, '0');
      return `${year}-${month}-${day}`;
    };

    const normalizedStartDate = normalizeDate(startDate);
    const normalizedEndDate = normalizeDate(endDate);

    // 1. 모든 병원 목록 조회 (status가 1인 병원만, 병원 코드 순으로 정렬)
    const hospitals = await prisma.hospital_name.findMany({
      where: {
        status: 1
      },
      select: {
        id: true,
        name: true,
        hospital_code: true,
      },
      orderBy: {
        hospital_code: 'asc'
      }
    });

    if (!hospitals || hospitals.length === 0) {
      return res.status(200).json({
        success: true,
        data: [],
        msg: "등록된 병원이 없습니다."
      });
    }

    // 2. 각 병원의 지정된 날짜 범위 데이터를 병렬로 조회
    const hospitalDataPromises = hospitals.map(async (hospital) => {
      try {
        const hospital_name_id = hospital.id;
        const hospital_name = hospital.name;

        // 2-1. 해당 기간에 해당하는 기수 정보 조회 (있으면)
        const cohortInRange = await prisma.hospital_finance_cohort.findFirst({
          where: {
            hospital_name_id,
            start_date: { lte: new Date(normalizedEndDate) },
            end_date: { gte: new Date(normalizedStartDate) }
          },
          orderBy: {
            cohort: 'desc' // 여러 기수가 겹치면 최신 기수
          },
          select: {
            cohort: true,
            start_date: true,
            end_date: true,
            targetRevenue: true,
            dbAdBudget: true,
            depositAmount: true,
          }
        });

        // 2-2. 병렬로 통계 데이터 조회
        const [tmStats, adSpendingStats] = await Promise.all([
          getTmStats({
            hospital_name_id,
            startDate: normalizedStartDate,
            endDate: normalizedEndDate,
            date_field,
            cohort: cohortInRange?.cohort || null
          }),
          getAdSpendingStats({
            hospital_name_id,
            startDate: normalizedStartDate,
            endDate: normalizedEndDate
          })
        ]);

        // 2-3. 재무 정보 (기수가 있으면 사용, 없으면 0)
        const financeStats = {
          targetRevenue: cohortInRange?.targetRevenue ?? 0,
          dbAdBudget: cohortInRange?.dbAdBudget ?? 0,
          depositAmount: cohortInRange?.depositAmount ?? 0,
        };

        // 2-4. 계산식 적용
        const {
          total_payment,
          pending_reservation_count,
          promise_fulfillment_rate,
          consult_consent_rate,
          new_customer_unit_price,
          first_reservation_rate,
          customer_count,
          consultPaidCount,
          reservation_count,
          paid_count,
        } = tmStats;

        const { targetRevenue, dbAdBudget, depositAmount } = financeStats;
        const totalAdSpend = adSpendingStats.total_ad_spend;

        // 공통 계산: 방문 대기자 기반 예상 매출
        const expectedFromPending = Math.floor(
          (pending_reservation_count *
            promise_fulfillment_rate *
            consult_consent_rate *
            new_customer_unit_price) /
            10000
        );

        let finalExpectedRevenue;
        let endROAS;
        let resultData = {
          hospital_name_id,
          hospital_name,
          cohort: cohortInRange?.cohort || null,
          start_date: normalizedStartDate,
          end_date: normalizedEndDate,
          date_field,
          // 공통 지표
          promise_fulfillment_rate,
          consult_consent_rate: Number(consult_consent_rate.toFixed(2)),
          new_customer_unit_price,
          consultPaidCount,
          total_payment,
          reservation_count,
          paid_count,
          depositAmount,
        };

        if (date_field === 1) {
          // ===== 접수일 기준 =====
          const dbUnitPrice = customer_count > 0
            ? Math.round(totalAdSpend / customer_count)
            : 0;

          // 일부 기간 선택 시 예상 매출과 마감 ROAS는 null로 설정
          resultData = {
            ...resultData,
            total_ad_spend: totalAdSpend,
            customer_count,
            dbUnitPrice,
            first_reservation_rate: Number(first_reservation_rate.toFixed(2)),
            finalExpectedRevenue: null,
            endROAS: null,
          };

        } else {
          // ===== 방문일 기준 =====
          // 일부 기간 선택 시 예상 매출과 마감 ROAS는 null로 설정
          resultData = {
            ...resultData,
            finalExpectedRevenue: null,
            endROAS: null,
          };
        }

        return resultData;

      } catch (error) {
        console.error(`❌ 병원 ${hospital.name} (ID: ${hospital.id}) 데이터 조회 오류:`, error);
        return null;
      }
    });

    // 3. 모든 병원 데이터 수집 (null 제외 및 광고비가 0원인 병원 제외)
    const allHospitalsData = (await Promise.all(hospitalDataPromises))
      .filter(data => {
        if (data === null) return false;
        // 접수일 기준일 때만 광고비 체크
        if (date_field === 1) {
          return data.total_ad_spend > 0;
        }
        return true;
      });

    return res.status(200).json({
      success: true,
      data: allHospitalsData,
      msg: "모든 병원의 지정 날짜 범위 데이터를 성공적으로 조회했습니다."
    });

  } catch (err) {
    console.error("📛 getAllHospitalsByDate error:", err);
    return res.status(500).json({
      success: false,
      data: null,
      msg: "모든 병원 데이터 조회 중 오류가 발생했습니다."
    });
  }
}

module.exports = {
  getAllHospitalsRecentCohortData,
  getAllHospitalsByDate
};
