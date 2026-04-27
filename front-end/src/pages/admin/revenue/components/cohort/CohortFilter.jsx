import React, {
  useState,
  useEffect,
  useCallback,
  useMemo
} from "react";

import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faChevronDown } from "@fortawesome/free-solid-svg-icons";
import axios from "axios";
import "./CohortFilter.css";

const CohortFilter = ({
  selectedHospital,
  selectedCohort,
  setSelectedCohort,
  setRecommendedCohort,
  cohortOptions,
  setCohortOptions,
}) => {
  // State 선언
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  // 이벤트 핸들러
  const handleDropdownToggle = useCallback(() => {
    // 기수 데이터가 없으면 드롭다운을 열지 않음
    if (!cohortOptions || cohortOptions.length === 0) {
      return;
    }
    setIsDropdownOpen(prevState => !prevState);
  }, [cohortOptions]);

  const handleCohortSelect = useCallback((selectedCohortData) => {
    setSelectedCohort(selectedCohortData);
    setIsDropdownOpen(false);
  }, [setSelectedCohort]);

  // 날짜 포맷팅 유틸리티 함수
  const formatDateToKorean = useCallback((isoDate) => {
    if (!isoDate) return "";
    
    const date = new Date(isoDate);
    const year = String(date.getFullYear()).slice(2);
    const month = date.getMonth() + 1;
    const day = date.getDate();

    return `${year}년 ${month}월 ${day}일`;
  }, []);

  const formatKoreanDate = useCallback((isoDate) => {
    if (!isoDate) return "";
    return new Date(isoDate).toLocaleDateString("ko-KR", {
      year: "numeric",
      month: "long",
      day: "numeric",
    });
  }, []);

  // 선택된 병원의 기수 목록 조회
  const fetchCohortsByHospital = useCallback(async () => {
    if (!selectedHospital) {
      setCohortOptions([]);
      setRecommendedCohort(1);
      return;
    }

    try {
      setErrorMessage("");

      // 동일한 병원에 대한 중복 호출 방지
      const response = await axios.get("/api/admin/revenue/cohort/by-hospital", {
        params: { hospital_name_id: selectedHospital },
      });


      // API 응답 구조: {success, data: [기수배열], msg}
      const cohortList = response.data?.data || response.data;

      if (cohortList && Array.isArray(cohortList)) {
        setCohortOptions(cohortList);

        // 추천 기수 설정: 최대 기수 + 1
        if (cohortList.length > 0) {
          const maxCohort = cohortList[0].cohort;
          setRecommendedCohort(maxCohort + 1);
        } else {
          setRecommendedCohort(1);
        }
      } else {
        setCohortOptions([]);
        setRecommendedCohort(1);
      }
    } catch (error) {
      const errorMsg = error.response?.data?.msg || "기수 정보를 불러오는 중 오류가 발생했습니다";
      setErrorMessage(errorMsg);
      setCohortOptions([]);
    }
  }, [selectedHospital, setCohortOptions, setRecommendedCohort]);

  // Effects
  useEffect(() => {
    // 병원이 선택되었고 이전에 호출된 적이 없을 때만 API 호출
    if (selectedHospital) {
      fetchCohortsByHospital();
    }
  }, [selectedHospital]);

  // 선택된 기수의 표시 텍스트 생성
  const selectedCohortDisplayText = useMemo(() => {
    if (!selectedCohort) {
      // 기수 옵션이 없으면 "기수 데이터가 없습니다" 표시
      if (cohortOptions && cohortOptions.length === 0) {
        return {
          main: "기수 데이터가 없습니다",
          subtitle: ""
        };
      }
      return {
        main: "기수 선택",
        subtitle: "기수를 선택하세요"
      };
    }

    return {
      main: `${selectedCohort.cohort}기`,
      subtitle: `${formatKoreanDate(selectedCohort.start_date)} ~ ${formatKoreanDate(selectedCohort.end_date)}`
    };
  }, [selectedCohort, formatKoreanDate, cohortOptions]);

  // 에러 상태 처리
  if (errorMessage) {
    return (
      <div className="cohort-filter error">
        <div className="error-message">{errorMessage}</div>
      </div>
    );
  }

  return (
    <div className="cohort-filter">
      <div className="cohort-custom-select" onClick={handleDropdownToggle}>
        {cohortOptions && cohortOptions.length > 0 ? (
          <>
            <div>
              <span>
                {selectedCohortDisplayText.main}
              </span>
              <FontAwesomeIcon icon={faChevronDown} className="dropdown-icon" />
            </div>

            <div style={{ textAlign: "left", paddingLeft: "10px" }}>
              {selectedCohortDisplayText.subtitle}
            </div>
          </>
        ) : (
          <div style={{ textAlign: "center", width: "100%", padding: "15px 0" }}>
            기수 데이터가 없습니다
          </div>
        )}
      </div>

      {isDropdownOpen && cohortOptions && cohortOptions.length > 0 && (
        <ul className="custom-options">
          {cohortOptions.map((cohortData) => (
            <li
              key={cohortData.cohort}
              onClick={() => handleCohortSelect(cohortData)}
              className={`option-item ${
                selectedCohort?.cohort === cohortData.cohort ? "selected" : ""
              }`}
              title={`${formatDateToKorean(cohortData.start_date)} - ${formatDateToKorean(cohortData.end_date)}`}
            >
              {cohortData.cohort}기
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};

export default CohortFilter;
