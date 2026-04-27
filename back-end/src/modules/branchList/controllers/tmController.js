const prisma = require("../../../lib/prisma");

const log = (message, userId = null) => {
  const now = new Date().toISOString().replace('T', ' ').substring(0, 19);
  const userInfo = userId ? ` [user:${userId}]` : '';
  console.log(`[${now}] [branchList]${userInfo} ${message}`);
};

const {
  getAllActiveHospitalIds,
  getHospitalsByIds,
  getSettingMapByHospitalIds,
  getKSTStartOfMonth,
  getKSTStartOfDay,
} = require("./hospitalController");

// 병원별 기간별 예약자/내원자(상담,결제)/결제자/결제금액
const getTMCountsByHospitals = async (hospitalIds, periodType = "today") => {
  if (!Array.isArray(hospitalIds) || hospitalIds.length === 0) return new Map();

  const { settingIds, settingToHospital } = await getSettingMapByHospitalIds(
    hospitalIds
  );
  if (settingIds.length === 0) return new Map();

  // 날짜 범위 설정
  let startDate, endDate;
  switch (periodType) {
    case "yesterday":
      startDate = getKSTStartOfDay(-1);
      endDate = getKSTStartOfDay(0);
      break;
    case "monthly":
      startDate = getKSTStartOfMonth();
      endDate = getKSTStartOfDay(1);
      break;
    case "today":
    default:
      startDate = getKSTStartOfDay(0);
      endDate = getKSTStartOfDay(1);
      break;
  }

  // 1) 기간별 예약/방문/결제자 카운트 (reservation_date 기준)
  const resRows = await prisma.tm.findMany({
    where: {
      reservation_date: { gte: startDate, lt: endDate },
      customer_db: { is: { url_code_setting_id: { in: settingIds } } },
    },
    select: {
      visit_status: true,
      customer_db: { select: { url_code_setting_id: true } },
    },
  });

  // 2) 기간별 결제금액 합계 (payment_date 기준)
  const payRows = await prisma.tm.findMany({
    where: {
      payment_date: { gte: startDate, lt: endDate },
      customer_db: { is: { url_code_setting_id: { in: settingIds } } },
    },
    select: {
      total_payment: true,
      customer_db: { select: { url_code_setting_id: true } },
    },
  });

  // 병원 단위 누적 맵
  const acc = new Map();
  const ensure = (hid) => {
    if (!acc.has(hid)) {
      acc.set(hid, {
        reservations: 0,
        visitors: 0,
        payers: 0,
        paymentAmount: 0,
      });
    }
    return acc.get(hid);
  };

  // 방문 상태 집합
  const VISIT_VISITORS = new Set(["상담", "결제"]);

  // 1) 예약/방문/결제자
  for (const r of resRows) {
    const settingId = r.customer_db?.url_code_setting_id;
    const hid = settingToHospital.get(settingId);
    if (!hid) continue;

    const bucket = ensure(hid);
    bucket.reservations += 1;

    if (r.visit_status && VISIT_VISITORS.has(r.visit_status)) {
      bucket.visitors += 1;
    }
    if (r.visit_status === "결제") {
      bucket.payers += 1;
    }
  }

  // 2) 결제금액 합계
  for (const r of payRows) {
    const settingId = r.customer_db?.url_code_setting_id;
    const hid = settingToHospital.get(settingId);
    if (!hid) continue;

    const bucket = ensure(hid);
    const amount =
      r.total_payment == null
        ? 0
        : typeof r.total_payment === "string"
          ? Number(r.total_payment)
          : Number(r.total_payment);
    bucket.paymentAmount += amount || 0;
  }

  return acc;
};

// TM 방문상태 집계 (선택 병원 합산)
const getTMVisitStatusStatsByHospitals = async (hospitalIds, periodType = "today") => {
  if (!Array.isArray(hospitalIds) || hospitalIds.length === 0) {
    return { tmTodayVisitStatusStats: [], totalCount: 0 };
  }

  const { settingIds } = await getSettingMapByHospitalIds(hospitalIds);
  if (settingIds.length === 0) {
    return { tmTodayVisitStatusStats: [], totalCount: 0 };
  }

  // 기간별 날짜 설정
  let startDate, endDate;
  switch (periodType) {
    case "yesterday":
      startDate = getKSTStartOfDay(-1);
      endDate = getKSTStartOfDay(0);
      break;
    case "monthly":
      startDate = getKSTStartOfMonth();
      endDate = getKSTStartOfDay(1);
      break;
    case "today":
    default:
      startDate = getKSTStartOfDay(0);
      endDate = getKSTStartOfDay(1);
      break;
  }

  // 공통 where 조건
  const whereCondition = {
    reservation_date: { gte: startDate, lt: endDate },
    customer_db: {
      is: {
        url_code_setting_id: { in: settingIds },
      },
    },
  };

  // 1. visit_status groupBy
  // 2. 미확인 레코드 count (total_payment null AND visit_status null/빈문자열)
  // 3. 전체 예약자 수 - 병렬 실행
  const [grouped, unconfirmedCount, totalReservations] = await Promise.all([
    prisma.tm.groupBy({
      by: ["visit_status"],
      where: whereCondition,
      _count: { visit_status: true },
    }),
    prisma.tm.count({
      where: {
        ...whereCondition,
        total_payment: null,
        OR: [
          { visit_status: null },
          { visit_status: "" }
        ]
      },
    }),
    prisma.tm.count({
      where: whereCondition,
    }),
  ]);

  // 카테고리 집계
  const NO_VISIT_SET = new Set([
    "노쇼",
    "재통화요청",
    "개인일정취소",
    "상담종료",
  ]);
  let paid = 0,
    consult = 0,
    noVisit = 0,
    unconfirmed = unconfirmedCount;

  for (const row of grouped) {
    const vs = row.visit_status;
    const c = row._count.visit_status || 0;

    if (vs === "결제") paid += c;
    else if (vs === "상담") consult += c;
    else if (vs == null || vs === "") continue;
    else if (NO_VISIT_SET.has(vs)) noVisit += c;
  }

  const tmTodayVisitStatusStats = [
    { status: "결제", count: paid },
    { status: "상담", count: consult },
    { status: "미내원", count: noVisit },
    { status: "미확인", count: unconfirmed },
  ];

  // TM 전체 = 전체 예약자 수 (테이블의 예약자 수 합계와 동일)
  const totalCount = totalReservations;

  return { stats: tmTodayVisitStatusStats, totalCount };
};

// TM 지점별 데이터를 조회
const getTMBranchesByHospitals = async (req, res) => {
  try {
    // 1. 계산식: 요청 파라미터 처리
    let { hospitalIds } = req.body || {};
    let { periodType = "today" } = req.query || {};

    if (!Array.isArray(hospitalIds) || hospitalIds.length === 0) {
      hospitalIds = await getAllActiveHospitalIds();
    }

    // 2. 호출: 병원 정보와 TM 카운트를 병렬로 조회
    const [hospitals, tmMap] = await Promise.all([
      getHospitalsByIds(hospitalIds),
      getTMCountsByHospitals(hospitalIds, periodType),
    ]);

    // 3. 계산식: 응답 데이터 가공
    const data = hospitals.map((hospital) => {
      const tmData = tmMap.get(hospital.id) || {
        reservations: 0,
        visitors: 0,
        payers: 0,
        paymentAmount: 0,
      };
      return {
        id: hospital.id,
        hospital_code: hospital.hospital_code,
        name: hospital.name,
        reservationsToday: tmData.reservations,
        visitorsToday: tmData.visitors,
        payersToday: tmData.payers,
        paymentAmountToday: tmData.paymentAmount,
      };
    });

    return res.status(200).json({
      success: true,
      data,
      msg: "TM 지점 데이터를 성공적으로 조회했습니다.",
    });
  } catch (error) {
    console.error("TM 지점 데이터 조회 중 오류:", error);
    return res.status(500).json({
      success: false,
      data: null,
      msg: "TM 지점 데이터 조회 중 오류가 발생했습니다.",
    });
  }
}

// TM 방문상태 통계를 조회
const getTMVisitStatusStats = async (req, res) => {
  log('API 호출: POST /tm/stats', req.userId);
  try {
    // 1. 계산식: 요청 파라미터 처리
    let { hospitalIds, periodType = "today" } = req.body || {};

    if (!Array.isArray(hospitalIds) || hospitalIds.length === 0) {
      hospitalIds = await getAllActiveHospitalIds();
    }

    // 2. 호출: TM 방문상태 통계 조회
    const { stats, totalCount } = await getTMVisitStatusStatsByHospitals(
      hospitalIds,
      periodType
    );

    // 3. 계산식: 응답 데이터 구성
    return res.status(200).json({
      success: true,
      data: stats,
      totalCount,
      msg: "TM 방문상태 통계를 성공적으로 조회했습니다.",
    });
  } catch (error) {
    console.error("TM 방문상태 통계 조회 오류:", error);
    return res.status(500).json({
      success: false,
      data: null,
      msg: "TM 방문상태 통계 조회 중 오류가 발생했습니다.",
    });
  }
}

module.exports = {
  getTMBranchesByHospitals,
  getTMVisitStatusStats,
};