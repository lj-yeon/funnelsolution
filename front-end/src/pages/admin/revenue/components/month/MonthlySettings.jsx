// 1. React 및 React 내장 훅
import React, {
  useState,
  useEffect,
  useCallback,
  useMemo,
} from "react";

// 2. 외부 라이브러리
import axios from "axios";

// 3. 내부 컴포넌트
import TitleBox from "../../../../../components/TitleBox";
import AlertModal from "../../../../../components/AlertModal";
import YearFilter from "./YearFilter";
import HospitalFilter from "../HospitalFilter";
import MonthFilter from "./MonthFilter";

// 4. CSS 파일
import "./MonthlySettings.css";

// API 호출 함수들을 컴포넌트 외부로 분리
const fetchMonthlyRevenueData = async (selectedHospital, selectedYear, selectedMonth) => {
  const response = await axios.get("/api/admin/revenue/list", {
    params: {
      year: selectedYear,
      month: selectedMonth,
      hospital_name_id: selectedHospital,
    },
  });
  return response.data;
};

const updateMonthlyRevenueData = async (id, fieldKey, value) => {
  const response = await axios.put(`/api/admin/revenue/list/${id}`, {
    [fieldKey]: value,
  });
  return response.data;
};

const createNewMonthlyRevenueData = async (revenueData) => {
  const response = await axios.post("/api/admin/revenue/list", revenueData);
  return response.data;
};

// 필드 정의를 상수로 분리
const MONTHLY_REVENUE_FIELDS = [
  { key: "targetRevenue", label: "목표 매출" },
  { key: "depositAmount", label: "병원 입금액" },
  { key: "targetActual", label: "목표 실비" },
  { key: "dbAdBudget", label: "DB 광고 예산" },
  { key: "displayAdBudget", label: "노출 광고 예산" },
  { key: "directorCardSpending", label: "원장님 카드 지출" },
];

// 숫자 포맷팅 유틸리티 함수들
const formatNumber = (value) => {
  if (value === null || value === undefined || value === "") return "";
  const number = parseInt(value.toString().replace(/,/g, ""), 10);
  return isNaN(number) ? "" : number.toLocaleString();
};

const unformatNumber = (value) => {
  return value.toString().replace(/,/g, "");
};


// 한국 시간 유틸리티 함수
const getCurrentKoreaDate = () => {
  const now = new Date();
  const koreaTimeOffset = 9 * 60 * 60 * 1000; // UTC+9
  return new Date(now.getTime() + koreaTimeOffset);
};

const MonthlySettings = () => {
  // State 통합 - 관련있는 상태들을 그룹화
  const [monthlyRevenueData, setMonthlyRevenueData] = useState({
    data: [],
    editState: {},
  });


  const [dateFilters, setDateFilters] = useState({
    selectedHospital: "",
    selectedYear: "",
    selectedMonth: "",
  });

  const [uiState, setUiState] = useState({
    isLoading: false,
    errorMessage: null,
    showAlert: false,
    showDeleteBox: false,
  });

  const [deleteTarget, setDeleteTarget] = useState({});

  // 한국 시간 설정 - 초기화 최적화
  useEffect(() => {
    const kstDate = getCurrentKoreaDate();
    setDateFilters(prev => ({
      ...prev,
      selectedYear: kstDate.getFullYear().toString(),
      selectedMonth: (kstDate.getMonth() + 1).toString().padStart(2, "0"),
    }));
  }, []);

  // API 호출 최적화 - useCallback으로 메모이제이션
  const fetchMonthlyRevenueDataHandler = useCallback(async () => {
    if (!dateFilters.selectedHospital) {
      setUiState(prev => ({ ...prev, showAlert: true }));
      return;
    }

    setUiState(prev => ({ ...prev, isLoading: true, errorMessage: null }));
    
    try {
      const responseData = await fetchMonthlyRevenueData(
        dateFilters.selectedHospital,
        dateFilters.selectedYear,
        dateFilters.selectedMonth
      );

      // 데이터 처리 로직을 별도 함수로 분리
      const processedData = processMonthlyResponseData(responseData, dateFilters);
      
      setMonthlyRevenueData({
        data: processedData,
        editState: createInitialEditState(processedData),
      });

    } catch (error) {
      const errorMessage = error.response?.data?.msg || "데이터를 가져오는 중 오류가 발생했습니다.";
      setUiState(prev => ({ ...prev, errorMessage }));
    } finally {
      setUiState(prev => ({ ...prev, isLoading: false }));
    }
  }, [dateFilters.selectedHospital, dateFilters.selectedYear, dateFilters.selectedMonth]);

  // 데이터 처리 함수들을 useMemo로 최적화
  const processMonthlyResponseData = useMemo(() => (responseData, dateFilters) => {
    let data = responseData.data || responseData;
    
    // 데이터가 없을 경우 기본값으로 항목 생성 (서버에는 POST하지 않음)
    return data.length > 0
      ? data
      : [
          {
            id: "temp", // 임시 ID
            hospital_name_id: dateFilters.selectedHospital,
            year: dateFilters.selectedYear,
            month: dateFilters.selectedMonth,
            ...MONTHLY_REVENUE_FIELDS.reduce((acc, field) => {
              acc[field.key] = 0; // 기본값 0 설정
              return acc;
            }, {}),
          },
        ];
  }, []);

  const createInitialEditState = useMemo(() => (data) => {
    return data.reduce((acc, item) => {
      acc[item.id] = MONTHLY_REVENUE_FIELDS.reduce((fieldAcc, field) => {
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
      const updatedData = monthlyRevenueData.data.map((item) =>
        item.id === id
          ? { ...item, [fieldKey]: 0 }
          : item
      );

      await updateMonthlyRevenueData(id, fieldKey, 0);

      setMonthlyRevenueData(prev => ({ ...prev, data: updatedData }));
      alert(`${fieldKey} 값이 0으로 설정되었습니다.`);
    } catch (error) {
      const errorMessage = error.response?.data?.msg || `${fieldKey} 값 업데이트 중 오류가 발생했습니다.`;
      alert(errorMessage);
    } finally {
      setUiState(prev => ({ ...prev, showDeleteBox: false }));
    }
  }, [deleteTarget, monthlyRevenueData.data]);


  // 편집 토글 핸들러 최적화
  const handleEditToggle = useCallback(async (id, fieldKey) => {
    const isEditing = monthlyRevenueData.editState[id]?.[fieldKey] || false;

    if (isEditing) {
      try {
        const updatedItem = monthlyRevenueData.data.find((item) => item.id === id);

        if (id === "temp") {
          // 새 데이터 생성
          const newData = await createNewMonthlyRevenueData(updatedItem);
          
          setMonthlyRevenueData(prev => ({
            ...prev,
            data: prev.data.map((item) =>
              item.id === "temp" ? { ...item, id: newData.id } : item
            ),
          }));

          alert("새 데이터를 성공적으로 생성하였습니다.");
        } else {
          // 기존 데이터 업데이트
          await updateMonthlyRevenueData(id, fieldKey, updatedItem[fieldKey]);
          alert(`${fieldKey} 수정이 완료되었습니다.`);
        }
      } catch (error) {
        const errorMessage = error.response?.data?.msg || `${fieldKey} 저장 중 오류가 발생했습니다.`;
        alert(errorMessage);
      }
    }

    setMonthlyRevenueData(prev => ({
      ...prev,
      editState: {
        ...prev.editState,
        [id]: {
          ...prev.editState[id],
          [fieldKey]: !isEditing,
        },
      },
    }));
  }, [monthlyRevenueData.editState, monthlyRevenueData.data]);

  // 입력 변경 핸들러 최적화
  const handleInputChange = useCallback((itemId, fieldKey, rawValue) => {
    const numericValue = parseInt(unformatNumber(rawValue), 10) || 0;
    setMonthlyRevenueData(prev => ({
      ...prev,
      data: prev.data.map((row) =>
        row.id === itemId
          ? { ...row, [fieldKey]: numericValue }
          : row
      ),
    }));
  }, []);



  return (
    <div className="tab-setting container-left">
      <TitleBox mainmenu="관리자페이지" submenu={"매출 및 실비 설정"} />
      <div className="hospital-filter-temp">
        <div className="filter-flex-row">
          <HospitalFilter
            selectedHospital={dateFilters.selectedHospital}
            setSelectedHospital={(value) => setDateFilters(prev => ({ ...prev, selectedHospital: value }))}
          />
          <YearFilter
            selectedYear={dateFilters.selectedYear}
            setSelectedYear={(value) => setDateFilters(prev => ({ ...prev, selectedYear: value }))}
          />
          <MonthFilter
            selectedMonth={dateFilters.selectedMonth}
            setSelectedMonth={(value) => setDateFilters(prev => ({ ...prev, selectedMonth: value }))}
          />
        </div>
        <div>
          <button onClick={fetchMonthlyRevenueDataHandler} className="search-btn">
            검색
          </button>
        </div>
      </div>

      <table className="data-table">
        <thead>
          <tr>
            <th style={{ width: "11%", paddingLeft: "10px" }}>정산</th>
            <th style={{ width: "14%" }}>금액</th>
            <th style={{ width: "8%", textAlign: "center" }}>금액입력상태</th>
          </tr>
        </thead>
        <tbody>
          {monthlyRevenueData.data.map((item) =>
            MONTHLY_REVENUE_FIELDS.map((field) => (
              <tr key={`${field.key}-${item.id}`}>
                <td style={{ paddingLeft: "10px" }}>{field.label}</td>
                <td>
                  <input
                    type="text"
                    value={formatNumber(item[field.key])}
                    className={`form-control ${
                      monthlyRevenueData.editState[item.id]?.[field.key] ? "rev-edited-mode" : ""
                    }`}
                    readOnly={!monthlyRevenueData.editState[item.id]?.[field.key]}
                    onChange={(e) => handleInputChange(item.id, field.key, e.target.value)}
                    onBlur={(e) => handleInputChange(item.id, field.key, e.target.value)}
                  />
                </td>

                <td
                  style={{
                    textAlign: "right",
                  }}
                >
                  <button
                    className="list-save-btn"
                    onClick={() => handleEditToggle(item.id, field.key)}
                  >
                    {monthlyRevenueData.editState[item.id]?.[field.key] ? "저장" : "수정"}
                  </button>
                  <button
                    style={{
                      marginLeft: "10px",
                      marginRight: "40px",
                    }}
                    className="rev-list-delete-btn"
                    onClick={() =>
                      handleDelete(item.id, field.key, field.label)
                    }
                  >
                    삭제
                  </button>
                </td>
              </tr>
            ))
          )}
        </tbody>
      </table>

      {uiState.showAlert && (
        <AlertModal
          message="병원을 선택해주세요."
          onConfirm={() => setUiState(prev => ({ ...prev, showAlert: false }))}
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

export default MonthlySettings;
