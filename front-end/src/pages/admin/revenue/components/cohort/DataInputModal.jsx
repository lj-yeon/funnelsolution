// 1. React 및 React 내장 훅 (가장 먼저 로드)
import React, {
  useState,
  useCallback,
  useMemo,
} from "react";


// 3. 외부 라이브러리 (번들 크기가 큰 순서)
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faChevronLeft,
  faChevronRight,
} from "@fortawesome/free-solid-svg-icons";
import axios from "axios";
import "./DataInputModal.css";

// 4. 내부 컴포넌트 (상위 → 하위 순서)
import ConfirmSaveModal from "../../../../../components/ConfirmSaveModal";
import HospitalFilter from "../HospitalFilter";

// 6. CSS 파일 (마지막에 로드하여 스타일 적용)
import "./DataInputModal.css";

// 날짜 차이 계산 유틸리티 함수
const calculateDateDifference = (startDate, endDate) => {
  if (!startDate || !endDate) return null;
  const start = new Date(startDate);
  const end = new Date(endDate);
  const diffTime = Math.abs(end - start);
  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24)) + 1;
  return diffDays;
};
const DataInputModal = ({
  isOpen,
  onClose,
  recommendedCohort,
  setRecommendedCohort,
}) => {
  // 2. State 선언 (관련 있는 상태끼리 통합)
  // 달력 관련 상태
  const [calendarState, setCalendarState] = useState(() => ({
    year: new Date().getFullYear(),
    month: new Date().getMonth() + 1,
    startDate: null,
    endDate: null,
  }));

  // 폼 데이터 상태
  const [formData, setFormData] = useState({
    cohort: "",
    selectedHospital: "",
  });

  // UI 상태
  const [uiState, setUiState] = useState({
    isLoading: false,
    errorMessage: "",
    isConfirmModalOpen: false,
  });


  // 4. 메모이제이션된 값들
  const currentDate = useMemo(() => new Date(), []);
  
  const canSaveData = useMemo(() => {
    return formData.cohort && 
           calendarState.startDate && 
           calendarState.endDate &&
           formData.selectedHospital;
  }, [formData.cohort, calendarState.startDate, calendarState.endDate, formData.selectedHospital]);

  // 달력 생성 함수 - 메모이제이션으로 최적화
  const calendarDays = useMemo(() => {
    const { year, month } = calendarState;
    const firstDayOfMonth = new Date(year, month - 1, 1);
    const lastDayOfMonth = new Date(year, month, 0);
    const calendarDaysArray = [];
    const startDay = firstDayOfMonth.getDay();
    const totalDays = lastDayOfMonth.getDate();

    // 이전 달 공백 채우기
    for (let i = 0; i < startDay; i++) {
      calendarDaysArray.push(null);
    }

    // 해당 월의 날짜 추가
    for (let day = 1; day <= totalDays; day++) {
      calendarDaysArray.push(day);
    }

    return calendarDaysArray;
  }, [calendarState]);

  // 5. 이벤트 핸들러들 - useCallback으로 최적화
  const handleMonthChange = useCallback((direction) => {
    setCalendarState(prevState => {
      let newMonth = prevState.month + direction;
      let newYear = prevState.year;

      if (newMonth < 1) {
        newMonth = 12;
        newYear -= 1;
      } else if (newMonth > 12) {
        newMonth = 1;
        newYear += 1;
      }

      return {
        ...prevState,
        year: newYear,
        month: newMonth,
      };
    });
  }, []);

  const handleDateClick = useCallback((day) => {
    if (!day) return;

    setCalendarState(prevState => {
      const { year, month, startDate, endDate } = prevState;
      const clickedDate = new Date(year, month - 1, day);

      // 로컬 시간대를 고려한 날짜 문자열 생성
      const clickedDateString = `${year}-${month.toString().padStart(2, '0')}-${day.toString().padStart(2, '0')}`;

      // startDate를 Date 객체로 변환하여 비교
      const startDateObj = startDate ? new Date(startDate) : null;

      if (!startDate || (startDate && endDate)) {
        // 초기 또는 재선택
        return {
          ...prevState,
          startDate: clickedDateString,
          endDate: null,
        };
      } else if (clickedDate < startDateObj) {
        // 더 과거 날짜 선택한 경우 시작만 바꿈
        return {
          ...prevState,
          startDate: clickedDateString,
        };
      } else {
        return {
          ...prevState,
          endDate: clickedDateString,
        };
      }
    });
  }, []);

  const handleSubmit = useCallback(async (event) => {
    event.preventDefault();

    if (!canSaveData) return;

    setUiState(prev => ({ ...prev, isLoading: true, errorMessage: "" }));

    try {
      const response = await axios.post("/api/admin/revenue/cohort/add", {
        start_date: calendarState.startDate,
        end_date: calendarState.endDate,
        hospital_name_id: formData.selectedHospital,
        cohort: Number(formData.cohort),
      });

      // 백엔드 응답 구조에 따른 성공 처리
      if (response.data.success) {
        setUiState(prev => ({ 
          ...prev, 
          isLoading: false, 
          isConfirmModalOpen: true 
        }));
        onClose();
        window.location.reload();
      } else {
        setUiState(prev => ({
          ...prev,
          isLoading: false,
          errorMessage: response.data.msg || "저장에 실패했습니다."
        }));
      }
    } catch (error) {
      // 컨벤션에 따른 에러 처리 (error.response?.data?.msg)
      const errorMessage = error.response?.data?.msg || "데이터 전송에 실패했습니다. 다시 시도해주세요.";

      setUiState(prev => ({
        ...prev,
        isLoading: false,
        errorMessage,
      }));
    }
  }, [canSaveData, calendarState.startDate, calendarState.endDate, formData.selectedHospital, formData.cohort, onClose]);

  const handleCohortChange = useCallback((e) => {
    const cohortValue = e.target.value;
    // 최소값 1 이상만 허용
    if (cohortValue === "" || (Number(cohortValue) >= 1)) {
      setFormData(prev => ({ ...prev, cohort: cohortValue }));
    }
  }, []);

  const handleHospitalChange = useCallback(async (hospitalId) => {
    setFormData(prev => ({ ...prev, selectedHospital: hospitalId }));

    // 병원 선택시 추천 기수 조회
    if (hospitalId) {
      try {
        const response = await axios.get(`/api/admin/revenue/cohort/recommended/${hospitalId}`);

        if (response.data.success && response.data.recommendedCohort) {
          setRecommendedCohort(response.data.recommendedCohort);
        } else {
          setRecommendedCohort(null);
        }
      } catch (error) {
        setRecommendedCohort(null);
      }
    } else {
      setRecommendedCohort(null);
    }
  }, [setRecommendedCohort]);

  const handleCloseModal = useCallback(() => {
    setUiState(prev => ({ ...prev, isConfirmModalOpen: false }));
  }, []);

  // 7. 조건부 렌더링 및 return
  if (!isOpen) return null;
  return (
    <div className="data-input-modal">
      <div className="modal-content">
        <div className="calendar-filters">
          <div className="calendar-title">
            <h3>날짜선택</h3>
            <span className="year-month">
              {`${calendarState.year}년 ${calendarState.month
                .toString()
                .padStart(2, "0")}월`}
            </span>
          </div>
          
          <div className="calendar">
            <div className="calendar-header">
              {["일", "월", "화", "수", "목", "금", "토"].map((dayName) => (
                <div key={dayName} className="calendar-day">
                  {dayName}
                </div>
              ))}
            </div>

            <div className="calendar-grid">
              {calendarDays.map((day, index) => {
                if (!day) {
                  return (
                    <div key={index} className="calendar-cell empty-cell" />
                  );
                }

                const { year, month, startDate, endDate } = calendarState;
                const currentDateObj = new Date(year, month - 1, day);
                const currentDateTimestamp = currentDateObj.setHours(0, 0, 0, 0);

                const startDateTimestamp = startDate
                  ? new Date(startDate).setHours(0, 0, 0, 0)
                  : null;
                const endDateTimestamp = endDate
                  ? new Date(endDate).setHours(0, 0, 0, 0)
                  : null;

                const isStartDate = currentDateTimestamp === startDateTimestamp;
                const isEndDate = currentDateTimestamp === endDateTimestamp;
                const isInRange = startDateTimestamp && 
                                endDateTimestamp && 
                                currentDateTimestamp > startDateTimestamp && 
                                currentDateTimestamp < endDateTimestamp;

                const isTodayDate = day === currentDate.getDate() &&
                                  currentDate.getMonth() + 1 === month &&
                                  currentDate.getFullYear() === year;

                return (
                  <div
                    key={index}
                    className={`calendar-cell ${
                      isTodayDate ? "today" : ""
                    } ${
                      isStartDate ? "selected start-date" : ""
                    } ${
                      isEndDate ? "selected end-date" : ""
                    } ${
                      isInRange ? "in-range" : ""
                    }`}
                    onClick={() => handleDateClick(day)}
                  >
                    <div className="calendar-date">{day}</div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="year-month-button">
            <button 
              className="month-btn" 
              onClick={() => handleMonthChange(-1)}
              type="button"
            >
              <FontAwesomeIcon icon={faChevronLeft} />
            </button>
            <button 
              className="month-btn" 
              onClick={() => handleMonthChange(1)}
              type="button"
            >
              <FontAwesomeIcon icon={faChevronRight} />
            </button>
          </div>
        </div>
        
        <div className="data-input">
          <h3>기수 수동기입 입력</h3>
          <div className="hospital-filter-temp">
            <HospitalFilter
              selectedHospital={formData.selectedHospital}
              setSelectedHospital={handleHospitalChange}
              setRecommendedCohort={setRecommendedCohort}
            />
          </div>
          
          
            <input
              type="number"
              min="1"
              placeholder={`기수를 입력하세요.${
                recommendedCohort ? ` 추천 기수: ${recommendedCohort}` : ""
              }`}
              value={formData.cohort}
              onChange={handleCohortChange}
            />

          {/* 날짜 범위 정보 표시 */}
          <div className="date-range-info">
            {calendarState.startDate && calendarState.endDate ? (
              <div className="selected-date-range">
                <span>선택된 기간: {calendarState.startDate} ~ {calendarState.endDate}</span>
                <span className="date-count">
                  (총 {calculateDateDifference(calendarState.startDate, calendarState.endDate)}일)
                </span>
              </div>
            ) : (
              <div className="date-instruction">시작날짜와 마감날짜를 선택해주세요</div>
            )}
          </div>

          <div className="cancle-save-btns">
            <button
              className="cancle-btn"
              onClick={onClose}
              type="button"
            >
              취소
            </button>
            <button
              className={canSaveData ? "save-btn active" : "save-btn"}
              onClick={handleSubmit}
              disabled={!canSaveData || uiState.isLoading}
              type="button"
            >
              {uiState.isLoading ? "저장 중..." : "저장"}
            </button>
          </div>
          
          {uiState.isConfirmModalOpen && (
            <ConfirmSaveModal
              message="정상적으로 저장되었습니다"
              onConfirm={handleCloseModal}
            />
          )}
        </div>
        
        {uiState.isLoading && (
          <p className="calendar-loading">데이터를 저장하는 중입니다...</p>
        )}
        {uiState.errorMessage && (
          <p className="calendar-error-message">{uiState.errorMessage}</p>
        )}
      </div>
    </div>
  );
};

export default DataInputModal;
