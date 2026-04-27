// 1. React 및 React 내장 훅 (가장 먼저 로드)
import React, { useRef, useState, useCallback, useEffect } from "react";

// 2. 내부 컴포넌트 및 훅
import TitleBox from "../../components/TitleBox";
import Spinner from "../../components/Spinner";
import HospitalFilter from "./components/shared/HospitalFilter/HospitalFilter";
import BranchDashboard from "./components/branch/BranchDashboard/BranchDashboard";
import BranchListTable from "./components/branch/BranchListTable/BranchListTable";
import TMBranchDashboard from "./components/tm/TMBranchDashboard/TMBranchDashboard";
import TMBranchListTable from "./components/tm/TMBranchListTable/TMBranchListTable";
import PeriodSelector from "./components/shared/PeriodSelector/PeriodSelector";
import ImageSaveButton from "./components/ImageSaveButton";
import { BRANCH_COLORS } from "./components/constants.js";

// 4. CSS 파일 (마지막에 로드하여 스타일 적용)
import "./index.css";

const BranchList = () => {
  // Ref 선언
  const containerLeftRef = useRef(null);

  // 상태 관리
  const [activeTab, setActiveTab] = useState(() => {
    const saved = localStorage.getItem("branchListActiveTab");
    return saved || "db";
  });
  const [selectedHospitals, setSelectedHospitals] = useState([]);
  const [baseSelectedHospitals, setBaseSelectedHospitals] = useState([]);
  const [clickedHospital, setClickedHospital] = useState(null);
  const [periodType, setPeriodType] = useState("today");
  const [tmPeriodType, setTmPeriodType] = useState("today");

  // 로컬스토리지에 activeTab 저장
  useEffect(() => {
    localStorage.setItem("branchListActiveTab", activeTab);
  }, [activeTab]);

  // 핸들러
  const handleTabChange = useCallback((tab) => {
    setActiveTab(tab);
  }, []);

  const handleHospitalFilterChange = useCallback((hospitals) => {
    setSelectedHospitals(hospitals);
    setBaseSelectedHospitals(hospitals);
  }, []);

  return (
    <div className="branch-list container-flex">
      <div className="container-left" ref={containerLeftRef}>
        <TitleBox
          mainmenu="DB 및 TM 현황"
          submenu={activeTab === "db" ? "병원 리스트" : "TM 리스트"}
        />

        <div className={activeTab === "db" ? "db-tab" : "tm-tab"}>
          {/* 상단 필터 컨테이너 */}
          <div className="filters-container">
            <HospitalFilter
              onSelectionChange={handleHospitalFilterChange}
              selectedHospitals={selectedHospitals}
            />
            <PeriodSelector
              value={activeTab === "db" ? periodType : tmPeriodType}
              onChange={(value) =>
                activeTab === "db"
                  ? setPeriodType(value)
                  : setTmPeriodType(value)
              }
            />
          </div>

          {/* 대시보드 구역 */}
          <div className="dashboard-section">
            {activeTab === "db" ? (
              <BranchDashboard
                selectedHospitals={selectedHospitals}
                periodType={periodType}
                randomColors={BRANCH_COLORS}
              />
            ) : (
              <TMBranchDashboard
                selectedHospitals={selectedHospitals}
                tmPeriodType={tmPeriodType}
                randomColors={BRANCH_COLORS}
              />
            )}
          </div>

          {/* 테이블 구역 */}
          <div className="table-section">
            {activeTab === "db" ? (
              <BranchListTable
                selectedHospitals={selectedHospitals}
                clickedHospital={clickedHospital}
                setClickedHospital={setClickedHospital}
                baseSelectedHospitals={baseSelectedHospitals}
                setSelectedHospitals={setSelectedHospitals}
              />
            ) : (
              <TMBranchListTable
                periodType={tmPeriodType}
                selectedHospitals={selectedHospitals}
                isTMTab={false}
                clickedHospital={clickedHospital}
                setClickedHospital={setClickedHospital}
                baseSelectedHospitals={baseSelectedHospitals}
                setSelectedHospitals={setSelectedHospitals}
              />
            )}
          </div>
        </div>
      </div>
      <div className="container-right">
        <div className="container-right-top">
          <div className="tab-buttons">
            <button
              className={activeTab === "db" ? "active" : ""}
              onClick={() => handleTabChange("db")}
            >
              병원 리스트
            </button>
            <button
              className={activeTab === "tm" ? "active" : ""}
              onClick={() => handleTabChange("tm")}
            >
              TM 리스트
            </button>
          </div>
        </div>

        <div className="container-right-bottom">
          <ImageSaveButton
            containerRef={containerLeftRef}
            activeTab={activeTab}
            periodType={periodType}
            tmPeriodType={tmPeriodType}
          />
        </div>
      </div>
    </div>
  );
};

export default BranchList;
