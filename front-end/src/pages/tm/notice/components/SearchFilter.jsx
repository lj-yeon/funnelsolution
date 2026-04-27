import React from "react";
import "./SearchFilter.css";

const SearchFilter = ({
  filters,
  onFilterChange,
  onSearchSubmit,
  onCreateNew
}) => {

  return (
    <div className="search-filter">
      <form onSubmit={onSearchSubmit}>
        <div className="search-box">
          <div className="search-type-box">
            <div className="search-types">
              <label>
                <input
                  type="checkbox"
                  name="title"
                  checked={filters.searchTypes.title}
                  onChange={onFilterChange}
                />
                제목
              </label>
              <label>
                <input
                  type="checkbox"
                  name="author"
                  checked={filters.searchTypes.author}
                  onChange={onFilterChange}
                />
                작성자
              </label>
              <label>
                <input
                  type="checkbox"
                  name="content"
                  checked={filters.searchTypes.content}
                  onChange={onFilterChange}
                />
                내용
              </label>
            </div>
          </div>
          <input
            type="text"
            name="searchQuery"
            className="searchText"
            value={filters.searchQuery}
            onChange={onFilterChange}
            placeholder="검색할 내용을 입력하세요."
          />
          <button className="submitBtn" type="submit">
            검색
          </button>
        </div>

        <div className="search-date">
          <span className="date-label">날짜</span>
          <input
            type="month"
            name="startDate"
            className="date-input"
            value={filters.startDate}
            onChange={onFilterChange}
          />
          <span className="date-separator">~</span>
          <input
            type="month"
            name="endDate"
            className="date-input"
            value={filters.endDate}
            onChange={onFilterChange}
          />
        </div>

      </form>

      <button className="newBtn" onClick={onCreateNew}>
        + 새글 작성
      </button>
    </div>
  );
};

export default SearchFilter;