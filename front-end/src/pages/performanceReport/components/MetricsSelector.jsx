// 1. React 및 React 내장 훅 (가장 먼저 로드)
import React, { useCallback } from "react";

const MetricsSelector = ({
  metrics,
  selectedMetrics,
  setSelectedMetrics,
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
    <div className="metrics-selector">
      <div className="metrics-options">
        {metrics.map(({ label, value }) => (
          <label key={value}>
            <input
              type="checkbox"
              value={value}
              checked={selectedMetrics.includes(value)}
              onChange={() => handleMetricChange(value)}
            />
            <span>{label}</span>
          </label>
        ))}
      </div>
    </div>
  );
};
// React.memo로 불필요한 리렌더링 방지
export default React.memo(MetricsSelector);
