// 1. React 및 React 내장 훅 (가장 먼저 로드)
import React, { useEffect, useRef, useState, useCallback, useMemo } from "react";

// 2. 외부 라이브러리 (번들 크기가 큰 순서)
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import axios from "axios";
import {
  faCalendarAlt,
  faChevronLeft,
  faChevronRight,
  faRotate,
} from "@fortawesome/free-solid-svg-icons";
import { jwtDecode } from "jwt-decode"; // jwt-decode 임포트

// 3. 내부 컴포넌트
import DateRangePicker from "./DateRangePicker";

// 필터 컴포넌트 - 병원, 날짜, 매체 필터링 관리
const FilterComponent = React.memo(({
  filters,
  onFilterChange,
  checkedCompanies, // 체크된 매체의 id 값 (int)
  setCheckedCompanies,
  companyOptions,
  setCompanyOptions,
  // 매체 관련
  isCompanyDropdownOpen,
  setIsCompanyDropdownOpen,
  // 날짜 관련
  customDateRange,
  setCustomDateRange,
  // 병원 관련
  hospitalOptions,
  setHospitalOptions,
  selectedHospital,
  setSelectedHospital,
  hospital_name,
  // 데이터픽커 상태
  datePickerStatus,
  setDatePickerStatus,
  // 아코디언
  setAccordionComponent,
  get_status,
  handleUpdateStatus,
  // 관리자 권한
  loginUser,
}) => {
  // 1. Props 구조분해 (이미 완료)
  // 2. State 선언 (useState, useReducer)
  const [isDropdownOpen, setIsDropdownOpen] = useState(false); // 병원 필터 열림/닫힘 상태
  const [isDateDropdownOpen, setIsDateDropdownOpen] = useState(false); // 날짜 필터 열림/닫힘 상태
  const [selectedDateOption, setSelectedDateOption] = useState("오늘");
  const [companyInput, setCompanyInput] = useState(""); // 회사 필터 검색 입력값
  const [selectedCompany, setSelectedCompany] = useState(""); // 선택된 회사
  const [isInitialLoad, setIsInitialLoad] = useState(true); // 초기 로드 여부를 확인하는 상태
  const [isRefreshing, setIsRefreshing] = useState(false); // 캐시 갱신 중 상태
  const [hospitalSearchTerm, setHospitalSearchTerm] = useState(""); // 병원 검색어
  const hospitalDropdownRef = useRef(null); // 병원 드롭다운 ref

  // 3. Hooks (Router, 커스텀 훅)
  // 4. 최적화된 함수들
  const formatKoreanDate = useCallback((date) => {
    return (
      date.getFullYear() +
      "년 " +
      (date.getMonth() + 1) +
      "월 " +
      date.getDate() +
      "일"
    );
  }, []);

  // 로컬 스토리지에서 토큰을 가져오고 userId를 추출
  const getUserIdFromToken = useCallback(() => {
    const token = localStorage.getItem("token"); // 로컬 스토리지에서 토큰 추출
    if (token) {
      try {
        const decoded = jwtDecode(token); // JWT 디코딩
        // user_id 또는 userId 둘 다 지원
        return decoded.user_id || decoded.userId;
      } catch (error) {
        console.error("토큰 디코딩 오류:", error);
        return null;
      }
    }
    return null;
  }, []);

  // 캐시 갱신 핸들러
  const handleRefreshCache = useCallback(async () => {
    try {
      setIsRefreshing(true);
      const response = await axios.post("/api/dbList/refresh-cache");

      if (response.data.success) {
        alert(`중복 데이터 캐시가 갱신되었습니다.\nIP: ${response.data.data.ipCacheSize}개, 전화번호: ${response.data.data.phoneCacheSize}개`);
      } else {
        alert("캐시 갱신에 실패했습니다.");
      }
    } catch (error) {
      console.error("캐시 갱신 오류:", error);
      alert("캐시 갱신 중 오류가 발생했습니다.");
    } finally {
      setIsRefreshing(false);
    }
  }, []);


  const handleCompanyDropdownClick = useCallback((e) => {
    e.stopPropagation(); // 상위 요소로의 이벤트 전파를 막습니다.
    setIsCompanyDropdownOpen(!isCompanyDropdownOpen);
    setIsDropdownOpen(false);
    setIsDateDropdownOpen(false);
    setDatePickerStatus(false);
  }, [isCompanyDropdownOpen, setDatePickerStatus]);

  const handleDropdownClick = useCallback(() => {
    setIsDropdownOpen(!isDropdownOpen);
    setIsDateDropdownOpen(false);
    setIsCompanyDropdownOpen(false);
    setDatePickerStatus(false);
  }, [isDropdownOpen, setDatePickerStatus]);

  const handleOptionClick = useCallback((hospital) => {
    setSelectedHospital(hospital.id); // 병원의 ID를 선택된 병원으로 설정
    setIsDropdownOpen(false);
    setHospitalSearchTerm(""); // 검색어 초기화

    onFilterChange({
      ...filters,
      hospital_name: hospital.name,
      selected_hospital_id: hospital.id, // 선택된 병원의 ID 값을 추가
    });
  }, [filters, onFilterChange, setSelectedHospital]);

  // 병원 목록 필터링
  const filteredHospitals = useMemo(() => {
    if (!hospitalOptions) return [];
    return hospitalOptions.filter((hospital) =>
      hospital.name.toLowerCase().includes(hospitalSearchTerm.toLowerCase())
    );
  }, [hospitalOptions, hospitalSearchTerm]);

  // 병원 드롭다운 외부 클릭 감지
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (hospitalDropdownRef.current && !hospitalDropdownRef.current.contains(event.target)) {
        setIsDropdownOpen(false);
        setHospitalSearchTerm("");
      }
    };

    if (isDropdownOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }

    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [isDropdownOpen]);




  // 날짜 옵션 배열 - 메모이제이션으로 최적화
  const dateOptions = useMemo(() => [
    { label: "오늘", value: "today" },
    { label: "최근 7일", value: "last7days" },
    { label: "최근 30일", value: "last30days" },
    { label: "어제", value: "yesterday" },
    { label: "지난주 (오늘 제외)", value: "lastweek" },
    { label: "전체기간", value: "all" },
  ], []);

  // 필터링된 회사 옵션 - 메모이제이션으로 최적화
  const filteredCompanyOptions = useMemo(() => {
    return companyOptions.filter(
      (company) =>
        company &&
        typeof company.name === "string" &&
        company.name.toLowerCase().includes(companyInput.toLowerCase())
    );
  }, [companyOptions, companyInput]);

  const updateDateRange = useCallback(async (option) => {
    const today = new Date();
    let startDate = new Date();
    let endDate = new Date();

    switch (option) {
      case "today":
        startDate = endDate = new Date();
        break;
      case "yesterday":
        startDate = endDate = new Date(today.setDate(today.getDate() - 1));
        break;
      case "last7days":
        startDate = new Date(today.setDate(today.getDate() - 6));
        endDate = new Date();
        break;
      case "last30days":
        startDate = new Date(today.setDate(today.getDate() - 29));
        endDate = new Date();
        break;
      case "lastweek":
        // `today`의 날짜를 변경하지 않기 위해 복사본 사용
        startDate = new Date(new Date().setDate(today.getDate() - 7)); // 7일 전 날짜
        endDate = new Date(new Date().setDate(today.getDate() - 1)); // 하루 전 날짜
        break;
      case "all": // ✅ 전체 기간 선택 시 API 호출
        try {
          const response = await axios.get("/api/dbList/getMinMaxDates");
          const { minDate, maxDate } = response.data;
          // Date 객체 변환 후 9시간 빼기
          startDate = new Date(
            new Date(minDate).getTime() - 9 * 60 * 60 * 1000
          );
          endDate = new Date(new Date(maxDate).getTime() - 9 * 60 * 60 * 1000);
        } catch (error) {
          const errorMessage = error.response?.data?.msg || "전체 기간 날짜 가져오기 오류";
          console.error(errorMessage, error);
          return; // 오류 발생 시 state 업데이트 방지
        }
        break;
      default:
        startDate = endDate = new Date();
        break;
    }

    setCustomDateRange({
      startDate: startDate,
      endDate: endDate,
    });
    setAccordionComponent(null);

    // 날짜 변경 시에는 filters를 건드리지 않음
    // customDateRange가 변경되면 부모의 useEffect가 자동으로 fetchData 호출
  }, [setCustomDateRange, setAccordionComponent]);

  const handleDateDropdownClick = useCallback(() => {
    setIsDateDropdownOpen(!isDateDropdownOpen);
    setIsDropdownOpen(false);
    setIsCompanyDropdownOpen(false);
    setDatePickerStatus(false);
  }, [isDateDropdownOpen, setDatePickerStatus]);

  const handleDateOptionClick = useCallback(async (option, value) => {
    setSelectedDateOption(option);
    setIsDateDropdownOpen(false);
    setIsCompanyDropdownOpen(false);
    await updateDateRange(value);
    setDatePickerStatus(false);
  }, [setDatePickerStatus, updateDateRange]);

  const handleCompanyOptionClick = useCallback((e, company) => {
    e.stopPropagation(); // 클릭 이벤트가 상위로 전파되지 않도록 막습니다.
    setSelectedCompany(company);
    setIsCompanyDropdownOpen(false);
    onFilterChange({
      ...filters,
      company_name: company,
    });
  }, [filters, onFilterChange]);

  // userId를 useMemo로 안정적으로 관리
  const userId = useMemo(() => getUserIdFromToken(), [getUserIdFromToken]);


  // 매체 리스트 저장
  const saveSelectedCompanies = useCallback(async (updatedCheckedCompanies) => {
    try {
      if (!userId) {
        console.warn("토큰이 없거나 유효하지 않습니다. 로그인을 확인해주세요.");
        return;
      }

      // 배열인 경우 문자열로 변환, 문자열인 경우 그대로 사용
      let companiesString = checkedCompanies;
      if (Array.isArray(checkedCompanies)) {
        companiesString = checkedCompanies.join(",");
      } else if (typeof checkedCompanies !== "string") {
        companiesString = String(checkedCompanies);
      }

      // 서버에 선택한 매체 ID 전송 (문자열 형태로 전송)
      await axios.put(`/api/dbList/user-settings/${userId}`, {
        advertisingCompanyIds: companiesString,
      });
    } catch (error) {
      const errorMessage = error.response?.data?.msg || "매체 저장 중 오류 발생";
      console.error(errorMessage, error);
    }
  }, [userId, checkedCompanies]);

  // 체크박스 클릭 핸들러 (문자열을 배열로 변환 후 처리)
  const handleCheckboxChange = useCallback((companyId) => {
    // checkedCompanies를 배열로 변환
    let companiesArray = [];
    if (Array.isArray(checkedCompanies)) {
      companiesArray = checkedCompanies;
    } else if (typeof checkedCompanies === "string" && checkedCompanies.trim() !== "") {
      companiesArray = checkedCompanies.split(",").map(Number);
    }

    // 체크된 회사 목록 업데이트
    const updatedCheckedCompanies = companiesArray.includes(companyId)
      ? companiesArray.filter((id) => id !== companyId) // 이미 있으면 제거
      : [...companiesArray, companyId]; // 없으면 추가

    // 배열을 오름차순으로 정렬한 후 문자열로 변환하여 저장
    const resultString = updatedCheckedCompanies.sort((a, b) => a - b).join(",");
    setCheckedCompanies(resultString);
  }, [checkedCompanies, setCheckedCompanies]);

  // useEffect를 사용하여 checkedCompanies가 변경될 때마다 saveSelectedCompanies 호출
  useEffect(() => {
    if (isInitialLoad) {
      setIsInitialLoad(false); // 처음 로드 시에는 업데이트 방지
      return;
    }

    if (checkedCompanies) {
      saveSelectedCompanies(checkedCompanies);
    }
  }, [checkedCompanies]); // checkedCompanies가 변경될 때마다 실행

  // 데이터피커 여닫기
  const DatePickerHandler = () => {
    setDatePickerStatus(!datePickerStatus);
    setIsDropdownOpen(false);
    setIsDateDropdownOpen(false);
    setIsCompanyDropdownOpen(false);
  };
  // 매체 리스트 받기 + 광고 회사 ID 가져오기
  useEffect(() => {
    const fetchHospitalOptions = async () => {
      try {
        const response = await axios.get("/api/dbList/hospitals");
        setHospitalOptions(response.data.data.items); // 병원 목록을 상태에 저장
      } catch (error) {
        console.error("병원 목록을 불러오는 중 오류 발생:", error);
      }
    };

    const fetchCompanies = async () => {
      try {
        if (!userId) {
          console.warn("토큰이 없거나 유효하지 않습니다. 매체 설정을 불러올 수 없습니다.");
          // 토큰이 없어도 광고 회사 목록은 가져오기
          const companyResponse = await axios.get("/api/dbList/advertising-companies");
          setCompanyOptions(companyResponse.data.data.items);
          setTimeout(() => setIsInitialLoad(false), 100);
          return;
        }

        // 광고 회사 목록 가져오기
        const companyResponse = await axios.get("/api/dbList/advertising-companies");
        setCompanyOptions(companyResponse.data.data.items); // 모든 매체 저장

        // 유저 설정 가져오기
        const settingsResponse = await axios.get(
          `/api/dbList/user-settings/${userId}`
        );
        const settings = settingsResponse.data.data;

        if (settings && settings.advertising_data_settings) {
          // 광고 회사 ID 목록을 문자열로 변환하여 체크 상태에 저장 (초기 로드이므로 서버에 저장하지 않음)
          let settingsValue = settings.advertising_data_settings;
          if (Array.isArray(settingsValue)) {
            settingsValue = settingsValue.join(",");
          } else if (typeof settingsValue !== "string") {
            settingsValue = String(settingsValue);
          }
          setCheckedCompanies(settingsValue);
          // 초기 로드 완료 후 isInitialLoad를 false로 변경
          setTimeout(() => setIsInitialLoad(false), 100);
        } else {
          // 설정이 없어도 초기 로드 완료로 표시
          setTimeout(() => setIsInitialLoad(false), 100);
        }
      } catch (error) {
        console.error("데이터를 가져오는 중 오류 발생:", error);
        // 에러가 발생해도 초기 로드 완료로 표시
        setTimeout(() => setIsInitialLoad(false), 100);
      }
    };
    fetchHospitalOptions();
    fetchCompanies();
  }, [userId, setCheckedCompanies, setCompanyOptions, setHospitalOptions]);

  const shiftDateRange = (direction) => {
    const startTimestamp = new Date(customDateRange.startDate).getTime(); // 시작 날짜 타임스탬프
    const endTimestamp = new Date(customDateRange.endDate).getTime(); // 종료 날짜 타임스탬프
    const diffTime = endTimestamp - startTimestamp; // 날짜 차이 (밀리초)

    let newStartTimestamp, newEndTimestamp;
    if (direction === "prev") {
      // 이전 날짜로 이동
      newStartTimestamp = startTimestamp - diffTime - 86400000;
      newEndTimestamp = endTimestamp - diffTime - 86400000;
    } else {
      // 다음 날짜로 이동
      newStartTimestamp = startTimestamp + diffTime + 86400000;
      newEndTimestamp = endTimestamp + diffTime + 86400000;
    }

    // KST 보정: 기존 localStorage의 Date 객체를 활용하여 직접 timestamp로 변환 후 유지
    const newStartDate = new Date(newStartTimestamp);
    const newEndDate = new Date(newEndTimestamp);

    setCustomDateRange({
      startDate: newStartDate,
      endDate: newEndDate,
    });
    setIsDropdownOpen(false);
    setIsDateDropdownOpen(false);
    setIsCompanyDropdownOpen(false);
    setDatePickerStatus(false);
  };

  return (
    <div className="filter-container">
      <div className="filter-group">
        {/* 중복 업데이트 버튼 */}
        {/* <button
          className="refresh-cache-btn"
          onClick={handleRefreshCache}
          disabled={isRefreshing}
          title="중복 데이터 캐시 갱신"
        >
          <FontAwesomeIcon icon={faRotate} />
          {isRefreshing ? "갱신 중..." : "중복 업데이트"}
        </button> */}
        {/* 병원 필터 */}
        <div className="hospital-filter" ref={hospitalDropdownRef}>
          <div className="hospital-custom-select" onClick={handleDropdownClick}>
            {selectedHospital === "all" ? "전체 병원" :
              selectedHospital !== undefined && selectedHospital !== null
                ? hospitalOptions.find((hospital) => hospital.id === selectedHospital)?.name
                : "병원 전체 목록"}
            <span className="dropdown-arrow">▼</span>
          </div>

          {/* 드롭다운 옵션 표시 */}
          {isDropdownOpen && (
            <ul className="custom-options">
              {/* 검색 입력 필드 */}
              <li className="search-input-wrapper">
                <input
                  type="text"
                  value={hospitalSearchTerm}
                  onChange={(e) => setHospitalSearchTerm(e.target.value)}
                  placeholder="병원 검색..."
                  className="hospital-search-input"
                  onClick={(e) => e.stopPropagation()}
                />
              </li>
              {/* Role 6일 때는 "전체 병원" 옵션, 아니면 "병원 전체 목록" 표시 */}
              <li
                key="all-hospitals"
                onClick={() => {
                  if (loginUser?.role === 6) {
                    handleOptionClick({ id: "all", name: "전체 병원" });
                  } else {
                    handleOptionClick({ id: null, name: "병원 전체 목록" });
                  }
                }}
                className={`option-item ${
                  (loginUser?.role === 6 && selectedHospital === "all") ||
                  (loginUser?.role !== 6 && selectedHospital === null) ? "selected" : ""
                }`}
              >
                {loginUser?.role === 6 ? "전체 병원" : "병원 전체 목록"}
              </li>

              {/* Role 6일 때는 할당된 병원만 표시 */}
              {filteredHospitals &&
                filteredHospitals
                  .filter((hospital) => {
                    // Role 6: hospital_name_ids에 포함된 병원만 표시
                    if (loginUser?.role === 6 && loginUser?.hospital_name_ids) {
                      const hospitalIds = Array.isArray(loginUser.hospital_name_ids)
                        ? loginUser.hospital_name_ids
                        : loginUser.hospital_name_ids.split(',').map(id => parseInt(id.trim()));
                      return hospitalIds.includes(hospital.id);
                    }
                    // 다른 role은 모든 병원 표시
                    return true;
                  })
                  .map((hospital) => (
                    <li
                      key={hospital.id}
                      onClick={() => handleOptionClick(hospital)}
                      className={`option-item ${selectedHospital === hospital.id ? "selected" : ""}`}
                    >
                      {hospital.name}
                    </li>
                  ))}
            </ul>
          )}
        </div>

        {/* 날짜 필터 */}
        <div className="date-filter-container">
          <div className="date-filter-box">
            <div className="date-filter">
              <div className="custom-select" onClick={handleDateDropdownClick}>
                <FontAwesomeIcon
                  icon={faCalendarAlt}
                  className="calendar-icon"
                />
                <span>{selectedDateOption}</span>
                {/* <FontAwesomeIcon icon={faChevronDown} className="dropdown-icon" /> */}
              </div>
              <span className="lineSeper">|</span>
              {isDateDropdownOpen && (
                <ul className="custom-options">
                  {dateOptions.map((option, index) => (
                    <li
                      key={index}
                      onClick={() =>
                        handleDateOptionClick(option.label, option.value)
                      }
                      className={`option-item ${selectedDateOption === option.label ? "selected" : ""
                        }`}
                    >
                      {option.label}
                    </li>
                  ))}
                </ul>
              )}
            </div>
            {/* 날짜 표시 및 화살표 */}
            <div className="date-display">
              <span className="date-text" onClick={DatePickerHandler}>
                {formatKoreanDate(customDateRange.startDate)} ~
                {formatKoreanDate(customDateRange.endDate)}
              </span>
              <div className="divider large"></div>
              <div className="arrow-group">
                <FontAwesomeIcon
                  icon={faChevronLeft}
                  className="arrow-icon"
                  onClick={() => shiftDateRange("prev")}
                />
                <FontAwesomeIcon
                  icon={faChevronRight}
                  className="arrow-icon"
                  onClick={() => shiftDateRange("next")}
                />
              </div>
            </div>
          </div>
          <div className="dateRangePicker-box">
            {datePickerStatus && (
              <DateRangePicker
                customDateRange={customDateRange}
                setCustomDateRange={setCustomDateRange}
                closePicker={() => {
                  setDatePickerStatus(false);
                  setSelectedDateOption("사용자 지정");
                }}
                setSelectedDateOption={setSelectedDateOption}
              />
            )}
          </div>
        </div>
      </div>

      {/* 회사 필터 */}
      {get_status === 1 && (
        <div className="company-filter">
          <div
            className="company-custom-select"
            onClick={(e) => {
              e.stopPropagation();
              handleCompanyDropdownClick(e);
            }}
          >
            <input
              type="text"
              placeholder="조회할 매체 선택"
              value={companyInput}
              onChange={(e) => setCompanyInput(e.target.value)}
            />
            <span className="dropdown-arrow">▼</span>
            {/* <button onClick={saveSelectedCompanies}>등록</button> */}
          </div>

          {isCompanyDropdownOpen === true && (
            <ul className="custom-options">
              {/* 매체 검색 입력 필드 */}
              <li className="search-input-wrapper">
                <input
                  type="text"
                  value={companyInput}
                  onChange={(e) => setCompanyInput(e.target.value)}
                  placeholder="매체 검색..."
                  className="company-search-input"
                  onClick={(e) => e.stopPropagation()}
                />
              </li>
              {filteredCompanyOptions.map((company, index) => (
                <li
                  key={index}
                  className={`option-item ${checkedCompanies.includes(company.id) ? "selected" : ""
                    }`}
                  onClick={(e) => {
                    handleCheckboxChange(company.id);
                    handleCompanyOptionClick(e, company);
                  }}
                >
                  {/* 체크박스 추가 */}
                  <input
                    className="companyCheckBox"
                    type="checkbox"
                    checked={checkedCompanies.includes(company.id)} // 광고 회사 설정에 있으면 체크
                  />
                  <span>{company.name}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

    </div>
  );
});

export default FilterComponent;