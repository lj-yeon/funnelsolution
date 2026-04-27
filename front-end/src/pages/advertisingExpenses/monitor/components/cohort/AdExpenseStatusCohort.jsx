// 1. React 및 React 내장 훅 (가장 먼저 로드)
import React, { useState, useEffect, useCallback, useMemo } from "react";

// 2. 외부 라이브러리 (번들 크기가 큰 순서)
import axios from "axios";

// 3. 내부 컴포넌트
import Spinner from "../../../../../components/Spinner";

// 4. CSS 파일 (마지막에 로드하여 스타일 적용)
import "./AdExpenseStatusCohort.css";
const AdExpenseStatusCohort = () => {
  // 1. Props 구조분해 (없음)

  // 2. State 선언 (관련 상태 통합)
  // 날짜 관련 상태 통합
  const [dateState, setDateState] = useState(() => {
    const now = new Date();
    return {
      selectedYear: now.getFullYear(),
      selectedMonth: now.getMonth() + 1,
      daysInMonth: 0,
      previousDate: now.getDate() - 1,
    };
  });

  // API 관련 상태 통합
  const [apiState, setApiState] = useState({
    adExpenseStatusRows: [],
    isLoading: false,
    errorMessage: "",
  });

  // 정렬 상태 관리
  const [sortState, setSortState] = useState({
    sortColumn: "hospital_code",
    sortDirection: null, // null: 기본 정렬, 'asc': 오름차순, 'desc': 내림차순
  });

  // 기수 선택 관련 상태 통합
  const [cohortState, setCohortState] = useState({
    selectedRowIndex: null,
    cohortOptions: [],
  });

  // 3. 일반 함수들 (useMemo로 최적화)
  const adExpenseStatusHeader = useMemo(
    () => [
      { label: "병원명", key: "hospital_name", sortable: false },
      { label: "기수", key: "cohort", sortable: false },
      { label: "DB 광고 예산", key: "dbAdBudget", sortable: true },
      { label: "DB 소진 광고비", key: "total_ad_spend", sortable: true },
      { label: "남은 예산", key: "remainingBudget", sortable: true },
      { label: "현재 소진율", key: "spentPercent", sortable: true },
      { label: "예산 대비", key: "targetComparison", sortable: true },
      { label: "소진 필요 일일 광고비", key: "dailyAdExpense", sortable: true },
    ],
    []
  );

  // 월 변경 처리 함수 (useCallback으로 최적화)
  const handleMonthChange = useCallback((direction) => {
    setDateState((prevDateState) => {
      let newYear = prevDateState.selectedYear;
      let newMonth = prevDateState.selectedMonth;

      if (direction === "prev") {
        if (newMonth === 1) {
          newYear -= 1;
          newMonth = 12;
        } else {
          newMonth -= 1;
        }
      } else if (direction === "next") {
        if (newMonth === 12) {
          newYear += 1;
          newMonth = 1;
        } else {
          newMonth += 1;
        }
      }

      return {
        ...prevDateState,
        selectedYear: newYear,
        selectedMonth: newMonth,
      };
    });
  }, []);

  // 달의 총 일수 계산 함수 (useCallback으로 최적화)
  const calculateDaysInMonth = useCallback((year, month) => {
    const lastDayOfMonth = new Date(year, month, 0);
    return lastDayOfMonth.getDate();
  }, []);

  // 4. 이벤트 핸들러
  // 광고비 소진현황 데이터 조회 (useCallback으로 최적화)
  const fetchData = useCallback(async () => {
    try {
      setApiState((prev) => ({ ...prev, isLoading: true, errorMessage: "" }));

      const formattedMonth = `${dateState.selectedYear}-${String(
        dateState.selectedMonth
      ).padStart(2, "0")}`;

      const response = await axios.get(`/api/adexpense/cohort-ads`, {
        params: {
          month: formattedMonth,
        },
      });

      // 백엔드 응답 구조에 따른 처리
      if (response.data && response.data.success) {
        setApiState((prev) => ({
          ...prev,
          adExpenseStatusRows: response.data.data || [],
          isLoading: false,
        }));
      } else if (response.data && Array.isArray(response.data)) {
        // 기존 데이터 형식 지원
        setApiState((prev) => ({
          ...prev,
          adExpenseStatusRows: response.data,
          isLoading: false,
        }));
      } else {
        setApiState((prev) => ({
          ...prev,
          errorMessage: response.data?.msg || "데이터 조회에 실패했습니다.",
          isLoading: false,
        }));
      }
    } catch (error) {
      const errorMessage =
        error.response?.data?.msg || "네트워크 오류가 발생했습니다";
      setApiState((prev) => ({
        ...prev,
        errorMessage,
        isLoading: false,
      }));
    }
  }, [dateState.selectedYear, dateState.selectedMonth]);

  // 정렬 핸들러 (useCallback으로 최적화)
  const handleSort = useCallback((columnKey) => {
    setSortState((prevState) => {
      if (prevState.sortColumn === columnKey) {
        // 같은 컬럼 클릭 시: null → asc → desc → null 순환
        if (prevState.sortDirection === null) {
          return { ...prevState, sortDirection: "asc" };
        } else if (prevState.sortDirection === "asc") {
          return { ...prevState, sortDirection: "desc" };
        } else {
          return { ...prevState, sortDirection: null };
        }
      } else {
        // 다른 컬럼 클릭 시: 해당 컬럼으로 변경하고 오름차순부터 시작
        return { sortColumn: columnKey, sortDirection: "asc" };
      }
    });
  }, []);

  // 데이터 정렬 함수 (useCallback으로 최적화)
  const sortData = useCallback(
    (data) => {
      return [...data].sort((a, b) => {
        let aValue, bValue;

        // sortDirection이 null이면 hospital_code 기본 정렬 (숫자 정렬)
        if (sortState.sortDirection === null) {
          aValue = parseInt(a.hospital_code) || 0;
          bValue = parseInt(b.hospital_code) || 0;
          return aValue - bValue;
        }

        // 일반 정렬
        if (sortState.sortColumn === "hospital_code") {
          aValue = parseInt(a.hospital_code) || 0;
          bValue = parseInt(b.hospital_code) || 0;
        } else {
          aValue = a[sortState.sortColumn] || 0;
          bValue = b[sortState.sortColumn] || 0;
        }

        if (sortState.sortColumn === "hospital_code") {
          // hospital_code는 숫자 정렬
          if (sortState.sortDirection === "asc") {
            return aValue - bValue;
          } else {
            return bValue - aValue;
          }
        } else {
          // 다른 컬럼은 기존 방식
          if (typeof aValue === "string") {
            aValue = aValue.toLowerCase();
            bValue = bValue.toLowerCase();
          }

          if (sortState.sortDirection === "asc") {
            return aValue > bValue ? 1 : aValue < bValue ? -1 : 0;
          } else {
            return aValue < bValue ? 1 : aValue > bValue ? -1 : 0;
          }
        }
      });
    },
    [sortState]
  );

  // 계산된 데이터를 미리 준비 (useMemo로 최적화)
  const processedRows = useMemo(() => {
    return apiState.adExpenseStatusRows.map((row) => {
      // 안전한 데이터 접근
      const dbAdBudget = row.dbAdBudget || 0;
      const total_ad_spend = row.total_ad_spend || 0;
      const remainingDays = Math.max(
        dateState.daysInMonth - dateState.previousDate,
        1
      ); // 0으로 나누기 방지

      // 남은 예산 (목표 예산 - DB 소진 광고비)
      const remainingBudget = dbAdBudget - total_ad_spend;

      // 소진율 (DB 소진 광고비 / 목표 예산) * 100
      const spentPercent =
        dbAdBudget > 0 ? (total_ad_spend / dbAdBudget) * 100 : 0;

      // 목표대비율 계산 (DB 소진 광고비 / 목표 예산) - 1
      const targetComparison =
        dbAdBudget > 0 ? (total_ad_spend / dbAdBudget - 1) * 100 : 0;

      // 소진 필요 일일 광고비 계산 (남은 예산 / 기수의 남은 일자)
      let dailyAdExpense = 0;

      if (row.start_date && row.end_date) {
        const today = new Date();
        today.setHours(0, 0, 0, 0);  // 시간 정보 제거 (날짜만 비교)

        const endDate = new Date(row.end_date);
        endDate.setHours(0, 0, 0, 0);  // 시간 정보 제거 (날짜만 비교)

        // 오늘부터 기수 종료일까지 남은 일수 계산 (오늘 포함)
        const timeDiff = endDate - today;
        const remainingCohortDays = Math.floor(timeDiff / (1000 * 60 * 60 * 24)) + 1;

        // 남은 일수가 양수이고 남은 예산이 있을 때만 계산
        if (remainingCohortDays > 0 && remainingBudget > 0) {
          dailyAdExpense = Math.floor(remainingBudget / remainingCohortDays);
        }
      }

      return {
        ...row,
        remainingBudget,
        spentPercent,
        targetComparison,
        dailyAdExpense,
      };
    });
  }, [
    apiState.adExpenseStatusRows,
    dateState.daysInMonth,
    dateState.previousDate,
    dateState.selectedMonth,
    dateState.selectedYear,
  ]);

  // 합계 계산 (useMemo로 최적화)
  const totals = useMemo(() => {
    if (processedRows.length === 0) {
      return {
        dbAdBudget: 0,
        total_ad_spend: 0,
        remainingBudget: 0,
        spentPercent: 0,
        targetComparison: 0,
        dailyAdExpense: 0,
      };
    }

    return processedRows.reduce(
      (acc, row) => ({
        dbAdBudget: acc.dbAdBudget + (row.dbAdBudget || 0),
        total_ad_spend: acc.total_ad_spend + (row.total_ad_spend || 0),
        remainingBudget: acc.remainingBudget + (row.remainingBudget || 0),
        spentPercent:
          acc.spentPercent + (row.spentPercent || 0) / processedRows.length,
        targetComparison:
          acc.targetComparison +
          (row.targetComparison || 0) / processedRows.length,
        dailyAdExpense: acc.dailyAdExpense + (row.dailyAdExpense || 0),
      }),
      {
        dbAdBudget: 0,
        total_ad_spend: 0,
        remainingBudget: 0,
        spentPercent: 0,
        targetComparison: 0,
        dailyAdExpense: 0,
      }
    );
  }, [processedRows]);

  // 기수 선택 관련 함수들 (useCallback으로 최적화)
  const handleCohortEditClick = useCallback(async (index, hospital_name_id) => {
    if (!hospital_name_id) {
      console.error("병원 ID가 없습니다.");
      return;
    }

    try {
      const response = await axios.get(
        `/api/adexpense/cohort-ads/by-hospital`,
        {
          params: { hospital_name_id },
        }
      );

      // 백엔드 응답 구조에 따른 처리
      if (response.data && response.data.success) {
        setCohortState({
          cohortOptions: response.data.data || [],
          selectedRowIndex: index,
        });
      } else if (response.data && Array.isArray(response.data)) {
        // 기존 데이터 형식 지원
        setCohortState({
          cohortOptions: response.data,
          selectedRowIndex: index,
        });
      } else {
        console.error("기수 데이터 형식이 올바르지 않습니다.");
        setCohortState({ cohortOptions: [], selectedRowIndex: null });
      }
    } catch (error) {
      const errorMessage =
        error.response?.data?.msg || "기수 목록 가져오기에 실패했습니다";
      console.error(errorMessage, error);
      setCohortState({ cohortOptions: [], selectedRowIndex: null });
    }
  }, []);

  // 기수 선택 변경 시 데이터 재조회 (useCallback으로 최적화)
  const handleCohortChange = useCallback(
    async (index, selectedCohortValue) => {
      const selectedCohort = cohortState.cohortOptions.find(
        (c) => c.cohort === Number(selectedCohortValue)
      );

      if (!selectedCohort) {
        console.error("선택된 기수를 찾을 수 없습니다.");
        setCohortState((prev) => ({ ...prev, selectedRowIndex: null }));
        return;
      }

      if (
        !apiState.adExpenseStatusRows[index] ||
        !apiState.adExpenseStatusRows[index].hospital_name_id
      ) {
        console.error("병원 데이터가 올바르지 않습니다.");
        setCohortState((prev) => ({ ...prev, selectedRowIndex: null }));
        return;
      }

      try {
        const response = await axios.get(`/api/adexpense/cohort-ads/cohort`, {
          params: {
            hospital_name_id:
              apiState.adExpenseStatusRows[index].hospital_name_id,
            cohort: selectedCohort.cohort,
          },
        });

        // 백엔드 응답 구조에 따른 처리
        if (response.data && response.data.success) {
          const updatedRows = [...apiState.adExpenseStatusRows];
          updatedRows[index] = {
            ...updatedRows[index],
            ...response.data.data,
            cohort: selectedCohort.cohort,
            start_date: selectedCohort.start_date,
            end_date: selectedCohort.end_date,
          };

          setApiState((prev) => ({
            ...prev,
            adExpenseStatusRows: updatedRows,
          }));
        } else if (response.data) {
          // 기존 데이터 형식 지원
          const updatedRows = [...apiState.adExpenseStatusRows];
          updatedRows[index] = {
            ...updatedRows[index],
            ...response.data,
            cohort: selectedCohort.cohort,
            start_date: selectedCohort.start_date,
            end_date: selectedCohort.end_date,
          };

          setApiState((prev) => ({
            ...prev,
            adExpenseStatusRows: updatedRows,
          }));
        }
      } catch (error) {
        const errorMessage =
          error.response?.data?.msg ||
          "기수 변경 후 데이터 재조회에 실패했습니다";
        console.error(errorMessage, error);
      } finally {
        setCohortState((prev) => ({ ...prev, selectedRowIndex: null }));
      }
    },
    [cohortState.cohortOptions, apiState.adExpenseStatusRows]
  );

  // 5. Effects (useEffect)
  // 날짜 변경 시 총 일수 업데이트
  useEffect(() => {
    const days = calculateDaysInMonth(
      dateState.selectedYear,
      dateState.selectedMonth
    );
    setDateState((prev) => ({ ...prev, daysInMonth: days }));
  }, [dateState.selectedYear, dateState.selectedMonth, calculateDaysInMonth]);

  // 날짜 변경 시 데이터 재조회
  useEffect(() => {
    fetchData();
  }, [fetchData]);

  // 6. 조건부 렌더링 및 return
  if (apiState.errorMessage) {
    return <div className="error-message">{apiState.errorMessage}</div>;
  }

  return (
    <div className="adExpenseStatusCohort">
      {/* {apiState.isLoading && <Spinner />} */}
      <div className="dateTitleBox">
        <button
          className="monthButton no-print"
          onClick={() => handleMonthChange("prev")}
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            width="9"
            height="14"
            viewBox="0 0 9 14"
            fill="none"
          >
            <path d="M8 13L2 7L8 1" stroke="#979797" strokeWidth="2" />
          </svg>
        </button>
        <h3 className="printTitle">
          {dateState.selectedYear}년 {dateState.selectedMonth}월 기수별 광고비
          소진 현황
        </h3>
        <button
          className="monthButton no-print"
          onClick={() => handleMonthChange("next")}
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            width="9"
            height="14"
            viewBox="0 0 9 14"
            fill="none"
          >
            <path
              d="M1 0.999999L7 7L0.999999 13"
              stroke="#979797"
              strokeWidth="2"
            />
          </svg>
        </button>
      </div>

      {dateState.selectedYear === new Date().getFullYear() &&
        dateState.selectedMonth === new Date().getMonth() + 1 && (
          <table className="dateTable">
            <thead>
              <tr>
                <th>조회날짜(TODAY)</th>
                <th>{dateState.selectedMonth}월 총 일수</th>
                <th>진행일수(전일 기준)</th>
                <th>남은 일수</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>{new Date().toLocaleDateString()}</td>
                <td>{dateState.daysInMonth}</td>
                <td>{dateState.previousDate}</td>
                <td>{dateState.daysInMonth - dateState.previousDate}</td>
              </tr>
            </tbody>
          </table>
        )}

      <table className="adExpenseStatusTable">
        <thead>
          <tr>
            {adExpenseStatusHeader.map((header, index) => (
              <th key={index}>
                {header.sortable ? (
                  <div
                    className="sortable-header"
                    onClick={() => handleSort(header.key)}
                  >
                    <span>{header.label}</span>
                    <div className="sort-arrows">
                      <span
                        className={`sort-arrow ${
                          sortState.sortColumn === header.key &&
                          sortState.sortDirection === "asc"
                            ? "active"
                            : ""
                        }`}
                      >
                        ▲
                      </span>
                      <span
                        className={`sort-arrow ${
                          sortState.sortColumn === header.key &&
                          sortState.sortDirection === "desc"
                            ? "active"
                            : ""
                        }`}
                      >
                        ▼
                      </span>
                    </div>
                  </div>
                ) : (
                  header.label
                )}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {sortData(processedRows).map((row, rowIndex) => (
            <tr key={rowIndex}>
              <td>{row.hospital_name || "-"}</td>
              <td>
                {cohortState.selectedRowIndex === rowIndex ? (
                  <select
                    value={row.cohort || ""}
                    onChange={(e) =>
                      handleCohortChange(rowIndex, e.target.value)
                    }
                    className="cohort-select"
                    autoFocus
                  >
                    {cohortState.cohortOptions.map((option) => (
                      <option
                        key={option.cohort}
                        value={option.cohort}
                        title={`${option.start_date?.split("T")[0] || ""}~${
                          option.end_date?.split("T")[0] || ""
                        }`}
                      >
                        {option.cohort}기
                      </option>
                    ))}
                  </select>
                ) : (
                  <span
                    className="cohort-display"
                    onClick={() =>
                      handleCohortEditClick(rowIndex, row.hospital_name_id)
                    }
                    title={`${row.start_date?.split("T")[0] || ""}~${
                      row.end_date?.split("T")[0] || ""
                    }`}
                  >
                    {row.cohort || "-"}기
                  </span>
                )}
              </td>
              <td>₩ {(row.dbAdBudget || 0).toLocaleString()}</td>
              <td>₩ {(row.total_ad_spend || 0).toLocaleString()}</td>
              <td>₩ {(row.remainingBudget || 0).toLocaleString()}</td>
              <td
                style={{
                  color: (row.spentPercent || 0) >= 50 ? "red" : "blue",
                }}
              >
                {(row.spentPercent || 0).toFixed(2)}%
              </td>
              <td
                style={{
                  color: (row.targetComparison || 0) >= 0 ? "red" : "blue",
                }}
              >
                {(row.targetComparison || 0).toFixed(2)}%
              </td>
              <td>₩ {(row.dailyAdExpense || 0).toLocaleString()}</td>
            </tr>
          ))}
          <tr className="totalRow">
            <td>합계</td>
            <td>-</td>
            <td>₩ {(totals.dbAdBudget || 0).toLocaleString()}</td>
            <td>₩ {(totals.total_ad_spend || 0).toLocaleString()}</td>
            <td>₩ {(totals.remainingBudget || 0).toLocaleString()}</td>
            <td
              style={{
                color: (totals.spentPercent || 0) >= 50 ? "red" : "blue",
              }}
            >
              {(totals.spentPercent || 0).toFixed(2)}%
            </td>
            <td
              style={{
                color: (totals.targetComparison || 0) >= 0 ? "red" : "blue",
              }}
            >
              {(totals.targetComparison || 0).toFixed(2)}%
            </td>
            <td>₩ {(totals.dailyAdExpense || 0).toLocaleString()}</td>
          </tr>
        </tbody>
      </table>
    </div>
  );
};

export default React.memo(AdExpenseStatusCohort);
