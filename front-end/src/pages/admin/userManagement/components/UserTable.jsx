import React from 'react';
import CustomDropdown from "./CustomDropdown";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faTrash } from "@fortawesome/free-solid-svg-icons";

const UserTable = ({
  users,
  selectedRows,
  editingUserId,
  roleOptions,
  hospitals,
  onCheckboxChange,
  onEdit,
  onSave,
  onUserChange,
  onDeleteClick,
  isLoading
}) => {
  return (
    <div>
      <h2 className="table-title">계정 리스트</h2>
      <button className="table-delete-btn" onClick={onDeleteClick}>
        <FontAwesomeIcon icon={faTrash} />
        <span>삭제</span>
      </button>
      <table className="user-table">
        <thead>
          <tr>
            <th style={{ width: "8%" }}>선택</th>
            <th style={{ width: "calc((100% - 8% * 2) / 6)" }}>아이디</th>
            <th style={{ width: "calc((100% - 8% * 2) / 6)" }}>비밀번호</th>
            <th style={{ width: "calc((100% - 8% * 2) / 6)" }}>이름</th>
            <th style={{ width: "calc((100% - 8% * 2) / 6)" }}>이니셜</th>
            <th style={{ width: "calc((100% - 8% * 2) / 6)" }}>권한</th>
            <th style={{ width: "calc((100% - 8% * 2) / 6)" }}>관리 병원</th>
            <th style={{ width: "8%" }}>수정</th>
          </tr>
        </thead>
        <tbody>
          {users &&
            users.map((user) => (
              <tr
                key={user.user_id}
                className={
                  selectedRows.includes(user.user_id) ? "selected" : ""
                }
              >
                <td>
                  <input
                    type="checkbox"
                    checked={selectedRows.includes(user.user_id)}
                    onChange={() => onCheckboxChange(user.user_id)}
                  />
                </td>
                <td>{user.username}</td>
                <td>
                  <input
                    type="password"
                    value={user.password}
                    disabled={editingUserId !== user.user_id}
                    onChange={(e) =>
                      onUserChange(
                        user.user_id,
                        "password",
                        e.target.value
                      )
                    }
                  />
                </td>
                <td>
                  <input
                    type="text"
                    value={user.name}
                    disabled={editingUserId !== user.user_id}
                    onChange={(e) =>
                      onUserChange(user.user_id, "name", e.target.value)
                    }
                    style={{
                      width: editingUserId === user.user_id ? "85%" : "70%"
                    }}
                  />
                </td>
                <td>
                  {editingUserId === user.user_id ? (
                    <input
                      type="text"
                      value={editingUserId === user.user_id ? (user.initial || "") : ""}
                      onChange={(e) =>
                        onUserChange(user.user_id, "initial", e.target.value)
                      }
                      style={{ width: "85%" }}
                    />
                  ) : (
                    user.initial || "-"
                  )}
                </td>
                <td>
                  {editingUserId === user.user_id ? (
                    <div
                      style={{
                        width: "85%",
                        height: "36px",
                        margin: "0 auto",
                      }}
                    >
                      <CustomDropdown
                        options={roleOptions}
                        selectedValue={user.role}
                        onChange={(value) =>
                          onUserChange(user.user_id, "role", parseInt(value))
                        }
                      />
                    </div>
                  ) : (
                    roleOptions.find((option) => option.value === user.role)
                      ?.label || "총 관리자"
                  )}
                </td>
                <td>
                  {editingUserId === user.user_id ? (
                    <div
                      style={{
                        width: "85%",
                        height: "36px",
                        margin: "0 auto",
                      }}
                    >
                      <CustomDropdown
                        options={hospitals}
                        selectedValue={user.role === 6 ? user.hospital_name_ids : user.hospital_name_id}
                        onChange={(value) =>
                          onUserChange(
                            user.user_id,
                            user.role === 6 ? "hospital_name_ids" : "hospital_name_id",
                            user.role === 6 ? value : (value === "null" ? null : parseInt(value))
                          )
                        }
                        optionChecked={user.role === 6 ? 1 : 0}
                      />
                    </div>
                  ) : (
                    user.role === 6
                      ? (user.hospital_name_ids && Array.isArray(user.hospital_name_ids) && user.hospital_name_ids.length > 0
                          ? user.hospital_name_ids.map(id =>
                              hospitals.find(h => h.value === id)?.label
                            ).filter(Boolean).join(", ")
                          : "병원 미지정")
                      : (hospitals.find(
                          (hospital) => hospital.value === user.hospital_name_id
                        )?.label || "병원 미지정")
                  )}
                </td>
                <td>
                  {editingUserId === user.user_id ? (
                    <button onClick={() => onSave(user)} disabled={isLoading}>
                      {isLoading ? "저장 중..." : "저장"}
                    </button>
                  ) : (
                    <button onClick={() => onEdit(user.user_id)}>
                      수정
                    </button>
                  )}
                </td>
              </tr>
            ))}
        </tbody>
      </table>
    </div>
  );
};

export default UserTable;