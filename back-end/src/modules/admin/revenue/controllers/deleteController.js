const prisma = require("../../../../lib/prisma");

const log = (message, userId = null) => {
  const now = new Date().toISOString().replace('T', ' ').substring(0, 19);
  const userInfo = userId ? ` [user:${userId}]` : '';
  console.log(`[${now}] [admin]${userInfo} ${message}`);
};

/**
 * 관리자 매출 및 실비 설정 - 삭제 관련 컨트롤러
 * - 병원 재정 데이터 삭제
 */

// 병원 재정 데이터 삭제
const deleteHospitalFinance = async (req, res) => {
  log('API 호출: DELETE /admin/revenue/list/:id', req.userId);
  try {
    // 1. 계산식: 파라미터 검증
    const { id } = req.params;

    if (!id) {
      return res.status(400).json({
        success: false,
        data: null,
        msg: "삭제할 데이터의 ID가 필요합니다.",
      });
    }

    // 2. 호출: 병원 재정 데이터 삭제
    await prisma.hospital_finance.delete({
      where: {
        id: Number(id),
      },
    });

    // 3. 계산식: 응답 데이터 구성
    return res.status(200).json({
      success: true,
      data: null,
      msg: "병원 재정 데이터가 성공적으로 삭제되었습니다.",
    });
  } catch (error) {
    console.error("병원 재정 데이터 삭제 오류:", error);
    
    if (error.code === 'P2025') {
      return res.status(404).json({
        success: false,
        data: null,
        msg: "삭제할 병원 재정 데이터를 찾을 수 없습니다.",
      });
    }

    return res.status(500).json({
      success: false,
      data: null,
      msg: "병원 재정 데이터 삭제 중 오류가 발생했습니다.",
    });
  }
};

module.exports = {
  deleteHospitalFinance,
};