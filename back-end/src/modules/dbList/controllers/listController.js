// modules/dbList/controllers/listController.js
const prisma = require("../../../lib/prisma");

// 타임스탬프 로그 함수
const log = (message, userId = null) => {
  const now = new Date().toISOString().replace('T', ' ').substring(0, 19);
  const userInfo = userId ? ` [user:${userId}]` : '';
  console.log(`[${now}] [dbList]${userInfo} ${message}`);
};

/**
 * 병원 목록 조회 (status가 1인 경우만)
 * @param {Object} req - Express request object
 * @param {Object} res - Express response object
 */
async function getHospitals(req, res) {
  // log('API 호출: GET /hospitals', req.userId); // 가벼운 조회 - 로그 제거
  try {
    const hospitals = await prisma.hospital_name.findMany({
      where: { status: 1 },
      orderBy: {
        hospital_code: "asc",
      },
    });

    res.json({
      success: true,
      msg: "병원 목록을 성공적으로 가져왔습니다",
      data: {
        items: hospitals
      }
    });
  } catch (error) {
    console.error("Error fetching hospitals:", error);
    res.status(500).json({
      success: false,
      msg: "병원 목록 조회 중 오류가 발생했습니다",
      error: error.message
    });
  }
}

/**
 * 광고 매체 목록 조회
 * @param {Object} req - Express request object
 * @param {Object} res - Express response object
 */
async function getAdvertisingCompanies(req, res) {
  // log('API 호출: GET /advertising-companies', req.userId); // 가벼운 조회 - 로그 제거
  try {
    const advertisingCompanies = await prisma.advertising_company.findMany({
      orderBy: {
        id: "desc",
      },
    });

    res.json({
      success: true,
      msg: "광고 매체 목록을 성공적으로 가져왔습니다",
      data: {
        items: advertisingCompanies
      }
    });
  } catch (error) {
    console.error("Error fetching advertising companies:", error);
    res.status(500).json({
      success: false,
      msg: "광고 매체 목록 조회 중 오류가 발생했습니다",
      error: error.message
    });
  }
}

module.exports = {
  getHospitals,
  getAdvertisingCompanies
};