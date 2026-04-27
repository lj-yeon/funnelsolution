import React from 'react';
import CustomDropdown from "./CustomDropdown";

const UserForm = ({
  newUser,
  onNewUserChange,
  onRegister,
  hospitals,
  roleOptions,
  isLoading
}) => {
  return (
    <div className="user-form">
      <div className="form-group">
        <label>아이디</label>
        <input
          type="text"
          name="username"
          value={newUser.username}
          onChange={(e) => onNewUserChange("username", e.target.value)}
          placeholder="아이디를 입력하세요"
        />
      </div>
      <div className="form-group">
        <label>비밀번호</label>
        <input
          type="password"
          name="password"
          value={newUser.password}
          onChange={(e) => onNewUserChange("password", e.target.value)}
          placeholder="비밀번호를 입력하세요"
        />
      </div>
      <div className="form-group">
        <label>이름</label>
        <input
          type="text"
          name="name"
          value={newUser.name}
          onChange={(e) => onNewUserChange("name", e.target.value)}
          placeholder="이름을 입력하세요"
        />
      </div>
      <div className="form-group">
        <label>이니셜</label>
        <input
          type="text"
          name="initial"
          value={newUser.initial || ""}
          onChange={(e) => onNewUserChange("initial", e.target.value)}
          placeholder="예: 홍길동 → HGD"
        />
      </div>
      <div className="form-group">
        <label>권한</label>
        <div style={{ width: "380px", height: "50px" }}>
          <CustomDropdown
            options={roleOptions}
            selectedValue={newUser.role}
            onChange={(value) => onNewUserChange("role", value)}
            bigDrop={1}
          />
        </div>
      </div>
      {(newUser.role === 5 || newUser.role === 6 || newUser.role === 7) && (
        <div className="form-group">
          <label>관리병원</label>
          <div style={{ width: "380px", height: "50px" }}>
            <CustomDropdown
              options={hospitals}
              selectedValue={newUser.role === 6 ? newUser.hospital_name_ids : newUser.hospital_name_id}
              onChange={(value) => onNewUserChange(newUser.role === 6 ? "hospital_name_ids" : "hospital_name_id", value)}
              bigDrop={1}
              search={1}
              optionChecked={newUser.role === 6 ? 1 : 0}
            />
          </div>
        </div>
      )}
      <div className="btn-box">
        <button onClick={onRegister} disabled={isLoading}>
          {isLoading ? "등록 중..." : "계정 등록하기"}
        </button>
      </div>
    </div>
  );
};

export default UserForm;