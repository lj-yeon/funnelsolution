// 1. React 및 React 내장 훅 (가장 먼저 로드)
import React, { useEffect, useState, useCallback } from "react";

// 2. 외부 라이브러리 (번들 크기가 큰 순서)
import axios from "axios";

// 3. CSS 파일 (마지막에 로드하여 스타일 적용)
import "../index.css";

// 삭제된 데이터 페이지 - 비활성화된 고객 데이터 표시
const TrashcanPage = React.memo(() => {
  // 1. State 선언 (useState, useReducer)
  const [deletedCustomer_db, setDeletedCustomer_db] = useState([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  // 2. 최적화된 함수들
  const fetchData = useCallback(async () => {
    try {
      const response = await axios.get(`/api/dbList`);
      if (response.data.length > 0) {
        const filteredData = response.data.filter(
          (item) => item.data_status === 0
        );
        setDeletedCustomer_db(filteredData);
      } else {
        setError("삭제된 데이터가 없습니다.");
      }
      setLoading(false);
    } catch (error) {
      const errorMessage = error.response?.data?.msg || "데이터를 불러오는 중 오류가 발생했습니다.";
      setError(errorMessage);
      setLoading(false);
      console.error("Error fetching data:", error);
    }
  }, []);

  // 3. Effects (useEffect)
  useEffect(() => {
    fetchData();
  }, [fetchData]);

  if (loading) {
    return <div>Loading...</div>;
  }

  if (error) {
    return <div>{error}</div>;
  }

  return (
    <div className="TrashContainer container">
      <h2>삭제된 고객 데이터</h2>
      <p style={{ color: "red", fontWeight: "bold" }}>데이터 수정 중</p>
      <table className="customer-table">
        <thead>
          <tr>
            <th>이름</th>
            <th>전화번호</th>
            <th>병원명</th>
            <th>광고 제목</th>
            <th>매체</th>
            <th>발급코드</th>
            <th>1차 예약 상태</th>
            <th>부재 횟수</th>
            <th>재통화 요청일</th>
            <th>예약일</th>
            <th>방문 상태</th>
            <th>분배 여부</th>
            <th>일자</th>
            <th>생성 일자</th>
          </tr>
        </thead>
        <tbody>
          {deletedCustomer_db.map((customer) => (
            <tr key={customer.id}>
              <td>{customer.name}</td>
              <td>{customer.phone}</td>
              <td>
                {customer.url_code_setting
                  ? customer.url_code_setting.hospital_name
                  : ""}
              </td>
              <td>
                {customer.url_code_setting
                  ? customer.url_code_setting.ad_title
                  : ""}
              </td>
              <td>
                {customer.url_code_setting
                  ? customer.url_code_setting.advertising_company
                  : ""}
              </td>
              <td>{customer.url_code || ""}</td>
              <td>{customer.initial_status || ""}</td>
              <td>{customer.no_answer_count || 0}</td>
              <td>
                {customer.recall_request_at
                  ? customer.recall_request_at.split("T")[0]
                  : ""}
              </td>
              <td>
                {customer.reservation_date
                  ? customer.reservation_date.split("T")[0]
                  : ""}
              </td>
              <td>{customer.visit_status || ""}</td>
              <td>{customer.dividend_status || ""}</td>
              <td>{customer.date ? customer.date.split("T")[0] : ""}</td>
              <td>
                {customer.created_at ? customer.created_at.split("T")[0] : ""}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
});

export default TrashcanPage;