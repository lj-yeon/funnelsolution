import React, { useState, useEffect } from "react";
import axios from "axios";
import { jwtDecode } from "jwt-decode";
import TmFilter from "./components/TmFilter";
import TmDataList from "./components/TmDataList";
import "./index.css";
import TitleBox from "../../../components/TitleBox";
import AlertModal from "../../../components/AlertModal";

const TmMain = ({ loginUser }) => {
  // 로그인 사용자 정보 상태 (토큰에서 디코딩)
  const [currentUser, setCurrentUser] = useState({
    user_id: null,
    name: null,
    role: null,
    hospital_name_id: null,
  });

  // 데이터 관련 상태
  const [activeUsers, setActiveUsers] = useState([]); // 담당자 데이터
  const [mainData, setMainData] = useState([]); // 검색(필터)된 데이터
  const [follow_status, setFollow_status] = useState(undefined);
  const [loading, setLoading] = useState(false); // 로딩 상태 추가
  const [selectedRecordIds, setSelectedRecordIds] = useState([]); // 체크된 데이터의 id 값을 상태로 관리

  const [listData, setListData] = useState(mainData);

  // AlertModal 상태
  const [showAlert, setShowAlert] = useState(false);
  const [alertMessage, setAlertMessage] = useState("");
  const [alertCallback, setAlertCallback] = useState(null);

  // 검색 필터 상태 관련
  const defaultColumns = [
    "선택",
    "no.",
    "유입날짜",
    "병원명",
    "신청자 이름",
    "전화번호",
    "ip",
    "매체",
    "콜내역",
    "담당자",
    "분배날짜",
    "재통화날짜",
  ];

  const addColumns = [
    "이벤트명",
    "예약자 이름",
    "예약자 번호",
    "콜차수",
    "콜 메모",
    "예약일",
    "방문상태",
    "결제일",
    "총 결제 예정 금액",
    "미동의금액",
  ];
  const [selectedColumns, setSelectedColumns] = useState([]);

  // 페이지네이션 상태
  const [currentPage, setCurrentPage] = useState(1); // 현재 페이지 번호
  const [totalPages, setTotalPages] = useState(1); // 전체 페이지 수
  const [totalItems, setTotalItems] = useState(0); // 전체 항목 수

  const itemsPerPage = 10; // 한 페이지당 항목 수

  // 필터 관련 상태
  const [filterValues, setFilterValues] = useState({});

  // 첫 마운트 여부 확인 상태
  const [isMounted, setIsMounted] = useState(false);

  // 토큰에서 로그인 정보 가져오기
  useEffect(() => {
    const getLoginUserFromToken = () => {
      const token = localStorage.getItem("token") || sessionStorage.getItem("token");

      if (token) {
        try {
          const decoded = jwtDecode(token);
          const currentTime = Math.floor(Date.now() / 1000);

          if (decoded.exp && decoded.exp < currentTime) {
            // 토큰 만료 시 삭제
            localStorage.removeItem("token");
            sessionStorage.removeItem("token");
            console.warn("토큰이 만료되었습니다.");
            setCurrentUser({
              user_id: null,
              name: null,
              role: null,
              hospital_name_id: null,
              hospital_name_ids: null,
            });
          } else {
            // 토큰 유효하면 로그인 정보 설정
            setCurrentUser({
              user_id: decoded.user_id,
              name: decoded.name,
              role: decoded.role,
              hospital_name_id: decoded.hospital_name_id,
              hospital_name_ids: decoded.hospital_name_ids,
            });
          }
        } catch (error) {
          console.error("Invalid token:", error);
          setCurrentUser({
            user_id: null,
            name: null,
            role: null,
            hospital_name_id: null,
            hospital_name_ids: null,
          });
        }
      }
    };

    getLoginUserFromToken();
  }, []);


  // 담당자 데이터 가져오기
  useEffect(() => {
    const fetchActiveUsers = async () => {
      try {
        // 창원 전용: hospital_name_id가 3069인 경우 창원C 콜 직원만 조회
        if (currentUser?.hospital_name_id === 3069) {
          const response = await axios.get("/api/admin/user-management/call-staff-changwon");
          // API 응답 구조에 맞게 users 배열 추출
          const users = response.data.success ? response.data.data.users : [];
          // 기존 API와 동일한 형식으로 변환 (user_id, name만 필요)
          const formattedUsers = users.map(user => ({
            user_id: user.user_id,
            name: user.name
          }));
          setActiveUsers(formattedUsers);
        } else {
          // 일반 사용자는 기존 API 사용
          const response = await axios.get("/api/tm-Main/user");
          setActiveUsers(response.data);
        }
      } catch (error) {
        console.error("담당자 데이터를 불러오는 데 실패했습니다:", error);
        // 오류 발생 시 빈 배열로 설정
        setActiveUsers([]);
      }
    };

    // currentUser가 설정된 후에만 실행
    if (currentUser?.user_id !== null && currentUser?.user_id !== undefined) {
      fetchActiveUsers();
    }
  }, [currentUser?.user_id]);

  // 실제 검색 수행 함수
  const continueSearch = async (filters, validFilters, token, pageToUse = currentPage) => {
    try {
      setLoading(true);
      // 로딩 시작 시 이전 데이터 즉시 초기화
      setMainData([]);
      setSelectedRecordIds([]);


      // follow_status 필터 추가
      if (follow_status !== undefined) {
        validFilters.follow_status = follow_status;
      }

      const response = await axios.post(
        "/api/tm-search/main",
        {
          ...validFilters,
          page: pageToUse,
          limit: itemsPerPage,
        },
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      setMainData(response.data.items);
      setTotalPages(response.data.totalPages);
      setTotalItems(response.data.totalItems);
      setLoading(false);
    } catch (error) {
      console.error("검색 데이터 불러오기 실패:", error);
      setMainData([]); // 오류 발생 시에도 데이터 초기화
      setLoading(false);
    }
  };

  // 검색 버튼 클릭 또는 페이지, 필터 값 변경 시 호출
  const handleSearch = async (filters, resetPage = false) => {
    try {
      setLoading(true);
      // 검색 시작 시 이전 데이터 즉시 초기화
      setMainData([]);
      setSelectedRecordIds([]);

      const token = localStorage.getItem("token");

      // 검색 버튼 클릭 시(resetPage=true) 페이지를 1로 초기화
      let pageToUse = currentPage;
      if (resetPage) {
        pageToUse = 1;
        setCurrentPage(1);
      }

      // 빈 문자열을 제외하고 유효한 필터만 추출
      const validFilters = Object.entries(filters).reduce(
        (acc, [key, value]) => {
          if (value !== "") {
            // dateRange 특별 처리
            if (key === "dateRange" && value.startDate && value.endDate) {
              acc.startDate = value.startDate;
              acc.endDate = value.endDate;
            // follow_up_timeRange 특별 처리
            } else if (key === "follow_up_timeRange" && value.startDate && value.endDate) {
              acc.follow_up_startDate = value.startDate;
              acc.follow_up_endDate = value.endDate;
            } else if (key !== "dateRange" && key !== "follow_up_timeRange") {
              acc[key] = value;
            }
          }
          return acc;
        },
        {}
      );

      // 필터가 하나도 없을 때 확인 메시지 (role 6 자동 필터 제외하고 검사)
      const hasUserFilters = Object.keys(validFilters).length > 0;
      if (!hasUserFilters && currentUser?.role !== 6) {
        setAlertMessage("필터 조건이 없으면 데이터가 많습니다.\n조회하시겠습니까?");
        setAlertCallback(() => () => {
          setShowAlert(false);
          continueSearch(filters, validFilters, token, pageToUse);
        });
        setShowAlert(true);
        setLoading(false);
        return;
      }

      // 바로 검색 수행
      await continueSearch(filters, validFilters, token, pageToUse);
    } catch (error) {
      console.error("검색 데이터 불러오기 실패:", error);
      setMainData([]); // 오류 발생 시에도 데이터 초기화
      setLoading(false);
    }
  };

  // 전체 데이터 가져오는 함수
  const fetchAllDataForExcel = async () => {
    try {
      const token = localStorage.getItem("token");

      // 빈 문자열을 제외하고 유효한 필터만 추출
      const validFilters = Object.entries(filterValues).reduce(
        (acc, [key, value]) => {
          if (value !== "") {
            // dateRange 특별 처리
            if (key === "dateRange" && value.startDate && value.endDate) {
              acc.startDate = value.startDate;
              acc.endDate = value.endDate;
            // follow_up_timeRange 특별 처리
            } else if (key === "follow_up_timeRange" && value.startDate && value.endDate) {
              acc.follow_up_startDate = value.startDate;
              acc.follow_up_endDate = value.endDate;
            } else if (key !== "dateRange" && key !== "follow_up_timeRange") {
              acc[key] = value;
            }
          }
          return acc;
        },
        {}
      );

      // follow_status 필터 추가
      if (follow_status !== undefined) {
        validFilters.follow_status = follow_status;
      }

      // 페이지네이션 없이 전체 데이터 요청
      const response = await axios.post(
        "/api/tm-search/main-all",
        {
          ...validFilters,
          // page, limit 없이 전체 데이터 요청
        },
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      // 서버에서 items 배열로 내려준다고 가정
      return response.data.items || [];
    } catch (error) {
      console.error("엑셀 다운로드용 전체 데이터 불러오기 실패:", error);
      return [];
    }
  };

  // 필터 값 변경 시 처리 (필터 변경 시 페이지는 1로 초기화)
  const handleFilterChange = (filter) => {
    setFilterValues(filter);
    setCurrentPage(1);
  };

  // currentPage가 변경될 때마다 검색 호출
  useEffect(() => {
    if (isMounted) {
      // 페이지네이션이나 follow_status 변경 시에는 resetPage=false (현재 페이지 유지)
      handleSearch(filterValues, false);
    } else {
      setIsMounted(true);
    }
  }, [currentPage, follow_status]);

  // 페이지 변경 핸들러
  const handlePageChange = (page) => {
    if (page >= 1 && page <= totalPages) {
      setCurrentPage(page);
    }
  };

  return (
    <div className="tm-search container_flex">
      <div className="container_left">
        <TitleBox mainmenu="TM" submenu="검색 및 분배" />
        <div className="tm-data">
          {/* 페이지네이션 관련 상태와 핸들러를 프롭스로 전달 */}

          <TmDataList
            loginUser={currentUser}
            activeUsers={activeUsers}
            mainData={mainData} // 검색 결과 데이터
            currentPage={currentPage}
            totalPages={totalPages}
            totalItems={totalItems} // 전체 항목 수
            itemsPerPage={itemsPerPage} // 한 페이지당 항목 수
            onPageChange={handlePageChange}
            // 재통화날짜
            follow_status={follow_status}
            setFollow_status={setFollow_status}
            // 로딩 상태
            loading={loading}
            setLoading={setLoading}
            setSelectedRecordIds={setSelectedRecordIds}
            selectedRecordIds={selectedRecordIds}
            defaultColumns={defaultColumns}
            addColumns={addColumns}
            selectedColumns={selectedColumns}
            setSelectedColumns={setSelectedColumns}
            //테이블 데이터
            listData={listData}
            setListData={setListData}
            // TmExcel 관련 props
            filterValues={filterValues}
            fetchAllDataForExcel={fetchAllDataForExcel}
          />
        </div>
      </div>
      <div className="container_right">
        <div className="tm-filter-panel">
          <TmFilter
            filterValues={filterValues}
            setFilterValues={setFilterValues}
            onFilterChange={handleFilterChange}
            handleSearch={handleSearch} // 검색 버튼 클릭 시 호출
            activeUsers={activeUsers}
            loginUser={currentUser}
            setSelectedRecordIds={setSelectedRecordIds}
            selectedRecordIds={selectedRecordIds}
            setCurrentPage={setCurrentPage}
          />
        </div>
      </div>

      {showAlert && (
        <AlertModal
          message={alertMessage}
          onConfirm={alertCallback}
          onCancel={() => setShowAlert(false)}
        />
      )}
    </div>
  );
};

export default TmMain;