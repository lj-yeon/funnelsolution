const prisma = require("../../../lib/prisma");


// ==================== 공통 유틸리티 함수들 ====================

/**
 * 한국 시간 기준 오늘 마감 시간 계산
 */
function getTodayEndTimeKST() {
  const today = new Date()
    .toLocaleString("sv-SE", { timeZone: "Asia/Seoul" })
    .slice(0, 10);
  return `${today}T23:59:59.999+09:00`;
}

/**
 * 매체 ID 파싱 및 검증
 */
function parseMediaIds(mediaString) {
  return (mediaString ? mediaString.split(",") : [])
    .map((x) => Number(x))
    .filter((n) => Number.isInteger(n) && n > 0);
}

// ==================== 헬퍼 함수들 (기존 모델 로직) ====================

async function getTmStats({
  hospital_name_id,
  startDate,
  endDate,
  date_field, // 1: customer_db.date 기준, 2: tm.payment_date 기준
  cohort,
}) {
  const start = `${startDate}T00:00:00.000Z`;
  const end = `${endDate}T23:59:59.999Z`;

  let targetTms = [];
  let customerIdList = [];

  // 2) 이번 기수 데이터 조회
  if (date_field === 1) {
    // customer_db.date 기준
    const customerIds = await prisma.customer_db.findMany({
      where: {
        date: {
          gte: start,
          lte: end,
        },
        data_status: 1,
        url_code_setting_customer_db_url_code_setting_idTourl_code_setting: {
          hospital_name_id,
        },
      },
      select: {
        id: true,
      },
    });

    customerIdList = customerIds.map((c) => c.id);

    targetTms = await prisma.tm.findMany({
      where: {
        customer_id: {
          in: customerIdList,
        },
      },
    });
  } else if (date_field === 2) {
    // 방문일 기준: 예약일만 기준으로 데이터 조회
    const tms = await prisma.tm.findMany({
      where: {
        reservation_date: {
          gte: start,
          lte: end,
        },
      },
      include: {
        customer_db: {
          include: {
            // 실제 관계 필드명
            url_code_setting_customer_db_url_code_setting_idTourl_code_setting: true,
          },
        },
      },
    });

    const filteredTms = tms.filter(
      (tm) =>
        tm.customer_db?.data_status === 1 &&
        tm.customer_db
          ?.url_code_setting_customer_db_url_code_setting_idTourl_code_setting
          ?.hospital_name_id === hospital_name_id
    );

    targetTms = filteredTms;

    customerIdList = [
      ...new Set(
        filteredTms.map((tm) => tm.customer_id).filter((id) => id !== null)
      ),
    ];
  }

  // 3) 이번 기수 집계
  let total_payment = 0;
  let reservation_count = 0;
  let again_count = 0;
  let consult_count = 0;
  let paid_count = 0;
  let pending_reservation_count = 0; // 내원 예정 수
  let reservation_again_count = 0;

  // 고객별 상태 추적 (중복 제거용)
  const customersWithReservation = new Set();
  const customersWithAgain = new Set();
  const customersWithConsult = new Set();
  const customersWithPaid = new Set();
  const customersWithReservationOrAgain = new Set();
  const customersWithPending = new Set();

  const endOfDay = getTodayEndTimeKST();

  for (const tm of targetTms) {
    const customerId = tm.customer_id;
    const resDate = tm.reservation_date;
    const payDate = tm.payment_date;

    // 방문일 기준(date_field === 2)일 때 날짜별 필터링
    if (date_field === 2) {

      // 총 진료비 합계 - 결제일 기준
      if (payDate && new Date(payDate) >= new Date(start) && new Date(payDate) <= new Date(end)) {
        total_payment += Number(tm.total_payment || 0);
      }

      // 예약 건수 - 예약일 기준
      if (resDate && new Date(resDate) >= new Date(start) && new Date(resDate) <= new Date(end)) {
        if (tm.call_history === "예약") {
          reservation_count++;
          customersWithReservation.add(customerId);
          customersWithReservationOrAgain.add(customerId);
        }
        if (tm.call_history === "재예약") {
          again_count++;
          customersWithAgain.add(customerId);
          customersWithReservationOrAgain.add(customerId);
        }

        // 약속 이행률 - 예약일 기준 (예약일 <= 오늘) - 매체별 실적과 동일한 방식
        const resISO = resDate instanceof Date
          ? resDate.toISOString().replace("Z", "+09:00")
          : resDate;

        if (resISO && resISO <= endOfDay) {
          if (tm.call_history === "예약" || tm.call_history === "재예약") {
            reservation_again_count++;
          }
        }


        // 내원 예정 수 - 예약일 기준
        if (
          (tm.call_history === "예약" || tm.call_history === "재예약") &&
          (!tm.visit_status || tm.visit_status.trim() === "")
        ) {
          pending_reservation_count++;
          customersWithPending.add(customerId);
        }
      }

      // 방문 수, 상담 동의율, 약속 이행률 - 예약일 기준
      if (resDate && new Date(resDate) >= new Date(start) && new Date(resDate) <= new Date(end)) {
        // ✅✅✅ 최종 수정: 예약일<=오늘 AND 예약/재예약인 경우만 포함 (매체별 실적과 동일한 방식)
        const resISO = resDate instanceof Date
          ? resDate.toISOString().replace("Z", "+09:00")
          : resDate;

        if (resISO && resISO <= endOfDay) {
          if (tm.call_history === "예약" || tm.call_history === "재예약") {
            if (tm.visit_status === "상담") {
              consult_count++;
              customersWithConsult.add(customerId);
            }
            if (tm.visit_status === "결제") {
              paid_count++;
              customersWithPaid.add(customerId);
            }
          }
        }
      }

      // 신환객단가 계산용 - 결제일 기준 (총 진료비는 결제일 기준 유지)
    } else {
      // 접수일 기준(date_field === 1)일 때는 기존 로직 유지
      total_payment += Number(tm.total_payment || 0);

      // 한국 시간 기준으로 비교
      if (resDate && resDate.toISOString() <= new Date(endOfDay).toISOString()) {
        if (tm.call_history === "예약" || tm.call_history === "재예약") {
          reservation_again_count++;
        }
      }

      if (tm.call_history === "예약") {
        reservation_count++;
        customersWithReservation.add(customerId);
        customersWithReservationOrAgain.add(customerId);
      }
      if (tm.call_history === "재예약") {
        again_count++;
        customersWithAgain.add(customerId);
        customersWithReservationOrAgain.add(customerId);
      }
      if (tm.visit_status === "상담") {
        consult_count++;
        customersWithConsult.add(customerId);
      }
      if (tm.visit_status === "결제") {
        paid_count++;
        customersWithPaid.add(customerId);
      }
      if (
        (tm.call_history === "예약" || tm.call_history === "재예약") &&
        (!tm.visit_status || tm.visit_status.trim() === "")
      ) {
        pending_reservation_count++;
        customersWithPending.add(customerId);
      }
    }
  }

  // 4) 통계 계산
  // 고객 수 기준 계산
  const uniqueReservationCustomers = customersWithReservationOrAgain.size;
  const uniqueVisitCustomers = new Set([...customersWithConsult, ...customersWithPaid]).size;
  const uniquePaidCustomers = customersWithPaid.size;
  const uniqueConsultCustomers = customersWithConsult.size;
  const uniquePendingCustomers = customersWithPending.size;

  // 약속 이행률 [(상담+결제) / (예약일<=오늘인 예약+재예약)]
  const consultPaidCount = consult_count + paid_count;  // 상담+결제 건수
  const promise_fulfillment_rate =
    reservation_again_count > 0
      ? Math.round((consultPaidCount / reservation_again_count) * 10000) / 100
      : 0;


  // 상담동의율 (방문한 고객 중 결제한 고객)
  const consult_consent_rate =
    uniqueVisitCustomers > 0
      ? Number((uniquePaidCustomers / uniqueVisitCustomers) * 100)
      : 0;

  // 신환객단가 (총 결제금액 / 결제 고객 수)
  const new_customer_unit_price =
    uniquePaidCustomers > 0
      ? Math.round(total_payment / uniquePaidCustomers)
      : 0;

  // 1차예약률 (예약 건수 / DB 수량)
  const firstReservationDenom = customerIdList.length;
  const first_reservation_rate =
    firstReservationDenom > 0
      ? ((reservation_count + again_count) / firstReservationDenom) * 100
      : 0;

  // 성능 개선을 위해 디버그 로그 제거

  // DB당 내원율 (상담+결제 / DB 수량)
  const DBdangConsultRate =
    customerIdList.length > 0
      ? Number((uniqueVisitCustomers / customerIdList.length) * 100)
      : 0;

  // 5) 해당 병원의 모든 기수(cohort) 목록을 오름차순으로 조회
  const cohortRows = await prisma.hospital_finance_cohort.findMany({
    where: { hospital_name_id },
    select: { cohort: true },
    orderBy: { cohort: "asc" },
  });
  const cohortList = cohortRows.map((row) => row.cohort);

  // 6) 현재 기수의 인덱스를 찾고, 앞의 기수를 구함
  const currentIdx = cohortList.indexOf(cohort);
  const prevCohort = currentIdx > 0 ? cohortList[currentIdx - 1] : undefined;
  const twoPrevCohort = currentIdx > 1 ? cohortList[currentIdx - 2] : undefined;

  // 7) 헬퍼 함수 수정: offset 대신 cohort 번호를 받도록
  async function fetchCohortPayment(targetCohort) {
    if (!targetCohort) return { cohort: targetCohort, sum: 0 };
    const row = await prisma.hospital_finance_cohort.findFirst({
      where: { hospital_name_id, cohort: targetCohort },
      select: { start_date: true, end_date: true },
    });
    if (!row?.start_date || !row?.end_date)
      return { cohort: targetCohort, sum: 0 };

    const s = row.start_date.toISOString().slice(0, 10);
    const e = row.end_date.toISOString().slice(0, 10);
    const startISO = `${s}T00:00:00.000Z`;
    const endISO = `${e}T23:59:59.999Z`;

    const whereClause = {
      customer_db: {
        url_code_setting_customer_db_url_code_setting_idTourl_code_setting: {
          hospital_name_id,
        },
      },
      ...(date_field === 1
        ? {
            customer_db: {
              date: { gte: startISO, lte: endISO },
              url_code_setting_customer_db_url_code_setting_idTourl_code_setting:
                {
                  hospital_name_id,
                },
            },
          }
        : {
            payment_date: { gte: startISO, lte: endISO },
          }),
    };

    const agg = await prisma.tm.aggregate({
      _sum: { total_payment: true },
      where: whereClause,
    });

    const sum = Number(agg._sum.total_payment || 0);
    return { cohort: targetCohort, sum };
  }

  // 8) 실제 호출
  const [prev_cohort_payment, two_prev_cohort_payment] = await Promise.all([
    fetchCohortPayment(prevCohort),
    fetchCohortPayment(twoPrevCohort),
  ]);

  // 예산 계산용 필드 (접수일 기준)
  let customer_count_for_budget = customerIdList.length;
  let first_reservation_rate_for_budget = first_reservation_rate;

  // 방문일 기준일 때만 접수일 기준으로 추가 계산
  if (date_field === 2) {
    // 접수일 기준으로 customer_db 조회
    const customersForBudget = await prisma.customer_db.findMany({
      where: {
        date: { gte: start, lte: end },
        data_status: 1,
        url_code_setting_customer_db_url_code_setting_idTourl_code_setting: {
          hospital_name_id,
        },
      },
      select: { id: true },
    });

    customer_count_for_budget = customersForBudget.length;

    // 접수일 기준 예약률 계산을 위해 tm 조회
    const tmsForBudget = await prisma.tm.findMany({
      where: {
        customer_id: { in: customersForBudget.map(c => c.id) },
      },
    });

    let reservation_count_for_budget = 0;
    let again_count_for_budget = 0;

    for (const tm of tmsForBudget) {
      if (tm.call_history === "예약") reservation_count_for_budget++;
      if (tm.call_history === "재예약") again_count_for_budget++;
    }

    first_reservation_rate_for_budget = customer_count_for_budget > 0
      ? ((reservation_count_for_budget + again_count_for_budget) / customer_count_for_budget) * 100
      : 0;
  }

  // 9) 결과 반환
  return {
    total_payment,
    reservation_count: reservation_count + again_count,
    again_count,
    consult_count,
    paid_count,
    reservation_again_count, // 약속 이행률 계산식에 쓰임
    consultPaidCount: uniqueVisitCustomers, // 방문 고객 수 (중복 제거)
    pending_reservation_count: uniquePendingCustomers, // 방문 대기 고객 수 (중복 제거)
    promise_fulfillment_rate, // 약속 이행률
    consult_consent_rate, // 상담동의율
    new_customer_unit_price, // 신환객단가
    first_reservation_rate, // 예약률
    DBdangConsultRate, // DB당 내원율
    customer_count: customerIdList.length,
    prev_cohort_payment,
    two_prev_cohort_payment,
    customer_count_for_budget,        // 예산 계산용: 접수일 기준 DB 수량
    first_reservation_rate_for_budget // 예산 계산용: 접수일 기준 예약률
  };
}

// 병원 매출 및 실비
async function getFinanceStats({ hospital_name_id, startDate }) {
  const parsedDate = new Date(startDate);

  const finance = await prisma.hospital_finance_cohort.findFirst({
    where: {
      hospital_name_id,
      start_date: { lte: parsedDate },
      end_date: { gte: parsedDate },
    },
    select: {
      targetRevenue: true,
      dbAdBudget: true,
      displayAdBudget: true,
      depositAmount: true,
    },
  });

  return {
    targetRevenue: finance?.targetRevenue ?? 0,
    dbAdBudget: finance?.dbAdBudget ?? 0,
    displayAdBudget: finance?.displayAdBudget ?? 0,
    depositAmount: finance?.depositAmount ?? 0,
  };
}

async function getAdSpendingStats({ hospital_name_id, startDate, endDate }) {
  const start = new Date(startDate);
  const end = new Date(endDate); // 시간 없이 비교해도 됨
  const result = await prisma.ad_spending.aggregate({
    _sum: {
      ad_spend: true,
    },
    where: {
      hospital_name_id,
      spend_date: {
        gte: start,
        lte: end,
      },
    },
  });

  return {
    total_ad_spend: Number(result._sum.ad_spend || 0),
  };
}

async function getMediaPerformanceStats({
  hospital_name_id,
  startDate,
  endDate,
  main_media,
  sub_media,
  date_field,
}) {
  const start = new Date(`${startDate}T00:00:00.000Z`);
  const end = new Date(`${endDate}T23:59:59.999Z`);
  const mainMediaList = parseMediaIds(main_media);
  const subMediaList = parseMediaIds(sub_media);
  const mediaSet = new Set([...mainMediaList, ...subMediaList]);

  let customers = [];      // 선택 매체만 (개별 통계용)
  let customersAll = [];   // 전체 매체 (TOTAL용)

  if (date_field === 1) {
    // 선택 매체만 조회
    customers = await prisma.customer_db.findMany({
      where: {
        date: { gte: start, lte: end },
        data_status: 1,
        url_code_setting_customer_db_url_code_setting_idTourl_code_setting: {
          hospital_name_id,
          advertising_company_id: { in: [...mediaSet] },
        },
      },
      include: {
        url_code_setting_customer_db_url_code_setting_idTourl_code_setting: {
          include: {
            advertising_company_url_code_setting_advertising_company_idToadvertising_company: true,
          },
        },
        tm: true,
      },
    });

    // 전체 매체 조회 (TOTAL 계산용)
    customersAll = await prisma.customer_db.findMany({
      where: {
        date: { gte: start, lte: end },
        data_status: 1,
        url_code_setting_customer_db_url_code_setting_idTourl_code_setting: {
          hospital_name_id,
          // advertising_company_id 필터 제거 (전체 매체)
        },
      },
      include: {
        url_code_setting_customer_db_url_code_setting_idTourl_code_setting: {
          include: {
            advertising_company_url_code_setting_advertising_company_idToadvertising_company: true,
          },
        },
        tm: true,
      },
    });
  } else if (date_field === 2) {
    // 방문일 기준: reservation_date로 조회 (getTmStats와 동일)
    const tms = await prisma.tm.findMany({
      where: {
        reservation_date: { gte: start, lte: end },
      },
      include: {
        customer_db: {
          include: {
            url_code_setting_customer_db_url_code_setting_idTourl_code_setting:
              {
                include: {
                  advertising_company_url_code_setting_advertising_company_idToadvertising_company: true,
                },
              },
          },
        },
      },
    });

    // 선택 매체만 필터링
    const filteredTms = tms.filter(
      (tm) =>
        tm.customer_db?.data_status === 1 &&
        tm.customer_db
          ?.url_code_setting_customer_db_url_code_setting_idTourl_code_setting
          ?.hospital_name_id === hospital_name_id &&
        tm.customer_db
          ?.url_code_setting_customer_db_url_code_setting_idTourl_code_setting
          ?.advertising_company_id &&
        mediaSet.has(
          tm.customer_db
            ?.url_code_setting_customer_db_url_code_setting_idTourl_code_setting
            ?.advertising_company_id
        )
    );

    // customer_db 기준으로 그룹화 (선택 매체)
    const customerMap = new Map();
    for (const tm of filteredTms) {
      const customerId = tm.customer_db.id;
      if (!customerMap.has(customerId)) {
        customerMap.set(customerId, {
          ...tm.customer_db,
          tm: [],
        });
      }
      customerMap.get(customerId).tm.push(tm);
    }
    customers = Array.from(customerMap.values());

    // 전체 매체 필터링 (TOTAL용)
    const filteredTmsAll = tms.filter(
      (tm) =>
        tm.customer_db?.data_status === 1 &&
        tm.customer_db
          ?.url_code_setting_customer_db_url_code_setting_idTourl_code_setting
          ?.hospital_name_id === hospital_name_id
        // advertising_company_id 필터 제거 (전체 매체)
    );

    // customer_db 기준으로 그룹화 (전체 매체)
    const customerMapAll = new Map();
    for (const tm of filteredTmsAll) {
      const customerId = tm.customer_db.id;
      if (!customerMapAll.has(customerId)) {
        customerMapAll.set(customerId, {
          ...tm.customer_db,
          tm: [],
        });
      }
      customerMapAll.get(customerId).tm.push(tm);
    }
    customersAll = Array.from(customerMapAll.values());
  }

  // 광고 이름 (매체 이름 조회)
  const adCompanyList = await prisma.advertising_company.findMany({
    where: {
      id: {
        in: [...mediaSet],
      },
    },
    select: {
      id: true,
      name: true,
    },
  });

  const adCompanyMap = new Map();
  for (const { id, name } of adCompanyList) {
    adCompanyMap.set(id, name);
  }

  // 광고비 소진 데이터 미리 조회
  const adSpendings = await prisma.ad_spending.findMany({
    where: {
      hospital_name_id,
      spend_date: {
        gte: start,
        lte: end,
      },
    },
    select: {
      ad_spend: true,
      url_code_setting: {
        select: {
          advertising_company_id: true,
        },
      },
    },
  });

  const mediaStats = {};

  // 광고비 소진 데이터를 매체별로 그룹화
  const adSpendMap = new Map();
  for (const { url_code_setting, ad_spend } of adSpendings) {
    const adCompanyId = url_code_setting?.advertising_company_id;
    if (!Number.isInteger(adCompanyId) || adCompanyId <= 0) continue;
    if (!mediaSet.has(adCompanyId)) continue;
    adSpendMap.set(adCompanyId, (adSpendMap.get(adCompanyId) || 0) + ad_spend);
  }

  // 매체별 통계 객체 초기화
  for (const adCompanyId of mediaSet) {
    if (!Number.isInteger(adCompanyId) || adCompanyId <= 0) continue;
    const isMain = mainMediaList.includes(adCompanyId);
    const mediaType = isMain ? "main" : "sub";

    mediaStats[adCompanyId] = {
      id: adCompanyId,
      name: adCompanyMap.get(adCompanyId) || "-",
      type: mediaType,
      customer_count: 0,
      reservation_count: 0,
      again_count: 0, // "재예약" 별도 카운트 추가
      noshow_count: 0,
      paid_count: 0,
      consult_count: 0,
      total_payment: 0,
      total_ad_spend: adSpendMap.get(adCompanyId) || 0,
      reservation_again_count: 0,
      invalid_db_count: 0,
    };
  }

  const endOfToday = getTodayEndTimeKST();

  // 고객별 매체 통계 처리
  for (const customer of customers) {
    const setting = customer.url_code_setting_customer_db_url_code_setting_idTourl_code_setting;
    const adCompanyId = setting?.advertising_company_id;
    if (!adCompanyId || !mediaSet.has(adCompanyId)) continue;

    const stat = mediaStats[adCompanyId];
    if (!stat) continue; // 초기화되지 않은 매체는 건너뛰기

    // 접수일 기준: 고객 수 카운트
    if (date_field === 1) {
      stat.customer_count++;
    }

    for (const tm of customer.tm || []) {
      const resISO =
        tm.reservation_date instanceof Date
          ? tm.reservation_date.toISOString().replace("Z", "+09:00")
          : tm.reservation_date;
      const resDate = tm.reservation_date;

      // 방문일 기준: 예약 수 카운트 (예약일 범위 내 예약/재예약만)
      if (date_field === 2) {
        if (resDate && new Date(resDate) >= start && new Date(resDate) <= end) {
          if (tm.call_history === "예약" || tm.call_history === "재예약") {
            stat.customer_count++; // 방문일 기준에서는 예약 수를 의미
          }
        }
      }

      // 예약과 재예약 별도 카운트 (getTmStats와 동일)
      if (tm.call_history === "예약") stat.reservation_count++;
      if (tm.call_history === "재예약") stat.again_count++;
      if (tm.call_history === "무효디비") stat.invalid_db_count++;

      const noShowLikeStatuses = [
        "노쇼",
        "개인일정취소",
        "상담종료",
        "재통화요청",
      ];
      if (noShowLikeStatuses.includes(tm.visit_status)) {
        stat.noshow_count++;
      }

      // 약속 이행률 계산용: 예약일이 오늘 이전인 예약+재예약 건수 (원래 방식)
      if (resISO && resISO <= endOfToday) {
        if (tm.call_history === "예약" || tm.call_history === "재예약") {
          stat.reservation_again_count++;
        }
      }

      // 방문 상태 및 결제 금액 계산: 날짜 기준에 따라 다르게 처리
      if (date_field === 1) {
        // 접수일 기준: 모든 상태와 금액 집계
        if (tm.visit_status === "결제") stat.paid_count++;
        if (tm.visit_status === "상담") stat.consult_count++;
        stat.total_payment += Number(tm.total_payment || 0);
      } else if (date_field === 2) {
        // 방문일 기준: getTmStats와 동일한 로직 적용
        const payDate = tm.payment_date;
        const resDate = tm.reservation_date;

        // 상담과 결제는 예약일 기준 (약속 이행률 계산용) - 원래 방식
        if (resDate && new Date(resDate) >= start && new Date(resDate) <= end) {
          // 예약일<=오늘 AND 예약/재예약인 경우만 포함
          if (resISO && resISO <= endOfToday) {
            if (tm.call_history === "예약" || tm.call_history === "재예약") {
              if (tm.visit_status === "상담") stat.consult_count++;
              if (tm.visit_status === "결제") stat.paid_count++;
            }
          }
        }

        // 총 결제 금액은 결제일 기준 유지 (신환객단가 계산용)
        if (payDate && new Date(payDate) >= start && new Date(payDate) <= end) {
          stat.total_payment += Number(tm.total_payment || 0);
        }
      }
    }
  }

  let finalResult = Object.values(mediaStats).map((stat) => {
    const {
      id,
      name,
      type,
      customer_count,
      reservation_count,
      again_count,
      reservation_again_count,
      noshow_count,
      paid_count,
      consult_count,
      total_payment,
      total_ad_spend,
      invalid_db_count,
    } = stat;

    const hasCustomer = customer_count > 0;
    const roas =
      total_ad_spend > 0
        ? Math.round((total_payment / total_ad_spend) * 10000) / 100
        : "-";

    const fulfillment_rate =
      reservation_again_count > 0
        ? Math.round(
            ((consult_count + paid_count) / reservation_again_count) * 10000
          ) / 100
        : "-";

    // 예약율 = (예약 건수 + 재예약 건수) / DB 수량 (getTmStats 249-252번 라인과 동일)
    const reservation_rate = hasCustomer
      ? Math.round(
          ((reservation_count + again_count) / customer_count) * 10000
        ) / 100
      : "-";

    const dbUnitPrice = hasCustomer
      ? Math.round((total_ad_spend / customer_count) * 100) / 100
      : "-";

    // 노쇼율 계산 기준도 예약+재예약 합계로 변경
    const reservation_base = reservation_count + again_count;
    const noShowRate =
      reservation_base > 0
        ? Math.round((noshow_count / reservation_base) * 10000) / 100
        : "-";

    // 새로운 메트릭 추가
    const visit_count = consult_count + paid_count; // 방문수 (상담 + 결제)
    const consultation_agreement_rate =
      visit_count > 0
        ? Math.round((paid_count / visit_count) * 10000) / 100
        : "-"; // 상담동의율 (결제 / (상담 + 결제))

    const invalid_db_rate = customer_count > 0
      ? Math.round((invalid_db_count / customer_count) * 10000) / 100
      : "-";

    return {
      id,
      name,
      type,
      total_ad_spend,
      customer_count,
      dbUnitPrice,
      roas,
      reservation_rate,
      fulfillment_rate,
      noShowRate,
      visit_count, // 방문수
      paid_customer_count: paid_count, // 상담동의(결제자 기준)
      total_payment_sum: total_payment, // 총진료비 합계
      consultation_agreement_rate, // 상담동의율
      invalid_db_count,
      invalid_db_rate,
    };
  });

  // 매체 그룹별 합계 계산
  const createTotalAccumulator = (type) => ({
    id: 0,
    name: "TOTAL",
    type,
    total_ad_spend: 0,
    customer_count: 0,
    reservation_count: 0,
    again_count: 0, // "재예약" 합계 추가
    reservation_again_count: 0,
    noshow_count: 0,
    paid_count: 0,
    consult_count: 0,
    total_payment: 0,
    invalid_db_count: 0,
  });

  const totalsMain = createTotalAccumulator("main");
  const totalsSub = createTotalAccumulator("sub");

  // 선택 매체별로 모든 지표를 합산 (개별 매체 통계를 활용)
  for (const stat of Object.values(mediaStats)) {
    if (!stat) continue;
    const target = stat.type === "main" ? totalsMain : totalsSub;

    // 광고비
    target.total_ad_spend += Number(stat.total_ad_spend || 0);
    // 고객 수
    target.customer_count += Number(stat.customer_count || 0);
    // 예약/재예약
    target.reservation_count += Number(stat.reservation_count || 0);
    target.again_count += Number(stat.again_count || 0);
    target.reservation_again_count += Number(stat.reservation_again_count || 0);
    // 노쇼
    target.noshow_count += Number(stat.noshow_count || 0);
    // 상담/결제
    target.consult_count += Number(stat.consult_count || 0);
    target.paid_count += Number(stat.paid_count || 0);
    // 총 결제 금액
    target.total_payment += Number(stat.total_payment || 0);
    // 무효디비
    target.invalid_db_count += Number(stat.invalid_db_count || 0);
  }

  const finalizeTotal = (t) => {
    const consult_paid = t.consult_count + t.paid_count;
    // 예약율과 노쇼율 계산 기준: 예약 + 재예약
    const reservation_base = t.reservation_count + t.again_count;

    const roas =
      t.total_ad_spend > 0
        ? Math.round((t.total_payment / t.total_ad_spend) * 10000) / 100
        : "-";

    const fulfillment_rate =
      t.reservation_again_count > 0
        ? Math.round((consult_paid / t.reservation_again_count) * 10000) / 100
        : "-";

    const reservation_rate =
      t.customer_count > 0
        ? Math.round((reservation_base / t.customer_count) * 10000) / 100
        : "-";

    const dbUnitPrice =
      t.customer_count > 0
        ? Math.round((t.total_ad_spend / t.customer_count) * 100) / 100
        : "-";

    const noShowRate =
      reservation_base > 0
        ? Math.round((t.noshow_count / reservation_base) * 10000) / 100
        : "-";

    // 새로운 메트릭 추가
    const visit_count = consult_paid; // 방문수 (상담 + 결제)
    const consultation_agreement_rate =
      visit_count > 0
        ? Math.round((t.paid_count / visit_count) * 10000) / 100
        : "-"; // 상담동의율 (결제 / (상담 + 결제))

    const invalid_db_rate = t.customer_count > 0
      ? Math.round((t.invalid_db_count / t.customer_count) * 10000) / 100
      : "-";

    return {
      ...t,
      roas,
      fulfillment_rate,
      reservation_rate,
      dbUnitPrice,
      noShowRate,
      consult_paid,
      reservation_base,
      isTotal: true,
      visit_count, // 방문수
      paid_customer_count: t.paid_count, // 상담동의(결제자 기준)
      total_payment_sum: t.total_payment, // 총진료비 합계
      consultation_agreement_rate, // 상담동의율
      invalid_db_count: t.invalid_db_count,
      invalid_db_rate,
    };
  };

  const totalMain = finalizeTotal(totalsMain);
  const totalSub = finalizeTotal(totalsSub);

  // 최종 결과에 합계 추가
  finalResult.push(
    { ...totalMain, id: -1, name: "TOTAL (MAIN)" },
    { ...totalSub, id: -2, name: "TOTAL (SUB)" }
  );

  return finalResult;
}

function zeroEventStats() {
  return {
    reservedCount: 0,
    paymentCount: 0,
    consultCount: 0,
    totalPayment: "0",
    byEventName: [],
  };
}

async function getEventStats({
  hospital_name_id,
  startDate,
  endDate,
  date_field,
}) {
  const start = new Date(`${startDate}T00:00:00.000Z`);
  const end = new Date(`${endDate}T23:59:59.999Z`);

  let urlSettingIds = [];
  let baseWhere = {};

  if (date_field === 1) {
    const custs = await prisma.customer_db.findMany({
      where: {
        date: { gte: start, lte: end },
        data_status: 1,
        url_code_setting_customer_db_url_code_setting_idTourl_code_setting: {
          hospital_name_id,
        },
      },
      select: { url_code_setting_id: true },
    });
    urlSettingIds = [...new Set(custs.map((c) => c.url_code_setting_id))];
    if (!urlSettingIds.length) return zeroEventStats();
    baseWhere = {
      customer_db: {
        date: { gte: start, lte: end },
        data_status: 1,
        url_code_setting_id: { in: urlSettingIds },
        url_code_setting_customer_db_url_code_setting_idTourl_code_setting: {
          hospital_name_id,
        },
      },
    };
  } else {
    const tms = await prisma.tm.findMany({
      where: {
        payment_date: { gte: start, lte: end },
        customer_db: {
          url_code_setting_customer_db_url_code_setting_idTourl_code_setting: {
            hospital_name_id,
          },
        },
      },
      select: { customer_db: { select: { url_code_setting_id: true } } },
    });
    urlSettingIds = [
      ...new Set(tms.map((t) => t.customer_db.url_code_setting_id)),
    ];
    if (!urlSettingIds.length) return zeroEventStats();
    baseWhere = {
      payment_date: { gte: start, lte: end },
      customer_db: {
        url_code_setting_id: { in: urlSettingIds },
        url_code_setting_customer_db_url_code_setting_idTourl_code_setting: {
          hospital_name_id,
        },
      },
    };
  }

  const endOfTodayKST = new Date(
    new Date().toLocaleString("en-US", { timeZone: "Asia/Seoul" })
  );
  endOfTodayKST.setHours(23, 59, 59, 999);

  // 접수일 기준일 때는 reservation_date 조건 제거, 방문일 기준일 때만 적용
  const reservationDateCondition = date_field === 2
    ? { reservation_date: { lte: endOfTodayKST } }
    : {};

  const [totalReserved, totalPaidCount, totalConsultCount, aggAll] =
    await Promise.all([
      prisma.tm.count({
        where: {
          ...baseWhere,
          call_history: { in: ["예약", "재예약"] },
          ...reservationDateCondition,
        },
      }),
      prisma.tm.count({
        where: { ...baseWhere, visit_status: "결제" },
      }),
      prisma.tm.count({
        where: { ...baseWhere, visit_status: "상담" },
      }),
      prisma.tm.aggregate({
        _sum: { total_payment: true },
        where: baseWhere,
      }),
    ]);

  const totalPaymentAllRaw = Number(aggAll._sum.total_payment || 0);
  const totalPaymentAll = totalPaymentAllRaw.toLocaleString();

  const settings = await prisma.url_code_setting.findMany({
    where: {
      id: { in: urlSettingIds },
      event_name_id: { not: null },
    },
    select: { id: true, event_name_id: true },
  });

  const mapEvt = {};
  const allEvtIds = new Set();
  settings.forEach((s) => {
    s.event_name_id.split(",").forEach((eid) => {
      if (!eid) return;
      allEvtIds.add(eid);
      (mapEvt[eid] = mapEvt[eid] || []).push(s.id);
    });
  });

  if (!allEvtIds.size) {
    return {
      reservedCount: totalReserved,
      paymentCount: totalPaidCount,
      consultCount: totalConsultCount,
      totalPayment: totalPaymentAll,
      byEventName: [],
    };
  }

  const evtRows = await prisma.event_name.findMany({
    where: {
      id: { in: Array.from(allEvtIds).map((x) => Number(x)) },
    },
    select: { id: true, name: true },
  });
  const nameById = Object.fromEntries(
    evtRows.map((e) => [e.id.toString(), e.name])
  );

  const byEventName = await Promise.all(
    Array.from(allEvtIds).map(async (eid) => {
      const urlIds = mapEvt[eid];
      const eventName = nameById[eid] || `ID:${eid}`;

      const where =
        date_field === 1
          ? {
              customer_db: {
                date: { gte: start, lte: end },
                data_status: 1,
                url_code_setting_id: { in: urlIds },
                url_code_setting_customer_db_url_code_setting_idTourl_code_setting:
                  {
                    hospital_name_id,
                  },
              },
            }
          : {
              payment_date: { gte: start, lte: end },
              customer_db: {
                url_code_setting_id: { in: urlIds },
                url_code_setting_customer_db_url_code_setting_idTourl_code_setting:
                  {
                    hospital_name_id,
                  },
              },
            };

      const endOfDay = getTodayEndTimeKST();

      // 접수일 기준일 때는 reservation_date 조건 제거, 방문일 기준일 때만 적용
      const eventReservationDateCondition = date_field === 2
        ? { reservation_date: { lte: endOfDay } }
        : {};

      const [reserved, paidCount, consultCount, aggEvt, noShowCount] =
        await Promise.all([
          prisma.tm.count({
            where: {
              ...where,
              call_history: { in: ["예약", "재예약"] },
              ...eventReservationDateCondition,
            },
          }),
          prisma.tm.count({
            where: { ...where, visit_status: "결제" },
          }),
          prisma.tm.count({
            where: { ...where, visit_status: "상담" },
          }),
          prisma.tm.aggregate({
            _sum: { total_payment: true },
            where,
          }),
          prisma.tm.count({
            where: { ...where, visit_status: "노쇼" },
          }),
        ]);

      const paymentSumRaw = Number(aggEvt._sum.total_payment || 0);
      const eventPaymentRatio = totalPaymentAllRaw
        ? Math.round((paymentSumRaw / totalPaymentAllRaw) * 100)
        : 0;
      const reservedRate = totalReserved
        ? Math.round((reserved / totalReserved) * 100)
        : 0;
      const fulfillmentRate = reserved
        ? Math.round(((consultCount + paidCount) / reserved) * 100)
        : 0;
      const consultAgreeRate =
        consultCount + paidCount
          ? Math.round((paidCount / (consultCount + paidCount)) * 100)
          : 0;

      const unitPayment = paidCount
        ? Math.floor(paymentSumRaw / paidCount / 100) * 100
        : 0;

      return {
        eventName, // 이벤트명
        reservedCount: reserved, // 예약 수 (예약 + 재예약)
        reservedRate: reservedRate, // 전체 예약 중 해당 이벤트가 차지하는 비율
        fulfillmentRate: fulfillmentRate, // 예약 이행률 (상담 + 결제) / 예약
        unitPayment, // 신환 객단가 (결제 금액 합 / 결제 수) → 100단위 내림
        consultAgreeRate: consultAgreeRate, // 상담 동의율 (결제 / (상담 + 결제))
        eventPayment: paymentSumRaw, // 해당 이벤트의 총 결제 금액 (원 단위)
        eventPaymentRatio: eventPaymentRatio, // 해당 이벤트의 결제 금액이 전체에서 차지하는 비율
      };
    })
  );

  return {
    reservedCount: totalReserved,
    paymentCount: totalPaidCount,
    consultCount: totalConsultCount,
    totalPayment: totalPaymentAll,
    byEventName,
  };
}

async function getAllHospitalCohorts() {
  // hospital_finance_cohort 테이블에서 필요한 필드만 조회
  const rows = await prisma.hospital_finance_cohort.findMany({
    select: {
      hospital_name_id: true,
      cohort: true,
      start_date: true,
      end_date: true,
    },
    orderBy: [{ hospital_name_id: "asc" }, { cohort: "asc" }],
  });
  return rows;
}

module.exports = {
  getTmStats,
  getFinanceStats,
  getAdSpendingStats,
  getMediaPerformanceStats,
  getEventStats,
  getAllHospitalCohorts,
};