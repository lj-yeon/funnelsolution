import React, {
  useState,
  useEffect,
  useCallback,
  useMemo,
  useRef
} from "react";

import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faChevronDown } from "@fortawesome/free-solid-svg-icons";
import axios from "axios";

const HospitalFilter = ({
  selectedHospital,
  setSelectedHospital,
  setRecommendedCohort,
  setData,
  setSelectedCohort,
  setCohortOptions,
}) => {
  // State 선언
  const [hospitalOptions, setHospitalOptions] = useState([]);
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [searchTerm, setSearchTerm] = useState("");
  const dropdownRef = useRef(null);

  // 병원 목록 조회 (초기 로딩용)
  const fetchHospitalOptions = useCallback(async () => {
    try {
      setErrorMessage("");
      const response = await axios.get("/api/admin/revenue/hospitals");

      if (response.data.success && response.data.data) {
        setHospitalOptions(response.data.data);
      } else {
        setErrorMessage("병원 목록을 불러올 수 없습니다.");
      }
    } catch (error) {
      const errorMsg = error.response?.data?.msg || "병원 목록을 불러오는 중 오류가 발생했습니다";
      setErrorMessage(errorMsg);
    }
  }, []);

  // 추천 기수 설정은 CohortFilter에서 처리하므로 이 함수는 더 이상 사용하지 않음

  // Effects - 컴포넌트 마운트 시에만 병원 목록 로드
  useEffect(() => {
    fetchHospitalOptions();
  }, []);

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

  // 이벤트 핸들러
  const handleDropdownToggle = useCallback(() => {
    setIsDropdownOpen(prevState => !prevState);
  }, []);

  const handleHospitalSelect = useCallback((selectedHospitalData) => {
    if (selectedHospital !== selectedHospitalData.id) {
      setSelectedHospital(selectedHospitalData.id);

      // 기수 관련 props가 있을 때만 기수 관련 상태 초기화
      if (setData) setData([]);
      if (setSelectedCohort) setSelectedCohort("");
      if (setCohortOptions) setCohortOptions([]);

      // 추천 기수 설정은 CohortFilter에서 처리하므로 여기서 API 호출 제거
    }
    setIsDropdownOpen(false);
    setSearchTerm("");
  }, [selectedHospital, setSelectedHospital]);

  // 선택된 병원 이름 가져오기
  const selectedHospitalName = useCallback(() => {
    if (hospitalOptions.length > 0 && selectedHospital) {
      const foundHospital = hospitalOptions.find(hospital => hospital.id === selectedHospital);
      return foundHospital ? foundHospital.name : "병원을 선택해주세요";
    }
    return "병원을 선택해주세요";
  }, [hospitalOptions, selectedHospital]);

  // 에러 상태 처리
  if (errorMessage) {
    return (
      <div className="hospital-filter error">
        <div className="error-message">{errorMessage}</div>
      </div>
    );
  }

  return (
    <div className="hospital-filter" ref={dropdownRef}>
      <div className="hospital-custom-select" onClick={handleDropdownToggle}>
        {selectedHospitalName()}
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
          <li
            key="default-option"
            onClick={() => handleHospitalSelect({ id: null, name: "병원을 선택해주세요" })}
            className={`option-item ${
              selectedHospital === null ? "selected" : ""
            }`}
          >
            병원을 선택해주세요
          </li>
          {filteredHospitals.map((hospitalData) => (
            <li
              key={hospitalData.id}
              onClick={() => handleHospitalSelect(hospitalData)}
              className={`option-item ${
                selectedHospital === hospitalData.id ? "selected" : ""
              }`}
            >
              {hospitalData.name}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};

export default HospitalFilter;
