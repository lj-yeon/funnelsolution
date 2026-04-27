// 1. React 및 React 내장 훅 (가장 먼저 로드)
import React, { useCallback } from "react";

/**
 * SearchInputContainer 컴포넌트
 *
 * 검색 입력 영역을 담당하는 컴포넌트입니다.
 * 성능 최적화를 위해 React.memo와 사용자 정의 비교 함수를 사용합니다.
 *
 * @param {string} searchField - 검색 필드 (phone, name 등)
 * @param {string} searchInputType - 검색 입력 타입 (text, datetime, daterange)
 * @param {string} searchKeyword - 검색 키워드
 * @param {function} setSearchKeyword - 검색 키워드 변경 함수
 * @param {function} setSearchDateTime - 검색 날짜/시간 변경 함수
 * @param {object} searchDateRange - 검색 날짜 범위
 * @param {function} setSearchDateRange - 검색 날짜 범위 변경 함수
 * @param {function} handleSearch - 검색 실행 함수
 */
const SearchInputContainer = React.memo(({
  searchField,
  searchInputType,
  searchKeyword,
  setSearchKeyword,
  setSearchDateTime,
  searchDateRange,
  setSearchDateRange,
  handleSearch,
}) => {
  // 검색 키워드 변경 핸들러 메모이제이션
  const handleKeywordChange = useCallback((e) => {
    setSearchKeyword(e.target.value);
  }, [setSearchKeyword]);

  // 전화번호 입력 핸들러 (숫자만 허용)
  const handlePhoneChange = useCallback((e) => {
    setSearchKeyword(e.target.value.replace(/[^0-9]/g, ''));
  }, [setSearchKeyword]);

  // 날짜 변경 핸들러
  const handleDateChange = useCallback((e) => {
    const dateValue = e.target.value;
    setSearchDateTime(dateValue ? new Date(dateValue) : null);
    setSearchKeyword(dateValue);
  }, [setSearchDateTime, setSearchKeyword]);

  // 날짜 범위 변경 핸들러 메모이제이션
  const handleDateRangeChange = useCallback((field, value) => {
    setSearchDateRange(prev => ({
      ...prev,
      [field]: value
    }));
  }, [setSearchDateRange]);

  // 검색 실행 핸들러 메모이제이션
  const handleSearchClick = useCallback((e) => {
    e.preventDefault();
    e.stopPropagation();
    handleSearch();
  }, [handleSearch]);

  return (
    <div className="input-container">
      {/* 텍스트 입력 */}
      {searchInputType === "text" && (
        <input
          type={searchField === "phone_or_reserver" ? "tel" : "text"}
          value={searchKeyword}
          onChange={searchField === "phone_or_reserver" ? handlePhoneChange : handleKeywordChange}
          placeholder="검색어 입력"
        />
      )}

      {/* 날짜 입력 */}
      {searchInputType === "datetime" && (
        <input
          type="date"
          value={searchKeyword}
          onChange={handleDateChange}
          placeholder="날짜 선택"
        />
      )}

      {/* 날짜 범위 입력 */}
      {searchInputType === "daterange" && (
        <>
          <input
            type="date"
            value={searchDateRange.startDate}
            onChange={(e) => handleDateRangeChange('startDate', e.target.value)}
            placeholder="시작날짜"
          />
          <span>~</span>
          <input
            type="date"
            value={searchDateRange.endDate}
            onChange={(e) => handleDateRangeChange('endDate', e.target.value)}
            placeholder="종료날짜"
          />
        </>
      )}

      {/* 검색 버튼 */}
      <button type="button" onClick={handleSearchClick}>검색</button>
    </div>
  );
}, (prevProps, nextProps) => {
  // 성능 최적화를 위한 사용자 정의 비교 함수
  return (
    prevProps.searchInputType === nextProps.searchInputType &&
    prevProps.searchKeyword === nextProps.searchKeyword &&
    prevProps.searchDateRange?.startDate === nextProps.searchDateRange?.startDate &&
    prevProps.searchDateRange?.endDate === nextProps.searchDateRange?.endDate
  );
});

export default SearchInputContainer;