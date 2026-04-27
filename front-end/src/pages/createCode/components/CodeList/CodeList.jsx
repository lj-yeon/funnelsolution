import React, { useRef, useState, useCallback, useEffect } from "react";
import ReactDOM from "react-dom";
import CustomDropdown from "../CustomDropdown";
import EditableDropdown from "../EditableDropdown/EditableDropdown";
import "./CodeList.css";


const isVideoUrl = (url) => /\.(mp4|mov|webm|avi|mkv)(\?|$)/i.test(url);

const SourceLinkPreview = React.memo(({ url, x, y, onMouseEnter, onMouseLeave }) => {
  const [mediaSrc, setMediaSrc] = useState(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!url) return;
    setMediaSrc(null);
    setFailed(false);

    if (!url.includes('amazonaws.com')) {
      setMediaSrc(url);
      return;
    }

    const token = localStorage.getItem('token');
    fetch(`/api/urlCode/presigned?url=${encodeURIComponent(url)}`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((r) => r.json())
      .then((data) => {
        if (data.success) setMediaSrc(data.data.presignedUrl);
        else setFailed(true);
      })
      .catch(() => setFailed(true));
  }, [url]);

  return ReactDOM.createPortal(
    <div
      style={{
        position: 'fixed',
        top: y,
        left: x,
        transform: 'translateX(-50%)',
        zIndex: 99999,
        pointerEvents: 'auto',
        background: '#fff',
        border: '1px solid #e2e8f0',
        borderRadius: '8px',
        boxShadow: '0 4px 16px rgba(0,0,0,0.18)',
        padding: '8px',
        minWidth: '160px',
        maxWidth: '240px',
      }}
      onMouseEnter={onMouseEnter}
      onMouseLeave={onMouseLeave}
    >
      {failed ? (
        <a
          href={url}
          target="_blank"
          rel="noreferrer"
          style={{
            display: 'block',
            fontSize: '11px',
            color: '#2563eb',
            wordBreak: 'break-all',
            textDecoration: 'underline',
            lineHeight: '1.5',
          }}
          onClick={(e) => e.stopPropagation()}
        >
          {url}
        </a>
      ) : mediaSrc ? (
        isVideoUrl(url) ? (
          <video
            src={mediaSrc}
            style={{ width: '100%', height: 'auto', display: 'block', borderRadius: '4px' }}
            muted autoPlay loop playsInline
          />
        ) : (
          <img
            src={mediaSrc}
            onError={() => setFailed(true)}
            alt="미리보기"
            style={{ width: '100%', height: 'auto', display: 'block', borderRadius: '4px' }}
          />
        )
      ) : (
        <div style={{ fontSize: '11px', color: '#9ca3af', padding: '8px', textAlign: 'center' }}>
          로딩 중...
        </div>
      )}
    </div>,
    document.body
  );
});

const LandingImagePreview = React.memo(({ adNumber, x, y }) => {
  const [idx, setIdx] = React.useState(0);

  if (!adNumber.startsWith('A')) return null;

  const attempts = ['1-1-9.jpg','1-1-9.png','1-1-9.gif','1-1-8.jpg','1-1-8.png','1-1-8.gif','1-1-7.jpg','1-1-7.png','1-1-7.gif','1-1-6.jpg','1-1-6.png','1-1-6.gif','1-1-5.jpg','1-1-5.png','1-1-5.gif','1-1-4.jpg','1-1-4.png','1-1-4.gif','1-1-3.jpg','1-1-3.png','1-1-3.gif','1-1-2.jpg','1-1-2.png','1-1-2.gif','1-1-1.jpg','1-1-1.png','1-1-1.gif','1-1.jpg','1-1.png','1-1.gif'].map(f => `https://smilevent-assets.s3.ap-northeast-2.amazonaws.com/landing-studio/${adNumber}/${f}`);

  if (idx >= attempts.length) return null;

  return ReactDOM.createPortal(
    <div style={{
      position: 'fixed', top: y, left: x, transform: 'translateX(-50%)',
      zIndex: 99999, pointerEvents: 'none',
      background: '#fff', border: '1px solid #e2e8f0', borderRadius: '8px',
      boxShadow: '0 4px 16px rgba(0,0,0,0.18)', padding: '4px',
    }}>
      <img
        src={attempts[idx]}
        onError={() => setIdx(prev => prev + 1)}
        alt=""
        style={{ width: '120px', height: 'auto', display: 'block', borderRadius: '4px' }}
      />
    </div>,
    document.body
  );
});

const COLUMN_DEFS = [
  { key: 'url_code',      label: '랜딩코드',    defaultVisible: true  },
  { key: 'ad_number',     label: '랜딩번호',    defaultVisible: true  },
  { key: 'hospital',      label: '병원명',      defaultVisible: true  },
  { key: 'ad_title',      label: '광고제목',    defaultVisible: true  },
  { key: 'media',         label: '매체',        defaultVisible: true  },
  { key: 'event',         label: '이벤트명',    defaultVisible: true  },
  { key: 'region',        label: '지역',        defaultVisible: false },
  { key: 'marketer',      label: '마케터',      defaultVisible: true  },
  { key: 'creator',       label: '제작자',      defaultVisible: false },
  { key: 'domain',        label: '도메인',      defaultVisible: false },
  { key: 'content_type',  label: '콘텐츠타입',  defaultVisible: false },
  { key: 'notes',         label: '특이사항',    defaultVisible: false },
  { key: 'source_link',   label: '시안소스링크', defaultVisible: false },
];

const CodeList = ({
  codeList,
  editingId,
  onEditStart,
  onEditSave,
  onEditCancel,
  onCodeChange,
  onCopy,
  onCellCopy,
  copiedId,
  selectedRows,
  onCheckboxChange,
  hospitals,
  companies,
  events,
  options,
  onOptionsChange,
  currentPage,
  totalPages,
  paginationPages,
  onPageChange,
}) => {
  const [visibleColumns, setVisibleColumns] = useState(() => {
    try {
      const saved = localStorage.getItem('codeList_visibleColumns');
      if (saved) return new Set(JSON.parse(saved));
    } catch {}
    return new Set(COLUMN_DEFS.filter(c => c.defaultVisible).map(c => c.key));
  });
  const [colMenuOpen, setColMenuOpen] = useState(false);
  const colMenuRef = useRef(null);
  const hoverSourceTimerRef = useRef(null);
  const hideSourceTimerRef = useRef(null);
  const [hoveredSourceId, setHoveredSourceId] = useState(null);
  const [previewPos, setPreviewPos] = useState({ x: 0, y: 0 });
  const hoverLandingTimerRef = useRef(null);
  const [hoveredLandingId, setHoveredLandingId] = useState(null);
  const [landingPreviewPos, setLandingPreviewPos] = useState({ x: 0, y: 0 });

  useEffect(() => {
    const handleClick = (e) => {
      if (colMenuRef.current && !colMenuRef.current.contains(e.target)) {
        setColMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, []);

  const handleSourceLinkMouseEnter = useCallback((id, e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    setPreviewPos({
      x: rect.left + rect.width / 2,
      y: rect.bottom + 6,
    });
    clearTimeout(hideSourceTimerRef.current);
    hoverSourceTimerRef.current = setTimeout(() => setHoveredSourceId(id), 400);
  }, []);

  const handleSourceLinkMouseLeave = useCallback(() => {
    clearTimeout(hoverSourceTimerRef.current);
    setHoveredSourceId(null);
  }, []);

  const handlePreviewMouseEnter = useCallback(() => {
    clearTimeout(hideSourceTimerRef.current);
  }, []);

  const handlePreviewMouseLeave = useCallback(() => {
    setHoveredSourceId(null);
  }, []);

  const handleLandingMouseEnter = useCallback((id, e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    setLandingPreviewPos({ x: rect.left + rect.width / 2, y: rect.bottom + 6 });
    hoverLandingTimerRef.current = setTimeout(() => setHoveredLandingId(id), 400);
  }, []);

  const handleLandingMouseLeave = useCallback(() => {
    clearTimeout(hoverLandingTimerRef.current);
    setHoveredLandingId(null);
  }, []);

  const toggleColumn = useCallback((key) => {
    setVisibleColumns(prev => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      try {
        localStorage.setItem('codeList_visibleColumns', JSON.stringify([...next]));
      } catch {}
      return next;
    });
  }, []);

  return (
    <div className="code-list">
      <div className="code-list-toolbar">
        <div className="col-toggle-wrap" ref={colMenuRef}>
          <button className="col-toggle-btn" onClick={() => setColMenuOpen(v => !v)}>
            ⊞ 컬럼 설정
          </button>
          {colMenuOpen && (
            <div className="col-toggle-menu">
              {COLUMN_DEFS.map(col => (
                <label key={col.key} className="col-toggle-item">
                  <input
                    type="checkbox"
                    checked={visibleColumns.has(col.key)}
                    onChange={() => toggleColumn(col.key)}
                  />
                  {col.label}
                </label>
              ))}
            </div>
          )}
        </div>
      </div>
      <div className="code-list-table-wrap">
        <table className="code-table">
          <thead>
            <tr>
              <th style={{ minWidth: "40px", width: "40px" }}>선택</th>
              {visibleColumns.has('url_code') && <th style={{ minWidth: "90px" }}>랜딩코드</th>}
              {visibleColumns.has('ad_number') && <th style={{ minWidth: "80px" }}>랜딩번호</th>}
              {visibleColumns.has('hospital') && <th style={{ minWidth: "100px" }}>병원명</th>}
              {visibleColumns.has('ad_title') && <th style={{ minWidth: "160px" }}>광고제목</th>}
              {visibleColumns.has('media') && <th style={{ minWidth: "80px" }}>매체</th>}
              {visibleColumns.has('event') && <th style={{ minWidth: "90px" }}>이벤트명</th>}
              {visibleColumns.has('region') && <th style={{ minWidth: "70px" }}>지역</th>}
              {visibleColumns.has('marketer') && <th style={{ minWidth: "56px" }}>마케터</th>}
              {visibleColumns.has('creator') && <th style={{ minWidth: "56px" }}>제작자</th>}
              {visibleColumns.has('domain') && <th style={{ minWidth: "150px" }}>도메인</th>}
              {visibleColumns.has('content_type') && <th style={{ minWidth: "80px" }}>콘텐츠타입</th>}
              {visibleColumns.has('notes') && <th style={{ minWidth: "100px" }}>특이사항</th>}
              {visibleColumns.has('source_link') && <th style={{ minWidth: "120px" }}>시안소스링크</th>}
              <th style={{ minWidth: "50px", width: "50px" }}>복사</th>
              <th style={{ minWidth: "70px", width: "70px" }}>수정</th>
            </tr>
          </thead>
          <tbody>
            {codeList?.map((code) => (
              <tr
                key={code.id}
                className={selectedRows.includes(code.id) ? "selected" : ""}
                style={{
                  cursor: editingId !== code.id ? "pointer" : "default",
                  height: editingId === code.id ? "48px" : "40px",
                }}
                onClick={(e) => {
                  if (editingId === code.id) return;
                  if (e.target.closest('button, input, .dropdown, .editable-dropdown')) return;
                  onCopy(code);
                }}
              >
                <td>
                  <input
                    type="checkbox"
                    checked={selectedRows.includes(code.id)}
                    onChange={() => onCheckboxChange(code.id)}
                  />
                </td>

                {/* 랜딩코드 - 수정 불가 */}
                {visibleColumns.has('url_code') && <td>{code.url_code || ""}</td>}

                {/* 랜딩번호 */}
                {visibleColumns.has('ad_number') && (
                  <td
                    onMouseEnter={(e) => handleLandingMouseEnter(code.id, e)}
                    onMouseLeave={handleLandingMouseLeave}
                  >
                    <input
                      type="text"
                      value={code.ad_number || ""}
                      disabled={editingId !== code.id}
                      onChange={(e) => onCodeChange(code.id, "ad_number", e.target.value)}
                    />
                    {hoveredLandingId === code.id && code.ad_number && (
                      <LandingImagePreview adNumber={code.ad_number} x={landingPreviewPos.x} y={landingPreviewPos.y} />
                    )}
                  </td>
                )}

                {/* 병원명 */}
                {visibleColumns.has('hospital') && (
                  <td>
                    {editingId === code.id ? (
                      <CustomDropdown
                        options={hospitals}
                        selectedValue={code.hospital_name_id}
                        onChange={(value) => onCodeChange(code.id, "hospital_name_id", value)}
                        search={1}
                      />
                    ) : (
                      <button className="cell-copy-btn" onClick={() => onCellCopy(code.hospital_name)} title="클릭하여 복사">
                        {code.hospital_name || ""}
                      </button>
                    )}
                  </td>
                )}

                {/* 광고제목 */}
                {visibleColumns.has('ad_title') && (
                  <td>
                    {editingId === code.id ? (
                      <input
                        type="text"
                        value={code.ad_title || ""}
                        onChange={(e) => onCodeChange(code.id, "ad_title", e.target.value)}
                        style={{ width: "80%" }}
                      />
                    ) : (
                      <button className="cell-copy-btn cell-copy-btn-wide" onClick={() => onCellCopy(code.ad_title)} title="클릭하여 복사">
                        {code.ad_title || ""}
                      </button>
                    )}
                  </td>
                )}

                {/* 매체 */}
                {visibleColumns.has('media') && (
                  <td>
                    {editingId === code.id ? (
                      <CustomDropdown
                        options={companies}
                        selectedValue={code.advertising_company_id}
                        onChange={(value) => onCodeChange(code.id, "advertising_company_id", value)}
                        search={1}
                      />
                    ) : (
                      <button className="cell-copy-btn" onClick={() => onCellCopy(code.advertising_company_name)} title="클릭하여 복사">
                        {code.advertising_company_name || ""}
                      </button>
                    )}
                  </td>
                )}

                {/* 이벤트명 */}
                {visibleColumns.has('event') && (
                  <td>
                    <div className="event-name-cell">
                      {editingId === code.id ? (
                        <CustomDropdown
                          options={events}
                          selectedValue={
                            Array.isArray(code.event_name_id)
                              ? code.event_name_id
                              : code.event_name_id
                              ? code.event_name_id.split(",")
                              : []
                          }
                          onChange={(value) => onCodeChange(code.id, "event_name_id", value)}
                          search={1}
                          optionChecked={true}
                        />
                      ) : (
                        <button
                          className="cell-copy-btn cell-copy-btn-wide"
                          onClick={() => onCellCopy(Array.isArray(code.event_names) ? code.event_names.join(", ") : code.event_names)}
                          title="클릭하여 복사"
                        >
                          {Array.isArray(code.event_names) ? code.event_names.join(", ") : code.event_names || ""}
                        </button>
                      )}
                    </div>
                  </td>
                )}

                {/* 지역 */}
                {visibleColumns.has('region') && (
                  <td>
                    {editingId === code.id ? (
                      <EditableDropdown
                        options={options.region || []}
                        selectedValue={code.region}
                        onChange={(value) => onCodeChange(code.id, "region", value)}
                        type="region"
                        placeholder="선택"
                        onOptionsChange={(updated) => onOptionsChange("region", updated)}
                        readOnly
                      />
                    ) : (
                      <input
                        type="text"
                        value={
                          (options.region || []).find(
                            (o) => String(o.value) === String(code.region)
                          )?.label || code.region_name || ""
                        }
                        disabled
                        readOnly
                      />
                    )}
                  </td>
                )}

                {/* 마케터 */}
                {visibleColumns.has('marketer') && (
                  <td>
                    {editingId === code.id ? (
                      <CustomDropdown
                        options={options.marketer || []}
                        selectedValue={code.marketer}
                        onChange={(value) => onCodeChange(code.id, "marketer", value)}
                        bigDrop={1}
                        formatLabel={(label) => { const m = label.match(/\(([^)]+)\)$/); return m ? m[1] : label.charAt(0); }}
                      />
                    ) : (
                      <input
                        type="text"
                        value={(() => {
                          const found = (options.marketer || []).find(o => String(o.value) === String(code.marketer));
                          if (!found) return "";
                          const match = found.label.match(/\(([^)]+)\)$/);
                          return match ? match[1] : found.label;
                        })()}
                        disabled
                        readOnly
                      />
                    )}
                  </td>
                )}

                {/* 제작자 */}
                {visibleColumns.has('creator') && (
                  <td>
                    {editingId === code.id ? (
                      <CustomDropdown
                        options={options.creator || []}
                        selectedValue={code.creator}
                        onChange={(value) => onCodeChange(code.id, "creator", value)}
                        bigDrop={1}
                        formatLabel={(label) => { const m = label.match(/\(([^)]+)\)$/); return m ? m[1] : label.charAt(0); }}
                      />
                    ) : (
                      <input
                        type="text"
                        value={(() => {
                          const found = (options.creator || []).find(o => String(o.value) === String(code.creator));
                          if (!found) return "";
                          const match = found.label.match(/\(([^)]+)\)$/);
                          return match ? match[1] : found.label;
                        })()}
                        disabled
                        readOnly
                      />
                    )}
                  </td>
                )}

                {/* 도메인 */}
                {visibleColumns.has('domain') && (
                  <td>
                    {editingId === code.id ? (
                      <EditableDropdown
                        options={options.domain || []}
                        selectedValue={code.domain}
                        onChange={(value) => onCodeChange(code.id, "domain", value)}
                        type="domain"
                        placeholder="선택"
                        onOptionsChange={(updated) => onOptionsChange("domain", updated)}
                        readOnly
                      />
                    ) : (
                      <input
                        type="text"
                        value={
                          (options.domain || []).find(
                            (o) => String(o.value) === String(code.domain)
                          )?.label || code.domain_name || ""
                        }
                        disabled
                        readOnly
                      />
                    )}
                  </td>
                )}

                {/* 콘텐츠타입 */}
                {visibleColumns.has('content_type') && (
                  <td>
                    {editingId === code.id ? (
                      <EditableDropdown
                        options={options.content_type || []}
                        selectedValue={code.content_type}
                        onChange={(value) => onCodeChange(code.id, "content_type", value)}
                        type="content_type"
                        placeholder="선택"
                        onOptionsChange={(updated) =>
                          onOptionsChange("content_type", updated)
                        }
                        readOnly
                      />
                    ) : (
                      <input
                        type="text"
                        value={
                          (options.content_type || []).find(
                            (o) => String(o.value) === String(code.content_type)
                          )?.label || code.content_type_name || ""
                        }
                        disabled
                        readOnly
                      />
                    )}
                  </td>
                )}

                {/* 특이사항 */}
                {visibleColumns.has('notes') && (
                  <td>
                    <input
                      type="text"
                      value={code.notes || ""}
                      disabled={editingId !== code.id}
                      onChange={(e) => onCodeChange(code.id, "notes", e.target.value)}
                    />
                  </td>
                )}

                {/* 시안소스링크 */}
                {visibleColumns.has('source_link') && (
                  <td
                    style={{ maxWidth: "120px" }}
                    onMouseEnter={(e) => handleSourceLinkMouseEnter(code.id, e)}
                    onMouseLeave={handleSourceLinkMouseLeave}
                  >
                    {editingId === code.id ? (
                      <input
                        type="text"
                        value={code.source_link || ""}
                        onChange={(e) => onCodeChange(code.id, "source_link", e.target.value)}
                      />
                    ) : (
                      <button className="cell-copy-btn cell-copy-btn-wide" onClick={() => onCellCopy(code.source_link)}>
                        {code.source_link || ""}
                      </button>
                    )}
                    {hoveredSourceId === code.id && code.source_link && (
                      <SourceLinkPreview
                        url={code.source_link}
                        x={previewPos.x}
                        y={previewPos.y}
                        onMouseEnter={handlePreviewMouseEnter}
                        onMouseLeave={handlePreviewMouseLeave}
                      />
                    )}
                  </td>
                )}

                {/* 복사 */}
                <td>
                  <button
                    className="copy-btn"
                    onClick={() => onCopy(code)}
                    title="랜딩 URL 복사"
                  >
                    {copiedId === code.id ? (
                      "✓"
                    ) : (
                      <svg
                        width="14"
                        height="14"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect>
                        <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path>
                      </svg>
                    )}
                  </button>
                </td>

                {/* 수정/저장 */}
                <td>
                  {editingId === code.id ? (
                    <div className="code-list-edit-btns">
                      <button onClick={() => onEditSave(code.id)}>저장</button>
                      <button
                        className="cancel-btn"
                        onClick={() => onEditCancel()}
                      >
                        취소
                      </button>
                    </div>
                  ) : (
                    <button onClick={() => onEditStart(code.id)}>수정</button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* 페이지네이션 */}
      <div className="pagination-modern">
        <button
          className="pagination-btn pagination-btn-icon"
          onClick={() => onPageChange(1)}
          disabled={totalPages === 0 || currentPage === 1}
        >
          &#171;
        </button>
        <button
          className="pagination-btn pagination-btn-icon"
          onClick={() => onPageChange(currentPage - 1)}
          disabled={totalPages === 0 || currentPage === 1}
        >
          &#8249;
        </button>
        {paginationPages.map((page) => (
          <button
            key={page}
            onClick={() => onPageChange(page)}
            disabled={totalPages === 0}
            className={
              page === currentPage
                ? "pagination-btn pagination-btn-number pagination-btn-active"
                : "pagination-btn pagination-btn-number"
            }
          >
            {page}
          </button>
        ))}
        <button
          className="pagination-btn pagination-btn-icon"
          onClick={() => onPageChange(currentPage + 1)}
          disabled={totalPages === 0 || currentPage === totalPages}
        >
          &#8250;
        </button>
        <button
          className="pagination-btn pagination-btn-icon"
          onClick={() => onPageChange(totalPages)}
          disabled={totalPages === 0 || currentPage === totalPages}
        >
          &#187;
        </button>
      </div>
    </div>
  );
};

export default React.memo(CodeList);
