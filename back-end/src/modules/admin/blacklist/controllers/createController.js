// 블랙리스트 생성 관련 컨트롤러
const prisma = require("../../../../lib/prisma");

const log = (message, userId = null) => {
  const now = new Date().toISOString().replace('T', ' ').substring(0, 19);
  const userInfo = userId ? ` [user:${userId}]` : '';
  console.log(`[${now}] [admin]${userInfo} ${message}`);
};


// 한국 시간 처리 유틸리티 함수
const getKoreanTime = () => {
  const currentTime = new Date();
  currentTime.setHours(currentTime.getHours() + 9); // UTC + 9시간 (한국 시간)
  return currentTime.toISOString();
};

// 입력 데이터 검증 함수
const validateBlacklistData = (name, phone, ip) => {
  const errors = [];

  // 최소 하나의 필드는 필수
  if (!name && !phone && !ip) {
    errors.push("name, phone, ip 중 하나는 반드시 입력해야 합니다.");
  }

  // 전화번호 형식 검증 (입력된 경우에만)
  if (phone && !/^\d{10,11}$/.test(phone.replace(/-/g, ''))) {
    errors.push("올바른 전화번호 형식이 아닙니다.");
  }

  // IP 주소 형식 검증 (입력된 경우에만)
  if (ip && !/^(\d{1,3}\.){3}\d{1,3}$/.test(ip)) {
    errors.push("올바른 IP 주소 형식이 아닙니다.");
  }

  return errors;
};

// 블랙리스트 새 항목 생성
const createBlackController = async (req, res) => {
  log('API 호출: POST /admin/blacklist/new', req.userId);
  try {
    // 1. 계산식: 입력 데이터 처리 및 검증
    const { name, phone, ip } = req.body;
    
    const validationErrors = validateBlacklistData(name, phone, ip);
    if (validationErrors.length > 0) {
      return res.status(400).json({
        success: false,
        data: null,
        msg: validationErrors.join(" "),
      });
    }

    // 2. 호출: 중복 체크 및 생성
    const [existingEntry, newBlacklistEntry] = await prisma.$transaction(async (tx) => {
      // 중복 등록 방지 체크
      const exists = await tx.blacklist.findFirst({
        where: {
          OR: [
            name ? { name } : {},
            phone ? { phone } : {},
            ip ? { ip } : {},
          ].filter(obj => Object.keys(obj).length > 0),
        },
      });

      if (exists) {
        throw new Error("DUPLICATE_ENTRY");
      }

      // 블랙리스트 새 항목 생성
      const created = await tx.blacklist.create({
        data: {
          name: name || null,
          phone: phone || null,
          ip: ip || null,
          created_at: getKoreanTime(),
        },
        select: {
          id: true,
          name: true,
          phone: true,
          ip: true,
          created_at: true,
        },
      });

      return [null, created];
    });

    // 3. 계산식: 성공 응답 처리
    return res.status(201).json({
      success: true,
      data: newBlacklistEntry,
      msg: "블랙리스트에 성공적으로 추가되었습니다.",
    });
  } catch (error) {
    console.error("블랙리스트 생성 중 오류 발생:", error);

    // 중복 등록 에러 처리
    if (error.message === "DUPLICATE_ENTRY") {
      return res.status(409).json({
        success: false,
        data: null,
        msg: "이미 블랙리스트에 등록된 정보입니다.",
      });
    }

    return res.status(500).json({
      success: false,
      data: null,
      msg: "블랙리스트 생성 중 오류가 발생했습니다.",
    });
  }
};

module.exports = {
  createBlackController,
};