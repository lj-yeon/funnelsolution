// 1. React 및 React 내장 훅 (가장 먼저 로드)
import React, { useCallback } from "react";

const ReportFilters = ({
  dateUnits,
  analysisLevels,
  metrics,
  selectedMetrics,
  setSelectedMetrics,
  selectedDateUnit,
  setSelectedDateUnit,
  selectedAnalysisLevel,
  setSelectedAnalysisLevel,
}) => {
  // 지표 선택 변경 핸들러 (useCallback으로 최적화)
  const handleMetricChange = useCallback((metricValue) => {
    if (selectedMetrics.includes(metricValue)) {
      setSelectedMetrics(selectedMetrics.filter((metric) => metric !== metricValue));
    } else {
      setSelectedMetrics([...selectedMetrics, metricValue]);
    }
  }, [selectedMetrics, setSelectedMetrics]);

  return (
    <div className="reportFilters">
      <div>
        <legend>기간단위</legend>
        <div className="options">
          {dateUnits.map(({ label, value }) => (
            <label key={value}>
              <input
                type="radio"
                name="dateUnit"
                value={value}
                checked={selectedDateUnit === value}
                onChange={() => setSelectedDateUnit(value)}
              />
              {label}
            </label>
          ))}
        </div>
      </div>
      <div>
        <legend>분석 수준</legend>
        <div className="options">
          {analysisLevels.map(({ label, value }) => (
            <label key={value}>
              <input
                type="radio"
                name="analysisLevel"
                value={value}
                checked={selectedAnalysisLevel === value}
                onChange={() => setSelectedAnalysisLevel(value)}
              />
              {label}
            </label>
          ))}
        </div>
      </div>
      <div>
        <legend>지표</legend>
        <div className="options">
          {metrics.map(({ label, value }) => (
            <label key={value}>
              <input
                type="checkbox"
                value={value}
                checked={selectedMetrics.includes(value)}
                onChange={() => handleMetricChange(value)}
              />

              {label}
            </label>
          ))}
        </div>
      </div>
    </div>
  );
};
// React.memo로 불필요한 리렌더링 방지
export default React.memo(ReportFilters);
