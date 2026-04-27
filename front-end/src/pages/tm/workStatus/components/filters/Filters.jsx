// 1. React 및 React 내장 훅 (가장 먼저 로드)
import React, {
  useState,
  useEffect,
  useCallback,
} from "react";

// 3. 외부 라이브러리 (번들 크기가 큰 순서)
import axios from "axios";
import {
  faCalendarAlt,
  faChevronLeft,
  faChevronRight,
} from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import DatePicker from "react-datepicker";
import "react-datepicker/dist/react-datepicker.css";
import ko from "date-fns/locale/ko";

// 4. 내부 컴포넌트 (상위 → 하위 순서)
import CustomDropdown from "../common/CustomDropdown";
import { getUserFromToken } from "../../workStatus";

// 6. CSS 파일 (마지막에 로드하여 스타일 적용)
import "./Filters.css";

// 유틸리티 함수 (previously from ../common/utils.js)
const shiftDateRange = (startDate, endDate, direction) => {
  const startTimestamp = new Date(startDate).getTime();
  const endTimestamp = new Date(endDate).getTime();
  const diffTime = endTimestamp - startTimestamp;

  let newStartTimestamp, newEndTimestamp;

  if (direction === "prev") {
    newStartTimestamp = startTimestamp - diffTime - 86400000;
    newEndTimestamp = endTimestamp - diffTime - 86400000;
  } else {
    newStartTimestamp = startTimestamp + diffTime + 86400000;
    newEndTimestamp = endTimestamp + diffTime + 86400000;
  }

  const newStartDate = new Date(newStartTimestamp);
  const newEndDate = new Date(newEndTimestamp);

  return {
    startDate: newStartDate,
    endDate: newEndDate,
  };
};

/**
 * Filters 컴포넌트
 * 
 * WorkStatus 페이지의 필터링 기능을 제공하는 컴포넌트입니다.
 * 병원, 담당자, 날짜 범위를 선택할 수 있습니다.
 * 
 * 주요 기능:
 * - 병원 목록 필터링 (권한에 따라 표시/숨김)
 * - 담당자 목록 필터링 (권한에 따라 표시/숨김) 
 * - 날짜 범위 선택 및 네비게이션
 * - API를 통한 필터 옵션 동적 로딩
 * 
 * 권한별 표시 규칙:
 * - role 6 (클라이언트): 병원 선택 숨김
 * - role 4 (콜직원): 담당자 선택 숨김
 * 
 * API 엔드포인트:
 * - /api/tm-workstatus/filter/hospital - 병원 목록 조회
 * - /api/tm-workstatus/filter/users - 담당자 목록 조회
 */

const Filters = ({
  selectedHospital,
  setSelectedHospital,
  selectedUserId,
  setSelectedUserId,
  selectedDate,
  setSelectedDate,
  dateFieldType,
  setDateFieldType,
  handleFilterChange,
  onUserListUpdate, // userList를 부모에게 알려주기 위한 콜백
}) => {
  const [hospitalList, setHospitalList] = useState([]);
  const [userList, setUserList] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [loginUser, setLoginUser] = useState(null);
  const [isDateDropdownOpen, setIsDateDropdownOpen] = useState(false);
  const [isDateFieldDropdownOpen, setIsDateFieldDropdownOpen] = useState(false);
  const [selectedDateOption, setSelectedDateOption] = useState("오늘");
  const [datePickerStatus, setDatePickerStatus] = useState(false);
  const [dateRange, setDateRange] = useState([new Date(), new Date()]);

  // 날짜 옵션 목록
  const dateOptions = [
    { label: "오늘", value: "today" },
    { label: "최근 7일", value: "last7days" },
    { label: "최근 30일", value: "last30days" },
    { label: "어제", value: "yesterday" },
    { label: "전체기간", value: "all" },
  ];

  // 날짜 기준 필드 옵션
  const dateFieldOptions = [
    { value: "distribution_time", label: "분배날짜", tooltip: "담당자에게 데이터가 분배된 날짜" },
    { value: "customer_db_date", label: "유입날짜", tooltip: "고객이 처음 DB에 들어온 날짜" },
    { value: "reservation_date", label: "예약날짜", tooltip: "예약이 잡힌 날짜" },
    { value: "follow_up_time", label: "재통화날짜", tooltip: "재통화 예정 날짜" },
    { value: "call_memo_updated_at", label: "콜진행", tooltip: "마지막으로 콜 메모를 작성/수정한 날짜" },
  ];

  // 선택된 날짜 기준 라벨
  const selectedDateFieldLabel = dateFieldOptions.find(
    opt => opt.value === dateFieldType
  )?.label || "분배날짜";

  // 한국어 날짜 포맷팅 함수
  const formatKoreanDate = useCallback((date) => {
    const options = {
      year: "numeric",
      month: "long",
      day: "numeric",
      timeZone: "Asia/Seoul",
    };
    return new Intl.DateTimeFormat("ko-KR", options).format(date);
  }, []);

  // 토큰에서 사용자 정보 가져오기
  useEffect(() => {
    const userInfo = getUserFromToken();
    setLoginUser(userInfo);
  }, []);

  // 병원 목록 가져오기 메모이제이션
  const fetchHospitals = useCallback(async () => {
    if (hospitalList.length === 0) {
      setIsLoading(true);
      try {
        const token = localStorage.getItem("token");
        const response = await axios.get("/api/tm-workstatus/filter/hospital", {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        });
        if (response.data.success) {
          // hospital_code를 숫자로 변환하여 정렬 (1, 2, 3, 10, 11... 순)
          const sortedHospitals = [...response.data.data].sort((a, b) => {
            const codeA = parseInt(a.hospital_code) || 0;
            const codeB = parseInt(b.hospital_code) || 0;
            return codeA - codeB;
          });

          const formattedOptions = sortedHospitals.map((hospital) => ({
            value: hospital.id,
            label: hospital.name || "null",
          }));

          // 창원 전용: hospital_name_id가 3069인 경우 병원 id 3069만 표시
          if (loginUser?.hospital_name_id === 3069) {
            const hospital3069 = formattedOptions.filter((hospital) =>
              hospital.value === 3069
            );
            setHospitalList(hospital3069.length > 0 ? hospital3069 : [{ value: 3069, label: "창원 365 바른치과" }]);
          } else {
            const newHospitalList = [
              { value: 0, label: "병원 전체" },
              ...formattedOptions,
            ];
            setHospitalList(newHospitalList);
          }
        } else {
          console.error("병원 목록 응답 실패:", response.data.msg);
        }
      } catch (error) {
        const errorMessage = error.response?.data?.msg || "병원 목록 불러오기 실패";
        console.error("병원 목록 불러오기 실패:", errorMessage);
      } finally {
        setIsLoading(false);
      }
    }
  }, [hospitalList.length, loginUser?.user_id]);

  // 담당자 목록 가져오기 메모이제이션
  const fetchManagers = useCallback(async () => {
    if (userList.length === 0) {
      try {
        const token = localStorage.getItem("token");
        let formattedOptions = [];

        // 창원 전용: hospital_name_id가 3069인 경우 창원C 콜 직원만 조회
        if (loginUser?.hospital_name_id === 3069) {
          const response = await axios.get(
            "/api/admin/user-management/call-staff-changwon",
            {
              headers: {
                Authorization: `Bearer ${token}`,
              },
            }
          );

          if (response.data.success) {
            formattedOptions = response.data.data.users.map((user) => ({
              value: user.user_id,
              label: user.name || "null",
            }));
          }
        } else {
          // 일반 사용자는 기존 API 사용
          const managerResponse = await axios.get(
            "/api/tm-workstatus/filter/users",
            {
              headers: {
                Authorization: `Bearer ${token}`,
              },
            }
          );

          if (managerResponse.data.success) {
            formattedOptions = managerResponse.data.data.map((user) => ({
              value: user.user_id,
              label: user.name || "null",
            }));
          } else {
            console.error("담당자 목록 응답 실패:", managerResponse.data.msg);
          }
        }

        const newUserList = [
          { value: 0, label: "담당자 전체" },
          ...formattedOptions,
        ];
        setUserList(newUserList);

        // 부모 컴포넌트에 userList 업데이트 알림
        if (onUserListUpdate) {
          onUserListUpdate(newUserList);
        }
      } catch (error) {
        const errorMessage = error.response?.data?.msg || "담당자 목록 불러오기 실패";
        console.error("담당자 목록 불러오기 실패:", errorMessage);
      }
    }
  }, [userList.length, onUserListUpdate, loginUser?.hospital_name_id]);

  useEffect(() => {
    // loginUser가 설정된 후에 병원 목록 가져오기
    if (loginUser !== null) {
      fetchHospitals();
    }
    if (loginUser?.role !== undefined && loginUser?.role !== 4) {
      fetchManagers();
    }
  }, [loginUser, fetchHospitals, fetchManagers]);

  // 병원 변경 핸들러 메모이제이션
  const handleHospitalChange = useCallback((selectedValue) => {
    setSelectedHospital(selectedValue);
  }, [setSelectedHospital]);

  // 담당자 변경 핸들러 메모이제이션
  const handleManagerChange = useCallback((selectedValue) => {
    setSelectedUserId(selectedValue);
  }, [setSelectedUserId]);

  // 날짜 드롭다운 토글 핸들러
  const handleDateDropdownClick = useCallback(() => {
    setIsDateDropdownOpen(!isDateDropdownOpen);
    setIsDateFieldDropdownOpen(false);
  }, [isDateDropdownOpen]);

  // 날짜 기준 드롭다운 토글 핸들러
  const handleDateFieldDropdownClick = useCallback(() => {
    setIsDateFieldDropdownOpen(!isDateFieldDropdownOpen);
    setIsDateDropdownOpen(false);
  }, [isDateFieldDropdownOpen]);

  // 날짜 기준 옵션 클릭 핸들러
  const handleDateFieldOptionClick = useCallback((value) => {
    setDateFieldType(value);
    setIsDateFieldDropdownOpen(false);
  }, [setDateFieldType]);

  // 날짜 범위 업데이트 함수
  const updateDateRange = useCallback((option) => {
    const today = new Date();
    let startDate = new Date();
    let endDate = new Date();

    switch (option) {
      case "today":
        startDate = endDate = new Date();
        break;
      case "yesterday":
        const yesterday = new Date(today);
        yesterday.setDate(yesterday.getDate() - 1);
        startDate = endDate = yesterday;
        break;
      case "last7days":
        const sevenDaysAgo = new Date(today);
        sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 6);
        startDate = sevenDaysAgo;
        endDate = new Date();
        break;
      case "last30days":
        const thirtyDaysAgo = new Date(today);
        thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 29);
        startDate = thirtyDaysAgo;
        endDate = new Date();
        break;
      case "lastweek":
        const lastWeekEnd = new Date(today);
        lastWeekEnd.setDate(lastWeekEnd.getDate() - lastWeekEnd.getDay());
        const lastWeekStart = new Date(lastWeekEnd);
        lastWeekStart.setDate(lastWeekEnd.getDate() - 6);
        startDate = lastWeekStart;
        endDate = lastWeekEnd;
        break;
      case "all":
        startDate = new Date("2000-01-01");
        endDate = new Date();
        break;
      default:
        startDate = endDate = new Date();
        break;
    }

    setSelectedDate({
      startDate: startDate,
      endDate: endDate,
    });
  }, [setSelectedDate]);

  // 날짜 옵션 클릭 핸들러
  const handleDateOptionClick = useCallback((label, value) => {
    setSelectedDateOption(label);
    setIsDateDropdownOpen(false);
    updateDateRange(value);
  }, [updateDateRange]);

  // 날짜 이동 핸들러 메모이제이션
  const handleDateShift = useCallback((direction) => {
    const { startDate, endDate } = shiftDateRange(
      selectedDate.startDate,
      selectedDate.endDate,
      direction
    );
    setSelectedDate({
      startDate,
      endDate,
    });
    setSelectedDateOption("사용자 지정");
  }, [selectedDate.startDate, selectedDate.endDate, setSelectedDate]);

  // DatePicker 핸들러
  const DatePickerHandler = useCallback(() => {
    setDatePickerStatus(!datePickerStatus);
    setIsDateDropdownOpen(false);
  }, [datePickerStatus]);

  // DatePicker 날짜 변경 핸들러
  const handleDatePickerChange = useCallback((update) => {
    setDateRange(update);
    if (update[0] && update[1]) {
      setSelectedDate({
        startDate: update[0],
        endDate: update[1],
      });
      setSelectedDateOption("사용자 지정");
      setDatePickerStatus(false);
    }
  }, [setSelectedDate]);

  // customDateRange가 변경될 때 dateRange 동기화
  useEffect(() => {
    setDateRange([selectedDate.startDate, selectedDate.endDate]);
  }, [selectedDate.startDate, selectedDate.endDate]);

  return (
    <div className="tmWorkStatus_filter">
      {/* 병원 선택 - 클라이언트는 안보임*/}
      {loginUser?.role !== 6 && loginUser?.role !== undefined && (
        <CustomDropdown
          selectedValue={selectedHospital}
          options={hospitalList}
          onChange={handleHospitalChange}
          bigDrop={0}
          search={1}
          optionChecked={false}
          ischeckedopen={false}
        />
      )}
      {/* 담당자 선택 - 콜직원은 안보임 */}
      {loginUser?.role !== 4 && loginUser?.role !== 6 && loginUser?.role !== undefined && (
        <CustomDropdown
          selectedValue={selectedUserId}
          options={userList}
          onChange={handleManagerChange}
          bigDrop={0}
          search={1}
          optionChecked={false}
          ischeckedopen={false}
        />
      )}
      {/* 날짜 선택 */}
      <div className="date-filter-section">
        {/* 날짜 기준 선택 - 커스텀 셀렉트 */}
        <div className="date-field-filter">
          <div className="custom-select date-field-select" onClick={handleDateFieldDropdownClick}>
            <span>{selectedDateFieldLabel}</span>
            <span className={`dropdown-arrow ${isDateFieldDropdownOpen ? "open" : ""}`}></span>
          </div>
          {isDateFieldDropdownOpen && (
            <ul className="custom-options date-field-options">
              {dateFieldOptions.map((option) => (
                <li
                  key={option.value}
                  onClick={() => handleDateFieldOptionClick(option.value)}
                  className={`option-item ${
                    dateFieldType === option.value ? "selected" : ""
                  }`}
                  title={option.tooltip}
                >
                  {option.label}
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className="date-filter-container">
          <div className="date-filter-box">
            <div className="date-filter">
              <div className="custom-select" onClick={handleDateDropdownClick}>
                <FontAwesomeIcon icon={faCalendarAlt} className="calendar-icon" />
                <span>{selectedDateOption}</span>
              </div>
              {isDateDropdownOpen && (
                <ul className="custom-options">
                  {dateOptions.map((option, index) => (
                    <li
                      key={index}
                      onClick={() => handleDateOptionClick(option.label, option.value)}
                      className={`option-item ${
                        selectedDateOption === option.label ? "selected" : ""
                      }`}
                    >
                      {option.label}
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="date-display">
              <span className="date-text" onClick={DatePickerHandler}>
                <span className="lineSeper">|</span>
                <div>
                  {formatKoreanDate(selectedDate.startDate)} ~{" "}
                  {formatKoreanDate(selectedDate.endDate)}
                </div>
                <div className="divider large"></div>
              </span>
              <div className="arrow-group">
                <FontAwesomeIcon
                  icon={faChevronLeft}
                  className="arrow-icon"
                  onClick={() => handleDateShift("prev")}
                />
                <FontAwesomeIcon
                  icon={faChevronRight}
                  className="arrow-icon"
                  onClick={() => handleDateShift("next")}
                />
              </div>
            </div>
          </div>

          <div className="dateRangePicker-box">
            {datePickerStatus && (
              <DatePicker
                selectsRange={true}
                startDate={dateRange[0]}
                endDate={dateRange[1]}
                onChange={handleDatePickerChange}
                dateFormat="yyyy/MM/dd"
                maxDate={new Date()}
                inline
                locale={ko}
              />
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default Filters;
