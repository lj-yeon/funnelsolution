import React, { useState, useEffect, useCallback, useMemo } from "react";
import axios from "axios";

import DateFilter from "./DateFilter";

const PerformanceComparisonModal = ({
  //숫자 포맷팅 함수
  formatNumber,
  // 선택된 병원
  selectedHospital,
  // 모달 ONOFF
  performanceComparisonModal,
  togglePerformanceComparisonModal,
  // 날짜 기준
  dateType,

  // 기수 관련
  cohortList,
  selectedCohort,
  setSelectedCohort,
  // 선택된 매체
  mainMediaStr,
  subMediaStr,
}) => {
  const cleanMedia = useCallback((mediaStr, excludeId) => {
    if (!mediaStr) return "";
    return mediaStr
      .split(",")
      .filter((id) => id !== excludeId && id !== "")
      .join(",");
  }, []);

  const [baseData, setBaseData] = useState({});
  const [compareData, setCompareData] = useState({});

  // 기본 날짜 범위 (오늘)
  const getToday = () => new Date();

  // 조회기간 상태
  const [baseDateRange, setBaseDateRange] = useState({
    startDate: new Date(getToday().setDate(getToday().getDate() - 6)),
    endDate: getToday(),
  });
  const [baseDateOption, setBaseDateOption] = useState("최근 7일");
  const [baseDatePickerStatus, setBaseDatePickerStatus] = useState(false);

  // 비교기간 상태
  const [compareDateRange, setCompareDateRange] = useState({
    startDate: new Date(getToday().setDate(getToday().getDate() - 6)),
    endDate: getToday(),
  });

  const [compareDateOption, setCompareDateOption] = useState("최근 7일");
  const [compareDatePickerStatus, setCompareDatePickerStatus] = useState(false);

  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);

  // 날짜 범위에 따른 옵션 자동 매칭 함수
  const getDateOptionFromRange = useCallback((startDate, endDate) => {
    const start = new Date(startDate);
    const end = new Date(endDate);
    const today = new Date();
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);

    // 날짜 차이 계산
    const diffTime = Math.abs(end - start);
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

    // 오늘 날짜와 비교하여 매칭
    const isToday = start.toDateString() === today.toDateString() &&
                    end.toDateString() === today.toDateString();
    const isYesterday = start.toDateString() === yesterday.toDateString() &&
                        end.toDateString() === yesterday.toDateString();

    // 최근 N일 패턴 확인
    const isRecentDays = (days) => {
      const recentStart = new Date(today);
      recentStart.setDate(recentStart.getDate() - (days - 1));
      return start.toDateString() === recentStart.toDateString() &&
             end.toDateString() === today.toDateString();
    };

    if (isToday) return "오늘";
    if (isYesterday) return "어제";
    if (isRecentDays(7)) return "최근 7일";
    if (isRecentDays(30)) return "최근 30일";
    if (isRecentDays(14)) return "최근 14일";

    // 이번 주 확인
    const startOfWeek = new Date(today);
    startOfWeek.setDate(today.getDate() - today.getDay());
    const endOfWeek = new Date(startOfWeek);
    endOfWeek.setDate(startOfWeek.getDate() + 6);

    if (start.toDateString() === startOfWeek.toDateString() &&
        end.toDateString() === endOfWeek.toDateString()) {
      return "이번 주";
    }

    // 이번 달 확인
    const startOfMonth = new Date(today.getFullYear(), today.getMonth(), 1);
    const endOfMonth = new Date(today.getFullYear(), today.getMonth() + 1, 0);

    if (start.toDateString() === startOfMonth.toDateString() &&
        end.toDateString() === endOfMonth.toDateString()) {
      return "이번 달";
    }

    return "사용자 지정";
  }, []);

  // 날짜 범위 변경 시 옵션 자동 업데이트
  useEffect(() => {
    const newOption = getDateOptionFromRange(baseDateRange.startDate, baseDateRange.endDate);
    setBaseDateOption(newOption);
  }, [baseDateRange, getDateOptionFromRange]);

  useEffect(() => {
    const newOption = getDateOptionFromRange(compareDateRange.startDate, compareDateRange.endDate);
    setCompareDateOption(newOption);
  }, [compareDateRange, getDateOptionFromRange]);

  // 날짜를 로컬 시간 기준으로 포맷하는 함수 (메인 페이지와 동일한 방식)
  const formatDateToLocal = useCallback((date) => {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  }, []);

  // 자동으로 데이터 불러오기
  const fetchData = useCallback(async () => {
    console.log('fetchData 호출됨');
    setLoading(true);

    const formData = {
      hospital_name_id: selectedHospital,
      startDate: formatDateToLocal(baseDateRange.startDate),
      endDate: formatDateToLocal(baseDateRange.endDate),
      compStartDate: formatDateToLocal(compareDateRange.startDate),
      compEndDate: formatDateToLocal(compareDateRange.endDate),
      date_field: dateType === "receipt" ? 1 : 2,
      main_media: cleanMedia(mainMediaStr, "-1"),
      sub_media: cleanMedia(subMediaStr, "-2"),
    };

    try {
      const response = await axios.post("/api/mainreport/compare", formData);
      setBaseData(response.data.data.base);
      setCompareData(response.data.data.compare);

      console.log("서버 응답:", response.data);
      console.log("baseData:", response.data.data.base);
      console.log("compareData:", response.data.data.compare);
    } catch (error) {
      console.error("에러 발생:", error);
      alert("데이터 불러오기에 실패했습니다.");
    }
    setLoading(false);
  }, [baseDateRange, compareDateRange, selectedHospital, dateType, cleanMedia, mainMediaStr, subMediaStr, formatDateToLocal]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  /////////////////////-----------------------------------------------------------

  const table1Lable = [
    { key: "total_ad_spend", label: "광고비 지출" },
    { key: "dbUnitPrice", label: "DB 단가" },
    { key: "customer_count", label: "DB 수량" },
    { key: "total_payment", label: "총 진료비 합계" },
    { key: "roas", label: "현재 ROAS" },
  ];

  const table2Lable = [
    { key: "reservation_count", label: "예약 건수" },
    { key: "first_reservation_rate", label: "예약률" },
    { key: "consultPaidCount", label: "방문 수" },
    { key: "promise_fulfillment_rate", label: "약속 이행률" },
    { key: "DBdangConsultRate", label: "DB당 내원율" },
  ];

  const table3Lable = [
    { key: "paid_count", label: "상담 동의 (결제자 기준)" },
    { key: "consult_consent_rate", label: "상담 동의율" },
    { key: "new_customer_unit_price", label: "신환 객단가 (결제자 기준)" },
    { key: "pending_reservation_count", label: "내원 예정 수" },
    { key: "payment_rate_per_db", label: "DB당 결제율" },
  ];

  const calcEfficiency = useCallback((base, compare) => {
    const b = Number(base);
    const c = Number(compare);

    if (isNaN(b) || isNaN(c) || c === 0) return "-";

    const diff = ((b - c) / c) * 100;
    return Math.round(diff * 100) / 100;
  }, []);

  const table1Value = [
    {
      key: "total_ad_spend",
      base: formatNumber(baseData?.adSpendingStats?.total_ad_spend, "₩"),
      compare: formatNumber(compareData?.adSpendingStats?.total_ad_spend, "₩"),
      efficiency: calcEfficiency(
        baseData?.adSpendingStats?.total_ad_spend,
        compareData?.adSpendingStats?.total_ad_spend
      ),
    },
    {
      key: "dbUnitPrice",
      base: formatNumber(
        baseData?.adSpendingStats?.total_ad_spend /
          baseData?.tmStats?.customer_count,
        "₩"
      ),
      compare: formatNumber(
        compareData?.adSpendingStats?.total_ad_spend /
          compareData?.tmStats?.customer_count,
        "₩"
      ),
      efficiency: calcEfficiency(
        baseData?.adSpendingStats?.total_ad_spend /
          baseData?.tmStats?.customer_count,
        compareData?.adSpendingStats?.total_ad_spend /
          compareData?.tmStats?.customer_count
      ),
    },
    {
      key: "customer_count",
      base: baseData?.tmStats?.customer_count,
      compare: compareData?.tmStats?.customer_count,
      efficiency: calcEfficiency(
        baseData?.tmStats?.customer_count,
        compareData?.tmStats?.customer_count
      ),
    },
    {
      key: "total_payment",
      base: formatNumber(baseData?.tmStats?.total_payment, "₩"),
      compare: formatNumber(compareData?.tmStats?.total_payment, "₩"),
      efficiency: calcEfficiency(
        baseData?.tmStats?.total_payment,
        compareData?.tmStats?.total_payment
      ),
    },
    {
      key: "roas",
      base:
        !baseData?.adSpendingStats?.total_ad_spend || baseData?.adSpendingStats?.total_ad_spend === 0
          ? "-"
          : formatNumber(
              (baseData?.tmStats?.total_payment /
                baseData?.adSpendingStats?.total_ad_spend) *
                100,
              "%"
            ),
      compare:
        !compareData?.adSpendingStats?.total_ad_spend || compareData?.adSpendingStats?.total_ad_spend === 0
          ? "-"
          : formatNumber(
              (compareData?.tmStats?.total_payment /
                compareData?.adSpendingStats?.total_ad_spend) *
                100,
              "%"
            ),
      efficiency:
        !baseData?.adSpendingStats?.total_ad_spend || baseData?.adSpendingStats?.total_ad_spend === 0 ||
        !compareData?.adSpendingStats?.total_ad_spend || compareData?.adSpendingStats?.total_ad_spend === 0
          ? "-"
          : calcEfficiency(
              (baseData?.tmStats?.total_payment /
                baseData?.adSpendingStats?.total_ad_spend) *
                100,
              (compareData?.tmStats?.total_payment /
                compareData?.adSpendingStats?.total_ad_spend) *
                100
            ),
    },
  ];

  const table2Value = [
    {
      key: "reservation_count",
      base: baseData?.tmStats?.reservation_count,
      compare: compareData?.tmStats?.reservation_count,
      efficiency: calcEfficiency(
        baseData?.tmStats?.reservation_count,
        compareData?.tmStats?.reservation_count
      ),
    },
    {
      key: "first_reservation_rate",
      base: formatNumber(baseData?.tmStats?.first_reservation_rate, "%"),
      compare: formatNumber(compareData?.tmStats?.first_reservation_rate, "%"),
      efficiency: calcEfficiency(
        baseData?.tmStats?.first_reservation_rate,
        compareData?.tmStats?.first_reservation_rate
      ),
    },
    {
      key: "consultPaidCount",
      base: baseData?.tmStats?.consultPaidCount,
      compare: compareData?.tmStats?.consultPaidCount,
      efficiency: calcEfficiency(
        baseData?.tmStats?.consultPaidCount,
        compareData?.tmStats?.consultPaidCount
      ),
    },
    {
      key: "promise_fulfillment_rate",
      base: formatNumber(baseData?.tmStats?.promise_fulfillment_rate, "%"),
      compare: formatNumber(compareData?.tmStats?.promise_fulfillment_rate, "%"),
      efficiency: calcEfficiency(
        baseData?.tmStats?.promise_fulfillment_rate,
        compareData?.tmStats?.promise_fulfillment_rate
      ),
    },
    {
      key: "DBdangConsultRate",
      base: formatNumber(baseData?.tmStats?.DBdangConsultRate, "%"),
      compare: formatNumber(compareData?.tmStats?.DBdangConsultRate, "%"),
      efficiency: calcEfficiency(
        baseData?.tmStats?.DBdangConsultRate,
        compareData?.tmStats?.DBdangConsultRate
      ),
    },
  ];

  const table3Value = [
    {
      key: "paid_count",
      base: baseData?.tmStats?.paid_count,
      compare: compareData?.tmStats?.paid_count,
      efficiency: calcEfficiency(
        baseData?.tmStats?.paid_count,
        compareData?.tmStats?.paid_count
      ),
    },
    {
      key: "consult_consent_rate",
      base: formatNumber(baseData?.tmStats?.consult_consent_rate, "%"),
      compare: formatNumber(compareData?.tmStats?.consult_consent_rate, "%"),
      efficiency: calcEfficiency(
        baseData?.tmStats?.consult_consent_rate,
        compareData?.tmStats?.consult_consent_rate
      ),
    },
    {
      key: "new_customer_unit_price",
      base: formatNumber(baseData?.tmStats?.new_customer_unit_price, "₩"),
      compare: formatNumber(compareData?.tmStats?.new_customer_unit_price, "₩"),
      efficiency: calcEfficiency(
        baseData?.tmStats?.new_customer_unit_price,
        compareData?.tmStats?.new_customer_unit_price
      ),
    },
    {
      key: "pending_reservation_count",
      base: baseData?.tmStats?.pending_reservation_count,
      compare: compareData?.tmStats?.pending_reservation_count,
      efficiency: calcEfficiency(
        baseData?.tmStats?.pending_reservation_count,
        compareData?.tmStats?.pending_reservation_count
      ),
    },
    {
      key: "payment_rate_per_db",
      base: formatNumber(
        (baseData?.tmStats?.paid_count / baseData?.tmStats?.customer_count) * 100,
        "%"
      ),
      compare: formatNumber(
        (compareData?.tmStats?.paid_count / compareData?.tmStats?.customer_count) *
          100,
        "%"
      ),
      efficiency: calcEfficiency(
        (baseData?.tmStats?.paid_count / baseData?.tmStats?.customer_count) * 100,
        (compareData?.tmStats?.paid_count / compareData?.tmStats?.customer_count) *
          100
      ),
    },
  ];

  const PerformanceTable = useCallback(({ labelList, valueList }) => (
    <table className={`performance-table`}>
      <thead>
        <tr>
          <th>기간</th>
          {valueList.map((item) => (
            <th key={item.key}>
              {labelList.find((l) => l.key === item.key)?.label}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        <tr>
          <td>비교기간</td>
          {valueList.map((item) => (
            <td key={item.key + "-compare"}>{item.compare}</td>
          ))}
        </tr>
        <tr>
          <td>조회기간</td>
          {valueList.map((item) => (
            <td key={item.key + "-base"}>{item.base}</td>
          ))}
        </tr>
        <tr>
          <td>증감률</td>
          {valueList.map((item) => (
            <td key={item.key + "-diff"}>
              <span
                className={`efficiency ${
                  item.efficiency > 0 ? "up" : item.efficiency < 0 ? "down" : ""
                }`}
              >
                {item.efficiency > 0 ? "▲" : item.efficiency < 0 ? "▼" : ""}
                {` `}
                {typeof item.efficiency === "number"
                  ? `${Math.abs(item.efficiency)}%`
                  : "-"}
              </span>
            </td>
          ))}
        </tr>
      </tbody>
    </table>
  ), []);

  const isReady =
    !loading &&
    baseData?.tmStats &&
    compareData?.tmStats &&
    baseData?.adSpendingStats &&
    compareData?.adSpendingStats;

  console.log('Modal Debug:', {
    loading,
    baseData: !!baseData,
    compareData: !!compareData,
    baseDataTmStats: !!baseData?.tmStats,
    compareDataTmStats: !!compareData?.tmStats,
    isReady
  });

  if (!isReady)
    return (
      <div className="performanceComparisonModal">
        <div className="content">
          {loading ? "로딩 중..." : "데이터를 불러오는 중..."}
        </div>
      </div>
    );

  return (
    <div className="performanceComparisonModal">
      <div className="content">
        <button className="closeBtn" onClick={togglePerformanceComparisonModal}>
          <svg
            xmlns="http://www.w3.org/2000/svg"
            width="14"
            height="14"
            viewBox="0 0 14 14"
            fill="none"
          >
            <path d="M1 1L13 13M13 1L1 13" stroke="#919191" />
          </svg>
        </button>
        <div className="date-box-wrap">
          <div className="date-box">
            <h4>조회기간 선택</h4>
            <DateFilter
              customDateRange={baseDateRange}
              setCustomDateRange={setBaseDateRange}
              selectedDateOption={baseDateOption}
              setSelectedDateOption={setBaseDateOption}
              datePickerStatus={baseDatePickerStatus}
              setDatePickerStatus={setBaseDatePickerStatus}
              cohortOptions={cohortList} // ❗️ 있으면 보여짐
              selectedCohort={selectedCohort}
              setSelectedCohort={setSelectedCohort}
              getDateOptionFromRange={getDateOptionFromRange}
            />
          </div>
          <div className="date-box">
            <h4>비교기간 선택</h4>
            <DateFilter
              customDateRange={compareDateRange}
              setCustomDateRange={setCompareDateRange}
              selectedDateOption={compareDateOption}
              setSelectedDateOption={setCompareDateOption}
              datePickerStatus={compareDatePickerStatus}
              setDatePickerStatus={setCompareDatePickerStatus}
              cohortOptions={cohortList}
              selectedCohort={selectedCohort}
              setSelectedCohort={setSelectedCohort}
              getDateOptionFromRange={getDateOptionFromRange}
            />
          </div>
        </div>
        {/* 첫번째테이블 */}

        <PerformanceTable labelList={table1Lable} valueList={table1Value} />
        <PerformanceTable labelList={table2Lable} valueList={table2Value} />
        <PerformanceTable labelList={table3Lable} valueList={table3Value} />
      </div>
    </div>
  );
};
export default PerformanceComparisonModal;
