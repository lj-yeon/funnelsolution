// 1. React 및 React 내장 훅 (가장 먼저 로드)
import React, {
  useState,
  useEffect,
  useRef,
  useMemo,
} from "react";

// 6. CSS 파일 (마지막에 로드하여 스타일 적용)
import "./CustomDropdown.css";

/**
 * CustomDropdown 컴포넌트 (WorkStatus 전용)
 * 
 * 단일 선택 및 다중 선택을 지원하는 커스텀 드롭다운 컴포넌트입니다.
 * 검색 기능과 체크박스 옵션을 제공합니다.
 * 
 * 주요 기능:
 * - 단일/다중 선택 모드
 * - 옵션 검색 기능
 * - 외부 클릭 감지로 자동 닫기
 * - 체크박스 선택 지원
 * 
 * @param {any} selectedValue - 선택된 값 (배열 또는 단일 값)
 * @param {array} options - 드롭다운 옵션 배열 [{value, label}, ...]
 * @param {function} onChange - 값 변경 시 호출되는 함수
 * @param {number} bigDrop - 큰 드롭다운 여부 (0: 일반, 1: 큰 크기)
 * @param {number} search - 검색 활성화 여부 (0: 비활성화, 1: 활성화)
 * @param {boolean} optionChecked - 체크박스 사용 여부
 * @param {boolean} ischeckedopen - 체크박스 선택 시 드롭다운 유지 여부
 */
const CustomDropdown = React.memo(({
  selectedValue,
  options,
  onChange,
  bigDrop,
  search,
  optionChecked,
  ischeckedopen,
}) => {
  // 드롭다운 상태 관리
  const [isOpen, setIsOpen] = useState(false);
  const [checkedOptions, setCheckedOptions] = useState([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedOption, setSelectedOption] = useState("");
  const dropdownRef = useRef(null);

  // 초기 선택 상태 설정
  useEffect(() => {
    if (optionChecked) {
      // 다중 선택 모드: selectedValue를 숫자 배열로 변환
      const normalizedSelectedValue = Array.isArray(selectedValue)
        ? selectedValue.map((val) => Number(val))
        : [];
      setCheckedOptions(normalizedSelectedValue);
    } else {
      // 단일 선택 모드: 해당하는 옵션의 label 찾기
      const currentOption = options.find(
        (option) => option.value === Number(selectedValue)
      );
      if (currentOption) {
        setSelectedOption(currentOption.label);
      }
    }
  }, [selectedValue, options, optionChecked]);

  // 외부 클릭 감지하여 드롭다운 닫기
  useEffect(() => {
    function handleClickOutside(event) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    }

    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);

  // 체크박스 상태 변경 핸들러 (다중 선택)
  const handleCheckboxChange = (value) => {
    let updatedCheckedOptions;
    if (checkedOptions.includes(value)) {
      // 이미 선택된 경우 제거
      updatedCheckedOptions = checkedOptions.filter((item) => item !== value);
    } else {
      // 선택되지 않은 경우 추가
      updatedCheckedOptions = [...checkedOptions, value];
    }
    setCheckedOptions(updatedCheckedOptions);
    onChange(updatedCheckedOptions); // 숫자 배열 그대로 전달
  };

  // 단일 선택 핸들러
  const handleOptionClick = (option) => {
    if (!optionChecked) {
      setSelectedOption(option.label);
      onChange(String(option.value)); // 문자열로 변환하여 전달
      setIsOpen(false);
    }
  };

  // 검색어에 따른 옵션 필터링 메모이제이션
  const filteredOptions = useMemo(() =>
    options.filter((option) =>
      option.label.toLowerCase().includes(searchTerm.toLowerCase())
    ), [options, searchTerm]);

  // 헤더에 표시될 텍스트 결정 메모이제이션
  const headerText = useMemo(() => {
    if (optionChecked) {
      return checkedOptions.length > 0
        ? options
            .filter((option) => checkedOptions.includes(option.value))
            .map((option) => option.label)
            .join(", ")
        : "선택";
    }
    return selectedOption || "선택";
  }, [optionChecked, checkedOptions, options, selectedOption]);

  return (
    <div
      className={`custom-dropdown ${bigDrop === 1 ? "big-dropdown" : ""}`}
      ref={dropdownRef}
    >
      {/* 드롭다운 헤더 */}
      <div className="custom-dropdown-header" onClick={() => setIsOpen(!isOpen)}>
        {headerText}
        <span className={`custom-dropdown-arrow ${isOpen ? "open" : ""}`}>▼</span>
      </div>

      {/* 드롭다운 옵션 목록 */}
      {isOpen && (
        <div className="custom-dropdown-options">
          {/* 검색 입력 필드 */}
          {search === 1 && (
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="검색"
              className="custom-dropdown-search"
            />
          )}

          {/* 옵션 목록 */}
          {filteredOptions.length > 0 ? (
            filteredOptions.map((option) => (
              <div
                key={option.value}
                className={`${
                  bigDrop === 1 ? "custom-dropdown-option-set" : "custom-dropdown-option"
                } ${optionChecked ? "ellipsis" : ""}`}
                onClick={
                  optionChecked
                    ? () => handleCheckboxChange(option.value)
                    : () => handleOptionClick(option)
                }
                style={optionChecked ? { textAlign: "left" } : {}}
              >
                {/* 체크박스 (다중 선택 모드에서만 표시) */}
                {optionChecked && (
                  <input
                    style={
                      !ischeckedopen
                        ? {
                            height: "12px",
                            width: "12px",
                          }
                        : undefined
                    }
                    className="custom-dropdown-checkbox"
                    type="checkbox"
                    checked={checkedOptions.includes(option.value)}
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
});

export default CustomDropdown;