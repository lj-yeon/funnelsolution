// 1. React 및 React 내장 훅 (가장 먼저 로드)
import React, {
  useState,
  useEffect,
  useCallback,
  useMemo,
} from "react";

// 2. React Router 등 React 생태계 라이브러리
import { useNavigate } from "react-router-dom";

// 3. 외부 라이브러리 (번들 크기가 큰 순서)
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faChevronLeft,
  faChevronRight,
} from "@fortawesome/free-solid-svg-icons";
import axios from "axios";
import { jwtDecode } from "jwt-decode";

// 4. 내부 컴포넌트 (상위 → 하위 순서)
import CustomDropdown from "./components/CustomDropdown";
import CalendarGrid from "./components/CalendarGrid";

// 5. 유틸리티 및 헬퍼 함수 (가벼운 함수들)
// (현재 사용하는 유틸리티 함수 없음)

// 6. CSS 파일 (마지막에 로드하여 스타일 적용)
import "./index.css";


const Calendar = () => {
  // 토큰에서 사용자 role 추출하는 함수 - 성능 최적화를 위해 useCallback 사용
  const getUserRoleFromToken = useCallback(() => {
    const token = localStorage.getItem("token") || sessionStorage.getItem("token");

    if (!token) {
      return null;
    }

    try {
      const decoded = jwtDecode(token);
      const currentTime = Math.floor(Date.now() / 1000);

      // 토큰 만료 확인
      if (decoded.exp && decoded.exp < currentTime) {
        localStorage.removeItem("token");
        sessionStorage.removeItem("token");
        console.warn("토큰이 만료되어 로그아웃됩니다.");
        return null;
      }

      return {
        role: decoded.role,
        user_id: decoded.user_id,
        name: decoded.name,
        hospital_name_id: decoded.hospital_name_id,
        hospital_name_ids: decoded.hospital_name_ids
      };
    } catch (error) {
      console.error("토큰 디코딩 오류:", error);
      // 잘못된 토큰인 경우 제거
      localStorage.removeItem("token");
      sessionStorage.removeItem("token");
      return null;
    }
  }, []);

  // 현재 사용자 정보 가져오기 - useMemo로 최적화
  const currentUser = useMemo(() => getUserRoleFromToken(), [getUserRoleFromToken]);
  
  // State 관리
  const [hospitalOptions, setHospitalOptions] = useState([]);
  const [hospital_name_id, setHospital_name_id] = useState(() => {
    // 창원 전용: hospital_name_id가 3069인 경우 기본값 설정
    if (currentUser?.hospital_name_id === 3069) {
      return 3069;
    }
    // Role 6: hospital_name_ids의 첫 번째 병원을 기본값으로 설정
    if (currentUser?.role === 6 && currentUser?.hospital_name_ids) {
      const hospitalIds = Array.isArray(currentUser.hospital_name_ids)
        ? currentUser.hospital_name_ids
        : currentUser.hospital_name_ids.split(',').map(id => parseInt(id.trim()));
      return hospitalIds.length > 0 ? hospitalIds[0] : null;
    }
    return (
      currentUser?.hospital_name_id ||
      sessionStorage.getItem("hospital_name_id") ||
      null
    );
  });
  const [year, setYear] = useState(() => {
    const storedYear = sessionStorage.getItem("selectedYear");
    return storedYear ? Number(storedYear) : new Date().getFullYear();
  });
  const [month, setMonth] = useState(() => {
    const storedMonth = sessionStorage.getItem("selectedMonth");
    return storedMonth ? Number(storedMonth) : new Date().getMonth() + 1;
  });
  const [reservations, setReservations] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  // Router Hook
  const navigate = useNavigate();

  // Constants - 메모이제이션으로 최적화
  const visitStatus = useMemo(() => ["결제", "상담"], []);

  // Event handlers - useCallback으로 메모이제이션
  const handleReservationClick = useCallback(
    (customer_id) => {
      navigate(`/tm/customerDetail/${customer_id}`);
    },
    [navigate]
  );

  const handleHospitalChange = useCallback((selectedValue) => {
    setHospital_name_id(selectedValue);
  }, []);

  const handleMonthChange = useCallback(
    (direction) => {
      const newMonth = Number(month) + direction;
      let adjustedMonth = newMonth;
      let adjustedYear = Number(year);

      if (newMonth < 1) {
        adjustedMonth = 12;
        adjustedYear -= 1;
      } else if (newMonth > 12) {
        adjustedMonth = 1;
        adjustedYear += 1;
      }

      setYear(adjustedYear);
      setMonth(adjustedMonth);
      setReservations([]);
    },
    [month, year]
  );

  // API 호출 함수들 - useCallback으로 멤모이제이션
  const fetchHospitalOptions = useCallback(async () => {
    const token = localStorage.getItem("token") || sessionStorage.getItem("token");

    try {
      const response = await axios.get("/api/tm/calendar/hospitals", {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (response.data?.success && response.data.data) {
        let formattedOptions = response.data.data.map((hospital) => ({
          value: hospital.id,
          label: hospital.public_name || "병원명 없음",
        }));

        // 창원 전용: hospital_name_id가 3069인 경우 병원 id 3069만 표시
        if (currentUser?.hospital_name_id === 3069) {
          formattedOptions = formattedOptions.filter((option) =>
            option.value === 3069
          );
          if (formattedOptions.length === 0) {
            formattedOptions = [{ value: 3069, label: "병원 3069" }];
          }
        } else if (currentUser?.role === 6 && currentUser?.hospital_name_ids) {
          // Role 6: hospital_name_ids에 포함된 병원만 필터링
          const hospitalIds = Array.isArray(currentUser.hospital_name_ids)
            ? currentUser.hospital_name_ids
            : currentUser.hospital_name_ids.split(',').map(id => parseInt(id.trim()));
          formattedOptions = formattedOptions.filter((option) =>
            hospitalIds.includes(option.value)
          );
        }

        setHospitalOptions(formattedOptions);
      } else {
        const errorMsg = response.data?.msg || "병원 목록을 불러올 수 없습니다";
        setErrorMessage(errorMsg);
      }
    } catch (error) {
      const errorMsg =
        error.response?.data?.msg || "병원 목록을 불러오는 중 오류가 발생했습니다";
      setErrorMessage(errorMsg);
    }
  }, [currentUser]);

  const fetchReservations = useCallback(async () => {
    if (!hospital_name_id) {
      setReservations([]);
      return;
    }

    setIsLoading(true);
    setErrorMessage("");

    const token = localStorage.getItem("token") || sessionStorage.getItem("token");

    try {
      const response = await axios.get("/api/tm/calendar/reservations", {
        headers: {
          Authorization: `Bearer ${token}`,
        },
        params: {
          hospital_name_id: Number(hospital_name_id),
          year: Number(year),
          month: Number(month)
        },
      });

      if (response.data?.success) {
        setReservations(response.data.data || []);
      } else {
        const errorMsg = response.data?.msg || "예약 데이터를 가져올 수 없습니다";
        setErrorMessage(errorMsg);
      }
    } catch (error) {
      const errorMsg =
        error.response?.data?.msg || "예약 데이터를 가져오는 데 실패했습니다";
      setErrorMessage(errorMsg);
    } finally {
      setIsLoading(false);
    }
  }, [hospital_name_id, year, month]);


  // Effects
  useEffect(() => {
    if (hospital_name_id) {
      sessionStorage.setItem("hospital_name_id", hospital_name_id);
    }
    sessionStorage.setItem("selectedYear", String(year));
    sessionStorage.setItem("selectedMonth", String(month));
  }, [hospital_name_id, year, month]);

  useEffect(() => {
    fetchHospitalOptions();
  }, [fetchHospitalOptions]);

  useEffect(() => {
    fetchReservations();
  }, [fetchReservations]);

  // 날짜 포맷팅 함수 - useMemo로 메모이제이션
  const formattedYearMonth = useMemo(() => {
    return `${year}년 ${month.toString().padStart(2, "0")}월`;
  }, [year, month]);



  return (
    <div className="tm-calendar container">


          <div className="calendar-filters">
            {currentUser?.role !== 7 && (
              <CustomDropdown
                selectedValue={hospital_name_id}
                options={hospitalOptions}
                onChange={handleHospitalChange}
                bigDrop={false}
                search={true}
                optionChecked={false}
                ischeckedopen={false}
              />
            )}

            <div className="year-month-button">
              <button
                className="month-btn"
                onClick={() => handleMonthChange(-1)}
                aria-label="이전 달"
              >
                <FontAwesomeIcon icon={faChevronLeft} />
              </button>

              <span className="year-month">{formattedYearMonth}</span>

              <button
                className="month-btn"
                onClick={() => handleMonthChange(1)}
                aria-label="다음 달"
              >
                <FontAwesomeIcon icon={faChevronRight} />
              </button>
            </div>

            <div className="visit-legend">
              <div className="visited" title="방문상태가 '결제' 또는 '상담'인 경우">
                <span></span>
                <p>내원</p>
              </div>
              <div className="not-visited" title="방문상태가 '결제', '상담' 이외의 경우 (예약, 노쇼, 취소 등)">
                <span></span>
                <p>미내원</p>
              </div>
            </div>
          </div>

          <CalendarGrid 
            year={year}
            month={month}
            reservations={reservations}
            visitStatus={visitStatus}
            onReservationClick={handleReservationClick}
          />
      
  
    </div>
  );
};

export default Calendar;