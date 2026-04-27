// 미매핑 광고 데이터 목록 컴포넌트
// 최근 7일간 매핑되지 않은 광고 데이터를 테이블로 표시합니다.

import React, { useEffect, useState } from "react";
import axios from "axios";
import "./AdUnmappedList.css";

const LIMIT = 10;

const AdUnmappedList = () => {
  const [items, setItems] = useState([]);
  const [total, setTotal] = useState(0);
  const [isLoading, setIsLoading] = useState(false);
  const [searchInput, setSearchInput] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [page, setPage] = useState(1);

  useEffect(() => {
    const fetchUnmapped = async () => {
      setIsLoading(true);
      try {
        const token = localStorage.getItem("token");
        const response = await axios.get("/api/ad-sync/unmapped", {
          params: { search: searchQuery, page, limit: LIMIT },
          headers: {
            Authorization: `Bearer ${token}`,
          },
        });

        if (response.data.success) {
          setItems(response.data.data.items);
          setTotal(response.data.data.total);
        }
      } catch (error) {
        console.error("미매핑 광고 데이터 조회 오류:", error);
      } finally {
        setIsLoading(false);
      }
    };

    fetchUnmapped();
  }, [searchQuery, page]);

  const handleKeyDown = (e) => {
    if (e.key === "Enter") {
      setPage(1);
      setSearchQuery(searchInput);
    }
  };

  const totalPages = Math.ceil(total / LIMIT);
  const pageGroup = Math.ceil(page / 5);
  const groupStart = (pageGroup - 1) * 5 + 1;
  const groupEnd = Math.min(pageGroup * 5, totalPages);

  return (
    <div className="unmapped-container">
      <div className="unmapped-header">
        <p className="unmapped-title">미매핑 광고 데이터 (최근 7일)</p>
        <p className="unmapped-count">총 {total}건</p>
      </div>

      <input
        className="unmapped-search"
        type="text"
        placeholder="광고제목 검색 (Enter로 검색)"
        value={searchInput}
        onChange={(e) => setSearchInput(e.target.value)}
        onKeyDown={handleKeyDown}
      />

      {isLoading ? (
        <p className="unmapped-empty">로딩 중...</p>
      ) : items.length === 0 ? (
        <p className="unmapped-empty">미매핑 데이터가 없습니다</p>
      ) : (
        <table className="unmapped-table">
          <thead>
            <tr>
              <th>광고제목</th>
              <th>광고비</th>
              <th>소진일자</th>
            </tr>
          </thead>
          <tbody>
            {items.map((item, index) => (
              <tr key={index}>
                <td title={item.ad_code}>{item.ad_code}</td>
                <td title={`${Number(item.spend).toLocaleString()}원`}>{Number(item.spend).toLocaleString()}원</td>
                <td title={item.date}>{item.date}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      {totalPages > 1 && (
        <div className="unmapped-pagination">
          <button onClick={() => setPage(groupStart - 10)} disabled={pageGroup === 1}>&laquo;</button>
          <button onClick={() => setPage((p) => p - 1)} disabled={page === 1}>&lt;</button>
          {Array.from({ length: groupEnd - groupStart + 1 }, (_, i) => groupStart + i).map((p) => (
            <button key={p} className={p === page ? "active" : ""} onClick={() => setPage(p)}>{p}</button>
          ))}
          <button onClick={() => setPage((p) => p + 1)} disabled={page === totalPages}>&gt;</button>
          <button onClick={() => setPage(groupEnd + 1)} disabled={groupEnd >= totalPages}>&raquo;</button>
        </div>
      )}
    </div>
  );
};

export default React.memo(AdUnmappedList);
