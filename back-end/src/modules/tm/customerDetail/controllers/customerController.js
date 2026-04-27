const prisma = require("../../../../lib/prisma");

// 고객 ID로 상세 정보 조회 (관련 고객, TM 데이터 포함)
const getCustomerById = async (req, res) => {
  const { customer_id } = req.params;
  const userRole = req.role;
  const userHospitalId = req.hospitalNameId;
  const userHospitalIds = req.hospitalNameIds;

  try {
    const customerData = await getCustomerDataById(
      Number(customer_id),
      userRole,
      userHospitalId,
      userHospitalIds
    );

    if (!customerData) {
      return res.status(404).json({
        success: false,
        data: null,
        msg: "고객 정보를 찾을 수 없습니다."
      });
    }

    return res.status(200).json({
      success: true,
      data: customerData,
      msg: "고객 정보를 성공적으로 조회했습니다."
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      data: null,
      msg: "고객 데이터 조회 중 오류가 발생했습니다."
    });
  }
};

// 고객 상세 데이터 조회 내부 함수
const getCustomerDataById = async (id, userRole, userHospitalId, userHospitalIds) => {
  try {
    // 1. customer_db에서 기본 고객 정보 가져오기
    // Role 6: 여러 병원 조회 가능, Role 7: 단일 병원만 조회 가능
    const whereCondition = { id: parseInt(id) };

    if (userRole === 6 && userHospitalIds) {
      // Role 6: 여러 병원 조회 가능 (IN 조건)
      whereCondition.url_code_setting_customer_db_url_code_setting_idTourl_code_setting = {
        hospital_name_id: { in: userHospitalIds }
      };
    } else if (userRole === 7) {
      // Role 7: 단일 병원만 조회 가능
      whereCondition.url_code_setting_customer_db_url_code_setting_idTourl_code_setting = {
        hospital_name_id: userHospitalId
      };
    }

    const customer = await prisma.customer_db.findFirst({
      where: whereCondition,
      select: {
        id: true,
        url_code_setting_id: true,
        customer_option: true,
        phone: true,
        name: true,
        date: true,
        events_option: true,
      },
    });

    if (!customer) {
      return null;
    }

    // 2. 병원 ID 가져오기
    let hospitalNameId = null;
    if (customer.url_code_setting_id) {
      const urlCodeSetting = await prisma.url_code_setting.findFirst({
        where: { id: customer.url_code_setting_id },
        select: { hospital_name_id: true },
      });
      hospitalNameId = urlCodeSetting?.hospital_name_id || null;
    }

    // 3. 전화번호 일치 + 같은 병원 고객 찾기
    const phoneMatch = await prisma.customer_db.findMany({
      where: {
        phone: customer.phone,
        id: { not: customer.id },
        data_status: 1,
        url_code_setting_customer_db_url_code_setting_idTourl_code_setting: {
          hospital_name_id: hospitalNameId,
        },
      },
      select: {
        id: true,
        name: true,
        date: true,
        tm: {
          where: {
            OR: [
              { call_memo: { not: null, not: "" } },
              { event_memo: { not: null, not: "" } },
            ],
          },
          select: {
            call_memo: true,
            event_memo: true,
          },
        },
      },
      orderBy: { date: "desc" },
    });

    const phoneCustomerIds = phoneMatch.map((c) => c.id);

    const phoneMatchesWithType = phoneMatch.map((cust) => ({
      customer_id: cust.id,
      customer_name: cust.name,
      customer_date: cust.date,
      match_type: "phone",
      tm_memos: cust.tm.map((tm) => ({
        call_memo: tm.call_memo,
        event_memo: tm.event_memo,
      })),
    }));

    // 4. 예약자 전화번호 일치 + 같은 병원 고객 찾기
    let reserverPhoneMatch = await prisma.tm.findMany({
      where: {
        reserver_phone: customer.phone,
        customer_db: {
          id: { not: customer.id },
          data_status: 1,
          url_code_setting_customer_db_url_code_setting_idTourl_code_setting: {
            hospital_name_id: hospitalNameId,
          },
        },
        OR: [
          { call_memo: { not: null, not: "" } },
          { event_memo: { not: null, not: "" } },
        ],
      },
      select: {
        id: true,
        customer_id: true,
        call_memo: true,
        event_memo: true,
        customer_db: {
          select: { name: true, date: true },
        },
      },
    });

    // phoneMatch에 이미 포함된 customer_id는 제외
    reserverPhoneMatch = reserverPhoneMatch.filter(
      (item) => !phoneCustomerIds.includes(item.customer_id)
    );

    // 같은 customer_id끼리 메모 묶기
    const reserverMap = new Map();
    reserverPhoneMatch.forEach((item) => {
      if (!reserverMap.has(item.customer_id)) {
        reserverMap.set(item.customer_id, {
          customer_id: item.customer_id,
          customer_name: item.customer_db.name,
          customer_date: item.customer_db.date,
          match_type: "reserver_phone",
          tm_memos: [],
        });
      }
      reserverMap.get(item.customer_id).tm_memos.push({
        call_memo: item.call_memo,
        event_memo: item.event_memo,
      });
    });

    // 5. 매체, 이벤트, 병원 이름 정보 가져오기
    const urlCodeSettingId = customer.url_code_setting_id;
    let hospital = null;
    let advertisingCompany = null;
    let adTitle = null;
    let adNumber = null;
    let sourceLink = null;
    let eventName = null;
    
    if (urlCodeSettingId) {
      const urlCodeSetting = await prisma.url_code_setting.findFirst({
        where: { id: urlCodeSettingId },
        select: {
          hospital_name_id: true,
          advertising_company_id: true,
          ad_title: true,
          ad_number: true,
          source_link: true,
          event_name_id: true,
        },
      });

      // 병원, 광고사, 이벤트 이름 병렬 조회
      const [hospitalResult, advertisingCompanyResult, eventNameSetting] =
        await Promise.all([
          urlCodeSetting?.hospital_name_id
            ? prisma.hospital_name.findFirst({
                where: { id: urlCodeSetting.hospital_name_id },
                select: { name: true, public_name: true },
              })
            : null,
          urlCodeSetting?.advertising_company_id
            ? prisma.advertising_company.findFirst({
                where: { id: urlCodeSetting.advertising_company_id },
                select: { name: true },
              })
            : null,
          // 고객별 이벤트 옵션 우선, 없으면 URL 설정의 이벤트
          customer.events_option
            ? prisma.event_name.findFirst({
                where: { id: Number(customer.events_option) },
                select: { name: true },
              })
            : urlCodeSetting?.event_name_id
            ? prisma.event_name.findFirst({
                where: {
                  id: Number(urlCodeSetting.event_name_id.split(",")[0]),
                },
                select: { name: true },
              })
            : null,
        ]);

      hospital = hospitalResult?.public_name || hospitalResult?.name || null;
      advertisingCompany = advertisingCompanyResult?.name || null;
      eventName = eventNameSetting?.name || null;
      adTitle = urlCodeSetting?.ad_title || null;
      adNumber = urlCodeSetting?.ad_number || null;
      sourceLink = urlCodeSetting?.source_link || null;
    }

    // 6. 고객의 TM 데이터들 가져오기
    const tmData = await prisma.tm.findMany({
      where: { customer_id: customer.id },
      select: {
        id: true,
        call_history: true,
        call_count: true,
        reservation_date: true,
        reserver_name: true,
        reserver_phone: true,
        payment_date: true,
        visit_status: true,
        event_memo: true,
        call_memo: true,
        follow_up_time: true,
        total_payment: true,
        consultation_fee: true,
        user_id: true,
      },
    });

    // 6-1. 각 TM에 대한 notification 조회
    const tmDataWithNotifications = await Promise.all(
      tmData.map(async (tm) => {
        const notification = await prisma.tm_notifications.findFirst({
          where: {
            customer_id: customer.id,
            user_id: tm.user_id,
            status: 0
          },
          orderBy: { created_at: 'desc' },
          select: { id: true }
        });
        return {
          ...tm,
          notification_id: notification?.id || null
        };
      })
    );

    // 7. TM 데이터에 사용자 이름 매핑
    const userIds = tmDataWithNotifications.map((tm) => tm.user_id).filter(Boolean);
    const users = await prisma.user.findMany({
      where: {
        user_id: { in: userIds },
        is_active: true,
      },
      select: {
        user_id: true,
        name: true,
      },
    });

    const tmDataEnhanced = tmDataWithNotifications.map((tm) => ({
      ...tm,
      user_name:
        users.find((user) => user.user_id === tm.user_id)?.name ||
        "담당자 없음",
    }));

    // 8. 최종 데이터 반환
    return {
      ...customer,
      hospital_name: hospital,
      advertising_company_name: advertisingCompany,
      event_name: eventName,
      ad_title: adTitle,
      ad_number: adNumber,
      source_link: sourceLink,
      tm_data: tmDataEnhanced,
      other_customers_with_tm_memos: [
        ...phoneMatchesWithType,
        ...Array.from(reserverMap.values()),
      ],
    };
  } catch (error) {
    throw error;
  }
};

module.exports = {
  getCustomerById,
};