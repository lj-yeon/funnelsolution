// modules/userManagement/controllers/deleteController.js
const prisma = require("../../../../lib/prisma");

const log = (message, userId = null) => {
  const now = new Date().toISOString().replace('T', ' ').substring(0, 19);
  const userInfo = userId ? ` [user:${userId}]` : '';
  console.log(`[${now}] [admin]${userInfo} ${message}`);
};

// 사용자 ID 검증 함수 (최적화)
const validateUserIds = (userIds) => {
  if (!userIds || !Array.isArray(userIds) || userIds.length === 0) {
    return {
      valid: false,
      error: "삭제할 사용자 ID 배열이 필요합니다.",
      validIds: []
    };
  }

  // 유효한 숫자 ID만 필터링하고 중복 제거
  const validUserIds = [...new Set(
    userIds
      .map(id => Number(id))
      .filter(id => Number.isInteger(id) && id > 0)
  )];

  if (validUserIds.length === 0) {
    return {
      valid: false,
      error: "유효한 사용자 ID가 없습니다.",
      validIds: []
    };
  }

  return {
    valid: true,
    error: null,
    validIds: validUserIds
  };
};

// 소프트 딜리트 실행 함수 (트랜잭션 사용)
const performSoftDelete = async (userIds) => {
  return await prisma.$transaction(async (tx) => {
    // 삭제할 사용자들이 실제로 존재하는지 확인
    const existingUsers = await tx.user.findMany({
      where: {
        user_id: { in: userIds },
        is_active: { not: 2 } // 이미 삭제된 사용자 제외
      },
      select: { user_id: true, username: true }
    });

    if (existingUsers.length === 0) {
      throw new Error('삭제할 활성 사용자가 없습니다.');
    }

    // 소프트 딜리트 실행
    const result = await tx.user.updateMany({
      where: {
        user_id: { in: existingUsers.map(user => user.user_id) },
      },
      data: {
        is_active: 2, // 소프트 딜리트: is_active를 2로 설정
        updated_at: new Date(), // 업데이트 시간 명시적 설정
      },
    });

    return {
      ...result,
      deletedUsers: existingUsers
    };
  });
};

// 유저 삭제 컨트롤러
const deleteUsersController = async (req, res) => {
  log('API 호출: POST /admin/user/delete', req.userId);
  try {
    // 1. 계산식: 입력 데이터 검증
    const { userIds } = req.body;

    const validation = validateUserIds(userIds);
    if (!validation.valid) {
      return res.status(400).json({
        success: false,
        data: null,
        msg: validation.error
      });
    }

    // 2. 호출: 트랜잭션을 통한 소프트 딜리트 실행
    const deleteResult = await performSoftDelete(validation.validIds);

    // 3. 계산식: 응답 데이터 가공
    if (deleteResult.count === 0) {
      return res.status(404).json({
        success: false,
        data: null,
        msg: "삭제할 사용자를 찾을 수 없습니다."
      });
    }

    const deletedUsernames = deleteResult.deletedUsers.map(user => user.username);

    return res.status(200).json({
      success: true,
      data: {
        deletedCount: deleteResult.count,
        deletedUserIds: deleteResult.deletedUsers.map(user => user.user_id),
        deletedUsernames: deletedUsernames
      },
      msg: `${deleteResult.count}명의 사용자가 성공적으로 삭제되었습니다. (${deletedUsernames.join(', ')})`
    });
  } catch (error) {
    console.error("유저 삭제 컨트롤러 오류:", error);

    // 커스텀 에러 처리
    if (error.message === '삭제할 활성 사용자가 없습니다.') {
      return res.status(404).json({
        success: false,
        data: null,
        msg: "삭제할 활성 사용자가 없습니다."
      });
    }

    return res.status(500).json({
      success: false,
      data: null,
      msg: "사용자 삭제 중 오류가 발생했습니다."
    });
  }
};

module.exports = {
  deleteUsersController,
};