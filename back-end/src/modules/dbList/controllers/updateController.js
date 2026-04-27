// modules/dbList/controllers/updateController.js
const prisma = require("../../../lib/prisma");

// 타임스탬프 로그 함수
const log = (message, userId = null) => {
  const now = new Date().toISOString().replace('T', ' ').substring(0, 19);
  const userInfo = userId ? ` [user:${userId}]` : '';
  console.log(`[${now}] [dbList]${userInfo} ${message}`);
};

// ==================== MODEL FUNCTIONS ====================

// 고객 데이터 업데이트 전 검증
const validateUpdateData = (data) => {
  const errors = [];

  // 이름 검증
  if (data.name !== undefined && (!data.name || data.name.trim() === "")) {
    errors.push("고객 이름은 비워둘 수 없습니다.");
  }

  // 전화번호 검증
  if (data.phone !== undefined) {
    if (!data.phone || data.phone.trim() === "") {
      errors.push("전화번호는 비워둘 수 없습니다.");
    } else {
      const phoneRegex = /^01[016789]-?\d{3,4}-?\d{4}$/;
      const cleanPhone = data.phone.replace(/[^\d]/g, '');
      if (cleanPhone.length < 10 || cleanPhone.length > 11) {
        errors.push("올바른 전화번호 형식이 아닙니다.");
      }
    }
  }

  // no_answer_count 검증
  if (data.no_answer_count !== undefined && isNaN(Number(data.no_answer_count))) {
    errors.push("미응답 횟수는 숫자여야 합니다.");
  }

  return errors;
};

// 고객 데이터 업데이트
const updateCustomer = async (id, data) => {
  // 업데이트할 데이터 정제
  const updateData = {};

  // 수정 가능한 필드들만 추가
  if (data.name !== undefined) updateData.name = data.name.trim();
  if (data.phone !== undefined) updateData.phone = data.phone.trim();
  if (data.ip !== undefined) updateData.ip = data.ip ? data.ip.trim() : null;
  if (data.url_code !== undefined) updateData.url_code = data.url_code;
  if (data.dividend_status !== undefined) updateData.dividend_status = data.dividend_status;
  if (data.date !== undefined) updateData.date = data.date ? new Date(data.date) : null;
  if (data.initial_status !== undefined) updateData.initial_status = data.initial_status;
  if (data.no_answer_count !== undefined) updateData.no_answer_count = Number(data.no_answer_count) || 0;
  if (data.recall_request_at !== undefined) {
    updateData.recall_request_at = data.recall_request_at ? new Date(data.recall_request_at) : null;
  }
  if (data.visit_status !== undefined) updateData.visit_status = data.visit_status;
  if (data.events_option !== undefined) updateData.events_option = data.events_option;
  if (data.customer_option !== undefined) updateData.customer_option = data.customer_option;

  return await prisma.customer_db.update({
    where: { id: parseInt(id) },
    data: updateData,
  });
};

// 데이터 상태 업데이트 (삭제/복원 기능)
const updateDataStatus = async (ids, data_status) => {
  return await prisma.customer_db.updateMany({
    where: { id: { in: ids } },
    data: { data_status: data_status },
  });
};

// ==================== CONTROLLER FUNCTIONS ====================

// 고객 데이터 수정
const updateCustomerData = async (req, res) => {
  log(`API 호출: PUT /${req.params.id}`, req.userId);
  try {
    const { id } = req.params;
    const updateData = req.body;

    // 계산식: ID 유효성 검증
    if (!id || isNaN(parseInt(id))) {
      return res.status(400).json({
        success: false,
        data: null,
        msg: "유효한 고객 ID가 필요합니다.",
      });
    }

    // 계산식: 업데이트할 데이터 유효성 검증
    if (!updateData || Object.keys(updateData).length === 0) {
      return res.status(400).json({
        success: false,
        data: null,
        msg: "업데이트할 데이터가 없습니다.",
      });
    }

    // 계산식: 데이터 유효성 검증
    const validationErrors = validateUpdateData(updateData);
    if (validationErrors.length > 0) {
      return res.status(400).json({
        success: false,
        data: null,
        msg: "입력 데이터 오류: " + validationErrors.join(", "),
      });
    }

    // 호출: 기존 고객 데이터 확인
    const existingCustomer = await prisma.customer_db.findUnique({
      where: { id: parseInt(id) },
      select: { id: true, data_status: true },
    });

    if (!existingCustomer) {
      return res.status(404).json({
        success: false,
        data: null,
        msg: "해당 고객 데이터를 찾을 수 없습니다.",
      });
    }

    if ([0, 3].includes(existingCustomer.data_status)) {
      return res.status(400).json({
        success: false,
        data: null,
        msg: "삭제된 고객 데이터는 수정할 수 없습니다.",
      });
    }

    // 호출: 고객 데이터 업데이트
    const updatedCustomer = await updateCustomer(id, updateData);

    // 계산식: 응답 데이터 구성 (민감 정보 제외)
    const responseData = {
      id: updatedCustomer.id,
      name: updatedCustomer.name,
      phone: updatedCustomer.phone,
      updatedAt: new Date().toISOString(),
    };

    return res.status(200).json({
      success: true,
      data: responseData,
      msg: "고객 데이터가 성공적으로 수정되었습니다.",
    });
  } catch (error) {
    console.error("고객 데이터 수정 오류:", error);

    // 데이터베이스 제약 조건 위반 등의 특정 오류 처리
    if (error.code === 'P2025') {
      return res.status(404).json({
        success: false,
        data: null,
        msg: "해당 고객 데이터를 찾을 수 없습니다.",
      });
    }

    if (error.code === 'P2002') {
      return res.status(409).json({
        success: false,
        data: null,
        msg: "중복된 데이터로 인해 수정할 수 없습니다.",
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
      msg: "고객 데이터 수정 중 오류가 발생했습니다.",
    });
  }
};

// 데이터 상태 업데이트 (삭제/복원)
const updateDataStatusController = async (req, res) => {
  log('API 호출: PATCH /update-status', req.userId);
  try {
    const { ids, data_status } = req.body;

    // 계산식: 입력 데이터 유효성 검증
    if (!Array.isArray(ids) || ids.length === 0) {
      return res.status(400).json({
        success: false,
        data: null,
        msg: "업데이트할 고객 ID 목록이 필요합니다.",
      });
    }

    if (data_status === undefined || data_status === null) {
      return res.status(400).json({
        success: false,
        data: null,
        msg: "데이터 상태 값이 필요합니다.",
      });
    }

    // 계산식: 상태 값 유효성 검증 (0: 중복휴지통, 1: 활성, 2: 영구삭제, 3: 허수휴지통)
    if (![0, 1, 2, 3].includes(data_status)) {
      return res.status(400).json({
        success: false,
        data: null,
        msg: "데이터 상태는 0(중복휴지통), 1(활성), 2(영구삭제), 3(허수휴지통)만 가능합니다.",
      });
    }

    // 계산식: ID 값들 유효성 검증
    const validIds = ids.filter(id => !isNaN(parseInt(id))).map(id => parseInt(id));

    if (validIds.length === 0) {
      return res.status(400).json({
        success: false,
        data: null,
        msg: "유효한 고객 ID가 없습니다.",
      });
    }

    // 호출: 기존 데이터 확인
    const existingCustomers = await prisma.customer_db.findMany({
      where: { id: { in: validIds } },
      select: { id: true, data_status: true },
    });

    if (existingCustomers.length === 0) {
      return res.status(404).json({
        success: false,
        data: null,
        msg: "해당하는 고객 데이터를 찾을 수 없습니다.",
      });
    }

    // 호출: 데이터 상태 업데이트
    const updated = await updateDataStatus(validIds, data_status);

    // 계산식: 응답 메시지 생성
    const statusMessage =
      data_status === 1 ? "복원" :
      data_status === 2 ? "영구 삭제" :
      data_status === 3 ? "허수 휴지통으로 이동" :
      data_status === 0 ? "중복 휴지통으로 이동" :
      "삭제";
    const notFoundCount = validIds.length - updated.count;

    return res.status(200).json({
      success: true,
      data: {
        updatedCount: updated.count,
        requestedCount: validIds.length,
        notFoundCount: notFoundCount,
        status: data_status,
      },
      msg: `${updated.count}개의 데이터가 성공적으로 ${statusMessage}되었습니다.` +
           (notFoundCount > 0 ? ` (${notFoundCount}개 찾을 수 없음)` : ""),
    });
  } catch (error) {
    console.error("데이터 상태 업데이트 오류:", error);
    return res.status(500).json({
      success: false,
      data: null,
      msg: "데이터 상태 업데이트 중 오류가 발생했습니다.",
    });
  }
};

module.exports = {
  updateCustomerData,
  updateDataStatusController,
  validateUpdateData,
};