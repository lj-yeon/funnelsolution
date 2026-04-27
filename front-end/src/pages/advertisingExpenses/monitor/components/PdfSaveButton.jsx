import React, { useCallback } from "react";
import * as html2pdf from "html2pdf.js";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faFilePdf } from "@fortawesome/free-solid-svg-icons";

const PdfSaveButton = React.memo(({ selectedYear, selectedMonth }) => {
  const handleClick = useCallback(() => {
    const element = document.getElementById("ad-expense-status-print");
    if (!element) {
      alert("PDF로 저장할 내용을 찾을 수 없습니다.");
      return;
    }

    // PDF 모드 클래스 추가
    element.classList.add('pdf-mode');

    const options = {
      filename: `${selectedYear}년${selectedMonth}월_광고비_소진현황.pdf`,
      image: {
        type: 'jpeg',
        quality: 0.98
      },
      html2canvas: {
        scale: 4,
        scrollY: 0,
        useCORS: true,
        logging: false
      },
      jsPDF: {
        unit: "mm",
        format: "a4",
        orientation: "portrait"
      },
      margin: [10, 10, 10, 10],
      pagebreak: { mode: ["css", "legacy"] }
    };

    // PDF 모드 스타일 적용 대기 후 PDF 생성
    setTimeout(() => {
      html2pdf(element, options);
      // PDF 생성 후 클래스 제거
      setTimeout(() => {
        element.classList.remove('pdf-mode');
      }, 1000);
    }, 200);
  }, [selectedYear, selectedMonth]);

  return (
    <button className="pdf-btn" onClick={handleClick}>
      <FontAwesomeIcon icon={faFilePdf} />
      PDF로 저장
    </button>
  );
});

export default PdfSaveButton;