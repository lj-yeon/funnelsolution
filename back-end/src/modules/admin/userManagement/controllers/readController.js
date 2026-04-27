// modules/userManagement/controllers/readController.js
const prisma = require("../../../../lib/prisma");

const log = (message, userId = null) => {
  const now = new Date().toISOString().replace('T', ' ').substring(0, 19);
  const userInfo = userId ? ` [user:${userId}]` : '';
  console.log(`[${now}] [admin]${userInfo} ${message}`);
};

// 안전한 페이지네이션 파라미터 처리 함수 (최적화)
const validatePaginationParams = (page, limit) => {
  const pageInt = Math.max(1, parseInt(page, 10) || 1);
  const limitInt = Math.min(100, Math.max(1, parseInt(limit, 10) || 10)); // 최대 100개 제한
  const skip = (pageInt - 1) * limitInt;

  return { pageInt, limitInt, skip };
};

// 사용자 조회용 select 필드 (기존 기능 유지 - 비밀번호 포함)
const USER_SELECT_FIELDS = {
  user_id: true,
  password: true,
  username: true,
  name: true,
  role: true,
  is_active: true,
  created_at: true,
  updated_at: true,
  hospital_name_id: true,
  hospital_name_ids: true,
  initial: true,
};

// 페이지네이션 정보 계산 함수
const calculatePagination = (currentPage, totalItems, itemsPerPage) => {
  const totalPages = Math.ceil(totalItems / itemsPerPage);
  return {
    currentPage,
    totalPages,
    totalItems,
    itemsPerPage,
    hasNextPage: currentPage < totalPages,
    hasPrevPage: currentPage > 1
  };
};

// 전체 유저 조회 컨트롤러
const getAllUsersController = async (req, res) => {
  try {
    // 1. 계산식: 쿼리 파라미터 처리 및 검증
    const { page = 1, limit = 10, search } = req.query;
    const { pageInt, limitInt, skip } = validatePaginationParams(page, limit);

    // 검색 조건 구성 (최적화)
    const whereCondition = {
      is_active: true,
      ...(search && {
        OR: [
          { username: { contains: search } },
          { name: { contains: search } }
        ]
      })
    };

    // 2. 호출: 데이터베이스 병렬 조회로 최적화
    const [users, totalItems] = await Promise.all([
      prisma.user.findMany({
        where: whereCondition,
        skip,
        take: limitInt,
        select: USER_SELECT_FIELDS,
        orderBy: {
          user_id: "desc",
        },
      }),
      prisma.user.count({
        where: whereCondition,
      })
    ]);

    // 3. 계산식: 응답 데이터 구성
    const pagination = calculatePagination(pageInt, totalItems, limitInt);

    return res.status(200).json({
      success: true,
      data: {
        users,
        pagination,
        ...(search && { searchTerm: search })
      },
      msg: search
        ? `검색 결과 ${totalItems}건을 조회했습니다.`
        : "사용자 목록을 성공적으로 조회했습니다."
    });
  } catch (error) {
    console.error("유저 조회 컨트롤러 오류:", error);
    return res.status(500).json({
      success: false,
      data: null,
      msg: "사용자 조회 중 오류가 발생했습니다."
    });
  }
};

// 창원 전용: 콜 직원(role 3, 4)이고 관리병원이 창원C(3069)인 계정 리스트 조회
const getCallStaffForChangwonController = async (req, res) => {
  try {
    // 1. 계산식: 쿼리 파라미터 처리 및 검증
    const { page = 1, limit = 10, search } = req.query;
    const { pageInt, limitInt, skip } = validatePaginationParams(page, limit);

    // 검색 조건 구성 (창원 전용: role 3 또는 4이고 hospital_name_id가 3069)
    const whereCondition = {
      is_active: true,
      role: {
        in: [3, 4], // 콜 직원 (role 3, 4)
      },
      hospital_name_id: 3069, // 창원C
      ...(search && {
        OR: [
          { username: { contains: search } },
          { name: { contains: search } }
        ]
      })
    };

    // 2. 호출: 데이터베이스 병렬 조회로 최적화
    const [users, totalItems] = await Promise.all([
      prisma.user.findMany({
        where: whereCondition,
        skip,
        take: limitInt,
        select: {
          user_id: true,
          username: true,
          name: true,
          role: true,
          is_active: true,
          created_at: true,
          updated_at: true,
          hospital_name_id: true,
          hospital_name: {
            select: {
              id: true,
              name: true,
            }
          }
        },
        orderBy: {
          user_id: "desc",
        },
      }),
      prisma.user.count({
        where: whereCondition,
      })
    ]);

    // 3. 계산식: 응답 데이터 구성
    const pagination = calculatePagination(pageInt, totalItems, limitInt);

    return res.status(200).json({
      success: true,
      data: {
        users,
        pagination,
        ...(search && { searchTerm: search })
      },
      msg: search
        ? `검색 결과 ${totalItems}건을 조회했습니다.`
        : `창원C 콜 직원 ${totalItems}건을 조회했습니다.`
    });
  } catch (error) {
    console.error("창원C 콜 직원 조회 컨트롤러 오류:", error);
    return res.status(500).json({
      success: false,
      data: null,
      msg: "창원C 콜 직원 조회 중 오류가 발생했습니다."
    });
  }
};

const getUsersWithInitialController = async (req, res) => {
  try {
    const users = await prisma.user.findMany({
      where: {
        is_active: true,
        initial: { not: null },
        AND: [{ initial: { not: "" } }],
      },
      select: {
        user_id: true,
        name: true,
        initial: true,
      },
      orderBy: { name: "asc" },
    });
    res.json({ success: true, data: { items: users } });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
};

module.exports = {
  getAllUsersController,
  getCallStaffForChangwonController,
  getUsersWithInitialController,
};