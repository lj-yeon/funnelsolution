// 1. React 및 React 내장 훅 (가장 먼저 로드)
import React, { useEffect, useState, useCallback, useMemo } from "react";

// 2. 외부 라이브러리 (번들 크기가 큰 순서)
import axios from "axios";

// 3. 내부 컴포넌트 (상위 → 하위 순서)
import TitleBox from "../../components/TitleBox";
import Spinner from "../../components/Spinner";
import AlertModal from "../../components/AlertModal";
import PerformanceTable from "./components/PerformanceTable";
import MetricsSelector from "./components/MetricsSelector";
import FilterPanel from "./components/FilterPanel";
import TotalFixBar from "./components/TotalFixBar";
import ExcelDownloadButton from "./components/ExcelDownloadButton";
import CallStatsModal from "./components/CallStatsModal";

// 4. CSS 파일 (마지막에 로드하여 스타일 적용)
import "./performanceReport.css";

const PerformanceReport = () => {
  // 데이터 상태 관리
  const [reportData, setReportData] = useState([]);
  const [totalMetrics, setTotalMetrics] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [isSearched, setIsSearched] = useState(true);

  // 모달 상태 관리
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isHospitalWarningOpen, setIsHospitalWarningOpen] = useState(false);
  const [isCallStatsModalOpen, setIsCallStatsModalOpen] = useState(false);

  // 로컬스토리지에서 설정 로드 (한 번만 실행)
  const savedSettings = useMemo(() => {
    return JSON.parse(
      localStorage.getItem("performanceReportSettings") || "{}"
    );
  }, []);

  // 병원 필터 상태
  const [selectedHospital, setSelectedHospital] = useState(() =>
    savedSettings.selectedHospital || undefined
  );

  // 날짜 관련 상태 (메모이제이션으로 불필요한 객체 재생성 방지)
  const defaultDateRange = useMemo(() => {
    // 저장된 날짜가 있으면 사용, 없으면 기본값
    if (savedSettings.customDateRange) {
      return {
        startDate: new Date(savedSettings.customDateRange.startDate),
        endDate: new Date(savedSettings.customDateRange.endDate),
      };
    }

    const today = new Date();
    const startDate = new Date(today.setDate(today.getDate() - 6));
    const endDate = new Date();

    // 시간을 00:00:00으로 설정 (로컬 시간대 유지)
    startDate.setHours(0, 0, 0, 0);
    endDate.setHours(0, 0, 0, 0);

    return {
      startDate,
      endDate,
    };
  }, [savedSettings.customDateRange]);

  const [customDateRange, setCustomDateRange] = useState(defaultDateRange);
  const [selectedDateOption, setSelectedDateOption] = useState(() =>
    savedSettings.selectedDateOption || "최근 7일"
  );
  const [datePickerStatus, setDatePickerStatus] = useState(false);

  // 페이지네이션 상태
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  // 정렬 상태 관리
  const [sortField, setSortField] = useState(null);
  const [sortOrder, setSortOrder] = useState(null);

  // 테이블 행수 (로컬스토리지에서 초기값 로드)
  const [itemsPerPage, setItemsPerPage] = useState(() =>
    savedSettings.itemsPerPage || "10"
  );

  // 페이지 변경 핸들러 (페이지만 변경, 데이터는 useEffect에서 처리)
  const handlePageChange = useCallback((page) => {
    if (page >= 1 && page <= totalPages) {
      setCurrentPage(page);
    }
  }, [totalPages]);

  // 정적 데이터 (useMemo로 메모이제이션)
  const dateUnits = useMemo(() => [
    { label: "기간전체", value: "all" },
    { label: "일", value: "day" },
    { label: "시간", value: "hour" },
  ], []);

  const analysisLevels = useMemo(() => [
    { label: "매체", value: "advertising_company_name" },
    { label: "광고제목", value: "ad_title" },
  ], []);

  const metricsOptions = useMemo(() => [
    { label: "광고비", value: "total_ad_spend" },
    { label: "DB수량", value: "customer_count" },
    { label: "클릭수", value: "db_click_count" },
    { label: "전환율", value: "conversion_rate" },
    { label: "DB단가", value: "db_cost" },
    { label: "예약율", value: "reservation_rate" },
    { label: "약속이행률", value: "promise_fulfillment_rate" },
    { label: "상담동의율", value: "consult_agreement_rate" },
  ], []);

  // 필터 상태 관리
  const [selectedDateUnit, setSelectedDateUnit] = useState(() =>
    savedSettings.selectedDateUnit || "day"
  );
  const [selectedAnalysisLevel, setSelectedAnalysisLevel] = useState(() =>
    savedSettings.selectedAnalysisLevel || "advertising_company_name"
  );
  const [selectedMetrics, setSelectedMetrics] = useState(() =>
    savedSettings.selectedMetrics || [
      "total_ad_spend",
      "customer_count",
      "db_click_count",
    ]
  );

  // 값 포맷팅 함수 (useCallback으로 최적화)
  const formatValue = useCallback((value, metricValue) => {
    if (isNaN(value)) return "";

    const currencyMetrics = ["total_ad_spend", "db_cost"];
    const percentageMetrics = [
      "reservation_rate",
      "conversion_rate",
      "promise_fulfillment_rate",
      "consult_agreement_rate"
    ];

    if (currencyMetrics.includes(metricValue)) {
      return `₩ ${new Intl.NumberFormat().format(value)}`;
    }
    if (percentageMetrics.includes(metricValue)) {
      return `${new Intl.NumberFormat().format(value)}%`;
    }
    return new Intl.NumberFormat().format(value);
  }, []);

  // 정렬 상태 관리
  const [sortConfigs, setSortConfigs] = useState({});

  // 정렬 변경 핸들러 (상태만 변경, useEffect에서 데이터 로드)
  const handleSortChange = useCallback((field, order) => {
    setSortField(field);
    setSortOrder(order);
    setCurrentPage(1);
  }, []);

  // 데이터 가져오기 (현재 상태값 사용을 위해 매개변수로 전달)
  const fetchData = useCallback(async ({
    dateUnit = selectedDateUnit,
    analysisLevel = selectedAnalysisLevel,
    page = currentPage,
    limit = itemsPerPage,
    sortField = null,
    sortOrder = null,
    startDate = null,
    endDate = null,
    hospitalId = null,
  } = {}) => {
    try {
      setIsLoading(true);
      setErrorMessage("");

      // 로컬 시간을 UTC로 변환 (한국 시간 00:00:00 -> UTC 전날 15:00:00)
      const localStartDate = startDate || customDateRange.startDate;
      const localEndDate = endDate || customDateRange.endDate;

      // 날짜의 년/월/일만 추출하여 UTC 기준으로 재구성 후 9시간 빼기
      const startYear = localStartDate.getFullYear();
      const startMonth = localStartDate.getMonth();
      const startDay = localStartDate.getDate();
      const endYear = localEndDate.getFullYear();
      const endMonth = localEndDate.getMonth();
      const endDay = localEndDate.getDate();

      // 한국 시간 00:00:00 -> UTC 15:00:00 (전날)
      const utcStartDate = new Date(Date.UTC(startYear, startMonth, startDay, 0, 0, 0, 0) - (9 * 60 * 60 * 1000));
      const utcEndDate = new Date(Date.UTC(endYear, endMonth, endDay, 0, 0, 0, 0) - (9 * 60 * 60 * 1000));

      const response = await axios.post("/api/report", {
        hospital_name_id: hospitalId || selectedHospital,
        startDate: utcStartDate,
        endDate: utcEndDate,
        dateUnit,
        analysisLevel,
        limit,
        page,
        sortField,
        sortOrder,
      });

      console.log('📊 Report 결과:', response.data);

      // 백엔드 응답 구조에 따른 처리
      if (response.data.success) {
        // 중첩된 데이터 구조에서 올바른 데이터 추출
        const actualData = response.data.data;
        const reportDataArray = Array.isArray(actualData.data) ? actualData.data : [];
        setReportData(reportDataArray);

        // summary 데이터 설정
        const summaryData = actualData.summary || {};
        setTotalMetrics(summaryData);

        // 페이지네이션 설정
        setTotalPages(Math.ceil((actualData.total || reportDataArray.length) / limit));
        setIsSearched(true);
      } else {
        setErrorMessage(response.data.msg || "데이터를 불러올 수 없습니다.");
      }
    } catch (error) {
      console.error("데이터 로드 실패:", error);
      const errorMsg = error.response?.data?.msg || "네트워크 오류가 발생했습니다.";
      setErrorMessage(errorMsg);
    } finally {
      setIsLoading(false);
    }
  }, []);

  // 이전 페이지를 추적하는 ref 추가
  const prevPageRef = React.useRef(currentPage);

  // 페이지네이션 전용 useEffect (중복 호출 방지)
  useEffect(() => {
    // 페이지가 실제로 변경되었는지 확인
    const pageChanged = prevPageRef.current !== currentPage;

    if (isSearched && pageChanged) {
      fetchData({
        page: currentPage,
        limit: itemsPerPage,
        dateUnit: selectedDateUnit,
        analysisLevel: selectedAnalysisLevel,
        startDate: customDateRange.startDate,
        endDate: customDateRange.endDate,
        hospitalId: selectedHospital,
        sortField,
        sortOrder,
      });

      // 이전 페이지 업데이트
      prevPageRef.current = currentPage;
    }
  }, [currentPage, fetchData, isSearched, itemsPerPage, selectedDateUnit, selectedAnalysisLevel, customDateRange.startDate, customDateRange.endDate, selectedHospital, sortField, sortOrder]);

  // 정렬 변경 감지 (검색된 상태에서만 데이터 재로드)
  useEffect(() => {
    if (isSearched && sortField && sortOrder) {
      fetchData({
        page: 1,
        limit: itemsPerPage,
        dateUnit: selectedDateUnit,
        analysisLevel: selectedAnalysisLevel,
        startDate: customDateRange.startDate,
        endDate: customDateRange.endDate,
        hospitalId: selectedHospital,
        sortField,
        sortOrder,
      });
    }
  }, [sortField, sortOrder, fetchData, isSearched, itemsPerPage, selectedDateUnit, selectedAnalysisLevel, customDateRange.startDate, customDateRange.endDate, selectedHospital]);


  // 임시 필터 상태 (검색 버튼 클릭 전까지 임시 저장)
  const [tempDateUnit, setTempDateUnit] = useState(selectedDateUnit);
  const [tempAnalysisLevel, setTempAnalysisLevel] = useState(selectedAnalysisLevel);

  // 검색 실행 핸들러 (현재 상태값을 명시적으로 전달)
  const handleSearchClick = useCallback(() => {
    // 병원 선택 여부 검증
    if (!selectedHospital) {
      setIsHospitalWarningOpen(true);
      return;
    }

    setSelectedDateUnit(tempDateUnit);
    setSelectedAnalysisLevel(tempAnalysisLevel);
    setCurrentPage(1);
    setSortField(null);
    setSortOrder(null);

    fetchData({
      dateUnit: tempDateUnit,
      analysisLevel: tempAnalysisLevel,
      page: 1,
      limit: itemsPerPage, // 현재 선택된 itemsPerPage 값 명시적으로 전달
      startDate: customDateRange.startDate,
      endDate: customDateRange.endDate,
      hospitalId: selectedHospital,
    });
  }, [tempDateUnit, tempAnalysisLevel, customDateRange.startDate, customDateRange.endDate, selectedHospital, fetchData, itemsPerPage]);

  // 설정 저장 핸들러 (useCallback으로 최적화)
  const handleSaveSettings = useCallback(() => {
    const settingsToSave = {
      selectedDateUnit: tempDateUnit,
      selectedAnalysisLevel: tempAnalysisLevel,
      selectedMetrics,
      itemsPerPage,
      selectedHospital,
      customDateRange: {
        startDate: customDateRange.startDate.toISOString(),
        endDate: customDateRange.endDate.toISOString(),
      },
      selectedDateOption,
    };
    localStorage.setItem("performanceReportSettings", JSON.stringify(settingsToSave));
    setIsModalOpen(false);
  }, [tempDateUnit, tempAnalysisLevel, selectedMetrics, itemsPerPage, selectedHospital, customDateRange, selectedDateOption]);

  // 초기 데이터 로드 (검색 버튼 클릭 시에만 데이터 로드)
  // useEffect를 제거하여 자동 호출 방지

  // useEffect들은 fetchData 정의 이후로 이동

  // 필터 변경 감지 (검색 상태 리셋만 수행)
  useEffect(() => {
    setIsSearched(false);
  }, [selectedDateUnit, selectedAnalysisLevel]);

  // 페이지네이션 렌더링 (useMemo로 최적화)
  const paginationButtons = useMemo(() => {
    const buttons = [];
    const startPage = (Math.ceil(currentPage / 10) - 1) * 10 + 1;
    const endPage = Math.min(startPage + 9, totalPages);

    for (let page = startPage; page <= endPage; page++) {
      buttons.push(
        <button
          key={page}
          onClick={() => handlePageChange(page)}
          className={`pagination-btn pagination-btn-number ${
            page === currentPage ? "pagination-btn-active" : ""
          }`}
        >
          {page}
        </button>
      );
    }
    return buttons;
  }, [currentPage, totalPages, handlePageChange]);
 
  return (
    <div className="performanceReport_container container_flex">
      {isLoading && <Spinner />}

      {/* 병원 선택 경고 모달 */}
      {isHospitalWarningOpen && (
        <AlertModal
          message="병원을 선택해주세요."
          onConfirm={() => setIsHospitalWarningOpen(false)}
        />
      )}

      {/* 전화 클릭 통계 모달 */}
      <CallStatsModal
        isOpen={isCallStatsModalOpen}
        onClose={() => setIsCallStatsModalOpen(false)}
        selectedHospital={selectedHospital}
        startDate={customDateRange.startDate}
        endDate={customDateRange.endDate}
      />

      {/* 왼쪽 영역 */}
      <div className="container_left">
        <TitleBox
          mainmenu="성과리포트"
        />

        {/* 지표 선택 */}
        <MetricsSelector
          metrics={metricsOptions}
          selectedMetrics={selectedMetrics}
          setSelectedMetrics={setSelectedMetrics}
        />

        {/* 엑셀 다운로드 - 데이터가 있을 때만 표시 */}
        {reportData.length > 0 && (
          <div className="table-controls">
            <ExcelDownloadButton
              selectedHospital={selectedHospital}
              customDateRange={{
                startDate: customDateRange.startDate,
                endDate: customDateRange.endDate,
              }}
              selectedDateUnit={selectedDateUnit}
              selectedAnalysisLevel={selectedAnalysisLevel}
              fileName="성과리포트.xlsx"
            />
          </div>
        )}

        {/* 테이블 */}
        <PerformanceTable
          dateUnits={dateUnits}
          selectedDateUnit={selectedDateUnit}
          analysisLevels={analysisLevels}
          metrics={metricsOptions}
          itemsPerPage={itemsPerPage}
          setItemsPerPage={setItemsPerPage}
          selectedMetrics={selectedMetrics}
          selectedAnalysisLevel={selectedAnalysisLevel}
          formatValue={formatValue}
          sortConfigs={sortConfigs}
          setSortConfigs={setSortConfigs}
          onSort={handleSortChange}
          data={reportData}
          isSearched={isSearched}
          errorMessage={errorMessage}
        />

        {/* 페이지네이션 - 데이터가 있을 때만 표시 */}
        {reportData.length > 0 && (
          <div className="pagination-modern">
            <button
              className="pagination-btn pagination-btn-icon"
              onClick={() => handlePageChange(1)}
              disabled={currentPage === 1}
            >
              «
            </button>
            <button
              className="pagination-btn pagination-btn-icon"
              onClick={() => handlePageChange(currentPage - 1)}
              disabled={currentPage === 1}
            >
              ‹
            </button>
            {paginationButtons}
            <button
              className="pagination-btn pagination-btn-icon"
              onClick={() => handlePageChange(currentPage + 1)}
              disabled={currentPage === totalPages}
            >
              ›
            </button>
            <button
              className="pagination-btn pagination-btn-icon"
              onClick={() => handlePageChange(totalPages)}
              disabled={currentPage === totalPages}
            >
              »
            </button>
          </div>
        )}

        {/* 합계 바 - 데이터가 있을 때만 표시 */}
        {reportData.length > 0 && (
          <TotalFixBar
            metrics={metricsOptions}
            selectedDateUnit={selectedDateUnit}
            selectedMetrics={selectedMetrics}
            formatValue={formatValue}
            totalMetrics={totalMetrics}
          />
        )}
      </div>

      {/* 오른쪽 필터 패널 */}
      <div className="container_right">
        <FilterPanel
          dateUnits={dateUnits}
          selectedDateUnit={tempDateUnit}
          setSelectedDateUnit={setTempDateUnit}
          analysisLevels={analysisLevels}
          selectedAnalysisLevel={tempAnalysisLevel}
          setSelectedAnalysisLevel={setTempAnalysisLevel}
          selectedHospital={selectedHospital}
          setSelectedHospital={setSelectedHospital}
          customDateRange={customDateRange}
          setCustomDateRange={setCustomDateRange}
          selectedDateOption={selectedDateOption}
          setSelectedDateOption={setSelectedDateOption}
          datePickerStatus={datePickerStatus}
          setDatePickerStatus={setDatePickerStatus}
          itemsPerPage={itemsPerPage}
          setItemsPerPage={setItemsPerPage}
          handleSearchClick={handleSearchClick}
          handleSaveSettings={handleSaveSettings}
          isModalOpen={isModalOpen}
          setIsModalOpen={setIsModalOpen}
        />
        <button
          className="call-stats-btn"
          onClick={() => setIsCallStatsModalOpen(true)}
        >
          전화 클릭 통계
        </button>
      </div>
    </div>
  );
};
// React.memo로 불필요한 리렌더링 방지 (최상위 컴포넌트이므로 선택적 적용)
export default PerformanceReport;
