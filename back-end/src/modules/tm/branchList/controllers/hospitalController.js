const prisma = require("../../../../lib/prisma");

// 타임스탬프 로그 함수
const log = (message, userId = null) => {
  const now = new Date().toISOString().replace('T', ' ').substring(0, 19);
  const userInfo = userId ? ` [user:${userId}]` : '';
  console.log(`[${now}] [tm]${userInfo} ${message}`);
};

// 시간 경계 (KST 기준) 유틸리티 함수들
const getKSTNow = () => {
  const now = new Date();
  return new Date(now.getTime() + 9 * 60 * 60 * 1000);
};

const getKSTStartOfMonth = () => {
  const kst = getKSTNow();
  return new Date(
    Date.UTC(kst.getUTCFullYear(), kst.getUTCMonth(), 1, 0, 0, 0)
  );
};

const getKSTStartOfDay = (offsetDays = 0) => {
  const kst = getKSTNow();
  kst.setUTCHours(0, 0, 0, 0);
  if (offsetDays) kst.setUTCDate(kst.getUTCDate() + offsetDays);
  return kst;
};

const getKSTEndOfMonth = () => {
  const startNextMonth = new Date(getKSTStartOfMonth());
  startNextMonth.setUTCMonth(startNextMonth.getUTCMonth() + 1);
  return new Date(startNextMonth.getTime() - 1);
};

const getKSTEndOfDay = (offsetDays = 0) => {
  const startNextDay = getKSTStartOfDay(offsetDays + 1);
  return new Date(startNextDay.getTime() - 1);
};

// 활성 상태인 모든 병원의 ID 목록을 조회
const getAllActiveHospitalIds = async () => {
  const rows = await prisma.hospital_name.findMany({
    where: { status: 1 },
    select: { id: true },
  });
  return rows.map((row) => row.id);
};

// 병원 목록 조회
const getHospitalsByIds = async (hospitalIds) => {
  return prisma.hospital_name.findMany({
    where: { id: { in: hospitalIds }, status: 1 },
    select: { id: true, hospital_code: true, name: true },
    orderBy: { hospital_code: "asc" },
  });
};

// 선택 병원들의 url_code_setting 맵
const getSettingMapByHospitalIds = async (hospitalIds) => {
  const rows = await prisma.url_code_setting.findMany({
    where: { hospital_name_id: { in: hospitalIds } },
    select: { id: true, hospital_name_id: true, advertising_company_id: true },
  });

  const settingIds = rows.map((r) => r.id);
  const settingToHospital = new Map(
    rows.map((r) => [r.id, r.hospital_name_id])
  );
  const settingToAdCompany = new Map(
    rows.map((r) => [r.id, r.advertising_company_id])
  );

  return { settingIds, settingToHospital, settingToAdCompany };
};

// 모든 활성 병원 목록을 API 형태로 반환
const getAllActiveHospitals = async (req, res) => {
  log('API 호출: GET /tm/branch-list/hospitals', req.userId);
  try {
    const hospitals = await prisma.hospital_name.findMany({
      where: { status: 1 },
      select: { id: true, hospital_code: true, name: true },
      orderBy: { hospital_code: "asc" },
    });

    res.status(200).json({
      success: true,
      data: {
        hospitals: hospitals,
        total: hospitals.length
      },
      msg: "병원 목록을 성공적으로 조회했습니다."
    });
  } catch (error) {
    console.error("병원 목록 조회 중 오류:", error);
    res.status(500).json({
      success: false,
      data: null,
      msg: "병원 목록 조회 중 오류가 발생했습니다."
    });
  }
};

module.exports = {
  getAllActiveHospitalIds,
  getHospitalsByIds,
  getSettingMapByHospitalIds,
  getAllActiveHospitals,
  getKSTNow,
  getKSTStartOfMonth,
  getKSTStartOfDay,
  getKSTEndOfMonth,
  getKSTEndOfDay,
};