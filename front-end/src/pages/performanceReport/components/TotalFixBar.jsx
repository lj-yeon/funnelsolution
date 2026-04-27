// 1. React 및 React 내장 훅 (가장 먼저 로드)
import React, { useMemo } from "react";

const TotalFixBar = ({
  metrics,
  selectedMetrics,
  selectedDateUnit,
  formatValue,
  totalMetrics,
}) => {
  // 요약 데이터 매핑 (useMemo로 메모이제이션)
  const mappedMetrics = useMemo(() => {
    // totalMetrics가 객체가 아닐 경우 빈 객체로 처리
    const metrics = totalMetrics || {};

    return {
      total_ad_spend: metrics.total_ad_spend || 0,
      customer_count: metrics.total_customer_count || 0,
      db_click_count: metrics.total_db_click_count || 0,
      conversion_rate: metrics.conversion_rate || 0,
      db_cost: metrics.db_cost || 0,
      reservation_rate: metrics.reservation_rate || 0,
      promise_fulfillment_rate: metrics.promise_fulfillment_rate || 0,
      consult_agreement_rate: metrics.consult_agreement_rate || 0,
    };
  }, [totalMetrics]);

  // 선택된 지표들 필터링 (useMemo로 최적화)
  const selectedMetricsData = useMemo(() => {
    // metrics가 배열이 아닐 경우 빈 배열로 처리
    const metricsArray = Array.isArray(metrics) ? metrics : [];
    return metricsArray.filter((metric) => selectedMetrics.includes(metric.value));
  }, [metrics, selectedMetrics]);

  return (
    <div className="totalFixBar">
      <ul>
        <li className="total">합계</li>
        {selectedMetricsData.map((metric) => (
          <li key={metric.value} className="totalItem">
            <label>{metric.label}</label>
            <span>
              {selectedDateUnit === "hour" &&
              metric.value !== "customer_count"
                ? "-"
                : formatValue(mappedMetrics[metric.value], metric.value)}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
};
// React.memo로 불필요한 리렌더링 방지
export default React.memo(TotalFixBar);
