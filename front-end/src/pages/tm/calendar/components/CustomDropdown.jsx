// 1. React 및 React 내장 훅
import React, {
  useState,
  useEffect,
  useCallback,
  useMemo,
  useRef,
} from "react";

// 6. CSS 파일
import "./CustomDropdown.css";

const CustomDropdown = React.memo(({
  selectedValue,
  options,
  onChange,
  bigDrop = false,
  search = false,
  placeholder = "선택하세요",
  disabled = false,
}) => {
  // State 관리
  const [isOpen, setIsOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedOption, setSelectedOption] = useState("");

  // Ref
  const dropdownRef = useRef(null);

  // 선택된 옵션 텍스트 계산 - useMemo로 메모이제이션
  const displayText = useMemo(() => {
    const currentOption = options.find(
      (option) => option.value === Number(selectedValue)
    );
    return currentOption?.label || placeholder;
  }, [selectedValue, options, placeholder]);

  // searchTerm을 기반으로 필터링된 옵션들 - useMemo로 메모이제이션
  const filteredOptions = useMemo(() => {
    if (!search || !searchTerm.trim()) {
      return options;
    }
    return options.filter((option) =>
      option.label.toLowerCase().includes(searchTerm.toLowerCase())
    );
  }, [options, searchTerm, search]);

  // Event handlers - useCallback으로 메모이제이션
  const toggleDropdown = useCallback(() => {
    if (disabled) return;
    setIsOpen(prev => !prev);
  }, [disabled]);

  const handleOptionClick = useCallback(
    (option) => {
      setSelectedOption(option.label);
      onChange(option.value);
      setIsOpen(false);
      setSearchTerm(""); // 검색어 초기화
    },
    [onChange]
  );

  const handleSearchChange = useCallback((e) => {
    setSearchTerm(e.target.value);
  }, []);

  const handleSearchClick = useCallback((e) => {
    e.stopPropagation();
  }, []);

  const handleKeyDown = useCallback(
    (e) => {
      if (e.key === 'Escape') {
        setIsOpen(false);
      } else if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        toggleDropdown();
      }
    },
    [toggleDropdown]
  );

  // 외부 클릭 감지 Effect
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setIsOpen(false);
        setSearchTerm(""); // 드롭다운 닫힐 때 검색어 초기화
      }
    };

    if (isOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }

    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [isOpen]);

  // selectedValue 변경 시 selectedOption 업데이트
  useEffect(() => {
    setSelectedOption(displayText);
  }, [displayText]);

  return (
    <div
      className={`custom-dropdown ${
        bigDrop ? 'big-dropdown' : ''
      } ${
        disabled ? 'disabled' : ''
      }`}
      ref={dropdownRef}
    >
      <div
        className="dropdown-header"
        onClick={toggleDropdown}
        onKeyDown={handleKeyDown}
        role="button"
        tabIndex={disabled ? -1 : 0}
        aria-expanded={isOpen}
        aria-haspopup="listbox"
        aria-label={`드롭다운 메뉴: ${displayText}`}
      >
        <span className="dropdown-text">{displayText}</span>
        <span className={`dropdown-arrow ${isOpen ? 'open' : ''}`}>
          ▼
        </span>
      </div>

      {isOpen && (
        <div className="dropdown-content" role="listbox">
          {search && (
            <input
              type="text"
              placeholder="검색..."
              value={searchTerm}
              onChange={handleSearchChange}
              className="dropdown-search"
              onClick={handleSearchClick}
              aria-label="옵션 검색"
            />
          )}

          <ul className="dropdown-options">
            {filteredOptions.length > 0 ? (
              filteredOptions.map((option) => (
                <li
                  key={option.value}
                  className={`dropdown-option ${
                    selectedValue === option.value ? 'selected' : ''
                  }`}
                  onClick={() => handleOptionClick(option)}
                  role="option"
                  aria-selected={selectedValue === option.value}
                >
                  {option.label}
                </li>
              ))
            ) : (
              <li className="dropdown-option no-results">
                검색 결과가 없습니다.
              </li>
            )}
          </ul>
        </div>
      )}
    </div>
  );
});

CustomDropdown.displayName = 'CustomDropdown';

export default CustomDropdown;