import React, { useEffect, useState, useMemo } from "react";
import axios from "axios";
import "./AllHospitalsTable.css";

const AllHospitalsTable = ({
  dateType,
  formatNumber,
  onHospitalClick,
  dateMode = "latest_cohort",
  customDateRange
}) => {
  const [allHospitalsData, setAllHospitalsData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [sortConfig, setSortConfig] = useState({ key: null, direction: 'asc' });
  const [teamFilter, setTeamFilter] = useState("전체"); // 팀 필터 (전체/DB팀/브랜드팀)

  useEffect(() => {
    const fetchAllHospitalsData = async () => {
      // custom_date 모드일 때 startDate와 endDate가 모두 없으면 API 호출하지 않음
      if (dateMode === "custom_date" && (!customDateRange?.startDate || !customDateRange?.endDate)) {
        setLoading(false);
        return;
      }

      setLoading(true);
      setError(null);

      try {
        let response;

        // dateMode에 따라 다른 API 호출
        if (dateMode === "custom_date" && customDateRange?.startDate && customDateRange?.endDate) {
          // 사용자 지정 날짜 범위로 조회
          response = await axios.post("/api/mainreport/all-hospitals-by-date", {
            startDate: customDateRange.startDate,
            endDate: customDateRange.endDate,
            date_field: dateType === "receipt" ? 1 : 2,
          });
        } else {
          // 최신 기수 기준으로 조회 (기본값)
          response = await axios.post("/api/mainreport/all-hospitals", {
            date_field: dateType === "receipt" ? 1 : 2,
          });
        }

        if (response.data.success) {
          setAllHospitalsData(response.data.data);
        } else {
          setError(response.data.msg || "데이터를 불러오는데 실패했습니다.");
        }
      } catch (err) {
        console.error("모든 병원 데이터 조회 실패:", err);
        setError("데이터를 불러오는 중 오류가 발생했습니다.");
      } finally {
        setLoading(false);
      }
    };

    fetchAllHospitalsData();
  }, [dateType, dateMode, customDateRange]);

  // 접수일 기준 컬럼
  const receiptColumns = [
    { key: "hospital_name", label: "병원명" },
    { key: "start_date", label: "시작일" },
    { key: "end_date", label: "종료일" },
    { key: "total_ad_spend", label: "광고비", format: "₩" },
    { key: "customer_count", label: "DB 수량" },
    { key: "dbUnitPrice", label: "DB단가", format: "₩" },
    { key: "first_reservation_rate", label: "예약률", format: "%" },
    { key: "promise_fulfillment_rate", label: "약속 이행률", format: "%" },
    { key: "consult_consent_rate", label: "상담 동의율", format: "%" },
    { key: "new_customer_unit_price", label: "신환 객단가", format: "₩" },
    { key: "consultPaidCount", label: "내원수" },
    { key: "total_payment", label: "총 진료비", format: "₩" },
    { key: "finalExpectedRevenue", label: "예상 매출", format: "₩" },
    { key: "endROAS", label: "마감 ROAS", format: "ROAS" },
  ];

  // 방문일 기준 컬럼
  const visitColumns = [
    { key: "hospital_name", label: "병원명" },
    { key: "start_date", label: "시작일" },
    { key: "end_date", label: "종료일" },
    { key: "promise_fulfillment_rate", label: "약속 이행률", format: "%" },
    { key: "consult_consent_rate", label: "상담 동의율", format: "%" },
    { key: "new_customer_unit_price", label: "신환 객단가", format: "₩" },
    { key: "consultPaidCount", label: "내원수" },
    { key: "total_payment", label: "총 진료비", format: "₩" },
    { key: "finalExpectedRevenue", label: "예상 매출", format: "₩" },
    { key: "endROAS", label: "마감 ROAS", format: "ROAS" },
  ];

  const columns = dateType === "receipt" ? receiptColumns : visitColumns;

  // 정렬 함수 - 클릭할 때마다 undefined -> asc -> desc -> undefined 순환
  const handleSort = (key) => {
    setSortConfig((prev) => {
      if (prev.key !== key) {
        // 다른 컬럼 클릭 시 오름차순부터 시작
        return { key, direction: 'asc' };
      }
      // 같은 컬럼 클릭 시 순환
      if (prev.direction === 'asc') {
        return { key, direction: 'desc' };
      }
      if (prev.direction === 'desc') {
        return { key: null, direction: null };
      }
      return { key, direction: 'asc' };
    });
  };

  // 팀 필터에 따라 데이터 필터링
  const filteredData = useMemo(() => {
    if (!allHospitalsData || allHospitalsData.length === 0) return [];

    if (teamFilter === "브랜드팀") {
      // 병원명이 (브)로 끝나는 병원만
      return allHospitalsData.filter((hospital) =>
        hospital.hospital_name?.endsWith("(브)")
      );
    } else if (teamFilter === "DB팀") {
      // 병원명이 (브)로 끝나지 않는 병원만
      return allHospitalsData.filter((hospital) =>
        !hospital.hospital_name?.endsWith("(브)")
      );
    }

    // 전체
    return allHospitalsData;
  }, [allHospitalsData, teamFilter]);

  // 합계 행 계산
  const totalRow = useMemo(() => {
    if (!filteredData || filteredData.length === 0) return null;

    // finalExpectedRevenue와 endROAS가 모두 null인지 확인
    const allFinalExpectedRevenueNull = filteredData.every(
      h => h.finalExpectedRevenue === null || h.finalExpectedRevenue === undefined
    );
    const allEndROASNull = filteredData.every(
      h => h.endROAS === null || h.endROAS === undefined
    );

    const sums = filteredData.reduce((acc, hospital) => {
      // 접수일 기준만 있는 필드
      if (dateType === "receipt") {
        acc.total_ad_spend += hospital.total_ad_spend || 0;
        acc.customer_count += hospital.customer_count || 0;
        acc.reservation_count += hospital.reservation_count || 0;
      }
      // 공통 필드
      acc.consultPaidCount += hospital.consultPaidCount || 0;
      acc.paid_count += hospital.paid_count || 0;
      acc.total_payment += hospital.total_payment || 0;

      // null이 아닌 경우만 합산
      if (hospital.finalExpectedRevenue !== null && hospital.finalExpectedRevenue !== undefined) {
        acc.finalExpectedRevenue += hospital.finalExpectedRevenue || 0;
      }
      acc.depositAmount += hospital.depositAmount || 0;

      return acc;
    }, {
      total_ad_spend: 0,
      customer_count: 0,
      reservation_count: 0,
      consultPaidCount: 0,
      paid_count: 0,
      total_payment: 0,
      finalExpectedRevenue: 0,
      depositAmount: 0,
    });

    // 계산된 필드
    const calculated = {
      hospital_name: "합계",
      start_date: "-",
      end_date: "-",
      // DB 단가 = 광고비 합계 / DB 수량 합계
      dbUnitPrice: sums.customer_count > 0
        ? Math.round(sums.total_ad_spend / sums.customer_count)
        : 0,
      // 예약률 = 예약 건수 합계 / DB 수량 합계 * 100
      first_reservation_rate: sums.customer_count > 0
        ? Number(((sums.reservation_count / sums.customer_count) * 100).toFixed(2))
        : 0,
      // 약속 이행률 = 내원 수 합계 / 예약 건수 합계 * 100
      // 방문일 기준일 때는 예약 건수가 없으므로 계산 불가
      promise_fulfillment_rate: (dateType === "receipt" && sums.reservation_count > 0)
        ? Number(((sums.consultPaidCount / sums.reservation_count) * 100).toFixed(2))
        : 0,
      // 상담 동의율 = 결제 수 합계 / 내원 수 합계 * 100
      consult_consent_rate: sums.consultPaidCount > 0
        ? Number(((sums.paid_count / sums.consultPaidCount) * 100).toFixed(2))
        : 0,
      // 신환 객단가 = 총 진료비 합계 / 결제 수 합계
      new_customer_unit_price: sums.paid_count > 0
        ? Math.round(sums.total_payment / sums.paid_count)
        : 0,
      // 마감 ROAS = 모든 병원이 null이면 null, 아니면 계산
      endROAS: allEndROASNull
        ? null
        : (sums.depositAmount > 0
          ? Number((sums.finalExpectedRevenue / sums.depositAmount).toFixed(2))
          : 0),
      // 합계 값
      total_ad_spend: sums.total_ad_spend,
      customer_count: sums.customer_count,
      consultPaidCount: sums.consultPaidCount,
      total_payment: sums.total_payment,
      // 예상 매출 = 모든 병원이 null이면 null, 아니면 합계
      finalExpectedRevenue: allFinalExpectedRevenueNull
        ? null
        : Math.round(sums.finalExpectedRevenue),
    };

    return calculated;
  }, [filteredData, dateType]);

  // 정렬된 데이터
  const sortedData = useMemo(() => {
    if (!sortConfig.key) return filteredData;

    const sorted = [...filteredData].sort((a, b) => {
      const aValue = a[sortConfig.key];
      const bValue = b[sortConfig.key];

      // null/undefined 처리
      if (aValue == null && bValue == null) return 0;
      if (aValue == null) return 1;
      if (bValue == null) return -1;

      // 숫자 비교
      if (typeof aValue === 'number' && typeof bValue === 'number') {
        return sortConfig.direction === 'asc' ? aValue - bValue : bValue - aValue;
      }

      // 문자열 비교
      const aStr = String(aValue);
      const bStr = String(bValue);
      return sortConfig.direction === 'asc'
        ? aStr.localeCompare(bStr)
        : bStr.localeCompare(aStr);
    });

    return sorted;
  }, [filteredData, sortConfig]);

  // 헤더 텍스트 결정
  const headerTitle = dateMode === "custom_date" && customDateRange?.startDate && customDateRange?.endDate
    ? "전체 병원 현황"
    : "전체 병원 최근 기수 현황";

  if (loading) {
    return (
      <div className="all-hospitals-table-container">
        <div className="section-header">
          <h3>{headerTitle}</h3>
        </div>
        <div className="loading-message">데이터를 불러오는 중...</div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="all-hospitals-table-container">
        <div className="section-header">
          <h3>{headerTitle}</h3>
        </div>
        <div className="error-message">{error}</div>
      </div>
    );
  }

  if (!allHospitalsData || allHospitalsData.length === 0) {
    return (
      <div className="all-hospitals-table-container">
        <div className="section-header">
          <h3>{headerTitle}</h3>
        </div>
        <div className="no-data-message">표시할 데이터가 없습니다.</div>
      </div>
    );
  }

  return (
    <div className="all-hospitals-table-container">
      <div className="section-header">
        <h3>{headerTitle}</h3>
        <div className="right-controls">
          <div className="team-filter-container">
            <label>
              <input
                type="radio"
                name="teamFilter"
                value="전체"
                checked={teamFilter === "전체"}
                onChange={(e) => setTeamFilter(e.target.value)}
              />
              전체
            </label>
            <label>
              <input
                type="radio"
                name="teamFilter"
                value="DB팀"
                checked={teamFilter === "DB팀"}
                onChange={(e) => setTeamFilter(e.target.value)}
              />
              DB팀
            </label>
            <label>
              <input
                type="radio"
                name="teamFilter"
                value="브랜드팀"
                checked={teamFilter === "브랜드팀"}
                onChange={(e) => setTeamFilter(e.target.value)}
              />
              브랜드팀
            </label>
          </div>
          <span className="date-type-badge">
            {dateType === "receipt" ? "접수일 기준" : "방문일 기준"}
          </span>
        </div>
      </div>

      <div
        className={`table-wrapper all-hospitals-wrapper ${dateType === "payment" ? "visit-mode" : "receipt-mode"}`}
      >
        <div className="table-scroll-container all-hospitals-scroll">
          <table
            className={`all-hospitals-main-table ${dateType === "payment" ? "visit-mode" : "receipt-mode"}`}
          >
            <thead className="all-hospitals-thead">
              <tr className="all-hospitals-tr">
                {columns.map((col, index) => (
                  <th key={col.key} className="all-hospitals-th">
                    <div className="sortable-header">
                      <span>{col.label}</span>
                      <div className="sort-arrows">
                        <span
                          className={`sort-arrow ${
                            sortConfig.key === col.key && sortConfig.direction === 'asc' ? 'active' : ''
                          }`}
                          onClick={() => handleSort(col.key)}
                        >
                          ▲
                        </span>
                        <span
                          className={`sort-arrow ${
                            sortConfig.key === col.key && sortConfig.direction === 'desc' ? 'active' : ''
                          }`}
                          onClick={() => handleSort(col.key)}
                        >
                          ▼
                        </span>
                      </div>
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="all-hospitals-tbody">
              {sortedData.map((hospital, index) => (
                <tr key={`${hospital.hospital_name_id}-${hospital.cohort}`} className="all-hospitals-tr">
                  {columns.map((col, colIndex) => {
                    // 병원명 컬럼인 경우
                    if (col.key === "hospital_name") {
                      return (
                        <td
                          key={col.key}
                          className="all-hospitals-td hospital-name-cell"
                          onClick={() => {
                            if (onHospitalClick) {
                              onHospitalClick(hospital.hospital_name_id, hospital.hospital_name);
                            }
                          }}
                        >
                          {hospital.hospital_name ?? "-"}
                        </td>
                      );
                    }

                    // 포맷이 있는 경우
                    if (col.format) {
                      return (
                        <td key={col.key} className="all-hospitals-td">
                          {hospital[col.key] === null || hospital[col.key] === undefined
                            ? "-"
                            : formatNumber(hospital[col.key], col.format)}
                        </td>
                      );
                    }

                    // 일반 컬럼
                    return (
                      <td key={col.key} className="all-hospitals-td">
                        {hospital[col.key] ?? "-"}
                      </td>
                    );
                  })}
                </tr>
              ))}

              {/* 합계 행 */}
              {totalRow && (
                <tr className="all-hospitals-tr total-row">
                  {columns.map((col) => {
                    // 병원명 컬럼인 경우
                    if (col.key === "hospital_name") {
                      return (
                        <td key={col.key} className="all-hospitals-td total-cell">
                          {totalRow.hospital_name}
                        </td>
                      );
                    }

                    // 포맷이 있는 경우
                    if (col.format) {
                      return (
                        <td key={col.key} className="all-hospitals-td total-cell">
                          {totalRow[col.key] === null || totalRow[col.key] === undefined
                            ? "-"
                            : formatNumber(totalRow[col.key], col.format)}
                        </td>
                      );
                    }

                    // 일반 컬럼
                    return (
                      <td key={col.key} className="all-hospitals-td total-cell">
                        {totalRow[col.key] ?? "-"}
                      </td>
                    );
                  })}
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default AllHospitalsTable;
