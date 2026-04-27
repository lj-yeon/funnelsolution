// 광고비 입력 - 조회 관련 컨트롤러
// 광고비 데이터의 조회 기능을 제공합니다.

const prisma = require("../../../../lib/prisma");

const log = (message, userId = null) => {
  const now = new Date().toISOString().replace('T', ' ').substring(0, 19);
  const userInfo = userId ? ` [user:${userId}]` : '';
  console.log(`[${now}] [advertisingExpenses/input]${userInfo} ${message}`);
};


// 광고비 입력 항목 목록 조회 (페이징, 검색, 날짜 필터링 지원)
const getExpenses = async (req, res) => {
  try {
    // 1. 계산식: 쿼리 파라미터 처리 및 유효성 검사
    const {
      page = 1,
      limit = 10,
      search_title = "",
      search_hospital_name_id = "",
      start_date = "",
      end_date = "",
    } = req.query;

    const pageInt = Math.max(1, parseInt(page, 10));
    const limitInt = Math.max(1, Math.min(100, parseInt(limit, 10))); // 최대 100개로 제한

    // 검색 필터 조건 생성
    const whereClause = buildSearchFilters(
      search_title,
      search_hospital_name_id
    );

    // 날짜 조건이 있으면 해당 기간에 광고비 데이터가 있는 url_code_setting만 조회
    let dateFilteredIds = [];
    if (start_date && end_date) {
      const adSpendingsInRange = await prisma.ad_spending.findMany({
        where: {
          spend_date: {
            gte: new Date(start_date),
            lte: new Date(end_date),
          },
        },
        select: {
          url_code_setting_id: true,
        },
        distinct: ['url_code_setting_id'],
      });
      
      dateFilteredIds = adSpendingsInRange.map(item => item.url_code_setting_id);
      
      // 날짜 필터가 있으면 해당 ID들만 조회하도록 추가 조건
      if (dateFilteredIds.length === 0) {
        // 해당 기간에 데이터가 없으면 빈 결과 반환
        return res.status(200).json({
          success: true,
          data: {
            items: [],
            pagination: {
              currentPage: pageInt,
              totalPages: 0,
              totalItems: 0,
              hasNext: false,
              hasPrev: false,
            },
            totalAdSpend: 0,
          },
          msg: "해당 기간에 광고비 데이터가 없습니다.",
        });
      }
      
      whereClause.id = { in: dateFilteredIds };
    }

    // 2. 호출: 데이터베이스 조회 (병렬 처리로 최적화)
    const [totalItems, codes] = await Promise.all([
      prisma.url_code_setting.count({ where: whereClause }),
      prisma.url_code_setting.findMany({
        skip: (pageInt - 1) * limitInt,
        take: limitInt,
        where: whereClause,
        select: {
          id: true,
          user_id: true,
          url_code: true,
          db_request_count: true,
          db_click_count: true,
          created_at: true,
          updated_at: true,
          ad_title: true,
          ad_number: true,
          event_name_id: true,
          hospital_name_id: true,
          advertising_company_id: true,
        },
        orderBy: { created_at: "desc" },
      }),
    ]);

    // 3. 계산식: 각 url_code_setting별 최근 ad_spending 데이터 별도 조회
    const codesWithAdSpending = await Promise.all(
      codes.map(async (code) => {
        // 각 항목의 최근 광고비 데이터 조회 (날짜 조건 적용)
        let adSpendingWhere = { url_code_setting_id: code.id };
        if (start_date && end_date) {
          adSpendingWhere.spend_date = {
            gte: new Date(start_date),
            lte: new Date(end_date),
          };
        }
        
        const latestAdSpending = await prisma.ad_spending.findFirst({
          where: adSpendingWhere,
          select: {
            id: true,
            ad_spend: true,
            spend_date: true,
            created_at: true,
            updated_at: true,
            user: {
              select: {
                name: true,
              },
            },
          },
          orderBy: {
            updated_at: "desc",
          },
        });

        return {
          ...code,
          ad_spending_data: latestAdSpending,
        };
      })
    );

    // 4. 계산식: 관련 정보 조회 및 데이터 가공
    const codesWithDetails = await enrichCodesWithDetails(codesWithAdSpending);
    const totalPages = Math.ceil(totalItems / limitInt);

    // 5. 계산식: 검색된 항목들의 광고비 총 합계 계산
    let totalAdSpend = 0;
    if (start_date && end_date) {
      // 날짜 필터가 있으면 해당 기간의 모든 광고비 합계를 계산
      const adSpendSum = await prisma.ad_spending.aggregate({
        where: {
          url_code_setting_id: { in: dateFilteredIds },
          spend_date: {
            gte: new Date(start_date),
            lte: new Date(end_date),
          },
        },
        _sum: {
          ad_spend: true,
        },
      });
      totalAdSpend = adSpendSum._sum.ad_spend || 0;
    } else {
      // 날짜 필터가 없으면 검색된 항목들의 최근 광고비만 합계
      totalAdSpend = codesWithDetails.reduce((sum, item) => {
        return sum + (item.ad_spend || 0);
      }, 0);
    }

    return res.status(200).json({
      success: true,
      data: {
        items: codesWithDetails,
        pagination: {
          totalItems,
          totalPages,
          currentPage: pageInt,
          itemsPerPage: limitInt,
          hasNext: pageInt < totalPages,
          hasPrev: pageInt > 1,
        },
        totalAdSpend,
      },
      msg: "광고비 입력 항목을 성공적으로 조회했습니다.",
    });
  } catch (error) {
    console.error("광고비 입력 항목 조회 오류:", error);
    return res.status(500).json({
      success: false,
      data: null,
      msg: "광고비 입력 항목 조회 중 오류가 발생했습니다.",
    });
  }
};

// 광고비 데이터의 최소/최대 날짜 조회 (달력 컴포넌트용)
const getMinMaxDates = async (req, res) => {
  try {
    // 전체 ad_spending 데이터의 날짜 범위 조회 (조건 없이 전체 데이터)
    const dateRange = await prisma.ad_spending.aggregate({
      _min: {
        spend_date: true,
      },
      _max: {
        spend_date: true,
      },
    });

    // 결과 데이터 가공
    const minDate = dateRange._min.spend_date;
    const maxDate = dateRange._max.spend_date;

    return res.status(200).json({
      success: true,
      data: {
        minDate: minDate ? minDate.toISOString().split('T')[0] : null,
        maxDate: maxDate ? maxDate.toISOString().split('T')[0] : null,
      },
      msg: "전체 광고비 데이터의 날짜 범위를 성공적으로 조회했습니다.",
    });
  } catch (error) {
    console.error("날짜 범위 조회 오류:", error);
    return res.status(500).json({
      success: false,
      data: null,
      msg: "날짜 범위 조회 중 오류가 발생했습니다.",
    });
  }
};

// 검색 필터 조건 생성 함수
function buildSearchFilters(searchTitle, searchHospitalId) {
  const filters = [];

  if (searchTitle && typeof searchTitle === "string" && searchTitle.trim()) {
    filters.push({
      ad_title: {
        contains: searchTitle.trim(),
      },
    });
  }

  if (searchHospitalId) {
    const hospitalId = parseInt(searchHospitalId, 10);
    if (!isNaN(hospitalId)) {
      filters.push({
        hospital_name_id: hospitalId,
      });
    }
  }

  return filters.length > 0 ? { AND: filters } : {};
}

// 코드에 관련 정보 추가 함수
async function enrichCodesWithDetails(codes) {
  if (!codes.length) return [];

  // 중복된 ID들을 수집하여 한 번에 조회
  const hospitalIds = [
    ...new Set(codes.map((code) => code.hospital_name_id).filter(Boolean)),
  ];
  const companyIds = [
    ...new Set(
      codes.map((code) => code.advertising_company_id).filter(Boolean)
    ),
  ];

  // 병렬로 관련 데이터 조회
  const [hospitals, companies] = await Promise.all([
    hospitalIds.length > 0
      ? prisma.hospital_name.findMany({
          where: { id: { in: hospitalIds } },
          select: { id: true, name: true },
        })
      : [],
    companyIds.length > 0
      ? prisma.advertising_company.findMany({
          where: { id: { in: companyIds } },
          select: { id: true, name: true },
        })
      : [],
  ]);

  // Map으로 변환하여 빠른 조회
  const hospitalMap = new Map(hospitals.map((h) => [h.id, h.name]));
  const companyMap = new Map(companies.map((c) => [c.id, c.name]));

  // 데이터 결합
  return codes.map((code) => {
    // ad_spending_data에서 광고비 정보 추출
    const adSpendingData = code.ad_spending_data;

    return {
      ...code,
      hospital_name: hospitalMap.get(code.hospital_name_id) || null,
      advertising_company_name:
        companyMap.get(code.advertising_company_id) || null,
      // 광고비 관련 필드 추가
      ad_spending_id: adSpendingData?.id || null,
      ad_spend: adSpendingData?.ad_spend || null,
      spend_date: adSpendingData?.spend_date || null,
      created_at: adSpendingData?.created_at || null,
      updated_at: adSpendingData?.updated_at || null,
      user_name: adSpendingData?.user?.name || null,
      // ad_spending_data는 제거 (불필요한 중첩 구조 방지)
      ad_spending_data: undefined,
    };
  });
}

// 병원 목록 조회 (상태가 1인 활성 병원만)
const getHospitals = async (req, res) => {
  try {
    // 1. 계산식: 활성 상태 병원만 조회
    const hospitals = await prisma.hospital_name.findMany({
      where: { status: 1 },
      orderBy: {
        hospital_code: "asc",
      },
    });

    // 2. 계산식: 응답 형식 구성
    return res.status(200).json({
      success: true,
      data: {
        items: hospitals,
      },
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

// 광고 회사 목록 조회 (상태가 1인 활성 회사만)
const getAdvertisingCompanies = async (req, res) => {
  try {
    // 1. 계산식: 활성 상태 광고 회사만 조회
    const companies = await prisma.advertising_company.findMany({
      where: { status: 1 },
      orderBy: {
        id: "asc",
      },
    });

    // 2. 계산식: 응답 형식 구성
    return res.status(200).json({
      success: true,
      data: {
        items: companies,
      },
      msg: "광고 회사 목록을 성공적으로 조회했습니다.",
    });
  } catch (error) {
    console.error("광고 회사 목록 조회 오류:", error);
    return res.status(500).json({
      success: false,
      data: null,
      msg: "광고 회사 목록 조회 중 오류가 발생했습니다.",
    });
  }
};

// 광고비 히스토리 조회 (모든 ad_spending 기록 표시)
const getAdSpendingHistory = async (req, res) => {
  try {
    // 1. 계산식: 쿼리 파라미터 처리 및 유효성 검사
    const {
      page = 1,
      limit = 10,
      search_title = "",
      search_hospital_name_id = "",
      start_date = "",
      end_date = "",
    } = req.query;

    const pageInt = Math.max(1, parseInt(page, 10));
    const limitInt = Math.max(1, Math.min(100, parseInt(limit, 10)));

    // 2. ad_spending 테이블에서 직접 조회
    const whereClause = {
      // 날짜 필터
      spend_date: start_date && end_date ? {
        gte: new Date(start_date),
        lte: new Date(end_date),
      } : undefined,
      // 검색 조건
      url_code_setting: {
        AND: buildSearchFilters(search_title, search_hospital_name_id),
      },
    };

    // undefined 값 제거
    Object.keys(whereClause).forEach(key => {
      if (whereClause[key] === undefined) {
        delete whereClause[key];
      }
    });

    // 3. 호출: 데이터베이스 조회 (병렬 처리로 최적화)
    const [totalItems, adSpendings] = await Promise.all([
      prisma.ad_spending.count({ where: whereClause }),
      prisma.ad_spending.findMany({
        skip: (pageInt - 1) * limitInt,
        take: limitInt,
        where: whereClause,
        include: {
          url_code_setting: {
            select: {
              id: true,
              url_code: true,
              ad_title: true,
              ad_number: true,
              event_name_id: true,
              hospital_name_id: true,
              advertising_company_id: true,
              db_request_count: true,
              db_click_count: true,
              created_at: true,
            },
          },
          user: {
            select: {
              name: true,
            },
          },
        },
        orderBy: { updated_at: "desc" },
      }),
    ]);

    // 4. 계산식: 데이터 변환
    const historyItems = adSpendings.map(adSpending => ({
      // url_code_setting 정보를 최상위로
      ...adSpending.url_code_setting,
      // ad_spending 관련 필드 추가
      ad_spending_id: adSpending.id,
      ad_spend: adSpending.ad_spend,
      spend_date: adSpending.spend_date,
      created_at: adSpending.created_at,
      updated_at: adSpending.updated_at,
      user_name: adSpending.user?.name || null,
    }));

    // 5. 관련 정보 조회 및 데이터 가공
    const historyWithDetails = await enrichCodesWithDetails(historyItems.map(item => ({
      ...item,
      ad_spending_data: {
        id: item.ad_spending_id,
        ad_spend: item.ad_spend,
        spend_date: item.spend_date,
        created_at: item.created_at,
        updated_at: item.updated_at,
        user: { name: item.user_name },
      },
    })));

    const totalPages = Math.ceil(totalItems / limitInt);

    // 6. 계산식: 총 광고비 합계
    const totalAdSpend = await prisma.ad_spending.aggregate({
      where: whereClause,
      _sum: {
        ad_spend: true,
      },
    });

    return res.status(200).json({
      success: true,
      data: {
        items: historyWithDetails,
        pagination: {
          totalItems,
          totalPages,
          currentPage: pageInt,
          itemsPerPage: limitInt,
          hasNext: pageInt < totalPages,
          hasPrev: pageInt > 1,
        },
        totalAdSpend: totalAdSpend._sum.ad_spend || 0,
      },
      msg: "광고비 히스토리를 성공적으로 조회했습니다.",
    });
  } catch (error) {
    console.error("광고비 히스토리 조회 오류:", error);
    return res.status(500).json({
      success: false,
      data: null,
      msg: "광고비 히스토리 조회 중 오류가 발생했습니다.",
    });
  }
};

module.exports = {
  getExpenses,
  getAdSpendingHistory,
  getMinMaxDates,
  getHospitals,
  getAdvertisingCompanies,
};