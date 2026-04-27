// modules/userManagement/controllers/createController.js
const prisma = require("../../../../lib/prisma");

const log = (message, userId = null) => {
  const now = new Date().toISOString().replace('T', ' ').substring(0, 19);
  const userInfo = userId ? ` [user:${userId}]` : '';
  console.log(`[${now}] [admin]${userInfo} ${message}`);
};

// 트랜잭션을 활용한 유저 생성 함수 (최적화)
const createUserWithSettings = async (userData) => {
  const {
    username,
    password,
    name,
    role,
    is_active = true,
    hospital_name_id,
    hospital_name_ids,
    initial,
  } = userData;

  // 트랜잭션으로 유저 생성과 설정 생성을 원자적으로 처리
  return await prisma.$transaction(async (tx) => {
    const roleNumber = Number(role);

    // 유저 생성 데이터 구성
    const createData = {
      username,
      password,
      name,
      role: roleNumber,
      is_active,
    };

    // initial 설정
    createData.initial = initial || null;

    // Role 6: 복수 병원 선택 (hospital_name_ids)
    // Role 5, 7: 단일 병원 선택 (hospital_name_id)
    if (roleNumber === 6) {
      createData.hospital_name_ids = hospital_name_ids || [];
    } else {
      createData.hospital_name_id = hospital_name_id;
    }

    // 유저 생성
    const newUser = await tx.user.create({
      data: createData,
    });

    // 유저 설정 생성
    await tx.user_settings.create({
      data: {
        customer_data_settings: null,
        advertising_data_settings: "2000,2001,2002,2003",
        user: {
          connect: { user_id: newUser.user_id },
        },
      },
    });

    return newUser;
  });
};

// 유저 생성 컨트롤러
const createUserController = async (req, res) => {
  log('API 호출: POST /admin/user/register', req.userId);
  try {
    // 1. 계산식: 입력 데이터 검증 및 정제
    const { username, password, name, role, hospital_name_id, hospital_name_ids, initial } = req.body;

    // 필수 필드 검증을 더 효율적으로 처리
    const requiredFields = { username, password, name, role };
    const missingFields = Object.entries(requiredFields)
      .filter(([key, value]) => !value)
      .map(([key]) => key);

    if (missingFields.length > 0) {
      return res.status(400).json({
        success: false,
        data: null,
        msg: `필수 필드가 누락되었습니다: ${missingFields.join(', ')}`
      });
    }

    // 2. 호출: 트랜잭션을 통한 데이터베이스 작업
    const newUser = await createUserWithSettings(req.body);

    // 3. 계산식: 응답 데이터 가공 (비밀번호 제외)
    const { password: _, ...responseData } = newUser;

    return res.status(201).json({
      success: true,
      data: {
        ...responseData,
        created_at: newUser.created_at
      },
      msg: "사용자가 성공적으로 생성되었습니다."
    });
  } catch (error) {
    console.error("유저 생성 컨트롤러 오류:", error);

    // 중복 사용자명 처리
    if (error.code === 'P2002' && error.meta?.target?.includes('username')) {
      return res.status(409).json({
        success: false,
        data: null,
        msg: "이미 존재하는 사용자명입니다."
      });
    }

    return res.status(500).json({
      success: false,
      data: null,
      msg: "사용자 생성 중 오류가 발생했습니다."
    });
  }
};

module.exports = {
  createUserController,
};