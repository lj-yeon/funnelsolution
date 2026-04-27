// 1. React 및 React 내장 훅 (가장 먼저 로드)
import React, { useEffect, useState, useCallback } from "react";

// 2. 외부 라이브러리 (번들 크기가 큰 순서)
import axios from "axios";

// 중복 데이터 모달 컴포넌트 - IP/전화번호 중복 데이터 표시
const DuplicateModal = React.memo(({ duplicateModalHandler, isDuplicateValue }) => {
  // 1. Props 구조분해 (이미 완료)
  // 2. State 선언 (useState, useReducer)
  const [duplicateData, setDuplicateData] = useState([]);

  // 3. 최적화된 함수들
  // IP 또는 전화번호 형식에 따라 필드 구분
  const getFieldType = useCallback((value) => {
    if (value.includes(".")) {
      return { field: "ip", value };
    } else {
      return { field: "phone", value };
    }
  }, []);

  // 중복 데이터 조회
  const fetchDuplicateData = useCallback(async () => {
    const fieldType = getFieldType(isDuplicateValue);

    if (!fieldType) {
      console.error("유효하지 않은 IP 또는 전화번호 형식입니다.");
      return;
    }

    try {
      const response = await axios.post("/api/dbList/duplicate", {
        [fieldType.field]: fieldType.value,
      });

      // 백엔드 응답 구조에 맞게 데이터 추출
      if (response.data?.success && Array.isArray(response.data.data)) {
        setDuplicateData(response.data.data);
      } else {
        console.error("예상하지 못한 응답 구조:", response.data);
        setDuplicateData([]);
      }
    } catch (error) {
      const errorMessage = error.response?.data?.msg || "중복 데이터를 가져오는 중 오류가 발생했습니다.";
      console.error(errorMessage, error);
      setDuplicateData([]);
    }
  }, [isDuplicateValue, getFieldType]);

  // 모달이 열릴 때 데이터를 가져오기
  useEffect(() => {
    if (isDuplicateValue) {
      fetchDuplicateData();
    }
  }, [isDuplicateValue]);

  return (
    <div className="duplicate-modal-overlay" onClick={duplicateModalHandler}>
      <div
        className="duplicate-modal-content"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          className="duplicate-modal-close"
          onClick={duplicateModalHandler}
        >
          &times;
        </button>
        <h2 className="duplicate-modal-title">중복된 데이터 목록</h2>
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
            </tr>
          </thead>
          <tbody>
            {duplicateData.map((customer) => (
              <tr key={customer.id}>
                <td>{customer.hospital_name}</td>
                <td>{customer.advertising_company}</td>
                <td>{customer.ad_title}</td>
                <td>{customer.event_name}</td>
                <td>{customer.name}</td>
                <td>{customer.phone ? customer.phone.split("T")[0] : ""}</td>
                <td>{customer.ip}</td>
                <td>{customer.date ? customer.date.split(".")[0] : ""}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* CSS */}
      <style jsx>{`
        .duplicate-modal-overlay {
          position: fixed;
          top: 0;
          left: 0;
          width: 100vw;
          height: 100vh;
          background: rgba(0, 0, 0, 0.5);
          display: flex;
          justify-content: center;
          align-items: center;
          z-index: 1000;
        }
        .duplicate-modal-content {
          background: #fff;
          padding: 20px;
          border-radius: 8px;
          width: 1200px;
          max-width: 90%;
          position: relative;
          box-shadow: 0 4px 8px rgba(0, 0, 0, 0.2);
          overflow-y: auto;
          max-height: 80vh;
        }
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
          margin-top: 20px;
        }
        .duplicate-modal-table th,
        .duplicate-modal-table td {
          border: 1px solid #cfcfcf;
          text-align: center;
          height: auto;
          min-height: 20px;
        }
        .duplicate-modal-table thead {
          background: #3b82f6;
        }
        .duplicate-modal-table thead th {
          color: #ffffff;
          font-size: 14px;
          padding: 4px 6px;
        }
        .duplicate-modal-table tbody tr td {
          font-size: 12px;
          color: #646464;
          letter-spacing: -0.48px;
          padding: 4px 2px;
          word-break: break-word;
          position: relative;
        }
        .duplicate-modal-table tbody tr td:first-of-type {
          font-weight: 700;
        }
      `}</style>
    </div>
  );
});

export default DuplicateModal;