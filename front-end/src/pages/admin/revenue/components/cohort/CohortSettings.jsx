// 1. React 및 React 내장 훅
import React, {
  useState,
  useCallback,
  useMemo,
} from "react";

// 2. 외부 라이브러리
import axios from "axios";

// 3. 내부 컴포넌트
import TitleBox from "../../../../../components/TitleBox";
import AlertModal from "../../../../../components/AlertModal";
import HospitalFilter from "../HospitalFilter";
import CohortFilter from "./CohortFilter";

// 4. CSS 파일
import "./CohortSettings.css";

// API 호출 함수들을 컴포넌트 외부로 분리
const fetchCohortData = async (selectedHospital, selectedCohort) => {
  const response = await axios.get("/api/admin/revenue/cohort/list", {
    params: {
      hospital_name_id: selectedHospital,
      cohort: Number(selectedCohort.cohort),
    },
  });
  return response.data;
};

const updateCohortData = async (id, fieldKey, value) => {
  const response = await axios.put(`/api/admin/revenue/cohort/list/${id}`, {
    [fieldKey]: value,
  });
  return response.data;
};

const updateCohortWithDates = async (id, cohortData) => {
  const response = await axios.put(`/api/admin/revenue/cohort/list/${id}`, {
    cohort: cohortData.cohort,
    start_date: new Date(cohortData.start_date),
    end_date: new Date(cohortData.end_date),
  });
  return response.data;
};

const createNewCohortData = async (cohortData) => {
  const response = await axios.post("/api/admin/revenue/list", cohortData);
  return response.data;
};

// 숫자 포맷팅 유틸리티 함수들
const formatNumber = (value) => {
  if (value === null || value === undefined || value === "") return "";
  const number = parseInt(value.toString().replace(/,/g, ""), 10);
  return isNaN(number) ? "" : number.toLocaleString();
};

const unformatNumber = (value) => {
  return value.toString().replace(/,/g, "");
};

// 날짜 차이 계산 유틸리티 함수
const calculateDateDifference = (startDate, endDate) => {
  if (!startDate || !endDate) return null;
  const start = new Date(startDate);
  const end = new Date(endDate);
  const diffTime = Math.abs(end - start);
  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24)) + 1; // +1 to include both start and end dates
  return diffDays;
};

// 날짜 범위 표시 함수
const formatDateRange = (startDate, endDate) => {
  const days = calculateDateDifference(startDate, endDate);
  return days ? `(${days}일)` : "";
};

// 필드 정의를 상수로 분리
const COHORT_FIELDS = [
  { key: "targetRevenue", label: "목표 매출" },
  { key: "depositAmount", label: "병원 입금액" },
  { key: "targetActual", label: "목표 실비" },
  { key: "dbAdBudget", label: "DB 광고 예산" },
  { key: "displayAdBudget", label: "노출 광고 예산" },
  { key: "directorCardSpending", label: "원장님 카드 지출" },
];


const CohortSettings = ({ setRecommendedCohort, recommendedCohort }) => {
  // State 통합 - 관련있는 상태들을 그룹화
  const [cohortData, setCohortData] = useState({
    data: [],
    editState: {},
    cohortOptions: [],
  });


  const [filters, setFilters] = useState({
    selectedHospital: "",
    selectedCohort: "",
    prevCohort: null,
  });

  const [uiState, setUiState] = useState({
    isLoading: false,
    errorMessage: null,
    showAlert: false,
    showDeleteBox: false,
    showCohortModal: false,
  });

  const [deleteTarget, setDeleteTarget] = useState({});

  // 안정적인 함수 참조를 위한 useCallback
  const handleSetSelectedHospital = useCallback((value) => {
    setFilters(prev => ({ ...prev, selectedHospital: value }));
    // 병원 변경 시에만 데이터 초기화, 테이블 데이터는 보존
  }, []);

  const handleSetData = useCallback((value) => {
    setCohortData(prev => ({ ...prev, data: value }));
  }, []);

  const handleSetSelectedCohort = useCallback((value) => {
    setFilters(prev => ({ ...prev, selectedCohort: value }));
  }, []);

  const handleSetCohortOptions = useCallback((value) => {
    setCohortData(prev => ({
      ...prev,
      cohortOptions: value
      // 테이블 데이터(data)는 보존하여 덮어쓰지 않음
    }));
  }, []);

  // API 호출 최적화 - useCallback으로 메모이제이션
  const fetchCohortDataHandler = useCallback(async () => {
    if (!filters.selectedHospital) {
      setUiState(prev => ({ ...prev, showAlert: true }));
      return;
    }

    if (!filters.selectedCohort) {
      setUiState(prev => ({ ...prev, showCohortModal: true }));
      return;
    }

    setUiState(prev => ({ ...prev, isLoading: true, errorMessage: null }));
    
    try {
      const responseData = await fetchCohortData(
        filters.selectedHospital,
        filters.selectedCohort
      );

      setFilters(prev => ({ 
        ...prev, 
        prevCohort: Number(filters.selectedCohort.cohort) 
      }));


      // 데이터 처리 로직을 별도 함수로 분리
      const processedData = processResponseData(responseData, filters.selectedHospital);

      setCohortData(prev => {
        const newData = {
          ...prev,
          data: processedData,
          editState: createInitialEditState(processedData),
        };
        return newData;
      });

    } catch (error) {
      const errorMessage = error.response?.data?.msg || "데이터를 가져오는 중 오류가 발생했습니다.";
      setUiState(prev => ({ ...prev, errorMessage }));
    } finally {
      setUiState(prev => ({ ...prev, isLoading: false }));
    }
  }, [filters.selectedHospital, filters.selectedCohort]);

  // 데이터 처리 함수들을 useMemo로 최적화
  const processResponseData = useMemo(() => (responseData, selectedHospital) => {

    // API 응답 구조 확인: {success, data: 실제데이터, msg}
    let actualData = responseData;

    // 중첩 구조인 경우 실제 데이터 추출
    if (responseData && responseData.data && typeof responseData.data === 'object') {
      actualData = responseData.data;
    }

    if (Array.isArray(actualData)) {
      return actualData;
    } else if (actualData && typeof actualData === 'object') {
      return [actualData];
    } else {
      return [
        {
          id: "temp",
          hospital_name_id: selectedHospital,
          ...COHORT_FIELDS.reduce((acc, field) => {
            acc[field.key] = 0;
            return acc;
          }, {}),
        },
      ];
    }
  }, []);

  const createInitialEditState = useMemo(() => (data) => {
    return data.reduce((acc, item) => {
      acc[item.id] = COHORT_FIELDS.reduce((fieldAcc, field) => {
        fieldAcc[field.key] = false;
        return fieldAcc;
      }, {});
      return acc;
    }, {});
  }, []);

  // 삭제 관련 핸들러들을 useCallback으로 최적화
  const handleDelete = useCallback((id, fieldKey, fieldLabel) => {
    setDeleteTarget({
      id,
      fieldKey,
      message: `${fieldLabel} 값을 0으로 설정하시겠습니까?`,
    });
    setUiState(prev => ({ ...prev, showDeleteBox: true }));
  }, []);

  const handleCancelDelete = useCallback(() => {
    setUiState(prev => ({ ...prev, showDeleteBox: false }));
  }, []);

  const handleConfirmDelete = useCallback(async () => {
    const { id, fieldKey } = deleteTarget;

    try {
      const updatedData = cohortData.data.map((item) =>
        item.id === id
          ? { ...item, [fieldKey]: 0 }
          : item
      );

      await updateCohortData(id, fieldKey, 0);

      setCohortData(prev => ({ ...prev, data: updatedData }));
    } catch (error) {
      const errorMessage = error.response?.data?.msg || "삭제 중 오류가 발생했습니다.";
      setUiState(prev => ({ ...prev, errorMessage }));
    } finally {
      setUiState(prev => ({ ...prev, showDeleteBox: false }));
    }
  }, [deleteTarget, cohortData.data]);


  // 편집 토글 핸들러 최적화
  const handleEditToggle = useCallback(async (id, fieldKey) => {
    const isEditing = cohortData.editState[id]?.[fieldKey] || false;

    if (isEditing) {
      try {
        const updatedItem = cohortData.data.find((item) => item.id === id);

        if (id === "temp") {
          const newData = await createNewCohortData(updatedItem);
          
          setCohortData(prev => ({
            ...prev,
            data: prev.data.map((item) =>
              item.id === "temp" ? { ...item, id: newData.id } : item
            ),
          }));

          alert("새 데이터를 성공적으로 생성하였습니다.");
        } else {
          const newCohort = updatedItem.cohort;
          const existingCohort = cohortData.cohortOptions.some(
            (option) => option.cohort === newCohort
          );

          if (existingCohort && filters.prevCohort !== newCohort) {
            alert("이미 있는 기수입니다.");
            return;
          }

          if (fieldKey === "cohort") {
            await updateCohortWithDates(id, {
              cohort: updatedItem.cohort,
              start_date: updatedItem.start_date,
              end_date: updatedItem.end_date,
            });

            // 데이터 새로고침
            await fetchCohortData(
              filters.selectedHospital,
              filters.selectedCohort
            );

            alert("기수 수정이 완료되었습니다.");
          } else if (fieldKey === "dateRange") {
            // 기간 설정 저장 - 시작날짜와 마감날짜 모두 업데이트
            await updateCohortWithDates(id, {
              cohort: updatedItem.cohort,
              start_date: updatedItem.start_date,
              end_date: updatedItem.end_date,
            });

            // 데이터 새로고침
            await fetchCohortData(
              filters.selectedHospital,
              filters.selectedCohort
            );

            alert("기간 설정이 완료되었습니다.");
          } else {
            await updateCohortData(id, fieldKey, updatedItem[fieldKey]);
          }
        }
      } catch (error) {
        const errorMessage = error.response?.data?.msg || `${fieldKey} 저장 중 오류가 발생했습니다.`;
        alert(errorMessage);
      }
    }

    setCohortData(prev => ({
      ...prev,
      editState: {
        ...prev.editState,
        [id]: {
          ...prev.editState[id],
          [fieldKey]: !isEditing,
        },
      },
    }));
  }, [cohortData.editState, cohortData.data, cohortData.cohortOptions, filters.prevCohort]);

  // 입력 변경 핸들러 최적화
  const handleInputChange = useCallback((itemId, fieldKey, rawValue) => {
    const numericValue = parseInt(unformatNumber(rawValue), 10) || 0;
    setCohortData(prev => ({
      ...prev,
      data: prev.data.map((row) =>
        row.id === itemId
          ? { ...row, [fieldKey]: numericValue }
          : row
      ),
    }));
  }, []);

  const handleDateChange = useCallback((itemId, fieldKey, value) => {
    setCohortData(prev => ({
      ...prev,
      data: prev.data.map((row) =>
        row.id === itemId
          ? { ...row, [fieldKey]: value }
          : row
      ),
    }));
  }, []);

  const handleDateValidation = useCallback((itemId, fieldKey) => {
    setCohortData(prev => {
      const currentData = prev.data.find(row => row.id === itemId);

      // 마감날짜 blur 시 시작날짜보다 늦은지 확인
      if (fieldKey === 'end_date' && currentData && currentData.start_date && currentData.end_date) {
        const startDate = new Date(currentData.start_date);
        const endDate = new Date(currentData.end_date);

        if (endDate <= startDate) {
          alert('마감날짜는 시작날짜보다 늦은 날짜로 설정해야 합니다.');
          // 기존 값으로 복구 (또는 빈 값으로 초기화)
          return {
            ...prev,
            data: prev.data.map((row) =>
              row.id === itemId
                ? { ...row, end_date: '' }
                : row
            ),
          };
        }
      }

      // 시작날짜 blur 시 마감날짜가 시작날짜보다 늦은지 확인
      if (fieldKey === 'start_date' && currentData && currentData.start_date && currentData.end_date) {
        const startDate = new Date(currentData.start_date);
        const endDate = new Date(currentData.end_date);

        if (startDate >= endDate) {
          alert('시작날짜는 마감날짜보다 이른 날짜로 설정해야 합니다.');
          // 마감날짜를 자동으로 초기화
          return {
            ...prev,
            data: prev.data.map((row) =>
              row.id === itemId
                ? { ...row, end_date: '' }
                : row
            ),
          };
        }
      }

      return prev;
    });
  }, []);

  const handleCohortNumberChange = useCallback((itemId, value) => {
    // 빈 값 허용 (입력 중)
    if (value === "") {
      setCohortData(prev => ({
        ...prev,
        data: prev.data.map((row) =>
          row.id === itemId
            ? { ...row, cohort: "" }
            : row
        ),
      }));
      return;
    }

    const numValue = parseInt(value, 10);

    // 음수 및 0 차단
    if (numValue < 1) {
      setUiState(prev => ({
        ...prev,
        showAlert: true,
        alertMessage: "기수는 1 이상의 양수만 입력 가능합니다."
      }));
      return;
    }

    // 기수 중복 검증 - 현재 병원의 다른 기수들과 비교
    const existingCohorts = cohortData.cohortOptions
      .filter(option => option.value !== 0) // "기수 전체" 제외
      .map(option => option.value);

    // 현재 수정 중인 항목의 기존 기수는 제외
    const currentItem = cohortData.data.find(row => row.id === itemId);
    const otherCohorts = existingCohorts.filter(cohort => cohort !== currentItem?.cohort);

    if (otherCohorts.includes(numValue)) {
      const existingCohortsText = otherCohorts.sort((a, b) => a - b).join(", ");
      setUiState(prev => ({
        ...prev,
        showAlert: true,
        alertMessage: `기수 ${numValue}는 이미 존재합니다.\n\n현재 등록된 기수: ${existingCohortsText}\n\n다른 기수를 입력해주세요.`
      }));
      return;
    }

    setCohortData(prev => ({
      ...prev,
      data: prev.data.map((row) =>
        row.id === itemId
          ? { ...row, cohort: numValue }
          : row
      ),
    }));
  }, [cohortData.cohortOptions, cohortData.data]);





  return (
    <div className="tab-setting container-left">
      <TitleBox mainmenu="관리자페이지" submenu={"기수별 매출 및 실비 설정"} />

      <div className="hospital-filter-temp">
        <div className="filter-flex-row">
          <HospitalFilter
            selectedHospital={filters.selectedHospital}
            setSelectedHospital={handleSetSelectedHospital}
            setRecommendedCohort={setRecommendedCohort}
            setData={handleSetData}
            setSelectedCohort={handleSetSelectedCohort}
            setCohortOptions={handleSetCohortOptions}
          />
          {filters.selectedHospital && (
            <CohortFilter
              selectedCohort={filters.selectedCohort}
              setSelectedCohort={(value) => setFilters(prev => ({ ...prev, selectedCohort: value }))}
              selectedHospital={filters.selectedHospital}
              setRecommendedCohort={setRecommendedCohort}
              cohortOptions={cohortData.cohortOptions}
              setCohortOptions={handleSetCohortOptions}
            />
          )}
        </div>
        <div>
          <button onClick={fetchCohortDataHandler} className="search-btn">
            검색
          </button>
        </div>
      </div>

      <table className="data-table">
        <thead>
          <tr>
            <th>항목</th>
            <th>값</th>
            <th>상태</th>
          </tr>
        </thead>
        <tbody>
          {cohortData.data && cohortData.data.length > 0 ? (
            cohortData.data.map((item) => (
              <React.Fragment key={item.id}>
                {COHORT_FIELDS.map((field) => (
                <tr key={`${field.key}-${item.id}`}>
                  <td>{field.label}</td>
                  <td>
                    <input
                      type="text"
                      value={formatNumber(item[field.key])}
                      className={`form-control ${
                        cohortData.editState[item.id]?.[field.key] ? "rev-edited-mode" : ""
                      }`}
                      readOnly={!cohortData.editState[item.id]?.[field.key]}
                      onChange={(e) => handleInputChange(item.id, field.key, e.target.value)}
                      onBlur={(e) => handleInputChange(item.id, field.key, e.target.value)}
                    />
                  </td>
                  <td>
                    <button
                      className="list-save-btn"
                      onClick={() => handleEditToggle(item.id, field.key)}
                    >
                      {cohortData.editState[item.id]?.[field.key] ? "저장" : "수정"}
                    </button>
                    <button
                      className="rev-list-delete-btn"
                      style={{ marginLeft: "10px" }}
                      onClick={() => handleDelete(item.id, field.key, field.label)}
                    >
                      삭제
                    </button>
                  </td>
                </tr>
                ))}

                <tr key={`cohort-number-${item.id}`}>
                  <td>기수</td>
                  <td>
                    <input
                      type="number"
                      min="1"
                      value={item.cohort || ""}
                      placeholder={`기수 입력${recommendedCohort ? ` (추천: ${recommendedCohort})` : ""}`}
                      className="form-control"
                      readOnly={!cohortData.editState[item.id]?.cohort}
                      onChange={(e) => handleCohortNumberChange(item.id, e.target.value)}
                    />
                  </td>
                  <td>
                    <button
                      className="list-save-btn"
                      onClick={() => handleEditToggle(item.id, "cohort")}
                    >
                      {cohortData.editState[item.id]?.cohort ? "저장" : "수정"}
                    </button>
                  </td>
                </tr>

                <tr key={`cohort-dates-start-${item.id}`} className="date-row-start date-row">
                  <td rowSpan={2}>기간 설정</td>
                  <td>
                    <input
                      type="date"
                      value={item.start_date?.slice(0, 10) || ""}
                      className="form-control date-input"
                      readOnly={!cohortData.editState[item.id]?.dateRange}
                      onChange={(e) => handleDateChange(item.id, "start_date", e.target.value)}
                      onBlur={() => handleDateValidation(item.id, "start_date")}
                    />
                  </td>
                  <td rowSpan={2}>
                    <button
                      className="list-save-btn"
                      onClick={() => handleEditToggle(item.id, "dateRange")}
                    >
                      {cohortData.editState[item.id]?.dateRange ? "저장" : "수정"}
                    </button>
                  </td>
                </tr>
                <tr key={`cohort-dates-end-${item.id}`} className="date-row">
                  <td className="date-input-wrapper">
                    <input
                      type="date"
                      value={item.end_date?.slice(0, 10) || ""}
                      min={item.start_date?.slice(0, 10) || ""}
                      className="form-control date-input"
                      readOnly={!cohortData.editState[item.id]?.dateRange}
                      onChange={(e) => handleDateChange(item.id, "end_date", e.target.value)}
                      onBlur={() => handleDateValidation(item.id, "end_date")}
                    />
                    <span className="date-range-display">
                      {formatDateRange(item.start_date, item.end_date)}
                    </span>
                  </td>
                </tr>
              </React.Fragment>
            ))
          ) : (
            <tr>
              <td colSpan="3">테이블에 표시할 데이터가 없습니다.</td>
            </tr>
          )}
        </tbody>
      </table>


      {uiState.showAlert && (
        <AlertModal
          message="병원을 선택해주세요."
          onConfirm={() => setUiState(prev => ({ ...prev, showAlert: false }))}
        />
      )}
      {uiState.showCohortModal && (
        <AlertModal
          message="기수를 선택하세요."
          onConfirm={() => setUiState(prev => ({ ...prev, showCohortModal: false }))}
        />
      )}

      {uiState.showDeleteBox && (
        <AlertModal
          message={deleteTarget.message || "값을 0으로 설정하시겠습니까?"}
          onCancel={handleCancelDelete}
          onConfirm={handleConfirmDelete}
        />
      )}
    </div>
  );
};

export default CohortSettings;
