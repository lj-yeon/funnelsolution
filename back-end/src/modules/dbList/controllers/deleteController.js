// modules/dbList/controllers/deleteController.js
const prisma = require("../../../lib/prisma");

// 타임스탬프 로그 함수
const log = (message, userId = null) => {
  const now = new Date().toISOString().replace('T', ' ').substring(0, 19);
  const userInfo = userId ? ` [user:${userId}]` : '';
  console.log(`[${now}] [dbList]${userInfo} ${message}`);
};

// ==================== MODEL FUNCTIONS ====================

// 고객 데이터 완전 삭제 (데이터베이스에서 완전 제거)
const deleteCustomers = async (ids) => {
  return await prisma.customer_db.deleteMany({
    where: { id: { in: ids } },
  });
};

// ==================== CONTROLLER FUNCTIONS ====================

// 고객 데이터 완전 삭제 처리
const handleDeleteCustomers = async (req, res) => {
  log('API 호출: DELETE /delete', req.userId);
  try {
    const { ids, confirm } = req.body;

    // 계산식: 입력 데이터 유효성 검증
    if (!ids || !Array.isArray(ids) || ids.length === 0) {
      return res.status(400).json({
        success: false,
        data: null,
        msg: "삭제할 고객 ID 목록이 필요합니다.",
      });
    }

    // 계산식: 삭제 확인 검증 (데이터 보호)
    if (!confirm || confirm !== true) {
      return res.status(400).json({
        success: false,
        data: null,
        msg: "완전 삭제를 위해서는 확인이 필요합니다. (confirm: true)",
      });
    }

    // 계산식: ID 값들이 유효한 숫자인지 확인
    const validIds = ids.filter(id => !isNaN(parseInt(id))).map(id => parseInt(id));

    if (validIds.length === 0) {
      return res.status(400).json({
        success: false,
        data: null,
        msg: "유효한 고객 ID가 없습니다.",
      });
    }

    // 호출: 삭제 전 기존 데이터 확인
    const existingCustomers = await prisma.customer_db.findMany({
      where: {
        id: { in: validIds },
        data_status: 1 // 활성 상태인 데이터만 삭제 가능
      },
      select: {
        id: true,
        name: true,
        phone: true,
        date: true
      },
    });

    if (existingCustomers.length === 0) {
      return res.status(404).json({
        success: false,
        data: null,
        msg: "삭제 가능한 활성 상태의 데이터를 찾을 수 없습니다.",
      });
    }

    const existingIds = existingCustomers.map(c => c.id);

    // 계산식: 대량 삭제 제한 (안전 장치)
    if (existingIds.length > 100) {
      return res.status(400).json({
        success: false,
        data: null,
        msg: "한 번에 100개 이상의 데이터는 삭제할 수 없습니다. 분할하여 삭제해주세요.",
      });
    }

    // 호출: 고객 데이터 완전 삭제 실행
    const result = await deleteCustomers(existingIds);

    // 계산식: 삭제 결과 처리
    const notFoundCount = validIds.length - existingIds.length;

    return res.status(200).json({
      success: true,
      data: {
        deletedCount: result.count,
        requestedCount: validIds.length,
        notFoundCount: notFoundCount,
        deletedCustomers: existingCustomers.map(c => ({
          id: c.id,
          name: c.name,
          phone: c.phone,
          registeredAt: c.date
        }))
      },
      msg: `${result.count}개의 고객 데이터가 완전히 삭제되었습니다.` +
           (notFoundCount > 0 ? ` (${notFoundCount}개는 이미 삭제되었거나 존재하지 않음)` : ""),
    });
  } catch (error) {
    console.error("고객 데이터 삭제 오류:", error);

    // 데이터베이스 제약 조건 위반 등의 특정 오류 처리
    if (error.code === 'P2003') {
      return res.status(409).json({
        success: false,
        data: null,
        msg: "다른 데이터에서 참조되고 있어 삭제할 수 없습니다. data_status를 0으로 설정하여 논리적 삭제를 사용하세요.",
      });
    }

    return res.status(500).json({
      success: false,
      data: null,
      msg: "고객 데이터 삭제 중 오류가 발생했습니다.",
    });
  }
};

module.exports = {
  handleDeleteCustomers,
};