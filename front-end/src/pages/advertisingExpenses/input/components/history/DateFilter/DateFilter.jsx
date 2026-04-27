// 1. React 및 React 내장 훅 (가장 먼저 로드)
import React, {
  useState,
  useEffect,
  useRef,
  useCallback,
  useMemo,
} from "react";

// 2. 외부 라이브러리
import axios from "axios";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faCalendarAlt,
  faChevronLeft,
  faChevronRight,
} from "@fortawesome/free-solid-svg-icons";
import DatePicker from "react-datepicker";
import { ko } from "date-fns/locale";

// DatePicker CSS
import "react-datepicker/dist/react-datepicker.css";

// 3. CSS 파일 (마지막에 로드하여 스타일 적용)
import "./DateFilter.css";

function DateFilter({
  customDateRange,
  setCustomDateRange,
  selectedDateOption,
  setSelectedDateOption,
  datePickerStatus,
  setDatePickerStatus,
  onFilterChange,
  filters,
}) {
  const [isDateDropdownOpen, setIsDateDropdownOpen] = useState(false);
  const dropdownRef = useRef(null);

  // DatePicker 범위 선택을 위한 상태
  const [dateRange, setDateRange] = useState([
    customDateRange.startDate,
    customDateRange.endDate,
  ]);

  // 날짜 옵션 리스트 - useMemo로 최적화
  const dateOptions = useMemo(
    () => [
      { label: "오늘", value: "today" },
      { label: "최근 7일", value: "last7days" },
      { label: "최근 30일", value: "last30days" },
      { label: "어제", value: "yesterday" },
      { label: "지난주 (오늘 제외)", value: "lastweek" },
      { label: "전체기간", value: "all" },
    ],
    []
  );

  // 외부 클릭 감지 핸들러 - useCallback으로 최적화
  const handleClickOutside = useCallback((event) => {
    if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
      setIsDateDropdownOpen(false);
    }
  }, []);

  useEffect(() => {
    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [handleClickOutside]);

  // 한국어 날짜 포맷팅 함수 - useCallback으로 최적화
  const formatKoreanDate = useCallback((date) => {
    const options = {
      year: "numeric",
      month: "long",
      day: "numeric",
      timeZone: "Asia/Seoul",
    };
    return new Intl.DateTimeFormat("ko-KR", options).format(date);
  }, []);

  // 드롭다운 클릭 핸들러 - useCallback으로 최적화
  const handleDateDropdownClick = useCallback(() => {
    setIsDateDropdownOpen(!isDateDropdownOpen);
    if (setDatePickerStatus) {
      setDatePickerStatus(false);
    }
  }, [isDateDropdownOpen, setDatePickerStatus]);

  // 날짜 옵션 선택 핸들러 - useCallback으로 최적화
  const handleDateOptionClick = useCallback(
    async (label, value) => {
      setSelectedDateOption(label);
      setIsDateDropdownOpen(false);
      await updateDateRange(value);
      // onFilterChange 호출 제거 - customDateRange 변경 시 자동으로 useEffect가 트리거됨
    },
    []
  );

  const updateDateRange = async (option) => {
    const today = new Date();
    let startDate = new Date();
    let endDate = new Date();

    switch (option) {
      case "today":
        startDate = endDate = new Date();
        break;
      case "yesterday":
        const yesterday = new Date(today);
        yesterday.setDate(yesterday.getDate() - 1);
        startDate = endDate = yesterday;
        break;
      case "last7days":
        const sevenDaysAgo = new Date(today);
        sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 6);
        startDate = sevenDaysAgo;
        endDate = new Date();
        break;
      case "last30days":
        const thirtyDaysAgo = new Date(today);
        thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 29);
        startDate = thirtyDaysAgo;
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
          const { minDate, maxDate } = response.data.data;
          startDate = new Date(minDate);
          endDate = new Date(maxDate);
        } catch (error) {
          const errorMsg =
            error.response?.data?.msg || "전체 기간 날짜를 가져올 수 없습니다";
          console.error("전체 기간 날짜 로드 에러:", errorMsg, error);
          return;
        }
        break;
      default:
        startDate = endDate = new Date();
        break;
    }

    setCustomDateRange({
      startDate: startDate,
      endDate: endDate,
    });
  };

  // 날짜 픽커 핸들러 - useCallback으로 최적화
  const DatePickerHandler = useCallback(() => {
    if (setDatePickerStatus) {
      setDatePickerStatus(!datePickerStatus);
    }
    setIsDateDropdownOpen(false);
  }, [datePickerStatus, setDatePickerStatus]);

  // 날짜 범위 이동 함수 - useCallback으로 최적화
  const shiftDateRange = useCallback(
    (direction) => {
      const { startDate, endDate } = customDateRange;
      const daysDiff = Math.ceil((endDate - startDate) / (1000 * 60 * 60 * 24));

      let newStartDate = new Date(startDate);
      let newEndDate = new Date(endDate);

      if (direction === "prev") {
        newStartDate.setDate(newStartDate.getDate() - daysDiff - 1);
        newEndDate.setDate(newEndDate.getDate() - daysDiff - 1);
      } else {
        newStartDate.setDate(newStartDate.getDate() + daysDiff + 1);
        newEndDate.setDate(newEndDate.getDate() + daysDiff + 1);
      }

      setCustomDateRange({
        startDate: newStartDate,
        endDate: newEndDate,
      });
      setSelectedDateOption("사용자 지정"); // 화살표로 날짜 변경 시 사용자 지정으로 변경
      setIsDateDropdownOpen(false);
      if (setDatePickerStatus) {
        setDatePickerStatus(false);
      }
    },
    [customDateRange, setDatePickerStatus]
  );

  // DatePicker 변경 핸들러
  const handleDatePickerChange = useCallback(
    (update) => {
      setDateRange(update);
      if (update[0] && update[1]) {
        setCustomDateRange({
          startDate: update[0],
          endDate: update[1],
        });
        setSelectedDateOption("사용자 지정");
        setDatePickerStatus(false);
        // onFilterChange 호출 제거 - customDateRange 변경 시 자동으로 useEffect가 트리거됨
      }
    },
    [
      setCustomDateRange,
      setSelectedDateOption,
      setDatePickerStatus,
    ]
  );

  // customDateRange가 변경될 때 dateRange 동기화
  useEffect(() => {
    setDateRange([customDateRange.startDate, customDateRange.endDate]);
  }, [customDateRange.startDate, customDateRange.endDate]);

  return (
    <div className="date-filter-container" ref={dropdownRef}>
      <div className="date-filter-box">
        <div className="date-filter">
          <div className="custom-select" onClick={handleDateDropdownClick}>
            <FontAwesomeIcon icon={faCalendarAlt} className="calendar-icon" />
            <span>{selectedDateOption}</span>
          </div>
          {isDateDropdownOpen && (
            <ul className="custom-options">
              {dateOptions.map((option, index) => (
                <li
                  key={index}
                  onClick={() =>
                    handleDateOptionClick(option.label, option.value)
                  }
                  className={`option-item ${
                    selectedDateOption === option.label ? "selected" : ""
                  }`}
                >
                  {option.label}
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="date-display">
          <span className="date-text" onClick={DatePickerHandler}>
            <span className="lineSeper">|</span>
            <div>
              {formatKoreanDate(customDateRange.startDate)} ~
              {formatKoreanDate(customDateRange.endDate)}
            </div>
            <div className="divider large"></div>
          </span>
          <div className="arrow-group">
            <FontAwesomeIcon
              icon={faChevronLeft}
              className="arrow-icon"
              onClick={() => shiftDateRange("prev")}
            />
            <FontAwesomeIcon
              icon={faChevronRight}
              className="arrow-icon"
              onClick={() => shiftDateRange("next")}
            />
          </div>
        </div>
      </div>

      <div className="dateRangePicker-box">
        {datePickerStatus && (
          <DatePicker
            selectsRange={true}
            startDate={dateRange[0]}
            endDate={dateRange[1]}
            onChange={handleDatePickerChange}
            dateFormat="yyyy/MM/dd"
            maxDate={new Date()}
            inline
            locale={ko}
          />
        )}
      </div>
    </div>
  );
}

export default DateFilter;
