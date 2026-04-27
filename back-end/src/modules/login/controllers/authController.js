// 로그인 인증 관련 컨트롤러
const prisma = require("../../../lib/prisma");
const jwt = require("jsonwebtoken");

// 타임스탬프 로그 함수
const log = (message, userId = null) => {
  const now = new Date().toISOString().replace('T', ' ').substring(0, 19);
  const userInfo = userId ? ` [user:${userId}]` : '';
  console.log(`[${now}] [login]${userInfo} ${message}`);
};

// 사용자 로그인
const userLogin = async (req, res) => {
  log('API 호출: POST /login');
  try {
    // 1. 계산식: 요청 데이터 검증 및 가공
    const { username, password } = req.body;

    // 필수 필드 검증
    if (!username || !password) {
      return res.status(400).json({
        success: false,
        data: null,
        msg: "사용자명과 비밀번호를 입력해주세요.",
      });
    }

    // 2. 호출: 사용자 정보 조회
    const user = await prisma.user.findUnique({
      where: { username },
      select: {
        user_id: true,
        username: true,
        password: true,
        name: true,
        role: true,
        is_active: true,
        hospital_name_id: true,
        hospital_name_ids: true,
      },
    });

    // 3. 계산식: 사용자 존재 여부 확인
    if (!user) {
      return res.status(404).json({
        success: false,
        data: null,
        msg: "사용자를 찾을 수 없습니다.",
      });
    }

    // 4. 계산식: 비밀번호 검증 (기존 방식 유지 - 평문 비교)
    if (password !== user.password) {
      return res.status(401).json({
        success: false,
        data: null,
        msg: "비밀번호가 일치하지 않습니다.",
      });
    }

    // 5. 계산식: 계정 활성화 상태 확인
    if (!user.is_active) {
      return res.status(403).json({
        success: false,
        data: null,
        msg: "비활성화된 계정입니다. 관리자에게 문의하세요.",
      });
    }

    // 6. 계산식: JWT 토큰 생성 (기존 방식과 호환)
    const tokenPayload = {
      user_id: user.user_id,
      role: user.role,
      name: user.name,
      hospital_name_id: user.hospital_name_id,
    };

    // Role 6일 때 hospital_name_ids 추가
    if (user.role === 6) {
      tokenPayload.hospital_name_ids = user.hospital_name_ids || [];
    }

    const token = jwt.sign(
      tokenPayload,
      process.env.JWT_SECRET,
      { expiresIn: "30d" }
    );

    // 7. 계산식: 응답 데이터 구성 (민감한 정보 제외)
    const userInfo = {
      user_id: user.user_id,
      username: user.username,
      name: user.name,
      role: user.role,
      hospital_name_id: user.hospital_name_id,
    };

    // Role 6일 때 hospital_name_ids 추가
    if (user.role === 6) {
      userInfo.hospital_name_ids = user.hospital_name_ids || [];
    }

    return res.status(200).json({
      success: true,
      data: {
        token,
        user: userInfo,
      },
      msg: "로그인 성공",
    });
  } catch (error) {
    console.error("로그인 처리 중 오류 발생:", error);
    return res.status(500).json({
      success: false,
      data: null,
      msg: "로그인 처리 중 오류가 발생했습니다.",
    });
  }
};

module.exports = {
  userLogin,
};