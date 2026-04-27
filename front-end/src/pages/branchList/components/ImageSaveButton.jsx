import React, { useCallback, useMemo } from "react";
import { toPng } from "html-to-image";

const ImageSaveButton = ({
  containerRef,
  activeTab,
  periodType,
  tmPeriodType,
}) => {
  // 한국어 날짜 형식 변환 함수
  const getKoreanFileName = useMemo(
    () => (activeTab, periodType) => {
      const now = new Date();
      const month = now.getMonth() + 1;
      const date = now.getDate();

      const tabName = activeTab === "db" ? "지점리스트" : "TM";
      const monthStr =
        activeTab === "db"
          ? `${month}월`
          : `${month.toString().padStart(2, "0")}월`;

      switch (periodType) {
        case "today":
          return `${tabName}_${monthStr}${date}일`;
        case "yesterday":
          const yesterday = new Date(now);
          yesterday.setDate(now.getDate() - 1);
          const yesterdayMonth = yesterday.getMonth() + 1;
          const yesterdayDate = yesterday.getDate();
          const yesterdayMonthStr =
            activeTab === "db"
              ? `${yesterdayMonth}월`
              : `${yesterdayMonth.toString().padStart(2, "0")}월`;
          return `${tabName}_${yesterdayMonthStr}${yesterdayDate}일`;
        case "thisMonth":
        default:
          return `${tabName}_${monthStr}`;
      }
    },
    []
  );

  // 이미지 저장 핸들러
  const handleImageSave = useCallback(async () => {
    if (containerRef.current) {
      try {
        // 이미지 캡처를 위한 클래스 추가
        const dashboards = containerRef.current.querySelectorAll(
          ".branch-dashboard, .tm-branch-dashboard"
        );
        dashboards.forEach((dashboard) => {
          dashboard.classList.add("image-capture");
        });

        // 기간 선택 박스와 필터 컨테이너 숨김
        const periodBoxes =
          containerRef.current.querySelectorAll(".period-box");
        periodBoxes.forEach((periodBox) => {
          periodBox.style.display = "none";
        });

        const filtersContainers =
          containerRef.current.querySelectorAll(".filters-container");
        filtersContainers.forEach((filtersContainer) => {
          filtersContainer.style.display = "none";
        });

        // 정렬 버튼 숨김
        const sortArrows =
          containerRef.current.querySelectorAll(".sort-arrows");
        sortArrows.forEach((sortArrow) => {
          sortArrow.style.display = "none";
        });

        // 원래 스크롤 위치 저장
        const originalScrollTop = containerRef.current.scrollTop;

        // 스크롤을 맨 위로 이동
        containerRef.current.scrollTop = 0;

        // 약간의 지연을 주어 스타일이 적용되도록 함
        await new Promise((resolve) => setTimeout(resolve, 200));

        const dataUrl = await toPng(containerRef.current, {
          backgroundColor: "#ffffff",
          pixelRatio: 2,
          width: containerRef.current.scrollWidth,
          height: containerRef.current.scrollHeight,
          style: {
            overflow: "visible",
            height: "auto",
          },
        });

        // 스크롤 위치 복원
        containerRef.current.scrollTop = originalScrollTop;

        // 이미지 캡처 클래스 제거
        dashboards.forEach((dashboard) => {
          dashboard.classList.remove("image-capture");
        });

        // 기간 선택 박스와 필터 컨테이너 다시 표시
        periodBoxes.forEach((periodBox) => {
          periodBox.style.display = "";
        });

        filtersContainers.forEach((filtersContainer) => {
          filtersContainer.style.display = "";
        });

        // 정렬 버튼 다시 표시
        sortArrows.forEach((sortArrow) => {
          sortArrow.style.display = "";
        });

        // 파일 다운로드
        const currentPeriodType =
          activeTab === "db" ? periodType : tmPeriodType;
        const fileName = getKoreanFileName(activeTab, currentPeriodType);

        const link = document.createElement("a");
        link.download = `${fileName}.png`;
        link.href = dataUrl;
        link.click();
      } catch (error) {
        console.error("이미지 저장 실패:", error);
      }
    }
  }, [containerRef, activeTab, periodType, tmPeriodType, getKoreanFileName]);

  return (
    <button className="action-button" onClick={handleImageSave}>
      이미지 저장
    </button>
  );
};

export default React.memo(ImageSaveButton);
