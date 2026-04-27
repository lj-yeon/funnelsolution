/**
 * 광고비 관리 메인 컴포넌트
 *
 * 역할:
 * - 오른쪽 검색 패널 (병원 검색, 광고제목 검색, 탭 버튼) 관리
 * - 공통 상태 관리 (formData, searchStatus 등)
 * - ExpenseInput과 ExpenseHistory 컴포넌트를 조건부 렌더링
 */

// 1. React 및 React 내장 훅 (가장 먼저 로드)
import React, { useState, useEffect, useCallback, useMemo } from "react";

// 2. 외부 라이브러리
import axios from "axios";

// 3. 내부 컴포넌트 (상위 → 하위 순서)
import TitleBox from "../../../components/TitleBox";
import ExpenseInput from "./components/input/ExpenseInput";
import ExpenseHistory from "./components/history/ExpenseHistory";
import CustomDropdown from "./components/shared/CustomDropdown/CustomDropdown";
import AdExcelUpload from "./components/shared/AdExcelUpload/AdExcelUpload";

// 4. CSS 파일 (마지막에 로드하여 스타일 적용)
import "./index.css";

function AdvertisingExpenseInput() {
  // ===== 공통 상태 =====

  // 현재 활성화된 뷰 모드 (input: 광고비 입력, history: 히스토리 조회)
  const [view, setView] = useState(() => {
    return localStorage.getItem("advertisingExpense_view") || "input";
  });

  // 검색 조건을 담는 폼 데이터
  const [formData, setFormData] = useState({
    search_hospital_name_id: "",
    search_title: "",
  });

  // 검색 버튼 클릭 상태를 전달하는 플래그
  const [searchStatus, setSearchStatus] = useState(false);

  // 드롭다운에 표시할 병원 목록
  const [hospitals, setHospitals] = useState([]);

  // ===== HISTORY 관련 상태 =====
  const [totalValue, setTotalValue] = useState(0);

  // 에러 상태 (로딩은 각 컴포넌트에서 독립적으로 처리)
  const [errorMessage, setErrorMessage] = useState("");

  // ===== 공통 함수 =====

  /**
   * 검색 버튼 클릭 핸들러
   */
  const searchHandler = useCallback(() => {
    setSearchStatus(true);
  }, []);

  /**
   * 입력 필드 변경 핸들러
   * @param {Event} e - 입력 이벤트
   */
  const handleChange = useCallback((e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  }, []);

  /**
   * 드롭다운 선택 변경 핸들러
   * @param {string} name - 필드명
   * @param {any} value - 선택된 값
   */
  const handleDropdownChange = useCallback((name, value) => {
    setFormData((prev) => ({ ...prev, [name]: value }));
  }, []);

  /**
   * 뷰 모드 변경 핸들러
   * @param {string} newView - 새로운 뷰 모드 (input|history)
   */
  const handleViewChange = useCallback((newView) => {
    setView(newView);
  }, []);

  // ===== useMemo =====

  /**
   * 병원 드롭다운 옵션 생성
   */
  const hospitalOptions = useMemo(() => {
    return [{ value: "", label: "병원 전체 목록" }, ...hospitals];
  }, [hospitals]);

  /**
   * 현재 뷰에 따른 서브메뉴 제목
   */
  const submenuTitle = useMemo(() => {
    return view === "input" ? "광고비 입력" : "광고비 히스토리";
  }, [view]);

  // ===== useEffect =====

  // 뷰 상태 변경 시 localStorage에 저장
  useEffect(() => {
    localStorage.setItem("advertisingExpense_view", view);
  }, [view]);

  // 병원 데이터 초기 로드 (병렬 처리를 위해 ExpenseInput과 독립적으로 실행)
  useEffect(() => {
    const fetchHospitals = async () => {
      try {
        setErrorMessage("");
        const response = await axios.get("/api/adexpense/hospitals");

        if (response.data.success) {
          const hospitalData = response.data.data || {};
          const hospitalItems = hospitalData.items || [];

          const hospitalOptions = hospitalItems.map((hospital) => ({
            value: hospital.id,
            label: hospital.name,
          }));
          setHospitals(hospitalOptions);
        } else {
          const errorMsg =
            response.data.msg || "병원 데이터를 불러올 수 없습니다";
          console.error("병원 데이터 로드 실패:", errorMsg);
          setErrorMessage(errorMsg);
          setHospitals([]);
        }
      } catch (error) {
        const errorMsg =
          error.response?.data?.msg ||
          "병원 데이터를 불러오는 중 오류가 발생했습니다";
        console.error("병원 데이터 로드 에러:", errorMsg, error);
        setErrorMessage(errorMsg);
        setHospitals([]);
      }
    };

    fetchHospitals();
  }, []);

  return (
    <div className="advertising-expenses container-flex">
      <div className="container-left">
        <TitleBox mainmenu="광고비관리" submenu={submenuTitle} />

        {/* 컴포넌트 조건부 렌더링 */}
        {view === "input" && (
          <ExpenseInput
            formData={formData}
            searchStatus={searchStatus}
            setSearchStatus={setSearchStatus}
          />
        )}

        {view === "history" && (
          <ExpenseHistory
            formData={formData}
            searchStatus={searchStatus}
            setSearchStatus={setSearchStatus}
            totalValue={totalValue}
            setTotalValue={setTotalValue}
          />
        )}
      </div>

      {/* 오른쪽 검색 패널 */}
      <div className="container-right">
        <div className="container-right-top">
          {/* 탭 버튼 */}
          <div className="tab-buttons">
            <button
              className={view === "input" ? "active" : ""}
              onClick={() => handleViewChange("input")}
            >
              광고비 입력
            </button>
            <button
              className={view === "history" ? "active" : ""}
              onClick={() => handleViewChange("history")}
            >
              광고비 히스토리
            </button>
          </div>
          <div className="search-group">
            {/* 에러 메시지 표시 */}
            {errorMessage && (
              <div className="error-message">{errorMessage}</div>
            )}

            <div className="search-hospital">
              <CustomDropdown
                options={hospitalOptions}
                selectedValue={formData.search_hospital_name_id || ""}
                onChange={(value) =>
                  handleDropdownChange("search_hospital_name_id", value)
                }
                bigDrop={1}
                search={1}
              />
            </div>
            <div className="search-title-box">
              <input
                type="text"
                name="search_title"
                className="search-title"
                value={formData.search_title || ""}
                onChange={handleChange}
                placeholder="광고 제목을 검색하세요"
              />
              <button
                type="button"
                className="search-btn"
                onClick={searchHandler}
              >
                검색
              </button>
            </div>
            <AdExcelUpload />
          </div>
        </div>

        <div className="container-right-bottom">
          {/* 히스토리 뷰에서만 표시되는 총 합계 */}
          {view === "history" && (
            <div className="total-box">
              <h4>검색된 광고비 총 합계</h4>
              <p className="total-value">
                <span>{(totalValue ?? 0).toLocaleString()}</span> 원
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default React.memo(AdvertisingExpenseInput);
