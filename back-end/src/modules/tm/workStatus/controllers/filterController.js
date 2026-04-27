const prisma = require("../../../../lib/prisma");

// 타임스탬프 로그 함수
const log = (message, userId = null) => {
  const now = new Date().toISOString().replace('T', ' ').substring(0, 19);
  const userInfo = userId ? ` [user:${userId}]` : '';
  console.log(`[${now}] [tm]${userInfo} ${message}`);
};

// 상수 정의
const STATUS = {
  ACTIVE: 1
};

const USER_ROLES = {
  MANAGER: 3,
  CALL_STAFF: 4
};

// 오류 응답 표준화 함수
const createErrorResponse = (message, error) => {
  console.error(message, error.message);
  return {
    success: false,
    data: null,
    msg: message,
  };
};

// 성공 응답 표준화 함수
const createSuccessResponse = (data, message) => ({
  success: true,
  data,
  msg: message,
});

// 병원 정보 조회
const getHospitals = async (req, res) => {
  log('API 호출: GET /tm/work-status/filter/hospitals', req.userId);
  try {
    const hospitals = await getHospitalsFromDB();
    return res.status(200).json(
      createSuccessResponse(hospitals, "병원 정보를 성공적으로 조회했습니다.")
    );
  } catch (error) {
    return res.status(500).json(
      createErrorResponse("병원 정보 조회 중 오류가 발생했습니다.", error)
    );
  }
};

// 유저 조회
const getUsers = async (req, res) => {
  log('API 호출: GET /tm/work-status/filter/users', req.userId);
  try {
    const users = await getUsersFromDB();
    return res.status(200).json(
      createSuccessResponse(users, "유저 정보를 성공적으로 조회했습니다.")
    );
  } catch (error) {
    return res.status(500).json(
      createErrorResponse("유저 조회 중 오류가 발생했습니다.", error)
    );
  }
};

// 매체 정보 조회
const getAdvertisingCompanies = async (req, res) => {
  log('API 호출: GET /tm/work-status/filter/advertising-companies', req.userId);
  try {
    const companies = await getAdvertisingCompaniesFromDB();
    return res.status(200).json(
      createSuccessResponse(companies, "매체 정보를 성공적으로 조회했습니다.")
    );
  } catch (error) {
    return res.status(500).json(
      createErrorResponse("매체 조회 중 오류가 발생했습니다.", error)
    );
  }
};

// 데이터 변환 유틸리티 함수
const transformData = (data, idField = 'id', nameField = 'name') => {
  return data.map(item => ({
    id: item[idField] || item.id,
    name: item[nameField] || item.name
  }));
};

// 병원 데이터 조회 DB 함수 (최적화됨)
const getHospitalsFromDB = async () => {
  try {
    const hospitals = await prisma.hospital_name.findMany({
      where: { status: STATUS.ACTIVE },
      select: { id: true, public_name: true, hospital_code: true },
      orderBy: { public_name: 'asc' }
    });

    return hospitals.map(hospital => ({
      id: hospital.id,
      name: hospital.public_name,
      hospital_code: hospital.hospital_code
    }));
  } catch (error) {
    console.error("병원 조회 오류:", error.message);
    throw new Error("병원 데이터 조회에 실패했습니다.");
  }
};

// 유저 데이터 조회 DB 함수 (최적화됨)
const getUsersFromDB = async () => {
  try {
    const users = await prisma.user.findMany({
      where: {
        is_active: true,
        role: { in: [USER_ROLES.MANAGER, USER_ROLES.CALL_STAFF] },
      },
      select: { user_id: true, name: true },
      orderBy: { name: 'asc' }
    });

    return users.map(user => ({
      user_id: user.user_id,
      name: user.name
    }));
  } catch (error) {
    console.error("유저 조회 오류:", error.message);
    throw new Error("유저 데이터 조회에 실패했습니다.");
  }
};

// 매체 데이터 조회 DB 함수 (최적화됨)
const getAdvertisingCompaniesFromDB = async () => {
  try {
    const companies = await prisma.advertising_company.findMany({
      where: { status: STATUS.ACTIVE },
      select: { id: true, name: true },
      orderBy: { name: 'asc' }
    });

    return transformData(companies);
  } catch (error) {
    console.error("매체 조회 오류:", error.message);
    throw new Error("매체 데이터 조회에 실패했습니다.");
  }
};

module.exports = {
  getHospitals,
  getUsers,
  getAdvertisingCompanies,
};