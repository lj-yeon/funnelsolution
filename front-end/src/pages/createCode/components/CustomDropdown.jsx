// 1. React 및 React 내장 훅 (가장 먼저 로드)
import React, { useState, useEffect, useRef, useCallback, useMemo } from "react";

const CustomDropdown = ({
  selectedValue, // 선택된 값 (배열 또는 단일 값)
  options, // 드롭다운 옵션
  onChange, // 값 변경 시 호출되는 함수
  bigDrop, // 큰 드롭다운 여부
  search, // 검색 활성화 여부
  optionChecked, // 체크박스 사용 여부
  ischeckedopen, // 체크박스 선택 시 드롭다운 유지 여부
  favoriteKey, // 즐겨찾기 저장 키 (예: "region", "marketer") — 없으면 즐겨찾기 비활성화
  formatLabel, // 헤더에 표시할 라벨 변환 함수 (옵션)
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState(""); // 입력 중인 검색어
  const [appliedSearchTerm, setAppliedSearchTerm] = useState(""); // 적용된 검색어 (엔터 시)
  const [selectedOption, setSelectedOption] = useState("");
  const dropdownRef = useRef(null);

  const [favorites, setFavorites] = useState(() => {
    if (!favoriteKey) return [];
    try {
      return JSON.parse(localStorage.getItem(`favorites_${favoriteKey}`)) || [];
    } catch {
      return [];
    }
  });

  // 체크된 옵션을 selectedValue에서 직접 계산 (controlled)
  const checkedOptions = useMemo(() => {
    if (!optionChecked) return [];
    return Array.isArray(selectedValue)
      ? selectedValue.map((val) => Number(val))
      : [];
  }, [selectedValue, optionChecked]);

  // 단일 선택 시 라벨 설정
  // [수정] selectedValue가 빈 문자열("")로 초기화될 때 currentOption이 없으면
  //        setSelectedOption을 호출하지 않아 이전 label이 헤더에 남는 버그 수정.
  //        currentOption이 없으면 selectedOption을 ""로 명시적으로 초기화한다.
  useEffect(() => {
    if (!optionChecked && selectedValue !== null && selectedValue !== undefined) {
      const currentOption = options.find(
        (option) => option.value === Number(selectedValue)
      );
      if (currentOption) {
        setSelectedOption(formatLabel ? formatLabel(currentOption.label) : currentOption.label);
      } else {
        setSelectedOption("");
      }
    }
  }, [selectedValue, options, optionChecked]);

  // 외부 클릭 감지
  useEffect(() => {
    function handleClickOutside(event) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // 드롭다운 닫힐 때 검색어 초기화
  useEffect(() => {
    if (!isOpen) {
      setSearchTerm("");
      setAppliedSearchTerm("");
    }
  }, [isOpen]);

  // 즐겨찾기 토글 핸들러
  const handleFavoriteToggle = useCallback((e, value) => {
    e.stopPropagation();
    setFavorites(prev => {
      const updated = prev.includes(value)
        ? prev.filter(v => v !== value)
        : [...prev, value];
      localStorage.setItem(`favorites_${favoriteKey}`, JSON.stringify(updated));
      return updated;
    });
  }, [favoriteKey]);

  // 옵션 필터링 (적용된 검색어 기준, 즐겨찾기 항목 상단 정렬)
  const filteredOptions = useMemo(() => {
    let list = !appliedSearchTerm
      ? options
      : options.filter((option) =>
          option.label.toLowerCase().includes(appliedSearchTerm.toLowerCase())
        );

    if (!favoriteKey || favorites.length === 0) return list;

    const favItems = list.filter(o => favorites.includes(o.value));
    const rest = list.filter(o => !favorites.includes(o.value));
    return [...favItems, ...rest];
  }, [options, appliedSearchTerm, favorites, favoriteKey]);

  // 체크박스 토글 핸들러
  const handleCheckboxToggle = useCallback((value) => {
    const numValue = Number(value);
    let updated;
    if (checkedOptions.includes(numValue)) {
      updated = checkedOptions.filter((item) => item !== numValue);
    } else {
      updated = [...checkedOptions, numValue];
    }
    onChange(updated);
  }, [checkedOptions, onChange]);

  // 단일 선택 핸들러
  const handleSingleSelect = useCallback((value, label) => {
    setSelectedOption(formatLabel ? formatLabel(label) : label);
    onChange(String(value));
    setIsOpen(false);
  }, [onChange, formatLabel]);

  // 검색어 입력 핸들러
  const handleSearchChange = useCallback((e) => {
    setSearchTerm(e.target.value);
  }, []);

  // 엔터 키 검색 핸들러
  const handleSearchKeyDown = useCallback((e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      setAppliedSearchTerm(searchTerm);
    }
  }, [searchTerm]);

  // 옵션 클릭 핸들러
  const handleOptionClick = useCallback((option) => {
    if (optionChecked) {
      handleCheckboxToggle(option.value);
    } else {
      handleSingleSelect(option.value, option.label);
    }
  }, [optionChecked, handleCheckboxToggle, handleSingleSelect]);

  // 헤더 텍스트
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

  return (
    <div
      className={`dropdown ${bigDrop === 1 ? "big-dropdown" : ""}`}
      ref={dropdownRef}
    >
      <div className="dropdown-header" onClick={() => setIsOpen(!isOpen)}>
        {headerText}
        <span className={`dropdown-arrow ${isOpen ? "open" : ""}`}></span>
      </div>

      {isOpen && (
        <div className="dropdown-options">
          {search === 1 && (
            <input
              type="text"
              value={searchTerm}
              onChange={handleSearchChange}
              onKeyDown={handleSearchKeyDown}
              placeholder="입력 후 Enter"
              className="dropdown-search"
              autoComplete="off"
            />
          )}

          <div className="dropdown-options-list">
            {filteredOptions.length > 0 ? (
              filteredOptions.map((option) => (
                <div
                  key={option.value}
                  className={`${
                    bigDrop === 1 ? "dropdown-option-set" : "dropdown-option"
                  } ${optionChecked ? "ellipsis" : ""}`}
                  style={{
                    ...(optionChecked ? { textAlign: "left" } : {}),
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                  }}
                  onClick={() => handleOptionClick(option)}
                >
                  <span style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                    {optionChecked && (
                      <input
                        style={{ height: "12px", width: "12px", margin: 0, flexShrink: 0 }}
                        className="dropdownCheckBox"
                        type="checkbox"
                        checked={checkedOptions.includes(option.value)}
                        readOnly
                      />
                    )}
                    {option.label}
                  </span>
                  {favoriteKey && (
                    <span
                      onClick={(e) => handleFavoriteToggle(e, option.value)}
                      style={{
                        cursor: "pointer",
                        color: favorites.includes(option.value) ? "#f5a623" : "#ccc",
                        fontSize: "14px",
                        marginLeft: "4px",
                        flexShrink: 0,
                      }}
                    >
                      ★
                    </span>
                  )}
                </div>
              ))
            ) : (
              <div className="no-options">옵션이 없습니다.</div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default React.memo(CustomDropdown);
