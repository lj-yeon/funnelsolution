import React, { useState, useMemo, useRef, useEffect } from "react";
import PropTypes from "prop-types";

const FilterInput = ({
  label,
  name,
  type = "text",
  value,
  onChange,
  options,
  disabled,
  loginUser
}) => {
   // 병원 필드이고 role이 6일 때 비활성화
   const isDisabled = disabled || (name === "hospital_name_id" && loginUser?.role === 6);

  // select 타입을 위한 state
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const dropdownRef = useRef(null);

  // 외부 클릭 시 드롭다운 닫기
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setIsDropdownOpen(false);
        setSearchTerm("");
      }
    };

    if (isDropdownOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }

    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [isDropdownOpen]);

  // 옵션 필터링
  const filteredOptions = useMemo(() => {
    if (!options) return [];
    return options.filter((opt) =>
      opt.label.toLowerCase().includes(searchTerm.toLowerCase())
    );
  }, [options, searchTerm]);

  // 선택된 옵션의 라벨
  const selectedLabel = useMemo(() => {
    if (!options) return "";
    const selected = options.find((opt) => opt.value === value);
    return selected ? selected.label : "";
  }, [options, value]);

  if (type === "select" && options && options.length > 0) {
    return (
      <div className="filter-input">
        <label htmlFor={name}>{label}</label>
        <div className="custom-select-wrapper" ref={dropdownRef}>
          <div
            className={`custom-select-trigger ${isDisabled ? 'disabled' : ''}`}
            onClick={() => !isDisabled && setIsDropdownOpen(!isDropdownOpen)}
          >
            <span>{selectedLabel}</span>
            <span className="dropdown-arrow">▼</span>
          </div>
          {isDropdownOpen && (
            <ul className="custom-select-options">
              <li className="search-input-wrapper">
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="검색..."
                  className="select-search-input"
                  onClick={(e) => e.stopPropagation()}
                />
              </li>
              {filteredOptions.map((opt) => (
                <li
                  key={opt.value}
                  className={`select-option ${value === opt.value ? 'selected' : ''}`}
                  onClick={() => {
                    onChange({ target: { name, value: opt.value } });
                    setIsDropdownOpen(false);
                    setSearchTerm("");
                  }}
                >
                  {opt.label}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    );
  }
  if (type === "dateRange") {
    return (
      <div className="filter-input-daterange">
        <div className="date-row">
          <div className="date-row-label">
            <span>{label}</span>
            <span className="date-sublabel">▸ 시작일</span>
          </div>
          <input
            type="date"
            value={value?.startDate || ""}
            onChange={(e) =>
              onChange({
                target: {
                  name,
                  value: {
                    ...value,
                    startDate: e.target.value,
                  },
                },
              })
            }
          />
        </div>
        <div className="date-row">
          <div className="date-row-label date-row-label-second">
            <span className="date-sublabel">▸ 종료일</span>
          </div>
          <input
            type="date"
            value={value?.endDate || ""}
            onChange={(e) =>
              onChange({
                target: {
                  name,
                  value: {
                    ...value,
                    endDate: e.target.value,
                  },
                },
              })
            }
          />
        </div>
      </div>
    );
  }

  return (
    <div className="filter-input">
      <label htmlFor={name}>{label}</label>
      <input
        id={name}
        name={name}
        type={type}
        value={value}
        onChange={onChange}
        min={type === "number" ? "1" : undefined}
        placeholder={type === "number" && name === "call_count" ? "콜차수 입력" : undefined}
      />
    </div>
  );
};

FilterInput.propTypes = {
  label: PropTypes.string.isRequired,
  name: PropTypes.string.isRequired,
  type: PropTypes.string,
  value: PropTypes.any,
  onChange: PropTypes.func.isRequired,
  options: PropTypes.arrayOf(
    PropTypes.shape({
      value: PropTypes.string,
      label: PropTypes.string,
    })
  ),
};

export default FilterInput;
