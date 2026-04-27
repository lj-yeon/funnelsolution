// 1. React 및 React 내장 훅 (가장 먼저 로드)
import React, { useState, useEffect, useCallback } from "react";

// 2. 외부 라이브러리
import axios from "axios";

// 3. 내부 컴포넌트
import TitleBox from "../../../components/TitleBox";
import BlacklistForm from "./components/BlacklistForm";
import BlacklistTable from "./components/BlacklistTable";

// 4. CSS 파일 (마지막에 로드하여 스타일 적용)
import "./index.css";

const Blacklist = () => {
  const [blacklist, setBlacklist] = useState([]);
  const [new_black, setNew_black] = useState({
    name: "",
    phone: "",
    ip: "",
  });
  const [selected_black, setSelected_black] = useState(null);
  const itemsPerPage = 10;
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [showModal, setShowModal] = useState(false);
  const [activeTab, setActiveTab] = useState("phone");

  // 서버에서 필터링된 데이터를 사용하므로 클라이언트 필터링 불필요

  // 블랙리스트 데이터 가져오기
  const fetchBlacklist = useCallback(async () => {
    try {
      const params = new URLSearchParams({
        page: currentPage,
        limit: itemsPerPage,
        type: activeTab,
        filterEmpty: true, // 빈 값 필터링 요청
      });

      const response = await axios.get(
        `/api/admin/blacklist/list?${params.toString()}`
      );

      // 백엔드에서 이미 필터링된 데이터를 그대로 사용
      const filteredData = response.data.data.blacklist || [];

      setBlacklist(filteredData);
      setTotalPages(response.data.data.pagination.totalPages);
      setCurrentPage(response.data.data.pagination.currentPage);
    } catch (error) {
      const errorMessage =
        error.response?.data?.msg || "데이터를 불러오는데 실패했습니다.";
      alert(errorMessage);
      setBlacklist([]);
      setTotalPages(1);
    }
  }, [currentPage, itemsPerPage, activeTab]);
  useEffect(() => {
    fetchBlacklist();
  }, [fetchBlacklist]);

  // 페이지네이션 핸들러
  const handlePageChange = useCallback(
    (page) => {
      if (page >= 1 && page <= totalPages) {
        setCurrentPage(page);
      }
    },
    [totalPages]
  );

  // 입력 필드 변경 핸들러
  const handleNew_blackChange = useCallback((name, value) => {
    setNew_black((prevState) => ({
      ...prevState,
      [name]: value,
    }));
  }, []);

  // 블랙 등록 핸들러
  const handleRegister = useCallback(
    async (field) => {
      const data = { [field]: new_black[field] };

      try {
        await axios.post("/api/admin/blacklist/new", data);
        await fetchBlacklist();
        setNew_black((prevState) => ({
          ...prevState,
          [field]: "",
        }));
      } catch (error) {
        const errorMessage =
          error.response?.data?.msg ||
          error.response?.data?.error ||
          "블랙 등록에 실패했습니다.";
        alert(errorMessage);
      }
    },
    [new_black, fetchBlacklist]
  );

  // 체크박스 변경 핸들러
  const handleCheckboxChange = useCallback((id) => {
    setSelected_black((prevSelected_black) =>
      prevSelected_black === id ? null : id
    );
  }, []);

  // 삭제 버튼 클릭 핸들러
  const handleDelete = useCallback(() => {
    setShowModal(true);
  }, [selected_black]);

  const handleConfirmDelete = useCallback(async () => {
    try {
      await axios.delete(`/api/admin/blacklist/${selected_black}`);
      await fetchBlacklist();
      setSelected_black(null);
    } catch (error) {
      const errorMessage =
        error.response?.data?.msg || "블랙 삭제에 실패했습니다.";
      alert(errorMessage);
    } finally {
      setShowModal(false);
    }
  }, [selected_black, fetchBlacklist]);

  const handleCancelDelete = useCallback(() => {
    setShowModal(false);
  }, []);

  // 탭 변경 핸들러
  const handleTabChange = useCallback(
    (tab) => {
      setActiveTab(tab);
      setCurrentPage(1); // 항상 첫 페이지로 이동
      setSelected_black(null);
      setTotalPages(1); // 임시로 1로 설정, fetchBlacklist에서 다시 계산됨
      // 입력 필드 초기화
      setNew_black({
        name: "",
        phone: "",
        ip: "",
      });
    },
    [activeTab]
  );

  return (
    <div className="blacklist-container container-flex">
      <div className="TabSetting container-left">
        <TitleBox
          mainmenu="관리자페이지"
          submenu={
            activeTab === "name"
              ? "이름 블랙리스트"
              : activeTab === "phone"
              ? "번호 블랙리스트"
              : "IP 블랙리스트"
          }
        />
        {/* 블랙리스트 등록 섹션 */}
        <BlacklistForm
          new_black={new_black}
          onInputChange={handleNew_blackChange}
          onRegister={handleRegister}
          activeTab={activeTab}
        />

        {/* 블랙리스트 테이블 */}
        <BlacklistTable
          blacklist={blacklist}
          selected_black={selected_black}
          onCheckboxChange={handleCheckboxChange}
          onDelete={handleDelete}
          onConfirmDelete={handleConfirmDelete}
          onCancelDelete={handleCancelDelete}
          currentPage={currentPage}
          totalPages={totalPages}
          onPageChange={handlePageChange}
          showModal={showModal}
          activeTab={activeTab}
        />
      </div>
      <div className="container-right">
        <div className="container-right-top">
          <div className="tab-buttons">
            <button
              className={activeTab === "phone" ? "active" : ""}
              onClick={() => handleTabChange("phone")}
            >
              번호
            </button>
            <button
              className={activeTab === "ip" ? "active" : ""}
              onClick={() => handleTabChange("ip")}
            >
              IP
            </button>
            <button
              className={activeTab === "name" ? "active" : ""}
              onClick={() => handleTabChange("name")}
            >
              이름
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Blacklist;
