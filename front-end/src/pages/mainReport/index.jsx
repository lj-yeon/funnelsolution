import React, { useEffect, useMemo, useRef, useState, useCallback } from "react";
import * as html2pdf from "html2pdf.js";
import axios from "axios";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faPrint, faFilePdf } from "@fortawesome/free-solid-svg-icons";

import TotalRevenue from "./components/TotalRevenue";
import SectionPerformance from "./components/SectionPerformance";
import FilterComponent from "./components/FilterComponent";
import MediaPerformance from "./components/MediaPerformance";
import EventMetricSummary from "./components/EventMetricSummary";
import PerformanceComparisonModal from "./components/PerformanceComparisonModal";
import AllHospitalsTable from "./components/AllHospitalsTable";
import TitleBox from "../../components/TitleBox";
import AlertModal from "../../components/AlertModal";

import "./mainReport.css";

const MainReport = ({ loginUser }) => {
  const [data, setData] = useState(null);
  const [hospital_name_id, setHospital_name_id] =
    useState("전체");
  const [name, setName] = useState("전체");
  const [dateType, setDateType] = useState("receipt");

  const [daysInCohort, setDaysInCohort] = useState(0);
  const [previousDate, setPreviousDate] = useState(0);

  const [customDateRange, setCustomDateRange] = useState({
    startDate: "",
    endDate: "",
  });

  // 기수 리스트
  const [cohortList, setCohortList] = useState([]);

  // 'cohort'는 기수 선택, 'recent'는 최근 날짜 선택, 'manual'은 수동 날짜
  const [dateSelectionMode, setDateSelectionMode] = useState("cohort");

  // 기수 선택
  const [selectedCohort, setSelectedCohort] = useState(null);

  // 병원 전체 선택 시 날짜 모드 ('latest_cohort': 최신 기수 기준, 'custom_date': 사용자 지정 날짜)
  const [allHospitalsDateMode, setAllHospitalsDateMode] = useState("latest_cohort");

  //오른쪽---------------------------------------------------------

  //매체-------------------------------------------------------------------------
  const [mediaOptions, setMediaOptions] = useState([]);
  const [main_media, setMain_media] = useState([]); // 체크된 매체1 목록
  const [sub_media, setSub_media] = useState([]); // 체크된 매체2 목록

  // 세션스토리지에서 초기값 불러오기 (권한 1, 2만)
  useEffect(() => {
    if (loginUser?.role === 1 || loginUser?.role === 2) {
      const savedDateType = sessionStorage.getItem("mainReport_dateType");
      const savedHospitalId = sessionStorage.getItem("mainReport_hospital_name_id");
      const savedDateRange = sessionStorage.getItem("mainReport_customDateRange");
      const savedMainMedia = sessionStorage.getItem("mainReport_main_media");
      const savedSubMedia = sessionStorage.getItem("mainReport_sub_media");

      if (savedDateType) setDateType(savedDateType);
      if (savedHospitalId) {
        const hospitalId = savedHospitalId === "전체" ? "전체" : parseInt(savedHospitalId);
        setHospital_name_id(hospitalId);
      }
      if (savedDateRange) {
        try {
          setCustomDateRange(JSON.parse(savedDateRange));
        } catch (e) {
          console.error("날짜 범위 파싱 오류:", e);
        }
      }
      if (savedMainMedia) {
        try {
          setMain_media(JSON.parse(savedMainMedia));
        } catch (e) {
          console.error("매체1 파싱 오류:", e);
        }
      }
      if (savedSubMedia) {
        try {
          setSub_media(JSON.parse(savedSubMedia));
        } catch (e) {
          console.error("매체2 파싱 오류:", e);
        }
      }
    }
  }, [loginUser]);

  useEffect(() => {
    const fetchInitialData = async () => {
      try {
        // 광고사 리스트
        const advertiseResponse = await axios.get(
          "/api/mainreport/advertising_companies"
        );
        setMediaOptions(advertiseResponse.data.data.items);
      } catch (error) {
        console.error("초기 데이터 로딩 실패:", error);
      }
    };

    fetchInitialData();
  }, []);

  useEffect(() => {
    if (data?.mediaStats?.length > 0) {
      const mainList = data.mediaStats
        .filter((m) => m.type === "main")
        .map((m) => m.id);
      setMain_media(mainList);
      const subList = data.mediaStats
        .filter((m) => m.type === "sub")
        .map((m) => m.id);
      setSub_media(subList);
    }
  }, [data]);

  // 세션스토리지에 저장 (권한 1, 2만)
  useEffect(() => {
    if (loginUser?.role === 1 || loginUser?.role === 2) {
      sessionStorage.setItem("mainReport_dateType", dateType);
    }
  }, [dateType, loginUser]);

  useEffect(() => {
    if (loginUser?.role === 1 || loginUser?.role === 2) {
      sessionStorage.setItem("mainReport_hospital_name_id", String(hospital_name_id));
    }
  }, [hospital_name_id, loginUser]);

  useEffect(() => {
    if (loginUser?.role === 1 || loginUser?.role === 2) {
      sessionStorage.setItem("mainReport_customDateRange", JSON.stringify(customDateRange));
    }
  }, [customDateRange, loginUser]);

  // daysInCohort, previousDate 계산 (MediaPerformance에서 사용)
  useEffect(() => {
    if (!customDateRange.startDate || !customDateRange.endDate) return;

    const calculateDaysInMonth = (start, end) => {
      const startDate = new Date(start);
      const endDate = new Date(end);
      const diffTime = Math.abs(endDate - startDate);
      return Math.ceil(diffTime / (1000 * 60 * 60 * 24)) + 1;
    };

    const days = calculateDaysInMonth(customDateRange.startDate, customDateRange.endDate);
    setDaysInCohort(days);

    const today = new Date();
    const start = new Date(customDateRange.startDate);
    const passedDays = Math.max(
      0,
      Math.min(days, Math.ceil((today - start) / (1000 * 60 * 60 * 24)) + 1)
    );
    setPreviousDate(passedDays);
  }, [customDateRange]);

  useEffect(() => {
    if (loginUser?.role === 1 || loginUser?.role === 2) {
      sessionStorage.setItem("mainReport_main_media", JSON.stringify(main_media));
    }
  }, [main_media, loginUser]);

  useEffect(() => {
    if (loginUser?.role === 1 || loginUser?.role === 2) {
      sessionStorage.setItem("mainReport_sub_media", JSON.stringify(sub_media));
    }
  }, [sub_media, loginUser]);

  // 데이터 전송-------------------------------------------------------------
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);

  const isFirstRender = useRef(true);

  const dateTypeDependency =
    hospital_name_id && customDateRange.startDate && customDateRange.endDate
      ? null // 모든 값이 있을 경우 감지 안 함
      : dateType;

  const mainMediaStr = useMemo(() => main_media.join(","), [main_media]);
  const subMediaStr = useMemo(() => sub_media.join(","), [sub_media]);

  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }

    // 병원 전체 선택 시에는 AllHospitalsTable에서 자체적으로 데이터를 가져오므로 여기서는 호출하지 않음
    if (hospital_name_id === "전체") {
      setData(null);
      return;
    }

    const allSelected =
      hospital_name_id && customDateRange.startDate && customDateRange.endDate;

    if (!allSelected) {
      setData(null);
      return;
    }

    // 자동으로 데이터 불러오기
    const fetchData = async () => {
      setLoading(true);

      const formData = {
        hospital_name_id: hospital_name_id,
        startDate: customDateRange.startDate,
        endDate: customDateRange.endDate,
        date_field: dateType === "receipt" ? 1 : 2,
        main_media: mainMediaStr,
        sub_media: subMediaStr,
        ...(selectedCohort && { cohort: selectedCohort }),
      };

      try {
        const response = await axios.post("/api/mainreport/search", formData);
        setData(response.data.data);
      } catch (error) {
        console.error("에러 발생:", error);
        alert("데이터 불러오기에 실패했습니다.");
      }
      setLoading(false);
    };

    fetchData();
  }, [
    hospital_name_id,
    customDateRange.startDate,
    customDateRange.endDate,
    mainMediaStr,
    subMediaStr,
    dateTypeDependency,
    selectedCohort,
    dateType,
  ]);

  // 숫자 포맷팅 함수 - useMemo로 메모이제이션
  const formatNumber = useCallback((value, unit = "") => {
    if (typeof value !== "number") return value;

    const rounded = Math.round(value);

    if (unit === "₩") {
      return `${unit} ${rounded.toLocaleString()}`;
    } else if (unit === "%") {
      return `${rounded.toLocaleString()}${unit}`;
    } else if (unit === "ROAS") {
      // ROAS: 값에 100을 곱하고 %를 붙임
      const roasValue = Math.round(value * 100);
      return `${roasValue.toLocaleString()}%`;
    }

    return `${rounded.toLocaleString()}${unit}`; // 기본 처리
  }, []);

  //실적 비교하기 모달 PerformanceComparisonModal ------------------------------------------

  const [performanceComparisonModal, setPerformanceComparisonModal] =
    useState(false);

  const togglePerformanceComparisonModal = useCallback(() => {
    setPerformanceComparisonModal((prev) => !prev);
  }, []);

  // 병원이 선택되지 않고 다른 항목을 먼저 선택했을 시 showHospitalSelectionModal------------------------------
  const [showHospitalSelectionModal, setShowHospitalSelectionModal] =
    useState(false); // 모달 상태

  useEffect(() => {
    if (
      (customDateRange.startDate ||
        customDateRange.endDate ||
        main_media.length > 0 ||
        sub_media.length > 0) &&
      hospital_name_id === "병원을 선택하세요." &&
      !showHospitalSelectionModal // 이미 모달이 떠있으면 실행하지 않음
    ) {
      setShowHospitalSelectionModal(true);
      setMain_media([]);
      setSub_media([]);
    }
  }, [customDateRange, main_media, sub_media, hospital_name_id, showHospitalSelectionModal, setMain_media, setSub_media]);

  const handleConfirmHospitalDateModal = useCallback(() => {
    setCustomDateRange({
      startDate: null,
      endDate: null,
    });
    setShowHospitalSelectionModal(false);
  }, []);

  // 검색 값 저장--------------------------------------------------------
  const [showSaveSearchModal, setShowSaveSearchModal] = useState(false);

  const handleConfirmSaveSearch = useCallback(async () => {
    const savePayload = {
      cohort: selectedCohort,
      main_media: main_media,
      sub_media: sub_media,
    };
    try {
      await axios.put(
        `/api/mainreport/hospital/info/${hospital_name_id}`,
        savePayload
      );
      setShowSaveSearchModal(false);
    } catch (error) {
      console.error("병원 정보를 불러오는 중 오류 발생:", error);
    }
  }, [selectedCohort, main_media, sub_media, hospital_name_id]);

  // 모달 열기 (toggle)
  const toggleSaveSearchModal = useCallback(() => {
    setShowSaveSearchModal((prev) => !prev);
  }, []);

  // 인쇄/PDF 설정------------------------------------------------------------

  const [pdfReady, setPdfReady] = useState(false); // PDF 준비 상태

  // 인쇄 기능 - 브라우저 기본 인쇄
  const handleDirectPrint = useCallback(() => {
    if (!data) {
      alert("먼저 데이터를 조회해주세요.");
      return;
    }
    window.print();
  }, [data]);

  // PDF 저장 기능
  const handleSaveAsPDF = useCallback(() => {
    if (!data) {
      alert("먼저 데이터를 조회해주세요.");
      return;
    }

    const element = document.getElementById("main_reportPdf");
    if (!element) {
      alert("PDF로 저장할 내용을 찾을 수 없습니다.");
      return;
    }

    const options = {
      filename: `${name} 보고서.pdf`,
      image: { type: "jpeg", quality: 0.98 },
      html2canvas: {
        scale: 4,
        scrollY: 0,
        useCORS: true,
        logging: false,
      },
      jsPDF: {
        unit: "mm",
        format: "a4",
        orientation: "portrait",
      },
      margin: [15, 15, 15, 15],
      pagebreak: { mode: ["css", "legacy"] },
    };

    html2pdf(element, options);
  }, [name, data]);

  const SaveAsPDFready = useCallback(() => {
    setPdfReady(true);
  }, []);

  const handlePrintReady = useCallback(() => {
    handleDirectPrint();
  }, [handleDirectPrint]);

  useEffect(() => {
    if (pdfReady) {
      handleSaveAsPDF();
      setPdfReady(false);
    }
  }, [pdfReady, handleSaveAsPDF]);

  // role이 5 || 6일 때 병원 자동 선택------------------------------
  useEffect(() => {
    if (loginUser?.role === 5 && loginUser?.hospital_name_id) {
      setHospital_name_id(loginUser.hospital_name_id);
      // 병원 이름은 HospitalFilter의 useEffect에서 hospitalOptions를 통해 설정됨
    } else if (loginUser?.role === 6 && loginUser?.hospital_name_ids) {
      // Role 6: hospital_name_ids 배열의 첫 번째 병원을 기본값으로 설정
      const hospitalIds = Array.isArray(loginUser.hospital_name_ids)
        ? loginUser.hospital_name_ids
        : loginUser.hospital_name_ids.split(',').map(id => parseInt(id.trim()));
      // 첫 번째 병원을 기본값으로 설정
      if (hospitalIds.length > 0) {
        setHospital_name_id(hospitalIds[0]);
      }
    }
  }, [loginUser]);

  // 병원명 클릭 시 해당 병원으로 필터링하는 콜백 함수
  const handleHospitalClick = useCallback((hospitalNameId, hospitalName) => {
    setHospital_name_id(hospitalNameId);
    setName(hospitalName);
  }, []);

  return (
    <div className={`main_report container_flex ${dateType === "receipt" ? "receipt-mode" : "visit-mode"}`}>
      <div
        className="container_left main_reportPrint"
        id={pdfReady ? "main_reportPdf" : "main_reportPrint"}
        style={!data ? { position: "relative" } : undefined}
      >
        {performanceComparisonModal && (
          <PerformanceComparisonModal
            formatNumber={formatNumber}
            performanceComparisonModal={performanceComparisonModal}
            togglePerformanceComparisonModal={togglePerformanceComparisonModal}
            dateType={dateType}
            selectedCohort={selectedCohort}
            setSelectedCohort={setSelectedCohort}
            cohortList={cohortList}
            selectedHospital={hospital_name_id}
            mainMediaStr={mainMediaStr}
            subMediaStr={subMediaStr}
          />
        )}

        {data && data.tmStats ? (
          loginUser?.role === 5 || loginUser?.role === 6 ? (
            <div className="page_section">
              <TitleBox
                mainmenu={name}
                submenu={dateType === "receipt" ? "접수일 기준" : "방문일 기준"}
              />
              <SectionPerformance
                loginUser={loginUser}
                tmStats={data.tmStats}
                total_ad_spend={data.adSpendingStats.total_ad_spend}
                reservation_count={data.tmStats.reservation_count}
                consultPaidCount={data.tmStats.consultPaidCount}
                promise_fulfillment_rate={data.tmStats.promise_fulfillment_rate}
                consult_consent_rate={data.tmStats.consult_consent_rate}
                dbUnitPrice={data.dbUnitPrice}
                formatNumber={formatNumber}
                togglePerformanceComparisonModal={togglePerformanceComparisonModal}
                dateType={dateType}
              />
            </div>
          ) : (
            <>
              <div className="page_section">
                <TitleBox
                  mainmenu={name}
                  submenu={dateType === "receipt" ? "접수일 기준" : "방문일 기준"}
                />
                {dateSelectionMode === "cohort" && (
                  <TotalRevenue
                    tmStats={data.tmStats}
                    goal={data.financeStats.targetRevenue}
                    customDateRange={customDateRange}
                    selectedCohort={selectedCohort}
                    total_payment={data.tmStats.total_payment}
                    prev_cohort_payment={data.tmStats.prev_cohort_payment}
                    two_prev_cohort_payment={data.tmStats.two_prev_cohort_payment}
                    finalExpectedRevenue={data.finalExpectedRevenue}
                    endROAS={data.endROAS}
                    formatNumber={formatNumber}
                    dbAdBudget={data.financeStats.dbAdBudget}
                    displayAdBudget={data.financeStats.displayAdBudget}
                    depositAmount={data.financeStats.depositAmount}
                    consultPaidCount={data.tmStats.consultPaidCount}
                    total_ad_spend={data.adSpendingStats.total_ad_spend}
                    dbUnitPrice={data.dbUnitPrice}
                    first_reservation_rate={data.tmStats.first_reservation_rate}
                    first_reservation_rate_for_budget={data.tmStats.first_reservation_rate_for_budget}
                    promise_fulfillment_rate={data.tmStats.promise_fulfillment_rate}
                    pending_reservation_count={data.tmStats.pending_reservation_count}
                    dateType={dateType}
                  />
                )}
                <SectionPerformance
                  tmStats={data.tmStats}
                  total_ad_spend={data.adSpendingStats.total_ad_spend}
                  reservation_count={data.tmStats.reservation_count}
                  consultPaidCount={data.tmStats.consultPaidCount}
                  promise_fulfillment_rate={data.tmStats.promise_fulfillment_rate}
                  consult_consent_rate={data.tmStats.consult_consent_rate}
                  dbUnitPrice={data.dbUnitPrice}
                  formatNumber={formatNumber}
                  togglePerformanceComparisonModal={togglePerformanceComparisonModal}
                  dateType={dateType}
                />
              </div>
              <div className="page-break" />
              <div className="page_section">
                <TitleBox
                  mainmenu={name}
                  submenu={dateType === "receipt" ? "접수일 기준" : "방문일 기준"}
                />
                <MediaPerformance
                  dbAdBudget={data.financeStats.dbAdBudget}
                  displayAdBudget={data.financeStats.displayAdBudget}
                  goal={data.financeStats.targetRevenue}
                  selectedHospital={hospital_name_id}
                  mediaOptions={mediaOptions}
                  main_media={main_media}
                  sub_media={sub_media}
                  mediaStats={data.mediaStats}
                  formatNumber={formatNumber}
                  daysInCohort={daysInCohort}
                  previousDate={previousDate}
                  dateType={dateType}
                  dateSelectionMode={dateSelectionMode}
                />
              </div>
              <div className="page-break" />
              <div className="page_section">
                <TitleBox
                  mainmenu={name}
                  submenu={dateType === "receipt" ? "접수일 기준" : "방문일 기준"}
                />
                <EventMetricSummary
                  eventStats={data.eventStats.byEventName}
                  formatNumber={formatNumber}
                />
              </div>
            </>
          )
        ) : hospital_name_id === "전체" ? (
          <AllHospitalsTable
            dateType={dateType}
            formatNumber={formatNumber}
            onHospitalClick={handleHospitalClick}
            dateMode={allHospitalsDateMode}
            customDateRange={customDateRange}
          />
        ) : (
          <p className="pre-search-text">검색 값을 입력 후 조회하세요</p>
        )}
      </div>

      <div className="container_right">
        <FilterComponent
          loginUser={loginUser}
          // 기수 관련
          cohortList={cohortList}
          setCohortList={setCohortList}
          selectedCohort={selectedCohort}
          setSelectedCohort={setSelectedCohort}
          // 날짜||기수 선택 모드
          dateSelectionMode={dateSelectionMode}
          setDateSelectionMode={setDateSelectionMode}
          // 날짜 기준(라디오타입)
          dateType={dateType}
          setDateType={setDateType}
          // 병원 관련
          selectedHospital={hospital_name_id}
          setSelectedHospital={setHospital_name_id}
          setName={setName}
          // 날짜 관련
          customDateRange={customDateRange}
          setCustomDateRange={setCustomDateRange}
          // 병원 전체 선택 시 날짜 모드
          allHospitalsDateMode={allHospitalsDateMode}
          setAllHospitalsDateMode={setAllHospitalsDateMode}
          // 매체 관련
          mediaOptions={mediaOptions}
          main_media={main_media}
          setMain_media={setMain_media}
          sub_media={sub_media}
          setSub_media={setSub_media}
        />

        {showHospitalSelectionModal && (
          <AlertModal
            message="병원 선택 후 날짜를 설정해 주세요."
            onConfirm={handleConfirmHospitalDateModal}
          />
        )}

        {showSaveSearchModal && (
          <AlertModal
            message={`현재 설정한 검색 값을 저장하시겠습니까?\n ⚠️ 저장 시 모든 계정에 동일하게 적용됩니다. ⚠️`}
            onConfirm={handleConfirmSaveSearch}
            onCancel={toggleSaveSearchModal}
          />
        )}

        <div className="buttons">
          {(loginUser?.role !== 5 || loginUser?.role !== 6) && (
            <button className="saveSearchBtn" onClick={toggleSaveSearchModal}>
              검색 값 저장
            </button>
          )}

          <div className="printBtns">
            <button className="printBtn" onClick={handlePrintReady}>
              <FontAwesomeIcon icon={faPrint} />
              인쇄하기
            </button>
            <button className="pdfBtn" onClick={SaveAsPDFready}>
              <FontAwesomeIcon icon={faFilePdf} />
              PDF로 저장
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
export default MainReport;
