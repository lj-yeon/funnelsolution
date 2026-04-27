const prisma = require("../../../../lib/prisma");

const { getHospitalNameIdByUserId } = require('./userController');

// 타임스탬프 로그 함수
const log = (message, userId = null) => {
  const now = new Date().toISOString().replace('T', ' ').substring(0, 19);
  const userInfo = userId ? ` [user:${userId}]` : '';
  console.log(`[${now}] [tm]${userInfo} ${message}`);
};

// ==================== DUPLICATE CHECK (REAL-TIME) ====================

// 실시간 중복 체크 함수
const checkDuplicateRealTime = async (ip, phone) => {
  const results = await Promise.all([
    // IP 중복 체크
    ip ? prisma.customer_db.count({
      where: {
        ip: ip,
        data_status: { in: [0, 1] }
      }
    }) : Promise.resolve(0),
    // Phone 중복 체크
    phone ? prisma.customer_db.count({
      where: {
        phone: phone,
        data_status: { in: [0, 1] }
      }
    }) : Promise.resolve(0)
  ]);

  return {
    isDuplicateIP: results[0] > 1,
    isDuplicatePhone: results[1] > 1,
  };
};

// 창원 전용: 특정 병원 내에서만 중복 체크 함수 (user_id 74 전용)
const checkDuplicateForHospital = async (ip, phone, hospitalNameId) => {
  // 먼저 해당 병원의 url_code_setting_id 목록을 가져옴
  const hospitalSettings = await prisma.url_code_setting.findMany({
    where: { hospital_name_id: hospitalNameId },
    select: { id: true },
  });
  const hospitalSettingIds = hospitalSettings.map((item) => item.id);

  if (hospitalSettingIds.length === 0) {
    return { isDuplicateIP: false, isDuplicatePhone: false };
  }

  const results = await Promise.all([
    // IP 중복 체크 (해당 병원 내에서만)
    ip ? prisma.customer_db.count({
      where: {
        ip: ip,
        data_status: { in: [0, 1] },
        url_code_setting_id: { in: hospitalSettingIds }
      }
    }) : Promise.resolve(0),
    // Phone 중복 체크 (해당 병원 내에서만)
    phone ? prisma.customer_db.count({
      where: {
        phone: phone,
        data_status: { in: [0, 1] },
        url_code_setting_id: { in: hospitalSettingIds }
      }
    }) : Promise.resolve(0)
  ]);

  return {
    isDuplicateIP: results[0] > 1,
    isDuplicatePhone: results[1] > 1,
  };
};

// === Search Functions ===
const searchMainData = async (filters, useCustomerDb, hospitalNameId = null) => {
  // 페이지네이션 처리: page와 limit 분리 및 기본값 설정
  const { page, limit, ...restFilters } = filters;
  const currentPage = Number(page) || 1;
  const itemsPerPage = Number(limit) || 10;

  // filters 객체에서 페이지네이션 관련 정보를 제외
  filters = restFilters;
  const where = { AND: [] }; // 모든 필터 조건을 저장하는 배열

  // ✅ `advertising_company_id` 필터 적용 (url_code_setting 테이블 통해 검색)
  if (filters.advertising_company_id) {
    const urlCodeSettings = await prisma.url_code_setting.findMany({
      where: { advertising_company_id: Number(filters.advertising_company_id) },
      select: { id: true },
    });
    const urlCodeSettingIds = urlCodeSettings.map((item) => item.id);
    if (urlCodeSettingIds.length > 0) {
      where.AND.push({ url_code_setting_id: { in: urlCodeSettingIds } });
    } else {
      return { items: [], totalPages: 0 }; // 일치하는 데이터가 없으면 빈 결과 반환
    }
  }

  // ✅ `hospital_name_id` 필터 적용 (url_code_setting 테이블 통해 검색)
  if (filters.hospital_name_id) {
    const hospitalSettings = await prisma.url_code_setting.findMany({
      where: { hospital_name_id: Number(filters.hospital_name_id) },
      select: { id: true },
    });
    const hospitalSettingIds = hospitalSettings.map((item) => item.id);
    if (hospitalSettingIds.length > 0) {
      where.AND.push({ url_code_setting_id: { in: hospitalSettingIds } });
    } else {
      return { items: [], totalPages: 0 };
    }
  }

  // ✅ `hospital_name_ids` 필터 적용 (Role 6 복수 병원 - url_code_setting 테이블 통해 검색)
  if (filters.hospital_name_ids && Array.isArray(filters.hospital_name_ids) && filters.hospital_name_ids.length > 0) {
    const hospitalSettings = await prisma.url_code_setting.findMany({
      where: { hospital_name_id: { in: filters.hospital_name_ids.map(id => Number(id)) } },
      select: { id: true },
    });
    const hospitalSettingIds = hospitalSettings.map((item) => item.id);
    if (hospitalSettingIds.length > 0) {
      where.AND.push({ url_code_setting_id: { in: hospitalSettingIds } });
    } else {
      return { items: [], totalPages: 0 };
    }
  }

  // ✅ `user_id` 필터 적용
  if (filters.user_id) {
    where.AND.push({ tm: { some: { user_id: Number(filters.user_id) } } });
  }

  // ✅ `call_count` 필터 적용
  if (filters.call_count) {
    where.AND.push({
      tm: { some: { call_count: Number(filters.call_count) } },
    });
  }

  // ✅ `total_payment` 필터 적용
  if (filters.total_payment) {
    where.AND.push({
      tm: { some: { total_payment: Number(filters.total_payment) } },
    });
  }

  // ✅ `date` 필터 적용
  if (filters.startDate && filters.endDate) {
    where.AND.push({
      date: {
        gte: new Date(`${filters.startDate}T00:00:00.000Z`).toISOString(),
        lt: new Date(`${filters.endDate}T23:59:59.999Z`).toISOString(),
      },
    });
  }
  // console.log(filters.startDate);
  // console.log(filters.endDate);
  // console.log(new Date(`${filters.startDate}T00:00:00.000Z`).toISOString());
  // console.log(new Date(`${filters.endDate}T23:59:59.999Z`).toISOString());
  // ✅ `payment_date` 필터 적용
  if (filters.payment_date) {
    where.AND.push({
      tm: {
        some: {
          payment_date: {
            gte: new Date(
              `${filters.payment_date}T00:00:00.000Z`
            ).toISOString(),
            lt: new Date(`${filters.payment_date}T23:59:59.999Z`).toISOString(),
          },
        },
      },
    });
  }

  // ✅ `reservation_date` 필터 적용
  if (filters.reservation_date) {
    where.AND.push({
      tm: {
        some: {
          reservation_date: {
            gte: new Date(
              `${filters.reservation_date}T00:00:00.000Z`
            ).toISOString(),
            lt: new Date(
              `${filters.reservation_date}T23:59:59.999Z`
            ).toISOString(),
          },
        },
      },
    });
  }

  // ✅ `follow_up_time` 필터 적용 (날짜 범위)
  if (filters.follow_up_startDate && filters.follow_up_endDate) {
    where.AND.push({
      tm: {
        some: {
          follow_up_time: {
            gte: new Date(
              `${filters.follow_up_startDate}T00:00:00.000Z`
            ).toISOString(),
            lte: new Date(
              `${filters.follow_up_endDate}T23:59:59.999Z`
            ).toISOString(),
          },
        },
      },
    });
  }

  if (filters.reserver_name) {
    where.AND.push({
      OR: [
        { name: { contains: filters.reserver_name } },
        {
          tm: { some: { reserver_name: { contains: filters.reserver_name } } },
        },
      ],
    });
  }

  // ✅ `reserver_phone` 필터 적용
  if (filters.reserver_phone) {
    where.AND.push({
      OR: [
        { phone: filters.reserver_phone }, // customer_db의 phone 필드에서 검색
        { tm: { some: { reserver_phone: filters.reserver_phone } } }, // tm의 reserver_phone 필드에서 검색
      ],
    });
  }

  // ✅ `ip` 필터 적용
  if (filters.ip) {
    where.AND.push({ ip: filters.ip });
  }

  // ✅ `call_history` 필터 적용
  if (filters.call_history) {
    where.AND.push({ tm: { some: { call_history: filters.call_history } } });
  }

  // ✅ `visit_status` 필터 적용
  if (filters.visit_status) {
    where.AND.push({ tm: { some: { visit_status: filters.visit_status } } });
  }

  // ✅ `event_memo` 필터 적용
  if (filters.event_memo) {
    where.AND.push({
      tm: { some: { event_memo: { contains: filters.event_memo } } },
    });
  }

  // ✅ `call_memo` 필터 적용
  if (filters.call_memo) {
    where.AND.push({
      tm: { some: { call_memo: { contains: filters.call_memo } } },
    });
  }

  // 🔥 최적화: 먼저 전체 customer 조회 (정렬을 위해 tm.follow_up_time 포함)
  const allMatchingCustomers = await prisma.customer_db.findMany({
    where: {
      ...where,
      ...(filters._filteredCustomerIds && {
        id: { in: filters._filteredCustomerIds },
      }),
      data_status: 1,
    },
    select: {
      id: true,
      date: true,
      tm: {
        select: {
          follow_up_time: true,
        },
      },
    },
  });

  // 🔥 정렬 로직 (페이지네이션 전에)
  if (filters.follow_status !== undefined) {
    // 범위 설정 (재통화날짜 필터가 있으면 사용)
    const startTime = filters.follow_up_startDate
      ? new Date(`${filters.follow_up_startDate}T00:00:00.000Z`).getTime()
      : null;
    const endTime = filters.follow_up_endDate
      ? new Date(`${filters.follow_up_endDate}T23:59:59.999Z`).getTime()
      : null;

    allMatchingCustomers.sort((a, b) => {
      // 범위 내의 재통화날짜 중 가장 최신 것을 찾기
      let aTime = null;
      let bTime = null;

      if (a.tm && a.tm.length > 0) {
        const aTimes = a.tm
          .map(t => t.follow_up_time ? new Date(t.follow_up_time).getTime() : null)
          .filter(t => {
            if (!t) return false;
            if (startTime && endTime) {
              return t >= startTime && t <= endTime;
            }
            return true;
          });
        aTime = aTimes.length > 0 ? Math.max(...aTimes) : null;
      }

      if (b.tm && b.tm.length > 0) {
        const bTimes = b.tm
          .map(t => t.follow_up_time ? new Date(t.follow_up_time).getTime() : null)
          .filter(t => {
            if (!t) return false;
            if (startTime && endTime) {
              return t >= startTime && t <= endTime;
            }
            return true;
          });
        bTime = bTimes.length > 0 ? Math.max(...bTimes) : null;
      }

      const aDate = new Date(a.date).getTime();
      const bDate = new Date(b.date).getTime();

      if (aTime && bTime) {
        return filters.follow_status ? bTime - aTime : aTime - bTime;
      }
      if (aTime && !bTime) return -1;
      if (!aTime && bTime) return 1;
      return bDate - aDate;
    });
  } else {
    allMatchingCustomers.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  }

  // 🔥 페이지네이션 적용 (정렬 후)
  const skip = (currentPage - 1) * itemsPerPage;
  const paginatedCustomerIds = allMatchingCustomers.slice(skip, skip + itemsPerPage).map(c => c.id);

  // 고객 데이터 조회 (페이지네이션된 ID만 Deep Join)
  const customerRecords = await prisma.customer_db.findMany({
    where: {
      id: { in: paginatedCustomerIds },
      data_status: 1,
    },
    include: {
      tm: {
        include: {
          user: { select: { name: true } },
        },
      },
      url_code_setting_customer_db_url_code_setting_idTourl_code_setting: {
        include: {
          hospital_name_url_code_setting_hospital_name_idTohospital_name: true,
          advertising_company_url_code_setting_advertising_company_idToadvertising_company: true,
        },
      },
    },
  });

  // 🔥 Prisma 조회 후 정렬된 ID 순서대로 다시 정렬 (WHERE IN은 순서를 보장하지 않음)
  const orderedCustomerRecords = paginatedCustomerIds
    .map(id => customerRecords.find(record => record.id === id))
    .filter(record => record !== undefined);

  // ✅ eventsOptionIds를 숫자(Int) 배열로 변환하고 NaN 제거
  const eventsOptionIds = [
    ...new Set(
      orderedCustomerRecords.flatMap((record) => {
        const ids = [];
        if (record.events_option != null) {
          const eventId = Number(record.events_option);
          if (!isNaN(eventId)) ids.push(eventId); // 🔥 NaN이 아닐 때만 추가
        }
        if (
          record.url_code_setting_customer_db_url_code_setting_idTourl_code_setting &&
          record
            .url_code_setting_customer_db_url_code_setting_idTourl_code_setting
            .event_name_id
        ) {
          const eventNameId = Number(
            record
              .url_code_setting_customer_db_url_code_setting_idTourl_code_setting
              .event_name_id
          );
          if (!isNaN(eventNameId)) ids.push(eventNameId); // 🔥 NaN이 아닐 때만 추가
        }
        return ids;
      })
    ),
  ];

  // console.log("📌 변환된 eventsOptionIds:", eventsOptionIds); // 🚀 숫자 배열인지 확인!

  // ✅ `event_name` 테이블에서 조회
  let eventNameMap = {};
  if (eventsOptionIds.length > 0) {
    const eventNames = await prisma.event_name.findMany({
      where: {
        id: {
          in: eventsOptionIds, // ✅ 이제 정상적으로 숫자 배열이 들어감!
        },
      },
      select: {
        id: true,
        name: true,
      },
    });

    // console.log("📌 event_name 테이블에서 가져온 데이터:", eventNames);

    eventNames.forEach((event) => {
      eventNameMap[event.id] = event.name;
    });

    //console.log("📌 eventNameMap 최종 값:", eventNameMap);
  }

  // customer_db와 연결된 tm 데이터를 평탄화 (이미 정렬된 순서 유지)
  const flatResults = orderedCustomerRecords.flatMap(({ tm, ...customerData }) =>
    tm && tm.length > 0
      ? tm.map((tmRecord) => ({ ...customerData, ...tmRecord }))
      : [customerData]
  );

  // 🔥 정렬은 이미 customer 단계에서 완료됨, 페이지네이션도 적용됨
  const sliced = flatResults;

  // 각 결과에 hospital_name, event_name, advertising_company_name 필드를 추가합니다.
  const finalResults = sliced.map((record) => {
    // tm 데이터가 있는 경우 tm 테이블의 customer_id를 id로 사용합니다.
    const id = record.customer_id || record.id;

    // url_code_setting에서 병원 이름 가져오기
    let hospitalName = null;
    if (
      record.url_code_setting_customer_db_url_code_setting_idTourl_code_setting &&
      record.url_code_setting_customer_db_url_code_setting_idTourl_code_setting
        .hospital_name_url_code_setting_hospital_name_idTohospital_name
    ) {
      hospitalName =
        record
          .url_code_setting_customer_db_url_code_setting_idTourl_code_setting
          .hospital_name_url_code_setting_hospital_name_idTohospital_name.name;
    }

    let eventName = null;

    if (record.events_option != null) {
      eventName = eventNameMap[record.events_option] || null;
    } else if (
      record.url_code_setting_customer_db_url_code_setting_idTourl_code_setting &&
      record.url_code_setting_customer_db_url_code_setting_idTourl_code_setting
        .event_name_id
    ) {
      const eventId =
        record
          .url_code_setting_customer_db_url_code_setting_idTourl_code_setting
          .event_name_id;

      //console.log("📌 event_name_id 가져온 값:", eventId);
      //console.log("📌 eventNameMap[eventId]:", eventNameMap[eventId]);

      eventName = eventNameMap[eventId] || null;
    }

    //console.log(`📌 최종 event_name 값:`, eventName);

    // 광고 회사 이름 가져오기
    let advertisingCompanyName = null;
    if (
      record.url_code_setting_customer_db_url_code_setting_idTourl_code_setting &&
      record.url_code_setting_customer_db_url_code_setting_idTourl_code_setting
        .advertising_company_url_code_setting_advertising_company_idToadvertising_company
    ) {
      advertisingCompanyName =
        record
          .url_code_setting_customer_db_url_code_setting_idTourl_code_setting
          .advertising_company_url_code_setting_advertising_company_idToadvertising_company
          .name;
    }

    return {
      id,
      name: record.name,
      reserver_name: record.reserver_name,
      reserver_phone: record.reserver_phone,
      phone: record.phone,
      ip: record.ip,
      date: record.date,
      hospital_name: hospitalName,
      event_name: eventName,
      advertising_company_name: advertisingCompanyName,
      call_history: record.call_history,
      follow_up_time: record.follow_up_time,
      call_count: record.call_count,
      call_memo: record.call_memo,
      user_id: record.user ? record.user.user_id : record.user_id,
      manager: record.user ? record.user.name : null,
      distribution_time: record.distribution_time,
      event_memo: record.event_memo,
      reservation_date: record.reservation_date,
      visit_status: record.visit_status,
      payment_date: record.payment_date,
      total_payment: record.total_payment,
      consultation_fee: record.consultation_fee,
    };
  });

  // 실시간 중복 체크
  const finalResultsWithDuplicate = await Promise.all(
    finalResults.map(async (record) => {
      let isDuplicateIP = false;
      let isDuplicatePhone = false;

      // 창원 전용: hospital_name_id가 3069인 경우 해당 병원만 확인
      if (hospitalNameId === 3069) {
        const duplicateResult = await checkDuplicateForHospital(record.ip, record.phone, 3069);
        isDuplicateIP = duplicateResult.isDuplicateIP;
        isDuplicatePhone = duplicateResult.isDuplicatePhone;
      } else {
        // 일반 중복 체크 (전체 데이터 기준)
        const duplicateResult = await checkDuplicateRealTime(record.ip, record.phone);
        isDuplicateIP = duplicateResult.isDuplicateIP;
        isDuplicatePhone = duplicateResult.isDuplicatePhone;
      }

      return {
        ...record,
        is_duplicate: isDuplicatePhone || isDuplicateIP,
        is_duplicate_phone: isDuplicatePhone,
        is_duplicate_ip: isDuplicateIP,
      };
    })
  );

  // 전체 customer 개수 기준으로 totalPages 계산
  const totalItems = allMatchingCustomers.length;
  const totalPages = Math.ceil(totalItems / itemsPerPage);

  return { items: finalResultsWithDuplicate, totalPages, totalItems };
};

const searchMainAllData = async (filters, useCustomerDb, hospitalNameId = null) => {
  // 페이지네이션 파라미터 제거 (전체 데이터 조회용)
  const { page, limit, ...restFilters } = filters;

  // filters 객체에서 페이지네이션 관련 정보를 제외
  filters = restFilters;
  const where = { AND: [] }; // 모든 필터 조건을 저장하는 배열

  // ✅ `advertising_company_id` 필터 적용 (url_code_setting 테이블 통해 검색)
  if (filters.advertising_company_id) {
    const urlCodeSettings = await prisma.url_code_setting.findMany({
      where: { advertising_company_id: Number(filters.advertising_company_id) },
      select: { id: true },
    });
    const urlCodeSettingIds = urlCodeSettings.map((item) => item.id);
    if (urlCodeSettingIds.length > 0) {
      where.AND.push({ url_code_setting_id: { in: urlCodeSettingIds } });
    } else {
      return { items: [], totalPages: 0 }; // 일치하는 데이터가 없으면 빈 결과 반환
    }
  }

  // ✅ `hospital_name_id` 필터 적용 (url_code_setting 테이블 통해 검색)
  if (filters.hospital_name_id) {
    const hospitalSettings = await prisma.url_code_setting.findMany({
      where: { hospital_name_id: Number(filters.hospital_name_id) },
      select: { id: true },
    });
    const hospitalSettingIds = hospitalSettings.map((item) => item.id);
    if (hospitalSettingIds.length > 0) {
      where.AND.push({ url_code_setting_id: { in: hospitalSettingIds } });
    } else {
      return { items: [], totalPages: 0 };
    }
  }

  // ✅ `hospital_name_ids` 필터 적용 (Role 6 복수 병원 - url_code_setting 테이블 통해 검색)
  if (filters.hospital_name_ids && Array.isArray(filters.hospital_name_ids) && filters.hospital_name_ids.length > 0) {
    const hospitalSettings = await prisma.url_code_setting.findMany({
      where: { hospital_name_id: { in: filters.hospital_name_ids.map(id => Number(id)) } },
      select: { id: true },
    });
    const hospitalSettingIds = hospitalSettings.map((item) => item.id);
    if (hospitalSettingIds.length > 0) {
      where.AND.push({ url_code_setting_id: { in: hospitalSettingIds } });
    } else {
      return { items: [], totalPages: 0 };
    }
  }

  // ✅ `user_id` 필터 적용
  if (filters.user_id) {
    where.AND.push({ tm: { some: { user_id: Number(filters.user_id) } } });
  }

  // ✅ `call_count` 필터 적용
  if (filters.call_count) {
    where.AND.push({
      tm: { some: { call_count: Number(filters.call_count) } },
    });
  }

  // ✅ `total_payment` 필터 적용
  if (filters.total_payment) {
    where.AND.push({
      tm: { some: { total_payment: Number(filters.total_payment) } },
    });
  }

  // ✅ `date` 필터 적용 (날짜 범위)
  if (filters.startDate && filters.endDate) {
    where.AND.push({
      date: {
        gte: new Date(`${filters.startDate}T00:00:00.000Z`).toISOString(),
        lt: new Date(`${filters.endDate}T23:59:59.999Z`).toISOString(),
      },
    });
  }

  // ✅ `payment_date` 필터 적용
  if (filters.payment_date) {
    where.AND.push({
      tm: {
        some: {
          payment_date: {
            gte: new Date(
              `${filters.payment_date}T00:00:00.000Z`
            ).toISOString(),
            lt: new Date(`${filters.payment_date}T23:59:59.999Z`).toISOString(),
          },
        },
      },
    });
  }

  // ✅ `reservation_date` 필터 적용
  if (filters.reservation_date) {
    where.AND.push({
      tm: {
        some: {
          reservation_date: {
            gte: new Date(
              `${filters.reservation_date}T00:00:00.000Z`
            ).toISOString(),
            lt: new Date(
              `${filters.reservation_date}T23:59:59.999Z`
            ).toISOString(),
          },
        },
      },
    });
  }

  // ✅ `follow_up_time` 필터 적용 (날짜 범위)
  if (filters.follow_up_startDate && filters.follow_up_endDate) {
    where.AND.push({
      tm: {
        some: {
          follow_up_time: {
            gte: new Date(
              `${filters.follow_up_startDate}T00:00:00.000Z`
            ).toISOString(),
            lte: new Date(
              `${filters.follow_up_endDate}T23:59:59.999Z`
            ).toISOString(),
          },
        },
      },
    });
  }

  if (filters.reserver_name) {
    where.AND.push({
      OR: [
        { name: { contains: filters.reserver_name } },
        {
          tm: { some: { reserver_name: { contains: filters.reserver_name } } },
        },
      ],
    });
  }

  // ✅ `reserver_phone` 필터 적용
  if (filters.reserver_phone) {
    where.AND.push({
      OR: [
        { phone: filters.reserver_phone }, // customer_db의 phone 필드에서 검색
        { tm: { some: { reserver_phone: filters.reserver_phone } } }, // tm의 reserver_phone 필드에서 검색
      ],
    });
  }

  // ✅ `ip` 필터 적용
  if (filters.ip) {
    where.AND.push({ ip: filters.ip });
  }

  // ✅ `call_history` 필터 적용
  if (filters.call_history) {
    where.AND.push({ tm: { some: { call_history: filters.call_history } } });
  }

  // ✅ `visit_status` 필터 적용
  if (filters.visit_status) {
    where.AND.push({ tm: { some: { visit_status: filters.visit_status } } });
  }

  // ✅ `event_memo` 필터 적용
  if (filters.event_memo) {
    where.AND.push({
      tm: { some: { event_memo: { contains: filters.event_memo } } },
    });
  }

  // ✅ `call_memo` 필터 적용
  if (filters.call_memo) {
    where.AND.push({
      tm: { some: { call_memo: { contains: filters.call_memo } } },
    });
  }

  // 🔥 최적화: 먼저 전체 customer 조회 (정렬을 위해 tm.follow_up_time 포함)
  const allMatchingCustomers = await prisma.customer_db.findMany({
    where: {
      ...where,
      ...(filters._filteredCustomerIds && {
        id: { in: filters._filteredCustomerIds },
      }),
      data_status: 1,
    },
    select: {
      id: true,
      date: true,
      tm: {
        select: {
          follow_up_time: true,
        },
      },
    },
  });

  // 🔥 정렬 로직 (페이지네이션 전에)
  if (filters.follow_status !== undefined) {
    // 범위 설정 (재통화날짜 필터가 있으면 사용)
    const startTime = filters.follow_up_startDate
      ? new Date(`${filters.follow_up_startDate}T00:00:00.000Z`).getTime()
      : null;
    const endTime = filters.follow_up_endDate
      ? new Date(`${filters.follow_up_endDate}T23:59:59.999Z`).getTime()
      : null;

    allMatchingCustomers.sort((a, b) => {
      // 범위 내의 재통화날짜 중 가장 최신 것을 찾기
      let aTime = null;
      let bTime = null;

      if (a.tm && a.tm.length > 0) {
        const aTimes = a.tm
          .map(t => t.follow_up_time ? new Date(t.follow_up_time).getTime() : null)
          .filter(t => {
            if (!t) return false;
            if (startTime && endTime) {
              return t >= startTime && t <= endTime;
            }
            return true;
          });
        aTime = aTimes.length > 0 ? Math.max(...aTimes) : null;
      }

      if (b.tm && b.tm.length > 0) {
        const bTimes = b.tm
          .map(t => t.follow_up_time ? new Date(t.follow_up_time).getTime() : null)
          .filter(t => {
            if (!t) return false;
            if (startTime && endTime) {
              return t >= startTime && t <= endTime;
            }
            return true;
          });
        bTime = bTimes.length > 0 ? Math.max(...bTimes) : null;
      }

      const aDate = new Date(a.date).getTime();
      const bDate = new Date(b.date).getTime();

      if (aTime && bTime) {
        return filters.follow_status ? bTime - aTime : aTime - bTime;
      }
      if (aTime && !bTime) return -1;
      if (!aTime && bTime) return 1;
      return bDate - aDate;
    });
  } else {
    allMatchingCustomers.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  }

  // ✅ 전체 데이터 조회 (페이지네이션 없음 - 엑셀 다운로드용)
  const allCustomerIds = allMatchingCustomers.map(c => c.id);

  // 고객 데이터 조회 (전체 ID Deep Join)
  const customerRecords = await prisma.customer_db.findMany({
    where: {
      id: { in: allCustomerIds },
      data_status: 1,
    },
    orderBy: filters.follow_status === undefined ? { date: "desc" } : undefined,
    include: {
      tm: {
        include: {
          user: { select: { name: true } },
        },
      },
      url_code_setting_customer_db_url_code_setting_idTourl_code_setting: {
        include: {
          hospital_name_url_code_setting_hospital_name_idTohospital_name: true,
          advertising_company_url_code_setting_advertising_company_idToadvertising_company: true,
        },
      },
    },
  });

  // ✅ eventsOptionIds를 숫자(Int) 배열로 변환하고 NaN 제거
  const eventsOptionIds = [
    ...new Set(
      customerRecords.flatMap((record) => {
        const ids = [];
        if (record.events_option != null) {
          const eventId = Number(record.events_option);
          if (!isNaN(eventId)) ids.push(eventId); // 🔥 NaN이 아닐 때만 추가
        }
        if (
          record.url_code_setting_customer_db_url_code_setting_idTourl_code_setting &&
          record
            .url_code_setting_customer_db_url_code_setting_idTourl_code_setting
            .event_name_id
        ) {
          const eventNameId = Number(
            record
              .url_code_setting_customer_db_url_code_setting_idTourl_code_setting
              .event_name_id
          );
          if (!isNaN(eventNameId)) ids.push(eventNameId); // 🔥 NaN이 아닐 때만 추가
        }
        return ids;
      })
    ),
  ];

  // console.log("📌 변환된 eventsOptionIds:", eventsOptionIds); // 🚀 숫자 배열인지 확인!

  // ✅ `event_name` 테이블에서 조회
  let eventNameMap = {};
  if (eventsOptionIds.length > 0) {
    const eventNames = await prisma.event_name.findMany({
      where: {
        id: {
          in: eventsOptionIds, // ✅ 이제 정상적으로 숫자 배열이 들어감!
        },
      },
      select: {
        id: true,
        name: true,
      },
    });

    // console.log("📌 event_name 테이블에서 가져온 데이터:", eventNames);

    eventNames.forEach((event) => {
      eventNameMap[event.id] = event.name;
    });

    //console.log("📌 eventNameMap 최종 값:", eventNameMap);
  }

  // customer_db와 연결된 tm 데이터를 평탄화하여 하나의 결과 배열로 만듭니다.
  const flatResults = customerRecords.flatMap(({ tm, ...customerData }) =>
    tm && tm.length > 0
      ? tm.map((tmRecord) => ({ ...customerData, ...tmRecord }))
      : [customerData]
  );

  flatResults.sort((a, b) => {
    const aTime = new Date(a.follow_up_time).getTime() || 0;
    const bTime = new Date(b.follow_up_time).getTime() || 0;
    return filters.follow_status
      ? bTime - aTime // desc
      : aTime - bTime; // asc
  });

  // 각 결과에 hospital_name, event_name, advertising_company_name 필드를 추가합니다.
  const finalResults = flatResults.map((record) => {
    // tm 데이터가 있는 경우 tm 테이블의 customer_id를 id로 사용합니다.
    const id = record.customer_id || record.id;

    // url_code_setting에서 병원 이름 가져오기
    let hospitalName = null;
    if (
      record.url_code_setting_customer_db_url_code_setting_idTourl_code_setting &&
      record.url_code_setting_customer_db_url_code_setting_idTourl_code_setting
        .hospital_name_url_code_setting_hospital_name_idTohospital_name
    ) {
      hospitalName =
        record
          .url_code_setting_customer_db_url_code_setting_idTourl_code_setting
          .hospital_name_url_code_setting_hospital_name_idTohospital_name.name;
    }

    let eventName = null;

    if (record.events_option != null) {
      eventName = eventNameMap[record.events_option] || null;
    } else if (
      record.url_code_setting_customer_db_url_code_setting_idTourl_code_setting &&
      record.url_code_setting_customer_db_url_code_setting_idTourl_code_setting
        .event_name_id
    ) {
      const eventId =
        record
          .url_code_setting_customer_db_url_code_setting_idTourl_code_setting
          .event_name_id;

      //console.log("📌 event_name_id 가져온 값:", eventId);
      //console.log("📌 eventNameMap[eventId]:", eventNameMap[eventId]);

      eventName = eventNameMap[eventId] || null;
    }

    //console.log(`📌 최종 event_name 값:`, eventName);

    // 광고 회사 이름 가져오기
    let advertisingCompanyName = null;
    if (
      record.url_code_setting_customer_db_url_code_setting_idTourl_code_setting &&
      record.url_code_setting_customer_db_url_code_setting_idTourl_code_setting
        .advertising_company_url_code_setting_advertising_company_idToadvertising_company
    ) {
      advertisingCompanyName =
        record
          .url_code_setting_customer_db_url_code_setting_idTourl_code_setting
          .advertising_company_url_code_setting_advertising_company_idToadvertising_company
          .name;
    }

    return {
      id,
      name: record.name,
      reserver_name: record.reserver_name,
      reserver_phone: record.reserver_phone,
      phone: record.phone,
      ip: record.ip,
      date: record.date,
      hospital_name: hospitalName,
      event_name: eventName,
      advertising_company_name: advertisingCompanyName,
      call_history: record.call_history,
      follow_up_time: record.follow_up_time,
      call_count: record.call_count,
      call_memo: record.call_memo,
      user_id: record.user ? record.user.user_id : null,
      manager: record.user ? record.user.name : null,
      distribution_time: record.distribution_time,
      event_memo: record.event_memo,
      reservation_date: record.reservation_date,
      visit_status: record.visit_status,
      payment_date: record.payment_date,
      total_payment: record.total_payment,
      consultation_fee: record.consultation_fee,
    };
  });

  // 전체 데이터 반환
  const totalItems = finalResults.length;

  return { items: finalResults, totalItems };
};

// === Search Controller Functions ===
const searchMainDataController = async (req, res) => {
  log('API 호출: POST /tm/search/main', req.userId);
  try {
    const filters = req.body;
    // searchMainDataController 내부
    if (filters.dateRange) {
      filters.startDate = filters.dateRange.startDate;
      filters.endDate = filters.dateRange.endDate;
    }

    const { userId, role } = req;
    // role이 5, 6인 경우 hospital_name_id 조회 및 필터 추가
    if (role === 5 || role === 6) {
      const hospitalData = await getHospitalNameIdByUserId(userId);
      if (hospitalData) {
        // Role 6: 복수 병원 (배열)
        if (role === 6 && Array.isArray(hospitalData)) {
          filters.hospital_name_ids = hospitalData;
        } else {
          // Role 5: 단일 병원
          filters.hospital_name_id = hospitalData;
        }
      } else {
        return res
          .status(404)
          .json({ error: "해당 사용자의 병원 ID를 찾을 수 없습니다." });
      }
    }

    // customer_db 필터 여부 확인
    const customerFields = new Set([
      "date",
      "hospital_name_id",
      "advertising_company_id",
    ]);
    const useCustomerDb = Object.keys(filters).some((key) =>
      customerFields.has(key)
    );

    // 해당 필터에 맞는 데이터 조회 (hospitalNameId 전달 - 창원 전용 중복 체크용)
    const { hospitalNameId } = req;
    const result = await searchMainData(filters, useCustomerDb, hospitalNameId);

    res.status(200).json(result);
  } catch (error) {
    console.error("검색 API 중 오류:", error);
    res.status(500).json({ error: "데이터 검색에 실패했습니다." });
  }
};

const searchMainAllDataController = async (req, res) => {
  log('API 호출: POST /tm/search/main-all', req.userId);
  try {
    const filters = req.body;
    // 날짜 필터 변환 로직 추가
    if (filters.dateRange) {
      filters.startDate = filters.dateRange.startDate;
      filters.endDate = filters.dateRange.endDate;
    }

    const { userId, role } = req;
    // role이 5, 6인 경우 hospital_name_id 조회 및 필터 추가
    if (role === 5 || role === 6) {
      const hospitalData = await getHospitalNameIdByUserId(userId);
      if (hospitalData) {
        // Role 6: 복수 병원 (배열)
        if (role === 6 && Array.isArray(hospitalData)) {
          filters.hospital_name_ids = hospitalData;
        } else {
          // Role 5: 단일 병원
          filters.hospital_name_id = hospitalData;
        }
      } else {
        return res
          .status(404)
          .json({ error: "해당 사용자의 병원 ID를 찾을 수 없습니다." });
      }
    }

    // customer_db 필터 여부 확인
    const customerFields = new Set([
      "date",
      "hospital_name_id",
      "advertising_company_id",
    ]);
    const useCustomerDb = Object.keys(filters).some((key) =>
      customerFields.has(key)
    );

    // 해당 필터에 맞는 데이터 조회 (hospitalNameId 전달 - 창원 전용 중복 체크용)
    const { hospitalNameId } = req;
    const result = await searchMainAllData(filters, useCustomerDb, hospitalNameId);

    res.status(200).json(result);
  } catch (error) {
    console.error("검색 API 중 오류:", error);
    res.status(500).json({ error: "데이터 검색에 실패했습니다." });
  }
};

// === Check Duplicate For Hospital Controller (user_id 74 전용) ===
const checkDuplicateForHospitalController = async (req, res) => {
  log('API 호출: POST /tm/search/duplicate-for-hospital', req.userId);
  try {
    const { userId } = req;
    const { ip, phone } = req.body;

    // user_id 74 전용 체크
    if (userId !== 74) {
      return res.status(403).json({
        success: false,
        msg: "이 기능은 user_id 74 전용입니다.",
      });
    }

    // 필수 파라미터 체크
    if (!ip && !phone) {
      return res.status(400).json({
        success: false,
        msg: "ip 또는 phone 중 하나는 필수입니다.",
      });
    }

    // user_id로 hospital_name_id 조회
    const hospitalNameId = await getHospitalNameIdByUserId(userId);
    
    if (!hospitalNameId) {
      return res.status(404).json({
        success: false,
        msg: "해당 사용자의 병원 ID를 찾을 수 없습니다.",
      });
    }

    // 중복 체크 실행
    const result = await checkDuplicateForHospital(ip, phone, hospitalNameId);

    res.status(200).json({
      success: true,
      data: result,
      msg: "중복 체크 완료",
    });
  } catch (error) {
    console.error("병원별 중복 체크 중 오류:", error);
    res.status(500).json({
      success: false,
      msg: "중복 체크에 실패했습니다.",
    });
  }
};

module.exports = {
  searchMainData,
  searchMainAllData,
  searchMainDataController,
  searchMainAllDataController,
  checkDuplicateForHospital,
  checkDuplicateForHospitalController,
};