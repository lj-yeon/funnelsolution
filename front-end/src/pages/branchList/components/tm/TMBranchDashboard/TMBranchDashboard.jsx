// 1. React 및 React 내장 훅 (가장 먼저 로드)
import React, { useMemo, useState, useEffect } from "react";
import axios from "axios";

// 2. CSS 파일 (마지막에 로드하여 스타일 적용)
import "./TMBranchDashboard.css";

const TMBranchDashboard = ({
  selectedHospitals = [],
  tmPeriodType = "today",
  randomColors = [],
}) => {
  // API 상태 관리
  const [dashBoardData, setDashBoardData] = useState([]);
  const [totalCount, setTotalCount] = useState(0);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  // API 호출
  useEffect(() => {
    const fetchDashBoardData = async () => {
      try {
        setIsLoading(true);
        setErrorMessage("");
        
        const hospitalIds = selectedHospitals.map((h) => h.id);

        const branchRes = await axios.post(`/api/branch/tm/stats`, {
          hospitalIds,
          periodType: tmPeriodType
        });

        if (branchRes.data.success) {
          setDashBoardData(branchRes.data.data);
          setTotalCount(branchRes.data.totalCount);
        } else {
          setErrorMessage(branchRes.data.msg || 'TM 대시보드 데이터 로드에 실패했습니다.');
        }
      } catch (err) {
        const errorMessage = err.response?.data?.msg || 'TM 대시보드 데이터 로드에 실패했습니다.';
        setErrorMessage(errorMessage);
        console.error('TM 대시보드 데이터 로드 실패:', errorMessage);
      } finally {
        setIsLoading(false);
      }
    };

    fetchDashBoardData();
  }, [selectedHospitals, tmPeriodType]);
  const [selectedMedia, setSelectedMedia] = useState(null);
  const [isAnimating, setIsAnimating] = useState(false);
  // 매체별 색상 매핑 (랜덤 순서) - useMemo로 최적화
  const getMediaColor = useMemo(() => (mediaName, index) => {
    return randomColors[index % randomColors.length];
  }, [randomColors]);

  // 도넛 차트 계산 - useMemo로 최적화
  const donutData = useMemo(() => {
    if (!totalCount || totalCount === 0) return [];

    if (selectedMedia) {
      // 선택된 미디어가 있을 때: 전체 대비 해당 미디어 비율만 표시
      const percentage = (selectedMedia.count / totalCount) * 100;
      return [{
        ...selectedMedia,
        percentage,
        startAngle: 0,
        endAngle: percentage * 3.6, // 360도 / 100%
      }];
    } else {
      // 전체 미디어 표시
      let currentAngle = 0;
      return dashBoardData.map((media) => {
        const percentage = (media.count / totalCount) * 100;
        const startAngle = currentAngle;
        const endAngle = currentAngle + percentage * 3.6;
        currentAngle = endAngle;

        return {
          ...media,
          percentage,
          startAngle,
          endAngle,
        };
      });
    }
  }, [dashBoardData, totalCount, selectedMedia]);

  // 툴팁 텍스트 반환 함수
  const getTooltipText = (status) => {
    switch (status) {
      case "결제":
        return "방문상태 '결제'";
      case "상담":
        return "방문상태 '상담'";
      case "미내원":
        return "방문상태 '노쇼', '재통화요청', '개인일정취소', '상담종료'";
      case "미확인":
        return "결제 금액이 입력되지 않은 경우(0원 제외) & 방문 상태가 입력되지 않은 경우";
      default:
        return "";
    }
  };

  // 클릭 핸들러
  const handleMediaClick = (media, index) => {
    if (selectedMedia && selectedMedia.status === media.status) {
      setSelectedMedia(null); // 같은 카드 클릭시 선택 해제
    } else {
      // 첫 번째 선택 시 애니메이션 트리거
      if (!selectedMedia) {
        setIsAnimating(true);
        // 애니메이션 시작 후 바로 데이터 변경
        setSelectedMedia({ ...media, colorIndex: index });
        // 애니메이션 완료 후 상태 재설정
        setTimeout(() => setIsAnimating(false), 800);
      } else {
        setSelectedMedia({ ...media, colorIndex: index }); // 새로운 카드 선택
      }
    }
  };


  return (
    <div className={`tm-branch-dashboard ${selectedMedia ? 'selected' : ''} ${isAnimating ? 'first-selecting' : ''}`}>
      <div className="dashboard-content">
        {/* 도넛 차트 */}
        <div className="donut-chart-container">
          <svg width="160" height="160" viewBox="0 0 160 160">
            <circle
              cx="80"
              cy="80"
              r="64"
              fill="none"
              stroke="#f0f0f0"
              strokeWidth="32"
            />

            {/* 데이터 원들 */}
            {donutData.map((media, index) => {
              const radius = 64;
              const circumference = 2 * Math.PI * radius; // ≈ 402
              const strokeLength = (media.percentage / 100) * circumference;
              const dashOffset = donutData
                .slice(0, index)
                .reduce(
                  (acc, m) => acc + (m.percentage / 100) * circumference,
                  0
                );

              const colorIndex = selectedMedia ? selectedMedia.colorIndex : index;

              // 선택된 미디어일 때만 애니메이션 적용
              const isSelectedMedia = selectedMedia && media.status === selectedMedia.status;
              const isFirstSelection = isAnimating && isSelectedMedia;

              // 애니메이션용 스타일
              const animationStyle = isFirstSelection ? {
                animation: `drawFromZero 0.8s cubic-bezier(0.25, 0.46, 0.45, 0.94) forwards`,
                strokeDasharray: '0 402',
                '--final-stroke-dasharray': `${strokeLength} ${circumference - strokeLength}`,
                '--final-stroke-dashoffset': -dashOffset,
              } : {};

              const className = `${isSelectedMedia ? 'selected-circle' : ''} ${isFirstSelection ? 'animate-from-zero' : ''}`.trim();

              return (
                <circle
                  key={index}
                  cx="80"
                  cy="80"
                  r={radius}
                  fill="none"
                  stroke={getMediaColor(media.status, colorIndex)}
                  strokeWidth="32"
                  strokeDasharray={isFirstSelection ? '0 402' : `${strokeLength} ${circumference - strokeLength}`}
                  strokeDashoffset={isFirstSelection ? 0 : -dashOffset}
                  transform="rotate(-90 80 80)"
                  className={className}
                  style={animationStyle}
                />
              );
            })}
          </svg>

          <div className="donut-center">
            <div
              className="total-label"
              style={{
                color: selectedMedia && getMediaColor(selectedMedia.status, selectedMedia.colorIndex)
              }}
            >
              {selectedMedia ? selectedMedia.status : "TM 전체"}
            </div>
            <div
              className="total-count"
              style={{
                color: selectedMedia && getMediaColor(selectedMedia.status, selectedMedia.colorIndex)
              }}
            >
              {selectedMedia ?
                selectedMedia.count.toLocaleString() :
                (totalCount || 0).toLocaleString()
              }
              <span>건</span>
            </div>
          </div>
        </div>

        {/* 매체별 박스 */}
        <div className="media-stats">
          <div className="media-stats-inner">
            {dashBoardData.map((media, index) => {
              const isSelected = selectedMedia && selectedMedia.status === media.status;
              return (
                <div
                  key={index}
                  className={`media-box ${isSelected ? 'selected' : ''}`}
                  onClick={() => handleMediaClick(media, index)}
                  title={getTooltipText(media.status)}
                >
                  <div className="media-name">
                    <div
                      className="media-color"
                      style={{
                        backgroundColor: getMediaColor(media.status, index),
                      }}
                    ></div>
                    {media.status}{" "}
                  </div>
                  <div className="media-count">
                    {media.count.toLocaleString()}
                    <span>건</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};

export default React.memo(TMBranchDashboard);
