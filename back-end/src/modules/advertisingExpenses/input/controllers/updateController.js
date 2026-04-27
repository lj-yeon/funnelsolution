// 광고비 입력 - 수정/삭제 관련 컨트롤러
// 광고비 데이터의 수정 및 삭제 기능을 제공합니다.

const prisma = require("../../../../lib/prisma");

const log = (message, userId = null) => {
  const now = new Date().toISOString().replace('T', ' ').substring(0, 19);
  const userInfo = userId ? ` [user:${userId}]` : '';
  console.log(`[${now}] [advertisingExpenses/input]${userInfo} ${message}`);
};


// 한국 시간 가져오기 유틸리티 함수
function getKoreanTime() {
  // 현재 UTC 시간을 기준으로 한국 시간(UTC+9) 계산
  const now = new Date();
  const koreanTime = new Date(now.getTime() + (9 * 60 * 60 * 1000));
  return koreanTime;
}

// 기존 광고비 데이터 수정 (인증 필요)
const updateExpense = async (req, res) => {
  log('API 호출: PUT /update', req.userId);
  try {
    // 1. 계산식: 수정할 데이터 및 사용자 ID 추출, 유효성 검사
    const updatedFields = req.body;
    const user_id = req.userId; // authMiddleware에서 설정된 userId 사용

    if (!updatedFields.id) {
      return res.status(400).json({
        success: false,
        data: null,
        msg: "수정할 광고비 데이터의 ID가 필요합니다.",
      });
    }

    const validationError = validateUpdateData(updatedFields);
    if (validationError) {
      return res.status(400).json({
        success: false,
        data: null,
        msg: validationError,
      });
    }

    // 2. 호출: 광고비 데이터 존재 여부 확인 및 수정
    const existingExpense = await prisma.ad_spending.findUnique({
      where: { id: updatedFields.id },
      select: { id: true, user_id: true },
    });

    if (!existingExpense) {
      return res.status(404).json({
        success: false,
        data: null,
        msg: "해당 광고비 데이터가 존재하지 않습니다.",
      });
    }

    const updateData = buildUpdateData(updatedFields, user_id);
    
    const updatedExpense = await prisma.ad_spending.update({
      where: { id: updatedFields.id },
      data: updateData,
      select: {
        id: true,
        ad_spend: true,
        spend_date: true,
        updated_at: true,
        hospital_display_name: true,
      },
    });

    // 3. 계산식: 응답 데이터 반환
    return res.status(200).json({
      success: true,
      data: updatedExpense,
      msg: "광고비가 성공적으로 수정되었습니다.",
    });
  } catch (error) {
    console.error("광고비 수정 오류:", error);

    // 데이터베이스 제약 조건 위반 처리
    if (error.code === 'P2025') {
      return res.status(404).json({
        success: false,
        data: null,
        msg: "수정할 광고비 데이터를 찾을 수 없습니다.",
      });
    }

    if (error.code === 'P2003') {
      return res.status(400).json({
        success: false,
        data: null,
        msg: "유효하지 않은 참조 데이터입니다.",
      });
    }

    return res.status(500).json({
      success: false,
      data: null,
      msg: "광고비 수정 중 오류가 발생했습니다.",
    });
  }
};

// 광고비 데이터 삭제 (다중 선택 지원)
const deleteExpenses = async (req, res) => {
  log('API 호출: DELETE /delete', req.userId);
  try {
    // 1. 계산식: 삭제할 ID 배열 추출 및 유효성 검사
    const { ids } = req.body;

    if (!ids || !Array.isArray(ids) || ids.length === 0) {
      return res.status(400).json({
        success: false,
        data: null,
        msg: "삭제할 항목의 ID 목록이 필요합니다.",
      });
    }

    // ID 유효성 검사
    const validIds = ids.filter(id => 
      typeof id === 'number' && id > 0 || 
      (typeof id === 'string' && !isNaN(parseInt(id, 10)) && parseInt(id, 10) > 0)
    ).map(id => parseInt(id, 10));

    if (validIds.length === 0) {
      return res.status(400).json({
        success: false,
        data: null,
        msg: "유효한 ID가 제공되지 않았습니다.",
      });
    }

    // 2. 호출: 삭제 대상 확인 후 삭제 실행
    const existingExpenses = await prisma.ad_spending.findMany({
      where: { id: { in: validIds } },
      select: { id: true },
    });

    if (existingExpenses.length === 0) {
      return res.status(404).json({
        success: false,
        data: null,
        msg: "삭제할 광고비 데이터가 존재하지 않습니다.",
      });
    }

    const existingIds = existingExpenses.map(expense => expense.id);
    
    const deletedResult = await prisma.ad_spending.deleteMany({
      where: { id: { in: existingIds } },
    });

    // 3. 계산식: 삭제 결과 정리
    const notFoundIds = validIds.filter(id => !existingIds.includes(id));
    const responseMessage = buildDeleteResponseMessage(deletedResult.count, notFoundIds);

    return res.status(200).json({
      success: true,
      data: {
        deletedCount: deletedResult.count,
        deletedIds: existingIds,
        notFoundIds: notFoundIds,
      },
      msg: responseMessage,
    });
  } catch (error) {
    console.error("광고비 삭제 오류:", error);
    return res.status(500).json({
      success: false,
      data: null,
      msg: "광고비 삭제 중 오류가 발생했습니다.",
    });
  }
};

// 수정 데이터 유효성 검사 함수
function validateUpdateData(data) {
  if (data.ad_spend !== undefined) {
    const adSpend = parseFloat(data.ad_spend);
    if (isNaN(adSpend) || adSpend < 0) {
      return "광고비 금액은 0 이상의 숫자여야 합니다.";
    }
  }

  if (data.spend_date !== undefined) {
    const spendDate = new Date(data.spend_date);
    if (isNaN(spendDate.getTime())) {
      return "유효한 소진 날짜 형식이 필요합니다.";
    }

    // 미래 날짜 체크
    const today = new Date();
    today.setHours(23, 59, 59, 999);
    if (spendDate > today) {
      return "소진 날짜는 오늘 이후로 설정할 수 없습니다.";
    }
  }

  return null; // 유효성 검사 통과
}

// 업데이트 데이터 구성 함수
function buildUpdateData(fields, userId) {
  const updateData = {
    user_id: Number(userId),
    updated_at: getKoreanTime(),
  };

  if (fields.ad_spend !== undefined) {
    updateData.ad_spend = parseFloat(fields.ad_spend);
  }

  if (fields.spend_date !== undefined) {
    updateData.spend_date = new Date(fields.spend_date);
  }

  if (fields.hospital_name !== undefined) {
    updateData.hospital_display_name = fields.hospital_name;
  }

  if (fields.hospital_name_id !== undefined) {
    updateData.hospital_name_id = fields.hospital_name_id;
  }

  return updateData;
}

// 삭제 응답 메시지 구성 함수
function buildDeleteResponseMessage(deletedCount, notFoundIds) {
  let message = `${deletedCount}개의 광고비 데이터가 성공적으로 삭제되었습니다.`;
  
  if (notFoundIds.length > 0) {
    message += ` (${notFoundIds.length}개 항목은 이미 삭제되었거나 존재하지 않습니다.)`;
  }

  return message;
}

module.exports = {
  updateExpense,
  deleteExpenses,
};