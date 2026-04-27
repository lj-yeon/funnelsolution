import React, { useState, useEffect, useCallback, useMemo } from "react";
import axios from "../../../utils/axiosConfig";
import TitleBox from "../../../components/TitleBox";
import AlertModal from "../../../components/AlertModal";
import CodeFilterBar from "./CodeFilterBar/CodeFilterBar";
import CodeList from "./CodeList/CodeList";
import "./CreateCode.css";

const CreateCodeList = () => {
  const [codes, setCodes] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [editingCodeId, setEditingCodeId] = useState(null);
  const [hospitals, setHospitals] = useState([]);
  const [events, setEvents] = useState([]);
  const [companies, setCompanies] = useState([]);
  const [selectedRows, setSelectedRows] = useState([]);
  const [copiedId, setCopiedId] = useState(null);
  const [cellCopied, setCellCopied] = useState(false);

  const [options, setOptions] = useState({
    region: [],
    content_type: [],
    marketer: [],
    creator: [],
    domain: [],
  });

  // 페이지네이션
  const itemsPerPage = 10;
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  const paginationPages = useMemo(() => {
    return Array.from({ length: totalPages }, (_, index) => index + 1).slice(
      (Math.ceil(currentPage / 10) - 1) * 10,
      Math.ceil(currentPage / 10) * 10
    );
  }, [totalPages, currentPage]);

  // 모달
  const [modals, setModals] = useState(() => ({
    delete: false,
  }));
  const toggleModal = useCallback((modalName) => {
    setModals((prev) => ({ ...prev, [modalName]: !prev[modalName] }));
  }, []);

  // 검색 필터
  const initialFilters = useMemo(
    () => ({
      search_title: "",
      search_hospital_name_id: "",
      search_advertising_company_id: "",
      search_region: "",
      search_content_type: "",
      search_marketer: "",
      search_creator: "",
      search_domain: "",
      search_created_at_from: "",
      search_created_at_to: "",
    }),
    []
  );

  const [filters, setFilters] = useState(initialFilters);
  const [searchFilters, setSearchFilters] = useState(initialFilters);
  const [searchKey, setSearchKey] = useState(0);

  // 초기 데이터 로딩 (병원/이벤트/매체 + 5개 options 병렬 호출)
  useEffect(() => {
    const fetchData = async () => {
      try {
        setIsLoading(true);
        setErrorMessage("");

        const [
          hospitalRes,
          eventRes,
          companyRes,
          regionRes,
          contentTypeRes,
          usersWithInitialRes,
          domainRes,
        ] = await Promise.all([
          axios.get("/api/urlCode/hospitals"),
          axios.get("/api/urlCode/events"),
          axios.get("/api/urlCode/advertising-companies"),
          axios.get("/api/urlCode/options?type=region"),
          axios.get("/api/urlCode/options?type=content_type"),
          axios.get("/api/admin/user-management/users-with-initial"),
          axios.get("/api/urlCode/options?type=domain"),
        ]);

        const hospitalOptions =
          (hospitalRes.data.success &&
            hospitalRes.data.data?.items?.map((h) => ({
              value: h.id,
              label: h.name,
              code: h.hospital_code || '',
            }))) ||
          [];

        const eventOptions =
          (eventRes.data.success &&
            eventRes.data.data?.items?.map((e) => ({
              value: e.id,
              label: e.name,
            }))) ||
          [];

        const companyOptions =
          (companyRes.data.success &&
            companyRes.data.data?.items?.map((c) => ({
              value: c.id,
              label: c.name,
            }))) ||
          [];

        const mapOptions = (res) => {
          if (!res.data.success) return [];
          const items = res.data.data?.items || res.data.data || [];
          return items.map((item) => ({ value: item.id, label: item.name }));
        };

        const usersWithInitial = (() => {
          const items = usersWithInitialRes.data?.data?.items || usersWithInitialRes.data?.data || usersWithInitialRes.data?.items || [];
          return items.map((u) => ({
            value: u.user_id,
            label: `${u.name} (${u.initial})`,
          }));
        })();

        setHospitals(hospitalOptions);
        setEvents(eventOptions);
        setCompanies(companyOptions);
        setOptions({
          region: mapOptions(regionRes),
          content_type: mapOptions(contentTypeRes),
          marketer: usersWithInitial,
          creator: usersWithInitial,
          domain: mapOptions(domainRes),
        });
      } catch (error) {
        console.error("초기 데이터 로딩 오류:", error);
        setErrorMessage("초기 데이터를 불러오는데 실패했습니다.");
      } finally {
        setIsLoading(false);
      }
    };

    fetchData();
  }, []);

  // 코드 목록 조회
  const fetchUsers = useCallback(async () => {
    try {
      setIsLoading(true);
      setErrorMessage("");
      const response = await axios.get("/api/urlCode/list", {
        params: {
          page: currentPage,
          limit: itemsPerPage,
          search_title: searchFilters.search_title || "",
          search_hospital_name_id: searchFilters.search_hospital_name_id || "",
          search_advertising_company_id:
            searchFilters.search_advertising_company_id || "",
          search_region: searchFilters.search_region || "",
          search_content_type: searchFilters.search_content_type || "",
          search_marketer: searchFilters.search_marketer || "",
          search_creator: searchFilters.search_creator || "",
          search_domain: searchFilters.search_domain || "",
          search_created_at_from: searchFilters.search_created_at_from || "",
          search_created_at_to: searchFilters.search_created_at_to || "",
        },
      });

      if (response.data.success) {
        setCodes(response.data.data?.codesWithDetails || []);
        setTotalPages(response.data.data?.totalPages ?? 1);
      } else {
        setErrorMessage(response.data.msg || "코드 목록을 불러오는데 실패했습니다.");
        setCodes([]);
        setTotalPages(1);
      }
    } catch (error) {
      console.error("코드 목록 로딩 오류:", error);
      setErrorMessage(
        error.response?.data?.msg || "코드 목록을 불러오는데 실패했습니다."
      );
      setCodes([]);
      setTotalPages(1);
    } finally {
      setIsLoading(false);
    }
  }, [currentPage, searchFilters, searchKey]);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  // 검색
  const handleSearch = useCallback(() => {
    setSearchFilters({ ...filters });
    setCurrentPage((prev) => (prev !== 1 ? 1 : prev));
    setSearchKey((prev) => prev + 1);
  }, [filters]);

  // 필터 초기화
  const handleResetFilters = useCallback(() => {
    setFilters(initialFilters);
    setSearchFilters(initialFilters);
    setCurrentPage((prev) => (prev !== 1 ? 1 : prev));
    setSearchKey((prev) => prev + 1);
  }, [initialFilters]);

  const handleOptionsChange = useCallback((type, updatedOptions) => {
    setOptions((prev) => ({ ...prev, [type]: updatedOptions }));
  }, []);

  // 체크박스
  const handleCheckboxChange = useCallback((id) => {
    setSelectedRows((prev) =>
      prev.includes(id) ? prev.filter((rowId) => rowId !== id) : [...prev, id]
    );
  }, []);

  // 수정 시작
  const handleEdit = useCallback((id) => {
    setEditingCodeId(id);
  }, []);

  // 수정 취소
  const handleEditCancel = useCallback(() => {
    setEditingCodeId(null);
    fetchUsers();
  }, [fetchUsers]);

  // 테이블 내 필드 변경
  const handleCodeChange = useCallback((id, field, value) => {
    setCodes((prevCodes) =>
      prevCodes.map((code) =>
        code.id === id
          ? {
              ...code,
              [field]: field === "event_name_id" ? value.join(",") : value,
            }
          : code
      )
    );
  }, []);

  // 수정 저장
  const handleEditSave = useCallback(
    async (id) => {
      const codeToUpdate = codes.find((code) => code.id === id);

      const updatedFields = {
        ad_title: codeToUpdate.ad_title,
        ad_number: codeToUpdate.ad_number,
        event_name_id: codeToUpdate.event_name_id,
        hospital_name_id: codeToUpdate.hospital_name_id,
        advertising_company_id: codeToUpdate.advertising_company_id,
        region: codeToUpdate.region,
        content_type: codeToUpdate.content_type,
        marketer: codeToUpdate.marketer,
        creator: codeToUpdate.creator,
        domain: codeToUpdate.domain,
        notes: codeToUpdate.notes,
        source_link: codeToUpdate.source_link,
      };

      try {
        setIsLoading(true);
        setErrorMessage("");
        const response = await axios.put(`/api/urlCode/update/${id}`, updatedFields);

        if (response.data.success) {
          alert(response.data.msg || "코드가 성공적으로 수정되었습니다.");
          setEditingCodeId(null);
          fetchUsers();
        } else {
          const msg = response.data.msg || "코드 수정에 실패했습니다.";
          setErrorMessage(msg);
          alert(msg);
        }
      } catch (error) {
        console.error("코드 수정 오류:", error);
        const statusCode = error.response?.status;
        const msg =
          error.response?.data?.msg || "코드 정보 수정에 실패했습니다.";

        switch (statusCode) {
          case 400:
            alert("잘못된 요청: 입력 정보를 확인해주세요.");
            break;
          case 401:
            alert("로그인이 필요합니다. 다시 로그인해주세요.");
            break;
          case 403:
            alert("코드 수정 권한이 없습니다.");
            break;
          case 404:
            alert("수정하려는 코드를 찾을 수 없습니다.");
            break;
          case 500:
            alert("서버 오류가 발생했습니다. 잠시 후 다시 시도해주세요.");
            break;
          default:
            alert(msg);
        }
        setErrorMessage(msg);
      } finally {
        setIsLoading(false);
      }
    },
    [codes, fetchUsers]
  );

  // 복사 (랜딩 URL)
  const handleCopy = useCallback((code) => {
    const domainLabel = (options.domain || []).find(d => String(d.value) === String(code.domain))?.label || '';
    const isRafinity = domainLabel && domainLabel.toLowerCase().includes('rafinity');
    let text;
    if (isRafinity && code.ad_number && !String(code.ad_number).startsWith('A')) {
      const hospital = hospitals.find(h => String(h.value) === String(code.hospital_name_id));
      const hospitalCode = hospital?.code || '';
      text = hospitalCode
        ? `${domainLabel}/${hospitalCode}/${code.ad_number}/${code.url_code}`
        : `${domainLabel}/${code.ad_number}/${code.url_code}`;
    } else {
      text = domainLabel ? `${domainLabel}/${code.ad_number}/${code.url_code}` : `${code.ad_number}/${code.url_code}`;
    }
    navigator.clipboard.writeText(text).then(() => {
      setCopiedId(code.id);
      setTimeout(() => setCopiedId(null), 1500);
    });
  }, [options.domain, hospitals]);

  // 복사 (셀 텍스트)
  const handleCellCopy = useCallback((text) => {
    if (!text) return;
    navigator.clipboard.writeText(text).then(() => {
      setCellCopied(true);
      setTimeout(() => setCellCopied(false), 1500);
    });
  }, []);

  // 삭제
  const handleDelete = useCallback(async () => {
    if (selectedRows.length === 0) {
      alert("삭제할 항목을 선택해 주세요.");
      return;
    }

    try {
      setIsLoading(true);
      setErrorMessage("");

      const deletePromises = selectedRows.map((id) =>
        axios.delete(`/api/urlCode/delete/${id}`)
      );
      const responses = await Promise.allSettled(deletePromises);

      let successCount = 0;
      let failureCount = 0;
      let errorDetails = [];

      responses.forEach((result, index) => {
        const id = selectedRows[index];
        if (result.status === "fulfilled") {
          if (result.value.data.success) {
            successCount++;
          } else {
            failureCount++;
            errorDetails.push(`ID ${id}: ${result.value.data.msg || "알 수 없는 오류"}`);
          }
        } else {
          failureCount++;
          const errorMsg =
            result.reason?.response?.data?.msg ||
            result.reason?.message ||
            "네트워크 오류";
          errorDetails.push(`ID ${id}: ${errorMsg}`);
        }
      });

      if (failureCount === 0) {
        alert(`${successCount}개 항목이 성공적으로 삭제되었습니다.`);
      } else {
        alert(
          `${successCount}개 항목을 삭제했습니다. (실패: ${failureCount}개)\n\n실패 상세:\n${errorDetails.join("\n")}`
        );
      }

      setSelectedRows([]);
      fetchUsers();
    } catch (error) {
      console.error("코드 삭제 오류:", error);
      const statusCode = error.response?.status;
      const msg = error.response?.data?.msg || "코드 삭제 중 오류가 발생했습니다.";

      switch (statusCode) {
        case 401:
          alert("로그인이 필요합니다. 다시 로그인해주세요.");
          break;
        case 403:
          alert("코드 삭제 권한이 없습니다.");
          break;
        case 404:
          alert("삭제하려는 코드를 찾을 수 없습니다.");
          break;
        case 500:
          alert(`서버 오류가 발생했습니다.\n잠시 후 다시 시도해주세요.`);
          break;
        default:
          alert(`삭제 중 오류가 발생했습니다.\n상세: ${msg}`);
      }
      setErrorMessage(msg);
    } finally {
      setIsLoading(false);
    }
  }, [selectedRows, fetchUsers]);

  // 페이지 변경
  const handlePageChange = useCallback(
    (page) => {
      if (page >= 1 && page <= totalPages) {
        setCurrentPage(page);
      }
    },
    [totalPages]
  );

  return (
    <div className="create-code container">
      {cellCopied && (
        <div style={{
          position: "fixed", bottom: "32px", left: "50%", transform: "translateX(-50%)",
          background: "#1e293b", color: "#fff", padding: "8px 20px",
          borderRadius: "8px", fontSize: "13px", zIndex: 9999,
          boxShadow: "0 4px 12px rgba(0,0,0,0.2)",
          pointerEvents: "none",
        }}>
          복사되었습니다
        </div>
      )}
      <TitleBox mainmenu="코드 목록" />

      {errorMessage && (
        <div
          className="error-message"
          style={{
            color: "red",
            margin: "10px 0",
            padding: "10px",
            backgroundColor: "#ffebee",
            borderRadius: "4px",
          }}
        >
          {errorMessage}
        </div>
      )}

      {/* 검색 필터 바 */}
      <CodeFilterBar
        filters={filters}
        onChange={setFilters}
        onSearch={handleSearch}
        onReset={handleResetFilters}
        hospitals={hospitals}
        advertisingCompanies={companies}
        options={options}
        onDeleteClick={() => toggleModal("delete")}
      />

      {modals.delete && (
        <AlertModal
          message="현재 선택한 코드를 정말 삭제하시겠습니까?"
          onConfirm={async () => {
            await handleDelete();
            toggleModal("delete");
          }}
          onCancel={() => toggleModal("delete")}
        />
      )}

      {isLoading && (
        <div style={{ textAlign: "center", margin: "20px 0" }}>
          <div>데이터를 불러오는 중...</div>
        </div>
      )}

      {/* 코드 리스트 테이블 */}
      <CodeList
        codeList={codes}
        editingId={editingCodeId}
        onEditStart={handleEdit}
        onEditSave={handleEditSave}
        onEditCancel={handleEditCancel}
        onCodeChange={handleCodeChange}
        onCopy={handleCopy}
        onCellCopy={handleCellCopy}
        copiedId={copiedId}
        selectedRows={selectedRows}
        onCheckboxChange={handleCheckboxChange}
        hospitals={hospitals}
        companies={companies}
        events={events}
        options={options}
        onOptionsChange={handleOptionsChange}
        currentPage={currentPage}
        totalPages={totalPages}
        paginationPages={paginationPages}
        onPageChange={handlePageChange}
      />
    </div>
  );
};

export default React.memo(CreateCodeList);
