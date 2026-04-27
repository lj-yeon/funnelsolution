import React, { useCallback } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faFileArrowDown } from "@fortawesome/free-solid-svg-icons";
import * as XLSX from "xlsx";
import axios from "axios";

// Utility functions for Excel functionality
const transformToExcelData = (tmList, formatDate, userMap = {}) => {
  return tmList.map((tm) => ({
    콜진행: tm.isCallProgress ? "Y" : "N",
    콜내역: tm.isNewStatus ? `신규/${tm.call_history}` : tm.call_history,
    방문상태: tm.visit_status,
    병원명: tm.hospital_name,
    유입날짜: formatDate(tm.date),
    신청자이름: tm.name || "-",
    전화번호: tm.phone || "-",
    매체: tm.advertising_company_name,
    재통화날짜: formatDate(tm.follow_up_time) || "-",
    예약날짜: formatDate(tm.reservation_date) || "-",
    담당자: userMap[tm.user_id] || "-",
  }));
};

const generateExcelFileName = () => {
  const today = new Date().toISOString().slice(0, 10);
  return `업무_현황_${today}.xlsx`;
};

const ExcelDownloadButton = ({
  token,
  apiParams,
  searchField,
  searchKeyword,
  searchDateTime,
  searchDateRange,
  formatDate,
  setIsLoading,
  setErrorMessage,
  setShowErrorModal,
  userList, // userMap 대신 userList를 받아서 내부에서 변환
}) => {
  // userList를 userMap으로 변환
  const userMap = React.useMemo(() => {
    if (!userList || userList.length === 0) return {};

    return userList.reduce((map, user) => {
      if (user.value !== 0) {  // "담당자 전체" 제외
        map[user.value] = user.label;
      }
      return map;
    }, {});
  }, [userList]);
  const handleExcelDownload = useCallback(async () => {
    try {
      setIsLoading(true);

      // API 호출을 위한 파라미터 구성 (엑셀 전용 엔드포인트)
      const params = {
        hospital_id: apiParams.hospital_id,
        user_id: apiParams.user_id,
        date: apiParams.date,
        dateFieldType: apiParams.dateFieldType,
        sortColumn: apiParams.sortColumn,
        sortOrder: apiParams.sortOrder,
        // 엑셀 전용 엔드포인트는 자동으로 모든 데이터 반환
      };

      // 검색 조건이 있는 경우 추가
      if (searchField && searchKeyword) {
        params.searchField = searchField;
        params.searchKeyword = searchKeyword;
      }

      if (searchDateTime) {
        params.searchDateTime = searchDateTime;
      }

      if (searchDateRange && searchDateRange.startDate && searchDateRange.endDate) {
        params.searchStartDate = searchDateRange.startDate;
        params.searchEndDate = searchDateRange.endDate;
      }

      // API 호출 (엑셀 전용 엔드포인트 사용)
      const response = await axios.get("/api/tm-workstatus/list/excel", {
        params,
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (response.data.success && response.data.data?.tmWithDetails) {
        const tmList = response.data.data.tmWithDetails;

        // 엑셀 데이터로 변환
        const excelData = transformToExcelData(tmList, formatDate, userMap);

        // 엑셀 파일 생성 및 다운로드
        const worksheet = XLSX.utils.json_to_sheet(excelData);
        const workbook = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(workbook, worksheet, "업무현황");

        // 파일 다운로드
        const fileName = generateExcelFileName();
        XLSX.writeFile(workbook, fileName);
      } else {
        throw new Error("데이터를 가져오는데 실패했습니다.");
      }
    } catch (error) {
      console.error("엑셀 다운로드 오류:", error);
      setErrorMessage("엑셀 다운로드 중 오류가 발생했습니다.");
      setShowErrorModal(true);
    } finally {
      setIsLoading(false);
    }
  }, [
    token,
    apiParams,
    searchField,
    searchKeyword,
    searchDateTime,
    searchDateRange,
    formatDate,
    setIsLoading,
    setErrorMessage,
    setShowErrorModal,
    userMap,
  ]);

  return (
    <button className="excel-download-button" onClick={handleExcelDownload}>
      <FontAwesomeIcon icon={faFileArrowDown} />
      <span>엑셀 다운로드</span>
    </button>
  );
};

export default ExcelDownloadButton;