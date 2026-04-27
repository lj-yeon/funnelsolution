const prisma = require("../../../../lib/prisma");

// 타임스탬프 로그 함수
const log = (message, userId = null) => {
  const now = new Date().toISOString().replace('T', ' ').substring(0, 19);
  const userInfo = userId ? ` [user:${userId}]` : '';
  console.log(`[${now}] [tm]${userInfo} ${message}`);
};

const {
  getAllActiveHospitalIds,
  getHospitalsByIds,
  getSettingMapByHospitalIds,
  getKSTStartOfMonth,
  getKSTStartOfDay,
  getKSTEndOfMonth,
  getKSTEndOfDay,
} = require("./hospitalController");

// 기간별 groupBy를 수행하고 hospital 단위로 롤업
const groupCountBySettingAndRollup = async ({ settingIds, whereDate }) => {
  if (settingIds.length === 0) return new Map();

  const grouped = await prisma.customer_db.groupBy({
    by: ["url_code_setting_id"],
    where: {
      url_code_setting_id: { in: settingIds },
      date: whereDate,
      data_status: 1,
    },
    _count: { url_code_setting_id: true },
  });
  return grouped;
};

// 병원별 월/오늘/어제 카운트 일괄 계산
const getDBCountsByHospitals = async (hospitalIds) => {
  const { settingIds, settingToHospital } = await getSettingMapByHospitalIds(
    hospitalIds
  );
  if (!settingIds.length) return new Map();

  const startOfMonth = getKSTStartOfMonth();
  const startToday = getKSTStartOfDay(0);
  const startYesterday = getKSTStartOfDay(-1);

  // 3번의 groupBy
  const [gMonthly, gToday, gYesterday] = await Promise.all([
    groupCountBySettingAndRollup({
      settingIds,
      whereDate: { gte: startOfMonth },
    }),
    groupCountBySettingAndRollup({
      settingIds,
      whereDate: { gte: startToday },
    }),
    groupCountBySettingAndRollup({
      settingIds,
      whereDate: { gte: startYesterday, lt: startToday },
    }),
  ]);

  // 병원 단위 롤업
  const acc = new Map();
  const ensure = (hid) => {
    if (!acc.has(hid)) acc.set(hid, { monthly: 0, today: 0, yesterday: 0 });
    return acc.get(hid);
  };

  const roll = (rows, key) => {
    for (const r of rows) {
      const hid = settingToHospital.get(r.url_code_setting_id);
      if (!hid) continue;
      ensure(hid)[key] += r._count.url_code_setting_id;
    }
  };

  roll(gMonthly, "monthly");
  roll(gToday, "today");
  roll(gYesterday, "yesterday");

  return acc;
};

// DB 광고사별 집계
const getAdCompanyStatsByHospitals = async (hospitalIds, periodType = "monthly") => {
  if (!hospitalIds?.length) return { stats: [], totalCount: 0 };

  let startDate, endDate;

  switch (periodType) {
    case "yesterday":
      startDate = getKSTStartOfDay(-1);
      endDate = getKSTEndOfDay(-1);
      break;
    case "monthly":
      startDate = getKSTStartOfMonth();
      endDate = getKSTEndOfMonth();
      break;
    case "today":
    default:
      startDate = getKSTStartOfDay(0);
      endDate = getKSTEndOfDay(0);
      break;
  }

  const { settingIds, settingToAdCompany } = await getSettingMapByHospitalIds(
    hospitalIds
  );
  if (!settingIds.length) return { stats: [], totalCount: 0 };

  const grouped = await prisma.customer_db.groupBy({
    by: ["url_code_setting_id"],
    where: {
      url_code_setting_id: { in: settingIds },
      date: {
        gte: startDate,
        lte: endDate,
      },
      data_status: 1,
    },
    _count: { url_code_setting_id: true },
  });

  const adCompanyCounts = new Map();
  for (const row of grouped) {
    const adCompanyId = settingToAdCompany.get(row.url_code_setting_id) ?? null;
    adCompanyCounts.set(
      adCompanyId,
      (adCompanyCounts.get(adCompanyId) || 0) + row._count.url_code_setting_id
    );
  }

  const nonNullCompanyIds = [...adCompanyCounts.keys()].filter((id) => id !== null);
  const companies = nonNullCompanyIds.length
    ? await prisma.advertising_company.findMany({
        where: { id: { in: nonNullCompanyIds } },
        select: { id: true, name: true },
      })
    : [];
  const idToName = new Map(companies.map((c) => [c.id, c.name]));

  const results = [];
  let totalCount = 0;
  for (const [adCompanyId, count] of adCompanyCounts.entries()) {
    const name = adCompanyId ? idToName.get(adCompanyId) || "미지정" : "미지정";
    results.push({ adCompany: name, count });
    totalCount += count;
  }
  results.sort((a, b) => b.count - a.count);

  return { stats: results, totalCount };
};

// DB 지점별 데이터를 조회
const getDBBranchesByHospitals = async (req, res) => {
  log('API 호출: GET /tm/branch-list/db', req.userId);
  try {
    // 1. 계산식: 활성 병원 ID 조회
    const hospitalIds = await getAllActiveHospitalIds();

    // 2. 호출: 병원 정보와 DB 카운트를 병렬로 조회
    const [hospitals, countsMap] = await Promise.all([
      getHospitalsByIds(hospitalIds),
      getDBCountsByHospitals(hospitalIds),
    ]);

    // 3. 계산식: 응답 데이터 가공
    const data = hospitals.map((hospital) => {
      const counts = countsMap.get(hospital.id) || {
        monthly: 0,
        today: 0,
        yesterday: 0
      };
      return {
        id: hospital.id,
        hospital_code: hospital.hospital_code,
        name: hospital.name,
        monthlyCount: counts.monthly,
        todayCount: counts.today,
        yesterdayCount: counts.yesterday,
      };
    });

    return res.status(200).json({
      success: true,
      data,
      msg: "DB 지점 데이터를 성공적으로 조회했습니다.",
    });
  } catch (error) {
    console.error("DB 지점 데이터 조회 중 오류:", error);
    return res.status(500).json({
      success: false,
      data: null,
      msg: "DB 지점 데이터 조회 중 오류가 발생했습니다.",
    });
  }
}

// DB 광고회사별 기간 집계 데이터를 조회
const getAdCompanyStats = async (req, res) => {
  log('API 호출: POST /tm/branch-list/db/stats', req.userId);
  try {
    // 1. 계산식: 요청 파라미터 처리
    let { hospitalIds, periodType = "today" } = req.body || {};

    if (!Array.isArray(hospitalIds) || hospitalIds.length === 0) {
      hospitalIds = await getAllActiveHospitalIds();
    }

    // 2. 호출: 광고회사별 통계 조회
    const { stats, totalCount } = await getAdCompanyStatsByHospitals(
      hospitalIds,
      periodType
    );

    // 3. 계산식: 응답 데이터 구성
    return res.status(200).json({
      success: true,
      data: stats,
      totalCount,
      msg: "광고회사별 기간 집계를 성공적으로 조회했습니다.",
    });
  } catch (error) {
    console.error("광고회사별 기간 집계 조회 오류:", error);
    return res.status(500).json({
      success: false,
      data: null,
      msg: "광고회사별 기간 집계 조회 중 오류가 발생했습니다.",
    });
  }
}

module.exports = {
  getDBBranchesByHospitals,
  getAdCompanyStats,
};