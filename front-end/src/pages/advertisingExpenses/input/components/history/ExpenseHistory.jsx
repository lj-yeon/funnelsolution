/**
 * 광고비 히스토리 컴포넌트
 *
 * 역할:
 * - 광고비 히스토리 목록 조회 및 표시
 * - 날짜 필터링 기능
 * - 광고비 수정 및 삭제 기능
 * - 페이지네이션 기능
 */

// 1. React 및 React 내장 훅 (가장 먼저 로드)
import React, {
  useState,
  useEffect,
  useCallback,
  useMemo,
} from "react";

// 2. 외부 라이브러리
import axios from "axios";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faTrash } from "@fortawesome/free-solid-svg-icons";

// 3. 내부 컴포넌트 (상위 → 하위 순서)
import AlertModal from "../../../../../components/AlertModal";
import ConfirmSaveModal from "../../../../../components/ConfirmSaveModal";
import DateFilter from "./DateFilter/DateFilter";
import Pagination from "../shared/Pagination/Pagination";
import Spinner from "../../../../../components/Spinner";

// 4. CSS 파일 (마지막에 로드하여 스타일 적용)
import "./ExpenseHistory.css";

function ExpenseHistory({
  formData = {},
  searchStatus,
  setSearchStatus,
  totalValue,
  setTotalValue,
}) {
  // ===== 상태 관리 =====

  // 히스토리 목록 데이터
  const [expense_history, setExpense_history] = useState([]);

  // 광고비 수정 데이터 ({id: {ad_spend}})
  const [ad_spendings_history, setAd_spendings_history] = useState({});

  // 선택된 행들 (삭제용)
  const [selectedRows, setSelectedRows] = useState([]);

  // 현재 수정 중인 코드 ID
  const [editing_code_id, setEditing_code_id] = useState(null);

  // 모달 상태
  const [isModalOpen, setIsModalOpen] = useState(false); // 삭제 확인 모달
  const [showModal, setShowModal] = useState(false); // 저장/오류 모달
  const [modalType, setModalType] = useState(""); // 모달 종류
  const [isLoading, setIsLoading] = useState(false);

  // 개별 버튼 저장 상태 관리 ({adSpendingId: 'idle'|'saving'|'completed'})
  const [saveStates, setSaveStates] = useState({});
  
  // 에러 및 성공 메시지 상태
  const [errorMessage, setErrorMessage] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  // 날짜 필터 관련 상태
  const defaultDateRange = useMemo(() => {
    const today = new Date();
    return {
      startDate: new Date(today.setDate(today.getDate() - 6)),
      endDate: new Date(),
    };
  }, []);

  const [customDateRange, setCustomDateRange] = useState(defaultDateRange);
  const [selectedDateOption, setSelectedDateOption] = useState("최근 7일");
  const [datePickerStatus, setDatePickerStatus] = useState(false);

  // 페이지네이션 상태
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [itemsPerPage] = useState(15);

  // ===== 함수 정의 =====

  /**
   * 모달 열기 함수
   * @param {string} type - 모달 타입 (success, error, delete_error, delete_success)
   * @param {string} message - 표시할 메시지
   */
  const openModal = useCallback((type, message = "") => {
    setModalType(type);
    setShowModal(true);
    
    switch (type) {
      case "success":
        setSuccessMessage(message || "광고비가 성공적으로 저장되었습니다.");
        setErrorMessage("");
        break;
      case "error":
        setErrorMessage(message || "광고비와 소진 일자를 모두 입력해주세요.");
        setSuccessMessage("");
        break;
      case "delete_error":
        setErrorMessage(message || "삭제할 항목을 선택하세요.");
        setSuccessMessage("");
        break;
      case "delete_success":
        setSuccessMessage(message || "선택한 항목이 삭제되었습니다.");
        setErrorMessage("");
        break;
      default:
        break;
    }
  }, []);

  /**
   * 모달 닫기 함수
   */
  const closeModal = useCallback(() => {
    setShowModal(false);
    setModalType("");
    setErrorMessage("");
    setSuccessMessage("");
  }, []);

  /**
   * 삭제 확인 모달 토글
   */
  const toggleModal = useCallback(() => {
    setIsModalOpen(!isModalOpen);
  }, [isModalOpen]);

  /**
   * 숫자 포맷팅 함수 (천단위 콤마)
   * @param {number} number - 포맷팅할 숫자
   * @returns {string} 포맷된 문자열
   */
  const formatNumber = useCallback((number) => {
    if (number === null || number === undefined || number === '') {
      return '0';
    }
    return number.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  }, []);

  /**
   * 날짜 포맷팅 함수 (YYYY-MM-DD)
   * @param {string} dateString - 날짜 문자열
   * @returns {string} 포맷된 날짜
   */
  const formatDate = useCallback((dateString) => {
    const date = new Date(dateString);
    return date.toISOString().split("T")[0];
  }, []);

  /**
   * 날짜시간 포맷팅 함수 (YYYY-MM-DD HH:mm:ss)
   * @param {string} dateString - 날짜시간 문자열
   * @returns {string} 포맷된 날짜시간
   */
  const formatDateTime = useCallback((dateString) => {
    // 유효성 검사
    if (!dateString || dateString === null || dateString === undefined) {
      return '-';
    }

    const date = new Date(dateString);

    // Invalid Date 체크
    if (isNaN(date.getTime())) {
      return '-';
    }

    // 백엔드 데이터를 그대로 표시
    const datePart = date.toISOString().split("T")[0];
    const timePart = date.toISOString().split("T")[1].split(".")[0];
    return `${datePart} ${timePart}`;
  }, []);

  /**
   * KST 날짜 포맷팅 함수
   * @param {Date} date - Date 객체
   * @returns {string|null} YYYY-MM-DD 형식 문자열
   */
  const formatDateKST = useCallback((date) => {
    if (!date) return null;
    return (
      date.getFullYear() +
      "-" +
      String(date.getMonth() + 1).padStart(2, "0") +
      "-" +
      String(date.getDate()).padStart(2, "0")
    );
  }, []);

  /**
   * 페이지 변경 핸들러
   * @param {number} page - 이동할 페이지 번호
   */
  const handlePageChange = useCallback(
    (page) => {
      if (page >= 1 && page <= totalPages) {
        setCurrentPage(page);
      }
    },
    [totalPages, formData?.search_title, formData?.search_hospital_name_id]
  );

  /**
   * 체크박스 선택 변경 핸들러
   * @param {number} id - 코드 ID
   */
  const handleCheckboxChange = useCallback((id) => {
    setSelectedRows((prevSelectedRows) =>
      prevSelectedRows.includes(id)
        ? prevSelectedRows.filter((rowId) => rowId !== id)
        : [...prevSelectedRows, id]
    );
  }, []);

  /**
   * 코드 데이터 변경 핸들러
   * @param {number} id - 코드 ID
   * @param {string} field - 변경할 필드명
   * @param {any} value - 새 값
   */
  const handleCodeChange = useCallback((id, field, value) => {
    setExpense_history((prevCodes) =>
      prevCodes.map((code) =>
        code.ad_spending_id === id ? { ...code, [field]: value } : code
      )
    );
  }, []);

  /**
   * 수정 모드 활성화
   * @param {number} id - 코드 ID
   */
  const handleEdit = useCallback((id) => {
    setEditing_code_id(id);
  }, []);

  /**
   * 광고비 변경 핸들러 (히스토리용)
   * @param {number} id - 코드 ID
   * @param {string} value - 입력된 값
   */
  const handleAdspendChangeHistory = useCallback(
    (id, value) => {
      const numericValue = value.replace(/,/g, "");
      if (!isNaN(numericValue)) {
        setAd_spendings_history((prev) => ({
          ...prev,
          [id]: {
            ...prev[id],
            ad_spend: numericValue,
          },
        }));
        handleCodeChange(id, "ad_spend", numericValue);
      }
    },
    [handleCodeChange]
  );

  /**
   * 히스토리 데이터 조회 API 호출 (일반 로드용 - 검색어 제외)
   */
  const fetchExpenseHistorySettings = useCallback(async () => {
    const startDateKST = formatDateKST(customDateRange.startDate);
    const endDateKST = formatDateKST(customDateRange.endDate);

    try {
      setIsLoading(true);
      const response = await axios.get("/api/adexpense/history", {
        params: {
          page: currentPage,
          limit: itemsPerPage,
          search_title: formData?.search_title || "",
          search_hospital_name_id: formData?.search_hospital_name_id || "",
          start_date: startDateKST,
          end_date: endDateKST,
        },
      });

      if (response.data.success) {
        const expensesData = response.data.data || {};
        const expenses = expensesData.items || [];
        const pagination = expensesData.pagination || {};
        const totalSpend = expensesData.totalAdSpend || 0;
        
        setExpense_history(expenses);
        setTotalPages(pagination.totalPages || 1);
        setCurrentPage(pagination.currentPage || 1);
        setTotalValue(totalSpend);
      } else {
        const errorMsg = response.data.msg || "알 수 없는 오류";
        console.error("데이터 로드 실패:", errorMsg);
        setExpense_history([]);
        setTotalPages(1);
        setCurrentPage(1);
        setTotalValue(0);
      }
    } catch (error) {
      const errorMsg =
        error.response?.data?.msg ||
        error.message ||
        "히스토리 데이터를 가져오는데 실패했습니다";
      console.error(errorMsg, error);

      setExpense_history([]);
      setTotalPages(1);
      setCurrentPage(1);
      setTotalValue(0);
    } finally {
      setIsLoading(false);
    }
  }, [
    currentPage,
    itemsPerPage,
    formData?.search_title,
    formData?.search_hospital_name_id,
    customDateRange,
    formatDateKST,
    setTotalValue,
  ]);

  /**
   * 검색 전용 API 호출 (검색 버튼 클릭 시)
   */
  const searchExpenseHistory = useCallback(async () => {
    const startDateKST = formatDateKST(customDateRange.startDate);
    const endDateKST = formatDateKST(customDateRange.endDate);

    try {
      setIsLoading(true);
      const response = await axios.get("/api/adexpense/history", {
        params: {
          page: 1, // 검색 시 첫 페이지로 리셋
          limit: itemsPerPage,
          search_title: formData?.search_title || "",
          search_hospital_name_id: formData?.search_hospital_name_id || "",
          start_date: startDateKST,
          end_date: endDateKST,
        },
      });

      if (response.data.success) {
        const expensesData = response.data.data || {};
        const expenses = expensesData.items || [];
        const pagination = expensesData.pagination || {};
        const totalSpend = expensesData.totalAdSpend || 0;
        
        setExpense_history(expenses);
        setTotalPages(pagination.totalPages || 1);
        setCurrentPage(1); // 검색 시 첫 페이지로 설정
        setTotalValue(totalSpend);
      } else {
        const errorMsg = response.data.msg || "알 수 없는 오류";
        console.error("검색 실패:", errorMsg);
        setExpense_history([]);
        setTotalPages(1);
        setCurrentPage(1);
        setTotalValue(0);
      }
    } catch (error) {
      const errorMsg =
        error.response?.data?.msg ||
        error.message ||
        "검색에 실패했습니다";
      console.error(errorMsg, error);

      setExpense_history([]);
      setTotalPages(1);
      setCurrentPage(1);
      setTotalValue(0);
    } finally {
      setIsLoading(false);
    }
  }, [formData?.search_title, formData?.search_hospital_name_id, customDateRange, formatDateKST, itemsPerPage, setTotalValue]);

  /**
   * 광고비 수정 저장 API 호출
   * @param {number} adSpendingId - ad_spending ID
   */
  const handleEditSave = useCallback(
    async (adSpendingId) => {
      const codeToUpdate = expense_history.find((code) => code.ad_spending_id === adSpendingId);

      // ad_spending_id가 없으면 수정할 수 없음
      if (!codeToUpdate.ad_spending_id) {
        openModal("error", "수정할 광고비 데이터를 찾을 수 없습니다.");
        return;
      }

      const updateFields = {
        id: codeToUpdate.ad_spending_id,
        ad_spend: Number(codeToUpdate.ad_spend),
        spend_date: new Date(codeToUpdate.spend_date).toISOString(),
      };

      try {
        // 개별 버튼 저장 상태 설정
        setSaveStates(prev => ({
          ...prev,
          [adSpendingId]: 'saving'
        }));

        const token = localStorage.getItem("token");
        const response = await axios.put(
          "/api/adexpense/update",
          updateFields,
          {
            headers: {
              Authorization: `Bearer ${token}`,
            },
          }
        );

        if (response.data.success) {
          // 저장 완료 상태로 변경
          setSaveStates(prev => ({
            ...prev,
            [adSpendingId]: 'completed'
          }));

          setExpense_history((prevCodes) =>
            prevCodes.map((code) =>
              code.ad_spending_id === adSpendingId
                ? { ...code, updated_at: response.data.data.updated_at }
                : code
            )
          );
          setEditing_code_id(null);

          // 1초 후 기본 상태로 복귀
          setTimeout(() => {
            setSaveStates(prev => ({
              ...prev,
              [adSpendingId]: 'idle'
            }));
          }, 1000);

        } else {
          setSaveStates(prev => ({
            ...prev,
            [adSpendingId]: 'idle'
          }));
          openModal("error", response.data.msg || "수정에 실패했습니다.");
        }
      } catch (error) {
        setSaveStates(prev => ({
          ...prev,
          [adSpendingId]: 'idle'
        }));
        const errorMsg =
          error.response?.data?.msg || "광고비 저장에 실패했습니다";
        console.error(errorMsg, error);
        openModal("error", errorMsg);
      }
    },
    [expense_history, openModal]
  );

  /**
   * 선택된 항목 삭제 API 호출
   */
  const handleDelete = useCallback(async () => {
    if (selectedRows.length === 0) {
      openModal("delete_error", "삭제할 항목을 선택하세요.");
      return;
    }

    // selectedRows에 이미 ad_spending_id가 저장되어 있으므로 직접 사용
    const adSpendingIds = selectedRows;

    if (adSpendingIds.length === 0) {
      openModal("delete_error", "삭제할 광고비 데이터를 찾을 수 없습니다.");
      return;
    }

    try {
      setIsLoading(true);
      const response = await axios.delete("/api/adexpense/delete", {
        data: { ids: adSpendingIds },
      });

      if (response.data.success) {
        openModal("delete_success", response.data.msg || "선택한 항목이 삭제되었습니다.");
        setExpense_history((prevCodes) =>
          prevCodes.filter((code) => !selectedRows.includes(code.ad_spending_id))
        );
        setSelectedRows([]);
        toggleModal();
      } else {
        openModal("error", response.data.msg || "삭제에 실패했습니다.");
      }
    } catch (error) {
      const errorMsg =
        error.response?.data?.msg || "선택 삭제에 실패했습니다";
      console.error(errorMsg, error);
      openModal("error", errorMsg);
    } finally {
      setIsLoading(false);
    }
  }, [selectedRows, openModal, toggleModal]);

  // ===== useEffect =====

  // 컴포넌트 마운트 시 및 검색 조건 변경 시 데이터 로드
  useEffect(() => {
    fetchExpenseHistorySettings();
  }, [fetchExpenseHistorySettings]);

  // 검색 상태 변경 시 검색 실행
  useEffect(() => {
    if (searchStatus) {
      searchExpenseHistory();
      setSearchStatus(false);
    }
  }, [searchStatus, searchExpenseHistory, setSearchStatus]);

  // 날짜 범위 변경 시 페이지 초기화
  useEffect(() => {
    setCurrentPage(1);
  }, [customDateRange, selectedDateOption]);

  return (
    <div className="expense-history">
      {/* 날짜 필터 및 삭제 버튼 */}
      <div className="date-filter-delete-expense">
        <DateFilter
          customDateRange={customDateRange}
          setCustomDateRange={setCustomDateRange}
          selectedDateOption={selectedDateOption}
          setSelectedDateOption={setSelectedDateOption}
          datePickerStatus={datePickerStatus}
          setDatePickerStatus={setDatePickerStatus}
          onFilterChange={fetchExpenseHistorySettings}
          filters={{}}
        />
        <button className="delete-btn" onClick={toggleModal}>
          <FontAwesomeIcon icon={faTrash} />
          <span>삭제</span>
        </button>
        {isModalOpen && (
          <AlertModal
            message="현재 선택한 코드를 정말 삭제하시겠습니까?"
            onConfirm={handleDelete}
            onCancel={toggleModal}
          />
        )}
      </div>

      {/* 히스토리 테이블 */}
      <div style={{ position: 'relative' }}>
        {isLoading && <Spinner />}
        <table>
        <thead>
          <tr>
            <th style={{ width: "8%" }}>선택</th>
            <th>광고제목</th>
            <th>매체</th>
            <th>광고비</th>
            <th>소진 일자</th>
            <th>수정 일자</th>
            <th>작성자</th>
            <th>상태</th>
          </tr>
        </thead>
        <tbody>
          {expense_history?.length > 0 ? (
            expense_history.map((code) => (
              <tr key={code.ad_spending_id}>
                <td style={{ textAlign: "center" }}>
                  <input
                    type="checkbox"
                    checked={selectedRows.includes(code.ad_spending_id)}
                    onChange={() => handleCheckboxChange(code.ad_spending_id)}
                  />
                </td>
                <td>{code.ad_title}</td>
                <td>{code.advertising_company_name}</td>
                <td>
                  <input
                    type="text"
                    name="ad_spend"
                    value={
                      editing_code_id === code.ad_spending_id
                        ? formatNumber(
                            ad_spendings_history[code.ad_spending_id]?.ad_spend ||
                              code.ad_spend
                          )
                        : formatNumber(code.ad_spend)
                    }
                    disabled={editing_code_id !== code.ad_spending_id}
                    onChange={(e) =>
                      handleAdspendChangeHistory(code.ad_spending_id, e.target.value)
                    }
                    placeholder="광고비"
                  />
                </td>
                <td className="spend-date">
                  <input
                    type="date"
                    name="spend_date"
                    value={editing_code_id === code.ad_spending_id ? formatDate(code.spend_date) : ""}
                    disabled={editing_code_id !== code.ad_spending_id}
                    onChange={(e) =>
                      handleCodeChange(code.ad_spending_id, "spend_date", e.target.value)
                    }
                  />
                  <input
                    type="text"
                    name="spend_date"
                    value={formatDate(code.spend_date)}
                    disabled
                    readOnly
                  />
                </td>
                <td>
                  <span>{formatDateTime(code.updated_at)}</span>
                </td>
                <td>{code.user_name}</td>
                <td>
                  {editing_code_id === code.ad_spending_id ? (
                    <button
                      className={`save-button ${saveStates[code.ad_spending_id] === 'saving' || saveStates[code.ad_spending_id] === 'completed' ? 'save-completed' : ''}`}
                      onClick={() => handleEditSave(code.ad_spending_id)}
                      disabled={saveStates[code.ad_spending_id] === 'saving'}
                    >
                      {saveStates[code.ad_spending_id] === 'saving' || saveStates[code.ad_spending_id] === 'completed' ? "✓" : "저장"}
                    </button>
                  ) : (
                    <button
                      className="edit-button"
                      onClick={() => handleEdit(code.ad_spending_id)}
                    >
                      수정
                    </button>
                  )}
                </td>
              </tr>
            ))
          ) : (
            <tr>
              <td colSpan="8" style={{ textAlign: "center", padding: "20px" }}>
                표시할 히스토리가 없습니다.
              </td>
            </tr>
          )}
        </tbody>
        </table>
      </div>

      {/* 페이지네이션 */}
      <Pagination
        currentPage={currentPage}
        totalPages={totalPages}
        onPageChange={handlePageChange}
      />

      {/* 모달들 */}
      {showModal && (modalType === "success" || modalType === "delete_success") && (
        <ConfirmSaveModal
          message={successMessage}
          onConfirm={closeModal}
        />
      )}
      {showModal && (modalType === "error" || modalType === "delete_error") && (
        <AlertModal
          message={errorMessage}
          onConfirm={closeModal}
        />
      )}
    </div>
  );
}

export default React.memo(ExpenseHistory);
