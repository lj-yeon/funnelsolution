// 1. React 및 React 내장 훅 (가장 먼저 로드)
import React, {
  useRef,
  useState,
  useCallback,
} from "react";

// 2. 외부 라이브러리
import * as XLSX from "xlsx";
import axios from "axios";

// 3. 내부 컴포넌트
import AlertModal from "../../../../../../components/AlertModal";
import AdUnmappedList from "../AdUnmappedList/AdUnmappedList";

// 4. CSS 파일 (마지막에 로드하여 스타일 적용)
import "./AdExcelUpload.css";

const AdExcelUpload = () => {
  // ===== 상태 관리 =====
  const [isDragOver, setIsDragOver] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [pendingFile, setPendingFile] = useState(null); // 업로드 대기 중인 파일
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  
  const fileInputRef = useRef(null);

  // ===== 파일 업로드 처리 함수 - useCallback으로 최적화 =====
  const handleFileUpload = useCallback(async (file) => {
    const reader = new FileReader();

    reader.onload = async (e) => {
      try {
        setIsLoading(true);
        setErrorMessage("");
        setSuccessMessage("");
        
        const data = new Uint8Array(e.target.result);
        const workbook = XLSX.read(data, { type: "array" });
        const sheetName = workbook.SheetNames[0];
        const worksheet = workbook.Sheets[sheetName];
        const rawData = XLSX.utils.sheet_to_json(worksheet);

        // 키 변환
        const transformedData = rawData.map((row) => ({
          ad_title: row["광고제목"],
          ad_spend: row["광고비"],
          spend_date: row["소진 일자"],
        }));

        console.log("변환된 엑셀 데이터:", transformedData);
        const token = localStorage.getItem("token");

        // 백엔드로 데이터 POST 요청
        const response = await axios.post(
          "/api/adexpense/upload",
          transformedData,
          {
            headers: {
              Authorization: `Bearer ${token}`,
            },
          }
        );
        
        if (response.data.success) {
          setSuccessMessage(response.data.msg || "엑셀 데이터가 성공적으로 업로드되었습니다.");
          console.log("서버 응답:", response.data);
        } else {
          setErrorMessage(response.data.msg || "업로드에 실패했습니다.");
        }
      } catch (error) {
        const errorMsg = error.response?.data?.msg || "업로드 중 문제가 발생했습니다.";
        console.error("엑셀 업로드 에러:", errorMsg, error);
        setErrorMessage(errorMsg);
      } finally {
        setIsLoading(false);
      }
    };

    if (file) {
      reader.readAsArrayBuffer(file);
    }
  }, []);

  // 파일 입력 변경 핸들러 - useCallback으로 최적화
  const handleFileInputChange = useCallback((event) => {
    const file = event.target.files[0];
    if (file) {
      setPendingFile(file);
      setShowModal(true);
    }
  }, []);

  // 드래그 이벤트 핸들러들 - useCallback으로 최적화
  const handleDragOver = useCallback((event) => {
    event.preventDefault();
    setIsDragOver(true);
  }, []);

  const handleDragLeave = useCallback(() => {
    setIsDragOver(false);
  }, []);

  const handleDrop = useCallback((event) => {
    event.preventDefault();
    setIsDragOver(false);

    const file = event.dataTransfer.files[0];
    if (file) {
      setPendingFile(file);
      setShowModal(true);
    }
  }, []);

  const handleClick = useCallback(() => {
    fileInputRef.current?.click();
  }, []);

  // 모달 핸들러들 - useCallback으로 최적화
  const handleConfirmUpload = useCallback(() => {
    if (pendingFile) {
      handleFileUpload(pendingFile);
      setPendingFile(null);
    }
    setShowModal(false);
  }, [pendingFile, handleFileUpload]);

  const handleCancelUpload = useCallback(() => {
    setPendingFile(null);
    setShowModal(false);
  }, []);

  return (
    <div className="adexcel-container">
      {/* 숨겨진 파일 선택 input */}
      <input
        type="file"
        ref={fileInputRef}
        accept=".xlsx, .xls"
        className="adexcel-input-hidden"
        onChange={handleFileInputChange}
      />

      {/* 드래그 앤 드롭 영역 */}
      <div
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        onClick={handleClick}
        className={`adexcel-drag-drop ${isDragOver ? "adexcel-drag-over" : ""}`}
      >
        <p className="adexcel-text">
          <span className="adexcel-title">엑셀파일 대량등록</span>
          {isLoading ? "업로드 중..." : "또는 여기로 파일을 끌어오세요"}
        </p>
      </div>

      {/* 모달들 */}
      {showModal && (
        <AlertModal
          message="정말로 파일을 업로드하시겠습니까?"
          onConfirm={handleConfirmUpload}
          onCancel={handleCancelUpload}
        />
      )}
      
      {/* 성공 메시지 */}
      {successMessage && (
        <div className="success-message">
          {successMessage}
        </div>
      )}

      {/* 에러 메시지 */}
      {errorMessage && (
        <div className="error-message">
          {errorMessage}
        </div>
      )}

      {/* 미매핑 광고 데이터 목록 */}
      <AdUnmappedList />
    </div>
  );
};

export default React.memo(AdExcelUpload);