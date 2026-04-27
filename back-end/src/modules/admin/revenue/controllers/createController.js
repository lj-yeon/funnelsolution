const prisma = require("../../../../lib/prisma");

const log = (message, userId = null) => {
  const now = new Date().toISOString().replace('T', ' ').substring(0, 19);
  const userInfo = userId ? ` [user:${userId}]` : '';
  console.log(`[${now}] [admin]${userInfo} ${message}`);
};

/**
 * 관리자 매출 및 실비 설정 - 생성 관련 컨트롤러
 * - 병원 재정 데이터 생성
 * - 병원 기수(코호트) 생성
 */

// 한국 시간으로 변환
const getKoreanTime = () => {
  const currentTime = new Date();
  currentTime.setHours(currentTime.getHours() + 9);
  return currentTime.toISOString();
};

// 날짜에 9시간 추가 (UTC → KST)
const addNineHours = (date) => {
  return new Date(new Date(date).getTime() + 9 * 60 * 60 * 1000);
};

// 병원 재정 데이터 생성
const createHospitalFinance = async (req, res) => {
  log('API 호출: POST /admin/revenue/list', req.userId);
  try {
    // 1. 계산식: 요청 데이터 검증 및 변환
    const {
      hospital_name_id,
      targetRevenue,
      depositAmount,
      targetActual,
      dbAdBudget,
      displayAdBudget,
      directorCardSpending,
      year,
      month,
    } = req.body;

    // 필수 값 검증
    if (!hospital_name_id || !year || !month) {
      return res.status(400).json({
        success: false,
        data: null,
        msg: "병원 ID, 년도, 월은 필수 입력 항목입니다.",
      });
    }

    // 날짜 형식 생성
    const creation_date = `${parseInt(year)}-${String(parseInt(month)).padStart(
      2,
      "0"
    )}`;

    // 2. 호출: 병원 재정 데이터 생성
    const newFinance = await prisma.hospital_finance.create({
      data: {
        hospital_name_id: parseInt(hospital_name_id),
        targetRevenue: parseInt(targetRevenue) || 0,
        depositAmount: parseInt(depositAmount) || 0,
        targetActual: parseInt(targetActual) || 0,
        dbAdBudget: parseInt(dbAdBudget) || 0,
        displayAdBudget: parseInt(displayAdBudget) || 0,
        directorCardSpending: parseInt(directorCardSpending) || 0,
        creation_date,
      },
    });

    // 3. 계산식: 응답 데이터 구성
    return res.status(201).json({
      success: true,
      data: newFinance,
      msg: "병원 재정 데이터가 성공적으로 생성되었습니다.",
    });
  } catch (error) {
    console.error("병원 재정 데이터 생성 오류:", error);
    return res.status(500).json({
      success: false,
      data: null,
      msg: "병원 재정 데이터 생성 중 오류가 발생했습니다.",
    });
  }
};

// 병원 기수(코호트) 생성
const createHospitalFinanceCohort = async (req, res) => {
  log('API 호출: POST /admin/revenue/cohort/add', req.userId);
  try {
    // 1. 계산식: 요청 데이터 검증
    const { hospital_name_id, start_date, end_date, cohort } = req.body;

    if (!hospital_name_id || !start_date || !end_date || !cohort) {
      return res.status(400).json({
        success: false,
        data: null,
        msg: "병원, 시작일, 종료일, 기수는 필수 입력 항목입니다.",
      });
    }

    // 중복 검사
    const existing = await prisma.hospital_finance_cohort.findFirst({
      where: { 
        hospital_name_id: Number(hospital_name_id), 
        cohort: Number(cohort) 
      },
    });

    if (existing) {
      return res.status(409).json({
        success: false,
        data: null,
        msg: "해당 병원에 이미 존재하는 기수입니다.",
      });
    }

    // 데이터 변환 및 구성
    const convertedData = {
      hospital_name_id: Number(hospital_name_id),
      cohort: Number(cohort),
      start_date: addNineHours(start_date),
      end_date: addNineHours(end_date),
      created_at: getKoreanTime(),
      updated_at: getKoreanTime(),
      // 재정 필드는 모두 0으로 초기화
      targetRevenue: 0,
      depositAmount: 0,
      targetActual: 0,
      dbAdBudget: 0,
      displayAdBudget: 0,
      directorCardSpending: 0,
    };

    // 2. 호출: 기수 데이터 생성
    const created = await prisma.hospital_finance_cohort.create({
      data: convertedData,
    });

    // 3. 계산식: 응답 데이터 구성
    return res.status(201).json({
      success: true,
      data: created,
      msg: "병원 기수가 성공적으로 생성되었습니다.",
    });
  } catch (error) {
    console.error("병원 기수 생성 오류:", error);
    return res.status(500).json({
      success: false,
      data: null,
      msg: "병원 기수 생성 중 오류가 발생했습니다.",
    });
  }
};

module.exports = {
  createHospitalFinance,
  createHospitalFinanceCohort,
};