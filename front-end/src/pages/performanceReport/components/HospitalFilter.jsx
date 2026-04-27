import React, { useState, useEffect, useCallback, useMemo, useRef } from "react";
import axios from "axios";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faChevronDown } from "@fortawesome/free-solid-svg-icons";
import "../../dbList/index.css";

const HospitalFilter = ({
  selectedHospital,
  setSelectedHospital,
  onHospitalChange,
  apiEndpoint = "/api/performanceReport/hospitals", // performanceReport 전용 API
}) => {
  const [hospitalOptions, setHospitalOptions] = useState([]);
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const dropdownRef = useRef(null);

  useEffect(() => {
    const fetchHospitalOptions = async () => {
      try {
        const response = await axios.get(apiEndpoint);

        // 백엔드 응답 구조에 따른 처리
        if (response.data.success && response.data.data) {
          const hospitals = response.data.data.items || response.data.data;
          setHospitalOptions(hospitals);
        } else {
          console.error("병원 목록 응답 구조가 올바르지 않습니다:", response.data);
        }
      } catch (error) {
        const errorMessage = error.response?.data?.msg || "병원 목록을 불러올 수 없습니다";
        console.error("병원 목록을 불러오는 중 오류 발생:", errorMessage);
      }
    };

    fetchHospitalOptions();
  }, [apiEndpoint]);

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

  // 병원 목록 필터링
  const filteredHospitals = useMemo(() => {
    return hospitalOptions.filter((hospital) =>
      hospital.name.toLowerCase().includes(searchTerm.toLowerCase())
    );
  }, [hospitalOptions, searchTerm]);

  const handleDropdownClick = useCallback(() => {
    setIsDropdownOpen(!isDropdownOpen);
  }, [isDropdownOpen]);

  const handleOptionClick = useCallback((hospital) => {
    if (selectedHospital !== hospital.id) {
      setSelectedHospital(hospital.id);

      // 병원 변경 콜백 호출
      if (onHospitalChange) {
        onHospitalChange(hospital);
      }
    }
    setIsDropdownOpen(false);
    setSearchTerm("");
  }, [selectedHospital, setSelectedHospital, onHospitalChange]);

  const getHospitalName = useCallback(() => {
    if (hospitalOptions.length > 0 && selectedHospital) {
      const hospital = hospitalOptions.find((h) => h.id === selectedHospital);
      return hospital ? hospital.name : "병원을 선택해주세요.";
    }
    return "병원을 선택해주세요.";
  }, [hospitalOptions, selectedHospital]);

  return (
    <div className="hospital-filter" ref={dropdownRef}>
      <div className="hospital-custom-select" onClick={handleDropdownClick}>
        {getHospitalName()}
        <FontAwesomeIcon icon={faChevronDown} className="dropdown-arrow" />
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
          <li
            key="all-hospitals"
            onClick={() =>
              handleOptionClick({ id: null, name: "병원을 선택해주세요." })
            }
            className={`option-item ${
              selectedHospital === null ? "selected" : ""
            }`}
          >
            병원을 선택해주세요.
          </li>
          {filteredHospitals.map((hospital) => (
            <li
              key={hospital.id}
              onClick={() => handleOptionClick(hospital)}
              className={`option-item ${
                selectedHospital === hospital.id ? "selected" : ""
              }`}
            >
              {hospital.name}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};

export default HospitalFilter;