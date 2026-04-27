import React, { useEffect, useState, useCallback, useMemo } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faChevronDown,
  faChevronLeft,
  faChevronRight,
} from "@fortawesome/free-solid-svg-icons";
import { jwtDecode } from "jwt-decode";
const CalendarDateFilter = ({
  loginUser,

  // 날짜||기수 선택 모드
  dateSelectionMode,
  setDateSelectionMode, // 'cohort'는 기수 선택, 'recent'는 최근 날짜 선택, 'manual'은 수동 날짜

  // 기수 목록
  cohortList,

  // 선택된 기수
  selectedCohort,
  setSelectedCohort,

  // 날짜 관련
  customDateRange,
  setCustomDateRange,

  // 병원 선택
  selectedHospital,

  // 병원 전체 선택 시 날짜 모드
  allHospitalsDateMode,
  setAllHospitalsDateMode,
}) => {
  // 컴포넌트 내에서 직접 토큰 확인
  const getCurrentUser = () => {
    const token =
      localStorage.getItem("token") || sessionStorage.getItem("token");
    if (token) {
      try {
        const decoded = jwtDecode(token);
        const currentTime = Math.floor(Date.now() / 1000);
        if (decoded.exp && decoded.exp < currentTime) {
          return null; // 토큰 만료
        }
        return {
          user_id: decoded.user_id || decoded.userId,
          name: decoded.name,
          role: decoded.role,
          hospital_name_id: decoded.hospital_name_id,
        };
      } catch (error) {
        console.error("Invalid token:", error);
        return null;
      }
    }
    return null;
  };

  const [currentUser, setCurrentUser] = useState(getCurrentUser());

  // 컴포넌트 마운트 시 토큰 확인
  useEffect(() => {
    const newUser = getCurrentUser();
    setCurrentUser(newUser);
  }, []);

  // 달력 표시
  const today = new Date();
  const [year, setYear] = useState(today.getFullYear());
  const [month, setMonth] = useState(today.getMonth() + 1); // 월은 0부터 시작하므로 +1

  // 날짜 선택
  const startDate = customDateRange.startDate
    ? new Date(customDateRange.startDate)
    : null;
  const endDate = customDateRange.endDate
    ? new Date(customDateRange.endDate)
    : null;

  // 달력 생성 함수 - useMemo로 성능 최적화
  const calendarDays = useMemo(() => {
    const firstDayOfMonth = new Date(year, month - 1, 1); // 월은 0부터 시작
    const lastDayOfMonth = new Date(year, month, 0); // 다음 달의 0일은 현재 달의 마지막 날
    const calendarDays = [];
    const startDay = firstDayOfMonth.getDay(); // 해당 월의 시작 요일 (0: 일요일)
    const totalDays = lastDayOfMonth.getDate(); // 해당 월의 총 일수

    // 이전 달 공백 채우기
    for (let i = 0; i < startDay; i++) {
      calendarDays.push(null);
    }

    // 해당 월의 날짜 추가
    for (let day = 1; day <= totalDays; day++) {
      calendarDays.push(day);
    }

    return calendarDays;
  }, [year, month]);

  const handleMonthChange = useCallback((direction) => {
    let newMonth = month + direction;
    let newYear = year;

    if (newMonth < 1) {
      newMonth = 12;
      newYear -= 1;
    } else if (newMonth > 12) {
      newMonth = 1;
      newYear += 1;
    }

    setYear(newYear);
    setMonth(newMonth);
  }, [month, year]);

  const formatToDateOnlyString = useCallback((dateObj) => {
    const year = dateObj.getFullYear();
    const month = String(dateObj.getMonth() + 1).padStart(2, "0");
    const day = String(dateObj.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`; // "2025-06-25"
  }, []);

  const handleDateClick = (day) => {
    if (
      !day ||
      !currentUser ||
      currentUser.role === 5 ||
      currentUser.role === 6
    )
      return;

    const clickedDate = new Date(year, month - 1, day);
    const formattedClicked = formatToDateOnlyString(clickedDate);

    if (!startDate || (startDate && endDate)) {
      setCustomDateRange({ startDate: formattedClicked, endDate: null });
    } else if (formattedClicked < startDate) {
      setCustomDateRange({ startDate: formattedClicked, endDate: null });
    } else {
      setCustomDateRange({ startDate, endDate: formattedClicked });
    }

    setSelectedCohort(null);
    setDateSelectionMode("manual");

    // 병원 전체 선택 시 날짜 모드를 'custom_date'로 설정
    if (selectedHospital === "전체" && setAllHospitalsDateMode) {
      setAllHospitalsDateMode("custom_date");
    }
  };

  // 기수 드롭박스 --------------------------------------------
  const [isDropdownOpen, setIsDropdownOpen] = useState(false); // 상태 선언 위치를 useEffect 아래로 이동

  const handleDropdownClick = useCallback(() => {
    if (!currentUser || currentUser.role === 5 || currentUser.role === 6)
      return;
    setIsDropdownOpen(!isDropdownOpen);
  }, [currentUser, isDropdownOpen]);

  // role이 5인 경우 드롭다운을 강제로 닫기
  useEffect(() => {
    if (currentUser?.role === 5 || currentUser?.role === 6) {
      setIsDropdownOpen(false);
    }
  }, [currentUser?.role]);

  // 토큰이 변경될 때마다 드롭다운 상태 초기화
  useEffect(() => {
    setIsDropdownOpen(false);
  }, [currentUser]);

  const handleOptionClick = (value) => {
    setSelectedCohort(value);
    setIsDropdownOpen(false);

    const today = new Date();
    if (value === "최신 기수 기준") {
      // 병원 전체 선택 시 최신 기수 기준으로 설정
      if (selectedHospital === "전체" && setAllHospitalsDateMode) {
        setAllHospitalsDateMode("latest_cohort");
        setCustomDateRange({ startDate: "", endDate: "" });
        setDateSelectionMode("cohort");
      }
    } else if (value === "최근 30일") {
      const start = new Date();
      start.setDate(today.getDate() - 29);
      setCustomDateRange({
        startDate: formatToDateOnlyString(start),
        endDate: formatToDateOnlyString(today),
      });
      setDateSelectionMode("recent");
      // 병원 전체 선택 시 custom_date 모드로 설정
      if (selectedHospital === "전체" && setAllHospitalsDateMode) {
        setAllHospitalsDateMode("custom_date");
      }
    } else if (value === "최근 7일") {
      const start = new Date();
      start.setDate(today.getDate() - 6);
      setCustomDateRange({
        startDate: formatToDateOnlyString(start),
        endDate: formatToDateOnlyString(today),
      });
      setDateSelectionMode("recent");
      // 병원 전체 선택 시 custom_date 모드로 설정
      if (selectedHospital === "전체" && setAllHospitalsDateMode) {
        setAllHospitalsDateMode("custom_date");
      }
    } else if (value === "지난주(오늘제외)") {
      const end = new Date();
      end.setDate(today.getDate() - 1); // 어제
      const start = new Date();
      start.setDate(today.getDate() - 7);
      setCustomDateRange({
        startDate: formatToDateOnlyString(start),
        endDate: formatToDateOnlyString(end),
      });
      setDateSelectionMode("recent");
      // 병원 전체 선택 시 custom_date 모드로 설정
      if (selectedHospital === "전체" && setAllHospitalsDateMode) {
        setAllHospitalsDateMode("custom_date");
      }
    } else if (value === null) {
      setCustomDateRange({ startDate: null, endDate: null });
      setDateSelectionMode(null);
    } else {
      // 기수 선택
      const selected = cohortList.find((item) => item.cohort === value);
      if (selected) {
        setCustomDateRange({
          startDate: formatToDateOnlyString(new Date(selected.start_date)),
          endDate: formatToDateOnlyString(new Date(selected.end_date)),
        });
        setDateSelectionMode("cohort");
      }
    }
  };

  //----------------------------------------------------------------
  // 병원선택 후 기수 자동 선택되면, 달력에 날짜 표시
  useEffect(() => {
    if (
      !selectedCohort ||
      selectedCohort === "최근 30일" ||
      selectedCohort === "최근 7일" ||
      selectedCohort === "지난주(오늘제외)"
    ) {
      // 최근 날짜 옵션들은 handleOptionClick에서 이미 처리 중이니 별도 처리 필요 없거나 초기화
      return;
    }

    const selected = cohortList.find((item) => item.cohort === selectedCohort);
    if (selected) {
      setCustomDateRange({
        startDate: formatToDateOnlyString(new Date(selected.start_date)),
        endDate: formatToDateOnlyString(new Date(selected.end_date)),
      });
      setDateSelectionMode("cohort");
    }
  }, [selectedCohort, cohortList]);

  // 기수(cohort) 선택 시 시작 날짜로 달력 이동--------------------------------------
  useEffect(() => {
    if (dateSelectionMode === "cohort" && customDateRange.startDate) {
      const start = new Date(customDateRange.startDate);
      setYear(start.getFullYear());
      setMonth(start.getMonth() + 1);
    }
  }, [dateSelectionMode, customDateRange.startDate]);

  const formatDateToKorean = (isoDate) => {
    const date = new Date(isoDate);
    const year = String(date.getFullYear()).slice(2); // '25'
    const month = date.getMonth() + 1; // 0-based
    const day = date.getDate();

    return `${year}년 ${month}월 ${day}일`;
  };

  return (
    <div className="calendarDateFilter">
      <div className="calendar-title">
        <span className="year-month">{`${year}년 ${month
          .toString()
          .padStart(2, "0")}월`}</span>
        <div className="cohort-filter">
          <div className="cohort-custom-select" onClick={handleDropdownClick}>
            {dateSelectionMode === "manual"
              ? "선택 날짜"
              : selectedCohort || "기수 선택"}
            {currentUser?.role !==5 && currentUser?.role !==6&&<FontAwesomeIcon icon={faChevronDown} className="dropdown-icon" />}{" "}
          </div>
          {currentUser && currentUser.role !== 5 && isDropdownOpen && (
            <ul className="custom-options">
              {/* 병원 전체 선택 시에만 "최신 기수 기준" 옵션 표시 */}
              {selectedHospital === "전체" && (
                <li
                  key="latest-cohort"
                  onClick={() => handleOptionClick("최신 기수 기준")}
                  className={`option-item ${
                    selectedCohort === "최신 기수 기준" ? "selected" : ""
                  }`}
                >
                  최신 기수 기준
                </li>
              )}
              <li
                key="last-30"
                onClick={() => handleOptionClick("최근 30일")}
                className={`option-item ${
                  selectedCohort === "최근 30일" ? "selected" : ""
                }`}
              >
                최근 30일
              </li>
              <li
                key="last-7"
                onClick={() => handleOptionClick("최근 7일")}
                className={`option-item ${
                  selectedCohort === "최근 7일" ? "selected" : ""
                }`}
              >
                최근 7일
              </li>
              <li
                key="last-week"
                onClick={() => handleOptionClick("지난주(오늘제외)")}
                className={`option-item ${
                  selectedCohort === "지난주(오늘제외)" ? "selected" : ""
                }`}
              >
                지난주(오늘제외)
              </li>

              {cohortList &&
                cohortList.map((item) => (
                  <li
                    key={item.cohort}
                    onClick={() => handleOptionClick(item.cohort)}
                    className={`option-item ${
                      selectedCohort === item.cohort ? "selected" : ""
                    }`}
                    title={`${formatDateToKorean(
                      item.start_date
                    )} - ${formatDateToKorean(item.end_date)}`}
                  >
                    {item.cohort}
                  </li>
                ))}
            </ul>
          )}
        </div>
      </div>
      <div className="calendar">
        <div className="calendar-header">
          {["일", "월", "화", "수", "목", "금", "토"].map((day, index) => (
            <div key={day} className={"calendar-day"}>
              {day}
            </div>
          ))}
        </div>

        <div className="calendar-grid">
          {calendarDays.map((day, index) => {
            if (!day) {
              return <div key={index} className="calendar-cell empty-cell" />;
            }

            const thisDateObj = new Date(year, month - 1, day);
            const thisDate = thisDateObj.setHours(0, 0, 0, 0);

            const sDate =
              startDate instanceof Date
                ? new Date(
                    startDate.getFullYear(),
                    startDate.getMonth(),
                    startDate.getDate()
                  ).getTime()
                : null;
            const eDate =
              endDate instanceof Date
                ? new Date(
                    endDate.getFullYear(),
                    endDate.getMonth(),
                    endDate.getDate()
                  ).getTime()
                : null;

            const isStartDate = thisDate === sDate;
            const isEndDate = thisDate === eDate;
            const isInRange =
              sDate && eDate && thisDate > sDate && thisDate < eDate;

            return (
              <div
                key={index}
                className={`calendar-cell
        ${
          day === today.getDate() &&
          today.getMonth() + 1 === month &&
          today.getFullYear() === year
            ? "today"
            : ""
        }
        ${isStartDate ? "selected start-date" : ""}
        ${isEndDate ? "selected end-date" : ""}
        ${isInRange ? "in-range" : ""}
      `}
                onClick={() => handleDateClick(day)}
              >
                <div className="calendar-date">{day}</div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="year-month-button">
        <button className="month-btn" onClick={() => handleMonthChange(-1)}>
          <FontAwesomeIcon icon={faChevronLeft} />
        </button>

        <button className="month-btn" onClick={() => handleMonthChange(1)}>
          <FontAwesomeIcon icon={faChevronRight} />
        </button>
      </div>
    </div>
  );
};

export default CalendarDateFilter;
