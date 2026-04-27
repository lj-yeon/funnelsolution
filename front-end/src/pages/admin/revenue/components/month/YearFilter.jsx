import React, {
  useState,
  useCallback,
  useMemo
} from "react";

import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faChevronDown } from "@fortawesome/free-solid-svg-icons";
import "./YearFilter.css";
const YearFilter = ({ selectedYear, setSelectedYear }) => {
  // State 선언
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);

  // 이벤트 핸들러
  const handleDropdownToggle = useCallback(() => {
    setIsDropdownOpen(prevState => !prevState);
  }, []);

  const handleYearSelect = useCallback((selectedYearValue) => {
    setSelectedYear(selectedYearValue);
    setIsDropdownOpen(false);
  }, [setSelectedYear]);

  // 연도 목록 생성 (현재 연도부터 5년 전까지)
  const yearOptions = useMemo(() => {
    const currentYear = new Date().getFullYear();
    return Array.from({ length: 6 }, (_, index) => currentYear - index);
  }, []);

  return (
    <div className="year-filter">
      <div className="hospital-custom-select" onClick={handleDropdownToggle}>
        {selectedYear}
        <FontAwesomeIcon icon={faChevronDown} className="dropdown-icon" />
      </div>

      {isDropdownOpen && (
        <ul className="custom-options">
          {yearOptions.map((yearValue) => (
            <li
              key={yearValue}
              onClick={() => handleYearSelect(yearValue.toString())}
              className={`option-item ${
                selectedYear === yearValue.toString() ? "selected" : ""
              }`}
            >
              {yearValue}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};

export default YearFilter;
