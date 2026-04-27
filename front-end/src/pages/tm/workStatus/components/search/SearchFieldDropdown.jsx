// 1. React 및 React 내장 훅 (가장 먼저 로드)
import React from "react";

// 4. 내부 컴포넌트 (상위 → 하위 순서)
import Dropdown from "../common/Dropdown";

/**
 * SearchFieldDropdown 컴포넌트
 *
 * 검색 필드 선택 드롭다운을 담당하는 컴포넌트입니다.
 * React.memo와 사용자 정의 비교 함수로 성능 최적화되었습니다.
 *
 * @param {string} searchField - 현재 선택된 검색 필드
 * @param {function} setSearchField - 검색 필드 변경 함수
 * @param {array} searchList - 검색 필드 옵션 목록
 */
const SearchFieldDropdown = React.memo(({
  searchField,
  setSearchField,
  searchList,
}) => {
  return (
    <Dropdown
      label="searchField"
      selectedValue={searchField}
      setSelectedValue={setSearchField}
      dataList={searchList}
      placeholder="검색어 선택"
    />
  );
}, (prevProps, nextProps) => {
  // 성능 최적화를 위한 사용자 정의 비교 함수
  return (
    prevProps.searchList === nextProps.searchList &&
    prevProps.searchField === nextProps.searchField
  );
});

export default SearchFieldDropdown;