/**
 * WorkStatus 컴포넌트 전용 유틸리티 함수들
 */

/**
 * 날짜 범위를 이전/다음으로 이동시키는 함수
 * 
 * 현재 선택된 날짜 범위의 기간만큼 이전 또는 다음으로 이동합니다.
 * 예: 2024-01-01 ~ 2024-01-07 (7일)인 경우
 * - prev: 2023-12-24 ~ 2023-12-31 (7일 이전)
 * - next: 2024-01-09 ~ 2024-01-15 (7일 이후)
 * 
 * @param {Date|string} startDate - 시작 날짜
 * @param {Date|string} endDate - 종료 날짜  
 * @param {string} direction - 이동 방향 ("prev" | "next")
 * @returns {object} 새로운 날짜 범위 {startDate, endDate}
 */
export const shiftDateRange = (startDate, endDate, direction) => {
  const startTimestamp = new Date(startDate).getTime(); // 시작 날짜 타임스탬프
  const endTimestamp = new Date(endDate).getTime(); // 종료 날짜 타임스탬프
  const diffTime = endTimestamp - startTimestamp; // 날짜 차이 (밀리초)

  let newStartTimestamp, newEndTimestamp;
  
  if (direction === "prev") {
    // 이전 날짜로 이동: 기간만큼 빼고 하루 더 빼기
    newStartTimestamp = startTimestamp - diffTime - 86400000; // 86400000ms = 1일
    newEndTimestamp = endTimestamp - diffTime - 86400000;
  } else {
    // 다음 날짜로 이동: 기간만큼 더하고 하루 더 더하기
    newStartTimestamp = startTimestamp + diffTime + 86400000;
    newEndTimestamp = endTimestamp + diffTime + 86400000;
  }

  // 새로운 Date 객체 생성 (KST 시간대 보정 적용)
  const newStartDate = new Date(newStartTimestamp);
  const newEndDate = new Date(newEndTimestamp);

  return {
    startDate: newStartDate,
    endDate: newEndDate,
  };
};

/**
 * 날짜를 한국어 형식으로 포맷팅하는 함수
 * 
 * @param {Date|string} date - 포맷팅할 날짜
 * @returns {string} 한국어 포맷된 날짜 (예: "2024년 1월 15일")
 */
export const formatKoreanDate = (date) => {
  const dateObj = new Date(date);
  return (
    dateObj.getFullYear() +
    "년 " +
    (dateObj.getMonth() + 1) +
    "월 " +
    dateObj.getDate() +
    "일"
  );
};

/**
 * ISO 문자열을 읽기 쉬운 날짜시간 형식으로 변환하는 함수
 * 
 * @param {string} isoString - ISO 형식의 날짜 문자열
 * @returns {string} 포맷된 날짜시간 (예: "2024-01-15 14:30")
 */
export const formatDateTime = (isoString) => {
  if (!isoString) return "";
  return isoString.slice(0, 16).replace("T", " ");
};