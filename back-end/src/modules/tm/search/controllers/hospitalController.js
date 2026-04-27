const prisma = require("../../../../lib/prisma");

// 타임스탬프 로그 함수
const log = (message, userId = null) => {
  const now = new Date().toISOString().replace('T', ' ').substring(0, 19);
  const userInfo = userId ? ` [user:${userId}]` : '';
  console.log(`[${now}] [tm]${userInfo} ${message}`);
};

// 병원 정보 조회 (상태가 1인 경우만)
async function getHospitalsController(req, res) {
  log('API 호출: GET /tm/search/hospitals', req.userId);
  try {
    const hospitals = await prisma.hospital_name.findMany({
      where: { status: 1 },
      orderBy: {
        hospital_code: "asc",
      },
    });

    res.json({
      items: hospitals,
    });
  } catch (error) {
    console.error("병원 목록 조회 중 오류:", error);
    res.status(500).send("서버 오류입니다.");
  }
}

// 광고회사 정보 조회 (상태가 1인 경우만)
async function getAdvertisingCompaniesController(req, res) {
  log('API 호출: GET /tm/search/advertising_companies', req.userId);
  try {
    const companies = await prisma.advertising_company.findMany({
      where: { status: 1 },
      orderBy: {
        id: "asc",
      },
    });

    res.json({
      items: companies,
    });
  } catch (error) {
    console.error("광고회사 목록 조회 중 오류:", error);
    res.status(500).send("서버 오류입니다.");
  }
}

// 전화번호로 병원명 조회 (날짜 조건 없음)
async function getHospitalByPhoneAllController(req, res) {
  log('API 호출: GET /tm/search/hospital-by-phone-all', req.userId);
  try {
    const { phone } = req.query;

    if (!phone) {
      return res.status(400).json({
        success: false,
        msg: "전화번호가 필요합니다.",
      });
    }

    // 1. customer_db에서 직접 전화번호로 검색
    const customer = await prisma.customer_db.findFirst({
      where: {
        phone: phone,
      },
      orderBy: {
        id: "desc",
      },
      include: {
        url_code_setting_customer_db_url_code_setting_idTourl_code_setting: {
          include: {
            hospital_name_url_code_setting_hospital_name_idTohospital_name: true,
          },
        },
      },
    });

    if (!customer) {
      return res.status(404).json({
        success: false,
        msg: "해당 전화번호로 고객을 찾을 수 없습니다.",
      });
    }

    // 2. tm 테이블에서 분배 기록 조회 (user_name 얻기 위함)
    const tmRecord = await prisma.tm.findFirst({
      where: {
        customer_id: customer.id,
      },
      orderBy: {
        distribution_time: "desc",
      },
      include: {
        user: true,
      },
    });

    const hospitalData =
      customer.url_code_setting_customer_db_url_code_setting_idTourl_code_setting
        ?.hospital_name_url_code_setting_hospital_name_idTohospital_name;

    res.json({
      success: true,
      data: {
        hospital_id: hospitalData?.id || null,
        hospital_name: hospitalData?.name || null,
        hospital_public_name: hospitalData?.public_name || null,
        customer_name: customer.name,
        phone: customer.phone,
        user_name: tmRecord?.user?.name || null,
        distribution_time: tmRecord?.distribution_time || null,
      },
      msg: "조회 성공",
    });
  } catch (error) {
    console.error("전화번호로 병원 조회 (전체) 중 오류:", error);
    res.status(500).json({
      success: false,
      msg: "서버 오류입니다.",
    });
  }
}

// 전화번호로 병원명 조회
async function getHospitalByPhoneController(req, res) {
  log('API 호출: GET /tm/search/hospital-by-phone', req.userId);
  try {
    const { phone } = req.query;

    if (!phone) {
      return res.status(400).json({
        success: false,
        msg: "전화번호가 필요합니다.",
      });
    }

    // 해당 전화번호로 분배된 고객 찾기 (가장 최근 분배 기록)
    const result = await prisma.tm.findFirst({
      where: {
        customer_db: {
          phone: phone,
        },
      },
      orderBy: {
        distribution_time: "desc",
      },
      include: {
        user: true,
        customer_db: {
          include: {
            url_code_setting_customer_db_url_code_setting_idTourl_code_setting: {
              include: {
                hospital_name_url_code_setting_hospital_name_idTohospital_name: true,
              },
            },
          },
        },
      },
    });

    if (!result) {
      return res.status(404).json({
        success: false,
        msg: "해당 전화번호로 분배된 고객을 찾을 수 없습니다.",
      });
    }

    const hospitalData =
      result.customer_db
        ?.url_code_setting_customer_db_url_code_setting_idTourl_code_setting
        ?.hospital_name_url_code_setting_hospital_name_idTohospital_name;

    res.json({
      success: true,
      data: {
        hospital_id: hospitalData?.id || null,
        hospital_name: hospitalData?.name || null,
        hospital_public_name: hospitalData?.public_name || null,
        customer_name: result.customer_db?.name,
        phone: result.customer_db?.phone,
        user_name: result.user?.name || null,
        distribution_time: result.distribution_time,
      },
      msg: "조회 성공",
    });
  } catch (error) {
    console.error("전화번호로 병원 조회 중 오류:", error);
    res.status(500).json({
      success: false,
      msg: "서버 오류입니다.",
    });
  }
}

module.exports = {
  getHospitalsController,
  getAdvertisingCompaniesController,
  getHospitalByPhoneController,
  getHospitalByPhoneAllController,
};