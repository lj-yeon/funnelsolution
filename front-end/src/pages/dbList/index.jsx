// 1. React 및 React 내장 훅 (가장 먼저 로드)
import React, { useEffect, useState, useCallback, useMemo } from "react";

// 2. React Router 등 React 생태계 라이브러리
import { useLocation } from "react-router-dom";

// 3. 외부 라이브러리 (번들 크기가 큰 순서)
import axios from "axios";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faTrash, faRotateLeft } from "@fortawesome/free-solid-svg-icons";

// 4. 내부 컴포넌트 (상위 → 하위 순서)
import FilterComponent from "./components/FilterComponent";
import AccordionComponent from "./components/AccordionComponent";
import StatCard from "./components/StatCard";
import DeleteButton from "./components/DeleteButton";
import DuplicateModal from "./components/DuplicateModal";
import ExcelTemp from "./components/ExcelTemp";
import DeleteBox from "./components/DeleteBox";
import Spinner from "../../components/Spinner";
import { getCompanyColor } from "./constants";

// 5. CSS 파일 (마지막에 로드하여 스타일 적용)
import "./index.css";

// 고객 데이터 페이지 - DB 리스트 관리
const CustomerDbPage = React.memo(({ get_status, loginUser }) => {
  // 1. Props 구조분해 (이미 완료)
  // 2. State 선언 (useState, useReducer)
  const [datePickerStatus, setDatePickerStatus] = useState(false);
  const [isMediaSliderOpen, setIsMediaSliderOpen] = useState(false);
  const [isMobile, setIsMobile] = useState(window.innerWidth <= 768);

  const [customer_db, setCustomer_db] = useState([]);
  const [excelCustomer_db] = useState([]);

  const [editState, setEditState] = useState({});
  // 중복 모달 상태 관리
  const [isDuplicateModal, setIsDuplicateModal] = useState(false);
  const [isDuplicateValue, setIsDuplicateValue] = useState("");
  // 삭제 모달 상태 관리
  const [activeTrashTab, setActiveTrashTab] = useState(3); // 3: 허수휴지통, 0: 중복휴지통
  const [showDeleteBox, setShowDeleteBox] = useState(false); // 모달 표시 여부
  const [deleteBoxMessage, setDeleteBoxMessage] = useState(""); // 모달 메시지
  const [pendingStatus, setPendingStatus] = useState(null); // 확인 중인 상태

  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [currentPage, setCurrentPage] = useState(1); // 현재 페이지
  const [totalPages, setTotalPages] = useState(1); // 전체 페이지 수
  const [totalCounts, setTotalCounts] = useState([]); // 전체 페이지 수
  const [filteredTotalCount, setFilteredTotalCount] = useState(0); // 필터링된 데이터의 실제 개수
  const limit = 10; // 한 페이지에 보여줄 데이터 수
  const [recentSettings, setRecentSettings] = useState([]);
  const [checkedCompanies, setCheckedCompanies] = useState(""); // 체크된 회사 목록
  const [companyOptions, setCompanyOptions] = useState([]); // 회사 필터 옵션
  // 날짜 관련
  const [customDateRange, setCustomDateRange] = useState({
    startDate: new Date(),
    endDate: new Date(),
  });
  // 병원 관련
  const [selectedHospital, setSelectedHospital] = useState(undefined); // 초기 상태를 undefined로 설정
  const [hospital_name, sethospital_name] = useState(undefined); // 초기 상태를 undefined로 설정
  const [hospitalOptions, setHospitalOptions] = useState([]); // get 으로 받은 병원들의 데이터

  // 회사 필터 상태 --------------------------------------------
  const [isCompanyDropdownOpen, setIsCompanyDropdownOpen] = useState(false); // 회사 필터 열림/닫힘 상태
  const [newCompany, setNewCompany] = useState("");
  // 아코디언에서 보내는 요청인 경우
  const [accordionComponent, setAccordionComponent] = useState(null);
  // 메트릭스 데이터 (비활성화됨)
  // const [metricData, setMetricData] = useState({ conversionRates: [] });

  const closeCompanyDropdown = useCallback(() => {
    if (isCompanyDropdownOpen) {
      setIsCompanyDropdownOpen(false);
    }
  }, [isCompanyDropdownOpen]);

  // urlCodeTitleID 별 필터 (아코디언의 버튼 클릭 시)
  const [urlCodeId, setUrlCodeId] = useState(""); // "" 추가했음 1월 20일

  // filters 상태를 CustomerDbPage에서 관리
  const [filters, setFilters] = useState({
    url_code: "",
  });

  // 3. Hooks (Router, 커스텀 훅)
  const location = useLocation(); // location 객체를 사용하여 경로 접근

  // 4. 최적화된 함수들
  const duplicateModalHandler = useCallback((value) => {
    setIsDuplicateValue(value);
    setIsDuplicateModal(!isDuplicateModal);
  }, [isDuplicateModal]);

  // 디바운스된 필터 상태 관리
  const [debouncedFilters, setDebouncedFilters] = useState(filters);

  // 필터 변경 디바운싱 (500ms)
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedFilters(filters);
    }, 300);

    return () => clearTimeout(timer);
  }, [filters]);

  // 주요 데이터 요청 useEffect - 디바운스된 필터만 사용
  useEffect(() => {
    const controller = new AbortController();

    // 필수 파라미터 검증 - role 5, 6인 경우 병원만으로도 조회 가능
    const isRoleUserWithHospital = (loginUser?.role === 5 || loginUser?.role === 6) && selectedHospital;
    if (!checkedCompanies && !newCompany && !isRoleUserWithHospital) {
      setLoading(false);
      return;
    }

    const fetchAllData = async () => {
      try {
        setLoading(true);

        // 로딩 성능 최적화: 우선순위에 따른 요청 처리
        // 1. 메인 데이터 먼저 로드 (사용자가 가장 빨리 봐야 하는 데이터)
        await fetchData(debouncedFilters, controller);

        // 2. 메트릭 데이터는 백그라운드에서 로드 (비활성화됨)
        /*
        if (currentPage === 1 && checkedCompanies !== "") {
          // 메트릭 데이터는 메인 렌더링을 차단하지 않도록 별도 처리
          metricsData(controller).catch(error => {
            if (!controller.signal.aborted) {
              console.error("메트릭 데이터 로드 오류:", error);
            }
          });
        }
        */
      } catch (error) {
        if (!controller.signal.aborted) {
          console.error("데이터 요청 오류:", error);
        }
      }
    };

    fetchAllData();

    return () => {
      controller.abort();
    };
  }, [
    currentPage,
    debouncedFilters,
    checkedCompanies,
    customDateRange.startDate,
    customDateRange.endDate,
    urlCodeId,
    newCompany,
    loginUser,
    selectedHospital,
    activeTrashTab,
  ]);

  useEffect(() => {
    if (urlCodeId) {
      setNewCompany(""); // urlCodeId가 변경되면 newCompany를 초기화
    }
  }, [urlCodeId]);

  // role이 5 또는 6일 때 자동으로 사용자 병원으로 필터링 (초기화 시에만)
  useEffect(() => {
    if (loginUser?.role === 5 && loginUser?.hospital_name_id) {
      setSelectedHospital(loginUser.hospital_name_id);
      // 필터 상태만 업데이트 (즉시 요청하지 않음)
      setFilters(prev => ({
        ...prev,
        hospital_name: loginUser.hospital_name || "",
        selected_hospital_id: loginUser.hospital_name_id,
      }));
    } else if (loginUser?.role === 6 && loginUser?.hospital_name_ids) {
      // Role 6: "all" (전체 병원)을 기본값으로 설정
      setSelectedHospital("all");
      setFilters(prev => ({
        ...prev,
        selected_hospital_id: "all",
      }));
    }
  }, [loginUser?.role, loginUser?.hospital_name_id, loginUser?.hospital_name_ids]); // 필요한 값만 의존성에 포함

  // newCompany가 변경되면 urlCodeId를 빈 문자열로 설정
  useEffect(() => {
    if (newCompany) {
      setUrlCodeId(""); // newCompany가 변경되면 urlCodeId를 초기화
    }
  }, [newCompany]);

  // 모바일 상태 감지 resize 핸들러
  useEffect(() => {
    const handleResize = () => {
      setIsMobile(window.innerWidth <= 768);
    };

    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  const adjustDateForKST = useCallback((date) => {
    const localDate = new Date(date);
    localDate.setHours(localDate.getHours() + 9);
    return localDate.toISOString();
  }, []);

  // 엑셀 데이터 받는 코드
  const excelFetchData = async (filters = {}) => {
    const startDate = adjustDateForKST(customDateRange.startDate);
    const endDate = adjustDateForKST(customDateRange.endDate);

    try {
      const response = await axios.post("/api/dbList/excel", {
        data_status: get_status === 0 ? activeTrashTab : get_status,
        advertising_company_ids: checkedCompanies,
        newCompany: newCompany && newCompany,
        startDate: startDate,
        endDate: endDate,
        url_code_setting_id: urlCodeId,
        accordionComponent: accordionComponent !== null && accordionComponent,
        ...filters,
      });
      return response.data.data; // 데이터를 직접 반환
    } catch (error) {
      const errorMessage = error.response?.data?.msg || "데이터를 불러오는 중 오류가 발생했습니다.";
      setError(errorMessage);
      setLoading(false);
      console.error("Error fetching data:", error);
      return []; // 에러 시 빈 배열 반환
    }
  };




  const fetchData = async (filters = {}, controller) => {
    const startDate = adjustDateForKST(customDateRange.startDate);
    const endDate = adjustDateForKST(customDateRange.endDate);

    // Role 6일 때 "all" 선택 시 모든 병원 ID 전달
    let hospitalParam = filters.selected_hospital_id || selectedHospital;

    if (loginUser?.role === 6 && hospitalParam === "all" && loginUser?.hospital_name_ids) {
      const hospitalIds = Array.isArray(loginUser.hospital_name_ids)
        ? loginUser.hospital_name_ids
        : loginUser.hospital_name_ids.split(',').map(id => parseInt(id.trim()));
      hospitalParam = hospitalIds.join(',');
    }

    try {
      const requestData = {
        ...filters, // filters를 먼저 스프레드
        data_status: get_status === 0 ? activeTrashTab : get_status,
        page: currentPage,
        limit,
        advertising_company_ids: checkedCompanies,
        newCompany: newCompany && newCompany,
        startDate: startDate,
        endDate: endDate,
        url_code_setting_id: urlCodeId,
        accordionComponent: accordionComponent !== null && accordionComponent,
        selected_hospital_id: hospitalParam, // hospitalParam으로 덮어쓰기
        hospital_name: filters.hospital_name,
      };

      const response = await axios.post("/api/dbList/search", requestData, {
        signal: controller?.signal,
      });

      // 백엔드 응답 구조에 맞게 수정 (response.data.data 구조)
      if (response.data?.success) {
        const totalData = response.data.data?.total || { totalCount: 0, countsByCompany: [] };
        const customer_dbData = response.data.data?.customers || []; // 백엔드 응답 필드명과 일치
        const recentSettingsData = response.data.data?.recentSettings || [];

        // totalCounts는 항상 업데이트 (병원 변경 시에도 stat-card가 업데이트되도록)
        setTotalCounts(totalData);
        // 필터링된 데이터의 실제 개수는 항상 업데이트
        setFilteredTotalCount(totalData.totalCount);
        setTotalPages(Math.ceil(totalData.totalCount / limit));
        setRecentSettings(recentSettingsData);

        if (accordionComponent !== 1) {
          setUrlCodeId("");
        }

        if (totalData.totalCount > 0) {
          setCustomer_db(
            customer_dbData.map((customer) => ({
              ...customer,
              isSelected: false,
            }))
          );

          const initialState = {};
          customer_dbData.forEach((item) => {
            initialState[item.id] = false;
          });
          setEditState(initialState);
        } else {
          setCustomer_db([]);
          setTotalPages(1);
        }
      } else {
        console.error("API 응답 오류:", response.data?.msg || "알 수 없는 오류");
        setError(response.data?.msg || "데이터를 불러오는 중 오류가 발생했습니다.");
      }
    } catch (error) {
      if (axios.isCancel(error)) {
        console.log("요청이 취소되었습니다.");
        return;
      }

      const errorMessage = error.response?.data?.msg || "데이터를 불러오는 중 오류가 발생했습니다.";
      setError(errorMessage);
      console.error("데이터 요청 오류:", error);
    } finally {
      setLoading(false);
    }
  };

  // 메트릭스 데이터 함수 (비활성화됨)
  /*
  const metricsData = async () => {
    // 날짜 조정 예시 사용

    const startDate = adjustDateForKST(customDateRange.startDate);
    const endDate = adjustDateForKST(customDateRange.endDate);

    if (checkedCompanies !== "") {
      try {
        const response = await axios.post("/api/dbList/metrics", {
          startDate: startDate, // 날짜 필터 변환된 형식
          endDate: endDate, // 날짜 필터 변환된 형식
        });
        setMetricData(response.data); // 데이터 설정
      } catch (error) {
        const errorMessage = error.response?.data?.msg || "메트릭 데이터를 불러오는 중 오류가 발생했습니다.";
        setError(errorMessage);
        console.error("Error fetching data:", error);
      }
    }
  };
  */

  const dataFilterClean = () => {
    setNewCompany(""); // 회사 필드 초기화
    if (accordionComponent !== 1) {
      setUrlCodeId("");
    }
  };

  const handleApplyFilters = () => {
    fetchData(filters); // filters 파라미터 전달
  };

  const handleFilterChange = useCallback((newFilters) => {
    setFilters(newFilters);
  }, []);

  const handleCheckboxChange = useCallback((index) => {
    setCustomer_db((prevCustomer_db) =>
      prevCustomer_db.map((customer, i) =>
        i === index
          ? { ...customer, isSelected: !customer.isSelected }
          : customer
      )
    );
  }, []);

  const handleEdit = useCallback((id) => {
    setEditState((prev) => ({ ...prev, [id]: true }));
  }, []);

  const handleInputChange = useCallback((index, field, value) => {
    setCustomer_db((prevCustomer_db) =>
      prevCustomer_db.map((customer, i) =>
        i === index ? { ...customer, [field]: value } : customer
      )
    );
  }, []);

  const handleSubmit = useCallback(async (index) => {
    const customer = customer_db[index];
    try {
      const response = await axios.put(
        `/api/dbList/${customer.id}`,
        customer
      );
      if (response.data.success) {
        setEditState((prev) => ({ ...prev, [customer.id]: false }));
      } else {
        setError(response.data.msg || "데이터 수정에 실패했습니다.");
      }
    } catch (error) {
      const errorMessage = error.response?.data?.msg || "데이터 수정 중 오류가 발생했습니다.";
      setError(errorMessage);
      console.error("Error submitting data:", error);
    }
  }, [customer_db]);
  // 영구 삭제 하면 안됨 put 으로 수정 예정
  const handlePermanentDelete = async () => {
    if (selectedCustomerIds.length > 0) {
      try {
        const response = await axios.delete(`/api/dbList/delete`, {
          data: { ids: selectedCustomerIds },
        });
        alert("선택한 데이터가 영구적으로 삭제되었습니다.");
        await fetchData();
      } catch (error) {
        const errorMessage = error.response?.data?.msg || "영구 삭제 중 오류가 발생했습니다.";
        alert(errorMessage);
        console.error("Error during permanent deletion:", error);
      }
    } else {
      alert("삭제할 데이터를 선택하세요.");
    }
  };
  // 삭제 및 복원 함수 ---------------
  const handleUpdateStatus = async (status) => {
    if (selectedCustomerIds.length === 0) {
      alert("처리할 데이터를 선택하세요.");
      return;
    }

    // 상태별 메시지 정의
    const statusMessage =
      status === 0
        ? "현재 선택한 DB를 중복 휴지통으로 이동하시겠습니까?"
        : status === 1
          ? "현재 선택한 DB를 복원하시겠습니까?"
          : status === 2
            ? "현재 선택한 DB를 정말 삭제하시겠습니까?"
            : status === 3
              ? "현재 선택한 DB를 허수 휴지통으로 이동하시겠습니까?"
              : "알 수 없는 작업입니다.";

    // 모달 띄우기
    setDeleteBoxMessage(statusMessage);
    setPendingStatus(status);
    setShowDeleteBox(true);
  };

  const confirmUpdateStatus = async () => {
    try {
      const response = await axios.patch(`/api/dbList/update-status`, {
        ids: selectedCustomerIds,
        data_status: pendingStatus,
      });

      if (response.data.success) {
        // 성공 메시지 표시
        alert(response.data.msg || "처리가 완료되었습니다.");

        // 데이터 새로고침
        await fetchData(filters);

        // 선택된 체크박스 초기화 (fetchData 후에 실행)
        setCustomer_db(prevData =>
          prevData.map(customer => ({ ...customer, isSelected: false }))
        );
      }
    } catch (error) {
      const errorMessage = error.response?.data?.msg ||
        (pendingStatus === 2
          ? "선택한 데이터 삭제 중 오류가 발생했습니다."
          : pendingStatus === 3
            ? "허수 휴지통 이동 중 오류가 발생했습니다."
            : pendingStatus === 0
              ? "중복 휴지통 이동 중 오류가 발생했습니다."
              : "선택한 데이터 복원 중 오류가 발생했습니다.");
      alert(errorMessage);
      console.error("Error updating status:", error);
    } finally {
      setShowDeleteBox(false); // 모달 닫기
      setPendingStatus(null); // 상태 초기화
    }
  };
  const cancelDeleteBox = () => {
    setShowDeleteBox(false);
    setPendingStatus(null);
  };

  // 삭제 및 복원 함수
  const handlePageChange = useCallback((page) => {
    if (page >= 1 && page <= totalPages) {
      setCurrentPage(page);
    }
  }, [totalPages]);

  // 현재 페이지 초기화
  useEffect(() => {
    setCurrentPage(1);
  }, [checkedCompanies, urlCodeId, selectedHospital, newCompany, activeTrashTab]);

  useEffect(() => {
    setCustomer_db(prev => prev.map(c => ({ ...c, isSelected: false })));
  }, [activeTrashTab]);

  useEffect(() => {
    setCustomDateRange({
      startDate: new Date(),
      endDate: new Date(),
    });
  }, [location.pathname]);

  // 오늘 날짜 확인 함수 (한국 표준시 기준)
  const isToday = useCallback((dateString) => {
    // 한국 표준시(KST)를 고려하여 현재 날짜 가져오기
    const now = new Date();
    const koreaNow = new Date(now.getTime() + 9 * 60 * 60 * 1000); // UTC+9
    const today = koreaNow.toISOString().split("T")[0]; // 오늘 날짜 "YYYY-MM-DD" 형식으로 변환

    // 입력된 날짜를 "YYYY-MM-DD"로 변환
    const inputDate = new Date(dateString).toISOString().split("T")[0];

    // 날짜 비교
    return today === inputDate;
  }, []);
  // 전환률 기준 빨간점 표시 여부 확인 (비활성화됨)
  /*
  const shouldShowRedDot = useCallback((customer, metricData) => {
    const matchingMetric = metricData?.conversionRates?.find(
      (metric) => metric.ad_number === customer.ad_number
    );

    return (
      matchingMetric &&
      parseFloat(customer.conversionRate) <=
      (parseFloat(matchingMetric.conversionRate) * 60) / 100
    );
  }, []);
  */

  // 최적화된 계산 값들
  const companiesArray = useMemo(() => {
    return typeof checkedCompanies === "string"
      ? checkedCompanies.split(",").map((id) => parseInt(id))
      : Array.isArray(checkedCompanies)
        ? checkedCompanies
        : [];
  }, [checkedCompanies]);

  // 페이지네이션 버튼 배열
  const pageButtons = useMemo(() => {
    return Array.from({ length: totalPages }, (_, index) => index + 1)
      .slice(
        (Math.ceil(currentPage / 10) - 1) * 10,
        Math.ceil(currentPage / 10) * 10
      );
  }, [totalPages, currentPage]);

  // 선택된 고객 ID 배열
  const selectedCustomerIds = useMemo(() => {
    return customer_db
      .filter((customer) => customer.isSelected)
      .map((customer) => customer.id);
  }, [customer_db]);


  //지점리스트에서 가져오는 것 - 필터 상태만 업데이트
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const id = params.get("hospitalId");
    const name = params.get("hospitalName");

    if (!id) return;
    setSelectedHospital(Number(id));
    // 즉시 요청하지 않고 필터 상태만 업데이트
    setFilters(prev => ({
      ...prev,
      hospital_name: name,
      selected_hospital_id: Number(id),
    }));
  }, [location.search]);

  return (
    <div className="DataContainer container">
      {loading && <Spinner />}
      <FilterComponent
        loginUser={loginUser}
        onFilterChange={handleFilterChange}
        handleApplyFilters={handleApplyFilters}
        checkedCompanies={checkedCompanies}
        setCheckedCompanies={setCheckedCompanies}
        companyOptions={companyOptions}
        setCompanyOptions={setCompanyOptions}
        // 매체 검색 드롭다운 설정
        isCompanyDropdownOpen={isCompanyDropdownOpen}
        setIsCompanyDropdownOpen={setIsCompanyDropdownOpen}
        closeCompanyDropdown={closeCompanyDropdown}
        customDateRange={customDateRange}
        setCustomDateRange={setCustomDateRange}
        hospitalOptions={hospitalOptions}
        setHospitalOptions={setHospitalOptions}
        selectedHospital={selectedHospital}
        setSelectedHospital={setSelectedHospital}
        hospital_name={hospital_name}
        sethospital_name={sethospital_name}

        // 데이터 픽커 상태
        datePickerStatus={datePickerStatus}
        setDatePickerStatus={setDatePickerStatus}
        // 아코디언상태
        setAccordionComponent={setAccordionComponent}
        get_status={get_status}
        handleUpdateStatus={handleUpdateStatus} // 삭제버튼
      />

      {/* 최근 설정 카드 */}
      {get_status === 1 && (
        <div className="itdependson" onClick={closeCompanyDropdown}>
          <div
            className="userSetCompany cardMarginAdded"
            style={{ position: "relative" }}
          >
            <StatCard
              key={`total-${selectedHospital}-${totalCounts?.totalCount || 0}`}
              dataFilterClean={dataFilterClean}
              label="DB 전체"
              value={
                totalCounts && totalCounts.totalCount !== undefined
                  ? totalCounts.totalCount
                  : 0
              }
            />

            {/* 알람 배지 (비활성화됨) */}
            {/*
            {metricData && metricData.isPeriodBelowThreshold && (
              <div className="alert-badge">!</div>
            )}
            */}
          </div>

          {/* 매체별 갯수 및 리스트 */}
          <div className="cardAllSetBox">
            <div className="cardAllSet" style={{ width: `${companiesArray.length * (isMobile ? 100 : 150)}px` }}>
              {companiesArray
                .map((companyId) => {
                  // companyOptions에서 companyId와 일치하는 매체 찾기
                  const company = companyOptions.find(
                    (company) => company.id === companyId
                  );

                  if (company) {
                    // totalCounts가 정의되어 있는지 확인
                    const countData =
                      totalCounts && totalCounts.countsByCompany
                        ? totalCounts.countsByCompany.find(
                          (count) =>
                            count.advertising_company_id === company.id
                        )
                        : null;

                    // countData가 있는 경우, value를 count로 설정하고 없으면 "0"으로 설정
                    const value = countData ? countData.count : 0;

                    return {
                      company,
                      value,
                    };
                  }
                  return null;
                })
                .filter(item => item !== null)
                .sort((a, b) => b.value - a.value) // 숫자 높은 순으로 정렬
                .map((item, index) => (
                  <StatCard
                    key={`company-${item.company.id}-${selectedHospital}-${item.value}`}
                    id={item.company.id}
                    label={item.company.name}
                    value={item.value}
                    newCompany={newCompany}
                    setNewCompany={setNewCompany}
                    color={getCompanyColor(item.company.name, index)}
                  />
                ))}
            </div>
          </div>
         
        </div>
      )}


      {/* 선택된 매체 광고 - 필터 하단에 배치 */}
      {get_status === 1 && (
        <div className="media-section" onClick={closeCompanyDropdown}>
          <div
            className="media-section-header"
            onClick={(e) => {
              e.stopPropagation();
              setIsMediaSliderOpen(!isMediaSliderOpen);
            }}
          >
            <h3>선택된 매체 광고</h3>
            <span className="toggle-icon">
              {isMediaSliderOpen ? '▲' : '▼'}
            </span>
          </div>
          {isMediaSliderOpen && (
            <AccordionComponent
              recentSettings={recentSettings}
              setUrlCodeId={setUrlCodeId}
              urlCodeId={urlCodeId}
              newCompany={newCompany}
              setAccordionComponent={setAccordionComponent}
            />
          )}
        </div>
      )}

      {/* 휴지통 탭 */}
      {get_status === 0 && (
        <div className="trash-tab-container">
          <button
            className={`trash-tab${activeTrashTab === 3 ? ' active' : ''}`}
            onClick={() => { setActiveTrashTab(3); setCurrentPage(1); }}
          >
            허수 휴지통
          </button>
          <button
            className={`trash-tab${activeTrashTab === 0 ? ' active' : ''}`}
            onClick={() => { setActiveTrashTab(0); setCurrentPage(1); }}
          >
            중복 휴지통
          </button>
        </div>
      )}

      {/* 엑셀 버튼은 항상 표시 */}
      <div className="action-buttons" onClick={closeCompanyDropdown}>
        <ExcelTemp
          filters={filters}
          excelCustomer_db={excelCustomer_db}
          excelFetchData={excelFetchData}
        />

        {/* 삭제 버튼과 영구삭제 버튼은 조건부 */}
        {get_status === 1 && loginUser?.role !== 6 && (
          <DeleteButton handleUpdateStatus={handleUpdateStatus} />
        )}

        {/* 휴지통 모드 버튼 */}
        {get_status === 0 && (
          <>
            <button
              className="trash-delete-button"
              onClick={() => handleUpdateStatus(2)}
            >
              <FontAwesomeIcon icon={faTrash} />
              <span>DB 삭제</span>
            </button>
            <button
              className="trash-restore-button"
              onClick={() => handleUpdateStatus(1)}
            >
              <FontAwesomeIcon icon={faRotateLeft} />
              <span>DB 복원</span>
            </button>
            {activeTrashTab === 3 && (
              <button
                className="trash-move-button"
                onClick={() => handleUpdateStatus(0)}
              >
                <span>중복 휴지통으로 이동</span>
              </button>
            )}
            {activeTrashTab === 0 && (
              <button
                className="trash-move-button"
                onClick={() => handleUpdateStatus(3)}
              >
                <span>허수 휴지통으로 이동</span>
              </button>
            )}
          </>
        )}
      </div>

      {/* 테이블 wrapper - 모바일에서 스크롤 */}
      <div className="table-wrapper">
        <table className="customer-table" onClick={closeCompanyDropdown}>
          <thead>
            <tr>
              {loginUser?.role !== 6 && (
                <th style={{ width: "4%", textAlign: "center" }}>
                  선택
                </th>
              )}

              <th style={{ width: loginUser?.role === 6 ? "10%" : "4%" ,textAlign: "center"}}>No</th>
              <th style={{ width: "5%" }}>분배여부</th>
              <th style={{ width: "7%" }}>병원명</th>
              <th style={{ width: "5%" }}>매체</th>
              <th style={{ width: "10%" }}>광고 제목</th>
              <th style={{ width: "9%" }}>이벤트명</th>
              <th style={{ width: "7%" }}>설문</th>
              <th style={{ width: "5%" }}>이름</th>
              <th style={{ width: "8%" }}>번호</th>
              <th style={{ width: "7%" }}>ip</th>
              <th style={{ width: loginUser?.role === 6 ? "15%" : "11%" }}>일자</th>
              {loginUser?.role !== 6 && (
                <th style={{ width: "4%", textAlign: "center" }}>상태</th>
              )}
            </tr>
          </thead>
        {/* 데이터 뿌려주는 부분 */}
        <tbody>
          {totalPages === 0 ? (
            <tr>
              <td colSpan={loginUser?.role === 6 ? "10" : "12"}>아직 데이터가 없습니다.</td>
            </tr>
          ) : (
            customer_db.map((customer, index) => (
              <tr
                key={customer.id}
                className={customer.isSelected ? "selected" : ""}
              >
                {loginUser?.role !== 6 && (
                  <td>
                    <input
                      type="checkbox"
                      checked={customer.isSelected}
                      onChange={() => handleCheckboxChange(index)}
                      style={{ textAlign: "center" }}
                    />
                  </td>
                )}
                <td style={{ textAlign: "center" }}>
                  {filteredTotalCount - (currentPage - 1) * limit - index}
                  {customer.date &&
                    get_status === 1 &&
                    isToday(customer.date) && (
                      <span
                        className="newData"
                        style={loginUser?.role === 6 ? { left: "25%" } : {}}
                      >
                        new
                      </span>
                    )}
                </td>
                <td style={{ textAlign: "center" }}>
                  <input
                    type="text"
                    value={
                      customer.dividend_status ? customer.dividend_status : "N"
                    }
                    onChange={(e) =>
                      handleInputChange(
                        index,
                        "dividend_status",
                        e.target.value
                      )
                    }
                    disabled={true}
                  />
                </td>
                <td>
                  <input
                    type="text"
                    value={
                      filters.selected_hospital_id === 3034
                        ? customer.customer_option
                        : customer.hospital_name
                    }
                    onChange={(e) =>
                      handleInputChange(
                        index,
                        filters.selected_hospital_id === 3034
                          ? "customer_option"
                          : "hospital_name",
                        e.target.value
                      )
                    }
                    disabled={true}
                  />
                </td>
                <td>
                  <input
                    type="text"
                    value={customer.advertising_company}
                    onChange={(e) =>
                      handleInputChange(
                        index,
                        "advertising_company",
                        e.target.value
                      )
                    }
                    disabled={true}
                  />
                </td>
                <td style={{ position: "relative" }}>
                  <input
                    type="text"
                    className="ad-title-input"
                    value={customer.ad_title}
                    onChange={(e) =>
                      handleInputChange(index, "ad_title", e.target.value)
                    }
                    disabled={true}
                  />

                  {/* 붉은 점 표시 (비활성화됨) */}
                  {/*
                  {shouldShowRedDot(customer, metricData) && (
                    <span className="circleRedAlert"></span>
                  )}
                  */}
                </td>

                <td>
                  <input
                    type="text"
                    value={customer.event_name}
                    onChange={(e) =>
                      handleInputChange(index, "event_name", e.target.value)
                    }
                    disabled={true}
                  />
                </td>
                <td>
                  <input
                    type="text"
                    value={customer.customer_option || ""}
                    onChange={(e) => handleInputChange(index, "customer_option", e.target.value)}
                    disabled={true}
                  />
                </td>
                <td>
                  <input
                    type="text"
                    className="name-input"
                    value={customer.name}
                    onChange={(e) =>
                      handleInputChange(index, "name", e.target.value)
                    }
                    readOnly={!editState[customer.id]}
                  />
                </td>
                <td>
                  <input
                    className="phone-input"
                    style={{
                      color: customer.isDuplicatePhone ? "red" : "inherit",
                    }}
                    type="text"
                    value={customer.phone ? customer.phone.split("T")[0] : ""}
                    onChange={(e) =>
                      handleInputChange(index, "phone", e.target.value)
                    }
                    readOnly={!editState[customer.id]}
                    onClick={() =>
                      !editState[customer.id] &&
                      customer.isDuplicatePhone &&
                      duplicateModalHandler(
                        customer.phone ? customer.phone.split("T")[0] : ""
                      )
                    }
                  />
                </td>
                <td>
                  <input
                    type="text"
                    value={customer.ip}
                    className="ip-input"
                    style={{
                      color: customer.isDuplicateIP ? "red" : "inherit",
                      cursor: customer.isDuplicateIP ? "pointer" : "default",
                    }}
                    readOnly={true}
                    onClick={() =>
                      customer.isDuplicateIP &&
                      duplicateModalHandler(customer.ip)
                    }
                  />
                </td>
                <td>
                  <input
                    type="text"
                    value={customer.date ? customer.date.split(".")[0] : ""}
                    onChange={(e) =>
                      handleInputChange(index, "date", e.target.value)
                    }
                    disabled={true}
                  />
                </td>
                {loginUser?.role !== 6 && (
                  <td style={{ textAlign: "center" }}>
                    {editState[customer.id] ? (
                      <button
                        className="db-list-edit-btn save-mode"
                        onClick={() => handleSubmit(index)}
                      >
                        저장
                      </button>
                    ) : (
                      <button
                        className="db-list-edit-btn"
                        onClick={() => handleEdit(customer.id)}
                      >
                        수정
                      </button>
                    )}
                  </td>
                )}
              </tr>
            ))
          )}
        </tbody>
        {isDuplicateModal && (
          <DuplicateModal
            duplicateModalHandler={duplicateModalHandler}
            isDuplicateValue={isDuplicateValue}
          />
        )}
        {showDeleteBox && (
          <DeleteBox
            message={deleteBoxMessage}
            pendingStatus={pendingStatus}
            onCancel={cancelDeleteBox}
            onConfirm={confirmUpdateStatus}
          />
        )}
        </table>
      </div>

      <div className="pagination">
        {/* 첫 페이지 */}
        <button
          onClick={() => handlePageChange(1)}
          disabled={currentPage === 1}
          className="pagination-btn pagination-btn-icon"
        >
          «
        </button>

        {/* 이전 페이지 */}
        <button
          onClick={() => handlePageChange(currentPage - 1)}
          disabled={currentPage === 1}
          className="pagination-btn pagination-btn-icon"
        >
          ‹
        </button>

        {/* 페이지 번호들 */}
        {pageButtons.map((page) => (
          <button
            key={page}
            onClick={() => handlePageChange(page)}
            className={`pagination-btn pagination-btn-number ${page === currentPage ? "pagination-btn-active" : ""}`}
          >
            {page}
          </button>
        ))}

        {/* 다음 페이지 */}
        <button
          onClick={() => handlePageChange(currentPage + 1)}
          disabled={currentPage === totalPages}
          className="pagination-btn pagination-btn-icon"
        >
          ›
        </button>

        {/* 마지막 페이지 */}
        <button
          onClick={() => handlePageChange(totalPages)}
          disabled={currentPage === totalPages}
          className="pagination-btn pagination-btn-icon"
        >
          »
        </button>
      </div>
    </div>
  );
});

export default CustomerDbPage;