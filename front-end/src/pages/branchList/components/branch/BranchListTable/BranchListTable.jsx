// 1. React 및 React 내장 훅 (가장 먼저 로드)
import React, { useRef, useMemo, useCallback, useState, useEffect } from "react";

// 2. 외부 라이브러리
import { useNavigate } from "react-router-dom";
import axios from "axios";

import "./BranchListTable.css";

const BranchListTable = ({
  selectedHospitals,
  clickedHospital,
  setClickedHospital,
  baseSelectedHospitals,
  setSelectedHospitals,
}) => {
  // API 상태 관리
  const [tableData, setTableData] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  // API 호출
  useEffect(() => {
    const fetchTableData = async () => {
      try {
        setIsLoading(true);
        setErrorMessage("");
        
        const branchRes = await axios.get(`/api/branch/db/branches`);

        if (branchRes.data.success) {
          setTableData(branchRes.data.data);
        } else {
          setErrorMessage(branchRes.data.msg || '지점 테이블 데이터 로드에 실패했습니다.');
        }
      } catch (err) {
        const errorMessage = err.response?.data?.msg || '지점 테이블 데이터 로드에 실패했습니다.';
        setErrorMessage(errorMessage);
        console.error('지점 테이블 데이터 로드 실패:', errorMessage);
      } finally {
        setIsLoading(false);
      }
    };

    fetchTableData();
  }, []);
  const navigate = useNavigate();
  const clickTimeout = useRef(null);

  // 컴포넌트 언마운트 시 타이머 정리
  useEffect(() => {
    return () => {
      if (clickTimeout.current) {
        clearTimeout(clickTimeout.current);
      }
    };
  }, []);

  // 정렬 상태 관리
  const [sortConfig, setSortConfig] = useState({
    key: null,
    direction: 'asc'
  });


  // 숫자 포매팅 함수 - useCallback로 최적화
  const formatNumber = useCallback((num) => {
    return num ? num.toLocaleString() : "0";
  }, []);

  // 선택된 병원 ID 배열 - useMemo로 최적화
  const selectedHospitalIds = useMemo(() => {
    return selectedHospitals.map((h) => h.id);
  }, [selectedHospitals]);

  // 정렬 핸들러 - useCallback로 최적화
  const handleSort = useCallback((key) => {
    setSortConfig(prevConfig => {
      if (prevConfig.key === key) {
        if (prevConfig.direction === 'asc') {
          return {
            key,
            direction: 'desc'
          };
        } else if (prevConfig.direction === 'desc') {
          // 세 번째 클릭: 정렬 취소
          return {
            key: null,
            direction: 'asc'
          };
        }
      }
      return {
        key,
        direction: 'asc'
      };
    });
  }, []);

  // 필터링 및 정렬된 데이터 - useMemo로 최적화
  const sortedAndFilteredData = useMemo(() => {
    let data = selectedHospitalIds.length > 0
      ? tableData.filter((branch) =>
          selectedHospitalIds.includes(branch.id)
        )
      : tableData;

    // 정렬 적용
    if (sortConfig.key) {
      data = [...data].sort((a, b) => {
        const aValue = a[sortConfig.key] || 0;
        const bValue = b[sortConfig.key] || 0;

        if (sortConfig.direction === 'asc') {
          return aValue - bValue;
        } else {
          return bValue - aValue;
        }
      });
    }

    return data;
  }, [selectedHospitalIds, tableData, sortConfig]);

  // 정렬 아이콘 JSX 렌더링 - useMemo로 최적화
  const getSortIcons = useMemo(() => (columnKey) => {
    const isActive = sortConfig.key === columnKey;
    const isAscActive = isActive && sortConfig.direction === 'asc';
    const isDescActive = isActive && sortConfig.direction === 'desc';

    return (
      <div className="sort-arrows">
        <div
          className={`sort-arrow sort-arrow-up ${isAscActive ? 'active' : ''}`}
          style={{
            color: isAscActive ? '#1e90ff' : '#87ceeb',
            opacity: isAscActive ? 1 : 0.5
          }}
        >
          ▲
        </div>
        <div
          className={`sort-arrow sort-arrow-down ${isDescActive ? 'active' : ''}`}
          style={{
            color: isDescActive ? '#1e90ff' : '#87ceeb',
            opacity: isDescActive ? 1 : 0.5
          }}
        >
          ▼
        </div>
      </div>
    );
  }, [sortConfig]);

  // 이벤트 핸들러 - useCallback로 최적화
  const handleClick = useCallback((branch) => {
    if (clickTimeout.current) {
      clearTimeout(clickTimeout.current);
      clickTimeout.current = null;
    }
    clickTimeout.current = setTimeout(() => {
      if (clickedHospital?.id === branch.id) {
        setClickedHospital(null);
        setSelectedHospitals(baseSelectedHospitals);
      } else {
        setClickedHospital({ id: branch.id });
        setSelectedHospitals([{ id: branch.id, name: branch.name }]);
      }
      clickTimeout.current = null;
    }, 200);
  }, [clickedHospital?.id, setClickedHospital, setSelectedHospitals, baseSelectedHospitals]);

  const handleDoubleClick = useCallback((id, name) => {
    if (clickTimeout.current) {
      clearTimeout(clickTimeout.current);
      clickTimeout.current = null;
    }
    navigate(
      `/dbList?hospitalId=${encodeURIComponent(id)}&hospitalName=${encodeURIComponent(name)}`
    );
  }, [navigate]);






  return (
    <div className="branch-list-table">
      <table>
        <thead>
          <tr>
            <th>병원코드</th>
            <th>병원명</th>
            <th>
              <div className="sortable-header"  onClick={() => handleSort('monthlyCount')}>
                <span>당월 DB수량</span>
                {getSortIcons('monthlyCount')}
                </div>
            </th>
            <th>
              <div className="sortable-header"  onClick={() => handleSort('todayCount')}>
                <span>당일 DB수량</span>
                {getSortIcons('todayCount')}
                </div>
            </th>
            <th>
              <div className="sortable-header"  onClick={() => handleSort('yesterdayCount')}>
                <span>전일 DB수량</span>
                {getSortIcons('yesterdayCount')}
                </div>
            </th>
          </tr>
        </thead>
        <tbody>
          {sortedAndFilteredData.map((branch) => (
            <tr
              key={branch.hospital_code}
              onClick={() => handleClick(branch)}
              onDoubleClick={() => handleDoubleClick(branch.id, branch.name)}
            >
              <td>{branch.hospital_code}</td>
              <td>{branch.name}</td>
              <td className="count-cell">
                {formatNumber(branch.monthlyCount)}
              </td>
              <td className="count-cell">{formatNumber(branch.todayCount)}</td>
              <td className="count-cell">
                {formatNumber(branch.yesterdayCount)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      {sortedAndFilteredData.length === 0 && (
        <div className="no-data">데이터가 없습니다.</div>
      )}
    </div>
  );
};

export default React.memo(BranchListTable);
