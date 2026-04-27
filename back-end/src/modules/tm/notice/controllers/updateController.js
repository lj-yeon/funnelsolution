const { prisma, getKoreanTime, validateNoticeInput, validateId } = require("../utils");

// 타임스탬프 로그 함수
const log = (message, userId = null) => {
  const now = new Date().toISOString().replace('T', ' ').substring(0, 19);
  const userInfo = userId ? ` [user:${userId}]` : '';
  console.log(`[${now}] [tm]${userInfo} ${message}`);
};

// 공지사항 수정 컨트롤러
const updateNoticeController = async (req, res) => {
  log(`API 호출: PUT /tm/notice/${req.params.id}`, req.userId);
  try {
    // 1. 계산식: 입력 데이터 검증 및 처리
    const { id } = req.params;
    const { title, content, type } = req.body;
    
    if (!validateId(id)) {
      return res.status(400).json({
        success: false,
        data: null,
        msg: "유효한 공지사항 ID를 입력해주세요."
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

    const noticeId = parseInt(id);
    const updatedAt = getKoreanTime();

    // 2. 호출: 공지사항 존재 여부 확인 및 수정
    const existingNotice = await prisma.notice_board.findUnique({
      where: { id: noticeId }
    });

    if (!existingNotice) {
      return res.status(404).json({
        success: false,
        data: null,
        msg: "수정할 공지사항을 찾을 수 없습니다."
      });
    }

    const updatedNotice = await prisma.notice_board.update({
      where: { id: noticeId },
      data: {
        title: title.trim(),
        content: content.trim(),
        type,
        updated_at: updatedAt,
      },
      include: {
        user: {
          select: {
            name: true,
          },
        },
      },
    });
    
    // 3. 계산식: 응답 데이터 반환
    return res.status(200).json({
      success: true,
      data: updatedNotice,
      msg: "공지사항이 성공적으로 수정되었습니다."
    });
  } catch (error) {
    console.error("공지사항 수정 중 오류 발생:", error);
    return res.status(500).json({
      success: false,
      data: null,
      msg: "공지사항 수정 중 오류가 발생했습니다."
    });
  }
};

// 공지사항 삭제 컨트롤러
const deleteNoticeController = async (req, res) => {
  log(`API 호출: DELETE /tm/notice/${req.params.id}`, req.userId);
  try {
    // 1. 계산식: 입력 데이터 검증
    const { id } = req.params;
    
    if (!validateId(id)) {
      return res.status(400).json({
        success: false,
        data: null,
        msg: "유효한 공지사항 ID를 입력해주세요."
      });
    }

    const noticeId = parseInt(id);

    // 2. 호출: 공지사항 존재 여부 확인 및 삭제
    const existingNotice = await prisma.notice_board.findUnique({
      where: { id: noticeId }
    });

    if (!existingNotice) {
      return res.status(404).json({
        success: false,
        data: null,
        msg: "삭제할 공지사항을 찾을 수 없습니다."
      });
    }

    await prisma.notice_board.delete({
      where: { id: noticeId },
    });
    
    // 3. 계산식: 삭제 성공 응답
    return res.status(200).json({
      success: true,
      data: null,
      msg: "공지사항이 성공적으로 삭제되었습니다."
    });
  } catch (error) {
    console.error("공지사항 삭제 중 오류 발생:", error);
    return res.status(500).json({
      success: false,
      data: null,
      msg: "공지사항 삭제 중 오류가 발생했습니다."
    });
  }
};

module.exports = {
  updateNoticeController,
  deleteNoticeController,
};