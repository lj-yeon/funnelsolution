const prisma = require("../../../../lib/prisma");

const log = (message, userId = null) => {
  const now = new Date().toISOString().replace('T', ' ').substring(0, 19);
  const userInfo = userId ? ` [user:${userId}]` : '';
  console.log(`[${now}] [admin]${userInfo} ${message}`);
};

/**
 * 관리자 매출 및 실비 설정 - 조회 관련 컨트롤러
 * - 병원 재정 데이터 조회
 * - 병원별 기수(코호트) 조회
 * - 병원 정보 조회
 */

// 미디어 문자열을 배열로 파싱
const parseMediaString = (mediaStr) =>
  mediaStr
    ? mediaStr
        .split(",")
        .map((v) => Number(v))
        .filter((v) => !isNaN(v))
    : [];

// 병원 재정 데이터 조회
const getHospitalFinances = async (req, res) => {
  try {
    // 1. 계산식: 쿼리 파라미터 처리
    const now = new Date();
    const year = req.query.year || now.getFullYear();
    const month = req.query.month || String(now.getMonth()).padStart(2, "0");
    const yearMonth = `${year}-${month}`;
    const selectedHospital = req.query.hospital_name_id;

    // 2. 호출: 데이터베이스 조회
    const finances = await prisma.hospital_finance.findMany({
      where: {
        creation_date: yearMonth,
        hospital_name_id: Number(selectedHospital) || undefined,
      },
      include: {
        hospital_name: true,
      },
    });

    // 3. 계산식: 응답 데이터 구성
    return res.status(200).json({
      success: true,
      data: finances,
      msg: "병원 재정 데이터를 성공적으로 조회했습니다.",
    });
  } catch (error) {
    console.error("병원 재정 데이터 조회 오류:", error);
    return res.status(500).json({
      success: false,
      data: null,
      msg: "병원 재정 데이터 조회 중 오류가 발생했습니다.",
    });
  }
};

// 병원별 기수(코호트) 조회
const getCohortsByHospital = async (req, res) => {
  try {
    // 1. 계산식: 파라미터 검증
    const hospitalId = req.query.hospital_name_id;
    
    if (!hospitalId) {
      return res.status(400).json({
        success: false,
        data: null,
        msg: "병원 ID가 필요합니다.",
      });
    }

    // 2. 호출: 기수 데이터 조회
    const cohorts = await prisma.hospital_finance_cohort.findMany({
      where: {
        hospital_name_id: Number(hospitalId),
      },
      select: {
        cohort: true,
        start_date: true,
        end_date: true,
      },
      distinct: ["cohort"],
      orderBy: {
        cohort: "desc",
      },
    });

    // 3. 계산식: 응답 데이터 구성
    return res.status(200).json({
      success: true,
      data: cohorts,
      msg: "병원별 기수 정보를 성공적으로 조회했습니다.",
    });
  } catch (error) {
    console.error("병원별 기수 조회 오류:", error);
    return res.status(500).json({
      success: false,
      data: null,
      msg: "병원별 기수 조회 중 오류가 발생했습니다.",
    });
  }
};

// 기수별 병원 재정 데이터 조회
const getHospitalFinancesCohort = async (req, res) => {
  try {
    // 1. 계산식: 쿼리 파라미터 처리
    const { hospital_name_id, cohort } = req.query;

    // 2. 호출: 기수별 재정 데이터 조회
    const finances = await prisma.hospital_finance_cohort.findFirst({
      where: {
        hospital_name_id: hospital_name_id ? Number(hospital_name_id) : undefined,
        cohort: Number(cohort),
      },
      include: {
        hospital_name: true,
      },
      orderBy: {
        cohort: "desc",
      },
    });

    // 3. 계산식: 응답 데이터 구성
    return res.status(200).json({
      success: true,
      data: finances,
      msg: "기수별 병원 재정 데이터를 성공적으로 조회했습니다.",
    });
  } catch (error) {
    console.error("기수별 병원 재정 데이터 조회 오류:", error);
    return res.status(500).json({
      success: false,
      data: null,
      msg: "기수별 병원 재정 데이터 조회 중 오류가 발생했습니다.",
    });
  }
};

// 병원 정보 조회 (기수, 주매체, 서브매체)
const getHospitalInfo = async (req, res) => {
  try {
    // 1. 계산식: 파라미터 검증
    const hospitalId = req.params.id;
    
    if (!hospitalId) {
      return res.status(400).json({
        success: false,
        data: null,
        msg: "병원 ID가 필요합니다.",
      });
    }

    // 2. 호출: 병원 정보 조회
    const hospitalInfoRaw = await prisma.hospital_name.findUnique({
      where: { id: Number(hospitalId) },
      select: {
        cohort: true,
        main_media: true,
        sub_media: true,
      },
    });

    if (!hospitalInfoRaw) {
      return res.status(404).json({
        success: false,
        data: null,
        msg: "해당 병원 정보를 찾을 수 없습니다.",
      });
    }

    // 3. 계산식: 데이터 변환 및 응답 구성
    const hospitalInfo = {
      cohort: hospitalInfoRaw.cohort,
      main_media: parseMediaString(hospitalInfoRaw.main_media),
      sub_media: parseMediaString(hospitalInfoRaw.sub_media),
    };

    return res.status(200).json({
      success: true,
      data: hospitalInfo,
      msg: "병원 정보를 성공적으로 조회했습니다.",
    });
  } catch (error) {
    console.error("병원 정보 조회 오류:", error);
    return res.status(500).json({
      success: false,
      data: null,
      msg: "병원 정보 조회 중 오류가 발생했습니다.",
    });
  }
};

// 추천 기수 조회 (병원의 최근 기수 + 1)
const getRecommendedCohort = async (req, res) => {
  try {
    // 1. 계산식: 파라미터 검증
    const hospitalId = req.params.hospitalId;

    if (!hospitalId) {
      return res.status(400).json({
        success: false,
        data: null,
        msg: "병원 ID가 필요합니다.",
      });
    }

    // 2. 호출: 해당 병원의 최근 기수 조회
    const latestCohort = await prisma.hospital_finance_cohort.findFirst({
      where: {
        hospital_name_id: Number(hospitalId),
      },
      select: {
        cohort: true,
      },
      orderBy: {
        cohort: "desc",
      },
    });

    // 3. 계산식: 추천 기수 계산 (최근 기수 + 1, 없으면 1)
    const recommendedCohort = latestCohort ? latestCohort.cohort + 1 : 1;

    return res.status(200).json({
      success: true,
      recommendedCohort: recommendedCohort,
      msg: "추천 기수를 성공적으로 조회했습니다.",
    });
  } catch (error) {
    console.error("추천 기수 조회 오류:", error);
    return res.status(500).json({
      success: false,
      data: null,
      msg: "추천 기수 조회 중 오류가 발생했습니다.",
    });
  }
};

// 병원 목록 조회 (상태가 1인 활성 병원만)
const getHospitalsList = async (req, res) => {
  try {
    // 1. 계산식: 쿼리 파라미터 처리 (필터링 없이 전체 조회)

    // 2. 호출: 활성 상태인 병원 목록 조회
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
        hospital_code: "asc",
      },
    });

    // 3. 계산식: 응답 데이터 구성
    return res.status(200).json({
      success: true,
      data: hospitals,
      msg: "병원 목록을 성공적으로 조회했습니다.",
    });
  } catch (error) {
    console.error("병원 목록 조회 오류:", error);
    return res.status(500).json({
      success: false,
      data: null,
      msg: "병원 목록 조회 중 오류가 발생했습니다.",
    });
  }
};

module.exports = {
  getHospitalFinances,
  getCohortsByHospital,
  getHospitalFinancesCohort,
  getHospitalInfo,
  getHospitalsList,
  getRecommendedCohort,
};