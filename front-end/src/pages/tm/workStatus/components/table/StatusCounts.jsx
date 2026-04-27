// 1. React 및 React 내장 훅 (가장 먼저 로드)
import React, { useMemo } from "react";

// 2. CSS 파일 (마지막에 로드하여 스타일 적용)
import "./StatusCounts.css";

/**
 * StatusCounts 컴포넌트
 *
 * WorkStatus 페이지의 상태별 통계 정보를 표시하는 컴포넌트입니다.
 * 콜 현황, 예약률, 각종 상태별 카운트를 시각적으로 보여줍니다.
 *
 * 주요 기능:
 * - 콜 전체 및 신규 콜 수 표시 (분리된 카드)
 * - 예약, 부재, 취소 건수 표시
 * - 예약률 계산 및 표시
 * - 각 상태에 대한 툴팁 설명 제공
 *
 * 표시되는 통계:
 * - totalItems: 콜 전체 건수
 * - todayEmptyMemosCount: 신규 건수
 * - reservationCount: 예약 건수 (예약/재예약이면서 노쇼/재통화요청/개인일정취소/상담종료가 아닌 것)
 * - absenceCount: 부재 건수 (부재/장기부재)
 * - cancellationsCount: 취소 건수 (취소요청 또는 개인일정취소/상담종료)
 * - reservationRate: 예약률 (예약 건수 / 전체 건수 * 100)
 *
 * @param {object} statusCounts - API에서 받은 상태별 카운트 데이터
 */
const StatusCounts = React.memo(({ statusCounts }) => {
  // 콜 전체 카운트
  const totalCount = useMemo(() => ({
    key: "totalItems",
    label: "콜 전체",
    count: statusCounts.totalItems,
  }), [statusCounts.totalItems]);

  // 신규 카운트
  const newCount = useMemo(() => ({
    key: "newCount",
    label: "신규",
    count: statusCounts.todayEmptyMemosCount,
    title: "해당 기간에 담당자에게 처음으로 분배된 신규 고객 수"
  }), [statusCounts.todayEmptyMemosCount]);

  // 예약/부재/취소 그룹 카운트 정보 메모이제이션
  const groupedCounts = useMemo(() => [
    {
      key: "reservationCount",
      label: "예약",
      count: statusCounts.reservationCount,
      title: "[콜내역]-예약/재예약 이면서 [방문상태]-노쇼/재통화요청/개인일정취소/상담종료가 아니면 됨"
    },
    {
      key: "absenceCount",
      label: "부재",
      count: statusCounts.absenceCount,
      title: "[콜내역]-부재/장기부재"
    },
    {
      key: "cancellationsCount",
      label: "취소",
      count: statusCounts.cancellationsCount,
      title: "[콜내역]-취소요청 / [방문상태]-개인일정취소/상담종료"
    },
  ], [statusCounts.reservationCount, statusCounts.absenceCount, statusCounts.cancellationsCount]);

  // 예약률 계산 메모이제이션
  const reservationRate = useMemo(() => ({
    key: "reservationRate",
    label: "예약률",
    count: statusCounts.totalItems > 0
      ? ((statusCounts.reservationCount / statusCounts.totalItems) * 100).toFixed(1)
      : "0.0",
    title: "예약/콜 전체"
  }), [statusCounts.reservationCount, statusCounts.totalItems]);

  return (
    <div className="tmStatusCounts_container">
      {/* 콜 전체 박스 */}
      <div className="status-card">
        <div className="status-card-inner">
          <div className={`status-box-item ${totalCount.key}`}>
            <div className="status-name">
              <h4>{totalCount.label}</h4>
            </div>
            <div className="status-count">
              <span>{totalCount.count}</span>건
            </div>
          </div>
        </div>
      </div>

      {/* 신규 박스 */}
      <div className="status-card">
        <div className="status-card-inner">
          <div className={`status-box-item ${newCount.key}`}>
            <div className="status-name">
              <div className="status-color"></div>
              <h4 title={newCount.title}>{newCount.label}</h4>
            </div>
            <div className="status-count">
              <span>{newCount.count}</span>건
            </div>
          </div>
        </div>
      </div>

      {/* 예약 부재 취소 그룹 박스 */}
      <div className="status-card grouped">
        <div className="status-card-inner">
          {groupedCounts.map((item) => (
            <div key={item.key} className={`status-box-item ${item.key}`}>
              <div className="status-name">
                <div className="status-color"></div>
                <h4 title={item.title}>{item.label}</h4>
              </div>
              <div className="status-count">
                <span>{item.count}</span>건
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* 예약률 박스 */}
      <div className="status-card">
        <div className="status-card-inner">
          <div className={`status-box-item ${reservationRate.key}`}>
            <div className="status-name">
              <h4 title={reservationRate.title}>{reservationRate.label}</h4>
            </div>
            <div className="status-count">
              <span>{reservationRate.count}</span>%
            </div>
          </div>
        </div>
      </div>
    </div>
  );
});

export default StatusCounts;
