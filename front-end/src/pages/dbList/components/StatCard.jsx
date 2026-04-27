// 1. React 및 React 내장 훅 (가장 먼저 로드)
import React, { useCallback, useRef, useEffect, useState } from "react";

// 통계 카드 컴포넌트 - DB 수 표시 및 클릭 처리
const StatCard = React.memo(({ label, value, id, setNewCompany, dataFilterClean, color, newCompany }) => {
  const labelRef = useRef(null);
  const [isOverflowing, setIsOverflowing] = useState(false);

  const handleClick = useCallback((e) => {
    e.stopPropagation();

    if (dataFilterClean) {
      // dataFilterClean이 존재하면 사용
      dataFilterClean();
    } else if (setNewCompany && id !== undefined) {
      // 토글 로직: 이미 선택된 카드면 선택 해제, 아니면 선택
      if (newCompany === String(id)) {
        setNewCompany(""); // 선택 해제
      } else {
        setNewCompany(String(id)); // 새로 선택
      }
    }
  }, [dataFilterClean, id, setNewCompany, newCompany]);

  // 텍스트 오버플로우 감지
  useEffect(() => {
    if (labelRef.current) {
      const isTextOverflowing = labelRef.current.scrollWidth > labelRef.current.clientWidth;
      setIsOverflowing(isTextOverflowing);
    }
  }, [label]);

  // 선택된 상태 확인
  const isActive = newCompany === String(id);

  return (
    <div className={`stat-card ${isActive ? 'active' : ''}`} onClick={handleClick}>
      <div className="stat-label" data-tooltip={label}>
        {color && (
          <div
            className="media-color"
            style={{ backgroundColor: color }}
          ></div>
        )}
        <span
          ref={labelRef}
          className={`label-text ${isOverflowing ? 'overflowing' : ''}`}
        >
          {label}
        </span>
      </div>
      <div className="stat-value">
        {value}
        <span>건</span>
      </div>
    </div>
  );
});

export default StatCard;