import React, { useState, useEffect, useCallback, useMemo, useRef } from "react";
import axios from "axios";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faChevronDown } from "@fortawesome/free-solid-svg-icons";
import "../../dbList/index.css";

const HospitalFilter = ({
  loginUser,
  selectedHospital,
  setSelectedHospital,
  setName,
  setCohortList,
  setSelectedCohort,
  setCustomDateRange,
  setDateSelectionMode,
  // 매체 관련
  mediaOptions = [], // 매체 옵션 (배열)
  main_media, // 체크된 매체1 목록
  setMain_media,
  sub_media, // 체크된 매체2 목록
  setSub_media,
}) => {
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [hospitalOptions, setHospitalOptions] = useState([]); // 초기화
  const [searchTerm, setSearchTerm] = useState("");
  const dropdownRef = useRef(null);

  useEffect(() => {
    const fetchHospitalOptions = async () => {
      try {
        const response = await axios.get("/api/mainreport/hospitals");
        if (response.data.data && response.data.data.items) {
          // 'data.items' 필드를 확인
          setHospitalOptions(response.data.data.items); // 'data.items'를 사용하여 상태 설정
        } else {
          console.error("병원 목록이 반환되지 않았습니다.");
        }
      } catch (error) {
        console.error("병원 목록을 불러오는 중 오류 발생:", error);
      }
    };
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
    let hospitals = hospitalOptions;

    // Role 6: hospital_name_ids에 포함된 병원만 표시
    if (loginUser?.role === 6 && loginUser?.hospital_name_ids) {
      const hospitalIds = Array.isArray(loginUser.hospital_name_ids)
        ? loginUser.hospital_name_ids
        : loginUser.hospital_name_ids.split(',').map(id => parseInt(id.trim()));

      hospitals = hospitals.filter((hospital) =>
        hospitalIds.includes(hospital.id)
      );
    }

    // 검색어 필터링
    return hospitals.filter((hospital) =>
      hospital.name.toLowerCase().includes(searchTerm.toLowerCase())
    );
  }, [hospitalOptions, searchTerm, loginUser]);

  const handleDropdownClick = useCallback(() => {
    setIsDropdownOpen(!isDropdownOpen);
  }, [isDropdownOpen]);

  // const handleOptionClick = async (hospital) => {
  //   // 병원이 기존 선택값과 같다면 아무것도 하지 않음
  //   if (hospital.id === selectedHospital) {
  //     setIsDropdownOpen(false);
  //     return;
  //   }

  //   setSelectedHospital(hospital.id);
  //   setIsDropdownOpen(false);
  //   setHospital_name(hospital.name || "병원을 선택해주세요.");

  //   setSelectedCohort(null);
  //   setMain_media([]);
  //   setSub_media([]);
  //   setCustomDateRange({ startDate: null, endDate: null });
  //   setDateSelectionMode(null);

  //   if (hospital.id) {
  //     // 병원 저장된 기수,매체 가져오기
  //     try {
  //       const res = await axios.get(
  //         `/api/revenue/hospital/info/${hospital.id}`
  //       );
  //       const { cohort, main_media, sub_media } = res.data || {};

  //       setSelectedCohort(cohort ?? null);
  //       setMain_media(main_media ? main_media : []);
  //       setSub_media(sub_media ? sub_media : []);
  //     } catch (error) {
  //       console.error("병원 정보를 불러오는 중 오류 발생:", error);
  //     }

  //     // 병원이 선택되었을 때 기수(cohort) 목록 가져오기
  //     try {
  //       const cohortRes = await axios.get("/api/revenue/cohort/by-hospital", {
  //         params: { hospital_name_id: hospital.id },
  //       });

  //       // API 응답에서 items로 감싸져 있는 경우 처리 필요
  //       setCohortList(cohortRes.data || []);
  //       console.log(cohortRes.data);
  //     } catch (error) {
  //       console.error("기수 목록을 불러오는 중 오류 발생:", error);
  //       setCohortList([]); // 오류 시 빈 배열로 설정
  //     }
  //   } else {
  //     // 병원이 null 선택되면 cohort도 초기화
  //     setCohortList([]);
  //   }
  // };

  //////////////////////////////////////////////////

  useEffect(() => {
    const fetchHospitalData = async () => {
      // console.log("=== HospitalFilter useEffect 실행 ===");
      // console.log("selectedHospital:", selectedHospital);
      // console.log("hospitalOptions:", hospitalOptions);
      // console.log("loginUser:", loginUser);

      // "전체"가 선택된 경우 아무것도 하지 않음
      if (selectedHospital === "전체") {
        // console.log(">>> 전체 병원 선택됨 - 처리 스킵");
        setCohortList([]);
        return;
      }

      if (!selectedHospital || typeof selectedHospital !== 'number') {
        // console.log(">>> 병원이 선택되지 않음 또는 유효하지 않음");
        setCohortList([]);
        return;
      }

      // 병원 이름 설정
      if (hospitalOptions.length > 0) {
        const hospital = hospitalOptions.find((h) => h.id === selectedHospital);
        // console.log(">>> 찾은 병원:", hospital);
        if (hospital) {
          // console.log(">>> 병원 이름 설정:", hospital.name);
          setName(hospital.name);
        }
      }

      try {
        // 병원 저장된 기수, 매체 가져오기
        // console.log(">>> 병원 정보 API 호출:", selectedHospital);
        const res = await axios.get(
          `/api/mainreport/hospital/info/${selectedHospital}`
        );
        // console.log(">>> 병원 정보 응답:", res.data);
        const { cohort, main_media, sub_media } = res.data || {};

        setSelectedCohort(cohort ?? null);
        setMain_media(main_media ? main_media : []);
        setSub_media(sub_media ? sub_media : []);
      } catch (error) {
        console.error("병원 정보를 불러오는 중 오류 발생:", error);
      }

      let cohortListData = [];
      try {
        // 병원 선택 시 기수 목록 가져오기
        // console.log(">>> 기수 목록 API 호출:", selectedHospital);
        const cohortRes = await axios.get("/api/mainreport/cohort/by-hospital", {
          params: { hospital_name_id: selectedHospital },
        });
        // console.log(">>> 기수 목록 응답:", cohortRes.data);

        cohortListData = cohortRes.data || [];
        setCohortList(cohortListData);
      } catch (error) {
        console.error("기수 목록을 불러오는 중 오류 발생:", error);
        setCohortList([]);
      }

      // role 5 또는 6인 경우, 가장 최근 기수의 날짜 범위를 자동 설정
      if ((loginUser?.role === 5 || loginUser?.role === 6) && cohortListData.length > 0) {
        const latestCohort = cohortListData[0]; // 첫 번째가 가장 최근 기수라고 가정
        // console.log(">>> Role 5 or 6: 최근 기수 자동 선택:", latestCohort);
        if (latestCohort && latestCohort.start_date && latestCohort.end_date) {
          setCustomDateRange({
            startDate: latestCohort.start_date,
            endDate: latestCohort.end_date,
          });
          setDateSelectionMode("cohort");
          // console.log(">>> 날짜 범위 자동 설정:", latestCohort.start_date, "~", latestCohort.end_date);
        }
      }

      // console.log("====================================");
    };

    fetchHospitalData();
  }, [selectedHospital, hospitalOptions, loginUser, setName, setCohortList, setSelectedCohort, setMain_media, setSub_media, setCustomDateRange, setDateSelectionMode]); // ← selectedHospital이 바뀔 때마다 실행

  const handleOptionClick = useCallback((hospital) => {
    if (hospital.id === selectedHospital) {
      setIsDropdownOpen(false);
      return;
    }

    setIsDropdownOpen(false);
    setSearchTerm("");
    setName(hospital.name || "병원을 선택해주세요.");

    setSelectedHospital(hospital.id); // 여기까지만 하면 useEffect가 나머지 다 처리
    setSelectedCohort(null);
    setMain_media([]);
    setSub_media([]);
    setCustomDateRange({ startDate: null, endDate: null });
    setDateSelectionMode(null);
  }, [selectedHospital, setName, setSelectedHospital, setSelectedCohort, setMain_media, setSub_media, setCustomDateRange, setDateSelectionMode]);

  //////////////////////////////////////////////////
  const getHospitalName = useMemo(() => {
    if (selectedHospital === "전체") {
      return "전체";
    }
    if (hospitalOptions.length > 0 && selectedHospital) {
      const hospital = hospitalOptions.find((h) => h.id === selectedHospital);
      return hospital ? hospital.name : "병원을 선택해주세요.";
    }
    return "병원을 선택해주세요.";
  }, [hospitalOptions, selectedHospital]);

  return (
    <div className="hospital-filter" ref={dropdownRef}>
      <div
        className={`hospital-custom-select ${
          loginUser?.role === 5 ? "disabled" : ""
        }`}
        onClick={
          loginUser?.role === 5
            ? undefined
            : handleDropdownClick
        }
      >
        {getHospitalName}
        {loginUser?.role !== 5 && (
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
          {/* Role 6이 아닐 때만 "전체" 옵션 표시 */}
          {loginUser?.role !== 6 && (
            <li
              key="all-hospitals"
              onClick={() =>
                handleOptionClick({ id: "전체", name: "전체" })
              }
              className={`option-item ${
                selectedHospital === "전체" ? "selected" : ""
              }`}
            >
              전체
            </li>
          )}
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
