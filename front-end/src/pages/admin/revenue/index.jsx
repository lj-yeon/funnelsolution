// 1. React 및 React 내장 훅
import React, {
  useState,
  useCallback
} from "react";

// 3. 내부 컴포넌트
import CohortSettings from "./components/cohort/CohortSettings";
import MonthlySettings from "./components/month/MonthlySettings";
import DataInputModal from "./components/cohort/DataInputModal";

// 6. CSS 파일
import "./index.css";

function Revenue() {
  // 2. State 선언 - 관련있는 상태들을 객체로 통합
  const [tabState, setTabState] = useState({
    selectedTab: "cohort", // 기본값: 기수
    dataInputModalOpen: false
  });
  
  const [recommendedCohort, setRecommendedCohort] = useState(null);

  // 5. 이벤트 핸들러 - useCallback으로 성능 최적화
  const handleOpenModal = useCallback(() => {
    setTabState(prevState => ({
      ...prevState,
      dataInputModalOpen: true
    }));
  }, []);

  const handleCloseModal = useCallback(() => {
    setTabState(prevState => ({
      ...prevState,
      dataInputModalOpen: false
    }));
  }, []);

  const handleTabChange = useCallback((tabName) => {
    setTabState(prevState => ({
      ...prevState,
      selectedTab: tabName
    }));
  }, []);

  // 7. 단일 return 구조
  return (
    <div className="revenue-container container-flex">
      {/* 왼쪽 설정 영역 */}
      {tabState.selectedTab === "cohort" ? (
        <CohortSettings
          recommendedCohort={recommendedCohort}
          setRecommendedCohort={setRecommendedCohort}
        />
      ) : (
        <MonthlySettings />
      )}

      {/* 오른쪽 컨트롤 영역 */}
      <div className="container-right">
        <div className="container-right-top">
          {/* 탭 선택 버튼 그룹 */}
          <div className="tab-buttons">
            <button
              className={tabState.selectedTab === "cohort" ? "active" : ""}
              onClick={() => handleTabChange("cohort")}
            >
              기수별 설정
            </button>
            <button
              className={tabState.selectedTab === "month" ? "active" : ""}
              onClick={() => handleTabChange("month")}
            >
              월별 설정
            </button>
          </div>
        </div>

        <div className="container-right-bottom">
          {/* 기수 입력 버튼 - 기수 탭일 때만 표시 */}
          {tabState.selectedTab === "cohort" && (
            <button className="cohort-add-btn" onClick={handleOpenModal}>
              기수 입력
            </button>
          )}

          {/* 데이터 입력 모달 */}
          {tabState.dataInputModalOpen && (
            <DataInputModal
              recommendedCohort={recommendedCohort}
              setRecommendedCohort={setRecommendedCohort}
              isOpen={tabState.dataInputModalOpen}
              onClose={handleCloseModal}
            />
          )}
        </div>
      </div>
    </div>
  );
}

export default Revenue;