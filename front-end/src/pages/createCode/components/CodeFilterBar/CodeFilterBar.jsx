import React, { useCallback, useMemo } from "react";
import CustomDropdown from "../CustomDropdown";
import "./CodeFilterBar.css";

const safeOptions = (obj, key) => (obj && Array.isArray(obj[key]) ? obj[key] : []);

const CodeFilterBar = ({
  filters,
  onChange,
  onSearch,
  onReset,
  hospitals,
  advertisingCompanies,
  options,
  onDeleteClick,
}) => {
  const safeFilters = useMemo(() => filters || {}, [filters]);
  // [수정1] options || {} 는 렌더마다 새 객체 참조를 만들 수 있어 useMemo로 안정화
  const safeOpts = useMemo(() => options || {}, [options]);

  const handleInputChange = useCallback(
    (e) => {
      const { name, value } = e.target;
      onChange({ ...safeFilters, [name]: value });
    },
    [safeFilters, onChange]
  );

  const handleDropdownChange = useCallback(
    (name, value) => {
      onChange({ ...safeFilters, [name]: value });
    },
    [safeFilters, onChange]
  );

  const handleKeyDown = useCallback(
    (e) => {
      if (e.key === "Enter") onSearch();
    },
    [onSearch]
  );

  return (
    <div className="code-filter-bar">
      <div className="code-filter-row">
        <div className="code-filter-item">
          <label className="code-filter-label">병원명</label>
          <div className="code-filter-input-wrap">
            {/* [수정2] key={safeFilters.search_hospital_name_id || "__empty__"}:
                초기화 시 selectedValue가 ""로 바뀌어도 CustomDropdown 내부
                selectedOption state가 남는 버그를 key 변경으로 remount하여 해결 */}
            <CustomDropdown
              key={`hospital-${safeFilters.search_hospital_name_id || "__empty__"}`}
              options={hospitals || []}
              selectedValue={safeFilters.search_hospital_name_id || ""}
              onChange={(value) => handleDropdownChange("search_hospital_name_id", value)}
              bigDrop={1}
              search={1}
            />
          </div>
        </div>

        <div className="code-filter-item">
          <label className="code-filter-label">매체</label>
          <div className="code-filter-input-wrap">
            {/* [수정2] 동일한 이유로 key prop 추가 */}
            <CustomDropdown
              key={`company-${safeFilters.search_advertising_company_id || "__empty__"}`}
              options={advertisingCompanies || []}
              selectedValue={safeFilters.search_advertising_company_id || ""}
              onChange={(value) =>
                handleDropdownChange("search_advertising_company_id", value)
              }
              bigDrop={1}
              search={1}
            />
          </div>
        </div>

        <div className="code-filter-item">
          <label className="code-filter-label">지역</label>
          <div className="code-filter-input-wrap">
            <select
              name="search_region"
              value={safeFilters.search_region || ""}
              onChange={handleInputChange}
              className="code-filter-select"
            >
              <option value="">전체</option>
              {safeOptions(safeOpts, "region").map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="code-filter-item">
          <label className="code-filter-label">마케터</label>
          <div className="code-filter-input-wrap">
            <select
              name="search_marketer"
              value={safeFilters.search_marketer || ""}
              onChange={handleInputChange}
              className="code-filter-select"
            >
              <option value="">전체</option>
              {safeOptions(safeOpts, "marketer").map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="code-filter-item">
          <label className="code-filter-label">제작자</label>
          <div className="code-filter-input-wrap">
            <select
              name="search_creator"
              value={safeFilters.search_creator || ""}
              onChange={handleInputChange}
              className="code-filter-select"
            >
              <option value="">전체</option>
              {safeOptions(safeOpts, "creator").map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="code-filter-item">
          <label className="code-filter-label">도메인</label>
          <div className="code-filter-input-wrap">
            <select
              name="search_domain"
              value={safeFilters.search_domain || ""}
              onChange={handleInputChange}
              className="code-filter-select"
            >
              <option value="">전체</option>
              {safeOptions(safeOpts, "domain").map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="code-filter-item">
          <label className="code-filter-label">콘텐츠타입</label>
          <div className="code-filter-input-wrap">
            <select
              name="search_content_type"
              value={safeFilters.search_content_type || ""}
              onChange={handleInputChange}
              className="code-filter-select"
            >
              <option value="">전체</option>
              {safeOptions(safeOpts, "content_type").map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="code-filter-item">
          <label className="code-filter-label">광고제목</label>
          <div className="code-filter-input-wrap">
            <input
              type="text"
              name="search_title"
              value={safeFilters.search_title || ""}
              onChange={handleInputChange}
              onKeyDown={handleKeyDown}
              placeholder="광고제목 검색"
              className="code-filter-text-input"
            />
          </div>
        </div>

      </div>

      <div className="code-filter-actions">
        <button className="code-filter-search-btn" onClick={onSearch}>
          검색
        </button>
        <button className="code-filter-reset-btn" onClick={onReset}>
          초기화
        </button>
        <button className="code-filter-delete-btn" onClick={onDeleteClick}>
          삭제
        </button>
      </div>
    </div>
  );
};

export default React.memo(CodeFilterBar);
