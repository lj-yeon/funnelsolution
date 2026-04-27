import React, { useState, useEffect, useCallback, useMemo, useRef } from "react";
import axios from "axios";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faChevronDown } from "@fortawesome/free-solid-svg-icons";
import "../index.css";

const HospitalFilter = ({
  loginUser,
  selectedHospital,
  setSelectedHospital,
  hospital_name,
  sethospital_name,
  hospitalOptions,
  setHospitalOptions,
  onFilterChange,
}) => {
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const dropdownRef = useRef(null);

  useEffect(() => {
    const fetchHospitalOptions = async () => {
      try {
        const response = await axios.get("/api/dbList/hospitals");
        if (response.data.success && response.data.data) {
          setHospitalOptions(response.data.data);
        } else {
          console.error("병원 목록이 반환되지 않았습니다.");
        }
      } catch (error) {
        console.error("병원 목록을 불러오는 중 오류 발생:", error);
      }
    };
    fetchHospitalOptions();
  }, [setHospitalOptions]);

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
    if (loginUser?.role === 5 || loginUser?.role === 6) {
      return;
    }
    setIsDropdownOpen(!isDropdownOpen);
  }, [isDropdownOpen, loginUser?.role]);

  const handleOptionClick = useCallback((hospital) => {
    if (hospital.id === selectedHospital) {
      setIsDropdownOpen(false);
      return;
    }

    setIsDropdownOpen(false);
    setSearchTerm("");
    setSelectedHospital(hospital.id);
    sethospital_name(hospital.name || "병원을 선택해주세요.");

    // 필터 변경 알림
    if (onFilterChange) {
      onFilterChange({
        hospital_name: hospital.name,
        selected_hospital_id: hospital.id,
      });
    }
  }, [selectedHospital, setSelectedHospital, sethospital_name, onFilterChange]);

  const getHospitalName = useMemo(() => {
    if (hospitalOptions.length > 0 && selectedHospital) {
      const hospital = hospitalOptions.find((h) => h.id === selectedHospital);
      return hospital ? hospital.name : "병원을 선택해주세요.";
    }
    return hospital_name || "병원을 선택해주세요.";
  }, [hospitalOptions, selectedHospital, hospital_name]);

  return (
    <div className="hospital-filter" ref={dropdownRef}>
      <div
        className={`hospital-custom-select ${
          loginUser?.role === 5 || loginUser?.role === 6 ? "disabled" : ""
        }`}
        onClick={handleDropdownClick}
      >
        {getHospitalName}
        {(loginUser?.role !== 5 && loginUser?.role !== 6) && (
          <FontAwesomeIcon icon={faChevronDown} className="dropdown-icon" />
        )}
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