import React, { 
  useState, 
  useEffect, 
  useRef, 
  useCallback, 
  useMemo 
} from "react";
import "./CustomDropdown.css";

function CustomDropdown({
  selectedValue, // 선택된 값 (배열 또는 단일 값)
  options, // 드롭다운 옵션
  onChange, // 값 변경 시 호출되는 함수
  bigDrop, // 큰 드롭다운 여부
  search, // 검색 활성화 여부
  optionChecked, // 체크박스 사용 여부
  ischeckedopen, // 체크박스 선택 시 드롭다운 유지 여부
}) {
  const [isOpen, setIsOpen] = useState(false); // 드롭다운 열림 상태
  const [checkedOptions, setCheckedOptions] = useState([]); // 다중 선택 상태
  const [searchTerm, setSearchTerm] = useState(""); // 검색어 상태
  const [selectedOption, setSelectedOption] = useState(""); // 단일 선택 상태
  const dropdownRef = useRef(null); // 🔹 드롭다운 요소 참조

  // **초기 선택 상태 설정** - 메모이제이션 적용
  const normalizedSelectedValue = useMemo(() => {
    if (optionChecked) {
      return Array.isArray(selectedValue)
        ? selectedValue.map((val) => Number(val))
        : [];
    }
    return selectedValue;
  }, [selectedValue, optionChecked]);
  
  const currentSelectedOption = useMemo(() => {
    if (!optionChecked && options.length > 0) {
      return options.find((option) => option.value === Number(selectedValue));
    }
    return null;
  }, [options, selectedValue, optionChecked]);
  
  useEffect(() => {
    if (optionChecked) {
      setCheckedOptions(normalizedSelectedValue);
    } else if (currentSelectedOption) {
      setSelectedOption(currentSelectedOption.label);
    }
  }, [normalizedSelectedValue, currentSelectedOption, optionChecked]);

  // **외부 클릭 감지 핸들러** - useCallback으로 최적화
  const handleClickOutside = useCallback((event) => {
    if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
      setIsOpen(false);
    }
  }, []);
  
  useEffect(() => {
    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [handleClickOutside]);

  // **체크박스 상태 변경 핸들러** - useCallback으로 최적화
  const handleCheckboxChange = useCallback((value) => {
    setCheckedOptions(prev => {
      const updatedCheckedOptions = prev.includes(value)
        ? prev.filter((item) => item !== value)
        : [...prev, value];
      onChange(updatedCheckedOptions);
      return updatedCheckedOptions;
    });
  }, [onChange]);

  // **단일 선택 핸들러** - useCallback으로 최적화
  const handleOptionClick = useCallback((option) => {
    if (!optionChecked) {
      setSelectedOption(option.label);
      onChange(String(option.value));
      setIsOpen(false);
    }
  }, [optionChecked, onChange]);

  // **옵션 필터링 (검색)** - useMemo로 최적화
  const filteredOptions = useMemo(() => {
    return options.filter((option) =>
      option.label.toLowerCase().includes(searchTerm.toLowerCase())
    );
  }, [options, searchTerm]);

  // **헤더 텍스트 결정** - useMemo로 최적화
  const headerText = useMemo(() => {
    if (optionChecked) {
      if (checkedOptions.length > 0) {
        return options
          .filter((option) => checkedOptions.includes(option.value))
          .map((option) => option.label)
          .join(", ");
      }
      return "선택";
    }
    return selectedOption || "선택";
  }, [optionChecked, checkedOptions, options, selectedOption]);
  
  // **드롭다운 토글 핸들러**
  const toggleDropdown = useCallback(() => {
    setIsOpen(prev => !prev);
  }, []);

  return (
    <div
      className={`dropdown ${bigDrop === 1 ? "big-dropdown" : ""}`}
      ref={dropdownRef}
    >
      {/* 드롭다운 헤더 */}
      <div className="dropdown-header" onClick={toggleDropdown}>
        {headerText}
        <span className={`dropdown-arrow ${isOpen ? "open" : ""}`}></span>
      </div>

      {/* 드롭다운 옵션 */}
      {isOpen && (
        <div className="dropdown-options">
          {search === 1 && (
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="검색"
              className="dropdown-search"
            />
          )}

          {filteredOptions.length > 0 ? (
            filteredOptions.map((option) => (
              <div
                key={option.value}
                className={`${
                  bigDrop === 1 ? "dropdown-option-set" : "dropdown-option"
                } ${optionChecked ? "ellipsis" : ""}`}
                onClick={
                  optionChecked
                    ? () => handleCheckboxChange(option.value)
                    : () => handleOptionClick(option)
                }
                style={optionChecked ? { textAlign: "left" } : {}}
              >
                {optionChecked && (
                  <input
                    style={
                      !ischeckedopen // 프롭스를 확인
                        ? {
                            height: "12px",
                            width: "12px",
                          }
                        : undefined
                    }
                    className="dropdownCheckBox"
                    type="checkbox"
                    checked={checkedOptions.includes(option.value)} // 선택 여부 반영
                    onChange={() => handleCheckboxChange(option.value)}
                  />
                )}
                {option.label}
              </div>
            ))
          ) : (
            <div className="no-options">옵션이 없습니다.</div>
          )}
        </div>
      )}
    </div>
  );
}

export default React.memo(CustomDropdown);