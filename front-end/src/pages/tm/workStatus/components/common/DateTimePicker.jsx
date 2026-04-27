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
import "./DateTimePicker.css";

/**
 * DateTimePicker 컴포넌트 (WorkStatus 전용)
 *
 * 날짜와 시간을 함께 선택할 수 있는 커스텀 날짜/시간 선택기 컴포넌트입니다.
 * react-datepicker를 기반으로 한국어 로케일을 적용했습니다.
 *
 * 주요 기능:
 * - 날짜와 시간 동시 선택
 * - 한국어 달력 표시
 * - 시간 선택 (시:분)
 * - 인라인 방식으로 달력 표시
 *
 * @param {Date|string} selectedDateTime - 현재 선택된 날짜/시간
 * @param {function} onDateTimeChange - 날짜/시간 변경 함수
 * @param {function} closePicker - 날짜 선택기 닫기 함수
 */
const DateTimePicker = React.memo(({
  selectedDateTime,
  onDateTimeChange,
  closePicker,
}) => {
  // 내부 상태로 날짜/시간 관리
  const [dateTime, setDateTime] = useState(
    selectedDateTime ? new Date(selectedDateTime) : new Date()
  );

  // 부모 컴포넌트에서 날짜/시간이 변경될 때 내부 상태 업데이트
  useEffect(() => {
    if (selectedDateTime) {
      setDateTime(new Date(selectedDateTime));
    }
  }, [selectedDateTime]);

  // 날짜/시간 변경 핸들러 메모이제이션
  const handleChange = useCallback((date) => {
    setDateTime(date);

    // 부모 컴포넌트에 변경 사항 전달
    if (onDateTimeChange) {
      onDateTimeChange(date);
    }

    // 날짜 선택 완료 시 picker 닫기
    if (closePicker) {
      closePicker();
    }
  }, [onDateTimeChange, closePicker]);

  return (
    <div className="workstatus-datetime-picker">
      <DatePicker
        selected={dateTime}
        onChange={handleChange}
        showTimeSelect // 시간 선택 활성화
        timeFormat="HH:mm" // 24시간 형식
        timeIntervals={15} // 15분 간격
        dateFormat="yyyy/MM/dd HH:mm" // 날짜+시간 형식
        timeCaption="시간" // 시간 캡션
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

export default DateTimePicker;