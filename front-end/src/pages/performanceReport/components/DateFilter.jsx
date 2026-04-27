// 1. React 및 React 내장 훅 (가장 먼저 로드)
import React, { useEffect, useRef, useCallback, useMemo } from "react";

// 2. 외부 라이브러리 (번들 크기가 큰 순서)
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faChevronLeft,
  faChevronRight,
} from "@fortawesome/free-solid-svg-icons";
import axios from "axios";

// 3. 내부 컴포넌트
import DateRangePicker from "./DateRangePicker";

// 4. 유틸리티 함수
import { shiftDateRange } from "../../../utils/shiftdaterange";

function DateFilter({
  customDateRange,
  setCustomDateRange,
  selectedDateOption,
  setSelectedDateOption,
  datePickerStatus,
  setDatePickerStatus,
}) {
  const dropdownRef = useRef(null);

  // 날짜 옵션 (정적 데이터를 useMemo로 메모이제이션)
  const dateOptions = useMemo(() => [
    { label: "오늘", value: "today" },
    { label: "최근 7일", value: "last7days" },
    { label: "최근 30일", value: "last30days" },
    { label: "어제", value: "yesterday" },
    { label: "지난주 (오늘 제외)", value: "lastweek" },
    { label: "전체기간", value: "all" },
  ], []);

  // **외부 클릭 감지 핸들러** (DateRangePicker용)
  useEffect(() => {
    function handleClickOutside(event) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setDatePickerStatus(false);
      }
    }

    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [setDatePickerStatus]);

  // 날짜 포맷팅 (YYYY-MM-DD 형식)
  const formatDate = useCallback((date) => {
    if (!date) return "";
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  }, []);

  // 날짜 범위 업데이트 (useCallback으로 최적화)
  const updateDateRange = useCallback(async (dateOption) => {
    const today = new Date();
    let startDate = new Date();
    let endDate = new Date();

    switch (dateOption) {
      case "today":
        startDate = endDate = new Date();
        break;
      case "yesterday":
        startDate = endDate = new Date(today.setDate(today.getDate() - 1));
        break;
      case "last7days":
        startDate = new Date(today.setDate(today.getDate() - 6));
        endDate = new Date();
        break;
      case "last30days":
        startDate = new Date(today.setDate(today.getDate() - 29));
        endDate = new Date();
        break;
      case "lastweek":
        const lastWeekEnd = new Date(today);
        lastWeekEnd.setDate(lastWeekEnd.getDate() - lastWeekEnd.getDay());
        const lastWeekStart = new Date(lastWeekEnd);
        lastWeekStart.setDate(lastWeekEnd.getDate() - 6);

        startDate = lastWeekStart;
        endDate = lastWeekEnd;
        break;
      case "all":
        try {
          const response = await axios.get("/api/adexpense/getMinMaxDates");

          // 백엔드 응답 구조에 따른 처리
          if (response.data.success) {
            const { minDate, maxDate } = response.data.data;
            startDate = new Date(minDate);
            endDate = new Date(maxDate);
          } else {
            console.error("전체 기간 데이터 로드 실패:", response.data.msg);
            return;
          }
        } catch (error) {
          console.error("전체 기간 날짜 가져오기 오류:", error);
          const errorMsg = error.response?.data?.msg || "네트워크 오류가 발생했습니다.";
          console.error(errorMsg);
          return;
        }
        break;
      default:
        startDate = endDate = new Date();
        break;
    }

    // 시간을 00:00:00으로 설정 (로컬 시간대 유지)
    startDate.setHours(0, 0, 0, 0);
    endDate.setHours(0, 0, 0, 0);

    setCustomDateRange({
      startDate,
      endDate,
    });
  }, [setCustomDateRange]);

  // 날짜 범위 이동 핸들러 (useCallback으로 최적화)
  const handleDateRangeShift = useCallback((direction) => {
    const { startDate, endDate } = shiftDateRange(
      customDateRange.startDate,
      customDateRange.endDate,
      direction
    );
    setCustomDateRange({
      startDate,
      endDate,
    });
    setDatePickerStatus(false);
  }, [customDateRange.startDate, customDateRange.endDate, setCustomDateRange, setDatePickerStatus]);

  // 날짜 범위에서 적절한 옵션을 감지하는 헬퍼 함수
  const detectDateOption = useCallback((startDate, endDate) => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);

    const start = new Date(startDate);
    start.setHours(0, 0, 0, 0);
    const end = new Date(endDate);
    end.setHours(0, 0, 0, 0);

    // 오늘
    if (start.getTime() === today.getTime() && end.getTime() === today.getTime()) {
      return "오늘";
    }

    // 어제
    if (start.getTime() === yesterday.getTime() && end.getTime() === yesterday.getTime()) {
      return "어제";
    }

    // 최근 7일 (오늘 포함 7일)
    const last7Start = new Date(today);
    last7Start.setDate(today.getDate() - 6);
    if (start.getTime() === last7Start.getTime() && end.getTime() === today.getTime()) {
      return "최근 7일";
    }

    // 최근 30일 (오늘 포함 30일)
    const last30Start = new Date(today);
    last30Start.setDate(today.getDate() - 29);
    if (start.getTime() === last30Start.getTime() && end.getTime() === today.getTime()) {
      return "최근 30일";
    }

    // 지난주 (오늘 제외)
    const lastWeekEnd = new Date(today);
    lastWeekEnd.setDate(lastWeekEnd.getDate() - lastWeekEnd.getDay());
    const lastWeekStart = new Date(lastWeekEnd);
    lastWeekStart.setDate(lastWeekEnd.getDate() - 6);
    if (start.getTime() === lastWeekStart.getTime() && end.getTime() === lastWeekEnd.getTime()) {
      return "지난주 (오늘 제외)";
    }

    // 그 외 모든 경우는 사용자 지정
    return "사용자 지정";
  }, []);

  // Select 변경 핸들러
  const handleSelectChange = useCallback(async (e) => {
    const selectedValue = e.target.value;
    const selectedOption = dateOptions.find(opt => opt.value === selectedValue);
    if (selectedOption) {
      setSelectedDateOption(selectedOption.label);
      await updateDateRange(selectedValue);
    }
  }, [dateOptions, setSelectedDateOption, updateDateRange]);

  // 시작일 변경 핸들러
  const handleStartDateChange = useCallback((e) => {
    const newStartDate = e.target.value ? new Date(e.target.value) : new Date();
    newStartDate.setHours(0, 0, 0, 0);
    setCustomDateRange({
      startDate: newStartDate,
      endDate: customDateRange.endDate,
    });

    // 날짜 범위에 맞는 옵션 자동 감지
    const detectedOption = detectDateOption(newStartDate, customDateRange.endDate);
    setSelectedDateOption(detectedOption);
  }, [customDateRange.endDate, setCustomDateRange, setSelectedDateOption, detectDateOption]);

  // 종료일 변경 핸들러
  const handleEndDateChange = useCallback((e) => {
    const newEndDate = e.target.value ? new Date(e.target.value) : new Date();
    newEndDate.setHours(0, 0, 0, 0);
    setCustomDateRange({
      startDate: customDateRange.startDate,
      endDate: newEndDate,
    });

    // 날짜 범위에 맞는 옵션 자동 감지
    const detectedOption = detectDateOption(customDateRange.startDate, newEndDate);
    setSelectedDateOption(detectedOption);
  }, [customDateRange.startDate, setCustomDateRange, setSelectedDateOption, detectDateOption]);

  return (
    <div className="date-filter-container" ref={dropdownRef}>
      {/* 첫 번째 행: 빠른 날짜 선택 라벨 + 화살표 + 드롭다운 + 화살표 */}
      <div className="date-quick-row">
        <label className="date-quick-label">빠른 날짜 선택</label>
        <div className="date-quick-controls">
          <FontAwesomeIcon
            icon={faChevronLeft}
            className="arrow-icon"
            onClick={() => handleDateRangeShift("prev")}
          />
          <select
            value={dateOptions.find(opt => opt.label === selectedDateOption)?.value || "last7days"}
            onChange={handleSelectChange}
          >
            {dateOptions.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
          <FontAwesomeIcon
            icon={faChevronRight}
            className="arrow-icon"
            onClick={() => handleDateRangeShift("next")}
          />
        </div>
      </div>

      {/* 두 번째 행: 날짜선택 ▸ 시작일 */}
      <div className="date-row">
        <div className="date-row-label">
          <span>날짜선택</span>
          <span className="date-sublabel">▸ 시작일</span>
        </div>
        <input
          type="date"
          value={formatDate(customDateRange.startDate)}
          onChange={handleStartDateChange}
        />
      </div>

      {/* 세 번째 행: ▸ 종료일 */}
      <div className="date-row">
        <div className="date-row-label date-row-label-second">
          <span className="date-sublabel">▸ 종료일</span>
        </div>
        <input
          type="date"
          value={formatDate(customDateRange.endDate)}
          onChange={handleEndDateChange}
        />
      </div>

      {/* DateRangePicker */}
      <div className="dateRangePicker-box">
        {datePickerStatus && (
          <DateRangePicker
            customDateRange={customDateRange}
            setCustomDateRange={setCustomDateRange}
            detectDateOption={detectDateOption}
            setSelectedDateOption={setSelectedDateOption}
            closePicker={() => {
              setDatePickerStatus(false);
            }}
          />
        )}
      </div>
    </div>
  );
}

// React.memo로 불필요한 리렌더링 방지
export default React.memo(DateFilter);
