// modules/dbList/controllers/readController.js
const prisma = require("../../../lib/prisma");
// ==================== NEW CACHING SYSTEM (JSON FILE) ====================
const { checkDuplicates, forceRefreshCache } = require('../utils/duplicateCache');

// 타임스탬프 로그 함수
const log = (message, userId = null) => {
  const now = new Date().toISOString().replace('T', ' ').substring(0, 19);
  const userInfo = userId ? ` [user:${userId}]` : '';
  console.log(`[${now}] [dbList]${userInfo} ${message}`);
};

// 캐시 강제 갱신 API
const refreshDuplicateCache = async (req, res) => {
  log('API 호출: POST /refresh-cache', req.userId);
  try {
    const cache = await forceRefreshCache();

    res.json({
      success: true,
      msg: "중복 데이터 캐시가 성공적으로 갱신되었습니다",
      data: {
        ipCacheSize: cache.ipSet.length,
        phoneCacheSize: cache.phoneSet.length,
        lastUpdate: cache.lastUpdate,
        totalCount: cache.totalCount
      }
    });
  } catch (error) {
    console.error("캐시 갱신 오류:", error);
    res.status(500).json({
      success: false,
      msg: "캐시 갱신 중 오류가 발생했습니다",
      error: error.message
    });
  }
};

// ==================== UTILITIES ====================

// 날짜 형식 변환 유틸리티
const formatDateToISODate = (dateString, isEndOfDay = false) => {
  let date;

  // ISO 형식 ('2024-10-25T07:49:14.394Z')일 경우
  if (dateString.includes("T")) {
    date = new Date(dateString);

    if (isEndOfDay) {
      date.setUTCHours(23, 59, 59, 999);
    } else {
      date.setUTCHours(0, 0, 0, 0);
    }
  } else {
    // 한글 형식 ('2024년 10월 25일')일 경우
    const [year, month, day] = dateString
      .replace(/년|월/g, "-")
      .replace(/일/g, "")
      .trim()
      .split("-")
      .map((part) => part.trim());

    date = new Date(
      `${year}-${month.padStart(2, "0")}-${day.padStart(2, "0")}T00:00:00Z`
    );

    if (isEndOfDay) {
      date.setHours(date.getHours() + 23, 59, 59, 999);
    } else {
      date.setHours(date.getHours() + 0, 0, 0, 0);
    }
  }

  return date;
};

// 날짜를 YYYY-MM-DD 형식으로 변환하는 유틸리티
const formatDateToYYYYMMDD = (date) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

// 회사 ID 처리 유틸리티
const processCompanyIds = (advertising_company_ids, newCompany) => {
  if (newCompany) {
    return [parseInt(newCompany, 10)];
  }

  if (!advertising_company_ids) {
    return [];
  }

  // 이미 배열인 경우
  if (Array.isArray(advertising_company_ids)) {
    return advertising_company_ids
      .map((id) => Number(id))
      .filter((id) => !isNaN(id) && id !== 0);
  }

  // 문자열인 경우
  if (typeof advertising_company_ids === 'string') {
    return advertising_company_ids
      .split(",")
      .map((id) => Number(id.trim()))
      .filter((id) => !isNaN(id) && id !== 0);
  }

  // 숫자인 경우
  if (typeof advertising_company_ids === 'number') {
    return [advertising_company_ids];
  }

  return [];
};

// 중복 체크는 이제 캐시 시스템으로 대체됨

// ==================== MODEL FUNCTIONS ====================

// URL 코드 설정 조회
const getUrlCodeSettings = async (companyIds, selected_hospital_id) => {
  // selected_hospital_id가 콤마로 구분된 문자열이면 배열로 변환
  let hospitalCondition = {};
  if (selected_hospital_id) {
    if (typeof selected_hospital_id === 'string' && selected_hospital_id.includes(',')) {
      const hospitalIds = selected_hospital_id.split(',').map(id => parseInt(id.trim()));
      hospitalCondition = { hospital_name_id: { in: hospitalIds } };
    } else {
      hospitalCondition = { hospital_name_id: parseInt(selected_hospital_id) };
    }
  }

  return await prisma.url_code_setting.findMany({
    where: {
      AND: [
        {
          advertising_company_id: {
            in: companyIds.length > 0 ? companyIds : undefined,
          },
        },
        hospitalCondition,
      ],
    },
    select: {
      id: true,
      ad_title: true,
      hospital_name_id: true,
      event_name_id: true,
      advertising_company_id: true,
      ad_number: true,
    },
  });
};

// 전환률 계산 (최적화됨)
const calculateConversionRate = async (url_code_setting_id, startDate, endDate) => {
  try {
    // URL 코드 설정과 메트릭 데이터를 병렬로 조회
    const formatDateToYYYYMMDD = (date) => {
      const year = date.getFullYear();
      const month = String(date.getMonth() + 1).padStart(2, "0");
      const day = String(date.getDate()).padStart(2, "0");
      return `${year}-${month}-${day}`;
    };

    const formattedStartDate = formatDateToYYYYMMDD(new Date(startDate));
    const formattedEndDate = formatDateToYYYYMMDD(new Date(endDate));

    const [urlCodeSetting, metricsAggregate] = await Promise.all([
      prisma.url_code_setting.findUnique({
        where: { id: url_code_setting_id },
        select: { ad_number: true },
      }),
      prisma.url_code_metrics.aggregate({
        where: {
          url_code_setting_id,
          db_request_count_date: {
            gte: formattedStartDate,
            lte: formattedEndDate,
          },
        },
        _sum: {
          db_request_count: true,
          db_click_count: true,
        },
      })
    ]);

    if (!urlCodeSetting || !urlCodeSetting.ad_number) {
      return { ad_number: null, conversionRate: 2 };
    }

    const totalRequests = metricsAggregate._sum.db_request_count || 0;
    const totalClicks = metricsAggregate._sum.db_click_count || 0;
    const conversionRate = totalClicks > 0 ? (totalRequests / totalClicks) * 100 : 0;

    return {
      ad_number: urlCodeSetting.ad_number,
      conversionRate: conversionRate.toFixed(2),
    };
  } catch (error) {
    console.error(`전환률 계산 오류 (url_code_setting_id: ${url_code_setting_id}):`, error);
    throw error;
  }
};

// 고객 상세 정보 가져오기 (JSON 파일 캐시 사용)
const enrichCustomerData = async (customers, urlCodeSettings, startDate, endDate) => {
  if (customers.length === 0) return [];

  // 필요한 모든 관련 데이터를 한 번에 조회하여 성능 최적화
  const uniqueHospitalIds = [...new Set(urlCodeSettings.map(s => s.hospital_name_id).filter(Boolean))];
  const uniqueCompanyIds = [...new Set(urlCodeSettings.map(s => s.advertising_company_id).filter(Boolean))];

  // 고객의 events_option과 URL 설정의 event_name_id 모두 포함
  const eventIdsFromCustomers = customers.map(c => c.events_option).filter(Boolean).map(Number);
  const eventIdsFromSettings = urlCodeSettings
    .map(s => s.event_name_id)
    .filter(Boolean)
    .flatMap(ids => ids.split(","))
    .map(id => Number(id.trim()))
    .filter(id => !isNaN(id));

  const uniqueEventIds = [...new Set([...eventIdsFromCustomers, ...eventIdsFromSettings])];

  // 병렬 처리: 관련 데이터 조회 + 중복 체크
  const [hospitals, companies, events, duplicateResult] = await Promise.all([
    uniqueHospitalIds.length > 0 ? prisma.hospital_name.findMany({
      where: { id: { in: uniqueHospitalIds } },
      select: { id: true, name: true },
    }) : [],
    uniqueCompanyIds.length > 0 ? prisma.advertising_company.findMany({
      where: { id: { in: uniqueCompanyIds } },
      select: { id: true, name: true },
    }) : [],
    uniqueEventIds.length > 0 ? prisma.event_name.findMany({
      where: { id: { in: uniqueEventIds } },
      select: { id: true, name: true },
    }) : [],
    checkDuplicates(customers) // 새로운 JSON 캐시 시스템 사용
  ]);

  // 조회 결과를 Map으로 변환하여 빠른 조회 가능하도록 최적화
  const hospitalMap = new Map(hospitals.map(h => [h.id, h.name]));
  const companyMap = new Map(companies.map(c => [c.id, c.name]));
  const eventMap = new Map(events.map(e => [e.id, e.name]));
  const urlCodeSettingMap = new Map(urlCodeSettings.map(s => [s.id, s]));

  return customers.map((customer) => {
    const urlCodeSetting = urlCodeSettingMap.get(customer.url_code_setting_id);

    if (!urlCodeSetting) return customer;

    // 이벤트명 처리 최적화
    const eventFromOption = customer.events_option ? eventMap.get(Number(customer.events_option)) : null;
    const eventName = eventFromOption || (urlCodeSetting.event_name_id ?
      getEventNameFromSettingSync(urlCodeSetting.event_name_id, eventMap) : null);

    return {
      ...customer,
      hospital_name: hospitalMap.get(urlCodeSetting.hospital_name_id) || null,
      event_name: eventName,
      advertising_company: companyMap.get(urlCodeSetting.advertising_company_id) || null,
      ad_title: urlCodeSetting.ad_title,
      ad_number: urlCodeSetting.ad_number || null,
      conversionRate: '0.00',
      // JSON 캐시에서 중복 체크
      isDuplicateIP: customer.ip ? duplicateResult.ipSet.has(customer.ip) : false,
      isDuplicatePhone: customer.phone ? duplicateResult.phoneSet.has(customer.phone) : false,
    };
  });
};

// 이벤트명 조회 헬퍼 (비동기)
const getEventNameFromSetting = async (event_name_id) => {
  try {
    const result = await prisma.event_name.findFirst({
      where: {
        id: event_name_id.includes(",")
          ? {
              in: event_name_id
                .split(",")
                .map((id) => parseInt(id.trim(), 10))
                .filter((id) => !isNaN(id)),
            }
          : Number(event_name_id),
      },
      select: { name: true },
    });
    return result?.name || null;
  } catch (error) {
    console.error("이벤트명 조회 오류:", error);
    return null;
  }
};

// 이벤트명 조회 헬퍼 (동기, Map 사용)
const getEventNameFromSettingSync = (event_name_id, eventMap) => {
  try {
    // event_name_id가 null, undefined, 또는 빈 문자열인 경우 처리
    if (!event_name_id) {
      return null;
    }

    // 문자열로 변환하여 안전하게 처리
    const eventIdStr = String(event_name_id);

    if (eventIdStr.includes(",")) {
      const ids = eventIdStr
        .split(",")
        .map((id) => parseInt(id.trim(), 10))
        .filter((id) => !isNaN(id));

      for (const id of ids) {
        const name = eventMap.get(id);
        if (name) return name;
      }
      return null;
    } else {
      const numericId = Number(eventIdStr);
      return !isNaN(numericId) ? eventMap.get(numericId) || null : null;
    }
  } catch (error) {
    console.error("이벤트명 조회 오류:", error);
    return null;
  }
};

// 필터링된 고객 데이터 조회 (최적화됨)
const getFilteredCustomers = async (filters, offset = 0, limit = 10) => {
  const {
    advertising_company_ids,
    newCompany,
    startDate,
    endDate,
    url_code,
    selected_hospital_id,
    url_code_setting_id,
    data_status,
  } = filters;

  const companyIds = processCompanyIds(advertising_company_ids, newCompany);

  if (newCompany && companyIds.length === 0) {
    return [];
  }

  try {
    const urlCodeSettings = await getUrlCodeSettings(companyIds, selected_hospital_id);
    const urlCodeSettingIds = url_code_setting_id
      ? [url_code_setting_id]
      : urlCodeSettings.map((setting) => setting.id);

    if (urlCodeSettingIds.length === 0) {
      return [];
    }

    // 필요한 필드만 선택하여 메모리 사용량 최적화
    const filteredCustomers = await prisma.customer_db.findMany({
      where: {
        data_status: data_status,
        date: { gte: startDate, lte: endDate },
        url_code_setting_id: { in: urlCodeSettingIds },
        ...(url_code ? { url_code } : {}),
      },
      select: {
        id: true,
        name: true,
        phone: true,
        ip: true,
        date: true,
        events_option: true,
        url_code_setting_id: true,
        url_code: true,
        initial_status: true,
        visit_status: true,
        dividend_status: true,
        no_answer_count: true,
        recall_request_at: true,
        customer_option: true,
        data_status: true,
      },
      orderBy: { id: "desc" },
      skip: offset,
      take: limit,
    });

    return await enrichCustomerData(filteredCustomers, urlCodeSettings, startDate, endDate);
  } catch (error) {
    console.error("필터링된 고객 데이터 조회 오류:", error);
    throw error;
  }
};

// 총 고객 수 조회 (최적화됨)
const getTotalCustomerCount = async (filters) => {
  const {
    advertising_company_ids,
    newCompany,
    startDate,
    endDate,
    url_code,
    selected_hospital_id,
    url_code_setting_id,
    data_status,
  } = filters;

  // processCompanyIds 함수 재사용하여 일관성 유지
  const companyIds = processCompanyIds(advertising_company_ids, newCompany);

  if (newCompany && companyIds.length === 0) {
    return { totalCount: 0, countsByCompany: [] };
  }

  try {
    // URL 코드 설정 조회 로직 통합
    const urlCodeSettings = await getUrlCodeSettings(companyIds, selected_hospital_id);
    const urlCodeSettingIds = url_code_setting_id
      ? [url_code_setting_id]
      : urlCodeSettings.map((setting) => setting.id);

    if (urlCodeSettingIds.length === 0) {
      return { totalCount: 0, countsByCompany: [] };
    }

    // 공통 where 조건 객체로 분리하여 재사용성 향상
    const baseWhereCondition = {
      data_status: data_status,
      date: { gte: startDate, lte: endDate },
      url_code_setting_id: { in: urlCodeSettingIds },
      ...(url_code ? { url_code } : {}),
    };

    // 병렬 쿼리 최적화: 하나의 쿼리로 필요한 데이터 모두 조회
    const [totalCount, companyCounts] = await Promise.all([
      prisma.customer_db.count({ where: baseWhereCondition }),
      prisma.customer_db.groupBy({
        by: ["url_code_setting_id"],
        where: baseWhereCondition,
        _count: { url_code_setting_id: true },
      }),
    ]);

    // URL 설정과 회사 ID 매핑을 미리 생성하여 개별 쿼리 제거
    const urlSettingToCompanyMap = new Map(
      urlCodeSettings.map(setting => [setting.id, setting.advertising_company_id])
    );

    // 회사별 카운트 매핑 최적화 (개별 DB 쿼리 제거)
    const countsByCompany = {};
    companyCounts.forEach((company) => {
      const advertising_company_id = urlSettingToCompanyMap.get(company.url_code_setting_id);
      if (advertising_company_id) {
        if (!countsByCompany[advertising_company_id]) {
          countsByCompany[advertising_company_id] = 0;
        }
        countsByCompany[advertising_company_id] += company._count.url_code_setting_id;
      }
    });

    const countsArray = Object.entries(countsByCompany).map(
      ([advertising_company_id, count]) => ({
        advertising_company_id: Number(advertising_company_id),
        count,
      })
    );

    return { totalCount, countsByCompany: countsArray };
  } catch (error) {
    console.error("총 고객 수 조회 오류:", error);
    throw error;
  }
};

// URL 코드 설정 ID 조회 헬퍼
const getUrlCodeSettingIds = async (companyIds, selected_hospital_id) => {
  // selected_hospital_id가 콤마로 구분된 문자열이면 배열로 변환
  let hospitalCondition = {};
  if (selected_hospital_id) {
    if (typeof selected_hospital_id === 'string' && selected_hospital_id.includes(',')) {
      const hospitalIds = selected_hospital_id.split(',').map(id => parseInt(id.trim()));
      hospitalCondition = { hospital_name_id: { in: hospitalIds } };
    } else {
      hospitalCondition = { hospital_name_id: parseInt(selected_hospital_id) };
    }
  }

  const urlCodeSettings = await prisma.url_code_setting.findMany({
    where: {
      AND: [
        {
          advertising_company_id: {
            in: companyIds.length > 0 ? companyIds : undefined,
          },
        },
        hospitalCondition,
      ],
    },
    select: { id: true },
  });

  return urlCodeSettings.map((setting) => setting.id);
};

// 최근 URL 코드 설정 조회 (실제 카운트 기반, funnelmance 방식 적용)
const getRecentUrlCodeSettings = async (filters) => {
  const { selected_hospital_id, advertising_company_ids, newCompany, startDate, endDate, data_status } = filters;

  try {
    const companyIds = processCompanyIds(advertising_company_ids, newCompany);

    if (companyIds.length === 0) {
      return [];
    }

    // funnelmance 방식: 실제 고객 데이터가 있는 url_code_setting들을 카운트와 함께 조회
    const customerCounts = await prisma.customer_db.groupBy({
      by: ['url_code_setting_id'],
      where: {
        data_status: data_status !== undefined && data_status !== null ? data_status : 1,
        date: {
          gte: startDate,
          lte: endDate,
        },
        url_code_setting_id: { not: null }, // null 제외
      },
      _count: {
        id: true,
      },
      orderBy: {
        _count: {
          id: 'desc'
        }
      }
    });

    if (customerCounts.length === 0) {
      return [];
    }

    // 필터링된 company_ids와 hospital_id에 맞는 url_code_setting들만 가져오기
    // selected_hospital_id가 콤마로 구분된 문자열이면 배열로 변환
    let hospitalCondition = {};
    if (selected_hospital_id) {
      if (typeof selected_hospital_id === 'string' && selected_hospital_id.includes(',')) {
        const hospitalIds = selected_hospital_id.split(',').map(id => parseInt(id.trim()));
        hospitalCondition = { hospital_name_id: { in: hospitalIds } };
      } else {
        hospitalCondition = { hospital_name_id: parseInt(selected_hospital_id) };
      }
    }

    const validUrlCodeSettings = await prisma.url_code_setting.findMany({
      where: {
        id: { in: customerCounts.map(c => c.url_code_setting_id) },
        AND: [
          hospitalCondition,
          { advertising_company_id: { in: companyIds } },
        ],
      },
      select: {
        id: true,
        ad_title: true,
      },
    });

    // url_code_setting과 카운트를 매핑하여 최종 결과 생성
    const settingsWithCounts = validUrlCodeSettings.map(setting => {
      const countData = customerCounts.find(c => c.url_code_setting_id === setting.id);
      return {
        ad_title: setting.ad_title,
        id: setting.id,
        count: countData ? countData._count.id : 0,
      };
    });

    // 카운트가 0보다 큰 항목만 필터링하고 카운트 기준으로 정렬 후 상위 8개
    const result = settingsWithCounts
      .filter(setting => setting.count > 0)
      .sort((a, b) => b.count - a.count)
      .slice(0, 8);

    return result;

  } catch (error) {
    console.error("최근 URL 코드 설정 조회 오류:", error);
    return [];
  }
};

// ==================== CONTROLLER FUNCTIONS ====================

// 최소/최대 날짜 조회
const getMinMaxDates = async (req, res) => {
  log('API 호출: GET /min-max-dates', req.userId);
  try {
    const minMaxDates = await prisma.customer_db.aggregate({
      _min: { date: true },
      _max: { date: true },
    });

    return res.status(200).json({
      success: true,
      data: {
        minDate: minMaxDates._min.date,
        maxDate: minMaxDates._max.date,
      },
      msg: "날짜 범위를 성공적으로 조회했습니다.",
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

// 필터링된 고객 데이터 조회
const fetchFilteredCustomerData = async (req, res) => {
  log('API 호출: POST /search', req.userId);
  try {
    // 1. 계산식: 요청 파라미터 처리 및 검증
    const { page = 1, limit = 10, ...filters } = req.body;
    const offset = (page - 1) * limit;

    // 필수 파라미터 검증
    if (
      filters.advertising_company_ids === "" ||
      (Array.isArray(filters.advertising_company_ids) && filters.advertising_company_ids.length === 0)
    ) {
      return res.status(400).json({
        success: false,
        data: null,
        msg: "광고 회사 ID가 필요합니다.",
      });
    }

    // Role 6: "전체" 병원 선택 시 req.hospitalNameIds 사용
    if (req.role === 6 && filters.selected_hospital_id === "all" && req.hospitalNameIds) {
      filters.selected_hospital_id = req.hospitalNameIds.join(',');
    }

    // 날짜 형식 변환
    if (filters.startDate) filters.startDate = formatDateToISODate(filters.startDate);
    if (filters.endDate) filters.endDate = formatDateToISODate(filters.endDate, true);

    // 2. 호출: 순차적 데이터 조회로 최적화 (가장 중요한 데이터 우선)
    // 먼저 기본 고객 데이터만 빠르게 조회
    const basicCustomerData = await getFilteredCustomers(filters, offset, limit);

    // 병렬로 나머지 데이터 조회 (더 가벼운 작업들)
    const [totalCountResult, recentSettings] = await Promise.all([
      getTotalCustomerCount(filters),
      // recentSettings에 필요한 모든 필터 파라미터 전달
      getRecentUrlCodeSettings({
        ...filters,
        startDate: filters.startDate,
        endDate: filters.endDate,
        data_status: filters.data_status
      }).catch(() => []), // 실패해도 빈 배열 반환
    ]);

    const filteredCustomerData = basicCustomerData;

    // 3. 계산식: 데이터 가공 및 구조 최적화
    const processedCustomers = filteredCustomerData.map((item) => {
      const newItem = { ...item };
      // 불필요한 관계 필드 제거
      delete newItem.url_code_setting_customer_db_url_code_setting_idTourl_code_setting;
      return newItem;
    });

    // 최근 설정 필터링 및 정렬 최적화
    const processedRecentSettings = recentSettings
      .filter((setting) => setting.count > 0)
      .sort((a, b) => b.count - a.count)
      .map((setting) => ({
        ad_title: setting.ad_title,
        id: setting.id,
        count: setting.count,
      }));

    // 프론트엔드 요구사항에 맞는 응답 구조로 수정
    return res.status(200).json({
      success: true,
      data: {
        total: totalCountResult,
        customers: processedCustomers, // data -> customers로 변경
        recentSettings: processedRecentSettings,
      },
      msg: "고객 데이터를 성공적으로 조회했습니다.",
    });
  } catch (error) {
    console.error("고객 데이터 조회 오류:", error);
    return res.status(500).json({
      success: false,
      data: null,
      msg: "고객 데이터 조회 중 오류가 발생했습니다.",
    });
  }
};

// ID로 고객 데이터 조회
const fetchCustomerById = async (req, res) => {
  log(`API 호출: GET /customer/${req.params.id}`, req.userId);
  try {
    const { id } = req.params;

    if (!id || isNaN(parseInt(id))) {
      return res.status(400).json({
        success: false,
        data: null,
        msg: "유효한 고객 ID가 필요합니다.",
      });
    }

    const customerData = await prisma.customer_db.findUnique({
      where: { id: parseInt(id) },
      select: {
        id: true,
        dividend_status: true,
        date: true,
        name: true,
        phone: true,
        initial_status: true,
        no_answer_count: true,
        recall_request_at: true,
        visit_status: true,
        url_code: true,
        url_code_setting: {
          select: {
            hospital_name: true,
            advertising_company: true,
            ad_title: true,
          },
        },
      },
    });

    if (!customerData) {
      return res.status(404).json({
        success: false,
        data: null,
        msg: "해당 고객 데이터를 찾을 수 없습니다.",
      });
    }

    return res.status(200).json({
      success: true,
      data: customerData,
      msg: "고객 데이터를 성공적으로 조회했습니다.",
    });
  } catch (error) {
    console.error("고객 ID로 조회 오류:", error);
    return res.status(500).json({
      success: false,
      data: null,
      msg: "고객 데이터 조회 중 오류가 발생했습니다.",
    });
  }
};

// IP 또는 전화번호로 고객 조회
const getCustomerByIpOrPhone = async (req, res) => {
  log('API 호출: POST /duplicate', req.userId);
  try {
    const { ip, phone } = req.body;

    if (!ip && !phone) {
      return res.status(400).json({
        success: false,
        data: null,
        msg: "IP 또는 전화번호 중 하나는 필수입니다.",
      });
    }

    // 기본 고객 데이터 조회
    const customers = await prisma.customer_db.findMany({
      where: {
        OR: [{ ip: ip || undefined }, { phone: phone || undefined }],
      },
    });

    if (customers.length === 0) {
      return res.status(404).json({
        success: false,
        data: null,
        msg: "해당 조건에 맞는 고객이 없습니다.",
      });
    }

    // 필요한 관련 데이터를 한 번에 조회
    const uniqueUrlCodeSettingIds = [...new Set(customers.map(c => c.url_code_setting_id))];
    const urlCodeSettings = await prisma.url_code_setting.findMany({
      where: { id: { in: uniqueUrlCodeSettingIds } },
      select: {
        id: true,
        ad_title: true,
        hospital_name_id: true,
        event_name_id: true,
        advertising_company_id: true,
      },
    });

    // 사용자 권한에 따른 병원 필터링
    let allowedHospitalIds = null;
    if (req.hospitalNameIds) {
      allowedHospitalIds = Array.isArray(req.hospitalNameIds)
        ? req.hospitalNameIds.map(Number)
        : String(req.hospitalNameIds).split(',').map(id => parseInt(id.trim())).filter(id => !isNaN(id));
    } else if (req.hospitalNameId) {
      allowedHospitalIds = [Number(req.hospitalNameId)];
    }

    // 허용된 병원의 urlCodeSetting만 필터
    const allowedUrlCodeSettingIds = allowedHospitalIds
      ? new Set(urlCodeSettings.filter(s => allowedHospitalIds.includes(s.hospital_name_id)).map(s => s.id))
      : null;

    // 허용된 병원의 고객만 필터
    const filteredCustomers = allowedUrlCodeSettingIds
      ? customers.filter(c => allowedUrlCodeSettingIds.has(c.url_code_setting_id))
      : customers;

    if (filteredCustomers.length === 0) {
      return res.status(404).json({
        success: false,
        data: null,
        msg: "해당 조건에 맞는 고객이 없습니다.",
      });
    }

    // 관련 데이터들을 한 번에 조회
    const uniqueHospitalIds = [...new Set(urlCodeSettings.map(s => s.hospital_name_id).filter(Boolean))];
    const uniqueCompanyIds = [...new Set(urlCodeSettings.map(s => s.advertising_company_id).filter(Boolean))];

    // 고객의 events_option과 URL 설정의 event_name_id 모두 포함
    const eventIdsFromCustomers = filteredCustomers.map(c => c.events_option).filter(Boolean).map(Number);
    const eventIdsFromSettings = urlCodeSettings
      .map(s => s.event_name_id)
      .filter(Boolean)
      .flatMap(ids => String(ids).split(","))
      .map(id => Number(id.trim()))
      .filter(id => !isNaN(id));

    const uniqueEventIds = [...new Set([...eventIdsFromCustomers, ...eventIdsFromSettings])];

    // 병렬 처리: 관련 데이터 + 중복 체크
    const [hospitals, companies, events, duplicateResult] = await Promise.all([
      uniqueHospitalIds.length > 0 ? prisma.hospital_name.findMany({
        where: { id: { in: uniqueHospitalIds } },
        select: { id: true, name: true },
      }) : [],
      uniqueCompanyIds.length > 0 ? prisma.advertising_company.findMany({
        where: { id: { in: uniqueCompanyIds } },
        select: { id: true, name: true },
      }) : [],
      uniqueEventIds.length > 0 ? prisma.event_name.findMany({
        where: { id: { in: uniqueEventIds } },
        select: { id: true, name: true },
      }) : [],
      checkDuplicates(filteredCustomers) // JSON 캐시 시스템 사용
    ]);

    // Map으로 변환하여 빠른 조회
    const urlCodeSettingMap = new Map(urlCodeSettings.map(s => [s.id, s]));
    const hospitalMap = new Map(hospitals.map(h => [h.id, h.name]));
    const companyMap = new Map(companies.map(c => [c.id, c.name]));
    const eventMap = new Map(events.map(e => [e.id, e.name]));

    // 고객 데이터에 관계 정보 추가
    const customerDataWithNames = filteredCustomers.map((customer) => {
      const urlCodeSetting = urlCodeSettingMap.get(customer.url_code_setting_id);

      if (!urlCodeSetting) return customer;

      const eventFromOption = customer.events_option ? eventMap.get(Number(customer.events_option)) : null;
      const eventName = eventFromOption ||
        getEventNameFromSettingSync(urlCodeSetting.event_name_id, eventMap);

      return {
        ...customer,
        hospital_name: hospitalMap.get(urlCodeSetting.hospital_name_id) || null,
        event_name: eventName,
        advertising_company: companyMap.get(urlCodeSetting.advertising_company_id) || null,
        ad_title: urlCodeSetting.ad_title,
        isDuplicateIP: customer.ip ? duplicateResult.ipSet.has(customer.ip) : false,
        isDuplicatePhone: customer.phone ? duplicateResult.phoneSet.has(customer.phone) : false,
      };
    });

    return res.status(200).json({
      success: true,
      data: customerDataWithNames,
      msg: "고객 데이터를 성공적으로 조회했습니다.",
    });
  } catch (error) {
    console.error("IP/전화번호로 고객 조회 오류:", error);
    return res.status(500).json({
      success: false,
      data: null,
      msg: "고객 데이터 조회 중 오류가 발생했습니다.",
    });
  }
};

// 세무 데이터 조회
const fetchTaxData = async (req, res) => {
  log('API 호출: POST /searchtax', req.userId);
  try {
    const { page = 1, limit = 10 } = req.body;
    const offset = (page - 1) * limit;
    const url_code_setting_id = 10;

    const [totalCount, filteredCustomerData] = await Promise.all([
      prisma.customer_db.count({
        where: { url_code_setting_id },
      }),
      prisma.customer_db.findMany({
        where: { url_code_setting_id },
        skip: offset,
        take: limit,
        orderBy: { date: "desc" },
        select: {
          id: true,
          name: true,
          phone: true,
          date: true,
          customer_option: true,
          ip: true,
        },
      }),
    ]);

    // 날짜 형식 변환
    const processedData = filteredCustomerData.map((customer) => ({
      ...customer,
      date: new Date(customer.date)
        .toISOString()
        .replace("T", " ")
        .substring(0, 19),
    }));

    return res.status(200).json({
      success: true,
      data: {
        total: totalCount,
        data: processedData,
      },
      msg: "세무 데이터를 성공적으로 조회했습니다.",
    });
  } catch (error) {
    console.error("세무 데이터 조회 오류:", error);
    return res.status(500).json({
      success: false,
      data: null,
      msg: "세무 데이터 조회 중 오류가 발생했습니다.",
    });
  }
};

// 병원 리스트 조회 (status가 1인 병원만)
const getHospitalsList = async (req, res) => {
  log('API 호출: GET /hospitals', req.userId);
  try {
    // 1. 계산식: 파라미터 검증 (없음)

    // 2. 호출: status가 1인 병원만 조회
    const hospitals = await prisma.hospital_name.findMany({
      where: { status: 1 },
      orderBy: {
        hospital_code: "asc", // hospital_code 기준으로 오름차순 정렬
      },
    });

    // 3. 계산식: 응답 데이터 구조화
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

// 매체 리스트 조회 (모든 매체)
const getAdvertisingCompaniesList = async (req, res) => {
  log('API 호출: GET /advertising-companies', req.userId);
  try {
    // 1. 계산식: 파라미터 검증 (없음)

    // 2. 호출: 모든 매체 조회
    const advertisingCompanies = await prisma.advertising_company.findMany({
      orderBy: {
        id: "desc", // id 기준으로 내림차순 정렬
      },
    });

    // 3. 계산식: 응답 데이터 구조화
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

// 엑셀용 데이터 조회 (최적화됨)
const fetchExcelCustomerData = async (req, res) => {
  log('API 호출: POST /excel', req.userId);
  try {
    // 1. 계산식: 요청 파라미터 처리 및 검증
    const { ...filters } = req.body;

    if (
      filters.advertising_company_ids === "" ||
      (Array.isArray(filters.advertising_company_ids) && filters.advertising_company_ids.length === 0)
    ) {
      return res.status(400).json({
        success: false,
        data: null,
        msg: "광고 회사 ID가 필요합니다.",
      });
    }

    // Role 6: "전체" 병원 선택 시 req.hospitalNameIds 사용
    if (req.role === 6 && filters.selected_hospital_id === "all" && req.hospitalNameIds) {
      filters.selected_hospital_id = req.hospitalNameIds.join(',');
    }

    // 날짜 형식 변환
    if (filters.startDate) filters.startDate = formatDateToISODate(filters.startDate);
    if (filters.endDate) filters.endDate = formatDateToISODate(filters.endDate, true);

    const companyIds = processCompanyIds(filters.advertising_company_ids, filters.newCompany);

    if (filters.newCompany && companyIds.length === 0) {
      return res.status(400).json({
        success: false,
        data: null,
        msg: "유효하지 않은 회사 ID입니다.",
      });
    }

    // 2. 호출: URL 코드 설정 조회
    const urlCodeSettings = await getUrlCodeSettings(companyIds, filters.selected_hospital_id);
    const urlCodeSettingIds = filters.url_code_setting_id
      ? [filters.url_code_setting_id]
      : urlCodeSettings.map((setting) => setting.id);

    if (urlCodeSettingIds.length === 0) {
      return res.status(200).json({
        success: true,
        data: [],
        msg: "조건에 맞는 데이터가 없습니다.",
      });
    }

    // 필요한 필드만 선택하여 메모리 사용량 최적화
    const filteredCustomers = await prisma.customer_db.findMany({
      where: {
        data_status: filters.data_status,
        date: { gte: filters.startDate, lte: filters.endDate },
        url_code_setting_id: { in: urlCodeSettingIds },
        ...(filters.url_code ? { url_code: filters.url_code } : {}),
      },
      select: {
        id: true,
        name: true,
        phone: true,
        ip: true,
        date: true,
        url_code_setting_id: true,
        url_code: true,
        initial_status: true,
        visit_status: true,
        dividend_status: true,
        no_answer_count: true,
        recall_request_at: true,
        customer_option: true,
        data_status: true,
        events_option: true,
      },
      orderBy: { id: "desc" },
    });

    if (filteredCustomers.length === 0) {
      return res.status(200).json({
        success: true,
        data: [],
        msg: "조건에 맞는 데이터가 없습니다.",
      });
    }

    // 3. 계산식: 필요한 관련 데이터를 한 번에 조회하여 성능 최적화
    const uniqueHospitalIds = [...new Set(urlCodeSettings.map(s => s.hospital_name_id).filter(Boolean))];
    const uniqueCompanyIds = [...new Set(urlCodeSettings.map(s => s.advertising_company_id).filter(Boolean))];
    const eventIdsFromCustomers = filteredCustomers
      .map(c => c.events_option)
      .filter(Boolean)
      .map(Number)
      .filter(id => !isNaN(id));

    const eventIdsFromSettings = urlCodeSettings
      .map(s => s.event_name_id)
      .filter(Boolean)
      .flatMap(ids => ids.split(","))
      .map(id => Number(id.trim()))
      .filter(id => !isNaN(id));

    const uniqueEventIds = [...new Set([...eventIdsFromCustomers, ...eventIdsFromSettings])];

    // tm 테이블에서 reservation_date, payment_date 조회
    const customerIds = filteredCustomers.map(c => c.id);

    const [hospitals, companies, events, tmData] = await Promise.all([
      uniqueHospitalIds.length > 0 ? prisma.hospital_name.findMany({
        where: { id: { in: uniqueHospitalIds } },
        select: { id: true, name: true },
      }) : [],
      uniqueCompanyIds.length > 0 ? prisma.advertising_company.findMany({
        where: { id: { in: uniqueCompanyIds } },
        select: { id: true, name: true },
      }) : [],
      uniqueEventIds.length > 0 ? prisma.event_name.findMany({
        where: { id: { in: uniqueEventIds } },
        select: { id: true, name: true },
      }) : [],
      customerIds.length > 0 ? prisma.tm.findMany({
        where: { customer_id: { in: customerIds } },
        select: {
          customer_id: true,
          reservation_date: true,
          payment_date: true,
        },
      }) : []
    ]);

    // Map으로 변환하여 빠른 조회 최적화
    const hospitalMap = new Map(hospitals.map(h => [h.id, h.name]));
    const companyMap = new Map(companies.map(c => [c.id, c.name]));
    const eventMap = new Map(events.map(e => [e.id, e.name]));
    const urlCodeSettingMap = new Map(urlCodeSettings.map(s => [s.id, s]));
    const tmMap = new Map(tmData.map(t => [t.customer_id, t]));

    const customersWithDetails = filteredCustomers.map((customer) => {
      const setting = urlCodeSettingMap.get(customer.url_code_setting_id);
      if (!setting) return customer;

      // 이벤트명 처리: customer.events_option 우선, 없으면 URL 설정에서 fallback
      const eventFromOption = customer.events_option
        ? eventMap.get(Number(customer.events_option))
        : null;
      const eventName = eventFromOption ||
        (setting.event_name_id ? getEventNameFromSettingSync(setting.event_name_id, eventMap) : null);

      // tm 테이블에서 예약날짜, 결제일 가져오기
      const tmRecord = tmMap.get(customer.id);

      return {
        ...customer,
        hospital_name: hospitalMap.get(setting.hospital_name_id) || null,
        advertising_company: companyMap.get(setting.advertising_company_id) || null,
        ad_title: setting.ad_title,
        event_name: eventName || null,
        reservation_date: tmRecord?.reservation_date || null,
        payment_date: tmRecord?.payment_date || null,
      };
    });

    return res.status(200).json({
      success: true,
      data: customersWithDetails,
      msg: "엑셀 데이터를 성공적으로 조회했습니다.",
    });
  } catch (error) {
    console.error("엑셀 데이터 조회 오류:", error);
    return res.status(500).json({
      success: false,
      data: null,
      msg: "엑셀 데이터 조회 중 오류가 발생했습니다.",
    });
  }
};

// 메트릭 데이터 조회 (비활성화됨)
/*
const fetchMetricData = async (req, res) => {
  try {
    // 1. 계산식: 요청 파라미터 처리 및 검증
    const { startDate, endDate } = req.body;

    if (!startDate || !endDate) {
      return res.status(400).json({
        success: false,
        data: null,
        msg: "시작일과 종료일이 필요합니다.",
      });
    }

    // 날짜 계산 최적화
    const startIsoDate = new Date(startDate);
    const endIsoDate = new Date(startDate);
    startIsoDate.setDate(startIsoDate.getDate() - 30);
    endIsoDate.setDate(endIsoDate.getDate() - 1);

    const lastMonthStartDate = startIsoDate.toISOString().split("T")[0];
    const lastMonthEndDate = endIsoDate.toISOString().split("T")[0];

    // 2. 호출: 메트릭과 설정 데이터를 병렬로 조회
    const [metrics, urlSettings] = await Promise.all([
      prisma.url_code_metrics.groupBy({
        by: ["url_code_setting_id"],
        where: {
          db_request_count_date: {
            gte: lastMonthStartDate,
            lte: lastMonthEndDate,
          },
        },
        _sum: {
          db_request_count: true,
          db_click_count: true,
        },
      }),
      prisma.url_code_setting.findMany({
        where: {
          id: { in: [] }, // 먼저 빈 배열로 시작
        },
        select: { id: true, ad_number: true },
      })
    ]);

    // 필요한 URL 설정 ID들만 조회
    const uniqueUrlSettingIds = [...new Set(metrics.map(m => m.url_code_setting_id))];
    const urlSettingsData = await prisma.url_code_setting.findMany({
      where: { id: { in: uniqueUrlSettingIds } },
      select: { id: true, ad_number: true },
    });

    // Map을 사용하여 빠른 조회 최적화
    const settingMap = new Map(urlSettingsData.map(setting => [setting.id, setting.ad_number]));

    // 3. 계산식: 데이터 가공 및 전환율 계산
    const adNumberMetrics = metrics.map(metric => ({
      ad_number: settingMap.get(metric.url_code_setting_id),
      db_request_count: metric._sum.db_request_count || 0,
      db_click_count: metric._sum.db_click_count || 0,
    })).filter(item => item.ad_number); // ad_number가 있는 것만 필터링

    // ad_number별 그룹화 최적화
    const groupedByAdNumber = adNumberMetrics.reduce((acc, item) => {
      const key = item.ad_number;
      if (!acc[key]) {
        acc[key] = { totalClicks: 0, totalRequests: 0 };
      }
      acc[key].totalClicks += item.db_click_count;
      acc[key].totalRequests += item.db_request_count;
      return acc;
    }, {});

    // 전환율 계산
    const conversionRates = Object.entries(groupedByAdNumber).map(
      ([ad_number, counts]) => {
        const conversionRate = counts.totalClicks > 0 ?
          (counts.totalRequests / counts.totalClicks) * 100 : 0;
        return {
          ad_number,
          conversionRate: conversionRate.toFixed(2),
        };
      }
    );

    // 전체 전환율 계산
    const totalRequests = adNumberMetrics.reduce((sum, item) => sum + item.db_request_count, 0);
    const totalClicks = adNumberMetrics.reduce((sum, item) => sum + item.db_click_count, 0);
    const overallConversionRate = totalClicks > 0 ? (totalRequests / totalClicks) * 100 : 0;

    return res.status(200).json({
      success: true,
      data: {
        conversionRates,
        overallConversionRate: overallConversionRate.toFixed(2),
      },
      msg: "메트릭 데이터를 성공적으로 조회했습니다.",
    });
  } catch (error) {
    console.error("메트릭 데이터 조회 오류:", error);
    return res.status(500).json({
      success: false,
      data: null,
      msg: "메트릭 데이터 조회 중 오류가 발생했습니다.",
    });
  }
};
*/

module.exports = {
  getMinMaxDates,
  fetchFilteredCustomerData,
  fetchCustomerById,
  getCustomerByIpOrPhone,
  fetchTaxData,
  getHospitalsList,
  getAdvertisingCompaniesList,
  fetchExcelCustomerData,
  refreshDuplicateCache,
  // fetchMetricData, // 비활성화됨
};