// modules/createCode/controllers/dataController.js
const prisma = require("../../../lib/prisma");

const log = (message, userId = null) => {
  const now = new Date().toISOString().replace('T', ' ').substring(0, 19);
  const userInfo = userId ? ` [user:${userId}]` : '';
  console.log(`[${now}] [createCode]${userInfo} ${message}`);
};

// 병원 리스트 조회 (status가 1인 병원만)
const getHospitalsList = async (req, res) => {
  try {
    const hospitals = await prisma.hospital_name.findMany({
      where: { status: 1 },
      orderBy: {
        hospital_code: "asc",
      },
    });

    return res.status(200).json({
      success: true,
      data: {
        items: hospitals,
      },
      msg: "병원 리스트를 성공적으로 조회했습니다.",
    });
  } catch (error) {
    console.error("병원 리스트 조회 오류:", error);
    return res.status(500).json({
      success: false,
      data: null,
      msg: "병원 리스트 조회 중 오류가 발생했습니다.",
    });
  }
};

// 이벤트 리스트 조회 (모든 이벤트)
const getEventsList = async (req, res) => {
  try {
    const events = await prisma.event_name.findMany({
      orderBy: {
        id: "desc",
      },
    });

    return res.status(200).json({
      success: true,
      data: {
        items: events,
      },
      msg: "이벤트 리스트를 성공적으로 조회했습니다.",
    });
  } catch (error) {
    console.error("이벤트 리스트 조회 오류:", error);
    return res.status(500).json({
      success: false,
      data: null,
      msg: "이벤트 리스트 조회 중 오류가 발생했습니다.",
    });
  }
};

// 매체 리스트 조회 (모든 매체)
const getAdvertisingCompaniesList = async (req, res) => {
  try {
    const advertisingCompanies = await prisma.advertising_company.findMany({
      orderBy: {
        id: "desc",
      },
    });

    return res.status(200).json({
      success: true,
      data: {
        items: advertisingCompanies,
      },
      msg: "매체 리스트를 성공적으로 조회했습니다.",
    });
  } catch (error) {
    console.error("매체 리스트 조회 오류:", error);
    return res.status(500).json({
      success: false,
      data: null,
      msg: "매체 리스트 조회 중 오류가 발생했습니다.",
    });
  }
};

// 소재번호 다음 번호 조회
const getNextMaterialNumber = async (req, res) => {
  log('API 호출: GET /next-material-number', req.userId);
  try {
    const { hospital_id } = req.query;

    // [FIX 1] hospital_id 존재 여부 및 유효한 양의 정수인지 검증
    // Number("") === 0, Number("abc") === NaN, Number("-1") === -1 을 모두 차단
    if (!hospital_id) {
      return res.status(400).json({
        success: false,
        data: null,
        msg: "hospital_id는 필수 항목입니다.",
      });
    }

    const hospitalIdNum = Number(hospital_id);

    if (!Number.isInteger(hospitalIdNum) || hospitalIdNum <= 0) {
      return res.status(400).json({
        success: false,
        data: null,
        msg: "hospital_id는 1 이상의 정수여야 합니다.",
      });
    }

    // 최근 5개 코드만 조회하여 소재번호 산출
    const codes = await prisma.url_code_setting.findMany({
      where: { hospital_name_id: hospitalIdNum },
      select: { ad_title: true, created_at: true },
      orderBy: { created_at: 'desc' },
      take: 10,
    });

    // ad_title 끝부분의 (숫자) 패턴에서 마지막 숫자 추출
    const numbers = codes
      .map(code => {
        if (!code.ad_title) return null;
        const matches = [...code.ad_title.matchAll(/\((\d+)\)/g)];
        if (matches.length === 0) return null;
        return parseInt(matches[matches.length - 1][1], 10);
      })
      .filter(n => n !== null);

    const next_number = numbers.length > 0
      ? numbers.reduce((max, n) => (n > max ? n : max), -Infinity) + 1
      : 1;

    return res.status(200).json({
      success: true,
      data: { next_number },
      msg: "소재번호를 성공적으로 조회했습니다.",
    });
  } catch (error) {
    console.error("소재번호 조회 오류:", error);
    return res.status(500).json({
      success: false,
      data: null,
      msg: "소재번호 조회 중 오류가 발생했습니다.",
    });
  }
};

module.exports = {
  getHospitalsList,
  getEventsList,
  getAdvertisingCompaniesList,
  getNextMaterialNumber,
};
