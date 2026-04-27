// 1. React 및 React 내장 훅 (가장 먼저 로드)
import React, { useCallback, useMemo } from "react";

// 2. 외부 라이브러리
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faSearch } from "@fortawesome/free-solid-svg-icons";

const PerformanceTable = ({
  dateUnits,
  selectedDateUnit,
  analysisLevels,
  metrics,
  itemsPerPage,
  setItemsPerPage,
  selectedMetrics,
  selectedAnalysisLevel,
  formatValue,
  sortConfigs,
  setSortConfigs,
  data,
  isSearched,
  errorMessage,
  onSort,
}) => {
  // 숫자 타입 메트릭 정의
  const numericMetrics = [
    'customer_count', 'db_click_count', 'total_ad_spend',
    'conversion_rate', 'db_cost', 'reservation_rate',
    'promise_fulfillment_rate', 'consult_agreement_rate'
  ];

  // 날짜 포맷 함수
  const formatDateDisplay = useCallback((dateStr) => {
    if (!dateStr) return dateStr;
    return dateStr;
  }, []);
  // 선택되지 않은 지표 계산 (useMemo로 최적화)
  const unselectedMetrics = useMemo(() => {
    return Array.isArray(metrics)
      ? metrics.filter((metric) => !selectedMetrics.includes(metric.value))
      : [];
  }, [metrics, selectedMetrics]);

  // 정렬 핸들러 (useCallback으로 최적화)
  const handleSort = useCallback((fieldKey) => {
    const currentSortOrder = sortConfigs[fieldKey];
    const nextSortOrder = !currentSortOrder ? "desc" : currentSortOrder === "desc" ? "asc" : null;

    setSortConfigs({ [fieldKey]: nextSortOrder });

    if (nextSortOrder) {
      onSort(fieldKey, nextSortOrder);
    }
  }, [sortConfigs, setSortConfigs, onSort]);

  // 선택된 지표들 필터링 (useMemo로 최적화)
  const selectedMetricsData = useMemo(() => {
    return metrics.filter((metric) => selectedMetrics.includes(metric.value));
  }, [metrics, selectedMetrics]);

  return (
    <div className="performanceTable">
      {(!Array.isArray(data) || data.length === 0) ? (
        <div className="no-data">
          <span>
            {errorMessage
              ? errorMessage
              : isSearched
                ? "데이터가 없습니다."
                : <>검색 조건 설정 후 조회하세요. <FontAwesomeIcon icon={faSearch} /></>
            }
          </span>
        </div>
      ) : (
        <div className="table-container">
          <table className={selectedDateUnit === "all" ? "date-all" : ""}>
            <thead>
              <tr>
                <th>
                  <div className="sortable-header" onClick={() => handleSort("date")}>
                    <span>기간단위</span>
                    <div className="sort-arrows">
                      <span
                        className={`sort-arrow ${sortConfigs.date === 'asc' ? 'active' : ''}`}
                      >
                        ▲
                      </span>
                      <span
                        className={`sort-arrow ${sortConfigs.date === 'desc' ? 'active' : ''}`}
                      >
                        ▼
                      </span>
                    </div>
                  </div>
                </th>
                <th>
                  <div className="sortable-header" onClick={() => handleSort("advertising_company_name")}>
                    <span>매체</span>
                    <div className="sort-arrows">
                      <span
                        className={`sort-arrow ${sortConfigs.advertising_company_name === 'asc' ? 'active' : ''}`}
                      >
                        ▲
                      </span>
                      <span
                        className={`sort-arrow ${sortConfigs.advertising_company_name === 'desc' ? 'active' : ''}`}
                      >
                        ▼
                      </span>
                    </div>
                  </div>
                </th>
                {selectedAnalysisLevel === "ad_title" && (
                  <th className="ad-title-column">
                    <div className="sortable-header" onClick={() => handleSort("ad_title")}>
                      <span>광고제목</span>
                      <div className="sort-arrows">
                        <span
                          className={`sort-arrow ${sortConfigs.ad_title === 'asc' ? 'active' : ''}`}
                        >
                          ▲
                        </span>
                        <span
                          className={`sort-arrow ${sortConfigs.ad_title === 'desc' ? 'active' : ''}`}
                        >
                          ▼
                        </span>
                      </div>
                    </div>
                  </th>
                )}
                {selectedMetricsData.map((metric) => (
                  <th key={metric.value} className={numericMetrics.includes(metric.value) ? 'number-header' : ''}>
                    <div className="sortable-header" onClick={() => handleSort(metric.value)}>
                      <span>{metric.label}</span>
                      <div className="sort-arrows">
                        <span
                          className={`sort-arrow ${sortConfigs[metric.value] === 'asc' ? 'active' : ''}`}
                        >
                          ▲
                        </span>
                        <span
                          className={`sort-arrow ${sortConfigs[metric.value] === 'desc' ? 'active' : ''}`}
                        >
                          ▼
                        </span>
                      </div>
                    </div>
                  </th>
                ))}
                {unselectedMetrics.map((_, index) => (
                  <th key={`empty-${index}`}></th>
                ))}
              </tr>
            </thead>
            <tbody>
              {data.map((row, idx) => (
                <tr key={idx}>
                  <td>{formatDateDisplay(row.date)}</td>
                  <td>{row.advertising_company_name}</td>
                  {selectedAnalysisLevel === "ad_title" && (
                    <td className="ad-title-column">{selectedDateUnit === "hour" ? "-" : row.ad_title}</td>
                  )}

                  {selectedMetricsData.map((metric) => (
                    <td key={metric.value} className={numericMetrics.includes(metric.value) ? 'number-column' : ''}>
                      {selectedDateUnit === "hour" &&
                      metric.value !== "customer_count"
                        ? "-"
                        : formatValue(row[metric.value], metric.value)}
                    </td>
                  ))}
                  {unselectedMetrics.map((_, index) => (
                    <td key={`empty-${index}`}></td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};

// React.memo로 불필요한 리렌더링 방지
export default React.memo(PerformanceTable);
