import React, { useState, useEffect, useCallback, useMemo } from "react";

// React Router 등 React 생태계 라이브러리
import { useNavigate } from "react-router-dom";

// 외부 라이브러리 (번들 크기가 큰 순서)
import axios from "axios";

// 내부 컴포넌트 (상위 → 하위 순서)
import TitleBox from "../../../components/TitleBox";
import SearchFilter from "./components/SearchFilter";
import NoticeTable from "./components/NoticeTable";
import Pagination from "./components/Pagination";

// CSS 파일 (마지막에 로드하여 스타일 적용)
import "./index.css";

const NoticeBoard = () => {
  // Props 구조분해 (없음)
  
  // State 선언 (useState, useReducer)
  const [noticeNotices, setNoticeNotices] = useState([]);
  const [generalNotices, setGeneralNotices] = useState([]);
  const [totalPages, setTotalPages] = useState(1);
  const [totalGeneralCount, setTotalGeneralCount] = useState(0);
  const [generalPerPage, setGeneralPerPage] = useState(10);
  const [currentPage, setCurrentPage] = useState(1);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [filters, setFilters] = useState({
    searchQuery: "",
    searchTypes: { title: true, author: true, content: true },
    startDate: "",
    endDate: "",
  });
  const [sortConfig, setSortConfig] = useState({
    sortBy: "",
    sortOrder: "desc",
  });

  // Hooks (Router, 커스텀 훅)
  const navigate = useNavigate();

  // 상수
  const ITEMS_PER_PAGE = 15;

  // 현재 연도 계산 메모이제이션
  const currentYearRange = useMemo(() => {
    const currentYear = new Date().getFullYear();
    return {
      startDate: `${currentYear}-01`,
      endDate: `${currentYear}-12`,
    };
  }, []);

  // 초기 날짜 설정
  useEffect(() => {
    setFilters((prevFilters) => ({
      ...prevFilters,
      ...currentYearRange,
    }));
  }, [currentYearRange]);

  // searchTypes 배열 변환 메모이제이션
  const searchTypeArray = useMemo(() => {
    return Object.keys(filters.searchTypes).filter(
      (type) => filters.searchTypes[type]
    );
  }, [filters.searchTypes]);

  // 페이지네이션 페이지 배열 메모이제이션
  const paginationPages = useMemo(() => {
    return Array.from({ length: totalPages }, (_, index) => index + 1)
      .slice(
        (Math.ceil(currentPage / 10) - 1) * 10,
        Math.ceil(currentPage / 10) * 10
      );
  }, [totalPages, currentPage]);

  // 공지사항 목록 조회
  const fetchNotices = useCallback(async () => {
    try {
      setIsLoading(true);
      setErrorMessage("");
      setSuccessMessage("");
      
      const { searchQuery, startDate, endDate } = filters;
      
      const token = localStorage.getItem('token') || sessionStorage.getItem('token');
      const response = await axios.get("/api/tm-notice/list", {
        params: {
          page: currentPage,
          limit: ITEMS_PER_PAGE,
          searchQuery,
          searchTypes: searchTypeArray,
          startDate,
          endDate,
          sortBy: sortConfig.sortBy,
          sortOrder: sortConfig.sortOrder,
        },
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      // 백엔드 응답 구조에 따른 성공/실패 처리
      if (response.data.success) {
        const { noticeNotices, generalNotices, totalGeneralCount, generalPerPage, pagination } = response.data.data;
        setNoticeNotices(noticeNotices || []);
        setGeneralNotices(generalNotices || []);
        setTotalPages(pagination.totalPages || 1);
        setTotalGeneralCount(totalGeneralCount || 0);
        setGeneralPerPage(generalPerPage || 10);
        setSuccessMessage("");
      } else {
        setErrorMessage(response.data.msg || "데이터를 불러올 수 없습니다.");
      }
    } catch (error) {
      // 네트워크 에러 또는 예외 상황 처리
      const errorMessage = error.response?.data?.msg || "네트워크 오류가 발생했습니다.";
      setErrorMessage(errorMessage);
    } finally {
      setIsLoading(false);
    }
  }, [filters, currentPage, searchTypeArray, sortConfig]);

  // Effects (useEffect) - 초기 로딩, 페이지 변경 또는 정렬 변경 시 데이터 조회
  // 모든 필터는 검색 버튼 클릭 시에만 적용됨
  useEffect(() => {
    fetchNotices();
  }, [currentPage, sortConfig, fetchNotices]);

  // 컴포넌트 마운트 시 초기 데이터 로딩
  useEffect(() => {
    fetchNotices();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 이벤트 핸들러들
  // 페이지 변경 핸들러 (메모이제이션)
  const handlePageChange = useCallback((page) => {
    if (page >= 1 && page <= totalPages) {
      setCurrentPage(page);
    }
  }, [totalPages]);


  // 정렬 변경 핸들러 (메모이제이션)
  const handleSortChange = useCallback((sortBy) => {
    setSortConfig(prevConfig => {
      if (prevConfig.sortBy === sortBy) {
        if (prevConfig.sortOrder === 'asc') {
          return { sortBy, sortOrder: 'desc' };
        } else if (prevConfig.sortOrder === 'desc') {
          return { sortBy: '', sortOrder: 'desc' };
        }
      }
      return { sortBy, sortOrder: 'asc' };
    });
    setCurrentPage(1); // 정렬 변경 시 첫 페이지로
  }, []);

  // 필터 변경 핸들러 (메모이제이션)
  const handleFilterChange = useCallback((event) => {
    const { name, value, checked } = event.target;
    
    setFilters((prevFilters) => {
      if (name === "searchQuery") {
        return {
          ...prevFilters,
          searchQuery: value,
        };
      } else if (name in prevFilters.searchTypes) {
        return {
          ...prevFilters,
          searchTypes: {
            ...prevFilters.searchTypes,
            [name]: checked,
          },
        };
      } else {
        return {
          ...prevFilters,
          [name]: value,
        };
      }
    });
  }, []);

  // 검색 실행 핸들러 (메모이제이션)
  const handleSearchSubmit = useCallback((event) => {
    event.preventDefault();
    setCurrentPage(1);
    setErrorMessage("");
    fetchNotices(); // 검색 버튼 클릭 시에만 검색 실행
  }, [fetchNotices]);

  // 게시글 상세 페이지 이동 핸들러 (메모이제이션)
  const handleNoticeRowClick = useCallback((noticeId) => {
    navigate(`/tm/notice/${noticeId}`);
  }, [navigate]);

  // 새 게시글 작성 페이지 이동 핸들러 (메모이제이션)
  const handleCreateNewNotice = useCallback(() => {
    navigate(`/tm/notice/new`);
  }, [navigate]);



  return (
    <div className="notice-board-container container">
      <TitleBox mainmenu="TM" submenu="공지" />
      
      <SearchFilter
        filters={filters}
        onFilterChange={handleFilterChange}
        onSearchSubmit={handleSearchSubmit}
        onCreateNew={handleCreateNewNotice}
      />
      
      <NoticeTable
        noticeNotices={noticeNotices}
        generalNotices={generalNotices}
        totalGeneralCount={totalGeneralCount}
        generalPerPage={generalPerPage}
        currentPage={currentPage}
        errorMessage={errorMessage}
        successMessage={successMessage}
        isLoading={isLoading}
        onRowClick={handleNoticeRowClick}
        sortConfig={sortConfig}
        onSortChange={handleSortChange}
      />
      
      <Pagination
        currentPage={currentPage}
        totalPages={totalPages}
        paginationPages={paginationPages}
        onPageChange={handlePageChange}
      />
    </div>
  );
};

export default NoticeBoard;
