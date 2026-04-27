// 공통 유틸리티 함수들
const prisma = require("../../../lib/prisma");

// Prisma 인스턴스 (싱글톤)


// 한국 시간 반환 유틸리티 함수
const getKoreanTime = () => {
  const now = new Date();
  const koreanTime = new Date(now.getTime() + (9 * 60 * 60 * 1000));
  return koreanTime.toISOString();
};

// 입력 데이터 검증 함수
const validateNoticeInput = (title, content, type) => {
  if (!title || !title.trim()) {
    return "제목은 필수 입력 항목입니다.";
  }
  if (!content || !content.trim()) {
    return "내용은 필수 입력 항목입니다.";
  }
  if (!type || !['NOTICE', 'GENERAL'].includes(type)) {
    return "유효한 공지사항 타입을 선택해주세요.";
  }
  return null;
};

// ID 검증 함수
const validateId = (id) => {
  if (!id || isNaN(parseInt(id))) {
    return false;
  }
  return true;
};

module.exports = {
  prisma,
  getKoreanTime,
  validateNoticeInput,
  validateId,
};