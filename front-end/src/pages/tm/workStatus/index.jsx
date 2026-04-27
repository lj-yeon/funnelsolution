import React, { useCallback, useMemo, useEffect, useState, useRef } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faFileArrowUp, faTrash } from "@fortawesome/free-solid-svg-icons";
import { useNavigate } from "react-router-dom";

import TitleBox from "../../../components/TitleBox";
import Spinner from "../../../components/Spinner";
import AlertModal from "../../../components/AlertModal";
import Filters from "./components/filters/Filters";
import StatusCounts from "./components/table/StatusCounts";
import Search from "./components/search/Search";
import WorkStatusTable from "./components/table/WorkStatusTable";
import Pagination from "./components/Pagination";
import ExcelDownloadButton from "./components/search/ExcelDownloadButton";

import axios from "axios";
import { searchList, columns, notVisitStatus, ITEMS_PER_PAGE, formatDate, getClassForCallHistory, getUserFromToken, getTodayString } from "./workStatus";

import "./index.css";

// Session storage utility functions
const saveToSessionStorage = (filters) => {
  const today = getTodayString();
  const data = { value: filters, date: today };
  sessionStorage.setItem("tm_workStatus_filters", JSON.stringify(data));
};

const loadFromSessionStorage = () => {
  try {
    const data = JSON.parse(sessionStorage.getItem("tm_workStatus_filters"));
    const today = getTodayString();

    if (data && data.date === today) {
      const filters = data.value;

      if (filters.selectedDate) {
        filters.selectedDate = {
          startDate: new Date(filters.selectedDate.startDate),
          endDate: new Date(filters.selectedDate.endDate),
        };
      }
      return filters;
    } else {
      sessionStorage.removeItem("tm_workStatus_filters");
      return null;
    }
  } catch (error) {
    console.error("세션스토리지 로드 실패:", error);
    return null;
  }
};

// TM 담당자 업무 현황 메인 컴포넌트
const WorkStatus = () => {
  // 토큰에서 사용자 정보 가져오기
  const [loginUser, setLoginUser] = useState(null);

  useEffect(() => {
    const userInfo = getUserFromToken();
    setLoginUser(userInfo);
    // 창원 전용: hospital_name_id가 3069인 경우 기본값 설정
    if (userInfo?.hospital_name_id === 3069) {
      setSelectedHospital(3069);
    }
  }, []);

  // Load filters from sessionStorage
  const loadedFilters = useMemo(() => {
    return loadFromSessionStorage() || {};
  }, []);

  // 창원 전용: hospital_name_id 확인을 위한 초기 토큰 체크
  const initialUserInfo = useMemo(() => getUserFromToken(), []);

  // 필터 상태 관리 (previously from filterManager.js)
  const [currentPage, setCurrentPage] = useState(
    loadedFilters.currentPage || 1
  );
  const [selectedHospital, setSelectedHospital] = useState(
    initialUserInfo?.hospital_name_id === 3069 ? 3069 : (loadedFilters.selectedHospital || "")
  );
  const [selectedUserId, setSelectedUserId] = useState(
    loadedFilters.selectedUserId || ""
  );
  const [selectedDate, setSelectedDate] = useState(
    loadedFilters.selectedDate || {
      startDate: new Date(),
      endDate: new Date(),
    }
  );
  const [dateFieldType, setDateFieldType] = useState(
    loadedFilters.dateFieldType || "distribution_time"
  );
  const [searchField, setSearchField] = useState(
    loadedFilters.searchField || "call_history"
  );
  const [searchKeyword, setSearchKeyword] = useState(
    loadedFilters.searchKeyword || ""
  );
  const [searchDateTime, setSearchDateTime] = useState(
    loadedFilters.searchDateTime || null
  );
  const [searchDateRange, setSearchDateRange] = useState(
    loadedFilters.searchDateRange || { startDate: "", endDate: "" }
  );
  const [hasActiveSearch, setHasActiveSearch] = useState(
    loadedFilters.hasActiveSearch || false
  );
  const [sortConfig, setSortConfig] = useState(
    loadedFilters.sortConfig || { column: null, order: null }
  );

  // 검색 필드 변경 시 검색 키워드 초기화
  const isFirstMountForSearchField = useRef(true);

  useEffect(() => {
    // 첫 마운트 시에는 초기화하지 않음 (세션스토리지 값 유지)
    if (isFirstMountForSearchField.current) {
      isFirstMountForSearchField.current = false;
      return;
    }

    // 검색 필드 변경 시에만 검색 키워드 초기화
    setSearchKeyword("");
    setSearchDateTime(null);
    setSearchDateRange({ startDate: "", endDate: "" });
    setHasActiveSearch(false);
  }, [searchField]);

  // 필터 변경 시 currentPage를 1로 리셋
  const isFirstMount = useRef(true);

  useEffect(() => {
    if (isFirstMount.current) {
      isFirstMount.current = false;
      return;
    }
    setCurrentPage(1);
  }, [selectedHospital, selectedUserId, selectedDate, dateFieldType]);

  // 세션스토리지 저장
  useEffect(() => {
    saveToSessionStorage({
      selectedHospital,
      selectedUserId,
      selectedDate,
      dateFieldType,
      searchField,
      searchKeyword,
      searchDateTime,
      searchDateRange,
      hasActiveSearch,
      currentPage,
      sortConfig,
    });
  }, [
    selectedHospital,
    selectedUserId,
    selectedDate,
    dateFieldType,
    searchField,
    searchKeyword,
    searchDateTime,
    searchDateRange,
    hasActiveSearch,
    currentPage,
    sortConfig,
  ]);

  // 데이터 상태 관리 (previously from dataManager.js)
  const [filteredTmList, setFilteredTmList] = useState([]);
  const [statusCounts, setStatusCounts] = useState([]);
  const [totalPages, setTotalPages] = useState(1);
  const [userList, setUserList] = useState([]); // ExcelDownload에서만 사용
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [showErrorModal, setShowErrorModal] = useState(false);

  // 토큰 메모이제이션
  const token = useMemo(() => localStorage.getItem("token"), []);

  // API 파라미터 생성
  const apiParams = useMemo(() => {
    const loginUserInfo = getUserFromToken();
    if (!loginUserInfo) return {};

    return {
      hospital_id: loginUserInfo?.role === 6 ? loginUserInfo?.hospital_name_id : selectedHospital,
      user_id: loginUserInfo?.role === 4 ? loginUserInfo?.user_id : selectedUserId,
      date: {
        startDate: selectedDate.startDate,
        endDate: selectedDate.endDate,
      },
      dateFieldType: dateFieldType,
      itemsPerPage: ITEMS_PER_PAGE,
      sortColumn: sortConfig.column,
      sortOrder: sortConfig.order,
    };
  }, [selectedHospital, selectedUserId, selectedDate, dateFieldType, sortConfig]);

  // 에러 모달 핸들러
  const handleErrorModalClose = useCallback(() => {
    setShowErrorModal(false);
    setErrorMessage("");
  }, []);

  // API 함수들 (previously from dataManager.js)
  const fetchFilterData = useCallback(
    async (page = currentPage) => {
      setIsLoading(true);
      setErrorMessage("");

      try {
        const response = await axios.get("/api/tm-workstatus/list", {
          headers: { Authorization: `Bearer ${token}` },
          params: {
            ...apiParams,
            searchField: "",
            searchKeyword: "",
            searchDateTime: null,
            searchDateRange: null,
            page: page,
          },
        });

        if (response.data.success) {
          const fetchedData = response.data.data?.tmWithDetails || [];
          setFilteredTmList(fetchedData);

          setStatusCounts({
            absenceCount: response.data.data?.absenceCount || 0,
            cancellationsCount: response.data.data?.cancellationsCount || 0,
            reservationCount: response.data.data?.reservationCount || 0,
            todayEmptyMemosCount: response.data.data?.todayEmptyMemosCount || 0,
            totalItems: response.data.data?.totalItems || 0,
            callProgressCount: response.data.data?.callProgressCount || 0,
          });
          setTotalPages(response.data.data?.totalPages || 1);
        } else {
          setFilteredTmList([]);
          setStatusCounts({});
          setErrorMessage(response.data.msg || "데이터 로딩 실패");
        }
      } catch (error) {
        setErrorMessage(
          error.response?.data?.msg || "데이터 로딩에 실패했습니다"
        );
        setShowErrorModal(true);
      } finally {
        setIsLoading(false);
      }
    },
    [currentPage, token, apiParams]
  );

  const fetchSearchData = useCallback(
    async (searchParams, page = 1, overrideSearchKeyword = null) => {
      setIsLoading(true);
      setErrorMessage("");

      try {
        const response = await axios.get("/api/tm-workstatus/list", {
          headers: { Authorization: `Bearer ${token}` },
          params: {
            ...apiParams,
            searchField: searchParams.searchField,
            searchKeyword:
              overrideSearchKeyword !== null
                ? overrideSearchKeyword
                : searchParams.searchKeyword,
            searchDateTime: searchParams.searchDateTime,
            searchDateRange: searchParams.searchDateRange
              ? JSON.stringify(searchParams.searchDateRange)
              : null,
            page: page,
          },
        });

        if (response.data.success) {
          const fetchedData = response.data.data?.tmWithDetails || [];
          setFilteredTmList(fetchedData);

          setStatusCounts({
            absenceCount: response.data.data?.absenceCount || 0,
            cancellationsCount: response.data.data?.cancellationsCount || 0,
            reservationCount: response.data.data?.reservationCount || 0,
            todayEmptyMemosCount: response.data.data?.todayEmptyMemosCount || 0,
            totalItems: response.data.data?.totalItems || 0,
            callProgressCount: response.data.data?.callProgressCount || 0,
          });
          setTotalPages(response.data.data?.totalPages || 1);
        } else {
          setFilteredTmList([]);
          setStatusCounts({});
          setErrorMessage(response.data.msg || "데이터 로딩 실패");
        }
      } catch (error) {
        setErrorMessage(
          error.response?.data?.msg || "데이터 로딩에 실패했습니다"
        );
        setShowErrorModal(true);
      } finally {
        setIsLoading(false);
      }
    },
    [token, apiParams]
  );


  // 초기 데이터 로딩과 필터 변경 감지
  const isFirstMountForFilters = useRef(true);

  useEffect(() => {
    // loginUser가 로드될 때까지 대기
    if (!loginUser) return;

    if (isFirstMountForFilters.current) {
      isFirstMountForFilters.current = false;
      // 초기 마운트 시: hasActiveSearch 상태에 따라 검색/전체 데이터 로딩
      if (hasActiveSearch) {
        const searchParams = {
          searchField,
          searchKeyword,
          searchDateTime,
          searchDateRange,
        };
        fetchSearchData(searchParams, currentPage);
      } else {
        fetchFilterData(currentPage);
      }
      return;
    }
    // 필터 변경 시 데이터 재조회
    if (hasActiveSearch) {
      // 검색 상태에서는 검색 데이터 재조회
      const searchParams = {
        searchField,
        searchKeyword,
        searchDateTime,
        searchDateRange,
      };
      fetchSearchData(searchParams, currentPage);
    } else {
      // 일반 필터 상태에서는 필터 데이터 재조회
      fetchFilterData(currentPage);
    }
  }, [
    currentPage,
    selectedHospital,
    selectedUserId,
    sortConfig,
    fetchFilterData,
    hasActiveSearch,
    fetchSearchData,
    loginUser,
  ]);


  // 날짜 포매팅 및 상태 클래스 함수 메모이제이션
  const memoizedFormatDate = useMemo(() => formatDate, []);
  const memoizedGetClassForCallHistory = useMemo(() => getClassForCallHistory, []);

  // 페이지네이션 페이지 번호 배열 계산
  const paginationPages = useMemo(() => {
    return Array.from({ length: totalPages }, (_, index) => index + 1)
      .slice(
        (Math.ceil(currentPage / 10) - 1) * 10,
        Math.ceil(currentPage / 10) * 10
      );
  }, [currentPage, totalPages]);

  // userMap 생성 (ExcelDownloadButton과 WorkStatusTable에서 사용)
  const userMap = useMemo(() => {
    if (!userList || userList.length === 0) return {};

    return userList.reduce((map, user) => {
      if (user.value !== 0) {  // "담당자 전체" 제외
        map[user.value] = user.label;
      }
      return map;
    }, {});
  }, [userList]);

  // Filters에서 userList 업데이트를 받는 콜백
  const handleUserListUpdate = useCallback((newUserList) => {
    setUserList(newUserList);
  }, []);

  const navigate = useNavigate();

  // 행 클릭 핸들러
  const handleRowClick = useCallback(
    (id) => {
      navigate(`/tm/customerDetail/${id}`);
    },
    [navigate]
  );

  // 페이지 변경 핸들러
  const handlePageChange = useCallback(
    (page) => {
      if (page >= 1 && page <= totalPages) {
        setCurrentPage(page);
      }
    },
    [totalPages, setCurrentPage]
  );

  // 정렬 변경 핸들러 (3단계 순환: asc → desc → cancel → asc)
  const handleSortChange = useCallback(
    (column) => {
      setSortConfig(prevConfig => {
        if (prevConfig.column === column) {
          // 같은 컬럼 클릭 시 3단계 순환
          if (prevConfig.order === 'asc') {
            return { column, order: 'desc' };
          } else if (prevConfig.order === 'desc') {
            return { column: null, order: null }; // 정렬 취소
          } else {
            return { column, order: 'asc' };
          }
        } else {
          // 다른 컬럼 클릭 시 오름차순으로 설정
          return { column, order: 'asc' };
        }
      });
    },
    [setSortConfig]
  );

  // 검색 기능 핸들러들 (previously from searchManager.js)
  const handleSearch = useCallback(
    async (page = 1, overrideSearchKeyword = null) => {
      setCurrentPage(1);
      setHasActiveSearch(true);
      const searchParams = {
        searchField,
        searchKeyword,
        searchDateTime,
        searchDateRange,
      };
      await fetchSearchData(searchParams, page, overrideSearchKeyword);
    },
    [fetchSearchData, setCurrentPage, setHasActiveSearch, searchField, searchKeyword, searchDateTime, searchDateRange]
  );

  const handleFilterChange = useCallback(
    async (page = 1) => {
      await fetchFilterData(page);
    },
    [fetchFilterData]
  );


  return (
    <div className="tmWorkStatus_container container">
      {!loginUser ? (
        <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '200px' }}>
          <Spinner />
        </div>
      ) : (
        <>
          <TitleBox mainmenu="TM" submenu="담당자 업무 현황" />
          <Filters
            selectedHospital={selectedHospital}
            setSelectedHospital={setSelectedHospital}
            selectedUserId={selectedUserId}
            setSelectedUserId={setSelectedUserId}
            selectedDate={selectedDate}
            setSelectedDate={setSelectedDate}
            dateFieldType={dateFieldType}
            setDateFieldType={setDateFieldType}
            handleFilterChange={handleFilterChange}
            onUserListUpdate={handleUserListUpdate}
          />
          <StatusCounts statusCounts={statusCounts} />
          <div className="search-excel-container">
            <Search
              searchList={searchList}
              searchField={searchField}
              setSearchField={setSearchField}
              searchKeyword={searchKeyword}
              setSearchKeyword={setSearchKeyword}
              searchDateTime={searchDateTime}
              setSearchDateTime={setSearchDateTime}
              searchDateRange={searchDateRange}
              setSearchDateRange={setSearchDateRange}
              handleSearch={handleSearch}
              setHasActiveSearch={setHasActiveSearch}
            />
            <div className="action-buttons">
             
              <ExcelDownloadButton
                token={token}
                apiParams={apiParams}
                searchField={searchField}
                searchKeyword={searchKeyword}
                searchDateTime={searchDateTime}
                searchDateRange={searchDateRange}
                formatDate={memoizedFormatDate}
                setIsLoading={setIsLoading}
                setErrorMessage={setErrorMessage}
                setShowErrorModal={setShowErrorModal}
                userList={userList}
              />
            
            </div>
          </div>

          <div className="table-container" style={{ position: "relative" }}>
            

            <WorkStatusTable
              columns={columns}
              filteredTmList={filteredTmList}
              onRowClick={handleRowClick}
              formatDate={memoizedFormatDate}
              getClassForCallHistory={memoizedGetClassForCallHistory}
              notVisitStatus={notVisitStatus}
              userMap={userMap}
              sortConfig={sortConfig}
              onSortChange={handleSortChange}
              selectedDate={selectedDate}
            />
          </div>

          <Pagination
            currentPage={currentPage}
            totalPages={totalPages}
            paginationPages={paginationPages}
            onPageChange={handlePageChange}
          />

          {showErrorModal && (
            <AlertModal message={errorMessage} onConfirm={handleErrorModalClose} />
          )}
        </>
      )}
    </div>
  );
};

export default WorkStatus;