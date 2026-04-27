// 광고비 모니터링 조회 컨트롤러
// 광고비 관련 각종 리포트와 현황 데이터를 제공합니다.

const prisma = require("../../../../lib/prisma");

const log = (message, userId = null) => {
  const now = new Date().toISOString().replace('T', ' ').substring(0, 19);
  const userInfo = userId ? ` [user:${userId}]` : '';
  console.log(`[${now}] [advertisingExpenses/monitor]${userInfo} ${message}`);
};


// 공통 함수: 광고회사 정보 일괄 조회
const getAdvertisingCompanies = async (companyIds) => {
  if (!companyIds || companyIds.length === 0) return new Map();
  
  const companies = await prisma.advertising_company.findMany({
    where: { id: { in: companyIds } },
    select: { id: true, name: true },
  });
  
  return new Map(companies.map(company => [company.id, company.name]));
};

// 광고비 지출 히스토리 조회 (검색, 필터링 지원)
const getAdExpensesHistoryController = async (req, res) => {
  // 쿼리 파라미터 추출: page, limit, search_title, search_hospital_name_id, start_date, end_date
  const {
    page = 1,
    limit = 10,
    search_title = "",
    search_hospital_name_id = "",
    start_date,
    end_date,
  } = req.query;

  const pageInt = parseInt(page, 10);
  const limitInt = parseInt(limit, 10);

  // 날짜 조정 (종료일은 해당 날짜 포함)
  const adjustedEndDate = end_date
    ? new Date(new Date(end_date).setDate(new Date(end_date).getDate()))
    : null;

  const adjustedStartDate = start_date
    ? new Date(new Date(start_date).setDate(new Date(start_date).getDate()))
    : null;

  try {
    // 검색 및 필터 조건 생성
    const whereClause = {
      AND: [
        search_title && typeof search_title === "string"
          ? {
              url_code_setting: {
                ad_title: {
                  contains: search_title, // 광고 제목 부분 일치 검색
                },
              },
            }
          : {},
        search_hospital_name_id
          ? {
              url_code_setting: {
                hospital_name_id: Number(search_hospital_name_id), // 병원 ID 정확 일치
              },
            }
          : {},
        ...(start_date && end_date
          ? [
              {
                spend_date: {
                  gte: adjustedStartDate, // 시작일 이후
                  lte: adjustedEndDate,   // 종료일 이전
                },
              },
            ]
          : []), // 날짜 범위가 지정되지 않으면 전체 기간 조회
      ],
    };

    // 검색 조건에 맞는 광고비 총합 계산
    const totalAdSpend = await prisma.ad_spending.aggregate({
      _sum: {
        ad_spend: true,
      },
      where: whereClause,
    });

    // 전체 레코드 수 계산 (페이징용)
    const totalItems = await prisma.ad_spending.count({
      where: whereClause,
    });
    const totalPages = Math.ceil(totalItems / limitInt);

    // 광고비 지출 데이터 조회
    const expenses = await prisma.ad_spending.findMany({
      where: whereClause,
      skip: (pageInt - 1) * limitInt,
      take: limitInt,
      select: {
        id: true,
        ad_spend: true,
        spend_date: true,
        created_at: true,
        updated_at: true,
        user_id: true,
        url_code_setting_id: true,
        user: {
          select: {
            name: true, // 입력한 사용자 이름
          },
        },
        url_code_setting: {
          select: {
            id: true,
            ad_title: true, // 광고 제목
            advertising_company_id: true,
            hospital_name_id: true,
          },
        },
      },
      orderBy: [
        { spend_date: "desc" }, // 최신 소진 날짜 우선
        { updated_at: "desc" }, // 동일 날짜는 최근 수정 순
      ],
    });

    // 광고 회사 ID 수집 및 일괄 조회 (중복 호출 방지)
    const companyIds = [...new Set(
      expenses
        .map(expense => expense.url_code_setting?.advertising_company_id)
        .filter(Boolean)
    )];
    
    const advertisingCompaniesMap = await getAdvertisingCompanies(companyIds);

    // 데이터 가공
    const expensesWithDetails = expenses.map((expense) => {
      const advertisingCompanyId = expense.url_code_setting?.advertising_company_id;
      
      return {
        id: expense.id,
        ad_spend: expense.ad_spend,
        spend_date: expense.spend_date,
        created_at: expense.created_at,
        updated_at: expense.updated_at,
        user_id: expense.user_id,
        user_name: expense.user?.name || null,
        ad_title: expense.url_code_setting?.ad_title || null,
        advertising_company_name: advertisingCompanyId 
          ? advertisingCompaniesMap.get(advertisingCompanyId) || null 
          : null,
        hospital_name_id: expense.url_code_setting?.hospital_name_id,
        url_code_setting_id: expense.url_code_setting_id,
      };
    });

    return res.status(200).json({
      success: true,
      data: {
        expenses: expensesWithDetails,
        pagination: {
          totalPages,
          currentPage: pageInt,
          totalItems,
          limit: limitInt,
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

// 병원별 재정 데이터와 광고비 결합 조회
const getHospitalFinanceDataController = async (req, res) => {
  try {
    // 쿼리 파라미터 추출: year, month
    const { year, month } = req.query;
    const yearMonth = `${year}-${month.padStart(2, "0")}`; // YYYY-MM 형식

    // 해당 연월의 병원 재정 데이터 조회
    const hospitalFinances = await prisma.hospital_finance.findMany({
      where: {
        creation_date: yearMonth,
      },
      include: {
        hospital_name: {
          select: {
            name: true,
            hospital_code: true,
          },
        },
      },
      orderBy: {
        hospital_name: {
          hospital_code: "asc", // hospital_code 기준 오름차순 정렬
        },
      },
    });

    // 해당 연월의 병원별 광고비 집계
    const adSpendingResults = await prisma.ad_spending.groupBy({
      by: ["hospital_name_id"],
      _sum: {
        ad_spend: true,
      },
      where: {
        spend_date: {
          gte: new Date(`${yearMonth}-01`), // 해당 월 1일부터
          lt: new Date(
            new Date(`${yearMonth}-01`).setMonth(
              new Date(`${yearMonth}-01`).getMonth() + 1
            )
          ), // 다음 월 1일 전까지
        },
      },
    });

    // 병원 재정 데이터와 광고비 데이터 결합
    const combinedResults = hospitalFinances.map((finance) => {
      // 해당 병원의 광고비 데이터 찾기
      const adSpending = adSpendingResults.find(
        (ad) => Number(ad.hospital_name_id) === Number(finance.hospital_name_id)
      );

      return {
        hospital_name_id: finance.hospital_name_id,
        hospital_name: finance.hospital_name.name,
        targetRevenue: Number(finance.targetRevenue), // 목표 매출
        dbAdBudget: Number(finance.dbAdBudget), // DB 광고 예산
        ad_spend: Number(adSpending ? adSpending._sum.ad_spend : 0), // 실제 광고비 (없으면 0)
      };
    });

    return res.status(200).json({
      success: true,
      data: combinedResults,
      msg: "병원별 재정 데이터를 성공적으로 조회했습니다.",
    });
  } catch (error) {
    console.error("병원 재정 데이터 조회 오류:", error);
    return res.status(500).json({
      success: false,
      data: null,
      msg: "병원별 재정 데이터 조회 중 오류가 발생했습니다.",
    });
  }
};

// 월별 주차별 광고비 소진 현황 조회
const getWeeklyAdSpendingController = async (req, res) => {
  try {
    // 쿼리 파라미터 추출: year, month
    const { year, month } = req.query;
    const yearMonth = `${year}-${month.padStart(2, "0")}`;

    // 해당 월의 첫째 날과 마지막 날 계산
    const startOfMonth = new Date(`${yearMonth}-01`);
    const endOfMonth = new Date(
      startOfMonth.getFullYear(),
      startOfMonth.getMonth() + 1,
      0 // 다음 월의 0일 = 이번 월의 마지막 날
    );

    // 주차별 데이터 계산
    const weeklyResults = [];
    let currentDate = new Date(startOfMonth);

    while (currentDate <= endOfMonth) {
      const startOfWeek = new Date(currentDate);
      const endOfWeek = new Date(currentDate);
      endOfWeek.setDate(currentDate.getDate() + 6); // 7일 후

      // 마지막 주차는 월말까지만
      if (endOfWeek > endOfMonth) {
        endOfWeek.setTime(endOfMonth.getTime());
      }

      // 해당 주차의 광고비 집계
      const weeklySpending = await prisma.ad_spending.aggregate({
        _sum: {
          ad_spend: true,
        },
        where: {
          spend_date: {
            gte: startOfWeek,
            lte: endOfWeek,
          },
        },
      });

      weeklyResults.push({
        startDate: startOfWeek,
        endDate: endOfWeek,
        adSpend: weeklySpending._sum.ad_spend || 0,
      });

      // 다음 주차로 이동 (7일 추가)
      currentDate.setDate(currentDate.getDate() + 7);
    }

    // 프론트엔드에서 사용하기 쉬운 형태로 포맷팅
    const formattedResults = weeklyResults.map((result, index) => ({
      week: `${index + 1}`, // 주차 번호
      dateRange: `${month}/${result.startDate.getDate()}~${month}/${result.endDate.getDate()}`, // 날짜 범위
      spentBudget: Number(result.adSpend), // 해당 주차 소진 예산
    }));

    return res.status(200).json({
      success: true,
      data: formattedResults,
      msg: "주차별 광고비 현황을 성공적으로 조회했습니다.",
    });
  } catch (error) {
    console.error("주차별 광고비 조회 오류:", error);
    return res.status(500).json({
      success: false,
      data: null,
      msg: "주차별 광고비 조회 중 오류가 발생했습니다.",
    });
  }
};

module.exports = {
  getAdExpensesHistoryController,
  getHospitalFinanceDataController,
  getWeeklyAdSpendingController,
};