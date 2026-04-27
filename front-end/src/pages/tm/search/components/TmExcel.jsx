import React, { useState } from "react";
import axios from "axios";
import * as XLSX from "xlsx";
import { format } from "date-fns";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faFileArrowUp, faFileArrowDown } from "@fortawesome/free-solid-svg-icons";
import TmAlertModal from "./TmAlertModal";

function TmExcel({
  columns,
  mainData,
  filterValues,
  fetchAllDataForExcel,
  setLoading,
}) {
  const [file, setFile] = useState(null);
  const [uploadModal, setUploadModal] = useState({
    open: false,
    message: "",
    download: "",
    errorDetails: "",
  });
  // 엑셀 다운로드용 컬럼 매핑
  const columnMap = {
    유입날짜: "date",
    병원명: "hospital_name",
    이벤트명: "event_name",
    "신청자 이름": "name",
    전화번호: "phone",
    ip: "ip",
    매체: "advertising_company_name",
    콜내역: "call_history",
    담당자: "manager",
    재통화날짜: "follow_up_time",

    콜차수: "call_count",
    예약일: "reservation_date",
    방문상태: "visit_status",

    결제일: "payment_date",
    "총 결제 예정 금액": "total_payment",
    미동의금액: "consultation_fee",
    "분배날짜": "distribution_time",

    "예약자 이름": "reserver_name",
    "예약자 번호": "reserver_phone",
  };

  const handleFileChange = (e) => {
    const file = e.target.files[0];
    if (!file) return;

    setFile(file);
    handleUpload(file);

    // 핵심 코드
    e.target.value = null; // ← 같은 파일도 다시 선택되도록 초기화
  };

  const handleUpload = async (file) => {
    const formData = new FormData();
    formData.append("file", file);

    try {
      const { data } = await axios.post("/api/tm-search/tm-excel", formData);
      setUploadModal({
        open: true,
        message: data.message,
        download: data.download || "",
        errorDetails: data.errorDetails || "",
      });
    } catch (error) {
      setUploadModal({
        open: true,
        message: "업로드 실패: " + error.message,
        download: "",
        errorDetails: error.response?.data?.errorDetails || "",
      });
    }
  };

  // 엑셀 다운로드 함수
  const doDownload = async () => {
    setLoading(true);
    const allData = await fetchAllDataForExcel();

    if (!allData || allData.length === 0) {
      setLoading(false);
      return;
    }

    // Step 1: 모든 데이터를 순회하여 최대 콜메모 차수 계산
    let maxCallCount = 0;
    allData.forEach((item) => {
      if (item.call_memo) {
        try {
          const memoStr = typeof item.call_memo === 'string'
            ? item.call_memo
            : String(item.call_memo);
          const parsed = JSON.parse(memoStr);

          if (parsed && typeof parsed === 'object') {
            const keys = Object.keys(parsed)
              .map(k => parseInt(k))
              .filter(n => !isNaN(n));
            if (keys.length > 0) {
              maxCallCount = Math.max(maxCallCount, ...keys);
            }
          }
        } catch (e) {
          // JSON 파싱 실패 시 무시
        }
      }
    });

    // "선택", "no." 컬럼 제외하고, "콜 메모"를 동적으로 확장
    let tempColumns = columns.filter(
      (col) => col !== "선택" && col !== "no."
    );

    // Step 2: "콜 메모" 컬럼을 최대 차수만큼 동적 확장
    const filteredColumns = [];
    tempColumns.forEach((col) => {
      if (col === "콜 메모") {
        // 실제 데이터에 존재하는 차수만큼만 확장
        for (let i = 1; i <= maxCallCount; i++) {
          filteredColumns.push(`${i}차 콜메모`);
        }
      } else {
        filteredColumns.push(col);
      }
    });

    // 콜메모 포맷 함수: [작성일] 작성자: 메모
    const formatCallMemo = (data) => {
      // 1. data 자체가 없거나 객체가 아닌 경우
      if (!data || typeof data !== 'object') return "";

      // 2. memo가 없거나 빈 문자열이거나 공백만 있는 경우
      const memo = data.memo?.trim();
      if (!memo) return "";

      const parts = [];

      // 3. 작성일 추가 (유효한 날짜인 경우만)
      if (data.created_at) {
        try {
          const date = new Date(data.created_at);
          // Invalid Date 체크
          if (!isNaN(date.getTime())) {
            const formatted = date.toISOString().replace("T", " ").slice(0, 16);
            parts.push(`[${formatted}]`);
          }
        } catch (e) {
          // 날짜 파싱 실패 시 무시
        }
      }

      // 4. 작성자 추가 (빈 문자열이 아닌 경우만)
      const creator = data.created_by?.trim();
      if (creator) {
        parts.push(creator);
      }

      // 5. 메모 조합
      if (parts.length > 0) {
        return `${parts.join(" ")}: ${memo}`;
      }

      return memo;
    };

    // Step 3: 한글 컬럼명 순서대로 데이터 변환
    const excelData = allData.map((item) => {
      // call_memo를 JSON 파싱하여 동적 차수로 분리
      const callMemos = {};
      for (let i = 1; i <= maxCallCount; i++) {
        callMemos[i] = "";
      }

      if (item.call_memo) {
        try {
          // call_memo가 문자열이 아닌 경우도 처리
          const memoStr = typeof item.call_memo === 'string'
            ? item.call_memo
            : String(item.call_memo);

          const parsed = JSON.parse(memoStr);

          // parsed가 객체인지 확인
          if (parsed && typeof parsed === 'object') {
            for (let i = 1; i <= maxCallCount; i++) {
              const data = parsed[String(i)];

              if (data) {
                // 배열인 경우: 여러 메모를 줄바꿈으로 연결
                if (Array.isArray(data)) {
                  const formattedMemos = data
                    .map(item => formatCallMemo(item))
                    .filter(memo => memo)  // 빈 문자열 제거
                    .join('\n');  // 줄바꿈으로 연결

                  if (formattedMemos) {
                    callMemos[i] = formattedMemos;
                  }
                }
                // 단일 객체인 경우 (구버전 호환)
                else {
                  const formatted = formatCallMemo(data);
                  if (formatted) {
                    callMemos[i] = formatted;
                  }
                }
              }
            }
          }
        } catch (e) {
          // JSON이 아닌 경우 1차에 전체 텍스트 표시 (공백 제거)
          const trimmed = String(item.call_memo).trim();
          if (trimmed && maxCallCount >= 1) {
            callMemos[1] = trimmed;
          }
        }
      }

      const row = {};
      filteredColumns.forEach((col) => {
        let value = item[columnMap[col]];

        // 동적 콜메모 처리 ("1차 콜메모", "2차 콜메모", ...)
        const callMemoMatch = col.match(/^(\d+)차 콜메모$/);
        if (callMemoMatch) {
          const callIndex = parseInt(callMemoMatch[1]);
          value = callMemos[callIndex] || "";
        }
        // 날짜 필드는 포맷 변환
        else if (
          [
            "date",
            "reservation_date",
            "payment_date",
            "follow_up_time",
            "distribution_time",
          ].includes(columnMap[col])
        ) {
          value = value
            ? new Date(value).toISOString().replace("T", " ").slice(0, 19)
            : "";
        }
        row[col] = value ?? "";
      });
      return row;
    });

    const worksheet = XLSX.utils.json_to_sheet(excelData);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "TM데이터");
    XLSX.writeFile(workbook, "TM_데이터.xlsx");
    setLoading(false);
  };

  // 다운로드 버튼 클릭 핸들러
  const handleExcelDownload = () => {
    if (!mainData || mainData.length === 0) {
      setLoading(false);
      return;
    }

    doDownload();
  };

  const handleButtonClick = () => {
    document.getElementById("file-upload").click();
  };

  return (
    <>
      <input
        type="file"
        onChange={handleFileChange}
        accept=".xlsx, .xls"
        style={{ display: "none" }}
        id="file-upload"
      />
      <button className="excel-upload-button" onClick={handleButtonClick}>
        <FontAwesomeIcon icon={faFileArrowUp} />
        <span>엑셀 업로드</span>
      </button>
      <TmAlertModal
        open={uploadModal.open}
        message={uploadModal.message}
        errorDetails={uploadModal.errorDetails}
        onClose={() => setUploadModal((m) => ({ ...m, open: false }))}
      />
      <button className="excel-download-button" onClick={handleExcelDownload}>
        <FontAwesomeIcon icon={faFileArrowDown} />
        <span>엑셀 다운로드</span>
      </button>
    </>
  );
}

// 엑셀 날짜 포맷을 일반 날짜로 변환
// function formatExcelDate(excelDate) {
//   const date = new Date((excelDate - (25567 + 1)) * 86400 * 1000);
//   return format(date, "yyyy-MM-dd HH:mm:ss");
// }

function formatExcelDate(excelDate) {
  // Excel 날짜 시스템에서 1900년 1월 1일을 기준으로 계산
  const date = new Date((excelDate - 25569) * 86400 * 1000); // Excel date to JS Date

  if (isNaN(date)) {
    return null; // 잘못된 날짜 처리
  }

  return date.toISOString().slice(0, 19); // 날짜 형식: yyyy-MM-ddTHH:mm:ss
}

export default TmExcel;
