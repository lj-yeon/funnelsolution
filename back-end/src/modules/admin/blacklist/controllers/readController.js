// 블랙리스트 조회 관련 컨트롤러
const prisma = require("../../../../lib/prisma");

const log = (message, userId = null) => {
  const now = new Date().toISOString().replace('T', ' ').substring(0, 19);
  const userInfo = userId ? ` [user:${userId}]` : '';
  console.log(`[${now}] [admin]${userInfo} ${message}`);
};


// WHERE 조건 동적 생성 헬퍼 함수
const buildWhereCondition = (type, filterEmpty) => {
  // filterEmpty가 true가 아니면 필터링하지 않음
  if (filterEmpty !== "true") {
    return {};
  }

  switch (type) {
    case "name":
      return {
        AND: [{ name: { not: null } }, { name: { not: "" } }],
      };
    case "phone":
      return {
        AND: [{ phone: { not: null } }, { phone: { not: "" } }],
      };
    case "ip":
      return {
        AND: [{ ip: { not: null } }, { ip: { not: "" } }],
      };
    default:
      return {};
  }
};

// 블랙리스트 전체 조회 - 페이징 지원 + 탭별 빈 값 필터링
const getAllBlacksController = async (req, res) => {
  const { page = 1, limit = 10, type, filterEmpty } = req.query;
  const pageInt = parseInt(page, 10) || 1;
  const limitInt = parseInt(limit, 10) || 10;

  try {
    const skip = (pageInt - 1) * limitInt;

    // 동적 WHERE 조건 생성
    const whereCondition = buildWhereCondition(type, filterEmpty);

    // Prisma transaction을 사용해 전체 카운트와 데이터를 동시에 조회
    const [totalItems, blacklist] = await prisma.$transaction([
      prisma.blacklist.count({
        where: whereCondition,
      }),
      prisma.blacklist.findMany({
        where: whereCondition,
        skip,
        take: limitInt,
        select: {
          id: true,
          name: true,
          phone: true,
          ip: true,
          created_at: true,
        },
        orderBy: {
          id: "desc", // id 기준 내림차순 정렬
        },
      }),
    ]);

    // 3. 계산식: 응답 데이터 가공
    const totalPages = Math.ceil(totalItems / limitInt);
    const responseData = {
      blacklist,
      pagination: {
        totalItems,
        totalPages,
        currentPage: pageInt,
        limit: limitInt,
        hasNextPage: pageInt < totalPages,
        hasPrevPage: pageInt > 1,
      },
    };

    return res.status(200).json({
      success: true,
      data: responseData,
      msg: "블랙리스트를 성공적으로 조회했습니다.",
    });
  } catch (error) {
    console.error("블랙리스트 조회 중 오류 발생:", error);
    return res.status(500).json({
      success: false,
      data: null,
      msg: "블랙리스트 조회 중 오류가 발생했습니다.",
    });
  }
};

module.exports = {
  getAllBlacksController,
};
