// 기수별 광고비 분석 조회 컨트롤러
// 코호트(기수) 기반의 광고비 분석 기능을 제공합니다.

const prisma = require("../../../../lib/prisma");

const log = (message, userId = null) => {
  const now = new Date().toISOString().replace('T', ' ').substring(0, 19);
  const userInfo = userId ? ` [user:${userId}]` : '';
  console.log(`[${now}] [advertisingExpenses/monitor]${userInfo} ${message}`);
};


// 공통 함수: 기수별 광고비 집계
const calculateCohortAdSpend = async (hospitalNameId, startDate, endDate) => {
  const spendEnd = new Date(endDate);
  spendEnd.setDate(spendEnd.getDate() + 1); // end_date 포함을 위해 다음 날 00:00까지

  const agg = await prisma.ad_spending.aggregate({
    _sum: { ad_spend: true },
    where: {
      hospital_name_id: hospitalNameId,
      spend_date: {
        gte: new Date(startDate),
        lt: spendEnd,
      },
    },
  });

  return Number(agg._sum.ad_spend || 0);
};

// 월별 기수별 광고비 소진 현황 조회 (병원별 최신 기수만)
const cohortAdSpend = async (req, res) => {
  try {
    // 쿼리 파라미터 추출: month (YYYY-MM 형식)
    const { month } = req.query; // 예: "2025-06"
    
    // 월 형식 검증
    if (!month || !/^\d{4}-\d{2}$/.test(month)) {
      return res.status(400).json({
        success: false,
        data: null,
        msg: "month 파라미터가 YYYY-MM 형식이어야 합니다.",
      });
    }

    const [year, mon] = month.split("-").map(Number);
    
    // 해당 월의 시작과 끝 (UTC 기준)
    const periodStart = new Date(Date.UTC(year, mon - 1, 1, 0, 0, 0)); // 해당 월 1일 00:00:00
    const periodEnd = new Date(Date.UTC(year, mon, 1, 0, 0, 0)); // 다음 달 1일 00:00:00

    // 1) 해당 월이 기수 기간에 포함되는 모든 코호트 조회
    const cohorts = await prisma.hospital_finance_cohort.findMany({
      where: {
        AND: [
          { start_date: { lt: periodEnd } },    // 시작일이 해당 월 끝보다 이전
          { end_date: { gte: periodStart } },   // 종료일이 해당 월 시작 이후
        ],
      },
      select: {
        hospital_name_id: true,
        cohort: true,
        start_date: true,
        end_date: true,
        targetRevenue: true,
        dbAdBudget: true,
        hospital_name: {
          select: {
            name: true, // 병원 이름
            hospital_code: true,
          },
        },
      },
      orderBy: {
        hospital_name: {
          hospital_code: "asc", // hospital_code 기준 오름차순 정렬
        },
      },
    });

    // 2) 병원별로 최신 기수만 선택 (중복 병원 방지)
    const hospitalGroups = new Map();
    cohorts.forEach((c) => {
      const hospitalId = c.hospital_name_id;
      // 해당 병원의 기수가 없거나, 더 높은 기수인 경우에만 업데이트
      if (!hospitalGroups.has(hospitalId) || hospitalGroups.get(hospitalId).cohort < c.cohort) {
        hospitalGroups.set(hospitalId, c);
      }
    });

    // 3) 각 병원의 최신 기수별 광고비 집계
    const result = await Promise.all(
      Array.from(hospitalGroups.values()).map(async (c) => {
        const total_ad_spend = await calculateCohortAdSpend(
          c.hospital_name_id,
          c.start_date,
          c.end_date
        );

        return {
          hospital_name_id: c.hospital_name_id,
          hospital_name: c.hospital_name?.name || null,
          cohort: c.cohort,
          start_date: c.start_date,
          end_date: c.end_date,
          dbAdBudget: c.dbAdBudget, // DB 광고 예산
          targetRevenue: c.targetRevenue, // 목표 매출
          total_ad_spend, // 실제 광고비 소진액
        };
      })
    );

    return res.status(200).json({
      success: true,
      data: result,
      msg: "기수별 광고비 현황을 성공적으로 조회했습니다.",
    });
  } catch (err) {
    console.error("기수별 광고비 조회 오류:", err);
    return res.status(500).json({
      success: false,
      data: null,
      msg: "기수별 광고비 조회 중 오류가 발생했습니다.",
    });
  }
};

// 특정 병원의 특정 기수 상세 정보 조회
const cohortAdSpendByCohort = async (req, res) => {
  try {
    // 쿼리 파라미터 추출 및 검증: hospital_name_id, cohort
    const hospital_name_id = parseInt(req.query.hospital_name_id, 10);
    const cohort = parseInt(req.query.cohort, 10);
    
    // 필수 파라미터 검증
    if (!hospital_name_id || !cohort) {
      return res.status(400).json({
        success: false,
        data: null,
        msg: "hospital_name_id와 cohort 파라미터가 필요합니다.",
      });
    }

    // 1) 해당 기수 정보 조회 (병원 ID + 기수로 유니크)
    const row = await prisma.hospital_finance_cohort.findFirst({
      where: { hospital_name_id, cohort },
      select: {
        start_date: true,
        end_date: true,
        targetRevenue: true,
        dbAdBudget: true,
        hospital_name: {
          select: {
            name: true, // 병원 이름
          },
        },
      },
    });
    
    if (!row) {
      return res.status(404).json({
        success: false,
        data: null,
        msg: "해당 기수 정보를 찾을 수 없습니다.",
      });
    }

    // 2) 해당 기수 기간 동안의 광고비 집계
    const total_ad_spend = await calculateCohortAdSpend(
      hospital_name_id,
      row.start_date,
      row.end_date
    );

    const data = {
      hospital_name_id,
      hospital_name: row.hospital_name?.name || null,
      cohort,
      start_date: row.start_date,
      end_date: row.end_date,
      dbAdBudget: row.dbAdBudget, // DB 광고 예산
      targetRevenue: row.targetRevenue, // 목표 매출
      total_ad_spend, // 실제 광고비 소진액
    };

    return res.status(200).json({
      success: true,
      data,
      msg: "특정 기수 정보를 성공적으로 조회했습니다.",
    });
  } catch (err) {
    console.error("특정 기수 조회 오류:", err);
    return res.status(500).json({
      success: false,
      data: null,
      msg: "특정 기수 조회 중 오류가 발생했습니다.",
    });
  }
};

// 특정 병원의 모든 기수 목록 조회 (드롭다운용)
const getCohortsByHospital = async (req, res) => {
  try {
    // 쿼리 파라미터 추출 및 검증: hospital_name_id
    const hospital_name_id = parseInt(req.query.hospital_name_id, 10);

    // 필수 파라미터 검증
    if (!hospital_name_id) {
      return res.status(400).json({
        success: false,
        data: null,
        msg: "hospital_name_id 파라미터가 필요합니다.",
      });
    }

    // 해당 병원의 모든 기수 조회
    const cohorts = await prisma.hospital_finance_cohort.findMany({
      where: { hospital_name_id },
      select: {
        cohort: true,
        start_date: true,
        end_date: true,
      },
      orderBy: { cohort: 'desc' }, // 기수 번호 내림차순 정렬
    });

    if (cohorts.length === 0) {
      return res.status(404).json({
        success: false,
        data: null,
        msg: "해당 병원의 기수 정보를 찾을 수 없습니다.",
      });
    }

    return res.status(200).json({
      success: true,
      data: cohorts,
      msg: "기수 목록을 성공적으로 조회했습니다.",
    });
  } catch (err) {
    console.error("기수 목록 조회 오류:", err);
    return res.status(500).json({
      success: false,
      data: null,
      msg: "기수 목록 조회 중 오류가 발생했습니다.",
    });
  }
};

module.exports = {
  cohortAdSpend,
  cohortAdSpendByCohort,
  getCohortsByHospital,
};