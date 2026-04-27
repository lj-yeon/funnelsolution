// 1. React 및 React 내장 훅 (가장 먼저 로드)
import React, { useCallback, useMemo, useState, useEffect } from "react";
import axios from "axios";

// 4. 내부 컴포넌트 (상위 → 하위 순서)
import SearchFieldDropdown from "./SearchFieldDropdown";
import SearchValueDropdown from "./SearchValueDropdown";
import SearchInputContainer from "./SearchInputContainer";

// 5. CSS 파일 (마지막에 로드하여 스타일 적용)
import "./Search.css";

/**
 * Search 컴포넌트
 * 
 * WorkStatus 페이지의 검색 기능을 제공하는 컴포넌트입니다.
 * 검색 필드 선택과 키워드 입력을 통해 데이터를 필터링할 수 있습니다.
 * 
 * @param {string} searchField - 현재 선택된 검색 필드
 * @param {function} setSearchField - 검색 필드 변경 함수
 * @param {string} searchKeyword - 검색 키워드
 * @param {function} setSearchKeyword - 검색 키워드 변경 함수
 * @param {object} searchDateTime - 검색 날짜/시간
 * @param {function} setSearchDateTime - 검색 날짜/시간 변경 함수
 * @param {object} searchDateRange - 검색 날짜 범위
 * @param {function} setSearchDateRange - 검색 날짜 범위 변경 함수
 * @param {array} searchList - 검색 필드 옵션 목록
 * @param {function} handleSearch - 검색 실행 함수
 * @param {array} advertisingCompanyList - 매체 목록
 */

const Search = ({
  searchField,
  setSearchField,
  searchKeyword,
  setSearchKeyword,
  searchDateTime,
  setSearchDateTime,
  searchDateRange,
  setSearchDateRange,
  searchList,
  handleSearch,
  setHasActiveSearch,
}) => {
  // 매체 목록 상태를 내부에서 관리
  const [advertisingCompanyList, setAdvertisingCompanyList] = useState([]);

  // 매체 목록 가져오기 함수
  const fetchAdvertisingCompanies = useCallback(async () => {
    if (advertisingCompanyList.length > 0) return;

    try {
      const token = localStorage.getItem("token");
      const response = await axios.get(
        "/api/tm-workstatus/filter/advertising-companies",
        {
          headers: { Authorization: `Bearer ${token}` },
        }
      );

      if (response.data.success) {
        const formattedOptions = response.data.data.map((company) => ({
          id: company.id,
          name: company.name || "null",
        }));
        setAdvertisingCompanyList(formattedOptions);
      } else {
        console.error("매체 목록 로드 실패:", response.data.msg);
      }
    } catch (error) {
      console.error("매체 목록 불러오기 실패:", error.response?.data?.msg || error.message);
    }
  }, [advertisingCompanyList.length]);

  // searchField가 매체로 변경될 때 매체 목록 가져오기
  useEffect(() => {
    if (searchField === "advertising_company_name") {
      fetchAdvertisingCompanies();
    }
  }, [searchField, fetchAdvertisingCompanies]);

  // 현재 선택된 검색 필드 정보 메모이제이션
  const currentSearchField = useMemo(() => {
    return searchList.find(item => item.id === searchField);
  }, [searchList, searchField]);

  // 검색 관련 상태 메모이제이션
  const searchConfig = useMemo(() => ({
    showOptionDropdown: currentSearchField?.type === "select",
    searchInputType: currentSearchField?.type || null,
  }), [currentSearchField?.type]);

  // 드롭다운 값 변경 핸들러
  const handleDropdownChange = useCallback((value) => {
    setSearchKeyword(value);
  }, [setSearchKeyword]);

  return (
    <div className="searchBox">
      {/* 검색어 선택 */}
      <SearchFieldDropdown
        searchField={searchField}
        setSearchField={setSearchField}
        searchList={searchList}
      />

      {/* 옵션 선택 (조건부 표시) */}
      {searchConfig.showOptionDropdown && (
        <SearchValueDropdown
          searchField={searchField}
          searchKeyword={searchKeyword}
          handleDropdownChange={handleDropdownChange}
          handleSearch={handleSearch}
          setHasActiveSearch={setHasActiveSearch}
          advertisingCompanyList={advertisingCompanyList}
        />
      )}

      {/* 검색 입력 - 드롭다운 선택 시에는 숨김 */}
      {!searchConfig.showOptionDropdown && (
        <SearchInputContainer
          searchField={searchField}
          searchInputType={searchConfig.searchInputType}
          searchKeyword={searchKeyword}
          setSearchKeyword={setSearchKeyword}
          setSearchDateTime={setSearchDateTime}
          searchDateRange={searchDateRange}
          setSearchDateRange={setSearchDateRange}
          handleSearch={handleSearch}
        />
      )}

    </div>
  );
};

export default Search;
