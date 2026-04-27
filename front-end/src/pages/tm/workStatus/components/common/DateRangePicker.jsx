// 1. React 및 React 내장 훅 (가장 먼저 로드)
import React, {
  useState,
  useEffect,
  useCallback,
} from "react";

// 3. 외부 라이브러리 (번들 크기가 큰 순서)
import DatePicker from "react-datepicker";
import "react-datepicker/dist/react-datepicker.css";
import { ko } from "date-fns/locale";

// 6. CSS 파일 (마지막에 로드하여 스타일 적용)
import "./DateRangePicker.css";

/**
 * DateRangePicker 컴포넌트 (WorkStatus 전용)
 * 
 * 날짜 범위를 선택할 수 있는 커스텀 날짜 선택기 컴포넌트입니다.
 * react-datepicker를 기반으로 한국어 로케일을 적용했습니다.
 * 
 * 주요 기능:
 * - 시작일과 종료일 범위 선택
 * - 한국어 달력 표시
 * - 오늘 날짜까지만 선택 가능
 * - 인라인 방식으로 달력 표시
 * 
 * @param {object} customDateRange - 현재 선택된 날짜 범위 {startDate, endDate}
 * @param {function} setCustomDateRange - 날짜 범위 변경 함수
 * @param {function} closePicker - 날짜 선택기 닫기 함수
 */
const DateRangePicker = React.memo(({
  customDateRange,
  setCustomDateRange,
  closePicker,
}) => {
  // 내부 상태로 날짜 범위 관리
  const [dateRange, setDateRange] = useState([
    new Date(customDateRange.startDate),
    new Date(customDateRange.endDate),
  ]);

  // 부모 컴포넌트에서 날짜 범위가 변경될 때 내부 상태 업데이트
  useEffect(() => {
    setDateRange([
      new Date(customDateRange.startDate),
      new Date(customDateRange.endDate),
    ]);
  }, [customDateRange.startDate, customDateRange.endDate]);

  // 날짜 범위 변경 핸들러 메모이제이션
  const handleChange = useCallback((update) => {
    setDateRange(update);

    // 시작일과 종료일이 모두 선택된 경우
    if (update[0] && update[1]) {
      setCustomDateRange({
        startDate: update[0],
        endDate: update[1],
      });
      // 날짜 선택 완료 시 picker 닫기
      if (closePicker) {
        closePicker();
      }
    }
  }, [setCustomDateRange, closePicker]);

  return (
    <div className="workstatus-date-picker">
      <DatePicker
        selectsRange={true} // 범위 선택 활성화
        startDate={dateRange[0]}
        endDate={dateRange[1]}
        onChange={handleChange}
        dateFormat="yyyy/MM/dd"
        maxDate={new Date()} // 오늘 날짜까지만 선택 가능
        inline // 인라인으로 달력 표시
        locale={ko} // 한국어 로케일 적용
        showMonthDropdown // 월 드롭다운 표시
        showYearDropdown // 년도 드롭다운 표시
        dropdownMode="select" // 드롭다운 모드
      />
    </div>
  );
});

export default DateRangePicker;