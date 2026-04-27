const { prisma, validateId } = require("../utils");

// 타임스탬프 로그 함수
const log = (message, userId = null) => {
  const now = new Date().toISOString().replace('T', ' ').substring(0, 19);
  const userInfo = userId ? ` [user:${userId}]` : '';
  console.log(`[${now}] [tm]${userInfo} ${message}`);
};

// 검색 조건 생성 헬퍼 함수
const createSearchCondition = (searchQuery, searchTypes) => {
  if (!searchQuery || !searchTypes || searchTypes.length === 0) {
    return {};
  }

  return {
    OR: searchTypes.map((type) => {
      if (type === "author") {
        return {
          user: {
            name: {
              contains: searchQuery,
            },
          },
        };
      }
      return {
        [type]: {
          contains: searchQuery,
        },
      };
    }),
  };
};

// 날짜 범위 조건 생성 헬퍼 함수
const createDateRangeCondition = (startDate, endDate) => {
  if (!startDate || !endDate) {
    return {};
  }

  return {
    created_at: {
      gte: new Date(`${startDate}-01`),
      lte: new Date(`${endDate}-01T23:59:59`),
    },
  };
};

// 공통 select 필드
const commonSelectFields = {
  id: true,
  title: true,
  created_at: true,
  updated_at: true,
  type: true,
  author_id: true,
  user: {
    select: {
      name: true,
    },
  },
};

// 공지사항용 고정 정렬 조건
const noticeOrderBy = [
  { created_at: "desc" },
  { updated_at: "desc" },
];

// 동적 정렬 조건 생성 헬퍼 함수
const createOrderByCondition = (sortBy, sortOrder) => {
  if (!sortBy) {
    return [
      { created_at: "desc" },
      { updated_at: "desc" },
    ];
  }

  const direction = sortOrder === "asc" ? "asc" : "desc";

  switch (sortBy) {
    case "title":
      return [{ title: direction }];
    case "author":
      return [{ user: { name: direction } }];
    case "created_at":
      return [{ created_at: direction }];
    case "updated_at":
      return [{ updated_at: direction }];
    default:
      return [
        { created_at: "desc" },
        { updated_at: "desc" },
      ];
  }
};

// 공지사항 목록 조회 컨트롤러
const getNoticesController = async (req, res) => {
  log('API 호출: GET /tm/notice', req.userId);
  try {
    // 1. 계산식: 쿼리 파라미터 처리 및 검증
    const {
      page = 1,
      searchQuery = "",
      searchTypes = [],
      startDate = "",
      endDate = "",
      sortBy = "",
      sortOrder = "desc",
    } = req.query;

    const pageNumber = parseInt(page);
    if (isNaN(pageNumber) || pageNumber < 1) {
      return res.status(400).json({
        success: false,
        data: null,
        msg: "유효한 페이지 번호를 입력해주세요."
      });
    }

    const PAGE_SIZE = 15;
    const searchCondition = createSearchCondition(searchQuery, searchTypes);
    const dateRangeCondition = createDateRangeCondition(startDate, endDate);
    const generalOrderBy = createOrderByCondition(sortBy, sortOrder);

    // 공통 where 조건 생성
    const noticeWhereCondition = {
      type: "NOTICE",
      ...searchCondition,
    };

    const generalWhereCondition = {
      type: "GENERAL",
      ...searchCondition,
      ...dateRangeCondition,
    };

    // 2. 호출: 병렬로 데이터 조회
    const [noticeNotices, totalGeneralCount] = await Promise.all([
      // NOTICE 공지사항 전체 조회 (항상 모든 공지사항 표시, 최신순 고정)
      prisma.notice_board.findMany({
        where: noticeWhereCondition,
        select: commonSelectFields,
        orderBy: noticeOrderBy,
      }),
      // GENERAL 게시글 총 개수
      prisma.notice_board.count({
        where: generalWhereCondition,
      }),
    ]);

    // 3. 계산식: 일반글 표시 개수 동적 계산 (총 10개 유지)
    const noticeCount = noticeNotices.length;
    const generalPerPage = Math.max(0, PAGE_SIZE - noticeCount);
    const totalPages = Math.ceil(totalGeneralCount / generalPerPage) || 1;

    // 4. 호출: 일반글 페이지네이션 조회 (동적 정렬 적용)
    const generalNotices = generalPerPage > 0 ? await prisma.notice_board.findMany({
      where: generalWhereCondition,
      skip: (pageNumber - 1) * generalPerPage,
      take: generalPerPage,
      select: commonSelectFields,
      orderBy: generalOrderBy,
    }) : [];

    return res.status(200).json({
      success: true,
      data: {
        noticeNotices,
        generalNotices,
        totalGeneralCount,
        generalPerPage,
        pagination: {
          currentPage: pageNumber,
          totalPages,
          totalCount: totalGeneralCount,
          pageSize: generalPerPage,
        },
      },
      msg: "공지사항 목록을 성공적으로 조회했습니다."
    });
  } catch (error) {
    console.error("공지사항 목록 조회 중 오류 발생:", error);
    return res.status(500).json({
      success: false,
      data: null,
      msg: "공지사항 조회 중 오류가 발생했습니다."
    });
  }
};

// 특정 공지사항 조회 컨트롤러
const getNoticeByIdController = async (req, res) => {
  log('API 호출: GET /tm/notice/:id', req.userId);
  try {
    // 1. 계산식: 입력 데이터 검증
    const { id } = req.params;
    
    if (!validateId(id)) {
      return res.status(400).json({
        success: false,
        data: null,
        msg: "유효한 공지사항 ID를 입력해주세요."
      });
    }

    const noticeId = parseInt(id);

    // 2. 호출: 공지사항 조회
    const notice = await prisma.notice_board.findUnique({
      where: { id: noticeId },
      include: {
        user: {
          select: {
            name: true,
          },
        },
      },
    });

    // 3. 계산식: 조회 결과 처리 및 응답
    if (!notice) {
      return res.status(404).json({
        success: false,
        data: null,
        msg: "공지사항을 찾을 수 없습니다."
      });
    }

    return res.status(200).json({
      success: true,
      data: notice,
      msg: "공지사항을 성공적으로 조회했습니다."
    });
  } catch (error) {
    console.error("공지사항 조회 중 오류 발생:", error);
    return res.status(500).json({
      success: false,
      data: null,
      msg: "공지사항 조회 중 오류가 발생했습니다."
    });
  }
};

module.exports = {
  getNoticesController,
  getNoticeByIdController,
};