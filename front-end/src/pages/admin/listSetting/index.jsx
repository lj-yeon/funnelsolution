import React, { useState, useEffect } from "react";
import axios from "axios";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faTrash } from "@fortawesome/free-solid-svg-icons";
import TitleBox from "../../../components/TitleBox";
import CustomDropdown from "./components/CustomDropdown";
import DeleteBox from "./components/DeleteBox"; // DeleteBox 컴포넌트 임포트
import "./index.css";
import AlertBox from "./components/AlertBox";

function ListSetting() {
  const [activeTab, setActiveTab] = useState("hospitals");
  const [name, setName] = useState("");
  const [public_name, setPublic_name] = useState("");
  const [hospital_code, setHospital_code] = useState("");
  const [manager, setManager] = useState("");
  const [data, setData] = useState([]);
  const [editableId, setEditableId] = useState(null);
  const [selectedIds, setSelectedIds] = useState([]); // 선택된 항목을 저장하는 상태 추가
  const [showDeleteBox, setShowDeleteBox] = useState(false); // 모달 표시 여부
  const [showAlertBox, setShowAlertBox] = useState(false); // 모달 표시 여부

  const [currentPage, setCurrentPage] = useState(1); // 현재 페이지
  const [totalPages, setTotalPages] = useState(1); // 전체 페이지 수
  const itemsPerPage = 10; // 한 페이지에 표시할 항목 수
  const [sortOrder, setSortOrder] = useState('asc'); // 정렬 상태: 'asc', 'desc', 'none' (기본값: 오름차순)
  const [statusSort, setStatusSort] = useState('active'); // 진행/종료 정렬: 'active', 'inactive', 'none' (기본값: 진행중)

  useEffect(() => {
    fetchData(); // 페이지나 탭이 변경될 때 데이터를 다시 불러옴
  }, [activeTab, currentPage, sortOrder, statusSort]); // statusSort 추가

  const fetchData = async () => {
    const urls = {
      hospitals: "/api/admin/listsetting/hospitalsPage",
      events: "/api/admin/listsetting/eventsPage",
      advertising_companies: "/api/admin/listsetting/advertising_companiesPage",
    };
    try {
      // 병원 탭일 때만 sortOrder와 statusSort 쿼리 파라미터 추가
      let queryParams = `page=${currentPage}&limit=${itemsPerPage}`;
      if (activeTab === "hospitals") {
        queryParams += `&sortOrder=${sortOrder}`;
        queryParams += `&statusSort=${statusSort}`;
      }
      const response = await axios.get(
        `${urls[activeTab]}?${queryParams}`
      );

      // status 값에 따라 "진행 중", "종료"로 변환
      const transformedData = response.data.items.map((item) => ({
        ...item,
        edit: false,
      }));

      setData(transformedData);
      setTotalPages(response.data.totalPages); // 서버에서 받은 전체 페이지 수
      // currentPage는 클라이언트에서 관리하므로 서버 응답으로 덮어쓰지 않음
    } catch (error) {
      console.error("데이터 로딩 오류:", error);
      alert("데이터를 불러오는데 실패했습니다.");
      setData([]);
    }
  };
  // 상태 변환 헬퍼 함수
  const getStatusLabel = (status) => {
    switch (status) {
      case 1:
        return "진행 중";
      case 2:
        return "종료";
      default:
        return "알 수 없음";
    }
  };

  const handleTabChange = (tab) => {
    setActiveTab(tab);
    setName("");
    setHospital_code("");
    setPublic_name("");
    setManager("");
    setCurrentPage(1);
    setSortOrder('asc'); // 탭 변경 시 정렬 초기화 (오름차순)
    setStatusSort('active'); // 탭 변경 시 상태 정렬 초기화 (진행중)
    // fetchData()를 제거하고 useEffect에 의존하도록 함
  };

  // 병원코드 정렬 핸들러 (asc → desc → none → asc 순환)
  const handleSortToggle = () => {
    if (sortOrder === 'asc') {
      setSortOrder('desc');
    } else if (sortOrder === 'desc') {
      setSortOrder('none');
    } else {
      setSortOrder('asc');
    }
  };

  // 진행/종료 정렬 핸들러 (active → inactive → none → active 순환)
  const handleStatusSortToggle = () => {
    if (statusSort === 'active') {
      setStatusSort('inactive');
    } else if (statusSort === 'inactive') {
      setStatusSort('none');
    } else {
      setStatusSort('active');
    }
  };

  const handleAdd = async () => {
    // 병원 탭일 때 병원 코드 필수 입력 검증
    if (activeTab === "hospitals" && !hospital_code.trim()) {
      alert("병원 코드를 입력해주세요.");
      return;
    }

    const url = "/api/admin/listsetting/" + activeTab;
    const payload =
      activeTab === "hospitals"
        ? { name, hospital_code, public_name, manager }
        : { name };
    try {
      const response = await axios.post(url, payload);

      setName("");
      setHospital_code("");
      setPublic_name("");
      setManager("");
      fetchData();
    } catch (error) {
      if (error.response && error.response.status === 405) {
        // 병원 코드 중복 에러 처리
        setShowAlertBox(true);
      } else {
        console.error("데이터 추가 오류:", error);
        alert("데이터 추가에 실패했습니다.");
      }
    }
  };

  const handleEdit = (id) => {
    setEditableId(id);
  };

  const handleUpdate = async (id) => {
    const item = data.find((item) => item.id === id);
    if (!item) return;

    const url = `/api/admin/listsetting/${activeTab}/${id}`;

    console.log(item);
    // 탭에 따라 다른 payload 구성
    let payload = {
      name: item.name,
      status: item.status,
    };

    // 병원 탭인 경우에만 병원 관련 필드 추가
    if (activeTab === "hospitals") {
      payload = {
        ...payload,
        public_name: item.public_name,
        hospital_code: item.hospital_code,
        manager: item.manager,
      };
    }

    try {
      await axios.put(url, payload);
      fetchData();
      setEditableId(null);
    } catch (error) {
      console.error("데이터 업데이트 오류:", error);
      alert("진행/종료를 선택해주세요");
    }
  };

  // 선택 처리 핸들러
  const handleSelect = (id) => {
    setSelectedIds(
      (prevSelected) =>
        prevSelected.includes(id)
          ? prevSelected.filter((selectedId) => selectedId !== id) // 이미 선택된 경우 제거
          : [...prevSelected, id] // 선택되지 않은 경우 추가
    );
  };

  // 삭제기능

  // 삭제 버튼 클릭 시 모달을 띄우는 함수
  const handleDeleteClick = () => {
    if (selectedIds.length === 0) {
      alert("삭제할 항목을 선택하세요.");
      return;
    }
    setShowDeleteBox(true); // 모달을 띄움
  };

  // 모달에서 확인 눌렀을 때 삭제 처리
  const handleConfirmDelete = async () => {
    try {
      await Promise.all(
        selectedIds.map((id) => axios.delete(`/api/admin/listsetting/${activeTab}/${id}`))
      );
      // alert('선택한 항목이 성공적으로 삭제되었습니다.');
      fetchData(); // 데이터 새로고침
      setSelectedIds([]); // 선택된 항목 초기화
    } catch (error) {
      console.error("삭제 오류:", error);
      alert("삭제하는 동안 오류가 발생했습니다.");
    } finally {
      setShowDeleteBox(false); // 모달 닫기
    }
  };

  // 모달에서 취소 버튼을 눌렀을 때 모달 닫기
  const handleCancelDelete = () => {
    setShowDeleteBox(false); // 모달 닫기
  };
  // 모달에서 취소 버튼을 눌렀을 때 모달 닫기
  const handleAlertCancelDelete = () => {
    setShowAlertBox(false); // 모달 닫기
  };
  // ----------------------------------- 페이지 네이션
  const handlePageChange = (page) => {
    if (page >= 1 && page <= totalPages) {
      setCurrentPage(page); // 페이지 변경
    }
  };
  const deleteMessage = `현재 선택한 ${
    activeTab === "hospitals"
      ? "병원을"
      : activeTab === "events"
      ? "이벤트를"
      : "매체를"
  } 정말 삭제하시겠습니까?`;

  const alertMessage = "이미 중복된 병원 코드 입니다.";
  const handleStatusChange = (id, newStatus) => {
    const newData = data.map((item) =>
      item.id === id ? { ...item, status: parseInt(newStatus) } : item
    );
    setData(newData);
  };

  const statusOptions = [
    { label: "진행 중", value: 1 },
    { label: "종료", value: 2 },
  ];

  return (
    <div className="listContainer container-flex">
      <div className="TabSetting container-left">
        <TitleBox
          mainmenu="관리자페이지"
          submenu={
            activeTab === "hospitals"
              ? "병원 리스트"
              : activeTab === "events"
              ? "이벤트 리스트"
              : activeTab === "advertising_companies"
              ? "매체 리스트"
              : ""
          }
        />
        <div className={`postForm ${activeTab === "hospitals" ? "postForm-hospitals" : "postForm-event-media"}`}>
          {activeTab === "hospitals" ? (
            // 병원 등록용 2x2 레이아웃
            <>
              <div className="postForm-row">
                <label>
                  병원 이름
                  <input
                    className="listInput"
                    type="text"
                    placeholder="병원 이름을 입력하세요."
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                  />
                </label>
                <label>
                  병원 이름(공유용)
                  <input
                    className="listInput"
                    type="text"
                    placeholder="공유용 병원 이름을 입력하세요"
                    value={public_name}
                    onChange={(e) => setPublic_name(e.target.value)}
                  />
                </label>
              </div>
              <div className="postForm-row">
                <label>
                  병원 코드
                  <input
                    className="listInput"
                    type="text"
                    placeholder="할당 번호를 입력하세요"
                    value={hospital_code}
                    onChange={(e) => setHospital_code(e.target.value)}
                  />
                </label>
                <label>
                  담당자
                  <input
                    className="listInput"
                    type="text"
                    placeholder="담당자명을 입력하세요"
                    value={manager}
                    onChange={(e) => setManager(e.target.value)}
                  />
                </label>
              </div>
            </>
          ) : (
            // 이벤트/매체 등록용 기존 레이아웃
            <label>
              {activeTab === "events" && "이벤트 이름"}
              {activeTab === "advertising_companies" && "매체 이름"}
              <input
                className={`listInput ${
                  activeTab === "events"
                    ? "longInput"
                    : activeTab === "advertising_companies"
                    ? "longInput2"
                    : ""
                }`}
                type="text"
                placeholder={
                  activeTab === "events"
                    ? "이벤트 이름을 입력하세요."
                    : "매체 이름을 입력하세요."
                }
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
              <button className="listPostBtn-inline" onClick={handleAdd}>
                등록하기
              </button>
            </label>
          )}
        </div>
        {/* post 버튼 - 병원 등록일 때만 표시 */}
        {activeTab === "hospitals" && (
          <button className="listPostBtn" onClick={handleAdd}>
            등록하기
          </button>
        )}
        <div className="listTitleHeader">
          <button className="list-setting-delete-btn" onClick={handleDeleteClick}>
            <FontAwesomeIcon icon={faTrash} />
            <span>삭제</span>
          </button>
        </div>

        <table className="data-table">
          <thead>
            <tr>
              <th
                style={{
                  textAlign: "center",
                  width: activeTab === "hospitals" ? "8%" : "4%",
                }}
              >
                선택
              </th>
              {activeTab === "hospitals" && (
                <th style={{ width: "12%", cursor: "pointer" }} onClick={handleSortToggle}>
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: "8px" }}>
                    <span>병원코드</span>
                    <div style={{ display: "flex", flexDirection: "column", fontSize: "8px", lineHeight: "1", gap: "1px" }}>
                      <span style={{ color: sortOrder === 'asc' ? '#ffffff' : 'rgba(255, 255, 255, 0.5)' }}>▲</span>
                      <span style={{ color: sortOrder === 'desc' ? '#ffffff' : 'rgba(255, 255, 255, 0.5)' }}>▼</span>
                    </div>
                  </div>
                </th>
              )}
              {activeTab === "hospitals" && (
                <th
                  style={{ width: activeTab === "hospitals" ? "25%" : "20%" }}
                >
                  병원 이름(공유용)
                </th>
              )}
              <th style={{ width: activeTab === "hospitals" ? "11%" : "30%" }}>
                {activeTab === "hospitals" && "병원 이름(내부용)"}
                {activeTab === "events" && "이벤트 이름"}
                {activeTab === "advertising_companies" && "매체 이름"}
              </th>
              {activeTab === "hospitals" ? (
                <th style={{ paddingLeft: "20px", width: "12.6%", cursor: "pointer" }} onClick={handleStatusSortToggle}>
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: "8px" }}>
                    <span>진행/종료</span>
                    <div style={{ display: "flex", flexDirection: "column", fontSize: "8px", lineHeight: "1", gap: "1px" }}>
                      <span style={{ color: statusSort === 'active' ? '#ffffff' : 'rgba(255, 255, 255, 0.5)' }}>▲</span>
                      <span style={{ color: statusSort === 'inactive' ? '#ffffff' : 'rgba(255, 255, 255, 0.5)' }}>▼</span>
                    </div>
                  </div>
                </th>
              ) : (
                <th style={{ paddingLeft: "20px", width: "15%" }}>진행/종료</th>
              )}
              {activeTab === "hospitals" && (
                <th
                  style={{ width: activeTab === "hospitals" ? "15%" : "20%" }}
                >
                  담당자
                </th>
              )}
              <th
                style={{
                  width: activeTab === "hospitals" ? "8%" : "4%",
                }}
              >
                상태
              </th>
            </tr>
          </thead>
          <tbody>
            {data.map((item) => (
              <tr
                key={item.id}
                className={selectedIds.includes(item.id) ? "selected" : ""}
              >
                <td style={{ textAlign: "center" }}>
                  <input
                    type="checkbox"
                    checked={selectedIds.includes(item.id)}
                    onChange={() => handleSelect(item.id)} // 체크박스에서 선택 처리
                  />
                </td>
                {activeTab === "hospitals" && (
                  <td
                    className={`${item.status === 2 ? "editInputColor" : ""}`}
                  >
                    <input
                      type="text"
                      value={item.hospital_code || ""}
                      onChange={(e) => {
                        const newData = data.map((x) =>
                          x.id === item.id
                            ? { ...x, hospital_code: e.target.value }
                            : x
                        );
                        setData(newData); // 상태를 업데이트하여 value가 변하도록 설정
                      }}
                      disabled={editableId !== item.id}
                      className={`${
                        editableId === item.id ? "editInputColor" : ""
                      }`}
                    />
                  </td>
                )}

                {activeTab === "hospitals" && (
                  <td
                    className={`${item.status === 2 ? "editInputColor" : ""}`}
                  >
                    {editableId === item.id ? (
                      <input
                        type="text"
                        value={item.public_name || ""}
                        onChange={(e) => {
                          const newData = data.map((x) =>
                            x.id === item.id
                              ? { ...x, public_name: e.target.value }
                              : x
                          );
                          setData(newData);
                        }}
                        className="editInput"
                      />
                    ) : (
                      item.public_name
                    )}
                  </td>
                )}

                <td className={`${item.status === 2 ? "editInputColor" : ""}`}>
                  {editableId === item.id ? (
                    <input
                      type="text"
                      value={item.name || ""}
                      onChange={(e) => {
                        const newData = data.map((x) =>
                          x.id === item.id ? { ...x, name: e.target.value } : x
                        );
                        setData(newData);
                      }}
                      className="editInput"
                      style={{ width: activeTab === "hospitals" ? "80%" : "60%" }}
                    />
                  ) : (
                    item.name
                  )}
                </td>
                <td className={`${item.status === 2 ? "editInputColor" : ""}`}>
                  {editableId === item.id ? (
                    <div className={`status-dropdown-wrapper ${activeTab !== "hospitals" ? "compact" : ""}`}>
                      <CustomDropdown
                        selectedValue={item.status}
                        options={statusOptions}
                        onChange={(newStatus) =>
                          handleStatusChange(item.id, newStatus)
                        }
                      />
                    </div>
                  ) : (
                    <span className="status-text">
                      {getStatusLabel(item.status)}
                    </span>
                  )}
                </td>

                {activeTab === "hospitals" && (
                  <td
                    className={`${item.status === 2 ? "editInputColor" : ""}`}
                  >
                    <input
                      type="text"
                      value={item.manager || ""}
                      onChange={(e) => {
                        const newData = data.map((x) =>
                          x.id === item.id
                            ? { ...x, manager: e.target.value }
                            : x
                        );
                        setData(newData);
                      }}
                      disabled={editableId !== item.id} // 담당자 필드는 수정 가능
                      className={`${
                        editableId === item.id ? "editInputColor" : ""
                      }`}
                    />
                  </td>
                )}
                <td className={`${item.status === 2 ? "editInputColor" : ""}`}>
                  {editableId === item.id ? (
                    <button
                      className="list-setting-edit-btn"
                      onClick={() => handleUpdate(item.id)}
                    >
                      저장
                    </button>
                  ) : (
                    <button
                      className={`list-setting-edit-btn ${
                        item.status === 2 ? "disabled-item" : ""
                      }`}
                      onClick={() => handleEdit(item.id)}
                    >
                      수정
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {/* 페이지네이션 */}
        <div className="pagination-modern">
          <button
            className="pagination-btn pagination-btn-icon"
            onClick={() => handlePageChange(1)}
            disabled={currentPage === 1}
          >
            &#171;
          </button>
          <button
            className="pagination-btn pagination-btn-icon"
            onClick={() => handlePageChange(currentPage - 1)}
            disabled={currentPage === 1}
          >
            &#8249;
          </button>
          {Array.from({ length: totalPages }, (_, index) => index + 1)
            .slice(
              (Math.ceil(currentPage / 10) - 1) * 10,
              Math.ceil(currentPage / 10) * 10
            )
            .map((page) => (
              <button
                key={page}
                onClick={() => handlePageChange(page)}
                className={page === currentPage ? "pagination-btn pagination-btn-number pagination-btn-active" : "pagination-btn pagination-btn-number"}
              >
                {page}
              </button>
            ))}
          <button
            className="pagination-btn pagination-btn-icon"
            onClick={() => handlePageChange(currentPage + 1)}
            disabled={currentPage === totalPages}
          >
            &#8250;
          </button>
          <button
            className="pagination-btn pagination-btn-icon"
            onClick={() => handlePageChange(totalPages)}
            disabled={currentPage === totalPages}
          >
            &#187;
          </button>
        </div>
        {showDeleteBox && (
          <DeleteBox
            message={deleteMessage}
            onCancel={handleCancelDelete}
            onConfirm={handleConfirmDelete}
          />
        )}
        {showAlertBox && (
          <AlertBox message={alertMessage} onCancel={handleAlertCancelDelete} />
        )}
      </div>
      <div className="container-right">
        <div className="container-right-top">
          <div className="tab-buttons">
            <button
              className={activeTab === "hospitals" ? "active" : ""}
              onClick={() => handleTabChange("hospitals")}
            >
              병원
            </button>
            <button
              className={activeTab === "events" ? "active" : ""}
              onClick={() => handleTabChange("events")}
            >
              이벤트
            </button>
            <button
              className={
                activeTab === "advertising_companies" ? "active" : ""
              }
              onClick={() => handleTabChange("advertising_companies")}
            >
              매체
            </button>
          </div>
        </div>
        <div className="container-right-bottom">
          {/* 나중에 추가 컨텐츠가 필요하면 여기에 */}
        </div>
      </div>
    </div>
  );
}

export default ListSetting;
