// 1. React 및 React 내장 훅 (가장 먼저 로드)
import React, { useState, useCallback } from "react";

// 6. CSS 파일 (마지막에 로드하여 스타일 적용)
import "./WorkStatusTable.css";

/**
 * WorkStatusTable 컴포넌트
 *
 * TM 업무 현황 테이블을 담당하는 컴포넌트입니다.
 * 정렬, 데이터 표시, 행 클릭 등의 기능을 포함합니다.
 * TableRow 로직을 직접 포함하여 통합된 테이블 컴포넌트입니다.
 *
 * @param {array} columns - 테이블 컬럼 배열
 * @param {array} filteredTmList - 필터링된 TM 데이터 목록
 * @param {function} onRowClick - 행 클릭 핸들러
 * @param {function} formatDate - 날짜 포맷팅 함수
 * @param {function} getClassForCallHistory - 콜내역 클래스 결정 함수
 * @param {array} notVisitStatus - 미방문 상태 배열
 * @param {object} userMap - 사용자 ID-이름 매핑 객체
 * @param {object} selectedDate - 선택된 날짜 범위
 */
const WorkStatusTable = React.memo(({
  columns,
  filteredTmList,
  onRowClick,
  formatDate,
  getClassForCallHistory,
  notVisitStatus,
  userMap,
  sortConfig,
  onSortChange,
  selectedDate,
}) => {

  const handleSortChange = useCallback((column) => {
    if (onSortChange) {
      onSortChange(column);
    }
  }, [onSortChange]);

  // 오늘 날짜인지 확인하는 함수 (로컬 타임존 기준)
  const isToday = useCallback((dateString) => {
    if (!dateString) return false;
    const today = new Date().toLocaleDateString('en-CA'); // 로컬 기준 YYYY-MM-DD
    const targetDate = dateString.slice(0, 10); // formatDateOnly와 동일하게 문자열 그대로
    return today === targetDate;
  }, []);

  // 날짜만 추출하는 함수 (시간 제외)
  const formatDateOnly = useCallback((dateString) => {
    if (!dateString) return "";
    return dateString.slice(0, 10);
  }, []);

  return (
    <table className="tm_table">
      <thead>
        <tr>
          {columns.map((column, index) => (
            <th key={index}>
              <div className="sortable-header" onClick={() => handleSortChange(column)}>
                <span>{column}</span>
                <div className="sort-arrows">
                  <span
                    className={`sort-arrow ${sortConfig.column === column && sortConfig.order === 'asc' ? 'active' : ''}`}
                  >
                    ▲
                  </span>
                  <span
                    className={`sort-arrow ${sortConfig.column === column && sortConfig.order === 'desc' ? 'active' : ''}`}
                  >
                    ▼
                  </span>
                </div>
              </div>
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {filteredTmList && filteredTmList.length > 0 ? (
          filteredTmList.map((tm, index) => {
            return (
              <tr
                key={`${tm.customer_id}-${index}`}
                onDoubleClick={() => onRowClick(tm.customer_id)}
                style={{ cursor: "pointer" }}
              >
                <td className="call-progress-cell">
                  {tm.call_memo_updated_at ? (
                    <span className={isToday(tm.call_memo_updated_at) ? "progress-indicator" : "progress-indicator-no"}>
                      {formatDateOnly(tm.call_memo_updated_at)}
                    </span>
                  ) : (
                    <span className="progress-indicator-no">-</span>
                  )}
                </td>
                <td>
                  <span
                    className={`default-status ${getClassForCallHistory(
                      tm.call_history,
                      tm.isNewStatus
                    )}`}
                  >
                    {tm.call_history || "-"}
                  </span>
                </td>
                <td
                  className={`visit-status ${
                    !tm.visit_status
                      ? "empty-status" // 값이 없을 때
                      : notVisitStatus.includes(tm.visit_status)
                      ? "notvisit-status"
                      : ""
                  }`}
                >
                  {tm.visit_status || ""}
                </td>
                <td>{tm.hospital_name}</td>
                <td>{formatDate(tm.date)}</td>
                <td>{tm.name}</td>
                <td>{tm.phone}</td>
                <td>{tm.advertising_company_name}</td>
                <td>{formatDate(tm.follow_up_time)}</td>
                <td>{formatDate(tm.reservation_date)}</td>
                <td>{userMap[tm.user_id] || "-"}</td>
              </tr>
            );
          })
        ) : (
          <tr>
            <td
              colSpan={columns.length}
              style={{
                textAlign: "center",
                padding: "40px 0",
                color: "#666",
              }}
            >
              데이터가 없습니다.
            </td>
          </tr>
        )}
      </tbody>
    </table>
  );
});

export default WorkStatusTable;