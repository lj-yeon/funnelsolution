const prisma = require("../../../../lib/prisma");

// 타임스탬프 로그 함수
const log = (message, userId = null) => {
  const now = new Date().toISOString().replace('T', ' ').substring(0, 19);
  const userInfo = userId ? ` [user:${userId}]` : '';
  console.log(`[${now}] [tm/duplicate]${userInfo} ${message}`);
};

// === Duplicate Data Handling Functions ===
const findDuplicateMemos = async ({ phone, ip }) => {
  // 1. customer_db에서 필요한 필드 모두 조회
  const customers = await prisma.customer_db.findMany({
    where: {
      OR: [phone ? { phone } : undefined, ip ? { ip } : undefined].filter(
        Boolean
      ),
    },
    orderBy: [{ date: "asc" }],
    select: {
      id: true,
      date: true,
      phone: true,
      ip: true,
      name: true,
      url_code_setting_id: true,
      data_status: true,
    },
  });

  if (!customers || customers.length === 0) return null;

  // 2. 같은 날짜 중 가장 오래된 것만 남기기
  const uniqueDateMap = new Map();
  customers.forEach((c) => {
    const dateOnly = c.date.toISOString().slice(0, 10);
    if (!uniqueDateMap.has(dateOnly)) {
      uniqueDateMap.set(dateOnly, c);
    }
  });
  const filteredCustomers = customers;

  // 3. url_code_setting_id로 url_code_setting, event_name, hospital_name, advertising_company 정보 조회
  const urlCodeSettingIds = filteredCustomers
    .map((c) => c.url_code_setting_id)
    .filter(Boolean);

  let urlCodeSettingMap = {};
  if (urlCodeSettingIds.length > 0) {
    const urlCodeSettings = await prisma.url_code_setting.findMany({
      where: { id: { in: urlCodeSettingIds } },
      select: {
        id: true,
        ad_title: true,
        event_name_id: true,
        hospital_name_id: true,
        advertising_company_id: true,
      },
    });
    urlCodeSettingMap = Object.fromEntries(
      urlCodeSettings.map((u) => [u.id, u])
    );
  }

  // 4. 각 id로 name 조회 (event_name, hospital_name, advertising_company)
  const eventNameIds = [];
  const hospitalNameIds = [];
  const advertisingCompanyIds = [];
  Object.values(urlCodeSettingMap).forEach((u) => {
    if (u.event_name_id) eventNameIds.push(u.event_name_id);
    if (u.hospital_name_id) hospitalNameIds.push(u.hospital_name_id);
    if (u.advertising_company_id)
      advertisingCompanyIds.push(u.advertising_company_id);
  });

  // 중복 제거 (null, undefined, NaN 제거)
  const uniq = (arr) => {
    const filtered = arr.filter(id => id != null && id !== undefined && id !== '');
    const numbers = filtered.map(Number).filter(num => !isNaN(num));
    return [...new Set(numbers)];
  };

  const uniqueEventNameIds = uniq(eventNameIds);
  const uniqueHospitalNameIds = uniq(hospitalNameIds);
  const uniqueAdvertisingCompanyIds = uniq(advertisingCompanyIds);

  const [eventNames, hospitalNames, advertisingCompanies] = await Promise.all([
    uniqueEventNameIds.length > 0
      ? prisma.event_name.findMany({
          where: { id: { in: uniqueEventNameIds } },
          select: { id: true, name: true },
        })
      : Promise.resolve([]),
    uniqueHospitalNameIds.length > 0
      ? prisma.hospital_name.findMany({
          where: { id: { in: uniqueHospitalNameIds } },
          select: { id: true, name: true },
        })
      : Promise.resolve([]),
    uniqueAdvertisingCompanyIds.length > 0
      ? prisma.advertising_company.findMany({
          where: { id: { in: uniqueAdvertisingCompanyIds } },
          select: { id: true, name: true },
        })
      : Promise.resolve([]),
  ]);

  const eventNameMap = Object.fromEntries(
    eventNames.map((e) => [e.id, e.name])
  );
  const hospitalNameMap = Object.fromEntries(
    hospitalNames.map((h) => [h.id, h.name])
  );
  const advertisingCompanyMap = Object.fromEntries(
    advertisingCompanies.map((a) => [a.id, a.name])
  );

  // 5. 모든 고객의 메모를 한 번에 조회 (N+1 쿼리 방지)
  const customerIds = filteredCustomers.map((c) => c.id);
  const allMemos = await prisma.tm.findMany({
    where: { customer_id: { in: customerIds } },
    select: { customer_id: true, call_memo: true, event_memo: true },
  });

  // customer_id별로 메모 그룹화
  const memoMap = {};
  allMemos.forEach((memo) => {
    if (!memoMap[memo.customer_id]) {
      memoMap[memo.customer_id] = [];
    }
    memoMap[memo.customer_id].push({
      call_memo: memo.call_memo,
      event_memo: memo.event_memo,
    });
  });

  // 6. 각 customer별로 추가 정보 붙이기 (DB 조회 없이 메모리에서 처리)
  const customersWithMemos = filteredCustomers.map((c) => {
    const urlSetting = urlCodeSettingMap[c.url_code_setting_id] || {};
    return {
      id: c.id,
      name: c.name,
      phone: c.phone,
      ip: c.ip,
      date: c.date,
      data_status: c.data_status,
      ad_title: urlSetting.ad_title || "-",
      event_name: eventNameMap[urlSetting.event_name_id] || "-",
      hospital_name: hospitalNameMap[urlSetting.hospital_name_id] || "-",
      advertising_company:
        advertisingCompanyMap[urlSetting.advertising_company_id] || "-",
      tm_memos: memoMap[c.id] || [],
    };
  });

  return {
    customers: customersWithMemos,
  };
};

// === Duplicate Controller Functions ===
const duplicateSearchController = async (req, res) => {
  log('API 호출: POST /tm/search/duplicate', req.userId);
  try {
    const { phone, ip } = req.body;

    if (!phone && !ip) {
      return res
        .status(400)
        .json({ error: "phone 또는 ip 중 하나는 필수입니다." });
    }

    const result = await findDuplicateMemos({ phone, ip });

    if (!result) {
      return res
        .status(404)
        .json({ error: "해당 전화번호 또는 IP의 고객 데이터가 없습니다." });
    }

    res.json(result);
  } catch (error) {
    log(`API 오류: POST /tm/search/duplicate - ${error.message}`);
    res.status(500).json({
      error: "중복 데이터 조회 중 오류가 발생했습니다.",
      message: error.message
    });
  }
};

module.exports = {
  findDuplicateMemos,
  duplicateSearchController,
};