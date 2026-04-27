// 1. React 및 React 내장 훅 (가장 먼저 로드)
import React, { useState, useEffect, useMemo, useCallback, useRef } from "react";

// 2. 외부 라이브러리
import axios from "axios";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faChevronDown } from "@fortawesome/free-solid-svg-icons";

import "./HospitalFilter.css";

const HospitalFilter = ({ selectedHospitals, setSelectedHospitals, onSelectionChange }) => {
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [hospitalOptions, setHospitalOptions] = useState([]); // 초기화
  const [searchTerm, setSearchTerm] = useState("");
  const dropdownRef = useRef(null);

  // API 호출 - useCallback로 최적화
  const fetchHospitalOptions = useCallback(async () => {
    try {
      const response = await axios.get("/api/branch/hospitals");
      if (response.data.success && response.data.data?.hospitals) {
        setHospitalOptions(response.data.data.hospitals);

        // 항상 전체 병원을 자동 선택
        if (onSelectionChange) {
          onSelectionChange(response.data.data.hospitals);
        } else {
          setSelectedHospitals(response.data.data.hospitals);
        }
      } else {
        console.error("병원 목록이 반환되지 않았습니다.");
      }
    } catch (error) {
      const errorMessage = error.response?.data?.msg || '병원 목록 로드에 실패했습니다.';
      console.error("병원 목록 로드 실패:", errorMessage);
    }
  }, [onSelectionChange, setSelectedHospitals]);

  useEffect(() => {
    fetchHospitalOptions();
  }, []); // 컴포넌트 마운트 시에만 실행

  // 클릭 외부 감지 - 드롭다운 닫기
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setIsDropdownOpen(false);
        setSearchTerm("");
      }
    };

    if (isDropdownOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isDropdownOpen]);

  // 병원 목록 필터링
  const filteredHospitals = useMemo(() => {
    return hospitalOptions.filter((hospital) =>
      hospital.name.toLowerCase().includes(searchTerm.toLowerCase())
    );
  }, [hospitalOptions, searchTerm]);

  // 이벤트 핸들러 - useCallback로 최적화
  const handleDropdownClick = useCallback(() => {
    setIsDropdownOpen(!isDropdownOpen);
  }, [isDropdownOpen]);

  // 병원 이름 표시 - useMemo로 최적화
  const hospitalDisplayName = useMemo(() => {
    if (selectedHospitals.length === 0) return "병원을 선택해주세요.";
    if (selectedHospitals.length === 1) return selectedHospitals[0].name;
    return `${selectedHospitals.length}개 병원 선택됨`;
  }, [selectedHospitals]);

  const handleCheckboxChange = useCallback((hospital) => {
    const newSelection = selectedHospitals.some((h) => h.id === hospital.id)
      ? selectedHospitals.filter((h) => h.id !== hospital.id)
      : [...selectedHospitals, hospital];

    if (onSelectionChange) {
      onSelectionChange(newSelection);
    } else {
      setSelectedHospitals(newSelection);
    }
  }, [selectedHospitals, onSelectionChange, setSelectedHospitals]);

  const handleSelectAll = useCallback(() => {
    const newSelection = selectedHospitals.length === hospitalOptions.length ? [] : [...hospitalOptions];

    if (onSelectionChange) {
      onSelectionChange(newSelection);
    } else {
      setSelectedHospitals(newSelection);
    }
  }, [selectedHospitals.length, hospitalOptions, onSelectionChange, setSelectedHospitals]);

  // 선택 상태 - useMemo로 최적화
  const { isAllSelected, isIndeterminate } = useMemo(() => {
    const allSelected = selectedHospitals.length === hospitalOptions.length && hospitalOptions.length > 0;
    const indeterminate = selectedHospitals.length > 0 && selectedHospitals.length < hospitalOptions.length;
    return { isAllSelected: allSelected, isIndeterminate: indeterminate };
  }, [selectedHospitals.length, hospitalOptions.length]);

  return (
    <div className="hospital-filter" ref={dropdownRef}>
      <div className={`hospital-custom-select`} onClick={handleDropdownClick}>
        {hospitalDisplayName}
        <FontAwesomeIcon icon={faChevronDown} className="dropdown-icon" />
      </div>

      {isDropdownOpen && (
        <ul className="custom-options">
          <li className="search-input-wrapper">
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="병원 검색..."
              className="hospital-search-input"
              onClick={(e) => e.stopPropagation()}
            />
          </li>
          <li className="select-all-option">
            <label className="checkbox-label">
              <input
                type="checkbox"
                checked={isAllSelected}
                ref={(input) => {
                  if (input) input.indeterminate = isIndeterminate;
                }}
                onChange={handleSelectAll}
              />
              <span className="checkmark"></span>
              전체 선택
            </label>
          </li>
          {filteredHospitals.map((hospital) => (
            <li key={hospital.id} className="option-item">
              <label className="checkbox-label">
                <input
                  type="checkbox"
                  checked={selectedHospitals.some((h) => h.id === hospital.id)}
                  onChange={() => handleCheckboxChange(hospital)}
                />
                <span className="checkmark"></span>
                {hospital.name}
              </label>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};

export default React.memo(HospitalFilter);
