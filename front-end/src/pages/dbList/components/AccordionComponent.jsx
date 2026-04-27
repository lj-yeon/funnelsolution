// 1. React 및 React 내장 훅 (가장 먼저 로드)
import React, { useCallback } from "react";

// 선택된 매체 광고 컴포넌트
const AccordionComponent = React.memo(({
  recentSettings,
  setUrlCodeId,
  urlCodeId,
  setAccordionComponent,
}) => {
  const handleCardClick = useCallback((id) => {
    // 토글 로직: 이미 선택된 카드면 선택 해제, 아니면 선택
    if (urlCodeId === id) {
      setUrlCodeId(""); // 선택 해제
      setAccordionComponent(null); // 아코디언 상태 초기화
    } else {
      setUrlCodeId(id); // 새로 선택
      setAccordionComponent(1);
    }
  }, [setUrlCodeId, setAccordionComponent, urlCodeId]);

  // 데이터가 없으면 표시하지 않음
  if (!recentSettings || recentSettings.length === 0) {
    return null;
  }

  return (
    <div className="media-cards-wrapper">
      {recentSettings.map((setting) => (
        <div
          key={setting.id}
          className={`media-card ${urlCodeId === setting.id ? 'active' : ''}`}
          onClick={() => handleCardClick(setting.id)}
        >
          <div className="media-card-title">{setting.ad_title} : {setting.count}건</div>
        </div>
      ))}
    </div>
  );
});

export default AccordionComponent;