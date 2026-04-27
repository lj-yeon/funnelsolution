// modules/userManagement/controllers/updateController.js
const prisma = require("../../../../lib/prisma");

const log = (message, userId = null) => {
  const now = new Date().toISOString().replace('T', ' ').substring(0, 19);
  const userInfo = userId ? ` [user:${userId}]` : '';
  console.log(`[${now}] [admin]${userInfo} ${message}`);
};

// 업데이트 데이터 검증 및 정제 함수 (최적화)
const validateAndProcessUpdateData = (requestData) => {
  const { is_active, name, password, role, hospital_name_id, hospital_name_ids, initial } = requestData;
  const updateData = {};

  // 타입 안전성과 함께 업데이트 데이터 구성
  if (is_active !== undefined) {
    updateData.is_active = Boolean(is_active);
  }

  if (name && typeof name === 'string' && name.trim()) {
    updateData.name = name.trim();
  }

  if (password && typeof password === 'string' && password.trim()) {
    updateData.password = password.trim();
  }

  if (role !== undefined && role !== null && !isNaN(Number(role))) {
    const roleNumber = Number(role);
    updateData.role = roleNumber;

    // Role 6: 복수 병원 선택 (hospital_name_ids)
    // Role 5, 7: 단일 병원 선택 (hospital_name_id)
    if (roleNumber === 6) {
      if (hospital_name_ids !== undefined) {
        updateData.hospital_name_ids = Array.isArray(hospital_name_ids) ? hospital_name_ids : [];
      }
      // Role 6으로 변경 시 기존 hospital_name_id는 null로 설정
      updateData.hospital_name_id = null;
    } else {
      // Role 5, 7: 단일 병원
      if (hospital_name_id !== undefined) {
        if (hospital_name_id === null || hospital_name_id === "null") {
          updateData.hospital_name_id = null;
        } else if (!isNaN(Number(hospital_name_id))) {
          updateData.hospital_name_id = Number(hospital_name_id);
        }
      }
      // Role 5, 7로 변경 시 hospital_name_ids는 빈 배열로 설정
      updateData.hospital_name_ids = [];
    }
  } else {
    // Role 변경이 없는 경우
    if (hospital_name_id !== undefined) {
      if (hospital_name_id === null || hospital_name_id === "null") {
        updateData.hospital_name_id = null;
      } else if (!isNaN(Number(hospital_name_id))) {
        updateData.hospital_name_id = Number(hospital_name_id);
      }
    }

    if (hospital_name_ids !== undefined) {
      updateData.hospital_name_ids = Array.isArray(hospital_name_ids) ? hospital_name_ids : [];
    }
  }

  if (initial !== undefined) {
    updateData.initial = initial === "" ? null : initial.trim();
  }

  return updateData;
};

// 사용자 ID 검증 함수
const validateUserIds = (user_id, userIds) => {
  const ids = user_id || userIds;

  if (!ids || (Array.isArray(ids) && ids.length === 0)) {
    return { valid: false, error: "업데이트할 사용자 ID가 필요합니다." };
  }

  const processedIds = Array.isArray(ids) ? ids : [ids];
  const validIds = processedIds
    .map(id => Number(id))
    .filter(id => Number.isInteger(id) && id > 0);

  if (validIds.length === 0) {
    return { valid: false, error: "유효한 사용자 ID가 없습니다." };
  }

  return { valid: true, userIds: validIds };
};

// 유저 정보 수정 컨트롤러
const updateUserController = async (req, res) => {
  log('API 호출: PUT /admin/user/update', req.userId);
  try {
    // 1. 계산식: 입력 데이터 검증 및 정제
    const { user_id, userIds: reqUserIds, ...updateFields } = req.body;

    // 사용자 ID 검증
    const idValidation = validateUserIds(user_id, reqUserIds);
    if (!idValidation.valid) {
      return res.status(400).json({
        success: false,
        data: null,
        msg: idValidation.error
      });
    }

    // 업데이트 데이터 검증 및 정제
    const updateData = validateAndProcessUpdateData(updateFields);

    if (Object.keys(updateData).length === 0) {
      return res.status(400).json({
        success: false,
        data: null,
        msg: "업데이트할 유효한 데이터가 없습니다."
      });
    }

    // 2. 호출: 데이터베이스 업데이트 (타임스탬프 자동 추가)
    const updatedUsers = await prisma.user.updateMany({
      where: {
        user_id: { in: idValidation.userIds },
      },
      data: {
        ...updateData,
        updated_at: new Date(), // 업데이트 시간 명시적 설정
      },
    });

    // 3. 계산식: 응답 데이터 가공
    if (updatedUsers.count === 0) {
      return res.status(404).json({
        success: false,
        data: null,
        msg: "업데이트할 사용자를 찾을 수 없습니다."
      });
    }

    // 성공 메시지 최적화
    const updatedFieldNames = Object.keys(updateData).join(', ');
    const message = "성공";

    return res.status(200).json({
      success: true,
      data: {
        updatedCount: updatedUsers.count,
        updatedUserIds: idValidation.userIds,
        updatedFields: Object.keys(updateData)
      },
      msg: message
    });
  } catch (error) {
    console.error("유저 업데이트 컨트롤러 오류:", error);

    // 제약 조건 위반 처리
    if (error.code === 'P2002') {
      return res.status(409).json({
        success: false,
        data: null,
        msg: "중복된 데이터로 인해 업데이트할 수 없습니다."
      });
    }

    return res.status(500).json({
      success: false,
      data: null,
      msg: "사용자 정보 수정 중 오류가 발생했습니다."
    });
  }
};

module.exports = {
  updateUserController,
};