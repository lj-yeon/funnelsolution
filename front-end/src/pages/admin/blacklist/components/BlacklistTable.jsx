// 1. React 및 React 내장 훅 (가장 먼저 로드)
import React from "react";

// 2. 내부 컴포넌트
import AlertModal from "../../../../components/AlertModal";

// 3. CSS 파일 (마지막에 로드하여 스타일 적용)
import "./BlacklistTable.css";

const BlacklistTable = ({
  blacklist,
  selected_black,
  onCheckboxChange,
  onDelete,
  onConfirmDelete,
  onCancelDelete,
  currentPage,
  totalPages,
  onPageChange,
  showModal,
  activeTab,
}) => {
  const getColumnHeader = () => {
    switch (activeTab) {
      case "name":
        return "블랙 이름";
      case "phone":
        return "블랙 번호";
      case "ip":
        return "블랙 IP";
      default:
        return "블랙 이름";
    }
  };

  const getColumnValue = (black_item) => {
    switch (activeTab) {
      case "name":
        return black_item.name;
      case "phone":
        return black_item.phone;
      case "ip":
        return black_item.ip;
      default:
        return black_item.name;
    }
  };

  return (
    <div className="blacklist-table">
      <table className="data-table">
        <thead>
          <tr>
            <th style={{ width: "15%", textAlign: "center" }}>선택</th>
            <th style={{ width: "70%" }}>{getColumnHeader()}</th>
            <th style={{ width: "15%", textAlign: "center" }}>상태</th>
          </tr>
        </thead>
        <tbody>
          {blacklist &&
            blacklist.map((black_item) => (
              <tr
                key={black_item.id}
                className={selected_black === black_item.id ? "selected" : ""}
              >
                <td style={{ textAlign: "center" }}>
                  <input
                    type="checkbox"
                    checked={selected_black === black_item.id}
                    onChange={() => onCheckboxChange(black_item.id)}
                  />
                </td>
                <td>{getColumnValue(black_item)}</td>
                <td style={{ textAlign: "center" }}>
                  <button
                    className={`listSaveBTN ${
                      selected_black !== black_item.id ? "disabled" : ""
                    }`}
                    onClick={() => {
                      if (selected_black === black_item.id) {
                        onDelete();
                      }
                    }}
                    disabled={selected_black !== black_item.id}
                  >
                    <span>삭제</span>
                  </button>
                </td>
              </tr>
            ))}
        </tbody>
      </table>

      {/* AlertModal 컴포넌트 */}
      {showModal && (
        <AlertModal
          message="정말로 삭제하시겠습니까?"
          onConfirm={onConfirmDelete}
          onCancel={onCancelDelete}
        />
      )}

      {/* 페이지네이션 */}
      <div className="pagination">
        <button
          onClick={() => onPageChange(1)}
          disabled={currentPage === 1}
          className="pagination-btn pagination-btn-icon"
        >
          «
        </button>
        {/* 이전 페이지 */}
        <button
          onClick={() => onPageChange(currentPage - 1)}
          disabled={currentPage === 1}
          className="pagination-btn pagination-btn-icon"
        >
          ‹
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
              className={`pagination-btn pagination-btn-number ${
                page === currentPage ? "pagination-btn-active" : ""
              }`}
            >
              {page}
            </button>
          ))}
        <button
          onClick={() => onPageChange(currentPage + 10)}
          className="pagination-btn pagination-btn-number"
        >
          {"..."}
        </button>
        {/* 다음 페이지 */}
        <button
          onClick={() => onPageChange(currentPage + 1)}
          disabled={currentPage === totalPages}
          className="pagination-btn pagination-btn-icon"
        >
          ›
        </button>
        {/* 마지막 페이지 */}
        <button
          onClick={() => onPageChange(totalPages)}
          disabled={currentPage === totalPages}
          className="pagination-btn pagination-btn-icon"
        >
          »
        </button>
      </div>
    </div>
  );
};

export default BlacklistTable;
