import React from "react";
import CustomDropdown from "../CustomDropdown";
import EditableDropdown from "../EditableDropdown/EditableDropdown";
import AdTitlePreview from "../AdTitlePreview/AdTitlePreview";
import "./CodeForm.css";

const CodeForm = ({
  formData,
  hospitals,
  events,
  companies,
  options,
  isLoading,
  onFormChange,
  onDropdownChange,
  onOptionsChange,
  onAdTitleChange,
  onSubmit,
  eventResetKey,
}) => {
  const selectedMediaLabel = React.useMemo(() => {
    const found = companies.find(
      (c) => String(c.value) === String(formData.advertising_company_id)
    );
    return found ? found.label : "";
  }, [companies, formData.advertising_company_id]);

  const selectedCreatorLabel = React.useMemo(() => {
    const found = (options.creator || []).find(
      (c) => String(c.value) === String(formData.creator)
    );
    if (!found) return "";
    const match = found.label.match(/\(([^)]+)\)$/);
    return match ? match[1] : found.label;
  }, [options.creator, formData.creator]);

  const selectedRegionLabel = React.useMemo(() => {
    const found = (options.region || []).find(
      (r) => String(r.value) === String(formData.region)
    );
    return found ? found.label : "";
  }, [options.region, formData.region]);

  // 이벤트명 멀티셀렉트 key: eventResetKey 카운터가 증가할 때마다 remount하여
  // CustomDropdown 내부의 checkedOptions 상태를 완전히 초기화한다.
  const eventDropdownKey = `event-${eventResetKey ?? 0}`;

  return (
    <div className="code-form">
      <div className="code-form-card">
      <div className="code-form-row code-form-row-all">
        <div className="code-form-group required">
          <label className="code-form-label">
            병원명 <span className="required-mark">*</span>
          </label>
          <div className="code-form-input-wrap">
            <CustomDropdown
              key={`hospital-${formData.hospital_name_id ?? "__empty__"}`}
              options={hospitals}
              selectedValue={formData.hospital_name_id}
              onChange={(value) => onDropdownChange("hospital_name_id", value)}
              bigDrop={1}
              search={1}
              favoriteKey="hospital"
            />
          </div>
        </div>

        <div className="code-form-group required">
          <label className="code-form-label">
            매체 <span className="required-mark">*</span>
          </label>
          <div className="code-form-input-wrap">
            <CustomDropdown
              key={`company-${formData.advertising_company_id ?? "__empty__"}`}
              options={companies}
              selectedValue={formData.advertising_company_id}
              onChange={(value) => onDropdownChange("advertising_company_id", value)}
              bigDrop={1}
              search={1}
              favoriteKey="company"
            />
          </div>
        </div>

        <div className="code-form-group required">
          <label className="code-form-label">
            랜딩번호 <span className="required-mark">*</span>
          </label>
          <div className="code-form-input-wrap">
            <input
              type="text"
              name="ad_number"
              value={formData.ad_number}
              onChange={onFormChange}
              placeholder="랜딩번호"
              className="code-form-input"
            />
          </div>
        </div>

        <div className="code-form-group required">
          <label className="code-form-label">
            이벤트명 <span className="required-mark">*</span>
          </label>
          <div className="code-form-input-wrap">
            <CustomDropdown
              key={eventDropdownKey}
              options={events}
              selectedValue={formData.event_name_id}
              onChange={(value) => onDropdownChange("event_name_id", value)}
              bigDrop={1}
              search={1}
              optionChecked={true}
              ischeckedopen={true}
              favoriteKey="event"
            />
          </div>
        </div>

        <div className="code-form-group required">
          <label className="code-form-label">
            마케터 <span className="required-mark">*</span>
          </label>
          <div className="code-form-input-wrap">
            <CustomDropdown
              options={options.marketer || []}
              selectedValue={formData.marketer}
              onChange={(value) => onDropdownChange("marketer", value)}
              bigDrop={1}
              favoriteKey="marketer"
            />
          </div>
        </div>

        <div className="code-form-group required">
          <label className="code-form-label">
            도메인 <span className="required-mark">*</span>
          </label>
          <div className="code-form-input-wrap">
            <EditableDropdown
              options={options.domain || []}
              selectedValue={formData.domain}
              onChange={(value) => onDropdownChange("domain", value)}
              type="domain"
              placeholder="도메인 선택"
              onOptionsChange={(updated) => onOptionsChange("domain", updated)}
              favoriteKey="domain"
            />
          </div>
        </div>

        <div className="code-form-group">
          <label className="code-form-label">지역</label>
          <div className="code-form-input-wrap">
            <EditableDropdown
              options={options.region || []}
              selectedValue={formData.region}
              onChange={(value) => onDropdownChange("region", value)}
              type="region"
              placeholder="지역 선택"
              onOptionsChange={(updated) => onOptionsChange("region", updated)}
              favoriteKey="region"
            />
          </div>
        </div>

        <div className="code-form-group">
          <label className="code-form-label">콘텐츠타입</label>
          <div className="code-form-input-wrap">
            <EditableDropdown
              options={options.content_type || []}
              selectedValue={formData.content_type}
              onChange={(value) => onDropdownChange("content_type", value)}
              type="content_type"
              placeholder="콘텐츠타입 선택"
              onOptionsChange={(updated) => onOptionsChange("content_type", updated)}
            />
          </div>
        </div>

        <div className="code-form-group">
          <label className="code-form-label">특이사항</label>
          <div className="code-form-input-wrap">
            <input
              type="text"
              name="notes"
              value={formData.notes}
              onChange={onFormChange}
              placeholder="특이사항"
              className="code-form-input"
            />
          </div>
        </div>

        <div className="code-form-group">
          <label className="code-form-label">제작자</label>
          <div className="code-form-input-wrap">
            <CustomDropdown
              options={options.creator || []}
              selectedValue={formData.creator}
              onChange={(value) => onDropdownChange("creator", value)}
              bigDrop={1}
              favoriteKey="creator"
            />
          </div>
        </div>

        <div className="code-form-group">
          <label className="code-form-label">시안소스링크</label>
          <div className="code-form-input-wrap">
            <input
              type="text"
              name="source_link"
              value={formData.source_link}
              onChange={onFormChange}
              placeholder="시안소스링크"
              className="code-form-input"
            />
          </div>
        </div>
      </div>

      <AdTitlePreview
        adNumber={formData.ad_number}
        mediaName={selectedMediaLabel}
        notes={formData.notes}
        creatorName={selectedCreatorLabel}
        regionName={selectedRegionLabel}
        onTitleChange={onAdTitleChange}
      />
      <div className="code-form-actions">
        <button
          className="code-generator-btn"
          type="button"
          onClick={onSubmit}
          disabled={isLoading}
        >
          {isLoading ? "처리 중..." : "코드 생성하기"}
        </button>
      </div>
      </div>
    </div>
  );
};

export default React.memo(CodeForm);
