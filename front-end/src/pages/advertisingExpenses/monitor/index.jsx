// 1. React 및 React 내장 훅 (가장 먼저 로드)
import React, { useState, useEffect, useRef, useCallback } from "react";

// 2. 외부 라이브러리 (번들 크기가 큰 순서)
import axios from "axios";

// 3. 내부 컴포넌트 (상위 → 하위 순서)
import AlertModal from "../../../components/AlertModal";
import Spinner from "../../../components/Spinner";
import TitleBox from "../../../components/TitleBox";
import AdExpenseStatusCohort from "./components/cohort/AdExpenseStatusCohort";
import AdExpenseStatusMonth from "./components/month/AdExpenseStatusMonth";
import PrintButton from "./components/PrintButton";
import PdfSaveButton from "./components/PdfSaveButton";

// 4. CSS 파일 (마지막에 로드하여 스타일 적용)
import "./index.css";

const AdExpenseStatus = React.memo(() => {
  // 1. Props 구조분해 (없음)

  // 2. State 선언 (관련 상태 통합)
  const [selectedTab, setSelectedTab] = useState("cohort");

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

  // API 관련 상태 통합 (주간 데이터만)
  const [apiState, setApiState] = useState({
    weeklyAdSpending: [],
    isLoading: false,
    errorMessage: "",
  });

  // 모달 상태 통합
  const [modalState, setModalState] = useState({
    isWeeklyUsageModalOpen: false,
    showErrorModal: false,
  });

  // 3. Hooks (Router, 커스텀 훅)
  const contentRef = useRef(null);
  const monthComponentRef = useRef(null);

  // 4. 일반 함수들 (useMemo, useCallback으로 최적화)

  // 달의 총 일수 계산 함수 (useCallback으로 최적화)
  const calculateDaysInMonth = useCallback((year, month) => {
    const lastDayOfMonth = new Date(year, month, 0);
    return lastDayOfMonth.getDate();
  }, []);

  // 5. Effects (useEffect)
  // 날짜 변경 시 총 일수 업데이트
  useEffect(() => {
    const days = calculateDaysInMonth(
      dateState.selectedYear,
      dateState.selectedMonth
    );
    setDateState((prev) => ({ ...prev, daysInMonth: days }));
  }, [dateState.selectedYear, dateState.selectedMonth, calculateDaysInMonth]);

  // 주간 소진 현황 데이터 조회
  const fetchWeeklyAdSpending = useCallback(async (year, month) => {
    try {
      setApiState((prev) => ({ ...prev, isLoading: true }));

      const response = await axios.get(`/api/adexpense/weekly-spending`, {
        params: {
          year: year,
          month: month,
        },
      });

      if (response.data.success) {
        setApiState((prev) => ({
          ...prev,
          weeklyAdSpending: response.data.data || [],
          isLoading: false,
        }));
      } else {
        setApiState((prev) => ({
          ...prev,
          errorMessage: response.data.msg || "주간 데이터 조회에 실패했습니다.",
          isLoading: false,
        }));
      }
    } catch (error) {
      const errorMessage =
        error.response?.data?.msg || "주간 데이터 조회 중 오류가 발생했습니다";
      setApiState((prev) => ({
        ...prev,
        errorMessage,
        isLoading: false,
      }));
    }
  }, []);

  const toggleWeeklyUsageModal = useCallback((selectedYear, selectedMonth) => {
    if (!modalState.isWeeklyUsageModalOpen) {
      // 파라미터가 전달되지 않았으면 monthComponentRef에서 현재 날짜 가져오기
      if (!selectedYear || !selectedMonth) {
        if (monthComponentRef.current && monthComponentRef.current.getCurrentDate) {
          const currentDate = monthComponentRef.current.getCurrentDate();
          selectedYear = currentDate.selectedYear;
          selectedMonth = currentDate.selectedMonth;
        } else {
          // fallback으로 현재 날짜 사용
          const now = new Date();
          selectedYear = now.getFullYear();
          selectedMonth = now.getMonth() + 1;
        }
      }
      fetchWeeklyAdSpending(selectedYear, selectedMonth);
    }
    setModalState((prev) => ({
      ...prev,
      isWeeklyUsageModalOpen: !prev.isWeeklyUsageModalOpen,
    }));
  }, [modalState.isWeeklyUsageModalOpen, fetchWeeklyAdSpending]);

  // 에러 모달 닫기
  const handleCloseErrorModal = useCallback(() => {
    setModalState((prev) => ({ ...prev, showErrorModal: false }));
    setApiState((prev) => ({ ...prev, errorMessage: "" }));
  }, []);

  // 6. 조건부 렌더링 및 return

  return (
    <div className="advertising-expenses ad-expense-status container-flex">
      <div
        className="container-left ad-expense-status-print"
        id="ad-expense-status-print"
        ref={contentRef}
      >
        <TitleBox mainmenu="광고비관리" submenu="광고비 소진 현황" />

        {selectedTab === "cohort" ? (
          <AdExpenseStatusCohort />
        ) : (
          <AdExpenseStatusMonth
            ref={monthComponentRef}
            isWeeklyUsageModalOpen={modalState.isWeeklyUsageModalOpen}
            toggleWeeklyUsageModal={toggleWeeklyUsageModal}
            weeklyAdSpending={apiState.weeklyAdSpending}
          />
        )}
      </div>
      <div className="container-right">
        <div className="container-right-top">
          <div className="tab-buttons">
            <button
              className={selectedTab === "cohort" ? "active" : ""}
              onClick={() => setSelectedTab("cohort")}
            >
              기수별 조회
            </button>
            <button
              className={selectedTab === "month" ? "active" : ""}
              onClick={() => setSelectedTab("month")}
            >
              월별 조회
            </button>
          </div>
        </div>
        <div className="container-right-bottom">
          <div className="button-group">
            {selectedTab === "month" && (
              <button
                className="weekly-usage-button"
                onClick={() => {
                  const currentDate = monthComponentRef.current?.getCurrentDate();
                  if (currentDate) {
                    toggleWeeklyUsageModal(currentDate.selectedYear, currentDate.selectedMonth);
                  } else {
                    toggleWeeklyUsageModal();
                  }
                }}
              >
                해당 월 주차별 소진현황 조회
              </button>
            )}

            <PrintButton
              selectedYear={dateState.selectedYear}
              selectedMonth={dateState.selectedMonth}
            />
            <PdfSaveButton
              selectedYear={dateState.selectedYear}
              selectedMonth={dateState.selectedMonth}
            />
          </div>
        </div>
      </div>

      {/* 에러 모달 */}
      {modalState.showErrorModal && (
        <AlertModal
          message={apiState.errorMessage}
          onConfirm={handleCloseErrorModal}
        />
      )}
    </div>
  );
});

export default AdExpenseStatus;
