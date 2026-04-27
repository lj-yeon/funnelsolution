// 1. React 및 React 내장 훅 (가장 먼저 로드)
import React, { useState, useEffect, useCallback } from "react";

// 2. 외부 라이브러리 (번들 크기가 큰 순서)
import DatePicker from "react-datepicker";
import { ko } from "date-fns/locale"; // 한국어 로케일 추가

// 3. CSS 파일 (마지막에 로드하여 스타일 적용)
import "react-datepicker/dist/react-datepicker.css";

// 날짜 범위 선택 컴포넌트 - 사용자 지정 날짜 선택
const DateRangePicker = React.memo(({
  customDateRange,
  setCustomDateRange,
  detectDateOption,
  setSelectedDateOption,
  closePicker,
}) => {
  // 1. Props 구조분해 (이미 완료)
  // 2. State 선언 (useState, useReducer)
  const [dateRange, setDateRange] = useState([
    new Date(customDateRange.startDate),
    new Date(customDateRange.endDate),
  ]);

  // 부모 컴포넌트에서 날짜 범위가 변경될 때 갱신
  useEffect(() => {
    setDateRange([
      new Date(customDateRange.startDate),
      new Date(customDateRange.endDate),
    ]);
  }, [customDateRange.startDate, customDateRange.endDate]);

  // 3. 최적화된 함수들
  // DateRangePicker 변경 사항 반영
  const handleChange = useCallback((update) => {
    setDateRange(update);
    if (update[0] && update[1]) {
      // 시간을 00:00:00으로 설정 (로컬 시간대 유지)
      const startDate = new Date(update[0]);
      const endDate = new Date(update[1]);
      startDate.setHours(0, 0, 0, 0);
      endDate.setHours(0, 0, 0, 0);

      setCustomDateRange({
        startDate,
        endDate,
      });

      // 날짜 범위에 맞는 옵션 자동 감지
      const detectedOption = detectDateOption(startDate, endDate);
      setSelectedDateOption(detectedOption);

      closePicker();
    }
  }, [setCustomDateRange, detectDateOption, setSelectedDateOption, closePicker]);

  return (
    <DatePicker
      selectsRange={true} // 범위 선택 활성화
      startDate={dateRange[0]}
      endDate={dateRange[1]}
      onChange={handleChange}
      dateFormat="yyyy/MM/dd"
      maxDate={new Date()}
      inline
      locale={ko}
    />
  );
});

export default DateRangePicker;