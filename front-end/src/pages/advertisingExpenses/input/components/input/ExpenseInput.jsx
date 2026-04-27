/**
 * 광고비 입력 컴포넌트
 *
 * 역할:
 * - 광고비 입력 폼 테이블 렌더링
 * - 광고비 금액 및 소진 일자 입력 처리
 * - 저장 기능 및 모달 처리
 * - 페이지네이션 기능
 */

// 1. React 및 React 내장 훅 (가장 먼저 로드)
import React, { useState, useEffect, useCallback, useMemo, useRef } from "react";

// 2. 외부 라이브러리
import axios from "axios";

// 3. 내부 컴포넌트 (상위 → 하위 순서)
import AlertModal from "../../../../../components/AlertModal";
import ConfirmSaveModal from "../../../../../components/ConfirmSaveModal";
import Pagination from "../shared/Pagination/Pagination";
import Spinner from "../../../../../components/Spinner";

// 4. CSS 파일 (마지막에 로드하여 스타일 적용)
import "./ExpenseInput.css";

function ExpenseInput({ formData, searchStatus, setSearchStatus }) {
  // ===== 상태 관리 =====

  // 광고비 코드 목록
  const [codes, setCodes] = useState([]);

  // 광고비 입력 데이터 ({codeId: {amount, date}})
  const [ad_spendings, setAd_spendings] = useState({});

  // 에러 상태 관리
  const [errorMessage, setErrorMessage] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  // 모달 상태
  const [showModal, setShowModal] = useState(false);
  const [modalType, setModalType] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  // 개별 버튼 저장 상태 관리 ({codeId: 'idle'|'saving'|'completed'})
  const [saveStates, setSaveStates] = useState({});

  // 페이지네이션 상태
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [itemsPerPage] = useState(15);

  // 검색 버튼 클릭 시 확정된 검색 조건 (ref: stale closure 없음)
  const searchRef = useRef({ title: "", hospital: "" });
  // 같은 페이지에서 재검색 강제 실행용
  const [refreshKey, setRefreshKey] = useState(0);

  // ===== 함수 정의 =====

  /**
   * 모달 열기 함수
   * @param {string} type - 모달 타입 (success, error)
   * @param {string} message - 표시할 메시지
   */
  const openModal = useCallback((type, message = "") => {
    setModalType(type);
    setShowModal(true);
    if (type === "success") {
      setSuccessMessage(message || "광고비가 성공적으로 저장되었습니다.");
      setErrorMessage("");
    } else if (type === "error") {
      setErrorMessage(message || "광고비와 소진 일자를 모두 입력해주세요.");
      setSuccessMessage("");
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
   * 숫자 포맷팅 함수 (천단위 콤마)
   * @param {number} number - 포맷팅할 숫자
   * @returns {string} 포맷된 문자열
   */
  const formatNumber = useCallback((number) => {
    return number.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  }, []);

  /**
   * 광고비 금액 변경 핸들러
   * @param {number} id - 코드 ID
   * @param {string} value - 입력된 값
   */
  const handleAmountChange = useCallback((id, value) => {
    const amount = parseFloat(value.replace(/,/g, ""));

    if (!isNaN(amount)) {
      setAd_spendings((prev) => ({
        ...prev,
        [id]: {
          ...prev[id],
          amount: amount,
        },
      }));
    }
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
    [totalPages]
  );

  /**
   * URL 코드 설정 목록 조회 API 호출 (초기 로드 및 페이지네이션용)
   */
  const fetchUrlCodeSettings = useCallback(async () => {
    try {
      setIsLoading(true);
      const response = await axios.get("/api/adexpense/list", {
        params: {
          page: currentPage,
          limit: itemsPerPage,
          search_title: searchRef.current.title,
          search_hospital_name_id: searchRef.current.hospital,
        },
      });

      if (response.data.success) {
        const expensesData = response.data.data || {};
        const expenses = expensesData.items || [];
        const pagination = expensesData.pagination || {};

        setCodes(expenses);
        setTotalPages(pagination.totalPages || 1);
      } else {
        const errorMsg = response.data.msg || "데이터를 불러올 수 없습니다";
        console.error("데이터 로드 실패:", errorMsg);
        setCodes([]);
        setTotalPages(1);
      }
    } catch (error) {
      const errorMsg =
        error.response?.data?.msg || "URL 코드 설정을 가져오는데 실패했습니다";
      console.error("데이터 로드 에러:", errorMsg, error);

      setCodes([]);
      setTotalPages(1);
    } finally {
      setIsLoading(false);
    }
  }, [currentPage, itemsPerPage, refreshKey]);

  /**
   * 광고비 저장 API 호출
   * @param {number} codeId - 코드 ID
   * @param {number} hospitalNameId - 병원 ID
   * @param {string} hospitalName - 병원명
   */
  const saveAdSpending = useCallback(
    async (codeId, hospitalNameId, hospitalName) => {
      const spendingToCreate = ad_spendings[codeId];
      if (
        !spendingToCreate ||
        !spendingToCreate.amount ||
        !spendingToCreate.date
      ) {
        openModal("error", "광고비와 소진 일자를 모두 입력해주세요.");
        return;
      }

      const createFields = {
        url_code_setting_id: codeId,
        ad_spend: spendingToCreate.amount,
        spend_date: spendingToCreate.date,
        hospital_name_id: hospitalNameId,
        hospital_name: hospitalName,
      };

      try {
        // 개별 버튼 저장 상태 설정
        setSaveStates(prev => ({
          ...prev,
          [codeId]: 'saving'
        }));

        const token = localStorage.getItem("token");
        const response = await axios.post("/api/adexpense/new", createFields, {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        });

        if (response.data.success) {
          // 저장 완료 상태로 변경
          setSaveStates(prev => ({
            ...prev,
            [codeId]: 'completed'
          }));

          // 입력 필드 초기화
          setAd_spendings((prev) => ({
            ...prev,
            [codeId]: { amount: "", date: "" },
          }));

          // 1초 후 기본 상태로 복귀
          setTimeout(() => {
            setSaveStates(prev => ({
              ...prev,
              [codeId]: 'idle'
            }));
          }, 1000);

        } else {
          setSaveStates(prev => ({
            ...prev,
            [codeId]: 'idle'
          }));
          openModal("error", response.data.msg || "저장에 실패했습니다.");
        }
      } catch (error) {
        setSaveStates(prev => ({
          ...prev,
          [codeId]: 'idle'
        }));
        const errorMsg =
          error.response?.data?.msg || "광고비 저장에 실패했습니다";
        console.error(errorMsg, error);
        openModal("error", errorMsg);
      }
    },
    [ad_spendings, openModal]
  );

  // ===== useEffect =====

  // 컴포넌트 마운트 시 데이터 로드
  useEffect(() => {
    fetchUrlCodeSettings();
  }, [fetchUrlCodeSettings]);

  // 검색 버튼 클릭 시: ref에 검색 조건 저장 + 1페이지 리셋
  useEffect(() => {
    if (searchStatus) {
      searchRef.current = {
        title: formData.search_title || "",
        hospital: formData.search_hospital_name_id || "",
      };
      setCurrentPage(1);
      setRefreshKey((prev) => prev + 1);
      setSearchStatus(false);
    }
  }, [searchStatus, formData.search_title, formData.search_hospital_name_id, setSearchStatus]);

  return (
    <div className="expense-input-form">
      {/* 광고비 입력 테이블 */}
      <div style={{ position: 'relative' }}>
        {isLoading && <Spinner />}
        <table>
        <thead>
          <tr>
            <th>광고제목</th>
            <th>매체</th>
            <th>광고비</th>
            <th>소진 일자</th>
            <th>상태</th>
          </tr>
        </thead>
        <tbody>
          {codes && codes.length > 0 ? (
            codes.map((code) => (
              <tr key={code.id}>
                <td>{code.ad_title}</td>
                <td>{code.advertising_company_name}</td>
                <td>
                  <input
                    type="text"
                    value={
                      ad_spendings[code.id]?.amount
                        ? formatNumber(ad_spendings[code.id].amount)
                        : ""
                    }
                    onChange={(e) =>
                      handleAmountChange(code.id, e.target.value)
                    }
                    placeholder="광고비"
                  />
                </td>
                <td className="spend-date">
                  <input
                    type="date"
                    value={ad_spendings[code.id]?.date || ""}
                    onChange={(e) =>
                      setAd_spendings((prev) => ({
                        ...prev,
                        [code.id]: {
                          ...prev[code.id],
                          date: e.target.value,
                        },
                      }))
                    }
                  />
                </td>
                <td>
                  <button
                    type="button"
                    className={`save-button ${saveStates[code.id] === 'completed' ? 'save-completed' : ''}`}
                    onClick={() =>
                      saveAdSpending(
                        code.id,
                        code.hospital_name_id,
                        code.hospital_name
                      )
                    }
                    disabled={saveStates[code.id] === 'saving'}
                  >
                    {saveStates[code.id] === 'saving' ? "저장 중..." : 
                     saveStates[code.id] === 'completed' ? "✓" : "저장"}
                  </button>
                </td>
              </tr>
            ))
          ) : (
            <tr>
              <td colSpan="5" style={{ textAlign: "center", padding: "20px" }}>
                표시할 데이터가 없습니다.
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
      {showModal && modalType === "success" && (
        <ConfirmSaveModal message={successMessage} onConfirm={closeModal} />
      )}
      {showModal && modalType === "error" && (
        <AlertModal message={errorMessage} onConfirm={closeModal} />
      )}
    </div>
  );
}

export default React.memo(ExpenseInput);
