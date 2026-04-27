import React, { useState, useEffect, useCallback, useMemo } from "react";

import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faChevronLeft, faChevronRight, faPlus } from "@fortawesome/free-solid-svg-icons";
import axios from "axios";

import VacationCalendar from "./components/VacationCalendar";
import VacationModal from "./components/VacationModal";

import "./index.css";

const VacationPage = ({ loginUser }) => {
  const [year, setYear] = useState(new Date().getFullYear());
  const [month, setMonth] = useState(new Date().getMonth() + 1);
  const [vacations, setVacations] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  // 모달 상태: null | { mode: "new"|"edit"|"readonly", vacation: object|null }
  const [modal, setModal] = useState(null);

  const currentUserId = loginUser?.user_id ?? null;

  const formattedYearMonth = useMemo(() => {
    return `${year}년 ${String(month).padStart(2, "0")}월`;
  }, [year, month]);

  const handleMonthChange = useCallback(
    (direction) => {
      const newMonth = month + direction;
      if (newMonth < 1) {
        setYear((y) => y - 1);
        setMonth(12);
      } else if (newMonth > 12) {
        setYear((y) => y + 1);
        setMonth(1);
      } else {
        setMonth(newMonth);
      }
    },
    [month]
  );

  const fetchVacations = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage("");

    try {
      const response = await axios.get("/api/vacation/list", {
        params: { year, month },
      });

      if (response.data?.success) {
        setVacations(response.data.data || []);
      } else {
        setErrorMessage(response.data?.msg || "휴가 데이터를 불러올 수 없습니다.");
      }
    } catch (error) {
      setErrorMessage(error.response?.data?.msg || "휴가 데이터를 불러오는 중 오류가 발생했습니다.");
    } finally {
      setIsLoading(false);
    }
  }, [year, month]);

  useEffect(() => {
    fetchVacations();
  }, [fetchVacations]);

  const handleVacationClick = useCallback(
    (vacation) => {
      const isMine = vacation.user_id === currentUserId;
      setModal({
        mode: isMine ? "edit" : "readonly",
        vacation,
      });
    },
    [currentUserId]
  );

  const handleOpenNewModal = useCallback(() => {
    setModal({ mode: "new", vacation: null });
  }, []);

  const handleCloseModal = useCallback(() => {
    setModal(null);
  }, []);

  const handleModalSuccess = useCallback(() => {
    setModal(null);
    fetchVacations();
  }, [fetchVacations]);

  return (
    <div className="vacation-page container">
      <div className="vacation-filters">
        <div className="vacation-year-month">
          <button
            className="vacation-month-btn"
            onClick={() => handleMonthChange(-1)}
            aria-label="이전 달"
          >
            <FontAwesomeIcon icon={faChevronLeft} />
          </button>
          <span className="vacation-year-month-label">{formattedYearMonth}</span>
          <button
            className="vacation-month-btn"
            onClick={() => handleMonthChange(1)}
            aria-label="다음 달"
          >
            <FontAwesomeIcon icon={faChevronRight} />
          </button>
        </div>

        <button className="vacation-register-btn" onClick={handleOpenNewModal}>
          <FontAwesomeIcon icon={faPlus} />
          내 휴가 등록
        </button>
      </div>

      {isLoading && (
        <div className="vacation-loading">
          <div className="vacation-spinner" />
        </div>
      )}

      {!isLoading && errorMessage && (
        <div className="vacation-error">{errorMessage}</div>
      )}

      {!isLoading && !errorMessage && (
        <VacationCalendar
          year={year}
          month={month}
          vacations={vacations}
          currentUserId={currentUserId}
          onVacationClick={handleVacationClick}
        />
      )}

      {modal && (
        <VacationModal
          mode={modal.mode}
          vacation={modal.vacation}
          onClose={handleCloseModal}
          onSuccess={handleModalSuccess}
        />
      )}
    </div>
  );
};

export default VacationPage;
