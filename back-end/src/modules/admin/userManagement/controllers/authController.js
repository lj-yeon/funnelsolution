// modules/userManagement/controllers/authController.js
const prisma = require("../../../../lib/prisma");
const jwt = require("jsonwebtoken");

const log = (message, userId = null) => {
  const now = new Date().toISOString().replace('T', ' ').substring(0, 19);
  const userInfo = userId ? ` [user:${userId}]` : '';
  console.log(`[${now}] [admin]${userInfo} ${message}`);
};

// 사용자 조회용 select 필드 (보안 강화)
const USER_AUTH_SELECT_FIELDS = {
  user_id: true,
  username: true,
  password: true,
  name: true,
  role: true,
  is_active: true,
  hospital_name_id: true,
};

// 입력 데이터 검증 함수 (최적화)
const validateLoginInput = (username, password) => {
  if (!username || !password) {
    return {
      valid: false,
      error: "사용자명과 비밀번호를 모두 입력해주세요."
    };
  }

  const trimmedUsername = username.trim();
  const trimmedPassword = password.trim();

  if (trimmedUsername.length === 0 || trimmedPassword.length === 0) {
    return {
      valid: false,
      error: "사용자명과 비밀번호는 공백일 수 없습니다."
    };
  }

  if (trimmedUsername.length < 2 || trimmedUsername.length > 50) {
    return {
      valid: false,
      error: "사용자명은 2-50자 사이여야 합니다."
    };
  }

  return {
    valid: true,
    username: trimmedUsername,
    password: trimmedPassword
  };
};

// 사용자명으로 유저 조회 함수 (캐싱 고려)
const getUserByUsername = async (username) => {
  return await prisma.user.findUnique({
    where: { username },
    select: USER_AUTH_SELECT_FIELDS
  });
};

// JWT 토큰 생성 함수 (최적화)
const generateToken = (user) => {
  const payload = {
    userId: user.user_id,
    role: user.role,
    name: user.name,
    hospital_name_id: user.hospital_name_id,
  };

  const options = {
    expiresIn: process.env.JWT_EXPIRES_IN || "30d",
    issuer: process.env.JWT_ISSUER || "funnelsolution"
  };

  return jwt.sign(payload, process.env.JWT_SECRET, options);
};

// 사용자 인증 검증 함수
const authenticateUser = (user, password) => {
  if (!user) {
    return {
      success: false,
      error: "사용자명 또는 비밀번호가 올바르지 않습니다.",
      statusCode: 401
    };
  }

  // 비밀번호 검증 (평문 비교 - 보안상 해시 비교로 개선 필요)
  if (password !== user.password) {
    return {
      success: false,
      error: "사용자명 또는 비밀번호가 올바르지 않습니다.",
      statusCode: 401
    };
  }

  // 계정 활성화 상태 확인
  if (!user.is_active || user.is_active === 2) {
    return {
      success: false,
      error: "비활성화된 계정입니다. 관리자에게 문의하세요.",
      statusCode: 403
    };
  }

  return { success: true };
};

// 응답 데이터 생성 함수 (비밀번호 제외)
const createUserResponse = (user) => {
  const { password, ...userData } = user;
  return userData;
};

// 로그인 컨트롤러
const loginController = async (req, res) => {
  log('API 호출: POST /admin/user/login');
  try {
    // 1. 계산식: 입력 데이터 검증
    const { username, password } = req.body;

    const inputValidation = validateLoginInput(username, password);
    if (!inputValidation.valid) {
      return res.status(400).json({
        success: false,
        data: null,
        msg: inputValidation.error
      });
    }

    // 2. 호출: 데이터베이스에서 사용자 조회
    const user = await getUserByUsername(inputValidation.username);

    // 3. 계산식: 인증 검증 및 응답 처리
    const authResult = authenticateUser(user, inputValidation.password);
    if (!authResult.success) {
      return res.status(authResult.statusCode).json({
        success: false,
        data: null,
        msg: authResult.error
      });
    }

    // JWT 토큰 생성
    const token = generateToken(user);

    // 로그인 성공 응답 (비밀번호 제외)
    const userData = createUserResponse(user);

    return res.status(200).json({
      success: true,
      data: {
        user: userData,
        token,
        expiresIn: process.env.JWT_EXPIRES_IN || "30d"
      },
      msg: "로그인이 성공적으로 완료되었습니다."
    });
  } catch (error) {
    console.error("로그인 컨트롤러 오류:", error);

    // JWT 관련 에러 처리
    if (error.name === 'JsonWebTokenError') {
      return res.status(500).json({
        success: false,
        data: null,
        msg: "토큰 생성 중 오류가 발생했습니다."
      });
    }

    return res.status(500).json({
      success: false,
      data: null,
      msg: "로그인 처리 중 오류가 발생했습니다."
    });
  }
};

module.exports = {
  loginController,
};