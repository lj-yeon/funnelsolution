// 1. React 및 React 내장 훅 (가장 먼저 로드)
import React, { useRef, useMemo, useCallback, useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";

// 2. 외부 라이브러리
// (현재 사용하지 않음)

// 3. CSS 파일 (마지막에 로드하여 스타일 적용)
import "./TMBranchListTable.css";

const TMBranchListTable = ({
  periodType,
  selectedHospitals,
  isTMTab = false,
  clickedHospital,
  setClickedHospital,
  baseSelectedHospitals,
  setSelectedHospitals,
}) => {
  // Router Hook
  const navigate = useNavigate();
  const clickTimeout = useRef(null);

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

        const branchRes = await axios.get(`/api/branch/tm/branches`, {
          params: {
            periodType: periodType
          }
        });

        if (branchRes.data.success) {
          setTableData(branchRes.data.data);
        } else {
          setErrorMessage(branchRes.data.msg || 'TM 테이블 데이터 로드에 실패했습니다.');
        }
      } catch (err) {
        const errorMessage = err.response?.data?.msg || 'TM 테이블 데이터 로드에 실패했습니다.';
        setErrorMessage(errorMessage);
        console.error('TM 테이블 데이터 로드 실패:', errorMessage);
      } finally {
        setIsLoading(false);
      }
    };

    fetchTableData();
  }, [periodType]);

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

  // 기간 라벨 - useMemo로 최적화
  const periodLabel = useMemo(() => {
    switch(periodType) {
      case "yesterday": return "전일";
      case "monthly": return "당월";
      default: return "당일";
    }
  }, [periodType]);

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

  // 단일 클릭 핸들러 - 타이머 기반으로 더블클릭과 분리
  const handleRowClick = useCallback((branch) => {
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

  // 더블클릭 핸들러 - 예약 달력으로 이동
  const handleRowDoubleClick = useCallback((branch) => {
    if (clickTimeout.current) {
      clearTimeout(clickTimeout.current);
      clickTimeout.current = null;
    }
    sessionStorage.setItem("hospital_name_id", branch.id);
    navigate("/tm/calendar");
  }, [navigate]);

  // 선택된 병원 ID 배열 - useMemo로 최적화
  const selectedHospitalIds = useMemo(() => {
    return selectedHospitals.map((h) => h.id);
  }, [selectedHospitals]);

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



  return (
    <div className="tm-branch-list-table">
      <table>
        <thead>
          <tr>
            <th>병원코드</th>
            <th>병원명</th>
            <th>
              <div className="sortable-header" onClick={() => handleSort('reservationsToday')}>
                <span>{periodLabel} 예약자</span>
                {getSortIcons('reservationsToday')}
              </div>
            </th>
            <th
             
           
            >
              <div  className="sortable-header"
              onClick={() => handleSort('visitorsToday')}>
                <span>{periodLabel} 내원자</span>
                {getSortIcons('visitorsToday')}
              </div>
            </th>
            <th
             
             
            >
              <div className="sortable-header"
              onClick={() => handleSort('payersToday')}>
                <span>{periodLabel} 결제자</span>
                {getSortIcons('payersToday')}
              </div>
            </th>
            <th
              
          
            >
              <div className="sortable-header"
              onClick={() => handleSort('paymentAmountToday')}>
                <span>{periodLabel} 결제금액</span>
                {getSortIcons('paymentAmountToday')}
              </div>
            </th>
          </tr>
        </thead>
        <tbody>
          {sortedAndFilteredData.map((branch) => (
            <tr
              key={branch.hospital_code}
              onClick={() => handleRowClick(branch)}
              onDoubleClick={() => handleRowDoubleClick(branch)}
            >
              <td>{branch.hospital_code}</td>
              <td>{branch.name}</td>
              <td className="count-cell">
                {formatNumber(branch.reservationsToday)}
              </td>
              <td className="count-cell">
                {formatNumber(branch.visitorsToday)}
              </td>
              <td className="count-cell">{formatNumber(branch.payersToday)}</td>
              <td className="count-cell">
                ₩{formatNumber(branch.paymentAmountToday)}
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

export default React.memo(TMBranchListTable);