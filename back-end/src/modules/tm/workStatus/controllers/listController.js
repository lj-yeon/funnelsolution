const prisma = require("../../../../lib/prisma");

// 타임스탬프 로그 함수
const log = (message, userId = null) => {
  const now = new Date().toISOString().replace('T', ' ').substring(0, 19);
  const userInfo = userId ? ` [user:${userId}]` : '';
  console.log(`[${now}] [tm]${userInfo} ${message}`);
};

// 상수 정의
const ROLES = {
  MANAGER: 4,
  CLIENT: 6
};

const STATUS_VALUES = {
  ACTIVE: 1,
  RESERVATION: ["예약", "재예약"],
  ABSENCE: ["부재", "장기부재"],
  CANCELLATION: "취소요청",
  VISIT_CANCEL: ["개인일정취소", "상담종료"],
  NOT_VISIT: ["노쇼", "재통화요청", "개인일정취소", "상담종료"]
};

const DEFAULT_ITEMS_PER_PAGE = 10;
const TIMEZONE_OFFSET = 9 * 60 * 60 * 1000; // KST offset

// 입력 검증 및 변환 함수
const validateAndParseParams = (params) => {
  const { hospital_id, user_id, date, page, itemsPerPage, searchDateRange } = params;
  
  return {
    hospital_id: hospital_id ? parseInt(hospital_id, 10) || null : null,
    user_id: user_id ? parseInt(user_id, 10) || null : null,
    date,
    page: Math.max(1, parseInt(page, 10) || 1),
    itemsPerPage: Math.max(1, Math.min(100, parseInt(itemsPerPage, 10) || DEFAULT_ITEMS_PER_PAGE)),
    searchDateRange: searchDateRange ? (() => {
      try {
        return JSON.parse(searchDateRange);
      } catch (error) {
        console.warn('Invalid searchDateRange JSON:', error);
        return null;
      }
    })() : null
  };
};

// 날짜 필터 처리 함수 (개선됨)
const processDateFilters = (date, isExcel = false) => {
  if (!date) return { startDate: null, endDate: null };

  if (isExcel) {
    // Excel용 날짜 처리
    return {
      startDate: new Date(new Date(date.startDate).setUTCHours(0, 0, 0, 0)),
      endDate: new Date(new Date(date.endDate).setUTCHours(23, 59, 59, 999))
    };
  }

  // 일반 조회용 날짜 처리
  const startDate = new Date(new Date(date.startDate).getTime() + TIMEZONE_OFFSET);
  const endDate = new Date(new Date(date.endDate).getTime() + TIMEZONE_OFFSET);

  startDate.setUTCHours(0, 0, 0, 0);
  endDate.setUTCHours(23, 59, 59, 999);

  return { startDate, endDate };
};

// 공통 함수: WHERE 절 구성
const buildWhereClause = (filters, includeSearch = true) => {
  const { hospital_id, user_id, startDate, endDate, dateFieldType, searchField, searchKeyword, searchDateRange } = filters;

  // 날짜 필터 조건 생성 (dateFieldType에 따라 동적으로)
  const buildDateCondition = () => {
    if (!startDate || !endDate) return undefined;

    const dateCondition = {
      not: null,
      gte: startDate,
      lt: endDate,
    };

    switch (dateFieldType) {
      case 'reservation_date':
        return { reservation_date: dateCondition };
      case 'follow_up_time':
        return { follow_up_time: dateCondition };
      case 'call_memo_updated_at':
        return { call_memo_updated_at: dateCondition };
      case 'customer_db_date':
        return { customer_db: { date: dateCondition } };
      case 'distribution_time':
      default:
        return { distribution_time: dateCondition };
    }
  };

  const conditions = [
    // 날짜 필터 (동적)
    buildDateCondition(),

    // 병원 필터
    hospital_id
      ? {
          customer_db: {
            url_code_setting_customer_db_url_code_setting_idTourl_code_setting: {
              hospital_name_url_code_setting_hospital_name_idTohospital_name: {
                id: hospital_id,
              },
            },
          },
        }
      : undefined,

    // 매니저 필터
    user_id
      ? {
          user: {
            user_id: user_id,
          },
        }
      : undefined,

    // 검색 조건 (옵션)
    includeSearch && searchField && (searchKeyword || searchDateRange)
      ? buildSearchCondition(searchField, searchKeyword, searchDateRange)
      : undefined,

    // 기본 데이터 상태 필터
    {
      customer_db: {
        data_status: {
          equals: 1,
        },
      },
    },
  ].filter(Boolean);

  return { AND: conditions };
};

// 검색 조건 구성 함수 (null 안전성 개선)
const buildSearchCondition = (searchField, searchKeyword, searchDateRange) => {
  if (!searchField) return undefined;

  // searchKeyword null/undefined 체크
  const safeSearchKeyword = searchKeyword || "";

  const searchConditions = {
    name: () => safeSearchKeyword ? ({ customer_db: { name: { contains: safeSearchKeyword } } }) : undefined,
    phone: () => safeSearchKeyword ? ({ customer_db: { phone: { contains: safeSearchKeyword } } }) : undefined,
    name_or_reserver: () => safeSearchKeyword ? ({
      OR: [
        { customer_db: { name: { contains: safeSearchKeyword } } },
        { reserver_name: { contains: safeSearchKeyword } }
      ]
    }) : undefined,
    phone_or_reserver: () => safeSearchKeyword ? ({
      OR: [
        { customer_db: { phone: { contains: safeSearchKeyword } } },
        { reserver_phone: { contains: safeSearchKeyword } }
      ]
    }) : undefined,
    call_history: () => {
      if (!safeSearchKeyword) return undefined;
      
      if (safeSearchKeyword.toLowerCase() === "new") {
        return { distribution_count: 1 };
      }
      if (safeSearchKeyword === "예약") {
        return {
          AND: [
            { call_history: "예약" },
            {
              OR: [
                { visit_status: "결제" },
                { visit_status: "상담" },
                { visit_status: "재예약" },
                { visit_status: null },
                { visit_status: "" },
              ],
            },
          ],
        };
      }
      return { call_history: safeSearchKeyword };
    },
    visit_status: () => safeSearchKeyword ? ({ visit_status: safeSearchKeyword }) : undefined,
    advertising_company_name: () => safeSearchKeyword ? ({
      customer_db: {
        url_code_setting_customer_db_url_code_setting_idTourl_code_setting: {
          advertising_company_url_code_setting_advertising_company_idToadvertising_company: {
            name: { contains: safeSearchKeyword }
          }
        }
      }
    }) : undefined,
    call_memo: () => safeSearchKeyword ? ({ call_memo: { contains: safeSearchKeyword } }) : undefined
  };

  // 날짜 범위 검색 필드들
  const dateRangeFields = ["date", "follow_up_time", "reservation_date"];
  if (dateRangeFields.includes(searchField)) {
    if (!searchDateRange?.startDate || !searchDateRange?.endDate) {
      return undefined;
    }

    const dateCondition = {
      gte: new Date(searchDateRange.startDate + "T00:00:00.000Z"),
      lt: new Date(searchDateRange.endDate + "T23:59:59.999Z")
    };

    if (searchField === "date") {
      return { customer_db: { date: dateCondition } };
    }
    return { [searchField]: dateCondition };
  }

  const condition = searchConditions[searchField]?.();
  return condition !== undefined ? condition : undefined;
};

// 공통 함수: 정렬 조건 구성
const buildOrderBy = (column, order) => {
  if (!column || !order) {
    return [{ customer_db: { date: "desc" } }, { id: "desc" }];
  }

  switch (column) {
    case "최종통화날짜":
      return [{ call_memo_updated_at: order }, { id: "desc" }];
    case "콜내역":
      return [{ call_history: order }, { id: "desc" }];
    case "방문상태":
      return [{ visit_status: order }, { id: "desc" }];
    case "지점":
      return [
        {
          customer_db: {
            url_code_setting_customer_db_url_code_setting_idTourl_code_setting: {
              hospital_name_url_code_setting_hospital_name_idTohospital_name: {
                public_name: order
              }
            }
          }
        },
        { id: "desc" }
      ];
    case "유입날짜":
      return [{ customer_db: { date: order } }, { id: "desc" }];
    case "신청자 이름":
      return [{ customer_db: { name: order } }, { id: "desc" }];
    case "전화번호":
      return [{ customer_db: { phone: order } }, { id: "desc" }];
    case "매체":
      return [
        {
          customer_db: {
            url_code_setting_customer_db_url_code_setting_idTourl_code_setting: {
              advertising_company_url_code_setting_advertising_company_idToadvertising_company: {
                name: order
              }
            }
          }
        },
        { id: "desc" }
      ];
    case "재통화날짜":
      return [{ follow_up_time: order }, { id: "desc" }];
    case "예약날짜":
      return [{ reservation_date: order }, { id: "desc" }];
    case "담당자":
      return [{ user: { name: order } }, { id: "desc" }];
    default:
      return [{ customer_db: { date: "desc" } }, { id: "desc" }];
  }
};

// 공통 함수: TM 데이터 포맷팅
const formatTmData = (tmList) => {
  return tmList.map((tm) => {
    const isNewStatus = tm.distribution_count === 1;

    // 콜 진행 여부: distribution_time과 call_memo_updated_at이 같은 날짜인지 확인
    let isCallProgress = false;
    if (tm.call_memo_updated_at && tm.distribution_time) {
      // 날짜 문자열로 비교 (YYYY-MM-DD 형식)
      const updatedDateStr = new Date(tm.call_memo_updated_at).toISOString().split('T')[0];
      const distributionDateStr = new Date(tm.distribution_time).toISOString().split('T')[0];

      isCallProgress = updatedDateStr === distributionDateStr;
    }

    return {
      id: tm.id,
      customer_id: tm.customer_id,
      call_history: tm.call_history,
      visit_status: tm.visit_status,
      updated_at: tm.updated_at,
      call_memo_updated_at: tm.call_memo_updated_at,
      follow_up_time: tm.follow_up_time,
      reservation_date: tm.reservation_date,
      distribution_time: tm.distribution_time
        ? new Date(tm.distribution_time).toISOString()
        : null,
      user_id: tm.user?.user_id || null,
      date: tm.customer_db?.date || null,
      name: tm.customer_db?.name,
      phone: tm.customer_db?.phone,
      advertising_company_name:
        tm.customer_db
          ?.url_code_setting_customer_db_url_code_setting_idTourl_code_setting
          ?.advertising_company_url_code_setting_advertising_company_idToadvertising_company
          ?.name || null,
      hospital_name:
        tm.customer_db
          ?.url_code_setting_customer_db_url_code_setting_idTourl_code_setting
          ?.hospital_name_url_code_setting_hospital_name_idTohospital_name
          ?.public_name || null,
      isNewStatus,
      isCallProgress,
    };
  });
};

// 공통 select 필드 정의
const getSelectFields = () => ({
  id: true,
  customer_id: true,
  call_history: true,
  call_count: true,
  distribution_count: true,
  follow_up_time: true,
  distribution_time: true,
  updated_at: true,
  reservation_date: true,
  visit_status: true,
  user: { select: { user_id: true, name: true } },
  call_memo: true,
  call_memo_updated_at: true,
  event_memo: true,
  customer_db: {
    select: {
      date: true,
      name: true,
      phone: true,
      url_code_setting_customer_db_url_code_setting_idTourl_code_setting: {
        select: {
          advertising_company_url_code_setting_advertising_company_idToadvertising_company: {
            select: { name: true },
          },
          hospital_name_url_code_setting_hospital_name_idTohospital_name: {
            select: { id: true, public_name: true },
          },
        },
      },
    },
  },
});

// 데이터베이스 오류 처리
const handleDatabaseError = (error) => {
  const errorMessages = {
    NetworkError: "네트워크 문제로 데이터를 조회할 수 없습니다.",
    DatabaseError: "데이터베이스 접근 중 문제가 발생했습니다.",
    ValidationError: "입력 데이터가 올바르지 않습니다."
  };
  
  const message = errorMessages[error.name] || `알 수 없는 오류가 발생했습니다: ${error.message}`;
  return new Error(message);
};

// 최적화된 카운트 쿼리 실행
const buildCountQueries = async (whereClause, dateFilters) => {
  const { startDate, endDate } = dateFilters;

  const countQueries = [
    // 신규 데이터 개수
    prisma.tm.count({
      where: {
        distribution_time: { gte: startDate, lt: endDate },
        distribution_count: 1,
        ...whereClause,
      },
    }),
    // 예약 건수
    prisma.tm.count({
      where: {
        ...whereClause,
        call_history: { in: STATUS_VALUES.RESERVATION },
        OR: [
          { visit_status: null },
          { visit_status: "" },
          { visit_status: { notIn: STATUS_VALUES.NOT_VISIT } },
        ],
      },
    }),
    // 부재 건수
    prisma.tm.count({
      where: {
        ...whereClause,
        call_history: { in: STATUS_VALUES.ABSENCE },
      },
    }),
    // 취소 건수
    prisma.tm.count({
      where: {
        ...whereClause,
        OR: [
          { call_history: STATUS_VALUES.CANCELLATION },
          { visit_status: { in: STATUS_VALUES.VISIT_CANCEL } },
        ],
      },
    }),
  ];

  return await Promise.all(countQueries);
};

// 공통 파라미터 처리 및 권한 검증
const processRequestParams = (req) => {
  const loginUser = req.userId;
  const loginUserRole = req.role;
  const { hospital_id, user_id, date, dateFieldType, searchField, searchKeyword, searchDateRange, ...otherParams } = req.query;

  // 권한별 매니저 설정
  const finalManager = loginUserRole === ROLES.MANAGER
    ? Number(loginUser)
    : user_id ? Number(user_id) : null;

  // 권한별 병원 설정
  const finalHospitalId = loginUserRole === ROLES.CLIENT
    ? req.hospital_name_id // 클라이언트는 소속 병원만
    : hospital_id ? Number(hospital_id) : null;

  const validatedParams = validateAndParseParams({
    hospital_id: finalHospitalId,
    user_id: finalManager,
    date,
    searchDateRange,
    ...otherParams
  });

  return {
    ...validatedParams,
    dateFieldType: dateFieldType || 'distribution_time',
    searchField: searchField || null,
    searchKeyword: searchKeyword || null,
    sortColumn: req.query.sortColumn || null,
    sortOrder: req.query.sortOrder || null
  };
};

// TM 데이터 조회 (페이지네이션 포함)
const getTmData = async (req, res) => {
  log('API 호출: GET /tm/work-status/list', req.userId);
  try {
    const filters = processRequestParams(req);
    const result = await getTmDataFromDB(filters);

    return res.status(200).json({
      success: true,
      data: {
        tmWithDetails: result.tmWithDetails,
        date: req.query.date,
        totalPages: result.totalPages,
        totalItems: result.totalItems,
        todayEmptyMemosCount: result.todayEmptyMemosCount,
        reservationCount: result.reservationCount,
        absenceCount: result.absenceCount,
        cancellationsCount: result.cancellationsCount,
        callProgressCount: result.callProgressCount,
      },
      msg: "TM 데이터를 성공적으로 조회했습니다.",
    });
  } catch (error) {
    console.error("TM 데이터 조회 실패:", error.message);
    return res.status(500).json({
      success: false,
      data: null,
      msg: error.message || "TM 데이터를 불러오는 데 실패했습니다.",
    });
  }
};

// TM 데이터 엑셀 다운로드용 조회 (공통 로직 재사용)
const getTmDataExcel = async (req, res) => {
  log('API 호출: GET /tm/work-status/list/excel', req.userId);
  try {
    const filters = processRequestParams(req);
    const result = await getTmDataExcelFromDB(filters);

    return res.status(200).json({
      success: true,
      data: {
        tmWithDetails: result.tmWithDetails,
      },
      msg: "엑셀 데이터를 성공적으로 조회했습니다.",
    });
  } catch (error) {
    console.error("엑셀 데이터 조회 실패:", error.message);
    return res.status(500).json({
      success: false,
      data: null,
      msg: error.message || "엑셀 데이터를 불러오는 데 실패했습니다.",
    });
  }
};

// 통합된 TM 데이터 조회 DB 함수 (페이지네이션 포함)
const getTmDataFromDB = async (filters = {}) => {
  try {
    const { startDate, endDate } = processDateFilters(filters.date);
    const skip = (filters.page - 1) * filters.itemsPerPage;
    const take = filters.itemsPerPage;

    // WHERE 절 구성
    const whereClause = buildWhereClause({ ...filters, startDate, endDate });
    const orderBy = buildOrderBy(filters.sortColumn, filters.sortOrder);
    const selectFields = getSelectFields();

    // 병렬 쿼리 실행으로 성능 최적화
    const [tmList, totalItems, totalSearchItems, countResults] = await Promise.all([
      prisma.tm.findMany({
        where: whereClause,
        select: selectFields,
        orderBy: orderBy,
        skip,
        take,
      }),
      prisma.tm.count({ where: whereClause }),
      prisma.tm.count({ where: whereClause }),
      buildCountQueries(whereClause, { startDate, endDate }),
    ]);

    const [todayEmptyMemosCount, reservationCount, absenceCount, cancellationsCount] = countResults;

    // 콜진행 건수: 전체 데이터에서 distribution_time과 call_memo_updated_at이 같은 날짜인 항목 카운트
    const allTmListForCallProgress = await prisma.tm.findMany({
      where: whereClause,
      select: {
        call_memo_updated_at: true,
        distribution_time: true,
      },
    });

    const callProgressCount = allTmListForCallProgress.filter(tm => {
      if (!tm.call_memo_updated_at || !tm.distribution_time) return false;
      const updatedDateStr = new Date(tm.call_memo_updated_at).toISOString().split('T')[0];
      const distributionDateStr = new Date(tm.distribution_time).toISOString().split('T')[0];
      return updatedDateStr === distributionDateStr;
    }).length;

    return {
      tmWithDetails: formatTmData(tmList),
      todayEmptyMemosCount,
      totalPages: Math.ceil(totalSearchItems / filters.itemsPerPage),
      totalItems,
      reservationCount,
      absenceCount,
      cancellationsCount,
      callProgressCount,
    };
  } catch (error) {
    console.error("TM 데이터 조회 오류:", error.message);
    throw handleDatabaseError(error);
  }
};

// 통합된 TM 데이터 엑셀용 조회 DB 함수
const getTmDataExcelFromDB = async (filters = {}) => {
  try {
    const { startDate, endDate } = processDateFilters(filters.date, false); // 화면과 동일한 날짜 처리
    
    const whereClause = buildWhereClause({
      ...filters,
      startDate,
      endDate,
    });

    const orderBy = buildOrderBy(filters.sortColumn, filters.sortOrder);
    const selectFields = getSelectFields(); // 공통 select 필드

    const tmList = await prisma.tm.findMany({
      where: whereClause,
      select: selectFields,
      orderBy: orderBy,
    });

    return {
      tmWithDetails: formatTmData(tmList),
    };
  } catch (error) {
    console.error("엑셀 데이터 조회 오류:", error.message);
    throw handleDatabaseError(error);
  }
};

module.exports = {
  getTmData,
  getTmDataExcel,
};