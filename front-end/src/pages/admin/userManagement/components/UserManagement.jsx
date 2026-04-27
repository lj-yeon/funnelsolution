import React, { useState, useEffect } from "react";
import axios from "axios";
import TitleBox from "../../../../components/TitleBox";
import DeleteBox from "./DeleteBox";
import UserForm from "./UserForm";
import UserTable from "./UserTable";
import UserPermissionInfo from "./UserPermissionInfo";
import Pagination from "./Pagination";
import "./UserManagement.css";

const UserManagement = () => {
  const [users, setUsers] = useState([]);
  const [newUser, setNewUser] = useState({
    username: "",
    password: "",
    name: "",
    initial: "",
    role: 2,
    is_active: true,
    hospital_name_id: null,
    hospital_name_ids: [],
  });
  const [editingUserId, setEditingUserId] = useState(null);
  const [selectedRows, setSelectedRows] = useState([]);
  const itemsPerPage = 10;
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalItems, setTotalItems] = useState(0);
  const [hasNextPage, setHasNextPage] = useState(false);
  const [hasPrevPage, setHasPrevPage] = useState(false);
  const [showDeleteBox, setShowDeleteBox] = useState(false);
  const [hospitals, setHospitals] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  // 권한 옵션 데이터
  const roleOptions = [
    { label: "광고 관리자", value: 2 },
    { label: "콜 관리자", value: 3 },
    { label: "콜 직원", value: 4 },
    { label: "클라이언트", value: 5 },
    { label: "클라이언트 확장", value: 6 },
    { label: "클라이언트 예약달력", value: 7 },
  ];

  // 병원 데이터 가져오기
  useEffect(() => {
    const fetchHospitals = async () => {
      try {
        const response = await axios.get("/api/admin/user-management/hospitals");
        const options = response.data.items.map((hospital) => ({
          value: hospital.id,
          label: hospital.name,
        }));
        setHospitals(options);
      } catch (error) {
        console.error("병원 데이터를 가져오는 중 오류가 발생했습니다:", error);
        setErrorMessage("병원 데이터를 가져오는 중 오류가 발생했습니다");
      }
    };
    fetchHospitals();
  }, []);

  // 유저 데이터 가져오기
  const fetchUsers = async () => {
    try {
      setIsLoading(true);
      setErrorMessage("");
      const response = await axios.get(
        `/api/admin/user-management/list?page=${currentPage}&limit=${itemsPerPage}`
      );

      if (response.data.success) {
        setUsers(response.data.data.users);
        const pagination = response.data.data.pagination;
        setTotalPages(pagination.totalPages);
        setTotalItems(pagination.totalItems);
        setHasNextPage(pagination.hasNextPage);
        setHasPrevPage(pagination.hasPrevPage);
      } else {
        setErrorMessage(response.data.msg || "데이터를 불러오는데 실패했습니다");
        setUsers([]);
      }
    } catch (error) {
      console.error("데이터 로딩 오류:", error);
      setErrorMessage("데이터를 불러오는데 실패했습니다");
      setUsers([]);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchUsers();
  }, [currentPage]);

  // 페이지 네이션
  const handlePageChange = (page) => {
    if (page >= 1 && page <= totalPages) {
      setCurrentPage(page);
    }
  };

  // 입력 필드 변경 핸들러 (새 유저)
  const handleNewUserChange = (name, value) => {
    // role이 변경될 때 처리
    if (name === "role") {
      if (value !== 5 && value !== 6 && value !== 7) {
        // 클라이언트 관련 권한이 아니면 초기화
        setNewUser({
          ...newUser,
          role: value,
          hospital_name_id: null,
          hospital_name_ids: [],
        });
      } else if (value === 6) {
        // Role 6: 복수 병원
        setNewUser({
          ...newUser,
          role: value,
          hospital_name_id: null,
          hospital_name_ids: [],
        });
      } else {
        // Role 5, 7: 단일 병원
        setNewUser({
          ...newUser,
          role: value,
          hospital_name_id: null,
          hospital_name_ids: [],
        });
      }
    } else {
      setNewUser({
        ...newUser,
        [name]: value,
      });
    }
  };

  // 패스워드 검증
  const validatePassword = (password) => {
    const regex = /^(?=.*[a-zA-Z])(?=.*[0-9]).{5,}$/;
    return regex.test(password);
  };

  // 유저 등록 핸들러
  const handleRegister = async () => {
    if (!validatePassword(newUser.password)) {
      setErrorMessage("패스워드는 영문과 숫자를 포함하여 5자 이상이어야 합니다.");
      return;
    }
    try {
      setIsLoading(true);
      setErrorMessage("");
      const response = await axios.post("/api/admin/user-management/register", newUser);

      if (response.data.success) {
        setSuccessMessage(response.data.msg || "유저가 성공적으로 등록되었습니다");
        fetchUsers();
        setNewUser({
          username: "",
          password: "",
          name: "",
          initial: "",
          role: 2,
          is_active: true,
          hospital_name_id: null,
          hospital_name_ids: [],
        });
      } else {
        setErrorMessage(response.data.msg || "유저 등록에 실패했습니다");
      }
    } catch (error) {
      console.error("유저 등록 중 오류가 발생했습니다:", error);
      const errorMsg = error.response?.data?.msg || "유저 등록에 실패했습니다";
      setErrorMessage(errorMsg);
    } finally {
      setIsLoading(false);
    }
  };

  // 유저 수정 버튼 핸들러
  const handleEdit = (id) => {
    setEditingUserId(id);
  };

  // 유저 수정 저장 핸들러
  const handleSave = async (user) => {
    if (!validatePassword(user.password)) {
      setErrorMessage("패스워드는 영문과 숫자를 포함하여 5자 이상이어야 합니다.");
      return;
    }
    try {
      setIsLoading(true);
      setErrorMessage("");
      const response = await axios.put(`/api/admin/user-management/update`, user);

      if (response.data.success) {
        setSuccessMessage(response.data.msg || "유저 정보가 성공적으로 업데이트되었습니다");
        fetchUsers();
        setEditingUserId(null);
      } else {
        setErrorMessage(response.data.msg || "유저 정보 수정에 실패했습니다");
      }
    } catch (error) {
      console.error("유저 정보 수정 중 오류가 발생했습니다:", error);
      const errorMsg = error.response?.data?.msg || "유저 정보 수정에 실패했습니다";
      setErrorMessage(errorMsg);
    } finally {
      setIsLoading(false);
    }
  };

  // 개별 유저 필드 수정 핸들러
  const handleUserChange = (id, field, value) => {
    setUsers((prevUsers) =>
      prevUsers.map((user) =>
        user.user_id === id ? { ...user, [field]: value } : user
      )
    );
  };

  // 체크박스 변경 핸들러
  const handleCheckboxChange = (id) => {
    setSelectedRows((prevSelectedRows) =>
      prevSelectedRows.includes(id)
        ? prevSelectedRows.filter((rowId) => rowId !== id)
        : [...prevSelectedRows, id]
    );
  };

  // 삭제 버튼 클릭 시 모달을 띄움
  const handleDeleteClick = () => {
    if (selectedRows.length === 0) {
      setErrorMessage("삭제할 유저를 선택하세요.");
      return;
    }
    setShowDeleteBox(true);
  };

  // 모달에서 확인을 눌렀을 때 isActive를 false로 업데이트
  const handleConfirmDelete = async () => {
    try {
      setIsLoading(true);
      setErrorMessage("");
      const response = await axios.put("/api/admin/user-management/update", {
        userIds: selectedRows,
        is_active: false,
      });

      if (response.data.success) {
        setSuccessMessage(response.data.msg || "선택된 유저의 상태가 비활성화되었습니다");
        setSelectedRows([]);
        fetchUsers();
      } else {
        setErrorMessage(response.data.msg || "유저 상태 업데이트에 실패했습니다");
      }
    } catch (error) {
      console.error("유저 상태 업데이트 중 오류 발생:", error);
      const errorMsg = error.response?.data?.msg || "유저 상태 업데이트에 실패했습니다";
      setErrorMessage(errorMsg);
    } finally {
      setIsLoading(false);
    }
    setShowDeleteBox(false);
  };

  // 모달에서 취소를 눌렀을 때
  const handleCancelDelete = () => {
    setShowDeleteBox(false);
  };

  // 메시지 자동 제거
  useEffect(() => {
    if (errorMessage || successMessage) {
      const timer = setTimeout(() => {
        setErrorMessage("");
        setSuccessMessage("");
      }, 5000);
      return () => clearTimeout(timer);
    }
  }, [errorMessage, successMessage]);

  const deleteMessage = "현재 선택한 계정을 정말 삭제하시겠습니까?";

  return (
    <div className="user-container container-flex">
      {/* 에러/성공 메시지 표시 */}
      {(errorMessage || successMessage) && (
        <div
          style={{
            position: "fixed",
            top: "50%",
            left: "50%",
            transform: "translate(-50%, -50%)",
            backgroundColor: errorMessage ? "#ff4444" : "#4CAF50",
            color: "white",
            padding: "15px 25px",
            borderRadius: "8px",
            boxShadow: "0 4px 12px rgba(0, 0, 0, 0.3)",
            fontSize: "16px",
            fontWeight: "500",
            textAlign: "center",
            minWidth: "300px",
            maxWidth: "500px",
            zIndex: 1000,
            cursor: "pointer"
          }}
          onClick={() => {
            setErrorMessage("");
            setSuccessMessage("");
          }}
        >
          {errorMessage || successMessage}
          <div style={{ fontSize: "12px", marginTop: "5px", opacity: 0.8 }}>
            클릭하여 닫기
          </div>
        </div>
      )}

      <div className="container-left">
        <TitleBox mainmenu="관리자페이지" submenu="계정관리" />

        <UserForm
          newUser={newUser}
          onNewUserChange={handleNewUserChange}
          onRegister={handleRegister}
          hospitals={hospitals}
          roleOptions={roleOptions}
          isLoading={isLoading}
        />

        <UserTable
          users={users}
          selectedRows={selectedRows}
          editingUserId={editingUserId}
          roleOptions={roleOptions}
          hospitals={hospitals}
          onCheckboxChange={handleCheckboxChange}
          onEdit={handleEdit}
          onSave={handleSave}
          onUserChange={handleUserChange}
          onDeleteClick={handleDeleteClick}
          isLoading={isLoading}
        />

        <Pagination
          currentPage={currentPage}
          totalPages={totalPages}
          totalItems={totalItems}
          itemsPerPage={itemsPerPage}
          hasNextPage={hasNextPage}
          hasPrevPage={hasPrevPage}
          onPageChange={handlePageChange}
        />
        {showDeleteBox && (
          <DeleteBox
            message={deleteMessage}
            onCancel={handleCancelDelete}
            onConfirm={handleConfirmDelete}
          />
        )}
      </div>
      <UserPermissionInfo />
    </div>
  );
};

export default UserManagement;