// 1. React 및 React 내장 훅 (가장 먼저 로드)
import React, {
  useState,
  useEffect,
  useRef,
  useCallback,
  useMemo,
} from "react";

// 3. 외부 라이브러리 (번들 크기가 큰 순서)
import DatePicker from "react-datepicker";
import "react-datepicker/dist/react-datepicker.css";
import ko from "date-fns/locale/ko";

// 6. CSS 파일 (마지막에 로드하여 스타일 적용)
import "./Dropdown.css";

/**
 * Dropdown 컴포넌트
 * 
 * 범용 드롭다운 컴포넌트로 일반 선택 및 날짜 선택 기능을 제공합니다.
 * 성능 최적화를 위해 여러 함수들을 메모이제이션했습니다.
 * 
 * @param {string} label - 드롭다운 식별자
 * @param {any} selectedValue - 현재 선택된 값
 * @param {function} setSelectedValue - 선택된 값 변경 함수
 * @param {function} fetchData - 데이터 가져오기 함수 (선택사항)
 * @param {array} dataList - 드롭다운에 표시할 데이터 배열
 * @param {string} placeholder - 플레이스홀더 텍스트
 * @param {boolean} isDatePicker - 날짜 선택 모드 여부
 */

const Dropdown = React.memo(({
  label,
  selectedValue,
  setSelectedValue,
  fetchData,
  dataList,
  placeholder,
  isDatePicker = false,
}) => {
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [isDatePickerOpen, setIsDatePickerOpen] = useState(false); // ✅ DatePicker 상태 추가
  const [dateRange, setDateRange] = useState({
    startDate: new Date(),
    endDate: new Date(),
  });
  const dropdownRef = useRef(null); // ✅ 드롭다운 감지용 ref 추가

  // 🟢 외부 클릭 감지하여 드롭다운 닫기
  useEffect(() => {
    function handleClickOutside(event) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setIsDropdownOpen(false);
        setIsDatePickerOpen(false);
      }
    }

    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);

  const calendarIcon = (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="20"
      height="20"
      viewBox="0 0 20 20"
      fill="none"
    >
      <rect x="2.5" y="5" width="15" height="12.5" rx="2" stroke="#868686" />
      <path
        d="M2.5 8.33333C2.5 7.08718 2.5 6.4641 2.76795 6C2.94349 5.69596 3.19596 5.44349 3.5 5.26795C3.9641 5 4.58718 5 5.83333 5H14.1667C15.4128 5 16.0359 5 16.5 5.26795C16.804 5.44349 17.0565 5.69596 17.2321 6C17.5 6.4641 17.5 7.08718 17.5 8.33333H2.5Z"
        fill="#868686"
      />
      <path
        d="M5.83325 2.5L5.83325 5"
        stroke="#868686"
        stroke-linecap="round"
      />
      <path
        d="M14.1667 2.5L14.1667 5"
        stroke="#868686"
        stroke-linecap="round"
      />
      <rect
        x="5.83325"
        y="10"
        width="3.33333"
        height="1.66667"
        rx="0.5"
        fill="#868686"
      />
      <rect
        x="5.83325"
        y="13.334"
        width="3.33333"
        height="1.66667"
        rx="0.5"
        fill="#868686"
      />
      <rect
        x="10.8333"
        y="10"
        width="3.33333"
        height="1.66667"
        rx="0.5"
        fill="#868686"
      />
      <rect
        x="10.8333"
        y="13.334"
        width="3.33333"
        height="1.66667"
        rx="0.5"
        fill="#868686"
      />
    </svg>
  );

  // 기본 날짜 옵션 정의 (메모이제이션)
  const predefinedDateOptions = useMemo(() => [
    { label: "오늘", value: "today", range: [new Date(), new Date()] },
    {
      label: "최근 7일",
      value: "lastWeek",
      range: [
        new Date(new Date().setDate(new Date().getDate() - 7)),
        new Date(),
      ],
    },
    {
      label: "최근 30일",
      value: "lastMonth",
      range: [
        new Date(new Date().setDate(new Date().getDate() - 30)),
        new Date(),
      ],
    },
    {
      label: "어제",
      value: "yesterday",
      range: [
        new Date(new Date().setDate(new Date().getDate() - 1)),
        new Date(new Date().setDate(new Date().getDate() - 1)),
      ],
    },
    {
      label: "전체 기간",
      value: "all",
      range: [new Date("2000-01-01"), new Date()],
    },
  ], []);

  // 🟢 `selectedValue` 값이 유효하지 않으면 기본값 설정
  useEffect(() => {
    if (isDatePicker) {
      setDateRange([
        new Date(selectedValue.startDate),
        new Date(selectedValue.endDate),
      ]);
    }
  }, [selectedValue]);

  // 날짜 옵션 매칭 함수 메모이제이션
  const matchDateOption = useCallback((startDate, endDate) => {
    const today = new Date();
    const yesterday = new Date(today);
    yesterday.setDate(today.getDate() - 1);
    const lastWeek = new Date(today);
    lastWeek.setDate(today.getDate() - 7);
    const lastMonth = new Date(today);
    lastMonth.setDate(today.getDate() - 30);

    if (
      startDate.toDateString() === today.toDateString() &&
      endDate.toDateString() === today.toDateString()
    ) {
      return "today";
    }
    if (
      startDate.toDateString() === yesterday.toDateString() &&
      endDate.toDateString() === yesterday.toDateString()
    ) {
      return "yesterday";
    }
    if (
      startDate.toDateString() === lastWeek.toDateString() &&
      endDate.toDateString() === today.toDateString()
    ) {
      return "lastWeek";
    }
    if (
      startDate.toDateString() === lastMonth.toDateString() &&
      endDate.toDateString() === today.toDateString()
    ) {
      return "lastMonth";
    }
    return "custom";
  }, []);

  // 한국어 날짜 포맷팅 함수 메모이제이션
  const formatKoreanDate = useCallback((date) => {
    if (!date || !(date instanceof Date)) return "";
    
    return `${date.getFullYear()}년 ${date.getMonth() + 1}월 ${date.getDate()}일`;
  }, []);

  // 날짜 변경 핸들러 메모이제이션
  const handleDateChange = useCallback((update) => {
    console.log("📅 선택한 날짜:", update);
    setDateRange(update);

    if (update[0] && update[1]) {
      setSelectedValue({
        startDate: update[0],
        endDate: update[1],
      });
      setIsDropdownOpen(false);
      setIsDatePickerOpen(false);
    }
  }, [setSelectedValue]);

  return (
    <div className={`dropdown-container ${label}`} ref={dropdownRef}>
      <div
        className="dropdown-header"
        onClick={() => {
          if (!isDatePicker && fetchData) fetchData();
          setIsDropdownOpen(!isDropdownOpen);
          setIsDatePickerOpen(false);
        }}
      >
        {label === "date" && calendarIcon}
        {label === "date" && isDatePicker
          ? predefinedDateOptions.find(
              (opt) =>
                opt.value ===
                matchDateOption(selectedValue.startDate, selectedValue.endDate)
            )?.label || "직접 선택"
          : !isDatePicker && selectedValue
          ? dataList.find((item) => item.id === selectedValue)?.name ||
            placeholder
          : placeholder}
        <span className="dropdown-arrow">{isDropdownOpen ? "▲" : "▼"}</span>
      </div>
      {label === "date" && (
        <p
          className="selectedDate"
          onClick={() => {
            setIsDatePickerOpen((prev) => !prev);
            setIsDropdownOpen(false);
          }}
        >
          {`${formatKoreanDate(selectedValue.startDate)} ~ ${formatKoreanDate(
            selectedValue.endDate
          )}`}
        </p>
      )}
      {isDatePickerOpen && (
        <DatePicker
          selectsRange={true}
          startDate={dateRange[0]}
          endDate={dateRange[1]}
          onChange={handleDateChange}
          dateFormat="yyyy/MM/dd"
          locale={ko} // ✅ 한국어 적용
          inline
        />
      )}
      {isDropdownOpen && (
        <div className="dropdown-list">
          {isDatePicker ? (
            <>
              {predefinedDateOptions.map((option) => (
                <div
                  key={option.value}
                  className="dropdown-item"
                  onClick={() => {
                    setSelectedValue({
                      startDate: option.range[0], // ✅ 옵션에서 지정한 startDate 사용
                      endDate: option.range[1], // ✅ 옵션에서 지정한 endDate 사용
                    });
                    setIsDropdownOpen(false);
                  }}
                >
                  {option.label}
                </div>
              ))}
            </>
          ) : (
            dataList.map((item) => (
              <div
                key={item.id}
                className="dropdown-item"
                onClick={() => {
                  setSelectedValue(item.id);
                  setIsDropdownOpen(false);
                }}
              >
                {item.name}
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
});

export default Dropdown;
