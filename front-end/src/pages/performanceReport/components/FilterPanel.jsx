// 1. React 및 React 내장 훅 (가장 먼저 로드)
import React from "react";

// 2. 내부 컴포넌트
import HospitalFilter from "./HospitalFilter";
import DateFilter from "./DateFilter";
import AlertModal from "../../../components/AlertModal";

const FilterPanel = ({
  // 기간단위 관련
  dateUnits,
  selectedDateUnit,
  setSelectedDateUnit,
  // 분석수준 관련
  analysisLevels,
  selectedAnalysisLevel,
  setSelectedAnalysisLevel,
  // 병원 필터 관련
  selectedHospital,
  setSelectedHospital,
  // 날짜 필터 관련
  customDateRange,
  setCustomDateRange,
  selectedDateOption,
  setSelectedDateOption,
  datePickerStatus,
  setDatePickerStatus,
  // 행 수 관련
  itemsPerPage,
  setItemsPerPage,
  // 버튼 핸들러
  handleSearchClick,
  handleSaveSettings,
  // 모달 상태
  isModalOpen,
  setIsModalOpen,
}) => {
  return (
    <div className="filter-panel">
      {/* 기간단위 */}
      <div className="filter-radio-group">
        <legend>기간단위</legend>
        <div className="radio-options">
          {dateUnits.map(({ label, value }) => (
            <label key={value}>
              <input
                type="radio"
                name="dateUnit"
                value={value}
                checked={selectedDateUnit === value}
                onChange={() => setSelectedDateUnit(value)}
              />
              <span>{label}</span>
            </label>
          ))}
        </div>
      </div>

      {/* 분석 수준 */}
      <div className="filter-radio-group">
        <legend>분석 수준</legend>
        <div className="radio-options">
          {analysisLevels.map(({ label, value }) => (
            <label key={value}>
              <input
                type="radio"
                name="analysisLevel"
                value={value}
                checked={selectedAnalysisLevel === value}
                onChange={() => setSelectedAnalysisLevel(value)}
              />
              <span>{label}</span>
            </label>
          ))}
        </div>
      </div>

      {/* 병원 선택 */}
      <div className="filter-hospital-group">
        <label>병원명</label>
        <HospitalFilter
          selectedHospital={selectedHospital}
          setSelectedHospital={setSelectedHospital}
          apiEndpoint="/api/report/hospitals"
        />
      </div>

      {/* 날짜 선택 */}
      <div className="filter-date-group">
        <DateFilter
          customDateRange={customDateRange}
          setCustomDateRange={setCustomDateRange}
          selectedDateOption={selectedDateOption}
          setSelectedDateOption={setSelectedDateOption}
          datePickerStatus={datePickerStatus}
          setDatePickerStatus={setDatePickerStatus}
        />
      </div>

      {/* 행 수 선택 */}
      <div className="filter-select-group">
        <legend>표시 행 수</legend>
        <select
          value={itemsPerPage}
          onChange={(e) => setItemsPerPage(Number(e.target.value))}
        >
          {[10, 30, 50, 100].map((limit) => (
            <option key={limit} value={limit}>
              {limit}
            </option>
          ))}
        </select>
      </div>

      {/* 버튼 그룹 */}
      <div className="form-actions">
        <button className="searchBtn" onClick={handleSearchClick}>
          검색
        </button>
        <button className="saveBtn" onClick={() => setIsModalOpen(true)}>
          검색 값 저장
        </button>
      </div>

      {/* 저장 확인 모달 */}
      {isModalOpen && (
        <AlertModal
          message={`현재 설정한 검색 값을 저장하시겠습니까?`}
          onConfirm={handleSaveSettings}
          onCancel={() => setIsModalOpen(false)}
        />
      )}
    </div>
  );
};

export default FilterPanel;
