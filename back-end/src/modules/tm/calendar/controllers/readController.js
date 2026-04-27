const prisma = require("../../../../lib/prisma");

// 타임스탬프 로그 함수
const log = (message, userId = null) => {
  const now = new Date().toISOString().replace('T', ' ').substring(0, 19);
  const userInfo = userId ? ` [user:${userId}]` : '';
  console.log(`[${now}] [tm]${userInfo} ${message}`);
};

// 상수 정의
const STATUS = {
  ACTIVE: 1
};

const VALIDATION_LIMITS = {
  YEAR_MIN: 1900,
  YEAR_MAX: 2100,
  MONTH_MIN: 1,
  MONTH_MAX: 12
};

// 입력 검증 함수
const validateReservationParams = (hospital_name_id, year, month) => {
  if (!hospital_name_id || !year || !month) {
    return "hospital_name_id, year, month는 필수입니다.";
  }

  const hospitalId = parseInt(hospital_name_id, 10);
  const yearNum = parseInt(year, 10);
  const monthNum = parseInt(month, 10);

  if (isNaN(hospitalId) || hospitalId <= 0) {
    return "유효하지 않은 병원 ID입니다.";
  }

  if (isNaN(yearNum) || yearNum < VALIDATION_LIMITS.YEAR_MIN || yearNum > VALIDATION_LIMITS.YEAR_MAX) {
    return `연도는 ${VALIDATION_LIMITS.YEAR_MIN}-${VALIDATION_LIMITS.YEAR_MAX} 범위여야 합니다.`;
  }

  if (isNaN(monthNum) || monthNum < VALIDATION_LIMITS.MONTH_MIN || monthNum > VALIDATION_LIMITS.MONTH_MAX) {
    return `월은 ${VALIDATION_LIMITS.MONTH_MIN}-${VALIDATION_LIMITS.MONTH_MAX} 범위여야 합니다.`;
  }

  return null;
};

// 병원 목록 조회 (자체 구현)
const getHospitals = async (req, res) => {
  log('API 호출: GET /tm/calendar/hospitals', req.userId);
  try {
    const hospitals = await getHospitalsFromDB();
    
    return res.status(200).json({
      success: true,
      data: hospitals,
      msg: "병원 목록을 성공적으로 조회했습니다."
    });
  } catch (error) {
    console.error("병원 목록 조회 오류:", error.message);
    return res.status(500).json({
      success: false,
      data: null,
      msg: "병원 목록 조회 중 오류가 발생했습니다."
    });
  }
};

// 예약 데이터 조회 (기존 API 호환)
const getReservations = async (req, res) => {
  log('API 호출: GET /tm/calendar/reservations', req.userId);
  const { hospital_name_id, year, month } = req.query;

  try {
    // 입력 검증
    const validationError = validateReservationParams(hospital_name_id, year, month);
    if (validationError) {
      return res.status(400).json({
        success: false,
        data: null,
        msg: validationError
      });
    }

    const reservations = await getReservationData(
      parseInt(hospital_name_id, 10),
      parseInt(year, 10),
      parseInt(month, 10)
    );

    return res.status(200).json({
      success: true,
      data: reservations,
      msg: "예약 데이터를 성공적으로 조회했습니다."
    });
  } catch (error) {
    console.error("캘린더 예약 조회 오류:", error.message);
    return res.status(500).json({
      success: false,
      data: null,
      msg: error.message || "서버 오류가 발생했습니다."
    });
  }
};

// Event ID 추출 및 정리 함수
const extractEventIds = (reservations) => {
  const eventNameIds = new Set();
  
  reservations.forEach(reservation => {
    const customer = reservation.customer_db;
    
    if (customer?.events_option) {
      const eventId = Number(customer.events_option);
      if (!isNaN(eventId)) {
        eventNameIds.add(eventId);
      }
    }
    
    if (customer?.url_code_setting_customer_db_url_code_setting_idTourl_code_setting?.event_name_id) {
      const eventIds = customer.url_code_setting_customer_db_url_code_setting_idTourl_code_setting.event_name_id.split(",");
      eventIds.forEach(id => {
        const eventId = Number(id.trim());
        if (!isNaN(eventId)) {
          eventNameIds.add(eventId);
        }
      });
    }
  });
  
  return Array.from(eventNameIds);
};

// Event 데이터 처리 함수
const processEventName = (customer, eventNameMap) => {
  if (customer?.events_option) {
    const eventId = Number(customer.events_option);
    return eventNameMap[eventId] || null;
  }
  
  if (customer?.url_code_setting_customer_db_url_code_setting_idTourl_code_setting?.event_name_id) {
    const firstEventId = Number(customer.url_code_setting_customer_db_url_code_setting_idTourl_code_setting.event_name_id.split(",")[0]);
    return eventNameMap[firstEventId] || null;
  }
  
  return null;
};

// 날짜 범위 설정 함수 - UTC 기준으로 생성하여 타임존 문제 해결
const getDateRange = (year, month) => {
  const startDate = new Date(Date.UTC(year, month - 1, 1, 0, 0, 0, 0));
  const endDate = new Date(Date.UTC(year, month, 1, 0, 0, 0, 0));
  return { startDate, endDate };
};

// 최적화된 예약 데이터 조회
const getReservationData = async (hospital_name_id, year, month) => {
  try {
    const { startDate, endDate } = getDateRange(year, month);

    // 예약 데이터와 event 데이터를 병렬로 조회 (예약이 있을 때만)
    const reservations = await prisma.tm.findMany({
      where: {
        reservation_date: {
          gte: startDate,
          lt: endDate,
        },
        customer_db: {
          data_status: STATUS.ACTIVE,
          url_code_setting_customer_db_url_code_setting_idTourl_code_setting: {
            hospital_name_id: hospital_name_id
          }
        }
      },
      select: {
        id: true,
        customer_id: true,
        reservation_date: true,
        reserver_name: true,
        reserver_phone: true,
        visit_status: true,
        customer_db: {
          select: {
            events_option: true,
            url_code_setting_customer_db_url_code_setting_idTourl_code_setting: {
              select: {
                event_name_id: true
              }
            }
          }
        }
      },
      orderBy: {
        reservation_date: 'asc'
      }
    });

    if (reservations.length === 0) {
      return [];
    }

    // Event ID 추출 및 Event 데이터 조회를 병렬로 수행
    const eventNameIds = extractEventIds(reservations);
    
    let eventNameMap = {};
    if (eventNameIds.length > 0) {
      const eventNames = await prisma.event_name.findMany({
        where: {
          id: { in: eventNameIds }
        },
        select: {
          id: true,
          name: true
        }
      });
      
      eventNameMap = eventNames.reduce((map, event) => {
        map[event.id] = event.name;
        return map;
      }, {});
    }

    // 데이터 처리 및 반환
    return reservations.map(reservation => ({
      id: reservation.id,
      customer_id: reservation.customer_id,
      reservation_date: reservation.reservation_date,
      reserver_name: reservation.reserver_name,
      reserver_phone: reservation.reserver_phone,
      visit_status: reservation.visit_status,
      event_name: processEventName(reservation.customer_db, eventNameMap)
    }));
    
  } catch (error) {
    console.error("예약 데이터 조회 오류:", error.message);
    throw new Error("예약 데이터를 가져오는 중 오류가 발생했습니다.");
  }
};

// 병원 목록 조회 DB 함수
const getHospitalsFromDB = async () => {
  try {
    const hospitals = await prisma.hospital_name.findMany({
      where: { status: STATUS.ACTIVE },
      select: {
        id: true,
        public_name: true,
        hospital_code: true
      },
      orderBy: { hospital_code: 'asc' }
    });

    return hospitals.map(hospital => ({
      id: hospital.id,
      public_name: hospital.public_name
    }));
  } catch (error) {
    console.error("병원 목록 DB 조회 오류:", error.message);
    throw new Error("병원 목록을 가져오는 중 오류가 발생했습니다.");
  }
};

module.exports = {
  getReservations,
  getHospitals,
};