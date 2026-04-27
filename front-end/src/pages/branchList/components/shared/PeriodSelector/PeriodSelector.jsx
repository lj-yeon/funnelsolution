// 1. React 및 React 내장 훅 (가장 먼저 로드)
import React, { useState, useCallback, useMemo, useRef, useEffect } from "react";

// 2. 외부 라이브러리
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faChevronDown } from "@fortawesome/free-solid-svg-icons";

// 3. CSS 파일
import "./PeriodSelector.css";

const PeriodSelector = ({ value, onChange }) => {
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const dropdownRef = useRef(null);

  // 드롭다운 토글 핸들러 - useCallback로 최적화
  const handleDropdownClick = useCallback(() => {
    setIsDropdownOpen(prev => !prev);
  }, []);

  // 옵션 선택 핸들러 - useCallback로 최적화
  const handleOptionSelect = useCallback((selectedValue) => {
    onChange(selectedValue);
    setIsDropdownOpen(false);
  }, [onChange]);

  // 현재 선택된 옵션의 라벨 - useMemo로 최적화
  const selectedLabel = useMemo(() => {
    switch(value) {
      case "today": return "당일";
      case "yesterday": return "전일";
      case "monthly": return "당월";
      default: return "당일";
    }
  }, [value]);

  // 옵션 목록
  const options = useMemo(() => [
    { value: "today", label: "당일" },
    { value: "yesterday", label: "전일" },
    { value: "monthly", label: "당월" }
  ], []);

  // 클릭 외부 감지 - 드롭다운 닫기
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setIsDropdownOpen(false);
      }
    };

    if (isDropdownOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isDropdownOpen]);

  return (
    <div className="period-filter" ref={dropdownRef}>
      <div className="period-custom-select" onClick={handleDropdownClick}>
        <span>{selectedLabel}</span>
        <FontAwesomeIcon icon={faChevronDown} className="dropdown-icon" />
      </div>

      {isDropdownOpen && (
        <ul className="period-options">
          {options.map((option) => (
            <li
              key={option.value}
              className={`period-option-item ${value === option.value ? 'selected' : ''}`}
              onClick={() => handleOptionSelect(option.value)}
            >
              {option.label}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};

export default React.memo(PeriodSelector);