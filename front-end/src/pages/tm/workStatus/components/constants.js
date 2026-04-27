/**
 * WorkStatus 페이지에서 사용하는 상수 정의
 * 검색 옵션, 테이블 컬럼, 상태 정의 등을 포함합니다.
 */

// 검색 필드 옵션 목록
export const searchList = [
  {
    id: "call_history",
    name: "콜내역",
    type: "select",
  },
  {
    id: "name_or_reserver",
    name: "신청자or예약자 이름",
    type: "text",
  },
  {
    id: "phone_or_reserver",
    name: "신청자or예약자 번호",
    type: "text",
  },
  {
    id: "visit_status",
    name: "방문상태",
    type: "select",
  },
  {
    id: "advertising_company_name",
    name: "매체",
    type: "select",
  },
  {
    id: "call_memo",
    name: "콜 메모",
    type: "text",
  },
];

// 테이블 컬럼 목록
export const columns = [
  "콜내역",
  "방문상태",
  "병원명",
  "유입날짜",
  "신청자 이름",
  "전화번호",
  "매체",
  "재통화날짜",
  "예약날짜",
  "담당자",
];

// 방문하지 않은 상태 목록
export const notVisitStatus = ["노쇼", "재통화요청", "개인일정취소", "상담종료"];

// 페이지당 항목 수
export const ITEMS_PER_PAGE = 10;