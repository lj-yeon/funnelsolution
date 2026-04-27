// 블랙리스트 삭제 관련 컨트롤러
const prisma = require("../../../../lib/prisma");

const log = (message, userId = null) => {
  const now = new Date().toISOString().replace('T', ' ').substring(0, 19);
  const userInfo = userId ? ` [user:${userId}]` : '';
  console.log(`[${now}] [admin]${userInfo} ${message}`);
};


// ID 검증 함수
const validateId = (id) => {
  const parsedId = parseInt(id, 10);
  return !isNaN(parsedId) && parsedId > 0 ? parsedId : null;
};

// 블랙리스트 항목 삭제
const deleteBlackController = async (req, res) => {
  log('API 호출: DELETE /admin/blacklist/:id', req.userId);
  try {
    // 1. 계산식: 파라미터 처리 및 검증
    const { id } = req.params;
    
    if (!id) {
      return res.status(400).json({
        success: false,
        data: null,
        msg: "삭제할 대상의 ID를 입력해주세요.",
      });
    }

    const validatedId = validateId(id);
    if (!validatedId) {
      return res.status(400).json({
        success: false,
        data: null,
        msg: "올바른 ID 형식이 아닙니다.",
      });
    }

    // 2. 호출: 존재 여부 확인 후 삭제
    const deletedBlack = await prisma.$transaction(async (tx) => {
      // 삭제할 항목이 존재하는지 먼저 확인
      const existingItem = await tx.blacklist.findUnique({
        where: { id: validatedId },
        select: {
          id: true,
          name: true,
          phone: true,
          ip: true,
        },
      });

      if (!existingItem) {
        throw new Error("NOT_FOUND");
      }

      // 블랙리스트 항목 삭제
      await tx.blacklist.delete({
        where: { id: validatedId },
      });

      return existingItem;
    });

    // 3. 계산식: 성공 응답 처리
    return res.status(200).json({
      success: true,
      data: {
        deletedItem: deletedBlack,
      },
      msg: "블랙리스트에서 성공적으로 삭제되었습니다.",
    });
  } catch (error) {
    console.error("블랙리스트 삭제 중 오류 발생:", error);

    // 존재하지 않는 항목 삭제 시도
    if (error.message === "NOT_FOUND") {
      return res.status(404).json({
        success: false,
        data: null,
        msg: "삭제할 블랙리스트 항목을 찾을 수 없습니다.",
      });
    }

    // Prisma 에러 처리 (이미 삭제된 경우 등)
    if (error.code === "P2025") {
      return res.status(404).json({
        success: false,
        data: null,
        msg: "삭제할 블랙리스트 항목을 찾을 수 없습니다.",
      });
    }

    return res.status(500).json({
      success: false,
      data: null,
      msg: "삭제 중 오류가 발생했습니다.",
    });
  }
};

module.exports = {
  deleteBlackController,
};