// modules/performanceReport/controllers/readController.js
const prisma = require("../../../lib/prisma");

// 타임스탬프 로그 함수
const log = (message, userId = null) => {
  const now = new Date().toISOString().replace('T', ' ').substring(0, 19);
  const userInfo = userId ? ` [user:${userId}]` : '';
  console.log(`[${now}] [performanceReport]${userInfo} ${message}`);
};

// ==================== 공통 유틸리티 함수 ====================

/**
 * 배치 처리 유틸리티 (메모리 안정성)
 * @param {Array} items - 처리할 아이템 배열
 * @param {Function} processor - 각 아이템을 처리하는 async 함수
 * @param {number} batchSize - 배치 크기 (기본 100)
 */
const processBatch = async (items, processor, batchSize = 100) => {
  const results = [];
  for (let i = 0; i < items.length; i += batchSize) {
    const batch = items.slice(i, i + batchSize);
    const batchResults = await Promise.all(batch.map(processor));
    results.push(...batchResults);
  }
  return results;
};

/**
 * 날짜를 KST로 변환
 */
const toKST = (dateStr) => {
  const date = new Date(dateStr);
  return new Date(date.getTime() + 9 * 60 * 60 * 1000);
};

/**
 * KST 기준 하루 끝 시각 계산
 */
const getKSTEndOfDay = (date) => {
  const realDate = typeof date === "string" ? new Date(date) : date;
  const y = realDate.getFullYear();
  const m = String(realDate.getMonth() + 1).padStart(2, "0");
  const d = String(realDate.getDate()).padStart(2, "0");
  const base = new Date(`${y}-${m}-${d}T23:59:59`);
  return new Date(base.getTime() + 9 * 60 * 60 * 1000);
};

/**
 * 정렬 함수
 */
const applySorting = (data, sortField, sortOrder) => {
  if (!sortField || !sortOrder) return data;

  return data.sort((a, b) => {
    const aVal = isNaN(a[sortField]) ? a[sortField] : Number(a[sortField]);
    const bVal = isNaN(b[sortField]) ? b[sortField] : Number(b[sortField]);

    if (typeof aVal === "string" && typeof bVal === "string") {
      return sortOrder === "asc"
        ? aVal.localeCompare(bVal)
        : bVal.localeCompare(aVal);
    }
    return sortOrder === "asc" ? aVal - bVal : bVal - aVal;
  });
};

/**
 * 비율 계산 헬퍼
 */
const calculateRates = (customerCount, tmStats, dbClick, adSpend) => {
  const { reservedCount, consultCount, paymentCount, waitingCount } = tmStats;

  // 방문자 수 = 상담 + 결제
  const visitedCount = consultCount + paymentCount;

  // 예약자 수 - 방문 대기자 = 예약 일정이 지난 사람들
  const pastReservedCount = reservedCount - waitingCount;

  return {
    reservation_rate: customerCount > 0
      ? ((reservedCount / customerCount) * 100).toFixed(2)
      : "0.00",
    conversion_rate: dbClick > 0
      ? ((customerCount / dbClick) * 100).toFixed(2)
      : "0.00",
    db_cost: customerCount > 0 ? Math.round(adSpend / customerCount) : 0,
    // 약속이행률 = 방문자 수 / (예약자 수 - 방문 대기자)
    promise_fulfillment_rate: pastReservedCount > 0
      ? ((visitedCount / pastReservedCount) * 100).toFixed(2)
      : "0.00",
    // 상담동의율 = 결제 / (결제 + 상담)
    consult_agreement_rate: visitedCount > 0
      ? ((paymentCount / visitedCount) * 100).toFixed(2)
      : "0.00",
  };
};

// ==================== 데이터 조회 최적화 함수 ====================

/**
 * 기간 내 유니크 설정 ID 조회 (중복 제거)
 * DB, 클릭, 광고비가 하나라도 있는 모든 설정 포함
 */
const getUniqueSettingIds = async (startDate, endDate, hospital_name_id) => {
  const start = toKST(startDate);
  const end = toKST(endDate);

  // hospital_name_id 필터가 있으면 해당 병원의 url_code_setting_id만 먼저 조회
  let hospitalSettingIds = null;
  if (hospital_name_id) {
    const hospitalSettings = await prisma.url_code_setting.findMany({
      where: { hospital_name_id: Number(hospital_name_id) },
      select: { id: true },
    });
    hospitalSettingIds = hospitalSettings.map(s => s.id);
  }

  const [fromCustomerDb, fromMetrics, fromAdSpending] = await Promise.all([
    prisma.customer_db.findMany({
      where: {
        date: { gte: start, lte: getKSTEndOfDay(end) },
        data_status: 1,
        ...(hospitalSettingIds && { url_code_setting_id: { in: hospitalSettingIds } }),
      },
      select: { url_code_setting_id: true },
    }),
    prisma.url_code_metrics.findMany({
      where: {
        endpage_date: {
          gte: start.toISOString().slice(0, 10),
          lte: end.toISOString().slice(0, 10),
        },
        ...(hospitalSettingIds && { url_code_setting_id: { in: hospitalSettingIds } }),
      },
      select: { url_code_setting_id: true },
    }),
    // 광고비가 입력된 설정도 포함
    prisma.ad_spending.findMany({
      where: {
        spend_date: {
          gte: new Date(start.toISOString().slice(0, 10)),
          lte: new Date(end.toISOString().slice(0, 10)),
        },
        ...(hospitalSettingIds && { url_code_setting_id: { in: hospitalSettingIds } }),
      },
      select: { url_code_setting_id: true },
    }),
  ]);


  const uniqueSettingIds = [
    ...new Set([
      ...fromCustomerDb.map((i) => i.url_code_setting_id),
      ...fromMetrics.map((i) => i.url_code_setting_id),
      ...fromAdSpending.map((i) => i.url_code_setting_id),
    ]),
  ];

  const urlSettings = await prisma.url_code_setting.findMany({
    where: {
      id: { in: uniqueSettingIds },
      ...(hospital_name_id && { hospital_name_id: Number(hospital_name_id) }),
    },
    orderBy: { id: "desc" },
    select: {
      id: true,
      ad_title: true,
      advertising_company_id: true,
    },
  });

  return { urlSettings, uniqueSettingIds };
};

/**
 * 클릭 수 데이터 조회 (통합)
 */
const getClickData = async (startDate, endDate, analysisLevel, hospital_name_id) => {
  const start = toKST(startDate);
  const end = toKST(endDate);

  const metrics = await prisma.url_code_metrics.findMany({
    where: {
      endpage_date: {
        gte: start.toISOString().slice(0, 10),
        lte: end.toISOString().slice(0, 10),
      },
    },
    select: {
      url_code_setting_id: true,
      db_click_count: true,
      endpage_date: true,
    },
  });

  if (analysisLevel === "ad_title") {
    const clickMap = {};
    for (const m of metrics) {
      const key = `${m.endpage_date}_${m.url_code_setting_id}`;
      clickMap[key] = (clickMap[key] || 0) + (m.db_click_count ?? 0);
    }
    return clickMap;
  }

  // 매체 기준
  const settingIds = [...new Set(metrics.map((m) => m.url_code_setting_id))];
  const settings = await prisma.url_code_setting.findMany({
    where: {
      id: { in: settingIds },
      ...(hospital_name_id && { hospital_name_id: Number(hospital_name_id) }),
    },
    select: { id: true, advertising_company_id: true },
  });

  const settingToCompany = Object.fromEntries(
    settings.map((s) => [s.id, s.advertising_company_id])
  );

  const clickMap = {};
  for (const m of metrics) {
    const dateKey = new Date(m.endpage_date).toISOString().slice(0, 10);
    const companyId = settingToCompany[m.url_code_setting_id] ?? "기타";
    const key = `${dateKey}_${companyId}`;
    clickMap[key] = (clickMap[key] || 0) + (m.db_click_count ?? 0);
  }

  return clickMap;
};

/**
 * 광고비 데이터 조회 (통합)
 */
const getAdSpendData = async (startDate, endDate, analysisLevel, hospital_name_id) => {
  const start = toKST(startDate);
  const end = toKST(endDate);

  // hospital_name_id 필터가 있으면 해당 병원의 url_code_setting_id만 먼저 조회
  let validSettingIds = null;
  if (hospital_name_id) {
    const hospitalSettings = await prisma.url_code_setting.findMany({
      where: { hospital_name_id: Number(hospital_name_id) },
      select: { id: true },
    });
    validSettingIds = hospitalSettings.map(s => s.id);
  }

  const spendRows = await prisma.ad_spending.findMany({
    where: {
      spend_date: {
        gte: new Date(start.toISOString().slice(0, 10)),
        lte: new Date(end.toISOString().slice(0, 10)),
      },
      ...(validSettingIds && { url_code_setting_id: { in: validSettingIds } }),
    },
    select: {
      spend_date: true,
      url_code_setting_id: true,
      ad_spend: true,
    },
  });

  if (analysisLevel === "ad_title") {
    const map = {};
    for (const row of spendRows) {
      const date = row.spend_date.toISOString().slice(0, 10);
      const key = `${date}_${row.url_code_setting_id}`;
      const spend = typeof row.ad_spend === "string"
        ? Number(row.ad_spend.replace(/[^0-9.]/g, ""))
        : Number(row.ad_spend);
      map[key] = (map[key] || 0) + (isNaN(spend) ? 0 : spend);
    }
    return map;
  }

  // 매체 기준 - 이미 조회한 spendRows의 setting_id만 조회
  const settingIdsInSpend = [...new Set(spendRows.map(row => row.url_code_setting_id))];
  const settings = await prisma.url_code_setting.findMany({
    where: {
      id: { in: settingIdsInSpend },
    },
    select: { id: true, advertising_company_id: true },
  });

  const settingToCompany = Object.fromEntries(
    settings.map((s) => [s.id, s.advertising_company_id || "기타"])
  );

  const map = {};
  for (const row of spendRows) {
    const companyId = settingToCompany[row.url_code_setting_id] || "기타";
    const date = row.spend_date.toISOString().slice(0, 10);
    const key = `${date}_${companyId}`;
    const spend = Number(row.ad_spend);
    map[key] = (map[key] || 0) + spend;
  }

  return map;
};

/**
 * TM 통계 조회 (Phase 3.1: 단일 쿼리로 최적화)
 */
const getTmStats = async (customerIds) => {
  if (!customerIds.length) {
    return { reservedCount: 0, consultCount: 0, paymentCount: 0, waitingCount: 0 };
  }

  const now = new Date();

  // Phase 3.1: 4개의 count 쿼리 대신 한 번의 findMany로 모든 데이터 조회 후 메모리에서 집계
  const tmRecords = await prisma.tm.findMany({
    where: {
      customer_id: { in: customerIds },
    },
    select: {
      call_history: true,
      visit_status: true,
      reservation_date: true,
    },
  });

  // 메모리에서 조건별 카운트 (단일 루프로 모든 카운트 계산)
  let reservedCount = 0;
  let consultCount = 0;
  let paymentCount = 0;
  let waitingCount = 0;

  for (const record of tmRecords) {
    // 예약한 사람 (예약, 재예약)
    if (record.call_history === "예약" || record.call_history === "재예약") {
      reservedCount++;

      // 방문 대기자 (예약일자가 아직 안 지난 사람)
      if (record.reservation_date && record.reservation_date > now) {
        waitingCount++;
      }
    }

    // 상담한 사람
    if (record.visit_status === "상담") {
      consultCount++;
    }

    // 결제한 사람
    if (record.visit_status === "결제") {
      paymentCount++;
    }
  }

  return { reservedCount, consultCount, paymentCount, waitingCount };
};

// ==================== 메인 리포트 함수들 ====================

/**
 * 전체 기간 리포트 조회
 */
const fetchTotalReport = async (params) => {
  const { startDate, endDate, hospital_name_id, analysisLevel, sortField, sortOrder, page, limit } = params;

  // 1. 계산식: 기본 데이터 조회
  const { urlSettings } = await getUniqueSettingIds(startDate, endDate, hospital_name_id);

  // 2. 호출: 클릭 및 광고비 데이터 병렬 조회
  const [clickMap, adSpendMap] = await Promise.all([
    getClickData(startDate, endDate, analysisLevel, hospital_name_id),
    getAdSpendData(startDate, endDate, analysisLevel, hospital_name_id),
  ]);

  const start = toKST(startDate);
  const end = toKST(endDate);

  if (analysisLevel === "ad_title") {
    // 광고제목 기준 처리
    // 메모리 안정성: 100개씩 배치 처리
    const fullData = await processBatch(urlSettings, async (setting) => {
      const whereCondition = {
        url_code_setting_id: setting.id,
        data_status: 1,
        date: { gte: start, lte: getKSTEndOfDay(end) },
      };

      const [customerCount, customerList] = await Promise.all([
        prisma.customer_db.count({ where: whereCondition }),
        prisma.customer_db.findMany({
          where: whereCondition,
          select: { id: true },
        }),
      ]);

      const customerIds = customerList.map((c) => c.id);

      const tmStats = await getTmStats(customerIds);
      const companyInfo = setting.advertising_company_id
        ? await prisma.advertising_company.findUnique({
            where: { id: setting.advertising_company_id },
            select: { name: true },
          })
        : { name: null };

      // 날짜별 데이터를 합산 (clickMap과 adSpendMap은 "날짜_설정ID" 형식의 키 사용)
      let dbClick = 0;
      let adSpend = 0;

      // clickMap과 adSpendMap의 모든 키를 순회하며 해당 설정 ID의 데이터 합산
      for (const key in clickMap) {
        if (key.endsWith(`_${setting.id}`)) {
          dbClick += clickMap[key];
        }
      }

      for (const key in adSpendMap) {
        if (key.endsWith(`_${setting.id}`)) {
          adSpend += adSpendMap[key];
        }
      }

      const rates = calculateRates(customerCount, tmStats, dbClick, adSpend);

      return {
        date: `${start.toISOString().slice(0, 10)} ~ ${end.toISOString().slice(0, 10)}`,
        url_code_setting_id: setting.id,
        ad_title: setting.ad_title,
        advertising_company_name: companyInfo?.name || null,
        customer_count: customerCount,
        db_click_count: dbClick,
        total_ad_spend: adSpend,
        ...rates,
      };
    }, 100);

    applySorting(fullData, sortField, sortOrder);
    const paginatedData = fullData.slice((page - 1) * limit, page * limit);
    return { total: fullData.length, page, limit, data: paginatedData };
  }

  // 매체 기준 처리
  const grouped = {};
  for (const setting of urlSettings) {
    const companyId = setting.advertising_company_id || "기타";
    if (!grouped[companyId]) {
      grouped[companyId] = { advertising_company_id: companyId, url_code_setting_ids: [] };
    }
    grouped[companyId].url_code_setting_ids.push(setting.id);
  }

  const allGrouped = Object.values(grouped);
  const total = allGrouped.length;
  const paginated = allGrouped.slice((page - 1) * limit, page * limit);

  // 먼저 회사 이름 조회
  const companyNames = await prisma.advertising_company.findMany({
    where: {
      id: {
        in: Object.keys(grouped)
          .filter((id) => id !== "기타")
          .map(Number),
      },
    },
    select: { id: true, name: true },
  });

  // 회사 이름 조회 후 데이터 처리
  const data = await Promise.all(
    paginated.map(async (group) => {
      const ids = group.url_code_setting_ids;
      // Phase 1.2: DB 레벨 집계 사용
      const whereCondition = {
        url_code_setting_id: { in: ids },
        data_status: 1,
        date: { gte: start, lte: getKSTEndOfDay(end) },
      };

      const [customerCount, customerList] = await Promise.all([
        prisma.customer_db.count({ where: whereCondition }),
        prisma.customer_db.findMany({
          where: whereCondition,
          select: { id: true },
        }),
      ]);

      const customerIds = customerList.map((c) => c.id);
      const tmStats = await getTmStats(customerIds);

      // 날짜별 데이터를 합산 (clickMap과 adSpendMap은 "날짜_회사ID" 형식의 키 사용)
      let dbClick = 0;
      let adSpend = 0;

      // clickMap과 adSpendMap의 모든 키를 순회하며 해당 회사 ID의 데이터 합산
      for (const key in clickMap) {
        if (key.endsWith(`_${group.advertising_company_id}`)) {
          dbClick += clickMap[key];
        }
      }

      for (const key in adSpendMap) {
        if (key.endsWith(`_${group.advertising_company_id}`)) {
          adSpend += adSpendMap[key];
        }
      }

      const rates = calculateRates(customerCount, tmStats, dbClick, adSpend);

      return {
        date: `${start.toISOString().slice(0, 10)} ~ ${end.toISOString().slice(0, 10)}`,
        advertising_company_name: companyNames.find((c) => c.id === Number(group.advertising_company_id))?.name || "기타",
        customer_count: customerCount,
        db_click_count: dbClick,
        total_ad_spend: adSpend,
        ...rates,
      };
    })
  );

  applySorting(data, sortField, sortOrder);
  return { total, page, limit, data };
};

/**
 * 일별 리포트 조회
 */
const fetchDailyReport = async (params) => {
  const { startDate, endDate, hospital_name_id, analysisLevel, sortField, sortOrder, page = 1, limit = 10 } = params;

  // 1. 계산식: 날짜 리스트 생성
  const start = toKST(startDate);
  const end = toKST(endDate);
  const dateList = [];
  let current = new Date(start);
  while (current <= end) {
    dateList.push(current.toISOString().slice(0, 10));
    current.setDate(current.getDate() + 1);
  }

  // 2. 호출: 기본 데이터 및 매핑 데이터 병렬 조회
  // Phase 1.3: 중복 쿼리 제거 - getUniqueSettingIds 한 번만 호출
  const { urlSettings } = await getUniqueSettingIds(startDate, endDate, hospital_name_id);

  const companyIds = [...new Set(
    urlSettings.map((s) => s.advertising_company_id).filter(Boolean)
  )];

  const [clickMap, adSpendMap, companyData] = await Promise.all([
    getClickData(startDate, endDate, analysisLevel, hospital_name_id),
    getAdSpendData(startDate, endDate, analysisLevel, hospital_name_id),
    companyIds.length
      ? prisma.advertising_company.findMany({
          where: { id: { in: companyIds } },
          select: { id: true, name: true },
        })
      : Promise.resolve([]),
  ]);

  const companyMap = Object.fromEntries(companyData.map((c) => [c.id, c.name]));

  // 3. 계산식: 날짜별 데이터 수집 (메모리 안정성: 100개씩 배치 처리)
  const data = [];
  for (const dateStr of dateList) {
    if (analysisLevel === "ad_title") {
      const list = await processBatch(urlSettings, async (setting) => {
        const whereCondition = {
          url_code_setting_id: setting.id,
          date: {
            gte: toKST(`${dateStr}T00:00:00`),
            lte: toKST(`${dateStr}T23:59:59`),
          },
          data_status: 1,
        };

        const [customerCount, customerList] = await Promise.all([
          prisma.customer_db.count({ where: whereCondition }),
          prisma.customer_db.findMany({
            where: whereCondition,
            select: { id: true },
          }),
        ]);

        const customerIds = customerList.map((c) => c.id);
        const tmStats = await getTmStats(customerIds);

        const key = `${dateStr}_${setting.id}`;
        const dbClick = clickMap[key] || 0;
        const adSpend = adSpendMap[key] || 0;
        const rates = calculateRates(customerCount, tmStats, dbClick, adSpend);

        return {
          url_code_setting_id: setting.id,
          ad_title: setting.ad_title,
          advertising_company_name: companyMap[setting.advertising_company_id] || null,
          customer_count: customerCount,
          db_click_count: dbClick,
          total_ad_spend: adSpend,
          ...rates,
        };
      }, 100);
      data.push({ date: dateStr, list });
      continue;
    }

    // 매체 기준
    const grouped = {};
    for (const setting of urlSettings) {
      const companyId = setting.advertising_company_id || "기타";
      if (!grouped[companyId]) grouped[companyId] = [];
      grouped[companyId].push(setting.id);
    }

    const groupedEntries = Object.entries(grouped);
    const list = await processBatch(groupedEntries, async ([companyId, ids]) => {
      const whereCondition = {
        url_code_setting_id: { in: ids },
        date: {
          gte: toKST(`${dateStr}T00:00:00`),
          lte: toKST(`${dateStr}T23:59:59`),
        },
        data_status: 1,
      };

      const [customerCount, customerList] = await Promise.all([
        prisma.customer_db.count({ where: whereCondition }),
        prisma.customer_db.findMany({
          where: whereCondition,
          select: { id: true },
        }),
      ]);

      const customerIds = customerList.map((c) => c.id);
      const key = `${dateStr}_${companyId}`;
      const dbClick = clickMap[key] || 0;
      const adSpend = adSpendMap[key] || 0;

      // DB, 클릭, 광고비가 모두 0인 경우만 제외
      if (!customerCount && dbClick === 0 && adSpend === 0) return null;

      const tmStats = await getTmStats(customerIds);
      const rates = calculateRates(customerCount, tmStats, dbClick, adSpend);

      return {
        advertising_company_name: companyMap[Number(companyId)] || "기타",
        customer_count: customerCount,
        db_click_count: dbClick,
        total_ad_spend: adSpend,
        ...rates,
      };
    }, 100);

    data.push({ date: dateStr, list: list.filter(Boolean) });
  }

  const flatData = data
    .flatMap((d) => d.list.map((item) => ({ ...item, date: d.date })))
    .sort((a, b) => {
      if (sortField && sortOrder) {
        const aVal = isNaN(a[sortField]) ? a[sortField] : Number(a[sortField]);
        const bVal = isNaN(b[sortField]) ? b[sortField] : Number(b[sortField]);

        if (typeof aVal === "string" && typeof bVal === "string") {
          return sortOrder === "asc" ? aVal.localeCompare(bVal) : bVal.localeCompare(aVal);
        }
        return sortOrder === "asc" ? aVal - bVal : bVal - aVal;
      }
      return new Date(b.date) - new Date(a.date);
    });

  const total = flatData.length;
  const paginatedData = flatData.slice((page - 1) * limit, page * limit);

  return { total, page, limit, data: paginatedData };
};

/**
 * 시간별 리포트 조회
 */
const fetchHourlyReport = async (params) => {
  const { startDate, endDate, hospital_name_id, sortField, sortOrder, page, limit } = params;

  const start = toKST(startDate);
  const end = toKST(endDate);
  const tempEnd = new Date(new Date(endDate).getTime() + 24 * 60 * 60 * 1000);
  const Cuend = toKST(`${tempEnd.toISOString().slice(0, 10)}T23:59:59`);

  // 1. 계산식: 유니크 설정 ID 및 병원 필터 적용
  const { uniqueSettingIds } = await getUniqueSettingIds(startDate, endDate, hospital_name_id);

  const hospitalSettingIds = hospital_name_id
    ? (await prisma.url_code_setting.findMany({
        where: { hospital_name_id: Number(hospital_name_id) },
        select: { id: true },
      })).map((s) => s.id)
    : null;

  const filteredSettingIds = uniqueSettingIds.filter((id) =>
    hospitalSettingIds ? hospitalSettingIds.includes(id) : true
  );

  // 2. 호출: 고객 레코드 및 설정 정보 병렬 조회
  const [customerRecords, settings] = await Promise.all([
    prisma.customer_db.findMany({
      where: {
        date: { gte: start, lte: Cuend },
        data_status: 1,
        url_code_setting_id: { in: filteredSettingIds },
      },
      select: { date: true, url_code_setting_id: true },
    }),
    prisma.url_code_setting.findMany({
      where: { id: { in: filteredSettingIds } },
      select: { id: true, advertising_company_id: true },
    }),
  ]);

  const companyIdSet = [...new Set(settings.map((s) => s.advertising_company_id).filter(Boolean))];
  const companies = await prisma.advertising_company.findMany({
    where: { id: { in: companyIdSet } },
    select: { id: true, name: true },
  });

  // 3. 계산식: 매핑 및 시간별 집계
  const companyMap = Object.fromEntries(companies.map((c) => [c.id, c.name]));
  const settingMap = Object.fromEntries(settings.map((s) => [s.id, s.advertising_company_id]));

  const hourlyCompanyMap = {};
  for (let hour = 0; hour < 24; hour++) {
    hourlyCompanyMap[hour] = {};
  }

  for (const record of customerRecords) {
    const hour = toKST(record.date).getHours();
    const companyId = settingMap[record.url_code_setting_id] ?? "기타";
    if (!hourlyCompanyMap[hour][companyId]) {
      hourlyCompanyMap[hour][companyId] = 0;
    }
    hourlyCompanyMap[hour][companyId] += 1;
  }

  const flatData = [];
  for (let hour = 0; hour < 24; hour++) {
    const hourStr = hour.toString().padStart(2, "0");
    const label = `${hourStr}:00 ~ ${hourStr}:59`;

    for (const companyId of companyIdSet) {
      const companyName = companyMap[Number(companyId)] || "기타";
      const count = hourlyCompanyMap[hour][companyId] || 0;

      flatData.push({
        hour,
        date: label,
        advertising_company_name: companyName,
        customer_count: count,
      });
    }
  }

  const fieldMap = {
    date: "hour",
    media: "advertising_company_name",
    customer_count: "customer_count",
  };

  flatData.sort((a, b) => {
    if (sortField && sortOrder) {
      const mappedField = fieldMap[sortField] || sortField;
      const aVal = isNaN(a[mappedField]) ? a[mappedField] : Number(a[mappedField]);
      const bVal = isNaN(b[mappedField]) ? b[mappedField] : Number(b[mappedField]);

      if (typeof aVal === "string" && typeof bVal === "string") {
        return sortOrder === "asc" ? aVal.localeCompare(bVal) : bVal.localeCompare(aVal);
      }
      return sortOrder === "asc" ? aVal - bVal : bVal - aVal;
    }
    return a.hour - b.hour;
  });

  const paginatedData = flatData.slice((page - 1) * limit, page * limit);
  return { total: flatData.length, data: paginatedData };
};

/**
 * 요약 리포트 조회 (공통)
 */
const getSummaryReport = async ({ startDate, endDate, hospital_name_id }) => {
  const start = toKST(startDate);
  const end = toKST(endDate);
  const customerEnd = getKSTEndOfDay(endDate);

  // 1. hospital_name_id 필터가 있으면 해당 병원의 url_code_setting_id 조회
  let hospitalSettingIds = null;
  if (hospital_name_id) {
    const hospitalSettings = await prisma.url_code_setting.findMany({
      where: { hospital_name_id: Number(hospital_name_id) },
      select: { id: true },
    });
    hospitalSettingIds = hospitalSettings.map(s => s.id);
  }

  // 2. 호출: 고객 데이터 조회
  const customers = await prisma.customer_db.findMany({
    where: {
      date: { gte: start, lte: customerEnd },
      data_status: 1,
      ...(hospitalSettingIds && { url_code_setting_id: { in: hospitalSettingIds } }),
    },
    select: { id: true },
  });

  const customerIds = customers.map((c) => c.id);

  // 3. 호출: 병렬로 집계 데이터 조회
  // Phase 3.1: getTmStats 함수를 사용하여 TM 통계를 단일 쿼리로 최적화
  const [clickSum, adSpendSum, tmStats] = await Promise.all([
    prisma.url_code_metrics.aggregate({
      _sum: { db_click_count: true },
      where: {
        ...(hospitalSettingIds && { url_code_setting_id: { in: hospitalSettingIds } }),
        endpage_date: {
          gte: start.toISOString().slice(0, 10),
          lte: end.toISOString().slice(0, 10),
        },
      },
    }),
    prisma.ad_spending.aggregate({
      _sum: { ad_spend: true },
      where: {
        ...(hospitalSettingIds && { url_code_setting_id: { in: hospitalSettingIds } }),
        spend_date: {
          gte: new Date(start.toISOString().slice(0, 10)),
          lte: new Date(end.toISOString().slice(0, 10)),
        },
      },
    }),
    getTmStats(customerIds), // Phase 3.1: 4개의 count를 1개의 findMany로 통합
  ]);

  const { reservedCount, consultCount, paymentCount, waitingCount } = tmStats;

  // 4. 계산식: 최종 결과 계산
  const customerCount = customers.length;
  const dbClick = clickSum._sum.db_click_count || 0;
  const adSpend = adSpendSum._sum.ad_spend || 0;

  // 방문자 수 = 상담 + 결제
  const visitedCount = consultCount + paymentCount;

  // 예약자 수 - 방문 대기자 = 예약 일정이 지난 사람들
  const pastReservedCount = reservedCount - waitingCount;

  const reservationRate = customerCount > 0 ? Number(((reservedCount / customerCount) * 100).toFixed(2)) : 0;
  // 약속이행률 = 방문자 수 / (예약자 수 - 방문 대기자)
  const promiseFulfillmentRate = pastReservedCount > 0 ? Number(((visitedCount / pastReservedCount) * 100).toFixed(2)) : 0;
  // 상담동의율 = 결제 / (결제 + 상담)
  const consultAgreementRate = visitedCount > 0 ? Number(((paymentCount / visitedCount) * 100).toFixed(2)) : 0;

  return {
    total_ad_spend: adSpend,
    total_customer_count: customerCount,
    total_db_click_count: dbClick,
    conversion_rate: dbClick > 0 ? Number(((customerCount / dbClick) * 100).toFixed(2)) : 0,
    db_cost: customerCount > 0 ? Math.round(adSpend / customerCount) : 0,
    reservation_rate: reservationRate,
    promise_fulfillment_rate: promiseFulfillmentRate,
    consult_agreement_rate: consultAgreementRate,
  };
};

// ==================== CONTROLLER FUNCTIONS ====================

/**
 * 성과 리포트 조회
 */
const getPerformanceReport = async (req, res) => {
  log('API 호출: POST /performance-report', req.userId);
  try {
    // 1. 계산식: 요청 파라미터 검증 및 파싱
    const {
      hospital_name_id,
      startDate,
      endDate,
      dateUnit,
      analysisLevel,
      sortField,
      sortOrder,
      page = 1,
      limit = 10,
    } = req.body;

    if (!startDate || !endDate || !dateUnit) {
      return res.status(400).json({
        success: false,
        data: null,
        msg: "필수 파라미터 누락: startDate, endDate, dateUnit",
      });
    }

    // 2. 호출: dateUnit에 따른 리포트 조회
    let result;
    const params = {
      hospital_name_id,
      startDate,
      endDate,
      analysisLevel,
      sortField,
      sortOrder,
      page: Number(page),
      limit: Number(limit),
    };

    switch (dateUnit) {
      case "all":
        result = await fetchTotalReport(params);
        break;
      case "day":
        result = await fetchDailyReport(params);
        break;
      case "hour":
        result = await fetchHourlyReport(params);
        break;
      default:
        return res.status(400).json({
          success: false,
          data: null,
          msg: "유효하지 않은 dateUnit 값입니다.",
        });
    }

    // 3. 계산식: 요약 리포트 조회 및 응답 구성
    const summary = await getSummaryReport({
      startDate,
      endDate,
      hospital_name_id,
    });

    return res.status(200).json({
      success: true,
      data: {
        ...result,
        summary,
      },
      msg: "성과 리포트를 성공적으로 조회했습니다.",
    });
  } catch (error) {
    console.error("성과 리포트 조회 오류:", error);
    return res.status(500).json({
      success: false,
      data: null,
      msg: "성과 리포트 조회 중 오류가 발생했습니다.",
    });
  }
};

/**
 * 성과 리포트 엑셀 다운로드
 */
const getPerformanceReportExcel = async (req, res) => {
  log('API 호출: POST /performance-report/excel', req.userId);
  try {
    // 1. 계산식: 요청 파라미터 검증 및 파싱
    const {
      hospital_name_id,
      startDate,
      endDate,
      dateUnit,
      analysisLevel,
      sortField,
      sortOrder,
    } = req.body;

    if (!startDate || !endDate || !dateUnit) {
      return res.status(400).json({
        success: false,
        data: null,
        msg: "필수 파라미터 누락: startDate, endDate, dateUnit",
      });
    }

    // 2. 호출: 엑셀용 데이터는 페이지네이션 없이 전체 조회
    let result;
    const params = {
      hospital_name_id,
      startDate,
      endDate,
      analysisLevel,
      sortField,
      sortOrder,
      page: 1,
      limit: 99999, // 전체 데이터 조회
    };

    switch (dateUnit) {
      case "all":
        result = await fetchTotalReport(params);
        break;
      case "day":
        result = await fetchDailyReport(params);
        break;
      case "hour":
        result = await fetchHourlyReport(params);
        break;
      default:
        return res.status(400).json({
          success: false,
          data: null,
          msg: "유효하지 않은 dateUnit 값입니다.",
        });
    }

    // 3. 계산식: 요약 리포트 조회 및 응답 구성
    const summary = await getSummaryReport({
      startDate,
      endDate,
      hospital_name_id,
    });

    return res.status(200).json({
      success: true,
      data: {
        ...result,
        summary,
      },
      msg: "성과 리포트 엑셀 데이터를 성공적으로 조회했습니다.",
    });
  } catch (error) {
    console.error("성과 리포트 엑셀 조회 오류:", error);
    return res.status(500).json({
      success: false,
      data: null,
      msg: "성과 리포트 엑셀 조회 중 오류가 발생했습니다.",
    });
  }
};

/**
 * 병원 목록 조회
 */
const getHospitals = async (req, res) => {
  try {
    // 1. 계산식: 파라미터 검증 (없음)

    // 2. 호출: status가 1인 병원만 조회 (id DESC 정렬)
    const hospitals = await prisma.hospital_name.findMany({
      where: { status: 1 },
      orderBy: { id: "desc" },
      select: {
        id: true,
        name: true,
        status: true,
        hospital_code: true,
        public_name: true,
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

/**
 * 전화 클릭 통계 조회 (daily_call_count 테이블 기반)
 * - 매체별 합계
 * - 코드별 갯수 (광고제목, 매체, 이벤트명 포함)
 * - 랜딩번호별 합계
 */
const getCallClickStats = async (req, res) => {
  try {
    const { hospital_name_id, startDate, endDate, page = 1, limit = 20 } = req.query;
    const pageNum = Number(page);
    const limitNum = Number(limit);

    // 날짜 조건 설정 (endDate는 해당 날짜의 끝까지 포함)
    const dateCondition = {};
    if (startDate && endDate) {
      const startDateObj = new Date(startDate);
      const endDateObj = new Date(endDate);
      // endDate를 다음 날 00:00:00으로 설정하여 해당 날짜 전체 포함
      endDateObj.setDate(endDateObj.getDate() + 1);

      dateCondition.click_date = {
        gte: startDateObj,
        lt: endDateObj,
      };
    }

    // 1. daily_call_count에서 url_code_setting_id별 클릭 합계 조회
    const dailyCallCounts = await prisma.daily_call_count.groupBy({
      by: ['url_code_setting_id'],
      where: dateCondition,
      _sum: {
        click_count: true,
      },
    });

    // url_code_setting_id 목록 추출
    const settingIds = dailyCallCounts.map(d => d.url_code_setting_id);

    if (settingIds.length === 0) {
      return res.status(200).json({
        success: true,
        data: {
          total: 0,
          byMedia: [],
          byCode: [],
          byLandingNumber: [],
          byDate: [],
        },
        msg: "해당 기간에 데이터가 없습니다.",
      });
    }

    // 2. url_code_setting 정보 조회 (hospital_name_id 필터 포함)
    const whereCondition = {
      id: { in: settingIds },
      ...(hospital_name_id && { hospital_name_id: Number(hospital_name_id) }),
    };

    const urlSettings = await prisma.url_code_setting.findMany({
      where: whereCondition,
      select: {
        id: true,
        url_code: true,
        ad_title: true,
        ad_number: true,
        advertising_company_id: true,
        event_name_id: true,
        created_at: true,
      },
      orderBy: {
        created_at: 'desc',
      },
    });

    // 클릭 수 맵 생성 (url_code_setting_id -> click_count)
    const clickCountMap = Object.fromEntries(
      dailyCallCounts.map(d => [d.url_code_setting_id, d._sum.click_count || 0])
    );

    // hospital_name_id 필터 적용된 설정만 남기기
    const filteredSettings = urlSettings.filter(s => clickCountMap[s.id] > 0);

    // 3. 매체 정보 조회
    const companyIds = [...new Set(filteredSettings.map(s => s.advertising_company_id).filter(Boolean))]
      .map(id => Number(id))
      .filter(id => !isNaN(id) && id > 0);
    const companies = companyIds.length > 0
      ? await prisma.advertising_company.findMany({
          where: { id: { in: companyIds } },
          select: { id: true, name: true },
        })
      : [];
    const companyMap = Object.fromEntries(companies.map(c => [c.id, c.name]));

    // 4. 이벤트명 정보 조회
    const eventIds = [...new Set(filteredSettings.map(s => s.event_name_id).filter(Boolean))]
      .map(id => Number(id))
      .filter(id => !isNaN(id) && id > 0);
    const events = eventIds.length > 0
      ? await prisma.event_name.findMany({
          where: { id: { in: eventIds } },
          select: { id: true, name: true },
        })
      : [];
    const eventMap = Object.fromEntries(events.map(e => [e.id, e.name]));

    // 5. 매체별 합계 계산
    const byMedia = {};
    for (const setting of filteredSettings) {
      const companyName = companyMap[setting.advertising_company_id] || "기타";
      if (!byMedia[companyName]) {
        byMedia[companyName] = 0;
      }
      byMedia[companyName] += clickCountMap[setting.id] || 0;
    }
    const byMediaArray = Object.entries(byMedia)
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count);

    // 6. 코드별 갯수 (광고제목, 매체, 이벤트명 포함) - created_at 최신순 정렬
    const byCodeAll = filteredSettings
      .map(setting => ({
        id: setting.id,
        url_code: setting.url_code,
        ad_title: setting.ad_title,
        ad_number: setting.ad_number,
        media: companyMap[setting.advertising_company_id] || "기타",
        event_name: eventMap[Number(setting.event_name_id)] || "-",
        count: clickCountMap[setting.id] || 0,
        created_at: setting.created_at,
      }))
      .filter(item => item.count > 0)
      .sort((a, b) => new Date(b.created_at) - new Date(a.created_at));

    // 페이지네이션 적용
    const byCodeTotal = byCodeAll.length;
    const byCodeTotalPages = Math.ceil(byCodeTotal / limitNum);
    const byCode = byCodeAll.slice((pageNum - 1) * limitNum, pageNum * limitNum);

    // 7. 랜딩번호별 합계 계산
    const byLandingNumber = {};
    for (const setting of filteredSettings) {
      const adNumber = setting.ad_number || "기타";
      if (!byLandingNumber[adNumber]) {
        byLandingNumber[adNumber] = 0;
      }
      byLandingNumber[adNumber] += clickCountMap[setting.id] || 0;
    }
    const byLandingNumberArray = Object.entries(byLandingNumber)
      .map(([ad_number, count]) => ({ ad_number, count }))
      .sort((a, b) => b.count - a.count);

    // 8. 전체 합계
    const totalCount = filteredSettings.reduce((sum, s) => sum + (clickCountMap[s.id] || 0), 0);

    // 9. 일별 데이터 조회 (hospital_name_id 필터 적용)
    const filteredSettingIds = filteredSettings.map(s => s.id);
    const dailyData = await prisma.daily_call_count.groupBy({
      by: ['click_date'],
      where: {
        ...dateCondition,
        url_code_setting_id: { in: filteredSettingIds },
      },
      _sum: {
        click_count: true,
      },
      orderBy: {
        click_date: 'asc',
      },
    });

    const byDate = dailyData.map(d => ({
      date: d.click_date.toISOString().split('T')[0],
      count: d._sum.click_count || 0,
    }));

    return res.status(200).json({
      success: true,
      data: {
        total: totalCount,
        byMedia: byMediaArray,
        byCode,
        byCodePagination: {
          total: byCodeTotal,
          totalPages: byCodeTotalPages,
          currentPage: pageNum,
          limit: limitNum,
        },
        byLandingNumber: byLandingNumberArray,
        byDate,
      },
      msg: "전화 클릭 통계를 성공적으로 조회했습니다.",
    });
  } catch (error) {
    console.error("전화 클릭 통계 조회 오류:", error);
    return res.status(500).json({
      success: false,
      data: null,
      msg: "전화 클릭 통계 조회 중 오류가 발생했습니다.",
    });
  }
};

/**
 * 인콜 클릭 시간대별 통계 조회 (incall_click_logs 테이블 기반)
 * - groupBy: "media" 또는 "code"
 * - 0~23시 시간대별 클릭 집계
 */
const getHourlyClickStats = async (req, res) => {
  try {
    const { hospital_name_id, startDate, endDate, groupBy = "code" } = req.query;

    // 날짜 조건 설정
    let dateConditionSQL = "";
    if (startDate && endDate) {
      dateConditionSQL = `AND icl.clicked_at >= '${startDate}' AND icl.clicked_at < DATE_ADD('${endDate}', INTERVAL 1 DAY)`;
    }

    // 병원 조건
    let hospitalConditionSQL = "";
    if (hospital_name_id) {
      hospitalConditionSQL = `AND ucs.hospital_name_id = ${Number(hospital_name_id)}`;
    }

    if (groupBy === "media") {
      // 매체별 시간대 집계
      const result = await prisma.$queryRawUnsafe(`
        SELECT
          COALESCE(ac.name, '기타') as media,
          HOUR(icl.clicked_at) as hour,
          COUNT(*) as count
        FROM incall_click_logs icl
        JOIN url_code_setting ucs ON icl.url_code_setting_id = ucs.id
        LEFT JOIN advertising_company ac ON ucs.advertising_company_id = ac.id
        WHERE 1=1 ${dateConditionSQL} ${hospitalConditionSQL}
        GROUP BY ac.name, HOUR(icl.clicked_at)
        ORDER BY ac.name, hour
      `);

      // 매체별로 그룹화하여 시간대별 데이터 정리
      const mediaMap = {};
      for (const row of result) {
        const media = row.media || '기타';
        if (!mediaMap[media]) {
          mediaMap[media] = { media, hourly: {}, total: 0 };
          for (let i = 0; i < 24; i++) {
            mediaMap[media].hourly[i] = 0;
          }
        }
        mediaMap[media].hourly[Number(row.hour)] = Number(row.count);
        mediaMap[media].total += Number(row.count);
      }

      const data = Object.values(mediaMap).sort((a, b) => b.total - a.total);

      return res.status(200).json({
        success: true,
        data,
        msg: "매체별 시간대 통계를 성공적으로 조회했습니다.",
      });

    } else {
      // 코드별 시간대 집계
      const result = await prisma.$queryRawUnsafe(`
        SELECT
          ucs.id,
          ucs.url_code,
          ucs.ad_title,
          COALESCE(hn.name, '-') as hospital_name,
          COALESCE(ac.name, '기타') as media,
          ucs.event_name_id,
          HOUR(icl.clicked_at) as hour,
          COUNT(*) as count
        FROM incall_click_logs icl
        JOIN url_code_setting ucs ON icl.url_code_setting_id = ucs.id
        LEFT JOIN advertising_company ac ON ucs.advertising_company_id = ac.id
        LEFT JOIN hospital_name hn ON ucs.hospital_name_id = hn.id
        WHERE 1=1 ${dateConditionSQL} ${hospitalConditionSQL}
        GROUP BY ucs.id, ucs.url_code, ucs.ad_title, hn.name, ac.name, ucs.event_name_id, HOUR(icl.clicked_at)
        ORDER BY ucs.id, hour
      `);

      // 이벤트명 조회
      const eventIds = [...new Set(result.map(r => r.event_name_id).filter(Boolean))]
        .map(id => Number(id))
        .filter(id => !isNaN(id) && id > 0);
      const events = eventIds.length > 0
        ? await prisma.event_name.findMany({
            where: { id: { in: eventIds } },
            select: { id: true, name: true },
          })
        : [];
      const eventMap = Object.fromEntries(events.map(e => [e.id, e.name]));

      // 코드별로 그룹화하여 시간대별 데이터 정리
      const codeMap = {};
      for (const row of result) {
        const id = row.id;
        if (!codeMap[id]) {
          codeMap[id] = {
            url_code: row.url_code,
            ad_title: row.ad_title,
            hospital_name: row.hospital_name,
            media: row.media,
            event_name: eventMap[Number(row.event_name_id)] || '-',
            hourly: {},
            total: 0,
          };
          for (let i = 0; i < 24; i++) {
            codeMap[id].hourly[i] = 0;
          }
        }
        codeMap[id].hourly[Number(row.hour)] = Number(row.count);
        codeMap[id].total += Number(row.count);
      }

      const data = Object.values(codeMap).sort((a, b) => b.total - a.total);

      return res.status(200).json({
        success: true,
        data,
        msg: "코드별 시간대 통계를 성공적으로 조회했습니다.",
      });
    }

  } catch (error) {
    console.error("시간대별 클릭 통계 조회 오류:", error);
    return res.status(500).json({
      success: false,
      data: null,
      msg: "시간대별 클릭 통계 조회 중 오류가 발생했습니다.",
    });
  }
};

module.exports = {
  getPerformanceReport,
  getPerformanceReportExcel,
  getHospitals,
  getCallClickStats,
  getHourlyClickStats,
};