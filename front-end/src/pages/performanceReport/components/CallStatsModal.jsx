import React, { useState, useEffect } from "react";
import ReactDOM from "react-dom";
import axios from "axios";
import * as XLSX from "xlsx";
import "./CallStatsModal.css";

const CallStatsModal = ({ isOpen, onClose, selectedHospital, startDate, endDate }) => {
  const [data, setData] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");
  const [activeTab, setActiveTab] = useState("byDate");
  const [currentPage, setCurrentPage] = useState(1);
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setCurrentPage(1);
      fetchCallStats(1);
    }
  }, [isOpen, selectedHospital, startDate, endDate]);

  // 로컬 시간 기준 날짜 포맷 (YYYY-MM-DD)
  const formatDateLocal = (date) => {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  };

  const fetchCallStats = async (page = currentPage) => {
    setIsLoading(true);
    setError("");
    try {
      const params = {
        ...(selectedHospital && { hospital_name_id: selectedHospital }),
        ...(startDate && { startDate: formatDateLocal(startDate) }),
        ...(endDate && { endDate: formatDateLocal(endDate) }),
        page,
        limit: 20,
      };
      const response = await axios.get("/api/report/call-stats", { params });

      if (response.data.success) {
        setData(response.data.data);
      } else {
        setError(response.data.msg || "데이터를 불러올 수 없습니다.");
      }
    } catch (err) {
      console.error("전화 클릭 통계 조회 실패:", err);
      setError("네트워크 오류가 발생했습니다.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleDelete = async (id, adTitle) => {
    if (!window.confirm(`"${adTitle}" 의 전화 클릭 통계를 삭제하시겠습니까?`)) {
      return;
    }

    setIsDeleting(true);
    try {
      const response = await axios.delete(`/api/urlcode/call-stats/${id}`);
      if (response.data.success) {
        alert("삭제되었습니다.");
        fetchCallStats(currentPage);
      } else {
        alert(response.data.msg || "삭제에 실패했습니다.");
      }
    } catch (err) {
      console.error("삭제 실패:", err);
      alert(err.response?.data?.msg || "삭제 중 오류가 발생했습니다.");
    } finally {
      setIsDeleting(false);
    }
  };

  const handlePageChange = (page) => {
    setCurrentPage(page);
    fetchCallStats(page);
  };

  // 시간대별 엑셀 다운로드
  const handleHourlyExcelDownload = async (groupBy) => {
    try {
      const params = {
        ...(selectedHospital && { hospital_name_id: selectedHospital }),
        ...(startDate && { startDate: formatDateLocal(startDate) }),
        ...(endDate && { endDate: formatDateLocal(endDate) }),
        groupBy,
      };

      const response = await axios.get("/api/report/call-stats/hourly", { params });

      if (!response.data.success || !response.data.data.length) {
        alert("다운로드할 데이터가 없습니다.");
        return;
      }

      let excelData;
      let fileName;

      if (groupBy === "media") {
        // 매체별 데이터 변환
        excelData = response.data.data.map((item) => {
          const row = { 매체: item.media };
          for (let i = 0; i < 24; i++) {
            row[`${i}시`] = item.hourly[i] || 0;
          }
          row["합계"] = item.total;
          return row;
        });
        fileName = `인콜_매체별_시간대통계_${formatDateLocal(startDate)}_${formatDateLocal(endDate)}.xlsx`;
      } else {
        // 코드별 데이터 변환
        excelData = response.data.data.map((item) => {
          const row = {
            코드: item.url_code,
            광고제목: item.ad_title,
            병원: item.hospital_name,
            매체: item.media,
            이벤트: item.event_name,
          };
          for (let i = 0; i < 24; i++) {
            row[`${i}시`] = item.hourly[i] || 0;
          }
          row["합계"] = item.total;
          return row;
        });
        fileName = `인콜_코드별_시간대통계_${formatDateLocal(startDate)}_${formatDateLocal(endDate)}.xlsx`;
      }

      // 엑셀 파일 생성
      const worksheet = XLSX.utils.json_to_sheet(excelData);
      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, worksheet, "시간대별통계");
      XLSX.writeFile(workbook, fileName);

    } catch (err) {
      console.error("엑셀 다운로드 실패:", err);
      alert("엑셀 다운로드 중 오류가 발생했습니다.");
    }
  };

  if (!isOpen) return null;

  const tabs = [
    { key: "byDate", label: "일별" },
    { key: "byMedia", label: "매체별" },
    { key: "byLandingNumber", label: "랜딩번호별" },
    { key: "byCode", label: "코드별" },
  ];

  const renderPagination = () => {
    if (!data?.byCodePagination || data.byCodePagination.totalPages <= 1) {
      return null;
    }

    const { totalPages, currentPage: page } = data.byCodePagination;
    const pages = [];
    const startPage = Math.max(1, page - 2);
    const endPage = Math.min(totalPages, page + 2);

    for (let i = startPage; i <= endPage; i++) {
      pages.push(i);
    }

    return (
      <div className="call-stats-pagination">
        <button
          className="pagination-btn"
          onClick={() => handlePageChange(1)}
          disabled={page === 1}
        >
          «
        </button>
        <button
          className="pagination-btn"
          onClick={() => handlePageChange(page - 1)}
          disabled={page === 1}
        >
          ‹
        </button>
        {pages.map((p) => (
          <button
            key={p}
            className={`pagination-btn ${p === page ? "active" : ""}`}
            onClick={() => handlePageChange(p)}
          >
            {p}
          </button>
        ))}
        <button
          className="pagination-btn"
          onClick={() => handlePageChange(page + 1)}
          disabled={page === totalPages}
        >
          ›
        </button>
        <button
          className="pagination-btn"
          onClick={() => handlePageChange(totalPages)}
          disabled={page === totalPages}
        >
          »
        </button>
      </div>
    );
  };

  const renderContent = () => {
    if (isLoading) {
      return <div className="call-stats-loading">로딩 중...</div>;
    }

    if (error) {
      return <div className="call-stats-error">{error}</div>;
    }

    if (!data) {
      return <div className="call-stats-empty">데이터가 없습니다.</div>;
    }

    switch (activeTab) {
      case "byDate":
        const maxCount = Math.max(...(data.byDate?.map(d => d.count) || [1]), 1);
        return (
          <div className="call-stats-chart-wrapper">
            {data.byDate && data.byDate.length > 0 ? (
              <div className="call-stats-bar-chart">
                {data.byDate.map((item, index) => {
                  const percentage = (item.count / maxCount) * 100;
                  const dateObj = new Date(item.date);
                  const formattedDate = `${dateObj.getMonth() + 1}/${dateObj.getDate()}`;
                  const dayNames = ['일', '월', '화', '수', '목', '금', '토'];
                  const dayOfWeek = dayNames[dateObj.getDay()];
                  return (
                    <div key={index} className="bar-chart-item">
                      <div className="bar-chart-label">
                        <span className="bar-date">{formattedDate}</span>
                        <span className="bar-day">({dayOfWeek})</span>
                      </div>
                      <div className="bar-chart-bar-container">
                        <div
                          className="bar-chart-bar"
                          style={{ width: `${percentage}%` }}
                        />
                        <span className="bar-chart-value">{item.count.toLocaleString()}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="call-stats-empty">일별 데이터가 없습니다.</div>
            )}
          </div>
        );

      case "byMedia":
        return (
          <>
            <div className="call-stats-excel-btn-wrapper">
              <button
                className="call-stats-excel-btn"
                onClick={() => handleHourlyExcelDownload("media")}
              >
                시간대별 엑셀 다운로드
              </button>
            </div>
            <div className="call-stats-table-wrapper">
              <table className="call-stats-table">
                <thead>
                  <tr>
                    <th>매체</th>
                    <th>클릭 수</th>
                  </tr>
                </thead>
                <tbody>
                  {data.byMedia.map((item, index) => (
                    <tr key={index}>
                      <td>{item.name}</td>
                      <td className="text-right">{item.count.toLocaleString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        );

      case "byLandingNumber":
        return (
          <div className="call-stats-table-wrapper">
            <table className="call-stats-table">
              <thead>
                <tr>
                  <th>랜딩번호</th>
                  <th>클릭 수</th>
                </tr>
              </thead>
              <tbody>
                {data.byLandingNumber.map((item, index) => (
                  <tr key={index}>
                    <td>{item.ad_number}</td>
                    <td className="text-right">{item.count.toLocaleString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        );

      case "byCode":
        return (
          <>
            <div className="call-stats-excel-btn-wrapper">
              <button
                className="call-stats-excel-btn"
                onClick={() => handleHourlyExcelDownload("code")}
              >
                시간대별 엑셀 다운로드
              </button>
            </div>
            <div className="call-stats-table-wrapper">
              <table className="call-stats-table">
                <thead>
                  <tr>
                    <th className="text-center">코드</th>
                    <th className="text-center">광고제목</th>
                    <th className="text-center">매체</th>
                    <th className="text-center">이벤트명</th>
                    <th className="text-center">클릭 수</th>
                    <th className="text-center">관리</th>
                  </tr>
                </thead>
                <tbody>
                  {data.byCode.map((item, index) => (
                    <tr key={index}>
                      <td className="text-center">{item.url_code}</td>
                      <td className="text-center">{item.ad_title}</td>
                      <td className="text-center">{item.media}</td>
                      <td className="text-center">{item.event_name}</td>
                      <td className="text-center">{item.count.toLocaleString()}</td>
                      <td className="text-center">
                        {item.ad_title?.includes("테스트") && (
                          <button
                            className="delete-btn"
                            onClick={() => handleDelete(item.id, item.ad_title)}
                            disabled={isDeleting}
                          >
                            삭제
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {renderPagination()}
          </>
        );

      default:
        return null;
    }
  };

  const modalContent = (
    <div className="call-stats-modal-overlay" onClick={onClose}>
      <div
        className="call-stats-modal"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="call-stats-modal-header">
          <h2>전화 클릭 통계</h2>
          {startDate && endDate && (
            <span className="call-stats-date-range">
              {startDate.toLocaleDateString('ko-KR')} ~ {endDate.toLocaleDateString('ko-KR')}
            </span>
          )}
          {data && (
            <span className="call-stats-total">
              전체: {data.total.toLocaleString()}건
            </span>
          )}
          <button className="call-stats-close-btn" onClick={onClose}>
            &times;
          </button>
        </div>

        <div className="call-stats-tabs">
          {tabs.map((tab) => (
            <button
              key={tab.key}
              className={`call-stats-tab ${activeTab === tab.key ? "active" : ""}`}
              onClick={() => setActiveTab(tab.key)}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="call-stats-content">
          {renderContent()}
        </div>
      </div>
    </div>
  );

  return ReactDOM.createPortal(modalContent, document.body);
};

export default CallStatsModal;
