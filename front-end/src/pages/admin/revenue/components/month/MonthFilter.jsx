import React, {
  useState,
  useCallback,
  useMemo
} from "react";

import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faChevronDown } from "@fortawesome/free-solid-svg-icons";
import "./MonthFilter.css";
const MonthFilter = ({ selectedMonth, setSelectedMonth }) => {
  // State 선언
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);

  // 이벤트 핸들러
  const handleDropdownToggle = useCallback(() => {
    setIsDropdownOpen(prevState => !prevState);
  }, []);

  const handleMonthSelect = useCallback((selectedMonthValue) => {
    const formattedMonth = selectedMonthValue.toString().padStart(2, "0");
    setSelectedMonth(formattedMonth);
    setIsDropdownOpen(false);
  }, [setSelectedMonth]);

  // 월 목록 생성 (1월부터 12월)
  const monthOptions = useMemo(() => {
    return Array.from({ length: 12 }, (_, index) => index + 1);
  }, []);

  return (
    <div className="month-filter">
      <div className="hospital-custom-select" onClick={handleDropdownToggle}>
        {selectedMonth}월
        <FontAwesomeIcon icon={faChevronDown} className="dropdown-icon" />
      </div>

      {isDropdownOpen && (
        <ul className="custom-options">
          {monthOptions.map((monthValue) => {
            const formattedMonth = monthValue.toString().padStart(2, "0");
            return (
              <li
                key={monthValue}
                onClick={() => handleMonthSelect(monthValue)}
                className={`option-item ${
                  selectedMonth === formattedMonth ? "selected" : ""
                }`}
              >
                {monthValue}월
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
};

export default MonthFilter;
