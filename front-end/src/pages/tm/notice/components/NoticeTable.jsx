import React, { useState, useMemo, useCallback } from "react";
import "./NoticeTable.css";

const NoticeTable = ({
  noticeNotices,
  generalNotices,
  totalGeneralCount,
  generalPerPage,
  currentPage,
  errorMessage,
  successMessage,
  isLoading,
  onRowClick,
  sortConfig,
  onSortChange
}) => {
  // 정렬 핸들러
  const handleSort = useCallback((key) => {
    onSortChange(key);
  }, [onSortChange]);

  // 정렬 아이콘 렌더링
  const getSortIcons = useMemo(() => (columnKey) => {
    const isActive = sortConfig.sortBy === columnKey;
    const isAscActive = isActive && sortConfig.sortOrder === 'asc';
    const isDescActive = isActive && sortConfig.sortOrder === 'desc';

    return (
      <div className="sort-arrows">
        <div
          className={`sort-arrow sort-arrow-up ${isAscActive ? 'active' : ''}`}
          style={{
            color: isAscActive ? '#ffffff' : 'rgba(255, 255, 255, 0.5)',
            opacity: isAscActive ? 1 : 0.5
          }}
        >
          ▲
        </div>
        <div
          className={`sort-arrow sort-arrow-down ${isDescActive ? 'active' : ''}`}
          style={{
            color: isDescActive ? '#ffffff' : 'rgba(255, 255, 255, 0.5)',
            opacity: isDescActive ? 1 : 0.5
          }}
        >
          ▼
        </div>
      </div>
    );
  }, [sortConfig]);

  // 백엔드에서 정렬된 데이터를 그대로 사용
  const sortedNotices = useMemo(() => {
    return {
      sortedNoticeNotices: noticeNotices, // 공지는 항상 최신순 고정
      sortedGeneralNotices: generalNotices // 일반글은 백엔드에서 정렬된 상태
    };
  }, [noticeNotices, generalNotices]);

  return (
    <table className="notice-table">
      <thead>
        <tr>
          <th>No</th>
          <th>
            <div className="sortable-header" onClick={() => handleSort('title')}>
              <span>제목</span>
              {getSortIcons('title')}
            </div>
          </th>
          <th>
            <div className="sortable-header" onClick={() => handleSort('author')}>
              <span>작성자</span>
              {getSortIcons('author')}
            </div>
          </th>
          <th>
            <div className="sortable-header" onClick={() => handleSort('created_at')}>
              <span>작성일</span>
              {getSortIcons('created_at')}
            </div>
          </th>
          <th>
            <div className="sortable-header" onClick={() => handleSort('updated_at')}>
              <span>수정일</span>
              {getSortIcons('updated_at')}
            </div>
          </th>
        </tr>
      </thead>
      <tbody>
        {/* 로딩 중 표시 */}
        {isLoading && (
          <tr>
            <td colSpan="5" style={{ padding: '40px', color: '#666' }}>
              로딩 중...
            </td>
          </tr>
        )}

        {/* 에러 메시지 표시 */}
        {!isLoading && errorMessage && (
          <tr>
            <td colSpan="5" style={{ color: 'red', padding: '20px' }}>
              {errorMessage}
            </td>
          </tr>
        )}

        {/* 성공 메시지 표시 (선택적) */}
        {!isLoading && successMessage && !errorMessage && (
          <tr>
            <td colSpan="5" style={{ color: 'green', padding: '10px', fontSize: '12px' }}>
              {successMessage}
            </td>
          </tr>
        )}

        {/* 공지사항 목록 렌더링 */}
        {!isLoading && !errorMessage && sortedNotices.sortedNoticeNotices.length > 0 && (
          <>
            {sortedNotices.sortedNoticeNotices.map((notice) => (
              <tr
                key={notice.id}
                className="notice-tr"
                onClick={() => onRowClick(notice.id)}
              >
                <td>
                  <img src="/images/notice/notice_icon.png" alt="공지사항" />
                </td>
                <td className="notice-title">{notice.title || "제목 없음"}</td>
                <td>{notice.user?.name || "작성자 미상"}</td>
                <td>
                  {notice.created_at ? new Date(notice.created_at).toISOString().split("T")[0] : "-"}
                </td>
                <td>
                  {notice.updated_at ? new Date(notice.updated_at).toISOString().split("T")[0] : "-"}
                </td>
              </tr>
            ))}
          </>
        )}

        {/* 일반 게시글 목록 렌더링 */}
        {!isLoading && !errorMessage && sortedNotices.sortedGeneralNotices.length > 0 && (
          sortedNotices.sortedGeneralNotices.map((notice, index) => {
            const displayNumber = totalGeneralCount - ((currentPage - 1) * generalPerPage) - index;
            return (
              <tr
                key={notice.id}
                className="general-tr"
                onClick={() => onRowClick(notice.id)}
              >
                <td>{displayNumber}</td>
                <td className="notice-title">{notice.title || "제목 없음"}</td>
                <td>{notice.user?.name || "작성자 미상"}</td>
                <td>
                  {notice.created_at ? new Date(notice.created_at).toISOString().split("T")[0] : "-"}
                </td>
                <td>
                  {notice.updated_at ? new Date(notice.updated_at).toISOString().split("T")[0] : "-"}
                </td>
              </tr>
            );
          })
        )}

        {/* 데이터 없음 표시 */}
        {!isLoading && !errorMessage && sortedNotices.sortedNoticeNotices.length === 0 && sortedNotices.sortedGeneralNotices.length === 0 && (
          <tr>
            <td colSpan="5">등록된 게시글이 없습니다.</td>
          </tr>
        )}
      </tbody>
    </table>
  );
};

export default NoticeTable;