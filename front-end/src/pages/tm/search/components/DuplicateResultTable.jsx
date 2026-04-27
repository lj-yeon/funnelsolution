import React from "react";

// 날짜 포맷 함수
const formatDate = (isoString) => {
  if (!isoString || typeof isoString !== "string") return "-";
  const [datePart, timePart] = isoString.split("T");
  if (!datePart || !timePart) return "-";
  const formattedTime = timePart.slice(0, 8);
  return `${datePart} ${formattedTime}`;
};

// 콜메모 포맷 함수 - JSON 문자열을 읽기 쉬운 형태로 변환
const formatCallMemo = (callMemo) => {
  if (!callMemo || callMemo === "-") return "-";

  // created_at 포맷 함수 (날짜 + 시간)
  const formatDateTime = (dateString) => {
    if (!dateString) return '';
    // "2026-02-03T10:35:09" → "2026-02-03 10:35"
    const match = dateString.match(/(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2})/);
    return match ? `${match[1]} ${match[2]}` : dateString.slice(0, 16).replace('T', ' ');
  };

  try {
    // JSON 문자열인 경우 파싱
    const parsed = JSON.parse(callMemo);

    // 객체 형태 확인: {"1": [...], "2": [...]} 또는 {"1": {memo, ...}, "2": {...}}
    if (typeof parsed === 'object' && parsed !== null && !Array.isArray(parsed)) {
      return Object.entries(parsed)
        .reverse()  // 역순 정렬 (최신 차수가 위로)
        .map(([key, value]) => {
          // 배열인 경우: 여러 메모를 처리
          if (Array.isArray(value)) {
            return value
              .map((item) => {
                if (typeof item === 'object' && item.memo) {
                  const datetime = formatDateTime(item.created_at);
                  return `${key}차: ${item.memo} (${item.created_by}, ${datetime})`;
                }
                return `${key}차: ${item}`;
              })
              .join('\n');
          }
          // 단일 객체인 경우 (구버전 호환)
          if (typeof value === 'object' && value.memo) {
            const datetime = formatDateTime(value.created_at);
            return `${key}차: ${value.memo} (${value.created_by}, ${datetime})`;
          }
          return `${key}: ${value}`;
        })
        .join('\n');
    }

    // 배열인 경우
    if (Array.isArray(parsed)) {
      return parsed
        .map((memo, index) => {
          if (typeof memo === 'object' && memo !== null) {
            // 객체인 경우 key: value 형태로 변환
            return Object.entries(memo)
              .map(([key, value]) => `${key}: ${value}`)
              .join(', ');
          }
          return memo;
        })
        .filter(memo => memo) // 빈 값 제거
        .join('\n');
    }

    // 기타 타입은 문자열로 변환
    return String(parsed);
  } catch (e) {
    // JSON 파싱 실패 시 원본 그대로 반환
    return callMemo;
  }
};

const DuplicateResultTable = ({ customers }) => {
  // 날짜 기준 최신순 정렬
  const sortedCustomers = [...customers].sort(
    (a, b) => new Date(b.date) - new Date(a.date)
  );

  return (
    <div className="duplicate-modal-overlay" onClick={() => window.close()}>
      <div
        className="duplicate-modal-content"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          className="duplicate-modal-close"
          onClick={() => window.close()}
        >
          &times;
        </button>
        <h2 className="duplicate-modal-title">중복 데이터 목록</h2>
        <table className="duplicate-modal-table">
          <thead>
            <tr>
              <th>병원 이름</th>
              <th>광고 회사</th>
              <th>광고 제목</th>
              <th>이벤트 이름</th>
              <th>이름</th>
              <th>전화번호</th>
              <th>IP</th>
              <th>날짜</th>
              <th>콜메모</th>
            </tr>
          </thead>
          <tbody>
            {sortedCustomers.length > 0 ? (
              sortedCustomers.map((customer) => {
                console.log('Customer ID:', customer.id, 'data_status:', customer.data_status, 'className:', (customer.data_status === 0 || customer.data_status === 3) ? 'deleted-row' : '');
                const memos = customer.tm_memos?.length > 0
                  ? customer.tm_memos
                  : [{ call_memo: "-" }];

                return memos.map((memo, idx) => (
                  <tr
                    key={customer.id + "_" + idx}
                    className={(customer.data_status === 0 || customer.data_status === 3) ? 'deleted-row' : ''}
                    style={(customer.data_status === 0 || customer.data_status === 3) ? { backgroundColor: '#e5e5e5' } : {}}
                  >
                    <td>{customer.hospital_name || "-"}</td>
                    <td>{customer.advertising_company || "-"}</td>
                    <td>{customer.ad_title || "-"}</td>
                    <td>{customer.event_name || "-"}</td>
                    <td>{customer.name || "-"}</td>
                    <td>{customer.phone || "-"}</td>
                    <td>{customer.ip || "-"}</td>
                    <td>{formatDate(customer.date)}</td>
                    <td style={{ whiteSpace: 'pre-line', textAlign: 'left' }}>{formatCallMemo(memo.call_memo)}</td>
                  </tr>
                ));
              })
            ) : (
              <tr>
                <td colSpan={9} style={{ textAlign: "center" }}>
                  조회된 데이터가 없습니다.
                </td>
              </tr>
            )}
          </tbody>
        </table>

        <style>{`
          .duplicate-modal-close {
            position: absolute;
            top: 10px;
            right: 10px;
            font-size: 20px;
            background: none;
            border: none;
            cursor: pointer;
          }
          .duplicate-modal-title {
            margin: 0 0 20px;
            font-size: 1.5em;
            text-align: center;
          }
          .duplicate-modal-table {
            width: 100%;
            border-collapse: collapse;
            table-layout: fixed;
          }
          .duplicate-modal-table th,
          .duplicate-modal-table td {
            border: 1px solid #cfcfcf;
            text-align: center;
            height: auto;
            min-height: 20px;
            word-wrap: break-word;
            word-break: break-word;
            white-space: normal;
          }
          .duplicate-modal-table th {
            background: #3b82f6;
            color: #ffffff;
            font-size: 14px;
            font-weight: 500;
            padding: 4px 6px;
          }
          .duplicate-modal-table td {
            font-size: 12px;
            color: #646464;
            letter-spacing: -0.48px;
            padding: 4px 2px;
            background-color: white;
          }
          .duplicate-modal-table th:nth-child(1),
          .duplicate-modal-table td:nth-child(1) { width: 8%; min-width: 80px; }
          .duplicate-modal-table th:nth-child(2),
          .duplicate-modal-table td:nth-child(2) { width: 8%; min-width: 80px; }
          .duplicate-modal-table th:nth-child(3),
          .duplicate-modal-table td:nth-child(3) { width: 10%; min-width: 100px; }
          .duplicate-modal-table th:nth-child(4),
          .duplicate-modal-table td:nth-child(4) { width: 8%; min-width: 80px; }
          .duplicate-modal-table th:nth-child(5),
          .duplicate-modal-table td:nth-child(5) { width: 6%; min-width: 60px; }
          .duplicate-modal-table th:nth-child(6),
          .duplicate-modal-table td:nth-child(6) { width: 8%; min-width: 80px; }
          .duplicate-modal-table th:nth-child(7),
          .duplicate-modal-table td:nth-child(7) { width: 8%; min-width: 80px; }
          .duplicate-modal-table th:nth-child(8),
          .duplicate-modal-table td:nth-child(8) { width: 10%; min-width: 100px; }
          .duplicate-modal-table th:nth-child(9),
          .duplicate-modal-table td:nth-child(9) { width: 17%; min-width: 150px; }
          .duplicate-modal-table tbody tr:nth-child(even) {
            background-color: #f9f9f9;
          }
          .duplicate-modal-table tbody tr:hover {
            background-color: #f1f1f1;
          }
          .duplicate-modal-table tbody tr.deleted-row {
            background-color: #e5e5e5 !important;
          }
          .duplicate-modal-table tbody tr.deleted-row:hover {
            background-color: #e5e5e5 !important;
          }
        `}</style>
      </div>
    </div>
  );
};

export default DuplicateResultTable;
