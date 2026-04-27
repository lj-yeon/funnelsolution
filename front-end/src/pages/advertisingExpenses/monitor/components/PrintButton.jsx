import React, { useCallback } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faPrint } from "@fortawesome/free-solid-svg-icons";

const PrintButton = React.memo(({ selectedYear, selectedMonth }) => {
  
  const handlePrint = useCallback(() => {
    // CSS @media print로 처리하므로 단순하게 인쇄 실행
    window.print();
  }, []);
  return (
    <button className="print-btn" onClick={handlePrint}>
      <FontAwesomeIcon icon={faPrint} />
      인쇄하기
    </button>
  );
});

export default PrintButton;
