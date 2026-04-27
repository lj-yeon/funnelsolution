// 1. React 및 React 내장 훅 (가장 먼저 로드)
import React, { useCallback } from "react";

// 2. 외부 라이브러리 (번들 크기가 큰 순서)
import * as XLSX from "xlsx";
import { saveAs } from "file-saver";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faFileArrowDown } from "@fortawesome/free-solid-svg-icons";

// 엑셀 다운로드 컴포넌트 - 고객 데이터 엑셀 에입폄트
const ExcelTemp = React.memo(({ excelFetchData, filters }) => {
  // 엑셀 다운로드 처리 함수
  const exportToExcel = useCallback(async () => {
    const excelCustomer_db = await excelFetchData(filters);

    if (!excelCustomer_db || excelCustomer_db.length === 0) {
      alert("다운로드할 데이터가 없습니다.");
      return;
    }
    // 데이터를 원하는 형식으로 매핑
    const formattedData = excelCustomer_db.map((customer) => ({
      병원명: customer.hospital_name,
      매체: customer.advertising_company,
      광고제목: customer.ad_title,
      이벤트명: customer.event_name,
      이름: customer.name,
      번호: customer.phone,
      ip: customer.ip,
      일자: new Date(customer.date).toISOString().replace("T", " ").slice(0, 19), // 날짜 형식을 YYYY-MM-DD HH:MM:SS로 변환
      예약날짜: customer.reservation_date
        ? new Date(customer.reservation_date).toISOString().replace("T", " ").slice(0, 19)
        : "",
      결제일: customer.payment_date
        ? new Date(customer.payment_date).toISOString().split("T")[0]
        : "",
      설문: customer.customer_option || "",
    }));

    // 매핑된 데이터를 엑셀 시트로 변환
    const worksheet = XLSX.utils.json_to_sheet(formattedData);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Customer_db");
    const buffer = XLSX.write(workbook, { bookType: "xlsx", type: "array" });
    const blob = new Blob([buffer], { type: "application/octet-stream" });
    saveAs(blob, "customer_db.xlsx");
  }, [excelFetchData, filters]);

  return (
    <button className="excel-download-button" onClick={exportToExcel}>
      <FontAwesomeIcon icon={faFileArrowDown} />
      <span>엑셀 다운로드</span>
    </button>
  );
});

export default ExcelTemp;