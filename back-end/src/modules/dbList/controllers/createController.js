// modules/dbList/controllers/createController.js
const prisma = require("../../../lib/prisma");

// 타임스탬프 로그 함수
const log = (message, userId = null) => {
  const now = new Date().toISOString().replace('T', ' ').substring(0, 19);
  const userInfo = userId ? ` [user:${userId}]` : '';
  console.log(`[${now}] [dbList]${userInfo} ${message}`);
};

// ==================== MODEL FUNCTIONS ====================

// 고객 데이터 생성
const createCustomer = async (data) => {
  // 입력 데이터 정제 및 검증
  const cleanData = {
    name: data.name ? data.name.trim() : "",
    phone: data.phone ? data.phone.trim() : "",
    url_code: data.url_code ? data.url_code.trim() : "",
    dividend_status: data.dividend_status || null,
    date: data.date ? new Date(data.date) : new Date(),
    initial_status: data.initial_status || null,
    no_answer_count: Number(data.no_answer_count) || 0,
    recall_request_at: data.recall_request_at ? new Date(data.recall_request_at) : null,
    visit_status: data.visit_status || null,
    data_status: 1, // 기본값으로 활성 상태 설정
    ip: data.ip ? data.ip.trim() : null,
    url_code_setting_id: data.url_code_setting_id || null,
    events_option: data.events_option || null,
    customer_option: data.customer_option || null,
  };

  return await prisma.customer_db.create({
    data: cleanData,
  });
};

// ==================== CONTROLLER FUNCTIONS ====================

// 전화번호 형식 검증 유틸리티
const validatePhoneNumber = (phone) => {
  // 한국 전화번호 패턴 (010, 011, 016, 017, 018, 019 + 8자리 숫자)
  const phoneRegex = /^01[016789]-?\d{3,4}-?\d{4}$/;
  const cleanPhone = phone.replace(/[^\d]/g, '');
  return cleanPhone.length >= 10 && cleanPhone.length <= 11;
};

// 중복 고객 확인
const checkDuplicateCustomer = async (phone, ip) => {
  const whereConditions = [];
  if (phone) whereConditions.push({ phone: phone.trim() });
  if (ip) whereConditions.push({ ip: ip.trim() });

  if (whereConditions.length === 0) return null;

  return await prisma.customer_db.findFirst({
    where: {
      OR: whereConditions,
      data_status: 1, // 활성 상태인 고객만 체크
    },
    select: {
      id: true,
      name: true,
      phone: true,
      ip: true,
      date: true,
    },
  });
};

// 고객 데이터 제출
const submitCustomerData = async (req, res) => {
  log('API 호출: POST /', req.userId);
  try {
    const { urlCode, name, phone, ip, ...additionalData } = req.body;

    // 계산식: 필수 필드 검증
    if (!name || name.trim() === "") {
      return res.status(400).json({
        success: false,
        data: null,
        msg: "고객 이름은 필수 입력 항목입니다.",
      });
    }

    if (!phone || phone.trim() === "") {
      return res.status(400).json({
        success: false,
        data: null,
        msg: "전화번호는 필수 입력 항목입니다.",
      });
    }

    // 계산식: 전화번호 형식 검증
    if (!validatePhoneNumber(phone)) {
      return res.status(400).json({
        success: false,
        data: null,
        msg: "올바른 전화번호 형식이 아닙니다.",
      });
    }

    // 호출: 중복 고객 확인
    const duplicateCustomer = await checkDuplicateCustomer(phone, ip);
    if (duplicateCustomer) {
      return res.status(409).json({
        success: false,
        data: {
          duplicateCustomer: {
            id: duplicateCustomer.id,
            name: duplicateCustomer.name,
            phone: duplicateCustomer.phone,
            registeredAt: duplicateCustomer.date,
          },
        },
        msg: "이미 등록된 고객 정보입니다.",
      });
    }

    // 계산식: 데이터 정제
    const customerData = {
      name: name.trim(),
      phone: phone.trim(),
      ip: ip ? ip.trim() : null,
      url_code: urlCode || "",
      dividend_status: additionalData.dividend_status || null,
      date: additionalData.date ? new Date(additionalData.date) : new Date(),
      initial_status: additionalData.initial_status || null,
      no_answer_count: Number(additionalData.no_answer_count) || 0,
      recall_request_at: additionalData.recall_request_at ? new Date(additionalData.recall_request_at) : null,
      visit_status: additionalData.visit_status || null,
      url_code_setting_id: additionalData.url_code_setting_id || null,
      events_option: additionalData.events_option || null,
      customer_option: additionalData.customer_option || null,
    };

    // 호출: 데이터베이스에 새 고객 생성
    const newCustomer = await createCustomer(customerData);

    // 계산식: 응답 데이터 구성
    return res.status(201).json({
      success: true,
      data: {
        id: newCustomer.id,
        name: newCustomer.name,
        phone: newCustomer.phone,
        registeredAt: newCustomer.date,
      },
      msg: "고객 데이터가 성공적으로 등록되었습니다.",
    });
  } catch (error) {
    console.error("고객 데이터 등록 오류:", error);

    // 데이터베이스 제약 조건 위반 등의 특정 오류 처리
    if (error.code === 'P2002') {
      return res.status(409).json({
        success: false,
        data: null,
        msg: "데이터베이스 제약 조건 위반: 중복된 데이터입니다.",
      });
    }

    if (error.code === 'P2003') {
      return res.status(400).json({
        success: false,
        data: null,
        msg: "참조 무결성 위반: 관련 데이터가 존재하지 않습니다.",
      });
    }

    return res.status(500).json({
      success: false,
      data: null,
      msg: "고객 데이터 등록 중 오류가 발생했습니다.",
    });
  }
};

module.exports = {
  submitCustomerData,
  validatePhoneNumber,
  checkDuplicateCustomer,
};