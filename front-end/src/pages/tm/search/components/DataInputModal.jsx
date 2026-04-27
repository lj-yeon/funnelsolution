import React, { useEffect, useState, useRef } from "react";
import axios from "axios";
import "./DataInputModal.css";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faChevronLeft,
  faChevronRight,
  faFileExcel,
} from "@fortawesome/free-solid-svg-icons";
import { useNavigate } from "react-router-dom";
import ConfirmSaveModal from "../../../../components/ConfirmSaveModal";
import { shiftDateRange } from "../../../../utils/shiftdaterange";
const DataInputModal = ({ isOpen, onClose }) => {
  const [year, setYear] = useState(new Date().getFullYear());
  const [month, setMonth] = useState(new Date().getMonth() + 1); // 월은 0부터 시작하므로 +1
  const [selectedDate, setSelectedDate] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const [name, setName] = useState(null);
  const [landingCode, setLandingCode] = useState(null);
  const [phone, setPhone] = useState(null);
  const today = new Date();
  const canSave = name && landingCode && phone && selectedDate;
  const [modalOpen, setModalOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // 엑셀 업로드 관련 state
  const [excelFile, setExcelFile] = useState(null);
  const [uploadResult, setUploadResult] = useState(null);
  const fileInputRef = useRef(null);

  // 코드 검색 관련 state
  const [hospitals, setHospitals] = useState([]);
  const [searchHospitalId, setSearchHospitalId] = useState("");
  const [searchAdTitle, setSearchAdTitle] = useState("");
  const [codeResults, setCodeResults] = useState([]);
  const [codeSearchLoading, setCodeSearchLoading] = useState(false);

  const navigate = useNavigate();

  useEffect(() => {
    axios.get("/api/tm-search/hospitals").then(res => {
      setHospitals(res.data.items || []);
    }).catch(() => {});
  }, []);

  // 달력 생성 함수
  const generateCalendar = () => {
    const firstDayOfMonth = new Date(year, month - 1, 1); // 월은 0부터 시작
    const lastDayOfMonth = new Date(year, month, 0); // 다음 달의 0일은 현재 달의 마지막 날
    const calendarDays = [];
    const startDay = firstDayOfMonth.getDay(); // 해당 월의 시작 요일 (0: 일요일)
    const totalDays = lastDayOfMonth.getDate(); // 해당 월의 총 일수

    // 이전 달 공백 채우기
    for (let i = 0; i < startDay; i++) {
      calendarDays.push(null);
    }

    // 해당 월의 날짜 추가
    for (let day = 1; day <= totalDays; day++) {
      calendarDays.push(day);
    }

    return calendarDays;
  };

  const calendarDays = generateCalendar();

  const handleMonthChange = (direction) => {
    let newMonth = month + direction;
    let newYear = year;

    if (newMonth < 1) {
      newMonth = 12;
      newYear -= 1;
    } else if (newMonth > 12) {
      newMonth = 1;
      newYear += 1;
    }

    setYear(newYear);
    setMonth(newMonth);
    setSelectedDate(null);
  };
  const formatDate = (date) => {
    const day = date.getDate();
    const hours = date.getHours();
    const minutes = date.getMinutes();
    const seconds = date.getSeconds();

    console.log(`${year}-${month}-${day} ${hours}:${minutes}:${seconds}`);
    return `${year}-${month}-${day} ${hours}:${minutes}:${seconds}`;
  };

  const handleDateClick = (day) => {
    console.log("수동기입날짜", day);
    if (day) {
      setSelectedDate(
        new Date(
          year,
          month - 1,
          day,
          today.getHours(),
          today.getMinutes(),
          today.getSeconds()
        )
      );
    }
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!canSave || isSubmitting) return;

    setIsSubmitting(true);
    console.log(selectedDate, name, landingCode, phone);
    try {
      const response = await axios.post("/api/tm-Main/simpledb", {
        selectedDate,
        name,
        landingCode,
        phone,
      });
      console.log("서버 응답:", response.data);
      setModalOpen(true);
    } catch (error) {
      console.error("에러 발생:", error);
      alert("데이터 전송에 실패했습니다.");
    } finally {
      setIsSubmitting(false);
    }
    onClose();
  };

  const handleCodeSearch = async () => {
    if (!searchHospitalId) return;
    setCodeSearchLoading(true);
    try {
      const params = { hospital_id: searchHospitalId };
      if (searchAdTitle.trim()) params.ad_title = searchAdTitle.trim();
      const res = await axios.get("/api/tm-search/url-codes", { params });
      setCodeResults(res.data.data?.items || []);
    } catch {
      setCodeResults([]);
    } finally {
      setCodeSearchLoading(false);
    }
  };

  // 엑셀 파일 선택 핸들러
  const handleFileSelect = (event) => {
    const file = event.target.files[0];
    if (file) {
      // 엑셀 파일 확장자 검증
      const validExtensions = ['.xlsx', '.xls'];
      const fileExtension = file.name.substring(file.name.lastIndexOf('.')).toLowerCase();

      if (!validExtensions.includes(fileExtension)) {
        alert('엑셀 파일(.xlsx, .xls)만 업로드 가능합니다.');
        event.target.value = '';
        return;
      }

      setExcelFile(file);
      setUploadResult(null);
    }
  };

  // 엑셀 업로드 핸들러
  const handleExcelUpload = async () => {
    if (!excelFile) {
      alert('업로드할 엑셀 파일을 선택해주세요.');
      return;
    }

    setLoading(true);
    setError(null);
    setUploadResult(null);

    try {
      const formData = new FormData();
      formData.append('file', excelFile);

      const response = await axios.post('/api/tm-search/upload-customer-excel', formData, {
        headers: {
          'Content-Type': 'multipart/form-data'
        }
      });

      if (response.data.success) {
        setUploadResult(response.data.data);
        alert(response.data.data.message);

        // 업로드 성공 시 파일 입력 초기화
        setExcelFile(null);
        if (fileInputRef.current) {
          fileInputRef.current.value = '';
        }
      } else {
        setError(response.data.msg || '엑셀 업로드에 실패했습니다.');
        alert(response.data.msg || '엑셀 업로드에 실패했습니다.');
      }
    } catch (err) {
      const errorMessage = err.response?.data?.msg || '엑셀 업로드 중 오류가 발생했습니다.';
      setError(errorMessage);
      alert(errorMessage);
      console.error('엑셀 업로드 오류:', err);
    } finally {
      setLoading(false);
    }
  };

  // 엑셀 업로드 버튼 클릭 핸들러
  const handleExcelButtonClick = () => {
    if (fileInputRef.current) {
      fileInputRef.current.click();
    }
  };

  // const shiftDateRangeHandler = (direction) => {
  //   const { startDate, endDate } = shiftDateRange(
  //     customDateRange.startDate,
  //     customDateRange.endDate,
  //     direction
  //   );
  //   setCustomDateRange({
  //     startDate,
  //     endDate,
  //   });
  // };

  if (!isOpen) return null;
  return (
    <div className="dataInputModal">
      <div className="modal-content">
        <div className="calendar-filters">
          <div className="calendar-title">
            <h3>날짜선택</h3>
            <span className="year-month">{`${year}년 ${month
              .toString()
              .padStart(2, "0")}월`}</span>
          </div>
          <div className="calendar">
            <div className="calendar-header">
              {["일", "월", "화", "수", "목", "금", "토"].map((day, index) => (
                <div key={day} className={"calendar-day"}>
                  {day}
                </div>
              ))}
            </div>

            <div className="calendar-grid">
              {calendarDays.map((day, index) => (
                <div
                  key={index}
                  className={`calendar-cell ${
                    day === today.getDate() &&
                    today.getMonth() + 1 === month &&
                    today.getFullYear() === year
                      ? "today"
                      : ""
                  }  ${
                    selectedDate &&
                    day === selectedDate.getDate() &&
                    selectedDate.getMonth() + 1 === month &&
                    selectedDate.getFullYear() === year
                      ? "selected"
                      : ""
                  }`}
                  onClick={() => handleDateClick(day)}
                >
                  {day && (
                    <>
                      <div className="calendar-date">{day}</div>
                    </>
                  )}
                </div>
              ))}
            </div>
          </div>

          <div className="year-month-button">
            <button className="month-btn" onClick={() => handleMonthChange(-1)}>
              <FontAwesomeIcon icon={faChevronLeft} />
            </button>

            <button className="month-btn" onClick={() => handleMonthChange(1)}>
              <FontAwesomeIcon icon={faChevronRight} />
            </button>
          </div>
        </div>
        <div className="dataInput">
          <h3>DB 수동기입 입력</h3>

          <div className="input-group">
            <input
              type="text"
              placeholder="이름"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
            <input
              type="text"
              placeholder="랜딩코드"
              value={landingCode}
              onChange={(e) => setLandingCode(e.target.value)}
            />
            <input
              type="tel"
              placeholder="전화번호"
              value={phone}
              onChange={(e) => setPhone(e.target.value.replace(/[^0-9]/g, ''))}
            />
          </div>

          {/* 코드 검색 섹션 */}
          <div className="code-search-section">
            <h4>코드 검색</h4>
            <div className="code-search-filters">
              <select
                value={searchHospitalId}
                onChange={(e) => setSearchHospitalId(e.target.value)}
                className="code-search-select"
              >
                <option value="">병원명 선택</option>
                {hospitals.map(h => (
                  <option key={h.id} value={h.id}>{h.name}</option>
                ))}
              </select>
              <input
                type="text"
                placeholder="광고제목 (선택)"
                value={searchAdTitle}
                onChange={(e) => setSearchAdTitle(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && handleCodeSearch()}
                className="code-search-input"
              />
              <button
                className="code-search-btn"
                onClick={handleCodeSearch}
                disabled={!searchHospitalId || codeSearchLoading}
              >
                {codeSearchLoading ? "..." : "검색"}
              </button>
            </div>
            {codeResults.length > 0 && (
              <div className="code-search-results">
                {codeResults.map((item) => (
                  <div
                    key={item.url_code}
                    className="code-search-result-item"
                    onClick={() => {
                      setLandingCode(item.url_code);
                      setCodeResults([]);
                    }}
                  >
                    <span className="code-result-code">{item.url_code}</span>
                    <span className="code-result-title">{item.ad_title}</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* 엑셀 업로드 섹션 */}
          <div className="excel-upload-section">
            <h4>엑셀 일괄 업로드</h4>
            <p className="excel-upload-info">
              엑셀 형식: 날짜 | 이름 | 전화번호 | 코드
            </p>
            <div className="excel-upload-group">
              <input
                type="file"
                ref={fileInputRef}
                onChange={handleFileSelect}
                accept=".xlsx, .xls"
                style={{ display: 'none' }}
              />
              <button
                className="excel-select-btn"
                onClick={handleExcelButtonClick}
                disabled={loading}
              >
                <FontAwesomeIcon icon={faFileExcel} />
                {excelFile ? excelFile.name : '파일 선택'}
              </button>
              <button
                className="excel-upload-btn"
                onClick={handleExcelUpload}
                disabled={!excelFile || loading}
              >
                {loading ? '업로드 중...' : '업로드'}
              </button>
            </div>
            {uploadResult && (
              <div className="upload-result">
                <p>총 {uploadResult.total}건 / 성공 {uploadResult.successCount}건 / 실패 {uploadResult.failedCount}건</p>
              </div>
            )}
          </div>

          <div className="cancle-save-btns">
            <button className="cancleBtn" onClick={onClose}>
              취소
            </button>
            <button
              className={canSave ? "saveBtn active" : "saveBtn"}
              onClick={handleSubmit}
              disabled={!canSave || isSubmitting}
            >
              {isSubmitting ? "저장 중..." : "저장"}
            </button>
            {modalOpen && (
              <ConfirmSaveModal
                message="정상적으로 저장되었습니다"
                onConfirm={() => setModalOpen(false)}
              />
            )}
          </div>
        </div>
        {loading && <p className="calendar-loading">Loading...</p>}
        {error && <p className="calendar-error-message">{error}</p>}
      </div>
    </div>
  );
};

export default DataInputModal;
