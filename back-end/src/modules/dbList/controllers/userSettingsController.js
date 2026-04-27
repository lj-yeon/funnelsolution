// modules/dbList/controllers/userSettingsController.js
const prisma = require("../../../lib/prisma");

// 타임스탬프 로그 함수
const log = (message, userId = null) => {
  const now = new Date().toISOString().replace('T', ' ').substring(0, 19);
  const userInfo = userId ? ` [user:${userId}]` : '';
  console.log(`[${now}] [dbList]${userInfo} ${message}`);
};

// ==================== MODEL FUNCTIONS ====================

// 사용자 설정 조회
const findUserSettings = async (userId) => {
  return await prisma.user_settings.findUnique({
    where: { user_id: userId },
    select: {
      user_id: true,
      advertising_data_settings: true,
      customer_data_settings: true,
    },
  });
};

// 사용자 설정 생성/업데이트
const upsertUserSettings = async (userId, advertisingDataSettings) => {
  return await prisma.user_settings.upsert({
    where: { user_id: userId },
    update: {
      advertising_data_settings: advertisingDataSettings,
    },
    create: {
      user_id: userId,
      advertising_data_settings: advertisingDataSettings,
      customer_data_settings: null,
    },
    select: {
      user_id: true,
      advertising_data_settings: true,
      customer_data_settings: true,
    },
  });
};

// ==================== CONTROLLER FUNCTIONS ====================

// 사용자 설정 조회
const getUserSettings = async (req, res) => {
  log(`API 호출: GET /user-settings/${req.params.userId}`, req.userId);
  try {
    // 1. 계산식: 파라미터 처리 및 검증
    const { userId } = req.params;

    if (!userId || isNaN(parseInt(userId))) {
      return res.status(400).json({
        success: false,
        data: null,
        msg: "유효한 사용자 ID가 필요합니다.",
      });
    }

    const numericUserId = parseInt(userId);

    // 2. 호출: 사용자 설정 조회
    const userSettings = await findUserSettings(numericUserId);

    if (!userSettings) {
      return res.status(404).json({
        success: false,
        data: null,
        msg: "사용자 설정을 찾을 수 없습니다.",
      });
    }

    // 3. 계산식: 응답 데이터 구성
    return res.status(200).json({
      success: true,
      data: {
        advertising_data_settings: userSettings.advertising_data_settings,
        customer_data_settings: userSettings.customer_data_settings,
      },
      msg: "사용자 설정을 성공적으로 조회했습니다.",
    });
  } catch (error) {
    console.error("사용자 설정 조회 오류:", error);
    return res.status(500).json({
      success: false,
      data: null,
      msg: "사용자 설정 조회 중 오류가 발생했습니다.",
    });
  }
};

// 사용자 설정 업데이트
const updateUserSettings = async (req, res) => {
  log(`API 호출: PUT /user-settings/${req.params.userId}`, req.userId);
  try {
    // 1. 계산식: 파라미터 처리 및 검증
    const { userId } = req.params;
    const { advertisingCompanyIds } = req.body;

    if (!userId || isNaN(parseInt(userId))) {
      return res.status(400).json({
        success: false,
        data: null,
        msg: "유효한 사용자 ID가 필요합니다.",
      });
    }

    if (!advertisingCompanyIds) {
      return res.status(400).json({
        success: false,
        data: null,
        msg: "광고 회사 ID 목록이 필요합니다.",
      });
    }

    const numericUserId = parseInt(userId);

    // advertisingCompanyIds를 JSON 형태로 저장 (Prisma 모델에서 Json 타입 사용)
    let advertisingDataSettings;
    try {
      // 배열인 경우 JSON으로 저장, 문자열인 경우 그대로 저장
      if (Array.isArray(advertisingCompanyIds)) {
        advertisingDataSettings = advertisingCompanyIds;
      } else if (typeof advertisingCompanyIds === 'string') {
        // 콤마로 구분된 문자열인 경우 배열로 변환
        advertisingDataSettings = advertisingCompanyIds.split(',').map(id => parseInt(id.trim())).filter(id => !isNaN(id));
      } else {
        advertisingDataSettings = advertisingCompanyIds;
      }
    } catch (parseError) {
      return res.status(400).json({
        success: false,
        data: null,
        msg: "광고 회사 ID 형식이 올바르지 않습니다.",
      });
    }

    // 배열을 쉼표로 구분된 문자열로 변환
    const advertisingDataSettingsString = Array.isArray(advertisingDataSettings)
      ? advertisingDataSettings.join(', ')
      : advertisingDataSettings;

    // 2. 호출: 사용자 설정 업데이트
    const updatedSettings = await upsertUserSettings(numericUserId, advertisingDataSettingsString);

    // 3. 계산식: 응답 데이터 구성
    return res.status(200).json({
      success: true,
      data: {
        user_id: updatedSettings.user_id,
        advertising_data_settings: updatedSettings.advertising_data_settings,
        customer_data_settings: updatedSettings.customer_data_settings,
      },
      msg: "사용자 설정이 성공적으로 업데이트되었습니다.",
    });
  } catch (error) {
    console.error("사용자 설정 업데이트 오류:", error);

    // 데이터베이스 제약 조건 위반 등의 특정 오류 처리
    if (error.code === 'P2003') {
      return res.status(400).json({
        success: false,
        data: null,
        msg: "참조 무결성 위반: 존재하지 않는 사용자 ID입니다.",
      });
    }

    return res.status(500).json({
      success: false,
      data: null,
      msg: "사용자 설정 업데이트 중 오류가 발생했습니다.",
    });
  }
};

module.exports = {
  getUserSettings,
  updateUserSettings,
};