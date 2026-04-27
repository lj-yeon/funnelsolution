const { prisma, getKoreanTime, validateNoticeInput } = require("../utils");

// 타임스탬프 로그 함수
const log = (message, userId = null) => {
  const now = new Date().toISOString().replace('T', ' ').substring(0, 19);
  const userInfo = userId ? ` [user:${userId}]` : '';
  console.log(`[${now}] [tm]${userInfo} ${message}`);
};

// 공지사항 생성 컨트롤러
const createNoticeController = async (req, res) => {
  log('API 호출: POST /tm/notice/new', req.userId);
  try {
    // 1. 계산식: 입력 데이터 검증 및 처리
    const { title, content, type } = req.body;
    const author_id = req.userId; // JWT 토큰에서 추출한 사용자 ID
    
    // 사용자 인증 확인
    if (!author_id) {
      return res.status(401).json({
        success: false,
        data: null,
        msg: "로그인이 필요합니다."
      });
    }

    const validationError = validateNoticeInput(title, content, type);
    if (validationError) {
      return res.status(400).json({
        success: false,
        data: null,
        msg: validationError
      });
    }

    const createdAt = getKoreanTime();

    // 2. 호출: 공지사항 생성
    const newNotice = await prisma.notice_board.create({
      data: {
        title: title.trim(),
        content: content.trim(),
        type,
        author_id: parseInt(author_id),
        created_at: createdAt,
        updated_at: createdAt,
      },
      include: {
        user: {
          select: {
            name: true,
          },
        },
      },
    });
    
    // 3. 계산식: 응답 데이터 가공
    return res.status(201).json({
      success: true,
      data: newNotice,
      msg: "공지사항이 성공적으로 생성되었습니다."
    });
  } catch (error) {
    console.error("공지사항 생성 중 오류 발생:", error);
    return res.status(500).json({
      success: false,
      data: null,
      msg: "공지사항 생성 중 오류가 발생했습니다."
    });
  }
};

module.exports = {
  createNoticeController,
};