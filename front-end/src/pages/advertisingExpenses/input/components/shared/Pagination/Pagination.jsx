import React, { useCallback, useMemo } from "react";
import "./Pagination.css";

function Pagination({ currentPage, totalPages, onPageChange }) {
  // 페이지 번호 배열 생성 (현재 페이지 기준으로 10개씩) - useMemo로 최적화
  const pageNumbers = useMemo(() => {
    const numbers = [];
    const startPage = Math.floor((currentPage - 1) / 10) * 10 + 1;
    const endPage = Math.min(startPage + 9, totalPages);
    
    for (let i = startPage; i <= endPage; i++) {
      numbers.push(i);
    }
    
    return numbers;
  }, [currentPage, totalPages]);
  
  // 다음 10페이지 그룹 존재 여부 - useMemo로 최적화
  const hasNextGroup = useMemo(() => {
    return Math.ceil(currentPage / 10) * 10 < totalPages;
  }, [currentPage, totalPages]);
  
  // 페이지 변경 핸들러들 - useCallback으로 최적화
  const handleFirstPage = useCallback(() => {
    onPageChange(1);
  }, [onPageChange]);
  
  const handlePrevPage = useCallback(() => {
    onPageChange(currentPage - 1);
  }, [onPageChange, currentPage]);
  
  const handleNextPage = useCallback(() => {
    onPageChange(currentPage + 1);
  }, [onPageChange, currentPage]);
  
  const handleLastPage = useCallback(() => {
    onPageChange(totalPages);
  }, [onPageChange, totalPages]);
  
  const handleNextGroup = useCallback(() => {
    onPageChange(Math.ceil(currentPage / 10) * 10 + 1);
  }, [onPageChange, currentPage]);

  return (
    <div className="pagination">
      {/* 첫 페이지 */}
      <button 
        onClick={handleFirstPage}
        disabled={currentPage === 1}
        className="pagination-btn pagination-btn-icon"
      >
        «
      </button>
      
      {/* 이전 페이지 */}
      <button
        onClick={handlePrevPage}
        disabled={currentPage === 1}
        className="pagination-btn pagination-btn-icon"
      >
        ‹
      </button>
      
      {/* 페이지 번호들 */}
      {pageNumbers.map((page) => (
        <button
          key={page}
          onClick={() => onPageChange(page)}
          className={`pagination-btn pagination-btn-number ${page === currentPage ? "pagination-btn-active" : ""}`}
        >
          {page}
        </button>
      ))}
      
      {/* 다음 10페이지 그룹 */}
      {hasNextGroup && (
        <button 
          onClick={handleNextGroup}
          className="pagination-btn pagination-btn-number"
        >
          ...
        </button>
      )}
      
      {/* 다음 페이지 */}
      <button
        onClick={handleNextPage}
        disabled={currentPage === totalPages}
        className="pagination-btn pagination-btn-icon"
      >
        ›
      </button>
      
      {/* 마지막 페이지 */}
      <button 
        onClick={handleLastPage}
        disabled={currentPage === totalPages}
        className="pagination-btn pagination-btn-icon"
      >
        »
      </button>
    </div>
  );
}

export default React.memo(Pagination);