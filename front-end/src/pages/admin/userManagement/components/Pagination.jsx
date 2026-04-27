import React from 'react';

const Pagination = ({
  currentPage,
  totalPages,
  totalItems,
  itemsPerPage,
  hasNextPage,
  hasPrevPage,
  onPageChange
}) => {
  return (
    <div>
      {/* 페이지네이션 */}
      <div className="pagination-modern">
        <button
          className="pagination-btn pagination-btn-icon"
          onClick={() => onPageChange(1)}
          disabled={!hasPrevPage}
        >
          &#171;
        </button>
        <button
          className="pagination-btn pagination-btn-icon"
          onClick={() => onPageChange(currentPage - 1)}
          disabled={!hasPrevPage}
        >
          &#8249;
        </button>
        {Array.from({ length: totalPages }, (_, index) => index + 1)
          .slice(
            (Math.ceil(currentPage / 10) - 1) * 10,
            Math.ceil(currentPage / 10) * 10
          )
          .map((page) => (
            <button
              key={page}
              onClick={() => onPageChange(page)}
              className={page === currentPage ? "pagination-btn pagination-btn-number pagination-btn-active" : "pagination-btn pagination-btn-number"}
            >
              {page}
            </button>
          ))}
        <button
          className="pagination-btn pagination-btn-icon"
          onClick={() => onPageChange(currentPage + 1)}
          disabled={!hasNextPage}
        >
          &#8250;
        </button>
        <button
          className="pagination-btn pagination-btn-icon"
          onClick={() => onPageChange(totalPages)}
          disabled={!hasNextPage}
        >
          &#187;
        </button>
      </div>
    </div>
  );
};

export default Pagination;