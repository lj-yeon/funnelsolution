// 1. React 및 React 내장 훅 (가장 먼저 로드)
import React, { useState, useCallback } from "react";

// 2. 외부 라이브러리 (번들 크기가 큰 순서)
import * as XLSX from "xlsx";
import axios from "axios";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faFileArrowDown } from "@fortawesome/free-solid-svg-icons";

const ExcelDownloadButton = ({
  selectedHospital,
  customDateRange,
  selectedDateUnit,
  selectedAnalysisLevel,
  fileName = "Report.xlsx",
}) => {
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  // 엑셀 다운로드 핸들러 (useCallback으로 최적화)
  const handleExcelDownload = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage("");

    try {
      // 로컬 시간을 UTC로 변환 (한국 시간 00:00:00 -> UTC 전날 15:00:00)
      const startYear = customDateRange.startDate.getFullYear();
      const startMonth = customDateRange.startDate.getMonth();
      const startDay = customDateRange.startDate.getDate();
      const endYear = customDateRange.endDate.getFullYear();
      const endMonth = customDateRange.endDate.getMonth();
      const endDay = customDateRange.endDate.getDate();

      // 한국 시간 00:00:00 -> UTC 15:00:00 (전날)
      const utcStartDate = new Date(Date.UTC(startYear, startMonth, startDay, 0, 0, 0, 0) - (9 * 60 * 60 * 1000));
      const utcEndDate = new Date(Date.UTC(endYear, endMonth, endDay, 0, 0, 0, 0) - (9 * 60 * 60 * 1000));

      const response = await axios.post("/api/report/excel", {
        hospital_name_id: selectedHospital,
        startDate: utcStartDate,
        endDate: utcEndDate,
        dateUnit: selectedDateUnit,
        analysisLevel: selectedAnalysisLevel,
      });

      // 백엔드 응답 구조에 따른 처리
      if (response.data.success) {
        const { data, summary } = response.data.data;

        if (!data || data.length === 0) {
          setErrorMessage("다운로드할 데이터가 없습니다.");
          return;
        }

        // 데이터 변환 (analysisLevel에 따른 조건부 컬럼 구조)
        const transformedData = data.map((dataItem) => {
          if (selectedAnalysisLevel === "ad_title") {
            return {
              "기간 단위": dataItem.date,
              광고제목: dataItem.ad_title || "",
              매체: dataItem.advertising_company_name,
              DB수량: dataItem.customer_count,
              클릭수: dataItem.db_click_count,
              광고비: dataItem.total_ad_spend,
              전환율: dataItem.conversion_rate,
              DB단가: dataItem.db_cost,
              예약율: dataItem.reservation_rate,
              약속이행률: dataItem.promise_fulfillment_rate,
              상담합의율: dataItem.consult_agreement_rate,
            };
          } else {
            return {
              "기간 단위": dataItem.date,
              매체: dataItem.advertising_company_name,
              DB수량: dataItem.customer_count,
              클릭수: dataItem.db_click_count,
              광고비: dataItem.total_ad_spend,
              전환율: dataItem.conversion_rate,
              DB단가: dataItem.db_cost,
              예약율: dataItem.reservation_rate,
              약속이행률: dataItem.promise_fulfillment_rate,
              상담합의율: dataItem.consult_agreement_rate,
            };
          }
        });

        // 요약 행 추가 (analysisLevel에 따른 조건부 구조)
        if (selectedAnalysisLevel === "adTitle") {
          transformedData.push({
            "기간 단위": "합계 (Summary)",
            광고제목: "",
            매체: "",
            DB수량: summary.total_customer_count,
            클릭수: summary.total_db_click_count,
            광고비: summary.total_ad_spend,
            전환율: summary.conversion_rate,
            DB단가: summary.db_cost,
            예약율: summary.reservation_rate,
            약속이행률: summary.promise_fulfillment_rate,
            상담합의율: summary.consult_agreement_rate,
          });
        } else {
          transformedData.push({
            "기간 단위": "합계 (Summary)",
            매체: "",
            DB수량: summary.total_customer_count,
            클릭수: summary.total_db_click_count,
            광고비: summary.total_ad_spend,
            전환율: summary.conversion_rate,
            DB단가: summary.db_cost,
            예약율: summary.reservation_rate,
            약속이행률: summary.promise_fulfillment_rate,
            상담합의율: summary.consult_agreement_rate,
          });
        }

        // 시트 생성
        const excelSheet = XLSX.utils.json_to_sheet(transformedData);

        // 워크북 생성 및 시트 추가
        const excelWorkbook = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(excelWorkbook, excelSheet, "데이터");

        // 파일 다운로드
        XLSX.writeFile(excelWorkbook, fileName);
      } else {
        setErrorMessage(response.data.msg || "엑셀 다운로드에 실패했습니다.");
      }
    } catch (error) {
      console.error("엑셀 다운로드 오류:", error);
      const errorMsg = error.response?.data?.msg || "네트워크 오류가 발생했습니다.";
      setErrorMessage(errorMsg);
    } finally {
      setIsLoading(false);
    }
  }, [selectedHospital, customDateRange, selectedDateUnit, selectedAnalysisLevel, fileName]);

  return (
    <button
      className="excel-download-button"
      onClick={handleExcelDownload}
      disabled={isLoading}
    >
      <FontAwesomeIcon icon={faFileArrowDown} />
      <span>{isLoading ? "다운로드 중..." : "엑셀 다운로드"}</span>
    </button>
  );
};

// React.memo로 불필요한 리렌더링 방지
export default React.memo(ExcelDownloadButton);
